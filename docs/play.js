import { createPhysics } from './physics.js';
import { makeRenderer,vec } from './renderer.js';
import { makeSound } from './audio.js';

const $=id=>document.getElementById(id), canvas=$('scene'), op=$('designer'), guide=$('guide');
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),text=(id,s)=>{const e=$(id);if(e.textContent!==String(s))e.textContent=s};
const opts=new URLSearchParams(location.search);
const trial=opts.has('benchmark'), proof=opts.has('study');
let failed=false;
function fail(raw){
 if(failed)return; failed=true;const msg=String(raw?.message||raw);
 $('boot').classList.remove('gone');text('loading','The yard could not start');text('error',msg);$('retry').hidden=false;
}
window.addEventListener('unhandledrejection',e=>fail(e.reason));
window.addEventListener('error',e=>fail(e.message));
const [p,r]=await Promise.all([createPhysics(),makeRenderer(canvas,fail,null)]).catch(e=>{fail(e);throw e});
const sound=makeSound(),keys=new Set(),state=p.state;
let plan={mode:0,material:0,floors:2,bays:3,seed:1729},draft,bonus=0,drag=null;
let paused=false,auto=false,slow=false,audio=false,camera=0,yaw=0,pitch=0,zoom=1,cameraShift=0;
let acc=0,then=0,lastHit=-1,notifyTimer=0,starCount=-1,needRedraw=true;
const labels=['Full swing','Controlled strike','Vertical drop'],mats=['Mixed','Brick','Concrete'];
const icon=path=>'<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>';
function notice(s,ms=2100){text('note',s);$('note').classList.add('show');clearTimeout(notifyTimer);notifyTimer=setTimeout(()=>$('note').classList.remove('show'),ms)}
function soundIcon(){$('sound').innerHTML=icon('M3 9h4l5-4v14l-5-4H3Z '+(audio?'M16 8q4 4 0 8M19 5q7 7 0 14':'M16 9l6 6m0-6-6 6'));$('sound').ariaLabel=audio?'Mute sound':'Enable sound'}
$('sound').onclick=async()=>{try{audio=await sound.enable(!audio);soundIcon()}catch(e){notice('Audio unavailable in this browser')}};
function pause(x){paused=x;$('pause').innerHTML=icon(x?'M7 5l12 7-12 7Z':'M8 5v14M16 5v14');$('pause').ariaLabel=x?'Resume':'Pause';$('pause').classList.toggle('on',x);if(x){keys.clear();sound.reset()}then=0;}
function pilot(x){auto=x;$('cycle').classList.toggle('on',x);$('cycle').querySelector('span').textContent=x?'Take control':'Watch demo';if(x){pause(false);keys.clear()}}
function view(i){camera=i;zoom=1;cameraShift=0;const drop=plan.mode===2;
 yaw=[-1.22,-1.25,-.80,-1.57][i];pitch=[drop?.49:.243,drop?1.18:.18,.47,drop?.87:.08][i];
 text('viewName',['Orbit','Impact','Overview','Front'][i]);needRedraw=true}
