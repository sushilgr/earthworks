// Three-axle tipper. Local +X points forward, +Y left and +Z up, in metres.
// The chassis origin is under the centre of the bed. The tandem bogie is
// modelled by its midpoint, with Ackermann steering on the front axle.
import {BRAKE18,createDynamics18,configure18,report18,brakeDemand18,fieldAccel18} from './dynamics18.js';
import {propel19,guard19,resetTraction19,settings19,report19} from './traction19.js';
import {resetSuspension,stepSuspension} from './suspension.js';
const PI=Math.PI, SOUTH=-PI/2, MAX_TIP=48*PI/180, MAX_STEER=.56;
const REAR=.965, L=3.84+REAR, R=.51, TRACK=.98, AXLES=[3.84,-.30,-1.63];
const PIVOT=-2.21, PIN=1.14, LATCH=2.12, PARK=4.25, BAY=-9.55;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const axis=v=>clamp(Number(v)||0,-1,1);
const approach=(n,target,d)=>n+clamp(target-n,-d,d);
const heading=a=>Math.atan2(Math.sin(a-SOUTH),Math.cos(a-SOUTH));

// Chassis, mirrors excluded. The front overhang may pass the south edge of
// the soil grid on the flat apron but all tyre contact patches stay on it.
function clear(x,y,c,s,obstacles,t){
 const a=Math.abs(c),b=Math.abs(s),hw=1.25,hl=3.815;
 const cx=x+1.485*c,cy=y+1.485*s,rx=a*hl+b*hw,ry=b*hl+a*hw;
 if(!t.perimeter&&(cx-rx< -12.5||cx+rx>(t.east?29:13)||cy+ry>(t.fleet?8.3:7)||cy-ry< -15.15||
    y+Math.min(3.84*s,-1.63*s)-TRACK*a< -13.98))return false;
 if(t.nav&&!t.nav.clear(x,y,c,s,t))return false;
 if(!obstacles)return true;
 for(const box of obstacles){
   if(!box||!(box.hx>0&&box.hy>0))continue;
   const dx=box.x-cx,dy=box.y-cy,h=box.hx,w=box.hy;
   const u=Math.cos(box.yaw||0),v=Math.sin(box.yaw||0);
   const co=Math.abs(c*u+s*v),si=Math.abs(s*u-c*v);
   if(Math.abs(dx*c+dy*s)>hl+h*co+w*si||
      Math.abs(dy*c-dx*s)>hw+h*si+w*co||
      Math.abs(dx*u+dy*v)>h+hl*co+hw*si||
      Math.abs(dy*u-dx*v)>w+hl*si+hw*co)continue;
   return false
 }
 return true
}

