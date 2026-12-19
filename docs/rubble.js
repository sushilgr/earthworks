// Debris never leaves its fracture solver. The steel convex shell transfers
// impacts natively. At its open lip, bounded spring impulses represent
// support by the concave bowl between the teeth and wrist. SI, +Z vertical.
const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
const init=()=>({bucketKg:0,heldCount:0,pickedKg:0,liftedKg:0,dumpedKg:0,dozedKg:0,clearedKg:0,clearedCount:0,dozedCount:0,dumpedCount:0,spilledKg:0});
const dot=(x,y,z,v)=>x*v[0]+y*v[1]+z*v[2];
function toolFrame(e){
  const {tip:o,forward:f,up:b}=e;
  // Publish the hinge direction at the same precision as the contact
  // channel, then rebuild an orthonormal pair in doubles. libm differences
  // across engines must not accumulate in the retained bucket impulses.
  const a=e.q[0]+e.q[1]+e.q[2],co=Math.fround(Math.cos(a)),si=Math.fround(Math.sin(a));
  const inv=1/Math.sqrt(co*co+si*si),c=co*inv,s=si*inv;
  const u=[c*f[0]+s*b[0],c*f[1]+s*b[1],c*f[2]+s*b[2]];
  const n=[s*f[0]-c*b[0],s*f[1]-c*b[1],s*f[2]-c*b[2]];
  const v=[b[1]*f[2]-b[2]*f[1],b[2]*f[0]-b[0]*f[2],b[0]*f[1]-b[1]*f[0]];
  return {o:[...o],u,n,v,a};
}
function coord(b,s,i){return b.o[i]+b.u[i]*s.u+b.v[i]*s.v+b.n[i]*s.h}
function cell(n){
  return {score:init(),flags:new Uint8Array(n),start:new Map(),held:new Map(),cool:new Float64Array(n),lastStrike:new Float32Array(n)}
}
export function createRubble(islands,cargo){
 const stats=init(),events=[],holds=[];
 let prev=null,last=null,time=0;
 function reset(index=-1){
   if(index<0){Object.assign(stats,init());prev=last=null;time=0;holds.length=events.length=0}
   for(const a of islands)if(index<0||a.i===index){
     if(index>=0&&a.account){
       for(const key of Object.keys(stats))stats[key]=Math.max(0,stats[key]-a.account.score[key]);
       events.length=0
     }
     a.account=cell(a.p.state.count);
     if(index>=0)for(let k=holds.length-1;k>=0;k--)if(holds[k].a===a)holds.splice(k,1);
   }
   recount()
 }
 function recount(){
   stats.heldCount=holds.length;stats.bucketKg=holds.reduce((n,h)=>n+h.mass,0)
 }
 function emit(kind,kg,x,y,z,vx,vy,vz){
   if(events.length<(kind==='blade'?6:12))events.push({kind,kg,x,y,z,vx,vy,vz});
 }
 function tally(r,id,flag,kg,key){
   if(r.flags[id]&flag)return;
   r.flags[id]|=flag;stats[key]+=kg;r.score[key]+=kg;
   if(flag===4||flag===8){
     if((r.flags[id]&12)===flag){stats.clearedKg+=kg;stats.clearedCount++;r.score.clearedKg+=kg;r.score.clearedCount++}
     const count=flag===4?'dumpedCount':'dozedCount';stats[count]++;r.score[count]++
   }
 }
 function step(dt,e,d){
   if(!dt)return;
   time+=dt;
   const b=toolFrame(e),o=b.o;
   const db=d.tip,df=d.forward;
   const advance=last?dot(db[0]-last[0],db[1]-last[1],db[2]-last[2],df):0;
   const digging=prev&&b.n[2]>.08&&o[2]<prev.o[2]+.9*dt&&(
     (prev.a-b.a)>.08*dt||dot(o[0]-prev.o[0],o[1]-prev.o[1],o[2]-prev.o[2],b.n)>.09*dt);
   for(const a of islands){
    const f=a.p.projectiles;
    if(!f.length)continue;
    const r=a.account,tr=a.world;
    // The airborne rigid pieces only exchange momentum with the aggregate
    // here. No transfer into the native cargo-ID ledger or the MPM bed.
    const fines=cargo?.truck?.road?.fines;
    if(fines&&a.p.state.sleeping<a.p.state.broken){
      for(let k=0;k<f.length;k+=9){
        if(f[k+8]<=0||f[k+6]>-.82||f[k+3]>1.45)continue;
        const id=f[k];
        if(time<r.lastStrike[id])continue;
        const x=tr.x+tr.c*f[k+1]-tr.s*f[k+2],y=tr.y+tr.s*f[k+1]+tr.c*f[k+2];
        if(fines.impact(x,y,tr.z+f[k+3],f[k+7],f[k+8],tr.c*f[k+4]-tr.s*f[k+5],tr.s*f[k+4]+tr.c*f[k+5],f[k+6]))r.lastStrike[id]=time+.24
      }
    }
    const cut=advance>.022*dt&&Math.abs(a.cx-db[0])<a.rx+3&&Math.abs(a.cy-db[1])<a.ry+3;
    const scoop=digging&&Math.abs(a.cx-o[0])<a.rx+2.4&&Math.abs(a.cy-o[1])<a.ry+2.4;
    if(!cut&&!scoop&&!r.held.size)continue;
    for(let k=0;k<f.length;k+=9){
      const id=f[k],mass=Math.abs(f[k+8]),radius=f[k+7];
      const x=tr.x+tr.c*f[k+1]-tr.s*f[k+2],y=tr.y+tr.s*f[k+1]+tr.c*f[k+2],z=tr.z+f[k+3];
      const vx=tr.c*f[k+4]-tr.s*f[k+5],vy=tr.s*f[k+4]+tr.c*f[k+5],vz=f[k+6];
      if(cut&&!(r.flags[id]&8)){
        const dx=x-db[0],dy=y-db[1],dz=z-db[2],h=dot(dx,dy,dz,df);
        if(h>=-.22&&h<radius+.19&&dz>-.09-radius&&dz<1.62+radius&&Math.abs(dx*df[1]-dy*df[0])<1.91+radius&&
          a.p.bladeTouch(id)>=a.p.state.time-.095){
          let m=r.start.get(id);
          if(!m||time-m.t>.36){
            m={x,y,ux:df[0],uy:df[1],t:time,travel:0};r.start.set(id,m);
            emit('blade',mass,x,y,z,vx,vy,vz)
          }
          m.t=time;m.travel+=advance;
          // Require both sustained blade travel and real displacement in
          // the first push direction. A falling wall alone cannot score.
          if((x-m.x)*m.ux+(y-m.y)*m.uy>=.75&&m.travel>=.42){
            tally(r,id,8,mass,'dozedKg');r.start.delete(id);emit('blade',mass,x,y,z,vx,vy,vz)
          }
        }
      }
      let s=r.held.get(id);
      if(!s){
        if(!scoop||holds.length>=7||time<r.cool[id]||radius>.69||mass>500||mass+stats.bucketKg+e.bucketKg>1500)continue;
        const dx=x-o[0],dy=y-o[1],dz=z-o[2];
        if(dx*dx+dy*dy+dz*dz>2.8||vx*vx+vy*vy+vz*vz>27)continue;
        const u=dot(dx,dy,dz,b.u),v=dot(dx,dy,dz,b.v),h=dot(dx,dy,dz,b.n);
        if(u>Math.min(.24,radius*.68)||u< -1.18||Math.abs(v)>.61||h<-.045||h>Math.min(radius+.075,.54))continue;
        const rr=clamp(.68*radius,.10,.33);
        s={id,a,mass,u:clamp(u,-1.075,-.26),v:clamp(v,-.57+rr,.57-rr),h:rr+.026,rr,x,y,z,lift:false,born:time};
        if(holds.some(t=>(s.u-t.u)**2+(s.v-t.v)**2+(s.h-t.h)**2<(.86*(s.rr+t.rr))**2))continue;
        r.held.set(id,s);holds.push(s);recount();tally(r,id,1,mass,'pickedKg');
        emit('scoop',mass,x,y,z,vx,vy,vz);
      }
      const tx=coord(b,s,0),ty=coord(b,s,1),tz=coord(b,s,2);
      const ex=tx-x,ey=ty-y,ez=tz-z,err=ex*ex+ey*ey+ez*ez;
      const rollOut=b.n[2]<.45&&b.a>prev.a+.04*dt&&time-s.born>.2;
      if(rollOut||b.n[2]<.025||err>.23||e.bucketKg+stats.bucketKg>1501){
        const unload=s.lift&&(x-s.x)**2+(y-s.y)**2>1.96&&(rollOut||b.n[2]<.025);
        if(unload){tally(r,id,4,mass,'dumpedKg');cargo?.release(a,id,mass)}else {stats.spilledKg+=mass;r.score.spilledKg+=mass}
        r.held.delete(id);holds.splice(holds.indexOf(s),1);recount();r.cool[id]=time+.58;
        emit(unload?'dump':'spill',mass,x,y,z,vx,vy,vz);continue
      }
      if(z-s.z>.62&&!s.lift){s.lift=true;tally(r,id,2,mass,'liftedKg')}
      const ux=(tx-coord(prev,s,0))/dt,uy=(ty-coord(prev,s,1))/dt,uz=(tz-coord(prev,s,2))/dt;
      const ax=1030*ex+52*(ux-vx),ay=1030*ey+52*(uy-vy),az=1030*ez+52*(uz-vz)+9.80665;
      const mag=Math.sqrt(ax*ax+ay*ay+az*az);
      // A jammed rock falls free when travel exceeds the retaining lip.
      // Each body's share of the lift budget is proportional to its mass.
      const impulse=mass*dt*Math.min(1,Math.min(58,42000/Math.max(1,stats.bucketKg))/Math.max(1e-6,mag));
      a.p.react(id,(tr.c*ax+tr.s*ay)*impulse,(tr.c*ay-tr.s*ax)*impulse,az*impulse,0,0,0);
      a.incoming=true
    }
   }
   prev=b;last=[...db]
 }
 return {stats,events,reset,step}
}
