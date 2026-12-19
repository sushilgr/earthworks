// Build static acceleration structures just once. Preserve submission order
// during cold start, layout changes or a faster-than-real-time replay.
import {makeRaycaster16} from './lidar16-ray.js?v=impact1';
const ready=makeRaycaster16();
let queue=Promise.resolve();
self.onmessage=({data:{k,frame}})=>{
 queue=queue.then(async()=>{
  try{const cast=await ready,prior=cast.rangeStats?.exposures,scan=cast(frame);
   const native=cast.rangeStats?.exposures!==prior;
   self.postMessage({k,scan,native},[scan.points.buffer,(scan.rearPoints19??scan.frontPoints19).buffer])}
  catch(e){self.postMessage({k,error:e.stack||String(e)})}
 })
};
