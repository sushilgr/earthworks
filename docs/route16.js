// Local path lattice for the east transfer lane. Poses reference the tandem
// axle. Search uses the swept chassis, including the long cab overhang, not
// just a buffered centerline. The same path is feasible in reverse.
// Distances in metres; +X is east, +Y north. The loader and tipper both
// require parallel, centered trucks, so terminal position and slope are fixed.
const BASE=4.805, REAR=.965, X0=7.63-REAR, SPAN=21.25-7.63, Y=4.33;
const W=Math.PI/SPAN, K=2*W*W, STAGE=12.55;
const clamp=(x,l,h)=>Math.max(l,Math.min(h,x));
function curve(x,offset,out={}){
 const a=clamp(x-X0,0,SPAN)*W,s=Math.sin(a),m=offset*W*Math.sin(2*a);
 out.y=Y+offset*s*s;
 out.yaw=Math.atan(m);
 out.k=offset*K*Math.cos(2*a)/Math.pow(1+m*m,1.5);
 return out
}
function pose(rx,offset){
 const p=curve(rx,offset);
 p.c=Math.cos(p.yaw);p.s=Math.sin(p.yaw);
 p.x=rx+REAR*p.c;p.y+=REAR*p.s;return p
}
function drum(x,y){return {x,y,z:x>14?-.02:0,r:.36,h:1.23}}
function clearance(x,y,c,s,o){
 const dx=o.x-x,dy=o.y-y,a=c*dx+s*dy,b=Math.abs(-s*dx+c*dy);
 return Math.hypot(Math.max(a-5.30,-2.33-a,0),Math.max(b-1.25,0))-o.r
}
function list(offset){
 const poses=[];let length=0,prev;
 for(let i=0;i<=108;i++){
   const p=pose(X0+SPAN*i/108,offset);
   if(prev)length+=Math.hypot(p.x-prev.x,p.y-prev.y);
   poses.push(p);prev=p
 }
 return {offset,poses,length}
}
// ~12.6 cm between footprint evaluations. Safety margin includes discretization
// and a tracking allowance. Costs prefer a low-curvature route with reserve.
const lattice=[list(0),...[.18,.34,.5,.66,.82,.92,1,1.06,1.12,1.16].flatMap(d=>[list(d),list(-d)])];
export function planEast(obstacles,wet=0){
 let best=null,score=Infinity,feasible=0;
 for(const r of lattice){
   let margin=Infinity;
   for(const p of r.poses){
     for(const o of obstacles)margin=Math.min(margin,clearance(p.x,p.y,p.c,p.s,o));
     if(margin<.21)break;
   }
   if(margin<.21)continue;
   const cost=r.length+(.24+.16*wet)*r.offset*r.offset+.083/(margin+.02);
   feasible++;
   if(cost<score){score=cost;best={offset:r.offset,length:r.length,plannedGapM:margin===Infinity?null:margin,
     path:r.poses.filter((p,i)=>!(i%3)).map(({x,y})=>({x,y}))}}
 }
 return best&&{...best,feasible}
}
// Continuous front/rear braking preview for both trucks. Project each other
// vehicle and plant onto the driver's longitudinal and transverse axes. The
// final SAT test in hauler remains authoritative, even under manual control.
function preview(t,boxes,dir,c,s){
 if(!boxes||!dir)return Infinity;
 let free=Infinity;
 for(const b of boxes){
    if(!b||!(b.hx>0&&b.hy>0))continue;
    const dx=b.x-t.x,dy=b.y-t.y;
    if(Math.abs(dx)>18||Math.abs(dy)>18)continue;
    const along=(dx*c+dy*s)*dir;
    if(along<0)continue;
    const u=Math.cos(b.yaw||0),v=Math.sin(b.yaw||0);
    const a=Math.abs(c*u+s*v),l=Math.abs(c*v-s*u);
    if(Math.abs(dy*c-dx*s)>1.31+b.hx*l+b.hy*a)continue;
    free=Math.min(free,along-b.hx*a-b.hy*l-(dir>0?5.30:2.33));
 }
 return free
}
export function createNavigation(a,b,mode='auto'){
 const history=[],scratch={},stats={replans:0,detours:0,noPaths:0,holds:0,holdS:0,brakeS:0,
   sensorStops:0,sensorHoldS:0,sensorScans:0,minDrumM:null,maxOffsetM:0,maxYawRad:0,lidarHits:0,confirmedScans:0,collisions:0};
 let offset=0,pending=null,loaded=0,held=false,seq=0,time=0;
 let lastScan=-1,clearScans=0,lastPlan=-1;
 function resetScan(){
   lastPlan=time;nav.sensorStop=false;clearScans=0
 }
 function update(q,label){
   const p=planEast(q,b.wetness16??0);
   resetScan();nav.obstacles=q;nav.path=p?.path??[];
   nav.stopped=!p;nav.pending=false;pending=null;seq++;
   stats.replans++;if(!p)stats.noPaths++;
   if(p)offset=p.offset;
   nav.status=p?(offset>0?'North detour':offset<0?'South detour':'Direct route'):'Road closed';
   if(history.length<96)history.push({time_s:+time.toFixed(3),reason:label,status:nav.status,mode:nav.mode,
     tested:lattice.length,feasible:p?.feasible??0,offsetM:p?.offset??null,
     plannedGapM:p?.plannedGapM??null,obstacles:q.map(o=>({...o}))})
 }
 function work(){
   if(nav.mode==='clear')return [];
   // The crew shifts the work zone to the other shoulder once the east truck
   // returns for its second load. A pinned block keeps the first obstruction.
   const sign=nav.mode==='auto'&&b.trips%2?-1:1;
   return [drum(14.65,Y-sign*.935)]
 }
 function change(label){
   const x=b.x;
   if(nav.mode==='closed'){
     // Lay out the line beyond the truck's *stopping* envelope. A closure
     // must never create a drum inside a passing vehicle.
     const stop=b.speed*b.speed/4;
     const barrier=x+6.20+(b.speed>0?stop:0)<=26.7?
        Math.max(14.65,x+6.20+(b.speed>0?stop:0)):Math.min(17,x-3.35-(b.speed<0?stop:0));
     update([drum(barrier,Y-1.61),drum(barrier,Y),drum(barrier,Y+1.61)],label);
     return
   }
   // A bent lane cannot change side underneath the rig. Remove the closure
   // now and complete the current approach on its existing tangent. A new
   // obstacle is admitted only at a safe replan point at the loader.
   const q=work(),target=planEast(q,b.wetness16??0);
   if(x>b.homeX+.045&&target&&target.offset!==offset){
      resetScan();nav.obstacles=[];nav.stopped=false;nav.pending=true;
      const r=lattice.find(r=>r.offset===offset);
      nav.path=r.poses.filter((p,i)=>!(i%3)).map(({x,y})=>({x,y}));
      nav.status='Clear to loader';pending=label;seq++;return
   }
   update(q,label)
 }
 const nav={
   mode:['auto','block','closed','clear'].includes(mode)?mode:'auto',obstacles:[],path:[],sensorStop:false,
   get status(){return this.sensorStop?'LiDAR stop':this._status},
   set status(v){this._status=v},
   stopped:false,pending:false,get revision(){return seq},
   setMode(next){
     if(!['auto','block','closed','clear'].includes(next))return false;
     if(next!==this.mode){this.mode=next;change('operator')}
     return true
   },
   atStage(t){
     const ref=curve(t.x-REAR*Math.cos(t.yaw),offset,scratch);
     return Math.abs(t.y-REAR*Math.sin(t.yaw)-ref.y)<.14&&Math.abs(t.yaw-ref.yaw)<.12;
   },
   ingestScan(scan){
     if(!scan||!Number.isFinite(scan.tick)||scan.tick<=lastScan)return;
     if(scan.tick/240<Math.max(lastPlan,time-.65))return; // stale worker response
     lastScan=scan.tick;stats.sensorScans++;
     let n=0;
     if(scan.drumBins)for(const d of scan.drumBins)if(d>0&&Number.isFinite(d))n++;
     if(n){stats.lidarHits+=n;stats.confirmedScans++}
     const points=scan.points;
     if(!points||this.stopped)return;
     // Geometry only: neither class nor instance labels drive the brake.
     // Sweep from the current vehicle along the selected curve through the
     // service-brake distance, sensor interval and a bumper reserve.
     const dir=b.phase==='haul'?1:b.phase==='return'?-1:Math.sign(b.approachGoal-b.x);
     if(!dir||!['haul','return','ready'].includes(b.phase))return;
     // Preserve the larger envelope after braking so it cannot shrink
     // past the object and spuriously authorize a restart.
     const stop=this.sensorStop?7:1.38+.30*Math.abs(b.speed)+b.speed*b.speed/(2*Math.max(1.8,Math.min(b.brakeGrip||3,3)));
     const poses=lattice.find(r=>r.offset===offset).poses;
     const lo=dir>0?b.x+4.4:b.x-3.1-stop,hi=dir>0?b.x+6+stop:b.x-1.4;
     let hits=0,sample=-1;
     for(let i=0;i<points.length&&hits<3;i+=8){
       const x=points[i],y=points[i+1],z=points[i+2];
       // Crop the apron and reject pavement, canopy and own-body echoes.
       if(x<lo||x>hi||x<9.14||x>26.88||y<.45||y>8.08||z<.29||z>3.35)continue;
       // The apron doubles as a low receiving bed. Ignore its surveyed
       // fill envelope only inside the existing discharge footprint.
       if(x>13.55&&x<20.15&&y>1.68&&y<6.98&&z<.83&&
          !(this.sensorStop&&Math.abs(this.lastHazard[0]-x)<.74&&Math.abs(this.lastHazard[1]-y)<.74))continue;
       const c=Math.cos(b.yaw),s=Math.sin(b.yaw),ax=(x-b.x)*c+(y-b.y)*s;
       if(dir>0?ax<5.35:ax> -2.40)continue;
       for(const q of poses){
          const ahead=(q.x-b.x)*dir;
          if(ahead<0||ahead>stop)continue;
          const dx=x-q.x,dy=y-q.y,along=dx*q.c+dy*q.s;
          if(along> -2.45&&along<5.42&&Math.abs(dy*q.c-dx*q.s)<1.36){hits++;sample=i;break}
       }
     }
     // Require spatial support and three clear scans at rest to release.
     // A disconnected sensor cannot release a latched occupied corridor.
     if(hits>=3){
       if(!this.sensorStop){stats.sensorStops++;this.lastHazard=Array.from(points.slice(sample,sample+8))}
       this.sensorStop=true;clearScans=0
     }else if(this.sensorStop&&Math.abs(b.speed)<.08&&++clearScans>=3)this.sensorStop=false
   },
   step(dt,seconds){
     time=seconds;
     if(this.mode!=='closed'&&b.x<=b.homeX+.045&&Math.abs(b.speed)<.19&&(pending||loaded!==b.trips)){
       loaded=b.trips;change(pending||'next load')
     }
     if(b.phase==='haul'&&!b.routeCounted16){
        b.routeCounted16=true;if(offset)stats.detours++;
     }else if(b.phase!=='haul')b.routeCounted16=false;
     if(this.sensorStop)stats.sensorHoldS+=dt;
     if(this.stopped){stats.holdS+=dt;if(!held)stats.holds++}
     held=this.stopped;
     stats.maxOffsetM=Math.max(stats.maxOffsetM,Math.abs(b.y-Y));
     stats.maxYawRad=Math.max(stats.maxYawRad,Math.abs(b.yaw));
     if(!this.obstacles.length)return;
     const c=Math.cos(b.yaw),s=Math.sin(b.yaw);
     for(const o of this.obstacles){
       const d=clearance(b.x,b.y,c,s,o);
       if(d<0)stats.collisions++;
       stats.minDrumM=stats.minDrumM===null?d:Math.min(stats.minDrumM,d);
     }
   },
   // Curvature feed-forward plus rear-axle cross-track and heading feedback.
   // The driver's steering rack and traction limits still integrate motion.
   drive(t,speed,steer,dt,boxes){
     const c=Math.cos(t.yaw),s=Math.sin(t.yaw),dir=Math.sign(speed||t.speed);
     const wet=clamp(t.wetness16||0,0,1);
     const cap=(t.east&&offset?3.04:dir>0?4.65:3.30)*(1-.17*wet);
     let target=Math.sign(speed)*Math.min(Math.abs(speed),cap*clamp(t.governor??1,.45,1));
     if(t.east&&dir){
       const rx=t.x-REAR*c,ref=curve(rx,offset,scratch);
       const err=ref.y-(t.y-REAR*s),angle=ref.yaw-t.yaw;
       steer=clamp(Math.atan(BASE*(ref.k+.34*err+.99*dir*angle)),-.56,.56);
       if(this.stopped||this.sensorStop)target=0;
     }
     const free=preview(t,boxes,dir,c,s);
     if(free<6){
       const safe=Math.sqrt(2*Math.min(2.35,.8*t.brakeGrip)*Math.max(0,free-.22));
       if(safe<Math.abs(target)){target=Math.sign(target)*safe;stats.brakeS+=dt}
     }
     t.previewStop16=!!speed&&!target;
     t.routeSpeed16=target;t.routeSteer16=steer
   },
   clear(x,y,c,s){
     for(const o of this.obstacles)if(clearance(x,y,c,s,o)<.07)return false;
     return true
   },
   report(){return {...stats,status:this.status,mode:this.mode,pending:this.pending,
      stopped:this.stopped,sensorStop:this.sensorStop,offsetM:offset,history:history.map(q=>({...q,obstacles:q.obstacles.map(o=>({...o}))}))}}
 };
 if(nav.mode==='closed')change('initial closure');
 else update(work(),'initial approach');
 // The first frame is spawned already parked at the stand-by line. There
 // are no subsequent pose writes outside the truck's kinematic integrator.
 let rx=STAGE-REAR,p;
 for(let i=0;i<5;i++){p=pose(rx,offset);rx+=STAGE-p.x}
 Object.assign(b,{x:p.x,y:p.y,yaw:p.yaw,routeCounted16:false});
 a.nav=b.nav=nav;
 return nav
}
