// Keep intact sections of cracked walls on the GPU. Ribbons are triangle
// lists. A move copies exact vec4 words, including the normal, UV and ID.
// The command stream is regenerated only when at least one ribbon changes.
const code=`
@group(0) @binding(0) var<storage,read> old:array<vec4u>;
@group(0) @binding(1) var<storage,read> changes:array<vec4u>;
@group(0) @binding(2) var<storage,read_write> assembled:array<vec4u>;
@compute @workgroup_size(128)
fn assemble(@builtin(workgroup_id) group:vec3u,@builtin(local_invocation_index) t:u32){
 let op=changes[group.x+1u];
 if(t>=op.z){return;}
 let i=op.x+t;
 if(op.w==0u){assembled[op.y+t]=old[i];}
 else{assembled[op.y+t]=changes[changes[0].x+1u+i];}
}`;
export async function seamStream34(device){
 const B=GPUBufferUsage,queue=device.queue;
 const pipe=await device.createComputePipelineAsync({label:'Rebuild fracture ribbons',layout:'auto',compute:{module:device.createShaderModule({label:'Stream intact seams',code}),entryPoint:'assemble'}});
 const layout=pipe.getBindGroupLayout(0);
 const stats={edits:0,retained:0,full:0,bytes:0,raw:0};
 const usage=B.VERTEX|B.STORAGE|B.COPY_DST;
 function sized(b,n,u){
   if(b&&b.size>=n)return b;
   b?.destroy();
   const size=2**Math.ceil(Math.log2(Math.max(n,65536)));
   return device.createBuffer({size,usage:u})
 }
 // Size both sides of the swap and the patch stream under the loading
 // cover. A custom wall can exceed the estimate, so keep the grow path.
 function reserve(g,bonds){
   const units=Math.max(1,Math.ceil(bonds/256));
   const reserveOne=(old,n,flags)=>{
     if(old?.size>=n)return old;
     old?.destroy();
     return device.createBuffer({size:n,usage:flags})
   };
   g.v=reserveOne(g.v,units*262144,usage);
   g.previous=reserveOne(g.previous,units*262144,usage);
   g.patch=reserveOne(g.patch,units*65536,B.STORAGE|B.COPY_DST)
 }
 function upload(encoder,g,p,contiguous){
   g.n=p.cracks.length/12;
   if(!g.n)return;
   const bytes=p.cracks.byteLength,d=p.cutPatch;
   stats.raw+=bytes;
   if(!contiguous||!g.v||!d?.length||d[1]!==p.cracks.length||d[2]!==p.cutVersion||d.byteLength>=bytes){
     g.v=sized(g.v,bytes,usage);queue.writeBuffer(g.v,0,p.cracks);
     stats.bytes+=bytes;stats.full++;
     return
   }
   g.previous=sized(g.previous,bytes,usage);
   g.patch=sized(g.patch,d.byteLength,B.STORAGE|B.COPY_DST);
   queue.writeBuffer(g.patch,0,d);
   const pass=encoder.beginComputePass({label:'Patch revealed fracture edges'});
   const cached=g.bindings??=new WeakMap();
   let record=cached.get(g.v);
   if(!record||record.dst!==g.previous||record.patch!==g.patch){
     const group=device.createBindGroup({layout,entries:[g.v,g.patch,g.previous].map((buffer,binding)=>({binding,resource:{buffer}}))});
     record={group,dst:g.previous,patch:g.patch};cached.set(g.v,record);
   }
   pass.setPipeline(pipe);pass.setBindGroup(0,record.group);pass.dispatchWorkgroups(d[0]);pass.end();
   const old=g.v;g.v=g.previous;g.previous=old;
   stats.bytes+=d.byteLength;stats.retained+=bytes-d.byteLength;stats.edits++;
 }
 return {stats,upload,reserve}
}
