// Estimates from the vehicle alone feed this policy. The rut field is
// reserved for the independent before/after audit. A missing estimate can
// neither trigger a dispatch nor clear an outstanding request.
//
// Fit on Phase 14 HaulLab's 90 training routes. First growth is the mean
// pass 2 minus pass 1 depth. Subsequent growth is the through-origin least
// squares slope of (pass 3 - pass 2) on (pass 2 - pass 1). No test roads
// enter this calibration. This simple prior covers consecutive passes on
// the same strip, not a certified speed or road closure limit.
const INITIAL_MM=17.79871255555556, DECAY=.3488938858721575;
const round=x=>Math.round(x*100)/100;
export function createMaintenance({thresholdMM=94}={}){
 if(!(thresholdMM>0&&Number.isFinite(thresholdMM)))throw RangeError('Positive finite maintenance threshold required');
 let lastMM=null,forecastMM=null,requested=false,completed=0;
 const history=[],recent=new Map();
 function record(row){history.push(row);if(history.length>256)history.shift();return row}
 function observe(q,truck='A'){
   if(!Number.isFinite(q?.mm))return null;
   const {pass,time_s,extrapolated=false}=q;
   const prev=recent.get(truck);
   if(prev&&(prev===q||(Number.isFinite(time_s)&&time_s<=prev.time_s)||
       (!Number.isFinite(time_s)&&Number.isFinite(pass)&&pass<=prev.pass)))return null;
   recent.set(truck,q);
   const mm=Math.max(0,q.mm);
   const growth=lastMM===null?INITIAL_MM:DECAY*Math.max(0,mm-lastMM);
   forecastMM=round(mm+growth);
   const trigger=!requested&&forecastMM>=thresholdMM;
   if(trigger)requested=true;
   lastMM=mm;
   return record({kind:'forecast',truck,pass,time_s,estimateMM:round(mm),growthMM:round(growth),forecastMM,thresholdMM,
     extrapolated:Boolean(extrapolated||completed),trigger,requested})
 }
 function finish(time_s){
   if(!requested)return null;
   requested=false;completed++;
   // Trends cannot bridge a resurfacing event. Learn again from the next
   // instrumented return rather than supplying the true residual depth.
   lastMM=forecastMM=null;
   return record({kind:'service',time_s,completed})
 }
 function reset(){recent.clear();history.length=0;completed=0;requested=false;lastMM=forecastMM=null}
 return {observe,finish,reset,history,thresholdMM,get requested(){return requested},get forecastMM(){return forecastMM},
   get estimateMM(){return lastMM},get completed(){return completed}}
}
