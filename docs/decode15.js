// The worker owns its unpack scratch. Consumers get typed views into one
// immutable packet, never into the buffers overwritten on the next exposure.
// Return the CPU staging block separately to the bounded readback pool.
import {decodeSensorFrame,packFrame} from './sensors15.js?v=impact1';
const scratch={};
self.onmessage=({data:{raw,info,key}})=>{
 try{
  const packet={...info},packed=packFrame(decodeSensorFrame(raw,info,scratch),packet);
  self.postMessage({key,packet,packed,raw},[packed.buffer,raw])
 }catch(e){self.postMessage({key,error:String(e),raw},[raw])}
}
