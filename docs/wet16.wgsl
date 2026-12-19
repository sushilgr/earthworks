// World-space film, contact shadows and weather, shared between terrain,
// street materials and the pinhole camera pass. Units are metres.
fn harborAir(c:vec3f,p:vec3f)->vec3f{
 let d=distance(p,f.eye.xyz);let cloud=f.wx.z;let mist=f.wx.w;
 let low=1.-smoothstep(2.,24.,max(0.,p.z));
 let wetSky=mix(vec3f(.757,.782,.792),vec3f(.522,.628,.709),cloud);
 let air=mix(vec3f(.889,.827,.729),wetSky,clamp(.26+cloud*.77,0.,1.));
 let optical=max(0.,d-10.)*(.00225+.0019*cloud+(.0055+.0085*low)*mist);
 let g=clamp(dot(normalize(p-f.eye.xyz),f.light.xyz),0.,1.);
 let rim=pow(g,6.)*.345*(1.-cloud);
 var graded=(c-.38)*(1.072-.022*mist)+vec3f(.384,.385,.39);
 var aerosol=air+vec3f(1.,.72,.43)*rim;
 if(f.wind.w>2.5){
   let mid=mix(f.eye.xyz,p,.61);
   let lit=smoothstep(.35,1.17,cloud18(mid));
   aerosol=mix(aerosol,vec3f(.60,.70,.80),.45*(1.-lit));
   aerosol+=vec3f(.26,.18,.085)*lit*(.35+.65*g)*(1.-.74*cloud);
 }
 if(f.wind.z>=2.){
   let mask=u32(f.wind.z);
   for(var j=0u;j<2u;j++){
    let a=f.cars[j];let v=p.xy-a.xy;let dir=vec2f(cos(a.z),sin(a.z));
    let s=dot(v,dir)-5.1;let t=abs(dot(v,vec2f(-dir.y,dir.x)));
    if((mask&(2u<<j))!=0u&&s>0.&&s<19.){
      let cone=length(vec2f(t-.88,p.z-.95+.109*s))/(.44+.31*s);
      graded+=vec3f(.39,.328,.213)*(1.-smoothstep(.37,1.15,cone))*(1.-smoothstep(2.,19.,s))*smoothstep(0.,1.1,s);
    }
    if((mask&(8u<<j))!=0u&&abs(t-1.08)<.5){
      let ds=min(abs(s+.03),abs(s+7.33));
      let g=vec3f(ds,t-1.08,p.z-.91);graded+=vec3f(1.5,.47,.061)*exp(-39.*dot(g,g));
    }
   }
 }
 return mix(graded,aerosol,1.-exp(-optical));
}
fn vehicleShade(p:vec3f)->f32{
 var ao=1.;
 if(f.wind.z>.5&&p.z<.42){
  for(var i=0;i<3;i++){
    let a=f.cars[i];let dir=vec2f(cos(a.z),sin(a.z));let v=p.xy-a.xy;
    let q=abs(vec2f(dot(v,dir)-select(1.29,-.15,i==2),dot(v,vec2f(-dir.y,dir.x))));
    let body=length(max(vec2f(0.),q-vec2f(3.19,1.03)));
    ao*=.57+.43*smoothstep(0.,.96,body);
    let groove=length(max(vec2f(0.),vec2f(q.x-3.05,abs(q.y-.99)-.17)));
    ao*=.69+.31*smoothstep(.0,.34,groove);
  }
 }
 return ao;
}
// Low-frequency Fresnel reflection of the open sky, interruptions from the
// waterfront skyline and local vehicle bounds. Rain rings perturb the film.
fn pooled(c:vec3f,p:vec3f,v:vec3f,cover:f32,rough:f32,visibility:f32)->vec3f{
 if(cover<.015){return c;}
 let flow=f.wind.xy*.012*f.eye.w;
 let tile=p.xy*2.63;let seed=noise(floor(tile)+vec2f(4.,2.));
 let ringPos=fract(tile)-vec2f(.22+.58*seed,.73-.42*seed);
 let age=fract(f.eye.w*1.7+seed*13.);
 let ripple=sin((length(ringPos)-age*.34)*71.)*(1.-smoothstep(.018,.14,abs(length(ringPos)-age*.34)))*(1.-age);
 let n=normalize(vec3f((vec2f(noise(p.xy*6.+flow),rough)-.5)*.078+f.wx.y*ringPos*ripple*.29,1.));
 let ray=reflect(-v,n);
 let lowSky=1.-smoothstep(.09,.53,ray.z);
 let az=atan2(ray.y,ray.x);
 let bank=select(.0,.45,ray.z<.105+.28*noise(vec2f(floor(az*15.),2.)));
 var env=mix(vec3f(.433,.539,.632),vec3f(.929,.882,.793),lowSky)*(1.-bank);
 env=mix(env,vec3f(.632,.71,.774),.47*f.wx.z);
 for(var j=0;j<3;j++){
   let a=f.cars[j];let q=a.xy-p.xy;let n2=vec2f(cos(a.z),sin(a.z));
   let center=q+n2*select(1.25,-.23,j==2);let along=max(0.,dot(center,ray.xy)/max(.05,dot(ray.xy,ray.xy)));
   let r=ray.xy*along-center;let uv=abs(vec2f(dot(n2,r),dot(vec2f(-n2.y,n2.x),r)));
   let blur=.085+.055*along;
   let w=1.-smoothstep(-blur,blur,max(max(uv.x-3.4,uv.y-1.18),along*ray.z-2.79));
   env=mix(env,select(vec3f(.28,.246,.19),vec3f(.18,.285,.293),j==1),.88*w);
 }
 let glint=pow(max(0.,dot(ray,f.light.xyz)),85.)*visibility*(1.-.9*f.wx.z);
 let fresnel=.14+.74*pow(1.-max(.0,dot(v,n)),3.);
 let mud=c*vec3f(.70,.748,.786);
 let film=mix(mud,env,fresnel+.07)+vec3f(1.,.86,.62)*glint*.82+.037*f.wx.y*ripple;
 return mix(c,film,cover);
}

