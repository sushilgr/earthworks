// Reproducible inputs for browser measurements. Query the projected pile just
// as a pointer would. A changed pile must fail the test, never move a body.
import {candidates24,pick24,project24} from './pick24.js';
export function proof24(y,view,aspect,variant='spill'){
 const j=y.order24,f=y.clock/4;
 if(f===0)j.strike();
 if(f===610)j.mark();
 if(f===675){
   const b=candidates24(y).find(b=>b.lot===1&&b.body===(variant==='push'?282:360));
   if(!b)throw Error('No expected fracture in the live pile');
   const p=project24(view,aspect,b.x,b.y,b.z),hit=p&&pick24(y,view,aspect,...p);
   if(hit?.target.key!==b.key||!j.select(hit))throw Error('Marked body occluded or absent')
 }
 if(f===720&&!j.dispatch(variant==='push'?'push':'dig'))throw Error('Dispatch rejected by live preflight');
 if(variant==='spill'){
   if(j.stage==='swing'&&j.op.age>.07&&j.takeoverAt===undefined){j.takeoverAt=f;j.intervene()}
   if(j.phase==='manual'&&f<j.takeoverAt+99)return {curl:1,holdCycle:true};
   if(f===j.takeoverAt+99)j.resume()
 }else{
   if(f===840)j.intervene();
   if(f===900)j.resume();
   if(f>=840&&f<850)return variant==='push'?{throttle:.25}:{boom:.15}
 }
 return {}
}