// Points in the truck mesh are in a common rest space, not pivot relative.
// Write a column-major transform Rz(yaw) Ry(pitch) about rest pivot p
// anchored at the current local pivot (tx,py,tz).
function joint(m,slot,t,c,s,yaw,pitch,px,py,pz,tx=px,tz=pz){
 const i=slot*16,u=Math.cos(yaw),v=Math.sin(yaw),co=Math.cos(pitch),si=Math.sin(pitch);
 const f=co*px+si*pz;
 m[i]=u*co;m[i+1]=v*co;m[i+2]=-si;m[i+3]=0;
 m[i+4]=-v;m[i+5]=u;m[i+6]=0;m[i+7]=0;
 m[i+8]=u*si;m[i+9]=v*si;m[i+10]=co;m[i+11]=0;
 m[i+12]=t.x+c*tx-s*py-u*f+v*py;
 m[i+13]=t.y+s*tx+c*py-v*f-u*py;
 m[i+14]=t.z+tz+si*px-co*pz;
 m[i+15]=1
}
// The source mesh uses rest-space coordinates for all joints. Body and
// bed move together under suspension, while hubs follow individual tyres.
const origin={x:0,y:0,z:0};
function sprungPose(out,t,c,s){
 const cp=Math.cos(t.pitch),sp=Math.sin(t.pitch),cr=Math.cos(t.bodyRoll),sr=Math.sin(t.bodyRoll);
 const xx=c*cp,xy=s*cp,xz=sp;
 const yx=-s*cr-c*sp*sr,yy=c*cr-s*sp*sr,yz=cp*sr;
 const zx=s*sr-c*sp*cr,zy=-c*sr-s*sp*cr,zz=cp*cr;
 joint(out,0,origin,1,0,0,0,0,0,0);
 joint(out,1,origin,1,0,0,-t.tilt,PIVOT,0,PIN);
 const d=LATCH-PIN;
 joint(out,2,origin,1,0,0,t.gate-t.tilt,PIVOT,0,LATCH,PIVOT-d*Math.sin(t.tilt),PIN+d*Math.cos(t.tilt));
 for(let i=0;i<48;i+=4){
   const x=out[i],y=out[i+1],z=out[i+2],w=out[i+3];
   out[i]=xx*x+yx*y+zx*z+t.x*w;
   out[i+1]=xy*x+yy*y+zy*z+t.y*w;
   out[i+2]=xz*x+yz*y+zz*z+t.z*w
 }
}
function hoist(t,lift,dt,kg){
 const end=lift>0?MAX_TIP:0;
 const rate=(lift>0?.4/(1+kg/32000):.44)*Math.abs(lift);
 const target=Math.sign(lift)*Math.min(rate,Math.sqrt(1.78*Math.abs(end-t.tilt)));
 t.tiltRate=approach(t.tiltRate,target,.97*dt);
 t.tilt=clamp(t.tilt+t.tiltRate*dt,0,MAX_TIP);
 if(t.tilt===0||t.tilt===MAX_TIP)t.tiltRate=0;
 // A cam releases the latch near the bottom of the stroke. Its linkage
 // then swings the gate clear of the stone stream. Close before reversing.
 const q=clamp((t.tilt-.045)/.54,0,1);
 t.gate=t.tilt*Math.min(1,q*5)+.72*q*q*(3-2*q)
}
function driver(t,cmd,auto,kg,canMove,dt,obstacles){
 const direct=cmd.manual===true,tyres=t.traction19;
 tyres.park=direct&&!!cmd.park;
 tyres.parkOnly=tyres.park&&!(axis(cmd.brake)>0);
 tyres.ignition=!direct||(cmd.ignition!==false&&cmd.ignition!==0);
 const throttle=tyres.ignition&&!tyres.park?axis(cmd.throttle):0;
 const turn=axis(cmd.steer),lift=tyres.ignition?axis(cmd.lift):0;
 const pedal=Math.max(tyres.park?1:0,axis(cmd.brake));
 // Leaving direct cab mode hands the next command back to dispatch. The
 // legacy one-shot brake remains latched for ordinary non-cab controls.
 if(t.traction19.manual&&!direct){
   t.override=false;t.braking=false;
   if(t.phase==='manual'&&!kg)t.phase='ready'
 }
 if(direct){t.braking=pedal>0;t.previewStop16=false}
 else if(pedal)t.braking=true;else if(throttle||t.speed===0)t.braking=false;
 const brake=t.braking,manual=direct||brake||throttle||turn||lift;
 if(!auto)t.override=false;
 if(manual){
   t.dispatching=false;t.override=true;t.phase='manual';
 }else if(!t.dispatching&&kg>0&&(cmd.dispatch||(auto&&!t.override))){
   t.dispatching=true;t.phase=t.inBay?'tip':'haul';t.override=false;
 }
 const d=t.phase==='haul'?1:t.phase==='return'?-1:0;
 const yGoal=d>0?t.bayY:t.homeY,distance=t.east?(d>0?t.bayX:12.55)-t.x:t.y-yGoal;
 let targetSpeed=0,steering=turn*MAX_STEER,raise=lift;
 t.waiting=false;t.blocked=false;
 if(t.dispatching){
   if(d){
     raise=-1;
     if(d>0&&kg<=0&&!t.inBay){
       t.dispatching=false;t.phase='manual';
     }else if(Math.abs(distance)<.004&&Math.abs(t.speed)<.16&&(t.east?(d<0&&t.nav?t.nav.atStage(t):Math.abs(t.homeY-t.y)<.8&&Math.abs(t.yaw)<PI/12):Math.abs(t.homeX-t.x)<1.03&&Math.abs(heading(t.yaw))<PI/12)){
       t.speed=0;t.phase=d>0?'tip':'ready';t.dispatching=d>0;
     }else if(Math.abs(distance)<.004){
       t.blocked=Math.abs(t.speed)<.16;
     }else{
       const dir=Math.sign(distance);
       // Track the rear axle, projecting the way point along the straight
       // haul lane. Opposite steering feedback is required in reverse.
       const off=t.east?t.homeY-t.y+REAR*Math.sin(t.yaw):t.homeX-t.x+REAR*Math.cos(t.yaw);
       const look=4.4,err=t.east?t.yaw:heading(t.yaw);
       steering=clamp(Math.atan(2*L*(off-dir*look*err)/(look*look)),-MAX_STEER,MAX_STEER);
       targetSpeed=dir*Math.min(dir>0?4.65:3.30,Math.sqrt((t.nav?Math.min(5.2,1.65*t.brakeGrip):5.2)*Math.abs(distance)));
     }
   }else if(t.phase==='tip'){
     raise=1;
     if(t.tilt===MAX_TIP&&kg<=0){t.phase='lower';raise=-1}
   }else if(t.phase==='lower'){
     raise=-1;
     if(t.tilt===0&&t.gate===0)t.phase='return'
   }
 }else if(!brake)targetSpeed=(direct?Math.sign(throttle):throttle)*(throttle>=0?4.8:3.35);
 if(t.approachGoal!=null&&!t.dispatching&&!manual){
    const gap=t.east?t.approachGoal-t.x:t.y-t.approachGoal;
    targetSpeed=Math.abs(gap)<.005?0:Math.sign(gap)*Math.min(2.7,Math.sqrt(4.4*Math.abs(gap)),3.2*Math.abs(gap));
    if(!targetSpeed&&Math.abs(t.speed)<.055)t.speed=0;
 }
 if(t.nav&&!direct){
   t.nav.drive(t,targetSpeed,steering,dt,obstacles);
   steering=t.routeSteer16;targetSpeed=t.routeSpeed16;
   if(t.previewStop16)t.blocked=true;
 }
 // Cab input bypasses the autonomous scanner. Apply the service brake at
 // stopping distance, following the steered axle arc, before the hard guard.
 let proximity=false;
 if(manual&&t.vehicleClear22&&(t.speed||targetSpeed)){
   const v=t.speed,sign=Math.sign(Math.abs(v)>.1?v:targetSpeed),k=tyres.pathK||0;
   const length=.16+Math.abs(v)*.22+v*v/6.8;
   const count=Math.ceil(length/.42);
   for(let i=1;i<=count;i++){
     const ds=sign*length*i/count,da=k*ds,mid=t.yaw+.5*da;
     const track=Math.abs(da)>1e-8?2*Math.sin(.5*da)/k:ds;
     const x=t.x+track*Math.cos(mid)+REAR*(Math.cos(t.yaw+da)-Math.cos(t.yaw));
     const y=t.y+track*Math.sin(mid)+REAR*(Math.sin(t.yaw+da)-Math.sin(t.yaw));
     if(!t.vehicleClear22(x,y,t.yaw+da,true)){proximity=t.blocked=true;break}
   }
 }
 const interlock=proximity||t.previewStop16||t.holdLane||(!canMove&&kg>0)||t.tilt>0||raise>0||t.tiltRate>0;
 if(interlock||brake){
   t.waiting=!canMove&&kg>0&&!!targetSpeed;
   targetSpeed=0
 }
 // A sliding load is expected after the ram starts. Requiring quiet
 // rubble then would deadlock the hoist half way through unloading.
 if(t.dispatching&&t.phase==='tip'&&t.tilt===0&&!canMove&&kg>0){raise=0;t.waiting=true}
 if(t.speed!==0)raise=0;
 if(raise>0&&t.road&&(t.suspension.road!==t.road||t.tipUnsafe)){raise=0;t.blocked=true}
 const priorTilt=t.tilt,priorGate=t.gate;
 hoist(t,raise,dt,kg);
 if(t.tilt!==priorTilt&&t.vehicleClear22?.(t.x,t.y,t.yaw,false)===false){
   t.tilt=priorTilt;t.gate=priorGate;t.tiltRate=0;t.blocked=true
 }
 const dynamics=t.dynamics18;
 t.steer=approach(t.steer,steering,(steering ? .88 : 1.13)*dt*dynamics.steerScale);
 // Payload opposes tractive effort. Service brakes are deceleration limited.
 const sign=t.speed*targetSpeed<0,slower=Math.abs(targetSpeed)<Math.abs(t.speed);
 const field=targetSpeed>0&&dynamics.accelerationProfile==='field';
 const thrust=(field?fieldAccel18(t.speed,kg):(targetSpeed>0?2.05:1.75)*BRAKE18.tareKg/(BRAKE18.tareKg+kg))*dynamics.tractionScale;
 const service=sign||slower?(t.dispatching||targetSpeed?3.55:direct ? .32 : 1.48):0;
 let demand=brakeDemand18(dynamics,brake||interlock,service,dt,t.speed!==0);
 if(direct&&brake&&!interlock&&pedal<1){
   const plateau=BRAKE18.peakMps2*dynamics.brakeScale*pedal;
   dynamics.pressure=Math.min(pedal,dynamics.pressure);demand=Math.min(plateau,demand)
 }
 const accel=brake||interlock||service?demand:thrust*(direct?Math.abs(throttle):1);
 const old=t.speed;
 const decel=brake||interlock||sign||slower;
 const direction=Math.sign(decel?old:targetSpeed);
 // Measured net accelerations already include firm road rolling drag.
 // Remove only that baseline from the extra surface response.
 const base=t.road ? .014*9.81 : 0;
 const request=brake||interlock?Math.max(0,accel-base):field&&!decel?accel+base:accel;
 const pedalIn=direct?throttle:clamp(targetSpeed/(targetSpeed<0?3.35:4.8),-1,1);
 propel19(t,request,decel,direction,sign?0:targetSpeed,kg,dt,pedalIn,direct);
 dynamics.requestedMps2=old===targetSpeed?0:decel?-accel:accel;
 dynamics.actualMps2=(Math.abs(t.speed)-Math.abs(old))/dt;
 const ds=(t.speed+old)*.5*dt;
 if(!ds){
   for(let i=0;i<6;i++)t.spins[i]+=t.traction19.wheels[i].spinRad;
   return
 }
 const k=tyres.pathK,da=k*ds;
 const yaw=t.yaw+da,c=Math.cos(yaw),s=Math.sin(yaw);
 const travel=Math.abs(da)>1e-8?2*Math.sin(.5*da)/k:ds;
 const mid=t.yaw+.5*da,forward=Math.cos(mid),left=Math.sin(mid);
 const x=t.x+travel*forward-tyres.sideStep*left+REAR*(c-Math.cos(t.yaw));
 const y=t.y+travel*left+tyres.sideStep*forward+REAR*(s-Math.sin(t.yaw));
 if(!clear(x,y,c,s,obstacles,t)||t.vehicleClear22?.(x,y,yaw,false)===false){
   t.speed=0;guard19(t);dynamics.actualMps2=-Math.abs(old)/dt;t.blocked=true;return
 }
 t.x=x;t.y=y;t.yaw=yaw;t.roll+=ds/R;t.distance+=Math.abs(ds);
 for(let i=0;i<6;i++)t.spins[i]+=t.traction19.wheels[i].spinRad;
}

