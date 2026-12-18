// Only the observed controller phase, vehicle signals and trip count enter
// the predictor. The road grid, true rut depth and wetness stay outside it.
import {model} from './weights.js';
const rms=a=>Math.sqrt(a.reduce((v,x)=>v+x*x,0)/a.length);
export function estimate(pass,rows){
 const speed=rows.map(p=>p.signedSpeed_mps),c=rows.map(p=>p.compression_m),w=c.flat();
 const out=speed.filter(v=>v>0),back=speed.filter(v=>v<0);
 if(!out.length||!back.length)return null;
 const x=[pass,Math.max(...rows.map(o=>o.payload_kg)),rms(out),rms(back),
   rms(rows.map(o=>o.verticalAccel_mps2)),rms(rows.map(o=>o.roll_rad)),rms(rows.map(o=>o.pitch_rad)),
   rms(w),w.reduce((v,a)=>Math.max(v,Math.abs(a)),0),rms(c.flatMap(a=>[a[0]-a[1],a[2]-a[3],a[4]-a[5]])),
   rms(c.map(a=>.5*(a[0]+a[1])-.25*(a[2]+a[3]+a[4]+a[5])))];
 const mm=x.reduce((s,v,i)=>s+model.weights[i]*(v-model.mean[i])/model.std[i],model.intercept_mm);
 return {pass,mm:Math.round(mm*100)/100,samples:rows.length,payloadKg:x[1],extrapolated:pass>3||x[1]<150||x[1]>3500}
}
export function estimator(){
 let pending=[],old='ready',pass=0;
 const returns=[];
 return {returns,observe(phase,obs){
   if(phase==='haul'&&old!=='haul')pending=[];
   if((phase==='haul'||phase==='return')&&Math.abs(obs.signedSpeed_mps)>.1&&pending.length<1200)pending.push(obs);
   if(phase==='ready'&&old==='return'){
      const p=estimate(++pass,pending);
      if(p)returns.push(p);
      if(returns.length>200)returns.shift();pending=[]
   }
   if(phase==='manual')pending=[];
   old=phase;
 }}
}