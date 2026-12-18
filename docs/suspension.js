// Three sprung-body coordinates and six unsprung wheel stations. SI units.
// Tunable engineering estimates for a conventional 12.8 t tandem dump truck.
// The zero pose is the unladen static equilibrium, including tyre squash.
// Positive pitch raises the nose, positive bank raises the driver's left.
import {contact20} from './tire20.js';
import {surface19} from './traction19.js';
const G=9.81, FRONT=3.84, TANDEM=-.965, X0=1.02, M0=10820, BED=1950;
const FRONT_SHARE=(X0-TANDEM)/(FRONT-TANDEM);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const armX=[FRONT,FRONT,-.30,-.30,-1.63,-1.63],track=[.98,-.98,.98,-.98,.98,-.98];
const six=()=>new Float64Array(6);
const normal=(i)=>M0*G*(i<2?FRONT_SHARE/2:(1-FRONT_SHARE)/4);
const wheelKg=i=>i<2?260:365; // double rear tyres per station
export function resetSuspension(t){
 const q={road:null,h:0,vh:0,wx:six(),wy:six(),height:six(),velocity:six(),groundV:six(),
   damper:six(),prev:six()};
 Object.assign(t,{suspension:q,pitch:0,bodyRoll:0,pitchRate:0,bodyRollRate:0,vz:0,accelZ:0,
   forwardAccel:0,tipUnsafe:false,traction:3.2,brakeGrip:5.8,rollingResistance:0,
   wheelLoads:six(),wheelTravel:six(),wheelGround:six(),wheelCenterZ:six()});
 for(let i=0;i<6;i++){t.wheelLoads[i]=normal(i)+wheelKg(i)*G;t.wheelCenterZ[i]=.51}
}
export function stepSuspension(t,dt,kg,oldSpeed){
 const q=t.suspension,road=t.road;
 if(!road)return;
 const cold=q.road!==road;
 const c=Math.cos(t.yaw),s=Math.sin(t.yaw),curvature=t.traction19.pathK;
 const speed=t.speed,ax=clamp((speed-oldSpeed)/dt,-7,5),ay=speed*speed*curvature;
 t.forwardAccel=ax;
 let base=0,bank=0,grade=0;
 const middle=(FRONT-.30-1.63)/3;
 for(let i=0;i<6;i++){
   const x=armX[i],y=track[i],wx=q.wx[i]=t.x+c*x-s*y,wy=q.wy[i]=t.y+s*x+c*y;
   const raw=road.sample(wx,wy),wheel=t.traction19.wheels[i];
   const patch=t.wheelSurface19?.(wx,wy,i,t);
   const bump=typeof patch==='number'?patch:patch?.heightM;
   wheel.heightM=Number.isFinite(bump)?clamp(bump,-.25,.35):0;
   wheel.gripScale=Number.isFinite(patch?.gripScale)?clamp(patch.gripScale,0,1.8):1;
   wheel.dragN=Number.isFinite(patch?.dragN)?clamp(patch.dragN,0,8000):0;
   contact20(wheel,patch,dt);
   const h=(Number.isFinite(raw)?raw:0)+wheel.heightM-wheel.sinkageM;
   q.prev[i]=cold?h:t.wheelGround[i];
   t.wheelGround[i]=h;
   // A tyre rolls across the contact patch, not a vertical step at a vertex.
   q.groundV[i]=clamp((h-q.prev[i])/dt,-2.5,2.5);
   grade+=h*(x-middle);
   if(cold){base+=h;bank+=h*y;q.height[i]=h}
 }
 const xx=2*((FRONT-middle)**2+(-.30-middle)**2+(-1.63-middle)**2);
 if(cold){
   q.road=road;
   // Fit the resting plane once, so spawning on a ramp injects no drop.
   t.pitch=clamp(Math.atan(grade/xx),-.34,.34);
   t.bodyRoll=clamp(Math.atan(bank/(6*.98*.98)),-.32,.32);
   q.h=base/6+(X0-middle)*Math.sin(t.pitch);q.vh=0;
   t.z=q.h-X0*Math.sin(t.pitch);t.pitchRate=t.bodyRollRate=t.vz=0;
 }
 // The ram shifts the steel body and carried load rearward and upward.
 const ct=Math.cos(t.tilt),st=Math.sin(t.tilt);
 const dx=2.21*(ct-1)-.44*st,dz=2.21*st+.44*(ct-1);
 const mass=M0+kg,cgX=(M0*X0+(BED+kg)*dx)/mass,cgZ=(M0*1.25+kg*1.58+(BED+kg)*dz)/mass;
 const pitchI=5.10*M0+kg*1.65+M0*kg/mass*((X0-dx)**2+(.33+dz)**2);
 const rollI=1.25*M0+kg*.64+M0*kg/mass*(.33+dz)**2;
 const parts=Math.max(1,Math.ceil(dt*240)),h=dt/parts;
 // Semi-implicit integration keeps the highest-frequency tyre mode resolved.
 for(let j=1;j<=parts;j++){
   const sn=Math.sin(t.pitch),cs=Math.cos(t.pitch),sb=Math.sin(t.bodyRoll),cb=Math.cos(t.bodyRoll);
   const vs=t.pitchRate*cs,vb=t.bodyRollRate*cs*cb-t.pitchRate*sn*sb;
   let force=0,mp=0,mr=0;
   for(let i=0;i<6;i++){
     const u=armX[i]-X0,v=track[i];
     t.wheelTravel[i]=q.height[i]-(q.h+sn*u+cs*sb*v);
     q.damper[i]=q.velocity[i]-(q.vh+vs*u+vb*v);
   }
   for(let i=0;i<6;i++){
     const front=i<2,mu=wheelKg(i),pre=normal(i),z=q.height[i],v=q.velocity[i];
     const d=t.wheelTravel[i],dv=q.damper[i];
     const axle=(d-t.wheelTravel[i^1])*(front?62000:42000);
     const stop=1400000*(Math.max(0,d-.125)+Math.min(0,d+.155));
     const spring=pre+(front?310000:246000)*d+(front?15500:12100)*dv+axle+stop;
     const ground=q.prev[i]+(t.wheelGround[i]-q.prev[i])*(j/parts);
     const kt=front?1550000:2160000;
     const squash=(pre+mu*G)/kt+ground-z;
     // A tyre may lose contact. It can never pull the road upward.
     const reaction=squash>0?Math.max(0,kt*squash+(front?9500:12500)*(q.groundV[i]-v)):0;
     t.wheelLoads[i]=reaction;
     q.velocity[i]=v+h*(reaction-spring-mu*G)/mu;
     q.height[i]=z+h*q.velocity[i];
     force+=spring;mp+=(armX[i]-cgX)*spring;mr+=track[i]*spring;
   }
   // Translate and rotate about the instantaneous payload-dependent CG.
   // Subtract the reference plane's angular acceleration from its heave.
   const ap=(mp+mass*cgZ*(ax+G*sn))/pitchI;
   const ar=(mr+mass*cgZ*(ay+G*sb))/rollI;
   const az=force/mass-G;
   q.vh+=h*(az-(cgX-X0)*ap);
   t.pitchRate+=h*ap;t.bodyRollRate+=h*ar;
   q.h+=h*q.vh;t.pitch+=h*t.pitchRate;t.bodyRoll+=h*t.bodyRollRate;
   t.accelZ=az-cgX*ap;
 }
 t.z=q.h-X0*Math.sin(t.pitch);t.vz=q.vh-X0*Math.cos(t.pitch)*t.pitchRate;
 let total=0,left=0,least=Infinity;
 for(let i=0;i<6;i++){
   const x=q.wx[i],y=q.wy[i],load=t.wheelLoads[i];
   least=Math.min(least,load);total+=load;if(!(i%2))left+=load;
   t.wheelCenterZ[i]=q.height[i]+.51;
   t.wheelTravel[i]=q.height[i]-t.z-armX[i]*Math.sin(t.pitch)-track[i]*Math.cos(t.pitch)*Math.sin(t.bodyRoll);
   const wheel=t.traction19.wheels[i];
   wheel.packed=road.compaction?clamp(road.compaction(x,y),0,1):0;
   const k=1-curvature*track[i];
   const steer=i<2?Math.atan2(curvature*(FRONT-TANDEM),k):0;
   const speedAtTyre=speed*(i<2?Math.hypot(k,curvature*(FRONT-TANDEM)):k);
   road.press(x,y,load,dt,speedAtTyre,i,t.yaw+steer);
   wheel.loadN=load;
   t.wheelContact19?.(x,y,i,t,dt,wheel)
 }
 surface19(t,kg,grade/xx);
 // Crossfall and a heavily unloaded side inhibit starting the lift.
 t.tipUnsafe=least<500||Math.abs(t.pitch)>.15||Math.abs(t.bodyRoll)>.12||total<.45*(12800+kg)*G||Math.min(left,total-left)<.18*total;
}
