// Street-cleanup driver. The public station is the bed centre, not the rear axle.
// Only spawn establishes a pose. The production hauler integrates all subsequent
// steering, braking, hoist travel, suspension and wheel contacts.
const REAR=.965,WHEELBASE=4.805;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

// Same outer curb and raised footway as the perimeter plant. The expanding
// vehicle guard and mission's other contact checks still run in hauler.advance.
function paved(x,y,c,s){
 const u=x+1.485*c,v=y+1.485*s,a=Math.abs(c),b=Math.abs(s);
 const X=a*3.815+b*1.25,Y=b*3.815+a*1.25;
 if(Math.abs(u+.60)+X>=31.60||Math.abs(v-.50)+Y>=28.50)return false;
 const dx=u+2.30,dy=v-1;
 return Math.max(Math.abs(dx)-21.10-X,Math.abs(dy)-17.60-Y,
   Math.abs(dx*c+dy*s)-3.815-21.10*a-17.60*b,
   Math.abs(dy*c-dx*s)-1.25-21.10*b-17.60*a)>.005
}
export function createHaul23(truck,lane,initialS){
 const t=truck,L=lane.L,p=lane.pose(initialS),ref={},next={},probe={},target={};
 if(!t?.enabled||!t.perimeter||!(L>0)||!Number.isFinite(initialS))throw Error('Expected an active perimeter truck and a lane station');
 Object.assign(t,{x:p.x,y:p.y,yaw:p.yaw,z:t.road?.sample(p.x,p.y)??-.02,
   speed:0,steer:0,dispatching:false,approachGoal:null,holdLane:false,braking:false,
   override:false,phase:'ready',previewStop16:false});
 let goal=initialS,limit=4,waiting=false,leader=null;
 const cmd={lift:0};
 // Track the nearest copy of a periodic station. A seam crossing increments
 // the lap naturally without setting distance from elapsed time or speed.
 function station(){
   const a=lane.locate(t.x,t.y);
   return a+L*Math.round((api.s-a)/L)
 }
 function measure(){
   const s=api.s=station(),r=lane.pose(s,ref),g=lane.pose(goal,target);
   api.crossTrackM=(t.y-r.y)*Math.cos(r.yaw)-(t.x-r.x)*Math.sin(r.yaw);
   api.headingError=wrap(r.yaw-t.yaw);api.remaining=goal-s;
   api.errorM=Math.hypot(g.x-t.x,g.y-t.y);
   api.stopped=Math.abs(t.speed)<1e-6;
   api.arrived=api.stopped&&Math.abs(api.remaining)<.10&&api.errorM<=.25
 }
 const nav={
   clear(x,y,c,s){
     const ok=paved(x,y,c,s);
     if(!ok)api.curbGuards++;
     return ok
   },
   drive(v){
     // Rear-axle feedback with curvature preview through the finite steering
     // rack. The short preview offsets rack slew and tyre relaxation.
     const a=station(),speed=Math.abs(v.speed),rx=v.x-REAR*Math.cos(v.yaw),ry=v.y-REAR*Math.sin(v.yaw);
     const u=lane.locate(rx,ry),r=lane.pose(u,ref);
     const lateral=(rx-r.x)*Math.sin(r.yaw)-(ry-r.y)*Math.cos(r.yaw);
     const angle=wrap(r.yaw-v.yaw),preview=lane.pose(u+speed*.245,next).k;
     const bend=!!(r.k||preview||lane.pose(u+5.8,probe).k);
     const curvature=preview+.235*lateral+.88*angle;
     v.routeSteer16=clamp(Math.atan(WHEELBASE*curvature),-.56,.56);
     // A rolling service-brake reference approaches the goal from below,
     // then hands the final few millimetres to the stationary brake.
     const d=Math.max(0,goal-a),grip=Math.max(.6,Math.min(1.66,.54*v.brakeGrip));
     let cap=bend?Math.min(limit,2.65):limit;
     if(leader){
       // Same-lane following uses the measured bed stations, including over
       // the seam. Leave 11 m centre spacing plus 0.95 s of moving headway.
       const gap=leader.s-a,buffer=gap-11,front=Math.max(0,leader.speed);
       api.gapM=gap;
       cap=Math.min(cap,Math.max(0,front+.72*(buffer-.95*front)),
          Math.sqrt(Math.max(0,front*front+2*grip*buffer)));
     }
     v.routeSpeed16=waiting||d<.009?0:Math.min(cap,Math.sqrt(2*grip*d),2.55*d);
     v.previewStop16=false;
   }
 };
 const api={s:initialS,remaining:0,stopped:true,arrived:true,errorM:0,crossTrackM:0,headingError:0,curbGuards:0,
   get speed(){return t.speed},
   follow(front){
     if(front===api||front&&!(Number.isFinite(front.s)&&Number.isFinite(front.speed)))throw Error('Expected a lead haul controller');
     leader=front||null;api.gapM=leader?leader.s-api.s:null;return api
   },
   step(dt,goalS,limitMps=4,kg=0,lift=0,hold=false){
     if(!(dt>=0&&Number.isFinite(dt)&&Number.isFinite(goalS)&&Number.isFinite(limitMps)))throw RangeError('Invalid haul command');
     goal=goalS;limit=clamp(limitMps,0,4.8);waiting=!!hold||!limit;
     cmd.lift=clamp(lift,-1,1);
     const previous=t.nav,held=t.holdLane;
     t.nav=nav;t.holdLane=held||waiting;
     try{t.advance(dt,cmd,false,kg,true)}
     finally{t.nav=previous;t.holdLane=held}
     measure();
     return api
   }
 };
 measure();return api
}
