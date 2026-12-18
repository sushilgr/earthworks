import {recover27,stage27} from './recover27.js';
import {createSurvey25,surveyJobs25} from './dispatch25.js';
import {zones26,label26} from './zones26.js';
const label=id=>id==='all'?'All zones':label26(id);
const active=j=>['auto','manual','hold'].includes(j.phase);
const compact=o=>({kind:o.kind,zone:o.source.zone,instance:o.pick.target.instance,source:o.source});
// All observations, decisions and cooldowns use solved 240 Hz time.
// Only accepted work goes into the physical command journal. Reopening a
// shift must never silently authorize a new autonomous assignment.
export function scout26(y,{focus,notice=()=>{},contract=false}){
 const j=y.order24,q=y.queue25,history=[],excluded=new Set();
 let enabled=false,zone='all',area='all',survey=null,latest=null,result=null,start=0,due=0,empty=0,cycles=0;
 let count=q.completed.length,reason='',pendingId=null,seen=-1,observed=0,support=0,workerMs=0,maskMs=0,latency=0;
 const log=(event,data={})=>{history.push({event,tick:y.clock,...data});if(history.length>160)history.shift()};
 const recovery=recover27(y,{log,excluded});
 const complete=()=>contract&&stage27(q)==='done';
 function cancelScan(){
   survey=null;latest=null;y.survey25=false
 }
 function disarm(msg='Auto dispatch off'){
   if(enabled)log('off',{reason:msg});
   enabled=false;pendingId=null;reason=msg;cancelScan();empty=0;recovery.reset();
 }
 function canArm(){return !enabled&&!complete()&&!y.travel&&!active(j)&&!q.running&&!q.pending.length&&!q.current&&j.phase!=='selected'&&!survey}
 function arm(){
   if(!canArm())return false;
   enabled=true;due=y.clock;empty=0;count=q.completed.length;reason='';log('on',{zone});
   // Rejected or cancelled targets stay suppressed until the next impact.
   excluded.clear();
   for(let i=q.log.length-1;i>=0;i--){
     const e=q.log[i];if(e.event==='rebuild'||e.tick<j.settleUntil-2400)break;
     if(e.event==='held'||e.event==='cancelled')for(const k of e.keys||[])excluded.add(k)
   }
   return true
 }
 function choose(id){
   if(enabled||survey||active(j)||q.running||!(id==='all'||zones26.some(z=>z.id===id)))return false;
   zone=area=id;result=null;reason='';y.zone26=id;
   if(j.phase==='picking')focus();
   return true
 }
 function begin(){
   if(survey||active(j)||j.shot>=0||q.running||y.travel)return false;
   area=enabled&&zone==='all'&&empty%4?['west','central','east'][empty%4-1]:zone;
   y.zone26=area;
   if(j.phase==='complete')j.next();else j.mark();
   if(j.phase!=='picking')return false;
   focus();start=Math.max(y.clock,j.settleUntil||0);
   y.survey25=true;survey=createSurvey25();result=null;latest=null;reason='';
   log('scan',{area,auto:enabled,after:start});return true
 }
 function finish(){
   const auto=enabled;
   const s=survey.stats;
   const kind=auto&&contract?stage27(q):null;
   // Reject stale frames and short bursts, even if previous images had hits.
   const need=auto&&contract?8:5;
   result=s.frames>=need&&s.last-s.first>=192&&y.clock-s.last<=144?
     surveyJobs25(y,survey,{zone:area,kind,limit:auto?1:2,exclude:auto?excluded:null}):
     {summary:s,offers:[],reason:'No fresh camera sequence'};
   cancelScan();cycles++;
   const accepted=[];
   for(const o of result.offers){
     const src={...o.source,survey:cycles,automatic:auto,...(contract&&auto?{contract:true}:{})};
     if(!Number.isFinite(src.maskScore)||!(src.maskPixels>0))continue;
     const id=q.enqueue(o.kind,o.pick,src);
     if(id)accepted.push({...compact(o),source:src,id})
   }
   result.accepted=accepted;
   log('survey',{number:cycles,auto,area,summary:result.summary,offers:accepted});
   if(accepted.length){
     empty=0;reason='';
     if(auto){
       pendingId=accepted[0].id;
       if(!q.toggle()||!q.running){disarm(q.reason||'Check the approach');notice(reason)}
     }else notice('Review the queue, then choose Run queue')
   }else{
     reason=result.reason||q.reason||'No eligible target';
     if(auto){
       if(s.frames<need||s.last-s.first<192||y.clock-s.last>144){disarm('Sensor timeout · check the camera');notice(reason);return}
       empty++;due=y.clock+Math.min(2400,240*empty);
       if((contract||recovery.active)&&empty>=5){
         if(j.phase==='picking')j.cancel();
         disarm('No reachable target · inspect pile');notice(reason);return
       }
       // With no work, leave the crane ready for the next player strike.
       if(j.phase==='picking')j.cancel()
     }else notice(reason)
   }
 }
 function step(v){
   if(v&&v.tick>seen&&v.tick<=y.clock){
     seen=v.tick;observed++;workerMs+=v.ms||0;maskMs+=v.segMs||0;latency+=v.latencyMs||0;
     support+=v.stats?.accepted||0
   }
   if(enabled){
     if(j.phase==='manual'||y.travel||j.phase==='selected'){disarm('Operator control');return}
     if(j.phase==='hold'){
       const action=recovery.tryRelease(pendingId);
       if(action==='released'){
         pendingId=null;due=y.clock+240;empty=0;result=null;
         notice('Tool clear · surveying another cut')
       }else if(action==='stop'){disarm('Crew stopped · inspect target');notice(j.reason||reason)}
       return
     }
     if(pendingId!=null){
       if(q.completed.length>count){
         const r=q.completed.at(-1);count=q.completed.length;
         if(r.id!==pendingId){disarm('Job changed');return}
         log('paid',{id:r.id,zone:r.zone,kg:r.creditedKg});
         recovery.paid();
         if(complete()){disarm('Contract complete');return}
         pendingId=null;due=y.clock+240;empty=0;
       }else if(!q.running||!q.current&&q.pending.every(o=>o.id!==pendingId)){
         disarm('Queue paused');return
       }else return
     }
     if(!survey&&j.shot<0&&y.stats.broken&&y.clock>=due&&y.clock>=(j.settleUntil||0)&&!active(j))begin()
   }
   if(!survey)return;
   if(j.phase!=='picking'||y.travel){disarm('Survey interrupted');return}
   // Exactly eight distinct exposures in the showcase remove the race
   // between the last worker response and the assignment boundary.
   const fixed=contract&&enabled;
   if(v&&v.tick>start&&v.tick<=y.clock&&v.mask&&v.stats?.marked>=0&&(!fixed||survey.stats.frames<8)){
     survey.add(v);latest=v
   }
   if(y.clock>=start+440&&(survey.stats.frames>=(fixed?8:7)||y.clock>=start+920))finish()
 }
 function state(){
   if(survey)return y.clock<start?'Settling · '+Math.ceil((start-y.clock)/240)+' s':label(area)+' · '+survey.stats.frames+' samples';
   if(enabled){
     if(recovery.active&&j.phase==='hold')return 'Recovery · securing tool';
     if(j.phase==='auto'&&j.op?.recovery27)return 'Recovery · withdrawing';
     if(recovery.active&&!q.current)return 'Recovery · fresh survey';
     if(q.current)return label(q.current.zone)+' · '+(j.route?'Hauling':q.current.kind==='push'?'Clearing':'Excavating');
     if(j.shot>=0||y.clock<j.settleUntil)return 'Waiting for settlement';
     if(!y.stats.broken)return 'Armed · strike with T';
     return (empty?'No target · retry in ':'Resurvey in ')+Math.max(0,Math.ceil((due-y.clock)/240))+' s'
   }
   return reason||(!result?'Choose a zone to survey':result.accepted.length+' queued · '+label(area))
 }
 function report(){
   const avg=v=>observed?Math.round(100*v/observed)/100:0;
   return {enabled,zone,area,cycles,empty,reason,contract,complete:complete(),recovery:recovery.report(),events:history,observed,acceptedPatches:support,workerMeanMs:avg(workerMs),maskMeanMs:avg(maskMs),endToEndMeanMs:avg(latency)}
 }
 return {step,arm,canArm,disarm,choose,begin,state,report,
   get complete(){return complete()},get recovering(){return enabled&&recovery.active},get enabled(){return enabled},get zone(){return zone},get area(){return area},get cycles(){return cycles},
   get result(){return result},get latest(){return latest},get scan(){return survey},get start(){return start}}
}
