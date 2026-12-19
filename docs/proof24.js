// Reproducible inputs for browser measurements. Query the projected pile just
// as a pointer would. A changed pile must fail the test, never move a body.
import {candidates24,pick24,project24} from './pick24.js';
import {canDig24} from './dig24.js';
import {pushPlan24} from './push24.js';
export function proof24(y,view,aspect,variant='spill'){
 const j=y.order24,f=y.clock/4;
 if(f===0)j.strike();
 if(f===610)j.mark();
 if(f===675){
   const list=candidates24(y),shovel=variant!=='push',e=shovel?y.earth.excavator:y.earth.dozer;
   const picks=[];
   // Work from the front of the settled pile. Require an unobscured
   // click and a physically feasible approach, even after topology changes.
   for(const b of list){
     const p=project24(view,aspect,b.x,b.y,b.z);
     const h=p&&pick24(y,view,aspect,...p);
     if(h?.target.key!==b.key||!(shovel?canDig24(y,h):pushPlan24(y,h).ok))continue;
     const dist=Math.hypot(b.x-e.x,b.y-e.y);
     const score=.55*Math.abs(b.x-e.x)+.49*Math.abs(dist-(shovel?7.23:8.07))+2*b.z+.00067*Math.abs(b.kg-113);
     picks.push({h,score});
   }
   picks.sort((a,b)=>a.score-b.score||a.h.target.key-b.h.target.key);
   if(!picks.length||!j.select(picks[0].h))throw Error('No reachable fragment visible to the operator')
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
