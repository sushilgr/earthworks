// Each worker holds one borrowed package at a time. Never transfer a
// live WASM memory or a pose buffer owned by the simulator.
import {buildSkin35} from './mesh35.js';
self.onmessage=({data})=>{
 try{
   const result=buildSkin35(data,data.lot,data.parcel);
   self.postMessage(result,[result.packed.buffer,result.finish.buffer,result.radii.buffer])
 }catch(e){self.postMessage({failure:e.message})}
}
