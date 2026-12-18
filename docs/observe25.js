// Production detector boundary. A decoded camera image may be a subarray
// inside a complete recording, including semantic IDs and simulation truth.
// Copy just the observations into three tight, independently owned buffers.
// The detector never receives the parent buffer, packet, roof records or yard.
function optics(c){
 const vec=a=>[a[0],a[1],a[2]];
 const {fx,fy,cx,cy}=c;
 return {fx,fy,cx,cy,eye:vec(c.eye),right:vec(c.right),down:vec(c.down),forward:vec(c.forward)}
}
export function observation25(packet,A,B){
 const {tick,width,height,rgb,depth}=packet,n=width*height;
 if(!Number.isSafeInteger(tick)||A?.tick!==tick||B?.tick!==tick||A.unit!=='A'||B.unit!=='B')throw Error('Unmatched capture timestamps or roofs');
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<=0||height<=0||rgb.length!==3*n||depth.length!==n)throw Error('Invalid camera shape');
 if(A.points.length!==A.count*8||B.points.length!==B.count*8)throw Error('Invalid roof shape');
 const lidar=new Float32Array((A.count+B.count)*4);
 let k=0;
 // The independent roof beams contain XYZ, intensity, range, semantic
 // class, instance and beam. Only the first four quantities are observed.
 for(const {points:p} of [A,B])for(let i=0;i<p.length;i+=8){
   lidar[k++]=p[i];lidar[k++]=p[i+1];lidar[k++]=p[i+2];lidar[k++]=p[i+3]
 }
 return {tick,width,height,calibration:optics(packet.calibration),rgb:new Uint8Array(rgb),depth:new Float32Array(depth),lidar,split:A.count}
}
const counters=()=>({requested:0,posted:0,completed:0,dropped:0,errors:0,lastError:'',lastTick:-1,workerMs:0,latencyMs:0});
// One active transfer and one replaceable pending frame. A slow worker
// must never block the readback ring, the roof workers or the disk writer.
export function createObserver25(){
 let worker=null,k=0,epoch=0,active=null,queued=null,latest=null,last=-1,timer=null,stats=counters();
 const drains=new Set();
 function settle(){if(!active&&!queued){for(const done of drains)done();drains.clear()}}
 function error(e){stats.errors++;stats.lastError=String(e?.message??e)}
 function next(){
   clearTimeout(timer);active=null;
   if(queued){const q=queued;queued=null;send(q)}
   settle()
 }
 function retire(){
   if(worker){worker.onmessage=worker.onerror=worker.onmessageerror=null;worker.terminate();worker=null}
 }
 function failed(e){error(e);retire();next()}
 function start(){
   const w=worker=new Worker(new URL('./detect25-worker.js',import.meta.url),{type:'module'});
   w.onerror=e=>{e.preventDefault?.();if(worker===w)failed(e.message||'Detector worker failed')};
   w.onmessageerror=()=>{if(worker===w)failed('Detector result could not be decoded')};
   w.onmessage=({data})=>{
     if(worker!==w||data?.k!==active?.k||!active)return;
     const result=data.result,source=active.source;
     if(data.error)error(data.error);
     else if(result?.tick!==source.tick||!Array.isArray(result?.detections))error('Detector returned a mismatched frame');
     else{
       const readyMs=performance.now(),latencyMs=readyMs-source.sourceMs;
       latest={...result,...source,readyMs,latencyMs};
       stats.completed++;stats.lastTick=source.tick;stats.workerMs=result.ms;stats.latencyMs=latencyMs
     }
     next()
   }
 }
 function send(job){
   try{
     if(!worker)start();
     const {frame,source}=job;
     active={k:++k,source};
     timer=setTimeout(()=>failed('Detector worker timeout'),5000);
     worker.postMessage({k,frame},[frame.rgb.buffer,frame.depth.buffer,frame.lidar.buffer]);stats.posted++
   }catch(e){failed(e)}
 }
 function accept(packet,A,B,stamp){
   if(!stamp||stamp.epoch!==epoch)return;
   stats.requested++;
   if(packet.tick<=last){stats.dropped++;return}
   try{
     const frame=observation25(packet,A,B),{tick,width,height}=frame;
     const {near_m,far_m}=packet.calibration;
     const source={tick,time_s:tick/240,width,height,calibration:{...frame.calibration,near_m,far_m},sourceMs:stamp.sourceMs};
     last=tick;
     if(!active)send({frame,source});
     else{if(queued)stats.dropped++;queued={frame,source}}
   }catch(e){error(e)}
 }
 function reset(){
   epoch++;retire();clearTimeout(timer);last=-1;active=queued=latest=null;stats=counters();settle()
 }
 return {accept,reset,stamp:()=>({epoch,sourceMs:performance.now()}),
   get latest(){return latest},get stats(){return {...stats,inFlight:Number(!!active),queued:Number(!!queued)}},
   drain:()=>active||queued?new Promise(resolve=>drains.add(resolve)):Promise.resolve()}
}
