// Pier 23. Road crew controls the same visible rigs and beds as the yard.
// All stations, forces and times are SI. A work order follows its original
// fragment identities, never a timer or the truck's proximity alone.
import {lanes23,roads23} from './lanes23.js';
import {createCrawler23} from './crawlers23.js';
import {createHaul23} from './hauls23.js';
import {spall23} from './shards23.js';
import {armPins7} from './rig7.js';
const {sin,cos,hypot,atan2,abs,PI}=Math,clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),wrap=a=>atan2(sin(a),cos(a));
const ease=t=>t*t*(3-2*t),deg=PI/180,roadZ=-.02,G=9.81;
const folded=[4.85,3.82,-140,0],move=(a,b,k)=>a+clamp(b-a,-k,k);
const round=v=>Math.round(v*100)/100;
function arm(e,r,height,angle,slew,dt){
 const a=angle*deg,x=r-.65-1.35*cos(a),z=height-1.75-1.35*sin(a);
 const stick=-Math.acos(clamp((x*x+z*z-5.7**2-2.9**2)/(2*5.7*2.9),-1,1));
 const boom=atan2(z,x)-atan2(2.9*sin(stick),5.7+2.9*cos(stick)),q=[boom,stick,a-stick-boom];
 for(let i=0;i<3;i++)e.dq[i]=dt?(q[i]-e.q[i])/dt:0;
 e.q.set(q);e.slewRate=dt?(slew-e.slew)/dt:0;e.slew=slew;
 const {pins,links}=armPins7(q);e.pins.set(pins);e.links.set(links);
 const c=cos(e.yaw+slew),s=sin(e.yaw+slew);
 e.tip.set([e.x+r*c,e.y+r*s,e.z+height]);e.forward.set([c,s,0]);e.up.set([0,0,1])
}
function blade(d,lift){
 const c=cos(d.yaw),s=sin(d.yaw);d.lift=lift;d.tilt=0;
 d.tip.set([d.x+3.25*c,d.y+3.25*s,d.z+lift]);d.forward.set([c,s,0]);d.up.set([0,0,1])
}
export function createField23(y){
 const {inner,outer}=lanes23(),offset=roads23.indexOf(y.plan.startRoad),rocks=[],events=[],jobs=[];
 const e=y.earth.excavator,d=y.earth.dozer,ts=[y.truck,y.truck2],stats=y.cargo.stats,nav=y.fleet.nav;
 let total=0;
 for(let i=0;i<4;i++){
   const road=roads23[(i+offset)%4],turn=+(offset+i>=4);
   // Locate the requested first spill along the marked lane. The working
   // tracks, picking radius and receiving bed share that measured station.
   const mark=i===0?y.plan.stopOffset:0;
   const I=inner.station[road]+turn*inner.L+mark,O=outer.station[road]+turn*outer.L+mark;
   const p=inner.pose(I),c=cos(p.yaw),s=sin(p.yaw);
   const job={road,I,O,c,s,x:p.x,y:p.y,truck:i%2,items:[],kg:0};jobs.push(job);
   for(let k=0;k<9;k++){
     const id=9*roads23.indexOf(road)+k,{r,h,kg}=spall23(id);
     const u=.54+.62*Math.floor(k/3)+.134*sin(id*17+1)+.235*cos(2.3*(k%3)+.4*i),v=(k%3-1)*.352+.028*cos(id*9.3);
     const o={id,order:i,r,h,kg,u,v,x:p.x+u*c-v*s,y:p.y+u*s+v*c,z:roadZ,yaw:id*2.47,pitch:0,mode:'road',vx:0,vy:0,vz:0,truck:i%2,touched:false};
     job.kg+=kg;total+=kg;rocks.push(o);job.items.push(o)
   }
 }
 let j=jobs[0],age=0,time=0,loadN=0,camS=j.I-1,camYaw=inner.pose(camS).yaw,camX=j.x,camY=j.y;
 const ex=createCrawler23('excavator',inner,j.I-11),dz=createCrawler23('dozer',inner,j.I+7.8,-1);
 const A=createHaul23(ts[0],outer,j.O-12),B=createHaul23(ts[1],outer,j.O-29).follow(A);
 ex.apply(e);dz.apply(d);blade(d,.4);arm(e,...folded,0);y.vehicles22.update();
 const cycle=y.cycle={goal:4,loads:[],done:false,phase:'dispatch'};
 const field={jobs,events,rocks,ex,dz,A,B,total,rev:1,index:0,phase:'dispatch',done:false,fault:'',step,camera,snapshot,
   get job(){return j},get seconds(){return time},get orders(){return cycle.loads.length}};
 const scans={A:0,B:0};nav.obstacles=[];
 for(const u of ['A','B'])nav.routes[u].path=outer.path(0,outer.L,1);
 nav.ingestScan=(scan,unit='A')=>{scans[unit==='B'?'B':'A']++};
 const log=phase=>events.push({time_s:round(time),road:j.road,truck:j.truck?'B':'A',phase,loaded_kg:round(stats.loadedKg),stored_kg:round(stats.storedKg)});
 log('dispatch');
 const change=p=>{cycle.phase=field.phase=p;age=0;log(p)};
 const fail=reason=>{field.fault=reason;change('hold')};
 const watch={};
 function step(dt){
   const n=Math.max(1,Math.ceil(dt*60-1e-6));
   for(let i=0;i<n&&!field.done&&!field.fault;i++)advance(dt/n)
 }
 function advance(h){
   const p=field.phase,tip=p==='tip',bay=tip||p==='haul'||p==='lower',pushing=p==='push',travel=p==='dispatch';
   const t=ts[j.truck],T=bay?j.O+39:j.O;
   time+=h;age+=h;
   if(age>65)return fail('Route held · reset or change first street');
   ex.payloadKg=e.rubbleKg||0;
   ex.step(h,j.I-6.85,2.4).apply(e);
   dz.step(h,j.I+(pushing||p==='lift blade'?3.28:6.8),pushing?.9:2.4,pushing?loadN:0).apply(d);
   blade(d,move(d.lift,pushing||p==='lower blade'?.012:.43,h*.42));
   y.vehicles22.update();
   const lift=tip?1:p==='lower'?-1:0;
   A.step(h,T+(bay?15:j.truck?12:-3),4,ts[0].carried,lift,travel&&j.truck===1&&ex.remaining>23);y.vehicles22.refresh(3);
   B.step(h,T+(bay?0:j.truck?-3:-17),4,ts[1].carried,lift,travel&&ex.remaining>23);y.vehicles22.refresh(4);
   y.fleet.minGap=Math.min(y.fleet.minGap,hypot(ts[1].x-ts[0].x,ts[1].y-ts[0].y)-7.63);
   nav.routes.A.s=A.s%outer.L;nav.routes.B.s=B.s%outer.L;
   for(const u of ['A','B']){
     const v=u==='A'?A:B,l=nav.routes[u];
     l.status=bay?(tip?'Tipping':p==='lower'?'Lowering':'Hauling'):!v.arrived?'En route':l.t===t?'At loader':'Staged';
     l.remaining=Math.max(0,v.remaining);l.goal=bay?'bay':j.road
   }
   const ready=A.arrived&&B.arrived&&ex.arrived&&dz.arrived;
   if(travel&&ready)change('lower blade');
   else if(p==='lower blade'&&d.lift<=.013)change('push');
   else if(pushing){push(h);if(dz.arrived)change('lift blade')}
   else if(p==='lift blade'&&d.lift>.41)change('clear');
   else if(p==='clear'&&ready)change('reach');
   else if(p==='haul'&&ready)change('tip');
   else if(tip&&stats.storedCount===rocks.length)change('lower');
   else if(p==='lower'&&ts.every(t=>t.tilt===0)){
     field.done=cycle.done=nav.routes.A.arrived=nav.routes.B.arrived=true;
     for(const car of ts)car.trips=1;
     change('complete')
   }
   const dx=t.x-e.x,dy=t.y-e.y,R=hypot(dx,dy),turn=wrap(atan2(dy,dx)-e.yaw);
   const high=[5.55,3.98,-135,0],over=[R,3.98,-132,turn],dump=[R,3.00,-75,turn];
   let q=folded;
   function animate(a,b,duration,next){
     const u=ease(Math.min(1,age/duration));q=a.map((v,i)=>v+(b[i]-v)*u);
     if(age>=duration)change(next)
   }
   const reach=[7.27,1.3,-78,0],bite=[7.23,.068,-81,0],curl=[5.71,.075,-109,0],carry=[5.45,1.1,-132,0];
   switch(p){
    case 'reach':animate(folded,reach,2.1,'descend');break;
    case 'descend':animate(reach,bite,1.28,'scoop');break;
    case 'scoop':animate(bite,curl,1.85,'curl');break;
    case 'curl':animate(curl,carry,1.26,'raise');break;
    case 'raise':animate(carry,high,2.15,'slew');break;
    case 'slew':animate(high,over,2.25,'transfer');break;
    case 'transfer':animate(over,dump,1.62,'settle');break;
    case 'settle':q=dump;if(age>1.1){
      if(j.items.some(o=>o.mode!=='bed'))fail('Incomplete transfer · inspect the work area');
      else{cycle.loads.push({street:j.road,kg:round(j.kg),truck:j.truck?'B':'A',time:round(time)});change('recover')}
    }break;
    case 'recover':animate(dump,over,1.4,'return');break;
    case 'return':animate(over,folded,2.55,'next');break;
    case 'next':if(field.index<3){j=jobs[++field.index];change('dispatch')}else change('haul');break;
   }
   arm(e,...q,h);
   const r=q[0],a=q[2]*deg,c=cos(e.yaw+e.slew),s=sin(e.yaw+e.slew);
   let bucket=0;ts[0].carried=ts[1].carried=0;
   for(const o of rocks){
     const car=ts[o.truck],C=cos(car.yaw),S=sin(car.yaw);
     if(o.mode==='road'){
       if(p!=='scoop'||!o.touched)continue;
       const x=o.x-e.tip[0],y=o.y-e.tip[1];
       if(abs(x*c+y*s)>.13||abs(y*c-x*s)>.61||e.tip[2]>o.z+o.h)continue;
       o.mode='bucket';o.picked=time
     }
     if(o.mode==='bucket'){
       const lx=.3+.33*Math.floor(o.id%9/3),ly=(o.id%3-1)*.33,lz=.21;
       const along=r+(lx-1.35)*cos(a)-lz*sin(a),z=e.tip[2]+(lx-1.35)*sin(a)+lz*cos(a);
       const k=Math.min(1,h*18),X=e.x+along*c-ly*s,Y=e.y+along*s+ly*c;
       o.vx=(X-o.x)*k/h;o.vy=(Y-o.y)*k/h;o.vz=(z-o.z)*k/h;
       o.x+=o.vx*h;o.y+=o.vy*h;o.z+=o.vz*h;field.rev++;
       if(p==='transfer'&&q[2]>-90){o.mode='fall';o.vx*=.25;o.vy*=.25;o.vz=Math.min(0,o.vz)}
       else bucket+=o.kg
     }
     if(o.mode==='fall'||o.mode==='out'){
       o.vz-=G*h;o.x+=h*o.vx;o.y+=h*o.vy;o.z+=h*o.vz;field.rev++;
       if(o.mode==='fall'&&o.z<=car.z+1.245){
         const u=(o.x-car.x)*C+(o.y-car.y)*S,v=(o.y-car.y)*C-(o.x-car.x)*S;
         if(abs(u)>2.06||abs(v)>1.09)return fail('Load outside bed · hold');
         o.u=u;o.v=v;o.mode='bed';o.speed=0;o.loaded=time;stats.loadedKg+=o.kg;stats.loadedCount++;
       }else if(o.mode==='out'&&o.z<=roadZ){
         o.z=roadZ;o.mode='stored';o.pitch=0;o.stored=time;car.stored+=o.kg;
         stats.storedCount++;stats.deliveredCount++;stats.deliveredKg+=o.kg;stats.storedKg+=o.kg
       }
     }
     if(o.mode==='bed'){
       const a=car.tilt;
       o.speed=Math.max(0,o.speed+h*G*(sin(a)-.42*cos(a)));o.u-=h*o.speed;
       const k=o.id%9,sign=o.order<2?-1:1;
       if(!a){o.u=move(o.u,sign*(.46+Math.floor(k/3)*.39+.043*sin(o.id*7)),h*1.2);o.v=move(o.v,(k%3-1)*.415+.058*cos(o.id*5),h*.85)}
       const w=-2.21+(o.u+2.21)*cos(a)-.105*sin(a);
       o.x=car.x+w*C-o.v*S;o.y=car.y+w*S+o.v*C;
       o.z=car.z+1.14+(o.u+2.21)*sin(a)+.105*cos(a);
       o.yaw=car.yaw+PI;o.pitch=-a;field.rev++;
       if(o.u< -2.28&&car.gate>.45){
         o.mode='out';o.vx=-o.speed*cos(a)*C;o.vy=-o.speed*cos(a)*S;o.vz=-o.speed*sin(a)
       }else car.carried+=o.kg
     }
   }
   e.rubbleKg=y.rubble.stats.bucketKg=bucket;
   stats.payloadKg=ts[0].carried+ts[1].carried;stats.peakKg=Math.max(stats.peakKg,stats.payloadKg);
   const follow=bay?ts[1]:travel?inner.pose((dz.s+ex.s)*.5,watch):j;
   const k=1-Math.exp(-h*1.85);
   camX+=(follow.x-camX)*k;camY+=(follow.y-camY)*k;
   camYaw+=wrap((bay?ts[1].yaw:travel?watch.yaw:atan2(j.s,j.c))-camYaw)*k;
   y.vehicles22.update()
 }
 function push(h){
   const b=(d.tip[0]-j.x)*j.c+(d.tip[1]-j.y)*j.s;
   loadN=0;
   for(const o of j.items)o.prev=o.u;
   for(let pass=0;pass<12;pass++){
     for(const o of j.items)if(o.u+o.r>b&&abs(o.v)<1.86&&d.lift<o.h){o.u=b-o.r;o.touched=true}
     for(const a of j.items)for(const b of j.items)if(a.id<b.id){
       const u=b.u-a.u,v=b.v-a.v,r=a.r+b.r,l=u*u+v*v;
       if(l<r*r&&l>1e-10){
         const w=(r/Math.sqrt(l)-1)*.5;
         a.u-=u*w;b.u+=u*w;a.v-=v*w*.12;b.v+=v*w*.12;
         if(a.touched||b.touched)a.touched=b.touched=true
       }
     }
   }
   for(const o of j.items){
     if(o.u!==o.prev)loadN+=o.kg*(G*.62+Math.min(3,abs(o.prev-o.u)/h));
     o.x=j.x+o.u*j.c-o.v*j.s;o.y=j.y+o.u*j.s+o.v*j.c;
     o.yaw+=2*(o.prev-o.u)
   }
   field.rev++
 }
 function camera(yaw=0,pitch=.24,zoom=1,aspect=1.85){
   const a=camYaw-.55+yaw,el=clamp(pitch+.45,.16,1.42),r=15.3*zoom;
   const X=camX+1.65*sin(camYaw)-1.32*cos(camYaw),Y=camY-1.65*cos(camYaw)-1.32*sin(camYaw);
   return {eye:[clamp(X+r*cos(el)*cos(a),-31.4,29.8),clamp(Y+r*cos(el)*sin(a),-26.5,27.9),1.65+r*sin(el)],aim:[X,Y,1.65],fov:Math.max(.396,.61/aspect)}
 }
 function snapshot(){
   return {phase:field.phase,street:j.road,truck:j.truck?'B':'A',orders:field.orders,seconds:round(time),totalKg:round(total),bucketKg:round(e.rubbleKg||0),bedsKg:ts.map(t=>round(t.carried)),storedKg:round(stats.storedKg),counts:rocks.reduce((m,o)=>(m[o.mode]=(m[o.mode]||0)+1,m),{}),scans:{...scans},fault:field.fault}
 }
 return field
}
