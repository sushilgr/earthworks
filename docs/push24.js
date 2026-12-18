// The only outputs are native track and blade commands. Fracture poses,
// blade-touch timestamps and fill levels remain owned by the two solvers.
import {vehicleParts22,separation22} from './vehicles22.js';
const {cos,sin,hypot,abs,min,max,atan2}=Math;
const clamp=(v,a=-1,b=1)=>max(a,min(b,v)),wrap=a=>atan2(sin(a),cos(a));
const neutral=()=>({throttle:0,steer:0,lift:0,tilt:0});
const bad=reason=>({ok:false,reason});
function lookup(y,pick){
 const a=pick?.target??pick,lot=a?.lot,body=a?.body??a?.id;
 if(!Number.isInteger(lot)||!Number.isInteger(body)||body<0)return null;
 const island=y.block.islands[lot],p=island?.p,s=island?.world,key=lot*2048+body;
 if(!p||!s||y.cargo?.ledger?.has(key)||y.cargo?.items?.has(key)||island.account.held.has(body))return null;
 const f=p.projectiles;
 for(let i=0;i<f.length;i+=9){
   if(f[i]!==body)continue;
   const c=s.c,v=s.s;
   return {lot,body,key:lot*2048+body,instance:lot*2048+body+1,x:s.x+c*f[i+1]-v*f[i+2],
     y:s.y+v*f[i+1]+c*f[i+2],z:(s.z||0)+f[i+3],radius:f[i+7],kg:abs(f[i+8]),
     speed:hypot(f[i+4],f[i+5],f[i+6]),touch:p.bladeTouch(body),time:p.state.time}
 }
 return null
}
const dot=(a,b,c,s)=>(a.x-b.x)*c+(a.y-b.y)*s;
function actorGap(parts,other,pose,x,y,yaw,z){
 vehicleParts22(parts,'dozer',pose,x,y,yaw,z);
 let gap=Infinity;
 for(const b of other){
   if(b.unit==='dozer'||abs(b.x-x)>10||abs(b.y-y)>10)continue;
   for(const a of parts)gap=min(gap,separation22(a,b))
 }
 return gap
}
export function pushPlan24(y,pick){
 if(!y?.earth?.dozer||y.plan?.perimeter)return bad('Choose a work pad with crawler access');
 const t=lookup(y,pick),d=y.earth.dozer;
 if(!t)return bad('Choose a loose piece outside a truck or stockpile');
 if(t.speed>1.5)return bad('Let the rubble settle');
 if(y.block.islands[t.lot].account.flags[t.body]&8)return bad('This piece is already cleared');
 if(t.kg>500||t.radius>.69)return bad('Select a smaller detached piece');
 const grade=y.earth.surface(t.x,t.y);
 if(t.z-grade>min(1.36,t.radius+.79)||t.z-grade<-.26)return bad('Choose rubble near ground level');
 const dx=t.x-d.x,dy=t.y-d.y,range=hypot(dx,dy);
 if(range<2.85||range>17.8)return bad('Reposition the dozer behind the rubble');
 const aim=wrap(atan2(dy,dx)-d.yaw);
 if(abs(aim)>1.55)return bad('Turn the dozer toward the workface');
 const candidates=[],parts=[],bodies=y.vehicles22?.bodies(true)??[];
 // Preserve the straight push when the selected stone already fits within
 // the blade. A small steering envelope protects the adjacent loader.
 const preferred=abs(range*sin(aim))<.90?0:clamp(aim,-.10,.10);
 // Large turns swing a blade corner toward the loader. Try shallow
 // approach arcs before the direct bearing, with an outer margin for
 // the blade wing. The swept-body test below also checks the pivot.
 const wing=Math.sign(aim)*(abs(aim)>.38?.26:abs(aim)>.30?.25:.22);
 for(const delta of [preferred,0,wing,aim,aim-.05,aim+.05,aim-.10,aim+.10]){
   const yaw=d.yaw+delta,c=cos(yaw),s=sin(yaw),along=dx*c+dy*s,side=dy*c-dx*s;
   if(abs(side)>1.80||along<2.85||candidates.some(v=>abs(v-delta)<.001))continue;
   candidates.push(delta);
   const stroke=along-3.25+1.64;
   const xt=d.x+c*stroke,yt=d.y+s*stroke;
   if(max(abs(xt),abs(yt))>10.72||max(abs(t.x),abs(t.y))>12.96)continue;
   let gap=Infinity;
   const turns=max(1,Math.ceil(abs(delta)/.07)),count=Math.ceil(stroke/.30);
   for(let i=0;i<=turns+count;i++){
     const step=i<=turns?0:(i-turns)/count*stroke;
     const x=d.x+step*c,h=d.y+step*s,angle=d.yaw+delta*min(1,i/turns);
     gap=min(gap,actorGap(parts,bodies,d,x,h,angle,y.earth.surface(x,h)));
     if(gap<.10)break
   }
   if(gap>=.10)return {ok:true,reason:'',yaw,c,s,along,side,stroke,range,minVehicleGap:gap,target:t};
 }
 return bad('No clear blade path. Reposition the dozer or select a nearer piece')
}
export const canPush24=(y,t)=>pushPlan24(y,t).ok;
export function createPush24(y,pick){
 const plan=pushPlan24(y,pick),d=y.earth.dozer;
 const stats={manualS:0,targetKey:plan.target?.key??null,ageS:0,travelM:0,contactFrames:0,contactTravelM:0,
   displacementM:0,selectedKg:0,peakLoadN:0,clearKeys:[],dozedKg:0,minimumVehicleGapM:null};
 const op={phase:plan.ok?'align':'blocked',done:false,fault:plan.reason||'',plan,stats,step,observeManual,
   lot:plan.target?.lot,id:plan.target?.body,key:stats.targetKey,pushedKeys:stats.clearKeys,
   get elapsed(){return stats.ageS},get pushedKg(){return stats.selectedKg},
   get targetPushed(){return stats.clearKeys.includes(stats.targetKey)},get clusterPushed(){return stats.clearKeys.length>0}};
 if(!plan.ok)return op;
 const {c,s,yaw,target}=plan,origin={x:d.x,y:d.y,yaw:d.yaw};
 const base=y.rubble.stats.dozedKg,parts=[],items=[target];
 for(const raw of pick?.items??pick?.members??[]){
   if(items.length===7)break;
   const a=lookup(y,raw);
   if(a&&!(y.block.islands[a.lot].account.flags[a.body]&8)&&a.speed<1.5&&hypot(a.x-target.x,a.y-target.y)<1.55&&!items.some(b=>b.key===a.key))items.push(a)
 }
 // The work order is fixed at dispatch. A later façade release or a
 // neighboring rock cannot be counted unless it was in this selection.
 const tracked=items.map(source=>({source,contact:null,travel:0,seen:-1,forward:0,frames:0,certified:false}));
 let lastX=d.tip[0],lastY=d.tip[1],lastProgress=0,stall=0,park=0,brakeAt=-1,missing=0;
 function stop(msg){op.fault=msg;op.phase='blocked';return neutral()}
 // A lost cut can leave the blade deep in the rubble. Reverse along
 // the cleared line with the blade up, before allowing a fresh survey.
 function withdraw(reason){
   const row=y.queue25?.current;
   if(!row?.source.automatic||row.source.type!=='sensor'||row.kind!=='push'||op.recovery27||
      stats.clearKeys.length||stats.travelM<.05||abs(wrap(yaw-d.yaw))>.15)return stop(reason);
   op.recovery27={reason,fromM:stats.travelM,started:stats.ageS,parked:false};
   op.phase='withdraw';return neutral()
 }
 function measure(dt,manual){
   const u=cos(d.yaw),v=sin(d.yaw),now=stats.ageS+stats.manualS;
   const advance=max(0,(d.tip[0]-lastX)*u+(d.tip[1]-lastY)*v);
   lastX=d.tip[0];lastY=d.tip[1];
   let visible=0;
   for(const m of tracked){
     const a=lookup(y,m.source);if(!a)continue;
     visible++;
     const displacement=dot(a,m.source,m.c??u,m.s??v);
     if(m===tracked[0])stats.displacementM=displacement;
     const ax=(a.x-d.tip[0])*u+(a.y-d.tip[1])*v,side=(a.y-d.tip[1])*u-(a.x-d.tip[0])*v;
     if(advance>.018*dt&&a.time-a.touch<=.095&&a.touch>=0&&ax>-.24&&ax<a.radius+.21&&abs(side)<1.92+a.radius){
       if(!manual)op.phase='push';
       if(!m.contact||now-m.seen>.36){m.contact=a;m.c=u;m.s=v;m.travel=0;m.frames=0}
       m.frames++;m.seen=now;m.travel+=advance;m.forward=dot(a,m.contact,m.c,m.s);
       stats.contactTravelM=max(stats.contactTravelM,m.travel);stats.contactFrames++;
       if(!m.certified&&m.frames>=3&&m.travel>=.42&&m.forward>=.75&&displacement>=.75&&
          (y.block.islands[a.lot].account.flags[a.body]&8)){
         m.certified=true;stats.selectedKg+=m.source.kg;stats.clearKeys.push(m.source.key);
         (stats.contacts??=[]).push({key:a.key,frames:m.frames,bladeM:m.travel,forwardM:m.forward,fromOrderM:displacement,kg:a.kg,time:now,manual})
       }
     }
   }
   missing=visible?0:missing+dt;
 }
 // Takeover observes the same solver events without issuing any control,
 // advancing the world or counting work done by unselected fragments.
 function observeManual(dt){
   if(!plan.ok||op.done||!(dt>0&&Number.isFinite(dt)))return;
   stats.manualS+=dt;stats.travelM=dot(d,origin,c,s);
   stats.peakLoadN=max(stats.peakLoadN,y.stats.dozerN||0);
   stats.dozedKg=max(0,y.rubble.stats.dozedKg-base);
   measure(dt,true);
   if(op.clusterPushed){op.fault='';op.done=true;op.phase='done'}
 }
 function step(dt){
   if(op.fault||op.done||!(dt>0&&Number.isFinite(dt)))return neutral();
   const prev=stats.ageS;stats.ageS+=dt;
   if(op.recovery27?stats.ageS-op.recovery27.started>15:stats.ageS>38)return stop('Push timed out. Check the ground and approach');
   const pos=dot(d,origin,c,s),err=wrap(yaw-d.yaw);
   stats.travelM=pos;stats.peakLoadN=max(stats.peakLoadN,y.stats.dozerN||0);
   stats.dozedKg=max(0,y.rubble.stats.dozedKg-base);
   const sweepHeading=d.yaw+clamp(d.yawRate*.3,-.18,.18);
   const next=clamp(.45*d.speed,-.55,.75),dx=d.x+next*cos(d.yaw),dy=d.y+next*sin(d.yaw);
   const gap=actorGap(parts,y.vehicles22?.bodies(true)??[],d,dx,dy,sweepHeading,d.z);
   stats.minimumVehicleGapM=min(stats.minimumVehicleGapM??Infinity,gap);
   if(gap<.075)return stop('Another machine is inside the stopping distance');
   const arm=clamp(4.4*err-.98*d.yawRate);
   const lift=clear=>clamp(10*(y.earth.surface(d.tip[0],d.tip[1])+clear-d.tip[2])-.27*d.bladeSpeed);
   const cmd=(throttle,height=.025,steer=arm)=>({throttle,steer,lift:lift(height),tilt:clamp(-9*d.tilt-.4*d.tiltRate)});
   if(op.phase==='align'){
     lastX=d.tip[0];lastY=d.tip[1];
     if(prev+1e-7<1.50||abs(err)>.018||abs(d.yawRate)>.05){
       if(stats.ageS>8)return stop('Unable to align the blade safely');
       // The receiving bunker limits a stationary pivot at the central
       // staging mark. Ease forward clear of it, then finish the turn.
       if(y.plan.clearance===1&&prev>=1.49&&pos<1.3&&abs(err)<.22&&abs(d.yawRate)<.055)return cmd(.52,.045);
       return cmd(0,abs(err)>.14?.18:.025)
     }
     op.phase='approach'
   }
   if(op.phase==='parking'){
     // Straighten after backing away. A blade left at the approach
     // angle can obstruct the adjacent excavator's swing to the truck.
     if(op.recovery27){
       const delta=wrap(origin.yaw-d.yaw);
       if(abs(delta)>.017||abs(d.yawRate)>.045){park=0;return cmd(0,.20,clamp(4.4*delta-.98*d.yawRate))}
     }
     if(abs(d.speed)<.055&&abs(d.yawRate)<.06&&d.tip[2]>y.earth.surface(d.tip[0],d.tip[1])+.14)park+=dt;else park=0;
     if(park>.16){
       if(op.recovery27){
         op.recovery27.toM=pos;op.recovery27.yawError=wrap(origin.yaw-d.yaw);op.recovery27.parked=true;
         return stop(op.recovery27.reason)
       }
       op.done=true;op.phase='done';return neutral()
     }
     return cmd(0,.19,0)
   }
   if(op.phase==='withdraw'){
     if(op.recovery27){
       if(abs(err)>.19)return stop('Return path changed · check clearance');
       if(d.tip[2]<y.earth.surface(d.tip[0],d.tip[1])+.12)return cmd(0,.20,0);
       if(pos>.35)return cmd(-min(.80,.6*pos),.20)
     }
     if(pos<=max(.16,brakeAt-2.00)||op.recovery27){op.phase='parking';return cmd(0,.19,0)}
     return cmd(-.62,.19)
   }
   if(pos>lastProgress+.065){lastProgress=pos;stall=0}else stall+=dt;
   if(stall>7.8||stall>2.8&&y.queue25?.current?.source.automatic)return withdraw('Blade blocked. Break up the remaining wall before retrying');
   if(pos>plan.stroke+.48)return withdraw('Selected rubble slipped clear of the blade');
   measure(dt,false);
   if(missing>.35)return withdraw('Selected rubble is no longer on the ground');
   if(op.clusterPushed){
     brakeAt=pos;op.phase='withdraw';return cmd(0,.19,0)
   }
   return cmd(1)
 }
 return op
}