function aim(){
 const roof=plan.mode===2,aspect=canvas.clientWidth/canvas.clientHeight;
 const h=roof?plan.floors*2.2:plan.floors*3.12;
 let target=[5.08,1.05,(roof?3.52:4.15)+(plan.floors===3?.76:0)],distance=roof?23.65:22.2;
 if(camera===1){target=roof?[9.48,0,h-.3]:[9.48,3.3,Math.min(2.83,h*.61)];distance=9.8;}
 if(camera===2){target=[5.55,1,3.85];distance=26.7;}
 if(camera===3){target=roof?[9.48,0,h*.65]:[9.48,3.3,h*.47];distance=(roof?12:Math.max(11,h*1.77));}
 distance*=zoom;target[2]+=cameraShift;
 const dir=[Math.cos(pitch)*Math.cos(yaw),Math.cos(pitch)*Math.sin(yaw),Math.sin(pitch)];
 const eye=vec(target,dir,distance);eye[2]=Math.max(.45,eye[2]);
 return {eye,aim:target,fov:Math.max(.347,(camera===0?.483:.403)/aspect)};
}
function reset(next=plan,cam=true){
 plan={...next};p.reset(plan);state.material=plan.material;acc=0;then=0;paused=false;bonus=0;lastHit=-1;starCount=-1;keys.clear();
 pilot(false);pause(false);sound.reset();if(cam)view(0);
 $('note').classList.remove('show');$('readout').classList.remove('show');
 text('label','0'+(plan.mode+1)+' / '+labels[plan.mode].toUpperCase());
 text('objective',['Open the facade','A careful opening','Open the skylight'][plan.mode]);
 text('goal',['Release a quarter of the wall.','Free 6–18 pieces. Spare the rest.','Break through 15% of the deck.'][plan.mode]);
 text('siteSpec',mats[plan.material].toUpperCase()+'  ·  '+plan.floors+' FL  ×  '+plan.bays+' BAYS  ·  SEED '+plan.seed);
 needRedraw=true;hud();
}
function hud(){
 const s=state,mode=plan.mode,goal=mode===1?6:Math.ceil(s.count*(mode===2?.15:.25)),n=s.broken;
 const frac=clamp(n/goal,0,1),score=(n>0?1:0)+(frac>=.50?1:0)+(frac===1&&(mode!==1||n<=18)?1:0);
 if(score!==starCount){
   if(score>starCount&&score>0&&!trial)notice(['','First break','Halfway there','Three stars  ·  Keep exploring'][score]);
   if(mode===1&&n>18&&starCount===3)notice('Wide opening  ·  Try a shorter draw');
   starCount=score;$('stars').innerHTML='<b>'+'★'.repeat(score)+'</b>'+'★'.repeat(3-score);$('stars').ariaLabel=score+' of 3 stars';
 }
 $('progress').style.width=frac*100+'%';text('pieces',n+' / '+s.count+' pieces');text('target',score===3?'Complete':mode===1&&n>18?'Over 18':'Goal '+goal);
 if(s.impacts>0){
   if(lastHit!==s.impacts&&(s.lastImpactJ>180||lastHit<0)){lastHit=s.impacts;
    text('hitTitle','STRIKE  /  '+String(lastHit).padStart(2,'0'));text('energy',s.lastImpactJ<50?'<0.1':(s.lastImpactJ/1000).toFixed(1));
    text('incidence',Math.round(s.lastAngleDeg)+'°');$('readout').classList.add('show');}
   text('damage',s.failedBonds+' broken bonds');
 }
 const hold=keys.has('f')||s.triggerHeld;
 text('drawTitle',hold?mode===2?'Hoisting':'Drawing back':mode===2?'Hold to lift':'Hold to draw');
 text('drawHint',hold?Math.round(100*s.charge)+'%  ·  Release':mode===2?'Release to drop':'Release to strike');
 $('load').style.transform='scaleX('+s.charge+')';
 text('lineSpec','BOOM '+Math.round(s.angle*180/Math.PI)+'°  ·  LINE '+s.cable.toFixed(2)+' m  ·  '+Math.round(s.tension/1000)+' kN');
 for(const b of controls)b.classList.toggle('on',keys.has(b.dataset.key));
}
const controls=[...document.querySelectorAll('[data-key]')];
function hold(k,v){if(v){keys.add(k);if(auto)pilot(false);if(paused)pause(false)}else keys.delete(k)}
for(const b of controls){const k=b.dataset.key;
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);hold(k,true)};
 b.onpointerup=b.onlostpointercapture=b.onpointercancel=()=>hold(k,false);
 b.oncontextmenu=e=>e.preventDefault();
 b.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();hold(k,true)}};
 b.onkeyup=e=>{if(e.key==='Enter')hold(k,false)};
}
$('pause').onclick=()=>pause(!paused);
$('slow').onclick=()=>{slow=!slow;text('slow',slow?'¼×':'1×');$('slow').classList.toggle('on',slow)};
$('restart').onclick=()=>{reset(plan,false);notice('Site restored')};
$('cycle').onclick=()=>{if(!auto&&state.broken>=state.count*.7)reset();pilot(!auto)};
$('camera').onclick=()=>view((camera+1)%4);
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch,cameraShift,e.shiftKey||e.button===2];};
canvas.onpointermove=e=>{if(!drag)return;
 if(drag[5])cameraShift=clamp(drag[4]+(e.clientY-drag[1])*.018,-4.,6.);
 else{yaw=drag[2]-(e.clientX-drag[0])*.006;pitch=clamp(drag[3]+(e.clientY-drag[1])*.005,-.13,1.49)}
 needRedraw=true;
};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>drag=null;
canvas.oncontextmenu=e=>e.preventDefault();
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(clamp(e.deltaY,-160,160)*.0016),.31,1.45);needRedraw=true},{passive:false});
canvas.ondblclick=()=>view(camera);
function diagram(){
 const {floors:f,bays:b,mode:m}=draft,deck=m===2;
 const g=$('blueprint').getContext('2d');g.clearRect(0,0,780,270);g.lineWidth=1;g.strokeStyle='#d5f5fc17';
 for(let i=0;i<780;i+=24)g.strokeRect(i,0,24,270);for(let j=0;j<270;j+=24)g.strokeRect(0,j,780,24);
 const pitch=Math.min(83,172/f),span=pitch*(deck?1.17:.88),ox=390-span*b/2,ground=224;
 g.strokeStyle='#9fbfbb';g.lineWidth=2;g.fillStyle='#f2eee1';g.font='19px ui-monospace,Menlo,monospace';g.textAlign='center';
 g.fillText((f*(deck?2.2:3.12)).toFixed(2)+' m',ox-76,ground-f*pitch/2+6);g.fillText(b+' bays',390,251);
 for(let j=0;j<f;j++){
  const y=ground-(j+1)*pitch;
  g.fillStyle='#aac3bc';g.fillRect(ox-6,y,span*b+12,pitch*.12);
  for(let i=0;i<=b;i++)g.fillRect(ox+i*span-4,y,8,pitch);
  for(let i=0;i<b&&!deck;i++){
    const x=ox+i*span+6,w=span-12;
    const door=j===0&&i===Math.floor(b/2);
    g.fillStyle=['#ba9769','#cc7b51','#879d9a'][draft.material];
    g.fillRect(x,door?y+.15*pitch:y+.68*pitch,w,door?.82*pitch:.29*pitch);
    if(!door){g.strokeRect(x,y+.16*pitch,w,.47*pitch);g.fillStyle='#97b7b3';g.fillRect(x+w/2-1,y+.16*pitch,2,.47*pitch);}
  }
 }
 g.fillStyle='#fbc157';g.fillRect(ox-38,ground,b*span+76,2);
 text('blueLabel',deck?'SLAB  /  SECTION':'FACADE  /  ELEVATION');
}
function updatePlan(){
 for(const [id,k] of [['modes','mode'],['types','material']])Array.from($(id).children).forEach((b,i)=>{b.classList.toggle('active',draft[k]===i);b.setAttribute('aria-pressed',draft[k]===i)});
 for(const k of ['floors','bays'])$(k).value=draft[k];
 for(const b of document.querySelectorAll('[data-adjust]')){const k=b.dataset.adjust,v=draft[k]+Number(b.dataset.n);b.disabled=k==='floors'?v<1||v>3:v<2||v>4}
 diagram();
}
$('config').onclick=()=>{draft={...plan};$('seed').value=plan.seed;keys.clear();sound.reset();updatePlan();op.showModal()};
for(const [id,k] of [['modes','mode'],['types','material']])Array.from($(id).children).forEach((b,i)=>b.onclick=()=>{draft[k]=i;updatePlan()});
for(const b of document.querySelectorAll('[data-adjust]'))b.onclick=()=>{draft[b.dataset.adjust]+=Number(b.dataset.n);updatePlan()};
$('shuffle').onclick=()=>$('seed').value=1+Math.floor(Math.random()*9999);
$('plan').onsubmit=e=>{e.preventDefault();draft.seed=Number($('seed').value);op.close();reset(draft);notice(state.count+' pieces  ·  '+state.bondCount+' bonds')};
$('help').onclick=()=>{keys.clear();sound.reset();guide.showModal()};
for(const b of document.querySelectorAll('.close,.cancel,.ok'))b.onclick=()=>b.closest('dialog').close();
for(const d of [guide,op])d.onclose=()=>{then=0;needRedraw=true;canvas.focus({preventScroll:true})};
for(const [key,action] of [['F','Hold to draw or hoist, release to strike'],['E','Tap to start, tap again to release'],['P','Save a clean PNG of this view'],['U / O','Slew left or right'],['Q / A','Raise or lower the boom'],['W / S','Wind in or pay out line'],['Shift','Fine control'],['Drag / wheel','Orbit or zoom'],['Shift + drag','Adjust view height'],['1 – 4 / V','Orbit, impact, overview, front'],['Space / X','Pause or quarter speed'],['C / R','Configure or reset'],['T / Y','Demo or sound'],['H','Hide or show controls']]){
 const row=document.createElement('div');row.className='row';row.innerHTML='<strong>'+key+'</strong><span>'+action+'</span>';$('shortcuts').append(row);
}
function toggleDraw(){
 if(keys.has('f')){hold('f',false);notice('Released',800)}
 else{hold('f',true);notice('Press E to release',1500)}
}
function getPhoto(){
 r.draw(p,plan,aim(),0);
 return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Frame unavailable')),'image/png'));
}
async function savePhoto(){
 try{
  const photo=await getPhoto(),link=document.createElement('a');link.href=URL.createObjectURL(photo);
  link.download='Earthworks-'+labels[plan.mode].replaceAll(' ','-')+'-'+plan.seed+'-'+state.time.toFixed(2)+'.png';
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000);notice('Photo taken');
 }catch{notice('Photo unavailable')}
}
const map={r:'restart',v:'camera',c:'config',t:'cycle',x:'slow',' ':'pause',y:'sound','?':'help'};
window.addEventListener('keydown',e=>{
 if(op.open||guide.open||e.metaKey||e.altKey||e.ctrlKey)return;
 const k=e.key.toLowerCase();
 if(['f','u','o','w','s','q','a','shift'].includes(k)){e.preventDefault();if(!e.repeat)hold(k,true);return}
 if(map[k]){e.preventDefault();if(!e.repeat)$(map[k]).click();return}
 if(e.repeat)return;
 if('1234'.includes(k)&&k.length===1)view(+k-1);
 if(k==='e')toggleDraw();
 if(k==='p')savePhoto();
 if(k==='h')document.body.classList.toggle('clean');
});
window.addEventListener('keyup',e=>hold(e.key.toLowerCase(),false));
window.addEventListener('blur',()=>{keys.clear();drag=null;sound.reset()});
document.addEventListener('visibilitychange',()=>{then=0;keys.clear();if(document.hidden)sound.reset()});
window.addEventListener('resize',()=>needRedraw=true);

