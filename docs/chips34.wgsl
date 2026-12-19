// 32 Houdini pieces, 24 triangles per shape, padded with degenerate faces.
// Two vertices per 64-byte read-only storage record. Slot 1 is the shape
// bank for a lot, and the articulated transforms on the vehicle passes.
struct Chip34 { @location(0) center:vec4f, @location(1) spin:vec4f, @location(2) finish:vec4f }
fn flakeVertex(a:Chip34,id:u32)->VOut{
 let packed=rigs[u32(a.spin.z)*36u+(id>>1u)];
 let xyz=packed[(id&1u)*2u];
 let n=packed[(id&1u)*2u+1u].xyz;
 let cy=cos(a.spin.x);let sy=sin(a.spin.x);let ct=cos(a.spin.y);let st=sin(a.spin.y);
 let basis=mat3x3f(vec3f(cy*ct,sy*ct,-st),vec3f(-sy,cy,0),vec3f(cy*st,sy*st,ct));
 let p=(f.anchor*vec4f(a.center.xyz+(basis*xyz.xyz)*a.center.w,1.)).xyz;
 let normal=(f.anchor*vec4f(basis*n,0.)).xyz;
 return VOut(f.vp*vec4f(p,1.),p,normal,a.finish.xyz,vec2f(a.center.w,xyz.w),xyz.xyz*a.center.w,vec4f(a.spin.w,a.finish.w,a.spin.z,0.));
}
@vertex fn chip34(a:Chip34,@builtin(vertex_index) i:u32,@builtin(instance_index) k:u32)->VOut{
 var o=flakeVertex(a,i);
 o.tag.w=f32(k);
 return o;
}
@vertex fn chip34D(a:Chip34,@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
 let v=flakeVertex(a,i);
 return f.sunvp*vec4f(v.world,1.);
}
fn flakeColor(i:VOut)->vec3f{
 let kind=i32(i.tag.x);
 let brick=kind==4;
 let glass=kind==3;
 let material=select(vec3f(.612,.561,.472),vec3f(.576,.302,.18),brick);
 let tint=mix(material,vec3f(.712,.66,.56),smoothstep(.976,1.08,i.paint.x)*.72);
 let N=normalize(i.normal);
 let surface=i.local.xy+vec2f(.63,-.39)*i.local.z;
 let uv=surface*2.7+vec2f(.37,.59)*i.tag.z;
 let lod=clamp(log2(1250.*length(fwidth(i.world))),0.,8.);
 let rock=textureSampleLevel(cement,repeatSampler,uv,lod);
 let rough=.62+.28*rock.g+.16*rock.a+.08*i.uv.y;
 let shadowed=shadow(i.world,N);
 var skin=tint*(i.paint.x*rough)*(1.-.27*f.wx.x);
 // Material fragments have a dusty torn core underneath the harder
 // facing. Rest coordinates rotate with the actual Houdini grain.
 if(!glass&&lod<4.7){
   let p=i.local+vec3f(.171,.443,.413)*i.tag.z;
   let stone=oxideGrain34(p*117.);
   let powder=oxideGrain34(p*52.+stone*.87);
   let sand=smoothstep(.45,.74,.73*powder+.27*stone);
   let cavity=1.-smoothstep(.24,.37,.51*powder+.49*rock.a);
   let fine=mix(skin,vec3f(.664,.591,.527)*i.paint.x,.45*sand);
   skin=mix(skin,fine*(.62+.72*stone+.12*rock.a-.28*cavity),1.-smoothstep(2.5,4.7,lod));
 }
 let occlusion=mix(1.,.56+.38*smoothstep(-.4,.6,N.z),i.paint.z);
 let color=skin*occlusion*daylight18(i.world,N,shadowed);
 if(glass){
   let R=reflect(normalize(i.world-f.eye.xyz),N);
   let spark=.65*pow(max(0.,dot(R,f.light.xyz)),32.)*shadowed;
   return horizon(R)*.57+vec3f(.041,.072,.068)+spark;
 }
 return harborAir(color,i.world);
}
@fragment fn chip34F(i:VOut)->@location(0) vec4f{
 return vec4f(flakeColor(i),dot(f.fwd.xyz,i.world-f.eye.xyz));
}
@fragment fn captureChip34(i:VOut)->@location(0) vec4u{
 let identity=16u*u32(i.tag.y)+u32(f.fwd.w)-100u;
 let z=dot(f.fwd.xyz,i.world-f.eye.xyz);
 return vec4u(pack4x8unorm(vec4f(flakeColor(i),1.)),bitcast<u32>(z),(14u<<24u)|identity,0u);
}
