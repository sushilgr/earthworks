import {cabView19} from './driverView19.js';
import {world,clamp,clearance} from './world.js';
const $=id=>document.getElementById(id),mark=(id,v)=>$(id).textContent=v;
const tools=['Raise','Lower','Flatten','Smooth','Crater'];
// The eye follows the lane through bends instead of continuing down a tangent
// into the surrounding warehouses. Lateral offset is right of the lane axis.
export function streetEye17(lane,offset,lateral,height){
 const e=lane.l.pose(lane.s+2.45+offset);
 return [e.x+lateral*Math.sin(e.yaw),e.y-lateral*Math.cos(e.yaw),height]
}
export function cameraRig(yard,renderer,notify,dirty,stop){
 const canvas=$('scene'),earth=yard.earth;
 // Canvas CSS size follows the top bar and viewport. Query it on resize,
 // never between live dashboard writes and a WebGPU submission.
 let aspect21=canvas.clientWidth/Math.max(1,canvas.clientHeight);
 new ResizeObserver(([{contentRect:r}])=>{
   if(r.width&&r.height){aspect21=r.width/r.height;dirty()}
 }).observe(canvas);
 let cam=0,zoom=1,height=0,pan=[0,0],yaw=0,pitch=0,drag=null,edit=false,tool=0,hit=null,history=[],rad=2,strength=.55,before;
 let lastFollow=null;
 function view(i){
   lastFollow=null;
   if(i>=10&&!yard.truck.enabled)i=0;
   document.body.classList.toggle('inCab19',i===10||i===11);
   cam=i;zoom=1;height=0;pan=[0,0];const cr=yard.active===2,drop=yard.plan.mode===2,exc=yard.active===0;
   const head=cr?yard.plan.site.yaw:yard.current().yaw;
   yaw=[-1.265,(cr?-1.25:exc?-1.05:-.87)+head,(cr?-1.32:exc?-.91:.42)+head,-Math.PI/2,(cr?yard.plan.lots[yard.plan.lot].wall.yaw:head)-1.03,0,-1.09,0,0,0][i];
   pitch=[.372,cr?(drop?.48:.27):.31,cr?(drop?1.13:.19):.28,1.30,.105,.24,.49,.24,.24,.24][i];
   if(i>=10){yaw=0;pitch=0;mark('viewName',i===10?'Cab 01':'Cab 02');dirty();return}
   mark('viewName',['Block','Orbit',yard.active===3?'Truck bed':cr?'Impact':exc?'Bucket':'Blade','Plan','Street','Crew','Stockpile','Truck 01','Truck 02','Grader'][i]);dirty()
 }
 function pose(){
   const {site,mode,floors,clearance:cross}=yard.plan,cr=yard.active===2,drop=mode===2,exc=yard.active===0;
   const aspect=aspect21,s=yard.current();
   if(cam===10||cam===11)return cabView19(cam===10?yard.truck:yard.truck2,cam===10?'A':'B',aspect,yaw,pitch,zoom);
   let followAngle=0,followPitch=.24;
   let target=[0,0,2.55],d=35,fy=.375,fx=.54;
   if(yard.order24&&cam===5)return yard.order24.camera(yaw,pitch,zoom,aspect);
   if(yard.field23&&cam===5)return yard.field23.camera(yaw,pitch,zoom,aspect);
   if(yard.field23&&(cam===7||cam===8)){
     const v=cam===7?yard.truck:yard.truck2,h=v.yaw+2.57+yaw,r=12*zoom;
     return {eye:[clamp(v.x+Math.cos(h)*r,-31,29.8),clamp(v.y+Math.sin(h)*r,-26.4,27.9),1.22+(pitch+.24)*r],aim:[v.x,v.y,1.24],fov:Math.max(.386,.60/aspect)}
   }
   if(yard.plan.perimeter&&(cam===5||cam===7||cam===8)){
     const v=cam===8?yard.truck2:yard.truck;
     target=[v.x+1.55*Math.cos(v.yaw),v.y+1.55*Math.sin(v.yaw),1.22];
     const lane=yard.fleet.nav.routes[cam===8?'B':'A'];
     const eye=streetEye17(lane,cam===5?-15:-12,cam===8?-1.9:2.75,cam===5?8.4:6.6);
     const x=eye[0]-target[0],y=eye[1]-target[1],h=eye[2]-target[2];
     d=Math.hypot(x,y,h);fy=.39;followAngle=Math.atan2(y,x);followPitch=Math.atan2(h,Math.hypot(x,y))
   }else if(yard.plan.perimeter&&cam===0){target=[-1,1,0];d=85;fy=.47;fx=.61;followPitch=1.08}
   else if(cam===0&&yard.fleet.enabled){target=[5,-1.5,2.2];d=43;fy=.47;fx=.68}
   else if(cam===0){target=[-1.65,4.38,3.22];d=34.9;fy=.416;fx=.574;if(Math.abs(site.x)>18||Math.abs(site.y)>13||yard.travel){target=[site.x*.92+3*Math.cos(site.yaw),site.y*.92+3*Math.sin(site.yaw),3.65];d=33;fy=.44}
   if(cross===1){target=world(site,6,-.5,2.55);d=30.8}}
   else if(cam>=7&&yard.fleet.enabled){
     const v=cam===7?yard.truck:cam===8?yard.truck2:yard.grader;
     target=[v.x,v.y,cam===9?1.15:1.65];d=cam===9?14:16;followAngle=cam===9?-.61:cam===8?-1.11:-.71;followPitch=.36;fy=.38
   }
   else if(cam===6){target=[2.93,-6.55,1.38];d=16.8;fy=.389;fx=.56}
   else if(cam===5){
     // Follow the implements themselves. The shot changes with the crew
     // task, while orbit, pan and zoom stay under the operator's control.
     const t=yard.runTime;
     const a=earth.excavator,b=earth.dozer,tip=a.tip;
     const blade=[b.tip[0]+.38,b.tip[1]-.15,Math.max(1.23,b.tip[2]+1.01)];
     const bucket=[tip[0]-.38*a.forward[0],tip[1]-.38*a.forward[1],Math.max(.96,tip[2]+.33)];
     const wall=yard.plan.facade;
     const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
     const u=ease((t-4.8)/2.6),v=ease((t-13.2)/2.2);
     const blend=(x,y,z)=>(x*(1-u)+y*u)*(1-v)+z*v;
     target=[wall.x,wall.y-1.,3.4].map((a,i)=>blend(a,blade[i],bucket[i]));
     d=blend(24.,14.2,9.6);fy=.374;fx=.555;
     // Aim across the site, clear of the counterweight on the return arc.
     followAngle=blend(-1.15,-2.28,-.42)+.74*ease((t-19.3)/3.8)-.73*ease((t-24.4)/3.9);
     followPitch=blend(.29,.44,.286);
     if(yard.truck?.enabled){
       const part=yard.cycle,shipment=yard.cargo.stats,fleet=yard.fleet,g=yard.grader;
       const car=fleet.enabled&&part?.target==='B'?yard.truck2:yard.truck;
       // The active truck and actual release state decide the shot. The
       // second cut can start while the truck is still reversing home.
       const arrive=car.phase==='return'&&car.y>1.5;
       const tipped=car.phase==='tip'||car.phase==='lower';
       if(fleet.enabled&&fleet.nav.recovery21?.active&&fleet.nav.recovery21.state!=='approach'){
         // Follow the receiving strip during a brake hold. Normal orbit
         // and zoom continue to work and other cameras stay under player control.
         target=[18.4,4.32,1.0];d=9.3;followAngle=-2.12;followPitch=.41;fy=.37
       }else if(fleet.enabled&&t<1.1){
         target=[4.68,1.4,2.5];followAngle=-1.04;followPitch=.5;d=35;fy=.398;
       }else if(fleet.enabled&&fleet.service){
         const q=ease((g.y+14)/8);
         target=[g.x,g.y+1.1,1.32];d=18.6-5.8*q;followAngle=-.69+.14*q;followPitch=.34+.06*(1-q);fy=.38;
       }else if(fleet.enabled&&yard.truck2.dispatching&&yard.truck2.phase!=='return'&&yard.truck2.x>8){
         const t2=yard.truck2;target=[t2.x-.32,t2.y,1.7+t2.tilt];d=16.7;followAngle=-1.97;followPitch=.355;fy=.382;
       }else if(fleet.enabled&&part?.target==='B'&&part.age<7.5){
         target=[5.95,2.53,1.85];d=23;followAngle=-1.09;followPitch=.54;fy=.41
       }else if(part?.done){
         target=[2.35,1.3,2.65];followAngle=-.9;followPitch=.48;d=36;fy=.409
       }else if(shipment.conveyingKg>.01&&car.tilt<.53){
         target=[3.61,-6.52,1.36];followAngle=-1.14;followPitch=.44;d=14.2;
       }else if(!car.east&&car.dispatching&&!arrive&&(!['haul'].includes(car.phase)||Math.abs(car.speed)>.04||car.y<4.15)){
         const z=ease((.8-car.y)/9.3);
         target=[car.x-.2,car.y-1.1+1.81*z,1.63+.72*z];
         d=tipped?14.7:15.8;
         followAngle=car.phase==='return'?.68:-.64+1.38*z;
         followPitch=tipped?.35:.317+.085*z;
       }else if(part?.attempt>1||t>19){
         const age=part?.age||0,a=ease((age-6.8)/3.05);
         target=[bucket[0]*(1-a)+car.x*a,bucket[1]*(1-a)+(car.y-.61)*a,bucket[2]*(1-a)+2.03*a];
         followAngle=-.56+1.08*a;followPitch=.37+.16*a;d=11.75+2.3*a;
       }else if(t<4.3){
         const f=ease(t/4.3);target=[1-f,3.6+4.65*f,3.03+.33*f];d=41-17*f;followAngle=-1.16;followPitch=.4-.11*f
       }
     }
   }
   else if(cam===3){target=[-1,0,.26];d=edit?43:93;fy=edit?.415:.52;fx=edit?.53:.62}
   else if(yard.active===3){
     const t=yard.truck;
     target=[t.x+Math.cos(t.yaw)*.92,t.y+Math.sin(t.yaw)*.92,cam===2?1.47+t.tilt*1.4:1.53];
     d=cam===2?10.2:17;fx=.56;fy=.39;
     followAngle=t.yaw+Math.PI/2;followPitch=cam===2?.46:.3;
   }
   else if(cam===4){
     if(cr){
       const l=yard.plan.lots[yard.plan.lot],b=l.facade;
       target=yard.travel?world(site,1.85,0,1.44):world({...b,yaw:l.wall.yaw},0,l.street?-2.05:-1.04,1.63);
       d=yard.travel?14:l.street?10.9:11.65
     }else{target=[s.tip[0],s.tip[1],Math.max(1,s.tip[2]+.85)];d=8.4}
     fy=.365;fx=.49
   }
   else if(cr){
     const h=yard.plan.lots[yard.plan.lot].height;
     target=cam===1?world(site,5.1,1.05,(drop?3.52:4.15)+(floors===3?.74:0)):world(site,9.48,drop?0:3.3,drop?h-.3:Math.min(2.78,h*.6));d=cam===1?23:10;fx=.46;fy=.35;
   }else{
     const [x,y,z]=s.tip;
     target=cam===2?[x-.32*s.forward[0],y-.32*s.forward[1],Math.max(.43,z+.43)]:[s.x+(x-s.x)*(exc?.48:.55),s.y+(y-s.y)*(exc?.48:.55),s.z+(exc?2.28:1.43)];
     d=cam===2?(exc?6.7:8.5):(exc?17.7:13.7);fx=.48;fy=.36;
   }
   target[0]+=pan[0];target[1]+=pan[1];target[2]+=height;d*=zoom;
   let angle=yaw+followAngle;const elevation=clamp(pitch+followPitch-.24,-.15,1.51);
   if(cam===0&&(yard.travel||Math.abs(site.x)>18||Math.abs(site.y)>13)){
     const off=Math.atan2(-site.y,-site.x);
     angle+=Math.atan2(Math.sin(off+1.32),Math.cos(off+1.32))*clamp((Math.hypot(site.x,site.y)-13)/10,0,1)
   }
   const eye=[target[0]+Math.cos(elevation)*Math.cos(angle)*d,target[1]+Math.cos(elevation)*Math.sin(angle)*d,target[2]+Math.sin(elevation)*d];
   if(cam!==3){
     // Raise the line of sight over intervening roofs. Keep the first part
     // at the tool free so impact shots can look directly into an opening.
     for(let k=1;k<=10;k++){
       const f=k/10,px=target[0]+(eye[0]-target[0])*f,py=target[1]+(eye[1]-target[1])*f;
       for(const l of yard.plan.lots)if((l.i!==yard.plan.lot||k>4)&&clearance(l.wall,px,py)<.7&&clearance(l.wall,target[0],target[1])>1.4){
         const need=target[2]+(l.height+1.25-target[2])/f;
         eye[2]=Math.max(eye[2],Math.min(need,target[2]+d*1.26))
       }
     }
   }
   // In the block view ease between the yard composition and the traveling
   // carrier, including roof clearance changes. Never slow a manual orbit.
   if((cam===0||cam===5)&&!drag){
     const now=yard.clock,prev=lastFollow;
     if(prev&&now>prev.tick&&now-prev.tick<120){
       const f=1-Math.exp(-(now-prev.tick)/(cam===5?19:54));
       for(let k=0;k<3;k++){
         target[k]=prev.target[k]+(target[k]-prev.target[k])*f;
         eye[k]=prev.eye[k]+(eye[k]-prev.eye[k])*f
       }
       fy=prev.fy+(fy-prev.fy)*f
     }
     lastFollow={tick:now,target,eye,fy}
   }else lastFollow=null;
   eye[2]=Math.max(eye[2],earth.surface(eye[0],eye[1])+.44,.52);
   return {eye,aim:target,fov:Math.max(fy,fx/aspect)}
 }
 function select(i){
   tool=i;for(const [j,b] of Array.from($('tools').children).entries())b.setAttribute('aria-pressed',i===j);dirty()
 }
 const icons=['M2 17h4c4 0 3-10 6-10s2 10 6 10h4M12 7V2m-3 3 3-3 3 3','M2 7h4c4 0 3 10 6 10s2-10 6-10h4M12 17v5m-3-3 3 3 3-3','M2 18l4-9h12l4 9M6 5h12','M2 15 Q8 5 12 12T22 9','M2 16l4-9q6 18 12 0l4 9'];
 tools.forEach((name,i)=>{const b=document.createElement('button');b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+icons[i]+'"/></svg>'+name;b.onclick=()=>select(i);$('tools').append(b)});select(0);
 function sizes(){rad=+$('radius').value;strength=+$('weight').value/100;mark('span',rad.toFixed(1)+' m');mark('power',Math.round(strength*100)+'%');dirty()}
 $('radius').oninput=$('weight').oninput=sizes;sizes();
 const undo=()=>{if(history.length&&(yard.queue25?(history.pop(),yard.queue25.undo()):earth.restoreSculpt(history.pop()))){dirty();notify('Stroke undone')}$('undo').disabled=!history.length};
 $('undo').onclick=undo;
 function toggle(on=!edit){
   if(on===edit)return;
   edit=on;stop();drag=hit=null;history=[];$('undo').disabled=true;
   document.body.classList.toggle('edit',edit);$('sculpt').classList.toggle('on',edit);$('brushbar').hidden=!edit;
   if(on){before={cam,zoom,pan,yaw,pitch,height};view(3)}
   else if(before){view(before.cam);({zoom,pan,yaw,pitch,height}=before);before=null}
   dirty();
 }
 $('finish').onclick=$('brushbar').querySelector('.close').onclick=()=>toggle(false);
 function read(e){
   hit=renderer.pick(e.clientX,e.clientY);
   if(hit){const [x,y,z]=hit;mark('pos','X '+x.toFixed(1)+'   Y '+y.toFixed(1)+'   Z '+z.toFixed(2)+' m')}
   else mark('pos','Point inside the work pad.');
   dirty()
 }
 function stamp(at){
   if(!at||!drag||earth.busy)return;
   const [x,y,z]=at,dist=drag.last?Math.hypot(x-drag.last[0],y-drag.last[1]):Infinity;
   if(dist<rad*(tool===4?.75:.13))return;
   if(yard.plan.reserved.some(b=>clearance(b,x,y)<rad*.94)){if(!drag.sent)notify('Keep the crane and foundation clear');drag.sent=true;return}
   const first=!drag.saved;if(first){const h=yard.queue25?true:earth.sculptSnapshot();if(!h)return;history.push(h);if(history.length>12)history.shift();$('undo').disabled=false;drag.saved=true;drag.level=z}
   let amount=(tool===4?.98:tool>=2?.77:.35)*strength;
   if(yard.queue25)yard.queue25.brush(x,y,rad,amount,tools[tool].toLowerCase(),drag.level,first);
   else earth.brush(x,y,rad,amount,tools[tool].toLowerCase(),drag.level);
   drag.last=at;dirty()
 }
 canvas.onpointerdown=e=>{
   canvas.setPointerCapture(e.pointerId);const brush=edit&&e.button===0&&!e.shiftKey;
   drag={x:e.clientX,y:e.clientY,yaw,pitch,height,pan,brush,move:e.shiftKey||e.button===1||(!edit&&e.button===2)};
   if(brush){read(e);stamp(hit)}
 };
 canvas.onpointermove=e=>{
   if(edit)read(e);
   if(!drag)return;
   if(drag.brush){stamp(hit);return}
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(cam>=10){yaw=clamp(drag.yaw-dx*.0025,-1.57,1.57);pitch=clamp(drag.pitch+dy*.0021,-1.02,.58);dirty();return}
   if(drag.move){
     const f=zoom*(cam===3||cam===0?.034:.015)*760/canvas.clientHeight;
     pan=[clamp(drag.pan[0]+(Math.sin(yaw)*dx-Math.cos(yaw)*dy)*f,-57,57),clamp(drag.pan[1]+(-Math.cos(yaw)*dx-Math.sin(yaw)*dy)*f,-57,57)]
   }else{yaw=drag.yaw-dx*.006;pitch=clamp(drag.pitch+dy*.005,.025,1.546)}
   dirty()
 };
 canvas.onpointerup=e=>{
    if(!yard.order24&&cam<10&&drag&&!edit&&!drag.move&&e.button===0&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4){
      const k=pickLot(pose(),canvas.getBoundingClientRect(),e.clientX,e.clientY,yard.plan.lots);
      if(k>=0)canvas.dispatchEvent(new CustomEvent('targetlot',{detail:k}))
    }
    drag=null
 };
 canvas.onpointercancel=canvas.onlostpointercapture=()=>drag=null;
 canvas.onpointerleave=()=>{hit=null;dirty()};
 canvas.oncontextmenu=e=>e.preventDefault();canvas.ondblclick=e=>{if(!edit&&(cam<10||!renderer.pickCab20?.(e)))view(cam)};
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(clamp(e.deltaY,-160,160)*.0016),cam===0||cam===3?.17:.36,1.62);dirty()},{passive:false});
 return {pose,view,toggle,undo,glance(a,b,z=1){if(cam>=10){yaw=a;pitch=b;zoom=z;dirty()}},release(){drag=null},get index(){return cam},get editing(){return edit},get brush(){return edit&&hit?[hit[0],hit[1],rad,[1,-1,2,3,-1][tool]]:null}};
}

