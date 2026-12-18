// Oriented hulls for the site interlock, metres, local +X forward and +Z up.
// Body centres are kept separate from the rig origins and wheel pivots.
const cos=Math.cos,sin=Math.sin,abs=Math.abs;
export function separation22(a,b){
 const dx=b.x-a.x,dy=b.y-a.y;
 const c=abs(a.c*b.c+a.s*b.s),s=abs(a.s*b.c-a.c*b.s);
 return Math.max(abs(dx*a.c+dy*a.s)-a.hx-b.hx*c-b.hy*s,
   abs(dy*a.c-dx*a.s)-a.hy-b.hx*s-b.hy*c,
   abs(dx*b.c+dy*b.s)-b.hx-a.hx*c-a.hy*s,
   abs(dy*b.c-dx*b.s)-b.hy-a.hx*s-a.hy*c,
   abs(a.z-b.z)-a.hz-b.hz)
}
// Local ranges enclose articulation groups of the packed RIG7 mesh.
// Each cross-section is projected on the carrier heading and world Z.
// [start, end, low, high, lateral half width] measured from its pin.
const arm=[
 [[-.19,.6,-.19,.62,.31],[.60,1.2,.02,.88,.25],[1.2,1.8,.23,1.18,.28],[1.8,2.4,.43,1.30,.46],[2.4,3,.50,1.49,.36],[3,3.6,.37,1.23,.35],[3.6,4.2,.22,1.02,.28],[4.2,4.8,.06,.80,.26],[4.8,5.4,-.08,.57,.25],[5.4,5.91,-.21,.29,.28]],
 [[-.76,0,-.18,.45,.2],[0,.96,-.24,.55,.20],[.96,1.92,-.23,.36,.20],[1.92,2.4,-.21,.27,.19],[2.4,3.04,-.17,.14,.27]],
 [[-.17,0,-.13,.52,.30],[0,.20,-.13,.51,.64],[.20,.40,.02,.83,.64],[.40,.80,-.01,.78,.67],[.80,1,-.01,.70,.66],[1,1.2,.08,.50,.67],[1.2,1.41,-.08,.25,.66]]
];
const armNames=['boom','stick','bucket'],lengths=[5.7,2.9,1.35];
export function vehicleParts22(parts,unit,t,x=t.x,y=t.y,yaw=t.yaw,z=t.z||0){
 let n=0;
 function box(part,forward,side,up,hx,hy,hz,angle=yaw){
   const a=parts[n]??(parts[n]={});n++;
   const c=cos(angle),s=sin(angle);
   a.unit=unit;a.part=part;a.x=x+c*forward-s*side;a.y=y+s*forward+c*side;a.z=z+up;
   a.hx=hx;a.hy=hy;a.hz=hz;a.yaw=angle;a.c=c;a.s=s;
 }
 if(unit==='truck'||unit==='truck2'){
   box('chassis',1.495,0,.57,3.84,1.235,.57);
   box('cab',3.80,0,1.98,1.53,1.23,1.28);
   box('mirrors',3.88,0,2.16,.41,1.405,.36);
   const tip=t.tilt||0,cs=cos(tip),sn=sin(tip);
   const bed=(label,a,b,w)=>box(label,-2.21+a*cs-.50*sn,b,1.14+a*sn+.50*cs,2.318*cs+.56*sn,w,2.318*sn+.56*cs);
   bed('left rail',2.192,1.17,.065);bed('right rail',2.192,-1.17,.065);
   box('headboard',-2.21+4.39*cs-.65*sn,0,1.14+4.39*sn+.65*cs,.12*cs+.77*sn,1.23,.77*cs+.12*sn);
   box('floor',-2.21+2.19*cs,0,1.115+2.19*sn,2.32*cs+.135*sn,1.23,.135*cs+2.32*sn);
   const door=(t.gate||0)-tip;
   box('gate',-2.21-.98*sn-.47*sin(door),0,1.14+.98*cs-.47*cos(door),.078+.50*abs(sin(door)),1.15,.50*abs(cos(door))+.07)
 }else if(unit==='grader'){
   box('frame',-.196,0,1.57,3.90,1.19,1.57);
   box('blade',0,0,.68+(t.bladeLift||0),.632,1.778,.68,yaw+(t.bladeYaw||0))
 }else{
   box('tracks',0,0,.47,2.33,1.54,.51);
   if(unit==='dozer'){
     box('body',-.372,0,1.717,1.931,1.714,1.385);
     box('push arms',1.14,0,.65,1.91,1.70,.28);
     box('blade',3.089,0,.775+(t.lift||0),.215,1.924,.775+1.92*abs(sin(t.tilt||0)))
   }else if(unit==='crane'){
     const h=yaw+(t.slew||0),luff=t.angle??.75,c=cos(luff),s=sin(luff);
     box('house',-.645,0,3.06,2.63,1.50,2.20,h);
     // Vehicles can also approach a stationary crane from below the lattice.
     // Outgoing crane contacts use the fine native substep capsule in craneContact22.
     for(let k=0;k<12;k++){
       const d=(k+.5)*11.5/12;
       box('lattice',1.45+d*c,0,1.63+d*s,.48*abs(c)+.61,.61,.48*abs(s)+.61,h)
     }
   }
   else {
     const h=yaw+(t.slew||0);
     box('house',-.556,0,2.18,2.24,1.485,1.329,h);
     let a=0,u=.65,v=1.75;
     for(let j=0;j<3;j++){
       a+=t.q[j];
       const length=lengths[j],cs=cos(a),sn=sin(a);
       for(const r of arm[j]){
         const d=(r[0]+r[1])*.5,raise=(r[2]+r[3])*.5;
         const half=(r[1]-r[0])*.5,thick=(r[3]-r[2])*.5;
         box(armNames[j],u+d*cs-raise*sn,0,v+d*sn+raise*cs,half*abs(cs)+thick*abs(sn),r[4],half*abs(sn)+thick*abs(cs),h)
       }
       u+=length*cs;v+=length*sn
     }
   }
 }
 parts.length=n;return parts
}

