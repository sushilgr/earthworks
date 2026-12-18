// Freight network in metres. A and B share a loading berth with two docking
// headings. Their branches are reversible, so reverse motion retraces the
// same feasible swept envelope. Curves are parameterized at the tandem axle.
import {createSite22} from './site22.js';
import {rockHazard19} from './small19.js';
import {createObstacle18} from './obstacle18.js';
import {createDriver17} from './driver17.js';
const REAR=.965, BASE=4.805, STAGE=12.55, HALF=Math.PI/2;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x)),wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const corridors={
 A:{unit:'A',x:7.55,y:4.25,c:0,s:-1,yaw:-HALF,length:13.8,name:'South'},
 B:{unit:'B',x:7.63,y:4.33,c:1,s:0,yaw:0,length:13.62,name:'East'}
};
const S=(l,p)=>(p.x-l.x)*l.c+(p.y-l.y)*l.s;
const D=(l,p)=>(p.y-l.y)*l.c-(p.x-l.x)*l.s;
const point=(l,s,d)=>({x:l.x+l.c*s-l.s*d,y:l.y+l.s*s+l.c*d});
function curve(l,s,o,out={},branch=null){
 const w=Math.PI/l.length,u=clamp(s,0,l.length)*w,si=Math.sin(u);
 let m=o*w*Math.sin(2*u),a=2*w*w*o*Math.cos(2*u);
 out.y=o*si*si;
 // The independent entry and exit biases have zero position, slope and
 // curvature at their shared node. Any legal pair is C2-continuous.
 const bias=branch&&(s<l.length/2?branch.entry:branch.exit);
 if(bias){
   const v=Math.sin(2*u),c=Math.cos(2*u);
   out.y+=bias*v*v*v*v;m+=bias*8*w*v*v*v*c;
   a+=16*w*w*bias*v*v*(3*c*c-v*v)
 }
 out.yaw=l.yaw+Math.atan(m);
 out.k=s<0||s>l.length?0:a/Math.pow(1+m*m,1.5);
 return out
}
function pose(l,u,o,branch=null){
 const p=curve(l,u,o,{},branch),c=Math.cos(p.yaw),s=Math.sin(p.yaw),v=point(l,u-REAR,p.y);
 p.x=v.x+REAR*c;p.y=v.y+REAR*s;p.c=c;p.s=s;p.hx=3.815;p.hy=1.25;p.progress=S(l,p);
 return p
}
function drum(l,s,d){
 const q=point(l,s,d);return {...q,z:q.x>14?-.02:0,r:.36,h:1.23}
}
function barrier(l,s,d){
 const q=point(l,s,d);return {...q,kind:'barrier',z:q.x>14?-.02:0,h:.86,hx:.75,hy:.27,yaw:l.yaw+HALF,r:.80}
}
const overlap=(a,b,pad=0)=>{
 const x=b.x-a.x,y=b.y-a.y,ca=Math.cos(a.yaw),sa=Math.sin(a.yaw),cb=Math.cos(b.yaw),sb=Math.sin(b.yaw);
 const c=Math.abs(ca*cb+sa*sb),s=Math.abs(sa*cb-ca*sb);
 return Math.abs(x*ca+y*sa)<a.hx+b.hx*c+b.hy*s+pad&&Math.abs(y*ca-x*sa)<a.hy+b.hy*c+b.hx*s+pad&&
        Math.abs(x*cb+y*sb)<b.hx+a.hx*c+a.hy*s+pad&&Math.abs(y*cb-x*sb)<b.hy+a.hy*c+a.hx*s+pad
};
function gap(x,y,c,s,o){
 const dx=o.x-x,dy=o.y-y,a=c*dx+s*dy,b=Math.abs(-s*dx+c*dy);
 if(o.hx){
   const u=Math.cos(o.yaw),v=Math.sin(o.yaw),co=Math.abs(c*u+s*v),si=Math.abs(c*v-s*u);
   return Math.max(Math.abs(a-1.485)-3.815-o.hx*co-o.hy*si,b-1.25-o.hx*si-o.hy*co,
     Math.abs(dx*u+dy*v-1.485*(c*u+s*v))-o.hx-3.815*co-1.25*si,
     Math.abs(dy*u-dx*v-1.485*(s*u-c*v))-o.hy-1.25*co-3.815*si)
 }
 return Math.hypot(Math.max(a-5.30,-2.33-a,0),Math.max(b-1.25,0))-(o.r||0)
}
function graph(){
 const nodes=[{id:'Loader',x:7.59,y:4.29}],edges=[],branches={A:[],B:[]},adj=new Map();
 const belt={x:3.24,y:-6.55,hx:2.18,hy:1.27,yaw:0};
 for(const l of Object.values(corridors)){
   const unit=l.unit,goal=l.name;
   nodes.push({id:goal,...point(l,l.length,0)});
   const offsets=[0,...[.16,.27,.38,.50,.62,.74,.82,.90,.96,1,1.04,1.08,1.12,1.16].flatMap(v=>[v,-v])];
   for(const offset of offsets){
     const mid=pose(l,l.length/2,offset),id=unit+'_'+branches[unit].length;
     const pairs=[[],[]];
     for(let leg=0;leg<2;leg++)for(const bias of [0,-.075,.075]){
       const poses=[],qBias={entry:bias,exit:bias};let length=0,valid=true;
       for(let i=0;i<=56;i++){
         const q=pose(l,l.length*(i+56*leg)/112,offset,qBias),prev=poses.at(-1);
         if(prev)length+=Math.hypot(q.x-prev.x,q.y-prev.y);
         if(unit==='A'&&gap(q.x,q.y,q.c,q.s,belt)<.21)valid=false;
         if(Math.abs(Math.atan(BASE*q.k))>.56)valid=false;
         poses.push(q)
       }
       if(!valid)continue;
       const path=poses.filter((p,i)=>i%4===0).map(({x,y})=>({x,y}));
       const edge={id:id+'_'+leg+'_'+bias,from:leg?id:'Loader',to:leg?goal:id,unit,lengthM:length,path,reversible:true,biasM:bias,offset};
       Object.defineProperty(edge,'poses',{value:poses});
       pairs[leg].push(edge)
     }
     if(!pairs[0].length||!pairs[1].length)continue;
     nodes.push({id,x:mid.x,y:mid.y,offset,unit});
     for(const e of pairs.flat()){
       edges.push(e);
       if(!adj.has(e.from))adj.set(e.from,[]);
       adj.get(e.from).push(e)
     }
     branches[unit].push(join(pairs[0][0],pairs[1][0]))
   }
 }
 return {nodes,edges,branches,adj}
}
function join(first,last){
 return {id:first.to,offset:first.offset,entry:first.biasM,exit:last.biasM,edgeIds:[first.id,last.id],
    length:first.lengthM+last.lengthM,poses:first.poses.concat(last.poses.slice(1)),path:first.path.concat(last.path.slice(1))}
}
const {nodes,edges,branches,adj}=graph();
// Two-layer graph search. Keep all feasible labels at the intermediate
// nodes: clearance is a bottleneck cost, so a longer first edge can win
// once the second edge is known. Exit edges are evaluated only once.
export function plan17(unit,objects=[],wet=0,truck=null){
 const l=corridors[unit];let winner=null,feasible=0,score=Infinity,tested=0;
 const cache=new Map();
 const v=truck?wrap(truck.yaw-l.yaw):0,u=truck?S(l,truck)+REAR*(1-Math.cos(v)):0;
 function inspect(edge){
   if(cache.has(edge))return cache.get(edge);
   tested++;let margin=Infinity;
   if(truck&&((u<l.length/2)===(edge.from==='Loader'))){
     const ref=curve(l,u,edge.offset,{}, {entry:edge.biasM,exit:edge.biasM});
     if(Math.abs(ref.yaw-truck.yaw)>.065||Math.abs(ref.y-D(l,truck)+REAR*Math.sin(v))>.09)margin=-1
   }
   if(objects.length&&margin>0)for(const p of edge.poses){
     for(const o of objects)margin=Math.min(margin,gap(p.x,p.y,p.c,p.s,o));
     if(margin<.21)break
   }
   const price=edge.lengthM+(edge.biasM?.25:0); // steering transient penalty
   const result=margin<.21?null:{price,margin};
   cache.set(edge,result);return result
 }
 for(const first of adj.get('Loader')){
   if(first.unit!==unit)continue;
   const head=inspect(first);if(!head)continue;
   for(const last of adj.get(first.to)){
     if(last.to!==l.name)continue;
     const tail=inspect(last);if(!tail)continue;
     feasible++;
     const margin=Math.min(head.margin,tail.margin);
     const cost=head.price+tail.price+(.24+.16*wet)*first.offset**2+.083/(margin+.02);
     if(cost<score){winner={first,last,margin};score=cost}
   }
 }
 if(!winner)return null;
 return {...join(winner.first,winner.last),tested,feasible,plannedGapM:Number.isFinite(winner.margin)?winner.margin:null}
}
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
const initStats=()=>({replans:0,detours:0,noPaths:0,holds:0,holdS:0,brakeS:0,
 sensorStops:0,sensorHoldS:0,sensorScans:0,sensorReplans:0,sensorDetours:0,minDrumM:null,maxOffsetM:0,
 maxYawRad:0,lidarHits:0,confirmedScans:0,collisions:0,physicalGuards:0,reservationS:0,challenges:0});