// Screen ray against the original oriented parcel volume. This also lets the
// player select a site after its front wall has fallen away.
import {frame} from './renderer.js';
export function pickLot(cam,r,x,y,lots){
 const m=new Float32Array(48);
 frame(m,0,cam.eye,cam.aim,cam.fov*r.width/r.height,cam.fov);
 const u=(2*(x-r.left)/r.width-1)*m[39],v=(1-2*(y-r.top)/r.height)*m[43];
 const ray=cam.eye.map((_,j)=>m[44+j]+u*m[36+j]+v*m[40+j]);
 let id=-1,t=Infinity;
 for(const {wall:w,floors,mode,i,height} of lots){
   let lo=.14,hi=280;
   const dx=cam.eye[0]-w.x,dy=cam.eye[1]-w.y,c=Math.cos(w.yaw),s=Math.sin(w.yaw),h=height||floors*(mode===2?2.2:3.12);
   for(const [p,d,a] of [[dx*c+dy*s,ray[0]*c+ray[1]*s,w.hx],[dy*c-dx*s,ray[1]*c-ray[0]*s,w.hy],[cam.eye[2]-.5*h,ray[2],h/2]]){
     if(Math.abs(d)<1e-8){if(Math.abs(p)>a)hi=-1;continue}
     const t0=(-a-p)/d,t1=(a-p)/d;
     lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1))
   }
   if(lo<hi&&lo<t){t=lo;id=i}
 }
 return id
}
