// Mobile topsoil in the upper 84 mm of the pad. Store dry mass as equivalent
// uncompacted metres. Volume change is minus the void collapse, not lost mass.
// The reference surface already includes this layer. Only its delta is added.
const N=201,L=N*N,H=.14,BASE=.084,UNIT=H*H*1480;
const at=(x,y)=>Math.round(x/H+100)+N*Math.round(y/H+100);
const sat=x=>Math.max(0,Math.min(1,x));
const dirs=[1,-1,N,-N,N+1,N-1,1-N,-1-N];
// One outstanding entry per cell, bounded FIFO work at each relaxation step.
// Enqueueing during a pass never makes that pass longer.
export function wakeQueue21(limit){
 const list=new Uint16Array(L),queued=new Uint8Array(L);
 let first=0,last=0,count=0;
 return {
   reset(){first=last=count=0;queued.fill(0)},
   push(k){if(queued[k])return;queued[k]=1;list[last]=k;last=(last+1)%L;count++},
   pop(){const k=list[first];first=(first+1)%L;queued[k]=0;count--;return k},
   get budget(){return Math.min(limit,count)},get size(){return count}
 }
}
export function ground20({soil,offsets,wetness,sample,write,earthOnly,seed}){
 const loose=new Float64Array(L),crush=new Float64Array(L),delta=new Float32Array(L);
 const touched=new Uint8Array(L),live=[],stats={},previous=[null,null,null];
 const clods=Array.from({length:144},()=>({r:0}));
 const active=wakeQueue21(512),mobile=new Float32Array(L);
 const flux=new Float64Array(8);
 let rng=0,emission=0,index=0,clock=0;
 const rand=()=>((rng=Math.imul(1664525,rng)+1013904223>>>0)/4294967296);
 // The engineered haul lane and concrete bays have their own material law.
 const valid=k=>k>=6*N&&k<195*N&&k%N>=6&&k%N<(earthOnly?195:137);
 const top=k=>soil[k]+offsets[k];
 function reset(){
   loose.fill(BASE);crush.fill(0);delta.fill(0);touched.fill(0);live.length=0;
   previous.fill(null);active.reset();mobile.fill(0);rng=seed>>>0;index=clock=emission=0;
   for(const o of clods)o.r=0;
   Object.assign(stats,{wheelKg:0,trackKg:0,bucketKg:0,bladeKg:0,impactKg:0,
    avalancheKg:0,relaxVisits:0,peakVisits:0,clods:0,peakRutM:0,peakRidgeM:0,workJ:0});
 }
 function changed(k){
   if(!touched[k]){touched[k]=1;live.push(k)}
   const d=delta[k]=loose[k]-BASE-crush[k];
   stats.peakRutM=Math.max(stats.peakRutM,-d);stats.peakRidgeM=Math.max(stats.peakRidgeM,d);
   write(k);
   if(d>.0003)active.push(k);
   // A rut can undercut an adjacent, formerly supported berm.
   for(let j=0;j<8;j++)if(delta[k+dirs[j]]>.0003)active.push(k+dirs[j])
 }
 // Each visual clod is a tracer of transferred matter, never an extra body
 // credited to a truck or a second stock of soil.
 function eject(a,b,kg,type){
   if(type==='avalanche'||kg<.0001)return;
   emission+=kg*(type==='track'?.115:type==='wheel'?.67:.22);
   if(emission<1)return;
   emission-=Math.floor(emission);
   const o=clods[index];index=(index+1)%clods.length;
   const u=(a%N-100)*H,v=(Math.floor(a/N)-100)*H;
   const dx=(b%N-a%N)*H,dy=(Math.floor(b/N)-Math.floor(a/N))*H;
   o.x=u+.09*(rand()-.5);o.y=v+.09*(rand()-.5);o.z=top(a)+.025;
   o.atBlade=type==='blade';o.rock=type==='rock';o.r=.018+(o.rock?.064:.042)*rand();o.a=rand()*6.283;o.tone=.75+.42*rand();
   o.vz=(type==='track'?.54:1.07)+rand()*.92;
   o.vx=dx*4.904/o.vz+.31*(rand()-.5);o.vy=dy*4.904/o.vz+.31*(rand()-.5);
   o.age=0;o.landed=false;stats.clods++
 }
 function move(a,b,depth,type,agitation=.46){
   if(!valid(b)||a===b)return;
   const q=Math.min(loose[a],.50-loose[b],depth);
   if(!(q>1e-8))return;
   const packed=q*crush[a]/loose[a];
   loose[a]-=q;loose[b]+=q;crush[a]-=packed;crush[b]+=.26*packed;
   mobile[b]=Math.max(mobile[b],agitation);
   changed(a);changed(b);stats[type+'Kg']+=q*UNIT;eject(a,b,q*UNIT,type)
 }
 function press(k,pressure,dt){
   if(!valid(k)||loose[k]<.001)return;
   const cap=.249*loose[k],over=pressure-(29-13*wetness())*(1+4.6*(crush[k]/cap)**2);
   if(over<=0)return;
   const q=(cap-crush[k])*(-Math.expm1(-dt*Math.min(21,over*(.027+.019*wetness()))));
   if(q<1e-8)return;
   crush[k]+=q;stats.workJ+=q*pressure*1000*H*H;changed(k)
 }
 function wheel(k,p,dt,travel,slide,dst,opposite,side,shoulder,shoulder2){
   if(!valid(k)||p<15)return;
   press(k,p,dt*(.12+.88*sat((travel+slide)/.39)));
   const normal=sat((p-35)/280),mobility=1-.55*crush[k]/Math.max(.0001,.249*loose[k]);
   const shear=sat(slide/2.45),q=loose[k]*(-Math.expm1(-normal*mobility*dt*(.65*Math.min(4,travel)+4.9*Math.min(5,slide))));
   if(q<1e-8)return;
   // Split the centre strip continuously between shoulders. A spinning wheel
   // throws more soil outward, rolling contact leaves a broader inner fillet.
   const far=.49+.34*shear,agitation=.32+.68*shear;
   const main=.5+.5*sat(Math.abs(side)/(.5*H));
   move(k,dst,q*main*far,'wheel',agitation);
   move(k,shoulder,q*main*(1-far),'wheel',agitation);
   if(main<1){
     move(k,opposite,q*(1-main)*far,'wheel',agitation);
     move(k,shoulder2,q*(1-main)*(1-far),'wheel',agitation)
   }
 }
 function track(t,id){
   if(!t||!Number.isFinite(t.x+t.y+t.yaw+t.leftDistance+t.rightDistance))return;
   const prev=previous[id];
   if(!prev){previous[id]=[t.leftDistance,t.rightDistance];return}
   const c=Math.cos(t.yaw),s=Math.sin(t.yaw);
   for(let q=0;q<2;q++){
     const dist=q?t.rightDistance:t.leftDistance,dl=dist-prev[q];
     if(Math.abs(dl)<.012)continue;
     prev[q]=dist;if(Math.abs(dl)>.65)continue;
     const side=q?1.2:-1.2,x=t.x-s*side,y=t.y+c*side;
     const rx=Math.abs(c)*1.8+Math.abs(s)*.30,ry=Math.abs(s)*1.8+Math.abs(c)*.30;
     const slip=sat(Math.abs(t.slip||0)),turn=sat(Math.abs(t.yawRate||0)*1.6);
     for(let j=Math.max(6,Math.ceil(100+(y-ry)/H));j<=Math.min(194,100+(y+ry)/H);j++)
     for(let i=Math.max(6,Math.ceil(100+(x-rx)/H));i<=Math.min(194,100+(x+rx)/H);i++){
       const k=i+N*j;if(!valid(k))continue;
       const dx=(i-100)*H-x,dy=(j-100)*H-y,a=dx*c+dy*s,b=dy*c-dx*s;
       if(Math.abs(a)>1.8||Math.abs(b)>.30)continue;
       const contact=sat((.30-Math.abs(b))/.104)*sat((1.8-Math.abs(a))/.28);
       const pressure=(id===2?111:id===1?84:63)*contact;
       press(k,pressure,Math.abs(dl)*.38);
       const aft=a-dl*(1.9+slip*5),across=(b>=0?1:-1)*(.35+.15*turn);
       const dst=at(x+c*aft-s*across,y+s*aft+c*across);
       const fraction=sat(Math.abs(dl)*contact*(.104+.28*slip+.18*turn));
       move(k,dst,loose[k]*fraction,'track',.27+.52*slip+.21*turn)
     }
   }
 }
 function cut(k,z,dst,flow,kind){
   if(!valid(k)||!valid(dst))return 0;
   const before=loose[k],thickness=before-crush[k];
   if(thickness<.0001)return 0;
   const penetration=soil[k]+delta[k]-z;
   move(k,dst,before*flow*sat(penetration/thickness),kind);
   return before-loose[k]
 }
 function impact(k,pressure,impulse){
   if(!valid(k)||pressure<35)return false;
   press(k,pressure,.026);
   const d=loose[k]*sat(impulse/480)*.063;
   for(let j=0;j<4;j++)move(k,k+2*dirs[j],d,'impact');
   return true
 }
 function settle(){
   const n=active.budget,wet=wetness(),base=.589+.184*wet;
   stats.relaxVisits+=n;stats.peakVisits=Math.max(stats.peakVisits,n);
   for(let i=0;i<n;i++){
     const k=active.pop();
     if(delta[k]<.0003){mobile[k]=0;continue}
     // Fresh shear momentarily lowers the angle of repose. Compaction and
     // moisture restore resistance. The dry mass budget caps every outflow.
     const z=top(k),energy=mobile[k],packed=crush[k]/loose[k];
     const mu=base+.28*packed-.238*energy;
     let sum=0,peak=0;
     for(let j=0;j<8;j++){
       const v=k+dirs[j];
       const e=valid(v)?Math.max(0,z-top(v)-mu*H*(j<4?1:Math.SQRT2)-.0008):0;
       flux[j]=e;sum+=e;peak=Math.max(peak,e)
     }
     mobile[k]=0;
     if(peak<.00008)continue;
     const budget=Math.min(delta[k],(.37+.09*energy)*peak);
     const next=energy*(.72-.17*wet);
     for(let j=0;j<8;j++)if(flux[j]>0)move(k,k+dirs[j],budget*flux[j]/sum,'avalanche',next);
     if(delta[k]>.0003)mobile[k]=next
   }
 }
 function step(dt,e,d,crane){
   track(e,0);track(d,1);track(crane,2);
   clock+=dt;while(clock>=1/30-1e-9){if(active.size)settle();clock-=1/30}
   for(const o of clods)if(o.r){
     o.age+=dt;
     if(!o.landed){
       o.x+=o.vx*dt;o.y+=o.vy*dt;o.z+=(o.vz-4.905*dt)*dt;o.vz-=9.81*dt;o.a+=dt*8;
     }
     const z=sample(o.x,o.y);
     if(o.landed||o.z<=z){o.landed=true;o.z=z;o.r*=Math.exp(-dt*1.3)}
     if(o.age>2.5||o.r<.007)o.r=0
   }
 }
 function audit(){
   let net=0,voidM3=0,bulkM3=0,rut=0,ridge=0;
   for(const k of live){
     net+=loose[k]-BASE;voidM3+=crush[k]*H*H;bulkM3+=delta[k]*H*H;
     rut=Math.max(rut,-delta[k]);ridge=Math.max(ridge,delta[k])
   }
   return {...stats,touched:live.length,balanceKg:net*UNIT,voidM3,bulkM3,residualM3:voidM3+bulkM3,rutM:rut,ridgeM:ridge}
 }
 reset();
 return {reset,delta,live,clods,cut,step,wheel,impact,audit,stats,eject,
   depth:k=>valid(k)?loose[k]:0,
   softness:k=>valid(k)?sat(loose[k]/.132)*(1-.77*crush[k]/Math.max(.0001,.249*loose[k])):0}
}
