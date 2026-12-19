// One opaque sensor pass writes radiance, optical Z and the visible object ID
// together. An asynchronous staging ring prevents slow consumers from growing
// the queue or making the simulation wait for a readback.
export const sensorSchema = {
 name:'earthworks.sensor.v1', clockHz:240, coordinateSystem:'world metres, +Z up',
 projection:'Pinhole. Origin is the centre of the top-left pixel. u right, v down. Camera +Z forward.',
 rgb:'Scene RGB8. Opaque lit scene and sky before sprites, display grading, bloom or UI.',
 depth:'Float32 optical-axis metres. Zero means no surface.',
 seg:'Uint32. class = value >>> 24, instance = value & 0xffffff.',
 classes:{0:'sky',1:'environment',2:'terrain',3:'street furniture',4:'building',5:'loose masonry',6:'excavator',7:'bulldozer',8:'crane',9:'dump truck',10:'grader',11:'receiver',12:'stockpile',13:'soil clods',14:'fracture chips'},
 instances:'Truck 1 and 2. Buildings use lot+1. Loose masonry uses 1+2048*lot+body ID. Street work orders use 40001 through 40036 and meta.field23.shards. Fracture chips use 16 × emission + lot. Emission counts from one per rebuilt lot and wraps after one million. These are optical samples with no second mass. Zero denotes a semantic-only region.',
 lidar:'Ideal co-located flash LiDAR derived from optical Z. Uniform azimuth and vertical image-plane angle lattice, quantized to the nearest pixel centre. Hits only, ordered top-down then left-right. Each row is world X,Y,Z, radial range in metres, pixel u,v. Returns assume the same line of sight as the camera and omit noise, motion distortion and intensity.',
 framing:'4-byte little-endian UTF-8 header length (including spaces), JSON header, then little-endian arrays. Offsets are relative to the first byte after the header.'
};
const width=320,capacity=3,maxPending=20,clockHz=sensorSchema.clockHz;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function sensorCalibration(m,w,h){
 const fx=w/(2*m[39]),fy=h/(2*m[43]),cx=(w-1)*.5,cy=(h-1)*.5;
 return {fx,fy,cx,cy,eye:Array.from(m.subarray(32,35)),right:Array.from(m.subarray(36,39)),
  down:Array.from(m.subarray(40,43),n=>-n),forward:Array.from(m.subarray(44,47)),near_m:.14,far_m:280,
  lidar:{rows:Math.min(32,h),columns:Math.min(160,w),minRange_m:.3,maxRange_m:120}};
}
// Use the same pixel centre for depth and direction, even on oblique surfaces.
// The camera pose is snapshotted before submission and never queried on map.
export function projectLidar(depth,w,h,c,pool=null){
 const {fx,fy,cx,cy,eye,right,down,forward,lidar}=c,{rows,columns,minRange_m,maxRange_m}=lidar;
 const cells=rows*columns*6;
 if(pool&&pool.points?.length!==cells)pool.points=new Float32Array(cells);
 const points=pool?.points??new Float32Array(cells),xs=new Int32Array(columns);
 const hx=Math.atan(w/(2*fx)),hy=Math.atan(h/(2*fy));
 for(let i=0;i<columns;i++)xs[i]=clamp(Math.round(cx+fx*Math.tan(hx*((2*i+1)/columns-1))),0,w-1);
 let k=0,lastY=-1;
 for(let j=0;j<rows;j++){
  const y=clamp(Math.round(cy+fy*Math.tan(hy*((2*j+1)/rows-1))),0,h-1);
  if(y===lastY)continue;lastY=y;
  const dv=(y-cy)/fy;
  for(let i=0;i<columns;i++){
   const x=xs[i],z=depth[y*w+x];if(!(z>0)||x===xs[i-1])continue;
   const du=(x-cx)/fx;
   const range=z*Math.sqrt(1+du*du+dv*dv);
   if(range<minRange_m||range>maxRange_m)continue;
   for(let a=0;a<3;a++)points[k++]=eye[a]+z*(forward[a]+du*right[a]+dv*down[a]);
   points[k++]=range;points[k++]=x;points[k++]=y;
  }
 }
 return pool?points.subarray(0,k):points.slice(0,k);
}
export function decodeSensorFrame(buffer,info,pool=null){
 const {width:w,height:h,calibration}=info,n=w*h;
 const words=new Uint32Array(buffer),floats=new Float32Array(buffer);
 if(pool&&pool.depth?.length!==n){
   pool.rgb=new Uint8Array(3*n);pool.depth=new Float32Array(n);pool.seg=new Uint32Array(n)
 }
 const rgb=pool?.rgb??new Uint8Array(3*n),depth=pool?.depth??new Float32Array(n),seg=pool?.seg??new Uint32Array(n);
 for(let i=0,j=0;i<n;i++,j+=4){
   const p=words[j];
   rgb[3*i]=p;rgb[3*i+1]=p>>>8;rgb[3*i+2]=p>>>16;
   depth[i]=floats[j+1];seg[i]=words[j+2];
 }
 const lidar=projectLidar(depth,w,h,calibration,pool);
 return {...info,rgb,depth,seg,lidar};
}
export function packFrame(packet,views=null){
 const {rgb,depth,seg,lidar,...info}=packet,{width:w,height:h}=info;
 const arrays={},names=['rgb','depth','seg','lidar'];
 let size=0;
 for(const name of names){
  const a=packet[name],shape=name==='rgb'?[h,w,3]:name==='lidar'?[a.length/6,6]:[h,w];
  const dtype=name==='rgb'?'uint8':name==='seg'?'uint32':'float32';
  arrays[name]={dtype,shape,offset:size,byteLength:a.byteLength};
  size=(size+a.byteLength+3)&~3;
 }
 const text=new TextEncoder().encode(JSON.stringify({...info,schema:sensorSchema.name,arrays}));
 const padded=(text.length+3)&~3,base=4+padded,out=new Uint8Array(base+size);
 new DataView(out.buffer).setUint32(0,padded,true);out.fill(32,4,base);out.set(text,4);
 for(const name of names){
  const a=packet[name];
  const at=base+arrays[name].offset;
  out.set(new Uint8Array(a.buffer,a.byteOffset,a.byteLength),at);
  if(views)views[name]=new a.constructor(out.buffer,at,a.length);
 }
 return out;
}

