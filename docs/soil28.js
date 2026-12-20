// Two hands on the same patch of ground. Only control inputs cross the
// physics boundary. Camera, chapter titles and measures read solved states.
import {lens34} from './strike28.js';
export const plan28=Object.freeze({
 seed:1729,terrain:0,relief:100,clearance:0,fleet:0,haul:0,district:1,lot:1,
 look:'dappled',bloom:29
});
const finish=22*240,bladeAt=12.7*240,backAt=19.9*240;
const shots=[
 [0,'reach','Reach across the ridge'],
 [2.30,'cut','Draw soil over the teeth'],
 [5.45,'lift','Carry the load'],
 [9.30,'pour','Tip the bucket'],
 [11.50,'settle','Watch the soil settle'],
 [13.22,'push','Pick up the loose fill'],
 [15.55,'wedge','Roll soil up the blade'],
 [17.55,'corner','Soil spills around the blade'],
 [19.65,'grade','Lift the blade and reverse']
];
const pose=(eye,aim,fov)=>({eye,aim,fov});
const smooth=v=>v*v*(3-2*v);
const fmt=kg=>Math.round(kg).toLocaleString('en-US')+' kg';
const round=v=>+v.toFixed(4);
export const bladeStart39=Math.ceil(shots[5][0]*60)*4;
export function soil28(y){
 const {earth}=y,e=earth.excavator,d=earth.dozer;
 const base=earth.heights.slice(),step=earth.cell;
 let wedgeKg=0,bladeN=0,mpm=0,peakError=0;
 if(y.active!==0)y.select(0);
 function sample(){
   wedgeKg=Math.max(wedgeKg,d.wedgeKg);
   bladeN=Math.max(bladeN,Math.abs(d.forceN));
   mpm=Math.max(mpm,e.mpmCount);peakError=Math.max(peakError,Math.abs(e.massErrorKg))
 }
 function command(){
   const k=y.clock;
   if(k>=finish)return {holdCycle:true};
   sample();
   const machine=k<bladeAt?0:1;
   if(y.active!==machine)y.select(machine);
   // Native guided cut, curl and transfer. Once empty, move the bucket
   // up and out of the push lane before admitting the second crawler.
   if(k<11.95*240)return {auto:true};
   if(k<bladeAt)return {boom:.70,stick:.1,curl:.31,slew:-.64};
   if(k<backAt)return {auto:true};
   return {throttle:k<21.45*240?-.95:0,lift:k<20.85*240?1:0}
 }
 // Seek by solving the same control stream, including every excavator
 // contact. Never synthesize starting material or transplant a height map.
 async function toBlade(progress){
   const previous=earth.preparingBlade;
   earth.preparingBlade=true;
   // Keep a progress paint pending without holding the solve for a slow
   // compositor. Work is still broken up frequently for controls and layout.
   let ticket=0;
   function paint(){
     progress?.(y.clock/bladeStart39);
     ticket=requestAnimationFrame(paint)
   }
   if(progress&&typeof requestAnimationFrame==='function')ticket=requestAnimationFrame(paint);
   try{
     let since=performance.now(),batch=since;
     while(y.clock<bladeStart39){
       await y.tick(4,command(),false);
       if(performance.now()-since>=5){
         // Keep the cut short, but break the high-priority task chain
         // at a paint opportunity at least once per work slice.
         if(performance.now()-batch>=22||!globalThis.scheduler?.yield){
           await new Promise(done=>setTimeout(done,0));batch=performance.now()
         }else await globalThis.scheduler.yield();
         since=performance.now()
       }
     }
   }finally{
     if(ticket)cancelAnimationFrame(ticket);
     earth.preparingBlade=previous
   }
 }
 function index(){
   let i=shots.length-1;
   while(i>0&&y.clock<shots[i][0]*240)i--;
   return i
 }
 function camera(){
   const i=index(),inTime=shots[i][0],outTime=shots[i+1]?.[0]??22;
   const u=smooth(Math.min(1,Math.max(0,(y.clock/240-inTime)/(outTime-inTime))));
   const [x,a,z]=e.tip, [b,l,h]=d.tip;
   switch(i){
     case 0:return pose([4.6-1.7*u,-16.85+1.45*u,5.55-1.2*u],[-3.11+.71*u,-7.24,2.68-.21*u],.356);
     case 1:{
       // Lead into the cut looking into the shell, then let the curl
       // carry the loaded bucket upwards across the shot.
       const v=(y.clock/4-220)/100;
       return pose([-.74-1.54*v,-10.18+.08*v,2.60+.57*v],[x-.018+.31*u,a-.23,z+.50-.14*v],.289)
     }
     case 2:return pose([4.42-.70*u,-10.50+5.7*u,3.91+1.71*u],[-3.45+.40*(x+1),-7.3+.60*(a+7.3),2.76],.363);
     case 3:{
       const v=(y.clock/4-636)/102;
       return pose([-2.20+.48*v,-5.41+.52*v,2.63+.22*v],[x-.09,a-.05,z+.08-.54*v],.345)
     }
     case 4:return pose([-1.18-.25*u,1.7+.11*u,1.42+.24*u],[-3.18+.33*u,-.67+.4*u,.80-.10*u],.309);
     case 5:return pose([3.75-1.68*u,-5.35-.77*u,3.35+.78*u],[b-1.73,l,1.51],.349);
     case 6:return pose([b+1.46+.13*u,l-4.12-.29*u,3.14+.47*u],[b+.18,l-.66,1.27+h*.56],.314);
     case 7:return pose([b+1.17+.71*u,l-4.65+.18*u,2.20+.45*u],[b+.20,l-1.46,1.12+.22*u],.321);
     default:return pose([1.56-1.41*u,-6.79-1.19*u,2.88+1.73*u],[1.23-.12*u,-1.8,1.16-.09*u],.39+.045*u)
   }
 }
 function detail(){
   const k=y.clock;
   // Keep the measurement tied to the shot. The blade starts moving
   // just before the camera leaves the last grains on the landing pile.
   if(k<shots[3][0]*240)return 'Excavator   /   '+fmt(e.bucketKg)+' in the bucket';
   if(k<shots[4][0]*240)return fmt(e.bucketKg)+' in bucket   /   '+fmt(e.airKg)+' falling';
   if(k<shots[5][0]*240)return fmt(e.airKg)+' falling   /   '+fmt(e.placedKg)+' placed';
   if(k>=shots[6][0]*240&&k<shots[8][0]*240&&earth.blade39?.[0]>1)
     return fmt(earth.blade39[0])+' rolling   /   '+(Math.abs(d.forceN)/1000).toFixed(1)+' kN at the blade';
   if(k<backAt)return 'Bulldozer   /   '+(Math.abs(d.forceN)/1000).toFixed(1)+' kN at the blade';
   return 'Bulldozer   /   '+(bladeN/1000).toFixed(1)+' kN peak resistance'
 }
 function report(){
   sample();
   // Integrate positive and negative changes independently. A grain can
   // touch a tool many times, so gross blade throughput would overcount.
   let cut=0,fill=0,down=0,up=0;
   for(let i=0;i<base.length;i++){
     const dz=earth.heights[i]-base[i];
     if(dz<0){cut-=dz;down=Math.max(down,-dz)}else{fill+=dz;up=Math.max(up,dz)}
   }
   return {seconds:round(y.clock/240),backend:e.backend,editKg:earth.editKg,peakLoadKg:round(e.peakLoad),placedKg:round(e.placedKg),
     cutVolumeM3:round(cut*step*step),fillVolumeM3:round(fill*step*step),maxDepthM:round(down),maxRiseM:round(up),
     wedgePeakKg:round(wedgeKg),bladePeakKN:round(bladeN/1000),peakParticles:mpm,peakMassErrorKg:round(peakError),
     gpuPasses:e.gpuPasses,gpuFallbacks:e.gpuFallbacks,shot:shots[index()][1],done:y.clock>=finish}
 }
 return {command,toBlade,pose:()=>[1,2,3,4,6,7].includes(index())?lens34(camera(),index()===1?.086:index()===4?.065:.158):camera(),report,crew:false,get done(){return y.clock>=finish},
  get shot(){return shots[index()][1]},get title(){return shots[index()][2]},get detail(){return detail()}}
}
