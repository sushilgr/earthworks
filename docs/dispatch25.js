// Workers receive sensor channels only. This module is the boundary between
// perceived world positions and contact-capable jobs in the simulator.
import {candidates24} from './pick24.js';
import {canDig24} from './dig24.js';
import {zone26,zoneStats26,approach26,choose26,supported26,maxSurveyAge26,maxTrackLag26} from './zones26.js';
import {pushPlan24} from './push24.js';
const r=x=>Math.round(x*1000)/1000;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
export function createSurvey25(){
 const patches=[];let first=-1,last=-1,frames=0,raw=0,withLaser=0;
 function add(v){
   if(!v||!Number.isSafeInteger(v.tick)||v.tick<=last)return;
   if(first<0)first=v.tick;last=v.tick;frames++;
   for(const d of v.detections){
     raw++;
     if(!(d.score>.4&&d.pixels>=1&&Number.isFinite(d.x+d.y+d.z)))continue;
     if(d.lidarHits>0)withLaser++;
     let p=null,best=.34;
     for(const q of patches){
       const ds=distance(q,d);if(ds<best){p=q;best=ds}
     }
     if(p&&p.last===last)continue;
     if(!p){if(patches.length>=250)continue;p={x:d.x,y:d.y,z:d.z,count:0,hits:0,quality:0,max:0,first:last};patches.push(p)}
     const u=1/(1+p.count++);p.x+=(d.x-p.x)*u;p.y+=(d.y-p.y)*u;p.z+=(d.z-p.z)*u;
     p.hits+=d.lidarHits;p.quality+=d.score;p.last=last;
     if(d.score>p.max){p.max=d.score;p.best=d}
   }
 }
 return {add,patches,get stats(){return {first,last,frames,raw,withLaser,tracks:patches.length}}}
}
export function surveyJobs25(y,scan,{zone='all',limit=2,exclude=null,kind=null}={}){
 const summary={...scan.stats},q=y.queue25,used=q.reserved(),zoned=q.zoned||zone!=='all';
 if(exclude)for(const key of exclude)used.add(key);
 const settled=candidates24(y),list=settled.filter(b=>!used.has(b.key));
 if(zoned){summary.zones=zoneStats26(q);summary.outside=0;summary.scope=zone}
 const evidence=[];
 if(summary.frames<2||summary.last>y.clock||y.clock-summary.last>maxSurveyAge26)return {offers:[],summary,reason:'Waiting for fresh frames'};
 // Repeated observations or a corroborated roof return are mandatory.
 // A compact physical association gate prevents an arbitrary nearest object
 // elsewhere in the yard from becoming a job.
 for(const p of scan.patches){
   if(zoned&&!supported26(p.best))continue;
   if(p.count<2||summary.last-p.last>maxTrackLag26||p.quality/p.count<.46)continue;
   if(!p.hits&&p.count<3)continue;
   let best=null,cost=Infinity;
   // Associate before exclusion so a reserved return cannot be reassigned
   // to a close-by unobserved neighbour.
   for(const b of zoned?settled:list){
     const d=distance(b,p);
     if(d>Math.min(.64,b.radius+.13)||Math.abs(b.z-p.z)>b.radius+.09)continue;
     const err=d/Math.max(.22,b.radius+.06);
     if(err<cost){best=b;cost=err}
   }
   if(!best||used.has(best.key))continue;
   const quality=.51*p.quality/p.count+.19*Math.min(p.count/5,1)+.18*Math.min(1,p.hits/5)+.12*(1-Math.min(1,cost));
   const row={b:best,p,quality};
   const old=evidence.findIndex(a=>a.b===best);
   if(old<0)evidence.push(row);else if(evidence[old].quality<quality)evidence[old]=row
 }
 const offers=[],fits=[];
 for(const a of evidence){
   const e=y.earth.excavator,d=y.earth.dozer,b=a.b;
   if(zoned){
     a.zone=zone26(b);
     if(a.zone==='outside'){summary.outside++;continue}
   }
   const range=Math.hypot(b.x-e.x,b.y-e.y),ahead=Math.hypot(b.x-d.x,b.y-d.y);
   if(canDig24(y,b)){
     // A short, straight scoop with room to curl is less likely to pin
     // the bucket against a wall or spill the load during retraction.
     const cross=Math.abs(Math.cos(e.yaw)*(b.y-e.y)-Math.sin(e.yaw)*(b.x-e.x));
     const approach=zoned?approach26(y,b,'dig'):null;
     if(!zoned||approach.ok)fits.push({...a,approach,kind:'dig',utility:a.quality+.28*Math.max(0,1-Math.abs(range-6.6)/1.8)-.04*cross-.13*b.z+.05*Math.min(b.kg/200,1)})
   }
   const blade=ahead<17.8&&pushPlan24(y,b);
   if(blade.ok){
     // Prefer the exposed face of a dense pile over an isolated fragment
     // liable to slip off a blade corner. Count local physical neighbours
     // only after the sensor track has been accepted.
     const support=list.filter(z=>Math.hypot(z.x-b.x,z.y-b.y)<.62&&Math.abs(z.z-b.z)<=.43).length;
     const approach=zoned?approach26(y,b,'push',blade):null;
     if(!zoned||approach.ok)fits.push({...a,approach,kind:'push',utility:a.quality-.04*ahead-.045*b.z+.066*Math.min(6,support)})
   }
 }
 if(zoned)summary.zones=zoneStats26(q,evidence,fits);
 const selected=fits.filter(f=>(!zoned||zone==='all'||zone===f.zone)&&(!kind||f.kind===kind));
 const cap=Number.isFinite(limit)?Math.min(3,Math.max(0,Math.floor(limit))):2;
 // Keep the loader available for the first cut. The second offer prefers
 // an unserved zone, even if that means a second dig on the next survey.
 // When a single job was requested, use history across both tools.
 for(let i=0;i<cap;i++){
   const choices=selected.filter(f=>!used.has(f.b.key)&&!offers.some(a=>distance(a.pick.target,f.b)<1.08));
   let choice;
   if(!zoned){
     choice=choices.filter(f=>f.kind===(i===0?'dig':'push')).sort((a,b)=>b.utility-a.utility)[0];
     if(!choice&&i===0)choice=choices.filter(f=>f.kind==='push').sort((a,b)=>b.utility-a.utility)[0];
     if(offers.some(a=>a.kind===choice?.kind))break
   }else{
     const other=choices.filter(f=>!offers.some(a=>a.source.zone===f.zone));
     const next=other.length?other:choices;
     const unused=next.filter(f=>!offers.some(a=>a.kind===f.kind));
     let ranked=unused.length?unused:next;
     if(i===0&&ranked.length){
       const debt=f=>{const z=summary.zones.find(z=>z.id===f.zone);return z.completed+z.active+z.queued};
       const min=Math.min(...ranked.map(debt));
       const previous=q.pending.at(-1)||q.current||q.completed.at(-1);
       const preferred=previous?.kind==='dig'?'push':'dig';
       if(ranked.some(f=>f.kind===preferred&&debt(f)===min))ranked=ranked.filter(f=>f.kind===preferred)
     }
     choice=choose26(ranked,summary.zones,offers)
   }
   if(!choice)continue;
   const {b,p,quality}=choice,items=[b];
   const near=list.filter(v=>(!zoned||zone26(v)===choice.zone)&&v.key!==b.key&&!used.has(v.key)&&Math.hypot(v.x-b.x,v.y-b.y)<=.62&&Math.abs(v.z-b.z)<=.43).sort((a,c)=>distance(a,b)-distance(c,b));
   let kg=b.kg;
   for(const n of near){if(kg+n.kg<=1500&&items.length<7){kg+=n.kg;items.push(n)}}
   for(const v of items)used.add(v.key);
   const source={type:'sensor',method:'RGB + depth + roof XYZI',tick:p.last,frames:p.count,observed:[r(p.x),r(p.y),r(p.z)],score:r(quality),sigmaM:r(p.best.sigmaM),
    pixels:p.best.pixels,lidarHits:p.hits,contrast:r(p.best.contrast),associationM:r(distance(b,p))};
   if(zoned){
     const {zone,cost,travelM,grade,crossSlope}=choice.approach;
     Object.assign(source,{zone,cost,travelM,grade,crossSlope});
     if(Number.isFinite(p.best.maskScore)){
       source.maskScore=r(p.best.maskScore);source.maskPixels=p.best.maskPixels||0;
       source.method='Learned RGB-D + roof XYZI'
     }
   }
   offers.push({kind:choice.kind,...(zoned?{zone:choice.zone}:{}),pick:{target:b,items,kg,u:p.best.u,v:p.best.v},source})
 }
 const eligible=zoned?new Set(selected.map(f=>f.b.key)).size:selected.length;
 const reason=offers.length?'':summary.outside&&summary.outside===evidence.length?
   'Rubble outside the Front Street work pad':'No reachable rubble confirmed. Try another angle or strike.';
 return {offers,summary:{...summary,associated:evidence.length,eligible,...(zoned?{actions:selected.length}:{})},reason}
}
