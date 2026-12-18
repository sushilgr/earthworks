// The haul strip is a deformable wearing course over the existing 14 cm soil
// columns. This layer has its own void/displacement budget; a truck must not
// create, remove or take ownership of the excavator's MPM soil.
import {meshHeightAt} from './terrain.js';
import {granular19} from './granular19.js';
const N=201,L=N*N,CELL=.14,AREA=CELL*CELL;
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
export function createHaulRoad(plan={},options={}){
 let wetness=clamp(Number.isFinite(options.wetness)?options.wetness:.36);
 const centers=Object.freeze(Array.from(options.centers??[(plan.facade?.x||0)+7.55]));
 if(!centers.length||centers.length>8||!centers.every(Number.isFinite)||new Set(centers).size!==centers.length)
   throw RangeError('Supply one to eight distinct lane centers in metres');
 const center=centers[0],seed=(plan.seed||1729)*.14641;
 const owners=new Uint8Array(L);
 const lanes=centers.map(x=>({x,cells:[],peakRutM:0,gradedM3:0,voidLossM3:0}));
 function nearest(x){
   let n=0;
   for(let i=1;i<centers.length;i++)if(Math.abs(x-centers[i])<Math.abs(x-centers[n]))n=i;
   return n
 }
 // Bounded stroke log lets the tyre renderer clear the exact blade swath
 // without coupling the road solver to frame rate or image resolution.
 const bladeMarks={count:0,stride:5,capacity:64,data:new Float32Array(320)};
 const soil=options.heights||new Float32Array(L);
 if(soil.length!==L)throw RangeError('Haul surface needs the 201 by 201 soil grid');
 // Permanent strain and loose windrows are tracked separately. A wheel
 // crossing an existing windrow can sweep those grains sideways a second time.
 const relief=new Float32Array(L),offsets=new Float32Array(L),mask=new Float32Array(L);
 const sink=new Float64Array(L),loose=new Float64Array(L),cells=[];
 const makeWheels=()=>Array.from({length:6},()=>({x:0,y:0,heading:0,s:0,load:0,seen:false}));
 const wheels=makeWheels(),stations=new Map([['A',wheels]]),vehicles=new Map();
 // Current extrema can decrease after a blade pass or a windrow refill.
 // Recompute on demand, once per changed grid. Historical peaks stay monotone.
 let changed=true,currentRut=0,currentBerm=0,fines=null;
 function extrema(){
   if(!changed)return;
   currentRut=0;currentBerm=0;
   for(let i=0;i<cells.length;i++){
     const k=cells[i],d=sink[k]-loose[k];
     if(d>currentRut)currentRut=d;
     if(-d>currentBerm)currentBerm=-d
   }
   changed=false
 }
 const stats={get maxRutM(){extrema();return currentRut},get maxBermM(){extrema();return currentBerm}};
 let capacity=.084+.081*wetness,sideFraction=.40+.30*wetness;
 const limit=.098;
 function setWetness(x){
   if(!Number.isFinite(x))return;
   wetness=clamp(x);capacity=.084+.081*wetness;sideFraction=.40+.30*wetness
 }
 let lo=L,hi=0,revision=0,epoch=0;
 const weights=new Float64Array(144),ids=new Int32Array(144);
 const shoulders=new Int32Array(144),capacityLeft=new Float64Array(144);
 const dig=new Float64Array(144),sweep=new Float64Array(144);
 function reset(){
   changed=true;Object.assign(stats,{peakRutM:0,peakBermM:0,gradedM3:0,bladeWorkJ:0,bladeTravelM:0,peakKPa:0,peakCompaction:0,displacedM3:0,voidLossM3:0,workJ:0,presses:0,patches:0});
   bladeMarks.count=0;
   for(const lane of lanes)lane.peakRutM=lane.gradedM3=lane.voidLossM3=0;
   for(const set of stations.values())for(const w of set){w.seen=false;w.s=w.load=0}
   sink.fill(0);loose.fill(0);offsets.set(relief);lo=0;hi=L;revision++;epoch++;fines?.reset()
 }
 // Feather the strip before the receiving slab, loading pad and lane paint.
 // Long crown, corrugations and a worn drainage dip excite each axle separately.
 if(!options.earthOnly)for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   const worldX=(i-100)*CELL,lane=nearest(worldX),x=worldX-centers[lane],y=(j-100)*CELL;
   const f=ease((1.78-Math.abs(x))/.37)*ease(-y/.91)*ease((y+6.46)/1.01);
   if(!f)continue;
   const k=i+j*N;
   const crown=.024-.010*x*x;
   const corrugation=.016*Math.sin(y*3.35+.57*x+seed)+.008*Math.sin(y*7.4-1.7*x+seed*.52);
   const dip=.054*Math.exp(-(((y+3.81+.38*x)/.46)**2))*(.75-.19*x);
   const ridge=.04*Math.exp(-(((y+1.56-.28*x)/.36)**2));
   relief[k]=f*(crown+corrugation+ridge-dip);mask[k]=f;cells.push(k);owners[k]=lane;lanes[lane].cells.push(k);
 }
 reset();
 function change(k){
   offsets[k]=relief[k]+loose[k]-sink[k]+(fines?fines.depth[k]+fines.dirt.delta[k]:0);
   lo=Math.min(lo,k);hi=Math.max(hi,k+1);
   const lane=lanes[owners[k]];lane.peakRutM=Math.max(lane.peakRutM,sink[k]-loose[k]);
   changed=true;stats.peakRutM=Math.max(stats.peakRutM,sink[k]-loose[k]);
   stats.peakBermM=Math.max(stats.peakBermM,loose[k]-sink[k])
 }
 function press(x,y,normalN,dt,speed,index,heading=-Math.PI/2,contacts=wheels){
   if(!(normalN>0&&dt>0&&Number.isFinite(x+y+normalN+speed+dt+heading))||!contacts[index])return;
   const wheel=contacts[index];
   if(wheel.seen)wheel.s+=Math.sign(speed)*Math.min(.5,Math.hypot(x-wheel.x,y-wheel.y));
   wheel.x=x;wheel.y=y;wheel.heading=heading;wheel.load=normalN;wheel.seen=true;
   if(y>.38||y< -6.84)return;
   const lane=nearest(x);
   if(Math.abs(x-centers[lane])>2.17)return;
   const c=Math.cos(heading),s=Math.sin(heading),width=index<2?.191:.284;
   const u=100+x/CELL,v=100+y/CELL,ix=Math.round(u),iy=Math.round(v);
   let count=0,n=0,sum=0,room=0;
   // Discrete elliptical stress bulb. Normalization integrates to the wheel
   // force even across a cell boundary. Rigid apron reactions are not rutted.
   for(let j=iy-5;j<=iy+5;j++){
     const dy=(j-v)*CELL;
     for(let i=ix-5;i<=ix+5;i++){
       const dx=(i-u)*CELL,a=(dx*c+dy*s)/.264;
       if(Math.abs(a)>=1)continue;
       const b=Math.abs(dy*c-dx*s),r=1-a*a-(b/width)**2,k=j*N+i;
       if(r>0){
         const w=r*r;sum+=w;if(!mask[k]||owners[k]!==lane)continue;
         ids[count]=k;weights[count++]=w
       }else if(b>width&&b<width+.30&&mask[k]&&owners[k]===lane){
         const w=(1-((b-width-.15)/.15)**2)*(1-a*a);
         const space=Math.max(0,limit*mask[k]-loose[k])*w;
         shoulders[n]=k;capacityLeft[n++]=space;room+=space
       }
     }
   }
   if(!count||room<1e-12)return;
   const dtEff=Math.min(.05,dt)*(.08+.92*clamp(Math.abs(speed)/.36));
   const peak=normalN*.001/(sum*AREA);
   let move=0,crush=0,work=0;
   for(let q=0;q<count;q++){
     const k=ids[q],stress=peak*weights[q],cap=capacity*mask[k],f=sink[k]/cap;
     const yieldKPa=(64-40*wetness)*(1+3.1*f*f);
     const excess=Math.max(0,stress-yieldKPa);
     const rate=Math.min(12,(.0064+.008*wetness)*excess);
     const plastic=Math.max(0,cap-sink[k])*(-Math.expm1(-rate*dtEff));
     const swept=loose[k]*(-Math.expm1(-Math.min(22,.023*stress)*dtEff));
     dig[q]=plastic;sweep[q]=swept;
     move+=sideFraction*plastic+swept;crush+=plastic;work+=stress*1000*(plastic+swept)*AREA;
     stats.peakKPa=Math.max(stats.peakKPa,stress)
   }
   stats.presses++;
   if(move<1e-12)return;
   // Saturated shoulders limit the deformation itself. Never discard material
   // at brush edges, on the hardstand or when the same wheel crosses a berm.
   const fraction=Math.min(1,room/move),push=move*fraction/room;
   for(let q=0;q<count;q++){
     const k=ids[q];sink[k]+=dig[q]*fraction;loose[k]-=sweep[q]*fraction;
     stats.peakCompaction=Math.max(stats.peakCompaction,clamp(sink[k]/(mask[k]*capacity)));change(k)
   }
   for(let q=0;q<n;q++){const k=shoulders[q];loose[k]+=capacityLeft[q]*push;change(k)}
   stats.patches++;stats.workJ+=work*fraction;
   lanes[lane].voidLossM3+=crush*fraction*(1-sideFraction)*AREA;
   stats.displacedM3+=move*fraction*AREA;stats.voidLossM3+=crush*fraction*(1-sideFraction)*AREA;
   revision++
 }
 // A working moldboard skims loose berms. Each half of the blade can
 // sweep soil sideways only into depressions within its own contact strip.
 // The road crown is the target. Neither compaction nor base soil is reset.
 // Distances are measured at the blade centre, yaw is forward from world +X.
 const bladeIds=new Int32Array(512),flux=new Float64Array(512);
 const supply=new Float64Array(2),demand=new Float64Array(2);
 function grade(x,y,yaw,travelM,widthM=3.7,cutM=.13){
   if(!(travelM>0&&travelM<=28&&cutM>0&&widthM>0&&widthM<=8&&Number.isFinite(x+y+yaw+travelM+widthM+cutM)))return 0;
   fines?.grade(x,y,yaw,travelM,widthM,cutM);
   const c=Math.cos(yaw),s=Math.sin(yaw),half=widthM*.5;
   // Integrate along the measured sweep. A standing or raised blade moves
   // no material. The kernel has a fixed 36 cm fore/aft contact length.
   const n=Math.ceil(travelM/(CELL*.45)),ds=travelM/n,contact=.18;
   const rx=Math.abs(s)*half+Math.abs(c)*contact,ry=Math.abs(c)*half+Math.abs(s)*contact;
   let moved=0;
   for(let i=0;i<n;i++){
     const back=travelM-(i+.5)*ds,cx=x-c*back,cy=y-s*back;
     const lane=nearest(cx);
     const xa=Math.max(0,Math.ceil(100+(cx-rx)/CELL)),xb=Math.min(N-1,Math.floor(100+(cx+rx)/CELL));
     const ya=Math.max(0,Math.ceil(100+(cy-ry)/CELL)),yb=Math.min(N-1,Math.floor(100+(cy+ry)/CELL));
     supply.fill(0);demand.fill(0);
     let count=0;
     for(let j=ya;j<=yb;j++)for(let a=xa;a<=xb;a++){
       const k=j*N+a;
       if(!mask[k]||owners[k]!==lane)continue;
       const dx=(a-100)*CELL-cx,dy=(j-100)*CELL-cy,along=dx*c+dy*s,across=dy*c-dx*s;
       if(Math.abs(along)>=contact||Math.abs(across)>=half)continue;
       const height=loose[k]-sink[k],wing=across<0?0:1;
       if(Math.abs(height)<1e-12)continue;
       const taper=Math.min(1,(half-Math.abs(across))/CELL)*(1-Math.abs(along)/contact);
       const blend=-Math.expm1(-3.8*ds*taper/contact);
       // First integrate the local cut and fill capacities. Then scale the
       // larger one to the finite available volume before changing any cell.
       const d=blend*Math.min(cutM,Math.abs(height));
       if(height>0)supply[wing]+=d;else demand[wing]+=d;
       bladeIds[count]=2*k+wing;flux[count++]=height>0?-d:d
     }
     for(let wing=0;wing<2;wing++){
       const take=Math.min(supply[wing],demand[wing]);
       moved+=take*AREA;lanes[lane].gradedM3+=take*AREA;
       supply[wing]=take?take/supply[wing]:0;
       demand[wing]=take?take/demand[wing]:0
     }
     for(let j=0;j<count;j++){
       const code=bladeIds[j],k=code>>1,wing=code&1;
       const dh=flux[j]*(flux[j]<0?supply[wing]:demand[wing]);
       if(!dh)continue;
       loose[k]+=dh;change(k)
     }
   }
   stats.bladeTravelM+=travelM;
   if(moved>0){
     const mark=bladeMarks.data,at=(bladeMarks.count++%bladeMarks.capacity)*bladeMarks.stride;
     mark[at]=x;mark[at+1]=y;mark[at+2]=yaw;mark[at+3]=travelM;mark[at+4]=widthM;
     stats.gradedM3+=moved;
     // Effective specific cutting resistance for loose aggregate, J per m³.
     stats.bladeWorkJ+=moved*(44000+32000*wetness);
     revision++
   }
   return moved
 }
 function compaction(x,y){
   const k=Math.round(x/CELL+100)+N*Math.round(y/CELL+100);
   return mask[k]?clamp(sink[k]/(mask[k]*capacity)):0
 }
 function sample(x,y){return meshHeightAt(soil,x,y,offsets)}
 // Survey only the serviced reach, including uncut cells in the mean.
 // cutM3 is the present deficit below the crown. compactedM3 separately
 // records the irreversible substrate strain that a grader cannot undo.
 function section(x=center,ymin=-Infinity,ymax=Infinity){
   const lane=lanes[nearest(x)];
   let maxRutM=0,depth=0,compacted=0,count=0;
   for(let i=0;i<lane.cells.length;i++){
     const k=lane.cells[i],y=(Math.floor(k/N)-100)*CELL;
     if(y<ymin-1e-9||y>ymax+1e-9)continue;
     const d=Math.max(0,sink[k]-loose[k]);
     maxRutM=Math.max(maxRutM,d);depth+=d;compacted+=sink[k];count++
   }
   return {maxRutM,meanRutM:count?depth/count:0,cutM3:depth*AREA,compactedM3:compacted*AREA,areaM2:count*AREA}
 }
 function laneAudit(x=center){
   const lane=lanes[nearest(x)];
   let cut=0,berm=0,currentRutM=0;
   for(const k of lane.cells){
     cut+=sink[k];berm+=loose[k];currentRutM=Math.max(currentRutM,sink[k]-loose[k])
   }
   return {center:lane.x,currentRutM,peakRutM:lane.peakRutM,gradedM3:lane.gradedM3,
     cutM3:cut*AREA,bermM3:berm*AREA,voidLossM3:lane.voidLossM3,balanceM3:(cut-berm)*AREA-lane.voidLossM3}
 }
 function audit(){
   let cut=0,berm=0,volume=0;
   for(const k of cells){cut+=sink[k];berm+=loose[k];volume+=offsets[k]-relief[k]-(fines?fines.depth[k]+fines.dirt.delta[k]:0)}
   return {cutM3:cut*AREA,bermM3:berm*AREA,voidLossM3:stats.voidLossM3,
     gradedM3:stats.gradedM3,currentRutM:stats.maxRutM,peakRutM:stats.peakRutM,
     balanceM3:(cut-berm)*AREA-stats.voidLossM3,gridResidualM3:volume*AREA+stats.voidLossM3}
 }
 // Compose only the dirty rows into the renderer's view. No feedback into
 // the WebAssembly soil mass arrays and no geometry rebuild for tyre tracks.
 function compose(base,out,all=false){
   const a=all?0:lo,b=all?L:hi;
   if(a>=b)return null;
   if(all){
     out.set(base);for(const k of cells)out[k]+=offsets[k];
     if(fines){
       for(const k of fines.live)if(!mask[k])out[k]=base[k]+offsets[k];
       for(const k of fines.dirt.live)if(!mask[k])out[k]=base[k]+offsets[k]
     }
   }
   else for(let k=a;k<b;k++)out[k]=base[k]+offsets[k];
   lo=L;hi=0;return [a,b-a]
 }
 // Each axle set integrates its own signed rolling distance and contact
 // history. All views refer to the same constitutive state and revision.
 function vehicle(id){
   if(id==='A')return road;
   if(!vehicles.has(id)){
     const contacts=makeWheels();
     stations.set(id,contacts);
     const v=Object.create(road);
     v.wheels=contacts;
     v.press=(x,y,f,dt,speed,i,a)=>press(x,y,f,dt,speed,i,a,contacts);
     vehicles.set(id,v)
   }
   return vehicles.get(id)
 }
 // Geometry-only route tests may omit the workface. The complete haul yard
 // always starts with a separate, measured-in-kg crushed masonry inventory.
 if(options.fines??(plan.haul&&plan.excavator&&!plan.perimeter)){
   fines=granular19({earthOnly:!!options.earthOnly,seed:plan.seed??1729,soil,offsets,wetness:()=>wetness,sample,
     write(k,h){offsets[k]=relief[k]+loose[k]-sink[k]+h;lo=Math.min(lo,k);hi=Math.max(hi,k+1)},
     signal(){revision++}})
 }
 const road={fines,get wetness(){return wetness},setWetness,center,centers,section,laneAudit,bladeMarks,stats,sample,press,compaction,reset,audit,compose,wheels,offsets,relief,grade,vehicle,stations,
   get revision(){return revision},get epoch(){return epoch}};
 return road
}
