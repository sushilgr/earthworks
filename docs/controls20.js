import {seat20} from './cab20.js';
import {switches20} from './dash20.js';
export function controlsCab20({canvas,yard,camera,r,notify,dirty,crew,pause,hud,clear,isTrial}){
 const tip=document.getElementById('cabTip20'),t=()=>camera.index===11?yard.truck2:yard.truck;
 let drag,voice,horn;
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 function cancel(){
   if(horn){const h=horn;horn=null;h.gain.setTargetAtTime(0,voice.currentTime,.02)}
   if(drag){drag.s.held='';drag.s.steer=0;drag.s.focus=0;drag=null;dirty()}
   tip.hidden=true;canvas.style.cursor=''
 }
 function blow(){
   voice??=new AudioContext();void voice.resume();
   const a=voice.createGain();a.gain.value=.001;a.gain.exponentialRampToValueAtTime(.055,voice.currentTime+.045);
   a.gain.setTargetAtTime(.0001,voice.currentTime+1.35,.12);
   const low=voice.createBiquadFilter();low.frequency.value=645;a.connect(low).connect(voice.destination);horn=a;
   for(const f of [146.83,184.997,293.66]){
     const x=voice.createOscillator();x.type='sawtooth';x.frequency.value=f;x.connect(a);x.start();x.stop(voice.currentTime+2)
   }
 }
 const driving=['park','ignition','drive','neutral','reverse','wheel','raise','lower','brake','throttle'];
 function press(k){
   if(camera.index<10||isTrial()||document.querySelector('dialog[open]'))return false;
   const truck=t(),s=seat20(truck),v=switches20[k],d=truck.traction19;
   if(!v)return false;
   if(driving.includes(k)){
     if(yard.plan.perimeter){notify('Street dispatch is autonomous · Drive manually in the haul yard');return false}
     if(['drive','reverse'].includes(k)&&Math.abs(truck.speed)>.3&&Math.sign(truck.speed)!==(k==='drive'?1:-1)){notify('Brake before reversing');return false}
     if(yard.order24?.phase==='auto'||yard.order24?.phase==='hold')yard.order24.intervene();
     if(yard.crew)crew(false);
     if(['brake','throttle','raise','lower','wheel'].includes(k))pause(false)
   }
   if(k==='horn')blow();
   if(k==='tc'||k==='abs'){truck.setTraction19({[k]:!d[k+'Enabled']});notify(v.tag+' '+(d[k+'Enabled']?'on':'off'))}
   if(['lamp','wipe','park','ignition','hazard'].includes(k)){s[k]=!s[k];notify(v.label.replace('Start or stop engine','Engine')+(s[k]?' on':' off'))}
   if(k.startsWith('flow')){s.hoist=v.joint-29;notify(v.label)}
   if(k==='display'){s.page=(s.page+1)%4;notify(['Payload · kg','Engine · rpm','Tire slip · %','Trip · m'][s.page])}
   if(['drive','neutral','reverse'].includes(k)){s.range=k==='drive'?1:k==='neutral'?0:-1;notify(v.label+' selected')}
   if(['raise','lower','throttle'].includes(k)&&!s.ignition)notify('Start the engine · O');
   else if(k==='throttle'&&s.park)notify('Release the parking brake · B');
   dirty();hud();return true
 }
 function hover(e){
   if(camera.index<10||isTrial()||drag)return;
   const v=r.pickCab20(e),s=seat20(t()),j=v?.joint||0;
   if(j!==s.focus){s.focus=j;dirty()}
   canvas.style.cursor=v?(v.key==='wheel'?'ew-resize':v.key==='port'||v.key==='starboard'?'move':'pointer'):'grab';
   tip.hidden=!v;
   if(v){tip.textContent=v.label+(v.shortcut?'   ·   '+v.shortcut:'');tip.style.left=clamp(e.clientX,144,innerWidth-144)+'px';tip.style.top=clamp(e.clientY-48,65,innerHeight-44)+'px'}
 }
 canvas.addEventListener('pointerdown',e=>{
   if(camera.index<10||e.button!==0||isTrial())return;
   const v=r.pickCab20(e);if(!v)return;
   e.stopImmediatePropagation();e.preventDefault();
   const k=v.key;
   if(!press(k))return;
   canvas.setPointerCapture(e.pointerId);tip.hidden=true;
   const s=seat20(t());s.held=k;
   const mirror=k==='port'?0:k==='starboard'?1:-1;
   drag={id:e.pointerId,s,k,mirror,x:e.clientX,y:e.clientY,zero:s.mirrors[mirror]?.slice(),steer:t().steer/.48};
 },true);
 canvas.addEventListener('pointermove',e=>{
   if(!drag){if(!e.buttons)hover(e);return}
   if(drag.id!==e.pointerId)return;
   const {k,s,mirror,zero}=drag,u=e.clientX-drag.x,v=e.clientY-drag.y;
   if(k==='wheel')s.steer=clamp(drag.steer-u/Math.max(106,canvas.clientWidth*.115),-1,1);
   if(mirror>=0)s.mirrors[mirror]=[clamp(zero[0]+u*.014,-3,3),clamp(zero[1]+v*.014,-2,2)];
   dirty()
 },true);
 function release(e){if(drag&&e.pointerId===drag.id){e.stopImmediatePropagation();cancel()}}
 for(const k of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(k,release,true);
 canvas.addEventListener('pointerleave',()=>{if(camera.index>=10&&!drag){seat20(t()).focus=0;cancel();dirty()}});
 window.addEventListener('blur',cancel);
 function key(k){
   if(['v','0','q','e','arrowdown','arrowup','[',']'].includes(k)){cancel();seat20(t()).focus=0}
   const pick={b:'park',o:'ignition',l:'lamp',f:'wipe',j:'horn',u:'hazard',m:'display'}[k];
   if(pick){press(pick);return true}
   if(k==='v'||k==='0'){camera.glance(0,0);return true}
   if(k==='q'||k==='e'){camera.glance(k==='q'?.87:-.87,-.13);return true}
   if(k==='arrowdown'){camera.glance(0,-.61,.94);return true}
   if(k==='arrowup'){camera.glance(0,0);return true}
   if(k==='['||k===']'||k==='\\'){const s=seat20(t());s.lean=k==='['?-.118:k===']'?.118:0;dirty();return true}
   return false
 }
 return {key,cancel,press}
}
