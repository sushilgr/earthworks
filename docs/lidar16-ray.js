// CPU geometry traversal for the roof scanner, independent of every image
// pass. Two-level BVH: immutable local triangles, live rigid instances. The
// deformable bed uses exact cell traversal with the renderer's triangle split.
import {calibration16,scannerCalibration17,appendLidarHead16,proximity19,frontProximity19,inspection21} from './lidar16.js?v=blade1';
import {buildYard} from './yard.js';
import {partitionYard} from './district.js';
import {createPhysics} from './physics.js?v=impact1';
import {loadRig,decodeRig} from './rig6.js';
import {loadRig7,decodeRig7} from './rig7.js?v=flow1';
import {createGraderRig} from './fleetRig15.js';
import {buildTruck} from './truck.js';
import {buildRock19} from './small19.js';
import {spall23} from './shards23.js';
import {ploughMesh21,visible21} from './sweeper21.js';
import {buildDrum} from './roadworks.js';
import {buildBarricade} from './barricade17.js';
import {receiver} from './receiver.js';
const {minRange_m:MIN,maxRange_m:MAX}=calibration16;
const world=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
function table(profile){
 const cal=scannerCalibration17('B',profile),rays=new Float64Array(5760*3);
for(let j=0;j<16;j++)for(let i=0;i<360;i++){
 const p=Math.PI/180,a=p*i,e=p*cal.elevation_deg[j],k=3*(j*360+i);
 rays[k]=Math.cos(a)*Math.cos(e);rays[k+1]=Math.sin(a)*Math.cos(e);rays[k+2]=Math.sin(e)
}
 return rays
}
function auxBeams19(spec){
 const a=spec.azimuth_deg,rays=[];
 for(const e of spec.elevation_deg)for(let i=0;i<a.count;i++){
   const az=(a.start+i*a.step)*Math.PI/180,el=e*Math.PI/180;
   rays.push(Math.cos(el)*Math.cos(az),Math.cos(el)*Math.sin(az),Math.sin(el))
 }
 return new Float64Array(rays)
}
const rearBeams19=auxBeams19(proximity19),frontBeams19=auxBeams19(frontProximity19);
const close21=auxBeams19({...proximity19,elevation_deg:[...proximity19.elevation_deg,...inspection21]});
const beamTables={field:table('field'),ideal:table('ideal')};
// Stateless noise never changes with worker scheduling, dropped captures or
// occlusion of unrelated beams. Two hashes supply a Box-Muller sample.
function uniform18(n){
 n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b);
 return (((n^(n>>>16))>>>0)+.5)/4294967296
}
export function jitter18(tick,id,beam){
 const key=Math.imul(tick,0x9e3779b1)^Math.imul(id,0x85ebca6b)^beam;
 const z=Math.sqrt(-2*Math.log(uniform18(key)))*Math.cos(2*Math.PI*uniform18(key^0x5bd1e995));
 return Math.max(-3,Math.min(3,z))
}
// Flattened preorder with a jump past the subtree on a rejected bound.
// An empty split falls back to a count split even for coplanar surfaces.
function bvh(bounds,maxLeaf=8,n=bounds.length/6,cache=null){
 // The top level changes with every exposure. Arrays remain private to a
 // synchronous raycaster instance. Static triangle trees keep tight storage.
 if(cache&&(!cache.index||cache.index.length<n)){
   const cap=Math.max(16,2**Math.ceil(Math.log2(n)));
   cache.index=new Int32Array(cap);cache.nodes=new Float32Array(18*cap)
 }
 const index=cache?.index||new Int32Array(n);
 for(let i=0;i<n;i++)index[i]=i;
 const nodes=cache?.nodes||new Float32Array(9*Math.max(1,n*2)),padded=.00005;
 let next=0;
 function visit(a,b,depth){
  const i=next;next+=9;
  let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity;
  for(let j=a;j<b;j++){
   const k=6*index[j];x=Math.min(x,bounds[k]);y=Math.min(y,bounds[k+1]);z=Math.min(z,bounds[k+2]);
   X=Math.max(X,bounds[k+3]);Y=Math.max(Y,bounds[k+4]);Z=Math.max(Z,bounds[k+5])
  }
  nodes[i]=x-padded;nodes[i+1]=y-padded;nodes[i+2]=z-padded;
  nodes[i+3]=X+padded;nodes[i+4]=Y+padded;nodes[i+5]=Z+padded;
  if(b-a<=maxLeaf){nodes[i+6]=a;nodes[i+7]=b}
  else{
   if(cache)nodes[i+6]=nodes[i+7]=0; // a former leaf can become a branch
   const axis=X-x>Y-y?(X-x>Z-z?0:2):(Y-y>Z-z?1:2);
   const split=nodes[i+axis]+nodes[i+axis+3];
   let m=a;
   if(depth<24)for(let j=a;j<b;j++){
    const k=6*index[j]+axis;
    if(bounds[k]+bounds[k+3]<split){const t=index[j];index[j]=index[m];index[m++]=t}
   }
   if(m===a||m===b)m=(a+b)>>1;
   visit(a,m,depth+1);visit(m,b,depth+1)
  }
  nodes[i+8]=next
 }
 if(n)visit(0,n,0);
 return {nodes:!cache&&next>0&&next*2<nodes.length?nodes.slice(0,next):nodes,index,end:next}
}
function shape(raw){
 const n=raw.length/9,bounds=new Float32Array(n*6),tri=new Float32Array(raw.length);
 for(let k=0,t=0;k<raw.length;k+=9,t+=6)for(let d=0;d<3;d++){
  const a=raw[k+d],b=raw[k+3+d],c=raw[k+6+d];
  bounds[t+d]=Math.min(a,b,c);bounds[t+3+d]=Math.max(a,b,c);
  tri[k+d]=a;tri[k+d+3]=b-a;tri[k+d+6]=c-a
 }
 const tree=bvh(bounds),s=tree.nodes;tree.tri=tri;
 tree.box=[(s[0]+s[3])*.5,(s[1]+s[4])*.5,(s[2]+s[5])*.5,(s[3]-s[0])*.5,(s[4]-s[1])*.5,(s[5]-s[2])*.5];
 return tree
}
import {cutFinishes} from './finish34.js';
import {bindStreet} from './street_skin.js';
import {dress22} from './edge22.js';
// The roof scanner sees the same retained surface in the bucket joint.
// Use the actual grid, without optical texture relief or separate grains.
function soilSurface(p,blade=false){
 const w=blade?21:25,h=blade?32:17,offset=blade?240:8;
 const raw=new Float32Array((w-1)*(h-1)*18);
 let n=0;
 function add(a,b,c){
   if(Math.max(p[a+3],p[b+3],p[c+3])<=.003)return;
   raw[n++]=p[a];raw[n++]=p[a+1];raw[n++]=p[a+2];
   raw[n++]=p[b];raw[n++]=p[b+1];raw[n++]=p[b+2];
   raw[n++]=p[c];raw[n++]=p[c+1];raw[n++]=p[c+2]
 }
 for(let j=0;j<h-1;j++)for(let i=0;i<w-1;i++){
   const a=offset+4*(i+j*w),b=a+4,c=a+4*w,d=c+4;
   if((i+j)%2){add(a,c,b);add(b,c,d)}
   else {add(a,c,d);add(a,d,b)}
 }
 if(!n)return null;
 const m=shape(raw.subarray(0,n));m.transient38=true;return m
}
function indexed({vertices:v,indices:i},byJoint=false,limit=Infinity){
 const bins=[];
 for(let k=0;k<i.length;k+=3){
  const j=byJoint?v[i[k]*10+9]:0;if(j>=limit)continue;
  const b=bins[j]??(bins[j]=[]);
  for(let s=k;s<k+3;s++){const t=i[s]*10;b.push(v[t],v[t+1],v[t+2])}
 }
 return bins.map(shape)
}
import {stoneBank34,stonePose34,chipBank34,addChips34} from './raySurface34.js';
// Static fixture vertices were baked in the world rest frame. Center them
// on each solver part and unrotate by its rest yaw so a knocked-over fence
// has exactly the same gaps and tilt in the optical and range sensors.
function fixtureMeshes(fixtures){
 const out=[];
 for(const f of fixtures){
  const c=Math.cos(f.yaw||0),s=Math.sin(f.yaw||0);
  for(const part of f.parts){
   const v=part.vertices.slice(),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
   if(!v.length)continue;
   for(let k=0;k<v.length;k+=10){
    const x=v[k],y=v[k+1];v[k]=x*c+y*s;v[k+1]=y*c-x*s;
    for(let j=0;j<3;j++){lo[j]=Math.min(lo[j],v[k+j]);hi[j]=Math.max(hi[j],v[k+j])}
   }
   for(let k=0;k<v.length;k+=10)for(let j=0;j<3;j++)v[k+j]-=(lo[j]+hi[j])*.5;
   out.push(indexed({vertices:v,indices:part.indices})[0])
  }
 }
 return out
}
const rockModel=indexed(buildRock19())[0];
const ploughModel=indexed(ploughMesh21())[0];
const drumModel=indexed(buildDrum())[0];
const headMesh=(()=>{
 const vertices=[],indices=[];appendLidarHead16(vertices,indices);
 return indexed({vertices,indices})[0]
})();
const barrierModel=indexed(buildBarricade())[0];
function misses(s,i,x,y,z,u,v,w,max){
 const a=(s[i]-x)*u,b=(s[i+3]-x)*u,c=(s[i+1]-y)*v,d=(s[i+4]-y)*v,e=(s[i+2]-z)*w,f=(s[i+5]-z)*w;
 return Math.max(MIN,Math.min(a,b),Math.min(c,d),Math.min(e,f))>Math.min(max,Math.max(a,b),Math.max(c,d),Math.max(e,f))
}
const inv=x=>Math.abs(x)>1e-15?1/x:1e15;
function intersect(hit,item,dx,dy,dz){
 const {x,y,z,m,mesh:{nodes:s,index,tri:t,end}}=item;
 const u=dx*m[0]+dy*m[1]+dz*m[2],v=dx*m[3]+dy*m[4]+dz*m[5],w=dx*m[6]+dy*m[7]+dz*m[8];
 const U=inv(u),V=inv(v),W=inv(w);
 for(let i=0;i<end;){
  if(misses(s,i,x,y,z,U,V,W,hit.r)){i=s[i+8];continue}
  for(let a=s[i+6],b=s[i+7];a<b;a++){
   const k=index[a]*9;
   const ax=t[k+3],ay=t[k+4],az=t[k+5],bx=t[k+6],by=t[k+7],bz=t[k+8];
   const px=v*bz-w*by,py=w*bx-u*bz,pz=u*by-v*bx;
   const det=ax*px+ay*py+az*pz;if(Math.abs(det)<1e-11)continue;
   const tx=x-t[k],ty=y-t[k+1],tz=z-t[k+2],l=(px*tx+py*ty+pz*tz)/det;
   if(l< -1e-6||l>1.000001)continue;
   const qx=ty*az-tz*ay,qy=tz*ax-tx*az,qz=tx*ay-ty*ax;
   const h=(qx*u+qy*v+qz*w)/det;if(h< -1e-6||l+h>1.000001)continue;
   const r=(qx*bx+qy*by+qz*bz)/det;
   if(r<MIN||r>=hit.r)continue;
   hit.r=r;hit.cls=item.cls;hit.id=item.id;
   const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
   const X=nx*m[0]+ny*m[3]+nz*m[6],Y=nx*m[1]+ny*m[4]+nz*m[7],Z=nx*m[2]+ny*m[5]+nz*m[8];
   hit.mu=Math.min(1,Math.abs(det)/Math.sqrt(X*X+Y*Y+Z*Z))
  }
  i+=9
 }
}
// A rigid transform (with optional independent axis scale) maps the local
// shape into the surveyed world. No inverse matrix is computed per ray.
import {range35} from './range35.js?v=flow1';
function instances(origin,pool,kernel,district){
 let fast=null;
 const items=pool.items;
 let count=0,bounds=pool.bounds,tree=null;
 function add(mesh,m,k,cls,id,site){
  if(!mesh)return;
  let a=m[k],b=m[k+1],c=m[k+2],d=m[k+4],e=m[k+5],f=m[k+6],g=m[k+8],h=m[k+9],j=m[k+10];
  let x=m[k+12],y=m[k+13],z=m[k+14];
  if(site){
   const C=Math.cos(site.yaw),S=Math.sin(site.yaw),A=a,D=d,G=g,X=x;
   a=C*a-S*b;b=S*A+C*b;d=C*d-S*e;e=S*D+C*e;g=C*g-S*h;h=S*G+C*h;
   x=site.x+C*x-S*y;y=site.y+S*X+C*y;z+=site.z||0
  }
  const box=mesh.box;
  const ox=x+a*box[0]+d*box[1]+g*box[2],oy=y+b*box[0]+e*box[1]+h*box[2],oz=z+c*box[0]+f*box[1]+j*box[2];
  const rx=Math.abs(a)*box[3]+Math.abs(d)*box[4]+Math.abs(g)*box[5],ry=Math.abs(b)*box[3]+Math.abs(e)*box[4]+Math.abs(h)*box[5],rz=Math.abs(c)*box[3]+Math.abs(f)*box[4]+Math.abs(j)*box[5];
  if(Math.abs(ox-origin[0])>MAX+rx||Math.abs(oy-origin[1])>MAX+ry||Math.abs(oz-origin[2])>MAX+rz)return;
  const l=a*a+b*b+c*c,n=d*d+e*e+f*f,o=g*g+h*h+j*j;
  if(!(l*n*o>1e-16))return;
  const u=6*count;
  if(u===bounds.length){
    const next=new Float32Array(u*2);next.set(bounds);pool.bounds=bounds=next
  }
  bounds[u]=ox-rx;bounds[u+1]=oy-ry;bounds[u+2]=oz-rz;
  bounds[u+3]=ox+rx;bounds[u+4]=oy+ry;bounds[u+5]=oz+rz;
  const X=origin[0]-x,Y=origin[1]-y,Z=origin[2]-z;
  const item=items[count]??(items[count]={mesh:null,cls:0,id:0,m:new Float64Array(9),x:0,y:0,z:0});
  const M=item.m;
  M[0]=a/l;M[1]=b/l;M[2]=c/l;M[3]=d/n;M[4]=e/n;M[5]=f/n;M[6]=g/o;M[7]=h/o;M[8]=j/o;
  item.mesh=mesh;item.cls=cls;item.id=id;
  item.x=(a*X+b*Y+c*Z)/l;item.y=(d*X+e*Y+f*Z)/n;item.z=(g*X+h*Y+j*Z)/o;
  count++
 }
 function actor(slots,m,cls,id,site){
  for(let i=0;i<slots.length;i++)if(slots[i])add(slots[i],m,i*16,cls,id,site)
 }
 return {add,actor,shift(next){
  // Rebase the already-built hierarchy after the roof sweep. All object
  // bounds stay in world coordinates. Update only local ray origins.
  const a=next[0]-origin[0],b=next[1]-origin[1],c=next[2]-origin[2];
  for(let i=0;i<count;i++){
    const o=items[i],m=o.m;o.x+=a*m[0]+b*m[1]+c*m[2];o.y+=a*m[3]+b*m[4]+c*m[5];o.z+=a*m[6]+b*m[7]+c*m[8]
  }
  origin=next;fast?.setOrigin(next)
 },compile(){
  if(!tree){
    // Only ray origins change between the roof and proximity sweeps.
    // Keep the exact world bounds and their traversal order for both.
    tree=bvh(bounds,3,count,pool);
    for(let i=count;i<pool.last;i++)items[i].mesh=null;
    pool.last=count;
    fast=kernel?.prepare(tree,items,count,origin,district)
  }
  if(fast)return fast.cast;
  const {nodes:s,index,end}=tree,[x,y,z]=origin;
  return (hit,dx,dy,dz)=>{
   const U=inv(dx),V=inv(dy),W=inv(dz);
   for(let i=0;i<end;){
    if(misses(s,i,x,y,z,U,V,W,hit.r)){i=s[i+8];continue}
    for(let a=s[i+6],b=s[i+7];a<b;a++)intersect(hit,items[index[a]],dx,dy,dz);
    i+=9
   }
  }
 }}
}
function blocks(scene,shapes,b,site,lot){
 const m=new Float64Array(16);
 for(let k=0;k<b.length;k+=12){
  const x=b[k+4],y=b[k+5],z=b[k+6],w=b[k+7];
  m[0]=1-2*(y*y+z*z);m[1]=2*(x*y+z*w);m[2]=2*(z*x-y*w);
  m[4]=2*(x*y-z*w);m[5]=1-2*(x*x+z*z);m[6]=2*(y*z+x*w);
  m[8]=2*(x*z+y*w);m[9]=2*(y*z-x*w);m[10]=1-2*(x*x+y*y);
  m[12]=b[k];m[13]=b[k+1];m[14]=b[k+2];
  const loose=b[k+9]>.5;
  scene.add(stonePose34(shape,shapes[k/12],k/12,b[k+3],loose),m,0,loose?5:4,loose?1+lot*2048+k/12:lot+1,site)
 }
}
// Local, immutable leaf BVHs serve both truck scanners. Only the rigid
// transforms change as chips move through the scoop, beds and stockpile.
const chipShapes23=new Map();
function props(scene,q,fixtures){
 const p=q.parts,m=new Float64Array(16);
 for(let k=0;k<p.length;k+=15){
  for(let i=0;i<3;i++){
   m[12+i]=p[k+i];
   for(let j=0;j<3;j++)m[4*j+i]=p[k+6+3*j+i]
  }
  scene.add(fixtures[k/15],m,0,3,0)
 }
 const chips=q.spalls23;
 if(chips)for(let k=0;k<chips.length;k+=6){
  const id=chips[k],c=Math.cos(chips[k+4]),s=Math.sin(chips[k+4]),cp=Math.cos(chips[k+5]),sp=Math.sin(chips[k+5]);
  if(!chipShapes23.has(id))chipShapes23.set(id,indexed(spall23(id))[0]);
  // Same positive pitch about -Y, then yaw about +Z as spallBatch23.
  m[0]=cp*c;m[1]=cp*s;m[2]=sp;m[4]=-s;m[5]=c;m[6]=0;
  m[8]=-sp*c;m[9]=-sp*s;m[10]=cp;m[12]=chips[k+1];m[13]=chips[k+2];m[14]=chips[k+3];
  scene.add(chipShapes23.get(id),m,0,5,40001+id)
 }
 if(visible21(q.blade21)){
  const {x,y,z,yaw=0}=q.blade21,c=Math.cos(yaw),s=Math.sin(yaw);
  scene.add(ploughModel,[c,s,0,0,-s,c,0,0,0,0,1,0,x,y,z,1],0,3,9999)
 }
 q.obstacles.forEach(({x,y,z=-.02,yaw,kind},i)=>{
  const c=Math.cos(yaw),s=Math.sin(yaw);
  scene.add(kind==='barrier'?barrierModel:kind==='rock'?rockModel:drumModel,[c,s,0,0,-s,c,0,0,0,0,1,0,x,y,z,1],0,3,10001+i)
 })
}
// Intersect an exact triangular heightfield by stepping from grid edge to
// grid edge. The two possible diagonals alternate every 14 cm cell.
function groundCast(field,[x,y,z],range=null){
 let lo=Infinity,hi=-Infinity;
 if(range?.ready){lo=range.lo;hi=range.hi}
 else {
 for(let i=0;i<field.length;i++){
  const a=i%201,b=(i/201)|0,edge=Math.min(a,b,200-a,200-b);
  if(edge<6){const q=edge/6;field[i]=-.02+(field[i]+.02)*(3-2*q)*q*q}
  lo=Math.min(lo,field[i]);hi=Math.max(hi,field[i])
 }
 if(range){range.lo=lo;range.hi=hi;range.ready=true}
 }
 function cast(hit,dx,dy,dz){
  const X=inv(dx),Y=inv(dy),Z=inv(dz);
  const x0=(-14-x)*X,x1=(14-x)*X,y0=(-14-y)*Y,y1=(14-y)*Y,z0=(lo-z)*Z,z1=(hi-z)*Z;
  let t=Math.max(MIN,Math.min(x0,x1),Math.min(y0,y1),Math.min(z0,z1));
  const end=Math.min(hit.r,Math.max(x0,x1),Math.max(y0,y1),Math.max(z0,z1));
  if(t>end)return;
  const U=x/.14+100,V=y/.14+100,du=dx/.14,dv=dy/.14;
  let i=Math.min(199,Math.max(0,Math.floor(U+du*t))),j=Math.min(199,Math.max(0,Math.floor(V+dv*t)));
  const sx=du<0?-1:1,sy=dv<0?-1:1;
  let tx=Math.abs(du)<1e-12?Infinity:(i+(sx>0?1:0)-U)/du;
  let ty=Math.abs(dv)<1e-12?Infinity:(j+(sy>0?1:0)-V)/dv;
  const dtx=Math.abs(.14*X),dty=Math.abs(.14*Y);
  while(t<=end+1e-7&&i>=0&&j>=0&&i<200&&j<200){
   const k=i+j*201,a=field[k],b=field[k+1],c=field[k+201],d=field[k+202],back=(i+j)&1,stop=Math.min(tx,ty,end);
   if(Math.min(z+dz*t,z+dz*stop)<=Math.max(a,b,c,d)+1e-6&&Math.max(z+dz*t,z+dz*stop)>=Math.min(a,b,c,d)-1e-6){
    for(let f=0;f<2;f++){
     const A=f?d-c:b-a,B=back?(f?c-a:d-b):(f?d-b:c-a),C=back||!f?a:b+c-d;
     const normal=dz-A*du-B*dv,r=(C-z+A*(U-i)+B*(V-j))/normal;
     if(!(r>=t-1e-6&&r<=stop+1e-6&&r<hit.r))continue;
     const u=U+du*r-i,v=V+dv*r-j,diagonal=back?v-u:u+v-1;
     if(f?diagonal< -1e-6:diagonal>1e-6)continue;
     hit.r=r;hit.cls=2;hit.id=0;hit.mu=Math.abs(normal)/Math.sqrt(1+(A*A+B*B)/.0196)
    }
    if(hit.r<=stop+1e-6)return
   }
   if(tx<ty){i+=sx;t=tx;tx+=dtx}else{j+=sy;t=ty;ty+=dty}
  }
 }
 return cast
}
const reflect=[0,.39,.26,.44,.53,.41,.67,.6,.48,.57,.61,.33,.28,.31,.395];
function fire(q,cast,ground,calibration,aux=null){
 const rays=aux??beamTables[calibration.profile],sigma=calibration.radialSigma_m,limit=aux?proximity19.maxRange_m:MAX;
 const p=new Float32Array(rays.length/3*8),m=q.unit==='A'?q.truck:q.truck2,[x,y,z]=q.origin;
 let n=0;const hit={cls:0,id:0,mu:0,r:MAX};
 for(let k=0;k<rays.length;k+=3){
  const a=rays[k],b=rays[k+1],c=rays[k+2];
  const dx=m[0]*a+m[4]*b+m[8]*c,dy=m[1]*a+m[5]*b+m[9]*c,dz=m[2]*a+m[6]*b+m[10]*c;
  hit.r=limit;hit.cls=0;
  ground(hit,dx,dy,dz);cast(hit,dx,dy,dz);
  if(!hit.cls)continue;
  const r=sigma?Math.max(MIN,Math.min(limit,hit.r+sigma*jitter18(q.tick,q.vehicleId,k/3+(aux?5760:0)))):hit.r,refl=hit.cls===3&&hit.id>=10001?(q.obstacles[hit.id-10001]?.kind==='rock'?.34:.94):reflect[hit.cls];
  p[n++]=x+dx*r;p[n++]=y+dy*r;p[n++]=z+dz*r;
  p[n++]=refl*(.12+.88*hit.mu)*Math.exp(-2*q.extinction*r)/(1+.00062*r*r);
  p[n++]=r;p[n++]=hit.cls;p[n++]=hit.id;p[n++]=k/3
 }
 return p.slice(0,n)
}
export async function makeRaycaster16({read,native=true}={}){
 const rig=async(name)=>{
  const crane=name==='rig6';
  if(!read)return crane?loadRig():loadRig7(name);
  const b=await read(name+'.bin'),s=new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'));
  const raw=await new Response(s).arrayBuffer();
  return crane?decodeRig(raw):decodeRig7(raw,name)
 };
 const [kernel,exc,doz,crane,physics,bank34]=await Promise.all([native?range35(read,MIN):null,rig('excavator'),rig('dozer'),rig('rig6'),(async()=>{
  const b=read?await read('physics.wasm'):await (await fetch(new URL('./physics.wasm?v=impact1',import.meta.url))).arrayBuffer();
  return createPhysics(b,{rigOnly:true})
 })(),(async()=>{
  const b=read?await read('chips34.bin'):await (await fetch(new URL('./chips34.bin',import.meta.url))).arrayBuffer();
  return chipBank34(shape,b)
 })()]);
 const grader=createGraderRig(),trucks=indexed(buildTruck(),true),vehicle=[exc,doz,crane,grader].map((r,j)=>indexed(dress22(r,['excavator','dozer','crane','grader'][j]),true));
 const v=[],i=[];receiver(v,i,0);
 const station=indexed({vertices:v,indices:i},true,14)[13];
 let mapKey,base,facades,fixtures,parcels,rocks=[];
 const pool35={items:[],last:0,bounds:new Float32Array(4096*6)};
 const scan=(q,sight=null)=>{
  const start=performance.now(),plan=q.plan,key=plan.seed+'/'+plan.district+'/'+(plan.fleet??1);
  if(key!==mapKey){
   const mesh=buildYard({...plan,fleet:plan.fleet??1,city:true});
   base=indexed(partitionYard(mesh,true))[0];facades=mesh.parcels.map(p=>indexed(p)[0]);
   parcels=mesh.parcels;fixtures=fixtureMeshes(mesh.fixtures);rocks=[];mapKey=key
  }
  const scene=instances(sight?.eye||q.origin,pool35,kernel,key);
  scene.add(base,world,0,1,0);scene.add(station,world,0,11,0);
  // Match the visible fleet. Disabled rigs have no valid wheel poses.
  const active=q.enabled38??[true,true,true];
  if(active[0])scene.actor(trucks,q.truck,9,1);
  if(active[1])scene.actor(trucks,q.truck2,9,2);
  // The emitting head is inside its own minimum range. A truck on the
  // opposite lane can still see its neighbor's scanner and the mounting post.
  if(active[q.unit==='A'?1:0])scene.add(headMesh,q.unit==='A'?q.truck2:q.truck,0,9,q.unit==='A'?2:1);
  const arm=exc.update(q.excavator);
  scene.actor(vehicle[0],arm,6,1);
  if(q.blade39)scene.add(soilSurface(q.blade39,true),world,0,13,0);
  if(q.fill38)scene.add(soilSurface(q.fill38),arm,4*16,13,0);
  scene.actor(vehicle[1],doz.update(q.dozer),7,1);
  scene.actor(vehicle[2],crane.update(q.crane),8,1,plan.site);
  if(active[2]){grader.update(q.grader);scene.actor(vehicle[3],grader.matrices,10,1)}
  props(scene,q,fixtures);
  for(let j=0;j<q.bodies.length;j++){
   const b=q.bodies[j],lot=plan.lots[j];
   addChips34(scene,bank34,q.flakes34?.[j],j,lot.site);
   if(!b){scene.add(facades[j-3],world,0,4,j+1);continue}
   const id=[lot.width,lot.story,lot.depth,lot.material,lot.floors,lot.bays,lot.mode,lot.seed].join('/');
   if(rocks[j]?.id!==id){
    physics.reset(lot);
    if(physics.bodies.length!==b.length)throw Error('LiDAR fracture topology mismatch in lot '+j);
    const trim=lot.street?bindStreet(physics,lot,parcels[j-3]).stream:cutFinishes(physics,lot);
    rocks[j]={id,bodies:stoneBank34(shape,physics.mesh,trim,lot.street)}
   }
   blocks(scene,rocks[j].bodies,b,lot.site,j)
  }
  // Independent metric rays, in the same world frame as the truck.
  // Useful for a co-located optical/range comparison at known pixel centers.
  if(sight){
    const {eye,directions:d}=sight;
    if(eye?.length!==3||!eye.every(Number.isFinite)||!d||d.length%3)throw TypeError('Invalid ray bundle');
    const geo=scene.compile(),ground=groundCast(q.surface.slice(),eye);
    const out=new Float32Array(d.length),hit={cls:0,id:0,mu:0,r:MAX};
    for(let i=0;i<d.length;i+=3){
      const r=Math.hypot(d[i],d[i+1],d[i+2]);if(!Number.isFinite(r)||r<=0)continue;
      const a=d[i]/r,b=d[i+1]/r,c=d[i+2]/r;
      hit.r=MAX;hit.cls=hit.id=0;ground(hit,a,b,c);geo(hit,a,b,c);
      if(hit.cls){out[i]=hit.r;out[i+1]=hit.cls;out[i+2]=hit.id}
    }
    return out
  }
  const calibration=scannerCalibration17(q.unit,q.profile);
  const groundState={};
  const points=fire(q,scene.compile(),groundCast(q.surface,q.origin,groundState),calibration);
  const m=q.unit==='A'?q.truck:q.truck2,[a,b,h]=(q.rear19?proximity19:frontProximity19).mount_m;
  const auxOrigin=[0,1,2].map(k=>m[12+k]+a*m[k]+b*m[k+4]+h*m[k+8]);
  scene.shift(auxOrigin);
  const aux=fire({...q,origin:auxOrigin},scene.compile(),groundCast(q.surface,auxOrigin,groundState),calibration,
    q.rear19?(q.inspect21?close21:rearBeams19):frontBeams19);
  const proximity=q.rear19?{rearPoints19:aux,rearOrigin19:auxOrigin}:{frontPoints19:aux,frontOrigin19:auxOrigin};
  const {tick,unit,vehicleId,worldFromSensor,obstacles,origin,yaw,pitch,roll}=q;
  return {tick,time_s:tick/240,unit,vehicleId,worldFromSensor,obstacles,origin,yaw,pitch,roll,extinction:q.extinction,points,...proximity,
    count:points.length/8,stride:8,calibration,computeMs:performance.now()-start}
 };
 scan.rangeStats=kernel?.stats;
 return scan
}
