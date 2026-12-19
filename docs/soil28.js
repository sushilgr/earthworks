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
 [2.30,'cut','Watch the soil break around the teeth'],
 [5.45,'lift','Carry the load'],
 [9.30,'pour','Spill the load ahead of the blade'],
 [12.70,'push','Pick up the loose fill'],
 [15.55,'wedge','Push through the ridge'],
 [19.65,'grade','Lift the blade and reverse']
];
const pose=(eye,aim,fov)=>({eye,aim,fov});
const smooth=v=>v*v*(3-2*v);
const fmt=kg=>Math.round(kg).toLocaleString('en-US')+' kg';
const round=v=>+v.toFixed(4);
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
     case 1:return pose([.43-2.22*u,-11.16+.75*u,2.68+.06*u],[.39+.64*x,a-.23,1.35+.38*(z-.9)],.295);
     case 2:return pose([4.42-.70*u,-10.50+5.7*u,3.91+1.71*u],[-3.45+.40*(x+1),-7.3+.60*(a+7.3),2.76],.363);
     case 3:return pose([-1.79+.41*u,-6.92+.58*u,2.71+.32*u],[-3.37+.68*(x+3.3),-1.24+.55*(a+1.4),2.02+.82*(z-2.2)],.413);
     case 4:return pose([3.75-1.68*u,-5.35-.77*u,3.35+.78*u],[b-1.73,l,1.51],.349);
     case 5:return pose([b+2.20-.31*u,l-4.56+.87*u,2.5+.88*u],[b-.13,l-.61,1.37+h*.57],.285);
     default:return pose([4.18+1.76*u,-7.56-1.12*u,7.13+4.91*u],[-.85-.27*u,-1.42-1.69*u,.70],.407)
   }
 }
 function detail(){
   const k=y.clock;
   if(k<9.3*240)return 'Excavator   /   '+fmt(e.bucketKg)+' in the bucket';
   if(k<bladeAt)return 'Excavator   /   '+fmt(e.placedKg)+' placed';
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
 return {command,pose:()=>[1,2,3,5].includes(index())?lens34(camera(),index()===1?.31:.184):camera(),report,crew:false,get done(){return y.clock>=finish},
  get shot(){return shots[index()][1]},get title(){return shots[index()][2]},get detail(){return detail()}}
}
