// Position-feedback shovel operator. The only outputs are pilot axes. The
// native arm, contact, bowl-impulse and truck-bed solvers own every body.
const D=Math.PI/180,{sin,cos,atan2,hypot,abs}=Math;
const wrap=a=>atan2(sin(a),cos(a)),clip=(v,m=1)=>Math.max(-m,Math.min(m,v));
const parked=[42*D,-96*D,-57*D],folded=[51*D,-111*D,-101*D];
function identify(p){const b=p?.target??p;return [b?.lot,b?.body??b?.id]}
function body(y,lot,id){
 const a=y.block.islands[lot];
 if(!a||!Number.isInteger(id)||id<0||id>=a.p.state.count)return null;
 const f=a.p.projectiles,t=a.world;
 for(let k=0;k<f.length;k+=9)if(f[k]===id){
   const x=t.x+t.c*f[k+1]-t.s*f[k+2],z=t.z+f[k+3],b=t.y+t.s*f[k+1]+t.c*f[k+2];
   return {x,y:b,z,kg:abs(f[k+8]),radius:f[k+7],speed:hypot(f[k+4],f[k+5],f[k+6])}
 }
 return null
}
function polar(e,b){
 const x=b.x-e.x,y=b.y-e.y;
 return {r:hypot(x,y),angle:wrap(atan2(y,x)-e.yaw),h:b.z-e.z}
}
export function canDig24(y,pick){
 const [lot,id]=identify(pick),key=lot*2048+id,e=y.earth.excavator;
 if(!e||!y.truck.enabled||y.cargo.ledger.has(key)||y.cargo.items.has(key)||y.block.islands[lot]?.account.held.has(id))return false;
 const b=body(y,lot,id);
 if(!b||b.kg<=0||b.kg>500||b.radius<=0||b.radius>.69||b.speed>.30||b.z>1.35)return false;
 const {r,angle}=polar(e,b);
 return r>=5.2&&r<=10.1&&angle>=-17*D&&angle<=30*D
}
// Planar IK for the production boom, dipper and cutting edge. Angles are
// relative joint angles. Disable an unreachable cut instead of moving the rig.
function ik(r,z,pitch){
 const a=pitch*D,x=r-.65-1.35*cos(a),h=z-1.75-1.35*sin(a);
 const cs=(x*x+h*h-5.7**2-2.9**2)/(2*5.7*2.9);
 const s=-Math.acos(clip(cs)),b=atan2(h,x)-atan2(2.9*sin(s),5.7+2.9*cos(s));
 return [b,s,a-s-b]
}
export function createDig24(y,pick){
 let [lot,id]=identify(pick);
 const key=lot*2048+id,e=y.earth.excavator,t=y.truck;
 const home={x:e.x,y:e.y,yaw:e.yaw};
 const baseline=new Set(y.cargo.ledger.keys());
 const keys=(pick?.items??pick?.members??[]).map(o=>{const [i,j]=identify(o);return i*2048+j});
 if(!keys.includes(key))keys.unshift(key);
 const c={phase:'prepare',done:false,fault:'',step,lot,id,key,attempt:1,passes:1,partial:false,age:0,elapsed:0,loadedKg:0,loadedKeys:[],targetHeld:false,targetLoaded:false,clusterLoaded:false};
 const change=name=>{c.phase=name;c.age=0};
 const stop=reason=>{c.fault=reason;change('hold');return {}};
 let drive=0,cut,held=false;
 const along=()=>cos(home.yaw)*(e.x-home.x)+sin(home.yaw)*(e.y-home.y);
 const truckReady=()=>abs(t.speed)<.035&&t.tilt<.01&&hypot(t.x-t.homeX,t.y-t.homeY)<.34;
 const active=()=>y.rubble.stats.heldCount>0;
 const captured=()=>y.block.islands[lot].account.held.has(id);
 function receipt(){
   let total=0;const ids=[];
   for(const [k,r] of y.cargo.items){
     if(!baseline.has(k)&&r.vehicle===t&&r.stage==='bed'&&y.cargo.ledger.get(k)?.truck==='A'){total+=r.mass;ids.push(k)}
   }
   c.loadedKg=total;c.loadedKeys=ids;c.targetLoaded=ids.includes(key);c.clusterLoaded=ids.some(k=>keys.includes(k))
 }
 function reach(){
   const b=body(y,lot,id);
   if(!b)return false;
   const {r,angle,h}=polar(e,b);
   if(r<4.95||r>8.05||angle<-.4||angle>.84||h>1.65)return false;
   cut={r,angle,h,radius:b.radius};c.cut={...cut};return true
 }
 function planCut(){
   const {r,angle}=polar(e,body(y,lot,id));
   drive=r<=7.6?0:Math.min(3.55,along()+r*cos(angle)-Math.sqrt(Math.max(0,6.93**2-(r*sin(angle))**2)));
   c.cutKey=lot*2048+id
 }
 // A manual uncurl, jam, or a buried target can leave only neighbouring
 // pieces aboard. Try one more pass on the live selection, never an
 // unrelated rock. The ledger still has to confirm the actual transfer.
 function recover(){
   if(c.attempt>=3||c.passes>=2||!truckReady()||active())return false;
   for(const k of keys){
     const i=Math.floor(k/2048),j=k%2048;
     if(!canDig24(y,{lot:i,id:j}))continue;
     lot=i;id=j;c.attempt++;c.passes++;held=false;
     planCut();change('prepare');return true
   }
   return false
 }
 // Only an automatically assigned, unladen cut may back out. Stow
 // straight ahead of the tool first, retrace the tracked approach,
 // then centre the house. The same vehicle interlock guards each axis.
 function withdraw(reason){
   const row=y.queue25?.current;
   if(!row?.source.automatic||row.source.type!=='sensor'||row.kind!=='dig'||c.recovery27||
      !truckReady()||active()||t.carried>.01||along()<-.2||along()>3.85)return stop(reason);
   c.recovery27={reason,heading:e.slew,fromM:along(),parked:false};
   change('retract');return {}
 }
 if(!canDig24(y,pick))stop('Select settled, reachable rubble');
 else planCut();
 function step(dt){
   if(c.done||c.fault||!Number.isFinite(dt)||dt<=0)return {};
   c.age+=dt;c.elapsed+=dt;
   if(c.age>11){
     if(!c.recovery27&&['prepare','approach','aim'].includes(c.phase))return withdraw('Motion stalled · check clearance');
     return stop('Motion stalled · check clearance')
   }
   if(y.block.islands[c.lot].account.held.has(c.id))c.targetHeld=true;
   const bed=polar(e,t),phase=c.phase;
   const command={boom:0,stick:0,curl:0,slew:0,throttle:0};
   function guide(q,slew=0,limit=.84){
     const b=q[0]-e.q[0],s=q[1]-e.q[1],u=q[2]-e.q[2],a=wrap(slew-e.slew);
     command.boom=clip((4.6*b-.49*e.dq[0])/.46,limit);
     command.stick=clip((4.6*s-.49*e.dq[1])/.68,limit);
     command.curl=clip((4.6*u-.49*e.dq[2])/1.03,limit);
     command.slew=clip(2.45*a-.32*e.slewRate,.58);
     return Math.max(abs(b),abs(s),abs(u),abs(a))
   }
   function transit(goal){
     const d=goal-along();
     command.throttle=clip(1.6*d-.6*e.speed,.79);
     if(abs(d)<.035&&abs(e.speed)<.075){command.throttle=0;return true}
     return false
   }
   if(c.recovery27){
     const ret=c.recovery27;
     if(active()||!truckReady()||t.carried>.01)return stop('Recovery interrupted · check the load');
     if(phase==='retract'){
       if(guide(folded,ret.heading,.64)<.052)change('back')
     }else if(phase==='back'){
       guide(folded,ret.heading);
       if(transit(0))change('park')
     }else if(phase==='park'){
       if(guide(folded,0,.64)<.035&&abs(e.slewRate)<.035&&abs(e.speed)<.045){
         ret.parked=true;ret.toM=along();return stop(ret.reason)
       }
     }
     return command
   }
   switch(phase){
     case 'prepare':
       if(guide(folded)<.046){
         if(drive>0)change('approach');
         else if(reach())change('aim');else return withdraw('Fragment moved out of reach')
       }
       break;
     case 'approach':
       guide(folded);
       if(transit(drive)){if(!reach())return withdraw('Fragment moved out of reach');change('aim')}
       break;
     case 'aim':{
       if(!reach())return withdraw('Fragment moved out of reach');
       const {r,h,angle}=cut;
       const error=guide(ik(r+.44,Math.max(.95,h+.64),-88),angle);
       if(error<.032&&abs(e.slewRate)<.055)change('bite');
       break
     }
     case 'bite':{
       const {r,h,angle}=cut;
       const err=guide(ik(r+.245,Math.max(.032,h-.15),-104),angle,.55);
       if(captured()){held=true;change('curl')}
       else if(err<.036||c.age>2.65)change('scoop');
       break
     }
     case 'scoop':{
       const {r,angle}=cut;
       const err=guide(ik(r-.78,.038,-134),angle,.55);
       if(captured()||active()&&(err<.065||c.age>1.35)){held=true;change('curl')}
       else if(err<.034||c.age>2.5){
         if(c.attempt>=3){change('lift');break}
         c.attempt++;change('aim')
       }
       break
     }
     case 'curl':
       if(guide(ik(Math.max(4.92,cut.r-1.37),1.22,-154),cut.angle,.59)<.068)change('lift');
       break;
     case 'lift':
       if(guide(folded,cut.angle,.65)<.052){
         if(!active()&&c.attempt<3&&reach()){
           c.attempt++;held=false;change('aim')
         }else change('back')
       }
       break;
     case 'back':
       guide(folded,cut.angle);
       if(transit(0))change(active()?'wait':'return');
       break;
     case 'wait':
       guide(folded,cut.angle);
       if(!active())change('return');
       else if(truckReady()&&abs(e.speed)<.02)change('swing');
       break;
     case 'swing':
       if(!truckReady())return stop('Truck left the loading station');
       if(!active())change('return');
       else if(guide(folded,bed.angle)<.022&&abs(e.slewRate)<.045)change('over');
       break;
     case 'over':
       if(!truckReady())return stop('Truck left the loading station');
       if(!active())change('retract');
       else if(guide(ik(bed.r-.18,3.39,-135),bed.angle,.53)<.026)change('release');
       break;
     case 'release':
       if(!truckReady())return stop('Truck left the loading station');
       guide(ik(bed.r+.34,3.09,-91),bed.angle,.52);
       if(!active()&&held)change('weigh');
       break;
     case 'weigh':
       guide(ik(bed.r+.34,3.09,-91),bed.angle,.50);
       receipt();
       if((c.age>.95&&c.loadedKg>0)||c.age>2.35)change('retract');
       break;
     case 'retract':
       if(guide(folded,bed.angle,.66)<.045)change('return');
       break;
     case 'return':
       if(guide(folded)<.018&&abs(e.slewRate)<.03)change('park');
       break;
     case 'park':
       if(guide(parked)<.025&&abs(e.slewRate)<.03){
         receipt();
         if(!c.clusterLoaded&&recover())break;
         if(!c.loadedKg){
           const why=c.targetHeld?'Load slipped · select a new cut':'Empty cut · select another piece';
           if(y.queue25?.current?.source.automatic&&truckReady()&&!active()&&abs(along())<.2){
             c.recovery27={reason:why,parked:true,toM:along()}
           }
           return stop(why)
         }
         c.partial=!c.clusterLoaded;c.done=true;change('done')
       }
       break
   }
   return command
 }
 return c
}
