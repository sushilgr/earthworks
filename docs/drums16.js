import {buildRock19} from './small19.js';
import {buildDrum} from './roadworks.js';
import {buildBarricade} from './barricade17.js';
// One geometry buffer per map revision. IDs match the two raycasters.
export function createDrums16(geom,queue){
 let last='',mesh=null,structure='',vertices,indices,parts;
 const shapes=new Map();
 function shape(kind){
  if(!shapes.has(kind))shapes.set(kind,kind==='rock'?buildRock19():kind==='barrier'?buildBarricade():buildDrum());
  return shapes.get(kind)
 }
 return function(obstacles){
   if(!obstacles?.length)return null;
   const key=obstacles.map(q=>[q.kind,q.x,q.y,q.z,q.yaw].join(',')).join('/');
   if(key===last)return mesh;
   const topology=obstacles.map(q=>q.kind).join('/');
   const rebuild=!mesh||topology!==structure||!queue;
   if(rebuild){
     parts=obstacles.map(q=>shape(q.kind));structure=topology;
     vertices=new Float32Array(parts.reduce((n,p)=>n+p.vertices.length,0));
     indices=new Uint32Array(parts.reduce((n,p)=>n+p.indices.length,0));
   }
   let base=0,offset=0;
   for(const [j,o] of obstacles.entries()){
     const {vertices:v,indices:k}=parts[j];
     const yaw=o.yaw??(o.kind==='barrier'?0:j*.48),c=Math.cos(yaw),s=Math.sin(yaw);vertices.set(v,base);
     for(let i=base;i<base+v.length;i+=10){
       for(const q of [i,i+3]){const x=vertices[q],y=vertices[q+1];vertices[q]=x*c-y*s;vertices[q+1]=x*s+y*c}
       vertices[i]+=o.x;vertices[i+1]+=o.y;vertices[i+2]+=o.z??-.02;vertices[i+9]=6000+j
     }
     if(rebuild)for(let i=0;i<k.length;i++)indices[offset+i]=k[i]+base/10;
     base+=v.length;offset+=k.length
   }
   if(rebuild){mesh?.v.destroy();mesh?.i.destroy();mesh=geom({vertices,indices})}
   else queue.writeBuffer(mesh.v,0,vertices);
   last=key;
   return mesh
 }
}
