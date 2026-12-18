// Front Street coordinates are world metres, Z up. The shared crossover
// starts at the front wall's centre seam and spans one 2.36 m wall bay.
// Footprints describe work areas, not the reach of every tool within them.
const work=(id,label,minX,maxX,x)=>Object.freeze({id,label,minX,maxX,minY:-1.5,maxY:12.96,aim:Object.freeze([x,9,.52])});
export const zones26=Object.freeze([
 work('west','West',-12.96,0,-3.1),work('central','Central',0,2.36,1.18),work('east','East',2.36,12.96,4.0)
]);
export function zone26(b){
 if(!b||!Number.isFinite(b.x)||!Number.isFinite(b.y)||Math.abs(b.x)>12.96||b.y< -1.5||b.y>12.96)return 'outside';
 return b.x<0?'west':b.x<2.36?'central':'east'
}
export const label26=id=>zones26.find(z=>z.id===id)?.label??'Outside pad';
// Tick budgets use the 240 Hz physics clock. The survey's most recent
// exposure and an individual track's most recent sighting differ.
export const maxSurveyAge26=360,maxTrackLag26=384;
export function supported26(d){
 return Number.isFinite(d?.maskScore)&&d.maskScore>=0&&d.maskScore<=1&&Number.isInteger(d.maskPixels)&&d.maskPixels>=2
}
const round=x=>Math.round(x*1000)/1000;
export function zoneStats26(q,evidence=[],fits=[]){
 return zones26.map(({id,label})=>{
   const rows=q.completed.filter(r=>r.zone===id);
   const reachable=fits.filter(f=>f.zone===id);
   return {id,label,observed:evidence.filter(e=>zone26(e.b)===id).length,
     eligible:new Set(reachable.map(f=>f.b.key)).size,
     dig:reachable.filter(f=>f.kind==='dig').length,push:reachable.filter(f=>f.kind==='push').length,
     queued:q.pending.filter(r=>r.zone===id).length,active:Number(q.current?.zone===id),
     completed:rows.length,kg:Math.round(rows.reduce((sum,v)=>sum+v.creditedKg,0)*100)/100,last:rows.at(-1)?.end??-1}
 })
}
const reject=reason=>({ok:false,reason});
// Reach and swept-vehicle clearance are checked separately by the production
// controllers. Check actual contact heights across both tracks, sampling only
// the chassis travel. A boom can reach beyond where its tracks can stand.
export function approach26(y,b,kind,blade){
 const zone=zone26(b);
 if(zone==='outside')return reject('Outside the Front Street work pad');
 const dig=kind==='dig',m=dig?y.earth.excavator:y.earth.dozer;
 const dx=b.x-m.x,dy=b.y-m.y,range=Math.hypot(dx,dy);
 if(!(range>0&&Number.isFinite(range+b.z)))return reject('No measurable approach');
 const ground=y.earth.surface(b.x,b.y),above=b.z-ground;
 if(!Number.isFinite(ground)||above<-.26||above>Math.min(1.38,b.radius+.83))return reject('Target too high or buried');
 if(!dig&&!blade?.ok)return reject(blade?.reason||'No clear blade approach');
 const c=dig?Math.cos(m.yaw):blade.c,s=dig?Math.sin(m.yaw):blade.s;
 const along=dx*c+dy*s,lateral=dy*c-dx*s;
 const travel=dig?(range<=7.6?0:Math.min(3.55,Math.max(0,along-Math.sqrt(Math.max(0,6.93**2-lateral**2))))):blade.stroke;
 const n=Math.max(1,Math.ceil(travel/.5));
 let last=0,grade=0,roll=0;
 for(let i=0;i<=n;i++){
   const dist=i*travel/n,x=m.x+dist*c,v=m.y+dist*s;
   const a=y.earth.surface(x-.93*s,v+.93*c),h=y.earth.surface(x+.93*s,v-.93*c),z=(a+h)/2;
   if(!Number.isFinite(z))return reject('Unmapped ground under the tracks');
   if(i&&travel>.002)grade=Math.max(grade,Math.abs(z-last)*n/travel);
   roll=Math.max(roll,Math.abs(a-h)/1.86);last=z
 }
 if(grade>.45||roll>.32)return reject('Steep approach · grade the track path');
 const turn=dig?Math.abs(Math.atan2(lateral,along)):Math.acos(Math.max(-1,Math.min(1,Math.cos(m.yaw)*c+Math.sin(m.yaw)*s)));
 // Equivalent metres, used only to rank feasible actions, never as a
 // prediction of time, fuel or actual ground distance.
 const cost=round(travel*(dig?2:1)+range*.25+turn*2+grade*6+roll*4+Math.abs(lateral)*.35);
 return {ok:true,zone,cost,travelM:round(travel),grade:round(grade),crossSlope:round(roll)}
}
// A successful offer consumes a turn for its zone. Clearing another zone
// comes first on the next survey, with workload, recency and cost breaking ties.
export function choose26(fits,history,offered,kind){
 const ranked=fits.filter(f=>!kind||f.kind===kind);
 const load=new Map(history.map(z=>[z.id,{n:z.completed+z.queued+z.active,last:z.last}]));
 const used=new Set(offered.map(o=>o.source.zone));
 return ranked.sort((a,b)=>{
   const A=load.get(a.zone),B=load.get(b.zone);
   return (used.has(a.zone)-used.has(b.zone))||A.n-B.n||A.last-B.last||
     (b.utility-.012*b.approach.cost)-(a.utility-.012*a.approach.cost)||a.b.key-b.b.key
 })[0]
}
