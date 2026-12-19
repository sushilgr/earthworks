// Floating-point forward color, perceptual encoding. Convert to approximate
// linear radiance before the bright pass. Keep over-white sun highlights.
@group(0) @binding(0) var source:texture_2d<f32>;
@group(0) @binding(1) var bilinear:sampler;
@group(0) @binding(2) var glow:texture_2d<f32>;
@group(0) @binding(3) var<uniform> optics:vec4f;
@group(0) @binding(4) var port19:texture_2d<f32>;
@group(0) @binding(5) var starboard19:texture_2d<f32>;
struct Quad18 { @builtin(position) xy:vec4f, @location(0) uv:vec2f }
@vertex fn quad18(@builtin(vertex_index) i:u32)->Quad18{
 let p=vec2f(f32((i<<1u)&2u),f32(i&2u));
 return Quad18(vec4f(2.*p-1.,0.,1.),vec2f(p.x,1.-p.y));
}
fn at18(p:vec2f)->vec3f{return textureSampleLevel(source,bilinear,p,0.).rgb;}
fn bright18(x:vec3f)->vec3f{
 let radiance=min(x*x,vec3f(5.));
 let value=dot(radiance,vec3f(.283,.63,.087));
 let knee=clamp(value-.30,0.,.46);
 return radiance*max(value-.53,knee*knee/.92)/max(value,.001);
}
@fragment fn prefilter18(in:Quad18)->@location(0) vec4f{
 let p=in.uv;let d=1./vec2f(textureDimensions(source));let o=vec2f(d.x,-d.y);
 return vec4f(.25*(bright18(at18(p+d))+bright18(at18(p-d))+bright18(at18(p+o))+bright18(at18(p-o))),1.);
}
@fragment fn soften18(in:Quad18)->@location(0) vec4f{
 let p=in.uv;let d=1.36/vec2f(textureDimensions(source));let q=vec2f(d.x,-d.y);
 let u=vec2f(d.x,0.);let v=vec2f(0.,d.y);
 return vec4f(.25*at18(p)+.125*(at18(p+u)+at18(p-u)+at18(p+v)+at18(p-v))+
 .0625*(at18(p+d)+at18(p-d)+at18(p+q)+at18(p-q)),1.);
}
// Approximate diffuse contact in the same resolve as the film response.
// Opposite rays cancel on a linear ramp. Reject remote occluders before
// mixing either side of a pair to keep silhouettes free of dark fringes.
fn valley27(p:vec2f,d:vec2f,z:f32,r:f32)->f32{
 let a=textureSampleLevel(source,bilinear,p+d,0.).a;
 let b=textureSampleLevel(source,bilinear,p-d,0.).a;
 let dz=vec2f(z-a,z-b);
 let slope=dz*inverseSqrt(dz*dz+vec2f(r*r));
 let gap=max(abs(dz.x),abs(dz.y));
 let visible=1.-smoothstep(.16,.62,gap);
 return clamp(slope.x+slope.y-.146,0.,1.28)*visible;
}
fn contact27(p:vec2f,z:f32)->f32{
 if(z<=1.031||z>=53.){return 1.;}
 let px=1./vec2f(textureDimensions(source));
 let span=mix(6.35,2.78,smoothstep(5.,34.,z));
 let r=max(.0065,span*px.y*.864*z);
 let a=px*span*vec2f(.953,.303);let b=px*span*vec2f(.303,-.953);
 let c=px*span*vec2f(.208,.435);let d=px*span*vec2f(.435,-.208);
 let far=valley27(p,a,z,r)+valley27(p,b,z,r);
 let local=valley27(p,c,z,.56*r)+valley27(p,d,z,.56*r);
 let fade=smoothstep(1.031,2.15,z)*(1.-smoothstep(29.,53.,z));
 return 1.-min(.235,(.088*far+.083*local)*fade);
}

