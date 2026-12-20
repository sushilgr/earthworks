import {vehicleContacts22} from './vehicles22.js';
import {createField23} from './field23.js';
import {createPerimeter17} from './perimeter17.js';
import {createFleetPolicy} from './policy16.js';
import {runoff16} from './runoff16.js';
import {normalizeConditions,weather16} from './weather16.js';
import {createDispatch} from './dispatch15.js';
import {createHaulRoad} from './haulRoad.js';
import {fillYard,bunker,belt} from './stock.js';
import {makeLog} from './fieldlog.js';
import {crewCycle} from './cycle.js';
import {createFurniture} from './furniture.js';
import {buildYard} from './yard.js';
// All positions in metres, Z up. Lot order is always west to east.
export const machines=['excavator','dozer','crane','truck'], names=['Excavator','Bulldozer','Crane','Dump truck'];
export const landscapes=['Twin banks','Quarry','Rolling hills','Flat pad'];
export const districts=['Tenements','Cast iron','Brownstones'];
export const modes=['Full swing','Controlled','Vertical drop'],materials=['Mixed','Brick','Concrete'];
export const streets=['Front St','Pier Ave','Mill St','Mercer St'];
export const streetIndices=[[0,1,2],[3,4,5,6],[7,8,9,10],[15,14,13,12,11]];
export const lotCount=streetIndices.flat().length,addresses=Array(lotCount),rows=Array(lotCount);
for(const [r,ids] of streetIndices.entries())ids.forEach((i,j)=>{addresses[i]='№ '+([114,37,51,124][r]+j*2);rows[i]=r});
export const streetName=i=>addresses[i]+' '+streets[rows[i]];
export function districtLots(p){
 const {parcels}=buildYard({...p,city:true});
 return parcels.map((part,k)=>{
   const {x,y,z,yaw,width,depth,height,story,floors,bays,kind,name}=part;
   const i=k+3,site={x,y,z,yaw},seed=1+(p.seed+8353*i)%9999;
   const wall={x:x-Math.sin(yaw)*depth/2,y:y+Math.cos(yaw)*depth/2,z,yaw,hx:width/2,hy:depth/2,destructible:true};
   // Local front points toward -Y. Stage obliquely in the drive lane so the
   // initial tangent of a swing crosses the facade instead of running along it.
   const angle=yaw+.555;
   const pad={x:x-9.48*Math.cos(angle)+3.30*Math.sin(angle),y:y-9.48*Math.sin(angle)-3.30*Math.cos(angle),yaw:angle,z:-.02,hx:3.35,hy:2.02};
   return {i,site,wall,facade:{...site},pad,mode:0,material:kind==='loft'?0:1,kind,name:name||'Brownstone',floors,bays,story,width,depth,height,seed,street:true,city:true}
 });
}
export const defaults={seed:1729,district:0,terrain:0,relief:100,clearance:0,haul:0,lot:1};
export const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const quant=(v,a,b,d)=>v!==''&&v!=null&&Number.isFinite(+v)?clamp(Math.round(+v),a,b):d;
export const attrs=['mode','floors','bays','material'];
// A layout link encodes all three parcels. Unspecified parcels vary with seed.
// The first pass sets independent defaults, the second overlays explicit edits.
function generated(seed,i){
 let h=(Math.imul(seed,0x45d9f3b)+Math.imul(i+1,0x9e3779b1))>>>0;
 h=Math.imul(h^(h>>>16),0x85ebca6b)>>>0; h=(h^(h>>>13))>>>0;
 const demo=[ [2,3,1],[3,3,0],[2,3,2] ][i];
 const [floors,bays,material]=seed===1729?demo:[1+(h%3),2+Number(((h>>>8)%4)>0),(i+seed)%3];
 return {mode:0,floors,bays,material}
}
export function normalize(input={}){
 const p={...defaults};
 for(const [k,lo,hi] of [['seed',1,9999],['district',0,2],['terrain',0,3],['relief',15,155],['clearance',0,2],['lot',0,lotCount-1]])
   p[k]=quant(input[k],lo,hi,p[k]);
 p.contract=Number(+input.contract===1&&+input.fleet===1&&+input.haul===1&&p.clearance===1&&+input.perimeter!==1);
 p.look=['harbor','late','survey','dappled'].includes(input.look)?input.look:'dappled';
 p.bloom=quant(input.bloom,0,80,28);
 p.haul=Number(+input.haul===1&&p.clearance===1);if(p.haul){p.lot=1;p.fleet=Number(+input.fleet===1);if(p.fleet)p.threshold=quant(input.threshold,55,160,86);p.moisture=quant(input.moisture,0,100,36)}
 if(p.fleet){
   normalizeConditions(p,input);
   p.scan=input.scan==='ideal'?'ideal':'field';
   p.detector=input.detector==='baseline'?'baseline':'adaptive';
   p.launch=input.launch==='yard'?'yard':'field';
   p.southworks=['auto','clear','block','closed'].includes(input.southworks)?input.southworks:'auto';
   p.perimeter=Number(+input.perimeter===1);
   p.cleanup=Number(p.perimeter&&+input.cleanup===1);
   p.stopOffset=2*quant(+input.stopOffset/2,-1,1,0);
   p.startRoad=['east','north','west','south'].includes(input.startRoad)?input.startRoad:'east';
   if(p.perimeter){
      for(const [key,fallback] of [['destA','north'],['destB','south'],['closure','none']])
        p[key]=['north','south','east','west'].includes(input[key])?input[key]:fallback
   }
   p.driver=input.driver==='reference'?'reference':'learned';
 }
 if(p.clearance===1&&p.lot>2)p.lot=1;
 if(p.clearance===2){p.terrain=0;p.relief=100}
 if(p.clearance===1)p.terrain=p.contract&&input.terrain!=null?quant(input.terrain,0,3,3):3;
 for(let i=0;i<3;i++){
   const base=generated(p.seed,i);
   for(const [k,lo,hi] of [['floors',1,3],['bays',2,3],['mode',0,p.clearance?1:2],['material',0,2]]){
     const val=i===p.lot?input[k]??input[k+i]:input[k+i];
     p[k+i]=quant(val,lo,hi,base[k]);
     if(i===p.lot)p[k]=p[k+i];
   }
 }
 if(p.lot>=3){for(const k of attrs)p[k]=districtLots(p)[p.lot-3][k];p.mode=quant(input.mode,0,1,0)}
 return p
}
export function parcel(p,i){
 const q=normalize(p);
 if(i>2){q.clearance=q.clearance===1?0:q.clearance;const part=districtLots(q)[i-3];for(const k of attrs)q[k]=part[k]}else for(const k of attrs)q[k]=q[k+i];
 q.lot=i;return q
}
export function reroll(p,seed){
 const {district,terrain,relief,clearance,haul,lot,moisture,fleet,threshold,weather,front,roadworks,policy,southworks,driver,perimeter,cleanup,contract,startRoad,stopOffset,destA,destB,closure,scan,detector,launch,look,bloom}=p;
 return normalize({seed,district,terrain,relief,clearance,haul,lot,moisture,fleet,threshold,weather,front,roadworks,policy,southworks,driver,perimeter,cleanup,contract,startRoad,stopOffset,destA,destB,closure,scan,detector,launch,look,bloom})
}
export function world(site,x,y,z=0){
 const c=Math.cos(site.yaw),s=Math.sin(site.yaw);
 return [site.x+c*x-s*y,site.y+s*x+c*y,(site.z||0)+z]
}
const pose=(x,y,yaw=0)=>({x,y,yaw,z:0});
export function layout(input,{central=false}={}){
 const p=normalize(input);
 const lots=[0,1,2].map(i=>{
   const {mode,floors,bays,material}=parcel(p,i),seed=1+(p.seed-1+[3271,0,6151][i])%9999;
   const x=(i-1)*8.2,deck=mode===2;
   // Recess the drop rig in its own north/south bay. An adjacent crane has
   // room to stage on its southern apron even with a three-bay deck.
   const y=deck?10.1:((i>0&&p.mode0===2)||(i>1&&p.mode1===2))?7.4:9.4;
   const site=deck?pose(x,y-9.48,Math.PI/2):pose(x-9.48,y-3.3);
   const facade=pose(x,y,site.yaw);
   const wall={...facade,y:y+(deck?0:1.83),hy:deck?2.52:2.18,hx:bays*1.18+.27,destructible:true};
   const pad={...site,hx:3.35,hy:2.02};
   return {i,seed,mode,floors,bays,material,city:true,site,wall,pad,facade,height:floors*(deck?2.2:3.12),name:deck?'Floor decks':['Foundry','Walk-up','Warehouse'][i]}
 });
 const reserved=lots.flatMap(l=>[l.pad,l.wall]);
 if(!central||p.lot>=3)lots.push(...districtLots(p));
 const {wall,facade,pad}=lots[p.lot],hasDeck=lots.some(l=>l.mode===2),site={...pad};
 if(p.lot>=3)lots[p.lot].mode=p.mode;
 const excY=hasDeck?-10.1:-7.3,dozY=hasDeck?-5.5:-1.1;
 let excavator=pose(-6.2,excY),dozer=pose(-7,dozY);
 if(p.clearance===2)dozer=pose(-10.6,-.22);
 if(p.clearance===1){excavator=pose(facade.x+2.39,1,Math.PI/2);dozer=pose(facade.x-(p.contract?2.86:1.86),p.contract?-1.25:1.6,Math.PI/2)}
 const target=[-2.7,dozY+.9,2.25],obstacles=[site,...lots.slice(0,3).map(l=>l.wall)];
 return {...p,city:true,lots,site,wall,facade,excavator,dozer,target,obstacles,reserved,hasDeck}
}
export function clearance(box,x,y){
 const dx=x-box.x,dy=y-box.y,c=Math.cos(box.yaw),s=Math.sin(box.yaw);
 return Math.hypot(Math.max(0,Math.abs(dx*c+dy*s)-box.hx),Math.max(0,Math.abs(dy*c-dx*s)-box.hy))
}
// Chapter changes and retries use an identical undeformed pad. Keep only
// the last initial surface, keyed by every input to the height function.
// Never expose the cached array to editing or the live soil solver.
let originalPad=null,padKey='';
export function ground(input){
 const p=layout(input,{central:true}),seed=p.seed;
 const signature=JSON.stringify([seed,p.terrain,p.relief,p.hasDeck,p.haul,p.contract,
   p.clearance,p.reserved,p.excavator,p.dozer]);
 if(originalPad&&padKey===signature)return originalPad.slice();
 const a=new Float32Array(40401);
 let key=seed;function rnd(){key=(Math.imul(key,1664525)+1013904223)>>>0;return key/4294967296}
 const kx=rnd()*24,ky=rnd()*24,w=rnd()*1.5+1.35,reach=rnd()*1.6+1.0;
 const heaps=Array.from({length:11},()=>[rnd()*13-2,rnd()*23-11,rnd()*2.4+1.8,rnd()*.83+.34]);
 const hump=(x,y,r)=>{let d=(x*x+y*y)/(r*r);return d>=1?0:.5+.5*Math.cos(Math.PI*Math.sqrt(d))};
 const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
 // Outside this conservative box the clearance multiplier is exactly one.
 const pads=p.reserved.map(b=>{
   const c=Math.abs(Math.cos(b.yaw)),s=Math.abs(Math.sin(b.yaw));
   return {b,rx:c*b.hx+s*b.hy+1.79,ry:s*b.hx+c*b.hy+1.79}
 });
 const c=1,s=0;
 for(let j=0;j<201;j++)for(let i=0;i<201;i++){
   let u=(i-100)*.14,v=(j-100)*.14,x=c*u+s*v,y=c*v-s*u+(p.hasDeck?3.65:0);
   if(p.terrain===3){if(p.haul)a[j*201+i]=fillYard(x,y,seed);continue}
   const drift=.6*Math.sin(x*.91+kx)*Math.cos(y*.73+ky)+.25*Math.sin(x*1.65+y*.82+ky)+.15*Math.cos(x*.43-y*1.34+kx);
   const r0=hump(x-.18,(y+7.38)*1.10,3.52),r1=hump(x-.8,(y+1.18)*1.1,3.52);
   let z=0;
   if(p.terrain===0){
     z=1.36*(r0+r1)+.15*hump(x-.62,y+6.11,2)+.18*hump(x+.23,y+9.11,2.15);
     z+=.095*drift*(r0+r1)+.04*drift+.87*hump(x-7-kx*.1,y+6-ky*.14,3.95);
     z+=.64*hump(x+9.5,y+11.5,2.6);
   }else if(p.terrain===1){
     const d=Math.hypot((x-5)/1.11,y+4+drift*.57);
     z=1.08*r0+1.13*r1-.78*(1-ease((d-2.2)/1.65))-.64*(1-ease((d-3.8)/1.7))+.72*hump(d-6.6,0,2.1)*ease((x-1)/3)+.065*drift;
   }else{
     z=.44*Math.sin(x/w+kx)*Math.cos(y/3.1+ky)+.16*drift+.55*r0+.57*r1;
     for(const [xx,yy,r,h] of heaps)z+=h*hump(x-xx,(y-yy)*.88,r);
     z-=.43*hump(x+5,y+3,reach+3.25)
   }
   let mask=ease((13.92-Math.max(Math.abs(x),Math.abs(v)))/1.56);
   for(const {b,rx,ry} of pads)if(Math.abs(u-b.x)<=rx&&Math.abs(v-b.y)<=ry)
     mask*=ease((clearance(b,u,v)-.33)/1.45);
   mask*=ease((Math.hypot(u-p.excavator.x,v-p.excavator.y)-2.15)/1.37)*ease((Math.hypot(u-p.dozer.x,v-p.dozer.y)-2.3)/1.45);
   if(p.contract)mask*=ease((Math.abs(x-7.35)-2.35)/1.1);
   if(p.clearance===2)mask*=clamp(-4.65-y,0,1);
   a[j*201+i]=clamp(z*p.relief*.01*mask,-1.85,2.55)
 }
 originalPad=a.slice();padKey=signature;
 return a
}
import {createBlock} from './block.js';
import {createMobility} from './mobility.js';
const approach=[1,2,0,10,9,8,7,15,14,13,12,11,6,5,4,3];
// Position commands only. The same load-limited hydraulics move the arm in manual play.
const loaderKeys=[
 [0,42,-36,-57,0],[2,27,-76,-38,0],[3.1,21,-81,-50,0],[4.25,21,-88,-72,0],
 [5.2,27,-95,-94,0],[6.5,39,-101,-107,0],[8.75,41,-101,-107,-57],
 [9.35,41,-96,-94,-57],[11.25,39,-88,9,-57],[11.85,39,-88,9,-57],
 [12.8,39,-87,-39,-57],[15,42,-96,-57,0],[16,42,-96,-57,0]
];
// A late display frame may contain up to twelve soil ticks. Do not feed
// their entire tip displacement into the first four-tick contact solve.
function toolMotion(machine){
 const p={tip:[...machine.tip],forward:[...machine.forward],up:[...machine.up],q:[...machine.q],tilt:machine.tilt,bucketKg:machine.bucketKg};
 const q={tip:[],forward:[],up:[],q:[]};
 return u=>{
   for(const k of ['tip','forward','up','q'])for(let i=0;i<3;i++)q[k][i]=p[k][i]*(1-u)+machine[k][i]*u;
   q.tilt=p.tilt*(1-u)+machine.tilt*u;q.bucketKg=p.bucketKg*(1-u)+machine.bucketKg*u;return q
 }
}
function loadCycle(time,e,haul){
 const t=time%16;
 let i=1;while(t>loaderKeys[i][0])i++;
 const p=i===1&&time>=16?[0,42,-96,-57,0]:loaderKeys[i-1],q=loaderKeys[i],u=(t-p[0])/(q[0]-p[0]);
 // Lift over both side rails during swing and recovery. Keep the absolute
 // bucket pitch by counter-rotating the stick as the boom rises.
 const extra=haul?9.5*clamp((t-6.5)/1.76,0,1)*clamp((15.4-t)/2.16,0,1):0;
 const goal=i=>(p[i]+(q[i]-p[i])*u+(i===1?extra:i===2?-extra:0))*Math.PI/180;
 const axis=(k,rate)=>clamp((5.8*(goal(k+1)-e.q[k])-.38*e.dq[k])/rate,-.97,.97);
 return {boom:axis(0,.46),stick:axis(1,.68),curl:axis(2,1.03),slew:clamp(2.45*(goal(4)-e.slew)-.24*e.slewRate,-1,1)}
}