export function createHauler(){
 const t={
   spins:new Float64Array(6),
   setTraction19(values={}){return settings19(this,values)},
   tractionReport(){return report19(this)},
   setDynamics18(values={}){configure18(this.dynamics18,values);return this},
   dynamicsReport(){return report18(this)},
   reset(plan={}){
     const base=plan.facade?.x??0;
     this.spins.fill(0);
     const homeX=base>4?3.48:base+7.55;
     Object.assign(this,{nav:null,perimeter:false,previewStop16:false,wetness16:undefined,governor:1,approachGoal:null,holdLane:false,east:false,fleet:!!plan.fleet,enabled:plan.clearance===1&&plan.haul!==0,homeX,homeY:PARK,bayX:homeX,bayY:BAY,
        x:homeX,y:PARK,z:0,yaw:SOUTH,roll:0,steer:0,speed:0,distance:0,tilt:0,tiltRate:0,gate:0,
        vx:0,vy:0,yawRate:0,phase:'ready',dispatching:false,override:false,inBay:false,trips:0,
        waiting:false,blocked:false,braking:false,payload:0,delivery:false});
     this.dynamics18=createDynamics18();
     resetSuspension(this);resetTraction19(this);
     return this
   },
   advance(dt,cmd={},auto=false,kg=0,canMove=true,obstacles=null){
     if(!this.enabled||!(dt>0&&Number.isFinite(dt)))return this;
     kg=Math.max(0,Number.isFinite(kg)?kg:0);
     const x=this.x,y=this.y,yaw=this.yaw;
     // A delivery needs a loaded, tipped bed and a subsequent empty weigh-in
     // inside the bay. Hand control and the crew use the same tally.
     const n=Math.max(1,Math.ceil(dt*120));
     for(let i=0;i<n;i++){
       this.inBay=Math.abs(this.x-this.bayX)<=1.05&&Math.abs(this.y-this.bayY)<=1.2&&Math.abs(this.east?this.yaw:heading(this.yaw))<=PI/12;
       if(!this.inBay||this.tilt===0)this.delivery=false;
       else if(kg>0&&this.tilt>.12)this.delivery=true;
       else if(kg===0&&this.delivery&&this.payload>0){this.trips++;this.delivery=false}
       this.payload=kg;
       const old=this.speed;
       driver(this,cmd||{},auto,kg,canMove,dt/n,obstacles);
       if(this.road)stepSuspension(this,dt/n,kg,old)
     }
     this.vx=(this.x-x)/dt;this.vy=(this.y-y)/dt;this.yawRate=(this.yaw-yaw)/dt;
     this.inBay=Math.abs(this.x-this.bayX)<=1.05&&Math.abs(this.y-this.bayY)<=1.2&&Math.abs(this.east?this.yaw:heading(this.yaw))<=PI/12;
     return this
   },
   pose(out){
     const c=Math.cos(this.yaw),s=Math.sin(this.yaw);
     sprungPose(out,this,c,s);
     const k=Math.tan(this.steer)/L;
     for(let i=0;i<6;i++){
       const py=i%2?-TRACK:TRACK,delta=i<2?Math.atan2(k*L,1-k*py):0;
       joint(out,i+3,this,c,s,this.yaw+delta,this.spins[i],AXLES[i>>1],py,R,AXLES[i>>1],this.wheelCenterZ[i]-this.z);
     }
     return out
   }
 };
 return t.reset()
}
