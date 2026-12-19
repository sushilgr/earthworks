// Earthworks • metres, Z up. sRGB output to the browser's UNORM canvas.
struct Frame {
  vp: mat4x4f, sunvp: mat4x4f, eye:vec4f, right:vec4f, up:vec4f, fwd:vec4f,
  light:vec4f, ball:vec4f, site:vec4f, anchor:mat4x4f, wx:vec4f, wind:vec4f, cars:array<vec4f,3>, wheels:array<vec4f,12>
}
struct Body { position:vec4f, q:vec4f, extra:vec4f }
@group(0) @binding(0) var<uniform> f: Frame;
@group(0) @binding(1) var<storage,read> rigs:array<mat4x4f>;
@group(0) @binding(2) var<storage,read> blocks:array<Body>;
@group(1) @binding(0) var depthMap:texture_depth_2d;
@group(1) @binding(1) var shadeSampler:sampler_comparison;
@group(1) @binding(2) var cement:texture_2d<f32>;
@group(1) @binding(3) var clay:texture_2d<f32>;
@group(1) @binding(4) var repeatSampler:sampler;
@group(1) @binding(6) var worksite18:texture_2d_array<f32>;
@group(1) @binding(5) var finishes:texture_2d_array<f32>;
@group(1) @binding(7) var yardRadiance:texture_cube<f32>;
struct VOut {
 @builtin(position) pos:vec4f, @location(0) world:vec3f, @location(1) normal:vec3f,
 @location(2) paint:vec3f, @location(3) uv:vec2f, @location(4) local:vec3f,
 @location(5) @interpolate(flat) tag:vec4f
}
struct Part { @location(0) p:vec3f, @location(1) n:vec3f, @location(2) color:vec3f, @location(3) id:f32 }
struct Stone { @location(0) p:vec3f, @location(1) n:vec3f, @location(2) uv:vec2f, @location(3) tag:vec4f }
fn rotate(q:vec4f,p:vec3f)->vec3f {return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);}
@vertex fn rig(a:Part)->VOut{
 let m=rigs[u32(a.id)];let p=(m*vec4f(a.p,1)).xyz;
 return VOut(f.vp*vec4f(p,1),p,normalize((m*vec4f(a.n,0)).xyz),a.color,a.p.xz,a.p,vec4f(10,a.id,0,0));
}
fn harborPose(a:Part)->vec3f{
 let phase=f32((u32(a.id)-8192u)>>4u)*1.763;
 let t=f.eye.w;
 let tide=.041*sin(t*1.68+phase)+.016*sin(t*2.93+phase*.38);
 return a.p+vec3f(0.,0.,tide);
}
@vertex fn yard(a:Part,@builtin(vertex_index) vertex23:u32)->VOut{
 // Intact lots use a compact indexed stream. Reconstruct the exact same
 // face plane and planar coordinates used at cut time by street_skin.js.
 if(a.id>=32.&&a.id<64.){
   let localP=a.p-f.anchor[3].xyz;
   let right=f.anchor[0].xyz;let forward=f.anchor[1].xyz;
   let xy=vec2f(dot(localP,right),dot(localP,forward));
   let horizontal=abs(a.n.z)>.75;
   let side=abs(dot(a.n,right))>abs(dot(a.n,forward));
   let restUV=select(vec2f(select(xy.x,xy.y,side),localP.z),xy,horizontal);
   return VOut(f.vp*vec4f(a.p,1),a.p,a.n,a.color,restUV,a.p,vec4f(a.id-32.,0,-1,0));
 }

 if(a.id>=8192.){
   let p=harborPose(a);
   return VOut(f.vp*vec4f(p,1),p,a.n,a.color,a.p.xz,a.p,vec4f(f32(u32(a.id)&15u),0,0,0));
 }
 // Static tower coordinates use six bits per column in the material slot.
 if(a.id>=6000.&&a.id<6064.){
   return VOut(f.vp*vec4f(a.p,1),a.p,a.n,a.color,a.p.xz,a.p,vec4f(18.,a.id-6000.,0.,0.));
 }
 // Each sector of a chipped stone has six triangles in the shared shard mesh.
 // Face coordinates stay attached even when a piece tumbles off the tipper.
 if(a.id>=6100.&&a.id<8192.){
   let corner=vertex23%3u;
   let slot=vertex23%18u;
   let height=select(select(.62,1.,slot>=11u&&slot!=12u),0.,slot<5u||slot==6u);
   let uv23=vec2f(select(0.,1.,corner==1u),select(0.,1.,corner==2u));
   let seed23=fract(vec2f(.0417,.0631)*f32(vertex23/3u)+vec2f(.247,.131)*a.id);
   return VOut(f.vp*vec4f(a.p,1),a.p,a.n,a.color,uv23*.111+seed23,vec3f(uv23,height),vec4f(19.,a.id-6100.,0.,0.));
 }
 if(a.id>=64.){
   let code=u32(a.id)-64u;
   let bay=vec2f(f32(code&63u),f32(code>>6u));
   return VOut(f.vp*vec4f(a.p,1),a.p,a.n,a.color,bay,a.p,vec4f(14.,0.,0.,0.));
 }
 if(a.id==14.){
   let bay=vec2f(select(a.p.x,a.p.y,abs(a.n.x)>.5)/1.72,a.p.z/3.5);
   return VOut(f.vp*vec4f(a.p,1),a.p,a.n,a.color,bay,a.p,vec4f(14.,0,0,0));
 }
 return VOut(f.vp*vec4f(a.p,1),a.p,a.n,a.color,a.p.xz,a.p,vec4f(a.id,0,0,0));
}
// The street skin encodes RGB separately from the packed body and surface
// IDs. All its vertices are clipped into the rest space of one panel.
struct Street { @location(0) p:vec3f, @location(1) n:vec3f, @location(2) color:vec3f, @location(3) data:vec3f }
fn streetPosition(a:Street,b:Body)->vec3f{
 let loose=b.extra.y>.5;
 let local=select(a.p,a.p*.985,loose);
 return (f.anchor*vec4f(rotate(b.q,local)+b.position.xyz,1)).xyz;
}
@vertex fn decor(a:Street)->VOut{
 let b=blocks[u32(a.data.x)>>5u];
 let p=streetPosition(a,b);
 let n=(f.anchor*vec4f(rotate(b.q,a.n),0)).xyz;
 let color=a.color*(1.-.105*b.position.w-.075*b.extra.y);
 return VOut(f.vp*vec4f(p,1),p,n,color,a.data.yz,a.p,vec4f(f32(u32(a.data.x)&31u),f32(u32(a.data.x)>>5u),-1,b.extra.y));
}
@vertex fn decorD(a:Street)->@builtin(position) vec4f{
 return f.sunvp*vec4f(streetPosition(a,blocks[u32(a.data.x)>>5u]),1);
}
// The outer ring has a matching sign on contiguous core and lip vertices.
// At rest the front is continuous. Local crushing knocks out a small wedge,
// then roughens the exposed section when the piece leaves its supports.
fn brokenSurface(a:Stone,b:Body)->vec3f{
 let p=a.p;
 let loose=b.extra.y>.5;
 let rim=a.tag.z<0.;
 if((!loose&&(!rim||b.position.w<.008))||a.tag.x==3.||a.tag.x==7.){return p;}
 let seed=a.tag.y*1.79;
 let phase=dot(p,vec3f(29.,19.,37.))+seed;
 let chip=.5+.5*sin(phase);
 let flank=.5+.5*sin(dot(p,vec3f(43.,31.,-17.))-seed*.7);
 let gouge=smoothstep(.035,.95,b.position.w);
 let m=select(.0,.93,loose);
 let short=clamp(length(p.xz)*3.3,.33,1.);
 let relief=gouge*short*(.004+.022*chip*chip+.024*flank*flank*chip)*select(0.,1.,rim);
 let w=1.-m*(.004+.030*flank+.091*flank*flank*chip)*min(1.,.276/max(.001,length(p)));
 let edge=1.-relief*min(4.,.31/max(.001,length(p.xz)));
 return vec3f(p.x*w*edge+m*.042*p.y*sin(seed),p.y*(1.-.052*m*flank*chip)+relief,p.z*w*edge+m*.037*p.y*cos(seed));
}
@vertex fn stone(a:Stone)->VOut{
 let b=blocks[u32(a.tag.y)];let p=(f.anchor*vec4f(rotate(b.q,brokenSurface(a,b))+b.position.xyz,1)).xyz;
 return VOut(f.vp*vec4f(p,1),p,(f.anchor*vec4f(rotate(b.q,a.n),0)).xyz,vec3f(select(abs(a.tag.z),select(0.,1.,a.tag.z<0.),a.tag.w==5.),b.position.w,b.extra.y),a.uv,a.p,vec4f(20.+a.tag.x,a.tag.y,a.tag.w,b.extra.w));
}
@vertex fn rigD(a:Part)->@builtin(position) vec4f{return f.sunvp*rigs[u32(a.id)]*vec4f(a.p,1);}
@vertex fn yardD(a:Part)->@builtin(position) vec4f{
 if(a.id>=8192.){return f.sunvp*vec4f(harborPose(a),1);}
 return f.sunvp*vec4f(a.p,1);
}
@vertex fn stoneD(a:Stone)->@builtin(position) vec4f{
 let b=blocks[u32(a.tag.y)];return f.sunvp*f.anchor*vec4f(rotate(b.q,brokenSurface(a,b))+b.position.xyz,1);
}
fn hash(v:vec2f)->f32 {
 var p=fract(vec3f(v.xyx)*vec3f(.1031,.1030,.0973));
 p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
}
fn noise(p:vec2f)->f32{
 let i=floor(p);let t=fract(p);let w=t*t*(3.-2.*t);
 return mix(mix(hash(i),hash(i+vec2f(1,0)),w.x),mix(hash(i+vec2f(0,1)),hash(i+1.),w.x),w.y);
}
// Compact rest-space 3D field. No stretched polar directions on the
// ball and no second set of UV seams on the impact surface.
fn oxideGrain34(p:vec3f)->f32{
 let k=floor(p.z);let t=fract(p.z);let v=p.xy+vec2f(83.,47.)*k;
 return mix(noise(v),noise(v+vec2f(83.,47.)),t*t*(3.-2.*t));
}
fn shadow(p:vec3f,n:vec3f)->f32{
 let s=f.sunvp*vec4f(p+n*.014,1);let uv=s.xy*vec2f(.5,-.5)+.5;
 let w=1.-smoothstep(.88,.998,max(abs(s.x),abs(s.y)));
 let z=s.z-.000185;
 var a=textureSampleCompareLevel(depthMap,shadeSampler,uv,z,vec2i(0,0));
 if(f.light.w>.5){
  // Fractional taps at two angles break the repeated staircase on
  // mullions. Preserve firm contact while widening distant penumbrae.
  let m=1./vec2f(textureDimensions(depthMap));
  let r=1.04+.31*smoothstep(2.,16.,distance(p,f.eye.xyz));
  let x=m*vec2f(.887,.383)*r;let y=m*vec2f(-.383,.887)*r;
  a=(a*1.21+textureSampleCompareLevel(depthMap,shadeSampler,uv+x,z)
   +textureSampleCompareLevel(depthMap,shadeSampler,uv+y,z)
   +textureSampleCompareLevel(depthMap,shadeSampler,uv-x,z)
   +textureSampleCompareLevel(depthMap,shadeSampler,uv-y,z))*.1919386;
 }
 return mix(1.,a,w);
}
fn facade(uv:vec2f,base:vec3f,px:f32,unit:vec2f)->vec3f {
 let row=floor(uv.y/unit.y);
 let p=uv/unit+vec2f(.5*(row-2.*floor(row*.5)),0.);
 let edge=(.5-abs(fract(p)-.5))*unit;
 let d=min(edge.x,edge.y);let w=min(.08,px*.55);
 let bond=1.-smoothstep(.0045-w,.006+w,d);
 let variation=hash(floor(p));
 let c=base*(.78+.41*variation)*select(vec3f(1.),vec3f(1.,1.07-.15*variation,.96+.08*variation),unit.x<.35);
 let mortar=vec3f(.66,.606,.525);
 let m=mix(mix(c,mortar,bond*.76),base*1.035,smoothstep(.016,.069,px));
 return m*(.90+.14*noise(uv*25.)+.08*noise(uv*97.));
}
fn horizon(dir:vec3f)->vec3f{
 let sun=pow(max(0.,dot(dir,f.light.xyz)),16.);
 let band=smoothstep(-.07,.53,dir.z);
 let clear=mix(vec3f(.937,.856,.754),vec3f(.298,.508,.724),band);
 let cloudy=mix(vec3f(.699,.764,.801),vec3f(.296,.381,.473),band);
 return mix(clear,cloudy,f.wx.z)+vec3f(.285,.196,.103)*sun*(1.-.85*f.wx.z);
}
// Surface maps are projected in the unbroken building frame. Tangents
// follow the current fragment via its actual screen-space derivatives.
struct SurfaceSample { color:vec3f, normal:vec3f, occ:f32, rough:f32 }
fn masonrySample(index:i32,base:vec3f,normal:vec3f,uv:vec2f,
                   du:vec2f,dv:vec2f,dx:vec3f,dy:vec3f)->SurfaceSample{
 let widths=array<f32,7>(2.,1.5,2.,1.8,3.,2.,2.71);
 let average=array<vec3f,7>(vec3f(.636,.559,.463),vec3f(.529,.425,.338),vec3f(.462,.450,.390),vec3f(.669,.616,.470),vec3f(.676,.456,.326),vec3f(.526,.484,.433),vec3f(.552,.524,.438));
 let center=array<vec2f,7>(vec2f(.493,.508),vec2f(.423,.429),vec2f(.500),vec2f(.500),vec2f(.500),vec2f(.500,.498),vec2f(.500,.498));
 let freq=vec2f(1.,-1.)/widths[index];
 let offset=fract(f.site.z*vec2f(.258453,.173202));
 let coord=uv*freq+offset;
 let a=textureSampleGrad(finishes,repeatSampler,coord,index*2,du*freq,dv*freq);
 let b=textureSampleGrad(finishes,repeatSampler,coord,index*2+1,du*freq,dv*freq);
 let sg=sign(du.x*dv.y-du.y*dv.x);
 let T=(dx*dv.y-dy*du.y)*sg;let B=(dy*du.x-dx*dv.x)*sg;
 let slope=(b.rg-center[index])*select(1.38,1.85,index!=0);
 let heightDir=T*(slope.x*inverseSqrt(max(1e-18,dot(T,T))))+B*(slope.y*inverseSqrt(max(1e-18,dot(B,B))));
 let n=normalize(normal+heightDir);
 let mean=average[index];
 let dye=mix(base,mean,select(.31,.59,index>=4));
 let hue=a.rgb/max(mean,vec3f(.18));
 let mineral=clamp(dye*(1.+(hue-1.)*select(1.15,.81,index==0)),vec3f(.035),vec3f(.93));
 let efflorescence=smoothstep(.77,.96,a.g)*select(.20,.52,index==0);
 return SurfaceSample(mix(mineral,a.rgb,efflorescence),n,.42+.58*a.a,clamp(b.b,.21,.96));
}

