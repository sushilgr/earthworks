// One shared pad. An excavation owns the loading bay and its receiving truck
// until the round trip finishes. A blade pass owns the same approach.
import {candidates24} from './pick24.js';
import {canDig24} from './dig24.js';
import {pushPlan24} from './push24.js';
import {zone26,label26,zoneStats26,approach26,supported26,maxSurveyAge26,maxTrackLag26} from './zones26.js';
import {normalize} from './world.js';

export const journalMethods25=['enqueue','move','remove','toggle','clear','retry','brush','undo','structure','mode','stage','stopTravel','weather'];
const busy=j=>['auto','manual','hold'].includes(j.phase);
const kg=items=>items.reduce((v,b)=>v+b.kg,0);
const desc=kind=>kind==='dig'?'Excavate → Truck A':'Blade pass';
export function createQueue25(y,{zones:zoned=false}={}){
 const j=y.order24, pending=[],completed=[],log=[],undo=[],credited=new Set();
 let current=null,serial=0,running=false,readyAt=0,total=0,reviewed=0,held=false,reason='',lastLeg='';
 function note(event,data={}){log.push({tick:y.clock,event,...data});if(log.length>512)log.shift()}
 function reject(msg){reason=msg;return false}
 function available(row,list){
   const anchor=row.pick.target;
   const items=[];
   for(const original of row.pick.items){
     const b=list.find(p=>p.key===original.key);
     if(!b||credited.has(b.key)||zoned&&zone26(b)!==row.zone||Math.hypot(original.x-b.x,original.y-b.y)>1.25)continue;
     items.push(b)
   }
   const b=items.find(p=>p.key===anchor.key);
   if(!b)return null;
   return {...row.pick,target:b,items,kg:kg(items)}
 }
 function ready(row,p){
   if(row.kind==='dig'){
     if(y.truck.dispatching||Math.hypot(y.truck.x-y.truck.homeX,y.truck.y-y.truck.homeY)>.34||y.truck.tilt>=.01)return 'Truck away from loader';
     if(!canDig24(y,p))return 'Outside bucket reach';
     return zoned?approach26(y,p.target,'dig').reason||'':''
   }
   const t=pushPlan24(y,p);if(!t.ok)return t.reason;
   return zoned?approach26(y,p.target,'push',t).reason||'':''
 }
 function pause(row,msg){
   row.status=msg;row.blocked=true;running=false;reason=msg;note('blocked',{id:row.id,reason:msg})
 }
 function run(){
   if(!running||current||busy(j)||y.clock<readyAt||j.shot>=0||y.travel)return;
   if(!pending.length){running=false;return}
   const list=candidates24(y);
   let row,pick,selected=-1;
   for(let i=0;i<pending.length;i++){
     row=pending[i];pick=available(row,list);
     const stop=pick?ready(row,pick):'Pile moved · remove or rescan';
     if(!stop){selected=i;break}
     // Never bypass a player-marked order or an operator hold. A blocked
     // surveyed task can wait while a reachable alternative uses the pad.
     if(!zoned||row.source.type!=='sensor')return pause(row,stop);
     if(!row.blocked||row.status!==stop)note('deferred',{id:row.id,zone:row.zone,reason:stop});
     row.blocked=true;row.status=stop
   }
   if(selected<0)return pause(pending[0],pending[0].status);
   if(j.phase==='complete')j.next();else j.mark();
   if(!j.select(pick)||!j.dispatch(row.kind)){j.cancel();return pause(row,j.reason||'Check access and retry')}
   current=pending.splice(selected,1)[0];current.blocked=false;current.started=y.clock;current.slot=j.jobs.length;
   if(zoned)current.pick=pick;
   current.status='Working';reason='';lastLeg='';held=false;
   note('started',{id:row.id,kind:row.kind,...(zoned?{zone:row.zone}:{}),group:pick.items.map(b=>b.instance),source:row.source})
 }
 function reserved(){const a=new Set(credited);for(const r of [...pending,current])if(r)for(const b of r.pick.items)a.add(b.key);
   if(busy(j))for(const b of j.pick.items)a.add(b.key);return a}
 function receipt(){
   while(reviewed<j.jobs.length){
     const r=j.jobs[reviewed++];
     for(const id of r.instances)credited.add(id-1);
     total+=r.points;
     const rec={...r,id:current?.id??null,source:current?.source??{type:'direct'},end:y.clock};
     if(zoned)rec.zone=current?.zone??zone26(j.pick?.target);
     completed.push(rec);note('receipt',rec);
     current=null;readyAt=y.clock+240;lastLeg='';held=false;reason='';
     if(!pending.length)running=false
   }
 }
 const q={pending,completed,log,reserved,zoned,
   get zones(){return zoned?zoneStats26(q):[]},
   get current(){return current},get running(){return running},get reason(){return reason},get points(){return total},
   enqueue(kind,pick,source={type:'pointer'}){
     if(!['dig','push'].includes(kind)||!pick?.target||!Array.isArray(pick?.items))return reject('Select a group first');
     if(zoned&&source.type==='sensor'){
       if(!supported26(source)||!Number.isSafeInteger(source.frames)||source.frames<(source.lidarHits>0?2:3))return reject('Learned mask evidence incomplete · rescan');
       if(!Number.isSafeInteger(source.tick)||source.tick>y.clock||source.tick<y.clock-maxSurveyAge26-maxTrackLag26)return reject('Stale survey · rescan')
     }
     if(pending.length>=12)return reject('Queue full · up to 12 waiting orders');
     const used=reserved();if(used.has(pick.target.key))return reject('Already assigned or credited');
     const list=candidates24(y),keys=new Set(pick.items.slice(0,7).map(p=>p.key)),b=list.find(s=>s.key===pick.target.key);
     if(!b||!keys.has(b.key))return reject('Mark settled rubble in the current site');
     const zone=zoned?zone26(b):null;
     if(zoned&&zone==='outside')return reject('Outside the Front Street work pad');
     if(zoned&&source.zone&&source.zone!==zone)return reject('Target changed zones · rescan');
     const items=[b,...list.filter(p=>(!zoned||zone26(p)===zone)&&keys.has(p.key)&&p.key!==b.key&&!used.has(p.key)&&Math.hypot(p.x-b.x,p.y-b.y)<.85&&Math.abs(p.z-b.z)<.5)];
     const group={target:b,items,kg:kg(items),u:pick.u??.5,v:pick.v??.5};
     if(kind==='dig'&&!canDig24(y,group))return reject('Outside bucket reach');
     const blade=kind==='push'?pushPlan24(y,group):null;
     if(blade&&!blade.ok)return reject('No clear blade approach');
     if(zoned){
       const a=approach26(y,b,kind,blade);if(!a.ok)return reject(a.reason);
       source={...source,zone,cost:a.cost,travelM:a.travelM,grade:a.grade,crossSlope:a.crossSlope}
     }
     const row={id:++serial,kind,source:structuredClone(source),pick:group,tick:y.clock,label:desc(kind),kg:Math.round(group.kg),blocked:false,status:'Waiting'};
     if(zoned){row.zone=zone;row.label=label26(zone)+' · '+desc(kind)}
     pending.push(row);reason='';note('queued',{id:row.id,kind,...(zoned?{zone}:{}),source:row.source,group:items.map(v=>v.instance),kg:row.kg});
     if(j.phase==='selected')j.mark();return row.id
   },
   move(id,dir){
     const i=pending.findIndex(r=>r.id===id),to=i+Math.sign(dir);
     if(i<0||to<0||to>=pending.length||to===i)return false;
     pending.splice(to,0,...pending.splice(i,1));reason='';note('move',{id,to});return true
   },
   remove(id){
     const i=pending.findIndex(r=>r.id===id);if(i<0)return false;
     pending.splice(i,1);note('remove',{id});reason='';if(!pending.length&&!current)running=false;return true
   },
   clear(){pending.length=0;running=false;reason='';note('clear')},
   toggle(){
     if(!running&&!pending.length&&!current)return reject('Queue a dig or blade pass first');
     if(!running&&j.phase==='hold')return reject('Resolve or cancel the stopped job first');
     running=!running;reason='';note(running?'run':'pause');
     if(running){if(pending[0]){pending[0].blocked=false;pending[0].status='Waiting'}run()}
     return true
   },
   retry(id){if(id!==pending[0]?.id||running)return false;return q.toggle()},
   afterTick(){
     receipt();
     if(current){
       if(j.phase==='ready'||j.phase==='picking'||j.phase==='selected'){
         note('cancelled',{id:current.id,...(zoned?{zone:current.zone,keys:current.pick.items.map(b=>b.key)}:{})});current=null;running=false;reason='Cancelled · queue paused';return
       }
       const leg=j.phase==='hold'?'Blocked':j.phase==='manual'?'Operator':j.route?'Truck A · '+j.stage:current.kind==='dig'?'Excavator · '+j.stage:'Dozer · '+j.stage;
       if(leg!==lastLeg){lastLeg=leg;current.status=leg;note('leg',{id:current.id,status:leg})}
       if(j.phase==='hold'&&!held){held=true;running=false;reason=j.reason;if(zoned)note('held',{id:current.id,zone:current.zone,keys:current.pick.items.map(b=>b.key),reason})}
       if(j.phase==='auto')held=false
     }
     run()
   },
   brush(x,b,r,amount,tool,level,begin=false){
     if(begin){const h=y.earth.sculptSnapshot();if(!h)return false;undo.push(h);if(undo.length>12)undo.shift()}
     y.earth.brush(x,b,r,amount,tool,level);return true
   },
   undo(){return !!undo.length&&y.earth.restoreSculpt(undo.pop())},
   stage(i){if(busy(j)||j.shot>=0||running)return reject('Finish the active job before travelling');j.stopStrike();return y.stage(i)},
   stopTravel(){y.cancelRoute()},
   structure(plan){
     if(busy(j)||running||pending.length||j.shot>=0)return reject('Finish or clear the queue before rebuilding');
     if(j.phase==='complete')j.next();if(j.phase!=='ready')j.cancel();
     y.structure(normalize(plan));
     // A replacement wall starts a new native generation of fragment IDs.
     for(const k of credited)if(Math.floor(k/2048)===y.plan.lot)credited.delete(k);
     j.newWall?.(y.plan.lot);note('rebuild',{lot:y.plan.lot});return true
   },
   mode(m){if(!y.crane.setMode(m))return false;const p=y.plan;p.mode=p['mode'+p.lot]=p.lots[p.lot].mode=m;return true},
   weather(mode,seed){y.weather.choose(mode,seed)},
   snapshot(){
     return {...(zoned?{zones:zoneStats26(q)}:{}),running,points:total,completed:completed.length,reason,active:current?.id??null,stage:j.stage,authority:j.phase,leg:lastLeg,
       tasks:pending.map(({id,kind,kg,status,pick,source,zone})=>({id,kind,kg,status,...(zoned?{zone,cost:source.cost}:{}),target:pick.target.instance,via:source.type})),
       current:current?{id:current.id,kind:current.kind,...(zoned?{zone:current.zone}:{}),source:current.source,started:current.started}:null}
   },
   export(){return {...j.export(),schema:zoned?'earthworks.shift/26':'earthworks.shift/25',queue:q.snapshot(),work:completed,history25:log}}
 };
 return q
}
