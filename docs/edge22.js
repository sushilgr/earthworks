// Bevel the closed, six-quad hard-surface islands in the packed KineFX rigs.
// Topology is checked before any edit. Edges slide in their own face plane,
// including on sheared panels. No additional draws or per-frame mesh updates.
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const unit=a=>{const l=Math.hypot(...a);return a.map(x=>x/l)};
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const sum=(a,b)=>a.map((x,i)=>x+b[i]);
export function dress22(rig,type){
 if(!['excavator','dozer','crane'].includes(type))return rig;
 const {vertices:v,indices:ind}=rig,uses=new Uint16Array(v.length/10);
 for(const i of ind)uses[i]++;
 const geom=v.slice(),extra=[],tri=[],xyz=(i,off=0)=>Array.from(geom.subarray(i*10+off,i*10+off+3));
 let boxes=0,maxInset=0;
 function facet(ids,seed){
   const norm=unit(ids.map(i=>xyz(i,3)).reduce(sum)),b=(v.length+extra.length)/10;
   const wear=Math.imul(seed^0x273fd1,0x3c6ef35f)>>>0,amount=(wear%101)>87?.55:.025+(wear%23)*.004;
   const rim=(wear&32)?[.415,.366,.30]:[.305,.30,.29];
   for(const i of ids)extra.push(...xyz(i),...norm,...xyz(i,6).map((c,j)=>c+(rim[j]-c)*amount),v[i*10+9]);
   const a=xyz(ids[0]),q=sub(xyz(ids[1]),a),r=sub(xyz(ids[2]),a);
   const flip=dot(cross(q,r),norm)<0;
   for(let j=2;j<ids.length;j++)tri.push(b,b+j-(flip?0:1),b+j-(flip?1:0))
 }
 scan:for(let s=0;s+36<=ind.length;s+=3){
   const base=ind[s],bone=v[10*base+9];
   if(bone>=(type==='crane'?23:36)||ind[s+1]!==base+6||ind[s+2]!==base+3||ind[s+6]!==base+4)continue;
   let refs=0;
   for(let i=base;i<base+24;i++){
     if(v[10*i+9]!==bone||v[10*i]!==v[10*(i-(i-base)%3)]||v[10*i+1]!==v[10*(i-(i-base)%3)+1]||v[10*i+2]!==v[10*(i-(i-base)%3)+2])continue scan;
     refs+=uses[i]
   }
   if(refs!==36)continue;
   const part=ind.subarray(s,s+36);
   if(new Set(part).size!==24||Math.min(...part)!==base||Math.max(...part)!==base+23)continue;
   const edges=new Map(),insets=new Map();let shortest=1e4,longest=0;
   for(let f=0;f<36;f+=6){
     const face=part.subarray(f,f+6);
     if(new Set(face).size!==4)continue scan;
     const perimeter=new Map();
     for(let k=0;k<6;k++){
       let a=face[k],b=face[k%3===2?k-2:k+1];if(a>b)[a,b]=[b,a];
       const key=a*1e6+b;
       if(perimeter.has(key))perimeter.delete(key);else perimeter.set(key,[a,b])
     }
     for(const [a,b] of perimeter.values()){
       const u=(a-base)/3|0,w=(b-base)/3|0,key=u*8+w;
       if(u===w)continue scan;
       const vec=sub(xyz(b),xyz(a)),length=Math.hypot(...vec);
       if(length<.018)continue scan;
       shortest=Math.min(shortest,length);longest=Math.max(longest,length);
       const dir=unit(vec);
       insets.set(a,sum(insets.get(a)||[0,0,0],dir));
       insets.set(b,sub(insets.get(b)||[0,0,0],dir));
       const edge=edges.get(key)||[];edge.push(a,b);edges.set(key,edge);
     }
   }
   if(edges.size!==12||insets.size!==24||longest<.21||[...edges.values()].some(e=>e.length!==4))continue;
   const radius=Math.min(.008,shortest*.128,longest*.016);
   for(const [i,d] of insets){
     for(let j=0;j<3;j++)geom[i*10+j]+=radius*d[j];
     maxInset=Math.max(maxInset,radius*Math.hypot(...d))
   }
   for(const [key,[a,b,c,d]] of edges)facet([a,b,d,c],base+key);
   for(let i=base;i<base+24;i+=3)facet([i,i+1,i+2],i);
   boxes++;s+=33
 }
 const vertices=new Float32Array(geom.length+extra.length),indices=new Uint32Array(ind.length+tri.length);
 vertices.set(geom);vertices.set(extra,geom.length);indices.set(ind);indices.set(tri,ind.length);
 return {vertices,indices,boxes,maxInset}
}
