// Pack immutable BVH leaves once per scanner, then send only transforms,
// bounds and the traversal order. Leave the original JS path available for
// offline inspection, memory pressure or an unavailable optional module.
export async function range35(read,minimum){
 const stats={active:false,exposures:0,uploads:0,memory:0,rebuilds:0,skips:0};
 let wasm;
 try{
   const bytes=read?await read('range35.wasm'):await (await fetch(new URL('./range35.wasm',import.meta.url))).arrayBuffer();
   wasm=(await WebAssembly.instantiate(bytes,{})).instance.exports;
   if(!wasm.cast35||!wasm.memory||!wasm.__heap_base)return null;
 }catch{return null}
 const {memory,cast35}=wasm;
 const base=(wasm.__heap_base.value+7)&~7,slots=base+72,bank=base+4194304,limit=224*1048576;
 let cursor=bank,key,known=new WeakMap(),U,F,D;
 function ensure(end){
   if(end>limit)return false;
   if(end>memory.buffer.byteLength){
     const next=Math.min(limit,Math.ceil((end+1048575)/4194304)*4194304);
     try{memory.grow((next-memory.buffer.byteLength)/65536)}catch{return false}
   }
   if(!U||U.buffer!==memory.buffer){
     const bytes=memory.buffer;
     U=new Uint32Array(bytes);F=new Float32Array(bytes);D=new Float64Array(bytes);
     stats.memory=bytes.byteLength;
   }
   return true
 }
 function clear(){cursor=bank;known=new WeakMap();stats.rebuilds++}
 // No tree can outlive the scene that generated its local coordinates.
 function prepare(scene,items,n,origin,district){
   const meshes=[],nodes=slots+n*120,index=nodes+scene.end*4;
   if(index+n*4>bank){stats.skips++;return null}
   if(key!==district){key=district;clear()}
   for(let i=0;i<n;i++){
     const mesh=items[i].mesh;
     if(mesh.transient38)continue;
     let ref=known.get(mesh);
     if(!ref){
       const off=cursor,mid=off+mesh.end*4,tri=mid+mesh.index.byteLength;
       cursor=tri+mesh.tri.byteLength;
       ref={off,mid,tri,end:mesh.end};known.set(mesh,ref);
       meshes.push({mesh,ref})
     }
     items[i].span35=ref;
   }
   // Reuse the tail of the upload bank for changing bucket surfaces.
   // These local BVHs are valid for only this scan. Do not cache them.
   let end=cursor;
   for(let i=0;i<n;i++)if(items[i].mesh.transient38){
     const mesh=items[i].mesh;
     const off=end,mid=off+mesh.end*4,tri=mid+mesh.index.byteLength;
     end=tri+mesh.tri.byteLength;
     const ref=items[i].span35={off,mid,tri,end:mesh.end};
     meshes.push({mesh,ref})
   }
   if(!ensure(end)){clear();stats.skips++;return null}
   for(const {mesh,ref} of meshes){
     F.set(mesh.nodes.subarray(0,mesh.end),ref.off>>>2);U.set(mesh.index,ref.mid>>>2);F.set(mesh.tri,ref.tri>>>2)
   }
   stats.uploads+=meshes.length;stats.exposures++;stats.active=true;
   F.set(scene.nodes.subarray(0,scene.end),nodes>>>2);
   U.set(scene.index.subarray(0,n),index>>>2);
   const d=base>>>3,u=base>>>2;
   D[d+3]=minimum;U[u+14]=nodes;U[u+15]=index;U[u+16]=slots;U[u+17]=scene.end;
   for(let i=0,j=slots>>>2;i<n;i++,j+=30){
     const a=items[i],ref=a.span35;
     D.set(a.m,j>>>1);U[j+24]=a.cls;U[j+25]=a.id;
     U[j+26]=ref.off;U[j+27]=ref.mid;U[j+28]=ref.tri;U[j+29]=ref.end;
   }
   function setOrigin(eye){
     D[d]=eye[0];D[d+1]=eye[1];D[d+2]=eye[2];
     for(let i=0,j=(slots>>>3)+9;i<n;i++,j+=15){
       const a=items[i];D[j]=a.x;D[j+1]=a.y;D[j+2]=a.z
     }
   }
   setOrigin(origin);
   function cast(hit,dx,dy,dz){
     if(cast35(base,dx,dy,dz,hit.r)){
       hit.r=D[d+4];hit.mu=D[d+5];hit.cls=U[u+12];hit.id=U[u+13]
     }
   }
   return {cast,setOrigin}
 }
 return {prepare,stats}
}
