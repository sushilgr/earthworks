// Reports blocked routes from measured XYZ. Dispatch can change direction,
// but it has no actuator, terrain writer or authority to remove a roadblock.
import {rockHazard19} from './small19.js';
const sq=v=>v*v;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const sh=(t,x,y)=>!t.perimeter&&!t.east&&t.road?.sample?t.road.sample(x,y):-.02;
const id=unit=>({unit,active:false,state:'cruise',reason:'',requested:false,queued:false,tries:0,clears:0,holds:0,proof:0,limitMps:null,rangeM:null,strokeCount:0,detours:0,checks:0,interlocks:0});
const collision=(a,b,margin=.12)=>{
 const c=Math.cos(a.yaw),s=Math.sin(a.yaw),C=Math.cos(b.yaw||0),S=Math.sin(b.yaw||0);
 const x=b.x-a.x,y=b.y-a.y,u=Math.abs(c*C+s*S),v=Math.abs(c*S-s*C);
 return Math.abs(x*c+y*s)<a.hx+b.hx*u+b.hy*v+margin&&Math.abs(y*c-x*s)<a.hy+b.hx*v+b.hy*u+margin&&
   Math.abs(x*C+y*S)<b.hx+a.hx*u+a.hy*v+margin&&Math.abs(y*C-x*S)<b.hy+a.hx*v+a.hy*u+margin
};
const cab=t=>({x:t.x+1.485*Math.cos(t.yaw),y:t.y+1.485*Math.sin(t.yaw),yaw:t.yaw,hx:3.815,hy:1.25});
function state(h,name,reason,cap=0){
 h.state=name;h.active=name!=='cruise';h.reason=reason;h.limitMps=cap;
 if(name==='cruise')h.rangeM=null
}
const chassisGap=(t,x,y,dir)=>dir*((x-t.x)*Math.cos(t.yaw)+(y-t.y)*Math.sin(t.yaw))-(dir>0?5.30:2.33);
export function createSite22(nav,opt){
 const routes=nav.routes,units={A:id('A'),B:id('B')},jobs={},queued={},rocks=[],events=[];
 const requests=[];
 let time=0,serial=0;
 function mark(unit,kind,extra={}){
   if(events.length===160)events.shift();
   events.push({unit,kind,time_s:+time.toFixed(3),...extra});
 }
 // Requests persist after a detour. Only a successful measured
 // reinspection of the same patch can mark an obstruction resolved.
 function request(unit,p,reason){
   let ticket=requests.find(x=>x.unit===unit&&dist(x,p)<.95);
   if(ticket)return ticket;
   ticket={id:++serial,unit,x:p.x,y:p.y,reason,since_s:+time.toFixed(3)};
   requests.push(ticket);mark(unit,'crew requested',{...ticket});return ticket
 }
 function resolve(unit,p){
   const i=requests.findIndex(x=>x.unit===unit&&dist(x,p)<.95);
   if(i>=0){const [ticket]=requests.splice(i,1);mark(unit,'crew request cleared',{id:ticket.id})}
 }
 Object.defineProperty(nav,'crewRequests',{get(){return requests.map(x=>({...x}))}});
 function addRock(r,p,kind){
   if(!r||rocks.length>=4||!Number.isFinite(p.x+p.y+p.yaw))return false;
   if(rocks.some(z=>dist(z,p)<1.1)||Object.values(routes).some(a=>collision({...p,hx:.41,hy:.41},cab(a.t),.38)))return false;
   const o=rockHazard19(r.unit,p.x,p.y,sh(r.t,p.x,p.y),p.yaw);
   Object.assign(o,{massKg:122,anchored:kind==='fixed',vx:0,vy:0,startX:o.x,startY:o.y,travelM:0,workJ:0});
   rocks.push(o);opt.refresh();return o
 }
 function place(r,kind){
   const {t,unit}=r,dir=nav.perimeter?r.direction:t.phase==='haul'?1:0;
   if(!dir||r.stopped||r.sensorStop||r.hazard||Math.abs(t.speed)<.65)return;
   let p;
   if(nav.perimeter){
     if(r.arrived||r.remaining<13)return;
     p=r.l.pose(r.s+(dir>0?12.05:-8.65));
     if(p.k||r.l.pose(r.s).k)return
   }else{
     const s=unit==='A'?4.25-t.y:t.x-7.63;
     if(s>4.1)return;
     const u=s+9.18,v=r.offset*.58+.12;
     p=unit==='A'?{x:7.55+v,y:4.25-u,yaw:-Math.PI/2}:{x:7.63+u,y:4.33+v,yaw:0}
   }
   const o=addRock(r,p,kind);if(!o)return;
   delete queued[unit];units[unit].queued=false;state(units[unit],'cruise','',null);
   mark(unit,'placed',{x:o.x,y:o.y,kg:o.massKg,kindOfTrial:kind})
 }
 // Require fresh bilateral rays through the *observed* patch. Blind,
 // high, sparse or ambiguous coverage never releases the brake.
 function inspect(j,dir,det,p,front){
   const {q,t}=j,c=Math.cos(t.yaw),s=Math.sin(t.yaw);
   let through=0,bits=0,occupied=0,nearby=0;
   for(const cloud of front?[p,front]:[p]){
     const mount=dir<0?-2.43:cloud===p?3.12:5.34;
     const X=t.x+mount*c,Y=t.y+mount*s,H=dir<0?.82:cloud===p?3.16:.68;
     const dx=q.x-X,dy=q.y-Y,R=Math.hypot(dx,dy);
     if(R<.08)continue;
     for(let k=0;k<cloud.length;k+=8){
       const x=cloud[k],y=cloud[k+1],z=cloud[k+2];
       if(!Number.isFinite(x+y+z))continue;
       const a=x-X,b=y-Y,u=(a*dx+b*dy)/R;
       if(u<.03)continue;
       const v=(b*dx-a*dy)/u,ds=sq(x-q.x)+sq(y-q.y);
       const ground=det.localGround(x,y),rel=z-ground;
       if(ds<.62**2&&rel>.152&&rel<2.45)occupied++;
       if(ds<.39**2&&rel>.19)nearby++;
       if(Math.abs(v)>.44)continue;
       const crossing=H+(z-t.z-H)*R/u+t.z-det.localGround(q.x,q.y);
       if((u>R+.25&&crossing<.235&&crossing>-.16)||(ds<.43**2&&Math.abs(rel)<.105)){
         through++;bits|=v<-.022?1:v>.022?2:0
       }
     }
   }
   return {through,bits,occupied,nearby}
 }
 function release(j,why,through){
   const {r,h}=j;
   h.clears++;h.requested=false;r.sensorStop=false;r.lastHazard=null;
   if(!j.bypass)resolve(r.unit,j.q);
   state(h,'resume',why,.95);h.resumeUntil=time+1.25;delete jobs[r.unit];
   mark(r.unit,'verified',{through,proof:h.proof,reason:why})
 }
 function observe(r,dir,det,hits,primary,front,scan){
   const {unit,t}=r,h=units[unit],now=scan.tick/240;
   let j=jobs[unit];
   if(!j){
     // The initial hit and emergency stop come from the normal sensor
     // controller. Confirm the location before requesting a ground crew.
     if(!site.automatic||!r.sensorStop||!det.confirmed||det.stats.mode!=='adaptive'||det.stats.coverageLost||
        !r.lastHazard||!hits.length||r.stopped&&!nav.perimeter||r.arrived)return false;
     if(!nav.perimeter&&unit==='B'&&nav.recovery21?.active)return false;
     const p=hits.find(z=>dist(z,r.lastHazard)<.75);
     if(!p||p.height<.20||p.height>2.5)return false;
     // Operator-scheduled drill zones and mapped work barriers have their
     // own opening schedules and do not generate work orders.
     if(r.hazard&&dist(p,r.hazard)<.80)return false;
     if((r.obstacles||[]).some(o=>dist(p,o)<.95))return false;
     const cluster=hits.filter(z=>dist(z,p)<.67);let x=0,y=0,top=0;
     for(const z of cluster){x+=z.x;y+=z.y;top=Math.max(top,z.height)}
     if(cluster.length<2)return false;
     const q={x:x/cluster.length,y:y/cluster.length};
     const gap=chassisGap(t,q.x,q.y,dir);
     if(gap<0||gap>12)return false;
     j=jobs[unit]={r,t,q,h,dir,observed:0,lastProof:-1,verifyAt:now,born:time};
     h.holds++;h.tries=h.proof=0;h.rangeM=gap;
     state(h,'braking','Confirming obstruction');
     mark(unit,'acquired',{...q,dir,gap,peak:top,returns:cluster.length})
   }
   r.sensorStop=true;h.rangeM=chassisGap(t,j.q.x,j.q.y,j.dir);
   if(Math.abs(t.speed)>.035||now<j.verifyAt||det.stats.coverageLost){
     h.proof=0;return true
   }
   if(now-j.lastProof>.39)h.proof=0;
   if(j.bypass){
     if(dir!==j.bypass||now<=j.change){h.proof=0;return true}
     let count=0,bits=0;
     const c=Math.cos(t.yaw),s=Math.sin(t.yaw);
     for(let k=0;k<primary.length;k+=8){
       const dx=primary[k]-t.x,dy=primary[k+1]-t.y,z=primary[k+2];
       const u=dir*(dx*c+dy*s)-(dir>0?5.30:2.33),v=dy*c-dx*s;
       if(u<.4||u>6.9||Math.abs(v)>1.14||Math.abs(z-t.z)>.135)continue;
       count++;bits|=v<-.15?1:v>.15?2:0
     }
     if(det.confirmed||det.hits.some(p=>p.height>.30)||count<12||bits!==3)h.proof=0;
     else if(++h.proof>=3)release(j,'Alternate direction verified',count);
     j.lastProof=now;return true
   }
   if(j.dir!==dir){state(h,'hold','Route changed during inspection');h.proof=0;return true}
   h.checks++;const m=inspect(j,dir,det,primary,front);
   const empty=m.occupied<2&&m.nearby===0&&!det.confirmed&&!det.retains(r.lastHazard);
   if(empty&&m.through>=5&&m.bits===3){
     h.proof++;j.lastProof=now;state(h,'verifying','Confirming measured clearance');
     if(h.proof>=3)release(j,'Three fresh clear sweeps',m.through);
     return true
   }
   h.proof=0;
   if(m.occupied<2){
     state(h,'verifying','Awaiting a clear view');
     if(now-j.born>8){request(unit,j.q,'Inspect the blind area before restarting');h.requested=true;state(h,'hold','Inspection requested')}
     return true
   }
   if(++j.observed<2){state(h,'waiting','Second stationary observation');return true}
   if(!j.terminal){
     j.terminal=true;h.requested=true;
     request(unit,j.q,'Remove the obstruction and inspect the road');
     const opposite=opt.bypass?.(r,j.q);
     if(opposite&&opposite!==dir){
       j.change=now;j.bypass=opposite;h.detours++;
       state(h,'detour','Checking the alternate route');
       mark(unit,'alternate',{from:dir,to:opposite});return true
     }
     mark(unit,'unresolved',{...j.q});
   }
   state(h,'hold','Road blocked · ground crew requested');
   return true
 }
 const site={units,rocks,events,request,resolve,observe,automatic:true,
   // Scene authoring hook. No request, target or intent is passed to a
   // route. A natural and a staged spill share the same sensor pipeline.
   addLoose(unit,x,y,yaw=0){return addRock(routes[unit],{x,y,yaw},'loose')},
   test(unit='B',kind='loose'){
     if(!routes[unit]||!['loose','fixed'].includes(kind))return false;
     const h=units[unit];
     if(h.active||routes[unit].challengeState!=='off'||routes[unit].arrived)return 'busy';
     if(rocks.length>=4)return 'full';
     h.queued=true;queued[unit]=kind;state(h,'queued','Waiting for a safe approach',null);
     mark(unit,'queued',{trial:kind});return 'queued'
   },
   step(seconds){
     time=seconds;
     for(const unit of ['A','B']){
       const h=units[unit],r=routes[unit];
       if(queued[unit]&&r.arrived){delete queued[unit];h.queued=false;state(h,'cruise','',null);mark(unit,'no safe placement')}
       if(queued[unit])place(r,queued[unit]);
       if(h.state==='resume'&&time>=h.resumeUntil)state(h,'cruise','',null);
       if(jobs[unit])r.sensorStop=true;
     }
   },
   report(){return {automatic:site.automatic,units:{A:{...units.A},B:{...units.B}},crewRequests:nav.crewRequests,rocks:rocks.map(o=>({...o})),events:events.map(o=>({...o}))}}
 };
 return site
}
