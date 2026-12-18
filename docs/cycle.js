// Joint-space targets in degrees. Only the operator inputs are driven here.
// All excavation, contact, bed loading, unloading and weighing are physical.
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const loaderKeys=[
 [0,42,-36,-57,0],[2,27,-76,-38,0],[3.1,21,-81,-50,0],[4.25,21,-88,-72,0],
 [5.2,27,-95,-94,0],[6.5,39,-101,-107,0],[8.75,41,-101,-107,-57],
 [9.35,41,-96,-94,-57],[11.25,39,-88,9,-57],[11.85,39,-88,9,-57],
 [12.8,39,-87,-39,-57],[15,42,-96,-57,0],[16,42,-96,-57,0]
];
function sweep(t,e,cycle){
 let i=1;while(t>loaderKeys[i][0])i++;
 const p=i===1&&cycle.attempt>1?[0,42,-96,-57,0]:loaderKeys[i-1],q=loaderKeys[i],u=(t-p[0])/(q[0]-p[0]);
 const w=clamp((t-6.5)/1.76,0,1)*clamp((15.4-t)/2.16,0,1);
 const extra=9.5*w;
 // Offset the next cut toward the thicker part of the mound. Fade to a
 // common unloading pose only after the teeth clear the pile.
 const yaw=cycle.cutDeg*clamp(t/1.5,0,1)*(1-clamp((t-6.5)/1.76,0,1));
 const goal=i=>(p[i]+(q[i]-p[i])*u+(i===1?extra:i===2?-extra:i===4?yaw:0))*Math.PI/180;
 const axis=(k,rate)=>clamp((5.8*(goal(k+1)-e.q[k])-.38*e.dq[k])/rate,-.97,.97);
 return {boom:axis(0,.46),stick:axis(1,.68),curl:axis(2,1.03),slew:clamp(2.45*(goal(4)-e.slew)-.24*e.slewRate,-1,1)}
}
// An empty scoop is not a trip. Look for loose, slow, bucket-sized
// fragments in reachable swaths rather than repeating a depleted cut.
function findCut(yard,last){
 const e=yard.earth.excavator;
 const angles=[0,5,10,-5,-10],weights=angles.map(()=>0);
 for(let lot=0;lot<yard.cranes.length;lot++){
   const f=yard.cranes[lot].projectiles;
   if(!f.length)continue;
   const p=yard.plan.lots[lot].site,c=Math.cos(p.yaw),s=Math.sin(p.yaw);
   for(let k=0;k<f.length;k+=9){
     const m=Math.abs(f[k+8]);
     if(m>500||f[k+7]>.69||f[k+3]+(p.z||0)>1.4||yard.cargo.ledger.has(lot*2048+f[k]))continue;
     const x=p.x+c*f[k+1]-s*f[k+2]-e.x,y=p.y+s*f[k+1]+c*f[k+2]-e.y;
     const r=Math.hypot(x,y);
     if(r<5.7||r>7.8||f[k+4]**2+f[k+5]**2+f[k+6]**2>4)continue;
     const heading=Math.atan2(y,x)-e.yaw;
     for(let j=0;j<angles.length;j++){
       const a=heading-angles[j]*Math.PI/180;
       if(Math.cos(a)<0)continue;
       weights[j]+=m*Math.max(0,1-Math.abs(r*Math.sin(a))/.78);
     }
   }
 }
 let choice=last?0:5,best=0;
 for(let j=0;j<angles.length;j++)if(angles[j]!==last&&weights[j]>best){choice=angles[j];best=weights[j]}
 return choice
}
export function crewCycle(yard,keys,n){
 const s=yard.cycle??={start:13.45,done:false,phase:'demolish',age:0,attempt:1,awaitTrip:1,cutDeg:0,loads:[],weighedKg:0,waiting:false};
 const {truck:t,runTime:u,earth:{excavator:e,dozer:d},cargo:{stats:f}}=yard;
 keys.excavator={holdCycle:true};
 keys.dozer=u>5.4&&u<10.1?{throttle:1}:{holdCycle:true};
 if(u>11.5&&u<13.1)keys.excavator={stick:1};
 if(u>19)keys.crane={};
 if(u>10.4&&u<13.5)keys.dozer={throttle:-.86,lift:.12};
 if(u>=13.5&&u<22.5)keys.dozer={throttle:u>15.2?.97:0,lift:clamp(6*(.038-d.tip[2])-.7*d.bladeSpeed,-1,1)};
 if(u<=s.start)return;
 if(yard.fleet?.enabled)return fleetLoad(yard,keys,s,u,e);
 const home=(t.phase==='ready'||t.phase==='manual')&&Math.hypot(t.x-t.homeX,t.y-t.homeY)<.5&&Math.abs(t.speed)<.12&&t.tilt<.01;
 // Begin digging while the empty truck reverses. Only a weighed, landed
 // load counts. Never infer a delivery from how long the truck was away.
 if(!s.done&&u-s.start>=16&&(t.phase==='return'||home)&&!f.payloadKg){
   const arrived=t.trips>=s.awaitTrip,kg=f.deliveredKg-s.weighedKg;
   if(arrived&&kg>.001){
     s.loads.push({trip:t.trips,massKg:kg,time:f.lastDeliveryS});
     s.weighedKg=f.deliveredKg;
     s.awaitTrip=t.trips+1;
   }
   if(s.loads.length>=3){
     if(home)s.done=true;
   }else if(arrived||home){
     s.cutDeg=arrived&&kg>.001?10:findCut(yard,s.cutDeg);
     s.start=u;s.attempt++;s.awaitTrip=t.trips+1;
   }
 }
 // If ruts slow the approach, hold the loaded bucket above the source
 // until the truck is safely parked. Resume the same trajectory afterwards.
 s.waiting=!s.done&&!home&&(s.waiting||s.age<6.5)&&u-s.start>=6.5;
 if(s.waiting)s.start=u-6.5;
 const age=s.age=s.waiting?6.5:Math.min(15.9,u-s.start);
 keys.excavator=sweep(age,e,s);
 s.phase=s.done?'done':s.waiting?'wait':age<4.5?'scoop':age<6.5?'lift':age<9.35?'swing':age<12.8?'load':t.phase;
}