function transport(s,returning,lot){
 const clip=x=>clamp(x,-1,1);
 const pitch=(returning?43:60)*Math.PI/180;
 const cable=returning?(lot.mode===2?Math.max(1.1,8.70-2.2*lot.floors):7.05):3.30;
 return {winch:clip(1.7*(s.cable-cable)),luff:clip(6*(pitch-s.angle)),slew:clip(-2.1*Math.atan2(Math.sin(s.slew),Math.cos(s.slew))-.45*s.slewRate)}
}
// Keep the cached art immutable when placing temporary barricades on the soil.
function installFixtures(p,earth){
 const {fixtures}=buildYard(p);
 return createFurniture(fixtures.filter(f=>f.z!==0||!p.hasDeck).map(f=>{
   if(f.z!==0)return f;
   const z=earth.surface(f.x,f.y);
   return {...f,z,ground:z,parts:f.parts.map(part=>{
     const vertices=part.vertices.slice();
     for(let i=2;i<vertices.length;i+=10)vertices[i]+=z;
     return {...part,vertices}
   })}
 }))
}
export function createYard(earth,cranes,rig){
 const block=createBlock(cranes,rig),drive=createMobility();
 const cargo=block.cargo,truck=cargo.truck;
 const fleet=createDispatch(cargo);
 const yard={fleet,truck2:cargo.truck2,grader:fleet.grader,log:makeLog(),earth,truck,cargo,cranes,crane:rig,drive,block,rubble:block.rubble,plan:null,active:2,crew:false,clock:0,worked:0,toolHits:0,runTime:0,stageTicks:0,opened:0,
  travel:false,settle:0,furniture:null,
  get stats(){return block.stats},
  select(i){if(i===3&&!truck.enabled)i=2;this.active=i;if(i<2)earth.select(machines[i]);return this.current()},
  current(){return this.active===3?truck:this.active===2?rig.state:earth[machines[this.active]]},
  barriers(force=false){
   const p=this.plan,mask=cranes.slice(0,3).reduce((v,c,i)=>v|(c.state.broken>=c.state.count*.19?1<<i:0),0);
   if(mask!==this.opened||force){
     this.opened=mask;
     p.obstacles[0]=p.site;
     const fixed=p.obstacles.filter((b,i)=>!i||!(mask&(1<<(i-1))));
     if(truck.enabled)fixed.push(bunker,belt,{x:truck.x+1.485*Math.cos(truck.yaw),y:truck.y+1.485*Math.sin(truck.yaw),hx:3.815,hy:1.25,yaw:truck.yaw});
     if(this.fleet.enabled)fixed.push(...this.fleet.barriers());
     earth.obstacles(fixed)
   }
  },
  blocked(b){
   return [earth.excavator,earth.dozer].some(m=>clearance(b,m.x,m.y)<2.35);
  },
  stage(i){
   const p=this.plan,l=p.lots[i];
   if(!l||this.blocked(l.pad))return false;
   const old=p.lot;
   p.lot=i;
   if(!drive.target(p,earth)){p.lot=old;drive.target(p,earth);return false}
   for(const k of attrs)p[k]=l[k];
   p.wall=l.wall;p.facade=l.facade;
   this.travel=!drive.atTarget;this.settle=0;this.stageTicks=0;
   if(this.travel)rig.setMode(0);else rig.setMode(l.mode);
   return true
  },
  cancelRoute(){
    this.travel=false;this.settle=0;drive.navigating=false;rig.setMode(this.plan.mode)
  },
  structure(next){
   const p=layout(next),old=this.plan;
   if(p.lots.some((l,i)=>{const o=old.lots[i];return l.site.x!==o.site.x||l.site.y!==o.site.y||l.site.yaw!==o.site.yaw||l.seed!==o.seed||(i!==p.lot&&!o.street&&attrs.some(k=>l[k]!==o[k]))}))throw Error('Generate a fresh block to apply these changes');
   if(this.blocked(p.wall)||clearance(p.wall,old.site.x,old.site.y)<1.62)throw Error('Move the machines clear of the foundation');
   p.site=old.site;this.plan=p;this.vehicles22.install(p,false);block.rebuild(p,earth);earth.loads(block.stats.excavatorN,block.stats.dozerN,block.rubble.stats.bucketKg);this.barriers(true);
   this.crew=false;this.stageTicks=0;this.stage(p.lot)
  },
  generate(next,heights,boundary){
    const p=this.plan=layout(next);
    earth.resetShared({...p,heights:heights||ground(p)});
    drive.reset(p,earth);
    block.reset(p,earth);
    if(boundary)return boundary().then(()=>this.finishSite(p));
    this.finishSite(p)
  },
  finishSite(p){
    truck.surface=earth.heights;truck.road=(!p.perimeter||truck.enabled)?createHaulRoad(p,{heights:earth.heights,wetness:(p.moisture??36)/100,fines:!p.perimeter,earthOnly:!truck.enabled}):null;
    fleet.reset(p,truck.road);
    if(!p.perimeter)truck.road?.fines?.attach(truck,cargo.truck2);
    if(p.perimeter){
      const n=fleet.nav=createPerimeter17(truck,cargo.truck2,p.driver);
      fleet.grader.y=-10;fleet.grader.z=-.02;fleet.grader.wheelZ.fill(.56);
      if(n.routes.A.goal!==p.destA)n.setGoal('A',p.destA);
      if(n.routes.B.goal!==p.destB)n.setGoal('B',p.destB);
      if(p.closure!=='none'&&!n.setClosure(p.closure))p.closure=n.closure;
      fleet.active='P';fleet.minGap=1000;
    }
    if(fleet.enabled){
      fleet.nav.setDetection(p.detector);
      for(const t of [truck,cargo.truck2])t.setDynamics18({accelerationProfile:p.launch})
    }
    if(fleet.enabled)fleet.policy=createFleetPolicy({mode:p.policy,moisture:p.moisture,thresholdMM:fleet.threshold});
    this.vehicles22.install(p);earth.loads(0,0);this.opened=-1;this.barriers();this.crew=false;
    this.travel=false;this.settle=0;
    this.log.reset();this.cycle=null;this.clock=0;this.worked=0;this.runTime=0;this.stageTicks=0;this.toolHits=0;this.select(this.active);
    this.furniture=installFixtures(p,earth);
    this.weather=p.fleet?weather16(this,p):null;
    this.runoff=p.fleet?runoff16(this):null;
    if(this.runoff)truck.road.runoff=this.runoff;
    this.field23=p.cleanup?createField23(this):null;this.order24=null;this.queue25=null;
  },
  async tick(n,cmd={},all=this.crew){
    const p=this.plan,job=this.order24;
    if(job)all=false;
    if(this.field23){
      if(all&&!this.field23.done&&!this.field23.fault){
        this.weather?.step(n/240);earth.climate37?.(this.weather);this.field23.step(n/240);this.clock+=n;this.runTime+=n/240;
        fleet.time=this.runTime;this.log.tick(this);this.runoff?.advance(this.clock)
      }
      return {excavator:{},dozer:{},crane:{}}
    }
    this.weather?.step(n/240);earth.climate37?.(this.weather);
    const keys={excavator:{holdCycle:true},dozer:{holdCycle:true},crane:{}};
    if(all&&!p.perimeter){
      if(this.stageTicks>=1920&&p.clearance===0&&!this.travel){
        let j=approach.indexOf(p.lot);
        for(let k=1;k<approach.length;k++)if(this.stage(approach[(j+k)%approach.length]))break;
        this.stageTicks=0
      }
      if(!this.travel)this.stageTicks+=n;
      keys.excavator={auto:true};keys.crane={auto:true};if(this.runTime>=3.75)keys.dozer={auto:true};this.runTime+=n/240
    }else if(!p.perimeter&&!cmd.manual)keys[machines[this.active]]=cmd;
    if(this.plan.clearance===2){
      if(all){keys.excavator=this.runTime<=17?{auto:true}:{holdCycle:true};keys.dozer=this.runTime>17&&this.runTime<=27?{auto:true}:{holdCycle:true}}
      if(keys.dozer.auto){
        const d=earth.dozer;
        keys.dozer={throttle:.82,lift:clamp(-11*d.tip[2]-.7*d.bladeSpeed,-1,1),tilt:clamp(-12*(d.roll+d.tilt)-.7*d.tiltRate,-1,1)}
      }
    }
    if(p.perimeter){this.runTime+=all?n/240:0}
    else if(all&&p.clearance===1&&p.haul)crewCycle(this,keys,n);
    else if(all&&this.plan.clearance===1){
      keys.excavator={holdCycle:true};
      keys.dozer=this.runTime>5.4&&this.runTime<10.1?{throttle:1}:{holdCycle:true};
      if(this.runTime>11.5&&this.runTime<13.1)keys.excavator={stick:1};
      if(this.runTime>13.45)keys.excavator=loadCycle(this.runTime-13.45,earth.excavator,0);
      
      if(this.runTime>10.4&&this.runTime<13.5)keys.dozer={throttle:-.86,lift:.12};
      if(this.runTime>=13.5&&this.runTime<22.5){
        const d=earth.dozer;
        keys.dozer={throttle:this.runTime>15.2?.97:0,lift:clamp(6*(.038-d.tip[2])-.7*d.bladeSpeed,-1,1)}
      }
    }
    // Retire the demolition swing after the second strike. Keep the
    // ball above the tracked workface through every subsequent load.
    if(all&&p.clearance===1&&!p.perimeter&&this.runTime>=8.72){
      const s=rig.state;
      keys.crane={winch:clamp(2.4*(s.cable-3.10),-1,1),luff:clamp(4.5*(.90757-s.angle),-1,1),
        slew:clamp(-1.35*s.slew-.41*s.slewRate,-.45,.45)}
    }
    if(job)job.command(keys,cmd,n/240);
    const shovel=n>4&&toolMotion(earth.excavator),blade=n>4&&toolMotion(earth.dozer);
    if(!all&&!p.perimeter)this.vehicles22.protect(keys,job?.pilotIndex??this.active,n/240);
    if(job)job.sample(keys,cmd);
    await earth.step(n,keys);
    const contacts=this.vehicles22;contacts.update();
    // Keep the last completed step visible to rendering while GPU soil is in flight.
    block.rubble.events.length=0;
    const e=earth.excavator,d=earth.dozer;
    const control=keys.crane;
    if(this.travel&&(control.travel||control.steer||control.brake||control.luff||control.winch||control.slew||control.trigger))this.cancelRoute();
    const x=p.site.x,y=p.site.y,yaw=p.site.yaw;
    for(let left=n;left>0;left-=4){
      const count=Math.min(left,4);
      drive.step(count,{...control,navigate:this.travel},p,earth,rig,cranes);
      contacts.refresh(2);
      let op=control;
      if(this.travel){
        const near=drive.atTarget||drive.remaining<2.6&&!drive.stuck;
        op=transport(rig.state,near,p.lots[p.lot]);
        if(drive.pilot22)op=drive.pilot22(op,p,rig.state);
        this.settle=drive.atTarget?this.settle+count:0;
        if(this.settle>=540){this.cancelRoute();this.stageTicks=0}
      }
      const t=(n-left+count)/n;
      if(p.perimeter){
        if(all){
          fleet.time=(this.clock+n-left)/240;
          fleet.nav.step(count/240,fleet.time);
          cargo.advance(count/240,{},false,earth,p);
          const a=truck,b=cargo.truck2;
          fleet.minGap=Math.min(fleet.minGap,Math.hypot(a.x-b.x,a.y-b.y));
        }
      }else{
        if(fleet.enabled)fleet.step(count/240,this,all);
        if(job)job.traffic();
        if(fleet.enabled)contacts.refresh(5);
        if(truck.enabled)cargo.advance(count/240,job?job.truckCommand:(this.active===3||cmd.manual)&&!all?cmd:{},all,earth,p)
      }
      block.step(count,op,p,left>4?{excavator:shovel(t),dozer:blade(t),heights:earth.heights}:earth);
      this.furniture.step(this,count/240);
    }
    const fines19=!p.perimeter&&truck.road?.fines;
    if(fines19)fines19.step(n/240,earth.excavator,earth.dozer,block.rubble.events,{x:p.site.x,y:p.site.y,yaw:p.site.yaw,leftDistance:rig.state.trackLeft||0,rightDistance:rig.state.trackRight||0});
    earth.loads(block.stats.excavatorN+(fines19?.stats?.bucketN||0),block.stats.dozerN+(fines19?.stats?.bladeN||0),block.rubble.stats.bucketKg);
    this.barriers(truck.enabled||x!==p.site.x||y!==p.site.y||yaw!==p.site.yaw);
    this.clock+=n;this.runoff?.advance(this.clock);if(truck.enabled)this.log.tick(this);if(fleet.enabled&&!p.perimeter)fleet.observe(this);this.worked=Math.max(this.worked,e.placedKg);this.toolHits=block.stats.toolHits;if(job){job.observe(n/240);this.queue25?.afterTick()}
    return keys
  }
 };
 yard.vehicles22=vehicleContacts22(yard);
 return yard
}
