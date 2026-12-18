import {addresses,parcel,reroll,attrs,landscapes,districts,modes,materials,layout,ground,normalize,clamp,clearance} from './world.js';
const $=id=>document.getElementById(id);
export function address(plan){
 const u=new URL(location.href);u.search=new URLSearchParams(normalize(plan)).toString();if(document.body.classList.contains('public28'))u.searchParams.set(plan.contract?'lab':'play','1');u.hash='';return u.href;
}
const fields=['terrain','seed','district','relief','clearance','haul','moisture','fleet','threshold','front','weather','roadworks','policy','southworks','driver','perimeter','destA','destB','closure','scan','detector','launch','look','bloom'];
export function planner(yard,generate,replace,stop){
 const panel=$('designer'),map=$('map'),ctx=map.getContext('2d');
 const raster=document.createElement('canvas');raster.width=raster.height=201;const g=raster.getContext('2d');
 const pixels=g.createImageData(201,201),rgba=pixels.data;let p,scheduled=false;
 function chart(){
  scheduled=false;
  const s=layout(p),a=ground(s);
  for(let j=0;j<=200;j++)for(let i=0;i<=200;i++){
    const k=i+(200-j)*201,h=a[k],m=(i+j*201)*4,dx=(a[k+1]??h)-h,dy=(a[k+201]??h)-h;
    const t=clamp(h/1.65,-.8,1),line=Math.floor(h*4)!==Math.floor((h+dx)*4)||Math.floor(h*4)!==Math.floor((h+dy)*4);
    const light=(line&&Math.abs(h)>.034?25:0)+clamp((dx-dy)*230,-27,31);
    rgba[m]=42+light+Math.max(0,t)*121;rgba[m+1]=83+light+t*72;rgba[m+2]=83+light+t*24;rgba[m+3]=255;
  }
  g.putImageData(pixels,0,0);ctx.fillStyle="#182f35";ctx.fillRect(0,0,720,720);ctx.drawImage(raster,144,91.2,537.6,537.6);
  ctx.save();ctx.translate(412.8,360);ctx.scale(19.2,-19.2);
  ctx.strokeStyle='#d7ecdb2c';ctx.lineWidth=.035;ctx.beginPath();
  for(let i=-14;i<=14;i+=2){ctx.moveTo(i,-14);ctx.lineTo(i,14);ctx.moveTo(-14,i);ctx.lineTo(14,i)}ctx.stroke();
  ctx.strokeStyle='#bcded276';ctx.strokeRect(-14,-14,28,28);
  const box=(b,w,h,col,r)=>{ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.yaw);ctx.fillStyle=col;ctx.strokeStyle='#102e34';ctx.lineWidth=.09;ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,r);ctx.fill();ctx.stroke();ctx.restore()};
  for(const b of s.lots.slice(0,3)){
    const w=b.wall,active=b.i===s.lot;
    box(w,w.hx*2,w.hy*2,active?'#ffd47e':'#aac5be',.16);
    ctx.save();ctx.translate(w.x,w.y);ctx.scale(1/19.2,-1/19.2);ctx.fillStyle='#163231';ctx.textAlign='center';ctx.font='bold 24px Menlo';ctx.fillText(114+b.i*2,0,3);ctx.font='16px Menlo';ctx.fillText(b.floors+' FL',0,24);ctx.restore()
  }
  ctx.beginPath();ctx.setLineDash([.26,.2]);ctx.strokeStyle='#ffe7a4';ctx.lineWidth=.09;ctx.moveTo(s.site.x,s.site.y);ctx.lineTo(s.wall.x,s.wall.y);ctx.stroke();ctx.setLineDash([]);
  for(const [b,name,w,h] of [[s.site,'Crane',5.6,3.6],[s.dozer,'Dozer',4.9,2.9],[s.excavator,'Dig',4.3,2.85]]){
    box(b,w,h,'#ffbf4a',.38);
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.yaw);ctx.beginPath();ctx.moveTo(w/2-.55,-.33);ctx.lineTo(w/2-.18,0);ctx.lineTo(w/2-.55,.33);ctx.strokeStyle='#73522a';ctx.stroke();ctx.restore();
    ctx.save();ctx.translate(b.x,b.y);ctx.scale(1/24,-1/24);ctx.fillStyle='#13292c';ctx.font='bold 24px -apple-system,Arial';ctx.textAlign='center';ctx.fillText(name,-4,8);ctx.restore()
  }
  ctx.restore()
 }
 const choices={lot:addresses.slice(0,3),clearance:['Demo','Clear','Soil','Haul','Fleet'],terrain:landscapes,district:districts,mode:modes,material:materials};
 function update(){
   p=normalize(p);
   for(const key in choices)Array.from($(key).children).forEach((b,i)=>{
    b.classList.toggle('active',(key==='clearance'&&p.haul?(p.fleet?4:3):p[key])===i);b.setAttribute('aria-pressed',(key==='clearance'&&p.haul?(p.fleet?4:3):p[key])===i);
    b.disabled=!!(p.contract&&key==='clearance'&&i!==4)||!!(p.haul&&key==='lot'&&i!==1)||!!(p.clearance&&(key==='terrain'&&!p.contract||key==='mode'&&i===2));
   });
   $('serviceAt').hidden=!p.fleet;$('trigger').value=p.threshold??86;$('triggerValue').value=(p.threshold??86)+' mm';$('water').hidden=!p.haul;$('moisture').value=p.moisture??36;$('waterValue').value=(p.moisture??36)+'%';
   $('relief').value=p.relief;$('relief').disabled=p.terrain===3||!!(p.clearance&&!p.contract);
   $('reliefText').textContent=p.terrain===3?'Level':p.relief+'%';
   $('floors').value=p.floors;$('bays').value=p.bays;
   for(const b of panel.querySelectorAll('[data-adjust]')){const k=b.dataset.adjust;b.disabled=normalize({...p,[k]:p[k]+Number(b.dataset.n)})[k]===p[k]}
   const s=layout(p);$('measure').textContent=(2*s.wall.hx).toFixed(1)+' m wide  ·  '+((p.mode===2?2.20:3.12)*p.floors).toFixed(1)+' m high  ·  '+(p.mode===2?'Floor decks':'Wall bays');
   $('caption').textContent=p.contract?'Build the work site around Front Street. The queue uses its loading pad. Save before generating a new block.':p.fleet?'Two trucks scan their routes and share a loading pad. Grade as the south road wears.':p.haul?'Run three loads from Front Street. Softer ground leaves deeper wheel tracks.':p.clearance===2?'The blade follows the first delivery of soil.':p.clearance?'The dozer lane faces the selected address. Run the crew to move rubble.':'Choose an address to edit its floors, bays and finish. A new seed generates a different row.';
   const otherChanged=s.lots.slice(0,3).some((l,i)=>i!==p.lot&&attrs.some(k=>l[k]!==yard.plan.lots[i][k]));
   const same=fields.every(key=>yard.plan[key]===p[key])&&!otherChanged&&((p.mode===2)===(yard.plan.lots[p.lot].mode===2));
   const overlap=clearance(s.wall,yard.plan.site.x,yard.plan.site.y)<1.62||yard.blocked(s.wall)||yard.blocked(s.lots[s.lot].pad);
   $('replace').disabled=!same||overlap;
   $('scope').textContent=!same?((p.mode===2)!==(yard.plan.lots[p.lot].mode===2)?'Changing the crane approach requires a fresh block. This resets the whole site.':'Generate block replaces all lots, terrain and machine positions.'):overlap?'Move the vehicles clear of this foundation before rebuilding.':'Rebuild keeps the ground and adjacent buildings. Generate starts a fresh block.';
   $('replace').textContent='Rebuild '+addresses[p.lot];
   if(!scheduled){scheduled=true;requestAnimationFrame(chart)}
 }
 for(const key in choices)choices[key].forEach((v,i)=>{
   const b=document.createElement('button');b.textContent=v;$(key).append(b);
   b.onclick=()=>{if(key==='lot'){p=parcel(p,i);update();return}if(key==='clearance'){if(!i&&p.clearance)p.terrain=0;p.fleet=Number(i===4);p.haul=Number(i>=3);if(p.haul){p=normalize({...p,lot:1,clearance:1,haul:1,fleet:Number(i===4)});update();return}}p[key]=i;update()}
 });
 for(const k of ['floors','bays']){
  const title=k==='floors'?'Floors':'Bays',el=document.createElement('div');el.className='stepper';
  el.innerHTML=title+'<span><button aria-label="Fewer '+k+'" data-adjust="'+k+'" data-n="-1">−</button><output id="'+k+'"></output><button aria-label="More '+k+'" data-adjust="'+k+'" data-n="1">+</button></span>';panel.querySelector('.counters').append(el);
  for(const b of el.querySelectorAll('button'))b.onclick=()=>{p[k]+=Number(b.dataset.n);update()}
 }
 $('seed').oninput=()=>{if($('seed').validity.valid){p=reroll(p,+$('seed').value);update()}};
 $('shuffle').onclick=()=>{p=reroll(p,1+(p.seed+1+Math.floor(Math.random()*9996))%9999);$('seed').value=p.seed;update()};
 $('trigger').oninput=e=>{p.threshold=+e.target.value;update()};
 $('moisture').oninput=e=>{p.moisture=+e.target.value;update()};
 $('relief').oninput=e=>{p.relief=+e.target.value;update()};
 map.onpointerdown=e=>{
    const r=map.getBoundingClientRect(),x=((e.clientX-r.left)/r.width*720-412.8)/19.2,y=(360-(e.clientY-r.top)/r.height*720)/19.2;
    if(y>4&&y<14&&Math.abs(x)<12.3){p=parcel(p,Math.round(x/8.2)+1);update()}
 };
 $('copy').onclick=async()=>{if(!$('seed').reportValidity())return;try{await navigator.clipboard.writeText(address(p));$('copy').textContent='Link copied'}catch{$('scope').textContent='Allow clipboard access to copy this design.'}setTimeout(()=>$('copy').textContent='Copy layout link',1700)};
 $('build').onclick=()=>{if(!$('seed').reportValidity())return;panel.close();generate(p)};
 $('replace').onclick=()=>{if(!$('seed').reportValidity())return;panel.close();replace(p)};
 return (haul=false)=>{stop();p=haul?normalize({clearance:1,district:1,haul:1}):parcel(yard.plan,Math.min(2,yard.plan.lot>2?1:yard.plan.lot));$('seed').value=p.seed;update();panel.showModal()}
}
