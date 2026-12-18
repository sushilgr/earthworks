import {mountFeature27} from './feature27.js';
import {director27} from './director27.js';
const time=t=>[Math.floor(t/14400),Math.floor(t/240)%60].map(n=>String(n).padStart(2,'0')).join(':');
const stages={prepare:'Fold the arm',drive:'Approach the pile',aim:'Line up the bucket',bite:'Cut into the pile',scoop:'Gather the rubble',curl:'Curl the bucket',lift:'Lift the load',back:'Return to the bay',wait:'Check the bay',swing:'Slew to the truck',over:'Align over the bed',release:'Load the truck',weigh:'Check the payload',retract:'Retract the stick',return:'Return to station',park:'Stow the arm',haul:'Haul to the recycler',tip:'Tip the load',lower:'Lower the bed',align:'Line up the tracks',approach:'Approach the rubble',push:'Clear the lane',withdraw:'Back away',parking:'Park the blade'};
export function showcase27({yard:y,camera,shift,trial,pause,paused,sound,toggleSound,refresh,reset,notify,params}){
 const director=director27(y,matchMedia('(prefers-reduced-motion: reduce)').matches);
 const main=document.body,ui=mountFeature27(main,{onAction:action});
 const back=document.createElement('div');
 back.id='rejoin27';back.hidden=true;
 back.innerHTML='<span>Front Street</span><button>Return to contract</button>';main.append(back);
 const root=main.querySelector('.feature27');
 let phase=trial?'running':'ready',film=true,visible=true,busy=false,wantSound=!trial,reason='',round=1,manual=false;
 function sync(){
   main.classList.toggle('show27',visible);main.classList.toggle('directed27',film&&visible);
   root.style.display=visible?'':'none';back.hidden=visible;
   camera.release();camera.view(5);refresh()
 }
 function begin(){
   const s=shift.scout,j=y.order24;
   if(!s.arm()||!j.strike()){s.disarm();phase='held';reason='The crane needs a fresh start';pause(true);refresh();return}
   phase='running';pause(false);sync()
 }
 async function restart(){
   if(busy)return;
   busy=true;pause(true);phase='ready';manual=false;reason='';director.reset();
   try{await reset();round++;begin()}finally{busy=false}
 }
 function take(){
   const j=y.order24;
   shift.manual();visible=false;manual=true;
   if(j.phase==='auto'||j.phase==='hold')j.intervene();
   if(j.shot>=0)j.stopStrike();
   if(j.phase==='picking')j.cancel();
   pause(true);sync();notify('Space to move · Choose Return to contract to hand back')
 }
 function rejoin(){
   if(busy)return;
   const j=y.order24,s=shift.scout,q=y.queue25;
   if(!q||!j||y.plan.lot!==1||y.travel){notify('Return to the Front Street contract site first');return}
   if(j.phase==='selected'||j.phase==='picking')j.cancel();
   if(j.phase==='manual'||j.phase==='hold'){
     if(!j.resume()){notify('Clear the approach or cancel the job first');return}
   }
   if(!q.current&&q.pending.length){notify('Complete or remove waiting orders before returning');return}
   visible=true;phase='running';reason='';director.reset();sync();
   if(s.complete){solved();return}
   if(!q.current&&j.shot<0&&!y.stats.broken&&j.phase==='ready'){begin();return}
   if(!q.current&&!s.enabled&&!s.arm()){phase='held';reason='Check the approach';pause(true);refresh();return}
   pause(false);refresh()
 }
 back.querySelector('button').onclick=()=>shift.journal.atBoundary(rejoin);
 async function audio(){
   if(wantSound!==sound())await toggleSound();
   wantSound=sound();refresh()
 }
 function action(k){
   if(busy||trial)return;
   if(k==='exit'){pause(true);location.assign('./start.html');return}
   if(k==='sound'){wantSound=!wantSound;if(phase!=='ready')void audio();refresh();return}
   if(k==='start'&&phase==='ready'){
     if(wantSound!==sound())void audio();begin();return
   }
   if(k==='again'||k==='retry'){if(wantSound!==sound())void audio();void restart();return}
   if(k==='manual'){shift.journal.atBoundary(take);return}
   if(k==='camera'){film=!film;director.reset();sync();return}
   if(k==='pause'&&phase==='running'){pause(!paused());refresh()}
 }
 function key(e){
   if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
   if(e.target.closest?.('button')&&[' ','Enter'].includes(e.key)&&e.target.matches(':focus-visible'))return;
   const k=({' ':'pause',v:'camera',t:'manual',y:'sound',escape:'exit',enter:phase==='ready'?'start':phase==='complete'?'again':phase==='held'?'retry':''})[e.key.toLowerCase()];
   if(k){e.preventDefault();action(k)}
 }
 function jReady(s,q){
   if(!manual||s.enabled||s.complete||y.order24.phase!=='auto')return true;
   return !q.current
 }
 function solved(){
   if(phase!=='running')return phase==='complete'||phase==='held';
   const s=shift.scout,q=y.queue25;
   if(!jReady(s,q))return false;
   if(s.complete&&y.stats.broken>0&&q.completed.some(r=>r.kind==='dig'&&r.creditedKg>0)&&q.completed.some(r=>r.kind==='push'&&r.creditedKg>0)){
     phase='complete'
   }else if(manual&&!s.enabled&&s.canArm()&&y.order24.phase==='complete'&&s.arm())return false;
   else if(!s.enabled||y.clock>42000){
     reason=y.order24.reason||q.reason||s.state()||'Check the work area';
     if(s.enabled)s.disarm('Time limit reached');phase='held'
   }else return false;
   if(!trial){pause(true);refresh()}return true
 }
 function hud(){
   const q=y.queue25,j=y.order24,s=shift.scout;
   if(!q||!s||!j)return;
   const dig=q.completed.find(r=>r.kind==='dig'),push=q.completed.find(r=>r.kind==='push');
   const step=dig?2:y.clock>=2400||q.current?1:0;
   let title='Front Street',detail='Break the wall, deliver a load and clear the approach.';
   if(phase==='running'){
     if(s.recovering){title='Adjusting the approach';detail=s.state()}
     else if(y.survey25){title=dig?'Find a blade pass':'Survey the pile';detail='RGB + depth   /   '+s.scan.stats.frames+' of 8 exposures'}
     else if(q.current){
       title=stages[j.stage]||'Check the load';
       const unit=j.route?'Truck 01':q.current.kind==='dig'?'Excavator':'Bulldozer';
       detail=unit+'   /   '+q.current.zone[0].toUpperCase()+q.current.zone.slice(1)+'   /   '+Math.round(q.current.kg)+' kg marked'
     }else if(j.shot>=0||y.clock<2400){title=y.clock<390?'Draw the ball':y.clock<1440?'Open the wall':'Hoist clear';detail=y.stats.broken?y.stats.broken+' loose fragments':'Wrecking crane   /   Full swing'}
     else{title=dig?'Load delivered':'Check the work pad';detail=s.state()}
   }
   if(phase==='complete'){title='Approach cleared';detail='Truck back at the bay. Blade parked.'}
   if(phase==='held'){title='Crew on hold';detail=reason}
   ui.update({phase,step,title,detail,time:time(y.clock),delivered:dig?.creditedKg||0,cleared:push?.creditedKg||0,paused:paused(),sound:wantSound,film})
 }
 function pose(){
   if(!visible)return null;
   if(y.survey25||film)return director.view(phase);
   return null
 }
 function report(){return {phase,manual,round,audio:sound(),directed:film,reason,...director.report()}}
 sync();return {key,pose,solved,hud,report,get shot(){return director.shot},get visible(){return visible},get phase(){return phase}}
}
