// Use the 120 Hz half-step as a display clock for fixed 60 Hz motion.
// A noisy timestamp must not repeatedly move an update across a refresh
// boundary. Carry the time difference forward and repay it when drift
// approaches a full refresh. At variable refresh rates the error remains
// bounded to 7.5 ms. Physics still advances in four 240 Hz substeps.
export function motionClock(){
 let debt=0;
 return function elapsed(dt,fixed){
   if(dt<=0){debt=0;return 0}
   const ticks=Math.min(100,dt)*.24;
   if(!fixed){const v=ticks+debt;debt=0;return v}
   let grant=2*Math.round(ticks*.5);
   debt+=ticks-grant;
   if(Math.abs(debt)>=1.8){
     const pay=2*Math.round(debt*.5);
     grant+=pay;
     debt-=pay
   }
   return grant
 }
}
