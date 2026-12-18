// Build static acceleration structures just once. Preserve submission order
// during cold start, layout changes or a faster-than-real-time replay.
import {makeRaycaster16} from './lidar16-ray.js';
const ready=makeRaycaster16();
let queue=Promise.resolve();
self.onmessage=({data:{k,frame}})=>{
 queue=queue.then(async()=>{
  try{const scan=await (await ready)(frame);
   self.postMessage({k,scan},[scan.points.buffer,(scan.rearPoints19??scan.frontPoints19).buffer])}
  catch(e){self.postMessage({k,error:e.stack||String(e)})}
 })
};
