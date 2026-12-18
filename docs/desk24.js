import {zones26} from './zones26.js';
import {mountOrder24} from './order24.js';
import {createContract24} from './contract24.js';
import {candidates24,pick24,project24} from './pick24.js';
import {canDig24} from './dig24.js';
import {canPush24} from './push24.js';
const $=id=>document.getElementById(id),gold='#ffd27c',aqua='#7af0d9';
export function orderView24(y,yaw,pitch,zoom,aspect){
 const j=y.order24,t=y.truck,d=y.earth.dozer;
 let aim=[1,4.8,3.4],eye=[18,-16,12.8],fov=.37;
 if(j.phase==='picking'||j.phase==='selected'){const zone=zones26.find(z=>z.id===y.zone26);
   aim=zone?zone.aim:[1,9,.52];eye=[aim[0]+4,7,11];fov=.328}
 else if(j.kind==='push'){
   aim=[d.x+.62,Math.min(10.15,d.y+2.17),1.05];eye=[d.x-4.45,d.y-5.1,6.9];fov=.42
 }else if(j.route){
   aim=[t.x,t.y+1,1.75];eye=[t.x-11.7,t.y-6.2,6.1];fov=.363
 }else if(j.kind==='dig'){
   const unloading=['swing','over','release','weigh','retract','return','park'].includes(j.stage);
   aim=unloading?[5.35,3,2.24]:[2.65,4.5,1.6];eye=unloading?[15,-3,7.9]:[12,-2,6.1];fov=.377
 }
 const x=eye[0]-aim[0],b=eye[1]-aim[1],z=eye[2]-aim[2],r=Math.hypot(x,b,z)*zoom,h=yaw+Math.atan2(b,x);
 const a=Math.max(.07,Math.min(1.558,Math.atan2(z,Math.hypot(x,b))+pitch-.24)),l=r*Math.cos(a);
 return {eye:[aim[0]+l*Math.cos(h),aim[1]+l*Math.sin(h),aim[2]+r*Math.sin(a)],aim,fov:Math.max(fov,fov*1.35/aspect)}
}
export function desk24(y,camera,canvas,{clear,pause,notify,download,refresh,trial}){
 const layer=document.createElement('canvas');layer.id='marks24';layer.hidden=true;
 $('hud').prepend(layer);
 const g=layer.getContext('2d'),card=mountOrder24($('hud'),{onAction:action});
 let loc=null,down=null,plans=new Map(),registered=null;
 const focus=()=>camera.view(5);
 function reset(){
   const live=y.plan.contract===1;
   document.body.classList.toggle('contract24',live);layer.hidden=true;plans.clear();registered=null;
   if(!live){y.order24=null;return}
   const j=y.order24=createContract24(y);j.camera=(...args)=>orderView24(y,...args);y.select(2)
 }
 function action(a){
   const j=y.order24;if(!j||trial)return;
   if(['pick','cancel','intervene','stop','next','dig','push'].includes(a))y.shiftView25?.manual();
   if(a==='save'){download(new Blob([JSON.stringify({...y.queue25?.export()??j.export(),survey26:y.shiftView25?.surveyReport()},null,2)],{type:'application/json'}),'Pier-27-'+y.clock+'.json');return}
   if(a==='focus'){focus();refresh();return}
   clear();pause(false);loc=null;plans.clear();
   if(a==='dig'||a==='push'){if(y.queue25&&j.pick?.items.some(b=>y.queue25.reserved().has(b.key)))notify('This group overlaps assigned work. Queue a different piece.');else if(!j.dispatch(a))notify('The approach changed. Mark another group.')}
   else if(a==='pick')j.mark();
   else if(a==='strike')j.strike();
   else if(a==='stop')j.stopStrike();
   else if(a==='resume'||a==='cancel'||a==='intervene'||a==='next')j[a]();
   if(!['resume','intervene'].includes(a)||camera.index>=10)focus();
   refresh()
 }
 function cycle(){
   const j=y.order24;
   action(({ready:j.shot>=0?'stop':'strike',auto:'intervene',hold:'resume',manual:'resume',complete:'next',picking:'cancel',selected:'pick'})[j.phase])
 }
 function hit(e){
   const r=canvas.getBoundingClientRect();return pick24(y,camera.pose(),r.width/r.height,(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)
 }
 canvas.addEventListener('pointerdown',e=>{down=y.order24?.phase==='picking'?[e.clientX,e.clientY]:null},true);
 canvas.addEventListener('pointermove',e=>{if(y.order24?.phase==='picking')loc=e},true);
 canvas.addEventListener('pointerleave',()=>loc=null);
 canvas.addEventListener('pointerup',e=>{
   if(camera.editing||y.survey25||!down||y.order24?.phase!=='picking')return;
   const d=down;down=null;
   if(Math.hypot(e.clientX-d[0],e.clientY-d[1])>5||e.button!==0)return;
   if(!y.order24.select(hit(e)))notify('Click a ring on a settled piece. Drag to change the angle.');
   loc=null;refresh()
 },true);
 function paint(j){
   const r=canvas.getBoundingClientRect(),w=r.width,h=r.height,v=camera.pose(),aspect=w/h;
   const ratio=Math.min(devicePixelRatio,2),W=Math.round(w*ratio),H=Math.round(h*ratio);
   if(layer.width!==W||layer.height!==H){layer.width=W;layer.height=H;layer.style.cssText='width:'+w+'px;height:'+h+'px;top:'+r.top+'px;left:'+r.left+'px'}
   g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,w,h);
   const hover=loc?hit(loc):null,chosen=j.pick||hover;
   let tested=0,count=0;
   function ring(b,size,color,weight){
      const p=project24(v,aspect,b.x,b.y,b.z);if(!p)return;
      const [x,z]=[p[0]*w,p[1]*h];
      g.beginPath();g.arc(x,z,size,0,Math.PI*2);g.strokeStyle='#102323af';g.lineWidth=weight+2;g.stroke();
      g.strokeStyle=color;g.lineWidth=weight;g.stroke();g.fillStyle=color;g.beginPath();g.arc(x,z,2.2,0,Math.PI*2);g.fill()
   }
   const list=j.pick||y.survey25?[]:candidates24(y);
   for(const b of list){
     const p=project24(v,aspect,b.x,b.y,b.z);if(!p||p[0]<0||p[0]>1||p[1]<0||p[1]>1)continue;
     if(pick24(y,v,aspect,p[0],p[1],list)?.target.key!==b.key)continue;
     let test=plans.get(b.key);
     if((!test||Math.hypot(test.b.x-b.x,test.b.y-b.y,test.b.z-b.z)>.09)&&tested<4){tested++;test={b,dig:canDig24(y,b),push:canPush24(y,b)};plans.set(b.key,test)}
     if(!test?.dig&&!test?.push)continue;
     count++;ring(b,7,test.push?aqua:gold,1.8)
   }
   if(chosen){
     for(const b of chosen.items)ring(b,b===chosen.target?16:10,b===chosen.target?gold:'#fff',2.4);
     const p=project24(v,aspect,chosen.target.x,chosen.target.y,chosen.target.z);
     if(p){
       const msg=Math.round(chosen.kg)+' kg  /  '+chosen.items.length+(chosen.items.length===1?' piece':' pieces');
       g.font='600 13px system-ui';const width=g.measureText(msg).width+24,x=p[0]*w-width/2,z=p[1]*h-58;
       g.fillStyle='#122626f2';g.beginPath();g.roundRect(x,z,width,28,7);g.fill();
       g.fillStyle='white';g.fillText(msg,x+12,z+19)
     }
   }
   y.shiftView25?.overlay(g,v,w,h);
   j.hint=y.survey25?'Checking the learned mask against depth. Mint boxes have nearby roof returns.':y.queue25?.pending.length?'Numbers show the work order. Review the shift board, then run the queue.':count?'Gold for digging. Mint for a blade approach. Click a ring to see your options. Drag to orbit.':'Waiting for loose rubble in reach. Stop marking to strike or reposition.'
 }
 function hud(){
   const j=y.order24;if(!j)return;
   const show=['picking','selected'].includes(j.phase);
   layer.hidden=!show;canvas.classList.toggle('point24',j.phase==='picking');
   if(show)paint(j);
   const ui=j.ui();
   if(y.queue25&&j.phase==='ready'&&j.shot<0&&y.stats.broken)ui.brief='Choose Auto dispatch for repeat surveys, Scan rubble for a queue, or mark by hand.';
   if(y.queue25&&j.phase==='picking'&&y.survey25)ui.title='Survey in progress';
   if(y.queue25&&j.phase==='picking'&&!y.survey25&&y.queue25.pending.length)ui.title='Review the queue';
   if(y.queue25&&j.phase==='selected'&&j.pick.items.some(b=>y.queue25.reserved().has(b.key))){ui.canDig=ui.canPush=false;ui.detail='Part of this group is reserved. Queue a free target or pick again.'}
   card.update(ui);
   const btn=$('cycle'),label=({ready:j.shot>=0?'Stop strike':'Guided strike',picking:'Stop marking',selected:'Reselect',manual:'Resume',hold:'Retry',auto:'Take over',complete:'Next job'})[j.phase]+'  ·  T';
   if(registered!==label||btn.querySelector('span').textContent!==label){registered=label;btn.querySelector('span').textContent=label;btn.title=label;btn.setAttribute('aria-label',label)}
   btn.classList.toggle('on',j.phase==='auto'||j.shot>=0)
 }
 return {reset,hud,action,cycle}
}