// Cast the reflection ray to an approximate yard enclosure. The shift
// keeps the sill and roof line moving across curved panels as the eye moves.
// Outside the yard fall back smoothly to an unprojected distant direction.
fn harborRadiance(p:vec3f,r:vec3f,rough:f32)->vec3f{
 let center=vec3f(0.,.25,3.62);
 let box=vec3f(18.,12.8,14.3);
 let local=p-center;
 let plane=select(vec3f(-18.,-17.,0.),vec3f(18.,10.,17.92),r>vec3f(0.));
 let times=(plane-p)*sign(r)/max(abs(r),vec3f(.0001));
 let dist=clamp(min(times.x,min(times.y,times.z)),.12,48.);
 let amount=1.-smoothstep(.66,1.13,max(abs(local.x)/box.x,max(abs(local.y)/box.y,abs(local.z)/box.z)));
 let lookup=mix(r,normalize(local+dist*r+vec3f(.000003)),amount*.88);
 return textureSampleLevel(yardRadiance,repeatSampler,lookup.xzy,clamp(rough*6.4-.43,0.,6.)).rgb;
}

// Direct GGX with a Schlick Fresnel term. The broad horizon reflection stands
// in for the surrounding port and the underside receives a weaker soil bounce.
fn painted18(c:vec3f,p:vec3f,N:vec3f,V:vec3f,occ:f32,roughness:f32,metal:f32,vis:f32)->vec3f{
 let L=f.light.xyz;let H=normalize(L+V);let nv=max(.045,dot(N,V));let nl=max(0.,dot(N,L));
 let nh=clamp(dot(N,H),0.,1.);let vh=clamp(dot(V,H),0.,1.);
 let r=clamp(roughness,.205,.984);let a=r*r;let a2=a*a;
 let k=(r+1.)*(r+1.)*.125;let d=nh*nh*(a2-1.)+1.;
 let ggx=a2/(max(.00001,d*d)*max(.008,4.*mix(nv,1.,k)*mix(nl,1.,k)));
 let albedo=c*c;let f0=mix(vec3f(.033),albedo,metal);
 let F=f0+(1.-f0)*pow(1.-vh,5.);
 let fres=f0+(max(f0,vec3f(1.-r))-f0)*pow(1.-min(nv,1.),5.);
 let ray=reflect(-V,N);let env=horizon(ray);
 let bounce=mix(vec3f(.078,.060,.048),env*env,smoothstep(-.28,.48,ray.z));
 let direct=vec3f(1.82,1.43,1.08)*min(vec3f(3.5),ggx*F)*nl*vis*(1.-.93*f.wx.z)*cloud18(p);
 let light=daylight18(p,N,vis);
 let body=albedo*light*light*(1.-metal)*(1.-fres);
 var environment=bounce;
 if(r<.76&&f.wind.w>.5){
   let reflected=harborRadiance(p,ray,r);
   let specularWeight=(1.-smoothstep(.23,.8,r))*(.84+.13*metal);
   environment=mix(bounce,reflected*reflected,specularWeight);
 }
 // A second, tighter reflection lobe on intact enamel, rubbed edges and rods.
 // Its attenuation follows cloud coverage, occlusion and Fresnel incidence.
 let specMask=1.-smoothstep(.43,.78,r);
 let coatPower=mix(85.,420.,specMask);
 let clearcoat=(.038+.962*pow(1.-vh,5.))*(coatPower+2.)*.115*pow(nh,coatPower);
 let solarCoat=vec3f(1.,.827,.582)*clearcoat*specMask*vis*nl*cloud18(p)*(1.-.94*f.wx.z);
 let brightSky=pow(max(0.,dot(ray,normalize(vec3f(-.63,.36,.49)))),18.);
 let reflection=mix(environment,environment+vec3f(.96,.96,.88)*brightSky, .58*specMask);
 let reflectedLight=reflection*fres*(1.49-1.076*r);
 return sqrt(max(vec3f(0.),(body+reflectedLight)*occ*occ+(direct+solarCoat)*occ));
}
// The rig stream always carries tag 10. Wall tags begin at 20.
// With a constant family Metal can remove whole unrelated finish trees.
// Family 3 is the exterior stream (yard and decor). Its tags cover
// scenery, attached street skins, drums and chipped stone, all under 20.
// Only rig vertices have tag 10. Keep the generic path for sensors.
override family35:u32=0u;
fn opaqueColor(s:VOut)->vec4f{
 let p=s.world;let n0=normalize(s.normal);
 let g=cross(dpdy(p),dpdx(p));
 let gn=g*inverseSqrt(max(1e-15,dot(g,g)));
 var n=select(n0,gn*sign(dot(gn,n0)),s.tag.x>=20.&&s.tag.x<30.&&s.paint.z>.5);
 let view=normalize(f.eye.xyz-p);let dist=distance(f.eye.xyz,p);
 let sun=f.light.xyz;let local=s.local;let tag=select(i32(round(s.tag.x)),10,family35==1u);let face=i32(round(s.tag.z));
 let uv=s.uv;let wx=max(.00001,length(fwidth(uv)));let px=max(.00001,length(fwidth(p)));
 let yz=select(p.xz,p.yz,abs(n.x)>abs(n.y));
 let streetArt=face== -1;
 let worldUV=select(select(yz,p.xy,abs(n.z)>.75),uv,streetArt);
 let dx12=dpdx(p);let dy12=dpdy(p);let uvx=dpdx(uv);let uvy=dpdy(uv);
 let noiseUV=select(worldUV,uv,tag>=20);
 let projected=streetArt||tag>=20;
 let grain=mix(hash(floor(noiseUV*205.)),.5,smoothstep(.009,.049,px));
 var c=s.paint;var spec=.032;var power=32.;var ao=1.;var sheen=0.;var bump=0.;
 var metallic18=0.;var rough18=.79;
 let localFace=abs(cross(dpdx(local),dpdy(local)));
 let machineUV=select(select(local.xz,local.yz,localFace.x>localFace.y),local.xy,localFace.z>max(localFace.x,localFace.y));
 if((family35==0u||family35==3u)&&tag==14){
   // Cut stone spandrels, deep reveals and varied apartment blinds.
   // The analytic filter converges to the façade average down the river.
   if(abs(n.z)<.5){
     let idx=floor(uv);let cell=fract(uv);
     let wall=hash(vec2f(floor(dot(p.xy,n.xy)*6.+.5),22.));
     let office=step(.53,wall);
     let room=hash(idx+vec2f(92.*wall,21.));
     let bay=abs(cell-.5);
     let halfSize=mix(vec2f(.309,.276),vec2f(.434,.352),office);
     let edge=min(halfSize.x-bay.x,1.82*(halfSize.y-bay.y));
     let w=clamp(.55*wx,.009,.22);
     let pane=smoothstep(-w,w,edge);
     let skyBand=reflect(-view,n).z;
     let glass=mix(vec3f(.122,.181,.216),vec3f(.405,.523,.561),.47*room+.51*smoothstep(-.1,.31,skyBand));
     let blind=step(.64,room)*smoothstep(.57-w,.57+w,cell.y+room*.23);
     let shade=mix(glass,vec3f(.61,.54,.41),blind*.7);
     let rail=1.-smoothstep(.012,.037+w,bay.x);
     let lip=smoothstep(.05,.18,edge);
     let wallTone=c*(.87+.18*hash(vec2f(idx.x,wall))+.125*smoothstep(.865,.95,cell.y));
     let sill=(1.-smoothstep(.012,.06+w,abs(halfSize.y+cell.y-.5)))*step(bay.x,halfSize.x+.035);
     let full=mix(wallTone,shade*(.68+.32*lip)+rail*c*.28,pane)+.135*sill;
     c=mix(full,mix(c,vec3f(.26,.344,.385),.35+.21*office),smoothstep(.15,.83,wx));
     spec=.085*pane;sheen=.094*pane;
   }else{
     c*=.74+.14*noise(worldUV*.74)+.045*grain;
   }
 }else if((family35==0u||family35==3u)&&tag==19){
   // Shadow-map contact on the pavement, plus a short ambient falloff at
   // the fractured foot. Lifted chips lose their road-contact darkening.
   let base23=1.-smoothstep(-.016,.067,p.z);
   let foot23=1.-smoothstep(.0,.81,local.z);
   let fleck23=mix(noise(uv*86.),.5,smoothstep(.005,.023,wx));
   let grit23=textureSampleLevel(cement,repeatSampler,uv*1.18,clamp(log2(wx*610.),0.,9.));
   let wet23=f.wx.x;
   c*=(.69+.41*grit23.g+.17*fleck23+.098*grain)*(1.-.22*wet23);
   ao*=(1.-.13*foot23-.29*base23)*(.92+.08*max(n.z,0.));
   bump=(grit23.a-.5)*.071+.065*(fleck23-.5);
   spec=.024+.084*wet23;power=19.+32.*wet23;
 }else if(family35==2u||(family35==0u&&tag>=20)){
   let k=tag-20;
   let street=f.site.w>.5;
   let red=f.site.x<.5;
   let brown=f.site.x>1.5;
   let warm=select(vec3f(.692,.588,.446),vec3f(.709,.376,.269),red);
   let masonry=select(warm,vec3f(.477,.255,.180),brown);
   let castStone=select(vec3f(.716,.671,.566),vec3f(.610,.521,.448),brown);
   let oxide=select(vec3f(.214,.284,.279),vec3f(.321,.235,.18),brown);
   c=vec3f(.684,.638,.548);
   if(k==1||k==2){c=vec3f(.68,.65,.589);}
   if(k==4){c=vec3f(.68,.353,.233);}
   if(street){
    if(k==0){c=mix(c,masonry,.39);}
    if(k==4){c=masonry;}
    if(k==1||k==2){c=castStone;}
   }
   if(face==4){
    // Cast limestone, painted steel and the verdigris of pressed-metal caps.
    let stain=noise(uv*vec2f(16.,2.)+f.site.z*.023);
    let tarnish=smoothstep(.58,.91,.72*stain+.28*grain);
    c=castStone*1.1;
    if(k==6||k==8){
     c=mix(oxide,vec3f(.286,.419,.371),tarnish*.58);
     if(k==8){c*=1.34;}
     spec=.14;power=42.;sheen=.066;
    }else if(k==7){
     c=select(vec3f(.166,.181,.174),vec3f(.325,.277,.210),brown);
     c=mix(c,vec3f(.456,.32,.22),tarnish*.44);spec=.18;power=55.;
    }
    c*=s.paint.x*(.845+.18*stain+.115*grain);
    ao*=.86+.14*smoothstep(-.35,.4,n.z);
   }else if(k==3){
     let reflection=reflect(-view,n);
     let pane=floor(uv*vec2f(1./1.18,1./3.12));
     let value=hash(pane+f.site.z*.007);
     c=mix(vec3f(.116,.17,.184),vec3f(.226,.327,.361),value);
     let band=reflection.z+.06*noise(uv*3.)+.19*noise(uv*.86);
     c+=vec3f(.049,.074,.086)*smoothstep(.02,.085,band);
     c+=vec3f(.067,.06,.036)*(1.-smoothstep(.0,.22,abs(band-.06)));
     c*=.86+.19*noise(uv*vec2f(16.,1.5));
     // A coated outer pane, city reflection and imperfect backing.
     // Dirty patches follow the material instead of following the eye.
     let wipe=noise(uv*vec2f(3.4,1.6)+vec2f(11.79,5.42)*value);
     let grit=textureSampleLevel(cement,repeatSampler,uv*.93+value,clamp(log2(px*531.),0.,9.));
     let soil=smoothstep(.47,.91,.45*wipe+.38*grit.g+.28*grit.a);
     let d=normalize(reflection+vec3f(wipe-.45,grit.a-.48,grit.g-.52)*(.017+.044*soil));
     let reflection34=harborRadiance(p,d,.157+.29*soil);
     let angle=1.-clamp(dot(view,n),.0,1.);
     let fres=.28+.56*angle*angle;
     let edge=1.-smoothstep(.012,.097,abs(uv.y-3.12*round(uv.y/3.12)));
     c=mix(c*(.67+.36*value),reflection34*(.72+.39*value),fres);
     c=mix(c,vec3f(.405,.386,.347)*(.81+.4*grit.a),.29*soil+.18*edge);
     sheen=.165;spec=.24;power=93.;
   }else if(face==0||face==5||face==7){
     if(k==4||k==0){
       let mat=select(select(6,3,red),select(4,5,brown),k==4);
       let scan=masonrySample(mat,c,n,uv,uvx,uvy,dx12,dy12);
       c=scan.color;n=scan.normal;ao*=scan.occ;spec=.012+.062*(1.-scan.rough);power=11.+56.*(1.-scan.rough);
     }else{
       let grain19=noise(uv*.91+f.site.z*.016);
       let plank=fract((uv.y+.018*grain19)*1.54);
       let hole=length((fract(uv*vec2f(1.32,1.54))-.5)*vec2f(.76,.65));
       let scan=masonrySample(2,c,n,uv,uvx,uvy,dx12,dy12);
       c=scan.color;n=scan.normal;ao*=scan.occ;spec=.012+.05*(1.-scan.rough);
       c*=.93+.10*noise(uv*2.)+.043*grain;
       c*=1.-((.015+.032*grain19)*(1.-smoothstep(.002,.011+wx,plank))+.24*(1.-smoothstep(.006,.016+wx,hole)))*(1.-smoothstep(.01,.055,wx));
     }
     let patina19=noise(uv*vec2f(.681,.66)+vec2f(.07,.25)*f.site.z);
     c*=.888+.113*patina19+.076*noise(uv*vec2f(2.4,1.1)+patina19)+.035*noise(uv*vec2f(8.5,2.5));
     if(street){
       // Keep the rain trails and soot in rest coordinates after separation.
       let story=fract(uv.y/3.12);
       let apron=smoothstep(.10,.48,story)*(1.-smoothstep(.51,.85,story));
       let drip=noise(uv*vec2f(12.,.73)+f.site.z*.013);
       let runoff=(1.-smoothstep(.015,.255,abs(story-.306)))*drip;
       c*=1.-.12*runoff*patina19-.043*apron*drip;
       let wet=1.-smoothstep(.0,.71,uv.y+.17*drip);
       c=mix(c,c*vec3f(.61,.66,.72),wet);
       if(s.tag.w>.5&&k==1){
        let tar=vec3f(.31,.32,.31)*(.84+.21*grain+.12*drip);
        c=mix(c,tar,smoothstep(.46,.82,n.z)*.78);
       }
     }
     ao*=.77+.23*smoothstep(.03,.48,p.z);
   }else{
     let tile=uv/.55+fract(s.tag.y*.618);
     let lod=clamp(log2(max(.5,wx*750.)),0.,8.);
     var value:vec4f;
     if(k==4){value=textureSampleLevel(clay,repeatSampler,tile,lod);}
     else{value=textureSampleLevel(cement,repeatSampler,tile,lod);}
     c=value.rgb*s.paint.x; bump=(value.a-.5)*.67;
     if(face==3){c*=1.095;}
     if(face==6||face==1){
        let fired=select(vec3f(.584,.544,.484),vec3f(.568,.324,.214),k==4);
        let core=mix(fired,vec3f(.718,.692,.616),smoothstep(.59,.88,value.g)*.57);
        let stone=clamp((value.rgb-.44)*.74+core,vec3f(.072),vec3f(.843));
        let layers=noise(uv*vec2f(7.,13.)+s.tag.y*.29);
        let aggregate=mix(.5,noise(uv*104.+layers*2.),1.-smoothstep(.004,.019,px));
        let spots=smoothstep(.522,.789,aggregate+.19*(layers-.5));
        let weathered=select(.0,.13,face==6);
        c=mix(stone,c,.27+weathered)*s.paint.x*(.80+.32*layers+.16*spots);
        let pits=textureSampleLevel(cement,repeatSampler,uv*3.4+fract(s.tag.y*.518),clamp(log2(px*1900.),0.,9.));
        let T=dx12*uvy.y-dy12*uvx.y;let B=dy12*uvx.x-dx12*uvy.x;
        let normT=T*inverseSqrt(max(1e-18,dot(T,T)));let normB=B*inverseSqrt(max(1e-18,dot(B,B)));
        n=normalize(n+(.47*(pits.a-.5)+.26*(aggregate-.5))*normT+(.39*(layers-.5)+.16*(value.a-.5))*normB);
        // Subsurface aggregate is a volume in the shard's unrotated
        // coordinates. The same inclusions cross the new cut planes,
        // without being stretched over every long triangle of the return.
        if(px<.0145){
          let q=local+vec3f(.812,.412,.371)*s.tag.y;
          let mineral=oxideGrain34(q*24.);
          let cut=oxideGrain34(q*77.+mineral*1.6);
          let pore=oxideGrain34(q*157.);
          let fresh=select(vec3f(.688,.648,.588),vec3f(.584,.359,.252),k==4);
          let sand=mix(fresh,vec3f(.721,.697,.637),smoothstep(.38,.79,mineral)*.61);
          let inclusion=smoothstep(.545,.727,cut+.23*mineral-.09);
          let occlude=1.-.35*(1.-smoothstep(.172,.321,pore));
          let detail=1.-smoothstep(.00055,.0145,px);
          let scrub=clamp((.39+.37*inclusion+.27*mineral)*detail,.0,.84);
          c=mix(c,sand*(.44+.4*mineral+.36*cut+.15*pore)*occlude,scrub);
          n=normalize(n+((cut-.5)*normT*.52+(pore-.5)*normB*.45)*detail);
        }
        spec=.012;power=14.;ao*=.82+.15*layers;
     }
   }
   if(face==2){
     // A desaturated mineral core with soft grey fines at the rim.
     let fines=.7*noise(uv*36.)+.3*noise(uv*119.);
     let cavity=select(vec3f(.338,.325,.302),vec3f(.341,.293,.252),k==4);
     c=cavity*(.81+.32*fines-.12*s.paint.y);spec=.008;sheen=0.;
     if(k==3){c=vec3f(.125,.172,.177);sheen=.085;}
   }
   // Rough, newly exposed edges pick up mineral fines. Project on the
   // body in rest space so a cut board never stretches a facade texel.
   // On a cut lip paint.x interpolates from the intact skin to the
   // shared edge. Keep the dressed face beyond that physically short band.
   // The two banks separate differently as the local bond is spent.
   if(face==5&&s.paint.y>.008){
     let distance34=s.paint.x;
     let damage34=smoothstep(.016,.73,s.paint.y);
     let lost=max(damage34,.66*s.paint.z);
     let slope=abs(dot(n0,gn));
     let mask34=1.-smoothstep(.003,.026,px);
     let seamUV=uv+vec2f(.172,.138)*s.tag.y;
     let grit=textureSampleLevel(cement,repeatSampler,seamUV*3.4,clamp(log2(px*1240.),0.,9.));
     let fleck=textureSampleLevel(worksite18,repeatSampler,seamUV*2.02,16,clamp(log2(px*1780.),0.,9.));
     let tooth=noise(seamUV*73.+.6*grit.a+.83*fleck.g);
     let dry=noise(seamUV*18.3+.46*tooth);
     let scarp=distance34+lost*(.24+.37*dry+.33*tooth+.25*(fleck.g-.35))-.54;
     let edge=smoothstep(.343,.83,scarp);
     let bevel=smoothstep(.58,.90,distance34+.06*dry);
     let scar=lost*clamp(.08*bevel+1.32*(1.-slope)*bevel+edge,0.,.98);
     let brick34=k==4;
     let core=select(vec3f(.644,.593,.523),vec3f(.614,.305,.175),brick34);
     let mortar=mix(core,vec3f(.736,.699,.634),smoothstep(.47,.73,.45*fleck.g+.53*dry+.18*grit.g));
     // Rounded inclusions and pores. Fresh exposed binder remains
     // slightly lighter than a weathered face except in recesses.
     let pit=1.-smoothstep(.11,.32,.52*tooth+.34*dry+.17*grit.a);
     let abrasion=mortar*(.43+.57*grit.g+.32*tooth+.14*grain+.28*fleck.g);
     c=mix(c,abrasion*(1.-.42*pit*mask34),scar);
     let geometry=gn*sign(dot(n0,gn));
     let T=dx12*uvy.y-dy12*uvx.y;
     let B=dy12*uvx.x-dx12*uvy.x;
     let u=T*inverseSqrt(max(1e-18,dot(T,T)));let v=B*inverseSqrt(max(1e-18,dot(B,B)));
     let grainN=u*(tooth-.5)+v*(grit.a-.5);
     n=normalize(mix(n,geometry+mask34*grainN*.93,scar));
     spec*=1.-.81*scar;ao*=1.-.14*scar*(1.-dry);
   }
   // Intact cast work and the brick face retain sub-centimetre mineral
   // roughness at macro camera distances. Keep it quiet at game scale.
   if((face==5||face==7||face==4||face==0)&&k!=7&&k!=6&&k!=8&&px<.009){
     let magnification=1.-smoothstep(.001,.009,px);
     let aggregate34=textureSampleLevel(worksite18,repeatSampler,uv*1.64+.171*fract(f.site.z*.21),16,clamp(log2(px*1210.),0.,9.));
     let stone34=textureSampleLevel(cement,repeatSampler,uv*6.8,clamp(log2(px*2430.),0.,9.));
     let porous=.62*aggregate34.g+.38*stone34.a;
     let cavity34=1.-smoothstep(.182,.34,porous);
     let variation=clamp(.891+.263*porous+.063*(grain-.5)-.22*cavity34,.65,1.165);
     c*=mix(1.,variation,magnification);
     bump+=.147*magnification*(stone34.a-.5);
   }
   if(s.paint.z>.5&&k!=3&&face!=4){
     let gritUV=vec2f(dot(local,vec3f(.79,.574,.225)),dot(local,vec3f(-.11,-.22,1.)))+vec2f(.37,.63)*s.tag.y;
     let gritSample=textureSampleLevel(cement,repeatSampler,gritUV*1.73,clamp(log2(max(.6,px*874.)),0.,8.));
     let fines=gritSample.rgb*select(vec3f(.944,.925,.885),vec3f(.926,.687,.524),k==4);
     let wear=clamp(.16+.24*s.paint.y+.23*gritSample.a,0.,.66);
     c=mix(c,fines,wear*select(.55,.84,face==1||face==6||face==5));bump+=.14*(gritSample.a-.5);
     ao*=.74+.26*smoothstep(.025,.6,p.z);spec*=.57;
   }
   ao*=1.-.07*s.paint.y;
 }else if(family35!=3u&&tag==10){
   let actor=i32(round(f.fwd.w));let joint=i32(round(s.tag.y));
   let ball=actor==8&&joint==3&&abs(length(local)-.65)<.006&&local.z<.632;
   let surf=machineFinish18(c,local,n,p.z,actor,joint,f.wx.x,px);
   let lod=clamp(log2(px*320.),0.,9.);
   let finishSeed=vec2f(.327,.153)*s.tag.y+vec2f(.37,.192)*f.fwd.w;
   let mottling=noise(machineUV*.92+finishSeed);
   let coords=vec2f(dot(machineUV,vec2f(.454,.133)),dot(machineUV,vec2f(.133,-.454)))+finishSeed+vec2f(.072,-.04)*(mottling-.5);
   let plate=textureSampleLevel(worksite18,repeatSampler,coords,6,lod);
   let metalTex=textureSampleLevel(worksite18,repeatSampler,coords,7,lod);
   let glass=surf.roughness<.26&&surf.metallic<.25;
   let wear=select(1.,.12,glass)*(1.-.83*smoothstep(.019,.11,px));
   let pits=clamp(.311*(plate.r-.39)+.206*(plate.g-.225)+.099*(mottling-.5),-.134,.15);
   let edge=smoothstep(.349,.611,plate.r-plate.b+.43*(1.-plate.a))*(.15+.77*mottling);
   c=mix(surf.color*(1.+wear*pits),vec3f(.338,.198,.116),edge*wear*.39);
   metallic18=clamp(surf.metallic*(1.-edge*wear),0.,1.);
   rough18=clamp(surf.roughness+wear*(.32*(metalTex.b-.82)+.31*edge+.12*(1.-plate.a)-.109*smoothstep(.29,.75,mottling)),.15,.97);
   ao*=clamp(surf.occlusion,0.,1.)*(1.-.44*wear*(1.-plate.a));
   let tangent=normalize(cross(n,select(vec3f(0.,0.,1.),vec3f(0.,1.,0.),abs(n.z)>.93)));
   let slopes=clamp(surf.micro+(metalTex.rg-.5)*.37*wear,vec2f(-.155),vec2f(.155));
   n=normalize(n+tangent*slopes.x+cross(n,tangent)*slopes.y);
   // Triplanar casting in rest coordinates. Break oxide continuity with
   // smooth abrasion and small fractured pits, never cylindrical bands.
   if(ball){
     let radial=normalize(local);
     let w2=radial*radial;
     let weight=w2*w2/max(.001,dot(w2,w2));
     let atlas=local*.88+vec3f(.31,.61,.17);
     let castLod=clamp(log2(px*541.),0.,9.);
     let plateX=textureSampleLevel(worksite18,repeatSampler,atlas.yz,6,castLod);
     let plateY=textureSampleLevel(worksite18,repeatSampler,atlas.zx,6,castLod);
     let plateZ=textureSampleLevel(worksite18,repeatSampler,atlas.xy,6,castLod);
     let nX=textureSampleLevel(worksite18,repeatSampler,atlas.yz,7,castLod);
     let nY=textureSampleLevel(worksite18,repeatSampler,atlas.zx,7,castLod);
     let nZ=textureSampleLevel(worksite18,repeatSampler,atlas.xy,7,castLod);
     let sample=plateX*weight.x+plateY*weight.y+plateZ*weight.z;
     let rust=nX*weight.x+nY*weight.y+nZ*weight.z;
     let fuv=local.xz+vec2f(.77,-.47)*local.y;
     let fine=1.-smoothstep(.003,.014,px);
     let pore=mix(.5,oxideGrain34(local*263.+.48*local.x),fine);
     let dings=oxideGrain34(local*25.7+vec3f(pore*.49,-pore*.34,.37));
     let age=.56*oxideGrain34(local*3.3+vec3f(.08*dings,-.19*dings,.31))+.44*oxideGrain34(local*7.+.87);
     let exposed=smoothstep(.46,.68,.56*age+.16*dings+.21*(1.-local.z)+.09*pore);
     let patina=smoothstep(.54,.84,.68*(1.-age)+.29*dings+.65*(sample.r-sample.b-.178)+.14*(pore-.5))*(1.-.78*exposed);
     let flint=smoothstep(.097,.284,1.-sample.a+.19*(pore-.5)+.183*(dings-.5));
     let iron=mix(vec3f(.32,.319,.311),vec3f(.497,.49,.469),exposed*.91);
     let oxide=mix(vec3f(.243,.164,.109),vec3f(.463,.318,.21),.53*dings+.47*pore);
     c=mix(iron,oxide,.90*patina)*(.62+.73*sample.r+.17*pore)*(1.-.37*flint);
     let frost=smoothstep(.66,.86,.34*age+.38*dings+.28*pore)*smoothstep(-.27,.96,radial.z);
     c=mix(c,vec3f(.569,.524,.474),frost*.61);
     metallic18=clamp(.82-.61*patina+.109*exposed-.49*frost-.28*flint,.13,.95);
     rough18=clamp(.59+.17*patina-.141*exposed+.29*(rust.b-.777)+.113*(pore-.5)-.14*f.wx.x+.145*flint,.28,.86);
     let slopes0=vec3f(0.,nX.r-.5,.5-nX.g)*weight.x+vec3f(.5-nY.g,0.,nY.r-.5)*weight.y+vec3f(nZ.r-.5,.5-nZ.g,0.)*weight.z;
     let slope=slopes0-radial*dot(radial,slopes0);
     let axis=normalize(cross(radial,select(vec3f(0.,0.,1.),vec3f(0.,1.,0.),abs(radial.z)>.98)));
     let N=normalize(n0);
     let T=normalize(cross(N,select(vec3f(0.,0.,1.),vec3f(0.,1.,0.),abs(N.z)>.98)));
     let detail=(.34+.57*fine)*(1.-.43*exposed);
     n=normalize(N+T*(dot(axis,slope)*detail+.041*(dings-.5))+cross(N,T)*(dot(cross(radial,axis),slope)*detail+.048*(pore-.5)));
     ao=clamp(surf.occlusion,0.,1.)*(.78+.22*sample.a);
   }else{
     let dirt=1.-smoothstep(.21,1.46,p.z+.45*(mottling-.5));
     let scale=clamp(.19*noise(coords*6.3)+.54*plate.r+.27*plate.a,0.,1.);
     let patina=clamp(.78-.47*metallic18-.70*select(0.,1.,glass),0.,1.);
     let soilTint=vec3f(.311,.254,.189)*(.85+.41*scale);
     let patches=patina*(.058+.49*dirt)*smoothstep(.24,.61,scale+.53*(mottling-.5));
     c=mix(c,soilTint,patches);
     let polish=select(.0,.189,actor==7&&joint==2&&local.z<.30);
     rough18=clamp(rough18+.22*patches+.09*(scale-.54)-polish,.13,.99);
     metallic18=clamp(metallic18*(1.-patches)+polish,.0,.97);
     let bucket=actor==6&&joint==4;
     let blade=actor==7&&joint==2;
     if(bucket||blade){
       // Polished digging lip and mud retained behind the cutting edge.
       // The pattern is fixed to the steel as the bucket curls and slews.
       let mass=clamp(fract(f.site.w)/.375,0.,1.);
       let span=select(local.y,local.z,bucket);
       let along=select(local.z,local.x,bucket);
       let uvTool=vec2f(span,along)+local.y*select(vec2f(.0),vec2f(.066,-.09),bucket);
       let q=uvTool+vec2f(.33,.67);
       let strata=noise(q*8.53+.34*mottling);
       let grit=textureSampleLevel(worksite18,repeatSampler,coords*1.6+strata*.019,16,clamp(log2(px*772.),0.,9.));
       let gouge=textureSampleLevel(worksite18,repeatSampler,coords*1.6+strata*.019,17,clamp(log2(px*772.),0.,9.));
       let toolArc=span+select(.015*strata,.062*along*along-.18*along+.041*strata,bucket);
       let line=noise(vec2f(toolArc*257.,along*7.8));
       let nearWear=1.-smoothstep(.0017,.0108,px);
       let brush=smoothstep(.628,.814,line)*nearWear*(.38+.54*strata);
       let lip=select(1.-smoothstep(.082,.349,local.z+.11*(strata-.5)),smoothstep(.894,1.336,local.x+.19*(strata-.5)),bucket);
       let worn=clamp(.26*brush+.58*lip+.26*strata,.0,.93);
       let iron=mix(vec3f(.211,.209,.196),vec3f(.535,.549,.563),worn);
       let coating=select(.16+.7*(1.-smoothstep(.21,.77,local.z+.18*(mottling-.5))),.875,bucket);
       let oxide=smoothstep(.41,.68,plate.r-.41*plate.b+.235*strata)*(1.-lip);
       c=mix(c,mix(iron,vec3f(.355,.207,.11),oxide*.71)*(.65+.39*plate.a+.18*(metalTex.b-.83)+.13*brush),coating);
       let toe=select(1.-smoothstep(.25,.59+.74*mass,local.z),smoothstep(.087,.85,local.x+.39*mass),bucket);
       let fleck=oxideGrain34(local*73.);
       let catchment=.4*strata+.22*fleck+.18*(1.-grit.a)+.2*mottling;
       let packedEarth=clamp(smoothstep(.408-.160*mass,.605-.123*mass,catchment)*(.071+.869*toe)*(1.-lip*.73),0.,.881);
       let mud=mix(grit.rgb*vec3f(.89,.743,.59),vec3f(.268,.205,.135)*(.72+.55*grit.a),.49)*(.883+.24*fleck)*(1.-.35*f.wx.x);
       c=mix(c,mud,packedEarth);
       let mudSteel=coating*(.79+.16*worn)*(1.-.63*oxide);
       metallic18=mix(metallic18,mudSteel,coating)*(1.-packedEarth);
       rough18=mix(mix(rough18,.59-.31*worn+.12*oxide,coating),.93-.3*f.wx.x,packedEarth);
       let pit=packedEarth*(gouge.rg-.5)*.84+(1.-packedEarth)*(metalTex.rg-.5)*.37;
       n=normalize(n+tangent*(pit.x+.032*(line-.5)*nearWear)+cross(n,tangent)*pit.y);
       ao*=.79+.19*grit.a;
     }else if(actor==6&&joint==5){
       // Match the carried layer to the scanned mineral within the cut.
       let packed=textureSampleLevel(worksite18,repeatSampler,machineUV*.764+vec2f(.37,.51),16,clamp(log2(px*693.),0.,9.));
       let slope=textureSampleLevel(worksite18,repeatSampler,machineUV*.764+vec2f(.37,.51),17,clamp(log2(px*693.),0.,9.));
       c=mix(c,packed.rgb*vec3f(.89,.796,.711),.71)*(1.-.25*f.wx.x);
       n=normalize(n+tangent*(slope.x-.53)+cross(n,tangent)*(slope.y-.54));
       metallic18=.0;rough18=.906-.164*f.wx.x;ao*=.64+.35*packed.a;
     }
   }
 }else if(tag==1){
   let a=noise(p.xy*.26);let b=noise(p.xy*1.67);let grit=noise(p.xy*19.);
   let tire=p.y+.013*p.x*p.x-.45*p.x+1.7;
   let track=1.-smoothstep(.29,.39,abs(abs(tire)-1.33));
   let rut=smoothstep(.29,.38,abs(fract(p.x*5.1+.45*abs(tire))-.5));
   c*=.72+.26*a+.095*b+.141*grit+.055*grain;
   c*=1.-track*(.09+.08*rut);
   c*=.95+.05*noise(p.xy*4.+b);
   if(abs(s.paint.r-s.paint.b)<.07){
     // Patched bitumen, irregular sealed seams and abrasion in wheel paths.
     let lon=abs(p.x-24.9)<6.15||abs(p.x+27.8)<4.45;
     let lane=select(p.xy,p.yx,lon);
     let wear=fract(lane.y/3.91+.012*a);
     let wheel=1.-smoothstep(.06,.15,abs(abs(wear-.5)-.218));
     // Traffic polish follows the carriageway. Avoid a repeated dark
     // rectangular grid across the whole road.
     c*=.93+.105*b-.068*wheel;
     spec=.027+.044*wheel;
      }
   let dx=max(abs(p.x)-1.75,0.);let dy=max(abs(p.y)-1.32,0.);
   if(f.site.w<-.5){
    let dir=vec2f(cos(f.site.z),sin(f.site.z));
    let offset=p.xy-f.site.xy;
    let tracks=abs(vec2f(dot(offset,dir),dot(offset,vec2f(-dir.y,dir.x))));
    let tread=length(max(vec2f(0.),vec2f(tracks.x-1.78,abs(tracks.y-1.20)-.28)));
    let body=length(max(vec2f(0.),tracks-vec2f(1.75,1.27)));
    ao*=(.43+.57*smoothstep(0.,.4,tread))*(.67+.33*smoothstep(0.,1.,body));
    ao*=1.-.28*exp(-1.15*dot(p.xy-f.ball.xy,p.xy-f.ball.xy)/max(1.,f.ball.z))/(1.+.39*f.ball.z);
   }else if(f.site.w<.5){ao*=.51+.49*smoothstep(0.,1.12,length(vec2f(dx,dy)));
   let wallDist=length(vec2f(max(abs(p.x-9.48)-f.site.y,0.),max(abs(p.y-f.site.x)-f.site.z,0.)));
   ao*=.72+.28*smoothstep(.02,.88,wallDist);
   ao*=1.-.33*exp(-1.15*dot(p.xy-f.ball.xy,p.xy-f.ball.xy)/max(1.,f.ball.z))/(1.+.39*f.ball.z);}
   bump+=(grit-.5)*.09;
 }else if(tag==8){
   let pits=noise(p.xy*18.)*.61+noise(p.xy*2.)*.39;
   let chip=smoothstep(.56,.72,pits+.05*grain);
   c=mix(c*(.87+.12*grain),vec3f(.284,.291,.29),chip*.88);
   spec=.061;
 }else if(tag==16||tag==17||tag==3){
   let stain=noise(worldUV*vec2f(.65,.18)+.8*noise(worldUV*.4));
   let wet=1.-smoothstep(.15,1.5,select(p.z,uv.y,streetArt)+.33*noise(worldUV*6.));
   if(streetArt){
     // Vary by parcel, never by fragment. The same rest coordinates
     // survive fracture so brick courses stay attached to each piece.
     let style22=hash(vec2f(f.site.z,31.64));
     let bond22=select(select(1,4,style22>.40),select(0,5,style22>.47),f.site.x>1.5);
     let mat=select(bond22,select(3,select(2,6,style22>.39),tag==17),tag!=3);
     let scan=masonrySample(mat,c,n,uv,uvx,uvy,dx12,dy12);
     c=scan.color;n=scan.normal;ao*=scan.occ;spec=.013+.066*(1.-scan.rough);
     power=13.+65.*(1.-scan.rough);
     let story=fract((uv.y-.62)/3.17);
     let underSill=smoothstep(.024,.11,story)*(1.-smoothstep(.16,.41,story));
     let drip=noise(uv*vec2f(17.,.67)+f.site.z*.031);
     c*=1.-underSill*(.047+.12*drip)-.095*(1.-smoothstep(.03,.9,uv.y+.3*drip));
   }else{c=facade(worldUV,c,px,vec2f(.265,.092));}
   c*=.863+.21*stain+.063*noise(worldUV*vec2f(11.,.47));
   c=mix(c,vec3f(.52,.485,.38),.19*wet+.07*smoothstep(.60,.8,stain));
   let streak=noise(worldUV*vec2f(9.2,.4));
   let bloom=smoothstep(.61,.91,stain*.68+streak*.32);
   c=mix(c,vec3f(.733,.687,.587),bloom*.24);
   ao*=1.-.22*wet-.074*(1.-streak);
   bump+=.035*(grain-.5);
 }else if(tag==7){
   let leafy=.44*noise(worldUV*3.4)+.56*noise(worldUV*17.);
   c*=.7+.57*leafy+.087*grain;
   c+=vec3f(.039,.063,.008)*smoothstep(2.,6.,p.z);
   ao*=.84+.16*smoothstep(2.,5.,p.z);spec=.025;power=7.;
 }else if(tag==9){
   let bark=noise(worldUV*vec2f(42.,4.)+.65*noise(worldUV*vec2f(4.,1.5)));
   c*=.74+.42*bark+.09*grain;ao*=.77+.23*smoothstep(.0,1.,p.z);
   if(p.y>=29.){
      let seams=1.-smoothstep(.004,.012+px,abs(fract(p.x/.28)-.5)*.28);
      c*=1.-.25*seams*max(0.,n.z)*(1.-smoothstep(.022,.12,px));
      c=mix(c,c*vec3f(.43,.55,.52),1.-smoothstep(.015,.74,p.z-f.ball.w+.15*bark));
   }
 }
 else if(tag==4||tag==15){sheen=.42;spec=.33;power=96.;let reflection=reflect(-view,n);
   let glint=.5+.5*noise(worldUV*vec2f(8.,.52));
   let across=dot(reflection.xy,vec2f(.68,.74));
   let reflected=step(reflection.z,.04+.17*hash(floor(vec2f(across*15.,.1))));
   c*=.79+.17*glint+.17*noise(worldUV*.58)-.13*reflected;
   c+=vec3f(.04,.066,.092)*smoothstep(-.12,.18,reflection.z);
   // Reflections of bay divisions and shop lighting. The apparent depth
   // changes with the reflected view, while grit remains fixed to the pane.
   let tangent=select(reflection.x,reflection.y,abs(n.x)>abs(n.y));
   let rayUV=worldUV+vec2f(tangent,reflection.z)*(6.8/max(.41,abs(dot(view,n))));
   if(streetArt){
     // Cool sky and a darker opposite street seen through imperfect glass.
     let upper=smoothstep(.16,.38,reflection.z+.18*noise(vec2f(rayUV.x*.054,1.4)));
     let vignet=pow(1.-clamp(dot(n,view),0.,1.),4.);
     let acrossTint=mix(vec3f(.19,.195,.194),vec3f(.51,.609,.672),upper);
     c=mix(c*.91,acrossTint,.23+.38*vignet);
     let grime=noise(worldUV*vec2f(35.,1.67)+.24*glint);
     c*=.91+.157*grime;sheen=.31;spec=.42;power=123.;
   }
   let bay=fract(rayUV*vec2f(.53,.34));
   let window=smoothstep(.05,.1,bay.x)*(1.-smoothstep(.78,.9,bay.x))*smoothstep(.19,.26,bay.y)*(1.-smoothstep(.78,.85,bay.y));
   let band=hash(floor(rayUV*vec2f(.53,.34)));
   let reflectionWeight=1.-smoothstep(.026,.08,px);
   c+=reflectionWeight*window*vec3f(.082,.116,.129)*(.49+band*.83);
   c*=.902+.104*noise(worldUV*vec2f(21.,.91))+.034*grain;
   if(abs(n.z)<.35&&tag==4&&p.z<3.1&&p.y<29.){
     let pane=fract(worldUV.x*.79);let slat=fract((p.z+.043*tangent)*14.);
     let blind=smoothstep(.5,.9,slat)*(1.-smoothstep(.02,.06,px));
     let hot=smoothstep(.964,.994,noise(vec2f(worldUV.x*1.72,p.z*1.61)));
     c=mix(c,vec3f(.134,.209,.234),.27);
     c+=vec3f(.115,.076,.038)*blind*smoothstep(2.,2.47,p.z);
     c+=vec3f(.14,.11,.078)*(hot+.25*smoothstep(.44,.9,pane));
   }
   if(tag==15){
    let bays=fract(worldUV.x/1.47);
    let mullion=1.-smoothstep(.014,.04+px*.24,abs(bays-.5));
    c*=.74+.31*hash(floor(worldUV/vec2f(1.47,3.36)))+.35*mullion;
   }
 }
 else if(tag==5){c*=.88+.115*cos(worldUV.x*49.)*(1.-smoothstep(.035,.15,px))+.09*noise(worldUV*vec2f(7.,.4));spec=.09;}
 else if(tag==6){
   // Two wind directions over a longer swell. Filter short capillary
   // ripples as they recede so glints remain stable during camera pans.
   let t=f.eye.w;
   let q=p.xy;
   let swell=sin(dot(q,vec2f(.38,1.08))+t*1.46);
   let wave=noise(q*vec2f(.69,3.33)+vec2f(.15*t,.81*t+swell*.39));
   let crossWave=noise(vec2f(.83*q.x-.48*q.y,q.x+.67*q.y)*vec2f(1.1,3.2)-vec2f(.55,.39)*t);
   let detail=noise(q*vec2f(2.91,10.6)+vec2f(-.27*t,.87*t));
   let chop=(detail-.5)*(1.-smoothstep(.047,.22,px));
   n=normalize(vec3f(.225*(crossWave-.5)+.084*chop,.264*(wave-.5)+.059*swell+.132*chop,1.));
   let ray=reflect(-view,n);
   let skyline=noise(vec2f(ray.x*17.+ray.y*6.,.7+wave*.13));
   let shade=1.-smoothstep(.03,.11,ray.z-.21*skyline);
   let water=mix(vec3f(.073,.251,.27),vec3f(.204,.413,.438),.22+.63*wave+.11*swell);
   let sky=horizon(ray)*vec3f(.78,.905,.97);
   let reflected=mix(sky,vec3f(.244,.316,.331),.62*shade);
   let fresnel=.16+.73*pow(1.-clamp(dot(n,view),0.,1.),3.);
   let foam=smoothstep(.51,.82,s.paint.r);
   c=mix(mix(water,reflected,fresnel),s.paint,foam*.9);
   spec=1.15;power=172.;sheen=.085;
   c+=vec3f(.13,.141,.138)*smoothstep(.78,.92,wave+.23*chop+.07*swell);
 }
 else if(tag==2){
   if(streetArt){
     let finish=masonrySample(2,c,n,uv,uvx,uvy,dx12,dy12);
     c=mix(c,finish.color,.62);n=normalize(mix(n,finish.normal,.63));ao*=.54+.46*finish.occ;
   }
   let aggregate=textureSampleLevel(cement,repeatSampler,worldUV*.61,clamp(log2(px*312.),0.,8.));
   let damp=noise(worldUV*vec2f(.62,.74)+aggregate.a*.09);
   c*=.765+.126*noise(worldUV*1.7)+.13*aggregate.a+.103*grain+.111*damp;
   bump=.086*(aggregate.a-.5);
   if(p.z<.159&&p.z>.10&&n.z>.96){
     // Scores are modeled by the pavement builder. Vary the aggregate
     // and brush direction without imposing a second, misaligned grid.
     let plane=p.xy*vec2f(.5,-.5);
     let size22=clamp(log2(px*387.),0.,10.);
     let brush=textureSampleLevel(worksite18,repeatSampler,plane,12,size22);
     let grit=textureSampleLevel(worksite18,repeatSampler,plane,13,size22);
     let bleach=textureSampleLevel(worksite18,repeatSampler,vec2f(-p.y,p.x)/5.02,14,max(0.,size22-1.3));
     let age=clamp((bleach.g-.264)*1.84,-.29,.27);
     let mottled=brush.rgb/vec3f(.408,.367,.327);
     c=mix(c,vec3f(.582,.565,.535)*mottled,.79)*(.994+age);
     ao*=.58+.46*brush.a;
     n=normalize(n+vec3f((grit.rg-.5)*vec2f(1.32,-1.32),0.));
     rough18=clamp(grit.b*.77+age*.25-.3*f.wx.x,.25,.96);
     spec=.024+.097*(1.-rough18);power=mix(96.,12.,rough18);
     c*=1.-.23*f.wx.x;
   }
   if(p.y>=29.&&p.z<1.1){
     let seep=noise(worldUV*vec2f(7.2,.36));
     let tide=p.z-f.ball.w+.13*(seep-.5)+.07*(damp-.5);
     c*=1.-.31*(1.-smoothstep(.08,.82,tide));
     c=mix(c,vec3f(.25,.291,.197),.56*(1.-smoothstep(-.06,.27,tide)));
     c+=vec3f(.093,.09,.08)*(1.-smoothstep(.0,.13,abs(tide-.33)));
   }
 }
 if(tag==0){
   if(streetArt){
     let oxide=masonrySample(3,c,n,uv*2.1,uvx*2.1,uvy*2.1,dx12,dy12);
     let chips=smoothstep(.12,.34,1.-oxide.occ);
     c*=.81+.213*oxide.occ+.047*grain;
     c=mix(c,vec3f(.439,.371,.301),.29*chips);
     n=normalize(mix(n,oxide.normal,.255));ao*=.85+.15*oxide.occ;
   }
   let patina=noise(worldUV*vec2f(6.,1.12)+.45*noise(worldUV*2.53));
   let scuff=smoothstep(.56,.84,noise(worldUV*vec2f(5.5,14.)+vec2f(1.,.8)*patina));
   let close=1.-smoothstep(.021,.058,px);
   c*=.909+.158*patina+.068*grain;
   c=mix(c,vec3f(.55,.48,.386),(.057+.101*scuff)*close*(1.-smoothstep(.24,1.62,p.z)));
   c=mix(c,vec3f(.412,.272,.186),.41*smoothstep(.73,.94,patina+.08*grain)*close);
   bump+=.031*(grain-.5);spec=.106;power=44.;
 }
 let pavement=(tag==1||tag==8||tag==13)&&p.z<.23&&n.z>.7;
 let saturated=f.wx.x;
 if(pavement){
   let salt=noise(p.xy*1.69+.34*grain);
   c*=vec3f(1.)-saturated*(vec3f(.39,.338,.29)+.15*(salt-.5));ao*=vehicleShade(p);
   let tar=tag==1&&abs(s.paint.r-s.paint.b)<.07;
   // Two road scans with different measured footprints. Long sealed
   // patches reveal fine fissures only where the rougher top coat is gone.
   let lane22=select(p.xy,p.yx,abs(p.x-24.9)<6.15||abs(p.x+27.8)<4.45);
   let lod=clamp(log2(px*335.),0.,10.);
   let tile=select(p.xy/vec2f(2.98,-2.98),p.xy/vec2f(2.08,-2.08),tar);
   let layer=select(4,8,tar);
   let plate=textureSampleLevel(worksite18,repeatSampler,tile,layer,lod);
   let response=textureSampleLevel(worksite18,repeatSampler,tile,layer+1,lod);
   var albedo=plate.rgb/vec3f(.536,.513,.468);
   var slope=response.rg-.5;var occlusion=plate.a;var rough22=response.b;
   if(tar){
     let field=lane22*vec2f(.24752,-.24752)+vec2f(.73,.16);
     let newer=textureSampleLevel(worksite18,repeatSampler,field,10,max(0.,lod-.9));
     let polish=textureSampleLevel(worksite18,repeatSampler,field,11,max(0.,lod-.9));
     let dist22=abs(fract(lane22.y*.37+.088*salt)-.5);
     let fade=smoothstep(.27,.62,noise(lane22*vec2f(.156,.352))+.18*dist22);
     let w=.18+.77*fade;
     albedo=mix(plate.rgb/vec3f(.355,.352,.332),newer.rgb/vec3f(.523,.508,.495),w);
     let g22=polish.rg-.5;
     slope=mix(slope,select(g22,-g22.yx,abs(p.x-24.9)<6.15||abs(p.x+27.8)<4.45),w);
     occlusion=mix(plate.a,newer.a,w);rough22=mix(response.b,polish.b,w);
     c*=.90+.095*fade;
   }
   let localDust=textureSampleLevel(worksite18,repeatSampler,p.yx*.153,2,lod).g;
   let aggregate=clamp(albedo,vec3f(.3),vec3f(1.8));
   c*=.17+.83*aggregate;
   c=mix(c,vec3f(.355,.286,.207)*aggregate,smoothstep(.36,.66,localDust)*.24);
   ao*=.64+.42*occlusion;
   n=normalize(n+vec3f(slope*vec2f(1.18,-1.18),0.));
   let oil=smoothstep(.25,.71,salt)*saturated;
   rough18=mix(rough22,.315,oil*.84);spec+=.048*oil;
   power=mix(94.,11.,rough18);
 }
 if(projected||tag==3||tag==16||tag==17){
   let seep=noise(worldUV*vec2f(5.8,.75)+.38*grain);
   let capillary=(1.-smoothstep(.22,1.84,p.z+.56*seep));
   c*=1.-(.076+.13*capillary+.083*seep)*saturated;
 }
 if(tag==18){spec=.19+saturated*.17;power=58.;sheen=.114;ao*=.64+.36*smoothstep(-.02,.23,p.z);}
 if(projected||tag==3||tag==16||tag==17||tag==0){
   let smudge=select(worldUV,uv,projected);
   let coord=vec2f(.292*smudge.x+.121*smudge.y,.121*smudge.x-.292*smudge.y)+.122*noise(smudge*.63);
   let fine=textureSampleLevel(worksite18,repeatSampler,coord,4,clamp(log2(px*256.),0.,9.));
   let splash=1.-smoothstep(.07,1.45,select(p.z,uv.y,projected)+.36*fine.b);
   let soot=smoothstep(.37,.69,1.-fine.g)*(.135+.29*splash);
   c*=vec3f(1.)-soot*vec3f(.95,1.,1.04);
   c*=.941+.145*fine.a-.047*splash;
   ao*=.958+.05*fine.a;
 }
 let visibility=shadow(p,n0);
 let sunlit=clamp(dot(n,sun)+bump,0.,1.)*visibility;
 let sky=clamp(.5+.5*n.z,0.,1.);
 let fill=mix(vec3f(.50,.375,.287),vec3f(.462,.582,.707),sky);
 let key=vec3f(.91,.744,.546)*sunlit*(1.-.72*f.wx.z);
 let halfV=normalize(view+sun);
 let highlight=pow(max(0.,dot(halfV,n)),power)*spec*sunlit;
 let grazing=pow(1.-clamp(dot(view,n),0.,1.),3.);
 let reflected=horizon(reflect(-view,n));
 var outColor=c*daylight18(p,n,visibility)*ao+vec3f(1.,.86,.65)*highlight*(1.-.85*f.wx.z);
 if(family35!=3u&&tag==10){outColor=painted18(c,p,n,view,ao,rough18,metallic18,visibility);}
 if(pavement){
    let r=reflect(-view,n);let reflectedSky=horizon(r);
    let fRoad=(.011+.42*grazing)*(1.-rough18*.87)*(.5+.5*visibility);
    outColor=mix(outColor,reflectedSky,fRoad);
 }
 outColor=mix(outColor,reflected,sheen*(.23+.77*grazing));
 if(projected){
   let luminance=dot(outColor,vec3f(.2126,.7152,.0722));
   let neutral=mix(outColor,vec3f(luminance),select(.117,.18,streetArt));
   let bounce=(1.-sunlit)*(.052+(.07*(1.-smoothstep(.4,4.,p.z))))*select(.36,1.,streetArt);
   let grade=neutral*vec3f(.994,1.005,1.042)+bounce*(neutral*.69+vec3f(.093,.102,.11));
   outColor=max(vec3f(.033),grade*.97+.011);
   outColor-=.35*max(vec3f(0.),outColor-.78);
 }
 if(pavement&&saturated>.23){
   let field=noise(p.xy*vec2f(.36,.515))+.25*noise(p.xy*2.7)+.15*grain;
   let pool=smoothstep(.975,.995+px*.8,field+.43*(saturated-.72));
   outColor=pooled(outColor,p,view,pool*saturated,grain,visibility);
 }
 if(tag==18&&p.z>1.04&&s.paint.r>.61&&s.paint.g>.21&&s.paint.b<.27){
   let pulse=smoothstep(.54,.96,sin(f.eye.w*7.58+1.07*s.tag.y));
   outColor+=vec3f(.69,.357,.033)*pulse;
 }
 outColor=harborAir(outColor,p);
 return vec4f(outColor,1.);
}
struct SkyOut { @builtin(position) pos:vec4f, @location(0) dir:vec3f }
@vertex fn skyV(@builtin(vertex_index) i:u32)->SkyOut{
 let xy=vec2f(f32((i<<1u)&2u),f32(i&2u))*2.-1.;
 return SkyOut(vec4f(xy,.99999,1),f.fwd.xyz+xy.x*f.right.xyz*f.right.w+xy.y*f.up.xyz*f.up.w);
}
fn skyColor(i:SkyOut)->vec4f{
 let d=normalize(i.dir);
 let p=d.xy/max(.085,d.z+.09);
 let uv=p-f.eye.w*.0017*f.wind.xy;
 let n=noise(uv*1.9)+.43*noise(uv*5.7)+.21*noise(uv*14.)+.09*noise(uv*38.);
 let airy=clamp(smoothstep(.97-f.wx.z*.56,1.47-f.wx.z*.43,n),0.,1.);
 let cloud=mix(vec3f(.995,.961,.913),vec3f(.436,.501,.572),f.wx.z*min(1.,n*.78));
 let align=max(0.,dot(d,f.light.xyz));
 let corona=vec3f(1.,.79,.52)*(.39*pow(align,110.)+2.8*smoothstep(.999875,.999989,align))*(1.-.94*f.wx.z)*(1.-.84*airy);
 return vec4f(mix(horizon(d),cloud,airy*.82*smoothstep(.01,.25,d.z))+corona,1.);
}