// The browser clock schedules fixed substeps. Never stretch a physics step to fit a slow frame.
let fpsTime=0,fpsN=0,slowWindows=0,fastWindows=0,frames=0,hudClock=0;
let gpuLatency=0,latencyDue=0;
let sample=null,waitUntil=0,recording=false,benchMode=0,finished=false;
const results=[];
function beginRun(t){
 reset({...plan,mode:benchMode,...(opts.has('large')?{floors:3,bays:4,material:1,seed:7727}:{})});pilot(true);then=t;acc=0;recording=true;
 sample={start:t,fences:[],frames:[],cpu:[],physics:[],scales:new Set(),high:0,impacts:[],hidden:false};
 notice(labels[benchMode]+'  ·  Benchmark '+(benchMode+1)+'/3',1250);
}
const snap=n=>Math.round(1000*n)/1000;
function stats(a){
 const v=a.slice().sort((x,y)=>x-y);
 const quantile=p=>snap(v[Math.ceil(p*v.length)-1]);
 return {median:quantile(.5),p95:quantile(.95),p99:quantile(.99),max:snap(v.at(-1))};
}
async function finishRun(t){
 recording=false;waitUntil=Infinity;pause(true);
 const a=sample;
 const w=performance.now();await r.done();const tail=performance.now()-w;
 const elapsed=t-a.start;
 const row={technique:labels[plan.mode],adapter:r.info,antialiasing:4,context:opts.get('suite')||'local',canvas:[canvas.width,canvas.height],scales:[...a.scales],hidden:a.hidden,
  time_s:snap(elapsed/1000),simulation_s:snap(state.time),frames:a.frames.length,avg_fps:snap(1000*a.frames.length/elapsed),
  submitted_to_complete_ms:stats(a.fences),frame_ms:stats(a.frames),cpu_ms:stats(a.cpu),physics_ms:stats(a.physics),drain_ms:snap(tail),
  over_25ms:a.frames.filter(v=>v>25).length,over_50ms:a.frames.filter(v=>v>50).length,
  peak_triangles:a.high,hits:a.impacts,broken:state.broken,failed_bonds:state.failedBonds,layout:{...plan}};
 results.push(row);

 if(++benchMode<3){reset({...plan,mode:benchMode});waitUntil=performance.now()+900;return}
 finished=true;pause(true);const result=document.createElement('dialog');result.id='bench';
 const head=document.createElement('h2');head.textContent='WebGPU benchmark';result.append(head);
 for(const v of results){const line=document.createElement('p');line.textContent=v.technique+'  ·  '+v.avg_fps.toFixed(1)+' FPS  ·  p99 '+v.frame_ms.p99.toFixed(1)+' ms'+(v.hidden?'  ·  Backgrounded':'');result.append(line)}
 const save=document.createElement('button');save.textContent='Save measurements';save.className='ok';save.onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(results,null,2)],{type:'application/json'}));a.download='Earthworks-benchmark.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)};result.append(save);
 const close=document.createElement('button');close.textContent='Return to the yard';close.className='ok';close.onclick=()=>result.close();result.append(close);
 result.onclose=()=>{location.replace(location.pathname)};document.body.append(result);result.showModal();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&recording)sample.hidden=true});
