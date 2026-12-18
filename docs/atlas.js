import {streetName,streets,streetIndices,addresses,rows} from './world.js';
const $=id=>document.getElementById(id);
const paint=(ctx,yard,W,H,large)=>{
 const p=yard.plan,s=Math.min((W-6)/106,(H-7)/85),x0=W/2+.5*s,y0=H/2-3.5*s;
 ctx.save();ctx.clearRect(0,0,W,H);
 ctx.translate(x0,y0);ctx.scale(s,-s);
 ctx.fillStyle='#314a4d';ctx.fillRect(-64,-53,128,108);
 ctx.fillStyle='#142f33';
 for(const [x,y,w,h] of [[18.8,-54,12.2,110],[-32.2,-54,8.8,110],[-68,18.6,136,10.4],[-68,-28,136,11.4]])ctx.fillRect(x,y,w,h);
 ctx.lineWidth=.31;ctx.strokeStyle='#69908e';ctx.setLineDash([1.8,1.8]);ctx.beginPath();
 for(const x of [-27.8,24.9]){ctx.moveTo(x,-55);ctx.lineTo(x,55)}
 for(const y of [-22.3,23.8]){ctx.moveTo(-64,y);ctx.lineTo(64,y)}
 ctx.stroke();ctx.setLineDash([]);
 ctx.fillStyle='#629093';ctx.fillRect(-78,31,156,45);
 ctx.fillStyle='#476164';for(const x of [-38,-28,28,38])ctx.fillRect(x,30,6,7);
 if(large){
  ctx.save();ctx.translate(0,35);ctx.scale(1/s,-1/s);ctx.fillStyle='#e5f2e9';ctx.textAlign='center';ctx.font='600 11px Menlo';ctx.fillText('E A S T   R I V E R',0,2);ctx.restore()
 }
 ctx.fillStyle='#446162';ctx.fillRect(-14,-14,28,28);
 for(const l of p.lots){
   const b=l.wall,c=yard.cranes[l.i].state,f=c.broken/c.count,selected=p.lot===l.i;
   ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.yaw);
   ctx.fillStyle=selected?'#ffc250':f>=.04?'#63b798':f>0?'#d79b7e':'#afc7c0';
   ctx.fillRect(-b.hx+.26,-b.hy+.19,2*b.hx-.52,2*b.hy-.38);
   ctx.fillStyle=selected?'#b3782f':'#5a8782';ctx.fillRect(-b.hx+.65,-b.hy+.5,2*b.hx-1.3,.6);
   if(large){
     ctx.rotate(-b.yaw);ctx.scale(1/s,-1/s);ctx.fillStyle='#132b2f';ctx.font='600 11px Menlo,monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(addresses[l.i].slice(2),0,0);
   }ctx.restore()
 }
 const {site}=p;
 if(yard.travel){
    const goal=p.lots[p.lot].pad;
    ctx.strokeStyle='#ffc34b';ctx.lineWidth=.65;ctx.setLineDash([1.15,1.5]);ctx.beginPath();ctx.moveTo(site.x,site.y);
    // Work backwards from the destination to omit completed legs.
    const route=yard.drive.route;
    let first=route.length-1,tail=0;
    while(first>0){
      const a=route[first],b=route[first-1],leg=Math.hypot(a.x-b.x,a.y-b.y);
      if(tail+leg>yard.drive.remaining+.03)break;
      tail+=leg;first--
    }
    for(let j=Math.max(0,first);j<route.length;j++)ctx.lineTo(route[j].x,route[j].y);
    ctx.lineTo(goal.x,goal.y);ctx.stroke();ctx.setLineDash([]);
    ctx.strokeRect(goal.x-1.2,goal.y-1.2,2.4,2.4)
 }
 for(const f of yard.furniture?.items||[]){
   if(!large&&!f.broken)continue;
   ctx.beginPath();ctx.fillStyle=f.broken?'#ee9766':'#b5c8bf85';
   ctx.arc(f.x,f.y,f.broken?(large?.64:.94):.32,0,Math.PI*2);ctx.fill()
 }
 ctx.translate(site.x,site.y);ctx.rotate(site.yaw);ctx.fillStyle='#fff8de';ctx.strokeStyle='#102528';ctx.lineWidth=.72;ctx.beginPath();ctx.moveTo(3.4,0);ctx.lineTo(-2.7,2.5);ctx.lineTo(-1.8,0);ctx.lineTo(-2.7,-2.5);ctx.closePath();ctx.fill();ctx.stroke();
 ctx.restore();
 return {s,x0,y0}
}
export function atlas(yard,select,stop){
 const dialog=$('atlas'),list=$('directory'),cards=[],refs=new Map();
 function show(){
   stop();dialog.showModal();update();
   cards[yard.plan.lot].scrollIntoView({block:'nearest'})
 }
 for(const [r,group] of streetIndices.entries()){
   const title=document.createElement('h3');title.textContent=streets[r];list.append(title);
   for(const i of group){
     const b=document.createElement('button');b.ariaLabel='Drive to '+streetName(i);
     b.innerHTML='<b>'+addresses[i].slice(2)+'</b><span></span><em></em>';
     b.onclick=()=>go(i);list.append(b);cards[i]=b
   }
 }
 function go(i){if(dialog.open)dialog.close();select(i)}
 for(const id of ['locator','cityMap']){
   const canvas=$(id),large=id==='cityMap',ctx=canvas.getContext('2d');
   const refresh=()=>refs.set(canvas,paint(ctx,yard,canvas.width,canvas.height,large));
   const at=e=>{
     const r=canvas.getBoundingClientRect(),{s,x0,y0}=refs.get(canvas),x=((e.clientX-r.left)*canvas.width/r.width-x0)/s,y=(y0-(e.clientY-r.top)*canvas.height/r.height)/s;
     for(const l of yard.plan.lots){
       const b=l.wall,c=Math.cos(b.yaw),h=Math.sin(b.yaw),u=x-b.x,v=y-b.y;
       if(Math.abs(u*c+v*h)<=b.hx+.15&&Math.abs(v*c-u*h)<=b.hy+.55)return l.i
     }return -1
   };
   canvas.onclick=e=>{const i=at(e);if(i>=0)go(i);else if(!large)show()};
   canvas.onpointermove=e=>{const i=at(e);canvas.title=i>=0?'Drive to '+streetName(i):'Block map';canvas.style.cursor=i>=0?'pointer':large?'default':'zoom-in';if(large)$('mapFocus').textContent=i>=0?streetName(i)+'  ·  '+yard.plan.lots[i].name:'Choose a building to drive there.'};
   canvas.redrawMap=refresh
 }
 $('openMap').onclick=show;
 $('backLot').onclick=()=>{const i=yard.plan.lot,ids=streetIndices[rows[i]];go(ids[(ids.indexOf(i)+ids.length-1)%ids.length])};
 $('nextLot').onclick=()=>{const i=yard.plan.lot,ids=streetIndices[rows[i]];go(ids[(ids.indexOf(i)+1)%ids.length])};
 let priorPlan=null,broken=-1,fixture=-1,lot=-1,X,Y,R,travel=false;
 function update(){
   const p=yard.plan,s=p.site;
   // The mini-map only shows breach status, the hoist and downed fixtures.
   if(p!==priorPlan||broken!==yard.stats.broken||fixture!==yard.furniture.stats.broken||lot!==p.lot||
     travel||yard.travel||s.x!==X||s.y!==Y||s.yaw!==R){
     $('locator').redrawMap();
     priorPlan=p;broken=yard.stats.broken;fixture=yard.furniture.stats.broken;lot=p.lot;X=s.x;Y=s.y;R=s.yaw;travel=yard.travel
   }
   if(!dialog.open)return;
   $('cityMap').redrawMap();
   cards.forEach((b,i)=>{const a=yard.cranes[i].state,l=yard.plan.lots[i];b.classList.toggle('active',i===yard.plan.lot);b.children[1].textContent=l.name.toLowerCase();b.children[2].textContent=Math.floor(a.broken/a.count*100)+'%'})
 }
 return {update,show}
}