// Both material pipelines use this shared irradiance approximation.
// Coverage moves with the front, anchored in world units at cloud height.
fn cloud18(p:vec3f)->f32{
 let drift=f.wind.xy*.004+vec2f(.00182,-.0011);
 let q=(p.xy-p.z*f.light.xy/max(.3,f.light.z))*.021-drift*f.eye.w;
 if(f.wind.w>2.5){
   // Project a broken moving cloud layer along the actual solar vector.
   let x=vec2f(.82*q.x-.573*q.y,.573*q.x+.82*q.y);
   let sweep=noise(x*2.02+vec2f(.373,.593));
   let roll=noise(x*5.75+.48*sweep+vec2f(.17,.84));
   let pen=noise(vec2f(q.x+.51*q.y,q.y-.51*q.x)*15.9+.76*roll);
   let feather=noise(x*33.45+.92*pen);
   let gap=.38*sweep+.33*roll+.21*pen+.08*feather;
   let penumbra=smoothstep(.368,.634,gap);
   return mix(.164,1.34,penumbra)*(.95+.09*feather);
 }
 let density=noise(q+vec2f(.32,.65))+.24*noise(q*2.75+.65);
 return 1.-.52*smoothstep(.51,.93,density)*smoothstep(.02,.7,f.wx.z);
}
fn daylight18(p:vec3f,n:vec3f,visibility:f32)->vec3f{
 let NdotL=clamp(dot(n,f.light.xyz),0.,1.)*visibility;
 let cloud=f.wx.z;let key=cloud18(p)*NdotL*(1.-.9*cloud);
 let dome=smoothstep(-.85,.89,n.z);
 let air=mix(vec3f(.085,.066,.047),vec3f(.244,.343,.477),dome);
 let fill=mix(air,vec3f(.498,.562,.632)*(.50+.5*dome),cloud);
 let warm=smoothstep(.23,.75,f.light.z);
 let intensity=mix(vec3f(1.95,1.04,.555),vec3f(1.84,1.48,1.158),warm);
 if(f.wind.w>2.5){
   let a=fill*mix(vec3f(.738,.775,.852),vec3f(.95,.97,1.),cloud*cloud);
   return sqrt(max(vec3f(.01),a+key*vec3f(1.95,1.61,1.193)));
 }
 return sqrt(max(vec3f(.01),fill+key*intensity));
}