// Each scoop can start before the next truck parks. The loaded bucket
// waits above the cut, with no release until the reserved bed is stationary.
function fleetLoad(yard,keys,s,u,e){
 const fleet=yard.fleet,f=yard.cargo.stats;
 s.goal=4;
 if(!s.started){s.started=true;s.target='A';s.baseKg=0;s.baseTrips=0;s.baseCount=0}
 const t=s.target==='A'?yard.truck:yard.truck2;
 const arrived=t.trips>s.baseTrips;
 const released=f.loadedCount>s.baseCount;
 if(u-s.start>=16&&!s.done&&s.loads.length<s.goal){
   if(arrived&&f.deliveredKg>s.baseKg+.01&&t.carried<.01&&!Array.from(yard.cargo.items.values()).some(r=>r.stage==='leaving')){
     const massKg=f.deliveredKg-s.baseKg;
     s.loads.push({truck:s.target,trip:t.trips,massKg,time:f.lastDeliveryS});
     s.weighedKg=f.deliveredKg;s.baseKg=f.deliveredKg;s.baseCount=f.loadedCount;
     s.target=s.target==='A'?'B':'A';s.baseTrips=s.target==='A'?yard.truck.trips:yard.truck2.trips;
     s.start=u;s.attempt++;s.cutDeg=s.loads.length===1?10:findCut(yard,s.cutDeg)
   }else if(!released&&fleet.atLoader&&fleet.active===s.target){
     s.start=u;s.attempt++;s.cutDeg=findCut(yard,s.cutDeg)
   }
 }
 if(s.loads.length===s.goal){
    s.phase=fleet.service?'service':'return';s.waiting=false;
    if(!fleet.service&&yard.truck.phase==='ready'&&yard.truck2.phase==='ready'&&yard.truck2.x>12.3&&Math.abs(yard.truck.y-4.25)<.1&&
       !yard.cargo.items.size&&Math.abs(f.storedKg-s.weighedKg)<.01&&(!fleet.policy.requested)&&yard.log.predictions.length>=yard.truck.trips){
       s.done=true;s.phase='done'
    }
    return
 }
 const home=fleet.active===s.target&&fleet.atLoader;
 s.waiting=!home&&(s.waiting||s.age<6.5)&&u-s.start>=6.5;
 if(s.waiting)s.start=u-6.5;
 const age=s.age=s.waiting?6.5:Math.min(15.9,u-s.start);
 keys.excavator=sweep(age,e,s);
 s.phase=s.waiting?'wait':age<4.5?'scoop':age<6.5?'lift':age<9.35?'swing':age<12.8?'load':t.phase
}
