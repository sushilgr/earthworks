// World-space 14 cm columns. Surface normals, cut exposure and cavity shading
// are evaluated from the current columns, including their projected MPM layer.
struct Frame {
 vp:mat4x4f, sunvp:mat4x4f, eye:vec4f, right:vec4f, up:vec4f, fwd:vec4f,
 light:vec4f, ball:vec4f, site:vec4f, anchor:mat4x4f, wx:vec4f, wind:vec4f, cars:array<vec4f,3>, wheels:array<vec4f,12>
}
@group(0) @binding(0) var<uniform> f:Frame;
@group(1) @binding(0) var<storage,read> level:array<f32>;
@group(1) @binding(1) var<storage,read> activity:array<f32>;
@group(1) @binding(2) var<storage,read> initial:array<f32>;
@group(1) @binding(3) var depthMap:texture_depth_2d;
@group(1) @binding(4) var shadeSampler:sampler_comparison;
@group(1) @binding(5) var mineral:texture_2d<f32>;
@group(1) @binding(6) var repeatSampler:sampler;
@group(1) @binding(7) var treads:texture_2d<f32>;
@group(1) @binding(11) var rubbleMask19:texture_2d<f32>;
@group(1) @binding(10) var worksite18:texture_2d_array<f32>;
@group(1) @binding(9) var film16:texture_2d<f32>;
struct Survey {
 marker:vec4f, brush:vec4f, other:vec4f, otherTip:vec4f,
 crane:vec4f, ball:vec4f, lots:array<vec4f,3>
}
@group(1) @binding(8) var<uniform> survey:Survey;

fn undercarriage(delta:vec2f,axis:vec2f)->f32{
 let q=abs(vec2f(dot(delta,axis),dot(delta,vec2f(-axis.y,axis.x))));
 let d=length(max(vec2f(0.),q-vec2f(1.8,1.32)));
 let rubber=length(max(vec2f(0.),vec2f(q.x-1.72,abs(q.y-1.2)-.265)));
 return (.684+.316*smoothstep(0.,1.02,d))*(.64+.36*smoothstep(.0,.28,rubber));
}
// A depth-tested survey ring follows the displaced ground. Sizes are in
// world metres, except the minimum line width set by the pixel footprint.
fn guideBrush(p:vec3f,px:f32,base:vec3f)->vec3f{
 let b=survey.brush;
 let d=p.xy-b.xy;
 let edge=length(d)-b.z;
 let width=clamp(px*.68,.004,.095);
 let aa=width*.82;
 let core=1.-smoothstep(width-aa,width+aa,abs(edge));
 let rim=1.-smoothstep(width*2.15-aa,width*2.15+aa,abs(edge));
 let center=1.-smoothstep(width*.64,width*1.43,min(abs(d.x),abs(d.y)));
 let crosshair=center*(1.-smoothstep(.08+width,.08+3.*width,max(abs(d.x),abs(d.y))));
 let fill=1.-smoothstep(-.96*b.z,.0,edge);
 let ink=select(vec3f(.97,.57,.32),vec3f(1.,.845,.495),b.w>0.);
 let hue=select(ink,select(vec3f(.66,.906,1.),vec3f(.49,.934,.795),b.w>2.5),b.w>1.5);
 let tinted=mix(base,hue,.185*fill);
 let outside=mix(tinted,vec3f(.155,.123,.09),rim*.43);
 return mix(outside,mix(hue,vec3f(1.),.54),max(core,crosshair)*.985);
}


