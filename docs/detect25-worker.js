// Run on a dedicated module worker. Every array here is derived from
// observed RGB, optical depth or roof XYZI, including the displayed mask.
import {detect25} from './detect25.js';
import {segment26} from './segment26.js';
import {fuse26} from './fuse26.js';
self.onmessage=({data:{k,frame}})=>{
 try{
   const start=performance.now(),seg=segment26(frame),segMs=performance.now()-start;
   const result=fuse26(frame,seg,detect25(frame));
   result.ms=performance.now()-start;result.segMs=segMs;
   result.mask=seg.mask;result.rgb=frame.rgb;
   self.postMessage({k,result},[seg.mask.buffer,frame.rgb.buffer])
 }catch(e){self.postMessage({k,error:String(e?.message||e)})}
}
