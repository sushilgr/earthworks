struct Drop { @builtin(position) pos:vec4f, @location(0) uv:vec2f, @location(1) tint:vec4f }
@vertex fn rainV(@builtin(vertex_index) id:u32,@builtin(instance_index) i:u32)->Drop{
 let uv=array<vec2f,6>(vec2f(-1,-1),vec2f(1,-1),vec2f(1,1),vec2f(-1,-1),vec2f(1,1),vec2f(-1,1))[id];
 let t=f.eye.w;let z=f32(i);let rng=vec3f(hash(vec2f(z,1.)),hash(vec2f(4.,z)),hash(vec2f(z,7.)));
 var p=vec3f(0.);var ink=vec4f(0.);
 if(i<3600u){
   let vel=vec3f(f.wind.xy*.55,-8.-rng.y*3.);
   let center=f.eye.xyz+f.fwd.xyz*12.;
   let size=vec3f(36.,36.,22.);
   p=(fract(rng+(t*vel-center)/size+.5)-.5)*size+center;
   let dist=distance(f.eye.xyz,p);
   let alpha=smoothstep(1.7,6.,dist)*(1.-smoothstep(19.,31.,dist))*smoothstep(-.06,.14,p.z)*(.15+.12*rng.z);
   p+=f.right.xyz*(uv.x*max(.004,.00052*dist))+vel*uv.y*.011;
   ink=vec4f(.796,.87,.931,alpha);
 }else{
   let wheel=f.wheels[(i-3600u)%12u];let car=f.cars[(i-3600u)%12u/6u];
   let dir=vec2f(cos(car.z),sin(car.z));let side=select(-1.,1.,i%2u==0u)*vec2f(-dir.y,dir.x);
   let age=fract(t*2.3+rng.y)*.43;let speed=abs(car.w);
   let v=clamp(speed*.31,0.,1.);
   let lift=1.1+1.56*rng.x;
   let rise=age*(lift*v-4.905*age);
   let q=wheel.xy-dir*(age*car.w*(.88+.48*rng.z))+side*(.095+age*(.34+rng.y*1.9)*v);
   p=vec3f(q,wheel.z+.058+rise);
   let radius=(.009+.034*rng.z)*v;
   p+=(f.right.xyz*uv.x+f.up.xyz*uv.y)*radius;
   ink=vec4f(mix(vec3f(.32,.239,.186),vec3f(.725,.738,.706),rng.z),wheel.w*smoothstep(-.05,.045,rise)*v*.64);
 }
 return Drop(f.vp*vec4f(p,1.),uv,ink);
}
@fragment fn rainF(s:Drop)->@location(0) vec4f{
 return vec4f(s.tint.rgb,s.tint.a*(1.-smoothstep(.03,1.,dot(s.uv,s.uv))));
}
