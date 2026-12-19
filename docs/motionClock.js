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

// A single delayed refresh on a fast panel can leave a spare display
// slot. Show the intermediate pose if one more step can repay the debt.
// Never postpone twice in succession or assume a 30/60 Hz display can.
export function recoverySlot35(){
 let fastUntil=0,deferred=false;
 return function batch(now,dt,ticks,fixed){
   if(dt<=0){fastUntil=0;deferred=false}
   else if(dt<11.45)fastUntil=now+260;
   const unit=fixed?4:1;
   const n=Math.min(12,Math.floor((ticks+.00001)/unit)*unit);
   if(n<=0)return 0;
   if(fixed&&n===8&&ticks<9.99999&&now<fastUntil&&!deferred){
     deferred=true;
     return 4
   }
   deferred=false;
   return n
 }
}
