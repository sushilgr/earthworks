import {channel27,clamp27 as sat} from './audio27.js';
import {random27} from './audio27-bank.js';
const abs=x=>Math.abs(x||0);

// The mobile crane and the destructible lots have separate solvers. Listen to
// both. A contact belongs to one audible cluster, even if adjacent facades
// break together or several simulation substeps precede a single audio tick.
export function makeSound(){
 const bus=channel27(['quay','patter','motor','torque','oil','winch','treads']);
 const {play,tune}=bus,rand=random27(927143),heard=new WeakSet();
 let time=-1,gen=-1,cable,angle,held,tension,impacts,work,failed,ctl;
 let crush=0,rubble=0,snap,stone,line,hit,chipPan=0,stonePan=0;
 let bird,bell,horn;
 function reset(){
   time=gen=-1;ctl=snap=stone=line=hit=-2;
   crush=rubble=chipPan=stonePan=0;
   bus.reset()
 }
 function harbor(t,yard){
   const rain=sat(yard?.weather?.rain),wet=sat(yard?.weather?.wet);
   tune('quay',.064+.012*wet,.98+.046*wet,.61);
   tune('patter',.043*rain**1.3,.92+.21*rain,.34);
   // Vary calls and panning. Long rests leave room for the foreground tools.
   if(t>=bird){
     const side=(rand()-.5)*1.46,rate=.86+.22*rand(),g=.026*(1-.67*rain);
     if(rand()<.68){
       play('gull',g,rate,side,0,false);
       if(rand()<.56)play('gull',g*.58,rate*.93,side+.07,.74,false)
     }else{
       play('bird',g*.72,rate,side,0,false);
       play('bird',g*.57,rate*1.14,side,.26,false);
       if(rand()<.6)play('bird',g*.49,rate*1.03,side,.54,false)
     }
     bird=t+9+rand()*16
   }
   if(t>=horn){play('horn',.038+.008*wet,.88+.1*rand(),-.41,0,false);horn=t+46+rand()*26}
   if(t>=bell){
     const rate=.91+.09*rand();
     play('bell',.029,rate,.58,0,false);
     if(rand()<.52)play('bell',.016,rate*.992,.52,1.52,false);
     bell=t+27+rand()*17
   }
 }
 function update(s,events,input={},dt=1/60,yard=null){
   if(!s)return;
   if(time>=0&&(s.generation!==gen||s.time<time))reset();
   if(time===s.time||!bus.tick())return;
   const t=bus.now,first=time<0;
   if(first){
     bird=t+6.7+rand()*1.7;bell=t+13+rand()*3;horn=t+24+rand()*6;
     ctl=snap=stone=line=hit=-2
   }
   const sec=sat(first?dt:s.time-time,.001,.25);
   const winch=first?0:sat(abs(s.cable-cable)/(1.55*sec)),luff=first?0:sat(abs(s.angle-angle)/(.205*sec));
   const force=sat(s.tension/120000),swing=sat(abs(s.slewRate)/.41),stress=sat(s.tagForceN/42000);
   const travel=sat(abs(s.travelSpeed)*.72+abs(s.yawRate)*1.52);
   const lift=sat(.44*swing+.68*luff+.73*stress+.65*winch*(s.freeSpool?.1:1)+
     .12*sat(abs(input.winch)+abs(input.luff)+abs(input.slew)));
   const load=sat(lift+.52*travel);
   if(first||t-ctl>=.026){
     const near=!yard||yard.active===2?1:.16;
     const rpm=.93+.485*load+.039*force;
     tune('motor',(.10+.06*load)*near,rpm,.126);
     tune('torque',(.012+.088*load)*near,rpm,.126);
     tune('oil',.044*lift*near,.84+.5*lift+.14*stress,.071);
     tune('winch',near*(.064*winch+.02*stress)*(.83+.21*force),.67+.59*winch+.18*force,.056);
     tune('treads',.093*travel*near,.51+travel,.06);
     harbor(t,yard);ctl=t
   }
   if(!first&&t-line>.31&&((held&&!s.triggerHeld)||(tension<8000&&s.tension>51000))){
     play('catch',.091+.093*force,.74+.21*rand(),-.17);line=t
   }
   let impulse=0,pan=0,fall=0,landings=0,loose=0;
   let totalWork=s.fractureWorkJ||0,totalBonds=s.failedBonds||0;
   // Aggregate distinct real fracture and landing pulses in one pass. Do
   // not replay an idled island's last event buffer or duplicate a ball hit.
   const islands=yard?.block?.islands;
   const count=islands?.length||0;
   for(let k=-1;k<count;++k){
     const lot=k<0?null:islands[k];
     if(lot){totalWork+=lot.p.state.fractureWorkJ||0;totalBonds+=lot.p.state.failedBonds||0}
     if(lot?.idle)continue;
     const e=lot?lot.p.events:events;
     const off=lot?sat((lot.cx-yard.plan.site.x)*.041,-.57,.57):0;
     for(let i=0;i+4<(e?.length||0);i+=5){
       const amt=e[i+3],side=off+(e[i]-9.48)*.083,kind=e[i+4];
       if(kind===0&&amt>impulse){impulse=amt;pan=side}
       else if(kind===1){loose++;chipPan=side}
       else if(kind===2&&amt>7){landings++;if(amt>fall){fall=amt;stonePan=side}}
     }
   }
   if(!first&&s.impacts>impacts)impulse=Math.max(impulse,s.lastImpulse||0);
   if(impulse>0&&t-hit>.082){
     const power=sat(.65*Math.sqrt(sat(s.lastImpactJ/42000))+.35*Math.sqrt(sat(impulse/10500)));
     const glance=sat(s.lastAngleDeg/90);
     const bright=yard?.plan?.lots?.[yard.stats?.lastLot]?.material===2?.86:1.04;
     // On a glancing descent keep the initial slam distinct from the
     // lighter follow-through. Do not layer full-scale booms every 0.1 s.
     const rebound=t-hit<.28&&power<.42;
     if(rebound){
       play('stone',.05+.12*power,.82+.38*rand(),pan);
       if(rand()<.5)play('tap',.044+.038*power,.77+.41*rand(),pan,.009+.018*rand());
     }else{
       play('impact',.234+.65*power,.95+.12*rand()-.21*power,pan);
       play('break',.109+.244*power,bright*(.83+.31*rand()+.15*glance),pan,.008);
       play('tap',.076+.094*power,.72+.35*rand(),pan,.002);
       play('steel',.085+.096*glance,.82+.19*rand(),pan,.029);
     }
     hit=t
   }
   if(!first){
     const energy=Math.max(0,totalWork-work),bonds=Math.max(0,totalBonds-failed);
     crush=sat(crush+.65*Math.sqrt(energy/1740)+.043*bonds+.051*loose);
     rubble=sat(rubble+.043*landings+.51*Math.sqrt(fall/3000));
   }
   if(crush>.049&&t-snap>.106){
     play('gravel',.047+.172*crush,.72+.54*rand(),chipPan,.012);
     if(crush>.25)play('chips',.022+.081*crush,.72+.44*rand(),chipPan+.25*(rand()-.5),.06+.11*rand());
     crush=0;snap=t
   }
   if(rubble>.073&&t-stone>.094){
     play('stone',.042+.207*rubble,.69+.47*rand(),stonePan);
     if(rubble>.61)play('gravel',.097*rubble,.83+.39*rand(),stonePan,.078);
     rubble=0;stone=t
   }
   time=s.time;gen=s.generation;angle=s.angle;cable=s.cable;tension=s.tension;impacts=s.impacts;
   held=s.triggerHeld;work=totalWork;failed=totalBonds
 }
 function fixtures(furn,site){
   for(const f of furn.items){
     if(!f.broken||heard.has(f))continue;
     heard.add(f);if(!bus.live)continue;
     const [x,y]=f.parts[0].home,pan=(x-site.x)*.094;
     const level=.22/(1+.037*Math.hypot(x-site.x,y-site.y));
     if(f.kind==='fence'||f.kind==='bench'){
       play('break',level,1.21,pan);play('chips',level*.38,1.27,pan,.112)
     }else if(f.kind==='cone'||f.kind==='drum')play('impact',level*.37,1.79,pan);
     else if(f.kind==='barrier')play('stone',level,.87,pan);
     else{play('steel',level,.79+rand()*.45,pan);play('catch',level*.57,.92,pan,.05)}
   }
 }
 return {enable(on){if(!on)reset();return bus.enable(on)},update,reset,fixtures}
}
