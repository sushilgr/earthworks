import {createObstacle18} from './obstacle18.js';
import {seat20,manual20,resetSeats} from './cab20.js';
import {controlsCab20} from './controls20.js';
import {recorder} from './recorder15.js';
import {makeRenderer} from './renderer.js';
import {createCity35} from './physics.js';
import {createEarth} from './earth.js';
import {priorSoil,flowSoil} from './storage28.js';
import {createTerrainBed} from './soil_bed.js';
import {openingBed22} from './frames22.js';
import {atlas} from "./atlas.js";
import {lotCount,streetName,clearance,addresses,createYard,normalize,layout,ground,machines,names,modes,materials,districts,clamp} from './world.js';
import {desk24} from './desk24.js';
import {site25} from './site25.js';
import {cameraRig} from './camera.js';
import {planner,address} from './planner.js';
import {makeSound} from './audio.js';
import {showcase27} from './showcase27.js';
import {makeMotor} from './motor.js';
const $=id=>document.getElementById(id),canvas=$('scene'),all=q=>document.querySelectorAll(q);
const txt=(id,s)=>{const el=$(id);if(el.textContent!==String(s))el.textContent=s};
const icon=d=>'<svg viewBox="0 0 24 24"><path d="'+d+'"/></svg>';
let failed=false;
function fail(msg){if(failed)return;failed=true;console.error(msg);$('boot').classList.remove('gone');txt('loading','The block could not open');txt('error',msg?.message||msg);$('retry').hidden=false}
addEventListener('unhandledrejection',e=>fail(e.reason));addEventListener('error',e=>fail(e.error||e.message));
let noteTimer;
function notify(msg){clearTimeout(noteTimer);txt('note',msg);$('note').classList.add('show');noteTimer=setTimeout(()=>$('note').classList.remove('show'),2700)}
const params=new URLSearchParams(location.search),trial=params.has('benchmark');
import {tour28,city28,materialTour34,terrainTour37} from './tour28.js';
import {entry28} from './entry28.js';
const feature=params.has('showcase'),tour=!feature&&params.has('tour'),lab=!feature&&!tour&&params.has('lab'),play=!lab&&!feature&&!tour&&params.has('play');
if(tour)document.body.classList.add('show27','directed27');
if(feature)document.body.classList.add('show27');
const stress=trial&&params.has('pile');
const bladeOnly=tour&&!trial&&params.get('tour')==='blade';
const soilOnly=bladeOnly||tour&&!trial&&params.get('tour')==='soil';
const fromURL=normalize(soilOnly?terrainTour37(params.get('wall')):tour?materialTour34(params.get('wall')):lab?{...city28,...Object.fromEntries(params),contract:1,fleet:1,clearance:1,haul:1}:play?{district:1,look:'dappled',...Object.fromEntries(params),contract:0}:feature?{contract:1,clearance:1,haul:1,fleet:1,lot:1,district:1,look:'dappled',weather:'fronts',front:1729}:stress?{terrain:3,floors0:3,floors1:3,floors2:3,bays0:3,bays1:3,bays2:3,material0:1,material1:1,material2:1}:Object.fromEntries(params));
let stressHits=0;
function stressContact(){
 const tick=yard.clock;
 if(tick>=960||tick%96!==0)return;
 const x=[-1.7,0,1.7,.65,-.8][(tick/96)%5];
 for(let i=0;i<3;i++){
   const p=cranes[i],b=p.bounds;
   if(p.collide(x+(b.min[0]+b.max[0])/2,b.min[1]-.32,tick<480?1.35:3.45,0,10,0,.65,2900,true))stressHits++;
   p.step(0)
 }
}
const loadBinary35=async name=>{
 const res=await fetch(new URL(name,import.meta.url));
 if(!res.ok)throw Error('Simulator binary unavailable');
 return res.arrayBuffer()
};
const [r,craneModule,earthBytes35]=await Promise.all([
 makeRenderer(canvas,fail,null,'sandbox',fromURL,n=>{
    if(!failed)txt('error',n<32?'Preparing surfaces · '+n+' of 32 layers':'Preparing materials and lighting…')
 }),
 loadBinary35('./physics.wasm?v=pace1').then(b=>WebAssembly.compile(b)),
 loadBinary35(priorSoil?'./earth-impact.wasm?v=soil1':flowSoil?'./earth-flow.wasm?v=blade1':'./earth.wasm?v=pace1')
]);
let ceiling20=params.has('study21')||params.get('quality')==='detail'?1:params.get('quality')==='light'?.72:.88;
r.setScale(ceiling20);
// A short, bit-checked prefix also prevents a cold Metal readback
// delaying the first visible arm pose after an idle menu or a restart.
const bed22=openingBed22(await createTerrainBed(r.dev));
const [earth,[rig,...cranes]]=await Promise.all([createEarth(r.dev,{backend:bed22,bytes:earthBytes35}),createCity35(craneModule,lotCount)]);

const yard=createYard(earth,cranes,rig),sound=makeSound(),motor=makeMotor();
let dispatchEdge=false;
let dirty=true,paused=false,slow=false,voiced=false,working=null,resetting=false,then=0,acc=0,drawAt=0,lastHud=0,latched=false;
const keys=new Set();
const controls=[
 [['Drive','w','s','Forward','Reverse'],['Steer','a','d','Left','Right'],['Slew','q','e','Left','Right'],['Boom','i','k','Raise','Lower'],['Stick','j','l','Pull in','Extend'],['Bucket','u','o','Curl','Open']],
 [['Drive','w','s','Forward','Reverse'],['Steer','a','d','Left','Right'],['Blade','i','k','Raise','Lower'],['Tilt','j','l','Lower left','Lower right']],
 [['Travel','i','k','Forward','Reverse'],['Turn','j','l','Left','Right'],['Slew','u','o','Left','Right'],['Boom','q','a','Raise','Lower'],['Hoist','w','s','Wind in','Pay out']]
];
controls.push([['Drive','w','s','Forward','Reverse'],['Steer','a','d','Left','Right'],['Tip bed','i','k','Raise','Lower']]);
const symbols={
 truck:'M2 4h17l-1 10H6Zm18 3h5l5 6v5H3v-2h17Zm-9 13a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm7 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm11 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
 excavator:'M4 19h11a2 2 0 0 1 0 4H4a2 2 0 0 1 0-4ZM3 17v-5h6V7h5l3 10H3Zm11-7 6-8 7 5 1 9-3-7-5-3-4 9m12 1-5 2 3 3h4z',
 dozer:'M4 18h15a2.5 2.5 0 0 1 0 5H4a2.5 2.5 0 0 1 0-5ZM3 16V9h3V5h10l1 6h5v5H3Zm5-6h6V7H8Zm18 0q-2 7 4 12h-6l-1-12zm-7 7 5 3',
 crane:'M4 18h12a2.5 2.5 0 0 1 0 5H4a2.5 2.5 0 0 1 0-5ZM3 16v-6h9l3 6H3Zm10-4L25 1l2 2-12 12M5 9l19-7m3 1v11M24 17a3 3 0 1 0 6 0 3 3 0 1 0-6 0Z'
};

