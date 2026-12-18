import {appendLidarHead16} from './lidar16.js';
import {receiver} from './receiver.js';
import {buildTruck} from './truck.js';
// The dump body uses the same hinge in the mesh, vehicle and contact solver.
// Extra slots are the fixed receiving strip and a three-stage hydraulic hoist.
export function createTruckRig(){
 const asset=buildTruck(),v=[],i=[],base=asset.vertices.length/10;
 const ink=[.17,.19,.19],saffron=[.97,.73,.26],white=[.95,.91,.8];
 const add=(p,n,color,id)=>{v.push(...p,...n,...color,id);return base+v.length/10-1};
 function line(x,y,X,Y,width,color=saffron,z=.028){
   const s=width/(2*Math.hypot(X-x,Y-y)),a=(Y-y)*s,b=(x-X)*s;
   const k=add([x+a,y+b,z],[0,0,1],color,9);
   for(const p of [[X+a,Y+b,z],[X-a,Y-b,z],[x-a,y-b,z]])add(p,[0,0,1],color,9);
   i.push(k,k+1,k+2,k,k+2,k+3)
 }
 for(let s of [-1,1]){
   // Reflective chevrons lead into an open-sided receiving lane.
   for(let j=0;j<9;j++){
     const a=j*.98-4.5;
     line(1.93*s,a,1.93*s,a+.68,.115,white);
     line(2.06*s,a+.68,2.4*s,a+.94,.16,saffron);
   }
   for(let j=0;j<6;j++)line(1.85*s,5+j*1.5,1.85*s,5.8+j*1.5,.085,white);
   line(.78*s,.46,0,-.29,.13,white);
   line(.78*s,1.12,0,.37,.13,white);
 }
 line(-1.92,-4.56,1.92,-4.56,.18);

 const piston=(id,r,color)=>{
   for(let k=0;k<16;k++){
     const j=base+v.length/10;
     for(const [a,d] of [[k,0],[k+1,0],[k+1,1],[k,1]]){
       const c=Math.cos(Math.PI*a/8),s=Math.sin(Math.PI*a/8);
       add([r*c,r*s,d],[c,s,0],color,id)
     }
     i.push(j,j+1,j+2,j,j+2,j+3)
   }
 };
 piston(10,.15,ink);piston(11,.115,[.57,.59,.57]);piston(12,.086,[.81,.83,.81]);
 appendLidarHead16(v,i,base);
 const station=receiver(v,i,base);
 const vertices=new Float32Array(asset.vertices.length+v.length),indices=new Uint32Array(asset.indices.length+i.length);
 vertices.set(asset.vertices);vertices.set(v,asset.vertices.length);indices.set(asset.indices);indices.set(i,asset.indices.length);
 const matrices=new Float32Array(16*station.slots);
 function update(t){
   t.pose(matrices);const m=matrices,dirty=station.update(m,t);
   m.set([1,0,0,0,0,1,0,0,0,0,1,0,t.bayX,t.bayY,0,1],144);
   const X=m[12]+.04*m[0]+.66*m[8],Y=m[13]+.04*m[1]+.66*m[9],Z=m[14]+.04*m[2]+.66*m[10];
   const dx=m[28]+1.46*m[16]+1.03*m[24]-X,dy=m[29]+1.46*m[17]+1.03*m[25]-Y,dz=m[30]+1.46*m[18]+1.03*m[26]-Z;
   const len=Math.hypot(dx,dy,dz),u=dx/len,v=dy/len,w=dz/len;
   for(let j=0;j<3;j++){
     const span=1.33,along=j*(len-span)/2;
     m.set([m[5]*w-m[6]*v,m[6]*u-m[4]*w,m[4]*v-m[5]*u,0,m[4],m[5],m[6],0,u*span,v*span,w*span,0,X+u*along,Y+v*along,Z+w*along,1],(10+j)*16)
   }
   return dirty
 }
 return {vertices,indices,matrices,update}
}
