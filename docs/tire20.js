// Reduced-order combined slip for six contact stations. The existing
// longitudinal impulse solver calls this before and after applying torque.
const G=9.81,track=.98;
const clip=(v,a,b)=>Math.max(a,Math.min(b,v));
export function initTires20(d){
 Object.assign(d,{ignition:true,park:false,parkOnly:false,sideMps:0,sideN:0,yawRate:0,splitYaw:0,skid:false,
   sinkageM:0,sinkDragN:0,contactK:0,pathK:0,sideStep:0,scrubJ:0});
 for(const w of d.wheels)Object.assign(w,{frictionN:0,sideN:0,slipAngle:0,sinkageM:0,
   sinkDragN:0,softness:0,looseM:0,brushSlip:0,scrubW:0,pressureKPa:0});
}
// Recoverable indentation of loose cover only. Permanent compaction remains
// in the road layer. No double subtraction from the underlying soil grid.
export function contact20(w,patch,dt){
 const loose=w.looseM=Number.isFinite(patch?.looseM)?clip(patch.looseM,0,.28):0;
 const soft=w.softness=Number.isFinite(patch?.softness)?clip(patch.softness,0,1):0;
 const pressure=w.pressureKPa=w.loadN/(w.driven?152:103);
 const sink=loose*soft*.53*pressure/(pressure+155);
 w.sinkageM+=Math.min(1,dt*(sink>w.sinkageM?16:23))*(sink-w.sinkageM);
 w.sinkageM=Math.min(w.sinkageM,loose);
 // Additional work of pushing the depressed contact patch forward. The
 // aggregate hook already charges loose material displacement resistance.
 w.sinkDragN=w.loadN*Math.min(.055,.41*w.sinkageM/.51);
}
// A finite contact relaxation length smooths a steering step. The low-speed
// time constant avoids storing turn demand indefinitely at a standstill.
export function contacts20(d,k,speed,dt){
 const v=Math.abs(speed);
 d.contactK+=-Math.expm1(-dt*(15+v/.145))*(k-d.contactK);
 const curve=d.contactK,ay=speed*speed*curve;
 for(let i=0;i<6;i++){
   const w=d.wheels[i],mu=w.mu;
   const peak=.095+.075*(1-Math.min(mu,1));
   const sliding=clip((Math.abs(w.slip)-peak)/(.85-peak),0,1);
   const friction=w.frictionN=w.loadN*mu*(1-.24*sliding);
   // Cornering compliance and the available steering force decrease under
   // high longitudinal slip. Reserve traction for braking through a bend.
   const requested=w.loadN*ay/G;
   const budget=friction*(.92-.84*sliding);
   w.sideN=clip(requested,-budget,budget);
   w.capacityN=Math.sqrt(Math.max(0,friction*friction-w.sideN*w.sideN));
   const stiffness=9.5-4*w.softness;
   w.slipAngle=Math.atan2(w.sideN,Math.max(1,w.loadN*stiffness));
   w.scrubW=Math.abs(w.sideN)*v*Math.abs(Math.tan(w.slipAngle));
   d.scrubJ+=w.scrubW*dt
 }
}
// Force imbalance creates a yaw moment about the chassis. Excess lateral
// demand also produces outward sideslip and a wider path. At low speed the
// bicycle constraint recovers as tyre force returns inside the friction cone.
export function lateral20(d,old,speed,mass,dt,braking){
 const mid=.5*(old+speed),v=Math.abs(mid);
 let fy=0,normal=0,fxBias=0,muL=0,muR=0;
 for(let i=0;i<6;i++){
   const w=d.wheels[i];
   fy+=w.sideN;normal+=w.loadN;
   fxBias+=(i&1?1:-1)*w.forceN*track;
   if(i&1)muR+=w.mu;else muL+=w.mu
 }
 d.sideN=fy;
 const wanted=old*old*d.contactK;
 const realized=normal>1?fy*G/normal:0;
 const remaining=Math.abs(wanted)>1e-6?clip(realized/wanted,0,1):1;
 // Differential braking moment is resolved only under asymmetric grip.
 // This avoids counting lateral load transfer as a second steering input.
 const asym=clip(Math.abs(muL-muR)/.65,0,1);
 const moment=braking?fxBias*asym:0;
 d.splitYaw=clip((d.splitYaw+moment*dt/(mass*5.15))/(1+dt*4.2),-.24,.24);
 const split=d.splitYaw*Math.min(1,v/.8);
 d.pathK=d.contactK*(.19+.81*remaining)+(v>.06?split/mid:0);
 d.yawRate=mid*d.pathK;
 const prior=d.sideMps;
 d.sideMps=clip((prior+dt*(realized-old*old*d.pathK))/(1+dt*(2.45+6*remaining)),-1.8,1.8);
 if(v<.08){d.sideMps=0;d.splitYaw=0;d.yawRate=0}
 d.sideStep=.5*(prior+d.sideMps)*dt;
 d.skid=remaining<.92&&v>.35||Math.abs(d.sideMps)>.055||Math.abs(split)>.045;
}
export function brush20(w,dt,rolling){
 const peak=.095+.075*(1-Math.min(1,w.mu));
 const target=w.capacityN>0?peak*w.forceN/w.capacityN:0;
 // Relax tread shear on a finite footprint. Excess angular momentum from
 // free spin is integrated separately, outside this elastic branch.
 const rate=12+Math.abs(rolling)/(.105+.12*w.softness);
 w.brushSlip+=-Math.expm1(-dt*rate)*(target-w.brushSlip);
 if(Math.abs(rolling)<.002)w.brushSlip=0;
 return w.brushSlip
}