struct Surface {
 @builtin(position) pos:vec4f, @location(0) point:vec3f, @location(1) n:vec3f,
 @location(2) attributes:vec4f, @location(3) roll:vec4f
}
struct Clod {
 @location(0) center:vec4f, @location(1) tint:vec4f
}
fn shade(p:vec3f,n:vec3f)->f32{
 let s=f.sunvp*vec4f(p+n*.014,1);
 let uv=s.xy*vec2f(.5,-.5)+.5;
 let w=1.-smoothstep(.88,.998,max(abs(s.x),abs(s.y)));
 let z=s.z-.000185;
 var a=textureSampleCompareLevel(depthMap,shadeSampler,uv,z);
 if(f.light.w>.5){
  a=(a+textureSampleCompareLevel(depthMap,shadeSampler,uv,z,vec2i(1,0))
   +textureSampleCompareLevel(depthMap,shadeSampler,uv,z,vec2i(0,1))
   +textureSampleCompareLevel(depthMap,shadeSampler,uv,z,vec2i(-1,0))
   +textureSampleCompareLevel(depthMap,shadeSampler,uv,z,vec2i(0,-1)))*.2;
 }
 return mix(1.,a,w);
}
fn groundPoint(i:u32)->vec3f{
 let xy=(vec2f(f32(i%201u),f32(i/201u))-100.)*.14;
 let edge=14.-max(abs(xy.x),abs(xy.y));
 return vec3f(xy,mix(-.02,level[i],smoothstep(0.,.84,edge)));
}
@vertex fn bedD(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
 return f.sunvp*vec4f(groundPoint(i),1);
}
@vertex fn bed(@builtin(vertex_index) i:u32)->Surface{
 let p=groundPoint(i);let x=i%201u;let y=i/201u;
 let l=level[select(i,i-1u,x>0u)];let r=level[select(i,i+1u,x<200u)];
 let b=level[select(i,i-201u,y>0u)];let t=level[select(i,i+201u,y<200u)];
 let n=normalize(vec3f(l-r,b-t,.28));
 let concavity=(l+r+b+t)*.25-level[i];
 let rough=clamp(concavity*6.55,-.075,.25);
 return Surface(f.vp*vec4f(p,1),p,n,vec4f(level[i]-initial[i],activity[i],rough,initial[i]),vec4f(0.));
}
fn rand(v:vec2f)->f32{
 var p=fract(vec3f(v.xyx)*vec3f(.1031,.1030,.0973));
 p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
fn noise(p:vec2f)->f32{
 let i=floor(p);let t=fract(p);let w=t*t*(3.-2.*t);
 return mix(mix(rand(i),rand(i+vec2f(1,0)),w.x),mix(rand(i+vec2f(0,1)),rand(i+1.),w.x),w.y);
}
fn lit(p:vec3f,n:vec3f,base:vec3f,ao:f32,visibility:f32,glint:f32)->vec4f{
 let v=normalize(f.eye.xyz-p);
 let key=max(0.,dot(n,f.light.xyz))*visibility;
 let sky=clamp(.5+.5*n.z,0.,1.);
 let oldFill=mix(mix(vec3f(.50,.375,.287),vec3f(.462,.582,.707),sky),vec3f(.74,.799,.86)*(.77+.23*sky),f.wx.z)+vec3f(.91,.744,.546)*key*(1.-.72*f.wx.z);
 let light18=daylight18(p,n,visibility);
 let diffuse=mix(oldFill,light18,.91);
 // Broad dry-soil response narrows on compressed, wet facets.
 let exponent=mix(13.,81.,smoothstep(.016,.157,glint));
 let spec=pow(max(0.,dot(normalize(f.light.xyz+v),n)),exponent)*glint*key*(1.-.68*f.wx.z);
 let color=(base*diffuse*ao+vec3f(1.,.9,.76)*spec-.46)*1.055+.46;
 return vec4f(harborAir(color,p),1.);
}
fn earthColor(s:Surface)->vec4f{
 let p=s.point;let n0=normalize(s.n);
 let px=max(.0001,length(fwidth(p)));
 let uv=p.xy+p.z*vec2f(.165,-.219);
 let uv2=vec2f(.85*uv.x+.526*uv.y,-.526*uv.x+.85*uv.y);
 let medium=textureSample(mineral,repeatSampler,uv2*.194+vec2f(.16,.33));
 let near=textureSample(mineral,repeatSampler,uv*.519);
 let motionUV=uv2+s.roll.xy;
 let micro=textureSample(mineral,repeatSampler,motionUV*1.91);
 let impressions=textureSample(treads,repeatSampler,p.xy/28.+.5).rg;
 let drag=impressions.r;
 let tyre=impressions.g*(1.-smoothstep(.16,.24,abs(s.attributes.x)))*(1.-smoothstep(.07,.165,px));
 let broad=noise(p.xy*vec2f(.37,.48));
 let streak=noise(uv2*vec2f(1.07,2.23)+broad*.45);
 let gravel=medium.b*.26+near.b*.47+micro.b*.27;
 let vein=sin((p.z+.032*streak+.045*broad)*28.+p.x*.44+p.y*.64);
 let dry=mix(vec3f(.403,.329,.259),vec3f(.584,.493,.398),.62*broad+.38*streak);
 let fill=smoothstep(.006,.108,s.attributes.x);
 let dig=smoothstep(.016,.205,-s.attributes.x);
 let churn=smoothstep(.01,.76,s.attributes.y);
 let moist=max(churn*.72,max(dig,fill*.72));
 let clay=mix(vec3f(.341,.247,.19),vec3f(.468,.348,.258),.54*streak+.46*broad)+vec3f(.027,.025,.015)*vein*dig;
 var color=mix(dry,clay,moist);
 color=mix(color,vec3f(.69,.63,.535),clamp((near.a+.4*medium.a)*.42,0.,1.)*(1.-.47*moist));
 let boundary=14.-max(abs(p.x),abs(p.y));
 let apron=1.-smoothstep(0.,1.83,boundary+.41*(streak-.5));
 color=mix(color,vec3f(.6667,.57647,.48235)*(.91+.19*broad),apron);
 let print=drag*(1.-smoothstep(.041,.098,abs(s.attributes.x)))*(1.-smoothstep(.045,.109,px));
 color*=1.-.293*print;
 // Read what happened to this soil from signals already in hand: pressed by a
 // tyre, crawler or rut, or cut loose and dropped proud of the original grade.
 let trough=smoothstep(.006,.055,-s.attributes.x);
 let heaped=smoothstep(.005,.072,s.attributes.x);
 let pressed=clamp(max(tyre,print)+.46*trough*(1.-.7*churn),0.,1.);
 let spoil=heaped*(.46+.54*churn)*(1.-pressed);
 let wall=trough*smoothstep(.035,.22,1.-n0.z);
 // Fine grains darken under contact. A softer micro-normal below the grooves
 // lets a compressed patch catch the grazing light without looking painted.
 color*=vec3f(1.)-vec3f(.30,.27,.235)*tyre;
 color*=.998+(gravel-.5)*(1.43-.45*pressed+.30*spoil)+(.091*streak-.046);
 let slope=(near.rg-.5)*1.72+(medium.rg-.5)*.93+(micro.rg-.5)*.89;
 var n=normalize(n0+vec3f(slope*(1.-max(print*.5,tyre*.58)+.16*spoil),0.));
 var ao=undercarriage(p.xy-f.site.xy,vec2f(cos(f.site.z),sin(f.site.z)));
 ao*=.73+.27*smoothstep(.0,.92,distance(p,f.ball.xyz));
 if(survey.other.w>.5){
  let h=survey.other.z;
  ao*=undercarriage(p.xy-survey.other.xy,vec2f(cos(h),sin(h)));
  ao*=.73+.27*smoothstep(.0,.92,distance(p,survey.otherTip.xyz));
  let delta=p.xy-survey.crane.xy;
  let axis=survey.crane.zw;
  ao*=undercarriage(delta,axis);
  for(var i=0;i<3;i++){
    let pad=survey.lots[i];
    if(pad.z>0.){
      let edge=length(max(vec2f(0.),abs(p.xy-pad.xy)-pad.zw));
      ao*=.82+.18*smoothstep(.018,.61,edge);
    }
  }
  let b=survey.ball.xyz-p;
  ao*=1.-.29*exp(-1.17*dot(b.xy,b.xy)/max(1.,b.z))/(1.+.39*max(0.,b.z));
 }
 ao*=1.-s.attributes.z;
 let marker=survey.marker;var painted=0.;
 if(marker.w>0.){
 // Survey paint follows the live height field. Keep width stable as the camera backs away.
 let plan=p.xy-marker.xy;
 let aa=clamp(px*.45,.004,.047);
 let radius=marker.z;
 let radial=length(plan);
 let ring=abs(radial-radius);
 let arc=atan2(plan.y,plan.x)*3.81971863;
 let dash=1.-smoothstep(.315-aa,.315+aa,abs(fract(arc+.5)-.5));
 let tick=abs(fract(arc*.16666667+.5)-.5)*6.;
 let quadrant=(1.-smoothstep(.04,.085,tick))*(1.-smoothstep(.17-aa,.17+aa,ring));
 let inkRing=(1.-smoothstep(.044-aa,.044+aa,ring))*dash;
 let center=max(abs(plan.x),abs(plan.y));
 let crosshair=(1.-smoothstep(.042-aa,.042+aa,min(abs(plan.x),abs(plan.y))))*(1.-smoothstep(.18-aa,.18+aa,center));
 var ink=max(inkRing,max(quadrant,crosshair));
 var secondary=max(crosshair,quadrant);
 if(f.site.w>1.5){
  let side=abs(abs(plan.y)-radius);
  let span=1.-smoothstep(radius-aa,radius+aa,abs(plan.y));
  let centerLine=(1.-smoothstep(.057-aa,.057+aa,abs(plan.x)))*span;
  let bar=(1.-smoothstep(.044-aa,.044+aa,side))*(1.-smoothstep(.88-aa,.88+aa,abs(plan.x)));
  let guide=1.-smoothstep(.288-aa,.288+aa,abs(fract(plan.y*1.67+.5)-.5));
  let chevron=(1.-smoothstep(.032-aa,.032+aa,abs((plan.x+.35)+abs(plan.y)*.77)))*(1.-smoothstep(.21-aa,.21+aa,abs(plan.y)));
  ink=max(centerLine,max(bar,chevron));secondary=max(chevron,guide*centerLine);
 }
 let paint=mix(vec3f(.99,.665,.193),vec3f(1.,.931,.744),secondary);
 painted=clamp(marker.w*ink*(.907+.25*(gravel-.5)),0.,1.);
 color=mix(color,paint,painted);
 }
 let film=textureSampleLevel(film16,repeatSampler,(p.xy/.28+50.5)/101.,0.).r;
 let water=film+.24*(broad-.5)+.216*(streak-.5)-.33*(gravel-.5)-.051*near.a+.11*(micro.a-.5);
 let cover=smoothstep(.335,.462+min(.14,px*.91),water)*smoothstep(.88,.99,n0.z)*smoothstep(.17,.57,f.wx.x);
 let damp=clamp(.52*f.wx.x+.32*film+.21*tyre+.34*(streak-.4)+f.wx.x*(.19*trough-.13*heaped),0.,1.);
 color*=mix(vec3f(.94,.943,.93),vec3f(.48,.538,.631),damp);
 color*=.946+.135*streak+.112*near.a+.33*(micro.b-.5)+.157*(medium.b-.5);
 color=mix(color,vec3f(.291,.236,.193)*(.81+.31*gravel),.27*smoothstep(.275,.54,water));
 // Photogrammetry is anchored to the soil grid. Cross-blend rotated patches
 // to suppress obvious repetition, but keep transported dirt visibly distinct.
 let tile=uv/vec2f(1.36,-1.36);
 let map18=textureSample(worksite18,repeatSampler,tile,2);
 let relief18=textureSample(worksite18,repeatSampler,tile,3);
 let rot=vec2f(-tile.y,tile.x)*.691+vec2f(.214,.463);
 let alt18=textureSample(worksite18,repeatSampler,rot,2);
 let nor18=textureSample(worksite18,repeatSampler,rot,3);
 let patchiness=smoothstep(.28,.7,broad+.13*(streak-.5));
 let source18=mix(map18,alt18,patchiness);
 let slope18=mix(relief18.rg-vec2f(.479,.483),vec2f(nor18.g-.483,.479-nor18.r),patchiness);
 let buff=clamp(.74*tyre+.5*print,0.,.89);
 n=normalize(mix(n,n0,.31)+vec3f(slope18*vec2f(.98,-.98)*(1.-buff),0.));
 let hue18=clamp(source18.rgb/vec3f(.325,.288,.232),vec3f(.26),vec3f(1.8));
 let embedded=mix(color*vec3f(.97,.993,1.04),source18.rgb*(1.35-.38*damp),.24);
 color=mix(color,embedded*(.48+.52*hue18),.95-.3*apron);
 // 3 m survey of coarse aggregate, following cuts, runoff and machine
 // pressure. A rotated sample interrupts macro repetition. Keep fresh
 // clay exposed on the wall of a trench and between newly packed tyres.
 let mineralUV=motionUV*vec2f(.342,-.342);
 let mineralB=vec2f(mineralUV.y,-mineralUV.x)*1.19+vec2f(.376,.207);
 // Give steep fresh faces a second, height-aware projection. The
 // unmodified broad layer keeps the boundary with the pad continuous.
 let oblique=mineralB+vec2f(.179,.333)*p.z;
 let gravelA=textureSampleBias(worksite18,repeatSampler,mineralUV,16,-.42);
 let gravelB=textureSampleBias(worksite18,repeatSampler,oblique,16,-.42);
 let nxA=textureSampleBias(worksite18,repeatSampler,mineralUV,17,-.38);
 let nxB=textureSampleBias(worksite18,repeatSampler,oblique,17,-.38);
 let pockets=noise(.175*uv+vec2f(.31,.19)*broad);
 let seams=mix(smoothstep(.42,.59,.53*pockets+.34*streak+.13*medium.b),.58,.69*fill);
 let hsv=mix(gravelA,gravelB,seams);
 let detail=mix(nxA.xy-vec2f(.55,.545),vec2f(.545-nxB.y,nxB.x-.55),seams);
 let grainN=vec2f(dot(detail,vec2f(.85,.526)), dot(detail,vec2f(.526,-.85)));
 let crust=clamp(.46+.71*(pockets-.43)+.49*(medium.b-.48)+.53*(broad-.45),.14,.93)*(1.-.66*moist)*(1.-.43*pressed)*(1.-.57*apron)*(1.-.91*painted);
 let cutColor=mix(vec3f(1.05,1.02,.998),vec3f(.458,.489,.533),damp);
 let grit=hsv.rgb*cutColor*(.906+.117*streak+.183*(gravel-.47))*(1.-.313*max(print,tyre));
 let fines=clamp(.63+dot(hsv.rgb,vec3f(.38,.34,.15)),.74,1.45);
 color=mix(color*fines,grit,crust);
 color*=1.+s.roll.z;
 ao*=mix(1.,.662+.327*hsv.a,crust);
 n=normalize(mix(n,n0,.60*crust)+vec3f(grainN*(1.9*crust+.28)*(1.-.73*buff),0.));
 // The crushed concrete fraction moves with the solver, independent of tire ink.
 let crushed=textureSampleLevel(rubbleMask19,repeatSampler,(p.xy/.14+100.5)/201.,0.).r;
 let coarse=textureSample(worksite18,repeatSampler,uv2*vec2f(.89,-.89),4);
 let fragment=dot(coarse.rgb,vec3f(.34,.51,.15));
 let grey=clamp(fragment*.65+.19+.32*(gravel-.5),.13,.82);
 let mineralColor=mix(vec3f(1.0,.972,.91),vec3f(.981,.739,.582),smoothstep(.46,.76,streak)*.74);
 let frac=smoothstep(.02,.66,crushed*(.78+.57*micro.b+.29*streak));
 color=mix(color,grey*mineralColor*(1.-.32*damp-.16*tyre),.93*frac);
 let ground=frac*pressed;
 color=mix(color,vec3f(.60,.575,.53)*(.86+.28*near.b)*(1.-.40*damp)*(1.-.34*tyre),.34*ground);
 n=normalize(n+vec3f((micro.rg-.5)*(frac*1.21-.62*ground),0.));
 ao*=.76+.28*source18.a;
 ao*=1.-.24*(frac-ground)*(1.-smoothstep(.16,.46,fragment));
 let vis=shade(p,n0);
 ao*=vehicleShade(p);
 // Read the current cut / berm geometry independently of the fine tread.
 // Damp, newly exposed ruts compact to a denser, smoother face. Broken lips
 // stay granular and scatter grazing sunlight even after tracks get buried.
 let crest=heaped*(1.-frac);
 let worked=clamp(.78*trough+.46*max(tyre,print),0.,1.);
 let fleck=smoothstep(.28,.67,.46*streak+.54*medium.b+.19*(micro.b-.5));
 let polished=worked*(.45+.34*damp+.21*fleck);
 color*=mix(vec3f(1.),vec3f(.789,.801,.826),worked);
 color*=vec3f(1.)+vec3f(.118,.071,.026)*crest*(.48+fleck);
 // Open, crumbly spoil drinks water and goes dark and matte. Shade the gaps
 // between crumbs, and band the sheared sides of a rut along its own depth.
 let crumbs=spoil*(1.-frac);
 color*=mix(vec3f(1.),vec3f(.80,.785,.765),crumbs*damp*f.wx.x);
 ao*=1.+crumbs*clamp(.62*(near.b-.5)+.34*(micro.b-.5),-.26,0.);
 color*=1.-wall*(1.-frac)*(.075+.055*vein);
 n=normalize(mix(n,n0,.36*polished)+vec3f((near.rg-.5)*crest*.87,0.));
 let gloss=.017+.017*moist+.027*tyre+.082*damp+.044*(1.-relief18.b);
 let base=lit(p,n,color,ao,vis,gloss*(1.-.32*crest-.30*crumbs)*(1.-.35*frac)+.049*polished*(1.-.5*frac));
 let shaded=vec4f(pooled(base.rgb,p,normalize(f.eye.xyz-p),cover,near.b,vis),1.);
 if(survey.brush.z>0.&&abs(survey.brush.w)>.01){
  return vec4f(guideBrush(p,px,shaded.rgb),1.);
 }
 return shaded;
}

// The aggregate proxy uses one shared unit mesh and packed per-clump motion samples.
struct ChipOut {
 @builtin(position) pos:vec4f, @location(0) point:vec3f, @location(1) n:vec3f,
 @location(2) albedo:vec3f, @location(3) local34:vec3f
}
fn orient(v:vec3f,a:f32)->vec3f{
 return vec3f(v.x*cos(a)-v.y*sin(a),v.x*sin(a)+v.y*cos(a),v.z);
}
fn chipPoint(v:vec3f,b:Clod)->vec3f{
 let size=vec3f(1.1,.872,.57+.23*fract(b.tint.w*1.37));
 return b.center.xyz+orient(v*size,b.tint.w)*b.center.w;
}
@vertex fn chunk(@location(2) v:vec3f,b:Clod)->ChipOut{
 let p=chipPoint(v,b);
 return ChipOut(f.vp*vec4f(p,1),p,normalize(orient(v*vec3f(.85,1.,1.45),b.tint.w)),b.tint.xyz,v*b.center.w+vec3f(.33,.61,.28)*fract(b.tint.r*38.));
}
@vertex fn chunkD(@location(2) v:vec3f,b:Clod)->@builtin(position) vec4f{
 return f.sunvp*vec4f(chipPoint(v,b),1);
}
// All passes use the same rotating solid, including optical depth and class 13.
// The local material coordinates rotate with the clump. No texture swimming.
struct Crumb37 {
 @location(0) anchor:vec4f, @location(1) spin:vec4f, @location(3) detail:vec4f
}
fn spin37(v:vec3f,q:vec4f)->vec3f {
 return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);
}
fn clast37(v:vec3f,d:vec4f)->vec3f {
 let k=fract(d.x*vec3f(1.,9.837,17.41));
 let axis=vec3f(.93,.85,.73)+k*vec3f(.33,.39,.39);
 let crimp=dot(v,vec3f(1.14,.731,1.317)+k*3.);
 let rim=fract(crimp*7.63)*.116+.945;
 return v*axis*rim;
}
@vertex fn grain37(@location(2) vertex:vec3f,g:Crumb37)->ChipOut{
 let v=clast37(vertex,g.detail);
 let p=g.anchor.xyz+spin37(v,g.spin)*g.anchor.w;
 let normal=normalize(spin37(v,g.spin));
 let broken=min(g.detail.w,1.);
 let dry=fract(11.83*g.detail.x);
 let rind=mix(vec3f(.439,.291,.186),vec3f(.633,.461,.298),dry);
 let pocket=smoothstep(.36,.91,length(v));
 let c=rind*g.detail.y*(1.-.13*broken-.13*g.detail.z)*(.75+.38*pocket);
 return ChipOut(f.vp*vec4f(p,1),p,normal,c,v*g.anchor.w+vec3f(.6,1.46,2.2)*g.detail.x);
}
@vertex fn grain37D(@location(2) v:vec3f,g:Crumb37)->@builtin(position) vec4f{
 let p=g.anchor.xyz+spin37(clast37(v,g.detail),g.spin)*g.anchor.w;
 return f.sunvp*vec4f(p,1);
}
fn clodColor(s:ChipOut)->vec4f{
 let q=cross(dpdy(s.point),dpdx(s.point));
 let gn=q*inverseSqrt(max(1e-13,dot(q,q)));
 let n=normalize(mix(s.n,gn*sign(dot(gn,s.n)),.215));
 let wet=clamp(f.wx.x,0.,1.);
 let uv=s.local34.xz+s.local34.y*vec2f(.596,.764);
 let lod=clamp(log2(1287.*max(.0001,length(fwidth(s.point)))),0.,9.);
 let mineral34=textureSampleLevel(worksite18,repeatSampler,uv*1.37,16,lod);
 let rock=textureSampleLevel(worksite18,repeatSampler,uv*1.37,17,lod);
 let tangent=normalize(cross(n,select(vec3f(0.,0.,1.),vec3f(0.,1.,0.),abs(n.z)>.93)));
 let fine=normalize(n+tangent*(rock.r-.54)*.78+cross(n,tangent)*(rock.g-.54)*.78);
 let tone=vec3f(.96,.852,.741)*mineral34.rgb*(.82+.28*mineral34.a);
 let albedo=mix(s.albedo*vec3f(.94,1.02,1.06),tone,.51)*mix(vec3f(1.),vec3f(.63,.665,.71),.72*wet);
 return lit(s.point,fine,albedo,(.72+.23*max(0.,fine.z))*(.73+.27*mineral34.a),shade(s.point,n),.019+.030*wet);
}
struct Cloud {
 @builtin(position) pos:vec4f, @location(0) uv:vec2f, @location(1) tint:vec4f,
 @location(2) light:vec2f
}
@vertex fn plume(@builtin(vertex_index) i:u32,d:Clod)->Cloud{
 let a=array<vec2f,6>(vec2f(-1,-1),vec2f(1,-1),vec2f(1,1),vec2f(-1,-1),vec2f(1,1),vec2f(-1,1));
 let uv=a[i];let p=d.center.xyz+(uv.x*f.right.xyz+uv.y*f.up.xyz*.79)*d.center.w;
 // Soft light varies across a puff. Evaluate it at the four corners
 // instead of running the shadow filter at every transparent sample.
 let sun=shade(p*.63+d.center.xyz*.37,vec3f(0.,0.,1.));
 let forward=max(0.,dot(f.light.xyz,normalize(p-f.eye.xyz)));
 return Cloud(f.vp*vec4f(p,1),uv,d.tint,vec2f(sun,forward));
}
@fragment fn haze(q:Cloud)->@location(0) vec4f{
 let u=orient(vec3f(q.uv,0.),q.tint.z).xy;
 let w=u+vec2f(.11,-.085)*sin(q.tint.y*3.);
 let wide=textureSample(mineral,repeatSampler,w*.126+q.tint.y);
 let fold=textureSample(mineral,repeatSampler,w*.329-vec2f(q.tint.y*.31,.037*q.tint.z)).b;
 let field=clamp(.5+(wide.b-.5)*1.39+(fold-.5)*.66,0.,1.);
 let billow=1.-smoothstep(.01,1.,dot(q.uv,q.uv)+.32*(field-.5));
 let sky=q.light.x;
 let facing=q.light.y;
 let edge=.19*facing*facing*sky;
 let color=mix(vec3f(.60,.516,.41),vec3f(.87,.752,.584),q.tint.x);
 let warm=color*(.59+.41*sky+edge)+vec3f(.046,.059,.078)*(1.-sky);
 let opacity=(1.-.79*f.wx.y)*q.tint.w*billow*(.34+field*1.34);
 return vec4f(warm,opacity);
}

