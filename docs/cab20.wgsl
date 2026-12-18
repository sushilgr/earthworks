// Cab-space geometry. The same lens and head transform drive the world view
// and the switch picking rays. Per-part rigid transforms have no skin weights.
struct Joint { a:vec4f,b:vec4f,c:vec4f,state:vec4f }
struct Cab {right:vec4f,up:vec4f,forward:vec4f,offset:vec4f,sun:vec4f,weather:vec4f,actors:array<Joint,48>}
@group(0) @binding(0) var<uniform> f:Cab;
@group(0) @binding(1) var atlas:texture_2d<f32>;
@group(0) @binding(2) var linearSampler:sampler;
@group(0) @binding(3) var port:texture_2d<f32>;
@group(0) @binding(4) var starboard:texture_2d<f32>;
struct Out{
 @builtin(position) clip:vec4f,@location(0) p:vec3f,@location(1) n:vec3f,
 @location(2) col:vec3f,@location(3) params:vec4f,@location(4) uv:vec2f,
 @location(5) @interpolate(flat) mode:u32,@location(6) @interpolate(flat) state:vec4f,
 @location(7) rest:vec4f,@location(8) kind:vec4f
}
// Grain, touch wear and grime. Set to false to get the plain finish and its speed back.
const TACTILE22=true;
// Material family and reach, settled per vertex: hide, cloth, moulded plastic
// and the share that hands or sleeves polish. rest.w marks kicked panels.
// Only fixed trim and the steering wheel take part, never a switch or a dial.
fn finishKind(o:ptr<function,Out>,q:vec3f,base:vec3f,mat:vec3f){
 var kick=0.;var touch=0.;
 let tone=dot(base,vec3f(.3,.59,.11));
 let solid=(1.-smoothstep(.2,.5,mat.y))*(1.-smoothstep(.40,.50,tone))*step(mat.z,1.5)*step((*o).uv.x+(*o).uv.y,0.);
 let hide=solid*(1.-smoothstep(.505,.54,mat.x))*(1.-smoothstep(.2,.26,tone));
 let cloth=solid*smoothstep(.85,.875,mat.x)*smoothstep(.12,.165,tone);
 if(mat.z>.5){
  let r=vec2f(abs(q.x),(q.y+.438)*1.0467);
  touch=max(1.-smoothstep(.028,.092,length(r-vec2f(.142,.078))),.55*(1.-smoothstep(.012,.040,length(r))));
 }else{
  let side=smoothstep(.84,.90,abs(q.x-.13));
  let arm=(1.-smoothstep(.09,.27,abs(q.z-.17)))*(1.-smoothstep(.025,.075,abs(q.y+.430)));
  let pull=(1.-smoothstep(.07,.17,abs(q.z-.34)))*(1.-smoothstep(.02,.065,abs(q.y+.310)));
  let lip=(1.-smoothstep(.025,.075,abs(abs(q.x-.715)-.215)))*(1.-smoothstep(.10,.26,abs(q.z-.02)))*smoothstep(-.74,-.69,q.y);
  touch=max(side*max(arm,pull),lip);
  kick=side*(1.-smoothstep(-.78,-.58,q.y));
 }
 (*o).rest=vec4f(q,kick);(*o).kind=vec4f(hide,cloth,max(0.,solid-hide-cloth),touch*solid);
}
@vertex fn vs(@location(0) p:vec3f,@location(1) n:vec3f,@location(2) base:vec3f,@location(3) mat:vec3f,@location(4) uv:vec4f)->Out{
 let j=f.actors[u32(mat.z)];let v=vec4f(p,1.);
 let point=vec3f(dot(j.a,v),dot(j.b,v),dot(j.c,v));let d=point-f.offset.xyz;
 let z=dot(d,f.forward.xyz);var o:Out;
 o.clip=vec4f(dot(d,f.right.xyz)/f.right.w,dot(d,f.up.xyz)/f.up.w,(z-.034)*1.009,z);
 o.p=point;o.n=vec3f(dot(j.a.xyz,n),dot(j.b.xyz,n),dot(j.c.xyz,n));
 o.col=base;o.params=vec4f(mat.xy,mat.z,0.);o.uv=uv.xy;o.mode=u32(uv.z);o.state=j.state;
 finishKind(&o,p,base,mat);
 if(o.mode==4u){o.uv.x+=j.state.z*.0625;}
 if(o.mode==5u){o.uv.x+=j.state.z*.078125;}
 return o;
}
fn rnd(v:vec2f)->f32{var q=fract(v.xyx*vec3f(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// Value noise and its gradient. Both lattice faces hash as integer vectors.
fn grain(p:vec3f)->vec4f{
 let c=floor(p);let t=p-c;let w=t*t*(3.-2.*t);let d=6.*t*(1.-t);
 let i=bitcast<vec3u>(vec3i(c))*vec3u(0x9E3779B1u,0x85EBCA77u,0xC2B2AE3Du);
 var lo=vec4u(i.x+i.y+i.z)+vec4u(0u,0x9E3779B1u,0x85EBCA77u,0x24234428u);
 var hi=lo+0xC2B2AE3Du;
 lo=(lo^(lo>>vec4u(15u)))*0x2C1B3C6Du;hi=(hi^(hi>>vec4u(15u)))*0x2C1B3C6Du;
 let a=vec4f(lo>>vec4u(16u))/65535.;let b=vec4f(hi>>vec4u(16u))/65535.;
 let m=mix(a,b,w.z);let e=mix(m.xz,m.yw,w.x);
 let f=mix(a.xz,a.yw,w.x);let g=mix(b.xz,b.yw,w.x);
 return vec4f(mix(e.x,e.y,w.y),mix(m.y-m.x,m.w-m.z,w.y)*d.x,(e.y-e.x)*d.y,(mix(g.x,g.y,w.y)-mix(f.x,f.y,w.y))*d.z);
}
@fragment fn fs(i:Out)->@location(0) vec4f{
 let n=normalize(i.n);let view=normalize(f.offset.xyz-i.p);let nv=max(0.,dot(n,view));
 let px=length(fwidth(i.rest.xyz));
 let tex=textureSample(atlas,linearSampler,i.uv).rgb;
 let lamp=i.state.x;let focus=i.state.y;
 if(i.mode==2u||i.mode==3u){
  let g=i.uv-.5;let st=vec2f(.5)+vec2f(-g.x,g.y)*(.87+.22*dot(g,g));
  var reflection=vec3f(0.);
  if(i.mode==2u){reflection=textureSampleLevel(port,linearSampler,st,0.).rgb;}
  else{reflection=textureSampleLevel(starboard,linearSampler,st,0.).rgb;}
  return vec4f(reflection*vec3f(.84,.925,.993)*(1.-.32*dot(g,g))+.051*(1.-i.uv.y)+focus*.083,1.);
 }
 if(i.mode==6u){
   // Water beads stay on glass in cab coordinates. Two powered sweep arcs
   // remove the film. This surface never enters the synthetic sensor pass.
   let rain=f.weather.x;
   if(rain<.02){discard;}
   let q=i.p.xy*vec2f(160.,120.);let v=floor(q);
   let seed=rnd(v);
   let a=i.p.xy-vec2f(select(-.657,.078,i.p.x>.07),-.288);
   if(f.weather.y>.5&&length(a)<.635&&length(a)>.08&&a.y>.0&&a.x>-.015&&seed<.992){discard;}
   let s=fract(q)-vec2f(.52,.5)+.43*(vec2f(rnd(v+4.),rnd(v+11.))-.5);
   let l=length(s);
   if(seed>rain*.46||l>.087+.19*seed){discard;}
   return vec4f(vec3f(.85,.886,.89)*(.74-s.y),.26+.28*smoothstep(.06,.125,l));
 }
 if(i.mode>0u){
   let dim=select(1.,.27,f.offset.w<.5&&i.params.z>=32.);
   let led=select(vec3f(.84,.94,.94),vec3f(.69,1.,.78),i.params.z>=32.);
   let warning=select(vec3f(.5,1.15,.83),vec3f(1.34,.7,.21),i.state.w>.5);
   let tick=select(.93,.25,i.params.z>=40.);
   return vec4f(tex*dim*(tick*led+lamp*warning)+focus*vec3f(.15,.098,.035),1.);
 }
 var rough=i.params.x;let metal=i.params.y;var base=i.col;var polish=0.;
 let q=i.rest.xyz;let hide=i.kind.x;let cloth=i.kind.y;let mould=i.kind.z;let solid=hide+cloth+mould;
 let dirt=rnd(floor((q.xy+vec2f(.43,.52)*q.z)*1150.))-.5;
 // Fixed trim and the steering wheel only. Switches, levers, dials and their
 // labels keep the plain finish. Patterns live in rest space, so the grain
 // turns with the wheel and never crawls.
 if(TACTILE22&&solid>.02){
  let wheel=i.params.z>.5;
  // Broad and hand-sized variation from folded waves, no lattice needed.
  let fold=sin(q*vec3f(7.9,9.7,8.3)+q.zxy*vec3f(5.1,-6.7,4.3));
  let ripple=sin(q.yzx*vec3f(41.,53.,47.)+q*vec3f(23.,-19.,27.)+3.1*fold.zxy);
  let broad=.5+.19*(fold.x+fold.y+fold.z);
  let mid=.5+.19*(ripple.x+ripple.y+ripple.z);
  // Pebbled hide is coarser than the moulded texture. Both fade out before
  // a cell gets close to a pixel.
  let pitch=select(430.,290.,hide>.5);
  let near=solid*clamp(1.57-px*pitch*2.38,0.,1.);
  var fine=vec4f(.5,0.,0.,0.);
  if(near>.01){fine=grain(q*pitch);}
  // Hands and sleeves polish, boots scuff.
  let touch=i.kind.w;let kick=i.rest.w;
  polish=touch*clamp(broad*1.2+mid-.10,0.,1.);
  let relief=near*(1.-.68*polish);
  // Colour: pores sit dark, worn hide loses them, cloth shows its weave.
  // Each pebble is lit on one flank and shaded on the other by the slope of
  // the same noise, so the grain needs no second lighting pass.
  let flank=dot(fine.yzw,vec3f(-.46,.62,.30));
  base*=1.+relief*((fine.x-.5)*(.50*hide+.34*mould+.40*cloth)+flank*(.34*hide+.25*mould+.12*cloth))+solid*((broad-.5)*.16+(mid-.5)*.045);
  let thread=clamp(1.5-px*650.,0.,1.);
  if(cloth*thread>.02){base*=1.+cloth*thread*.15*sin(q.x*817.)*sin((q.z+.83*q.y)*817.);}
  base=mix(base,base*vec3f(1.13,1.10,1.06)+.010,polish*(.75*hide+.5*mould));
  // Scuffs on kicked plastic are pale, short and follow the direction of travel.
  if(kick>.02){
   let scrape=grain(vec3f(q.x*31.,q.y*118.+q.z*13.,q.z*24.)+9.).x;
   base=mix(base,base*1.5+.032,mould*kick*smoothstep(.56,.76,scrape*.8+mid*.2)*.62);
  }
  // Dust rests on ledges and the floor. Hands keep the touched areas clean.
  if(!wheel){
   let low=clamp(-q.y*1.9-.95,0.,1.);
   let settle=max(0.,n.y)*(.07+.21*low)+.085*low;
   let film=solid*settle*clamp(broad*1.05+mid*.04-.04,0.,1.)*(1.-.85*touch);
   base=mix(base,vec3f(.43,.385,.315),film*1.35);
   rough=mix(rough,.95,film*2.);
   base*=1.-solid*(.07+.06*low)*clamp(1.94-broad*3.1,0.,1.);
  }
  rough=clamp(mix(rough,.27,.72*polish)+near*(fine.x-.5)*.10,.12,.97);
 }
 let sill=smoothstep(-.79,-.27,i.p.y);let dome=.51+.49*max(0.,n.y);
 let h=normalize(view+f.sun.xyz);
 let skylight=vec3f(.72,.82,.98)*(.56+.43*dome)*(.66+.34*sill);
 let side=normalize(vec3f(-.71,.61,.35));let k=max(0.,dot(n,side));
 let sr=reflect(-view,n);let sky=max(0.,sr.y+.05);let pane=sky*sky*sky*sky*sky*sky;
 let sun=max(0.,dot(n,f.sun.xyz))*smoothstep(-.55,-.235,i.p.y)*f.sun.w;
 let graze=(1.-nv)*(1.-nv);let edge=graze*graze;let shimmer=pow(max(0.,dot(h,n)),mix(200.,9.,rough))*(.6+.4*metal);
 let key=vec3f(1.,.816,.59);let ink=base*(skylight+key*(.24*k+.59*sun));
 var col=ink*(1.+dirt*(.084+.18*rough))+(.05+.23*metal+.13*polish)*pane+key*shimmer*sun+.078*edge;
 col+=focus*vec3f(.23,.15,.06)*(.22+edge)+lamp*vec3f(.105,.17,.129);
 if(i.state.w>.5){col+=lamp*vec3f(.31,.069,.016);}
 return vec4f(max(col,vec3f(.032)),1.);
}
