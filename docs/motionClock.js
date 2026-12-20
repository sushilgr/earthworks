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

// A missed refresh can leave a spare display slot on fast panels. One
// short callback permits a single recovery. After a run of short callbacks,
// allow adjacent late slots to catch up one pose at a time. A modest
// delay gets two display periods. A gap of up to four full poses can
// recover for at most 67 ms before the normal catch-up path takes over.
// A guided camera can tolerate more lag than player input. Allow at
// most one capped clock grant and two ordinary callbacks for recovery,
// and only on a recently proven fast display. This never extends an active deadline.
// Taking control, a pause or a sustained refresh drop ends this path.
export function recoverySlot35(){
 let fastUntil=0,lastFast=-Infinity,repayBy=0,quick=0,deferred=false,grace=0,cinematic=false;
 return function batch(now,dt,ticks,fixed,guided=false){
   if(dt<=0){lastFast=-Infinity;fastUntil=repayBy=quick=grace=0;deferred=cinematic=false}
   else if(dt<11.45){
     fastUntil=now+260;
     if(++quick>=3)lastFast=now;
   }else quick=0;
   if(cinematic&&!guided){cinematic=deferred=false;grace=0;lastFast=-Infinity}
   const unit=fixed?4:1;
   const n=Math.min(12,Math.floor((ticks+.00001)/unit)*unit);
   if(n<=0)return 0;
   if(fixed&&n>=8&&now<fastUntil){
     if(!deferred){
       // 24 ticks from the clock cap, plus one carried half-frame.
       cinematic=guided&&ticks<=26.00001&&now-lastFast<100+1000/60;
       const spare=cinematic||now-lastFast<90&&ticks<=18.00001;
       if(cinematic||ticks<9.99999||spare&&(n===8||dt>=20)){
         deferred=true;
         grace=cinematic?2:spare&&dt>=20?1:0;
         repayBy=now+(cinematic?100+2000/60:!spare?0:n===8?1000/30:1000/15);
         return 4
       }
     }else if(now<repayBy&&ticks<=(cinematic?26:18)+.00001){
       // A callback at 75 Hz or faster still pays back time relative
       // to 60 Hz. It need not consume a guided tour's slow-slot budget.
       if(quick>0||cinematic&&dt<=1000/75)return 4;
       if(grace&&dt<(cinematic?1000/30:18.5)){grace--;return 4}
     }
   }
   if(cinematic&&n>=8)lastFast=-Infinity;
   deferred=cinematic=false;
   return n
 }
}