@fragment fn earth(s:Surface)->@location(0) vec4f{return vec4f(earthColor(s).rgb,dot(f.fwd.xyz,s.point-f.eye.xyz));}
@fragment fn clod(s:ChipOut)->@location(0) vec4f{return vec4f(clodColor(s).rgb,dot(f.fwd.xyz,s.point-f.eye.xyz));}
@fragment fn captureEarth(s:Surface)->@location(0) vec4u{
 return vec4u(pack4x8unorm(earthColor(s)),bitcast<u32>(dot(f.fwd.xyz,s.point-f.eye.xyz)),2u<<24u,0u);
}
@fragment fn captureClod(s:ChipOut)->@location(0) vec4u{
 return vec4u(pack4x8unorm(clodColor(s)),bitcast<u32>(dot(f.fwd.xyz,s.point-f.eye.xyz)),13u<<24u,0u);
}

// A deforming free surface inside the bucket. The material coordinates
// travel with the flow, not with the camera. Heights are in metres.
struct Load38 {
 @location(0) point:vec4f, @location(1) normal:vec4f, @location(2) uvw:vec4f
}
// A separate strip spans the region below grid resolution at the steel.
// The whole bank shares its scanned albedo, contact darkening and normals.
// Transport only the loose mineral detail with the measured surface speed.
@vertex fn roll39(m:Load38)->Surface{
 let p=m.point.xyz;
 let st=clamp(vec2u(clamp(round(p.xy/.14+100.),vec2f(0.),vec2f(200.))),vec2u(0u),vec2u(200u));
 let k=st.x+201u*st.y;
 let strength=smoothstep(.0001,.042,m.point.w);
 let a=vec4f(p.z-initial[k],max(activity[k],strength),.016,initial[k]);
 return Surface(f.vp*vec4f(p,1.),p,m.normal.xyz,a,vec4f(m.uvw.xy,(m.normal.w-1.)*strength,m.point.w));
}
@fragment fn captureRoll39(s:Surface)->@location(0) vec4u{
 return vec4u(pack4x8unorm(earthColor(s)),bitcast<u32>(dot(f.fwd.xyz,s.point-f.eye.xyz)),13u<<24u,0u);
}
@vertex fn bowl38(m:Load38)->ChipOut{
 return ChipOut(f.vp*vec4f(m.point.xyz,1),m.point.xyz,m.normal.xyz,vec3f(m.normal.w,m.uvw.w,m.point.w),m.uvw.xyz);
}
@vertex fn bowlD38(m:Load38)->@builtin(position) vec4f{
 return f.sunvp*vec4f(m.point.xyz,1);
}
fn soilSkin38(s:ChipOut)->vec4f{
 let n=normalize(s.n);
 let v=s.local34;
 // Choose local projections separately. Combining the coordinates
 // before sampling produces a nearly singular map on steep banks.
 let uv=vec2f(v.x+.27*v.y,v.y-.19*v.x);
 let uv2=vec2f(v.z-.46*v.y,v.y+.36*v.z);
 let steep=1.-smoothstep(.43,.84,s.albedo.y);
 let pitch=max(.00001,length(fwidth(s.point)));
 let lod=clamp(log2(1240.*pitch),0.,9.);
 let field=mix(textureSampleLevel(mineral,repeatSampler,uv*.72,lod-.90),
               textureSampleLevel(mineral,repeatSampler,uv2*.67,lod-.90),steep);
 let fine=mix(textureSampleLevel(mineral,repeatSampler,uv*2.17,lod),
              textureSampleLevel(mineral,repeatSampler,uv2*1.94,lod),steep);
 let cl=mix(textureSampleLevel(worksite18,repeatSampler,uv*1.76,16,lod-.32),
            textureSampleLevel(worksite18,repeatSampler,uv2*1.68,16,lod-.32),steep);
 let pores=mix(textureSampleLevel(worksite18,repeatSampler,uv*1.76,17,lod-.32),
               textureSampleLevel(worksite18,repeatSampler,uv2*1.68,17,lod-.32),steep);
 let pockets=.39*field.b+.36*fine.b+.25*cl.a;
 let t=normalize(cross(n,select(vec3f(0.,0.,1.),vec3f(0.,1.,0.),abs(n.z)>.93)));
 let dl=(field.rg-.5)*1.98+(fine.rg-.5)*1.08+(pores.rg-.5)*1.68;
 let nn=normalize(n+t*dl.x+cross(t,n)*dl.y);
 let moist=clamp(.15+.75*f.wx.x,0.,1.);
 let grains=mix(vec3f(.312,.245,.198),vec3f(.665,.544,.428),pockets);
 let brown=mix(grains,cl.rgb*vec3f(.919,.857,.792),.55);
 let contact=mix(textureSampleLevel(worksite18,repeatSampler,uv*.931,2,lod-.57),
                 textureSampleLevel(worksite18,repeatSampler,uv2*.957,2,lod-.57),steep);
 let hue=clamp(contact.rgb/vec3f(.325,.288,.232),vec3f(.31),vec3f(1.61));
 let color=mix(brown,contact.rgb*1.29,.34)*(.44+.56*hue)*(1.-.23*moist)*clamp(1.+(pockets-.55)*1.23,.53,1.32);
 let occlude=s.albedo.x*(.73+.33*pockets)*(.93+.07*smoothstep(.018,.075,s.albedo.z));
 return lit(s.point,nn,color,occlude,shade(s.point,n),.012+.017*moist);
}
@fragment fn bowlColor38(s:ChipOut)->@location(0) vec4f{
 if(s.albedo.z<.0017){discard;}
 return vec4f(soilSkin38(s).rgb,dot(f.fwd.xyz,s.point-f.eye.xyz));
}
@fragment fn captureBowl38(s:ChipOut)->@location(0) vec4u{
 if(s.albedo.z<.0017){discard;}
 return vec4u(pack4x8unorm(soilSkin38(s)),bitcast<u32>(dot(f.fwd.xyz,s.point-f.eye.xyz)),13u<<24u,0u);
}

