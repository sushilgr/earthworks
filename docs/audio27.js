import {load27} from './audio27-bank.js';
export const clamp27=(x,l=0,h=1)=>Number.isFinite(x)?Math.min(h,Math.max(l,x)):l;
const abs=Math.abs;
let shared,screenDelay=0;
// Match the short frame queue only while a guided camera owns the screen.
// The live machine and the Lab use the original direct audio path.
export function tourAudioDelay40(value){
 screenDelay=Math.min(.14,Math.max(0,value));
 if(shared?.sync){
   const {sync,ctx}=shared;
   // Crossfade instead of sweeping pitch when giving control to the player.
   for(const [node,v] of [[sync.direct,screenDelay?0:1],[sync.queued,screenDelay?1:0]]){
     node.gain.cancelScheduledValues(ctx.currentTime);
     node.gain.setTargetAtTime(v,ctx.currentTime,.006)
   }
 }
}
// Crane, crawlers and truck feed ONE output and limiter. Independent contexts
// previously mixed downstream of their individual peak limits.
function createMix(){
 const AC=globalThis.AudioContext||globalThis.webkitAudioContext;
 if(!AC)throw Error('Web Audio unavailable');
 const ctx=new AC({latencyHint:'interactive'});
 const bus=ctx.createGain(),send=ctx.createGain(),limit=ctx.createDynamicsCompressor();
 const color=ctx.createBiquadFilter(),clip=ctx.createWaveShaper(),curve=new Float32Array(2049);
 color.type='highpass';color.frequency.value=31;color.Q.value=.7;
 limit.threshold.value=-11;limit.knee.value=8;limit.ratio.value=8;
 limit.attack.value=.003;limit.release.value=.19;
 for(let i=0;i<curve.length;i++)curve[i]=.83*Math.tanh((i/1024-1)*1.43);
 clip.curve=curve;
 bus.connect(color);color.connect(limit);limit.connect(clip);
 let sync=null;
 if(screenDelay){
   const delay=ctx.createDelay(.2),direct=ctx.createGain(),queued=ctx.createGain();
   delay.delayTime.value=screenDelay;direct.gain.value=0;queued.gain.value=1;
   clip.connect(delay);delay.connect(queued);queued.connect(ctx.destination);
   clip.connect(direct);direct.connect(ctx.destination);sync={direct,queued}
 }else clip.connect(ctx.destination);
 // Damped wall returns on discrete hits only. No feedback and no tail on
 // ambient beds, so the quiet intervals between working strokes stay quiet.
 for(const [time,gain,side] of [[.078,.107,-.52],[.143,.071,.59]]){
   const delay=ctx.createDelay(.25),g=ctx.createGain(),lp=ctx.createBiquadFilter();
   delay.delayTime.value=time;g.gain.value=gain;lp.type='lowpass';lp.frequency.value=1480;lp.Q.value=.49;
   send.connect(delay);delay.connect(lp);lp.connect(g);
   if(ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=side;g.connect(p);p.connect(bus)}else g.connect(bus)
 }
 const mix={ctx,bus,send,sync,voices:new Set(),clients:new Set(),ready:load27(ctx)};
 return mix
}
export function channel27(names){
 const loops={},shots=new Set(),client={};
 let mix,ctx,bank,output,send,enabled=false,live=false,version=0;
 function start(){
   output=ctx.createGain();output.gain.value=0;output.connect(mix.bus);
   send=ctx.createGain();send.gain.value=0;send.connect(mix.send);
   const t=ctx.currentTime+.002;
   for(const key of names){
     const src=ctx.createBufferSource(),g=ctx.createGain();
     src.buffer=bank[key];src.loop=true;g.gain.value=0;
     src.connect(g);g.connect(output);src.start(t);
     loops[key]={level:g.gain,pitch:src.playbackRate,gain:0,ratio:1}
   }
 }
 function gate(v,tc){
   const t=ctx.currentTime;
   for(const g of [output.gain,send.gain]){
     if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(t);
     else g.cancelScheduledValues(t);
     g.setTargetAtTime(v,t,tc)
   }
 }
 function reset(){
   live=false;if(!output)return;
   const now=ctx.currentTime;
   gate(0,.012);
   for(const src of shots){
     const gain=src.envelope;
     // Fade individual clips as well as the group. A fast reset and restart
     // mustn't bring a previous impact or a delayed echo back to full scale.
     gain.setTargetAtTime(0,now,.007);
     src.stop(now+.052)
   }
   for(const key of names){
     const v=loops[key];
     v.level.setTargetAtTime(0,now,.026);v.gain=0
   }
 }
 async function enable(on){
   const id=++version;enabled=false;
   if(!on){
     if(!mix)return false;
     reset();mix.clients.delete(client);
     await new Promise(resolve=>setTimeout(resolve,90));
     if(id===version&&!mix.clients.size&&ctx.state==='running')await ctx.suspend();
     return false
   }
   mix=shared??=createMix();ctx=mix.ctx;mix.clients.add(client);
   try{
     const [pcm]=await Promise.all([mix.ready,ctx.resume()]);
     if(id!==version)return false;
     bank=pcm;if(!output)start();
     enabled=true;return true
   }catch(err){
     mix.clients.delete(client);
     if(!mix.clients.size){shared=null;ctx.close?.()}
     throw err
   }
 }
 function tick(){
   if(!enabled||ctx.state!=='running')return false;
   if(!live){live=true;gate(.9,.038)}
   return true
 }
 function tune(key,gain,ratio=1,tau=.07){
   const v=loops[key],now=ctx.currentTime;
   gain=clamp27(gain,0,.47);ratio=clamp27(ratio,.35,3.2);
   // Bound the change rate, especially while machines are parked.
   if(abs(v.gain-gain)>.00045||gain===0&&v.gain!==0){
     v.level.setTargetAtTime(gain,now,tau);v.gain=gain
   }
   if(abs(v.ratio-ratio)>.0025){
     v.pitch.setTargetAtTime(ratio,now,tau*1.14);v.ratio=ratio
   }
 }
 function play(key,level,rate,pan=0,delay=0,reverb=true){
   const cap=key==='impact'?22:key==='break'||key==='steel'?21:18;
   if(!live||!(level>.0025)||mix.voices.size>=cap)return;
   const src=ctx.createBufferSource(),amp=ctx.createGain();
   src.buffer=bank[key];src.playbackRate.value=clamp27(rate,.39,2.6);
   amp.gain.value=clamp27(level,0,.93);src.envelope=amp.gain;src.connect(amp);
   let tail=amp;
   if(ctx.createStereoPanner){
     tail=ctx.createStereoPanner();tail.pan.value=clamp27(pan,-.85,.85);amp.connect(tail)
   }
   tail.connect(output);if(reverb)tail.connect(send);
   shots.add(src);mix.voices.add(src);
   src.onended=()=>{
     shots.delete(src);mix.voices.delete(src);src.disconnect();amp.disconnect();if(tail!==amp)tail.disconnect()
   };
   src.start(ctx.currentTime+delay)
 }
 return {enable,tick,reset,tune,play,get now(){return ctx?.currentTime||0},get live(){return live}}
}