const nav=document.querySelector('nav');
for(const [i,m] of machines.entries()){
 const b=document.createElement('button');b.title=names[i]+' · '+(i===3?8:i+1);b.ariaLabel=names[i];
 b.innerHTML='<svg viewBox="0 0 32 25"><path d="'+symbols[m]+'"/></svg><span>'+names[i]+'</span>';
 b.onclick=()=>choose(i);nav.append(b);
 const link=document.createElement('button');link.innerHTML='<i></i><span></span><b></b>';link.onclick=()=>{if(yard.fleet?.enabled){camera.view([7,8,5,6][i]);hud()}else b.onclick()};$('goals').append(link)
}
const clear=()=>{dispatchEdge=false;keys.clear();latched=false;then=0;sound.reset();motor.reset();dirty=true};
const rec=recorder(r,params,download,notify,()=>dirty=true);
for(const [i,id] of ['followA','followB','followG'].entries())$(id).onclick=()=>{camera.view(camera.index===7+i?5:7+i);if(i<2)rec.select(i?'B':'A');hud()};
import {installBoard23} from './board23.js';
const camera=cameraRig(yard,r,notify,()=>dirty=true,clear);
const orders=fromURL.contract?desk24(yard,camera,canvas,{clear,pause,notify,download,refresh(){dirty=true;hud()},trial}):null;
const shift=fromURL.contract?site25(yard,rec,camera,{pause,notify,refresh(){dirty=true;hud()},restore:restore25,trial,params}):null;
yard.shiftView25=shift;
let film=null,audit27=null,display40=null;
const stills=null;
$('map25').onclick=()=>$('openMap').click();
const update23=fromURL.cleanup?installBoard23({yard,camera,regenerate,download,paused:()=>paused,trial}):null;
const console20=controlsCab20({canvas,yard,camera,r,notify,dirty:()=>dirty=true,crew,pause,hud,clear,isTrial:()=>trial||resetting});
const cabUnit=()=>camera.index===11?'B':'A';
const proximity=createObstacle18();
let observed=null,warning='';
const cabVehicle=()=>cabUnit()==='A'?yard.truck:yard.truck2;
for(const kind of ['abs','tc'])$(kind+'19').onclick=()=>{
 const t=cabVehicle();t.setTraction19({[kind]:!t.traction19[kind+'Enabled']});hud();dirty=true
};
const recoveryName21=state=>({approach:'Slowing',braking:'Brake hold',clearance:'Crew needed',verifying:'Scanning again',resume:'Path clear',hold:'Hold position'})[state]||'Checking path';
// Alert the operator on an inconclusive inspection. This display timer
// has no connection to the motion or proof state.
let verificationOwner21=null,verificationAt21=0,verificationSeq21=-1;
function status21(h) {
 if(h.reason==='Manual clearance required')return 'Clear by hand';
 if(h.state!=='verifying')return recoveryName21(h.state);
 if(h!==verificationOwner21||verificationSeq21!==h.requests||yard.clock<verificationAt21){
   verificationOwner21=h;verificationAt21=yard.clock;verificationSeq21=h.requests;
 }
 if(yard.clock-verificationAt21>=8*240&&h.proof===0)return 'Inspect lane';
 return 'Scanning '+h.proof+'/3'
}
const labels22={queued:'Queued',braking:'Braking',waiting:'Holding',clearance:'Crew needed',detour:'Rerouting',hold:'Inspect lane',resume:'Path clear'};
const state22=h=>h.state==='verifying'?'Scanning '+h.proof+'/3':labels22[h.state]||'Checking';
function obstacleWarning(t){
 if(!yard.fleet.enabled)return '';
 const h=yard.fleet.nav.recovery21;
 const job=yard.fleet.nav.site22?.units[cabUnit()];
 if(yard.crew&&job?.active&&!job.queued)return 'LiDAR   /   '+state22(job);
 if(yard.crew&&cabUnit()==='B'&&h?.active)return 'East apron   /   '+status21(h);
 if(yard.crew||yard.plan.perimeter)return yard.fleet.nav.routes[cabUnit()].sensorStop?'LiDAR   /   Brake hold':'';
 if(Math.abs(t.speed)<.06&&!t.traction19.throttle&&!t.traction19.manual)return '';
 const scan=rec.latest;if(!scan||scan.unit!==cabUnit()||yard.clock-scan.tick>144)return '';
 if(observed===scan)return warning;observed=scan;warning='';
 const d=t.speed<-.04||t.traction19.gear==='R'?-1:1;
 const primary=d<0?scan.rearPoints19:scan.points,near=d>0&&scan.frontPoints19;
 if(!primary)return '';
 const c=Math.cos(t.yaw),s=Math.sin(t.yaw),edge=d>0?5.37:2.43;
 proximity.begin(primary,t,d,near||null);
 for(const q of near?[primary,near]:[primary])for(let j=0;j<q.length&&proximity.hits.length<64;j+=8){
   const x=q[j],y=q[j+1],u=x-t.x,v=y-t.y,gap=(u*c+v*s)*d-edge;
   if(gap<0||gap>5.8||Math.abs(v*c-u*s)>1.22)continue;
   proximity.offer(x,y,q[j+2],.27,false,q===near)
 }
 const hits=proximity.finish();
 if(proximity.confirmed&&hits.length){
   const gap=Math.min(...hits.map(q=>d*((q.x-t.x)*c+(q.y-t.y)*s)-edge));
   warning=(d<0?'Behind':'Ahead')+'   /   '+Math.max(0,gap).toFixed(1)+' m'
 }
 return warning
}
function drive19(unit){
 if(!yard.truck.enabled)return;
 if(yard.order24?.route&&unit==='B'){notify('This contract uses Truck A');unit='A'}
 console20.cancel();clear();if(yard.fleet.enabled)rec.select(unit);else unit='A';
 camera.view(unit==='B'?11:10);hud();dirty=true
}
function external19(){console20.cancel();seat20(cabVehicle()).focus=0;clear();camera.view(yard.fleet.enabled?(camera.index===11?8:7):5);hud()}
$('cab19').onclick=()=>drive19(rec.selected||'A');
$('leave19').onclick=external19;$('switch19').onclick=()=>drive19(cabUnit()==='A'?'B':'A');
$('auto19').onclick=()=>{if(yard.order24)return orders.cycle();crew(!yard.crew);hud()};$('run19').onclick=()=>{pause(!paused);hud()};
function sounds(){ $('sound').innerHTML=icon('M3 9h4l5-4v14l-5-4H3Z '+(voiced?'M16 8q4 4 0 8M19 5q7 7 0 14':'M16 9l6 6m0-6-6 6'));$('sound').ariaLabel=voiced?'Mute sound':'Enable sound'}
$('sound').onclick=async()=>{try{const a=await Promise.all([sound.enable(!voiced),motor.enable(!voiced)]);voiced=!!a[0]&&!!a[1];sounds()}catch{notify('Audio is unavailable')}};
function pause(on){
 if(!on&&paused&&tour&&film?.visible&&yard.clock===0){then=0;acc=0}
 paused=on;clear();$('pause').innerHTML=icon(on?'M7 5l12 7-12 7Z':'M8 5v14M16 5v14');$('pause').ariaLabel=on?'Resume':'Pause';$('pause').classList.toggle('on',on)}
