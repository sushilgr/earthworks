// Loose crushed masonry above the deformable haul road. Conserved quantity is
// dry rock mass (kg). Local packing changes bulk volume without deleting rock.
// The surface mesh, suspension and LiDAR share the same composed heights.
// This is a depth-averaged frictional layer, not a second rigid-body inventory.
import {ground20,wakeQueue21} from './ground20.js';
const N=201,L=N*N,H=.14,A=H*H,RHO=1550,UNIT=RHO*A,MAX_STRAIN=.215;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const cell=(x,y)=>Math.round(x/H+100)+N*Math.round(y/H+100);
const inside=k=>k>=6*N&&k<195*N&&k%N>=6&&k%N<195;
const dirs=[1,-1,N,-N,N+1,N-1,-N+1,-N-1];
const blank=()=>({initialKg:0,bladeDisplacedKg:0,bucketDisplacedKg:0,wheelDisplacedKg:0,
 gravityFluxKg:0,impactDisplacedKg:0,impactCount:0,wheelPatches:0,peakSinkM:0,
 peakStrain:0,compactionWorkJ:0,bladeN:0,bucketN:0,gradeDisplacedKg:0,
 relaxVisits:0,peakVisits:0,runoutKg:0,launchedJ:0,rollingLossJ:0,peakRolling:0,
 peakBladeN:0,peakBucketN:0,peakWheelSlip:0});
