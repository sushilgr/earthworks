import {mountShift25} from './shift25.js';
import {createQueue25,journalMethods25} from './queue25.js';
import {createJournal25,saveInfo25,readSave25} from './journal25.js';
import {mountPatrol26} from './patrol26.js';
import {label26} from './zones26.js';
import {scout26} from './scout26.js';
import {createScope26} from './mask26.js';
import {project24} from './pick24.js';
const $=id=>document.getElementById(id);
const fmt=s=>new Date(s).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'});
const active=j=>['auto','manual','hold'].includes(j.phase);
export function site25(y,rec,cam,{pause,notify,refresh,restore,trial,params}){
 const feature=params.has('showcase');
 const action=(a,id)=>journal?.atBoundary(()=>act(a,id));
 const board=mountShift25($('hud'),{onAction:action});
 const panel=mountPatrol26(document.querySelector('.shift25'),{onAction:action});
 const scope=createScope26($('hud'));
 const tally=document.createElement('div');tally.className='yards26';tally.hidden=true;
 tally.setAttribute('aria-label','Credited mass by work zone');
 document.querySelector('.s25-tally').after(tally);
 let shown=-1;
 function totals(q){
   if(shown===q.completed.length)return;
   shown=q.completed.length;tally.hidden=!shown;tally.replaceChildren();
   if(shown)for(const z of q.zones){
     const row=document.createElement('span'),value=document.createElement('b');
     row.textContent=z.label;value.textContent=z.completed?Math.round(z.kg)+' kg':'—';
     row.title=z.completed+' completed · '+z.kg.toFixed(2)+' kg credited';
     row.append(value);tally.append(row)
   }
 }
 const order=document.querySelector('.order24');
 new ResizeObserver(()=>{$('hud').style.setProperty('--order-height',order.offsetHeight+'px')}).observe(order);
 let journal=null,info={},collapsed=params.has('sandbox25'),notice='',session=0,pending=false,proof=false,scout=null,mask=false;
 const sensorPane=v=>document.body.classList.toggle('sensors25',v);
 $('sensorsBack25').onclick=()=>sensorPane(false);
 $('loadCancel25').onclick=()=>$('saves25').close();
 $('loadGo25').onclick=async()=>{
   const slot=$('slot25').value;
   $('saves25').close();await load(slot)
 };
 async function slots(){
   const id=session;
   try{const s=await saveInfo25();if(id===session)info=s}
   catch{notice='Browser storage unavailable'}
 }
 function status(s){
   if(s.state==='saving')notice='Saving…';
   if(s.state==='saved'){notice=(s.slot==='manual'?'Saved ':'Auto ')+fmt(s.time);void slots()}
   if(s.state==='restored')notice='Restored '+fmt(s.time);
   if(s.state==='error'){notice='Save unavailable';notify(s.error||'Check browser storage')}
 }
 function reset(){
   journal?.dispose();journal=null;session++;y.survey25=false;y.zone26='all';mask=false;scout=null;scope.update(false);shown=-1;
   pending=false;proof=false;notice='';sensorPane(false);
   if(!y.order24)return;
   const q=y.queue25=createQueue25(y,{zones:true});
   scout=scout26(y,{contract:feature,focus:()=>cam.view(5),notice:msg=>{if(!trial)notify(msg)}});
   journal=createJournal25(y,{target:q,methods:journalMethods25,summary:()=>q.snapshot(),onStatus:status});
   if(!trial&&!y.restoring25)void slots()
 }
 function manual(){
   if(scout?.enabled||scout?.scan)scout.disarm('Operator control')
 }
 function test(){
   if(y.clock===0&&!proof){
     proof=true;scout.arm();mask=true;y.order24.strike()
   }
 }
 function after(){
   if(!journal||y.restoring25)return;
   scout.step(rec.vision);
   if(!trial&&!feature)journal.autosave()
 }
 async function load(slot){
   if(!slot||pending||trial)return;
   pending=true;
   try{
     const data=await readSave25(slot);
     await restore(data);await slots();collapsed=false;notify('Site restored · Space to continue')
   }catch(e){notify('Could not resume · '+e.message)}
   finally{pending=false}
 }
 async function chooseSlot(){
   await slots();const list=$('slot25');list.replaceChildren();
   for(const slot of ['manual','auto','backup']){
     const d=info[slot];if(!d)continue;
     const name=({manual:'Manual',auto:'Autosave',backup:'Backup'})[slot];
     const label=name+' · '+new Date(d.time).toLocaleString()+' · '+(d.summary?.completed||0)+' done · '+(d.summary?.tasks?.length||0)+' queued';
     list.add(new Option(label,slot,false,slot===info.latest))
   }
   if(list.options.length)$('saves25').showModal();else notify('No saved sites in this browser yet')
 }
 async function act(a,id){
   if(trial||pending||y.restoring25||!journal)return;
   const q=y.queue25,j=y.order24;
   if(a==='collapse'){collapsed=!collapsed;hud();return}
   if(a==='sensors'){sensorPane(true);refresh();return}
   if(a==='load')return chooseSlot();
   if(a==='save'){
     try{await journal.save('manual');notify('Site saved · '+q.completed.length+' done · '+q.pending.length+' waiting')}
     catch(e){notify(e.message)}refresh();return
   }
   if(a==='mask'){mask=!mask;refresh();return}
   if(a==='zone'){
     if(scout.choose(id))refresh();
     return
   }
   if(a==='auto'){
     if(scout.enabled){
       const picking=!!scout.scan;scout.disarm();
       if(picking&&j.phase==='picking')j.cancel();
       notify(q.current?'No more assignments · current job can finish':'Auto dispatch off')
     }else if(scout.arm()){
       pause(false);notify(y.stats.broken?'New surveys after every job':'Auto dispatch armed · T to strike')
     }else notify('Finish or clear existing work first');
     refresh();return
   }
   if(a==='scan'){
     if(!y.stats.broken&&j.shot<0){notify('Break the wall first · F or T');return}
     if(j.shot>=0){notify('Wait for the crane to hoist');return}
     pause(false);scout.begin()
   }
   if(a==='queueDig'||a==='queuePush'){
     if(!q.enqueue(a==='queueDig'?'dig':'push',j.pick,{type:'pointer'}))notify(q.reason);
     else notify('Added to the shift · mark more or run the queue')
   }
   if(a==='up'||a==='down')q.move(id,a==='up'?-1:1);
   if(a==='remove')q.remove(id);
   if(a==='run'){
     if(scout.enabled)scout.disarm('Queue paused');pause(false);const ok=q.toggle();
     if(!ok||q.reason)notify(q.reason||'Check the work zone');
     else if(q.running)cam.view(5);
     else notify('Queue paused · the current pass can finish')
   }
   refresh()
 }
 function hud(){
   const j=y.order24,q=y.queue25;if(!j||!q||!journal)return;
   const s=j.ui(),v=rec.vision,stats=rec.visionStats;
   const selecting=j.phase==='selected',inUse=selecting&&q.reserved().has(j.pick.target.key);
   const {scan,result,start:begin}=scout;
   totals(q);const head=q.current;
   const now=head?'#'+head.id+' · '+label26(head.zone)+' · '+head.status:q.reason||(!q.running&&q.pending.length?'Ready for dispatch':q.running?'Waiting for approach':'');
   const scanning=!scan?'':y.clock<begin?'Settling · '+Math.ceil((begin-y.clock)/240)+' s':'Scanning · '+scan.stats.frames+(scan.stats.frames===1?' frame':' frames');
   const progress=scan?scanning:stats.errors?'Sensor check failed':result?'Survey '+scout.cycles+' · '+result.summary.frames+' samples':v?'Learned mask · 5 Hz':'Starting sensors…';
   board.update({pending:q.pending,current:now,completed:q.completed.length,points:q.points,perception:progress,
     detected:scan?0:(result?.summary?.associated||0),source:v&&!scan?((v.stats?.accepted||0)+(v.stats?.accepted===1?' patch':' patches')+' this frame'):'RGB · depth · dual LiDAR',
     saved:notice||(info.latest?'Save available':'New shift'),canLoad:!trial&&!!(info.latest||info.backup)&&!journal.busy,canSave:!trial&&!journal.busy&&!scan,
     canScan:!scout.enabled&&!!y.stats.broken&&!scan&&!active(j)&&!q.running&&!y.travel&&j.shot<0,canRun:!scan&&(q.running||q.pending.length>0)&&j.phase!=='hold',running:q.running,
     canAddDig:selecting&&!inUse&&s.canDig,canAddPush:selecting&&!inUse&&s.canPush,collapsed});
   panel.update({auto:scout.enabled,mask,zone:scout.zone,status:scout.state(),canAuto:scout.canArm(),
     locked:!!scan||scout.enabled||q.running||active(j)||y.travel,canMask:!!v?.mask||mask});
   scope.update(mask,v,y.clock);
   if(!collapsed&&q.pending.length){
     document.querySelectorAll('.s25-job').forEach((el,index)=>{
       const a=q.pending[index];if(!a||el.dataset.sourceFor===String(a.id))return;
       const s=a.source;
       el.title=s.type==='sensor'?s.frames+' frames · '+Math.round(s.maskScore*100)+'% mask score · '+(s.lidarHits?s.lidarHits+' roof returns':'RGB and depth only')+' · '+Math.round(100*s.associationM)+' cm from body center':'Marked by operator';
       el.dataset.sourceFor=String(a.id)
     })
   }
 }
 function overlay(g,v,w,h){
   const q=y.queue25;if(!q||!scout)return;
   const {scan,latest}=scout;
   if(scan&&latest){
     for(const d of latest.detections){
       if(d.score<.55)continue;
       const p=project24(v,w/h,d.x,d.y,d.z);if(!p)continue;
       const x=p[0]*w,b=p[1]*h;
       g.strokeStyle=d.lidarHits?'#8affdc':'#d5f0ff';g.lineWidth=1.65;
       g.beginPath();g.roundRect(x-8,b-8,16,16,3);g.stroke()
     }
   }
   for(const [i,row] of q.pending.entries()){
     const t=row.pick.target,p=project24(v,w/h,t.x,t.y,t.z);if(!p)continue;
     const x=p[0]*w,b=p[1]*h;
     g.fillStyle='#10292d';g.beginPath();g.arc(x,b,13,0,Math.PI*2);g.fill();g.strokeStyle=row.kind==='push'?'#7af0d9':'#ffd27c';g.lineWidth=2;g.stroke();
     g.fillStyle=g.strokeStyle;g.font='bold 13px system-ui';g.textAlign='center';g.fillText(String(i+1),x,b+4.5);g.textAlign='left'
   }
 }
 function report(){
   const surveys=scout?.report(),completed=surveys?.events.filter(e=>e.event==='survey')||[];
   return {queue:y.queue25?.snapshot(),receipts:y.queue25?.completed,vision:rec.visionStats,scan:completed[0]?.summary,
     offers:completed.flatMap(e=>e.offers),history:y.queue25?.log,surveys}
 }
 addEventListener('pagehide',()=>{if(!trial&&!feature&&!y.restoring25&&!params.has('study21'))journal?.flush()});
 return {reset,hud,overlay,after,test,report,load,slots,act,manual,surveyReport:()=>scout?.report(),
   get scout(){return scout},get journal(){return journal},get scanning(){return !!scout?.scan},
   get ended(){if(feature)return proof&&(scout.complete||!scout.enabled);return !!(proof&&(y.queue25.completed.length>=(params.has('extended26')?4:2)||!scout.enabled||scout.cycles>=6))}
 }
}
