// A dedicated display clock for the two guided sites. Each bitmap belongs
// to one solved pose. The worker never simulates, duplicates or blends frames.
import {motionClock} from './motionClock.js?v=pace2';

const grant=motionClock();
let surface,ctx,serial=0,depth=0,timed=false,queue=[],rows=[];
let job=0,started=false,credits=0,last=0,count=0;
function release(){
 if(job)cancelAnimationFrame(job);
 job=0;
 for(const item of queue)item.bitmap.close();
 queue.length=0;rows=[];started=false;credits=count=0
}
function fail(){
 release();
 postMessage({failed:true})
}
function request(){
 if(!job)job=requestAnimationFrame(show)
}
function show(t){
 job=0;
 if(!queue.length)return;
 if(!started){
   if(queue.length<depth&&!queue[queue.length-1].last)return;
   started=true;credits=4;grant(0,true)
 }else credits=Math.min(20,credits+grant(t-last,true));
 last=t;
 if(credits>=4){
   const f=queue.shift(),img=f.bitmap;
   try{
     if(img.width!==surface.width||img.height!==surface.height){
       surface.width=img.width;surface.height=img.height
     }
     ctx.transferFromImageBitmap(img)
   }catch{
     img.close();fail();return
   }
   credits-=4;count++;
   if(timed){
     const stamp=performance.now();
     rows.push([f.tick,t,stamp,performance.timeOrigin+stamp-f.sent])
   }
   if(f.last){
     postMessage({serial,count,tick:f.tick,end:true,rows});release();return
   }
   if(count===1||count%2===0)postMessage({serial,count,tick:f.tick})
 }
 // If the source is temporarily empty the next post restarts the clock.
 // A genuinely late slot remains visible in both timing measurements.
 if(queue.length)request()
}
onmessage=({data:f})=>{
 if(f.surface){
   surface=f.surface;depth=f.depth;timed=f.timed;
   ctx=surface.getContext('bitmaprenderer',{alpha:false});
   if(!ctx||typeof requestAnimationFrame!=='function'){fail();return}
   postMessage({ready:true});return
 }
 if(f.clear){
   release();serial=f.serial;
   if(f.trim){surface.width=surface.height=1}
   return
 }
 if(f.serial!==serial){f.bitmap.close();return}
 if(queue.length>=depth+4){f.bitmap.close();fail();return}
 queue.push(f);
 if(started||queue.length>=depth||f.last)request()
}
