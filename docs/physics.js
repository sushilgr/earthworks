// Browser bridge to the same C++ destructible yard used by the native demo.
// SI units, radians, +X ahead, +Y right, +Z up. Resetting or advancing can
// invalidate borrowed typed views. Re-read p.bodies/p.mesh/etc after each call.
const names = ['time','angle','slew','cable','charge','tension','impacts','broken',
  'failedBonds','peakImpactJ','lastImpactJ','lastAngleDeg','fractureWorkJ','count',
  'triggerHeld','freeSpool','lastSpeed','slewRate','peakImpulse','lastImpulse',
  'bondCount','tagForceN','baseZ','totalMass'];
const input = v => Number.isFinite(v) ? Math.min(1,Math.max(-1,v)) : 0;
const option = (v,lo,hi,def) => Number.isFinite(v) ? Math.min(hi,Math.max(lo,Math.trunc(v))) : def;

async function reactor35(bytes) {
  if (bytes == null) {
    const response = await fetch(new URL('./physics.wasm?v=impact1', import.meta.url));
    if (!response.ok) throw new Error('Crane solver HTTP ' + response.status);
    bytes = await response.arrayBuffer();
  }
  // The reactor only uses libc++ and math. No host files, clocks or sockets.
  // WASI libc can ask for a random heap cookie or try to print a fatal error.
  let wasm;
  const badFd=()=>8;
  const imports = {wasi_snapshot_preview1: {
    fd_close: badFd, fd_seek: badFd, fd_write: badFd,
    random_get(offset,size) {
      if (!wasm || !globalThis.crypto) return 52;
      const dst = new Uint8Array(wasm.memory.buffer,offset,size);
      for(let i=0;i<size;i+=65536) globalThis.crypto.getRandomValues(dst.subarray(i,i+65536));
      return 0;
    }
  }};
  const result=await WebAssembly.instantiate(bytes,imports);
  wasm=(result.instance||result).exports;
  wasm._initialize();
  return {wasm,selected:0,members:new WeakMap()}
}

