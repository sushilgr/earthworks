// Full-service transfer model. Refit and check against both FMCSA campaigns
// with node Tests/dynamics18.js. These are effective straight-line parameters,
// not a pressure transducer trace, a driver reaction time or a tipper road test.
export const BRAKE18 = Object.freeze({
  source:'FMCSA-PSV-16-009, Tables 14–15', peakMps2:5.511359355307772,
  riseS:.255036060766513, tareKg:12800, referenceGrossKg:25000,
  geometry:'UD Quester CWE64R 6×4 rigid tipper, sheet 2 (dimension check only)'
});
const bounds={brakeScale:[.5,1.5],delayScale:[0,2],tractionScale:[.5,1.5],steerScale:[.5,1.5]};
export function createDynamics18(){
  return {accelerationProfile:'yard',brakeScale:1,delayScale:1,tractionScale:1,steerScale:1,
    pressure:0,hard:false,applications:0,requestedMps2:0,actualMps2:0};
}
export function configure18(d,values={}){
  for(const [key,v] of Object.entries(values)){
    if(key==='accelerationProfile'&&(v==='field'||v==='yard'))continue;
    if(!Object.hasOwn(bounds,key))throw new RangeError('Unknown truck sensitivity '+key);
    const [lo,hi]=bounds[key];
    if(!Number.isFinite(v)||v<lo||v>hi)throw new RangeError(key+' outside ['+lo+', '+hi+']');
  }
  Object.assign(d,values)
}
export function report18(t){
  const d=t.dynamics18;
  return {...d,model:'full-service-ramp-18',source:BRAKE18.source,
    grossKg:BRAKE18.tareKg+t.payload,referenceGrossKg:BRAKE18.referenceGrossKg,
    maxDecelMps2:BRAKE18.peakMps2*d.brakeScale,riseS:BRAKE18.riseS*d.delayScale,
    gripMps2:t.road?t.brakeGrip:null}
}
// Integrate the linear pressure rise over each substep, including the final
// partial ramp. Ordinary speed regulation meters the smaller service demand
// directly. A hard stop already under service braking keeps its precharge.
export function brakeDemand18(d,hard,service,dt,moving){
  if(!hard){
    d.hard=false;
    d.pressure=moving?service/BRAKE18.peakMps2:0;
    return service*d.brakeScale
  }
  if(!d.hard&&moving)d.applications++;
  d.hard=true;
  const p=d.pressure,rise=BRAKE18.riseS*d.delayScale;
  const end=rise?Math.min(1,p+dt/rise):1;
  const fraction=Math.min(1,(1-p)*rise/dt);
  const average=1-fraction*(1-(p+end)*.5);
  d.pressure=end;
  return BRAKE18.peakMps2*d.brakeScale*average
}

// Mehar et al. (2013), eqs. 3–5, v in km/h. Forward acceleration only.
// Between the measured load classes interpolate acceleration, not engine
// torque. No drive force gain for overloading beyond the tipper proxy GVW.
export function fieldAccel18(speedMps,kg){
  const v=Math.abs(speedMps)*3.6;
  const q=2*kg/(BRAKE18.referenceGrossKg-BRAKE18.tareKg);
  const e=Math.exp(-.03*v),half=1.65*Math.exp(-.04*v);
  if(q<=1)return (1-q)*2.19*e+q*half;
  if(q<=2)return (2-q)*half+(q-1)*.98*e;
  return .98*e*BRAKE18.referenceGrossKg/(BRAKE18.tareKg+kg)
}
