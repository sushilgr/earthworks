// Distinct, unrolled lenses for Front Street. The solver clock is the only
// playhead. Cuts are tied to machine events. Easing only affects the view.
import {world} from './world.js';
import {orderView24} from './desk24.js';
const mix=(a,b,t)=>a+(b-a)*t;
const fade=(v)=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};
const vec=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
const pose=(eye,aim,fov)=>({eye,aim,fov});
const surveyAspect=1800/933;
const loading=new Set(['swing','over','release','weigh','retract','return','park']);
export function director27(y,quiet=false){
 let last=null,cut='',begin=0,prev=0,draws=0,maxMove=0;
 const cuts=[];
 function reset(){last=null;prev=begin=draws=maxMove=0;cut='';cuts.length=0}
 function compose(key,calc,hard=false){
   const now=y.clock,change=key!==cut||now<prev;
   if(change){
     begin=now;cut=key;last=null;
     if(cuts.length===96)cuts.shift();
     cuts.push({tick:now,shot:key})
   }
   if(last&&now===prev)return last;
   const a=quiet?0:(now-begin)/240,v=calc(a),dt=(now-prev)/240;
   if(last&&!hard&&dt>0&&dt<.35){
     // Dampen solved contacts and chassis pitch without delaying the strike.
     const k=1-Math.exp(-dt*(key==='impact'?17:7.8));
     v.aim=vec(last.aim,v.aim,k);v.eye=vec(last.eye,v.eye,k);v.fov=mix(last.fov,v.fov,k);
     maxMove=Math.max(maxMove,Math.hypot(...v.eye.map((x,i)=>x-last.eye[i])))
   }
   draws++;prev=now;last=v;return v
 }
 function view(phase){
   const j=y.order24,e=y.earth.excavator,d=y.earth.dozer,t=y.truck,sec=y.clock/240;
   if(!j)return null;
   if(phase==='ready')return compose('arrival',()=>pose([16.7,-16.6,8.6],[-4.7,6.4,3.7],.339));
   if(phase==='complete')return compose('wrap',()=>pose([14.8,-15.3,12.8],[-1.6,4.5,2.3],.373));
   // Exactly the calibrated, steady overhead view for every survey exposure.
   if(y.survey25)return compose('survey',()=>orderView24(y,0,.24,1,surveyAspect),true);
   if(j.route){
     const tip=t.phase==='tip'||t.phase==='lower';
     if(tip)return compose('tip',a=>pose([t.x-11.75,t.y-5.1+1.3*fade(a/5),4.65+1.4*fade(a/4)],[t.x-.22,t.y+.75,1.9+t.tilt*.93],.352));
     if(t.phase==='return'||j.phase==='complete'||t.phase==='ready'&&cut==='return')return compose('return',a=>{
       const u=fade(a/7);return pose([t.x+9.6,t.y+5.5+3*u,5.15+2.2*u],[t.x-.45,t.y+1.22,1.72],.366)
     });
     return compose('haul',a=>{
       const u=fade(a/6);return pose([t.x+9.7+1.32*u,t.y-7.25+4.4*u,3.2+1.45*u],[t.x,t.y-1.12,1.66],.348)
     })
   }
   if(j.kind==='push'){
     if(['withdraw','parking','done'].includes(j.stage)||cut==='clear')return compose('clear',a=>{
       const u=fade(a/5);return pose([d.x-3.8-u*1.68,d.y-8.2-2*u,6.4+u*1.4],[d.x+.26,d.y+1.6,1.22],.371)
     });
     if(j.stage==='push'||d.y>4.5)return compose('blade',a=>pose([Math.max(-5.26,d.x-3.9),d.y-1.09,4.35+.33*fade(a/3)],[d.tip[0]-.11,d.tip[1]-.72,Math.max(.88,d.tip[2]+.69)],.432));
     return compose('approach',a=>{
       const u=fade(a/8);return pose([d.x-6.9-u*1.7,d.y-6.85+1.6*u,4.44+u*1.15],[d.x+.3,d.y+1.5,1.14],.38)
     })
   }
   if(j.kind==='dig'){
     if(loading.has(j.stage)||cut==='bay'){
       if(cut==='bay'||['return','park','done'].includes(j.stage))return compose('bay',a=>pose([15.6+.5*fade(a/4),-6.7,6.4],[5.45,2.95,1.88],.367));
       return compose('load',a=>{
         const u=fade(a/4.3);return pose([13.9-u*1.4,-2.45+.9*u,7.65+.35*u],[5.46+.98*u,3.22+.74*u,2.3],.365)
       })
     }
     if(['bite','scoop','curl','lift','back','wait'].includes(j.stage)){
       return compose('bucket',a=>{
         const u=fade(a/4);return pose([e.x-5.33-.65*u,4.13-.98*u,3.22+1.2*u],[mix(e.x,e.tip[0],.81),mix(e.y,e.tip[1],.80),Math.max(.98,e.tip[2]*.72+.51)],.378)
       })
     }
     return compose('dig',a=>pose([11.7,-2.2+fade(a/4),5.64],[e.x,4.73,1.87],.363))
   }
   if(y.queue25.completed.length)return compose('pad',a=>pose([9.3,-9.7,10.7],[-.8,3.8,1.2],.413));
   const ball=world(y.plan.site,...y.crane.state.ball);
   if(sec<1.48)return compose('draw',a=>pose([13.88-a*.29,-13.6+.68*a,8.5-.24*a],[-2.85,5.81,4.15],.353));
   if(sec<5.95)return compose('impact',a=>{
     const u=fade(a/4.4);return pose([-5.62+.94*u,.68+1.45*u,3.04+.61*u],[.71+.29*ball[0],mix(6.55,8.35,u),1.09+.42*ball[2]],.39)
   });
   return compose('break',a=>{
     const u=fade(a/4);return pose([-3.6-u*1.3,-.48-u*2.7,5.46+u*1.73],[.36,8.93,3.68+.43*u],.369)
   })
 }
 return {view,reset,get shot(){return cut},report:()=>({cuts:[...cuts],draws,maxMove,aspect:surveyAspect})}
}
