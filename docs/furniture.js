// SI, world Z up. Each authored part is an oriented rigid body. A fixture's
// initial joints are welded until a material- and lever-dependent impact.
// Renderer owns dirty.count after upload; several physics ticks may coalesce.
import {trackHeight} from './mobility.js';
// Nominal total kg, attachment work in J, friction and restitution.
// Gameplay estimates for street fixtures, not manufacturer test values.
const materials={
 cone:[4,.09,.77,.23],barrier:[82,9,.64,.09],bench:[72,34,.64,.11],hydrant:[96,105,.7,.08],
 mailbox:[56,27,.55,.14],newsrack:[41,10,.58,.13],bin:[23,1.7,.57,.17],lamp:[118,66,.5,.09],
 signal:[152,88,.56,.09],bollard:[64,100,.72,.06],crate:[26,2.4,.69,.14],drum:[33,2,.47,.21],fence:[45,16,.68,.11]
};
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],zero=()=>[0,0,0];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const plus=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const len=a=>Math.sqrt(dot(a,a)),unit=a=>mul(a,1/Math.max(1e-12,len(a)));
const clamp=(a,l,h)=>Math.max(l,Math.min(h,a));
function add(a,b,k){a[0]+=k*b[0];a[1]+=k*b[1];a[2]+=k*b[2]}
function radius(b,n){return Math.abs(dot(n,b.u[0]))*b.h[0]+Math.abs(dot(n,b.u[1]))*b.h[1]+Math.abs(dot(n,b.u[2]))*b.h[2]}
function inverseI(b,t){
 const a=zero();
 for(let i=0;i<3;i++)add(a,b.u[i],dot(b.u[i],t)*b.ii[i]);
 return a
}
function inv(b,r,n){const t=cross(r,n);return b.im+dot(t,inverseI(b,t))}
function vel(b,r){return plus(b.v,cross(b.w,r))}
function impulse(b,r,n,j){
 add(b.v,n,j*b.im);add(b.w,inverseI(b,cross(r,n)),j);
 const speed=len(b.w);if(speed>17)b.w=mul(b.w,17/speed)
}
function rotate(b,dt){
 const [a,c]=b.u;
 const f=unit(plus(a,cross(b.w,a),dt)),z=unit(cross(f,plus(c,cross(b.w,c),dt)));
 b.u=[f,cross(z,f),z]
}
function makePart(f,part,first,index){
 const c=Math.cos(f.yaw||0),s=Math.sin(f.yaw||0),u=[[c,s,0],[-s,c,0],Z];
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],v=part.vertices;
 for(let i=0;i<v.length;i+=10){
   for(let j=0;j<3;j++){
     const a=u[j],q=v[i]*a[0]+v[i+1]*a[1]+v[i+2]*a[2];
     lo[j]=Math.min(lo[j],q);hi[j]=Math.max(hi[j],q)
   }
 }
 const h=hi.map((x,i)=>Math.max(.021,(x-lo[i])*.5)),p=zero();
 for(let i=0;i<3;i++)add(p,u[i],(lo[i]+hi[i])*.5);
 return {f,index,kind:part.kind,first,count:v.length,p,home:p.slice(),u,h,
   weight:Math.pow(h[0]*h[1]*h[2],.7),v:zero(),w:zero(),quiet:0,awake:false,stamp:0}
}
// Continuous swept sphere against the oriented part, including face and
// glancing strikes between consecutive 60 Hz steps. n points into the part.
function sweep(b,p,v,dt,r){
 const q=sub(p,b.p);let t=0,end=dt;

 for(let i=0;i<3;i++){
   const a=b.u[i],d=dot(q,a),w=dot(v,a),h=b.h[i]+r;

   if(Math.abs(w)<1e-8){if(Math.abs(d)>h)return;continue}
   const t0=dt+(-h-d)/w,t1=dt+(h-d)/w;
   t=Math.max(t,Math.min(t0,t1));
   end=Math.min(end,Math.max(t0,t1));if(t>end)return
 }
 const projected=t=>{
   const at=plus(p,v,t-dt),point=b.p.slice(),rel=sub(at,b.p);
   for(let i=0;i<3;i++)add(point,b.u[i],clamp(dot(rel,b.u[i]),-b.h[i],b.h[i]));
   return {point,d:sub(point,at)}
 };
 // A slab entry can lie just outside a rounded edge. Distance squared
 // to a convex box is convex along a segment. Find its minimum, then
 // bisect to the earliest surface hit. Only edge/corner cases pay this cost.
 let h=projected(t);
 if(dot(h.d,h.d)>r*r+1e-7){
   let lo=t,hi=end;
   for(let i=0;i<10;i++){
     const m=(lo+hi)*.5;
     if(dot(projected(m).d,v)>0)lo=m;else hi=m
   }
   h=projected(hi);
   if(dot(h.d,h.d)>r*r+1e-7)return;
   lo=t;
   for(let i=0;i<10;i++){
     const m=(lo+hi)*.5,q=projected(m);
     if(dot(q.d,q.d)>r*r)lo=m;else{hi=m;h=q}
   }
 }
 const l=len(h.d);
 return [l<1e-6?unit(v):mul(h.d,1/l),h.point]
}
// Effective mass at the contact point includes rotational inertia. Coulomb
// friction dissipates tangential energy without deleting lateral motion.
function contact(a,b,point,n,mu,e){
 const ra=sub(point,a.p),rb=b&&sub(point,b.p);
 const relative=()=>b?sub(vel(a,ra),vel(b,rb)):vel(a,ra);
 const vn=dot(relative(),n);if(vn>=0)return;
 const mass=d=>1/(inv(a,ra,d)+(b?inv(b,rb,d):0));
 const apply=(d,j)=>{impulse(a,ra,d,j);if(b)impulse(b,rb,d,-j)};
 const j=-vn*(vn<-.95?1+e:1)*mass(n);apply(n,j);
 const v=relative(),vt=plus(v,n,-dot(v,n)),speed=len(vt);
 if(speed>1e-6){const t=mul(vt,1/speed);apply(t,-Math.min(mu*j,speed*mass(t)))}
 return j
}
function floorContact(b,earth){
 const p=b.p,h=b.h,u=b.u,points=[];
 let depth=-1e9;
 for(let k=0;k<8;k++){
   const q=p.slice();for(let i=0;i<3;i++)add(q,u[i],k&(1<<i)?h[i]:-h[i]);
   const z=earth?.surface?trackHeight(earth,q[0],q[1]):b.f.ground;
   const d=z-q[2];depth=Math.max(depth,d);
   if(d>=-.006)points.push(q)
 }
 if(!points.length)return;
 if(depth>0)p[2]+=depth;
 for(let i=0;i<4;i++)for(const q of points)contact(b,null,q,Z,b.f.mu,b.f.e);
 b.support=true
}
function pair(a,b){
 const d=sub(a.p,b.p);
 let depth=Infinity,n=null;
 function axis(t){
    const q=dot(d,t),s=radius(a,t)+radius(b,t)-Math.abs(q);
    if(s<-.002)return false;
    if(s<depth){depth=s;n=q<0?mul(t,-1):t}return true
 }
 for(let i=0;i<3;i++)if(!axis(a.u[i])||!axis(b.u[i]))return;
 for(const u of a.u)for(const v of b.u){
   const w=cross(u,v);if(dot(w,w)>.00001&&!axis(unit(w)))return
 }
 // Average opposing surface points, limiting the lever to the smaller body.
 const q=a.p.slice();
 for(let k=0;k<3;k++){
   const u=a.u[k];add(q,u,clamp(-dot(d,u)*.5,-a.h[k],a.h[k]))
 }
 add(q,n,-radius(a,n)+depth*.5-dot(sub(q,a.p),n));
 return {depth,n,q}
}
export function createFurniture(fixtures=[]){
 const items=[],parts=[],cells=new Map(),previous=new Map();
 let nv=0,ni=0;
 for(const src of fixtures){
   const [kg,work,mu,e]=materials[src.kind]||materials.crate;
   const f={id:src.id,kind:src.kind,x:src.x,y:src.y,z:src.z,ground:src.ground??src.z??0,
     kg,work,mu,e,parts:[],broken:false,active:false};
   for(const p of src.parts){
     if(!p.vertices.length)continue;
     const b=makePart(src,p,nv,parts.length);b.f=f;b.source=p;
     parts.push(b);f.parts.push(b);nv+=b.count;ni+=p.indices.length
   }
   if(!f.parts.length)continue;
   const total=f.parts.reduce((s,b)=>s+b.weight,0);
   for(const b of f.parts){
     b.mass=kg*b.weight/total;b.im=1/b.mass;
     const [x,y,z]=b.h.map(q=>q*q);
     b.ii=[y+z,x+z,x+y].map(t=>3*b.im/t)
   }
   items.push(f)
 }
 const rest=new Float32Array(nv),vertices=new Float32Array(nv),indices=new Uint32Array(ni);
 let k=0;
 for(const b of parts){
   rest.set(b.source.vertices,b.first);
   for(const i of b.source.indices)indices[k++]=i+b.first/10;
   delete b.source
 }
 vertices.set(rest);
 const stats={count:items.length,pieces:parts.length,broken:0,hits:0,moving:0,sleeping:0,
     ballHits:0,debrisHits:0,machineHits:0,pairHits:0,peakNs:0,tests:0};
 const dirty={first:0,count:0};
 function render(b){
   const {first,count,home,p,u}=b,stop=first+count;
   const c=b.c,s=b.s;
   for(let i=first;i<stop;i+=10){
     const x=rest[i]-home[0],y=rest[i+1]-home[1],z=rest[i+2]-home[2];
     const a=c*x+s*y,d=c*y-s*x,nx=rest[i+3],ny=rest[i+4],nz=rest[i+5];
     const na=c*nx+s*ny,nd=c*ny-s*nx;
     for(let j=0;j<3;j++){
       vertices[i+j]=p[j]+u[0][j]*a+u[1][j]*d+u[2][j]*z;
       vertices[i+j+3]=u[0][j]*na+u[1][j]*nd+u[2][j]*nz
     }
   }
   const end=dirty.count?Math.max(stop,dirty.first+dirty.count):stop;
   dirty.first=dirty.count?Math.min(dirty.first,first):first;dirty.count=end-dirty.first
 }
 function summarize(f){
   f.x=f.y=f.z=0;f.active=false;
   for(const b of f.parts){
     const w=b.mass/f.kg;
     f.x+=w*b.p[0];f.y+=w*b.p[1];f.z+=w*b.p[2];f.active||=b.awake
   }
 }
 for(const f of items)summarize(f);
 for(const b of parts){b.c=b.u[0][0];b.s=b.u[0][1]}
 // Planar broad phase. Only the handful of bodies changing cell spans are
 // reinserted. Stamp deduplication avoids allocating one Set per shard.
 let stamp=0;
 const grid=x=>Math.floor(x*.25),key=(x,y)=>x*65536+y;
 function register(b){
   const dx=radius(b,X),dy=radius(b,Y);
   b.dz=radius(b,Z);b.dx=dx;b.dy=dy;
   const i=grid(b.p[0]-dx),j=grid(b.p[0]+dx),k=grid(b.p[1]-dy),l=grid(b.p[1]+dy);
   if(b.i===i&&b.j===j&&b.k===k&&b.l===l)return;
   if(b.i!==undefined)for(let x=b.i;x<=b.j;x++)for(let y=b.k;y<=b.l;y++){
     const a=cells.get(key(x,y));a.splice(a.indexOf(b),1);if(!a.length)cells.delete(key(x,y))
   }
   b.i=i;b.j=j;b.k=k;b.l=l;
   for(let x=i;x<=j;x++)for(let y=k;y<=l;y++){
     const id=key(x,y);let a=cells.get(id);
     if(!a)cells.set(id,a=[]);a.push(b)
   }
 }
 for(const b of parts)register(b);
 function release(b,n,speed){
   const f=b.f;
   if(!f.broken){
     f.broken=true;stats.broken++;
     // Separation speed is a small fraction of the impact. Other pieces
     // inherit motion from their failed joints, then fall independently.
     for(const p of f.parts){
       p.awake=true;p.quiet=0;
       if(p!==b)add(p.v,n,Math.min(.65,speed*.11))
     }
   }
   b.awake=true;b.quiet=0
 }
 function fails(b,q,work){
   const leverage=1+.65*Math.max(0,q[2]-b.f.ground);
   return work*leverage>=b.f.work
 }
 function strike(p,v,r,m,dt,type,src,id,c,s){
   const speed2=dot(v,v);if(speed2<.0025)return;
   const x0=grid(p[0]-r+Math.min(0,-v[0]*dt)),x1=grid(p[0]+r+Math.max(0,-v[0]*dt));
   const y0=grid(p[1]-r+Math.min(0,-v[1]*dt)),y1=grid(p[1]+r+Math.max(0,-v[1]*dt));
   ++stamp;
   for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){
     const list=cells.get(key(x,y));if(!list)continue;
     for(const b of list){
       if(b.stamp===stamp)continue;b.stamp=stamp;
       if(Math.abs(b.p[2]-p[2])>b.dz+r+Math.abs(v[2]*dt))continue;
       stats.tests++;
       const h=sweep(b,p,v,dt,r);if(!h)continue;
       const [n,q]=h,arm=sub(q,b.p),vn=dot(sub(v,vel(b,arm)),n);
       if(vn<.075)continue;
       const mass=b.f.broken?b.mass:b.f.kg;
       const work=.5*vn*vn/(1/m+1/mass);
       if(!b.f.broken&&!fails(b,q,work))continue;
       release(b,n,vn);
       const j=Math.min(18*b.mass,(1+b.f.e)*vn/(1/m+inv(b,arm,n)));
       impulse(b,arm,n,j);
       if(src?.react)src.react(id,-j*(c*n[0]+s*n[1]),j*(s*n[0]-c*n[1]),-j*n[2],0,0,0);
       stats.hits++;stats[type]++;stats.peakNs=Math.max(stats.peakNs,j)
     }
   }
 }
 function incoming(yard,dt){
   const {plan,crane,cranes,earth}=yard;
   const state=crane?.state,site=plan?.site;
   if(state?.ball&&state.velocity&&site){
     const c=Math.cos(site.yaw),s=Math.sin(site.yaw),a=state.ball,v=state.velocity;
     strike([site.x+c*a[0]-s*a[1],site.y+s*a[0]+c*a[1],(site.z||0)+a[2]],
       [c*v[0]-s*v[1],s*v[0]+c*v[1],v[2]],.65,2900,dt,'ballHits',crane,-1,c,s)
   }
   if(cranes)for(let i=0;i<cranes.length;i++){
     const src=cranes[i],a=src.projectiles;if(!a?.length)continue;
     const q=plan.lots[i].site,c=Math.cos(q.yaw),s=Math.sin(q.yaw);
     for(let j=0;j<a.length;j+=9){
       if(a[j+8]<=0)continue;
       const vx=a[j+4],vy=a[j+5],vz=a[j+6];
       if(vx*vx+vy*vy+vz*vz<.01)continue;
       strike([q.x+c*a[j+1]-s*a[j+2],q.y+s*a[j+1]+c*a[j+2],(q.z||0)+a[j+3]],
          [c*vx-s*vy,s*vx+c*vy,vz],a[j+7],a[j+8],dt,'debrisHits',src,a[j],c,s)
     }
   }
   // Use measured point velocities to capture pivot turns, tool lift and
   // slewing even with zero throttle. First frame establishes a baseline.
   function sample(id,p,r,m){
     const old=previous.get(id);previous.set(id,p);
     if(!old)return;
     const d=sub(p,old);if(dot(d,d)>Math.max(1,dt*dt*1600))return;
     strike(p,mul(d,1/dt),r,m,dt,'machineHits')
   }
   function machine(a,id,half,width){
     if(!a)return;
     const c=Math.cos(a.yaw||0),s=Math.sin(a.yaw||0);
     for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++){
       const x=i*(half-.42)*.5,y=j*(width-.41);
       sample(id+(i+2)*3+j+1,[a.x+c*x-s*y,a.y+s*x+c*y,(a.z||0)+.48],.62,26000)
     }
     if(!a.tip)return;
     const yaw=(a.yaw||0)+(a.slew||0),x=Math.cos(yaw),y=Math.sin(yaw),dozer=id===40;
     for(let k=-2;k<=2;k++){
        const span=k*(dozer?.81:.24);
        sample(id+17+k,[a.tip[0]-y*span,a.tip[1]+x*span,a.tip[2]+(dozer?.37:.28)],dozer?.53:.47,5400)
     }
   }
   machine(site,0,2.28,1.53);machine(earth?.excavator,20,2.18,1.51);machine(earth?.dozer,40,2.34,1.53)
 }
 function neighbors(a){
   ++stamp;
   for(let x=a.i;x<=a.j;x++)for(let y=a.k;y<=a.l;y++){
     const list=cells.get(key(x,y));if(!list)continue;
     for(const b of list){
       if(b===a||b.stamp===stamp||b.awake&&a.index>b.index)continue;
       b.stamp=stamp;
       if(Math.abs(b.p[2]-a.p[2])>a.dz+b.dz+.003||Math.abs(b.p[0]-a.p[0])>a.dx+b.dx+.003||
          Math.abs(b.p[1]-a.p[1])>a.dy+b.dy+.003)continue;
       const hit=pair(a,b);if(!hit)continue;
       const {depth,n,q}=hit,ra=sub(q,a.p),rb=sub(q,b.p);
       const approach=-dot(sub(vel(a,ra),vel(b,rb)),n);
       const energy=.5*approach*approach/(a.im+b.im);
       if(approach>.23&&!b.awake&&((b.f.broken&&approach>.48)||(!b.f.broken&&fails(b,q,energy))))release(b,mul(n,-1),approach);
       const w=b.awake?a.im/(a.im+b.im):1;
       if(depth>0){
         const corr=Math.min(depth,.16);
         add(a.p,n,w*corr);if(b.awake)add(b.p,n,-(1-w)*corr)
       }
       if(n[2]>.55)a.support=true;if(n[2]<-.55)b.support=true;
       const j=contact(a,b.awake?b:null,q,n,Math.sqrt(a.f.mu*b.f.mu),Math.min(a.f.e,b.f.e));
       if(j&&approach>.28)stats.pairHits++
     }
   }
 }
 function advance(dt,earth){
   for(const b of parts)if(b.awake){
     b.support=false;
     b.v[2]-=9.81*dt;add(b.p,b.v,dt);rotate(b,dt);
     floorContact(b,earth);register(b)
   }
   for(const b of parts)if(b.awake)neighbors(b);
   for(const b of parts)if(b.awake){
     if(b.support){
       const damping=Math.exp(-dt*2.3);
       for(let i=0;i<3;i++)b.w[i]*=damping;
     }
     // Thin slats in a pile can briefly lose one point of support. Decay
     // the quiet timer through that jitter; a genuine kick resets it.
     const vv=dot(b.v,b.v),ww=dot(b.w,b.w);
     if(b.support&&vv<.012&&ww<.05)b.quiet+=dt;
     else if(vv>.12||ww>.4)b.quiet=0;
     else b.quiet=Math.max(0,b.quiet-dt);

     if(b.support&&b.quiet>.48){b.awake=false;b.v=zero();b.w=zero()}
     b.changed=true
   }
 }
 function step(yard,dt){
   if(!(dt>0)||!parts.length)return stats;
   dt=Math.min(dt,.1);
   incoming(yard,dt);
   if(!stats.broken)return stats;
   const substeps=Math.ceil(dt*120);
   for(let i=0;i<substeps;i++)advance(dt/substeps,yard.earth);
   stats.moving=stats.sleeping=0;
   for(const f of items)if(f.broken){
     summarize(f);
     for(const b of f.parts){
       if(b.changed){render(b);b.changed=false}
       if(b.awake)stats.moving++;else stats.sleeping++
     }
   }
   return stats
 }
 return {items,vertices,indices,dirty,step,stats}
}
