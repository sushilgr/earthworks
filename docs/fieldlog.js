// All samples use the simulation clock. Labels are built at export so each
// prediction window is strictly later than the corresponding observation.
import {estimator} from './wear.js';
const round=v=>Math.round(v*1e5)/1e5;
const arr=a=>Array.from(a,round);
export const schema='earthworks.haul.v1';
export function capture(t,time,cycle=0){
  const r=t.road;
  return {
    time_s:round(time),cycle,phase:t.phase,
    obs:{x_m:round(t.x),y_m:round(t.y),yaw_rad:round(t.yaw),signedSpeed_mps:round(t.speed),bed_rad:round(t.tilt),
         payload_kg:round(t.payload),verticalAccel_mps2:round(t.accelZ),pitch_rad:round(t.pitch),roll_rad:round(t.bodyRoll),
         compression_m:arr(t.wheelTravel)},
    truth:{normal_N:arr(t.wheelLoads),surface_m:arr(t.wheelGround),maxRut_mm:round(r.stats.maxRutM*1000),work_J:round(r.stats.workJ),
      compaction:arr(r.wheels.map(w=>r.compaction(w.x,w.y))),tipInterlock:t.tipUnsafe,completedTrips:t.trips}
  }
}
export function label(rows){
  return rows.map((p,i)=>{
    let peak=0,maxRut=p.truth.maxRut_mm,minLoad=Infinity,until=-1;
    for(let j=i+1;j<rows.length;j++){
      const b=rows[j],dt=b.time_s-p.time_s;
      if(dt>1.05)break;
      peak=Math.max(peak,Math.abs(b.obs.verticalAccel_mps2));
      maxRut=Math.max(maxRut,b.truth.maxRut_mm);
      minLoad=Math.min(minLoad,...b.truth.normal_N);
      if(dt>=.99999){until=j;break}
    }
    return {...p,future1s:until<0?null:{peakAbsVerticalAccel_mps2:peak,additionalMaxRut_mm:round(maxRut-p.truth.maxRut_mm),minWheelLoad_N:minLoad}}
  })
}
export const axes='World metres, +Z up. Radians. FL FR ML MR RL RR. Positive pitch lifts nose, positive roll lifts left. Chassis vertical acceleration excludes gravity.';
export function makeLog(){
  let next=0,rows=[],drops=0,reader=estimator();
  return {
    get predictions(){return reader.returns},get length(){return rows.length},reset(){reader=estimator();next=0;rows=[];drops=0},
    tick(yard){
      if(!yard.truck.enabled||yard.clock<next)return;
      next=24*(1+Math.floor(yard.clock/24));
      const p=capture(yard.truck,yard.clock/240,yard.cycle?.attempt||0),g=yard.cargo.stats;
      p.truth.inBed_kg=round(g.payloadKg);p.truth.inBunker_kg=round(g.storedKg);
      if(yard.fleet?.enabled){
        const b=yard.truck2,g=yard.grader;
        p.eastTruck=capture(b,p.time_s,b.trips+1);p.truth.inBunker_kg=round(yard.cargo.stats.westKg);
        p.truth.inEastBay_kg=round(yard.cargo.stats.eastKg);p.truth.inBed_kg=round(yard.truck.carried);
        p.grader={phase:g.phase,y_m:round(g.y),bladeLift_m:round(g.bladeLift),speed_mps:round(g.speed),moved_m3:round(g.bladeM3)};
        p.reservation=yard.fleet.active;
        p.weather=yard.weather?.state();p.route=yard.fleet.nav?.status;p.obstacles=yard.fleet.nav?.obstacles.map(o=>[o.x,o.y,o.r]);
        const n=yard.fleet.nav;
        p.driving={mode:n.driver?.mode,perimeter:yard.plan.perimeter,closure:n.closure,units:{}};
        for(const unit of ['A','B']){
          const truck=unit==='A'?yard.truck:b,lane=n.routes?.[unit];
          p.driving.units[unit]={route:lane?.status,goal:lane?.goal,remaining:lane?.remaining,stopped:lane?.stopped,scanStop:lane?.sensorStop,
            challenge:lane?.challengeState,steer:round(truck.steer),targetSpeed:round(truck.routeSpeed16??0),
            targetSteer:round(truck.routeSteer16??0),policy:{...n.driver?.last?.[unit.toLowerCase()]}};
        }
        p.eastPose=[b.x,b.y,b.yaw];p.gradingDecision=yard.fleet.policy.last?.action
      }
      p.truth.bucketMasonry_kg=round(yard.rubble.stats.bucketKg);
      const q=reader.returns.at(-1);reader.observe(p.phase,p.obs);
      const z=reader.returns.at(-1);if(z!==q){z.time_s=p.time_s;z.trueMM=p.truth.maxRut_mm}
      rows.push(p);if(rows.length>6000){rows.splice(0,600);drops+=600}
    },
    export(yard){
      const {seed,moisture,district,lot}=yard.plan;
      return {schema,rubble19:yard.truck.road?.fines?.audit?.(),traction19:[yard.truck.tractionReport?.(),yard.truck2?.tractionReport?.()],calibration:{scan:yard.plan.scan,detector:yard.plan.detector,launch:yard.plan.launch,look:yard.plan.look,dynamics:[yard.truck.dynamicsReport(),yard.truck2?.dynamicsReport()]},water:yard.runoff?.audit(),weather:yard.weather?.events,policy:yard.fleet.policy?.report?.(),fleet:yard.fleet?.enabled?yard.fleet.report():undefined,source:'Live WebGPU shift',seed,moisture,district,lot,axes,nominalHz:10,droppedLeadingRows:drops,
        estimates:reader.returns.map(x=>({...x})),clock_s:yard.clock/240,materialAudit:yard.truck.road.audit(),fragments:yard.cargo.landings.map(v=>({...v})),samples:label(rows)}
    }
  }
}