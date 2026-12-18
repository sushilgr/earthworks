const $=id=>document.getElementById(id),txt=(id,s)=>{const t=$(id);if(t.textContent!==s)t.textContent=s};
const descriptions={
 dispatch:'Staging both crawlers and reserving a loading bay for truck ', 'lower blade':'Lowering the blade to pavement height.',push:'Gathering loose pavement with the dozer.', 'lift blade':'Lifting the blade clear of the pile.',clear:'Backing the dozer out of the swing area.',
 reach:'Reaching over the windrow.',descend:'Lowering the teeth to the road.',scoop:'Drawing the bucket through the pile.',curl:'Curling the bucket to retain the load.',raise:'Lifting clear of the truck rails.',slew:'Slewing toward truck ',transfer:'Opening the bucket over truck ',settle:'Checking the load in the truck bed.',recover:'Folding the bucket clear of the sidewall.',return:'Returning the arm to the travel position.',next:'Reserving the next street.',haul:'Both trucks are heading to the transfer bays.',tip:'Tipping both beds. Only landed rubble counts.',lower:'Lowering both empty beds.',complete:'All four streets cleared. Save the shift log or run a new route.'};
export function installBoard23({yard,camera,regenerate,download,paused,trial}){
 const root=document.createElement('section');root.className='pane';root.id='task23';
 root.innerHTML='<small>STREET CREW <b id="orders23"></b></small><h2 id="heading23"></h2><div class="roads"></div><div id="place23" class="pair"><button id="early23" aria-label="Move first pile two metres back">−</button><span id="offset23">Pile at center</span><button id="late23" aria-label="Move first pile two metres ahead">+</button></div><p id="action23"></p><div class="mass">'+['Bucket','Truck 01','Truck 02','Delivered'].map((s,i)=>'<div>'+s+'<b id="q23'+i+'">0 kg</b></div>').join('')+'</div><div class="pair"><button id="crewCam">Crew</button><button id="cam23A">Truck 01</button><button id="cam23B">Truck 02</button></div><div class="pair"><button id="save23">Shift log ↓</button><a href="./?clearance=1&haul=1&fleet=1&district=1&follow=1&weather=fronts&front=1729&paused">Yard shift ↗</a></div>';
 $('hud').append(root);
 const roads=['east','north','west','south'],name=s=>s[0].toUpperCase()+s.slice(1);
 const buttons=roads.map(r=>{
   const b=document.createElement('button');b.textContent=name(r);b.title='Start on '+r+' street';
   root.querySelector('.roads').append(b);
   b.onclick=()=>{if(!trial&&!yard.clock)regenerate({...yard.plan,startRoad:r})};return b
 });
 for(const [id,delta] of [['early23',-2],['late23',2]])$(id).onclick=()=>{
   if(!trial&&!yard.clock&&!yard.crew)regenerate({...yard.plan,stopOffset:yard.plan.stopOffset+delta})
 };
 for(const u of ['A','B'])$('cam23'+u).onclick=()=>$('follow'+u).click();
 $('crewCam').onclick=()=>camera.view(5);
 $('save23').onclick=()=>{
   const f=yard.field23,output={schema:'pier23.work-orders.v1',site:yard.plan.seed,firstStreet:yard.plan.startRoad,firstOffsetM:yard.plan.stopOffset,...f.snapshot(),events:f.events,loads:yard.cycle.loads,fragments:f.rocks.map(o=>({instance:40001+o.id,kg:o.kg,truck:o.truck?'B':'A',mode:o.mode,location:[o.x,o.y,o.z],blade:o.touched,picked_s:o.picked,loaded_s:o.loaded,stored_s:o.stored}))};
   download(new Blob([JSON.stringify(output,null,2)],{type:'application/json'}),'Pier-23-shift-'+yard.clock+'.json')
 };
 $('route16').addEventListener('click',event=>{
   if(trial||yard.clock||yard.crew||!yard.field23)return;
   const b=event.currentTarget.getBoundingClientRect(),x=(540*(event.clientX-b.left)/b.width-181)/5,y=(159-314*(event.clientY-b.top)/b.height)/5;
   const target=yard.field23.jobs.find(p=>Math.hypot(p.x-x,p.y-y)<7);
   if(target)buttons[roads.indexOf(target.road)].click()
 });
 const sensor=document.createElement('button');sensor.textContent='Sensors';sensor.className='mobile23';$('help').before(sensor);
 sensor.onclick=()=>{sensor.textContent=document.body.classList.toggle('showSensors')?'Crew':'Sensors'};
 return ()=>{
   const f=yard.field23,s=f.snapshot(),start=!yard.clock&&!yard.crew,unit=s.truck==='A'?'01':'02';
   document.body.classList.add('perimeter17','ops23');
   const shift=yard.plan.stopOffset;$('place23').hidden=!start;
   $('early23').disabled=shift<=-2;$('late23').disabled=shift>=2;
   txt('offset23',shift===0?'Pile at center':shift<0?'Pile 2 m back':'Pile 2 m ahead');
   txt('orders23',f.orders+' / 4');txt('heading23',f.done?'Shift complete':f.fault?'Crew on hold':start?'First dispatch':f.orders===4?'Transfer bays':name(s.street)+' street');
   let note=descriptions[s.phase]||'';
   if(note.endsWith(' '))note+=unit+'.';
   txt('action23',f.fault||(start?'Pick a street and move its pile with − or +. Dispatch the crew to clear '+s.totalKg.toFixed(1)+' kg.':note));
   for(let i=0;i<4;i++){
     const b=buttons[i],k=f.jobs.findIndex(j=>j.road===roads[i]);
     b.disabled=!start;const cl=k<s.orders?'done':k===f.index?'here':'';if(b.className!==cl)b.className=cl
   }
   [s.bucketKg,...s.bedsKg,s.storedKg].forEach((v,i)=>txt('q23'+i,v.toFixed(1)+' kg'));
   const b=$('cycle').querySelector('span'),v=f.done||f.fault?'New shift':start?'Dispatch crew':!yard.crew||paused()?'Resume crew':'Hold crew';
   if(b.textContent!==v)b.textContent=v;
   txt('siteSpec','');txt('lineSpec','')
 }
}