function loop(t){
 if(failed||finished)return;
 if(trial&&!recording&&t>=waitUntil)beginRun(t);
 const raw=then?t-then:0;then=t;
 if(document.hidden||op.open||guide.open){requestAnimationFrame(loop);return}
 const start=performance.now();
 if(!paused){
   acc+=Math.min(.1,raw*.001)*(slow?.25:1)*240;
   let ticks=Math.min(24,Math.floor(acc+.000001));acc-=ticks;
   if(recording)ticks=Math.min(ticks,3600-Math.round(state.time*240));
   const axis=(a,b)=>(Number(keys.has(a))-Number(keys.has(b)))*(keys.has('shift')?.28:1);
   const c={luff:axis('q','a'),winch:axis('w','s'),slew:axis('o','u'),trigger:keys.has('f'),auto};
   const hits=state.impacts;
   if(ticks>0)p.step(ticks,c);
   const elapsed=performance.now()-start;
   if(recording&&raw>0){sample.physics.push(elapsed);if(state.impacts>hits)sample.impacts.push([snap(state.time),snap(state.lastImpactJ)]);}
   if(audio&&ticks)sound.update(state,p.events,c,ticks/240);
   needRedraw=true;
   if(t-hudClock>48||state.impacts!==hits){hud();hudClock=t}
   if(ticks)bonus=ticks/240;else bonus=0;
 }
 if(needRedraw){r.draw(p,plan,aim(),paused?0:bonus);needRedraw=false;}
 if(!paused&&t>=latencyDue){
   latencyDue=t+245;
   const record=recording?sample:null;const before=performance.now();
   r.done().then(()=>{const ms=performance.now()-before;gpuLatency=gpuLatency?gpuLatency*.72+ms*.28:ms;if(record)record.fences.push(ms)});
 }
 if(recording&&raw>0){
   sample.frames.push(raw);sample.cpu.push(performance.now()-start);sample.scales.add(r.scale);
   sample.high=Math.max(sample.high,r.triangles);
   if(state.time>=15-1e-7){hud();finishRun(t);}
 }
 if(!paused&&raw>0){
   frames++;fpsTime+=raw;fpsN++;
   if(fpsTime>=1000){
    const rate=1000*fpsN/fpsTime;text('hz',Math.round(rate));
    // A power-saving display can tick at 30 Hz with an idle GPU. Retain detail in that case.
    slowWindows=rate<56&&gpuLatency>13?slowWindows+1:0;fastWindows=rate>59.6||gpuLatency<8?fastWindows+1:0;
    if(!proof&&slowWindows>=2&&r.scale>.62){r.setScale(Math.max(.62,Math.round((r.scale-.13)*100)/100));slowWindows=fastWindows=0}
    if(!proof&&fastWindows>16&&r.scale<1){r.setScale(Math.min(1,r.scale+.08));fastWindows=0;}
    fpsTime=0;fpsN=0;
   }
 }
 requestAnimationFrame(loop);
}
$('shortcuts').setAttribute('aria-label','Keyboard controls');soundIcon();reset();
if(trial){waitUntil=performance.now()+2300;notice('Warming up the GPU…')}
if(proof){
 reset({...plan,mode:clamp(Number(opts.get('mode'))||0,0,2),material:clamp(Number(opts.get('mat'))||0,0,2)});
 view(clamp(Number(opts.get('camera'))||0,0,3));
 const duration=clamp(+opts.get('study')||0,0,18);let left=Math.round(duration*240);
 while(left>0){const n=Math.min(6,left);p.step(n,{auto:true});left-=n;}
 hud();pause(true);
}
r.draw(p,plan,aim(),0);await r.done();if(!failed)$('boot').classList.add('gone');
requestAnimationFrame(loop);
