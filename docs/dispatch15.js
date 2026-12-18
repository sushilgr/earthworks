// The crew can request access, but only one bed may occupy the loading box.
// The east truck backs in on a paved spur. The south truck uses the earth road.
import {createNavigation} from './route17.js';
import {createMaintenance} from './maintenance15.js';
const clamp=(n,l,h)=>Math.max(l,Math.min(n,h)), near=(a,b,d=.035)=>Math.abs(a-b)<d;
const approach=(v,goal,d)=>v+clamp(goal-v,-d,d);
const stage=12.55, stop=-3.88, south=-19.65;
function gradePose(g,road,dt){
 let f=0,m=0,b=0;
 for(let i=0;i<6;i++){
   const x=g.x+(i%2?1:-1),y=g.y+[2.8,-1.6,-2.88][i>>1];
   const z=road.sample(x,y);
   g.wheelZ[i]=z+.58;
   if(i<2)f+=z;else m+=z;
   b+=(i%2?-1:1)*z
 }
 const pitch=Math.atan((f*.5-m*.25)/5.04);
 const u=1-Math.exp(-dt*9);
 g.pitch+=(pitch-g.pitch)*u;g.roll+=(Math.atan(b/6)-g.roll)*u;
 g.z+=(m*.25+2.24*pitch-g.z)*u;
 const on=g.phase==='grade'||g.phase==='lower';
 g.bladeLift=approach(g.bladeLift,on?clamp(road.sample(g.x,g.y)-g.z-.018,-.09,.08):.28,.57*dt);
 g.bladeYaw=approach(g.bladeYaw,on?.16:0,.3*dt)
}
export function createDispatch(cargo){
 const {truck:a,truck2:b}=cargo;
 const g={enabled:false,wheelZ:new Float64Array(6)};
 const d={grader:g,enabled:false,events:[],jobs:[],threshold:86,
   reset(p,road){
     this.enabled=g.enabled=!!p.fleet;this.events=[];this.jobs=[];this.active='A';this.queue='A';this.last=0;
     this.blockedS=this.concurrentS=this.calls=0;this.time=0;this.minGap=1e6;this.stage=stage;
     this.road=road;this.threshold=p.threshold??86;this.policy=createMaintenance({thresholdMM:this.threshold});
     a.graderBox=null;this.service=false;this.prediction=null;this.cargoWaiting=false;
     this.nav=null;if(!this.enabled)return;
     Object.assign(b,{x:stage,y:4.33,yaw:0,homeX:7.63,homeY:4.33,bayX:21.25,bayY:4.33,east:true,road:road.vehicle('B'),surface:a.surface});
     Object.assign(g,{x:a.homeX,y:south,z:-.02,yaw:Math.PI/2,pitch:0,roll:0,spin:0,steer:0,bladeLift:.28,bladeYaw:0,
       phase:'standby',speed:0,distance:0,workM:0,bladeM3:0});
     this.nav=createNavigation(a,b,p.roadworks,p.southworks,p.driver,p.seed);gradePose(g,road,1);this.record('reserved','A')
   },
   record(kind,unit){if(this.events.length<512)this.events.push({time_s:+this.time.toFixed(3),kind,unit})},
   get loader(){return this.active==='B'?b:a},
   get total(){return a.trips+b.trips},
   get atLoader(){
     const t=this.loader;
     return !this.service&&!t.dispatching&&Math.abs(t.speed)<.08&&Math.abs(t.x-t.homeX)<.08&&Math.abs(t.y-t.homeY)<.08&&t.tilt<.01
   },
   barriers(){return [{x:b.x+1.485*Math.cos(b.yaw),y:b.y+1.485*Math.sin(b.yaw),hx:3.815,hy:1.25,yaw:b.yaw},{x:g.x,y:g.y-.2,yaw:g.yaw,hx:3.98,hy:1.72},...this.nav.obstacles.map(o=>({x:o.x,y:o.y,hx:o.hx??o.r,hy:o.hy??o.r,yaw:o.yaw||0}))]},
   observe(yard){
     const q=yard.log.predictions.at(-1);
     if(!q||q===this.last)return;
     this.last=q;this.prediction=this.policy.observe(q,'A');
     if(this.prediction.trigger){this.record(this.policy.mode==='learned'?'learned service request':'forecast exceeds threshold','G');this.calls++}
   },
   step(dt,yard,auto){
     this.time=yard.clock/240;
     const road=this.road,c=yard.cycle;
     a.holdLane=b.holdLane=false;this.nav.step(dt,this.time,this);
     
     if(a.phase==='haul'&&this.active==='A'&&a.y<.05){
       this.active='B';this.record('reserved','B')
     }
     if(b.phase==='haul'&&this.active==='B'&&b.x>11.68){
       this.active='A';this.record('reserved','A')
     }
     // Keep a returning vehicle behind the stop line until the crossing
     // truck's rear overhang has actually cleared the loading pad.
     b.approachGoal=this.active==='B'&&auto&&(!c||c.loads.length<c.goal)?b.homeX:stage;
     if(a.phase==='return'&&(this.active==='B'||b.x<11.68)){a.holdLane=true;this.blockedS+=dt}
     if(b.phase==='ready'&&b.approachGoal===b.homeX&&a.y>.05)b.holdLane=true;
     if(a.dispatching&&b.dispatching)this.concurrentS+=dt;
     const cB=Math.cos(b.yaw),sB=Math.sin(b.yaw);
     const dx=Math.max(0,b.x+1.485*cB-3.815*Math.abs(cB)-1.25*Math.abs(sB)-a.x-1.25),dy=Math.max(0,b.y+1.485*sB-1.25*Math.abs(cB)-3.815*Math.abs(sB)-a.y-2.33);
     this.minGap=Math.min(this.minGap,Math.hypot(dx,dy));
     if(auto&&this.policy.requested&&!this.service&&a.phase==='ready'&&Math.abs(a.y-a.homeY)<.12&&a.carried===0&&b.x>11.68&&this.active==='A'){
       this.service=true;g.phase='secure';this.record('close south road','G')
     }
     a.approachGoal=null;
     if(this.service){
       a.approachGoal=5.73;
       if(g.phase==='secure'&&a.y>5.68&&Math.abs(a.speed)<.15){
         g.phase='approach';this.record('road reserved','G');
         this.job={start_s:this.time,decision:this.prediction,before:road.section(g.x,-6.7,stop),priorM3:g.bladeM3}
       }
       if(g.phase!=='secure')a.holdLane=true;
     }
     a.graderBox={x:g.x,y:g.y-.2,hx:4.02,hy:1.79,yaw:g.yaw};
     if(this.service&&!auto){a.holdLane=true;b.holdLane=true;return}
     if(this.service){
       let goal=null,limit=3.8;
       if(g.phase==='approach')goal=-6.72;
       if(g.phase==='lower'&&Math.abs(g.bladeLift-clamp(road.sample(g.x,g.y)-g.z-.018,-.09,.08))<.002){g.phase='grade';this.record('blade engaged','G')}
       if(g.phase==='grade'){goal=stop;limit=1.22}
       if(g.phase==='raise'&&g.bladeLift>.275)g.phase='reverse';
       if(g.phase==='reverse'){goal=south;limit=3.95}
       const dist=goal==null?0:goal-g.y;
       const req=Math.sign(dist)*Math.min(limit,Math.sqrt(3.9*Math.abs(dist)));
       const before=g.speed;
       g.speed=approach(g.speed,req,dt*(Math.abs(req)<Math.abs(g.speed)?3:1.86));
       let ds=(before+g.speed)*.5*dt;
       if(goal!=null&&Math.abs(ds)>=Math.abs(dist)){ds=dist;g.speed=0}
       if(ds&&yard.vehicles22?.clear('grader',g.x,g.y+ds,g.yaw)===false){
         ds=0;g.speed=0;this.blockedS+=dt
       }
       g.y+=ds;g.distance+=Math.abs(ds);g.spin+=ds/.58;
       if(g.phase==='grade'&&ds>0){
         g.bladeM3+=road.grade(g.x,g.y,g.yaw,ds,3.55*Math.cos(g.bladeYaw),.105);g.workM+=ds
       }
       if(goal!=null&&near(goal,g.y,.001)&&Math.abs(g.speed)<.085){
         g.speed=0;
         if(g.phase==='approach')g.phase='lower';
         else if(g.phase==='grade'){
           g.phase='raise';this.record('blade raised','G');
           const job=this.job;job.end_s=this.time;job.after=road.section(g.x,-6.7,stop);job.movedM3=g.bladeM3-job.priorM3;
           this.jobs.push(job)
         }else if(g.phase==='reverse'){
           g.phase='standby';this.policy.finish(this.time);this.service=false;this.record('open south road','G')
         }
       }
     }else if(auto&&a.phase==='ready'&&a.y>a.homeY+.003)a.approachGoal=a.homeY;
     const lift=g.bladeLift,yaw=g.bladeYaw;
     gradePose(g,road,dt);
     if((lift!==g.bladeLift||yaw!==g.bladeYaw)&&yard.vehicles22?.clear('grader',g.x,g.y,g.yaw)===false){
       g.bladeLift=lift;g.bladeYaw=yaw;this.blockedS+=dt
     }
   },
   report(){
     const vehicle=t=>({x:t.x,y:t.y,yaw:t.yaw,mode:t.phase,trips:t.trips,travelM:t.distance,storedKg:t.stored,bedKg:t.carried,speed:t.speed,tilt:t.tilt});
     const navigation=this.nav?.report();
     return {navigation,trucks:[vehicle(a),vehicle(b)],reservation:this.active,minTruckGapM:navigation?.perimeter?navigation.minTruckGapM:this.minGap,gapMeasure:navigation?.perimeter?'separating axis of body rectangles':'truck reference point distance',overlappingDispatchS:this.concurrentS,heldS:this.blockedS,thresholdMM:this.threshold,
       services:this.jobs,decisions:this.policy.history,events:this.events,grader:{phase:g.phase,y:g.y,x:g.x,speed:g.speed,distanceM:g.distance,gradedM:g.workM,movedM3:g.bladeM3}}
   }
 };
 return d
}