// A whole district uses one memory. There is no shared state between tabs,
// between the renderer and range workers, or between independent replays.
export async function createCity35(bytes,lots){
  if(!Number.isInteger(lots)||lots<1||lots>16)throw RangeError('Invalid lot count');
  const bank=await reactor35(bytes);
  if(!bank.wasm.select35)throw Error('Refresh the page to load the matching physics update.');
  return Array.from({length:lots+1},(_,i)=>client35(bank,i,{rigOnly:true},true))
}
export async function createPhysics(bytes,initial){
  return client35(await reactor35(bytes),0,initial,false)
}
function client35(bank,index,initial,shared){
  const wasm=bank.wasm;
  function port(){
    if(bank.selected!==index){
      if(!wasm.select35(index))throw Error('Invalid physics context');
      bank.selected=index
    }
    return wasm
  }
  port();
  // Loading a neighboring lot may grow linear memory. Its growth detaches
  // other fixed buffers. Publish the small pose and contact arrays into
  // persistent CPU slots. Keep large triangles and cut data zero-copy,
  // rebinding on reads after growth. These functions never await.
  function field(){
    let raw,store,view;
    return (at,n)=>{
      raw=typed(raw,at,n);
      if(!shared)return raw;
      if(!store||store.length<n)store=new Float32Array(Math.max(n,store?store.length*2:0));
      if(!view||view.length!==n)view=store.subarray(0,n);
      view.set(raw);
      return view
    }
  }
  function spans(Type){
    let at=0,n=0,raw;
    return {bind(ptr,words){at=ptr;n=words},get(){
      const buffer=wasm.memory.buffer;
      if(!raw||raw.buffer!==buffer||raw.byteOffset!==at||raw.length!==n)raw=new Type(buffer,at,n);
      return raw
    }}
  }
  const pose35=field(),moving35=field(),events35=field(),chips35=field(),dust35=field();
  const skin35=spans(Float32Array),cracks35=spans(Float32Array),patch35=spans(Uint32Array);
  const stable=shared?new Float64Array(52):null;
  const state = {};
  let truckView, fractureView, view, ground, reaction, generation=0;
  // Packed arrays
  // bodies   px py pz damage | qx qy qz qw | kind dynamic parent horizontal
  // mesh and cracks, per non-indexed vertex in body-local space
  //          px py pz nx ny nz u v kind bodyIndex shade surfaceCode
  // events   worldX worldY worldZ impulseNs kind (0 ball, 1 release, 2 landing)
  const p = {
    state, fractureStats:{}, bodies:null, events:null, revision:0,
    get mesh(){return skin35.get()},get cracks(){return cracks35.get()},
    get cutPatch(){return wasm.patchView34?patch35.get():undefined},
    // All mesh, state and event positions stay local to this frame. Only the
    // incoming heightfield and tools are expressed in shared world coordinates.
    bounds:{min:[0,0,0],max:[0,0,0]},
    setSite({x=0,y=0,yaw=0,z=0}={}) {
      if(![x,y,z,yaw].every(Number.isFinite))throw TypeError('Invalid crane placement');
      port().setSite(x,y,z,yaw);
    },
    setGround(samples) {
      if(samples==null){port().groundBuffer(0);return}
      if(samples.length!==40401)throw RangeError('Expected a 201 by 201 terrain');
      const offset=port().groundBuffer(1);
      ground=typed(ground,offset,40401);ground.set(samples);
    },
    feedBelt(id,dt){return port().feedBelt(id,dt)},
    truckBed(id,t,dt,inside){
      const at=port().truckBed(id,t.x,t.y,t.z,t.yaw,t.tilt,t.gate,t.vx,t.vy,t.vz||0,t.yawRate,t.liftRate,dt,inside?1:0,t.pitch||0,t.bodyRoll||0,t.pitchRate||0,t.bodyRollRate||0);
      if(!at)return null;
      if(!truckView||truckView.buffer!==wasm.memory.buffer)truckView=new Float64Array(wasm.memory.buffer,at,6);
      return truckView;
    },
    setTools(excavator,dozer) {
      setTool(0,excavator);setTool(1,dozer);
    },
    setMode(mode){
      if(!Number.isInteger(mode)||mode<0||mode>2||!port().setMode(mode))return false;
      state.mode=mode;return true;
    },
    park(on=true){port().park(on?1:0);state.parked=!!on;return refresh()},
    // Radius is only a conservative broad-phase bound. Inter-lot contacts
    // transport the source prism, inertia and angular velocity using a small
    // reusable packet. Result values are borrowed until the next contact.
    shiftFrame(x,y,z,yaw){
      if(!Number.isFinite(x+y+z+yaw))throw RangeError('Invalid base transform');
      port().shiftFrame(x,y,z,yaw);return refresh()
    },
    collide(x,y,z,vx,vy,vz,r,m,ball=false){
      if(!Number.isFinite(x+y+z+vx+vy+vz+r+m))return null;
      return resultAt(port().collide(x,y,z,vx,vy,vz,r,m,ball?1:0))
    },
    // The packed result describes a surviving structural prism only. Released
    // shards still use the full momentum exchange in collide()/collideShard().
    probe22(x,y,z,u,v,w,r){
      if(!(r>0&&Number.isFinite(x+y+z+u+v+w+r)))return null;
      return resultAt(port().probe22(x,y,z,u,v,w,r))
    },
    batch22(n){port().batch22(n)},
    brake22(angle,slew,mask){
      if(!Number.isFinite(angle+slew))throw RangeError('Invalid hoist stop');
      port().brake22(angle,slew,mask);return refresh()
    },
    sampleHoist(x,y,z,vx,vy,vz){
      return port().sampleHoist34?.(x,y,z,vx,vy,vz)||0
    },
    bladeTouch(id){return port().bladeTouch(id)},
    bucketTouch(id){return port().bucketTouch(id)},
    react(id,jx,jy,jz,dx,dy,dz,joules=0,angle=0,speed=0){
      if(Number.isInteger(id)&&Number.isFinite(jx+jy+jz+dx+dy+dz+joules+angle+speed))
         port().react(id,jx,jy,jz,dx,dy,dz,joules,angle,speed);
      if(id===-1&&state.rigOnly)refresh();
    },
    _send(id,target){
      if(!port().exportPrism(id))return false;
      target.set(packetView());return true;
    },
    _apply(id,h,c,s){
      port().returnPrism(id,c*h[0]+s*h[1],c*h[1]-s*h[0],h[2],
        c*h[3]+s*h[4],c*h[4]-s*h[3],h[5],c*h[10]+s*h[11],c*h[11]-s*h[10],h[12]);
    },
    crossWindow35(dt){port().crossWindow35?.(dt)},
    collideShard(src,id,t){
      if(src===p)return null;
      if(shared&&wasm.pair35){
        const from=bank.members.get(src);
        if(from!==undefined)return resultAt(port().pair35(from,id,t.x,t.y,t.z||0,t.c,t.s,Number.isFinite(t.dt)?t.dt:0))
      }
      if(!src._send(id,packetView()))return null;
      const a=resultAt(port().hitPrism(t.x,t.y,t.z||0,t.c,t.s,Number.isFinite(t.dt)?t.dt:0));
      if(a)src._apply(id,a,t.c,t.s);
      return a;
    },
    reset({mode,material,floors,bays,seed,city=false,street=false,rigOnly=false,width=6,depth=11,story=3.2}={}) {
      state.parked=false;state.city=!!(city||street);state.street=!!street;state.rigOnly=!!rigOnly;
      if(street&&!Number.isFinite(width+depth+story))throw TypeError('Street dimensions must be finite');
      const shape=[option(mode,0,2,0),option(material,0,2,0),option(floors,1,street?6:3,2),
                 option(bays,2,4,3),option(seed,1,9999,1729),state.city?1:0,street?1:0,rigOnly?1:0,width,depth,story];
      port().reset(...shape);
      // Geometry is completely determined by the construction arguments.
      // A reset always creates new rigid bodies and clears every bond.
      p.shape34=JSON.stringify(shape);
      const bounds=new Float64Array(wasm.memory.buffer,port().bounds(),6);
      for(let i=0;i<3;i++){p.bounds.min[i]=bounds[i];p.bounds.max[i]=bounds[i+3];}
      ++generation;
      return refresh();
    },
    step(ticks=1,{luff,winch,slew,trigger,auto}={}) {
      if (!Number.isInteger(ticks) || ticks<0 || ticks>240)
        throw new RangeError('step expects 0 to 240 fixed ticks');
      port().step(ticks,input(luff),input(winch),input(slew),trigger?1:0,auto?1:0);
      return refresh();
    }
  };

  let packet;
  function packetView(){
    if(!packet||packet.buffer!==wasm.memory.buffer)packet=new Float64Array(wasm.memory.buffer,port().packet(),40);
    return packet;
  }
  function resultAt(at){
    if(!at)return null;
    if(!reaction||reaction.buffer!==wasm.memory.buffer||reaction.byteOffset!==at)reaction=new Float64Array(wasm.memory.buffer,at,16);
    return reaction;
  }
  function setTool(k,s) {
    if(!s){port().setTool(k,0);return}
    const t=s.tip,f=s.forward,u=s.up,a=k?(s.tilt||0):s.q?s.q[0]+s.q[1]+s.q[2]:0;
    if(!t||!f||!u||!Number.isFinite(t[0]+t[1]+t[2]+f[0]+f[1]+f[2]+u[0]+u[1]+u[2]+a))throw TypeError('Invalid implement pose');
    port().setTool(k,1,t[0],t[1],t[2],f[0],f[1],f[2],u[0],u[1],u[2],a);
  }
  function typed(old,offset,length) {
    const buffer=wasm.memory.buffer;
    return old && old.buffer===buffer && old.byteOffset===offset && old.length===length
      ? old : new Float32Array(buffer,offset,length);
  }
  let borrowed35;
  function refresh() {
    const buffer=wasm.memory.buffer;
    if (!borrowed35 || borrowed35.buffer!==buffer) {
      borrowed35=new Float64Array(buffer,port().viewState(),52);
      view=stable||borrowed35;
      state.tip=view.subarray(24,27);
      state.ball=view.subarray(27,30);
      state.velocity=view.subarray(30,33);
      state.lastImpact=view.subarray(33,36);
    }
    if(stable)stable.set(borrowed35);
    for(let i=0;i<names.length;++i) state[names[i]]=view[i];
    state.pendingWaveJ=view[36]; state.spallEnergyJ=view[37]; state.waveLossJ=view[38];
    state.waveDebitJ=view[39]; state.waveFractureJ=view[40];
    state.toolHits=view[41];state.toolImpulse=view[42];state.rubblePushes=view[43];state.toolWorkJ=view[44];
    state.excavatorN=view[45];state.dozerN=view[46];state.mode=view[47];state.sleeping=view[48];
    state.gravityWorkJ=view[49];state.overloadFailures=view[50];state.pendingSupports=!!view[51];
    state.triggerHeld=!!state.triggerHeld;
    state.freeSpool=!!state.freeSpool;
    state.generation=generation;
    p.bodies=pose35(port().viewBodies(),state.count*12);
    p.projectiles=moving35(port().viewProjectiles(),port().projectileFloats());
    p.events=events35(port().viewEvents(),port().eventFloats());
    skin35.bind(port().viewMesh(),port().meshFloats());
    cracks35.bind(port().viewCracks(),port().crackFloats());
    if(wasm.viewFailure){
      const x=fractureView=typed(fractureView,port().viewFailure(),16);
      const f=p.fractureStats;
      f.clusters=x[0];f.tied=x[1];f.splits=x[2];f.active=x[3];f.slipJ=x[4];f.secondaryJ=x[5];
      f.emitted=x[6];f.rest=x[7];f.bounces=x[8];f.shoves=x[9];f.chipJ=x[10];f.chipLimitJ=x[11];f.redirected=x[12];f.patchDissipationJ=x[13];
      p.grains=chips35(port().viewGrains(),port().grainFloats());
      p.bursts=dust35(port().viewBursts(),port().burstFloats());
      f.rubbleContacts=x[14];f.queued=x[15];f.moving=p.grains.length/12-f.rest+f.queued;
    }
    if(wasm.patchView34){
      const n=port().patchWords34(),base=port().patchView34();
      patch35.bind(base,n);
    }
    p.revision=port().revision()>>>0;
    p.cutVersion=wasm.cutVersion34?port().cutVersion34()>>>0:p.revision;
    return state;
  }
  if(shared)bank.members.set(p,index);
  p.reset(initial);
  return p;
}
