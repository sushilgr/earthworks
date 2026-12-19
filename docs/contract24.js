// Work orders only send pilot inputs. Credit comes from the blade contact
// history or the truck's receiving ledger, never from entering a phase.
import {createDig24,canDig24} from './dig24.js';
import {createPush24,pushPlan24} from './push24.js';
const clip=(v,b=1)=>Math.max(-b,Math.min(b,v)),round=x=>Math.round(100*x)/100;
const names={prepare:'Fold arm',drive:'Approach pile',aim:'Align bucket',bite:'Cut into rubble',scoop:'Gather fragments',curl:'Curl bucket',lift:'Lift clear',back:'Reverse to bay',wait:'Check loading zone',swing:'Slew to truck',over:'Position bucket',release:'Load Truck A',weigh:'Check payload',retract:'Retract arm',return:'Return to station',park:'Stow bucket',align:'Align tracks',approach:'Approach rubble',push:'Clear lane',withdraw:'Reverse clear',parking:'Park blade',haul:'Haul to recycler',tip:'Tip onto belt',lower:'Lower truck bed',ready:'Verify receipt'};
export function swing24(i,s){
 // Hoist through the parked-machine envelope first. Pay out only on
 // the inbound arc, staying clear of both the cab and the facade.
 if(i<360)return {trigger:i<153,luff:clip(5*((i<120?47:46)*Math.PI/180-s.angle)),
  winch:clip(2.1*(s.cable-(i<120?6.2:8.6))),
  slew:i<147?0:i<165?.97:clip(3.45*(.143-s.slew)-.40*s.slewRate)};
 return {winch:clip(2.4*(s.cable-3.10)),luff:clip(4.5*(.90757-s.angle)),slew:clip(-1.35*s.slew-.41*s.slewRate,.45)}
}
export function createContract24(y){
 const t=y.truck,events=[],jobs=[],history=[],used=new Set();
 const note=(event,data={})=>{events.push({tick:y.clock,event,...data});if(events.length>1500)events.shift()};
 let start=0,deadline=0,shot=-1,park=false,op=null,pick=null,kind='',route=false,dig=false,push=false,why='',amount=0,points=0,last='',pilot='',heading='',tries=0,ids=[],check=0,stageTime=0;
 function phase(p,label=''){j.phase=p;why=label;note(p,label?{reason:label}:{})}
 function stats(){
   let loaded=0,stored=0;
   for(const b of pick.items){const line=y.cargo.ledger.get(b.key);if(line?.truck!=='A')continue;
     if(line.stored)stored+=line.mass;
     if(line.stored||line.delivered||y.cargo.items.get(b.key)?.stage==='bed')loaded+=line.mass
   }
   return {loaded,stored}
 }
 function parFor(type){
   const b=pick.target,m=type==='push'?y.earth.dozer:y.earth.excavator;
   return Math.ceil((type==='push'?12:34)+1.04*Math.hypot(b.x-m.x,b.y-m.y)+pick.kg/175)
 }
 function information(){
   const p=pushPlan24(y,pick);
   dig=canDig24(y,pick)&&!t.dispatching&&Math.hypot(t.x-t.homeX,t.y-t.homeY)<.34&&t.tilt<.01;
   push=p.ok&&!used.has(pick.target.key);
   return !dig&&!push?(p.reason||'Outside both approaches. Choose another marker.'):''
 }
 function central(){return route?3:kind==='push'?1:0}
 function end(){
    const seconds=round((y.clock-start)/240),fraction=Math.min(1,amount/pick.kg);
    points=Math.round(55+25*fraction+20*Math.min(1,deadline/Math.max(.01,seconds)));
    const result={job:jobs.length+1,kind,seconds,par:deadline,points,markedKg:round(pick.kg),creditedKg:round(amount),instances:[...ids],interventions:tries};
    jobs.push(result);phase('complete');note('verified',result);j.pilotIndex=null
 }
 function halt(reason){
    if(j.phase!=='auto')return;
    j.pilotIndex=null;y.select(central());phase('hold',reason);
 }
 function begin(){j.pilotIndex=central();y.select(j.pilotIndex);phase('auto');last='';stageTime=y.clock}
 function make(){op=kind==='push'?createPush24(y,pick):createDig24(y,pick)}
 function reset(){
   op=null;pick=null;kind='';route=false;amount=0;points=0;last='';tries=0;ids=[];heading='';deadline=0;
   j.pilotIndex=null;j.truckCommand={};j.hint='';phase('ready');y.select(2)
 }
 const j={phase:'ready',settleUntil:0,truckCommand:{},pilotIndex:null,hint:'',
 newWall(lot){for(const k of used)if(Math.floor(k/2048)===lot)used.delete(k)},
 get pick(){return pick},get kind(){return kind},get op(){return op},get shot(){return shot},get reason(){return why},get route(){return route},get jobs(){return jobs},
 get stage(){return shot>=0?'strike':route?t.phase:op?.phase||j.phase},
 strike(){
   if(j.phase!=='ready'||shot>=0)return false;
   y.select(2);shot=0;j.settleUntil=y.clock+2400;park=false;j.hint='';note('guided-strike');return true
 },
 stopStrike(){if(shot>=0)note('manual-crane');shot=-1;j.settleUntil=0;park=false},
 mark(){
   if(!['ready','selected','picking'].includes(j.phase))return;
   pick=null;j.hint='';park=true;phase('picking')
 },
 select(hit){
   if(j.phase!=='picking'||!hit?.target)return false;
   pick=hit;const msg=information();phase('selected',msg);note('mark',{instance:hit.target.instance,group:hit.items.map(b=>b.instance),kg:round(hit.kg),uv:[hit.u,hit.v]});return true
 },
 dispatch(type){
   if(j.phase!=='selected'||!['dig','push'].includes(type))return false;
   why=information();
   if(type==='dig'?!dig:!push)return false;
   kind=type;deadline=parFor(type);
   heading=kind==='push'?'Clear the approach':'Recover the load';
   make();start=y.clock;note('dispatch',{kind,deadline,items:pick.items});begin();return true
 },
 intervene(){
   if(!['auto','hold'].includes(j.phase))return false;
   tries++;j.pilotIndex=null;y.select(central());phase('manual');return true
 },
 resume(){
   if(!['manual','hold'].includes(j.phase))return false;
   if(kind==='dig'&&stats().loaded>0&&(op.done||op.fault||route))route=true;
   if(!route&&kind==='push'&&op.clusterPushed){j.observe(0);return true}
   if(!route&&(op.fault||kind==='push')){
     if(!information()&&(kind==='push'?push:dig))make();
     else {why='Approach blocked. Reposition or cancel and mark another piece.';return false}
   }
   if(route&&!t.carried&&!t.dispatching&&stats().loaded){
     if(t.phase!=='ready'||Math.abs(t.y-t.homeY)>.2){t.phase=t.tilt>0?'lower':'return';t.dispatching=true}
   }
   begin();return true
 },
 cancel(){
   if(!['picking','selected','hold','manual'].includes(j.phase))return;
   note('cancel',{kind});reset()
 },
 next(){if(j.phase==='complete'){reset();j.mark()}},
 command(keys,cmd,dt){
   j.truckCommand=(y.active===3||cmd.manual)?cmd:{};
   if(shot>=0||park&&!(y.active===2&&(cmd.trigger||cmd.luff||cmd.slew||cmd.winch||cmd.travel||cmd.throttle||cmd.steer||cmd.brake||y.travel))){
      keys.crane=swing24(shot>=0?Math.round(shot/4):360,y.crane.state)
   }
   if(j.phase==='auto'){
     keys.excavator={holdCycle:true};keys.dozer={holdCycle:true};
     if(!route){
       // Publish the pilot axes once as float32, as a real control packet.
       // Tiny differences in JS trig must not reach nonlinear bucket contact.
       // The integrator, impulses, poses and carried mass remain in float64.
       const axes=op.step(dt);
       for(const k of ['boom','stick','curl','slew','throttle','steer','lift','tilt']){
         if(typeof axes[k]==='number')axes[k]=Math.fround(axes[k]);
       }
       keys[kind==='dig'?'excavator':'dozer']=axes
     }
     j.truckCommand=route?{dispatch:true}:{};
   }else if(route&&['manual','hold'].includes(j.phase)){
     j.truckCommand=y.active===3?{...cmd,unit:'A',manual:true}:{manual:true,brake:1,unit:'A'}
   }
 },
 sample(keys,cmd){
   if(!['auto','manual','hold'].includes(j.phase)&&shot<0&&!Object.values(cmd).some(Boolean))return;
   if(y.clock<check&&j.phase!=='manual')return;
   check=y.clock+24;
   const name=j.phase==='auto'?central():cmd.manual?3:y.active,controls=shot>=0||name===2?keys.crane:name===3?j.truckCommand:name===1?keys.dozer:keys.excavator;
   const code=JSON.stringify(controls);
   if(code!==pilot||y.clock%240===0){pilot=code;history.push({tick:y.clock,mode:j.phase,unit:shot>=0?2:name,axes:{...controls}});if(history.length>4800)history.shift()}
 },
 traffic(){y.fleet.active='A';if(t.phase==='return'&&y.truck2.x>11.68)t.holdLane=false},
 observe(dt){
   if(shot>=0){shot+=Math.round(dt*240);if(shot>=1440){shot=-1;park=true;note('hoist',{broken:y.stats.broken})}}
   if(!op||!['manual','auto','hold'].includes(j.phase))return;
   if(last!==j.stage){last=j.stage;stageTime=y.clock;note('stage',{stage:last})}
   if(kind==='push'){
     if(j.phase!=='auto')op.observeManual?.(dt);
     if(op.clusterPushed&&(op.done||j.phase!=='auto')){
       ids=op.pushedKeys.filter(k=>!used.has(k)).map(k=>k+1);
       amount=pick.items.reduce((v,b)=>v+(ids.includes(b.instance)?b.kg:0),0);
       if(amount>0){ids.forEach(i=>used.add(i-1));return end()}
     }
   }else{
     const {loaded,stored}=stats();amount=stored;
     if(stored>0&&t.phase==='ready'&&!t.dispatching&&Math.abs(t.y-t.homeY)<.35){
       ids=pick.items.filter(b=>y.cargo.ledger.get(b.key)?.stored).map(b=>b.instance);return end()
     }
     if(!route&&op.done&&loaded>0&&j.phase==='auto'){route=true;j.pilotIndex=3;y.select(3);note('dispatch-truck',{loaded:round(loaded)});return}
   }
   if(!route&&op.fault)return halt(op.fault);
   if(!route&&op.done)return halt('Marked pieces missed. Reposition or mark a fresh cut.');
   if(y.clock-stageTime>240*(route?30:16))halt('No progress. Take the controls, then resume.')
 },
 snapshot(){return {phase:j.phase,stage:j.stage,kind,job:jobs.length+1-(j.phase==='complete'?1:0),instance:pick?.target.instance,marked:pick?.items.map(b=>b.instance),markedKg:round(pick?.kg||0),creditedKg:round(amount),points,par:deadline,interventions:tries,reason:why,unit:j.pilotIndex??y.active}},
 export(){return {schema:'earthworks.contract/24',seed:y.plan.seed,plan:y.plan,ticksPerSecond:240,tick:y.clock,state:j.snapshot(),jobs,events,controls:history}},
 ui(){
   const secs=Math.round((y.clock-start)/240),n=jobs.length+(j.phase==='complete'?0:1),kg=Math.round(pick?.kg||0);
   const a={phase:j.phase,title:heading||'Break the wall',stage:'Contract '+String(n).padStart(2,'0'),brief:'Hold F and release to swing, or press T for a guided strike. Mark fallen rubble to call the crew.',amount:kg+' kg marked',progress:0,score:points,canDig:dig,canPush:push,canResume:true};
   if(j.phase==='ready'&&shot>=0){a.title='Watch the impact';a.brief='The ball is in motion. Let the rubble settle, then mark the pile.'}
   else if(j.phase==='ready'&&y.stats.broken){a.title='Choose your load';a.brief=y.stats.broken+' fragments released. Mark a piece to price the job, or swing again.'}
   if(j.phase==='picking'){a.title='Mark a fragment';a.detail=j.hint||'Click a ring on the pile. Nearby pieces count toward your bonus.'}
   if(j.phase==='selected'){
     a.title=pick.items.length+' '+(pick.items.length===1?'piece':'pieces')+' · Lot '+(pick.target.lot+1);
     const rates=[dig?'Haul in '+parFor('dig')+' s':'',push?'Push in '+parFor('push')+' s':''].filter(Boolean);
     a.detail=why||(rates.join(' or ')+'. '+(dig&&!push?'Deliver one marked piece to the recycler.':'Clear one marked piece.')+' Earn more for extra weight.')
   }
   if(op){
     a.stage='Job '+String(n).padStart(2,'0')+'  /  '+(kind==='push'?'Dozer':route?'Truck A':'Excavator');
     a.amount=kg+' kg  ·  '+secs+' s / '+deadline+' s';
     const stages=route?{haul:.68,tip:.78,lower:.85,return:.92,ready:.98}:kind==='push'?{align:.07,approach:.25,push:.58,withdraw:.86,parking:.96,done:.99}:{prepare:.04,approach:.08,aim:.12,bite:.17,scoop:.2,curl:.24,lift:.29,back:.32,wait:.35,swing:.39,over:.43,release:.47,weigh:.5,retract:.54,return:.56,park:.6};
     a.progress=stages[j.stage]??0;
     const task=(op.passes>1&&!route?'Recovery cut · ':'')+(names[j.stage]||j.stage);
     a.detail=task+' · Take over to drive. Press T to hand back.';
     if(j.phase==='manual'||j.phase==='hold'){a.title=j.phase==='hold'?'Crew stopped':'You have control';a.detail=why||'Use the machine controls below. Release the keys and resume, or cancel to choose a new pile.'}
     if(j.phase==='complete'){a.title=kind==='push'?'Approach clear':'Load delivered';a.amount=Math.round(amount)+' kg verified';a.stage='Contract '+n+'  /  Complete';a.detail=ids.length+' marked '+(ids.length===1?'piece':'pieces')+' in '+jobs.at(-1).seconds+' s. Par '+deadline+' s. '+jobs.reduce((sum,x)=>sum+x.points,0)+' points this shift.'}
   }
   return a
 }
 };
 return j
}