const modeOK=m=>['auto','block','closed','clear'].includes(m);
export function createNavigation(a,b,mode='auto',southworks='auto',driver='learned',seed=1729){
 let time=0,revision=0,history=[],service=false;
 // Tip on the approach curve instead of carrying both loads all the
 // way to its centerline. Opposite approach arcs fan the two tailgate
 // discharges toward different shoulders of the same receiving apron.
 b.bayX=18.60;
 const scratch={},routes={},reservations=[],events=[];
 const mark=(r,kind,extra={})=>{if(events.length<256)events.push({unit:r.unit,time_s:+time.toFixed(3),kind,...extra})};
 const refresh=()=>{
   nav.obstacles=[...routes.A.obstacles,...routes.B.obstacles];
   for(const r of Object.values(routes))if(r.hazard)nav.obstacles.push(r.hazard);
   if(nav.site22)nav.obstacles.push(...nav.site22.rocks);
   revision++
 };
 // Receiving-bay recovery. The position comes from measured returns, never
 // from the cargo ledger. A work order keeps the brake applied until the
 // scanner verifies that the occupied ground can actually be driven over.
 const recovery21={state:'cruise',unit:'B',active:false,rangeM:null,limitMps:null,requested:false,
   rescans:0,slows:0,clears:0,holds:0,requests:0,attempts:0,proof:0,reason:'',lastSweepContacts:0};
 let target21=null,slowUntil=-1,lastSeen=-1;
 function state21(state,reason,limit=null){
   const h=recovery21;
   h.active=state!=='cruise';h.state=state;h.reason=reason;h.limitMps=limit;
   if(!h.active)h.rangeM=null
 }
 function distance21(z,t,dir){
   return dir*((z.x-t.x)*Math.cos(t.yaw)+(z.y-t.y)*Math.sin(t.yaw))-(dir>0?5.30:2.33)
 }
 function watch21(r,dir,det,hits,primary,front,scan){
   const t=r.t,h=recovery21,now=scan.tick/240;
   if(!target21&&(det.stats.mode!=='adaptive'||t.trips<1||!['haul','return'].includes(t.phase)||r.sensorStop))return false;
   const seen=det.hits.filter(p=>p.receiving&&p.height>.50);
   const evidence=seen.length>=3?seen:null;
   let near=null;
   if(evidence){
     const best=evidence.reduce((a,z)=>a.height>=z.height?a:z);
     let x=0,y=0,n=0,high=0,face=0;
     for(const z of evidence){
       if((z.x-best.x)**2+(z.y-best.y)**2>.66**2)continue;
       x+=z.x;y+=z.y;n++;if(z.height>.64)high++;
       if(det.hits.some(p=>z.height-p.height>.34&&(p.x-z.x)**2+(p.y-z.y)**2<.115**2))face++
     }
     if(n>=3&&high>=1)near={x:x/n,y:y/n,n,high,face,peak:best.height};
   }
   if(!target21){
     if(!near||det.stats.coverageLost||hits.some(p=>!p.receiving||p.compact))return false;
     const d=distance21(near,t,dir);h.rangeM=d;
     const critical=det.confirmed&&!det.stats.apronCaution;
     const reverse=dir<0&&near.high>=10&&near.peak>=.72&&d<1.18;
     const vertical=dir>0&&near.face>=2&&d<1.55;
     if(!critical&&!reverse&&!vertical){
       if(dir>0&&d>0&&d<5.4){
         if(h.state!=='approach'){h.slows++;mark(r,'apron approach',{gapM:d,speed:t.speed})}
         slowUntil=time+.72;
         // Keep a view at the next sweep, including pressure rise, one
         // worker interval and reserve distance to the leading corner.
         const grip=Math.max(1.2,Math.min(2.6,t.brakeGrip||2));
         state21('approach','Checking raised material',clamp(Math.sqrt(2*grip*Math.max(0,d-.55)+(.52*grip)**2)-.52*grip,.58,1.42))
       }
       return false
     }
     target21={...near,dir};h.holds++;h.attempts=h.proof=0;
     r.sensorStop=true;r.lastHazard=target21;r.stats.sensorStops++;r.stats.sensorReplans++;
     state21('braking','Receiving strip occupied',0);
     mark(r,'scan stop',{x:near.x,y:near.y,hits:near.high,speed:t.speed,apron:true,direction:dir});
   }
   const q=target21;
   h.rangeM=distance21(q,t,q.dir);
   r.sensorStop=true;
   if(near&&(near.x-q.x)**2+(near.y-q.y)**2<.97**2)lastSeen=now;
   if(Math.abs(t.speed)>.04||dir!==q.dir||det.stats.coverageLost){h.proof=0;return true}
   if(now-(q.lastProofTime??now)>.38)h.proof=0;
   h.rescans++;
   // A missing return, a blank sector or just a service report cannot
   // prove clearance. Require measured through-rays or low surface samples
   // directly over the original point in three fresh stationary views.
   const c=Math.cos(t.yaw),s=Math.sin(t.yaw);
   let through=0,mask=0,occupied=0;
   for(const cloud of front?[primary,front]:[primary]){
     const mount=dir<0?-2.43:cloud===primary?3.12:5.34;
     const X=t.x+mount*c,Y=t.y+mount*s;
     const dx=q.x-X,dy=q.y-Y,R=Math.hypot(dx,dy);
     if(R<.07)continue;
     for(let j=0;j<cloud.length;j+=8){
       const x=cloud[j],y=cloud[j+1],z=cloud[j+2]-t.z;
       if(!Number.isFinite(x+y+z))continue;
       const gap=(x-q.x)**2+(y-q.y)**2;
       if(gap<.62**2&&z>.29)occupied++;
       const u=((x-X)*dx+(y-Y)*dy)/R;
       if(u<=0)continue;
       const v=((y-Y)*dx-(x-X)*dy)/u;
       if(Math.abs(v)>.46)continue;
       // A high beam over the pile is no evidence about the space below.
       const aperture=dir<0?.82:cloud===primary?3.16:.68;
       const crossing=aperture+(z-aperture)*R/u;
       if(u>R+.24&&crossing<.47&&crossing>-.22||gap<.45**2&&Math.abs(z)<.18){
         through++;mask|=v<-.015?1:v>.015?2:4
       }
     }
   }
   if(occupied>=2)lastSeen=now;
   const blocked=occupied>=2||det.confirmed||near&&near.high>=3&&near.peak>.66;
   if(!blocked&&through>=5&&(mask&3)===3){
     q.lastProofTime=now;h.proof++;state21('verifying','Confirming measured clearance',0);
     if(h.proof>=3){
       h.clears++;h.requested=false;nav.site22.resolve('B',q);
       target21=null;r.sensorStop=false;r.lastHazard=null;lastSeen=-1;
       state21('resume','Three clear sweeps',.95);slowUntil=time+1.10;
       mark(r,'scan clear',{proof:h.proof,through,apron:true});
     }
     return true
   }
   h.proof=0;
   if(!blocked||now-lastSeen>.26){state21('verifying','Awaiting a clear view',0);return true}
   if(!h.requested){
     h.requests++;h.requested=true;
     nav.site22.request('B',q,'Remove debris obstructing the receiving strip');
     mark(r,'apron blocked',{x:q.x,y:q.y})
   }
   state21('hold','Clear the receiving strip before restarting',0);
   return true
 }
 function route(unit,t,initial){
   const l=corridors[unit],east=unit==='B',stats=initStats();
   let pending=null,held=false,loaded=0,lastScan=-1,clearScans=0,lastPlan=-1,expires=0,apronCandidate=null;
   const r={unit,t,stats,detector:createObstacle18(),mode:modeOK(initial)?initial:'auto',offset:0,obstacles:[],path:[],sensorStop:false,stopped:false,
     challengeState:'off',challengeKind:'drum',challenge(kind='drum'){if(this.challengeState==='off'){this.challengeKind=kind==='rock'?'rock':'drum';this.challengeState='queued';mark(this,'challenge queued');return 'queued'}
       this.challengeState='off';this.hazard=null;refresh();mark(this,'challenge removed');return 'removed'},
     get pending(){return !!pending},
     get status(){return this.sensorStop?'LiDAR stop':this.yield?'Yield':this._status},
     set status(v){this._status=v},
     setMode(next){if(!modeOK(next))return false;if(next!==this.mode){this.mode=next;change('operator')}return true},
     atStage(){
        const v=t.yaw-l.yaw,ref=curve(l,S(l,t)+REAR*(1-Math.cos(v)),this.offset,scratch,this.branch);
        return Math.abs(D(l,t)-REAR*Math.sin(v)-ref.y)<.14&&Math.abs(t.yaw-ref.yaw)<.12
     },
     ingestScan(scan){
       if(!scan||!Number.isFinite(scan.tick)||scan.tick<=lastScan||scan.tick/240<Math.max(lastPlan,time-.65))return;
       lastScan=scan.tick;stats.sensorScans++;
       let n=0;const bins=scan.obstacleBins??scan.drumBins;if(bins)for(const d of bins)if(d>0&&Number.isFinite(d))n++;
       if(n){stats.lidarHits+=n;stats.confirmedScans++}
       const primary=t.phase==='return'&&scan.rearPoints19&&this.detector.compactEnabled()?scan.rearPoints19:scan.points;
       if(!primary||this.stopped||(!east&&service))return;
       const dir=t.phase==='haul'?1:t.phase==='return'?-1:t.phase==='ready'?(east?Math.sign(t.approachGoal-t.x):1):0;
       if(!dir)return;
       const stop=this.sensorStop?8.6:Math.max(4.8,1.57+.35*Math.abs(t.speed)+t.speed*t.speed/(2*Math.max(1.8,Math.min(t.brakeGrip||3,3))));
       const pos=S(l,t),c=Math.cos(t.yaw),s=Math.sin(t.yaw),det=this.detector;
       const front=dir>0&&det.compactEnabled()&&scan.frontPoints19;
       det.begin(primary,t,dir,front,scan.tick);
       for(const points of front?[primary,front]:[primary])for(let i=0;i<points.length&&det.hits.length<(det.stats.mode==='baseline'?25:64);i+=8){
         const x=points[i],y=points[i+1],z=points[i+2];
         if(z< -1.8||z>3.35)continue;
         if(east?(x<9.14||x>26.88||y<.45||y>8.08):(x<5.47||x>11.3||y>1.54||y< -15.12))continue;
         const ax=(x-t.x)*c+(y-t.y)*s;
         if(dir>0?(ax<5.37||ax>6.15+stop):(ax> -2.43||ax< -3.18-stop))continue;
         const receiving=east&&x>13.55&&x<20.15&&y>1.68&&y<6.98&&
             !(det.stats.mode==='baseline'&&this.sensorStop&&this.lastHazard&&Math.abs(this.lastHazard.x-x)<.75&&Math.abs(this.lastHazard.y-y)<.75);
         const o={x,y,r:.08};
         for(const q of this.branch.poses){
           const ahead=(q.progress-pos)*dir;
           if(ahead<0||ahead>stop)continue;
           if(gap(q.x,q.y,q.c,q.s,o)<.035){det.offer(x,y,z,.27,receiving,points===front);break}
         }
       }
       const hits=det.finish();
       if(nav.site22.observe(this,dir,det,hits,primary,front,scan)){clearScans=0;return}
       if(east&&watch21(this,dir,det,hits,primary,front,scan)){clearScans=0;return}
       // Only measured geometry reaches the planner. The compact-target
       // exception uses two distinct rays and an off-path shoulder check.
       // The receiving apron has moving, uncovered fragments. Require
       // a second observation of low isolated relief before acquiring a
       // stop there. A missing or displaced return restarts corroboration.
       if(!this.sensorStop&&det.confirmed&&hits[0]?.compact&&hits[0].receiving&&hits[0].height<.46){
          const a=hits[0],b=apronCandidate;
          apronCandidate={x:a.x,y:a.y,tick:scan.tick};
          if(!b||scan.tick-b.tick>110||(a.x-b.x)**2+(a.y-b.y)**2>.55**2)return
       }else apronCandidate=null;
       if(det.stats.coverageLost){
         if(!this.sensorStop){stats.sensorStops++;mark(this,'coverage stop');this.lastHazard=null}
         this.sensorStop=true;clearScans=0
       }else if(!this.sensorStop&&det.stats.apronCaution){
         // Retain occupancy and reduce the target speed on a measured heap.
         // An existing hold, lost coverage or a new upright target wins.
         this.cautionUntil=time+.65;clearScans=0;
         mark(this,'apron caution',{x:hits[0].x,y:hits[0].y,speed:t.speed,limitMps:1.2})
       }else if(det.confirmed){
         clearScans=0;
         if(!this.sensorStop){
           this.lastHazard=hits[0];stats.sensorReplans++;
           // A return is the visible face, not the whole object. Pad sparse
           // surfaces before checking the unseen back and sides.
           const occupied=hits.map(p=>({x:p.x,y:p.y,r:.28}));
           const solution=plan17(unit,[...this.obstacles,...occupied],t.wetness16||0,t);
           if(solution&&(solution.edgeIds[0]!==this.branch.edgeIds[0]||solution.edgeIds[1]!==this.branch.edgeIds[1])){
             stats.sensorDetours++;if(!this.offset&&t.phase==='haul'&&t.routeCounted16)stats.detours++;commit(solution,'scan detour');mark(this,'scan detour',{offsetM:this.offset,hits:hits.length});return
           }
           stats.sensorStops++;this.sensorStop=true;mark(this,'scan stop',{x:hits[0].x,y:hits[0].y,hits:hits.length,speed:t.speed})
         }
       }else if(this.sensorStop&&det.retains(this.lastHazard)){
         clearScans=0
       }else if(this.sensorStop&&det.stats.mode!=='baseline'&&this.lastHazard&&det.hits.some(p=>
          p.receiving&&p.height>=.56&&(p.x-this.lastHazard.x)**2+(p.y-this.lastHazard.y)**2<.60**2)){
         // A partially masked face may fall below the acquisition threshold.
         // Its last measured location can sustain a stop, never initiate one.
         clearScans=0
       }else if(this.sensorStop&&Math.abs(t.speed)<.08&&++clearScans>=3){
          this.sensorStop=false;clearScans=0;mark(this,'scan clear')
       }
     },
     step(dt){
       if(east&&!target21&&recovery21.active&&time>=slowUntil)state21('cruise','');
       if(this.mode!=='closed'&&S(l,t)<.045&&Math.abs(t.speed)<.19&&(pending||loaded!==t.trips)&&!(!east&&service)){
          loaded=t.trips;change(pending||'next load')
       }
       const rock=this.challengeKind==='rock',canDivert=!rock&&this.mode==='clear'&&S(l,t)<.045&&Math.abs(t.speed)<.10;
       if(this.challengeState==='queued'&&t.phase==='haul'&&(canDivert||(Math.abs(t.speed)>.65&&S(l,t)<7.2))&&!this.stopped&&!this.sensorStop){
         const at=canDivert?(east?7.02:7.13):S(l,t)+(rock?9.18:9.3),skew=canDivert?-.986:this.offset*.58+.12;
         this.hazard=drum(l,at,skew);
         if(rock)this.hazard=rockHazard19(unit,this.hazard.x,this.hazard.y,this.hazard.z,l.yaw);
         if(!east)this.hazard.z=t.road?.sample?.(this.hazard.x,this.hazard.y)||0;
         this.challengeState='live';expires=time+(canDivert?12:5.5);stats.challenges++;refresh();mark(this,'challenge live',{x:this.hazard.x,y:this.hazard.y})
       }
       if(this.hazard&&time>=expires){this.challengeState='off';this.hazard=null;refresh();mark(this,'challenge removed')}
       if(t.phase==='haul'&&!t.routeCounted16){t.routeCounted16=true;if(this.offset)stats.detours++}
       else if(t.phase!=='haul')t.routeCounted16=false;
       if(this.sensorStop)stats.sensorHoldS+=dt;
       if(this.stopped){stats.holdS+=dt;if(!held)stats.holds++}
       held=this.stopped;stats.maxOffsetM=Math.max(stats.maxOffsetM,Math.abs(D(l,t)));
       stats.maxYawRad=Math.max(stats.maxYawRad,Math.abs(wrap(t.yaw-l.yaw)));
       const c=Math.cos(t.yaw),s=Math.sin(t.yaw);
       for(const o of nav.obstacles){
          const d=gap(t.x,t.y,c,s,o);
          if(d<0)stats.collisions++;
          stats.minDrumM=stats.minDrumM===null?d:Math.min(stats.minDrumM,d)
       }
     },
     service(on){if(!east){
       if(on){this.obstacles=[];this.sensorStop=false;this.stopped=false;this.status='Grading';refresh()}
       else change('grader clear')
     }},
     setup(){change('initial approach')},
     report(){return {...stats,detection:{...this.detector.stats},status:this.status,caution:this.cautionUntil>time,mode:this.mode,challengeKind:this.challengeKind,challengeState:this.challengeState,pending:this.pending,stopped:this.stopped,sensorStop:this.sensorStop,offsetM:this.offset,branch:this.branch.id,edgeIds:[...this.branch.edgeIds]}}
   };
   // The road graph retains its full paved length for conflict checks.
   // The dispatched line ends at the actual tip marker on that road.
   function tripPath(p){
     if(!p)return [];
     if(!east)return p.path;
     const path=p.path.filter(q=>q.x<t.bayX),tail=path.at(-1),beyond=p.path[path.length];
     if(tail&&beyond)path.push({x:t.bayX,y:tail.y+(beyond.y-tail.y)*(t.bayX-tail.x)/(beyond.x-tail.x)});
     return path
   }
   function commit(p,reason){
     const d=p?.offset,blocked=!p;
     stats.replans++;if(blocked)stats.noPaths++;
     r.stopped=blocked;r.path=tripPath(p);
     if(p){r.offset=d;r.branch=p}else if(!r.branch)r.branch=branches[unit][0];
     r.status=blocked?'Road closed':d?(east?(d>0?'North':'South'):(d>0?'East':'West'))+' detour':'Direct route';
     if(history.length<160)history.push({time_s:+time.toFixed(3),unit,reason,status:r.status,mode:r.mode,tested:p?.tested??edges.filter(e=>e.unit===unit).length,edgeIds:p?.edgeIds??[],
       feasible:p?.feasible??0,offsetM:d??null,branch:p?.id??null,plannedGapM:p?.plannedGapM??null,obstacles:r.obstacles.map(o=>({...o}))});
     refresh()
   }
   function change(label){
     pending=null;lastPlan=time;clearScans=0;apronCandidate=null;r.sensorStop=!!(east&&target21);
     if(!east&&service){pending=label;return}
     const u=S(l,t),wet=t.wetness16||0;
     if(r.mode==='closed'){
       const stop=t.speed*t.speed/4;
       const x=u+6.29+(t.speed>0?stop:0)<=l.length+5.35?
           Math.max(7.25,u+6.29+(t.speed>0?stop:0)):Math.min(l.length-3.48,u-3.43-(t.speed<0?stop:0));
       r.obstacles=[-1.59,0,1.59].map(v=>barrier(l,x,v));
       if(!east)for(const o of r.obstacles)o.z=t.road?.sample?.(o.x,o.y)||0;
       commit(plan17(unit,r.obstacles,wet),label);return
     }
     const fixed=r.mode==='block',second=r.mode==='auto'&&!!(t.trips%2);
     const jitter=(((Math.imul(seed+7,113)+t.trips*41)>>>0)%101)/100;
     const side=east?(second?1:-1):-1;
     const shift=east?.92+jitter*.085:(second?1.10:.965)+jitter*.055;
     const q=r.mode==='clear'?[]:[drum(l,(east?7.02:7.13)+(jitter-.5)*.10,side*(fixed?.96:shift))];
     if(!east&&q.length)q[0].z=t.road?.sample?.(q[0].x,q[0].y)||0;
     const solution=plan17(unit,q,wet);
     if(r.branch&&u>.045&&solution&&solution.offset!==r.offset){
       r.obstacles=[];r.stopped=false;pending=label;r.path=tripPath(r.branch);r.status='Clear to loader';refresh();return
     }
     r.obstacles=q;commit(solution,label)
   }
   return r
 }
 const nav={routes,recovery21,network:{nodes,edges},obstacles:[],reservations,driver:createDriver17(driver),
   get path(){return routes.B.path},get mode(){return routes.B.mode},get status(){return routes.B.status},
   get pending(){return routes.B.pending},get sensorStop(){return routes.B.sensorStop||routes.A.sensorStop},
   get stopped(){return routes.B.stopped},get revision(){return revision},
   setMode(m,u='B'){return routes[u]?.setMode(m)??false},
   setDriver(m){return this.driver.setMode(m)},
   get detection(){return routes.A.detector.stats.mode},
   setDetection(m){return routes.A.detector.setMode(m)&&routes.B.detector.setMode(m)},
   atStage(){return routes.B.atStage()},
   challenge(u='B',kind='drum'){return routes[u]?.challenge(kind)},
   testRock(u='B'){return this.challenge(u,'rock')},
   ingestScan(q,u=q?.unit||'B'){routes[u]?.ingestScan(q)},
   step(dt,now,dispatch){
     time=now;nav.site22.step(now);
     if(dispatch&&service!==dispatch.service){service=dispatch.service;routes.A.service(service)}
     routes.A.step(dt);routes.B.step(dt);reserve(dt,dispatch)
   },
   drive(t,speed,steer,dt,boxes){
      const unit=t.east?'B':'A',r=routes[unit],l=corridors[unit];
      const c=Math.cos(t.yaw),s=Math.sin(t.yaw),dir=Math.sign(speed||t.speed);
      const wet=clamp(t.wetness16||0,0,1);
      const curved=!!(r.offset||r.branch.entry||r.branch.exit)&&(t.east||t.dispatching),active=t.phase!=='manual'&&!!(t.dispatching||t.approachGoal!=null);
      const cap=(curved?3.04:dir>0?4.65:3.30)*(1-.17*wet);
      let target=Math.sign(speed)*Math.min(Math.abs(speed),cap*clamp(t.governor??1,.45,1));
      if(active&&dir){
         const local=wrap(t.yaw-l.yaw),u=S(l,t)+REAR*(1-Math.cos(local)),ref=curve(l,u,curved?r.offset:0,scratch,curved?r.branch:null);
         const lateral=ref.y-D(l,t)+REAR*Math.sin(local),heading=wrap(ref.yaw-t.yaw);
         steer=clamp(Math.atan(BASE*(ref.k+.34*lateral+.99*dir*heading)),-.56,.56);
         if(target){
            const end=t.dispatching?(t.phase==='haul'?(t.east?t.bayX-l.x:l.length):t.east?STAGE-l.x:0):(t.east?t.approachGoal-l.x:l.y-t.approachGoal);
            const q={lateral,heading,curvature:ref.k,direction:dir,distance:Math.abs(end-S(l,t)),approach:!t.dispatching,curved};
            const action=this.driver.drive(t,q,{speed:target,steer});
            target=dir*Math.min(Math.abs(target),Math.abs(action.speed));steer=clamp(action.steer,-.56,.56)
         }
         if(dir>0&&r.cautionUntil>time)target=Math.min(target,1.2);
         if(t.east&&recovery21.active&&Number.isFinite(recovery21.limitMps))target=dir*Math.min(Math.abs(target),recovery21.limitMps);
         if(nav.site22.units[unit].state==='resume')target=dir*Math.min(.95,Math.abs(target));
         if(r.stopped||r.sensorStop||r.yield)target=0
      }
      const free=preview(t,boxes,dir,c,s);
      if(free<6){
        const safe=Math.sqrt(2*Math.min(2.35,.8*t.brakeGrip)*Math.max(0,free-.22));
        if(safe<Math.abs(target)){target=Math.sign(target)*safe;r.stats.brakeS+=dt}
      }
      t.previewStop16=!!speed&&!target;t.routeSpeed16=target;t.routeSteer16=steer
   },
   clear(x,y,c,s,t){
     for(const o of this.obstacles)if(gap(x,y,c,s,o)<.055){routes[t?.east?'B':'A'].stats.physicalGuards++;return false}
     return true
   },
   report(){
     const A=routes.A.report(),B=routes.B.report(),total={};
     for(const key of Object.keys(initStats()))total[key]=key==='minDrumM'?(A[key]==null?B[key]:B[key]==null?A[key]:Math.min(A[key],B[key])):
         key.startsWith('max')?Math.max(A[key],B[key]):A[key]+B[key];
     return {...total,site22:nav.site22.report(),crewRequests:nav.crewRequests,recovery21:{...recovery21},status:this.status,mode:this.mode,pending:this.pending,stopped:this.stopped,sensorStop:this.sensorStop,
       offsetM:B.offsetM,driver:this.driver.report?.(),units:{A,B},history:structuredClone(history),events:structuredClone(events)}
   }
 };
 function reserve(dt,dispatch){
   const A=routes.A,B=routes.B;
   A.yield=B.yield=false;
   for(const [j,r] of [A,B].entries()){
     const t=r.t,l=corridors[r.unit],u=S(l,t),d=t.phase==='haul'?1:t.phase==='return'?-1:
       (t.east&&t.approachGoal!=null&&Math.abs(t.approachGoal-t.x)>.04?Math.sign(t.approachGoal-t.x):0);
     for(let k=0;k<3;k++){
       const i=j*3+k,q=reservations[i]??(reservations[i]={unit:r.unit,hx:3.815,hy:1.25});
       const ahead=k*d*Math.min(1.8,.5+Math.abs(t.speed)*.58);
       const forecast=t.east&&(t.phase==='return'||(t.phase==='ready'&&t.approachGoal===STAGE))?Math.max(STAGE-l.x,u+ahead):u+ahead;
       const pose=k&&d?r.branch.poses[clamp(Math.round(forecast*112/l.length),0,112)]:t;
       q.x=pose.x+1.485*Math.cos(pose.yaw);q.y=pose.y+1.485*Math.sin(pose.yaw);q.yaw=pose.yaw;q.time_s=time+k*.6
     }
   }
   if(!dispatch)return;
   for(let k=1;k<3;k++)if(overlap(reservations[k],reservations[3+k],.26)){
      const yielding=dispatch?.active==='B'?A:B;yielding.yield=true;yielding.stats.reservationS+=dt;break
   }
 }
 routes.A=route('A',a,southworks);routes.B=route('B',b,mode);
 nav.site22=createSite22(nav,{refresh});
 nav.testDebris=(unit='B',kind='loose')=>nav.site22.test(unit,kind);
 routes.A.setup();routes.B.setup();
 const l=corridors.B;let u=STAGE-l.x,p;
 for(let i=0;i<5;i++){p=pose(l,u,routes.B.offset,routes.B.branch);u+=STAGE-p.x}
 Object.assign(b,{x:p.x,y:p.y,yaw:p.yaw,routeCounted16:false});
 a.routeCounted16=false;a.nav=b.nav=nav;reserve(0);return nav
}
