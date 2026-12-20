import {plan28,soil28,bladeStart39} from './soil28.js';
import {shot28,swing34} from './strike28.js';
export const city28={lot:1,clearance:0,haul:0,fleet:0,district:1,look:'dappled',weather:'fronts',front:1729};
const wallNames=['mixed','brick','concrete'];
export function materialTour34(name){
 const material=Math.max(0,wallNames.indexOf(name));
 return {...city28,material,material1:material}
}
export function terrainTour37(name){
 const {material,material1}=materialTour34(name);
 return {...plan28,material,material1}
}
// A frame is a distinct pose submitted in an animation callback. Repeated
// draws and the covered chapter cut do not add samples. Charge the interval
// crossing 12.7 seconds to the excavator, up to first blade contact.
export function tourFrames40(){
 let previous=null,invalid=false,count=0;
 const machines=['Crane','Excavator','Bulldozer'];
 const bins=machines.map(()=>[]);
 return {
   get count(){return count},
   interrupt(){invalid=true},
   add(scene,tick,now,submit=now){
     if(scene==='done')scene='soil';
     if(scene!=='city'&&scene!=='soil')return;
     if(previous?.scene===scene){
       const n=tick-previous.tick;
       if(n===0)return;
       const ms=now-previous.time;
       if(n<0||n%4||ms<=0)invalid=true;
       else bins[scene==='city'?0:previous.tick<3048?1:2].push([ms,n/4-1,submit-previous.submit])
     }
     count++;previous={scene,tick,time:now,submit}
   },
   report(){
     if(invalid)return null;
     const rows=[];
     for(const [i,v] of bins.entries()){
       if(!v.length)continue;
       const ms=v.map(a=>a[0]).sort((a,b)=>a-b);
       const missed=v.reduce((n,a)=>n+a[1],0);
       const peakSubmit=v.reduce((p,a)=>Math.max(p,a[2]),0);
       const fps=1000*ms.length/ms.reduce((s,x)=>s+x,0);
       rows.push({machine:machines[i],fps,p99:ms[Math.ceil(ms.length*.99)-1],max:ms[ms.length-1],missed,peakSubmit})
     }
     return rows
   }
 }
}
export function tour28({y,pause,paused,sound,toggle,reset,prime,refresh,handoff,finished,soilOnly=false,bladeOnly=false,timing=false,display=null}){
 const wrap=document.createElement('section');
 wrap.id='tour28';wrap.setAttribute('aria-label','Live Playground tour');
 wrap.innerHTML=`<div class="top"><a href="./start.html" aria-label="Earthworks main menu"><i></i>Earthworks</a><span>Playground &nbsp; / &nbsp; Live tour</span><button data-act="inspect" aria-expanded="false" aria-controls="physics34" title="Show the physics for this shot · I">Physics</button><button data-act="sound">Sound on</button><a href="./start.html">Exit</a></div>
 <div class="foot"><div><small></small><h1></h1><p></p>
 <div class="wall34" role="group" aria-label="Front wall construction"><span>Wall</span>
 <button data-act="mixed" title="Brick infill with a mixed frame">Mixed</button><button data-act="brick" title="Weaker brick bonds and lower bearing strength">Brick</button><button data-act="concrete" title="A stronger cast wall">Concrete</button></div></div>
 <div class="actions"><button data-act="speed">Slow motion</button><button data-act="pause">Pause</button><button data-act="next">Earthmoving →</button><button class="primary" data-act="play">Take control</button><button class="primary" data-act="start">Start tour</button></div></div>
 <aside id="physics34" hidden><div><strong>Live physics</strong><span></span></div><dl><dt></dt><dd></dd><dt></dt><dd></dd><dt></dt><dd></dd><dt></dt><dd></dd></dl></aside>
 <div class="meter"><b></b></div><div class="curtain"></div>`;
 document.body.append(wrap);
 const el=s=>wrap.querySelector(s),btn=k=>el('[data-act="'+k+'"]');
 let slow=false,state=soilOnly?'soil':'ready',dirt=soilOnly?soil28(y):null;
 let visible=true,wants=!soilOnly,changing=false,result=null,broken=0;
 const put=(n,v)=>{if(n.textContent!==v)n.textContent=v};
 const buttons=Array.from(wrap.querySelectorAll('button'));
 const active=()=>state==='soil'||state==='city';
 const instruments=el('#physics34'),labels=[...instruments.querySelectorAll('dt')],values=[...instruments.querySelectorAll('dd')];
 const heading=instruments.querySelector('span');
 let inspect=false,peak=null,seen=0,window34=0;
 let timer=timing?tourFrames40():null;
 function interrupt(){
   if(visible&&active()&&!changing)timer?.interrupt()
 }
 if(timing)document.addEventListener('visibilitychange',interrupt);
 // Preserve both clocks. The frame table follows the last canvas when the
 // worker received every pose. Also expose upstream stalls and their cost.
 let closing=false,waiting=false;
 function readings(){
   const source=timer?.report();
   if(!source?.length)return null;
   const history=display?.records;
   if(!history?.length)return {rows:source,source};
   const shown=tourFrames40();
   let n=0;
   for(const part of history)for(const r of part.rows){
     shown.add(part.scene,r[0],r[1],r[2]);n++
   }
   const rows=shown.report();
   if(!rows||n!==timer.count||source.length!==rows.length||
      rows.some((r,i)=>r.machine!==source[i].machine||r.missed!==source[i].missed))return null;
   return {rows,source,buffered:true}
 }
 function card(){
   const info=readings();timer=null;
   const panel=document.createElement('aside');
   panel.id='timing40';panel.setAttribute('aria-label','Live tour frame timing');
   if(info){
     const peak=Math.max(...info.source.map(v=>v.peakSubmit));
     const final=Math.max(...info.rows.map(v=>v.peakSubmit));
     const body=info.rows.map(v=>'<tr><th scope="row">'+v.machine+'</th><td>'+v.fps.toFixed(2)+
       '</td><td>'+v.p99.toFixed(1)+'</td><td>'+v.max.toFixed(1)+'</td><td>'+v.missed+'</td></tr>').join('');
     panel.innerHTML='<strong>Frame timing</strong><table><thead><tr><th>Machine</th><th>FPS</th><th>P99</th><th>Max</th><th>Skipped</th></tr></thead><tbody>'+
       body+'</tbody></table>'+(info.buffered?'Buffered canvas':'Direct canvas')+' · Intervals in ms · Fades excluded'+
       (info.buffered?'<br>Longest canvas transfer gap '+final.toFixed(1)+' ms':'')+
       '<br>Longest gap between submissions '+peak.toFixed(1)+' ms'
   }else panel.textContent='Timing interrupted. Replay at normal speed in this tab.';
   wrap.append(panel)
 }
 async function finish(){
   waiting=true;
   if(display?.active)await display.drain();
   if(!visible)return;
   if(timer)card();
   closing=waiting=false;
   refresh();finished?.({broken,...result})
 }
 function submitted(t){
   if(!visible||waiting)return;
   timer?.add(state,y.clock,t,performance.now());
   if(state==='done'&&closing)void finish()
 }
 let selected=wallNames[y.plan.material1]||'mixed';
 const titles={mixed:'Break the infill and watch the lintel drop.',brick:'Watch a local break spread through the upper floors.',concrete:'See how a cast wall responds to two hard strikes.'};
 const choices=el('.wall34');
 function syncWall(){
   for(const k of wallNames)btn(k).setAttribute('aria-pressed',String(k===selected));
   el('.wall34 span').textContent=state==='done'?'Replay with':'Wall'
 }
 async function chooseWall(k){
   if(k===selected||state!=='ready'&&state!=='done')return;
   selected=k;syncWall();
   const url=new URL(location.href);url.searchParams.set('wall',k);history.replaceState(null,'',url);
   if(state==='done')return;
   changing=true;buttons.forEach(b=>b.disabled=true);
   try{await reset(materialTour34(k));pause(true)}
   finally{changing=false;buttons.forEach(b=>b.disabled=false);refresh()}
 }
 function contact34(){
   if(state!=='city')return;
   const k=y.clock>=2076?1:0;
   if(k!==window34){window34=k;peak=null}
   const s=y.cranes[y.plan.lot].state;
   if(s.impacts>seen&&(!peak||s.lastImpactJ>peak.energy)){
     peak={speed:s.lastSpeed,angle:s.lastAngleDeg,energy:s.lastImpactJ};
   }
   seen=s.impacts;
 }
 function gauges(write){
    if(!inspect)return;
    const update=(i,key,value)=>{write(labels[i],key);write(values[i],value)};
    if(!dirt){
      const p=y.cranes[y.plan.lot],f=p.fractureStats,ball=y.crane.state;
      write(heading,peak?'Peak contact  /  '+(window34+1):'Wrecking ball');
      update(0,peak?'Impact speed':'Ball speed',(peak?peak.speed:Math.hypot(...ball.velocity)).toFixed(2)+' m/s');
      update(1,'Normal energy',peak?(peak.energy/1000).toFixed(1)+' kJ':'—');
      update(2,'Angle from normal',peak?peak.angle.toFixed(1)+'°':'—');
      update(3,'Cluster splits',String(f?.splits||0));
    }else{
      const d=y.earth.dozer,e=y.earth.excavator;
      write(heading,y.active===0?'Excavator':'Bulldozer');
      const kg=n=>Math.round(n||0).toLocaleString('en-US')+' kg';
      if(y.active===0){
        update(0,'Bucket load',kg(e.bucketKg));
        update(1,'Soil cut',kg(e.cutKg));
        update(2,'Soil placed',kg(e.placedKg));
        update(3,'Dig resistance',(Math.abs(e.resistanceN||0)/1000).toFixed(1)+' kN');
      }else{
        update(0,'Blade resistance',(Math.abs(d.forceN)/1000).toFixed(1)+' kN');
        const roll=y.earth.blade39;
        if(roll&&bladeOnly){
          update(1,'Rolling layer',kg(roll[0]));
          // Browser cab looks down +X with +Y on the operator's left.
          update(2,'Spilled left',kg(roll[6]));
          update(3,'Spilled right',kg(roll[5]));
        }else{
          update(1,'Ahead of blade',kg(d.wedgeKg));
          update(2,'Blade lift',Math.round(d.lift*100)+' cm');
          update(3,'Track speed',(d.speed||0).toFixed(2)+' m/s');
        }
      }
    }
 }

 function hud(){
   if(!visible||closing)return;
   instruments.hidden=!inspect;btn('inspect').setAttribute('aria-expanded',String(inspect));
   const t=y.clock/240,s=state,done=s==='done',ready=s==='ready',live=active(),stop=live&&paused();
   if(wrap.dataset.state!==s){wrap.dataset.state=s;
     choices.hidden=soilOnly||(!ready&&!done);syncWall();
     btn('speed').hidden=!live;btn('play').hidden=ready;btn('pause').hidden=!live;btn('start').hidden=!ready;btn('next').hidden=s==='soil';
     put(btn('next'),bladeOnly?'Replay blade':soilOnly?'Replay earthmoving':done?'Replay tour':ready?'Skip to terrain':'Earthmoving →');
     put(btn('play'),done?'Play this site':'Take control')
   }
   btn('speed').setAttribute('aria-pressed',String(slow));put(btn('speed'),slow?'Normal speed':'Slow motion');put(btn('pause'),stop?'Resume':'Pause');put(btn('sound'),wants?'Sound on':'Sound off');
   btn('sound').setAttribute('aria-pressed',String(wants));
   const chapter=bladeOnly?'Bulldozer   /   9 seconds':soilOnly?'Earthmoving   /   22 seconds':dirt?'02   /   Earthmoving':'01   /   Demolition';
   put(el('small'),ready?'Two sites   /   About 35 seconds':done?'Tour complete':chapter+(stop?'   ·   Paused':''));
   // Read loads from the solved pose now, but show them alongside its
   // image. Keep buttons and pause feedback on the immediate input path.
   const delayed=display?.active&&live&&!stop&&!changing&&y.clock>(bladeOnly?bladeStart39:0);
   const ops=delayed?[]:null;
   const write=delayed?(n,v)=>ops.push([n,v]):put;
   gauges(write);
   write(el('h1'),ready?'Move a city block':done?'The site is yours':dirt?dirt.title:selected==='brick'&&t>=7.25?(t<9.6?'Follow the falling floors':'Watch the dust roll out'):t<3.27?'Draw the wrecking ball':t<5.92?'Strike the wall':t<8.65?'Line up a second swing':t<10.55?'Strike the pier':'Follow the collapse');
   write(el('p'),ready?titles[selected]+' Then dig and grade the site. Take control at any time.':done&&bladeOnly?Math.round(y.earth.blade39?.[1]||0)+' kg peak rolling layer   ·   '+result.bladePeakKN.toFixed(1)+' kN peak resistance':done?(dirt&&!broken?Math.round(result.peakLoadKg).toLocaleString('en-US')+' kg peak bucket load':broken+' fragments released')+'   ·   '+result.cutVolumeM3.toFixed(2)+' m³ of terrain reshaped':dirt?dirt.detail+(slow?'   ·   Half speed':''):t<3.27?'Crane   /   Front Street':y.stats.broken+' fragments released'+(rate()<1?'   ·   Half speed':''));
   const amount='scaleX('+(done?1:bladeOnly?Math.max(0,(y.clock-bladeStart39)/(5280-bladeStart39)):soilOnly?t/22:(dirt?12+t:t)/34)+')';
   if(delayed)display.overlay(y.clock,()=>{
     for(const [n,v]of ops)put(n,v);
     el('.meter b').style.transform=amount
   });
   else el('.meter b').style.transform=amount
 }
 function rate(){return visible&&active()&&slow?.5:1}
 function pose(){if(!visible)return null;return dirt?dirt.pose():state==='ready'?{eye:[18.2,-16.3,9.2],aim:[-4,6.2,3.51],fov:.35}:shot28(y)}
 function command(){return dirt?dirt.command():swing34(y.clock/4,y.crane.state)}
 async function audio(){if(sound()!==wants)await toggle();wants=sound();hud()}
 async function chapter(toSoil){
   if(changing)return;
   // The completion card may be repainted while its curtain fades.
   // Start a fresh measurement only once the new camera is ready.
   const restart=timing&&(state==='done'||state==='ready');
   if(restart){el('#timing40')?.remove();timer=null}
   changing=true;slow=false;pause(true);buttons.forEach(b=>b.disabled=true);
   if(display?.active&&state==='city'&&y.clock>=2880)await display.drain();
   wrap.classList.add('cut');
   if(toSoil)broken=y.stats.broken;
   await new Promise(r=>setTimeout(r,280));
   display?.arm(state==='done'||state==='ready');
   state='change';dirt=null;result=null;peak=null;seen=window34=0;
   // Use the chosen construction on the second pad too. A fresh world
   // resets every body and contact while preserving immutable wall meshes.
   await reset(toSoil?terrainTour37(selected):materialTour34(selected));
   if(toSoil)dirt=soil28(y);else broken=0;
   pause(true);
   if(bladeOnly){
     const curtain=el('.curtain');
     try{await dirt.toBlade(v=>put(curtain,'Preparing blade pass · '+Math.round(v*100)+'%'))}
     finally{put(curtain,'')}
   }
   // Submit the first view under cover before advancing simulation time.
   state=toSoil?'soil':'city';
   await prime?.();
   if(restart)timer=tourFrames40();
   changing=false;buttons.forEach(b=>b.disabled=false);
   pause(false);refresh();wrap.classList.remove('cut')
 }
 function solved(){
   if(!visible)return false;
   if(changing)return true;
   contact34();
   if(state==='city'&&y.clock>=2880){void chapter(true);return true}
   if(state==='soil'&&dirt.done){
     closing=true;state='done';result=dirt.report();pause(true);refresh();return true
   }
   return false
 }
 function act(a){
   if(changing||closing||!visible)return;
   if(wallNames.includes(a)){void chooseWall(a);return}
   if(a==='start'&&state==='ready'){state='city';void audio();pause(false)}
   if(a==='sound'){wants=!wants;if(state!=='ready')void audio()}
   if(a==='next'){if(state==='ready')void audio();void chapter(soilOnly||state!=='done')}
   if(a==='inspect')inspect=!inspect;
   if(a==='speed'||a==='pause'){interrupt();display?.suspend()}
   if(a==='speed'&&active())slow=!slow;
   if(a==='pause'&&active())pause(!paused());
   if(a==='play'&&state!=='ready'){
     if(timing)document.removeEventListener('visibilitychange',interrupt);
     visible=false;wrap.remove();document.body.classList.remove('show27','directed27');
     handoff();return
   }
   refresh()
 }
 wrap.onclick=e=>{const b=e.target.closest('button');if(!b)return;
 if(e.detail)b.blur();act(b.dataset.act)};
 function key(e){
   if(e.repeat||e.target.closest?.('button,a')&&(e.key===' '||e.key==='Enter'))return;
   const a=({' ':'pause','y':'sound','i':'inspect','x':'speed','t':'play','enter':state==='ready'?'start':state==='done'?'play':null})[e.key.toLowerCase()];
   if(e.key==='Escape')location.assign('./start.html');
   if(a){e.preventDefault();act(a)}
 }
 async function prepareBlade(progress){
   if(!bladeOnly)return;
   changing=true;
   try{await dirt.toBlade(progress)}finally{changing=false}
 }
 return {pose,solved,hud,key,rate,command,prepareBlade,submitted,get visible(){return visible},get phase(){return state},get transition(){return changing}}
}
