import {makeRenderer} from './renderer.js';
import {createEarth} from './earth.js';
const $=id=>document.getElementById(id);
const sat=n=>Math.min(1,Math.max(0,n)), clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const text=(id,s)=>{const e=$(id);if(e.textContent!==String(s))e.textContent=s};
const svg=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
const kg=x=>Math.round(x).toLocaleString('en-US')+' kg';
const cm=x=>Math.round(x*100)+' cm';
const snap=n=>Math.round(n*1000)/1000;
function stats(a){
 const v=a.slice().sort((a,b)=>a-b),q=p=>snap(v[Math.max(0,Math.ceil(p*v.length)-1)]||0);
 return {median:q(.5),p95:q(.95),p99:q(.99),max:q(1)}
}
export async function run(machine,opts){
 const dig=machine==='excavator',canvas=$('scene'),guide=$('guide'),trial=opts.has('benchmark');
 let failed=false;
 function fail(e){if(failed)return;failed=true;$('boot').classList.remove('gone');text('loading','The pad could not start');text('error',String(e?.message||e));$('retry').hidden=false}
 window.addEventListener('unhandledrejection',e=>fail(e.reason));window.addEventListener('error',e=>fail(e.message));
 document.body.classList.add('earth');
 const r=await makeRenderer(canvas,fail,null,machine),p=await createEarth(r.dev);
 const s=p.state,keys=new Set(),plan={marker:[0,0,0,1]};
 const tasks=dig?[
    ['Fill the stockpile','Lift 900 kg and tip 1,200 kg inside the ring.'],
    ['A level scoop','Lift 650–1,150 kg above 1.3 m and hold it for a second.'],
    ['Double delivery','Land 2,200 kg in the ring over several trips.']
 ]:[
    ['Level the ridge','Lower the marked crest by 45 cm and let it settle.'],
    ['A light touch','Lower the crest by 15–35 cm. Hold that grade for a second.'],
    ['Heavy push','Push 18 t in total and lower the crest by 40 cm.']
 ];
 const tasksDialog=document.createElement('dialog');tasksDialog.id='jobs';
 tasksDialog.innerHTML='<div class="row"><h2>Choose a task</h2><button class="close" aria-label="Close tasks">×</button></div><p class="brief">Start with a fresh plot. Explore freely after each task.</p>'+tasks.map(([name,goal],i)=>'<button class="job" data-job="'+i+'"><span class="num">0'+(i+1)+'</span><span><strong>'+name+'</strong><em>'+goal+'</em></span></button>').join('')+'<button class="ok">Back to the yard</button>';
 document.body.append(tasksDialog);
 let task=clamp(Math.trunc(Number(opts.get('task'))||1),1,3)-1,score=0,held=0,complete=false,finished=false,then=0,acc=0,auto=false,slow=false,paused=false;
 let dirty=true,cam=0,zoom=1,pitch=0,yaw=0,height=0,drag=null,sound=null,audio=false,notifyTimer=0,lastSound=0;
 let lastDraw=0,hudDue=0,submitted=0,roundtrip=0,slows=0,fast=0,ms=0,frames=0,ready=false;
 const closeEnough=(a,b)=>Math.abs(a-b)<.000001;
 const controls=[['Drive','w','s','Forward','Reverse'],['Steer','a','d','Left','Right'],...(dig?[
   ['Slew','q','e','Swing left','Swing right'],['Boom','i','k','Raise','Lower'],['Stick','j','l','Pull in','Extend'],['Bucket','u','o','Curl','Open']
 ]:[['Blade','i','k','Raise','Lower'],['Tilt','j','l','Lower left','Lower right']])];
 document.querySelector('.switches').innerHTML=controls.map(([name,a,b,c,d])=>'<div><span>'+name+'</span><div>'+[a,b].map((k,i)=>'<button data-key="'+k+'" title="'+name+' · '+(i?d:c)+'" aria-label="'+name+' '+(i?d:c)+'">'+k.toUpperCase()+'</button>').join('')+'</div></div>').join('');
 $('draw').querySelector('svg').remove();$('draw').title='Hold for guided operation, release to stop the guide';
 $('readout').innerHTML='<small id="hitTitle"></small><div><b id="energy"></b> <span class="unit" id="unit"></span></div><p id="damage"></p>';
 $('readout').classList.add('show');
 const hotkeys=Array.from(document.querySelectorAll('[data-key]')),machineKeys=hotkeys.map(b=>b.dataset.key);
 guide.querySelector('h2').textContent=dig?'Excavator controls':'Bulldozer controls';
 const hints=guide.querySelectorAll('p');
 hints[0].textContent=dig?'Lower the teeth into the bank, pull the stick in and curl. Raise the boom, slew toward the ring and open the bucket.':'Lower the blade to the foot of the ridge and ease forward. Raise it as the pile builds, then reverse with the blade clear.';
 hints[1].textContent='Hold F to follow a guided pass. Release to stop the guide. Touch a machine control to take over. T runs the full cycle. R restores the original ground.';
 $('shortcuts').innerHTML=[...controls.map(([name,a,b,c,d])=>[a.toUpperCase()+' / '+b.toUpperCase(),name+' · '+c+' / '+d]),['Shift','Fine adjustment'],['1 – 4 / V','Change camera'],['Drag / wheel','Orbit / zoom'],['Shift + drag','Change view height'],['Space / X','Pause / quarter speed'],['C / R','Tasks / reset'],['H / P / Y','Hide controls / photo / sound']].map(([k,v])=>'<div class="row"><strong>'+k+'</strong><span>'+v+'</span></div>').join('');
 function notice(msg,ms=2100){clearTimeout(notifyTimer);text('note',msg);$('note').classList.add('show');notifyTimer=setTimeout(()=>$('note').classList.remove('show'),ms)}
 function view(i){
    cam=i;zoom=1;height=0;
    yaw=(dig?[-1.04,-.95,-1.38,-2.62]:[-.82,.44,-1.47,-2.78])[i];
    pitch=(dig?[.285,.24,.91,.36]:[.31,.21,.99,.38])[i];
    text('viewName',[ 'Orbit',dig?'Bucket':'Blade','Overview','Follow'][i]);dirty=true;
 }
 function aim(){
    const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);
    const [tx,ty,tz]=s.tip;
    let focus=dig?[s.x+2.35+.18*(tx-s.x),s.y+.34*(ty-s.y),s.z+2.51]:[s.x+2.1*Math.cos(s.yaw),s.y+2.1*Math.sin(s.yaw),s.z+1.28];
    let distance=dig?16.35:12.72;
    if(cam===1){focus=dig?[tx-.3*s.forward[0],ty-.3*s.forward[1],Math.max(.54,tz+.45)]:[tx+.35*Math.cos(s.yaw),ty+.35*Math.sin(s.yaw),Math.max(.87,tz+.68)];distance=dig?6.5:7.95}
    if(cam===2){focus=dig?[s.x*.35+3.8,s.y*.4+2.66,.31]:[s.x*.4+3.5,s.y*.5,.4];distance=dig?20.8:17.5}
    if(cam===3){focus=[s.x+2.7*s.forward[0],s.y+2.7*s.forward[1],s.z+(dig?1.8:1.04)];distance=dig?14.6:11.9}
    const y=yaw+(cam===3?s.yaw+(dig?s.slew:0):0), d=distance*zoom;
    focus[2]+=height;
    const eye=[focus[0]+Math.cos(y)*Math.cos(pitch)*d,focus[1]+Math.sin(y)*Math.cos(pitch)*d,Math.max(.4,focus[2]+Math.sin(pitch)*d)];
    return {eye,aim:focus,fov:Math.max(cam===1?.365:.335,(cam===1?.40:dig?.488:.455)/aspect)}
 }
 function pause(v){paused=v;then=0;$('pause').innerHTML=svg(v?'M7 5l12 7-12 7Z':'M8 5v14M16 5v14');$('pause').ariaLabel=v?'Resume':'Pause';$('pause').classList.toggle('on',v);if(v){keys.clear();sound?.reset()};dirty=true}
 function pilot(v){auto=v;$('cycle').classList.toggle('on',v);$('cycle').querySelector('span').textContent=v?'Take control':'Watch demo';if(v){keys.clear();pause(false)}}
 function reset(next=task,resetView=true){
   p.reset(machine);task=next;then=acc=score=held=lastSound=lastDraw=0;complete=false;dirty=true;keys.clear();pilot(false);pause(false);sound?.reset();
   if(resetView)view(0);
   plan.marker=dig?[s.targetX,s.targetY,s.targetR,1]:[6.3,0,1.92,1];
   document.querySelector('.mission').classList.remove('done');$('note').classList.remove('show');
   text('objective',tasks[task][0]);text('goal',tasks[task][1]);text('label','0'+(task+1)+' / '+(dig?'EXCAVATION':'EARTHMOVING'));hud();
 }
 function evaluate(dt){
   if(complete)return;
   const good=dig?s.bucketKg>=650&&s.bucketKg<=1150&&s.tip[2]>=1.3:s.ridgeDrop>=.15&&s.ridgeDrop<=.35;
   if(task===1){
     held=good?held+dt:0;
     score=(dig?s.bucketKg>=650:s.ridgeDrop>=.15)?.30:0;
     if(good)score=.5+.5*sat(held);
   }else if(dig){
     score=task===0?.35*sat(s.peakLoad/900)+.65*sat(s.placedKg/1200):sat(s.placedKg/2200);
   }else{
     const lowered=task===0?.45:.40;
     const clear=s.ridgeDrop>=lowered&&(task===0||s.pushedKg>=18000);
     held=clear?held+dt:0;
     score=(task===0?.85:.40)*sat(s.ridgeDrop/lowered)+(task===2?.45*sat(s.pushedKg/18000):0)+.15*sat(held/.65);
   }
   if(score>=.999999){complete=true;score=1;document.querySelector('.mission').classList.add('done');if(!trial)notice('Three stars  ·  Choose your next task with C',3600);}
 }
 function hud(){
   const stars=complete?3:(score>=.47?2:score>=.18?1:0);
   if($('stars').dataset.count!==String(stars)){$('stars').dataset.count=stars;$('stars').innerHTML='<b>'+'★'.repeat(stars)+'</b>'+'★'.repeat(3-stars);$('stars').ariaLabel=stars+' of 3 stars'}
   $('progress').style.width=(score*100).toFixed(2)+'%';
   text('pieces',task===1?(dig?kg(s.bucketKg):cm(s.ridgeDrop))+'  ·  '+Math.min(1,held).toFixed(1)+' s':dig?kg(s.placedKg)+' placed':task===2?(s.pushedKg/1000).toFixed(1)+' t moved':cm(Math.abs(s.ridgeDrop))+(s.ridgeDrop<-.005?' higher':' lower'));
   text('target',complete?'Complete':task===1?'Hold 1 s':dig?(task===0?'1,200 kg':'2,200 kg'):task===2?'18 t':'45 cm');
   text('hitTitle',dig?'BUCKET LOAD':'BLADE FORCE');text('energy',dig?Math.round(s.bucketKg).toLocaleString('en-US'):(Math.abs(s.forceN)/1000).toFixed(1));text('unit',dig?'kg':'kN');
   text('damage',dig?'Reach '+Math.hypot(s.tip[0]-s.x,s.tip[1]-s.y).toFixed(1)+' m  ·  '+Math.round(180*s.slew/Math.PI)+'°':cm(s.lift)+' lift  ·  '+(s.speed*3.6).toFixed(1)+' km/h');
   const phase=s.cycleTime%17;
   const stage=dig?phase<3?'Approach':phase<5.3?'Scoop':phase<6.9?'Lift':phase<9?'Swing':phase<13?'Tip':'Return':phase<1.6?'Approach':phase<7.9?'Push':phase<9.6?'Lift':'Reverse';
   text('drawTitle',auto?'Guided pass':keys.has('f')?stage:'Hold to assist');text('drawHint',auto?stage:keys.has('f')?'Release to stop':dig?'Dig, swing & tip':'Push & grade');
   $('load').style.transform='scaleX('+phase/17+')';
   for(const b of hotkeys)b.classList.toggle('on',keys.has(b.dataset.key));
   text('siteSpec',(s.backend==='WebGPU'?'GPU SOIL':'CPU SOIL')+'   /   28 × 28 m    ·    '+(dig?'BANK 01':'RIDGE 02'));
   text('lineSpec',dig?'CUT  '+(s.cutKg/1650).toFixed(2)+' m³    ·    IN FLIGHT  '+kg(s.airKg):'BLADE  '+(s.tilt*180/Math.PI).toFixed(1)+'°    ·    MOVED  '+(s.pushedKg/1000).toFixed(2)+' t');
 }
 function openModal(d){keys.clear();then=0;sound?.reset();d.showModal()}
 $('config').onclick=()=>{for(const b of tasksDialog.querySelectorAll('.job')){const on=Number(b.dataset.job)===task;b.classList.toggle('sel',on);b.setAttribute('aria-pressed',on)}openModal(tasksDialog)};
 for(const b of tasksDialog.querySelectorAll('.job'))b.onclick=()=>{tasksDialog.close();reset(Number(b.dataset.job));notice(tasks[task][0])};
 $('help').onclick=()=>openModal(guide);
 for(const d of [guide,tasksDialog]){
    d.onclose=()=>{then=0;dirty=true;canvas.focus({preventScroll:true})};
    for(const b of d.querySelectorAll('.close,.ok'))b.onclick=()=>d.close();
 }
 $('pause').onclick=()=>pause(!paused);
 $('restart').onclick=()=>{reset(task,false);notice('Original ground restored')};
 $('slow').onclick=()=>{slow=!slow;text('slow',slow?'¼×':'1×');$('slow').classList.toggle('on',slow)};
 $('cycle').onclick=()=>pilot(!auto);
 $('camera').onclick=()=>view((cam+1)%4);
 function soundIcon(){$('sound').innerHTML=svg('M3 9h4l5-4v14l-5-4H3Z '+(audio?'M16 8q4 4 0 8M19 5q7 7 0 14':'M16 9l6 6m0-6-6 6'));$('sound').ariaLabel=audio?'Mute sound':'Enable sound'}
 $('sound').onclick=async()=>{try{if(!sound)sound=(await import('./motor.js')).makeMotor();audio=await sound.enable(!audio);soundIcon()}catch(e){notice('Audio unavailable in this browser')}};
 function hold(k,on){
  if(on){keys.add(k);if(auto&&k!=='shift')pilot(false);if(paused)pause(false)}else keys.delete(k);
  hudDue=0;
 }
 for(const b of hotkeys){
  const k=b.dataset.key;
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);hold(k,true)};
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>hold(k,false);
  b.oncontextmenu=e=>e.preventDefault();b.onkeydown=e=>{if(e.key==='Enter')hold(k,true)};b.onkeyup=e=>{if(e.key==='Enter')hold(k,false)};
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch,height,e.shiftKey||e.button===2]};
 canvas.onpointermove=e=>{if(!drag)return;
   if(drag[5])height=clamp(drag[4]+(e.clientY-drag[1])*.016,-3.5,5);
   else{yaw=drag[2]-(e.clientX-drag[0])*.006;pitch=clamp(drag[3]+(e.clientY-drag[1])*.005,-.11,1.47)}
   dirty=true};
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>drag=null;
 canvas.oncontextmenu=e=>e.preventDefault();canvas.ondblclick=()=>view(cam);
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(clamp(e.deltaY,-160,160)*.0016),.32,1.9);dirty=true},{passive:false});
 function draw(dt,photo=false){
   plan.marker[3]=photo||document.body.classList.contains('clean')?0:complete?.58:1;
   r.draw(p,plan,aim(),dt);
 }
 function shot(){draw(0,true);dirty=true;return new Promise((ok,bad)=>canvas.toBlob(b=>b?ok(b):bad(Error('No photo')),'image/png'))}
 function save(bytes,name){const a=document.createElement('a');a.href=URL.createObjectURL(bytes);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
 const actions={r:'restart',c:'config',t:'cycle',v:'camera',' ':'pause',x:'slow',y:'sound','?':'help'};
 window.addEventListener('keydown',e=>{
    if(guide.open||tasksDialog.open||e.metaKey||e.altKey||e.ctrlKey||trial)return;
    const k=e.key.toLowerCase();
    if(machineKeys.includes(k)||k==='shift'){e.preventDefault();if(!e.repeat)hold(k,true);return}
    if(actions[k]){e.preventDefault();if(!e.repeat)$(actions[k]).click();return}
    if(e.repeat)return;
    if(/^[1-4]$/.test(k))view(+k-1);
    if(k==='h'){document.body.classList.toggle('clean');dirty=true}
    if(k==='p')shot().then(b=>save(b,'Earthworks-'+machine+'-'+s.time.toFixed(2)+'.png')).catch(()=>notice('Unable to capture view'));
 });
 window.addEventListener('keyup',e=>hold(e.key.toLowerCase(),false));
 window.addEventListener('blur',()=>{keys.clear();sound?.reset();drag=null});
 window.addEventListener('resize',()=>dirty=true);
 document.addEventListener('visibilitychange',()=>{keys.clear();then=0;if(document.hidden){sound?.reset();if(sample)sample.hidden=true}});
 function command(){
   const axis=(a,b)=>(Number(keys.has(a))-Number(keys.has(b)))*(keys.has('shift')?.32:1);
   const manual=machineKeys.some(k=>k!=='f'&&keys.has(k));
   return {auto:!manual&&(auto||keys.has('f')),holdCycle:!manual,throttle:axis('w','s'),steer:axis('d','a'),slew:axis('e','q'),boom:axis('i','k'),stick:axis('l','j'),curl:axis('o','u'),lift:axis('i','k'),tilt:axis('l','j')}
 }
 let sample=null,warmup=Infinity;
 function begin(t){
  reset(0);pilot(true);then=t;sample={start:t,frames:[],work:[],lag:[],time:[],scales:new Set(),hidden:false,drawn:[],maxMass:0,points:0,triangles:0};
  notice('Measuring a 17-second pass',1300);
 }
 async function finish(t){
  finished=true;pause(true);const a=sample;sample=null;await r.done();
  const row={technique:dig?'Excavator':'Bulldozer',context:opts.get('suite')||'manual',adapter:r.info,canvas:[canvas.width,canvas.height],scales:[...a.scales],antialiasing:4,
   hidden:a.hidden,frames:a.frames.length,time_s:snap((t-a.start)/1000),simulation_s:snap(s.time),avg_fps:snap(1000*a.frames.length/(t-a.start)),frame_ms:stats(a.frames),submit_ms:stats(a.work),step_elapsed_ms:stats(a.time),behind_ticks:stats(a.lag),over_25ms:a.frames.filter(x=>x>25).length,over_50ms:a.frames.filter(x=>x>50).length,
   scene_triangles:a.triangles,scenery:r.culled,visible_scenery:stats(a.drawn),backend:s.backend,gpu_batches:s.gpuPasses,fallbacks:s.gpuFallbacks,gpu_error:s.gpuError,gpu_ms:snap(s.gpuTotalMs),peak_points:a.points,peak_mass_error_kg:a.maxMass,
   placed_kg:snap(s.placedKg),peak_bucket_kg:snap(s.peakLoad),ridge_drop_m:snap(s.ridgeDrop),pushed_kg:snap(s.pushedKg),completed:complete};

  const box=document.createElement('dialog');box.id='bench';box.innerHTML='<h2>'+row.technique+' benchmark</h2><p>'+row.avg_fps.toFixed(1)+' FPS  ·  p99 '+row.frame_ms.p99+' ms</p><p>'+row.gpu_batches+' GPU soil updates  ·  '+row.fallbacks+' fallbacks</p><p>'+(dig?kg(s.placedKg)+' in the stockpile':cm(s.ridgeDrop)+' crest reduction')+'  ·  '+row.simulation_s+' s simulated</p><button id="report" class="ok">Save measurements</button><button id="next" class="ok">Benchmark '+(dig?'bulldozer':'excavator')+'</button><button class="ok" id="return">Return to yard</button>';
  document.body.append(box);box.showModal();$('report').onclick=()=>save(new Blob([JSON.stringify(row,null,2)],{type:'application/json'}),'Pier06-'+machine+'.json');
  $('next').onclick=()=>location.replace('?machine='+(dig?'dozer':'excavator')+'&benchmark');$('return').onclick=()=>box.close();box.onclose=()=>location.replace('?machine='+machine)
 }
 function loop(t){
   if(failed||finished)return;
   if(document.hidden||guide.open||tasksDialog.open){then=0;requestAnimationFrame(loop);return}
   if(trial&&!sample&&t>=warmup&&!p.busy)begin(t);
   const raw=then?t-then:0;then=t;
   const start=performance.now();
   if(!paused){
    acc=Math.min(54,acc+Math.min(100,raw)*.24*(slow?.25:1));
    let ticks=Math.min(12,Math.floor(acc+.00001));
    if(sample)ticks=Math.min(ticks,4080-Math.round(s.time*240));
    if(!p.busy&&ticks>0){
      acc-=ticks;
      const input=command(),a=sample,version=s.generation,stepStart=performance.now();
      p.step(ticks,input).then(()=>{
        if(s.generation!==version)return;
        if(a){a.time.push(performance.now()-stepStart);a.points=Math.max(a.points,p.particles.length/8);a.maxMass=Math.max(a.maxMass,Math.abs(s.massErrorKg));}
        evaluate(ticks/240);if(audio&&!paused)sound.update(s,input,ticks/240);dirty=true;
      }).catch(fail);
    }
    if(t>=hudDue){hud();hudDue=t+52}
   }
   if(dirty||!paused){
     draw(Math.max(0,s.time-lastDraw));lastDraw=s.time;dirty=false;
   }
   if(!paused&&t>submitted){
     submitted=t+280;const q=performance.now();r.done().then(()=>{roundtrip=roundtrip*.65+(performance.now()-q)*.35})
   }
   if(sample&&raw>0){
     sample.frames.push(raw);sample.work.push(performance.now()-start);sample.lag.push(acc);sample.drawn.push(r.culled.drawn);sample.triangles=Math.max(sample.triangles,r.triangles);sample.scales.add(r.scale);
     if(!p.busy&&s.time>=17-1e-6){hud();finish(t).catch(fail);return}
   }
   if(!paused&&raw>0){
     frames++;ms+=raw;
     if(ms>=1000){
       const hz=1000*frames/ms;text('hz',Math.round(hz));ms=frames=0;
       slows=hz<56&&roundtrip>12?slows+1:0;fast=hz>59.6&&roundtrip<9?fast+1:0;
       if(slows>=2&&r.scale>.62){r.setScale(Math.max(.62,r.scale-.12));slows=fast=0}
       if(fast>=14&&r.scale<1){r.setScale(Math.min(1,r.scale+.06));fast=0}
     }
   }
   requestAnimationFrame(loop)
 }
 soundIcon();reset();draw(0);await r.done();
 if(!failed)$('boot').classList.add('gone');
 if(trial){warmup=performance.now()+1600;notice('Warming up the yard…',1450)}
 if(opts.has('demo'))pilot(true);
 requestAnimationFrame(loop);
}
