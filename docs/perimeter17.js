// Reversible point-to-point deliveries on the four existing paved streets.
// Arc length parameterizes the rear axle track, never the truck's pose.
import {createSite22} from './site22.js';
import {rockHazard19} from './small19.js';
import {createObstacle18} from './obstacle18.js';
import {createDriver17} from './driver17.js';
const names=['east','north','west','south'],H=Math.PI/2,R=.965;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const mod=(x,l)=>(x%l+l)%l,delta=(x,l)=>mod(x+.5*l,l)-.5*l;
const rnd=x=>Math.round(x*1000)/1000;
function street(e,n,w,s,r){
 const parts=[],station={},corners=[];let L=0;
 function line(x,y,i,length){
   station[names[i]]=L+length*.5;
   const yaw=(i+1)*H;parts.push({x,y,yaw,c:Math.cos(yaw),b:Math.sin(yaw),s:L,d:length});L+=length
 }
 function bend(x,y,i){
   corners.push({at:L,d:r*H});
   parts.push({x,y,yaw:i*H,s:L,d:r*H,r});L+=r*H
 }
 line(e,s+r,0,n-s-2*r);bend(e-r,n-r,0);
 line(e-r,n,1,e-w-2*r);bend(w+r,n-r,1);
 line(w,n-r,2,n-s-2*r);bend(w+r,s+r,2);
 line(w+r,s,3,e-w-2*r);bend(e-r,s+r,3);
 function pose(u,o={}){
   const a=mod(u,L);let p=parts[0];
   for(let j=1;j<8&&parts[j].s<=a;j++)p=parts[j];
   const v=a-p.s;
   if(p.r){
     const q=p.yaw+v/r;
     o.x=p.x+r*Math.cos(q);o.y=p.y+r*Math.sin(q);o.yaw=q+H;o.k=1/r
   }else{
     o.x=p.x+p.c*v;o.y=p.y+p.b*v;o.yaw=p.yaw;o.k=0
   }
   return o
 }
 function locate(x,y){
   let best=Infinity,z=0;
   for(let i=0;i<8;i++){
     const p=parts[i],dx=x-p.x,dy=y-p.y;
     let v;
     if(p.r){
       const a=mod(Math.atan2(dy,dx)-p.yaw,Math.PI*2);
       if(a>H)continue;
       v=r*a
     }else v=clamp(dx*p.c+dy*p.b,0,p.d);
     const d=p.r?(Math.hypot(dx,dy)-r)**2:(dx-p.c*v)**2+(dy-p.b*v)**2;
     if(d<best){best=d;z=p.s+v}
   }
   return mod(z,L)
 }
 function path(at,dist,dir){
    const n=Math.max(1,Math.ceil(dist/.78)),out=[];
    for(let i=0;i<=n;i++){const q=pose(at+dir*dist*i/n);out.push({x:q.x,y:q.y})}
    return out
 }
 return {L,station,pose,locate,path,corners}
}
const edges=(t,x=t.x,y=t.y,c=Math.cos(t.yaw),s=Math.sin(t.yaw))=>({x:x+1.485*c,y:y+1.485*s,hx:3.815,hy:1.25,c,s});
function separation(a,b){
 const dx=b.x-a.x,dy=b.y-a.y,c=Math.abs(a.c*b.c+a.s*b.s),s=Math.abs(a.c*b.s-a.s*b.c);
 return Math.max(Math.abs(dx*a.c+dy*a.s)-a.hx-b.hx*c-b.hy*s,Math.abs(dy*a.c-dx*a.s)-a.hy-b.hx*s-b.hy*c,
   Math.abs(dx*b.c+dy*b.s)-b.hx-a.hx*c-a.hy*s,Math.abs(dy*b.c-dx*b.s)-b.hy-a.hx*s-a.hy*c)
}
function envelope(o){
 const yaw=o.yaw||0;
 return {x:o.x,y:o.y,c:Math.cos(yaw),s:Math.sin(yaw),hx:o.hx||o.r,hy:o.hy||o.r}
}
function asphalt(v){
 // Four outer curbs and the raised central footway.
 return Math.abs(v.x+ .60)+Math.abs(v.c)*v.hx+Math.abs(v.s)*v.hy<31.60&&
   Math.abs(v.y-.5)+Math.abs(v.c)*v.hy+Math.abs(v.s)*v.hx<28.50&&
   separation(v,{x:-2.3,y:1,hx:21.1,hy:17.6,c:1,s:0})>.005
}
function spawn(unit,t,l,start,goal){
 const s=l.station[start],p=l.pose(s);
 Object.assign(t,{perimeter:true,east:unit==='B',holdLane:false,dispatching:false,approachGoal:null,
    speed:0,steer:0,tilt:0,z:-.02,x:p.x+R*Math.cos(p.yaw),y:p.y+R*Math.sin(p.yaw),yaw:p.yaw,
    phase:'ready',previewStop16:false});
 return {unit,t,l,s,goal,start,detector:createObstacle18(),path:[],arrived:false,stopped:false,sensorStop:false,challengeState:'off',challengeKind:'drum',direction:1,
  mode:'auto',status:'Departing',block:null,stats:{replans:0,reroutes:0,arrivals:0,sensorScans:0,sensorStops:0,sensorHoldS:0,
  challenges:0,physicalGuards:0,collisions:0,reservationS:0,travelM:0,minDrumM:null},lastScan:-1,lastPos:t.distance,ref:{},look:{}}
}
export function createPerimeter17(a,b,mode='learned'){
 const A=spawn('A',a,street(23.16,22.76,-26.36,-20.91,8.25),'east','north');
 const B=spawn('B',b,street(27.75,26.10,-29.36,-25.14,12.22),'west','south');
 const routes={A,B},pair=[A,B],network={nodes:[],edges:[]},events=[],owners=[null,null,null,null];
 let revision=0,time=0,bars=[],minGap=Infinity;
 const mark=(r,kind)=>{if(events.length<192)events.push({time_s:rnd(time),unit:r.unit,kind,goal:r.goal,direction:r.direction})};
 const position=r=>r.l.locate(r.t.x-R*Math.cos(r.t.yaw),r.t.y-R*Math.sin(r.t.yaw));
 function rebuild(){
   nav.obstacles=bars.concat(pair.flatMap(r=>r.hazard?[r.hazard]:[]),nav.site22?.rocks||[]);revision++
 }
 function plan(r,reason){
   const l=r.l; r.s=position(r);
   const to=l.station[r.goal],forward=mod(to-r.s,l.L),back=l.L-forward;
   const old=r.direction;
   r.direction=forward<=back?1:-1;
   if(r.block!=null){
      const gate=mod(r.block-r.s,l.L);
      r.direction=gate<forward?-1:1
   }
   if(old!==r.direction&&reason==='closure')r.stats.reroutes++;
   r.remaining=r.direction>0?forward:back;
   r.path=l.path(r.s,r.remaining,r.direction);r.arrived=!!(r.arrived&&r.remaining<.045);
   r.stats.replans++;r.status=r.direction>0?'Forward':'Reversing';
   mark(r,reason);revision++
 }
 function refresh(r){
   const {t,l}=r;r.s=position(r);
   let left=mod((l.station[r.goal]-r.s)*r.direction,l.L);
   if(left>l.L-.40)left=0;
   r.remaining=left;
   if(left<.035&&Math.abs(t.speed)<.07&&!r.arrived){
      r.arrived=true;r.stats.arrivals++;mark(r,'arrived')
   }
   r.stats.travelM=t.distance-r.lastPos;
   if(r.challengeState==='queued'&&!r.arrived&&Math.abs(t.speed)>.4&&r.remaining>12){
     const rock=r.challengeKind==='rock',ahead=r.direction>0?(rock?12.05:11.8):(rock?-8.65:-11.4),p=l.pose(r.s+ahead);
     if(!l.pose(r.s).k&&!p.k){
       r.hazard=rock?rockHazard19(r.unit,p.x,p.y,-.02,p.yaw):{x:p.x,y:p.y,z:-.02,r:.36,h:1.23,kind:'drum',unit:r.unit};
       r.challengeState='live';r.expires=time+6.5;r.stats.challenges++;mark(r,'hazard placed');rebuild()
     }
   }
   if(r.hazard&&time>=r.expires){r.hazard=null;r.challengeState='off';mark(r,'hazard removed');rebuild()}
 }
 const nav={perimeter:true,driver:createDriver17(mode),routes,network,obstacles:[],reservations:[],closure:'none',
   get revision(){return revision},get path(){return B.path},get status(){return B.status},get sensorStop(){return A.sensorStop||B.sensorStop},
   setDriver(m){return this.driver.setMode(m)},
   get detection(){return routes.A.detector.stats.mode},
   setDetection(m){return routes.A.detector.setMode(m)&&routes.B.detector.setMode(m)},
   setGoal(unit,goal){
      const r=routes[unit];if(!r||!names.includes(goal))return false;
      r.goal=goal;plan(r,'destination');return true
   },
   setClosure(name){
     if(name!=='none'&&!names.includes(name))return false;
     let next=[],at=[];
     if(name!=='none'){
       for(const offset of [-9.4,9.4,-11.5,11.5]){
          const test=[];let safe=true;
          for(const r of pair){
             const u=r.l.station[name]+offset,p=r.l.pose(u);
             if(p.k){safe=false;break}
             const sep=delta(u-r.s,r.l.L);
             if(Math.abs(sep)<(sep>0?7.1:3.1)+Math.max(0,Math.sign(sep)*r.t.speed)**2/3){safe=false;break}
             for(const z of [-.73,.73])test.push({kind:'barrier',unit:r.unit,
               x:p.x-Math.sin(p.yaw)*z,y:p.y+Math.cos(p.yaw)*z,z:-.02,hx:.75,hy:.27,r:.80,h:.86,yaw:p.yaw+H});
          }
          if(safe){next=test;at=pair.map(r=>r.l.station[name]+offset);break}
       }
       if(!next.length)return false
     }
     bars=next;this.closure=name;rebuild();
     pair.forEach((r,i)=>{r.block=at[i]??null;plan(r,'closure')});return true
   },
   testRock(unit='B'){return this.challenge(unit,'rock')},
   challenge(unit='B',kind='drum'){
     const r=routes[unit];if(!r)return false;
     if(r.challengeState==='off'){r.challengeKind=kind==='rock'?'rock':'drum';r.challengeState='queued';return 'queued'}
     r.challengeState='off';r.hazard=null;rebuild();return 'removed'
   },
   ingestScan(scan,unit=scan?.unit||'B'){
     const r=routes[unit];if(!r||!scan?.points||!(scan.tick>r.lastScan)||scan.tick/240<time-.7)return;
     r.lastScan=scan.tick;r.stats.sensorScans++;
     const t=r.t,c=Math.cos(t.yaw),s=Math.sin(t.yaw),primary=r.direction<0&&scan.rearPoints19&&r.detector.compactEnabled()?scan.rearPoints19:scan.points;
     const dir=r.direction;
     const det=r.detector;det.begin(primary,t,dir);
     const front=dir>0&&det.compactEnabled()&&scan.frontPoints19;
     for(const p of front?[primary,front]:[primary])for(let i=0;i<p.length&&det.hits.length<(det.stats.mode==='baseline'?3:64);i+=8){
       if(p[i+2]< -1.8||p[i+2]>2.10)continue;
       const x=p[i]-t.x,y=p[i+1]-t.y;
       const v=(x*c+y*s)*dir-(dir>0?5.31:2.37);
       // A mapped gate can remain visible beyond a delivery stop. Only
       // points inside this leg's swept approach can obstruct the vehicle.
       if(v<0||v>Math.min(r.remaining+.45,dir>0?8.05:12.35)||Math.abs(y*c-x*s)>1.2)continue;
       const u=r.l.locate(p[i],p[i+1]),near=r.l.pose(u,r.look);
       if(Math.hypot(near.x-p[i],near.y-p[i+1])<1.12)det.offer(p[i],p[i+1],p[i+2],.17,false,p===front)
     }
     const hits=det.finish();
     if(nav.site22.observe(r,dir,det,hits,primary,front,scan)){r.clears=0;return}
     // The tipper can mask the lower rear rings. Require corroboration on
     // consecutive sweeps when just one ray sees over the bed.
     r.rearHits=dir<0&&det.hits.length?1+(r.rearHits||0):0;
     if(det.confirmed||r.rearHits>=2||det.stats.coverageLost){
        if(!r.sensorStop){r.lastHazard=hits[0]||null;mark(r,det.stats.coverageLost?'coverage stop':'scan stop');r.stats.sensorStops++}
        r.sensorStop=true;r.clears=0
     }else if(r.sensorStop&&det.retains(r.lastHazard)){r.clears=0}
       else if(r.sensorStop&&Math.abs(t.speed)<.04&&++r.clears>=3){r.sensorStop=false;mark(r,'scan clear')}
   },
   step(dt,seconds){
     time=seconds;nav.site22.step(seconds);for(const r of pair){refresh(r);r.yield=false}
     this.reservations.length=0;
     for(let i=0;i<4;i++){
       let best=Infinity,chosen=null;
       for(const r of pair){
          const arc=r.l.corners[i],d=delta(r.s-arc.at-arc.d*.5,r.l.L);
          const gap=Math.abs(d)-arc.d*.5;
          if(gap<8.7&&(!r.arrived&&d*r.direction<0||gap<6.8)){
            if(owners[i]===r){chosen=r;break}
            if(gap<best){best=gap;chosen=r}
          }
       }
       owners[i]=chosen;
       if(chosen){
         const arc=chosen.l.corners[i],p=chosen.l.pose(arc.at+.5*arc.d);
         this.reservations.push({unit:chosen.unit,x:p.x,y:p.y,yaw:p.yaw,hx:3.815,hy:1.25,time_s:time,corner:i})
       }
       if(chosen)for(const r of pair)if(r!==chosen){
         const arc=r.l.corners[i],d=delta(r.s-arc.at-arc.d*.5,r.l.L);
         if(Math.abs(d)-arc.d*.5<8.3&&d*r.direction<0)r.yield=true
       }
     }
     // Independently inspect the actual poses in addition to guarding proposed motion.
     const physicalGap=separation(edges(a),edges(b));
     minGap=Math.min(minGap,physicalGap);
     for(const r of pair){
       const body=edges(r.t);
       if(physicalGap<0||!asphalt(body)||this.obstacles.some(o=>separation(body,envelope(o))<0))r.stats.collisions++;
       if(r.yield)r.stats.reservationS+=dt;if(r.sensorStop)r.stats.sensorHoldS+=dt;
       r.stopped=r.arrived||r.sensorStop||r.yield;
       r.status=r.arrived?'Parked':r.sensorStop?'LiDAR stop':r.yield?'Yield':r.direction>0?'Forward':'Reversing';
       if(r.t.distance>r.drawn+.7||r.drawn==null){r.path=r.l.path(r.s,r.remaining,r.direction);r.drawn=r.t.distance}
     }
   },
   drive(t,speed,steer,dt,boxes){
     const r=t===a?A:B,l=r.l,dir=r.direction,u=position(r),p=l.pose(u,r.ref);
     if(r.arrived){t.routeSpeed16=0;t.routeSteer16=0;t.previewStop16=false;return}
     const rx=t.x-R*Math.cos(t.yaw),ry=t.y-R*Math.sin(t.yaw);
     const lateral=(rx-p.x)*Math.sin(p.yaw)-(ry-p.y)*Math.cos(p.yaw),heading=wrap(p.yaw-t.yaw);
     const v=Math.abs(t.speed),curvature=l.pose(u+dir*v*.255,r.look).k;
     const curved=!!(p.k||curvature||l.pose(u+dir*4.9,r.look).k);
     const d=r.remaining,wet=t.wetness16??0;
     const cap=(curved?1.84:dir>0?4.2:3.05)*(1-.15*wet);
     const speedRef=dir*Math.min(cap,Math.sqrt(3.15*d),2.2*d);
     const target=Math.atan(4.805*(curvature+.34*lateral+.99*dir*heading));
     const action=nav.driver.drive(t,{direction:dir,lateral,heading,curvature,curved,approach:false,distance:d},{speed:speedRef,steer:target});
     t.routeSteer16=clamp(action.steer,-.56,.56);
     t.routeSpeed16=r.stopped?0:dir*Math.min(Math.abs(speedRef),Math.abs(action.speed));
     if(nav.site22.units[r.unit].state==='resume')t.routeSpeed16=dir*Math.min(.95,Math.abs(t.routeSpeed16));
     if(r.sensorStop)t.routeSpeed16=0;
     t.previewStop16=!!(r.sensorStop||r.yield);
   },
   clear(x,y,c,s,t){
     const truck=edges(t,x,y,c,s),other=t===a?b:a,r=t===a?A:B;
     let ok=asphalt(truck)&&separation(truck,edges(other))>.05;
     for(const o of this.obstacles){
       const d=separation(truck,envelope(o));
       if(d<.035)ok=false;
       r.stats.minDrumM=Math.min(r.stats.minDrumM??Infinity,d)
     }
     if(!ok)r.stats.physicalGuards++;
     return ok
   },
   report(){
      const out=r=>({...r.stats,detection:{...r.detector.stats},challengeKind:r.challengeKind,challengeState:r.challengeState,arrived:r.arrived,goal:r.goal,status:r.status,remaining:r.remaining,direction:r.direction});
      return {perimeter:true,site22:nav.site22.report(),crewRequests:nav.crewRequests,closure:this.closure,units:{A:out(A),B:out(B)},minTruckGapM:minGap,
       events:events.slice(),driver:this.driver.report(),physicalGuards:A.stats.physicalGuards+B.stats.physicalGuards,
       collisions:A.stats.collisions+B.stats.collisions,arrivals:A.stats.arrivals+B.stats.arrivals,
       minDrumM:A.stats.minDrumM==null?B.stats.minDrumM:B.stats.minDrumM==null?A.stats.minDrumM:Math.min(A.stats.minDrumM,B.stats.minDrumM),
       sensorScans:A.stats.sensorScans+B.stats.sensorScans,sensorDetours:0,
       sensorStops:A.stats.sensorStops+B.stats.sensorStops,detours:A.stats.reroutes+B.stats.reroutes}
   }
 };
 nav.site22=createSite22(nav,{refresh:rebuild,bypass(r,q){
    if(r.block!=null||nav.closure!=='none')return 0;
    const before=r.direction,at=r.l.locate(q.x,q.y);
    if(delta(at-r.s,r.l.L)*before<=.35)return 0;
    r.block=at;plan(r,'closure');
    return r.direction
 }});
 nav.testDebris=(unit='B',kind='loose')=>nav.site22.test(unit,kind);
 for(const r of pair){
   r.t.nav=nav;const {l,unit}=r;
   names.forEach((name,i)=>{
      const p=l.pose(l.station[name]),to=names[(i+1)%4];
      network.nodes.push({x:p.x,y:p.y,id:unit+'_'+name,unit,name});
      network.edges.push({unit,from:unit+'_'+name,to:unit+'_'+to,path:l.path(l.station[name],mod(l.station[to]-l.station[name],l.L),1),reversible:true})
   });
   plan(r,'dispatch')
 }
 return nav
}
