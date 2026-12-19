struct Frame {
 vp: mat4x4f, sunvp: mat4x4f, eye:vec4f, right:vec4f, up:vec4f, fwd:vec4f,
 light:vec4f,ball:vec4f,site:vec4f,anchor:mat4x4f,wx:vec4f,wind:vec4f
}
@group(0) @binding(0) var<uniform> f:Frame;
// Diffuse suspended solids and ballistic fragments share one instanced draw.
// The facade shadow map is read only during the colour pass.
@group(1) @binding(0) var shadowMap:texture_depth_2d;
@group(1) @binding(1) var shade:sampler_comparison;
struct FX {
 @builtin(position) pos:vec4f, @location(0) uv:vec2f, @location(1) tint:vec4f,
 @location(2) params:vec2f, @location(3) world:vec3f, @location(4) state:vec4f,
 @location(5) incident:vec3f
}
fn h(p:vec2f)->f32{var a=fract(vec3f(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
fn noise(v:vec2f)->f32{
 let a=floor(v);let t=fract(v);let u=t*t*(3.-2.*t);
 return mix(mix(h(a),h(a+vec2f(1,0)),u.x),mix(h(a+vec2f(0,1)),h(a+1.),u.x),u.y);
}
@vertex fn vs(@builtin(vertex_index) i:u32,@location(0) p:vec4f,@location(1) tint:vec4f,@location(2) k:vec4f,@location(3) state:vec4f)->FX{
 var corners=array<vec2f,6>(vec2f(-1,-1),vec2f(1,-1),vec2f(-1,1),vec2f(-1,1),vec2f(1,-1),vec2f(1,1));
 let u=corners[i];let mist=k.z<.5;
 let ang=select(k.x,(k.x-k.w)*.75+mix(.56,.15,state.z)*sin(k.w),mist);
 let r=vec2f(cos(ang),sin(ang));let a=u*vec2f(k.y,1.);
 let xy=r*a.x+vec2f(-r.y,r.x)*a.y;
 let horiz=f.right.xyz*xy.x;
 let vert=f.up.xyz*xy.y;
 let q=p.xyz+(horiz+vert)*p.w;
 let sun=vec3f(dot(f.right.xyz,f.light.xyz),dot(f.up.xyz,f.light.xyz),dot(f.fwd.xyz,f.light.xyz));
 return FX(f.vp*vec4f(q,1),u,tint,k.zw,q,vec4f(state.xy,p.w,state.w),
           vec3f(dot(r,sun.xy),dot(vec2f(-r.y,r.x),sun.xy),sun.z));
}
fn lightAt(p:vec3f)->f32{
 let m=f.sunvp*vec4f(p,1);
 let uv=m.xy*vec2f(.5,-.5)+.5;
 let fade=1.-smoothstep(.91,.998,max(abs(m.x),abs(m.y)));
 return mix(1.,textureSampleCompareLevel(shadowMap,shade,uv,m.z-.00012),fade);
}
@fragment fn fs(i:FX)->@location(0) vec4f{
 let p=i.uv;let k=i.params.y;
 let rr=dot(p,p);
 if(i.params.x>1.5){
   return vec4f(i.tint.rgb+vec3f(.18)*(1.-smoothstep(.02,.3,rr)),i.tint.a*(1.-smoothstep(.2,1.,rr)));
 }
 if(i.params.x<.5){
   if(rr>=.999){discard;}
   // Noise moves through the puff while its centre follows the wind.
   // Eroding the contour avoids an expanding stack of smooth circles.
   let age=i.state.x;
   let t=i.state.w;
   let seed=vec2f(k,k*.73);
   let curl=vec2f(.31,-.36)*age;
   let a=noise(p*2.13+seed+curl*.65);
   let b=noise(p*5.61+vec2f(a*1.46,-a)+seed+curl);
   let c=noise(p*15.17+vec2f(-b*1.18,a+b)+seed+curl*1.36);
   let textureDensity=a*.54+b*.31+c*.15;
   let thickness=clamp(1.-rr+(textureDensity-.5)*1.26,0.,1.);
   let feather=1.-smoothstep(.57,1.,rr);
   let ground=smoothstep(-.018,.06+.09*i.state.z,i.world.z-i.state.y);
   let density=thickness*feather*(.41+.96*textureDensity);
   // Compress dense overlapping billows, preserving their translucent fringes.
   let alpha=i.tint.a*ground*density*(1.19-.28*density)*(1.-.31*f.wx.y);
   if(alpha<.002){discard;}
   // Sample the optically thicker front half of the puff, avoiding harsh
   // planar shadow cuts. A weak forward lobe picks up sunlight in backlight.
   let visibility=lightAt(i.world-f.fwd.xyz*(thickness*i.state.z*.19));
   let phase=pow(clamp(i.incident.z*.5+.5,0.,1.),4.);
   let facing=dot(i.incident.xy,p);
   let rim=.15*facing+.107*(c-.45)+.034*b;
   let thin=1.-smoothstep(.18,1.1,density);
   let floorLight=smoothstep(.02,.59,i.world.z-i.state.y);
   let trans=exp(-.39*density*(1.-.55*t));
   let scatter=pow(clamp(.5+.5*i.incident.z,0.,1.),10.)*(1.-f.wx.z);
   let sky=mix(vec3f(.48,.50,.54),vec3f(.72,.754,.798),floorLight);
   let available=visibility*(1.-.81*f.wx.z);
   let sun=vec3f(.511,.399,.261)*available*(1.+(.45+.92*thin)*phase+rim);
   let color=i.tint.rgb*(sky+sun)*trans*(.99+rim)+vec3f(.28,.18,.09)*scatter*visibility*(.6+.5*thin);
   return vec4f(color,alpha);
 }
 // Seeded chip silhouettes and three independently lit bevels.
 let cut=.085*fract(k*3.43);
 if(p.x+.52*p.y>.77-cut||p.x-.37*p.y< -.83+cut||p.y+.2*p.x< -.78||p.y-.3*p.x>.72||rr>1.10){discard;}
 let nx=select(-.42,.60,p.x>.12+.11*p.y);
 let ny=select(-.34,.61,p.y>p.x*.38-.09);
 let normal=normalize(vec3f(nx,ny,-.91));
 let diffuse=max(0.,dot(normal,i.incident));
 let lit=lightAt(i.world)*(1.-.76*f.wx.z);
 let edge=smoothstep(.48,.77,max(abs(p.x),abs(p.y)));
 return vec4f(i.tint.rgb*(.58+.64*diffuse*lit+.07*edge),i.tint.a);
}
