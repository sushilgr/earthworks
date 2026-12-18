// Commands are recorded before the 60 Hz solve. Each row expands to that
// many independent 4-tick calls, even on a slow display. A save never writes
// back a pose, an inventory, a work receipt or a clearance flag.
import {normalize} from './world.js';

import {browserSaves,browserSlot} from './storage28.js';
const schema='earthworks.journal/25';
const permitted={
 order:['strike','stopStrike','mark','select','dispatch','intervene','resume','cancel','next'],
 queue:['enqueue','move','remove','toggle','clear','retry','brush','undo','structure','mode','stage','stopTravel','weather'],
 yard:['select'],truckA:['setTraction19'],truckB:['setTraction19']
};
const slots=['manual','auto','backup'];
const axes=new Set('manual unit throttle steer brake lift park ignition travel luff winch slew trigger auto holdCycle boom stick curl tilt dispatch'.split(' '));
const intent=new Set('throttle steer brake lift travel luff winch slew trigger auto boom stick curl tilt dispatch'.split(' '));
const clone=v=>JSON.parse(JSON.stringify(v));
const assert=(ok,msg='Invalid or incompatible yard save')=>{if(!ok)throw Error(msg)};
function check25(d){
 assert(d&&d.schema===schema&&d.hz===240&&d.step===4&&Number.isInteger(d.tick)&&d.tick>=0&&d.tick<=20736000&&d.tick%4===0);
 assert(d.plan&&normalize(d.plan).contract===1&&d.proof&&d.summary&&Number.isInteger(d.initial)&&d.initial>=0&&d.initial<=3);
 assert(Array.isArray(d.events)&&d.events.length<=100000&&Array.isArray(d.runs));
 let last=0;
 for(const e of d.events){
   assert(Array.isArray(e)&&(e.length===4||e.length===5&&e[4]===false));
   const [t,scope,action,args]=e;
   assert(Number.isInteger(t)&&t%4===0&&t>=last&&t<=d.tick&&Object.hasOwn(permitted,scope)&&permitted[scope].includes(action)&&Array.isArray(args)&&args.length<=8);
   last=t
 }
 let n=0;
 for(const r of d.runs){
   assert(Array.isArray(r)&&r.length===3&&Number.isInteger(r[0])&&r[0]>0&&typeof r[1]==='boolean'&&r[2]&&typeof r[2]==='object'&&!Array.isArray(r[2]));
   for(const [k,v] of Object.entries(r[2]))assert(axes.has(k)&&(k==='unit'?v==='A'||v==='B':typeof v==='boolean'||(Number.isFinite(v)&&Math.abs(v)<=1.000001)));
   n+=4*r[0];assert(n<=d.tick)
 }
 assert(n===d.tick);return d
}
async function request(path,body){return browserSlot(path,body)}
export const saveInfo25=()=>request('');
export async function readSave25(slot='manual'){
 assert(slots.includes(slot));return check25(await request('/'+slot))
}
// Independent observables used to reject a divergent replay. Large moving
// fields are fingerprinted in situ. Small residuals round to 10 micrometres.
const q=x=>typeof x==='number'?Math.round(x*1e5)/1e5:x;
function stamp(values){
 let h=2166136261;
 for(const v of values)h=Math.imul(h^Math.round(v*1e5),16777619);
 return [values.length,h>>>0]
}
const pose=o=>['x','y','z','yaw','speed','lift','tilt','slew','angle','cable','carried','phase','trips','bucketKg'].map(k=>q(o?.[k]??null));
export function checkpoint25(y){
 const j=y.order24,e=y.earth,r=y.crane.state;
 return clone({
   tick:y.clock,active:y.active,order:j.snapshot(),jobs:j.jobs,shot:j.shot,
   queue:y.queue25?.snapshot?.()??null,
   site:[...pose(y.plan.site),y.plan.lot,y.plan.mode,y.travel],weather:y.weather?.state?.(),
   assists:[y.truck,y.truck2].map(t=>[t.traction19.absEnabled,t.traction19.tcEnabled]),
   excavator:[...pose(e.excavator),...e.excavator.q.map(q),...e.excavator.tip.map(q)],
   dozer:[...pose(e.dozer),...e.dozer.tip.map(q)],
   crane:[...pose(r),...r.ball.map(q),...pose(y.drive)],
   trucks:[pose(y.truck),pose(y.truck2)],
   bucketKg:q(y.rubble.stats.bucketKg),broken:y.stats.broken,
   terrain:stamp(e.heights),
   islands:y.block.islands.map(a=>({held:[...a.account.held.keys()],loose:stamp(a.p.projectiles),flags:stamp(a.account.flags)})),
   cargo:[...y.cargo.ledger].map(([k,v])=>[k,v.truck,q(v.mass),!!v.delivered,!!v.stored,y.cargo.items.get(k)?.stage??null])
 })
}
function equal(a,b){
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]))
}
export function createJournal25(y,{target=y.queue25,methods=permitted.queue,summary=()=>({phase:y.order24.phase,jobs:y.order24.jobs.length}),onStatus=()=>{}}={}){
 const order=y.order24,plan=normalize(y.plan);
 assert(order&&plan.contract&&y.clock===0,'Create the shift journal on a fresh contract');
 const scopes={yard:y,order,queue:target,truckA:y.truck,truckB:y.truck2},undo=[],waiting=[],boundary=[];
 let runs=[],events=[],initial=y.active,lastCmd='',depth=0,flying=false,restoring=false,disposed=false,failed=false;
 let armed=false,revision=0,saved=0,writing=0,lastAuto=0,nextAttempt=0,tail=Promise.resolve();
 const notify=info=>{if(!disposed)onStatus(info)};
 const dirty=()=>armed&&revision!==saved;
 const status=()=>({tick:y.clock,runs:runs.length,events:events.length,armed,dirty:dirty(),busy:!!writing||restoring});
 function apply(fn,receiver,args){depth++;try{return fn.apply(receiver,args)}finally{depth--}}
 function hook(scope,name,record=true){
   const obj=scopes[scope],original=obj?.[name];if(typeof original!=='function')return;
   const wrapped=function(...args){
     if(!record||depth||disposed)return apply(original,obj,args);
     if(restoring)return false;
     // A pointer event during a GPU readback belongs to the next completed
     // boundary. Commit it once there rather than midway through a solve.
     if(flying){waiting.push(()=>wrapped(...args));return true}
     const copy=clone(args),was=y.active,reason=obj.reason,result=apply(original,obj,args);
     // A rejected release can leave an operator-facing reason in the
     // queue. Replay the attempted action too, expecting rejection.
     if(result===false&&reason!==obj.reason&&(name!=='enqueue'||args[1]?.items?.length)){
       events.push([y.clock,scope,name,copy,false]);revision++
     }
     if(result!==false&&!(scope==='yard'&&was===y.active)){
       events.push([y.clock,scope,name,copy]);revision++;armed=true
     }
     return result
   };
   obj[name]=wrapped;undo.push(()=>{if(obj[name]===wrapped)obj[name]=original})
 }
 for(const name of permitted.order)hook('order',name);
 for(const name of methods){assert(permitted.queue.includes(name));hook('queue',name)}
 hook('yard','select');hook('truckA','setTraction19');hook('truckB','setTraction19');
 // Gameplay decisions made by the solver are recomputed, never double-logged.
 for(const name of ['observe','command','traffic','sample'])hook('order',name,false);
 hook('queue','afterTick',false);
 async function tick(cmd={},crew=y.crew){
   assert(!disposed&&!flying&&!restoring&&!failed,'The journal cannot advance this shift');
   const before=y.clock,signature=JSON.stringify(cmd);
   flying=true;
   try{
     const result=await y.tick(4,cmd,!!crew);
     assert(y.clock===before+4,'The journal requires four physics ticks per command');
     if(!armed&&(order.shot>=0||order.phase==='auto'||target?.running||y.travel))armed=true;
     const last=runs.at(-1);
     if(last&&signature===lastCmd&&last[1]===!!crew)last[0]++;
     else{
       const input=JSON.parse(signature);
       runs.push([1,!!crew,input]);lastCmd=signature;
       if(!armed&&Object.keys(input).some(k=>intent.has(k)&&!!input[k]))armed=true
     }
     revision++;return result
   }catch(e){failed=true;throw e}
   finally{
     flying=false;
     try{for(const f of waiting.splice(0))f()}finally{for(const f of boundary.splice(0))f()}
   }
 }
 function snapshot(){
   assert(!disposed&&!restoring&&!flying&&!failed,'Wait for the current yard step to finish');
   return check25({schema,hz:240,step:4,initial,tick:y.clock,plan:{...plan},events:clone(events),runs:clone(runs),summary:clone(summary()||{}),proof:checkpoint25(y)})
 }
 async function save(slot='manual',keepalive=false){
   assert(slot==='manual'||slot==='auto');
   if(flying)await new Promise(r=>boundary.push(r));
   let doc,body;
   try{doc=snapshot();body=JSON.stringify(doc)}
   catch(e){nextAttempt=Date.now()+15000;notify({state:'error',slot,tick:y.clock,error:e.message});throw e}
   const at=revision,tick=doc.tick;
   writing++;notify({state:'saving',slot,tick});
   const send=()=>request('/'+slot,body,keepalive&&new TextEncoder().encode(body).length<60000);
   const write=tail.then(send);tail=write.catch(()=>{});
   try{
     const result=await write;
     saved=at;lastAuto=tick;notify({state:'saved',slot,...result});return result
   }catch(e){
     nextAttempt=Date.now()+15000;notify({state:'error',slot,tick,error:e.message});throw e
   }finally{writing--}
 }
 function autosave(){
   if(disposed||failed||restoring||writing||flying||!dirty()||Date.now()<nextAttempt||y.clock-lastAuto<4800)return false;
   save('auto').catch(()=>{});return true
 }
 function flush(){
   if(disposed||failed||restoring||writing||!dirty())return tail;
   return save('auto',true).catch(()=>{})
 }
 async function restore(input,{progress=()=>{}}={}){
   assert(y.clock===0&&!revision&&!flying&&!writing&&!disposed&&!failed,'Load into a fresh shift');
   const doc=check25(clone(input));
   assert(equal(doc.plan,plan),'The saved layout differs from this shift');
   const {tick:end}=doc;
   restoring=true;
   try{
     notify({state:'restoring',tick:end});progress(0);
     initial=doc.initial;apply(y.select,y,[initial]);
     let cursor=0,slice=performance.now();
     function actions(){
       while(cursor<doc.events.length&&doc.events[cursor][0]===y.clock){
         const [,scope,method,args,expected=true]=doc.events[cursor++],obj=scopes[scope];
         assert(typeof obj?.[method]==='function','A saved work command is unavailable');
         assert((apply(obj[method],obj,clone(args))!==false)===expected,'Work command rejected at tick '+y.clock+' ('+method+')')
       }
     }
     for(const [count,crew,cmd] of doc.runs){
       for(let i=0;i<count;i++){
         actions();await y.tick(4,{...cmd},crew);
         if(performance.now()-slice>35){progress(y.clock/Math.max(1,end));await new Promise(resolve=>setTimeout(resolve,0));slice=performance.now()}
       }
     }
     actions();assert(end===y.clock&&cursor===doc.events.length);
     const actual=checkpoint25(y);
     if(!equal(doc.proof,actual)){
       const failedFields=Object.keys(actual).filter(k=>!equal(doc.proof[k],actual[k]));
       throw Error('Saved simulation diverged at tick '+end+' ('+failedFields.join(', ')+')')
     }
     runs=doc.runs;events=doc.events;lastCmd=JSON.stringify(runs.at(-1)?.[2]);
     lastAuto=end;armed=false;revision=saved=0;
     progress(1);notify({state:'restored',time:doc.time,tick:end,summary:doc.summary});return actual
   }catch(e){failed=true;notify({state:'error',tick:y.clock,error:e.message});throw e}
   finally{restoring=false}
 }
 function dispose(){disposed=true;for(const fn of undo.splice(0))fn()}
 return {tick,snapshot,save,autosave,flush,restore,dispose,
   atBoundary(fn){if(flying)boundary.push(fn);else fn()},
   get dirty(){return dirty()},get busy(){return !!writing||restoring},get history(){return status()}}
}