function crew(v){
 yard.crew=v;if(!v&&yard.travel)(yard.queue25?yard.queue25.stopTravel():yard.cancelRoute());keys.clear();latched=false;
 if(v){for(const t of [yard.truck,yard.truck2]){const s=seat20(t);s.ignition=true;s.park=false;s.held='';s.range=1}pause(false)}
 $('cycle').classList.toggle('on',v);$('cycle').querySelector('span').textContent=v?(yard.plan?.perimeter?'Hold trucks':'Take control'):'Run crew';
 $('cycle').querySelector('svg path').setAttribute('d',v?'M5 5h14v14H5Z':'M6 4l13 8L6 20z');dirty=true
}
function hold(k,v){
 if(!v){keys.delete(k);lastHud=0;return}
 if(camera.editing||trial||resetting)return;
 if(yard.order24){shift?.manual();const j=yard.order24;if(j.phase==='auto'||j.phase==='hold')j.intervene();if(yard.active===2)j.stopStrike()}
 if(yard.crew)crew(false);if(paused)pause(false);if(yard.travel&&yard.active===2&&k!=='shift')(yard.queue25?yard.queue25.stopTravel():yard.cancelRoute());
 if(k==='f'&&yard.active===3)dispatchEdge=true;keys.add(k);lastHud=0;
}
function bind(b){
 const key=b.dataset.key;
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);hold(key,true)};
 b.onpointerup=b.onlostpointercapture=b.onpointercancel=()=>hold(key,false);
 b.oncontextmenu=e=>e.preventDefault();
 b.onkeydown=e=>{if(e.key==='Enter')hold(key,true)};b.onkeyup=e=>{if(e.key==='Enter')hold(key,false)}
}
bind($('draw'));
let available=new Set(),buttons=[];
let panelUnit=-1;
function choose(i,reframe=true,sync=false){
 if(!sync&&reframe&&yard.order24){shift?.manual();const j=yard.order24;if(j.phase==='auto'||j.phase==='hold')j.intervene();if(j.shot>=0)j.stopStrike()}
 if(trial&&reframe)return;
 if(i===3&&!yard.truck.enabled){if(reframe){openDesigner(true);return}i=2}
 if(reframe&&yard.crew)crew(false);
 if(camera.editing)camera.toggle(false);
 if(!sync){clear();yard.select(i)}panelUnit=i;
 [...nav.children].forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
 const panel=document.querySelector('.switches');
 panel.innerHTML=controls[i].map(([name,k,l,c,d])=>'<div><span>'+name+'</span><div>'+[k,l].map((key,j)=>'<button data-key="'+key+'" title="'+name+' · '+(j?d:c)+'" aria-label="'+name+' '+(j?d:c)+'">'+key.toUpperCase()+'</button>').join('')+'</div></div>').join('');
 panel.querySelectorAll('button').forEach(bind);
 buttons=Array.from(all('[data-key]'));available=new Set(buttons.map(b=>b.dataset.key));available.add('shift');if(i>=2)available.add('g');
 if(sync)return;
 if(reframe)camera.view(camera.index===2?2:1);
 else camera.view(0);
 hud()
}
const board=atlas(yard,changeLot,clear);
async function changeLot(i){
 if(trial||resetting||camera.editing||document.querySelector('dialog[open]'))return;
 shift?.manual();resetting=true;clear();crew(false);if(working)await working;
 const same=yard.plan.lot===i&&yard.drive.atTarget;
 if(yard.queue25?yard.queue25.stage(i):yard.stage(i)){
   pause(false);choose(2,same);if(!same)camera.view(0);
   history.replaceState(null,'',address(yard.plan));
   notify((same?'At ':'Driving to ')+streetName(i)+'  ·  '+yard.plan.lots[i].name)
 }else notify(yard.queue25?.reason||'Clear the approach before moving the crane');
 resetting=false;dirty=true;hud()
}
canvas.addEventListener('targetlot',e=>changeLot(e.detail));
$('goLot').onclick=()=>{if(yard.travel){crew(false);(yard.queue25?yard.queue25.stopTravel():yard.cancelRoute());clear();hud()}else changeLot(yard.plan.lot)};
$('repair').onclick=()=>{
 if(yard.travel)return;
 const p=yard.plan;if(yard.blocked(p.wall)||clearance(p.wall,p.site.x,p.site.y)<1.62){notify('Move the machine clear of the building');return}
 open('lotReset')
};
$('lotOkay').onclick=()=>{$('lotReset').close();regenerate(yard.plan,true)};
function updateLots(p){
 const s=yard.stats,move=yard.drive,i=p.lot,lot=p.lots[i],c=cranes[i].state;
 board.update();
 const fixtures=yard.furniture.stats;
 txt('fixtureCount',fixtures.broken+' / '+fixtures.count);
 $('pavement').classList.toggle('on',camera.index===4);
 txt('mapCount',s.breached+' / '+lotCount);txt('routeName',streetName(i));
 txt('routeInfo',yard.travel?(move.stuck?'Waiting for space':move.atTarget?'Steadying load':fmt(move.remaining)+' m  ·  Stop'):lot.floors+' FL  ·  '+Math.floor(c.broken/c.count*100)+'% free');
 txt('taskTip',yard.travel?'Following the route. Use the arrows to take over.':s.breached===lotCount?'All 16 addresses breached.':!s.breached?'Free 4% of a building to breach it. Knock down 5 fixtures for a second star.':fixtures.broken<5?'Use the blade, ball or rubble to bring down 5 street fixtures.':'Choose a new address on the map. Breach all 16 for the last star.');
 $('repair').hidden=!c.broken||yard.travel||yard.active!==2;
 return s.breached
}
function actions(){
 const axis=(a,b)=>(Number(keys.has(a))-Number(keys.has(b)))*(keys.has('shift')?.32:1);
 if(camera.index>=10&&!yard.crew&&!yard.plan.perimeter)return manual20(cabVehicle(),axis,keys.has('g'));
 if(yard.active===3){
   const dispatch=dispatchEdge;dispatchEdge=false;
   return {dispatch,brake:keys.has('g'),throttle:axis('w','s'),steer:axis('a','d'),lift:axis('i','k')}
 }
 if(yard.active===2)return {travel:axis('i','k'),steer:axis('j','l'),brake:keys.has('g'),luff:axis('q','a'),winch:axis('w','s'),slew:axis('o','u'),trigger:keys.has('f')||latched};
 const guide=keys.has('f')&&![...keys].some(k=>k!=='f'&&k!=='shift');
 return {auto:guide,holdCycle:true,throttle:axis('w','s'),steer:axis('d','a'),slew:axis('e','q'),boom:axis('i','k'),stick:axis('l','j'),curl:axis('o','u'),lift:axis('i','k'),tilt:earth.blade39?axis('j','l'):axis('l','j')}
}
const kg=n=>Math.round(n).toLocaleString('en-US'),fmt=n=>n.toFixed(1);
function hud(){
 if(film?.visible){film.hud();return}
 if(yard.order24&&panelUnit!==yard.active)choose(yard.active,false,true);
 const i=yard.active,p=yard.plan,e=earth.excavator,d=earth.dozer,s=cranes[p.lot].state,load=rig.state,cr=i===2;
 const rubble=yard.rubble.stats,truck=yard.truck,haul=truck.enabled,freight=yard.cargo.stats;
 $('cab19').hidden=!haul;
 if(camera.index>=10){
   const t=cabVehicle(),alert=obstacleWarning(t);
   $('alarm19').hidden=!alert;txt('alarm19',alert);
   for(const kind of ['abs','tc']){
      const b=$(kind+'19'),v=t.traction19[kind+'Enabled'];if(b.getAttribute('aria-pressed')!==String(v)){b.setAttribute('aria-pressed',String(v));txt(kind+'19',kind.toUpperCase()+(v?'':' off'))}
   }
   $('switch19').hidden=!yard.fleet.enabled;txt('switch19',camera.index===10?'Switch to 02':'Switch to 01');
   txt('auto19',yard.order24?(yard.order24.phase==='auto'?'Take over':'Resume'):yard.crew?(p.perimeter?'Hold crew':'Take control'):'Run crew');txt('run19',paused?'Resume':'Pause');
   txt('hint19',(p.perimeter?'Street dispatch   ·   T   crew': 'W S   drive    /    A D   steer    /    G   brake    /    I K   tip')+'    /    Drag to look    /    ↓   pedals    /    V   center    /    H   hide')
   // The full dispatch board and maps are hidden behind the cab. Controls
   // and the 3D instruments continue to run independently of this panel.
   return
 }
 if(yard.field23){rec.hud(yard);update23();return}
 // The shift board has its own contract summary. Don't rasterize the
 // hidden fleet map, preview thumbnails or the legacy goal gauges.
 if(yard.queue25){
   document.body.classList.add('fleet15');
   if(document.body.classList.contains('sensors25'))rec.hud(yard)
 }else{
 const clearLane=p.clearance===1,relay=p.clearance===2;
 txt('label',districts[p.district].toUpperCase()+'  /  '+String(p.seed).padStart(4,'0'));
 txt('objective',stress?'Three-building test':p.fleet?(yard.cycle?.done?'Shift complete':'Run the fleet'):haul?(truck.trips>=3&&freight.storedKg>0&&truck.phase==='ready'?'Shift complete':'Haul the rubble'):clearLane?'Clear the rubble':relay?'Pass the load':'Breach the block');
 const won=updateLots(p);if(stress)txt('taskTip',stressHits+' of 30 impacts · '+yard.stats.broken+' fragments · '+yard.stats.sleeping+' at rest');$('goals').hidden=!clearLane&&!relay;$('taskTip').hidden=clearLane||relay;const k=s.count*.04,rows=clearLane?[
  ['Lift & dump',rubble.dumpedKg,50,' kg'],['Doze rubble',rubble.dozedKg,250,' kg'],['Free pieces',s.broken,Math.ceil(k),'']
 ]:[['Deliver soil',e.placedKg,relay?1000:750,' kg'],['Push material',d.pushedKg/1000,relay?.4:5,' t'],['Free pieces',s.broken,Math.ceil(k),'']];
 if(haul){
   rows[0]=['Load the truck',freight.loadedKg,50,' kg'];
   rows.push(['Haul cycles',truck.trips,3,' trips']);
   if(p.fleet)rows.splice(0,4,['South road',truck.trips,2,' trips'],['East apron',yard.truck2.trips,2,' trips'],['Free pieces',s.broken,Math.ceil(k),''],['Stored rubble',freight.storedKg,450,' kg'])
 }
 $('freight').hidden=!haul;
 if(haul){
   txt('cargoWeight',kg(freight.payloadKg)+' kg');
   const state=truck.tipUnsafe?'Move to level ground':truck.blocked?'Path blocked':truck.waiting?'Waiting for bucket':truck.phase==='manual'?(truck.inBay?'In bay · I to tip':fmt(Math.hypot(truck.x-truck.bayX,truck.y-truck.bayY))+' m to bay'):({haul:'En route',tip:'Unloading',lower:'Lowering bed',return:'Returning',ready:truck.trips?'Back at site':'Ready to load'}[truck.phase]);
   txt('routeStage',freight.conveyingKg>0?'Feeding bunker':state);
   txt('stockMass',kg(freight.storedKg)+' kg');txt('maxRut',Math.round(truck.road.stats.maxRutM*1000)+' mm');
   txt('bodyPitch',(truck.pitch*180/Math.PI).toFixed(1)+'°');
   const estimate=yard.log.predictions.at(-1);
   txt('wearLabel',estimate?'Estimate · trip '+estimate.pass:'Truck estimate');
   txt('wearValue',estimate?Math.round(estimate.mm)+' mm'+(estimate.extrapolated?' *':''):'After return');
   const gauges=$('axleStrip').children[1].children;
   for(let w=0;w<6;w++)gauges[w].style.transform='scaleY('+clamp(truck.wheelLoads[w]/46000,.025,1)+')';
   $('haulPath').style.setProperty('--pos',clamp((truck.homeY-truck.y)/(truck.homeY-truck.bayY),0,1)*100+'%')
 }
 rec.hud(yard);
 if(p.fleet){
   const per=!!p.perimeter,link=$('switchSite17');
   if(link.dataset.per!==String(per)){
     link.dataset.per=String(per);
     link.href='?clearance=1&haul=1&fleet=1&district=1&follow=1&weather=fronts&front=1729&paused'+(per?'':'&perimeter=1');
     link.textContent=per?'Return to haul yard ↗':'Drive the perimeter ↗';
     document.body.classList.toggle('perimeter17',per);
     $('followA').childNodes[1].textContent=per?' Truck 01 ':' South road ';
     $('followB').childNodes[1].textContent=per?' Truck 02 ':' East apron ';
   }
   const h=yard.fleet.nav.recovery21;
   if(!per&&h?.active){
     const name=status21(h);
     txt('eastState',name);
     txt('routeStage','East apron · '+name);
     txt('taskTip',name==='Inspect lane'?'Truck 02 still has no clear view. Press 8 to inspect the lane. The brake stays on.':h.reason==='Manual clearance required'?'The apron is blocked. Inspect the lane or reset the shift.':h.requested?'Truck 02 is holding for a ground crew. The obstruction remains in place.':h.state==='verifying'?'Waiting for fresh LiDAR returns through the blocked area.':h.reason||'Truck 02 is checking the east apron.');
     $('taskTip').hidden=false
   }
   if(per){
     const a=yard.fleet.nav.routes.A,b=yard.fleet.nav.routes.B;
     txt('objective',a.arrived&&b.arrived?'Both trucks parked':'Street dispatch');
     txt('routeStage','Perimeter · Empty beds');txt('cargoWeight',Math.round(truck.distance+yard.truck2.distance)+' m');
     txt('southState',a.arrived?'Parked':Math.round(a.remaining)+' m to go');txt('eastState',b.arrived?'Parked':Math.round(b.remaining)+' m to go');
     txt('taskTip',a.arrived&&b.arrived?'Choose another destination for either truck to dispatch it again.':yard.crew?'Close a street to reroute. Press 7 or 8 to follow a truck.':'Pick a truck on the right, choose a destination, then press T. Close a street to reroute.');$('taskTip').hidden=false;
     txt('storedLabel','01  /  '+a.goal.toUpperCase());txt('stockMass',Math.abs(truck.speed*3.6).toFixed(1)+' km/h');
     txt('maxRut',Math.abs(yard.truck2.speed*3.6).toFixed(1)+' km/h');
     $('maxRut').previousElementSibling.textContent='02  /  '+b.goal.toUpperCase();
     txt('wearLabel','Street closure');txt('wearValue',yard.fleet.nav.closure==='none'?'All open':yard.fleet.nav.closure.toUpperCase());
   }
   const recovery=yard.fleet.nav.site22;
   if(recovery){
     const {A,B}=recovery.units;
     for(const u of [A,B])if(u.active)txt(u===A?'southState':'eastState',state22(u));
     const job=A.active&&!A.queued?A:B.active?B:A.active?A:null;
     if(job){
       const name='Truck 0'+(job.unit==='A'?1:2);
       txt('routeStage',name+' · '+state22(job));
       txt('taskTip',job.queued?(yard.crew?'Debris queued for the next safe approach.':'Press T to dispatch the crew.'):job.state==='hold'?'Path still blocked. Inspect the lane or reset with R.':job.state==='clearance'?name+' stopped · Awaiting a crew.':job.state==='verifying'?'Checking both sides of the path · '+job.proof+' / 3 clear views':job.reason);
       $('taskTip').hidden=false
     }
   }
 }else document.body.classList.remove('perimeter17');
 let count=0;
 for(const [j,b] of Array.from($('goals').children).entries()){
   b.hidden=!rows[j];if(b.hidden)continue;const [title,num,goal,suffix]=rows[j],ok=num>=goal;
   if(ok)count++;
   b.classList.toggle('win',ok);b.title=p.fleet?'Follow '+['Truck 01','Truck 02','the crew','the stockpile'][j]:'Switch to '+names[j]+' · Goal '+goal+suffix;
   const label=(suffix===' t'?fmt(num):kg(num))+(ok?'':' / '+goal.toLocaleString('en-US'))+suffix;
   if(b.children[2].textContent!==label||b.children[1].textContent!==title||b.dataset.goal!==String(goal)){
     b.dataset.goal=goal;b.children[1].textContent=title;b.children[2].textContent=label;b.children[0].textContent=ok?'✓':'';
     b.ariaLabel=title+' '+label
   }
 }
 if(!clearLane&&!relay){count=Number(won>0)+Number(yard.furniture.stats.broken>=5)+Number(won===lotCount);if(won===lotCount)txt('objective','Block complete')}
 if(!p.perimeter&&$('stars').dataset.n!==String(count)+'/'+Number(haul)){$('stars').dataset.n=String(count)+'/'+Number(haul);$('stars').innerHTML='<b>'+'★'.repeat(count)+'</b>'+'★'.repeat((haul?4:3)-count);$('stars').ariaLabel=count+' of '+(haul?4:3)+' stars'}
 if(p.perimeter){
    const n=yard.fleet.nav,count=Number(n.routes.A.arrived)+Number(n.routes.B.arrived);
    if($('stars').dataset.n!=='street/'+count){$('stars').dataset.n='street/'+count;$('stars').innerHTML='<b>'+'★'.repeat(count)+'</b>'+'★'.repeat(2-count);$('stars').ariaLabel=count+' of 2 destinations reached'}
 }
 }
 txt('hitTitle',cr?addresses[p.lot]+'  /  '+modes[p.mode].toUpperCase():i===0?(rubble.heldCount?'LOADED BUCKET':'BUCKET LOAD'):'BLADE FORCE');
 txt('energy',cr?fmt(s.lastImpactJ/1000):i===0?kg(e.bucketKg+rubble.bucketKg):fmt(Math.abs(d.forceN)/1000));
 txt('unit',cr?'kJ':i===0?'kg':'kN');
 txt('damage',cr?s.broken+' / '+s.count+' released'+(s.overloadFailures?'  ·  '+s.overloadFailures+' overloads':''):i===0&&rubble.heldCount?kg(rubble.bucketKg)+' kg rubble  ·  '+kg(e.bucketKg)+' kg soil':i===1&&rubble.dozedKg>0?kg(rubble.dozedKg)+' kg rubble moved':i===0?fmt(Math.hypot(e.tip[0]-e.x,e.tip[1]-e.y))+' m reach  ·  '+Math.round(e.slew*180/Math.PI)+'°':Math.round(d.lift*100)+' cm lift  ·  '+fmt(d.speed*3.6)+' km/h');
 $('change').hidden=!cr||p.mode===2||yard.travel;txt('change',p.mode?'Full swing ↗':'Controlled strike ↗');
 txt('drawTitle',cr?(p.mode===2?'Hold to lift':'Hold to draw'):i===0?'Guide bucket':'Guide blade');
 txt('drawHint',cr?(load.triggerHeld?'Release  ·  '+Math.round(load.charge*100)+'%':p.mode===2?'Release to drop':'Release to strike'):keys.has('f')?'Release to stop':'Hold to assist');
 $('load').style.transform='scaleX('+(cr?load.charge:i===3?truck.tilt/.83776:(yard.current().cycleTime%17)/17)+')';
 if(i===3){
   txt('hitTitle',p.fleet?'TRUCK 01 PAYLOAD':'TRUCK PAYLOAD');txt('energy',kg(truck.carried));txt('unit','kg');
   txt('damage',fmt(truck.speed*3.6)+' km/h  ·  Bed '+Math.round(truck.tilt*180/Math.PI)+'°  ·  '+Math.round(truck.distance)+' m');
   txt('drawTitle',truck.dispatching?'On route':'Dispatch');
   txt('drawHint',truck.dispatching?'G to brake':truck.carried?'F to deliver':'Load the bed first')
 }
 for(const b of buttons)b.classList.toggle('on',keys.has(b.dataset.key));
 if(cr&&(yard.travel||Math.abs(yard.drive.speed)>.04||Math.abs(yard.drive.yawRate)>.025)){txt('hitTitle','CRAWLER  /  '+(yard.drive.stuck?'WAITING':yard.travel?'EN ROUTE':'MANUAL'));txt('energy',fmt(yard.drive.speed*3.6));txt('unit','km/h');txt('damage',fmt(yard.drive.distance)+' m travelled  ·  '+Math.round(load.tension/1000)+' kN')}
 txt('siteSpec',(e.backend==='WebGPU'?'GPU SOIL':'CPU SOIL')+'  /  16 BUILDINGS   ·   '+(camera.editing?'SCULPTING':paused?'PAUSED':yard.crew?'CREW RUNNING':names[i].toUpperCase()));
 txt('lineSpec',streetName(p.lot).toUpperCase()+'  ·  '+materials[p.material].toUpperCase()+'  ·  '+p.floors+' FL × '+p.bays+' BAYS  /  '+yard.stats.broken+' RELEASED  ·  '+yard.stats.sleeping+' AT REST');
 orders?.hud();shift?.hud()
}
const submit21=trial?new Float64Array(9):null;
function redraw(photo=false,display=null){
 const p=yard.plan,t=p.target,show=!photo&&!film?.visible&&!camera.editing&&!document.body.classList.contains('clean')&&yard.active===0&&p.clearance!==1;
 p.marker=show?[...t,.8]:null;p.brush=photo?null:camera.brush;
 if(submit21)submit21[0]=performance.now();
 rec.live(yard);
 if(submit21)submit21[1]=performance.now();
 r.draw(yard,p,film?.pose()||camera.pose(),Math.min(.12,Math.max(0,(yard.clock-drawAt)/240)),submit21,display);if(stills&&film)stills(film.shot,yard.clock);drawAt=yard.clock;dirty=false
}
function download(bytes,name){const a=document.createElement('a');a.href=URL.createObjectURL(bytes);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
function capture(){redraw(true);dirty=true;return new Promise((ok,bad)=>canvas.toBlob(b=>b?ok(b):bad(Error('No rendered frame')),'image/png'))}
async function restore25(data){
 if(resetting)throw Error('The site is busy');
 resetting=true;clear();pause(true);if(camera.editing)camera.toggle(false);
 if(working)await working;
 let previous;
 try{previous=shift.journal.snapshot()}catch(e){resetting=false;throw e}
 async function replay(d){
   shift.journal?.dispose();await rec.reset();r.district(normalize(d.plan));yard.generate(d.plan);await r.prepare(yard);resetSeats(yard);
   orders.reset();shift.reset();
   await shift.journal.restore(d,{progress:f=>txt('loading','Restoring shift · '+Math.round(f*100)+'%')});
 }
 txt('loading','Restoring shift…');$('boot').classList.remove('gone');yard.restoring25=true;
 try{await replay(data)}
 catch(e){await replay(previous);throw e}
 finally{
   yard.restoring25=false;camera.view(5);drawAt=yard.clock;acc=0;then=0;dirty=true;panelUnit=-1;pause(true);
   history.replaceState(null,'',address(yard.plan));hud();redraw();await r.done();
   $('boot').classList.add('gone');resetting=false
 }
}
async function regenerate(p,structure=false,initial=false){
 if(resetting)return;resetting=true;
 if(camera.editing)camera.toggle(false);
 if(working)await working;
 const seed=normalize(p),different=yard.plan&&(yard.plan.seed!==seed.seed||yard.plan.district!==seed.district);
 if(!initial&&different){txt('loading','Building '+districts[seed.district]+'…');$('boot').classList.remove('gone');await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)))}
 if(structure){const same=p.lot===yard.plan.lot;if(yard.queue25){if(!yard.queue25.structure(seed)){resetting=false;notify(yard.queue25.reason);return}}else yard.structure(p);if(!same&&yard.active===2)camera.view(camera.index)}
 else{if(!initial&&!trial&&!feature)await shift?.journal?.flush();shift?.journal?.dispose();await rec.reset();await earth.drain34();
   for(const key in earth.timing34)earth.timing34[key]=0;
   bed22.begin();r.district(seed);
   // The chapter cut has its own cover. Give the compositor a turn
   // between bed preparation, world reset and the new camera submission.
   if(film?.transition){
     await new Promise(requestAnimationFrame);
     await yard.generate(p,ground(seed),()=>new Promise(requestAnimationFrame));
     await new Promise(requestAnimationFrame)
   }else yard.generate(p);
   resetSeats(yard);drawAt=0;acc=0}
 await r.prepare(yard);
 if(!structure)orders?.reset();
 if(!trial&&!initial&&!feature)history.replaceState(null,'',address(p));
 crew(false);pause(!!yard.field23);if(!structure){choose(initial?2:yard.active,false);if(seed.haul)camera.view(5);shift?.reset()}
 clear();hud();redraw();await r.done();
 if(!failed&&(!soilOnly||film))$('boot').classList.add('gone');resetting=false;
 if(!initial&&!trial)notify(structure?'Lot rebuilt  ·  Neighbors and ground preserved':districts[seed.district]+'  ·  '+yard.stats.count+' breakable pieces');
}
$('logOut').onclick=()=>{if(!yard.log.length){notify('Start a shift to record data');return}download(new Blob([JSON.stringify(yard.log.export(yard))],{type:'application/json'}),'Pier-27-field-'+yard.plan.seed+'-'+yard.clock+'.json');notify(yard.log.length+' samples · 10 Hz')};
$('pileView').onclick=()=>{camera.view(camera.index===6?5:6);hud()};
$('pause').onclick=()=>{if(yard.field23&&!yard.crew)$('cycle').click();else pause(!paused)};
$('camera').onclick=()=>camera.view(yard.field23?(camera.index===5?0:5):(camera.index+1)%(yard.plan.clearance===1?6:5));
$('pavement').onclick=()=>{if(!camera.editing){camera.view(camera.index===4?0:4);hud()}};
$('cycle').onclick=()=>{
 if(yard.order24)return orders.cycle();
 if(yard.field23?.done||yard.field23?.fault)return regenerate(yard.plan);
 if(yard.field23){crew(!yard.crew||paused);if(!yard.crew)pause(true);hud();return}
 crew(!yard.crew)
};
$('slow').onclick=()=>{slow=!slow;$('slow').classList.toggle('on',slow);txt('slow',slow?'¼×':'1×')};
$('change').onclick=()=>{const m=1-yard.plan.mode;if(yard.queue25?yard.queue25.mode(m):yard.crane.setMode(m)){const p=yard.plan;p.mode=p['mode'+p.lot]=p.lots[p.lot].mode=m;history.replaceState(null,'',address(yard.plan));hud();notify(modes[m]+'  ·  Damage preserved')}};
const open=id=>{clear();$(id).showModal()};
$('restart').onclick=()=>open('reset');
$('resetNow').onclick=()=>{$('reset').close();regenerate(yard.plan)};
$('help').onclick=()=>open('guide');
$('sculpt').onclick=()=>{camera.toggle();hud()};
const openDesigner=planner(yard,p=>regenerate(p),p=>regenerate(p,true),clear);$('config').onclick=()=>openDesigner(false);
for(const d of all('dialog')){
 d.onclose=()=>{clear();canvas.focus({preventScroll:true})};
 const close=d.querySelector('.close');if(close)close.onclick=()=>d.close()
}
$('guide').querySelector('.ok').onclick=()=>$('guide').close();
for(const [key,v] of [['Z / Esc','Enter or exit truck cab'],['7 / 8 in cab','Switch to truck 01 or 02'],['1 / 2 / 3','Excavator, bulldozer, crane'],['8','Dump truck or open Haul setup'],['W S / A D','Truck drive and steer'],['I K / F / G','Tip or lower, dispatch, brake'],['4 / 5 / 6','Drive to 114, 116 or 118 Front St'],['M / G',shift?'Mark a group or brake':'Open the block map or brake'],['Arrows / I K J L','Drive or steer the crane'],['0 / V / N','Block, cycle camera or street level'],['7','Follow the crew in Clearance'],['Drag / Shift-drag','Orbit or pan · wheel to zoom'],['W S / A D','Drive and steer either crawler'],['I K / J L','Boom and stick or blade and tilt'],['U O / Q E','Curl and slew the excavator'],['F / E on crane','Hold and release or tap twice'],['U O / Q A / W S','Crane slew, boom and line'],['B / C','Sculpt terrain or design block'],['T / R','Run crew or restore block'],['Space / X / Shift','Pause, quarter speed, fine control'],['Y / H / P','Sound, hide controls, save photo']]){
 const line=document.createElement('div');line.className='row';line.innerHTML='<strong>'+key+'</strong><span>'+v+'</span>';$('shortcuts').append(line)
}
// Single source of truth for the visual and physical trial profiles.
const controls18=['look','bloom','launch','scan','detector'];
const previous18={};let accepted18=false;
function values18(){
 return Object.fromEntries(controls18.map(k=>[k,k==='bloom'?Number($('bloom18').value):$(k+'18').value]))
}
function requiresStart18(v){
 return !!yard.plan.fleet&&['launch','scan','detector'].some(k=>v[k]!==previous18[k])
}
function preview18(){
 const v=values18();$('amount18').value=v.bloom+'%';$('bloom18').disabled=v.look==='survey';
 $('apply18').textContent=requiresStart18(v)?'Start fresh shift':'Apply lighting';
 Object.assign(yard.plan,{look:v.look,bloom:v.bloom});redraw()
}
function fill18(v){for(const k of controls18)$(k+'18').value=v[k];preview18()}
for(const k of controls18)$(k+'18').oninput=preview18;
$('optics18').onclick=()=>{
 if(trial||resetting)return;
 accepted18=false;$('pixels20').value=String(ceiling20);Object.assign(previous18,yard.plan);
 $('sensorSettings18').hidden=!yard.plan.fleet;
 open('settings18');fill18(yard.plan)
};
$('default18').onclick=()=>fill18({look:'dappled',bloom:28,launch:'field',scan:'field',detector:'adaptive'});
$('settings18').addEventListener('close',()=>{
 if(!accepted18){yard.plan.look=previous18.look;yard.plan.bloom=previous18.bloom;dirty=true}
});
$('apply18').onclick=async()=>{
 const v=values18(),rebuild=requiresStart18(v);
 ceiling20=Number($('pixels20').value);r.setScale(ceiling20);low=high=0;
 accepted18=true;$('settings18').close();
 if(rebuild){await regenerate({...yard.plan,...v});pause(true);notify('Profiles applied · Press T to start')}
 else{history.replaceState(null,'',address(yard.plan));dirty=true}
};
const shortcuts={n:'pavement',m:'openMap',r:'restart',v:'camera',c:'config',b:'sculpt',t:'cycle',x:'slow',' ':'pause',y:'sound','?':'help'};
const keyName=e=>{const key=e.key.toLowerCase();return yard.active===2?({arrowup:'i',arrowdown:'k',arrowleft:'j',arrowright:'l'}[key]||key):key};
addEventListener('keydown',e=>{
 const k=camera.index>=10?e.key.toLowerCase():keyName(e);
 if(trial||resetting||document.querySelector('dialog[open]')||e.altKey||e.metaKey||e.ctrlKey)return;
 if(camera.editing){
   if(e.repeat)return;
   if(k==='z')camera.undo();if(k==='escape'||k==='b')camera.toggle(false);if(k==='v')$('camera').click();
   return
 }
 if(film?.visible){film.key(e);return}
 if(k==='m'&&yard.order24){if(!e.repeat&&['ready','selected'].includes(yard.order24.phase))orders.action('pick');return}
 if(k==='z'&&yard.truck.enabled){if(!e.repeat)camera.index>=10?external19():$('cab19').click();return}
 if(camera.index>=10){
   if(k==='escape'){external19();return}
   if(!e.repeat&&console20.key(k)){e.preventDefault();return}
   if(k==='7'||k==='8'){if(!e.repeat)drive19(k==='8'?'B':'A');return}
   if(['w','s','a','d','g','i','k','shift'].includes(k)){e.preventDefault();if(!e.repeat&&!yard.plan.perimeter)hold(k,true);return}
   if(!['h','p','r','t','x',' ','y','?'].includes(k))return
 }
 if(yard.plan.perimeter){
   if(e.target?.tagName==='SELECT'&&['arrowup','arrowdown','arrowleft','arrowright',' '].includes(e.key.toLowerCase()))return;
   if(k==='7'||k==='8'){if(!e.repeat)$(k==='7'?'followA':'followB').click();return}
   if(!['0','h','p','r','t','x',' ','y','?','v'].includes(k))return
 }
 if(k==='g'&&yard.active===2&&!e.repeat)(yard.queue25?yard.queue25.stopTravel():yard.cancelRoute());
 if(available.has(k)){e.preventDefault();if(!e.repeat)hold(k,true);return}
 if(e.repeat)return;
 if(k==='e'&&yard.active===2){yard.order24?.stopStrike();if(yard.crew)crew(false);if(paused)pause(false);latched=!latched;return}
 if(shortcuts[k]){e.preventDefault();$(shortcuts[k]).click();return}
 if(k==='9'&&yard.truck.enabled)$('pileView').click();
 if(k==='8')choose(3);
 if(k==='7'&&yard.plan.clearance===1)camera.view(camera.index===5?0:5);
 if(k==='0')camera.view(0);if(['4','5','6'].includes(k))changeLot(+k-4);
 if(['1','2','3'].includes(k))choose(+k-1);
 if(k==='h'){document.body.classList.toggle('clean');dirty=true}
 if(k==='p')capture().then(b=>download(b,'Earthworks-'+yard.plan.seed+'-'+yard.clock+'.png'))
});
addEventListener('keyup',e=>keys.delete(keyName(e)));
addEventListener('blur',()=>{clear();camera.release()});addEventListener('resize',()=>dirty=true);
document.addEventListener('visibilitychange',()=>{clear();if(document.hidden&&sample)sample.hidden=true});
let warm=Infinity,sample=null,finished=false;
if(trial){
 // Keep the measurement reproducible. Escape always opens normal free play.
 for(const name of ['pointerdown','pointerup','click','dblclick','wheel','change']){
  window.addEventListener(name,e=>{if(!finished){e.preventDefault();e.stopImmediatePropagation()}},{capture:true,passive:false});
 }
 window.addEventListener('keydown',e=>{if(!finished&&e.key==='Escape')location.replace(address(yard.plan))},true);
 $('cycle').disabled=true;$('auto19').disabled=true;
}
function startTrial(t){
 r.shadows.reset();sample={timing:frameLog21(),draws:0,lastClock:0,presents:[],lastPresent:t,lastSubmit:0,submissions:[],start:t,frames:[],cost:[],sizes:new Set(),outliers:[],peak:0,lag:[],mass:0,tri:0,hidden:false};then=t;acc=0;if(yard.order24)pause(false);else crew(true);then=t;
}
function summarize(list){
 const a=list.slice().sort((a,b)=>a-b),q=p=>+(a[Math.max(0,Math.ceil(a.length*p)-1)]||0).toFixed(3);
 return {median:q(.5),p95:q(.95),p99:q(.99),max:q(1)}
}
async function finishTrial(t){
 finished=true;const a=sample;sample=null;
 crew(false);pause(true);hud();await r.done();
 const e=earth.excavator,d=earth.dozer,c=yard.stats;
 await rec.stop();
 await rec.drain();
 await earth.drain34();
 const result={bedTiming34:{...earth.timing34},openingBed22:{...bed22.stats},transfer22:{...r.transfer22},timing21:{fractureStreams:{...r.seams},gpuShadow:{...r.shadows.stats},presentBuckets:a.timing.buckets,drawMs:summarize(a.timing.draw),hudMs:summarize(a.timing.hud),worst:a.timing.stalls},renderCeiling:ceiling20,cabTriangles:r.cabTriangles,terrain20:yard.truck.road?.fines?.dirt?.audit(),cab19:camera.index>=10?cabUnit():null,rubble19:yard.truck.road?.fines?.audit(),tires19:yard.truck.enabled?[yard.truck.tractionReport(),yard.truck2.tractionReport?.()]:null,calibration:yard.fleet.enabled?{look:yard.plan.look,bloom:yard.plan.bloom,profile:yard.plan.scan,detector:yard.plan.detector,dynamics:[yard.truck.dynamicsReport(),yard.truck2.dynamicsReport()]}:null,fleet:yard.fleet.enabled?yard.fleet.report():null,sensors:{...r.sensors.stats},shift:yard.truck.enabled?{estimates:yard.log.predictions,loads:yard.cycle?.loads,done:yard.cycle?.done||false,road:{...yard.truck.road.stats},balance:yard.truck.road.audit(),samples:yard.log.length}:null,technique:'Earthworks',version:'38.0',submission_ms:summarize(a.submissions),submissionGapsOver34:a.submissions.filter(x=>x>34).length,showcase:film?.report(),shift25:shift?.report(),order24:yard.order24?.snapshot(),jobs24:yard.order24?.jobs,events24:yard.order24?.export().events,field23:yard.field23?.snapshot(),events23:yard.field23?.events,lidar:rec.report(),water:yard.runoff?.audit(),weather:yard.weather?.events,policy:yard.fleet.policy?.report?.(),sceneDraws:a.draws,simulatedFrames:a.presents.length,simulation_fps:1000*a.presents.length/(t-a.start),present_ms:summarize(a.presents),gapsOver34:a.presents.filter(x=>x>34).length,gapsOver50:a.presents.filter(x=>x>50).length,stress,stressHits,freight:{...yard.cargo.stats},landings:yard.cargo.landings,trips:yard.truck.trips,truckPhase:yard.truck.phase,tripM:yard.truck.distance,rubble:{...yard.rubble.stats},dust:{...r.dust},overloadFailures:c.overloadFailures,gravityWorkJ:c.gravityWorkJ,travel_m:yard.drive.distance,fixtures:{...yard.furniture.stats},breaches:c.breached,affected:c.damaged,ball_impacts:rig.state.impacts,lots:cranes.map(({state:s})=>({count:s.count,broken:s.broken,sleeping:s.sleeping,impacts:s.impacts,impact_kj:s.peakImpactJ/1000})),crossHits:c.crossHits,crossImpulse:c.crossImpulse,crossPeakNs:c.crossPeakNs,crossHardHits:c.crossHardHits,sleeping:c.sleeping,plan:fromURL,end_lot:yard.plan.lot,extended:params.has("extended"),adapter:r.info,canvas:[canvas.width,canvas.height],scales:[...a.sizes],msaa:4,frames:a.frames.length,time_s:(t-a.start)/1000,simulation_s:yard.clock/240,avg_fps:1000*a.frames.length/(t-a.start),frame_ms:summarize(a.frames),step_ms:summarize(a.cost),pending_ticks:summarize(a.lag),outliers:a.outliers,over25:a.frames.filter(t=>t>25).length,over50:a.frames.filter(t=>t>50).length,hidden:a.hidden,triangles:a.tri,scenery:r.culled,backend:e.backend,gpu_batches:e.gpuPasses,fallbacks:e.gpuFallbacks,peak_points:a.peak,mass_error_kg:a.mass,delivered_kg:e.placedKg,pushed_kg:d.pushedKg,crest_drop_m:d.ridgeDrop,impacts:c.impacts,broken:c.broken,bodies:c.count,tool_contacts:c.toolHits,rubble_contacts:c.rubblePushes,coarse_kg:e.bypassedKg};
 $('timing').innerHTML='<p><strong>'+result.simulation_fps.toFixed(1)+' FPS</strong> &nbsp; · &nbsp; p99 '+fmt(result.present_ms.p99)+' ms</p><p>'+result.simulation_s+' seconds · '+result.simulatedFrames.toLocaleString()+' updates · '+result.canvas.join(' × ')+'</p><p>'+e.gpuPasses+' GPU soil batches · '+e.gpuFallbacks+' fallbacks<br>'+kg(e.placedKg)+' kg placed · '+fmt(d.pushedKg/1000)+' t pushed<br>'+c.broken+' pieces released · '+c.rubblePushes+' rubble contacts<br>'+result.fixtures.broken+' fixtures down · '+result.fixtures.moving+' pieces moving<br>'+kg(result.rubble.dumpedKg)+' kg dumped · '+kg(result.rubble.dozedKg)+' kg dozed'+(yard.truck.enabled?'<br>'+kg(result.freight.loadedKg)+' kg loaded · '+kg(result.freight.deliveredKg)+' kg delivered<br>'+kg(result.freight.storedKg)+' kg in bunker · '+(result.fleet?result.fleet.trucks.reduce((s,v)=>s+v.trips,0):result.trips)+' trips':stress?'<br>'+stressHits+' simultaneous test contacts · '+c.sleeping+' at rest':'')+'</p>';
 if(result.fleet&&!yard.plan.perimeter){
   const n=result.fleet.navigation;
   $('timing').innerHTML='<p><strong>'+result.simulation_fps.toFixed(2)+' FPS</strong> · p99 '+fmt(result.present_ms.p99)+' ms</p><p>'+result.simulation_s.toFixed(1)+' s · '+result.simulatedFrames.toLocaleString()+' updates · '+result.canvas.join(' × ')+'</p><p>'+result.fleet.trucks.map((v,i)=>'0'+(i+1)+' · '+v.trips+' trips · '+kg(v.storedKg)+' kg stored').join('<br>')+'<br>'+n.sensorStops+' LiDAR stops · '+n.sensorDetours+' scan detours<br>'+n.collisions+' contacts · '+n.physicalGuards+' collision guards<br>'+result.lidar.matched+' synchronized samples · '+result.sensors.dropped+' camera drops</p>'
 }
 if(yard.plan.perimeter){
   const nav=result.fleet.navigation;
   $('timing').innerHTML='<p><strong>'+result.simulation_fps.toFixed(1)+' FPS</strong> · p99 '+fmt(result.present_ms.p99)+' ms</p><p>'+result.simulation_s.toFixed(1)+' s · '+result.simulatedFrames.toLocaleString()+' updates · '+result.canvas.join(' × ')+'</p><p>'+nav.arrivals+' arrivals · '+nav.detours+' reroutes<br>'+nav.sensorScans+' roof scans · '+nav.sensorStops+' LiDAR stops<br>'+nav.collisions+' contacts · '+nav.physicalGuards+' collision guards</p>'
 }
 if(result.order24)$('timing').innerHTML='<p><strong>'+result.simulation_fps.toFixed(2)+' FPS</strong> · p99 '+fmt(result.present_ms.p99)+' ms</p><p>'+result.order24.phase+' · '+result.order24.creditedKg+' kg verified · '+result.order24.interventions+' takeover</p>';
 if(result.shift25)$('timing').innerHTML='<p><strong>'+result.simulation_fps.toFixed(2)+' FPS</strong> · p99 '+fmt(result.present_ms.p99)+' ms</p><p>'+result.shift25.queue.completed+' jobs verified · '+(result.shift25.surveys?.cycles||0)+' surveys · '+result.shift25.queue.points+' points</p>';
 if(result.field23)$('timing').innerHTML='<p><strong>'+result.simulation_fps.toFixed(2)+' FPS</strong> · p99 '+fmt(result.present_ms.p99)+' ms</p><p>'+result.field23.orders+' streets · '+result.field23.storedKg+' kg delivered · '+result.field23.seconds+' s</p>';
 const note=document.createElement('p');
 note.textContent=result.hidden?'Tab left the foreground. Run again for comparable timing.':
   'Longest interval '+result.present_ms.max.toFixed(1)+' ms · '+result.gapsOver34+' over 34 ms';
 $('timing').append(note);
 $('export').onclick=()=>download(new Blob([JSON.stringify(result,null,2)],{type:'application/json'}),'Earthworks-'+yard.plan.seed+'.json');
 $('bench').onclose=()=>location.replace(address(yard.plan));$('bench').showModal()
}
import {presentation21,frameLog21} from './pacing21.js';
import {motionClock as makeDisplayClock,recoverySlot35} from './motionClock.js';
const frameTicks=makeDisplayClock(),present21=presentation21(),batch35=recoverySlot35();
let hudWork21=0,lastTourFrame=-Infinity;
let motionCount=0,motionClock=-1,frames=0,elapsed=0,low=0,high=0,probe=0,latency=0;
const endTick=(feature?175:fromURL.contract?(params.has('extended26')?195:125):fromURL.cleanup?310:stress?15:fromURL.fleet?(params.has('quick')?8:fromURL.perimeter?100:235):fromURL.haul?98:params.has('extended')?48:fromURL.clearance===2?29:fromURL.clearance===1?28:fromURL.lot>=3?23:28)*240;
function trialEnded20(){
 if(yard.queue25)return shift.ended||yard.clock>=endTick;
 if(yard.order24)return yard.clock>=endTick||['hold','complete'].includes(yard.order24.phase);
 return !!yard.field23?.fault||yard.clock>=endTick||yard.fleet.enabled&&yard.cycle?.done||yard.plan.perimeter&&yard.fleet.nav.routes.A.arrived&&yard.fleet.nav.routes.B.arrived
}
function loop(t){
 if(failed||finished)return;
 const modal=!!document.querySelector('dialog[open]');
 if(resetting||modal||document.hidden||bladeOnly&&film?.transition){then=0;requestAnimationFrame(loop);return}
 if(trial&&!sample&&t>=warm)startTrial(t);
 const dt=then?t-then:0;then=t;
 // Keep the wheel, blade, cab and automated paths on the same display cadence.
 // Match the production 4-tick loop for every normal benchmark. An
 // explicit diagnostic can still exercise the variable submit path.
 const fixed=stress||!!yard.truck.enabled||!trial||!params.has('uncapped');
 let slot21=!fixed;
 const active=!paused&&!resetting&&!camera.editing&&(!yard.field23||yard.crew&&!yard.field23.done&&!yard.field23.fault)&&(!trial||!!sample);
 if(active){
   // Submit the first solve immediately when starting at rest. The pose
   // appears in the first 60 Hz slot, instead of waiting two intervals.
   const seedStep=dt===0&&(yard.clock===0||bladeOnly&&film?.visible&&drawAt===yard.clock&&dirty)&&fixed&&!working&&!slow;
   acc=Math.min(60,acc+(seedStep?4:0)+frameTicks(dt,fixed)*(film?.rate?.()??(slow?.25:1)));
   slot21=slot21||acc>=3.99999;
   const due35=batch35(t,dt,working?0:acc,fixed,!!film?.visible);
   if(due35&&(!sample||!trialEnded20())){
     let n=due35;if(sample)n=Math.min(n,endTick-yard.clock);
     // Stop catch-up batches exactly at the next exposure, so two or
     // three physics steps cannot move the camera past an intended tick.
     if((yard.field23||yard.order24)&&r.sensors.active&&n>4){
       for(let k=4;k<n;k+=4)if(r.sensors.due(yard.clock+k)){n=k;break}
     }
     acc-=n;const oldLot=yard.plan.lot,cmd=actions(),snap=sample,start=performance.now();
     // Preserve 60 Hz contact boundaries even on a 30 Hz display.
     // A delayed frame may require two or three complete physics updates.
     const guided=!!(film?.visible&&film.command);
     async function advance(){
       // Give the compositor one coherent, already-solved pose before
       // advancing the next four substeps. Keep input and simulation time
       // tied to this slot even when the new contact pass finishes late.
       if(fixed){
         if(globalThis.scheduler?.yield)await globalThis.scheduler.yield();
         else await Promise.resolve();
         // A pause, reset or handoff can arrive during the yield.
         if(paused||resetting||camera.editing||document.hidden||guided&&!film?.visible)return null;
         // In a recovery burst there may be just one half-slot before
         // the next pose. Prefer a short local grid solve if needed.
         earth.frameEnd40=t+(n===4&&acc>=1.99999?7.8:15.3)
       }
       if(!fixed)return yard.tick(n,cmd);
       let inputs;
       for(let i=0;i<n;i+=4){
         if(stress)stressContact();
         if(trial&&yard.queue25)shift.test();
         inputs=film?.visible&&film.command?await yard.tick(4,film.command(),false):yard.queue25?await shift.journal.tick(cmd,yard.crew&&!stress):await yard.tick(4,cmd,yard.crew&&!stress);
         if(yard.queue25)shift.after();
         if(film?.visible&&film.solved()&&!trial)break;
         if(trial&&yard.order24&&trialEnded20())break;
       }
       return inputs;
     }
     working=advance().then(inputs=>{
        if(!inputs)return;
        if(oldLot!==yard.plan.lot){
          if(!trial)history.replaceState(null,'',address(yard.plan));
          if(yard.active===2&&camera.index!==0)camera.view(camera.index);
          if(!trial)notify('Driving to '+streetName(yard.plan.lot))
        }
        if(voiced&&!paused&&!camera.editing){sound.fixtures(yard.furniture,yard.plan.site);sound.update(yard.crane.state,yard.crane.events,inputs.crane,n/240,yard);motor.update(earth.state,inputs[earth.state.machine],n/240,yard,inputs)}
        if(snap){const e=earth.excavator;snap.cost.push(performance.now()-start);snap.mass=Math.max(snap.mass,Math.abs(e.massErrorKg));snap.peak=Math.max(snap.peak,e.mpmCount)}
        dirty=true;
     }).catch(fail).finally(()=>{earth.frameEnd40=0;working=null})
   }
 }
 const redrawHUD21=!active&&dirty;
 // The final step changes to a paused state as soon as it solves.
 // Keep its normal time slot on fast displays instead of flashing it early.
 const ending=tour&&film?.visible&&paused&&(film.phase==='done'||film.transition)&&drawAt!==yard.clock;
 const drawNow21=(!ending||t-lastTourFrame>=12.5)&&(dirty||(active&&(!fixed||drawAt!==yard.clock)))&&present21(t,slot21,active,!!sample&&trialEnded20());
 // At high refresh rates do not submit a second HDR pass for the same solved pose.
 // The motion counter below only credits advances of the physics clock.
 if(drawNow21){
   if(sample)sample.draws++;
   const startDraw=performance.now(),captureDue=r.sensors.due(yard.clock);
   const display=display40?.active&&film?.visible&&(active||ending)
     ?display40.select(film.phase==='city'?'city':'soil',yard.clock):null;
   redraw(false,display);if(tour)lastTourFrame=t;film?.submitted?.(t);audit27?.(t,paused);
   if(sample&&sample.lastClock!==yard.clock){
     // Times for distinct solved poses only. Keep CPU submission intervals
     // separate from the browser animation timestamps. Neither measures scan-out.
     const submitted=submit21[8];
     if(sample.lastSubmit)sample.submissions.push(submitted-sample.lastSubmit);
     sample.lastSubmit=submitted;
     const gap=t-sample.lastPresent;sample.presents.push(gap);sample.lastPresent=t;sample.lastClock=yard.clock;
     sample.timing.mark(gap,yard.clock,performance.now()-startDraw,hudWork21,!!working,captureDue,yard.stats.broken,submit21);hudWork21=0
   }
 }
 // Give 90/120/144 Hz panels a spare callback for layout and map work.
 // On slower displays update after submission and bound HUD latency.
 if(redrawHUD21||(active&&t>=lastHud&&(!drawNow21||dt>=13||t>=lastHud+24))){
   const origin=performance.now();hud();const ms=performance.now()-origin;
   hudWork21+=ms;if(sample)sample.timing.hud.push(ms);
   lastHud=t+93
 }
 if(active&&drawNow21&&t>probe){probe=t+330;const t0=performance.now();r.done().then(()=>latency=.65*latency+.35*(performance.now()-t0))}
 if(sample&&dt>0){
   if(dt>20&&sample.outliers.length<60)sample.outliers.push({dt,tick:yard.clock,broken:yard.stats.broken,hits:yard.stats.impacts,drawn:r.triangles});sample.frames.push(dt);sample.lag.push(acc);sample.sizes.add(r.scale);sample.tri=Math.max(sample.tri,r.triangles);
   if(trialEnded20()&&!working){finishTrial(t).catch(fail);return}
 }
 if(active&&dt>0){
   elapsed+=dt;frames++;if(motionClock!==drawAt){motionClock=drawAt;motionCount++}
   if(elapsed>=1000){
     const hz=1000*motionCount/elapsed;txt('hz',Math.round(1000*motionCount/elapsed));motionCount=frames=elapsed=0;
     low=hz<57&&latency>11&&!slow&&(film?.rate?.()??1)===1?low+1:0;// On a synchronized canvas, queue completion includes the wait for
     // refresh. Restore guided quality at a covered cut after stable motion.
     high=hz>59.6&&latency<(film?.visible?22:7.5)?high+1:0;
     if(low>=2&&r.scale>.62&&!(hz>=29&&hz<=31&&latency<24)){r.setScale(Math.max(.62,r.scale-.12));low=high=0}
     if(!film?.visible&&high>=24&&r.scale<ceiling20){r.setScale(Math.min(ceiling20,r.scale+.06));low=high=0}
   }
 }
 requestAnimationFrame(loop);
}
// Run the first fracture, wheel and cab paths while the loading screen is up.
// No logging to disk, sensor callbacks, live dispatch edits or retained cargo.
async function warm20(){
 const progress=(n,total)=>{if(!failed)txt('error',n<total?'Fitting facades · '+n+' of '+total+' buildings':'Checking machine controls, contacts and terrain…')};
 if(!fromURL.haul||!fromURL.fleet){
   // Exercise the real solver, chip shapes and sparse pipeline under
   // the loading cover. The site is regenerated below before first use.
   // Nothing passes to recording, saved shifts or the player's score.
   r.district(fromURL);yard.generate(fromURL);await r.prepare(yard,progress);resetSeats(yard);
   const warmWalls=Array.from(new Set([fromURL.lot,0,1,2]),i=>cranes[i]);
   function loadContact(index){
     for(const b of warmWalls){
       const box=b.bounds,x=.5*(box.min[0]+box.max[0]);
       b.collide(x+(index?1.17:0),box.min[1]-.32,1.43+index*1.55,0,8,0,.65,2900,true);b.step(0)
     }
   }
   loadContact(0);
   // Prepare the automated linkage and the GPU readback path too.
   // Let the device finish submissions between the first moving passes.
   const crewWarm=!fromURL.perimeter&&!fromURL.haul&&!fromURL.cleanup;
   const count=crewWarm?82:38;
   for(let k=0;k<count;k++){
     if(k===27)loadContact(1);
     await yard.tick(4,{},crewWarm&&k>=16);
     if(k===0||k===5||k===23||k===29||k===45||k===count-1){
       r.draw(yard,yard.plan,camera.pose(),1/60);
       if(k===5||k===23)await r.done()
     }
   }
   await r.done();return
 }
 r.district(fromURL);yard.generate(fromURL);await r.prepare(yard,progress);resetSeats(yard);yard.crew=true;
 const paint=async i=>{camera.view(i);r.draw(yard,yard.plan,camera.pose(),0);await r.done()};
 // Prepare both range workers and exercise repeated moving mirror and
 // shadow passes on a disposable site. No camera or scan is saved.
 rec.live(yard);
 // Prime an actual offscreen exposure and decoder without registering
 // any live metadata, scanner, labels or user recording as an observation.
 r.sensors.start({hz:5});
 await paint(5);
 if(fromURL.contract){orders.reset();yard.crew=false;shift.reset();yard.order24.strike()}
 for(let frame=0;frame<(fromURL.contract?386:184);frame++){
   if(!fromURL.cleanup&&!fromURL.contract&&(frame===0||frame===24))stressContact();
   if(yard.queue25)await shift.journal.tick(actions(),false);else await yard.tick(4,{},true);
   if(fromURL.contract&&frame===12){hud();await paint(5)}
   if(fromURL.contract&&frame===360){yard.order24.mark();camera.view(5);orders.hud();await paint(5)}
   if(fromURL.contract&&frame===381){orders.hud();await paint(5)}
   if(frame===2||frame===48||frame===156||frame===183)await paint(frame===2?10:frame===48?11:5);
   if(frame%12===3&&frame<156){
     camera.view(frame<84?10:5);
     r.draw(yard,yard.plan,camera.pose(),1/60);
     if(frame%48===3)await r.done()
   }
 }
 await r.sensors.endWarmup35();
 await rec.drain();stressHits=0;yard.crew=false;camera.view(0)
}
if(!failed)txt('error','Checking machine controls, contacts and terrain…');
sounds();yard.restoring25=true;await warm20();yard.restoring25=false;earth.readbackBudgetMs=10;await regenerate(fromURL,false,true);
if(play||lab||tour)entry28({y:yard,lab,notify,refresh(){dirty=true;hud()}});
if(tour){
 const qa28=null;
 const timing=params.get('timing')==='1';
 if(!trial&&params.get('buffer')!=='0'&&params.get('quality')!=='light'){
   try{
     const {tourDisplay40}=await import('./tourDisplay40.js?v=pace2');
     display40=await tourDisplay40(canvas,r.dev,timing,()=>{dirty=true})
   }catch{display40=null}
 }
 film=tour28({y:yard,soilOnly,bladeOnly,timing,display:display40,pause,paused:()=>paused,sound:()=>voiced,toggle:()=>$('sound').onclick(),
   async reset(p){await regenerate(p,false,true);acc=0;then=0;drawAt=0},
   async prime(){
     if(high>=10&&r.scale<ceiling20){
       r.setScale(Math.min(ceiling20,r.scale+.06));high=low=0
     }
     drawAt=yard.clock;redraw();await r.done();
     await new Promise(requestAnimationFrame);then=0;acc=0
   },
   handoff(){display40?.dispose();display40=null;choose(yard.active);pause(true);dirty=true;history.replaceState(null,'',address(yard.plan));notify('You have control · Space to resume · C to build')},
   refresh(){dirty=true;hud()},finished:qa28?.done});
 if(bladeOnly){
   txt('loading','Preparing the blade pass…');
   txt('error','Running the excavator cut and pour');
   await film.prepareBlade(v=>txt('error','Running the excavator cut and pour · '+Math.round(v*100)+'%'));
   drawAt=yard.clock;acc=0;then=0
 }
 if(qa28)audit27=(t,p)=>qa28.draw(t,p,film.phase);
 pause(!soilOnly||matchMedia('(prefers-reduced-motion: reduce)').matches||params.has('paused'));hud();redraw();
 if(soilOnly){
   // Load directly on the excavator. Finish the initial camera submission
   // before revealing it and starting the fixed-step presentation clock.
   await r.done();
   if(!failed)$('boot').classList.add('gone');
   await new Promise(requestAnimationFrame);
   dirty=true
 }
}
if(feature){
 film=showcase27({yard,camera,shift,trial,pause,paused:()=>paused,sound:()=>voiced,toggleSound:()=>$('sound').onclick(),
  refresh(){dirty=true;hud()},reset:()=>regenerate(fromURL,false,true),notify,params});

 pause(!trial);hud();redraw();
}
if(!feature&&!trial&&shift&&params.has('resume25'))await shift.load(params.get('resume25'));
if(params.has('sensors')&&fromURL.fleet)rec.start();
if(params.has('challenge')&&fromURL.fleet){
 for(const unit of ['A','B'])if(params.get('challenge').includes(unit))yard.fleet.nav.challenge(unit,params.get('rock')?.includes(unit)?'rock':'drum');
}
if(fromURL.fleet&&params.has('debris'))for(const unit of ['A','B'])if(params.get('debris').includes(unit))yard.fleet.nav.testDebris(unit,params.get('fixed')?.includes(unit)?'fixed':'loose');
if(trial){warm=performance.now()+(shift?0:1650);notify(yard.order24?'Measuring a live contract · Esc to cancel':'Measuring the full crew · Esc to cancel')}
if(!tour&&(params.has('follow')||fromURL.haul)&&yard.plan.clearance===1)camera.view(5);
if(params.has('cab')&&yard.truck.enabled){drive19(params.get('cab')==='B'?'B':'A');redraw();dirty=true}
if(!tour&&params.has('soil')&&!yard.truck.enabled){choose(1);camera.view(2);redraw();dirty=true}
if(!feature&&params.has('demo'))crew(true);if(!feature&&params.has('paused'))pause(true);
requestAnimationFrame(loop);