// Display-only light transport. Sensor observations retain opaqueColor and
// skyColor exactly. The floating point color target carries optical metres
// in alpha until compositing. Translucent effects preserve this channel.
fn pane27(p:vec3f,r:vec3f,near:f32)->vec3f{
 // Parallax-correct the distant port on a low-cost vertical proxy.
 // The proxy follows the world. Rain and haze lower its contrast.
 let range=length(r.xy);
 let az=r.xy/max(.05,range);
 let along=dot(p.xy,az);
 let perpendicular=dot(p.xy,vec2f(-az.y,az.x));
 let wall=sqrt(max(1.,32.*32.-perpendicular*perpendicular));
 let q=p+r*(clamp(wall-along,3.,58.)/max(.15,range));
 let u=dot(q.xy,vec2f(.392,-.291))+dot(az,vec2f(-10.2,-9.4));
 let v=q.z*.329;
 let height=1.18+3.65*hash(vec2f(floor(u*.29),8.));
 let built=smoothstep(-.19,.32,v)*(1.-smoothstep(-.18,.14,v-height));
 let cell=fract(vec2f(u,v));
 let pane=1.-smoothstep(.21,.355,max(abs(cell.x-.5),abs(cell.y-.49)));
 let sky=horizon(r);
 let stone=vec3f(.237,.203,.183)+.042*hash(vec2f(floor(u*.29),2.));
 let city=mix(stone,sky*vec3f(.53,.59,.65),pane*(.4+.54*near));
 let paving=mix(vec3f(.206,.182,.168),vec3f(.423,.381,.32),smoothstep(-.69,-.04,r.z));
 let air=mix(paving,sky,smoothstep(-.09,.085,r.z));
 return mix(air,city,built*(.91-.48*f.wx.w));
}
fn finish27(s:VOut,color:vec3f,z:f32)->vec3f{
 let N=normalize(s.normal);
 let V=normalize(f.eye.xyz-s.world);
 let R=reflect(-V,N);
 let facing=clamp(abs(dot(N,V)),0.,1.);
 let nv=1.-facing;
 let fres=nv*nv*nv*nv;
 let tag=select(i32(round(s.tag.x)),10,family35==1u);
 let near=1.-smoothstep(14.,45.,z);
 let wet=clamp(f.wx.x,0.,1.);
 let cloud=clamp(f.wx.z,0.,1.);
 let sun=f.light.xyz;
 let sunDot=clamp(dot(sun,R),0.,1.);
 let back=clamp(dot(-V,sun),0.,1.);
 var c=color;
 if(family35!=3u&&tag==10&&near>0.){
   let actor=i32(round(f.fwd.w));
   let joint=i32(round(s.tag.y));
   let tint=s.paint;
   let glass=tint.b>max(.158,1.34*tint.r)&&tint.b>tint.g*.935;
   let rod=(actor==6&&(joint==8||joint==12||joint==16||joint==20))||
      (actor==7&&(joint==8||joint==12))||((actor==9||actor==19)&&(joint==11||joint==12));
   let enamel=smoothstep(.22,.5,max(tint.r,tint.g)-tint.b)*smoothstep(.27,.61,tint.r);
   let polish=select(.14+.77*enamel,1.,glass||rod);
   let upper=smoothstep(-.16,.42,R.z);
   let warm=mix(vec3f(.925,.666,.386),vec3f(1.,.869,.701),smoothstep(.24,.73,sun.z));
   // Broad cool strip from the open sky, softened by cloud cover.
   let strip=smoothstep(-.04,.09,R.z)*(1.-smoothstep(.115,.47,R.z));
   let dome=vec3f(.673,.806,.939)*(.32*upper+.68*strip);
   let fallback=mix(c,dome,.32);
   let skyWeight=(.055+.27*fres+.06*wet)*near*polish*(1.-.51*cloud);
   if(glass||rod){
     let reflected=harborRadiance(s.world,R,select(.16,.24,rod));
     let env=reflected*select(vec3f(.748,.797,.825),vec3f(.90,.91,.915),rod);
     let w=near*select(.37+.34*fres,.37,rod);
     c=sqrt(max(vec3f(0.),mix(c*c,env*env,w)));
   }else{
     c=mix(c,fallback,skyWeight);
   }
   if(sunDot>.855&&polish>.22){
     let a=sunDot*sunDot;
     let b=a*a*a*a;let lobe=b*b*b*b;
     let hot=lobe*lobe*lobe;
     let sharp=hot*hot;
     let key=(.046*lobe+.119*hot+.47*sharp*sharp)*near*polish;
     c+=warm*key*shadow(s.world,N)*clamp(dot(sun,N)*2.3,0.,1.)*(1.-.94*cloud);
   }
 }else if((tag==23||tag==4||tag==15)&&abs(N.z)<.41&&near>.02){
   let reflected=mix(pane27(s.world,R,near),harborRadiance(s.world,R,.178),.78);
   let w=(.085+.26*fres)*near;
   c=mix(c,reflected*vec3f(.71,.776,.797),w);
 }else if(tag==7){
   // Soft transmission through the canopy where leaves face away from the key.
   c+=vec3f(.139,.139,.034)*back*back*(1.-cloud)*smoothstep(.7,5.,s.world.z);
 }else if(tag>=20&&tag<30&&s.paint.z>.5&&tag!=23){
   // Cool undisturbed stone and warmer, porous core faces remain distinct.
   let core=smoothstep(.45,1.,s.tag.z)*(1.-smoothstep(2.7,3.9,s.tag.z));
   c=mix(c,c*vec3f(1.092,1.057,1.021),core*near);
 }
 // Extra directional humidity in the middle distance. The existing
 // weather model already integrates long paths and low coastal fog.
 let veil=smoothstep(13.,88.,z)*(1.-.77*f.wx.w);
 let hot=back*back*back*back*(1.-cloud);
 let haze=mix(vec3f(.574,.686,.775),vec3f(1.043,.811,.603),hot);
 return mix(c,haze,veil*(.117+.102*hot));
}
@fragment fn solid(s:VOut)->@location(0) vec4f{
 let c=opaqueColor(s);
 let z=dot(f.fwd.xyz,s.world-f.eye.xyz);
 if(f.wind.w<.5){return c;}
 return vec4f(finish27(s,c.rgb,z),z);
}
@fragment fn skyF(i:SkyOut)->@location(0) vec4f{
 let c=skyColor(i);
 if(f.wind.w<.5){return c;}
 let d=normalize(i.dir);
 let glint=clamp(dot(f.light.xyz,d),0.,1.);
 let a=glint*glint*glint*glint;
 let halo=a*a*a*(1.-.89*f.wx.z);
 let zenith=smoothstep(.055,.69,d.z)*(1.-f.wx.z);
 let sky=c.rgb*mix(vec3f(1.),vec3f(.879,.954,1.006),zenith);
 return vec4f(sky+vec3f(.168,.106,.049)*halo,280.);
}


