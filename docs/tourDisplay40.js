import {tourAudioDelay40} from './audio27.js';

// Five frames at startup leave four spare poses after the first transfer.
// Player input, sensors and free play always use the direct canvas.
const depth=5;
export async function tourDisplay40(canvas,device,timed,repaint){
 if(!globalThis.Worker||!globalThis.OffscreenCanvas||!globalThis.createImageBitmap||
    !canvas.transferControlToOffscreen||!OffscreenCanvas.prototype.transferToImageBitmap)return null;
 let worker,view,source,output,active=false,closed=false;
 let serial=0,sent=0,received=0,tick=-1,scene='',pending=null,timeout=0;
 let log=[],complete=false;
 const acknowledge=value=>{
   if(!pending)return;
   const fn=pending;pending=null;
   clearTimeout(timeout);fn(value)
 };
 function clear(trim=false){
   active=false;tick=-1;scene='';sent=received=0;complete=false;
   if(view)view.style.visibility='hidden';
   acknowledge(false);
   if(!closed)worker.postMessage({clear:true,serial:++serial,trim})
 }
 function dispose(){
   if(closed)return;
   closed=true;clear();worker?.terminate();view?.remove();
   output?.unconfigure();source=output=worker=view=null;log=[];
   document.removeEventListener('visibilitychange',visibility);
   window.removeEventListener('pagehide',dispose);
   tourAudioDelay40(0);
   repaint()
 }
 function suspend(){
   if(closed)return;
   clear(true);log=[];tourAudioDelay40(0);repaint()
 }
 function visibility(){if(document.hidden)suspend()}
 function arm(restart){
   if(closed)return;
   clear();
   if(restart)log=[];
   active=true;
   tourAudioDelay40((depth-1)/60)
 }
 try{
   source=new OffscreenCanvas(1,1);
   output=source.getContext('webgpu');
   if(!output)return null;
   output.configure({device,format:navigator.gpu.getPreferredCanvasFormat(),alphaMode:'opaque',
     usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
   view=document.createElement('canvas');view.id='tourScreen40';view.setAttribute('aria-hidden','true');
   view.style.visibility='hidden';canvas.after(view);
   const surface=view.transferControlToOffscreen();
   worker=new Worker(new URL('./screen40.js?v=pace1',import.meta.url),{type:'module',name:'Earthworks display'});
   const ready=new Promise(ok=>{
     pending=ok;timeout=setTimeout(()=>acknowledge(false),1800)
   });
   worker.onerror=e=>{e.preventDefault();dispose()};
   worker.onmessageerror=dispose;
   worker.onmessage=({data:d})=>{
     if(closed)return;
     if(d.failed){dispose();return}
     if(d.ready){acknowledge(true);return}
     if(d.serial!==serial||!active)return;
     received=d.count;
     view.style.visibility='visible';
     if(d.end){
       if(sent!==received){dispose();return}
       if(timed)log.push({scene,rows:d.rows});
       complete=true;acknowledge(true)
     }
   };
   worker.postMessage({surface,depth,timed},[surface]);
   if(!await ready){dispose();return null}
 }catch{dispose();return null}
 document.addEventListener('visibilitychange',visibility);
 window.addEventListener('pagehide',dispose);
 arm(true);
 return {
   arm,suspend,dispose,
   get active(){return active},
   get records(){return complete&&active?log:null},
   select(name,k){
     if(!active||closed||complete||k===tick)return null;
     if(sent-received>=12||scene&&scene!==name){dispose();return null}
     scene=name;tick=k;
     return this
   },
   texture(w,h){
     if(!active)return null;
     try{
       if(source.width!==w||source.height!==h){source.width=w;source.height=h}
       return output.getCurrentTexture()
     }catch{dispose();return null}
   },
   push(){
     if(!active)return;
     let bitmap;
     try{
       bitmap=source.transferToImageBitmap();
       const last=tick===(scene==='city'?2880:5280);
       const stamp=timed?performance.timeOrigin+performance.now():0;
       worker.postMessage({serial,tick,bitmap,last,sent:stamp},[bitmap]);
       sent++
     }catch{
       bitmap?.close();dispose()
     }
   },
   drain(){
     if(!active||complete||!sent)return Promise.resolve(complete);
     return new Promise(ok=>{
       pending=ok;
       timeout=setTimeout(dispose,500)
     })
   }
 }
}
