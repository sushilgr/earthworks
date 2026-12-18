// Same metre-scale face for rendering, the optical ID buffer and both
// LiDAR workers. Above grade only. Class 3, instance 9999 is the apron tool.
let shell;
export function ploughMesh21(){
 if(shell)return shell;
 const v=[],i=[];
 const steel=[.29,.32,.32],lip=[.5,.51,.48],paint=[.93,.53,.094],black=[.129,.147,.151];
 function box(x,y,z,w,d,h,color){
   const center=[x,y,z],rad=[w/2,d/2,h/2];
   for(let a=0;a<3;a++)for(const sign of [-1,1]){
     const n=[0,0,0];n[a]=sign;
     const off=v.length/10;
     for(const [u,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
       const q=center.slice();q[a]+=sign*rad[a];q[(a+1)%3]+=u*rad[(a+1)%3];q[(a+2)%3]+=sign*b*rad[(a+2)%3];
       v.push(...q,...n,...color,7)
     }
     i.push(off,off+1,off+2,off,off+2,off+3)
   }
 }
 box(0,0,0,1.34,.10,.84,steel);
 box(0,0,.397,1.38,.16,.086,paint);box(0,0,-.365,1.38,.154,.15,lip);
 for(const s of [-1,1]){
   for(let j=-3;j<=3;j++){
     box(j*.19,.061*s,-.012,.037,.02,.56,black);
     box(j*.19,.075*s,.251,.066,.01,.067,lip)
   }
   for(let j=-2;j<=2;j++)box(j*.264,.078*s,.11,.127,.004,.085,paint)
 }
 return shell={vertices:new Float32Array(v),indices:new Uint32Array(i)}
}
export const visible21=b=>!!b?.active&&b.z>-.44;
export function apronMesh21(geom,q){
 const shape=ploughMesh21(),v=shape.vertices.slice(),mesh=geom(shape);
 return b=>{
  if(!visible21(b))return null;
  const c=Math.cos(b.yaw||0),s=Math.sin(b.yaw||0),a=shape.vertices;
  for(let k=0;k<v.length;k+=10){
    v[k]=c*a[k]-s*a[k+1]+b.x;v[k+1]=s*a[k]+c*a[k+1]+b.y;v[k+2]=a[k+2]+b.z;
    v[k+3]=c*a[k+3]-s*a[k+4];v[k+4]=s*a[k+3]+c*a[k+4]
  }
  q.writeBuffer(mesh.v,0,v);return mesh
 }
}