const initial=()=>({active:false,hz:5,requested:0,completed:0,dropped:0,errors:0,inFlight:0,lastTick:-1,width:0,height:0,lastPoints:0,lastError:''});
export function createSensors(dev){
 let worker=null,serial=0;
 const recycled=[];
 const waiting=new Map();
 function background(){
   if(typeof Worker==='undefined'||worker===false)return null;
   if(worker)return worker;
   try{
    worker=new Worker(new URL('./decode15.js?v=impact1',import.meta.url),{type:'module'});
    worker.onmessage=({data})=>{
      if(data.raw&&recycled.length<capacity)recycled.push(data.raw);
      const req=waiting.get(data.key);if(!req)return;
      waiting.delete(data.key);
      if(data.error)req.reject(Error(data.error));
      else{
        Object.defineProperty(data.packet,'packed',{value:data.packed});req.resolve(data.packet)
      }
    };
    worker.onerror=e=>{
      e.preventDefault();worker.terminate();worker=false;
      for(const req of waiting.values())req.reject(Error('Capture worker unavailable'));waiting.clear()
    };
    return worker
   }catch{worker=false;return null}
 }
 function decode(slot,info){
   const w=background(),range=slot.buffer.getMappedRange();
   try{
     if(!w)return decodeSensorFrame(range,info);
     const cached=recycled.pop(),key=++serial;
     const raw=cached?.byteLength===range.byteLength?cached:new ArrayBuffer(range.byteLength);
     new Uint8Array(raw).set(new Uint8Array(range));
     return new Promise((resolve,reject)=>{
        waiting.set(key,{resolve,reject});
        try{w.postMessage({key,info,raw},[raw])}catch(e){waiting.delete(key);reject(e)}
     })
   }finally{slot.buffer.unmap()}
 }
 const stats=initial(),jobs=new Set(),slots=Array.from({length:capacity},()=>({}));
 let delivery=Promise.resolve();
 let color,depth,view,zView,height=0,period=48,next=-1,prev=-1,config={},latest=null,run=0,epoch=0;
 function resize(h){
  if(height===h)return;
  color?.destroy();depth?.destroy();
  const T=GPUTextureUsage;
  color=dev.createTexture({label:'Sensor • RGB, metric Z and ID',size:[width,h],format:'rgba32uint',usage:T.RENDER_ATTACHMENT|T.COPY_SRC});
  depth=dev.createTexture({size:[width,h],format:'depth24plus',usage:T.RENDER_ATTACHMENT});
  view=color.createView();zView=depth.createView();height=h;
 }
 function encode(encoder,yard,m,paint){
  if(!stats.active||!Number.isFinite(yard.clock))return;
  const tick=yard.clock;
  if(tick<prev){next=-1;epoch++}
  prev=tick;if(next<0)next=tick;
  if(tick+1e-6<next)return;
  const due=1+Math.floor((tick+1e-6-next)/period);
  next+=due*period;stats.requested+=due;stats.dropped+=due-1;
  const slot=slots.find(s=>!s.busy);if(!slot||jobs.size>=maxPending){stats.dropped++;return}
  // Use the viewport aspect, including non-square pixel intrinsics on rounding.
  const h=clamp(Math.round(width*m[43]/m[39]),32,480),size=width*h*16;
  const info={tick,time_s:tick/clockHz,width,height:h,epoch,sequence:stats.requested-1,
    calibration:sensorCalibration(m,width,h),meta:{}};
  const metadata=config.metadata;
  if(!slot.buffer||slot.buffer.size!==size){
    slot.buffer?.destroy();
    slot.buffer=dev.createBuffer({size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ,label:'Sensor • readback'});
  }
  resize(h);
  const pass=encoder.beginRenderPass({label:'Sensor • synchronized opaque scene',
   colorAttachments:[{view,loadOp:'clear',clearValue:[0,0,0,0],storeOp:'store'}],
   depthStencilAttachment:{view:zView,depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'discard'}});
  paint(pass,false,true);
  encoder.copyTextureToBuffer({texture:color},{buffer:slot.buffer,bytesPerRow:width*16},[width,h]);
  slot.busy=true;stats.inFlight++;
  const session=run,handle=config.onFrame;
  // mapAsync must be issued after the command buffer using this slot is submitted.
  return ()=>{
   // Capture order survives out-of-order map completions. Let the worker and
   // disk drain independently of the three GPU buffers, bounded to 20 frames.
   // The copy is now on the GPU. Build the two independent roof packets
   // while it executes, synchronously here before any physics job resumes.
   const prior=delivery;
   const job=(async()=>{
    let packet,released=false;
    try{
     if(metadata)info.meta=structuredClone(metadata(yard)??{});
     await slot.buffer.mapAsync(GPUMapMode.READ);
     const work=decode(slot,info); // raw bytes copied and unmapped synchronously
     released=true;slot.busy=false;
     packet=await work;
     if(session!==run)return;
     if(!latest||info.sequence>latest.sequence){
       latest=packet;stats.lastTick=tick;stats.width=width;stats.height=h;stats.lastPoints=packet.lidar.length/6;
     }
     await prior;
     if(session!==run)return;
     await handle?.(packet);
     if(session===run)stats.completed++;
    }catch(e){
     if(session===run){stats.errors++;stats.lastError=String(e?.message??e)}
    }finally{
     if(!released)slot.busy=false;
     await prior;
     if(session===run)stats.inFlight--
    }
   })();
   delivery=job; jobs.add(job);job.finally(()=>jobs.delete(job));
  };
 }
 return {stats,encode,due:tick=>stats.active&&(tick<prev||next<0||tick+1e-6>=next),get latest(){return latest},get active(){return stats.active},
  start(options={}){
   run++;latest=null;prev=next=-1;epoch=0;config=options;
   const hz=clamp(Number(options.hz)||5,.1,30);period=clockHz/hz;
   Object.assign(stats,initial(),{active:true,hz});return stats;
  },
  stop(){stats.active=false;return stats},
  async endWarmup35(){
   // No live observer, worker history, delivery count or recording survives
   // the loading scene. Keep the initialized GPU/decoder slots for play.
   stats.active=false;await Promise.all([...jobs]);
   if(stats.errors)throw Error(stats.lastError||'Sensor initialization failed');
   ++run;config={};prev=next=-1;latest=null;epoch=0;Object.assign(stats,initial())
  },
  async drain(){await Promise.all([...jobs]);return stats}
 };
}
