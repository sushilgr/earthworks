// Weather is driven by simulation time. Pausing freezes fronts, deposition,
// drainage, rain streaks and spray. Infiltration never edits the mass ledger.
const cap=x=>Math.max(0,Math.min(1,x));
export const profiles={
 sun:  {name:'Low sun',     sky:.12,rain:0,  fog:.07,soil:.18,wind:1.1},
 coast:{name:'Harbor mist', sky:.68,rain:.03,fog:.91,soil:.54,wind:1.9},
 rain: {name:'Showers',     sky:.78,rain:.66,fog:.32,soil:.76,wind:3.7},
 squall:{name:'Squall',     sky:.97,rain:1,  fog:.64,soil:.94,wind:6.5},
 break:{name:'Clearing',    sky:.34,rain:0,  fog:.24,soil:.69,wind:2.3}
};
const keys=Object.keys(profiles);
function random(seed){let z=seed|0;return ()=>{z^=z<<13;z^=z>>>17;z^=z<<5;return (z>>>0)/4294967296}}
export function forecast(seed){
 const rnd=random(seed), states=[];
 let elapsed=0, last=-1;
 for(let i=0;i<40;i++){
   let k=i===0?(seed%5):Math.floor(rnd()*4);
   if(i&&k>=last)k++;
   const key=keys[k];last=k;
   states.push({at:elapsed,key,windRad:+(rnd()*Math.PI*2).toFixed(4)});
   elapsed+=Math.round(28+rnd()*21);
 }
 return states
}
export function normalizeConditions(p,input){
 const allowed=(v,list,f)=>list.includes(v)?v:f;
 p.roadworks=allowed(input.roadworks,['auto','block','closed','clear'],'auto');
 p.policy=allowed(input.policy,['fixed','learned'],'learned');
 p.weather=allowed(input.weather,['fronts','custom',...keys],input.moisture!=null?'custom':'fronts');
 p.front=Math.round(Math.max(1,Math.min(999999,+input.front||p.seed||1729)));
 if(input.moisture==null)p.moisture=Math.round(100*(profiles[p.weather]||profiles[forecast(p.front)[0].key]).soil);
}
export function weather16(yard,p){
 const program=forecast(p.front||p.seed), events=[];
 let ix=0,start=0,base,desired,angle=0;
 const w={mode:p.weather,seed:p.front,events,wet:p.moisture/100,at:0,
   state(){return {name:this.name,mode:this.mode,front:this.seed,wet:+this.wet.toFixed(4),rain:+this.rain.toFixed(4),cloud:+this.sky.toFixed(4),fog:+this.fog.toFixed(4),wind_ms:[+this.wx.toFixed(3),+this.wy.toFixed(3)],next_s:this.next}},
   choose(mode,seed=this.seed){
     if(!profiles[mode]&&!['fronts','custom'].includes(mode))return;
     p.weather=this.mode=mode;p.front=this.seed=seed;
     program.splice(0,program.length,...forecast(seed));ix=0;start=yard.clock/240;
     select(true);write()
   },
   step(dt){
    const t=yard.clock/240-start;
    if(this.mode==='fronts'&&ix+1<program.length&&t>=program[ix+1].at){ix++;select(false)}
    const u=cap((t-program[ix].at)/8),s=u*u*(3-2*u);
    for(const k of ['sky','rain','fog','wx','wy'])this[k]=base[k]+(desired[k]-base[k])*s;
    // Saturated shoulders shed water quickly. Drying takes longer than filling.
    if(this.mode!=='custom'){
      const target=desired.soil;
      this.wet=cap(target+(this.wet-target)*Math.exp(-dt/(target>this.wet?18:69)))
    }
    write()
   }
 };
 function select(instant){
   const f=program[ix],key=w.mode==='fronts'?f.key:w.mode==='custom'?'sun':w.mode;
   const m=profiles[key];angle=f.windRad;
   desired={...m,wx:m.wind*Math.cos(angle),wy:m.wind*Math.sin(angle)};
   w.name=m.name;w.key=key;
   w.next=w.mode==='fronts'&&program[ix+1]?start+program[ix+1].at:null;
   if(instant)for(const k of ['sky','rain','fog','wx','wy'])w[k]=desired[k];
   base={sky:w.sky,rain:w.rain,fog:w.fog,wx:w.wx,wy:w.wy};
   events.push({tick:yard.clock,mode:w.mode,seed:w.seed,key,initialWet:w.wet})
 }
 function write(){
   const road=yard.truck.road;
   road.setWetness(w.wet);
   yard.truck.wetness16=yard.truck2.wetness16=cap(.82*w.wet+.18*w.rain);
   const current=Math.round(100*w.wet);
   if(current!==w.lastMoisture){yard.fleet.policy.setMoisture?.(current);w.lastMoisture=current}
 }
 select(true);write();return w
}
