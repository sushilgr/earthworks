import {createLidar16,drawLidar16,scanRecord22,ply16} from './lidar16.js';
import {address} from './planner.js';
const $=id=>document.getElementById(id),set=(id,s)=>{if($(id).textContent!==s)$(id).textContent=s};
const colors={A:'#ffc371',B:'#7dded5'}, units=['A','B'];
function districtView(y,selected){
 const n=y.fleet.nav,g=$('route16').getContext('2d');
 const X=x=>181+5*x,Y=y=>159-5*y;
 g.fillStyle='#10292d';g.fillRect(0,0,540,314);
 g.lineJoin=g.lineCap='round';
 function path(points,color,width){
  g.beginPath();for(const p of points)g.lineTo(X(p.x),Y(p.y));g.lineWidth=width;g.strokeStyle=color;g.stroke()
 }
 function box(o,hx,hy,color){
  g.save();g.translate(X(o.x),Y(o.y));g.rotate(-o.yaw);g.fillStyle=color;g.fillRect(-hx*5,-hy*5,hx*10,hy*10);g.restore()
 }
 for(const e of n.network.edges)path(e.path,'#28484a',21);
 for(const q of y.plan.lots)box(q.wall,q.wall.hx,q.wall.hy,'#345157');
 for(const e of n.network.edges)path(e.path,'#597473',1.5);
 for(const u of units){
   const r=n.routes[u];path(r.path,r.sensorStop?'#ff9563':colors[u],4.4);
   const t=r.t;box({...t,x:t.x+1.485*Math.cos(t.yaw),y:t.y+1.485*Math.sin(t.yaw)},3.815,1.25,colors[u]);box(t,1.9,.91,'#173435')
 }
 if(y.field23){
   const f=y.field23;
   for(const [i,p] of f.jobs.entries()){
     g.beginPath();g.arc(X(p.x),Y(p.y),i===f.index?10:7,0,Math.PI*2);g.fillStyle=i<f.orders?'#9ce7b1':i===f.index?'#ffd584':'#a0b4bc';g.fill()
   }
   for(const q of [y.earth.excavator,y.earth.dozer])box(q,2.22,1.55,'#f99b58')
 }
 if(!y.field23)for(const p of n.network.nodes){
    g.beginPath();g.arc(X(p.x),Y(p.y),n.routes[p.unit].goal===p.name?7:3.3,0,Math.PI*2);g.fillStyle=colors[p.unit];g.fill();g.lineWidth=1.9;g.strokeStyle='#10292d';g.stroke()
 }
 for(const b of n.obstacles)box({...b,yaw:b.yaw||0},b.hx||.85,b.hy?Math.max(.7,b.hy):.85,'#ff704e');
 g.fillStyle='#1b383b';g.fillRect(361,0,179,314);
 g.font='600 16px Menlo,monospace';g.fillStyle='#bdcdca';g.fillText('TO GO',380,34);
 for(const [i,u] of units.entries()){
   const r=n.routes[u],z=76+i*100;
   g.fillStyle=colors[u];g.fillText('0'+(i+1)+'  '+r.goal.toUpperCase(),380,z);
   g.fillStyle='#e8f2e7';g.fillText(r.arrived?'Parked':Math.ceil(r.remaining)+' m',380,z+29);
   g.fillStyle='#afc8bf';g.fillText(r.arrived?'Arrived':r.status,380,z+53);
 }
 g.fillStyle='#afc8bf';g.fillText('N ↑    10 m',380,286);
 g.fillStyle='#efc87b';g.fillRect(107,81,50,3);
}
function pathView(y,selected){
 if(y.plan.perimeter)return districtView(y,selected);
 const n=y.fleet.nav,g=$('route16').getContext('2d');
 // World-aligned overview. The pale bands show drivable branches and the
 // two colored tracks show only the accepted trajectories.
 const K=11,X=x=>24+(x-3)*K,Y=y=>35+(8-y)*K;
 g.fillStyle='#10292d';g.fillRect(0,0,540,314);
 g.strokeStyle='#1b3639';g.lineWidth=1;g.beginPath();
 for(let x=0;x<540;x+=22){g.moveTo(x,0);g.lineTo(x,314)}
 for(let z=0;z<314;z+=22){g.moveTo(0,z);g.lineTo(540,z)}
 g.stroke();g.lineCap=g.lineJoin='round';
 const line=(p,color,width)=>{if(!p?.length)return;g.strokeStyle=color;g.lineWidth=width;g.beginPath();for(const q of p)g.lineTo(X(q.x),Y(q.y));g.stroke()};
 const box=(o,a,b,col,border)=>{g.save();g.translate(X(o.x),Y(o.y));g.rotate(-(o.yaw||0));g.fillStyle=col;g.fillRect(-a*K,-b*K,2*a*K,2*b*K);if(border){g.strokeStyle=border;g.lineWidth=1.5;g.strokeRect(-a*K,-b*K,2*a*K,2*b*K)}g.restore()};
 line([{x:7.55,y:-14.93},{x:7.55,y:4.3},{x:26.55,y:4.3}],'#29474a',67);
 for(const edge of n.network.edges)line(edge.path,'#73969219',1.6);
 const text=(x,y,t,color='#c3d9d9',bold=500,size=16)=>{g.font=bold+' '+size+'px Menlo,monospace';g.fillStyle=color;g.fillText(t,x,y)};
 text(42,23,'LOADER');text(212,23,'EAST');text(126,288,'SOUTH');
 g.setLineDash([4,6]);
 for(const r of n.reservations)if(r.time_s>0)box(r,r.hx,r.hy,'#040e130b',colors[r.unit]+'72');
 g.setLineDash([]);
 for(const u of units){
  const r=n.routes[u],t=r.t;
  line(r.path,r.sensorStop?'#ff9479':colors[u],u===selected?5:3.5);
  g.save();g.translate(X(t.x),Y(t.y));g.rotate(-t.yaw);
  g.fillStyle=colors[u];g.fillRect(-2.33*K,-1.25*K,7.63*K,2.5*K);
  g.fillStyle='#29444a';g.fillRect(-1.95*K,-.95*K,4.1*K,1.9*K);
  g.fillStyle='#183537';g.fillRect(3.58*K,-1*K,.58*K,2*K);
  g.fillStyle='#ffffdc';g.fillRect(5*K,-1.1*K,.27*K,2.2*K);
  g.restore()
 }
 for(const o of n.obstacles){
  if(o.hx)box(o,o.hx,o.hy,'#fc8054','#ffd1b6');
  else{g.beginPath();g.arc(X(o.x),Y(o.y),5.5,0,2*Math.PI);g.fillStyle='#ff8457';g.fill();g.lineWidth=1.6;g.strokeStyle='#ffe2b1';g.stroke()}
 }
 g.fillStyle='#203e40';g.fillRect(337,0,203,314);
 text(358,33,'LIVE DISPATCH','#a0bdbb',500,17);
 let i=0;
 for(const u of units){
   const r=n.routes[u],top=77+i*89;
   text(358,top,u==='A'?'01  SOUTH':'02  EAST',colors[u],650,19);
   text(358,top+29,u==='B'&&n.recovery21?.active?({clearance:'Sweeping',verifying:'Rescanning',approach:'Approach',braking:'Braking',resume:'Clear'})[n.recovery21.state]||'Holding':r.sensorStop?'LiDAR stop':r.stopped?'Closed':r.yield?'Yield':r.t.holdLane?'Holding':r.t.phase==='ready'?'Ready':r.t.phase[0].toUpperCase()+r.t.phase.slice(1),'#edf7eb',500,18);i++
 }
 text(358,248,'LOADER LOCK','#a0bdbb',500,16);text(358,279,y.fleet.service?'GRADER':y.fleet.active==='A'?'TRUCK 01':'TRUCK 02','#e5f4e9',650,19)
}
export function panel16(save,notify,dirty,trial){
 let profile='field';
 const eyes={A:createLidar16('A'),B:createLidar16('B')},pairs=new Map();
 function configure(scan){
   if(scan===profile)return;
   version++;profile=scan;matched=null;pairs.clear();previous=last=view=-100;revision=-1;
   for(const u of units){eyes[u].dispose();eyes[u]=createLidar16(u,{profile})}
 }
 let yard,version=0,last=-100,view=-1,previous=-100,revision=-1,selected='A';
 let stats={},matched=null;
 function scanFor(y,pair=false,stamp=null){
   if(!y.fleet?.enabled)return;
   configure(y.plan.scan);
   const n=y.fleet.nav,t=y.clock;
   if(!pair&&((t-last<48&&n.revision===revision)||units.some(u=>eyes[u].stats.inFlight>=3)))return;
   const gen=version,rev=n.revision;
   const tasks=units.map(u=>eyes[u].capture(y));
   if(last!==t||rev!==revision){
     for(const [i,task] of tasks.entries())task.then(s=>{
       if(!s||gen!==version)return;
       if(s.unit!==units[i]||s.tick!==t)throw Error('Scanner sample mismatch');
       // Each worker drives its own truck immediately, without waiting for
       // the other worker or the camera readback.
       if(n.revision===rev)n.ingestScan(s,units[i]);
       // A late scan repaints the panel without resubmitting the 3D scene.
       if(selected===units[i]&&y.clock===s.tick&&!y.crew)render(y)
     }).catch(e=>{if(gen===version){set('points16','Scanner error');console.error(e)}});
   }
   last=t;revision=rev;
   if(pair){
     pairs.set(t,{tasks,stamp});
     // Bound orphaned roof pairs if a GPU readback fails before join().
     // The capture ring permits at most 20 outstanding camera jobs.
     if(pairs.size>24)pairs.delete(pairs.keys().next().value)
   }
 }
 // Stream delivery is serialized by the sensor ring until each disk POST
 // resolves. Only this path can reuse a buffer. User clips retain ownership.
 const free22=[];
 function recycle22(data){if(free22.length<4)free22.push(new Uint8Array(data.buffer))}
 async function join(packet,stream=false,observe=null){
   const pair=pairs.get(packet.tick);pairs.delete(packet.tick);
   if(!pair)throw Error('Missing roof exposures');
   const [A,B]=await Promise.all(pair.tasks);
   if(!A||!B||A.tick!==packet.tick||B.tick!==packet.tick||A.unit!=='A'||B.unit!=='B')throw Error('Mismatched roof scans');
   observe?.(packet,A,B,pair.stamp);
   // Count time-aligned exposures even when capture to a file is off.
   // Live perception validates the pair without serializing or retaining it.
   stats.matched++;stats.hits+=A.count+B.count;stats.south+=A.count;stats.east+=B.count;
   if(stream===null)return;
   stats.recorded++;
   if(!matched||packet.sequence>matched.packet.sequence)matched={packet,A,B,total:A.count+B.count};
   const b=scanRecord22(B),s=scanRecord22(A),a=packet.packed;
   const bytes=8+a.length+b.length+s.length;
   let spool21=stream?free22.pop():null;
   if(stream&&(!spool21||spool21.length<bytes))spool21=new Uint8Array(Math.ceil(bytes/65536)*65536);
   const out=stream?spool21.subarray(0,bytes):new Uint8Array(bytes),h=new DataView(out.buffer);
   h.setUint32(0,a.length,true);h.setUint32(4,b.length+s.length,true);
   out.set(a,8);b.write(out,8+a.length);s.write(out,8+a.length+b.length);return out
 }
 function preview(){if(matched){const c=$('cloud15');if(c.width!==240||c.height!==120){c.width=240;c.height=120}drawLidar16(c,matched[selected],17)}}
 function render(y){
   if(!y?.fleet?.enabled)return;
   yard=y;
   const n=y.fleet.nav,lane=n.routes[selected],t=lane.t,w=y.weather,a=y.fleet.policy.last,s=eyes[selected].latest;
   if(s&&s.tick!==view){if(!$('lidar16').hidden)drawLidar16($('radar16'),s,21);view=s.tick}
   if(previous<0||Math.abs(y.clock-previous)>=24||$('routeName16').textContent!==lane.status){if(!$('map16').hidden)pathView(y,selected);previous=y.clock}
   $('scan16').disabled=!s;
   const district=!!y.plan.perimeter;
   if($('lab15').dataset.context!==String(district)){
     $('lab15').dataset.context=String(district);
     $('route16').setAttribute('aria-label',district?'Street dispatch, destinations, live routes and closures':'South and east routes, live trucks and obstacles');
     for(const id of ['destination17','closures17'])$(id).hidden=!district;
     for(const id of ['routeMode16','policy16','modelChoice16'])$(id).parentElement.hidden=district;
     for(const u of units)$('pick'+u).lastChild.textContent=district?(u==='A'?'Truck 01':'Truck 02'):(u==='A'?'01 South':'02 East')
   }
   if(district){
     if($('dest17').value!==lane.goal)$('dest17').value=lane.goal;
     if($('close17').value!==n.closure)$('close17').value=n.closure
   }
   set('routeLabel17',district?lane.goal:(selected==='A'?'South road':'East apron'));
   set('routeName16',lane.arrived?'Parked':lane.status);
   set('points16',s?s.count.toLocaleString('en-US')+' pts':'Starting…');
   set('speed17',(Math.abs(t.speed)*3.6).toFixed(1)+' km/h');set('steer17',Math.round(t.steer*180/Math.PI)+'° steer');
   set('motion17',lane.sensorStop?'Braking':t.blocked?'Blocked':t.holdLane?'Yield':t.speed<-.05?'Reverse':t.speed>.05?'Forward':'Stopped');
   const state=lane.challengeState;
   const job=n.site22?.units[selected],btn=$('probe17'),choice=$('material22');
   const test=state==='queued'||state==='live';
   const pending=job?.queued||job?.requested;
   const disabled=!test&&(pending||!!job?.active||lane.arrived||y.cycle?.done);
   if(btn.disabled!==!!disabled)btn.disabled=!!disabled;
   if(choice.disabled!==!!test)choice.disabled=!!test;
   if(btn.dataset.state!==state)btn.dataset.state=state;
   set('probe17',test?(state==='queued'?'Cancel test':'Remove test'):pending?(job.queued?'Queued':'Clearing'):job?.active?'Inspecting':choice.value==='loose'?'Place debris':choice.value==='fixed'?'Place block':'Run test');
   if(job?.active)set('motion17',({queued:'Queued',clearance:'Sweeping',verifying:'Scan '+job.proof+'/3',detour:'Detour',resume:'Clear',waiting:'Holding',hold:'Blocked'})[job.state]||'Braking');
   set('weatherName16',w.name+' · '+Math.round(w.wet*100)+'% wet');
   set('forecast16',w.next==null?'Steady':Math.ceil(Math.max(0,w.next-y.clock/240))+' s to shift');
   set('modelChoice16',a?.mode==='fixed'?(a.trigger?'Grade · fixed':'Defer · fixed'):a?(a.action==='grade'?'Grade':'Defer')+' · '+(a.advantageS>0?'+':'')+a.advantageS.toFixed(1)+' s':'Awaiting return');
   set('wearValue',a?Math.round(a.surfaceMM)+' mm':'After return');set('wearLabel','Estimated rut');
   set('prediction',(a?.nextUntreatedMM!=null?Math.round(a.nextUntreatedMM):'—')+' / '+y.fleet.threshold+' mm');
   const ids=['routeMode16','weather16','policy16','drive17'],vals=[lane.mode,w.mode,y.fleet.policy.mode,n.driver.mode];
   for(let j=0;j<ids.length;j++)if($(ids[j]).value!==vals[j])$(ids[j]).value=vals[j];
   const rejected=lane.detector?.stats;
   if(rejected)set('reject18',rejected.groundRejected.toLocaleString()+' ground · '+rejected.isolatedRejected.toLocaleString()+' isolated');
   set('seed16','Front '+w.seed)
 }
 function update(){
   if(!trial)history.replaceState(null,'',address(yard.plan));
   dirty();previous=-1;view=-1;render(yard)
 }
 function select(u){
   if(!units.includes(u))return;
   selected=u;previous=view=-1;
   for(const k of units)$('pick'+k).setAttribute('aria-pressed',String(u===k));
   render(yard);preview();dirty()
 }
 for(const u of units)$('pick'+u).onclick=()=>select(u);
 $('dest17').onchange=e=>{
   const n=yard.fleet.nav;n.setGoal(selected,e.target.value);yard.plan['dest'+selected]=n.routes[selected].goal;
   update();notify('Truck 0'+(selected==='A'?1:2)+' · '+n.routes[selected].goal+' destination')
 };
 $('close17').onchange=e=>{
   const n=yard.fleet.nav,ok=n.setClosure(e.target.value);
   yard.plan.closure=n.closure;update();notify(ok?(n.closure==='none'?'All streets open':'Rerouting around '+n.closure+' closure'):'Truck too close to place barriers')
 };
 $('routeMode16').onchange=e=>{
   const n=yard.fleet.nav;yard.plan[selected==='A'?'southworks':'roadworks']=e.target.value;
   n.setMode(e.target.value,selected);
   const lane=n.routes[selected];update();notify(lane.stopped?'Road closed · Choose Open road to resume':lane.status)
 };
 $('drive17').onchange=e=>{yard.plan.driver=yard.fleet.nav.setDriver(e.target.value);update();notify(yard.plan.driver==='learned'?'Trained steering and speed · Both trucks':'Reference steering and speed · Both trucks')};
 $('material22').onchange=()=>render(yard);
 $('probe17').onclick=()=>{
   const n=yard.fleet.nav,kind=$('material22').value,state=n.routes[selected].challengeState;
   if(state==='queued'||state==='live'||kind==='rock'||kind==='drum')return probe19(kind);
   const result=n.testDebris(selected,kind);
   notify(result==='queued'?(kind==='loose'?'Loose rubble':'Fixed obstruction')+' queued for Truck 0'+(selected==='A'?1:2)+(yard.crew?'':' · T starts the crew'):result==='full'?'Four obstacles placed · R resets the site':'Finish the current maneuver first');
   update();
 };
 function probe19(kind){
   if(yard.cycle?.done){notify('Restart the shift to run a new test');return}
   const s=yard.fleet.nav.challenge(selected,kind);
   update();notify(s==='queued'?(yard.plan.perimeter?'Obstacle queued on the next suitable straight':'Obstacle queued for the next loaded approach'):'Obstacle test cleared')
 };
 function chooseWeather(mode,seed){
   if(yard.queue25?.weather)yard.queue25.weather(mode,seed);
   else yard.weather.choose(mode,seed)
 }
 $('weather16').onchange=e=>{chooseWeather(e.target.value);update();notify(yard.weather.name+' · Road moisture changes gradually')};
 $('random16').onclick=()=>{const seed=crypto.getRandomValues(new Uint32Array(1))[0]%999999+1;chooseWeather('fronts',seed);update();notify('New weather sequence · '+seed)};
 $('policy16').onchange=e=>{yard.plan.policy=yard.fleet.policy.setMode(e.target.value);update();notify('Policy updated for the next return')};
 $('scan16').onclick=()=>{const s=eyes[selected].latest;if(s)save(new Blob([ply16(s)],{type:'application/octet-stream'}),'Pier17-'+(selected==='A'?'01':'02')+'-'+s.tick+'.ply')};
 $('view16').onclick=()=>{
   const map=$('map16');map.hidden=!map.hidden;$('lidar16').hidden=!map.hidden;
   set('view16',map.hidden?'Show routes':'View LiDAR');view=previous=-1;render(yard)
 };
 function reset(){matched=null;version++;for(const u of units)eyes[u].reset();pairs.clear();stats={matched:0,recorded:0,hits:0,south:0,east:0};previous=last=-100;view=-1;revision=-1;yard=null}
 reset();
 return {recycle22,configure,scanFor,join,render,reset,select,get selected(){return selected},begin:()=>{matched=null;pairs.clear()},get matched(){return matched},
   preview,drain:()=>Promise.all(units.map(u=>eyes[u].drain())),report:()=>({A:{...eyes.A.stats},B:{...eyes.B.stats},...stats}),get latest(){return eyes[selected].latest}}
}