// No filtered IDs, nonlinear hardware depth or separate camera replays.
// One integer color attachment packs the three observations of this sample.
// f.fwd.w identifies the actor (truck 2 uses 19) or the building (100 + lot).
fn observation(s:VOut,category:u32,instance:u32)->vec4u{
 let z=dot(f.fwd.xyz,s.world-f.eye.xyz);
 return vec4u(pack4x8unorm(opaqueColor(s)),bitcast<u32>(z),(category<<24u)|instance,0u);
}
@fragment fn captureRig(s:VOut)->@location(0) vec4u{
 let actor=u32(f.fwd.w);
 let slot=u32(s.tag.y);
 var category=select(actor,9u,actor==19u);
 var instance=select(1u,2u,actor==19u);
 if(actor==9u && (slot==9u || slot>=13u)){
   category=select(11u,12u,slot>=47u);
   instance=0u;
 }
 return observation(s,category,instance);
}
fn masonry(s:VOut,loose:bool)->vec4u{
 let lot=u32(f.fwd.w)-100u;
 return observation(s,select(4u,5u,loose),select(lot+1u,lot*2048u+u32(s.tag.y)+1u,loose));
}
@fragment fn captureStone(s:VOut)->@location(0) vec4u{return masonry(s,s.paint.z>.5);}
@fragment fn captureDecor(s:VOut)->@location(0) vec4u{return masonry(s,s.tag.w>.5);}
@fragment fn captureYard(s:VOut)->@location(0) vec4u{
 let drum=s.tag.x==18.;
 let lot=f.fwd.w>=100.;
 let shard=s.tag.x==19.;
 let category=select(select(1u,4u,lot),3u,drum);
 let id=select(select(0u,u32(f.fwd.w)-99u,lot),10001u+u32(s.tag.y),drum);
 return observation(s,select(category,5u,shard),select(id,40001u+u32(s.tag.y),shard));
}
@fragment fn captureBlade(s:VOut)->@location(0) vec4u{return observation(s,3u,9999u);}
@fragment fn captureProps(s:VOut)->@location(0) vec4u{return observation(s,3u,0u);}
@fragment fn captureSky(i:SkyOut)->@location(0) vec4u{
 return vec4u(pack4x8unorm(skyColor(i)),0u,0u,0u);
}
