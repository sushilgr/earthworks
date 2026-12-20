// Shared C++ vehicle articulation, hydraulic loading, contact and MLS-MPM.
// WebGPU owns the loose-bed repose solves. SI units, +X forward, +Z up.
import {createSoilBed} from './soil_bed.js';
const names=('time x y z yaw pitch roll slew leftDistance rightDistance speed slip '+
 'lift tilt bucketKg cutKg depositedKg airKg resistanceN forceN wedgeKg pushedKg '+
 'mpmKg mpmCount massErrorKg gpuPasses gpuFallbacks peakLoad placedKg ridgeDrop bestDrop progress cuttingKgS activity '+
 'slewRate leftSpeed rightSpeed yawRate driveForceN bladeSpeed tiltRate spillKg outflowKg '+
 'targetX targetY targetR cycleTime revision yieldEvents pressurePa cfl processedKg bypassedKg limited parcelCount bladePressurePa clearance gridNodes reactionN').split(' ');
const groups={q:3,dq:3,pressure:3,tip:3,forward:3,up:3,pins:12,links:4,contact:3};
const clamp=a=>Number.isFinite(a)?Math.min(1,Math.max(-1,a)):0;
const cells=201*201;
export async function createEarth(device,options={}){
  let bytes=options.bytes;
  if(!bytes){
    const res=await fetch(new URL('./earth.wasm?v=pace1',import.meta.url));
    if(!res.ok)throw Error('Earth solver unavailable ('+res.status+')');
    bytes=await res.arrayBuffer();
  }
  let wasm;
  const badFd=()=>8;
  const imports={wasi_snapshot_preview1:{
    fd_close:badFd,fd_write:badFd,fd_seek:badFd,
    random_get(offset,length){
      if(!wasm||!globalThis.crypto)return 52;
      const dst=new Uint8Array(wasm.memory.buffer,offset,length);
      for(let i=0;i<length;i+=65536)crypto.getRandomValues(dst.subarray(i,i+65536));
      return 0;
    }
  }};
  const result=await WebAssembly.instantiate(bytes,imports);
  wasm=(result.instance||result).exports;
  wasm._initialize();
  let backend=options.backend||null;
  if(!backend&&device)backend=await createSoilBed(device);
  function makeState(){
    const data=new Float64Array(96),state={};
    let offset=names.length;
    for(const [key,n] of Object.entries(groups)){state[key]=data.subarray(offset,offset+n);offset+=n}
    if(offset!==96)throw Error('Unexpected earth state layout');
    return {data,state};
  }
  const {state,data}=makeState(),dozerState=makeState();
  let generation=0,flight=null,closed=false,shared=false,active='excavator';
  // Only the display path requests a bounded wait. With no wall-clock
  // budget, tools and offline recordings wait for their own submissions.
  let late=null,cooldown=0,misses=0;
  let limit=Number(options.readbackBudgetMs)||0;
  const timing34={timeouts:0,skipped:0,completedLate:0,errors:0};
  const edits=[],history=new WeakMap();
  function finite(x,def=0){return Number.isFinite(x)?x:def}
  const pose=(v={})=>[Math.min(11.6,Math.max(-11.6,finite(v.x))),Math.min(11.6,Math.max(-11.6,finite(v.y))),finite(v.yaw)];
  function init(s,machine){
    cooldown=misses=0;
    s.machine=machine;s.generation=generation;s.gpuMs=s.gpuTotalMs=0;
    s.backend=backend?'WebGPU':'CPU';s.gpuError='';
  }
  const p={
    get state(){return shared&&active==='dozer'?dozerState.state:state},
    get shared(){return shared},
    get excavator(){return shared?state:undefined},
    get dozer(){return shared?dozerState.state:undefined},
    frameEnd40:0,preparingBlade:false,editKg:0,timing34,budget21:{snapshots:0,quiet:0,fieldBytes:0},
    select(machine){
      if(!shared||!['excavator','dozer'].includes(machine))throw Error('Expected a shared earth machine');
      active=machine;return this.state;
    },
    resetShared({heights,excavator={x:-6.2,y:-7.3},dozer={x:-7,y:-1.1},target=[-2.7,-.2,2.25],obstacles=[]}={}){
      if(closed)throw Error('Earth solver closed');
      if(heights&&heights.length!==cells)throw RangeError('Expected 201 × 201 heights');
      edits.length=0;shared=true;active='excavator';++generation;
      const dst=new Float32Array(wasm.memory.buffer,wasm.terrain(),cells);
      if(heights)dst.set(heights);else dst.fill(0);
      init(state,'excavator');init(dozerState.state,'dozer');
      wasm.resetShared(backend?1:0,...pose(excavator),...pose(dozer),finite(target[0]),finite(target[1]),Math.max(.1,finite(target[2],2.25)));
      this.obstacles(obstacles);
      return snapshot();
    },
    obstacles(boxes=[]){
      wasm.clearBoxes();
      for(const b of boxes)if(b&&Number.isFinite(b.x+b.y+b.hx+b.hy)&&b.hx>0&&b.hy>0)
        wasm.addBox(b.x,b.y,b.hx,b.hy,finite(b.yaw),b.destructible?1:0);
    },
    loads(excavatorN=0,dozerN=0,rubbleKg=0){
      // Report sub-millinewton feedback to the next 240 Hz batch.
      // Keep the load cell and the truck's mass ledger separate.
      const f=Math.round(1e5*Math.min(45000,Math.max(0,finite(excavatorN))))/1e5;
      const b=Math.round(1e5*Math.min(100000,Math.max(0,finite(dozerN))))/1e5;
      wasm.loads(f,b,Math.max(0,finite(rubbleKg)));
    },
    surface(x,y){
      if(!Number.isFinite(x+y)||Math.max(Math.abs(x),Math.abs(y))>14)return 0;
      const a=x/.14+100,b=y/.14+100,i=Math.max(0,Math.min(199,Math.floor(a))),j=Math.max(0,Math.min(199,Math.floor(b)));
      const u=a-i,v=b-j,k=i+j*201,h=p.heights;
      const bed=(1-v)*((1-u)*h[k]+u*h[k+1])+v*((1-u)*h[k+201]+u*h[k+202]);
      const f=p.blade39;
      if(!f||f[0]<=.09)return bed;
      const dx=x-f[10],dy=y-f[11];
      if(dx*dx+dy*dy>6.1)return bed;
      const inv=1/Math.hypot(f[13],f[14]);
      const s=((dx*f[13]+dy*f[14])*inv+.256)/.064,t=(dy*f[13]-dx*f[14])*inv*28/3.84+15.5;
      if(s<0||s>=20||t<0||t>=31)return bed;
      const q=243+4*((s|0)+21*(t|0)),l=s-(s|0),r=t-(t|0);
      return bed+(1-r)*((1-l)*f[q]+l*f[q+4])+r*((1-l)*f[q+84]+l*f[q+88]);
    },
    // The handle is local to this instance and the paused tick. Advancing
    // invalidates it so undo cannot resurrect a second copy of moving soil.
    sculptSnapshot(){
      if(!shared||closed||flight)return null;
      const ptr=wasm.saveSculpt(), count=wasm.sculptLength();
      const handle=Object.freeze({generation,time:state.time});
      history.set(handle,new Float64Array(wasm.memory.buffer,ptr,count).slice());
      return handle;
    },
    restoreSculpt(handle){
      if(!shared||closed||flight||!history.has(handle)||handle.generation!==generation||handle.time!==state.time)return false;
      const src=history.get(handle),ptr=wasm.sculptBuffer(src.length);
      new Float64Array(wasm.memory.buffer,ptr,src.length).set(src);
      wasm.restoreSculpt();wasm.snapshot();snapshot();return true;
    },
    brush(x,y,radius,amount,mode='raise',targetZ=0){
      if(!shared||closed)throw Error('A brush needs a shared pad');
      const op={raise:0,lower:0,flatten:1,smooth:2,crater:3}[mode];
      if(!Number.isInteger(op))throw Error('Unknown terrain brush');
      const e=[x,y,radius,mode==='lower'?-Math.abs(amount):amount,op,targetZ];
      if(!e.every(Number.isFinite)||radius<.05)return false;
      if(flight)edits.push(e);
      else {wasm.brush(...e);wasm.snapshot();snapshot()}
      return true;
    },
    // The detail stream is optional for earlier saved shifts. The copied
    // buffers stay immutable while the next WebGPU repose pass is pending.
    blade39:wasm.bladeBegin?new Float32Array(16+28*8+4*32*21):null,
    fill38:wasm.fillBegin?new Float32Array(8+25*17*4):null,
    grains37:wasm.grainBegin?{chunks:new Float32Array(1664*12),fines:new Float32Array(112*8),count:0,clouds:0,sand:new Float32Array((wasm.sandCapacity?.()||1536)*8),specks:0}:null,
    climate37(w){if(w&&wasm.soilWeather)wasm.soilWeather(w.wet,w.rain,w.wx,w.wy)},
    side:201,cell:.14,heights:new Float32Array(cells),marks:new Float32Array(cells),particles:new Float32Array(0),
    get busy(){return flight!==null},
    get readbackBudgetMs(){return limit},
    set readbackBudgetMs(ms){limit=Number.isFinite(ms)&&ms>0?ms:0},
    async drain34(){
      if(flight)await flight;
      if(late)await late;
    },
    reset(machine='excavator'){
      if(closed)throw Error('Earth solver closed');
      if(machine!=='dozer'&&machine!=='excavator')throw Error('Invalid earth machine');
      edits.length=0;shared=false;active=machine;state.machine=machine;state.generation=++generation;state.gpuMs=state.gpuTotalMs=0;
      state.backend=backend?'WebGPU':'CPU';state.gpuError='';
      wasm.resetPad(machine==='dozer'?1:0,backend?1:0);
      return snapshot();
    },
    async step(n=1,controls={}){
      if(closed)throw Error('Earth solver closed');
      if(!Number.isInteger(n)||n<0||n>240)throw RangeError('Expected 0 to 240 fixed ticks');
      const version=generation;
      if(flight)await flight;
      if(version!==generation||!n)return p.state;
      if(flight)throw Error('Earth step already queued');
      const job=run(version,n,controls);
      flight=job;
      try{return await job}finally{
        if(flight===job)flight=null;
        if(edits.length&&!closed){for(const e of edits)wasm.brush(...e);edits.length=0;wasm.snapshot();snapshot()}
      }
    },
    async destroy(){
      closed=true;++generation;
      await p.drain34();
      backend?.destroy?.();backend=null;
    }
  };
  // A public snapshot remains coherent while a grid readback is in flight.
  // Typed views are borrowed until the next complete step or reset.
  let pointCache=new Float32Array(2048*8);
  const readback=new Int32Array(cells);
  // The public arrays remain distinct from WASM while a GPU solve is
  // pending. Cache only the private views, and rebind after memory.grow.
  let memory=null,info,dozerInfo,bed,disturbance,points,inputView,outputView;
  let chunks37,fines37,sand37,bowl38,blade39;
  let fieldRevision=-1,fieldGeneration=-1,hadPoints=false;
  function snapshot(force=true){
    const mem=wasm.memory.buffer;
    if(memory!==mem){
      memory=mem;
      info=new Float64Array(mem,wasm.info(),96);
      dozerInfo=new Float64Array(mem,wasm.dozerInfo(),96);
      bed=new Float32Array(mem,wasm.terrain(),cells);
      disturbance=new Float32Array(mem,wasm.disturbance(),cells);
      points=null;
      if(p.blade39)blade39=new Float32Array(mem,wasm.bladeBegin(),p.blade39.length);
      if(p.fill38)bowl38=new Float32Array(mem,wasm.fillBegin(),p.fill38.length);
      if(p.grains37){
        chunks37=new Float32Array(mem,wasm.grainBegin(),p.grains37.chunks.length);
        if(wasm.sandBegin)sand37=new Float32Array(mem,wasm.sandBegin(),p.grains37.sand.length);
        fines37=new Float32Array(mem,wasm.finesBegin(),p.grains37.fines.length);
      }
    }
    data.set(info);
    for(let i=0;i<names.length;i++)state[names[i]]=data[i];
    p.editKg=state.editKg=wasm.editMass();
    if(shared){
      const {state:s,data:d}=dozerState;
      d.set(dozerInfo);
      for(let i=0;i<names.length;i++)s[names[i]]=d[i];
      // Per-machine work counters drive local tool effects. The shared
      // account includes both implements and excludes editor interventions.
      s.totalCutKg=state.totalCutKg=state.cutKg;
      state.cutKg=Math.max(0,state.cutKg-s.pushedKg);
      s.cutKg=s.pushedKg;
      s.depositedKg=s.bucketKg=s.peakLoad=s.spillKg=0;
      s.gpuError=state.gpuError;s.gpuMs=state.gpuMs;s.gpuTotalMs=state.gpuTotalMs;s.editKg=p.editKg;
    }
    if(p.blade39){wasm.bladeBegin();p.blade39.set(blade39)}
    if(p.fill38){
      // The surface and the linkage enter the same completed-pose snapshot.
      // Keep the public view immutable during the next deferred soil solve.
      state.dynamicSoil38=true;
      if(bowl38[0]>0||p.fill38[0]>0||force)p.fill38.set(bowl38)
    }
    const detail=p.grains37;
    if(detail){
      detail.count=wasm.grainCount();detail.clouds=wasm.finesCount();
      detail.specks=wasm.sandCount?wasm.sandCount():0;
      if(detail.specks)detail.sand.set(sand37.subarray(0,detail.specks*8));
      if(detail.count)detail.chunks.set(chunks37.subarray(0,detail.count*12));
      if(detail.clouds)detail.fines.set(fines37.subarray(0,detail.clouds*8));
    }
    const count=wasm.size(),stats=p.budget21;
    stats.snapshots++;
    // A moving parcel/MPM layer can change the rendered skin between bed
    // revisions. Republish its final empty transition, all edits and resets.
    if(force||count||hadPoints||generation!==fieldGeneration||state.revision!==fieldRevision){
      p.heights.set(bed);p.marks.set(disturbance);
      fieldGeneration=generation;fieldRevision=state.revision;
      stats.fieldBytes+=8*cells
    }else stats.quiet++;
    hadPoints=count!==0;
    if(count>pointCache.length)pointCache=new Float32Array(count*2);
    if(p.particles.length!==count||p.particles.buffer!==pointCache.buffer)p.particles=pointCache.subarray(0,count);
    if(count){
      const pointer=wasm.points();
      if(!points||points.byteOffset!==pointer||points.length!==count)
        points=new Float32Array(mem,pointer,count);
      p.particles.set(points)
    }
    return p.state;
  }
  // A pending GPU job owns its output slot until unmap. On a missed
  // deadline the C++ operator runs on the original integer grid. Do not
  // submit a second job into this slot and never commit the late grid.
  async function readGrid34(input){
    // Do not queue an expensive readback behind the previous frame.
    // A busy blade can drive several repose solves in one display interval.
    // Chapter seeks replay the unloaded prefix with the matching local
    // grid operator. Only the visible segment pays for GPU round trips.
    if(p.preparingBlade){cooldown=misses=0;return null}
    const busy=limit>0&&p.blade39?.[0]>8;
    if(late||limit>0&&cooldown>0){
      cooldown=Math.max(0,cooldown-1);timing34.skipped++;return null
    }
    cooldown=0;
    const started=performance.now();
    const room=p.frameEnd40&&limit>0?p.frameEnd40-started-(busy?2.6:1.8):Infinity;
    // With little slack, even a short timer can wake after the next
    // refresh. Use the dirty CPU rectangle before queuing a risky map.
    if(room<(busy?3.8:2.6)){timing34.skipped++;return null}
    const budget=Math.min(room,limit,busy?3:4);
    const job=backend.step(input,readback);
    if(limit<=0)return job;
    let timer;
    try{
      const winner=await Promise.race([job,new Promise(resolve=>{
        timer=setTimeout(()=>resolve(null),budget)
      })]);
      // Repeatedly missing a 4 ms deadline costs more than relaxing
      // the dirty rectangle locally. Probe again after at most 12
      // solves and return to full GPU cadence on timely readbacks.
      if(winner===null||performance.now()-started>budget+.6){
        misses=Math.min(3,misses+1);
        cooldown=(busy?3:1)<<(misses-1)
      }else misses=Math.max(0,misses-1);
      if(winner===null){
        timing34.timeouts++;
        late=job.then(()=>{timing34.completedLate++},()=>{timing34.errors++})
          .then(()=>{late=null});
      }
      return winner;
    }finally{clearTimeout(timer)}
  }
  async function run(version,remaining,c){
    const pilot=cmd=>cmd.auto?1:cmd.holdCycle?2:0;
    const nested=c.excavator!==undefined||c.dozer!==undefined;
    const shovel=nested?c.excavator||{}:active==='excavator'?c:{};
    const tractor=nested?c.dozer||{}:active==='dozer'?c:{};
    const a=shared?[pilot(shovel),clamp(shovel.throttle),clamp(shovel.steer),clamp(shovel.slew),clamp(shovel.boom),clamp(shovel.stick),clamp(shovel.curl),
      pilot(tractor),clamp(tractor.throttle),clamp(tractor.steer),clamp(tractor.lift),clamp(tractor.tilt)]:
      [pilot(c),clamp(c.throttle),clamp(c.steer),clamp(c.slew),clamp(c.boom),clamp(c.stick),clamp(c.curl),clamp(c.lift),clamp(c.tilt)];
    const advance=shared?wasm.advanceShared:wasm.advance;
    while(remaining){
      const used=advance(remaining,...a);
      remaining-=Math.abs(used);
      if(used>=0)break;
      const t=performance.now();
      let ok=false;
      try{
        const src=wasm.inputGrid();
        if(inputView?.buffer!==wasm.memory.buffer||inputView.byteOffset!==src)
          inputView=new Int32Array(wasm.memory.buffer,src,cells);
        const output=await readGrid34(inputView);
        if(version!==generation)return p.state;
        if(output!==null){
          if(!(output instanceof Int32Array)||output.length!==cells)throw Error('Invalid WebGPU soil response');
          const dst=wasm.outputGrid();
          if(outputView?.buffer!==wasm.memory.buffer||outputView.byteOffset!==dst)
            outputView=new Int32Array(wasm.memory.buffer,dst,cells);
          outputView.set(output);
          ok=true;
        }
      }catch(e){
        if(version!==generation)return p.state;
        state.gpuError=String(e?.message||e);
      }
      state.gpuMs=performance.now()-t;state.gpuTotalMs+=state.gpuMs;
      wasm.commit(ok?1:0);
    }
    wasm.snapshot();return snapshot(false);
  }
  p.reset();return p;
}
