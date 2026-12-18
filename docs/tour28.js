import {plan28,soil28} from './soil28.js';
import {shot28} from './strike28.js';
import {swing24} from './contract24.js';
export const city28={lot:1,clearance:1,haul:1,fleet:1,district:1,look:'dappled',weather:'fronts',front:1729};
export function tour28({y,pause,paused,sound,toggle,reset,refresh,handoff,finished}){
 const wrap=document.createElement('section');
 wrap.id='tour28';wrap.setAttribute('aria-label','Live Playground tour');
 wrap.innerHTML=`<div class="top"><a href="./start.html" aria-label="Earthworks main menu"><i></i>Earthworks</a><span>Playground &nbsp; / &nbsp; Live tour</span><button data-act="sound">Sound on</button><a href="./start.html">Exit</a></div>
 <div class="foot"><div><small></small><h1></h1><p></p></div>
 <div class="actions"><button data-act="speed">Slow motion</button><button data-act="pause">Pause</button><button data-act="next">Earthmoving →</button><button class="primary" data-act="play">Take control</button><button class="primary" data-act="start">Start tour</button></div></div>
 <div class="meter"><b></b></div><div class="curtain"></div>`;
 document.body.append(wrap);
 const el=s=>wrap.querySelector(s),btn=k=>el('[data-act="'+k+'"]');
 let slow=false,state='ready',dirt=null,visible=true,wants=true,changing=false,result=null,broken=0;
 const put=(n,v)=>{if(n.textContent!==v)n.textContent=v};
 const buttons=Array.from(wrap.querySelectorAll('button'));
 const active=()=>state==='soil'||state==='city';
 function hud(){
   if(!visible)return;
   const t=y.clock/240,s=state,done=s==='done',ready=s==='ready',live=active(),stop=live&&paused();
   if(wrap.dataset.state!==s){wrap.dataset.state=s;
     btn('speed').hidden=!live;btn('play').hidden=ready;btn('pause').hidden=!live;btn('start').hidden=!ready;btn('next').hidden=s==='soil';
     put(btn('next'),done?'Replay tour':ready?'Skip to terrain':'Earthmoving →');
     put(btn('play'),done?'Play this site':'Take control')
   }
   btn('speed').setAttribute('aria-pressed',String(slow));put(btn('speed'),slow?'Normal speed':'Slow motion');put(btn('pause'),stop?'Resume':'Pause');put(btn('sound'),wants?'Sound on':'Sound off');
   btn('sound').setAttribute('aria-pressed',String(wants));
   const chapter=dirt?'02   /   Earthmoving':'01   /   Demolition';
   put(el('small'),ready?'Two sites   /   About 35 seconds':done?'Tour complete':chapter+(stop?'   ·   Paused':''));
   put(el('h1'),ready?'Move a city block':done?'The site is yours':dirt?dirt.title:t<2.22?'Draw the wrecking ball':t<5.9?'Break through the wall':t<9.3?'Follow the fractures':'Inspect the opening');
   put(el('p'),ready?'Swing through brickwork, excavate a bank and grade the loose fill. Take control at any point.':done?broken+' fragments released   ·   '+result.cutVolumeM3.toFixed(2)+' m³ of terrain reshaped':dirt?dirt.detail+(slow?'   ·   Half speed':''):t<2.22?'Crane   /   Front Street':y.stats.broken+' fragments released'+(rate()<1?'   ·   Half speed':''));
   el('.meter b').style.transform='scaleX('+(done?1:(dirt?12+t:t)/34)+')'
 }
 function rate(){return visible&&active()&&slow?.5:1}
 function pose(){if(!visible)return null;return dirt?dirt.pose():state==='ready'?{eye:[18.2,-16.3,9.2],aim:[-4,6.2,3.51],fov:.35}:shot28(y)}
 function command(){return dirt?dirt.command():swing24(y.clock/4,y.crane.state)}
 async function audio(){if(sound()!==wants)await toggle();wants=sound();hud()}
 async function chapter(toSoil){
   if(changing)return;
   changing=true;slow=false;pause(true);wrap.classList.add('cut');buttons.forEach(b=>b.disabled=true);
   if(toSoil)broken=y.stats.broken;
   await new Promise(r=>setTimeout(r,280));
   state='change';dirt=null;result=null;
   await reset(toSoil?plan28:city28);
   if(toSoil)dirt=soil28(y);else broken=0;
   state=toSoil?'soil':'city';changing=false;buttons.forEach(b=>b.disabled=false);
   pause(false);refresh();wrap.classList.remove('cut')
 }
 function solved(){
   if(!visible)return false;
   if(changing)return true;
   if(state==='city'&&y.clock>=2880){void chapter(true);return true}
   if(state==='soil'&&dirt.done){
     state='done';result=dirt.report();pause(true);refresh();finished?.({broken,...result});return true
   }
   return false
 }
 function act(a){
   if(changing||!visible)return;
   if(a==='start'&&state==='ready'){state='city';void audio();pause(false)}
   if(a==='sound'){wants=!wants;if(state!=='ready')void audio()}
   if(a==='next'){if(state==='ready')void audio();void chapter(state!=='done')}
   if(a==='speed'&&active())slow=!slow;
   if(a==='pause'&&active())pause(!paused());
   if(a==='play'&&state!=='ready'){
     visible=false;wrap.remove();document.body.classList.remove('show27','directed27');
     handoff();return
   }
   refresh()
 }
 wrap.onclick=e=>{const b=e.target.closest('button');if(!b)return;
 if(e.detail)b.blur();act(b.dataset.act)};
 function key(e){
   if(e.repeat||e.target.closest?.('button,a')&&(e.key===' '||e.key==='Enter'))return;
   const a=({' ':'pause','y':'sound','x':'speed','t':'play','enter':state==='ready'?'start':state==='done'?'play':null})[e.key.toLowerCase()];
   if(e.key==='Escape')location.assign('./start.html');
   if(a){e.preventDefault();act(a)}
 }
 return {pose,solved,hud,key,rate,command,get visible(){return visible},get phase(){return state},get transition(){return changing}}
}