// A packet carries a small neighborhood of grains. Project distinct
// sub-centimetre grains with stable 3D offsets. Their radii, shading and
// occlusion remain in world units even in close-up sensor views.
struct Silt38 {
 @builtin(position) position:vec4f, @location(0) coords:vec2f,
 @location(1) ink:vec3f, @location(2) depth:f32, @location(3) sun:vec3f
}
@vertex fn sand38(@builtin(vertex_index) v:u32,d:Clod,@location(2) scatter:vec4f)->Silt38{
 let corners=array<vec2f,4>(vec2f(-1,-1),vec2f(1,-1),vec2f(-1,1),vec2f(1,1));
 let uv=corners[v%4u];
 let seed=fract(d.tint.y*vec3f(2.37,23.23,13.13)+scatter.xyz*vec3f(.37,.59,.64));
 let angle=d.tint.z+scatter.z*5.34;
 let unit=orient(scatter.xyz+(.35*seed-.175)*(1.-scatter.w),angle);
 let grounded=d.tint.w<0.;
 let local=vec3f(unit.xy,unit.z*select(1.25,.26,grounded));
 let p=d.center.xyz+local*(abs(d.tint.w)*d.center.w*5.4);
 let exposed=select(1.,smoothstep(.33,.51,-d.tint.w),grounded&&v>=16u);
 let r=d.center.w*scatter.w*(.78+.58*seed.x)*exposed;
 let o=p+r*(uv.x*f.right.xyz+uv.y*(.78+.24*seed.z)*f.up.xyz);
 let sl=f.sunvp*vec4f(p,1);
 let st=sl.xyz/sl.w;
 let sun=textureSampleCompareLevel(depthMap,shadeSampler,vec2f(.5+.5*st.x,.5-.5*st.y),st.z-.00031);
 let beam=vec3f(dot(f.light.xyz,f.right.xyz),dot(f.light.xyz,f.up.xyz),-dot(f.light.xyz,f.fwd.xyz));
 let tone=d.tint.x*(.74+.44*seed.y);
 let earth=mix(vec3f(.431,.295,.192),vec3f(.611,.451,.308),seed.z)*tone*(1.-.31*f.wx.x);
 return Silt38(f.vp*vec4f(o,1),uv,earth,dot(f.fwd.xyz,p-f.eye.xyz),beam*sun);
}
fn sandColor38(s:Silt38)->vec4f{
 let r=dot(s.coords,s.coords);
 if(r>1.){discard;}
 let n=vec3f(s.coords,sqrt(max(0.,1.-r)));
 let sun=clamp(.33*length(s.sun)+.67*dot(n,s.sun),0.,1.)*(1.-.74*f.wx.z);
 let light=mix(vec3f(.556,.584,.645),vec3f(.78,.794,.802),f.wx.z)+vec3f(.69,.594,.47)*sun;
 return vec4f(s.ink*light*(1.-.104*r),s.depth);
}
@fragment fn silk38(s:Silt38)->@location(0) vec4f{return sandColor38(s);}
@fragment fn captureSand38(s:Silt38)->@location(0) vec4u{
 return vec4u(pack4x8unorm(vec4f(sandColor38(s).rgb,1.)),bitcast<u32>(s.depth),13u<<24u,0u);
}
