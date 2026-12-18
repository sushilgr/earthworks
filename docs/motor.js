// Tracks, implements, loose material and hauler. All triggers come from
// solved motion, pressure, contact or changes in the mass ledger.
import {channel27,clamp27 as sat} from './audio27.js';
import {random27} from './audio27-bank.js';
const abs=x=>Math.abs(x||0);
export function makeMotor(){
 const bus=channel27(['motor','torque','oil','treads','scrape','pour','tyres']);
 const {play,tune}=bus,rand=random27(684035);
 const travel=[0,0],phase=[0,.42];
 let prev=-1,gen=-1,ctl=-1,rock=-1,drop=-1,brake=-1,bed=-1,track=-1,change=-1;
 let loaded=0,landed=0,bucket=0,dragging=0,lastMachine,pressure=0;
 const trailer=()=>({kg:0,tilt:0,speed:0,gear:'N',hard:false,vehicle:null});
 const A=trailer(),B=trailer();
 function reset(){
   prev=gen=ctl=rock=drop=brake=bed=track=change=-2;
   loaded=landed=bucket=dragging=pressure=0;phase[0]=0;phase[1]=.42;
   A.vehicle=B.vehicle=lastMachine=null;bus.reset()
 }
 function haul(t,old,stamp,pan,near){
   if(!t?.enabled)return;
   const wt=t.carried||0,d=t.traction19,speed=abs(t.speed);
   const volume=near?1:.33;
   if(t===old.vehicle){
     const delta=wt-old.kg;
     if(delta>1&&stamp-bed>.071){
       const a=sat(Math.sqrt(delta/360));
       play('steel',volume*(.104+.21*a),.69+.27*rand(),pan);
       play('stone',volume*(.077+.163*a),.86+.22*rand(),pan,.049);bed=stamp
     }else if(delta<-1&&t.tilt>.06&&stamp-bed>.079){
       play('gravel',volume*(.122+.14*sat(-delta/260)),.66+.26*rand(),pan);
       play('steel',.099*volume,.87,pan,.092);bed=stamp
     }
     if(old.tilt>.0001&&t.tilt<=.0001)play('steel',volume*.166,.83,pan);
     if(t.tilt>.002&&old.tilt<=.002)play('catch',volume*.076,.71,pan);
     if(old.speed>.16&&speed<.16&&stamp-brake>1.1){
       play('release',volume*.043,.76+.14*rand(),pan);brake=stamp
     }
     if(speed>.3&&d?.gear&&old.gear!==d.gear&&stamp-change>.58){
       play('shoe',volume*.062,.67+.10*rand(),pan);change=stamp
     }
     const hard=abs(t.vz)>.38&&speed>.85;
     if(hard&&!old.hard&&stamp-track>.21){
       play('steel',volume*.059,.58+.12*rand(),pan);track=stamp
     }
     old.hard=hard
   }
   old.vehicle=t;old.speed=speed;old.tilt=t.tilt;old.kg=wt;old.gear=d?.gear
 }
 function update(s,c={},dt=1/60,yard=null,commands=null){
   if(!s)return;
   if(prev>=0&&(gen!==s.generation||s.time<prev))reset();
   if(prev===s.time||!bus.tick())return;
   const first=prev<0,t=bus.now,sec=sat(first?dt:s.time-prev,.001,.2);
   // Prefer the machine currently driving the job. A parked excavator
   // remains the soil solver's active state during truck and crane shots.
   const unit=yard?.active??(s.machine==='dozer'?1:0),a=yard?.truck,b=yard?.truck2;
   const truck=unit===3&&a?.enabled?(b?.enabled&&b.traction19?.manual&&!a.traction19?.manual?b:a):null;
   const op=yard?.earth?.[unit===1?'dozer':unit===0?'excavator':s.machine]||s;
   if(commands?.[op.machine])c=commands[op.machine];
   const fresh=first||lastMachine!==op,dozer=op.machine==='dozer',dq=op.dq,pres=op.pressure;
   const speed=sat((abs(op.leftSpeed)+abs(op.rightSpeed))/2.42),drive=sat(abs(op.driveForceN)/78000);
   const arm=dozer?sat(abs(op.bladeSpeed)*1.68+abs(op.tiltRate)*2.73):
     sat(abs(dq?.[0])*1.46+abs(dq?.[1])*.98+abs(dq?.[2])*.63+abs(op.slewRate)*.46);
   const valve=sat(abs(c.boom)+abs(c.stick)+abs(c.curl)+abs(c.lift)+abs(c.tilt)+abs(c.slew));
   const psi=dozer?sat(abs(op.bladePressurePa)/26000000):sat(Math.max(abs(pres?.[0]),abs(pres?.[1]),abs(pres?.[2]))/31000000);
   const drag=sat(dozer?abs(op.forceN)/56000:abs(op.resistanceN)/23000);
   const cutting=sat(abs(op.cuttingKgS)/(dozer?3750:1550));
   const working=sat(.52*speed+.29*drive+.61*arm+.37*drag+.22*valve+.082*sat(abs(c.throttle)+abs(c.steer)));
   let oil=sat(.72*arm+.2*valve+.27*drag+.42*psi*sat(arm+valve+drag));
   const trickle=fresh?0:sat((bucket-op.bucketKg)/(1350*sec));
   const impact=fresh?0:sat((op.depositedKg-landed)/(1560*sec));
   const poured=dozer?0:sat(.31*sat(op.airKg/275)+.58*trickle+.52*impact);
   let contact=0,scatter=0;
   if(yard?.rubble?.events)for(const e of yard.rubble.events){
     if(e.kind==='scoop'||e.kind==='blade')contact+=e.kg;
     if(e.kind==='dump'||e.kind==='spill')scatter+=e.kg
   }
   dragging=Math.max(dragging*Math.exp(-sec/.13),sat(contact/295));
   const grind=sat(.57*cutting+.67*drag+.64*dragging+.17*speed*sat(op.wedgeKg/2200));
   const close=unit<2?1:unit===3?.33:.17;
   const wheel=truck?.traction19,lift=sat(abs(truck?.tiltRate)*4);
   const demand=truck?sat(.62*abs(wheel?.throttle)+.3*abs(wheel?.driveN)/30000+.63*lift):working;
   loaded+=(demand-loaded)*(1-Math.exp(-sec/.136));
   if(truck)oil=lift;
   if(first||t-ctl>=.026){
     const on=truck?wheel?.ignition===false?0:1:close;
     const pitch=truck?sat((wheel?.engineRPM||670)/760+.42*lift,.78,2.81):(dozer?.934:1.028)+.69*loaded-.075*drag;
     tune('motor',on*(.103+.082*loaded),pitch,.094);
     tune('torque',on*(.012+.123*loaded),pitch,.094);
     tune('oil',on*.056*oil,truck?.77+.52*lift:.78+.53*arm+.22*psi,.079);
     tune('treads',close*(.094+.017*sat(op.slip))*speed,.56+.92*speed,.051);
     tune('scrape',close*.119*grind,.74+.34*cutting+.15*speed,.055);
     tune('pour',close*.133*poured,.74+.34*poured,.066);
     const road=sat(abs(truck?.speed)/4.5);
     tune('tyres',road*(.078+.027*sat(wheel?.maxSlip)),.52+.83*road,.064);
     ctl=t
   }
   if(!fresh&&pressure>.49&&oil<.19&&t-brake>.6){
     play('release',.027*(truck?1:close),1.23,-.22);brake=t
   }
   for(let h=0;h<2;h++){
     const distance=(h?op.rightDistance:op.leftDistance)||0;
     if(!fresh)phase[h]+=abs(distance-travel[h])/.201;
     travel[h]=distance;
     if(phase[h]>=1){
       phase[h]%=1;
       play('shoe',close*(.037+.048*speed+.026*drive)*(.56+.43*rand()),.71+.23*speed+.25*rand(),h?.38:-.38)
     }
   }
   const pan=sat(((op.tip?.[1]||0)-(op.y||0))*.064,-.42,.42);
   if(grind>.12&&t-rock>.178-.061*grind){
     play('gravel',close*(.038+.113*grind),.72+.42*rand(),pan+.3*(rand()-.5));rock=t
   }
   if((scatter>0||!dozer&&impact>.033)&&t-drop>.092){
     play('stone',close*(.051+.168*Math.sqrt(Math.max(impact,sat(scatter/350)))),.71+.43*rand(),pan);drop=t
   }
   haul(a,A,t,.21,truck===a||unit===0);haul(b,B,t,-.38,truck===b);
   pressure=oil;landed=op.depositedKg;bucket=op.bucketKg;gen=s.generation;prev=s.time;lastMachine=op
 }
 return {enable(on){if(!on)reset();return bus.enable(on)},reset,update}
}
