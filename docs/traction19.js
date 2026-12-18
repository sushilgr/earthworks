// 6x4 tandem. One contact per steering tyre or dual rear pair. SI units.
// A brush in adhesion transmits the requested force up to a combined-slip
// friction circle. Excess torque integrates wheel angular momentum rather
// than accelerating the body. Sliding tyres lose grip. No per-step allocation.
import {initTires20,contacts20,lateral20,brush20} from './tire20.js';
const radius=.51,base=4.805,G=9.81,radToRPM=30/Math.PI;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const wheelNames=['FL','FR','ML','MR','RL','RR'];
export function resetTraction19(t){
 const wheels=wheelNames.map((name,i)=>({name,rpm:0,slip:0,loadN:t.wheelLoads[i],mu:.71,forceN:0,
   brakePressure:0,locked:false,spinning:false,abs:false,tc:false,rollingMps:0,surfaceMps:0,
   gripScale:1,dragN:0,packed:1,heightM:0,capacityN:0,forceLimitN:0,excessMps:0,heatJ:0,
   inertiaKgM2:i<2?36:67,driven:i>=2,spinRad:0}));
 t.traction19={wheels,engineRPM:670,gear:'N',speedKph:0,throttle:0,brakePressure:0,brakeBar:0,
   absEnabled:true,tcEnabled:true,abs:false,tc:false,gradePct:0,maxSlip:0,locked:0,spinning:0,
   slipWorkJ:0,driveN:0,dragN:0,netN:0,manual:false,loadKg:0};
 initTires20(t.traction19);
 t.wheelSurface19=t.wheelContact19=null
}
export function settings19(t,options){
 const d=t.traction19;
 for(const [k,v] of Object.entries(options))if((k!=='abs'&&k!=='tc')||typeof v!=='boolean')
    throw new RangeError('Traction assist must be a boolean named abs or tc');
 if(options.abs!=null)d.absEnabled=options.abs;
 if(options.tc!=null)d.tcEnabled=options.tc;
 return t
}
export function report19(t){
 const d=t.traction19;
 return {...d,wheels:d.wheels.map(w=>({...w}))}
}
// Suspension samples surface state for the following integration step. The
// grade is the fitted contact plane, independent of inertial nose dive.
export function surface19(t,kg,slope){
 const d=t.traction19,road=t.road,m=12800+kg;
 const film=clamp(t.wetness16??0,0,1),wet=clamp(road?.wetness??(road ? .36 : 0),0,1);
 let rear=0,total=0,drag=0,packing=0;
 d.sinkageM=d.sinkDragN=0;
 for(let i=0;i<6;i++){
   const w=d.wheels[i],load=w.loadN=t.wheelLoads[i];
   const packed=road?w.packed:1;
   w.mu=clamp(Math.max(.265,.61+.10*packed-.34*wet-.17*film*(1-.65*wet))*w.gripScale,0,1.2);
   const grip=load*w.mu;
   total+=grip;if(i>=2)rear+=grip;
   if(load>0){drag+=w.dragN+w.sinkDragN;d.sinkDragN+=w.sinkDragN}
   d.sinkageM=Math.max(d.sinkageM,w.sinkageM);
   packing+=packed
 }
 d.gradePct=100*slope;
 t.traction=rear/m;t.brakeGrip=total/m;
 t.rollingResistance=road?G*(.014+.018*(1-packing/6)*(.45+wet)+.005*film):0;
 d.dragN=drag+t.rollingResistance*m
}
function instruments(d,speed,dt){
 const v=Math.abs(speed),w=d.wheels;
 const driven=(Math.abs(w[2].rpm)+Math.abs(w[3].rpm)+Math.abs(w[4].rpm)+Math.abs(w[5].rpm))*.25;
 if(v<.025&&!d.throttle&&driven<2)d.gear='N';
 else if(speed<0)d.gear='R';
 else if(v>(d.gear==='3'?3.04:3.50))d.gear='3';
 else if(v>(d.gear==='2'?1.45:1.82))d.gear='2';
 else d.gear='1';
 // Indicative automatic ratios and torque converter flare for cab displays.
 const ratio=d.gear==='R'?29:d.gear==='3'?18:d.gear==='2'?27:46;
 const rpm=clamp(Math.max(670+390*d.throttle,driven*ratio),670,2330);
 d.engineRPM+=(rpm-d.engineRPM)*Math.min(1,dt*11);
 d.speedKph=speed*3.6;
 if(!d.ignition){d.engineRPM=0;d.gear='N'}
 if(d.park&&v<.05)d.gear='N';
}
export function propel19(t,request,braking,direction,target,kg,dt,throttle,manual){
 const d=t.traction19,old=t.speed,mass=12800+kg,k=Math.tan(t.steer)/base;
 if(!t.road){
   // Reference strip has no suspension solver. Split static payload about
   // bed centre between steer and tandem, preserving the 12.8 t tare split.
   if(kg!==d.loadKg){
     const add=(kg-d.loadKg)*G;
     for(let i=0;i<6;i++)t.wheelLoads[i]+=add*(i<2?.965/(2*base):3.84/(4*base))
   }
   surface19(t,kg,0)
 }
 d.loadKg=kg;d.manual=manual;
 d.throttle=braking?0:Math.abs(throttle);
 d.brakePressure=t.dynamics18.pressure;d.brakeBar=d.brakePressure*7.5;
 d.abs=d.tc=false;d.locked=d.spinning=d.maxSlip=0;
 const grade=d.gradePct*.01,drag=d.dragN/mass+direction*G*grade/Math.hypot(1,grade);
 const delta=Math.abs(target-old)/dt;
 const brakingAtRest=braking&&Math.abs(old)<1e-8;
 // A speed governor requests only the torque needed to reach or maintain
 // its reference. Holding a stationary truck does not inject slip energy.
 const effort=brakingAtRest?0:Math.min(request,Math.max(0,delta+(braking?-drag:drag)));
 const sign=braking?-direction:direction;
 contacts20(d,k,old,dt);
 // Parking alone acts on the tandem spring brakes. A concurrent service
 // application also recruits the steering axle.
 const allAxles=braking&&!d.parkOnly;
 let weight=0,net=0;
 for(let i=0;i<6;i++){
   const w=d.wheels[i];
   if(allAxles||w.driven)weight+=w.loadN;

 }
 for(let i=0;i<6;i++){
   const w=d.wheels[i],meq=w.inertiaKgM2/(radius*radius);
   const peak=.095+.075*(1-Math.min(w.mu,1));
   const cap=w.forceLimitN=w.capacityN;
   const share=(allAxles||w.driven)&&weight>0?w.loadN/weight:0;
   const desired=effort*mass*share;
   let applied=desired;
   w.abs=w.tc=false;
   // Electronic brake distribution / traction control at each station.
   // Releasing excess pressure lets a locked station recover angular speed.
   if(desired>cap&&((braking&&d.absEnabled)||(!braking&&d.tcEnabled))){
     const recovery=clamp((Math.abs(w.slip)-peak)*1.8,0,.60);
     applied=cap*(.995-recovery);
     if(braking)d.abs=w.abs=true;else d.tc=w.tc=true
   }
   w.brakePressure=braking&&(allAxles||w.driven)?d.brakePressure*(desired>0?applied/desired:1):0;
   // Wheel angular impulse projected onto the Coulomb force interval.
   // The remaining impulse is stored as excess circumferential velocity.
   const impulse=sign*applied*dt+meq*w.excessMps;
   const fx=w.forceN=clamp(impulse/dt,-cap,cap);
   w.excessMps=clamp((impulse-fx*dt)/meq,-14,14);
   if(Math.abs(w.excessMps)<1e-9)w.excessMps=0;
   net+=fx
 }
 // Resistive forces act against motion, not against world +X. Static hold
 // and the speed governor stop integration at the requested speed.
 const available=(braking?1:-1)*drag+sign*net/mass;
 const change=Math.min(Math.abs(target-old),Math.max(0,available)*dt);
 let speed=old+Math.sign(target-old)*change;
 // A real driver can outrun the governor downhill or lose speed on a grade.
 // A stopped truck holds instead of rolling through a change of direction.
 if(manual&&old&&available<0){
   const projected=Math.abs(old)+(braking?-1:1)*available*dt;
   speed=Math.sign(old)*Math.max(0,projected)
 }
 if(t.tilt>0||target===0&&Math.abs(speed)<1e-7)speed=0;
 t.speed=speed;
 d.driveN=net;d.netN=mass*(speed-old)/dt;
 lateral20(d,old,speed,mass,dt,braking);
 for(let i=0;i<6;i++){
   const w=d.wheels[i],f=1-d.pathK*(i%2?-.98:.98),ratio=i<2?Math.hypot(f,d.pathK*base):f;
   const rolling=w.rollingMps=speed*ratio;
   const deflection=brush20(w,dt,rolling);
   const brush=rolling+Math.abs(rolling)*deflection/(1-Math.max(0,deflection*Math.sign(rolling)));
   let surface=brush+w.excessMps;
   // A brake can lock a wheel but cannot drive it backwards through zero.
   if(braking&&(surface*rolling<=0||Math.abs(rolling)<1e-6)){
     surface=0;w.excessMps=-brush
   }
   w.surfaceMps=surface;w.rpm=surface*radToRPM/radius;
   w.slip=(surface-rolling)/Math.max(.35,Math.abs(surface),Math.abs(rolling));
   w.locked=braking&&Math.abs(rolling)>.18&&Math.abs(surface)<.025;
   w.spinning=!braking&&Math.abs(surface)-Math.abs(rolling)>.15&&Math.abs(w.slip)>.18;
   if(w.locked)d.locked++;if(w.spinning)d.spinning++;
   d.maxSlip=Math.max(d.maxSlip,Math.abs(w.slip));
   const heat=Math.max(0,w.forceN*(surface-rolling))*dt;
   w.heatJ+=heat;d.slipWorkJ+=heat;
   w.spinRad=w.locked?0:((old-speed)*.5*ratio+surface)*dt/radius
 }
 instruments(d,speed,dt)
}
export function guard19(t){
 const d=t.traction19;
 d.speedKph=d.driveN=d.netN=d.maxSlip=d.locked=d.spinning=0;
 d.sideMps=d.sideN=d.splitYaw=d.yawRate=d.sideStep=0;d.skid=false;
 for(const w of d.wheels){
   w.rpm=w.slip=w.excessMps=w.rollingMps=w.surfaceMps=w.forceN=w.spinRad=0;
   w.sideN=w.brushSlip=w.slipAngle=0;w.locked=w.spinning=false
 }
}
