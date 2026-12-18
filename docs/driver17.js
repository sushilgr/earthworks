// Output heads predict a signed road-wheel angle and a signed speed command.
// The planner retains path, clearance, emergency stop and actuator authority.
// Neither a vehicle identifier nor the teacher's commands enter inference.
import {fitted} from './driver17weights.js';
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const validMode=x=>x==='reference'?'reference':'learned';
const counters=()=>({ticks:0,learned:0,reference:0,fallbacks:0,forward:0,reverse:0,turns:0,curved:0,speedSum:0,steerSum:0,error2:0});
const empty=()=>({speed:0,steer:0,mode:'idle',distance:0,lateral:0,heading:0,curvature:0,wet:0,load:0});
const round=x=>Math.round(1e5*x)/1e5;
export function observation17(t,q,out={}){
 out.lateral=q.lateral;out.heading=q.heading;out.curvature=q.curvature;
 out.direction=q.direction;out.distance=Math.abs(q.distance);
 out.approach=!!q.approach;out.curved=!!q.curved;
 out.speed=t.speed;out.wet=clamp(t.wetness16??0,0,1);out.load=clamp((t.payload??0)/2500,0,1.6);
 return out
}
export const speedHead=o=>o.approach?'dock':o.curved?'bend':o.direction>0?'forward':'reverse';
export function steeringFeatures(o,x=[]){
 x[0]=o.curvature;x[1]=o.lateral;x[2]=o.direction*o.heading;
 return x
}
export function speedFeatures(o,x=[]){
 x[0]=1;x[1]=o.wet;x[2]=o.load;x[3]=o.wet*o.load;
 return x
}
const linear=(w,o)=>w[0]+w[1]*o.wet+w[2]*o.load+w[3]*o.wet*o.load;
export function predict17(model,o,out={}){
 // Each speed head is fit on a different part of the drive. The lower
 // envelope preserves zero speed at the dock, even on outlying distances.
 const v=model.speed,w=model.steering;
 const top=linear(v[speedHead(o)],o),braking=linear(v[o.approach?'dockBrake':'brake'],o);
 const cap=o.approach?o.distance*v.creep:Infinity;
 const terminal=braking*Math.sqrt(o.distance)*(o.approach?1:model.coast);
 out.speed=o.direction*Math.max(0,Math.min(top,terminal,cap));
 out.steer=clamp(Math.atan(w[0]*o.curvature+w[1]*o.lateral+w[2]*o.direction*o.heading),-.56,.56);
 return out
}
function summary(q){
 const n=q.ticks||1;
 return {ticks:q.ticks,learned:q.learned,reference:q.reference,fallbacks:q.fallbacks,
    forward:q.forward,reverse:q.reverse,curved:q.curved,turns:q.turns,
    meanAbsSpeedMps:round(q.speedSum/n),meanAbsSteerRad:round(q.steerSum/n),rmsLateralM:round(Math.sqrt(q.error2/n))}
}
export function createDriver17(initial='learned',model=fitted){
 let mode=validMode(initial);
 const last={a:empty(),b:empty()},a=counters(),b=counters(),o={};
 function drive(t,q,reference){
   const row=t.east?last.b:last.a,s=t.east?b:a;
   observation17(t,q,o);
   let learned=!!(model&&mode==='learned'&&Number.isFinite(o.speed+o.wet+o.load+o.lateral+o.heading+o.curvature+o.distance)&&Math.abs(o.direction)===1);
   if(learned){
     predict17(model,o,row);
     if(!Number.isFinite(row.speed+row.steer)||row.speed*o.direction<0)learned=false
   }
   if(!learned){
     row.speed=Number.isFinite(reference?.speed)?reference.speed:0;
     row.steer=Number.isFinite(reference?.steer)?reference.steer:0;
     s.reference++;if(mode==='learned')s.fallbacks++
   }else s.learned++;
   row.mode=learned?'learned':'reference';row.distance=o.distance;row.lateral=o.lateral;row.heading=o.heading;
   row.curvature=o.curvature;row.wet=o.wet;row.load=o.load;
   s.ticks++;s.speedSum+=Math.abs(row.speed);s.steerSum+=Math.abs(row.steer);
   if(o.direction>0)s.forward++;else s.reverse++;
   if(o.curved)s.curved++;if(Math.abs(row.steer)>.01)s.turns++;
   if(Number.isFinite(o.lateral))s.error2+=o.lateral**2;
   return row
 }
 function report(){return {mode,model:model?.id||'unavailable',ticks:a.ticks+b.ticks,learned:a.learned+b.learned,
   reference:a.reference+b.reference,fallbacks:a.fallbacks+b.fallbacks,a:summary(a),b:summary(b)}}
 return {drive,last,get mode(){return mode},report,setMode(next){return mode=validMode(next)}}
}
