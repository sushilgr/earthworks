import {craneContacts22} from './craneContact22.js';
import {createCargo} from './cargo.js';
import {createRubble} from './rubble.js';
// Independent native fracture graphs share a mobile hoist and rigid contacts.
// All world transforms are orthonormal. Impulses, corrections and angular
// reactions are returned in the source frame before integrating the next step.
const idle=Object.freeze({}),R=.65,M=2900;
function transform(a,b) {
 const dx=a.x-b.x,dy=a.y-b.y,c=Math.cos(b.yaw),s=Math.sin(b.yaw);
 return {x:dx*c+dy*s,y:dy*c-dx*s,z:(a.z||0)-(b.z||0),c:Math.cos(a.yaw-b.yaw),s:Math.sin(a.yaw-b.yaw)}
}
function sector(p,i){
 return {i,p,frame:null,touched:null,incoming:false,idle:false,neighbors:[],
   prepare(dt=0){
     this.incoming=false;this.touched.fill(0);
     const {min:l,max:h}=p.bounds;
     let x0=l[0],x1=h[0],y0=l[1],y1=h[1],z0=l[2],z1=h[2];
     const a=p.projectiles;
     for(let k=0;k<a.length;k+=9){
       const x=a[k+1],y=a[k+2],z=a[k+3],r=a[k+7]+dt*Math.hypot(a[k+4],a[k+5],a[k+6]);
       x0=Math.min(x0,x-r);x1=Math.max(x1,x+r);y0=Math.min(y0,y-r);y1=Math.max(y1,y+r);
       z0=Math.min(z0,z-r);z1=Math.max(z1,z+r)
     }
     Object.assign(this,{x0,x1,y0,y1,z0,z1});
     const x=(x1+x0)*.5,y=(y1+y0)*.5,w=(x1-x0)*.5,d=(y1-y0)*.5;
     const {c,s}=this.world;
     this.cx=this.world.x+c*x-s*y;this.cy=this.world.y+s*x+c*y;
     this.rx=Math.abs(c)*w+Math.abs(s)*d;this.ry=Math.abs(s)*w+Math.abs(c)*d;
   },
   near(x,y,z,r){
     return x+r>=this.x0&&x-r<=this.x1&&y+r>=this.y0&&y-r<=this.y1&&z+r>=this.z0&&z-r<=this.z1
   }
 }
}
export function createBlock(cranes,rig){
 const islands=cranes.map(sector),stats={},origin={x:0,y:0,yaw:0,z:0};
 const contacts22=craneContacts22(islands,rig,stats);
 const cargo=createCargo(),rubble=createRubble(islands,cargo);
 function update(){
   let pendingSupports=0,overloadFailures=0,gravityWorkJ=0;
   let excavatorN=0,dozerN=0,toolHits=0,rubblePushes=0,broken=0,count=0,impacts=0,sleeping=0,damaged=0,breached=0,loose=0;
   for(const {state:s} of cranes){
    pendingSupports+=s.pendingSupports||0;overloadFailures+=s.overloadFailures||0;gravityWorkJ+=s.gravityWorkJ||0;
    excavatorN+=s.excavatorN;dozerN+=s.dozerN;toolHits+=s.toolHits;rubblePushes+=s.rubblePushes;broken+=s.broken;
    count+=s.count;impacts+=s.impacts;sleeping+=s.sleeping;
    if(s.broken)damaged++;if(s.broken>=s.count*.04)breached++;if(s.broken>s.sleeping)loose++;
   }
   return Object.assign(stats,{pendingSupports,overloadFailures,gravityWorkJ,excavatorN,dozerN,toolHits,rubblePushes,broken,count,impacts,sleeping,damaged,breached,loose})
 }
 function mount(plan,earth,all){
   if(plan.lots.length!==islands.length)throw Error('One fracture solver required per parcel');
   if(all){
     Object.assign(stats,{crossTests:0,crossHits:0,crossHardHits:0,crossPeakNs:0,crossImpulse:0,crossBallHits:0,lastLot:-1,ballContacts:0,impacted:0});
     rig.reset({...plan,rigOnly:true,city:true});rig.setSite(plan.site);rig.setGround(earth.heights)
   }
   for(const a of islands){
     if(!all&&a.i!==plan.lot)continue;
     const l=plan.lots[a.i],p=a.p;
     p.reset(l);p.setSite(l.site);p.setGround(l.street?null:earth.heights);p.park(true);p.state.material=l.material;
     a.street=!!l.street;a.touched=new Uint8Array(p.state.count);a.idle=false;a.fromWorld=transform(origin,l.site);
     a.world=transform(l.site,origin);a.frame=plan.lots.map(q=>transform(l.site,q.site));a.prepare()
   }
   contacts22.reset(plan);
   if(all)cargo.reset(plan);else cargo.forget(plan.lot);
   rubble.reset(all?-1:plan.lot);
   return update()
 }
 function contact(src,b,h){
   const impulse=Math.hypot(h[0],h[1],h[2]);
   b.incoming=true;b.touched[h[6]]=1;
   if(src===null){if(impulse>.01){stats.ballContacts++;stats.lastLot=b.i;if(h[7]>0)stats.impacted++}return}
   if(impulse>.001){
     stats.crossHits++;stats.crossImpulse+=impulse;stats.crossPeakNs=Math.max(impulse,stats.crossPeakNs);
     if(impulse>100)stats.crossHardHits++;
   }
 }
 let planLot=-1;
 function ball(site){
   const {ball:b,velocity:v}=rig.state,cc=Math.cos(site.yaw),ss=Math.sin(site.yaw);
   for(const dst of islands){
    const x=site.x+cc*b[0]-ss*b[1],y=site.y+ss*b[0]+cc*b[1],z=(site.z||0)+b[2];
    if(Math.abs(dst.cx-x)>dst.rx+R||Math.abs(dst.cy-y)>dst.ry+R)continue;
    const t=dst.fromWorld,px=t.x+t.c*x-t.s*y,py=t.y+t.s*x+t.c*y,pz=t.z+z;
    if(!dst.near(px,py,pz,R))continue;
    const c=t.c*cc-t.s*ss,s=t.s*cc+t.c*ss;
    const h=dst.p.collide(px,py,pz,c*v[0]-s*v[1],s*v[0]+c*v[1],v[2],R,M,true);
    if(!h)continue;
    rig.react(-1,c*h[0]+s*h[1],c*h[1]-s*h[0],h[2],c*h[3]+s*h[4],c*h[4]-s*h[3],h[5],h[7],h[8],h[9]);
    contact(null,dst,h);if(dst.i!==planLot)stats.crossBallHits++
   }
 }
 function debris(dt){
   // Rebuild a conservative incoming index only on lots receiving many
   // queries. Preserve the order of all contacting pairs across buildings.
   for(const a of islands)a.p.crossWindow35(dt);
   try{debrisPairs(dt)}
   finally{for(const a of islands)a.p.crossWindow35(0)}
 }
 function debrisPairs(dt){
   for(const src of islands){
    const f=src.p.projectiles;
    if(!f.length||src.p.state.sleeping===src.p.state.broken)continue;
    const peers=src.neighbors;peers.length=0;
    for(const b of islands)if(b!==src&&Math.abs(src.cx-b.cx)<=src.rx+b.rx+.03&&Math.abs(src.cy-b.cy)<=src.ry+b.ry+.03)peers.push(b);
    if(!peers.length)continue;
    for(let k=0;k<f.length;k+=9){
      const id=f[k];
      if(f[k+8]<=0||src.touched[id])continue;
      const x=f[k+1],y=f[k+2],z=f[k+3],r=f[k+7]+dt*Math.hypot(f[k+4],f[k+5],f[k+6]);
      for(const b of peers){
        const t=src.frame[b.i];t.dt=dt;
        if(!b.near(t.x+t.c*x-t.s*y,t.y+t.s*x+t.c*y,t.z+z,r))continue;
        stats.crossTests++;
        const h=b.p.collideShard(src.p,id,t);
        if(h){contact(src,b,h);break}
      }
    }
   }
 }
 function nearTool(a,tool){
   const p=tool.tip,t=a.fromWorld;
   return a.near(t.x+t.c*p[0]-t.s*p[1],t.y+t.s*p[0]+t.c*p[1],p[2]+t.z,4)
 }
 function step(n,cmd,plan,earth){
   for(const a of islands)if(!a.idle||a.p.projectiles.length)a.prepare(n/240);else a.incoming=false;
   planLot=plan.lot;
   if(n){debris(n/240);rubble.step(n/240,earth.excavator,earth.dozer);cargo.contact(n/240,rubble.events)}
   rig.setGround(earth.heights);contacts22.advance(n,cmd,ball);
   for(const a of islands){
    const p=a.p,s=p.state;
    if(n&&p.grains&&(p.grains.length||p.fractureStats.queued)){
      const t=islands[plan.lot].frame[a.i],u=rig.state.ball,v=rig.state.velocity;
      // When driving between lots, the hoist moves in the current site
      // frame. Resting shards retain the old building frame.
      const site=plan.site,source=islands[plan.lot].world;
      const f=site.x===source.x&&site.y===source.y&&Math.cos(site.yaw)===source.c&&Math.sin(site.yaw)===source.s&&
        (site.z||0)===source.z?t:transform(site,plan.lots[a.i].site);
      if(p.sampleHoist(f.x+f.c*u[0]-f.s*u[1],f.y+f.s*u[0]+f.c*u[1],f.z+u[2],
        f.c*v[0]-f.s*v[1],f.s*v[0]+f.c*v[1],v[2]))a.incoming=true;
    }
    if(a.rigWake22){a.rigWake22=false;a.incoming=true}
    const e=nearTool(a,earth.excavator),d=nearTool(a,earth.dozer);
    if(!a.incoming&&!e&&!d&&!s.excavatorN&&!s.dozerN&&!s.pendingWaveJ&&!s.pendingSupports&&!p.events.length&&!p.fractureStats?.moving&&
      (!s.broken&&!s.fractureWorkJ||a.street&&s.broken===s.sleeping&&s.time-a.lastActive>1.5)){
      if(!a.idle)p.setTools(null,null);
      a.idle=true;continue
    }
    if(a.incoming||s.broken>s.sleeping||s.pendingWaveJ||s.pendingSupports)a.lastActive=s.time;
    a.idle=false;
    if(!a.street||e||d){if(!a.street)p.setGround(earth.heights);p.setTools(e?earth.excavator:null,d?earth.dozer:null)}
    p.step(n,idle)
   }
   return update()
 }
 return {islands,stats,rubble,cargo,reset:(p,e)=>mount(p,e,true),rebuild:(p,e)=>mount(p,e,false),step,update}
}
