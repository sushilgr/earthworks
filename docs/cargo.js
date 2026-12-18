// A load is a list of existing fracture-body IDs. No substitute render mesh,
// pickup teleport, weight bonus or hidden rubble removal at the gate.
import {bunker,belt} from './stock.js';
import {createHauler} from './hauler.js';
const empty=()=>({storedKg:0,storedCount:0,conveyingKg:0,rejectedKg:0,payloadKg:0,loadedKg:0,deliveredKg:0,missedKg:0,overboardKg:0,loadedCount:0,deliveredCount:0,
  peakKg:0,dischargedKg:0,deliveringKg:0,bedImpacts:0,firstContactS:0,lastGateS:0,lastDeliveryS:0});
export function createCargo(){
 const truck=createHauler(),truck2=createHauler(),stats=empty(),items=new Map(),ledger=new Map(),landings=[];
 let time=0,settle=0;
 function reset(plan){
   Object.assign(stats,empty());items.clear();ledger.clear();landings.length=0;time=settle=0;
   truck.reset(plan);truck2.reset(plan);truck2.enabled=!!plan.fleet;
   for(const t of [truck,truck2])Object.assign(t,{carried:0,settledAt:0,stored:0,dispatched:0});
   Object.assign(stats,{eastKg:0,westKg:0});truck.beltSeconds=0;truck.liftRate=0
 }
 function release(a,id,mass){
   if(!truck.enabled)return;
   const key=a.i*2048+id;
   if(!items.has(key)&&!ledger.get(key)?.delivered)items.set(key,{a,id,key,mass,stage:'fall',start:time,vehicle:truck2.enabled&&Math.abs(truck2.x-truck2.homeX)<.7?truck2:truck});
 }
 function updateMass(){
   let kg=0,delivering=0,conveying=0;truck.carried=truck2.carried=0;
   for(const r of items.values()){
     if(r.stage==='bed'){kg+=r.mass;r.vehicle.carried+=r.mass}
     if(r.stage==='leaving')delivering+=r.mass;
     if(r.stage==='belt'||r.stage==='drop')conveying+=r.mass
   }
   stats.conveyingKg=conveying;stats.payloadKg=kg;stats.deliveringKg=delivering;stats.peakKg=Math.max(kg,stats.peakKg)
 }
 function forget(lot){
   for(let j=landings.length-1;j>=0;j--)if(landings[j].lot===lot)landings.splice(j,1);
   for(const [key,r] of items)if(r.a.i===lot)items.delete(key);
   for(const [key,row] of ledger)if(row.lot===lot){
     stats.loadedKg-=row.mass;stats.loadedCount--;
     if(row.delivered){stats.deliveredKg-=row.mass;stats.deliveredCount--}
     if(row.stored){stats.storedKg-=row.mass;stats.storedCount--}
     ledger.delete(key)
   }
   updateMass()
 }
 function advance(dt,cmd,auto,earth,plan){
   if(!truck.enabled||!dt)return;
   const e=earth.excavator,d=earth.dozer;
   time+=dt;
   for(const t of truck2.enabled?[truck,truck2]:[truck]){
   const other=t===truck?truck2:truck;
   const dx=e.tip[0]-t.x,dy=e.tip[1]-t.y,C=Math.cos(t.yaw),S=Math.sin(t.yaw);
   const away=Math.abs(dx*C+dy*S)>2.98||Math.abs(-dx*S+dy*C)>2.06;
   t.beltSeconds=time;
   const before=t.tilt;
   const canMove=(time>t.settledAt&&away)||t.inBay||t.tilt>.001;
   const extra=truck2.enabled?[{x:other.x+1.485*Math.cos(other.yaw),y:other.y+1.485*Math.sin(other.yaw),yaw:other.yaw,hx:3.88,hy:1.32},...(truck.graderBox?[truck.graderBox]:[])]:[];
   const takeover=cmd.manual&&(t.east?'B':'A')===(cmd.unit??'A');
   if(takeover){t.approachGoal=null;t.holdLane=false}
   t.advance(dt,takeover?cmd:cmd.manual||t.east?{}:cmd,auto,t.carried,canMove,[...extra,
     {x:e.x,y:e.y,yaw:e.yaw,hx:2.2,hy:1.56},{x:d.x,y:d.y,yaw:d.yaw,hx:2.65,hy:1.7},plan.site,bunker,belt
   ]);
   plan.vehicleMoved22?.(t.east?4:3);
   t.liftRate=(t.tilt-before)/dt;
   }
 }
 function contact(dt,events){
   if(!truck.enabled||!items.size)return;
   for(const [key,r] of items){
     const t=r.vehicle;
     const {id,a,mass}=r,p=a.p;
     const k=12*id,v=p.bodies,m=a.world;
     const x=m.x+m.c*v[k]-m.s*v[k+1],y=m.y+m.s*v[k]+m.c*v[k+1],z=m.z+v[k+2];
     if(r.stage==='belt'||r.stage==='drop'){
       const line=ledger.get(key);
       if(r.stage==='belt'){
         const code=p.feedBelt(id,dt);
         if(code===2){r.stage='drop';r.air=time}
         if(code===1){r.onBelt=true;a.incoming=true}
       }
       if(r.stage==='drop'&&time-r.air>.28&&x>-2.64&&x<3.35&&Math.abs(y+6.55)<2.32&&z<1.96){
         if(!line.stored){
           stats.storedKg+=mass;stats.westKg+=mass;t.stored+=mass;stats.storedCount++;line.stored=true;
           Object.assign(r.receipt,{stockX:x,stockY:y,stockZ:z,storedAt:time});
           events.push({kind:'dump',kg:mass,x,y,z,vx:-1.2,vy:0,vz:-1.8})
         }
         items.delete(key)
       }else if(time-r.exit>13){stats.rejectedKg+=mass;items.delete(key)}
       continue
     }
     if(r.stage==='settling'){
       if(time-r.landed>.42&&z<.76&&Math.abs(y-t.bayY)<2.65&&x>t.bayX-8&&x<t.bayX-1.1){
          ledger.get(key).stored=true;stats.storedKg+=mass;stats.eastKg+=mass;t.stored+=mass;stats.storedCount++;
          Object.assign(r.receipt,{stockX:x,stockY:y,stockZ:z,storedAt:time});items.delete(key)
       }else if(time-r.landed>7){stats.rejectedKg+=mass;items.delete(key)}
       continue
     }
     if(r.stage==='leaving'){
       // Only offload in the marked receiving strip after leaving the gate
       // and descending to the ground. Count each physical ID once.
       if(z<.76&&time-r.exit>.12){
         const ok=r.inBay&&(t.east?Math.abs(y-t.bayY)<2.53&&x<t.bayX-1.1&&x>t.bayX-7.7:Math.abs(x-t.bayX)<2.53&&y>t.bayY+1.1&&y<t.bayY+7.7);
         const line=ledger.get(key);
         if(ok&&line&&!line.delivered){
           line.delivered=true;stats.deliveredCount++;stats.deliveredKg+=mass;stats.lastDeliveryS=time;
           r.receipt={lot:a.i,id,mass,x,y,z,time,truck:t.east?'B':'A',trip:r.trip};landings.push(r.receipt);r.stage='belt';
           if(t.east){
             // Direct tip onto the separate east recycling apron. Keep the
             // original dynamic body in the solver after it leaves the gate.
             r.stage='settling';r.landed=time;
           }
           events.push({kind:'dump',kg:mass,x,y,z,vx:0,vy:0,vz:-2.9})
         }else if(!ok)stats.overboardKg+=mass;
         if(!['belt','settling'].includes(r.stage))items.delete(key)
       }else if(time-r.exit>4){stats.overboardKg+=mass;items.delete(key)}
       continue
     }
     if(a.account.held.has(id)){items.delete(key);continue}
     const on=r.stage==='bed',h=p.truckBed(id,t,dt,on);
     if(!h){items.delete(key);continue}
     const u=h[0],side=h[1],height=h[2];
     if(!on){
       if(h[5]&&Math.abs(side)<=1.13&&Math.abs(u)<=2.15&&t.tilt<.24){
         r.stage='bed';r.trip=t.trips+1;stats.bedImpacts++;t.settledAt=settle=time+.65;
         if(!stats.firstContactS)stats.firstContactS=time;
         if(!ledger.has(key)){ledger.set(key,{id,lot:a.i,mass,truck:t.east?'B':'A',delivered:false});stats.loadedKg+=mass;stats.loadedCount++}
         events.push({kind:'dump',kg:mass,x,y,z,vx:0,vy:0,vz:-Math.min(9,h[3]/mass)});
       }else if(time-r.start>2.3||z<.7){stats.missedKg+=mass;items.delete(key)}
     }else if(u< -2.16&&t.gate>.42){
       r.stage='leaving';r.inBay=t.inBay;r.exit=stats.lastGateS=time;stats.dischargedKg+=mass;
     }else if(height<.78||Math.abs(side)>1.47||Math.abs(u)>2.6){
       items.delete(key);stats.overboardKg+=mass
     }
     a.incoming=true
   }
   updateMass()
 }
 return {truck,truck2,stats,items,ledger,landings,advance,release,reset,forget,contact}
}
