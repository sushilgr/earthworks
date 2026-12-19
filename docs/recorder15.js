import {createObserver25} from './observe25.js';
import {panel16} from './panel16.js';
import {packFrame} from './sensors15.js';
const $=id=>document.getElementById(id),colors=[[148,183,199],[94,115,121],[195,173,132],[211,84,65],[155,134,169],[224,199,182],[250,187,59],[232,118,49],[120,140,203],[86,198,189],[172,206,93],[199,138,94],[178,163,146],[102,86,68],[203,115,74]];
const set=(id,val)=>{if($(id).textContent!==val)$(id).textContent=val};
const tiles21=new WeakMap();
function thumbnails(p){
 const {width:W,height:H,rgb,depth,seg}=p,w=W>>1,h=H>>1;
 for(let j=0;j<3;j++){
   const c=$(['rgb15','depth15','seg15','cloud15'][j]);
   if(c.width!==w||c.height!==h){c.width=w;c.height=h}
   const ctx=c.getContext('2d');let im=tiles21.get(c);
   if(!im||im.width!==w||im.height!==h){im=ctx.createImageData(w,h);tiles21.set(c,im)}
   const b=im.data;
   for(let i=0;i<w*h;i++){
     const a=4*i,pix=2*((i%w)+Math.floor(i/w)*W),k=3*pix;
     if(!j){b[a]=rgb[k];b[a+1]=rgb[k+1];b[a+2]=rgb[k+2]}
     if(j===1){const v=depth[pix]?1/(1+depth[pix]*.055):0;b[a]=v*v*300;b[a+1]=v*281;b[a+2]=v*167+50}
     if(j===2){const color=colors[seg[pix]>>>24]||colors[0];b[a]=color[0];b[a+1]=color[1];b[a+2]=color[2]}
     b[a+3]=255
   }
   ctx.putImageData(im,0,0);
 }
}
// Simulator truth lives beside the observations. No controller is given
// this array through a sensor input. Coordinates are metres, angles radians.
function truth23(y){
 const f=y.field23;if(!f)return;
 const pose=t=>({x:t.x,y:t.y,z:t.z,yaw:t.yaw,speed:t.speed,left:t.leftSpeed,right:t.rightSpeed,driveN:t.driveForceN,slip:t.slip,tip:[...t.tip]});
 const e=y.earth.excavator,d=y.earth.dozer;
 return {...f.snapshot(),firstStreet:y.plan.startRoad,firstOffsetM:y.plan.stopOffset,
  excavator:{...pose(e),slew:e.slew,q:[...e.q],dq:[...e.dq]},dozer:{...pose(d),lift:d.lift,bladeResistanceN:f.dz.loadN},
  shardColumns:['instance','mode','assignedTruck','kg','x','y','z','yaw','pitch','bladeContacted'],
  shards:f.rocks.map(o=>[40001+o.id,o.mode,o.truck?'B':'A',o.kg,o.x,o.y,o.z,o.yaw,o.pitch,o.touched])}
}
function metadata(y){
 const v=t=>({x:t.x,y:t.y,z:t.z,yaw:t.yaw,pitch:t.pitch,roll:t.bodyRoll,phase:t.phase,speed:t.speed,payloadKg:t.carried,steer:t.steer,targetSteer:t.routeSteer16,targetSpeed:t.routeSpeed16,blocked:t.blocked,tip:t.tilt,trips:t.trips,wheelLoads_N:Array.from(t.wheelLoads)});
 const g=y.grader;
 const n=y.fleet.nav,agents=Object.fromEntries(['A','B'].map(u=>[u,{route:n.routes?.[u]?.status,scanStop:n.routes?.[u]?.sensorStop,apronCaution:(n.routes?.[u]?.cautionUntil||0)>y.clock/240,challenge:n.routes?.[u]?.challengeState,challengeKind:n.routes?.[u]?.challengeKind,action:{...n.driver?.last?.[u.toLowerCase()]}}]));
 return {queue25:y.queue25?.snapshot(),order24:y.order24?.snapshot(),crew:y.crew,field23:truth23(y),site22:!y.field23&&n.site22?{units:{A:{...n.site22.units.A},B:{...n.site22.units.B}},blade:{...n.site22.blade}}:undefined,recovery21:n.recovery21?{...n.recovery21}:undefined,sweeper21:y.truck2?.sweeper21?{...y.truck2.sweeper21}:undefined,ground20:{...y.truck.road?.fines?.dirt?.stats},tires19:[y.truck.tractionReport?.(),y.truck2.tractionReport?.()],rubble19:{...y.truck.road?.fines?.stats},scanProfile:y.plan.scan,detector:n.detection,accelerationProfile:y.plan.launch,illumination:y.plan.look,cameraResponse:'scene color before display processing',agents,perimeter:y.plan.perimeter,closure:n.closure,goals:[n.routes?.A.goal,n.routes?.B.goal],driver:n.driver?.mode,seed:y.plan.seed,wetness:Math.round(y.weather.wet*100),phase:y.cycle?.phase,loader:y.fleet.active,trucks:[v(y.truck),v(y.truck2)],
  grader:{x:g.x,y:g.y,z:g.z,yaw:g.yaw,speed:g.speed,bladeYaw:g.bladeYaw,lift:g.bladeLift,phase:g.phase},
  bucket:Array.from(y.earth.excavator.tip),forecast:y.fleet.prediction,truth:{storedKg:y.cargo.stats.storedKg,peakRutM:y.truck.road.stats.maxRutM,gradedM3:g.bladeM3}}
}
export function recorder(r,params,save,notify,dirty){
 const stream=false;
 let clip=[],pending=Promise.resolve(),shown=-1,savedStats=null;
 let recording=false,stopping=null,vision=false,lastPlan=null,lastTick=-1;
 const observer=createObserver25();
 const s=r.sensors, panel=panel16(save,notify,dirty,params.has('benchmark'));
 async function handle(packet,saveFrame){
   if(saveFrame&&!packet.packed)packet.packed=packFrame(packet);
   const data=await panel.join(packet,saveFrame?stream:null,observer.accept);
   if(!saveFrame)return;
   if(!stream){clip.push({i:packet.sequence,data});if(clip.length>75)clip.shift();dirty();return}

 }
 // Camera and both independent roof exposures are scheduled at the
 // same solved tick. The yard snapshot is reserved for recording metadata.
 function capture(saveFrame){
   s.start({hz:5,metadata:y=>{
     panel.scanFor(y,true,vision&&!y.restoring25?observer.stamp():null);
     if(!saveFrame)return {queue25:y.queue25?.snapshot()};
     return {...metadata(y),weather:y.weather.state(),route:y.fleet.nav.status,policy:y.fleet.policy.mode}
   },onFrame:p=>handle(p,saveFrame)})
 }
 function start(){
   if(recording||stopping)return;
   clip=[];shown=-1;savedStats=null;pending=Promise.resolve();panel.begin();
   recording=true;capture(true);dirty()
 }
 function stop(){
   if(stopping)return stopping;
   const archive=recording;recording=false;s.stop();
   stopping=s.drain().then(()=>{if(archive)savedStats={...s.stats}}).finally(()=>{stopping=null;dirty()});
   return stopping
 }
 async function reset(){
   observer.reset();vision=false;lastPlan=null;lastTick=-1;
   await stop();panel.reset();clip=[];shown=-1;savedStats=null;$('lab15').querySelector('.thumbs').hidden=true
 }
 function live(y){
   const enabled=!!(y.plan.contract&&y.fleet.enabled&&!y.restoring25);
   if((vision&&!enabled)||(lastPlan&&lastPlan!==y.plan)||y.clock<lastTick)observer.reset();
   lastPlan=y.plan;lastTick=y.clock;vision=enabled;
   if(!recording&&!stopping){
     if(vision&&!s.active)capture(false);
     if(!vision&&s.active)s.stop()
   }
   if(!s.active)panel.scanFor(y)
 }
 async function drain(){await s.drain();await panel.drain();await observer.drain()}
 function hud(y){
   const d=y.fleet,g=d.grader,p=d.prediction,job=d.jobs.at(-1);
   for(const el of [$('lab15'),$('dispatch15')])el.hidden=!d.enabled;
   document.body.classList.toggle('fleet15',d.enabled);set('storedLabel',d.enabled?'Both destinations':'In bunker');
   if(!d.enabled)return;
   const state=t=>t.holdLane?'Yielding':t.phase==='ready'?Math.abs(t.speed)>.08?'Positioning':t===d.loader?'At loader':'Staged':({return:'Returning',manual:'Manual',haul:'Hauling',tip:'Tipping',lower:'Lowering'}[t.phase]||t.phase);
   set('southState',state(y.truck));set('eastState',state(y.truck2));
   set('gradeState',({standby:'Standby',secure:'Reserving road',approach:'Approaching',lower:'Lowering blade',grade:'Grading',reverse:'Returning',raise:'Lifting blade'})[g.phase]);
   set('prediction',(p?Math.round(p.forecastMM):'—')+' / '+d.threshold+' mm');
   set('gradeResult',job?Math.round(job.before.maxRutM*1000)+' → '+Math.round(job.after.maxRutM*1000)+' mm':'Awaiting survey');
   set('routeStage',y.cycle?.done?'Shift complete':d.service?'South road closed':'Bay reserved · 0'+(d.active==='A'?1:2));
   const stats=savedStats??s.stats,active=recording;
   set('recLight',active?'● 5 HZ':'OFF');set('record15',active?'Stop sensors':'Start sensors');
   $('save15').disabled=!clip.length;
   const a=panel.matched?.packet;
   if(a&&(active||clip.length)&&shown!==a.sequence){
     shown=a.sequence;thumbnails(a);panel.preview();$('lab15').querySelector('.thumbs').hidden=false
   }
   set('sample15',stats.errors?'Capture error · '+stats.errors:a&&(active||clip.length)?stats.completed+(stats.completed===1?' frame · ':' frames · ')+(panel.matched?.total||0).toLocaleString()+' hits · '+stats.dropped+' lost':'RGB · Depth · IDs · Dual LiDAR');
   panel.render(y)
 }
 $('record15').onclick=async()=>{
   const b=$('record15');b.disabled=true;
   try{if(recording){await stop();notify('Capture stopped · Save clip to keep the latest 75 frames')}else{start();notify('Camera + two scanners · 5 Hz')}}finally{b.disabled=false}
 };
 $('save15').onclick=()=>{if(clip.length)save(new Blob(clip.slice().sort((a,b)=>a.i-b.i).map(v=>v.data),{type:'application/octet-stream'}),'Pier-27-'+(savedStats??s.stats).lastTick+'.fleet')};
 return {start,stop,hud,reset,configure:panel.configure,get latest(){return panel.latest},get selected(){return panel.selected},select:panel.select,live,report:panel.report,drain,
  get recording(){return recording},get vision(){return observer.latest},get visionStats(){return observer.stats}}
}
