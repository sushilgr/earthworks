// Original, deterministic Foley for Earthworks. The module worker builds
// these short clips once on opt-in. No per-sample JS on the render thread.
export const rate27=24000;
const fs=rate27,TAU=2*Math.PI,sin=Math.sin,exp=Math.exp,cos=Math.cos;
export function random27(seed){
 return ()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296}
}
export function synth27(){
 const rnd=random27(272731),rand=()=>2*rnd()-1,bank={};
 function bake(key,seconds,loop,paint,channels=1){
   const n=Math.round(fs*seconds),overlap=loop?Math.min(Math.round(fs*.105),n>>2):0;
   let peak=1e-6;
   const samples=bank[key]=[];
   for(let ch=0;ch<channels;ch++){
     const tmp=new Float32Array(n+overlap);
     paint(tmp,ch);
     // The next sample after n-1 is tmp[n]. Fade from that continuation
     // back to the original head. Raised cosines keep the derivative smooth.
     for(let i=0;i<overlap;i++){
       const a=.5-.5*cos(Math.PI*i/overlap);
       tmp[i]=tmp[n+i]*(1-a)+tmp[i]*a
     }
     const buf=tmp.slice(0,n);samples.push(buf);
     let dc=0;
     if(loop){for(const s of buf)dc+=s;dc/=n}
     for(let i=0;i<n;i++){
       const fade=loop?1:Math.min(1,i/23,(n-1-i)/460);
       buf[i]=(buf[i]-dc)*fade;
       peak=Math.max(peak,Math.abs(buf[i]))
     }
   }
   for(const row of samples)for(let i=0;i<n;i++)row[i]/=peak
 }
 function wave(key,seconds,loop,fn){
   bake(key,seconds,loop,a=>{for(let i=0;i<a.length;i++)a[i]=fn(i/fs,i)})
 }
 // Strike modes decay at their own rates. Grain is a short band-limited
 // attack, with a density proportional to the contact force.
 function mode(a,start,hz,damping,amp,bend=0,rough=0,attack=.0015){
   const off=Math.floor(start*fs),len=Math.min(a.length-off,Math.ceil(6.8*fs/damping));
   let low=0;
   for(let i=0;i<len;i++){
     const t=i/fs;
     if(rough)low+=.18*(rand()-low);
     const f=hz*t+bend*(1-exp(-36*t));
     a[i+off]+=amp*Math.min(1,t/attack)*exp(-damping*t)*(sin(TAU*f)+rough*low*exp(-72*t))
   }
 }
 function strike(a,start,f,decay,gain,rough=1){
   mode(a,start,f,decay,gain,.028,rough);
   mode(a,start,f*1.71,decay*1.58,gain*.47,-.045);
   mode(a,start,f*2.74,decay*1.92,gain*.23,.01)
 }
 // Six uneven firings per two revolutions. The exhaust manifold rings
 // between pulses. The higher register carries the injector and valve taps.
 const period=96/38, firing=[1.08,.74,1.13,.87,1.02,.84];
 bake('motor',period,true,a=>{
   for(let i=0;i<105;i++){
     const when=(i+.044*sin(i*TAU/24)+.018*sin(i*TAU/16)+.015*rand())/38;
     const v=firing[i%6]*(1+.072*rand());
     mode(a,Math.max(0,when),46,45,.61*v,.21,.035,.003);
     mode(a,Math.max(0,when+.001),79,43,.59*v,.037,.072,.0017);
     mode(a,when+.003,114.4,64,.48*v,.04,.096);
     mode(a,when+.003,178+9*rand(),94,.27*v,.07,.16);
     mode(a,when+.010,277+11*rand(),157,.12*v,.15,.34);
     mode(a,when+.009,676+63*rand(),211,.115*v,.01,.37);
     // A brief compression knock and a lower, softer pop a few ms later.
     // The exhaust texture is gated by cylinder phase, not held across idle.
     const base=Math.max(0,Math.round(when*fs));
     let raw=0,muffler=0,manifold=0;
     for(let j=0;j<690&&j+base<a.length;j++){
       const t=j/fs;
       raw+=.39*(rand()-raw);muffler+=.21*(raw-muffler);manifold+=.085*(muffler-manifold);
       const knock=.66*exp(-354*t)*(raw-muffler);
       const tail=1.55*exp(-133*t)*(muffler-.6*manifold);
       a[j+base]+=v*Math.min(1,t*1450)*(knock+tail)
     }
   }
   for(let i=0;i<a.length;i++){
     const phase=TAU*i/fs*38;
     a[i]+=.105*sin(phase/2+.42)+.063*sin(phase/3+.8)+.041*sin(phase*1.5)
   }
 });
 // Higher-frequency combustion and a turbo spinning up under torque.
 let p=0,h=0;
 wave('torque',period,true,t=>{
   const q=TAU*38*t+.054*sin(4*TAU*t),pulse=Math.max(0,sin(q+.17))**4;
   p+=.083*(rand()-p);h+=.19*(p-h);
   return (.11+.89*pulse)*(.25*sin(5*q)+.14*sin(7*q+.55)+.07*sin(11*q)+1.84*h)+
     .042*sin(TAU*311*t+.48*sin(q/3))+.023*sin(TAU*696*t+.47*sin(6*t))
 });
 let a=0,b=0;
 wave('oil',2.4,true,t=>{
   const u=TAU*166*t+.22*sin(TAU*2.5*t)+.14*sin(12*t);
   a+=.15*(rand()-a);b+=.09*(a-b);
   return (.32*sin(u)+.19*sin(2*u+.52)+.12*sin(3*u+1.3)+.07*sin(4.96*u))*
       (.72+.19*sin(u/8)+.08*sin(62*t))+.69*b
 });
 bake('winch',2.2,true,a=>{
   for(let j=0;j<30;j++){
     const t=j/12.5;
     mode(a,t,152+2*rand(),23,.34,.025,.37);
     mode(a,t+.016,335+8*rand(),42,.17,.013,.24);
     mode(a,t+.012,694,57,.085,.015,.18);
   }
   for(let i=0;i<a.length;i++)a[i]+=.097*sin(i/fs*TAU*412+.3*sin(i/fs*TAU*12.5))
 });
 bake('treads',2.6,true,a=>{
   for(let j=0;j<22;j++){
     const t=Math.max(0,(j+.032*rand())/7.5);
     mode(a,t,83+6*rand(),24,.83,.12,.54);
     mode(a,t+.023,134+13*rand(),39,.43,.01,.7);
     mode(a,t+.052,354+22*rand(),68,.1,.03,.6)
   }
 });
 bake('shoe',.36,false,a=>{
   strike(a,0,137,37,.9,.79);
   mode(a,.014,537,26,.36,.028,.31);
   mode(a,.027,780,38,.16,.017,.11)
 });
 bake('catch',.375,false,a=>{
   // Ratchet pawl seats, the adjacent link takes up slack, the drum rings.
   mode(a,0,163,34,.7,0,1.06,.0004);
   mode(a,.001,436,49,.36,0,.9,.00042);
   mode(a,.007,891,43,.28,0,.27,.00048);
   mode(a,.021,1748,66,.17,0,.15);
   mode(a,.037,284,31,.38,0,.69,.0005);
   mode(a,.038,1118,30,.24,0,.15);
   mode(a,.067,471,24,.11)
 });
 bake('steel',1.2,false,a=>{
   mode(a,0,74,11,.83,.37,1.1);
   mode(a,.004,158,12,.64,.14,.8);
   mode(a,.006,295,6,.29,.04,.14);
   mode(a,.028,381,10,.17);
   mode(a,.048,652,14,.095)
 });
 bake('impact',1.44,false,a=>{
   // Initial pressure wave, a second wall mode and an inharmonic steel tail.
   mode(a,0,51,8,.94,.68,2.45);
   mode(a,.003,87,9.5,.68,.41,1.35);
   mode(a,.012,123,14,.47,.11,.98);
   mode(a,.044,69,6.9,.25,.09);
   mode(a,.009,236,7,.158,.069,.31);
   mode(a,.055,356,10,.066,.036)
 });
 // Short, irregular contact grains. A longer pitched decay here can make
 // cascades sound like drops hitting water. Use shell grit and dry taps.
 function grains(key,count,span,bright,scale,loop=false){
   bake(key,loop?span:span+.112,loop,a=>{
     for(let j=0;j<count;j++){
       const u=loop?rnd():j===0?0:rnd()**1.38;
       const off=Math.floor(u*span*fs),g=(.26+.71*rnd())*(loop?1:1-.57*u);
       const decay=scale*(.65+.87*rnd()),tap=146+534*rnd()**1.65+bright*277,b=.22+.29*bright+.13*rnd();
       let l=0,m=0,h=0;
       for(let i=0;i<Math.min(a.length-off,Math.ceil(5*fs/decay));i++){
         const t=i/fs;
         h+=b*(rand()-h);m+=.23*(h-m);l+=.09*(m-l);
         const sand=.71*(m-.50*l)+(.16+.28*bright)*(h-m);
         const body=.33*sin(TAU*t*tap)+.19*sin(TAU*t*tap*1.616)+.08*sin(TAU*t*tap*2.88);
         a[off+i]+=g*exp(-decay*t)*Math.min(1,t*3300)*(sand+body*exp(-74*t));
       }
       if(!loop&&j%7===0)mode(a,off/fs,92+91*rnd(),63+47*rnd(),g*.46,0,.45,.0006)
     }
   })
 }
 grains('break',18,.107,.68,149);
 grains('gravel',22,.238,.4,154);
 grains('chips',15,.207,1,201);
 grains('stone',8,.142,.12,94);
 grains('pour',337,2.34,.64,154,true);
 grains('scrape',274,2.48,.06,94,true);
 bake('tap',.123,false,a=>{
   mode(a,0,491,68,.73,0,.72,.00064);
   mode(a,.001,1242,88,.38,0,.53,.0004);
   mode(a,.001,1681,126,.34,0,.27,.0003);
   mode(a,.014,809,79,.22,0,.42,.0004)
 });
 let tire=0,base=0;
 wave('tyres',2.8,true,t=>{
   tire+=.045*(rand()-tire);base+=.039*(tire-base);
   return (.56+.19*sin(14*t)+.21*sin(9*t+.55))*((tire-base)*.33+.61*base+.045*sin(TAU*86*t+.29*sin(36*t))+.032*sin(TAU*133*t))
 });
 let air=0,airLo=0;
 wave('release',.53,false,t=>{
   air+=.22*(rand()-air);airLo+=.085*(air-airLo);
   return (air-airLo)*Math.min(1,t*46)*exp(-10*t)+.086*sin(TAU*(245*t+2*(1-exp(-42*t))))*exp(-19*t)
 });
 // Sparse water laps and bubbles along the quay. Each channel has its own
 // small wave groups, swells and lulls. No free-running white-noise source.
 bake('quay',11.67,true,(a,ch)=>{
   for(let j=0;j<11;j++){
     const at=.12+j*1.04+.29*rnd()+.16*ch;
     const amp=.58+.35*rand(),span=.55+.47*rnd();
     let wet=0,low=0,deep=0;
     for(let k=0,n=Math.round(fs*span),off=Math.round(fs*at);k<n&&off+k<a.length;k++){
       wet+=.11*(rand()-wet);low+=.067*(wet-low);deep+=.024*(low-deep);
       const t=k/n;
       a[off+k]+=amp*(low-deep)*sin(Math.PI*t)**2*(1+.24*sin(24*t)+.14*sin(56*t))
     }
     for(let k=0;k<14;k++){
       const t=at+span*(.14+.72*rnd()),f=375+896*rnd()**2;
       mode(a,t,f,38+43*rnd(),amp*(.012+.037*rnd()),-.88,0,.006)
     }
   }
 },2);
 bake('patter',3.6,true,a=>{
   for(let j=0;j<205;j++)mode(a,3.67*rnd(),425+1190*rnd(),68+106*rnd(),.18+.82*rnd()**3,-.09,.31)
 },2);
 bake('horn',3.39,false,a=>{
   for(let i=0;i<a.length;i++){
     const t=i/fs,e=Math.min(1,t/.22)*Math.min(1,Math.max(0,(2.94-t)/.65));
     const q=TAU*(107*t-.38*exp(-8*t)+.013*sin(12*t));
     a[i]=e*(.58*sin(q)+.33*sin(1.503*q+.18)+.26*sin(2*q+.3)+.08*sin(3*q))
       +.089*sin(q*.999)*Math.min(1,t*2)*exp(-5*Math.max(0,t-2.35))
   }
 });
 bake('bell',2.87,false,a=>{
   for(const [f,d,g] of [[383,2.9,.74],[387,3.6,.39],[578,3.1,.24],[802,4.25,.39],[1164,6,.16]])mode(a,0,f,d,g,0,0,.014)
 });
 function bird(key,f,d,twist){
   let phase=0;
   wave(key,d,false,t=>{
     const x=t/d;
     const freq=f*(.66+.33*Math.min(1,x*5)+.055*sin(5.6*x)-.235*x*x+.027*sin(34*x)+.011*sin(68*x));
     phase+=TAU*freq/fs;
     const env=sin(Math.PI*x)**1.45*(1+.14*sin(TAU*21*t));
     return env*(sin(phase)+.31*sin(2*phase+twist*sin(x*TAU))+.095*sin(3*phase+.6))
   })
 }
 bird('gull',953,.545,.41);bird('bird',1689,.213,.73);
 return bank
}
const workerName='Pier 27 · PCM';
if(typeof document==='undefined'&&globalThis.name===workerName&&globalThis.postMessage){
 const clips=synth27();
 globalThis.postMessage(clips,Object.values(clips).flat().map(a=>a.buffer))
}
export async function load27(ctx){
 let worker,timer,pcm;
 try{
   worker=new Worker(new URL('./audio27-bank.js',import.meta.url),{type:'module',name:workerName});
   pcm=await new Promise((resolve,reject)=>{
     worker.onmessage=e=>resolve(e.data);
     worker.onerror=e=>{e.preventDefault?.();reject(new Error('Sound bank worker unavailable'))};
     timer=setTimeout(()=>reject(new Error('Sound bank timeout')),8000)
   })
 }catch{
   // Standalone drills can run in browsers that disable module workers.
   pcm=synth27()
 }finally{clearTimeout(timer);worker?.terminate()}
 const bank={};
 for(const [key,rows] of Object.entries(pcm)){
   const b=ctx.createBuffer(rows.length,rows[0].length,rate27);
   rows.forEach((samples,ch)=>b.getChannelData(ch).set(samples));bank[key]=b
 }
 return bank
}