// Reuse the live hull objects. Arrays are borrowed only for the duration of
// the current callback. No transient geometry is exposed to recorder metadata.
const names=['excavator','dozer','crane','truck','truck2','grader'];
const fixed=(object,key,value)=>Object.defineProperty(object,key,{value,configurable:true});
export function vehicleContacts22(yard){
 const groups=names.map(()=>[]),candidate=[],all=[],others=[],crane={},blade={};
 const stats={stops:0,holds:0,last:null},recorded=[];
 const state=i=>i===0?yard.earth.excavator:i===1?yard.earth.dozer:i===2?crane:i===3?yard.truck:i===4?yard.truck2:yard.grader;
 function refresh(i){
   const t=state(i),g=groups[i];
   if(i>2&&!t?.enabled||!t){g.length=0;return}
   if(i===2){
     const p=yard.plan.site;
     crane.x=p.x;crane.y=p.y;crane.z=p.z;crane.yaw=p.yaw;crane.slew=yard.crane.state.slew;crane.angle=yard.crane.state.angle
   }
   vehicleParts22(g,names[i],t)
 }
 function update(){for(let i=0;i<6;i++)refresh(i)}
 function bodies(craneToo){
   update();
   const out=craneToo?all:others;out.length=0;
   for(let i=0;i<6;i++)if(i!==2||craneToo)for(const p of groups[i])out.push(p);
   return out
 }
 function movingBlade(){
   const b=yard.fleet.nav?.site22?.blade;
   if(!b?.active||b.z+b.height*.5<=0)return null;
   blade.x=b.x;blade.y=b.y;blade.z=b.z;blade.hx=b.width*.5;blade.hy=b.depth*.5;blade.hz=b.height*.5;
   blade.c=cos(b.yaw||0);blade.s=sin(b.yaw||0);blade.unit='apron';blade.part='blade';return blade
 }
 function stop(id,b,preview){
   if(preview)stats.holds++;else stats.stops++;
   if(stats.last?.a!==id||stats.last?.b!==b.unit||yard.clock-stats.last.tick>240){
     stats.last={a:id,b:b.unit,part:b.part,tick:yard.clock,preview};
     if(recorded.length<96)recorded.push(stats.last)
   }
   return false
 }
 function clear(id,x,y,yaw,preview=false,forecast=null){
   const i=names.indexOf(id),t=forecast||state(i),g=groups[i];
   if(!t||!g?.length)return true;
   vehicleParts22(candidate,id,t,x,y,yaw,t.z||0);
   const margin=preview ? .055 : .009;
   // An overlap present on reset may always separate. Evaluate each
   // component independently so clearing a mirror cannot push into a cab.
   function check(b){
     for(let j=0;j<candidate.length;j++){
       const a=candidate[j];
       if(abs(a.x-b.x)>a.hx+a.hy+b.hx+b.hy+margin||abs(a.y-b.y)>a.hx+a.hy+b.hx+b.hy+margin)continue;
       const gap=separation22(a,b);
       if(gap<margin&&gap<separation22(g[j],b)-1e-8)return stop(id,b,preview)
     }
     return true
   }
   for(let q=0;q<6;q++)if(i!==q)for(const b of groups[q])if(!check(b))return false;
   const tool=movingBlade();
   return !tool||check(tool)
 }
 // The native drive guard covers the tracks at 240 Hz. The house, articulated
 // shovel and blade also sweep outside those tracks. Check the braking arc
 // before admitting a pilot command. Leave the pilot free to back out.
 const pose={q:[0,0,0]},axis=['boom','stick','curl'],rates=[.46,.68,1.03];
 function protect(keys,i,dt){
   if(i!==0&&i!==1)return;
   const id=names[i],t=state(i),cmd=keys[id];
   if(cmd.auto||cmd.holdCycle)return;
   const gas=cmd.throttle||0,turn=cmd.steer||0,swing=cmd.slew||0;
   if(!(gas||turn||swing||cmd.boom||cmd.stick||cmd.curl||cmd.lift||cmd.tilt))return;
   const step=Math.max(dt,.033);
   const ds=t.speed*(.48+step)+gas*(.09+1.45*step);
   const da=t.yawRate*(.4+step)+turn*(.045+.57*step);
   // Slew torque is capped. Integrate a rate-dependent stopping distance,
   // with additional room for the low-rate metering tail.
   const w=t.slewRate,az=w*(.18+step+.39*abs(w))+swing*(.045+1.18*step);
   const slices=Math.max(2,Math.ceil((abs(az)+abs(da))/.095),Math.ceil(abs(ds)/.18));
   pose.z=t.z;
   for(let k=1;k<=slices;k++){
     const f=k/slices,heading=t.yaw+.5*f*da;
     pose.slew=t.slew+az*f;
     pose.lift=t.lift+f*(.12*t.bladeSpeed+.08*(cmd.lift||0));
     pose.tilt=t.tilt+f*(.12*t.tiltRate+.04*(cmd.tilt||0));
     for(let j=0;j<3;j++)pose.q[j]=t.q[j]+f*(t.dq[j]*.16+rates[j]*(cmd[axis[j]]||0)*(.09+step));
     if(!clear(id,t.x+ds*f*cos(heading),t.y+ds*f*sin(heading),t.yaw+f*da,true,pose)){
       // Neutral commands close metering valves and apply final-drive brakes.
       // Opposite commands can dissipate stored momentum faster.
       const brake=(a,v)=>a*v<0?a:0;
       keys[id]={throttle:brake(gas,t.speed),steer:brake(turn,t.yawRate),slew:brake(swing,w),
         lift:brake(cmd.lift,t.bladeSpeed),tilt:brake(cmd.tilt,t.tiltRate)};
       for(let j=0;j<3;j++)keys[id][axis[j]]=brake(cmd[axis[j]],t.dq[j]);
       return
     }
   }
 }
 function install(p,renew=true){
   if(renew){stats.stops=stats.holds=0;stats.last=null;recorded.length=0}
   update();
   fixed(p,'vehicleMoved22',refresh);fixed(p,'vehicleClear22',clear);fixed(p,'vehicleBodies22',()=>bodies(false));
   for(const i of [3,4]){
     const t=state(i);
     fixed(t,'vehicleBodies22',()=>bodies(true));
     fixed(t,'vehicleClear22',(x,y,yaw,predict)=>clear(names[i],x,y,yaw,predict))
   }
 }
 return {install,stats,recorded,groups,refresh,update,clear,bodies,protect}
}
