// Two-return, fitted action values for closing the southern haul road.
// Ground truth is a training label, never a controller input.
import {createMaintenance} from './maintenance15.js';
import {weights} from './policy16weights.js';
export const contract=Object.freeze({serviceS:17,overSPerMM:3,k:9,discount:1});
const round=x=>Math.round(x*1000)/1000;
const percent=x=>Math.min(100,Math.max(0,Number.isFinite(+x)?+x:36));
const validMode=x=>x==='fixed'?'fixed':'learned';
export const loss=(postMM,service,thresholdMM)=>contract.serviceS*Number(service)+contract.overSPerMM*Math.max(0,postMM-thresholdMM);

// One prototype represents a state and both physically rolled-out actions.
// For the first trip include the best continuation on each separate branch.
// Rows [wet%, estimate mm, payload kg, waitDepth, gradeDepth, ww, wg, gw, gg].
// Terminal rows stop at gradeDepth. No labels or world geometry from the live
// episode are passed to this estimator.
export function actionValues(state,model=weights){
 const {moisture,estimateMM,payloadKg,thresholdMM,pass,serviced}=state;
 const table=model[pass<=1?'first':serviced?'treated':'untreated'];
 if(!table?.length)throw new Error('Missing policy training set');
 const k=Math.min(table.length,contract.k),nearest=[];
 for(const row of table){
   const d=((moisture-row[0])/4)**2+((estimateMM-row[1])/9)**2+((payloadKg-row[2])/850)**2;
   if(nearest.length===k&&d>=nearest[k-1].d)continue;
   let i=nearest.length;
   while(i>0&&d<nearest[i-1].d)i--;
   nearest.splice(i,0,{row,d});if(nearest.length>k)nearest.pop()
 }
 let sw=0,wait=0,grade=0,waitNow=0,gradeNow=0;
 let surface=0,surface2=0,postGrade=0,nextUntreated=0;
 const best=(w,g)=>Math.min(loss(w,false,thresholdMM),loss(g,true,thresholdMM));
 for(const {row,d} of nearest){
   const w=1/(.25+d),a=loss(row[3],false,thresholdMM),b=loss(row[4],true,thresholdMM);
   waitNow+=w*a;gradeNow+=w*b;sw+=w;
   surface+=w*row[3];surface2+=w*row[3]*row[3];postGrade+=w*row[4];
   if(pass<=1)nextUntreated+=w*row[5];
   wait+=w*(a+(pass<=1?contract.discount*best(row[5],row[6]):0));
   grade+=w*(b+(pass<=1?contract.discount*best(row[7],row[8]):0))
 }
 return {surfaceMM:round(surface/sw),surfaceSDMM:round(Math.sqrt(Math.max(0,surface2/sw-(surface/sw)**2))),
    postGradeMM:round(postGrade/sw),nextUntreatedMM:pass<=1?round(nextUntreated/sw):null,
    waitS:round(wait/sw),gradeS:round(grade/sw),advantageS:round((wait-grade)/sw),
    waitNowS:round(waitNow/sw),gradeNowS:round(gradeNow/sw),support:nearest.length,distance:round(Math.sqrt(nearest[0].d))}
}

export function createFleetPolicy({mode='learned',thresholdMM=86,moisture=36,model=weights}={}){
 const base=createMaintenance({thresholdMM}),history=[];
 mode=validMode(mode);moisture=percent(moisture);
 let requested=false,last=null,completed=0,lastTime=-Infinity,lastPass=0,lastInput=null,expectedReward=0;
 function record(row){history.push(row);if(history.length>256)history.shift();return row}
 function step(q,truck='A'){
   if(!Number.isFinite(q?.mm)||lastInput===q||(
      Number.isFinite(q.time_s)?q.time_s<=lastTime:Number.isFinite(q.pass)&&q.pass<=lastPass))return null;
   const row=base.observe(q,truck);
   if(!row)return null;
   lastInput=q;if(Number.isFinite(q.time_s))lastTime=q.time_s;lastPass=Number.isFinite(q.pass)?q.pass:lastPass+1;
   const state={pass:lastPass,serviced:completed>0,moisture,thresholdMM,estimateMM:row.estimateMM,
     payloadKg:Math.max(0,Number.isFinite(q.payloadKg)?q.payloadKg:500)};
   const values=actionValues(state,model);
   const target=mode==='learned'?values.advantageS>0:row.forecastMM>=thresholdMM;
   const trigger=!requested&&target;
   requested=requested||trigger;
   const action=trigger?'grade':'wait',reward=-(trigger?values.gradeNowS:values.waitNowS);
   expectedReward=round(expectedReward+reward);
   last=record({...row,requested,trigger,action,reward,state,mode,...values,
     extrapolated:!!(row.extrapolated||state.serviced||state.pass>2||values.distance>3)});
   return last
 }
 function finish(time_s){
   if(!requested)return null;
   if(base.requested)base.finish(time_s);else base.reset();
   completed++;requested=false;
   return record({kind:'service',time_s,completed})
 }
 function reset(){
   base.reset();requested=false;last=null;lastTime=-Infinity;lastPass=completed=expectedReward=0;lastInput=null;history.length=0
 }
 function report(){
   return {mode,moisture,thresholdMM,contract,completed,requested,expectedReward,
    model:model.id,history:history.map(x=>({...x}))}
 }
 return {observe:step,step,finish,reset,report,thresholdMM,history,
   setMode(next){mode=validMode(next);return mode},
   setMoisture(next){moisture=percent(next);return moisture},
   get mode(){return mode},get requested(){return requested},get completed(){return completed},
   get forecastMM(){return base.forecastMM},get estimateMM(){return base.estimateMM},get last(){return last},
   get reward(){return expectedReward}}
}