// A thin-lens approximation only for directed shots. Unit-radius samples
// are fixed in the image plane. Reject foreground coverage when blurring
// a distant pixel and avoid bleeding a bright horizon across a dark lip.
fn iris34(p:vec2f,center:vec4f,focus:f32)->vec3f{
 let z=max(.2,center.a);
 let screen=vec2f(textureDimensions(source));
 let coc=min(.0052,.024*abs(z-focus)/(max(focus-.048,.15)*z));
 let radius=coc*screen.y;
 if(radius<.66){return center.rgb;}
 let ring=array<vec2f,12>(vec2f(.24,.25),vec2f(-.32,.22),vec2f(-.23,-.36),vec2f(.36,-.24),
    vec2f(.904,.16),vec2f(.512,.73),vec2f(-.18,.89),vec2f(-.764,.524),
    vec2f(-.894,-.18),vec2f(-.524,-.74),vec2f(.174,-.92),vec2f(.753,-.52));
 let scale=vec2f(radius)/screen;
 var sum=center.rgb*center.rgb*.93;
 var weight=.93;
 for(var k=0;k<12;k++){
   let sample34=textureSampleLevel(source,bilinear,p+ring[k]*scale,0.);
   let near=select(1.,.0,sample34.a<focus&&z>focus);
   let keep=select(1.-smoothstep(.13,.56,sample34.a-z),smoothstep(-.64,-.085,sample34.a-z),z>focus);
   let w=near*keep*(1.+.46*clamp(max(sample34.r,sample34.g)-.66,0.,.89));
   sum+=sample34.rgb*sample34.rgb*w;weight+=w;
 }
 return mix(center.rgb,sqrt(sum/weight),smoothstep(.64,1.69,radius));
}
@fragment fn finish18(in:Quad18)->@location(0) vec4f{
 let p=in.uv;let sample27=textureSampleLevel(source,bilinear,p,0.);var c=max(vec3f(0.),sample27.rgb);
 if(optics.z>.5){
   let l=p.x<.5;
   let m=(p-vec2f(select(.866,.023,l),.232))/vec2f(.111,.228);
   let d=abs(m-.5)-vec2f(.424,.424);
   let bevel=length(max(d,vec2f(0.)))+min(max(d.x,d.y),0.)-.074;
   if(bevel<.041){
     if(bevel>.0){return vec4f(mix(vec3f(.052,.062,.071),vec3f(.27,.27,.25),(.35+.65*(1.-m.y))*smoothstep(.019,.036,bevel)),1.);}
     let g=m-.5;let uv=vec2f(.5)+vec2f(-g.x,g.y)*(.953+.09*dot(g,g));
     var reflected=vec3f(0.);
     if(l){reflected=textureSampleLevel(port19,bilinear,uv,0.).rgb;}
     else{reflected=textureSampleLevel(starboard19,bilinear,uv,0.).rgb;}
     c=reflected*vec3f(.86,.928,.978)*(1.-.46*dot(g,g))+.047*(1.-m.y);
     return vec4f(c,1.);
   }
 }
 if(optics.w<.5){return vec4f(c,1.);}
 let b=textureSampleLevel(glow,bilinear,p,0.).rgb;
 if(optics.z<-.25){c=iris34(p,sample27,-optics.z);}
 c*=contact27(p,sample27.a);
 let delta=p-.5;
 let scene=(c*c+optics.x*vec3f(1.,.946,.878)*b)*(1.-.25*dot(delta,delta)-.44*dot(delta,delta)*dot(delta,delta))*optics.y;
 let y=dot(scene,vec3f(.2126,.7152,.0722));
 // Smooth toe, a near-linear middle grey, and a luminance-preserving shoulder.
 let tone=scene*((1.49*y+.065)/(y*(1.398*y+.776)+.098));
 let balanced=mix(vec3f(dot(tone,vec3f(.2126,.7152,.0722))),tone,.914-.23*smoothstep(.77,3.,y));
 let toe=1.-smoothstep(.012,.30,y);
 let split=mix(vec3f(1.015,1.,.974),vec3f(.915,.996,1.057),toe);
 // A short shoulder on each hot channel preserves enamel and sunset hues.
 let color27=max(vec3f(0.),balanced*split+vec3f(.0022,.0029,.0037));
 let excess=max(vec3f(0.),color27-.78);
 let result=sqrt(min(color27,vec3f(.78))+.22*excess/(.22+excess));
 // One quantization step of fixed, zero-mean interleaved noise.
 let grain=fract(52.982*fract(dot(in.xy.xy,vec2f(.06711056,.00583715))))-.5;
 return vec4f(result+grain*.0038,1.);
}
