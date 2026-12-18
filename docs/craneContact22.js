// Crane collision envelopes. Metres, seconds, radians. A query does not change
// the tower. A closing contact sends one load to its native fracture graph.
const M=2900,R=.65,Hz=240,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const hit=()=>({i:-1,unit:null,dst:null,x:0,y:0,z:0,nx:0,ny:0,nz:0,t:0,depth:0,r:0});
function box(o,x,y,z,u,v,w,r,h){
 const c=o.c??Math.cos(o.yaw),s=o.s??Math.sin(o.yaw);
 const dx=x-o.x,dy=y-o.y,a=c*dx+s*dy,b=c*dy-s*dx,d=z-o.z;
 const du=c*(u-x)+s*(v-y),dv=c*(v-y)-s*(u-x),dw=w-z;
 if(Math.min(a,a+du)>o.hx+r||Math.max(a,a+du)<-o.hx-r||
    Math.min(b,b+dv)>o.hy+r||Math.max(b,b+dv)<-o.hy-r||
    Math.min(d,d+dw)>o.hz+r||Math.max(d,d+dw)<-o.hz-r)return false;
 let lo=0,hi=1,t=0,ex,ey,ez;
 // Squared-distance projection works for a stationary sphere, too.
 for(let j=0;j<=12;j++){
   const px=a+t*du,py=b+t*dv,pz=d+t*dw;
   ex=px-clamp(px,-o.hx,o.hx);ey=py-clamp(py,-o.hy,o.hy);ez=pz-clamp(pz,-o.hz,o.hz);
   const g=ex*du+ey*dv+ez*dw;
   if(Math.abs(g)<1e-12||(!t&&g>0)||(t===1&&g<0))break;
   if(g>0)hi=t;else lo=t;
   if(j!==12)t=j===0?1:(lo+hi)/2
 }
 let len=Math.hypot(ex,ey,ez);if(len>=r)return false;
 h.depth=r-len;
 if(len<1e-9){
   const X=o.hx-Math.abs(a),Y=o.hy-Math.abs(b),Z=o.hz-Math.abs(d);
   ex=ey=ez=0;
   if(X<=Y&&X<=Z)ex=Math.sign(a)||1;else if(Y<Z)ey=Math.sign(b)||1;else ez=Math.sign(d)||1;
   len=1
 }
 h.nx=(c*ex-s*ey)/len;h.ny=(s*ex+c*ey)/len;h.nz=ez/len;
 h.x=x+t*(u-x);h.y=y+t*(v-y);h.z=z+t*(w-z);h.t=t;h.r=r;
 h.i=-1;h.dst=null;h.unit=o.unit;
 return true
}
export function craneContacts22(islands,rig,stats){
 let plan,parts=[];
 const h=hit(),q=hit(),guide=new Float64Array(3);
 const reset=p=>{
   plan=p;parts=[];rig.state.guide22=null;
   Object.defineProperty(p,'craneClear22',{configurable:true,value:clear});
   Object.assign(stats,{boomStops:0,bodyStops:0,cableStops:0,carrierStops:0,vehicleBallHits:0,vehicleStops:0,
     rigLastLot:-1,rigLastPart:'',rigLastUnit:'',rigPeakNs:0,rigWorkJ:0,rigChecks:0})
 };
 function query(x,y,z,u,v,w,r,out=h){
   for(const dst of islands){
     const f=dst.fromWorld,p=dst.p,lo=p.bounds.min,hi=p.bounds.max;
     const Z=f.z+z,W=f.z+w;
     if(Math.min(Z,W)>hi[2]+r||Math.max(Z,W)<lo[2]-r)continue;
     const X=f.x+f.c*x-f.s*y,Y=f.y+f.s*x+f.c*y;
     const U=f.x+f.c*u-f.s*v,V=f.y+f.s*u+f.c*v;
     if(Math.min(X,U)>hi[0]+r||Math.max(X,U)<lo[0]-r||
        Math.min(Y,V)>hi[1]+r||Math.max(Y,V)<lo[1]-r)continue;
     stats.rigChecks++;
     const a=p.probe22(X,Y,Z,U,V,W,r);
     if(!a)continue;
     out.i=dst.i;out.dst=dst;out.unit=null;out.r=r;
     out.nx=f.c*a[0]+f.s*a[1];out.ny=f.c*a[1]-f.s*a[0];out.nz=a[2];
     out.t=a[8];out.depth=a[7];
     out.x=x+(u-x)*out.t;out.y=y+(v-y)*out.t;out.z=z+(w-z)*out.t;
     return true
   }
   for(const b of parts)if(box(b,x,y,z,u,v,w,r,out))return true;
   return false
 }
 function record(part,o){
   stats[part+'Stops']++;stats.rigLastPart=part;stats.rigLastLot=o.i;stats.rigLastUnit=o.unit||'';
   if(o.unit)stats.vehicleStops++
 }
 function impact(o,vx,vy,vz,m){
   const vn=-(o.nx*vx+o.ny*vy+o.nz*vz);
   if(vn<.2||!o.dst)return;
   const b=o.dst,f=b.fromWorld;
   // Rotational effective mass is bounded by the carrier. Native CollideSphere
   // limits cohesive work to the closing speed and local reduced mass.
   const a=b.p.collide(f.x+f.c*o.x-f.s*o.y,f.y+f.s*o.x+f.c*o.y,f.z+o.z,
     f.c*vx-f.s*vy,f.s*vx+f.c*vy,vz,o.r,m,false);
   if(a){b.incoming=true;b.rigWake22=true;
     stats.rigPeakNs=Math.max(stats.rigPeakNs,Math.hypot(a[0],a[1],a[2]));
     stats.rigWorkJ+=.5*m*vn*vn}
 }
 // Dimensions from the moving RIG6 lattice and turntable in local metres.
 function solids(x,y,z,az,pitch){
   const c=Math.cos(az),s=Math.sin(az),l=1.45+11.5*Math.cos(pitch),top=z+1.63+11.5*Math.sin(pitch);
   if(query(x+1.45*c,y+1.45*s,z+1.63,x+l*c,y+l*s,top,.625))return 'boom';
   for(let side=-1;side<=1;side++){
     const X=x-side*.83*s,Y=y+side*.83*c;
     if(query(X-2.61*c,Y-2.61*s,z+1.65,X+1.30*c,Y+1.30*s,z+1.65,.68))return 'body'
   }
   if(query(x-1.3*c,y-1.3*s,z+2.18,x-1.3*c,y-1.3*s,z+4.88,.52)||
      query(x+.24*c+.91*s,y+.24*s-.91*c,z+2.4,x+1.28*c+.91*s,y+1.28*s-.91*c,z+2.63,.62))return 'body';
   return ''
 }
 function clear(x,y,yaw,speed,rate){
   const st=rig.state,p=plan.site;
   const part=solids(x,y,p.z||0,yaw+st.slew,st.angle);
   if(!part)return true;
   const dx=h.x-x,dy=h.y-y;
   const vx=speed*Math.cos(yaw)-dy*rate,vy=speed*Math.sin(yaw)+dx*rate;
   if(h.nx*vx+h.ny*vy>=-1e-8)return true;
   record(part,h);stats.carrierStops++;
   impact(h,vx,vy,0,1/(1/43000+(dx*h.ny-dy*h.nx)**2/154000));
   return false
 }
 function mechanical(oldPitch,oldYaw){
   const st=rig.state,p=plan.site,az=p.yaw+st.slew;
   if(oldPitch===st.angle&&oldYaw===st.slew)return;
   const part=solids(p.x,p.y,p.z||0,az,st.angle);
   if(!part)return;
   const dx=h.x-p.x,dy=h.y-p.y,speed=(st.slew-oldYaw)*Hz,L=part==='boom'?11.5*h.t:0;
   const luff=(st.angle-oldPitch)*Hz*L,dr=-luff*Math.sin(st.angle),vz=luff*Math.cos(st.angle);
   const lx=dr*Math.cos(az),ly=dr*Math.sin(az);
   const yawN=(dx*h.ny-dy*h.nx)*speed,pitchN=lx*h.nx+ly*h.ny+vz*h.nz;
   if(yawN+pitchN>=-1e-8)return;
   record(part,h);
   const inertia=1/(1/43000+(dx*h.ny-dy*h.nx)**2/154000+L*L/215000);
   impact(h,lx-dy*speed,ly+dx*speed,vz,inertia);
   rig.brake22(oldPitch,oldYaw,(pitchN<0?1:0)|(yawN<0?2:0))
 }
 function impulse(c,s,jx,jy,jz,dx,dy,dz){
   rig.react(-1,c*jx+s*jy,c*jy-s*jx,jz,c*dx+s*dy,c*dy-s*dx,dz)
 }
 function lineAndVehicles(){
   const st=rig.state,p=plan.site,c=Math.cos(p.yaw),s=Math.sin(p.yaw),z=p.z||0;
   const a=st.tip,b=st.ball,v=st.velocity;
   const X=p.x+c*a[0]-s*a[1],Y=p.y+s*a[0]+c*a[1],Z=z+a[2];
   let x=p.x+c*b[0]-s*b[1],y=p.y+s*b[0]+c*b[1],w=z+b[2];
   // The running line is unilateral. A wall reaction removes inward swing at
   // the contact's lever arm. The head and the ball retain separate contacts.
   st.guide22=null;
   if(query(X,Y,Z,x,y,w,.052,q)&&q.t>.012){
     // The same contact that restrains the suspended mass steers the
     // rendered running line around the edge. Omit the rigid ball fitting.
     if(Math.hypot(x-q.x,y-q.y,w-q.z)>.92){
       const pad=q.depth+.007,gx=q.x+pad*q.nx-p.x,gy=q.y+pad*q.ny-p.y;
       guide[0]=c*gx+s*gy;guide[1]=c*gy-s*gx;guide[2]=q.z+pad*q.nz-z;
       st.guide22=guide
     }
     const vn=(c*v[0]-s*v[1])*q.nx+(s*v[0]+c*v[1])*q.ny+v[2]*q.nz;
     const shift=Math.min(.095,q.depth/Math.max(.08,q.t)),j=M*Math.max(0,-vn);
     impulse(c,s,j*q.nx,j*q.ny,j*q.nz,shift*q.nx,shift*q.ny,shift*q.nz);
     x+=shift*q.nx;y+=shift*q.ny;w+=shift*q.nz;record('cable',q)
   }
   for(const o of parts)if(box(o,x,y,w,x,y,w,R,q)){
     const vn=(c*v[0]-s*v[1])*q.nx+(s*v[0]+c*v[1])*q.ny+v[2]*q.nz;
     const j=1.09*M*Math.max(0,-vn);
     impulse(c,s,j*q.nx,j*q.ny,j*q.nz,q.depth*q.nx,q.depth*q.ny,q.depth*q.nz);
     x+=q.depth*q.nx;y+=q.depth*q.ny;w+=q.depth*q.nz;
     if(j>1){stats.vehicleBallHits++;stats.rigLastUnit=o.unit;stats.rigPeakNs=Math.max(stats.rigPeakNs,j)}
   }
 }
 function advance(n,cmd,ball){
   parts=plan.vehicleBodies22?.()||[];
   if(!n)return rig.step(0,cmd);
   rig.batch22(n);
   for(let i=0;i<n;i++){
     const a=rig.state.angle,y=rig.state.slew;
     rig.step(1,cmd);
     mechanical(a,y);
     lineAndVehicles();
     ball(plan.site)
   }
 }
 return {reset,advance}
}
