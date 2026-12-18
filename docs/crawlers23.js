// SI street drivetrain. The path provides steering references and odometry.
// Only construction sets a pose from lane.pose(). The tracks then move it.
const G=9.80665,g=1.20,halfPatch=1.80,PI=Math.PI,stepLimit=1/240;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const finite=x=>Number.isFinite(x)?x:0;
const profiles={
 // Curb masses and gauge match Plant.h and Vehicle.h. Inertia, drive limits
 // and shear stiffness are scenario parameters for the paved travel range.
 excavator:{kg:22600,inertia:68700,drive:44500,power:103000,beltKg:1040,bias:.025},
 dozer:{kg:22275,inertia:53900,drive:59000,power:161000*.79,beltKg:1170,bias:.075}
};

export function createCrawler23(kind,lane,initialS,facing=1){
 const p=profiles[kind];
 if(!p||!Number.isFinite(initialS)||!Number.isFinite(lane?.L)||lane.L<=0||typeof lane.pose!=='function'||typeof lane.locate!=='function')
   throw Error('Expected an excavator or dozer, a closed lane and a finite start');
 facing=facing<0?-1:1;
 const az=facing<0?PI:0,ref={},look={},ahead={},goal={},start=lane.pose(initialS);
 const c={kind,facing,x:start.x,y:start.y,z:-.02,yaw:start.yaw+az,pitch:0,roll:0,s:initialS,
   speed:0,bodySpeed:0,yawRate:0,leftDistance:0,rightDistance:0,leftSpeed:0,rightSpeed:0,
   acceleration:0,slip:0,driveForceN:0,leftForceN:0,rightForceN:0,powerW:0,brakeN:0,
   loadN:0,payloadKg:0,grip:.62,massKg:p.kg,weightN:p.kg*G,frontN:0,rearN:0,leftN:0,rightN:0,
   // LF, RF, LR, RR station reactions in newtons.
   loadsN:new Float64Array(4),distance:0,brakingM:0,headingError:0,crossTrack:0,remaining:0,
   limited:false,arrived:true,stopped:true,errorM:0,held:false,
   leftSlipMps:0,rightSlipMps:0,
   get crossTrackM(){return c.crossTrack},
   step(dt,goalS,limitMps=2.4,loadN=0,hold=false){
     if(!(dt>0&&Number.isFinite(dt)))return c;
     if(!Number.isFinite(goalS)){goalS=c.s;hold=true}
     const steps=Math.max(1,Math.ceil(dt/stepLimit-1e-9)),h=dt/steps;
     c.loadN=clamp(finite(loadN),0,1e6);
     const cap=clamp(finite(limitMps),0,2.4);
     c.held=!!hold||!cap;
     for(let i=0;i<steps;i++)advance(h,goalS,cap);
     c.remaining=goalS-c.s;
     const terminal=lane.pose(goalS,goal);
     c.errorM=Math.hypot(c.x-terminal.x,c.y-terminal.y);
     c.stopped=c.bodySpeed===0&&c.yawRate===0;
     c.arrived=c.stopped&&Math.abs(c.remaining)<.025&&c.errorM<.04&&Math.abs(c.headingError)<.012;
     return c
   },
   apply(state){
     state.x=c.x;state.y=c.y;state.z=c.z;state.yaw=c.yaw;state.pitch=c.pitch;state.roll=c.roll;
     state.speed=c.bodySpeed;state.yawRate=c.yawRate;state.slip=c.slip;
     state.leftDistance=c.leftDistance;state.rightDistance=c.rightDistance;
     state.leftSpeed=c.leftSpeed;state.rightSpeed=c.rightSpeed;state.driveForceN=c.driveForceN;state.limited=c.limited;
     return state
   }
 };
 function support(){
   c.massKg=p.kg+clamp(finite(c.payloadKg),0,5000);
   const W=c.weightN=c.massKg*G;
   const lateral=c.bodySpeed*c.yawRate;
   // Quasi-static load transfer about the track centres with the CG 1.38 m
   // above the road. The dozer's blade and the carried bucket bias the nose.
   const front=clamp(.5+p.bias+.9*(c.massKg-p.kg)/c.massKg-1.38*c.acceleration/(2*halfPatch*G),.1,.9);
   const left=clamp(.5+1.38*lateral/(2*g*G),.1,.9);
   c.leftN=W*left;c.rightN=W-c.leftN;c.frontN=W*front;c.rearN=W-c.frontN;
   c.loadsN[0]=c.leftN*front;c.loadsN[1]=c.rightN*front;
   c.loadsN[2]=c.leftN-c.loadsN[0];c.loadsN[3]=c.rightN-c.loadsN[1]
 }
 function advance(h,goal,limit){
   const r=lane.pose(c.s,ref),d=goal-c.s,dist=Math.abs(d);
   const u=c.bodySpeed,w=c.yawRate,v=u*facing;
   const sign=dist>.009?Math.sign(d):0,dir=Math.abs(v)>.05?Math.sign(v):sign;
   const curve=Math.max(Math.abs(r.k||0),Math.abs(lane.pose(c.s+1.6*dir,ahead).k||0));
   const cap=curve>0?Math.min(limit,Math.sqrt(.54/curve)):limit;
   const desired=c.held?0:sign*Math.min(cap,Math.sqrt(2*1.22*dist),2.02*dist);
   const target=facing*desired;
   const parked=c.held||sign===0,braking=parked||target*u<0||Math.abs(target)<Math.abs(u);
   const a=clamp((target-u)/(parked?.083:.155),-(braking?2.18:1.58),braking?2.18:1.58);
   const ds=.33*v,future=lane.pose(c.s+ds,look);
   const cross=(c.y-r.y)*Math.cos(r.yaw)-(c.x-r.x)*Math.sin(r.yaw);
   const heading=wrap(r.yaw+az-c.yaw);
   // Heading feedback is independent of direction. Lateral feedback changes
   // sign under reversal. Projection never feeds a pose write.
   const desiredYaw=c.held?0:clamp(wrap(future.yaw-r.yaw)/.33+2.9*heading-
        clamp(v,-1,1)*1.6*cross,-.47,.47);
   const angular=clamp((desiredYaw-w)/.115,-1.05,1.05);
   support();
   const m=c.massKg,J=p.inertia+3.4*(m-p.kg),W=c.weightN;
   const rolling=.031*W*Math.tanh(u/.085);
   const drag=rolling+c.loadN*Math.sign(Math.abs(u)>.003?u:target);
   const scrub=.091*W*Math.tanh(w/.074);
   const push=m*a+drag,turn=(J*angular+scrub)/g;
   const leftRoll=u+g*w,rightRoll=u-g*w;
   const wantL=.5*(push+turn)+p.beltKg*(a+g*angular);
   const wantR=.5*(push-turn)+p.beltKg*(a-g*angular);
   const boundsL=wantL*leftRoll<0?71000:p.drive,boundsR=wantR*rightRoll<0?71000:p.drive;
   let motorL=clamp(wantL,-boundsL,boundsL),motorR=clamp(wantR,-boundsR,boundsR);
   const powerL=motorL*c.leftSpeed,powerR=motorR*c.rightSpeed;
   const watts=Math.max(0,powerL)+Math.max(0,powerR),scale=Math.min(1,p.power/Math.max(1,watts));
   if(powerL>0)motorL*=scale;if(powerR>0)motorR*=scale;
   c.powerW=watts*scale;
   // Coupled implicit belt shear, two contact patches. Relative speed is
   // belt speed minus the local road speed u ± gauge*omega. Solve both
   // linearized contact impulses together, then enforce the friction budget.
   const mu=clamp(finite(c.grip),.06,1),side=u*w/G;
   const remain=Math.sqrt(Math.max(.0001,mu*mu-side*side));
   const capL=c.leftN*remain,capR=c.rightN*remain;
   const inv=1/p.beltKg,stiff=4.8e5;
   const diag=1/stiff+h*(inv+1/m+g*g/J),off=h*(1/m-g*g/J);
   const el=c.leftSpeed-leftRoll+h*(motorL*inv+drag/m+g*scrub/J);
   const er=c.rightSpeed-rightRoll+h*(motorR*inv+drag/m-g*scrub/J);
   let l=clamp((el*diag-er*off)/(diag*diag-off*off),-capL,capL);
   let rr=clamp((er-off*l)/diag,-capR,capR);
   l=clamp((el-off*rr)/diag,-capL,capL);
   c.leftForceN=l;c.rightForceN=rr;c.driveForceN=l+rr;
   c.limited=Math.abs(l)>=capL-.01||Math.abs(rr)>=capR-.01||scale<1||
     Math.abs(wantL)>boundsL||Math.abs(wantR)>boundsR;
   // Opposing tool force can stall the machine but cannot propel it backward.
   const free=u+h*(l+rr-rolling)/m;
   let next=free-clamp(free,-h*c.loadN/m,h*c.loadN/m);
   let yaw=w+h*((l-rr)*g-scrub)/J;
   c.brakeN=Math.max(0,-Math.sign(u)*(l+rr));
   if(parked&&(next*u<0||Math.abs(next)<.004))next=0;
   if(Math.abs(desiredYaw)<.0008&&Math.abs(yaw)<.0012)yaw=0;
   // Motor speed governor limits free spin on low-adhesion surfaces.
   c.leftSpeed=clamp(c.leftSpeed+h*(motorL-l)*inv,-3.1,3.1);
   c.rightSpeed=clamp(c.rightSpeed+h*(motorR-rr)*inv,-3.1,3.1);
   if(parked&&!next&&!yaw){c.leftSpeed=c.rightSpeed=0;c.powerW=0}
   c.leftDistance+=h*c.leftSpeed;c.rightDistance+=h*c.rightSpeed;
   const diffL=c.leftSlipMps=c.leftSpeed-next-g*yaw,diffR=c.rightSlipMps=c.rightSpeed-next+g*yaw;
   c.slip=clamp((Math.abs(diffL)+Math.abs(diffR))/Math.max(.12,Math.abs(c.leftSpeed)+Math.abs(c.rightSpeed)),0,1);
   c.acceleration=(next-u)/h;c.bodySpeed=next;c.yawRate=yaw;
   c.brakingM=next*next/(2*Math.min(2.05,.82*mu*G))+.085*Math.abs(next);
   const step=.5*(u+next)*h,dYaw=.5*(w+yaw)*h,mid=c.yaw+.5*dYaw;
   c.x+=step*Math.cos(mid);c.y+=step*Math.sin(mid);c.yaw+=dYaw;c.distance+=Math.abs(step);
   if(step){
     const delta=lane.locate(c.x,c.y)-c.s;
     c.s+=delta-lane.L*Math.round(delta/lane.L)
   }
   const here=lane.pose(c.s,ref);
   c.headingError=wrap(here.yaw+az-c.yaw);
   c.crossTrack=(c.y-here.y)*Math.cos(here.yaw)-(c.x-here.x)*Math.sin(here.yaw);
   // Derivative of the projected arc, including the radius offset in bends.
   c.speed=facing*next*Math.cos(c.headingError)/Math.max(.5,1-(here.k||0)*c.crossTrack);
   const relax=1-Math.exp(-h*7.5);
   c.pitch+=relax*(clamp(-.005*c.acceleration,-.014,.014)-c.pitch);
   c.roll+=relax*(clamp(.008*next*yaw,-.012,.012)-c.roll)
 }
 support();return c
}