export function granular19({seed,soil,offsets,write,signal,wetness,sample,earthOnly=false}){
 const stats=blank(),depth=new Float32Array(L),cover=new Uint8Array(L),mass=new Float64Array(L);
 const strain=new Float32Array(L),initial=new Float32Array(L),valid=new Uint8Array(L),live=[];
 const chips=Array.from({length:384},(_,i)=>({x:0,y:0,z:0,r:0,yaw:0,seed:0}));
 const head=new Int16Array(L),next=new Int16Array(chips.length);
 const trace=new Uint16Array(chips.length),jitterX=new Float32Array(chips.length),jitterY=new Float32Array(chips.length);
 const radii=new Float32Array(chips.length);
 const wake=wakeQueue21(384);
 // A short-lived packet is a claim on mass in a cell. It owns no extra rock.
 const rolling=Array.from({length:64},()=>({kg:0}));
 let nr=0,loading=false;
 let rng=0,changed=false,acc=0,pass=0,priorBlade=null,priorTeeth=null;
 const rand=()=>((rng=(Math.imul(rng,1664525)+1013904223)>>>0)/4294967296);
 const top=k=>soil[k]+offsets[k];
 const dirt=ground20({soil,offsets,wetness,sample,earthOnly,seed,
   write(k){write(k,depth[k]+dirt.delta[k]);changed=true}
 });
 function update(k){
   if(!valid[k]){valid[k]=1;live.push(k)}
   const h=depth[k]=mass[k]*(1-strain[k])/UNIT;
   cover[k]=Math.round(255*clamp(h/.057)*(1-.29*strain[k]/MAX_STRAIN));
   write(k,h+dirt.delta[k]);changed=true;
   if(!loading){
     if(h>.0001)wake.push(k);
     for(let j=0;j<8;j++){const v=k+dirs[j];if(depth[v]>.0001)wake.push(v)}
   }
 }
 function sync(){
   if(changed){changed=false;signal()}
 }
 // Each chip samples a parcel of the layer and follows its finite-volume
 // transfers with probability equal to the exported mass fraction.
 function shift(a,b,kg,retain=.54){
   if(!(kg>1e-9)||!inside(b)||a===b)return 0;
   const amount=Math.min(mass[a],kg,Math.max(0,.54*UNIT-mass[b]));
   if(amount<1e-9)return 0;
   const f=amount/mass[a];
   let last=-1;
   for(let i=head[a];i!==-1;){
     const j=next[i];
     if(rand()<f){
       if(last===-1)head[a]=j;else next[last]=j;
       next[i]=head[b];head[b]=i;trace[i]=b;
     }else last=i;
     i=j;
   }
   strain[b]=(mass[b]*strain[b]+amount*strain[a]*retain)/(mass[b]+amount);
   mass[a]-=amount;mass[b]+=amount;
   if(mass[a]<1e-10)strain[a]=0;
   update(a);update(b);return amount
 }
 function settle(initializing=false){
   // A steepest-descent transfer with a dry to damp angle of repose.
   // Alternate traversal order to avoid a preferred grid transport direction.
   const mu=.664+.125*wetness(),n=initializing?live.length:wake.budget,reverse=(pass++&1)!==0;
   if(!initializing){stats.relaxVisits+=n;stats.peakVisits=Math.max(stats.peakVisits,n)}
   let moved=0;
   for(let i=0;i<n;i++){
     const k=initializing?live[reverse?n-1-i:i]:wake.pop();
     if(mass[k]<.00001)continue;
     let b=-1,best=.0006;
     const z=top(k);
     for(let j=0;j<8;j++){
       const v=k+dirs[j];
       if(!inside(v))continue;
       const excess=z-top(v)-H*mu*(j<4?1:Math.SQRT2);
       if(excess>best){best=excess;b=v}
     }
     if(b!==-1)moved+=shift(k,b,.41*best*UNIT/(1-strain[k]),.40)
   }
   stats.gravityFluxKg+=moved;return moved
 }
 function drawChips(dt,reset=false){
   const alpha=reset?1:1-Math.exp(-dt*32);
   for(let i=0;i<chips.length;i++){
     const c=chips[i],k=trace[i];
     const x=(k%N-100+jitterX[i])*H,y=(Math.floor(k/N)-100+jitterY[i])*H;
     const dx=alpha*(x-c.x),dy=alpha*(y-c.y);
     c.x+=dx;c.y+=dy;
     c.r=radii[i]*clamp(depth[k]/.042,.12,1)*(1-.32*strain[k]/MAX_STRAIN);
     c.z=sample(c.x,c.y)+c.r*.11;
     if(!reset&&dx*dx+dy*dy>1e-8)c.yaw+=(dx+.65*dy)/Math.max(.03,c.r);
   }
 }
 function reset(){
   dirt.reset();rng=seed>>>0;priorBlade=priorTeeth=null;acc=pass=nr=0;wake.reset();loading=false;
   Object.assign(stats,blank());mass.fill(0);strain.fill(0);initial.fill(0);depth.fill(0);cover.fill(0);
   valid.fill(0);head.fill(-1);next.fill(-1);live.length=0;
   if(earthOnly){for(const c of chips)c.r=0;changed=true;sync();return}
   loading=true;
   // Recycled material from the previous shift. The workface carries short
   // windrows. The two loading routes have a thin, discontinuous aggregate mat.
   function pile(x,y,rx,ry,peak,angle){
     const c=Math.cos(angle),s=Math.sin(angle),r=Math.ceil(Math.max(rx,ry)/H)+1;
     const origin=cell(x,y);
     for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
       const k=origin+i+j*N;if(!inside(k))continue;
       const u=H*(k%N-100)-x,v=H*(Math.floor(k/N)-100)-y;
       const a=(u*c+v*s)/rx,b=(v*c-u*s)/ry,w=1-a*a-b*b;
       if(w<=0)continue;
       const h=peak*w*(.92+.15*rand()+.093*Math.sin(6*u+3*v));
       mass[k]+=h*UNIT;update(k)
     }
   }
   pile(-2.10,6.44,1.82,1.16,.308,-.29);pile(-.83,7.10,1.42,.9,.191,.39);
   pile(2.30,7.67,1.36,.96,.236,-.27);pile(1.18,7.23,1.14,.74,.135,.44);
   pile(7.57,-2.86,2.07,1.63,.079,-.28);pile(6.65,-4.05,.68,1.06,.042,.43);
   pile(9.72,4.39,.92,1.89,.055,.21);pile(12.94,4.17,.82,1.97,.060,-.18);
   for(let k=0;k<12&&settle(true)>.001;k++){}
   loading=false;
   stats.gravityFluxKg=0;
   let sum=0;
   for(const k of live){sum+=mass[k];initial[k]=depth[k]}
   stats.initialKg=sum;
   // Stratified tracer seeding in proportion to mass, with stable sub-cell offsets.
   let j=0,edge=mass[live[0]];
   for(let i=0;i<chips.length;i++){
     const threshold=(i+rand())*sum/chips.length;
     while(edge<threshold&&j+1<live.length)edge+=mass[live[++j]];
     const k=trace[i]=live[j];next[i]=head[k];head[k]=i;
     jitterX[i]=rand()*.74-.37;jitterY[i]=rand()*.74-.37;
     chips[i].seed=chips[i].yaw=rand()*Math.PI*2;radii[i]=.022+.063*rand()**1.8;
   }
   drawChips(0,true);sync()
 }
 // Point query for grip. Support height is already included by road.sample.
 const neutral=Object.freeze({heightM:0,gripScale:1,dragN:0,looseM:0,softness:0});
 function contactSurface(x,y,i,t){
   if(Math.max(Math.abs(x),Math.abs(y))>=13.23)return neutral;
   const k=cell(x,y);
   const earth=dirt.depth(k);if(!depth[k]&&!earth)return neutral;
   const soft=Math.max(clamp(depth[k]/.061)*(1-.72*strain[k]/MAX_STRAIN),dirt.softness(k));
   return {heightM:0,looseM:earth+mass[k]/UNIT,softness:soft,gripScale:1-(.11+.07*wetness())*soft,dragN:Math.max(0,t.wheelLoads[i])*.012*soft}
 }
 function compact(k,pressure,dt){
   if(!mass[k])return;
   const wet=wetness(),f=strain[k]/MAX_STRAIN;
   const stress=Math.max(0,pressure-(57-17*wet)*(1+4.75*f*f));
   if(!stress)return;
   const prev=depth[k];
   strain[k]+=(MAX_STRAIN-strain[k])*(-Math.expm1(-dt*Math.min(24,(.018+.012*wet)*stress)));
   update(k);stats.compactionWorkJ+=pressure*1000*A*Math.max(0,prev-depth[k]);
   stats.peakStrain=Math.max(stats.peakStrain,strain[k])
 }
 const patch=new Int32Array(64),weights=new Float64Array(64),dist=new Float64Array(64);
 function wheel(x,y,i,t,dt,w){
   if(Math.max(Math.abs(x),Math.abs(y))>=13.23||!(w.loadN>0&&dt>0))return;
   const yaw=t.yaw+(i<2?t.steer:0),c=Math.cos(yaw),s=Math.sin(yaw),width=i<2?.196:.272;
   const u=x/H+100,v=y/H+100,ix=Math.round(u),iy=Math.round(v);
   let n=0,denom=0;
   for(let j=iy-3;j<=iy+3;j++)for(let a=ix-3;a<=ix+3;a++){
     const dx=(a-u)*H,dy=(j-v)*H,long=dx*c+dy*s,side=dy*c-dx*s;
     const q=1-(long/.277)**2-(side/width)**2;
     if(q<=0)continue;
     denom+=q*q;
     const k=a+j*N;
     if(mass[k]<1e-5&&!dirt.depth(k))continue;
     patch[n]=k;weights[n]=q*q;dist[n]=side;n++;
   }
   if(!n)return;
   const slip=clamp(w.slip,-1,1),travel=Math.abs(w.rollingMps),slide=Math.abs(w.surfaceMps-w.rollingMps);
   const scale=Math.min(.05,dt),dwell=scale*(.09+.91*clamp((travel+slide)/.36));
   const down=w.loadN/(1000*A*denom);
   stats.peakWheelSlip=Math.max(stats.peakWheelSlip,Math.abs(slip));stats.wheelPatches++;
   let moved=0;
   for(let j=0;j<n;j++){
     const k=patch[j],p=down*weights[j];
     const sign=dist[j]>=0?1:-1,side=sign*(width+.108);
     const aft=-slip*.335,long=(k%N-u)*H*c+(Math.floor(k/N)-v)*H*s+aft;
     const b=cell(x+c*long-s*side,y+s*long+c*side);
     if(dirt.depth(k)){
       const u0=x+c*long,v0=y+s*long,inward=side-sign*H;
       const opposite=cell(u0+s*side,v0-c*side);
       dirt.wheel(k,p/(1+depth[k]*10),scale,travel,slide,b,opposite,dist[j],
         cell(u0-s*inward,v0+c*inward),cell(u0+s*inward,v0-c*inward))
     }
     if(mass[k]<1e-5)continue;
     compact(k,p,dwell);
     // Tyre shear drags grains opposite driven slip and squeezes both
     // shoulders laterally. Saturation limits force at high spin rates.
     const mobile=clamp((p-36)/290)*(1-.63*strain[k]/MAX_STRAIN);
     const fraction=-Math.expm1(-scale*mobile*(.72*clamp(travel,0,3.8)+5.8*clamp(slide,0,3.5)));
     if(fraction>0){
       const transferred=shift(k,b,mass[k]*fraction);
       dirt.eject(k,b,transferred,'rock');moved+=transferred;
     }
     stats.peakSinkM=Math.max(stats.peakSinkM,initial[k]-depth[k]);
   }
   stats.wheelDisplacedKg+=moved;
 }
 function attach(...trucks){
   for(const truck of trucks)if(truck){
     truck.wheelSurface19=contactSurface;
     truck.wheelContact19=wheel;
   }
 }
 // A moving steel edge entrains just the grains above its cutting height.
 // Sub-cell travel sweeps a proportional volume, not an entire grid row.
 function rake(x,y,z,c,s,width,travel,kind){
   if(!(travel>0&&travel<.65)||z>3.1||Math.max(Math.abs(x),Math.abs(y))>13.42)return 0;
   const reach=Math.ceil((width+.24)/H),ix=Math.round(x/H+100),iy=Math.round(y/H+100);
   let displaced=0,section=0;
   for(let j=Math.max(6,iy-reach);j<=Math.min(194,iy+reach);j++)for(let i=Math.max(6,ix-reach);i<=Math.min(194,ix+reach);i++){
     const k=j*N+i;if(mass[k]<.0001&&!dirt.depth(k))continue;
     const dx=(i-100)*H-x,dy=(j-100)*H-y,a=dx*c+dy*s,b=dy*c-dx*s;
     if(a<-.10||a>.19||Math.abs(b)>width)continue;
     const cut=clamp(top(k)-z,0,depth[k]);
     const f=clamp(1-Math.abs(a-.045)/.145)*clamp((width-Math.abs(b))/.14);
     const flow=clamp(1.75*f*travel/H),side=.082*b/width;
     const dst=cell(x+.25*c-(b+side)*s,y+.25*s+(b+side)*c);
     if(kind!=='grade'){
       const swept=dirt.cut(k,z,dst,flow,kind);
       if(earthOnly)section+=swept*A/travel
     }
     if(cut<.00005)continue;
     const moved=shift(k,dst,mass[k]*flow*cut/depth[k],.28);
     dirt.eject(k,dst,moved,'rock');
     section+=moved/(RHO*travel);displaced+=moved;
   }
   stats[kind+'DisplacedKg']+=displaced;
   return Math.min(3500,section*(15700+6500*wetness()))
 }
 function grade(x,y,yaw,travel,width,cut){
   if(!(travel>0&&travel<=28&&cut>0&&width>0&&width<=8))return;
   const c=Math.cos(yaw),s=Math.sin(yaw),n=Math.ceil(travel/.064),ds=travel/n;
   for(let j=0;j<n;j++){
     const a=travel-(j+.5)*ds;
     rake(x-a*c,y-a*s,Math.max(.008,.058-.28*cut),c,s,width*.5,ds,'grade')
   }
 }
 // Surface runout after impact. Friction dissipates speed continuously.
 // Each cell crossing transfers the remaining moving fraction, depositing
 // part of it locally as wetness, packing or adverse grade increases.
 function launch(k,kg,angle,speed){
   if(kg<.005||nr>=rolling.length||!inside(k))return;
   const p=rolling[nr++];p.k=k;p.kg=.64*kg;p.v=speed;p.s=0;
   p.dx=Math.round(Math.cos(angle));p.dy=Math.round(Math.sin(angle));
   p.span=H*(p.dx&&p.dy?Math.SQRT2:1);
   stats.launchedJ+=.5*p.kg*speed*speed;stats.peakRolling=Math.max(stats.peakRolling,nr)
 }
 function roll(){
   const wet=wetness();
   for(let i=nr-1;i>=0;i--){
     const p=rolling[i],k=p.k,b=k+p.dx+p.dy*N;
     const before=.5*p.kg*p.v*p.v,pack=strain[k]/MAX_STRAIN;
     const resistance=9.81*(.295+.26*wet+.29*pack);
     const next=Math.max(0,p.v-resistance/30);
     p.s+=(p.v+next)/60;p.v=next;
     if(p.s>=p.span&&inside(b)){
       const drop=top(k)-top(b);
       // No boost from a downhill step. Gravitational runout is integrated
       // separately by the repose solver; only charge an uphill step here.
       p.v=Math.sqrt(Math.max(0,p.v*p.v+19.62*Math.min(0,drop)));
       if(p.v>.12){
         const transferred=shift(k,b,p.kg,.31);
         stats.runoutKg+=transferred;
         p.kg=transferred*(.78-.23*wet-.19*pack);p.k=b;p.s-=p.span;p.v*=.78
       }
     }else if(!inside(b))p.v=0;
     const retire=p.v<.125||p.kg<.002||mass[p.k]<.0001;
     stats.rollingLossJ+=before-(retire?0:.5*p.kg*p.v*p.v);
     if(retire){rolling[i]=rolling[--nr];rolling[nr]=p}
   }
 }
 function impact(x,y,z,radius,m,vx,vy,vz){
   if(vz>-.82||Math.max(Math.abs(x),Math.abs(y))>13.23)return false;
   const k=cell(x,y),h=depth[k];
   if(z-radius*.72>top(k)+.04||z+radius<top(k)-.12)return false;
   // A one-way RBD impact boundary. Impulse density drives irreversible
   // contraction and radial ejection. Never count the impacting body as fines.
   const impulse=Math.min(2400,-m*vz),p=Math.min(1100,impulse/(.024*A*1000));
   if(h<.012)return dirt.impact(k,p,impulse);
   compact(k,p,.022);
   const spin=Math.atan2(vy,vx),f=clamp(impulse/520)*.37;
   const kg=mass[k]*f*.25;
   let moved=0;
   for(let j=0;j<4;j++){
     const a=spin+j*Math.PI*.5;
     const dst=cell(x+.255*Math.cos(a),y+.255*Math.sin(a));
     const transferred=shift(k,dst,kg,.13);moved+=transferred;
     dirt.eject(k,dst,transferred,'rock');
     const speed=clamp(-vz*.46+.29*(vx*Math.cos(a)+vy*Math.sin(a)),0,3.75);
     launch(dst,transferred,a,speed)
   }
   stats.impactDisplacedKg+=moved;stats.impactCount++;return true
 }
 function step(dt,e,d,events,crane){
   if(!(dt>0))return;
   stats.bladeN=stats.bucketN=0;
   if(d){
     const tip=d.tip,c=d.forward[0],s=d.forward[1],norm=Math.hypot(c,s)||1;
     if(priorBlade){
       const travel=((tip[0]-priorBlade[0])*c+(tip[1]-priorBlade[1])*s)/norm;
       stats.bladeN=rake(tip[0],tip[1],tip[2],c/norm,s/norm,1.90,travel,'blade');
     }else priorBlade=new Float64Array(3);
     priorBlade.set(tip)
   }
   if(e){
     const tip=e.tip;
     if(priorTeeth){
       const x=tip[0]-priorTeeth[0],y=tip[1]-priorTeeth[1],m=Math.hypot(x,y);
       if(m>dt*.02&&tip[2]<=priorTeeth[2]+dt*.75)stats.bucketN=rake(tip[0],tip[1],tip[2],x/m,y/m,.66,m,'bucket');
     }else priorTeeth=new Float64Array(3);
     priorTeeth.set(tip)
   }
   stats.peakBladeN=Math.max(stats.peakBladeN,stats.bladeN);stats.peakBucketN=Math.max(stats.peakBucketN,stats.bucketN);
   acc+=dt;
   while(acc+1e-9>=1/30){
     if(nr)roll();
     if(wake.size)settle();
     acc-=1/30;
   }
   dirt.step(dt,e,d,crane);if(!earthOnly)drawChips(dt);sync()
 }
 function audit(){
   let total=0,bulk=0,voidLoss=0,highest=0,peak=0,cells=0;
   for(const k of live){
     total+=mass[k];bulk+=depth[k]*A;voidLoss+=mass[k]*strain[k]/RHO;
     highest=Math.max(highest,depth[k]);peak=Math.max(peak,initial[k]-depth[k]);
     if(mass[k]>.001)cells++;
   }
   let rollingJ=0;
   for(let j=0;j<nr;j++){const p=rolling[j];rollingJ+=.5*p.kg*p.v*p.v}
   return {initialKg:stats.initialKg,remainingKg:total,balanceKg:total-stats.initialKg,
     rollingJ,rollingPackets:nr,queuedCells:wake.size,energyResidualJ:stats.launchedJ-stats.rollingLossJ-rollingJ,
     bulkM3:bulk,voidLossM3:voidLoss,bulkResidualM3:bulk+voidLoss-total/RHO,highestM:highest,peakCutM:peak,cells}
 }
 reset();
 return {attach,step,stats,reset,impact,grade,audit,cover,depth,chips,surface:sample,live,dirt};
}
