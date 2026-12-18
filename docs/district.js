// Group the surrounding city by spatial cells once. The bounds are built from
// entire triangles, not their centers. Streets and long facades stay intact.
export function partitionYard(mesh,earth) {
 const v=mesh.vertices,ix=mesh.indices,groups=new Map();
 // A continuous hole in the paved apron lets the operator dig below zero.
 // Rebuild boundary rectangles from the original per-vertex attributes.
 const extra=[],base=v.length/10;
 const point=i=>i<base?v.subarray(i*10,i*10+10):extra[i-base];
 function triangle(a,b,c){
   const u=point(a),w=point(b),t=point(c);
   const cx=Math.floor((u[0]+w[0]+t[0])/39),cy=Math.floor((u[1]+w[1]+t[1])/39);
   const key=cx+cy*4096;
   let cell=groups.get(key);if(!cell){cell={idx:[],lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]};groups.set(key,cell)}
   cell.idx.push(a,b,c);
   for(let j=0;j<3;j++){cell.lo[j]=Math.min(cell.lo[j],u[j],w[j],t[j]);cell.hi[j]=Math.max(cell.hi[j],u[j],w[j],t[j]);}
 }
 // Four facing vertices per authored tower wall. Store its integer bay
 // coordinates in the existing material slot (64 + column + row * 64).
 // This makes all four elevations close on the corners, even on setbacks.
 // The yard vertex shader restores the material before interpolation.
 const bayUV=[];
 function elevation(a,b,c,d){
   const A=point(a),B=point(b),C=point(c),D=point(d);
   if(Math.abs(A[5])>.02)return;
   const w=Math.hypot(B[0]-A[0],B[1]-A[1]),h=C[2]-B[2];
   if(w<1||h<1)return;
   const nx=Math.min(63,Math.max(1,Math.round(w/1.72)));
   const ny=Math.min(126,Math.max(1,Math.round(h/3.5)));
   bayUV.push(a,64,b,64+nx,c,64+nx+64*ny,d,64+64*ny);
   // A projecting masonry cap on each tier creates actual silhouette,
   // occlusion and a sun-facing return. Use three quads per elevation.
   const tier=h<7,depth=tier ? .13 : .21,thick=tier ? .20 : .36;
   function edge(P,r,z,shading,nx,ny,nz){
     const id=base+extra.length;
     extra.push([P[0]+A[3]*r,P[1]+A[4]*r,P[2]+z,nx,ny,nz,P[6]*shading,P[7]*shading,P[8]*shading,2]);return id
   }
   function band(r,z,t,q,tone,nx,ny,nz){
     const a=edge(D,r,z,tone,nx,ny,nz),b=edge(C,r,z,tone,nx,ny,nz),c=edge(C,t,q,tone,nx,ny,nz),d=edge(D,t,q,tone,nx,ny,nz);
     triangle(a,b,c);triangle(a,c,d);
   }
   band(depth,-thick,depth,0,1.10,A[3],A[4],0);
   band(depth,0,0,0,1.07,0,0,1);
   band(0,-thick,depth,-thick,.69,0,0,-1);
 }
 function cut(poly,k,s,offset){
   let inside=[],outside=[],a=poly.at(-1),da=point(a)[k]*s-offset;
   for(const b of poly){
     const u=point(a),w=point(b),db=w[k]*s-offset;
     if((da>0)!=(db>0)){
       const f=da/(da-db),n=base+extra.length;
       extra.push(u.map((x,j)=>x+(w[j]-x)*f));inside.push(n);outside.push(n);
     }
     (db>0?outside:inside).push(b);a=b;da=db;
   }
   for(let i=2;i<outside.length;i++)triangle(outside[0],outside[i-1],outside[i]);
   return inside
 }
 let waterline=0,surfaceArea=0;
 for(let i=0;i<ix.length;i+=3){
   const a=ix[i],b=ix[i+1],c=ix[i+2],tag=v[a*10+9];
   // Take the level from the broadest horizontal water triangle.
   // Wake ribbons just above the surface are deliberately much smaller.
   if(tag===6&&v[a*10+1]>=29){
     const u=point(a),w=point(b),t=point(c);
     const area=Math.abs((w[0]-u[0])*(t[1]-u[1])-(w[1]-u[1])*(t[0]-u[0]));
     if(area>surfaceArea&&Math.abs(w[2]-t[2])<.04&&Math.abs(t[2]-u[2])<.04){
       waterline=u[2];surfaceArea=area;
     }
   }
   // Supersede the old ribbon windows with recessed individual bays.
   if(tag===15&&v[a*10+1]<29)continue;
   if(tag===14&&ix[i+3]===a&&ix[i+4]===c)elevation(a,b,c,ix[i+5]);
   // The legacy industrial apron also has a buried cap at z = −0.07 m. Clear it
   // under the pad so a deep cut can expose the excavated soil surface.
   const cap=tag===2&&v[a*10+2]<-.04&&v[a*10+2]>-2&&v[a*10+2]===v[b*10+2]&&v[a*10+2]===v[c*10+2];
   if(earth&&(tag===1||tag===8||tag===6||cap)){
     let poly=[a,b,c];for(const [k,s] of [[0,1],[0,-1],[1,1],[1,-1]]){if(!poly.length)break;poly=cut(poly,k,s,13.997)}
   }else triangle(a,b,c);
 }
 const vertices=new Float32Array(v.length+extra.length*10);vertices.set(v);extra.forEach((a,i)=>vertices.set(a,v.length+i*10));
 for(let i=0;i<bayUV.length;i+=2)vertices[bayUV[i]*10+9]=bayUV[i+1];
 // Encode the few rigid harbor ranges in the material stream. Their
 // simulation-time heave is evaluated identically in depth and color passes.
 for(const [i,range] of (mesh.animated??[]).entries()){
   const end=range.first+range.count;
   if(range.first<0||end>base)throw Error('Harbor range outside the source mesh');
   for(let j=range.first;j<end;j++){
     const id=10*j+9;
     if(vertices[id]<16)vertices[id]+=8192+16*i;
   }
 }
 const cells=[];let count=0;
 for(const {idx,lo,hi} of groups.values()){
   cells.push({first:count,n:idx.length,center:lo.map((x,j)=>(x+hi[j])*.5),extent:lo.map((x,j)=>(hi[j]-x)*.5+(j===2 ? .12 : .01))});count+=idx.length;
 }
 const indices=new Uint32Array(count);let pos=0;
 for(const {idx} of groups.values()){indices.set(idx,pos);pos+=idx.length}
 return {vertices,indices,cells,waterline}
}
// Clip-space planes for the WebGPU depth interval [0,w].
export function planes(m,o){
 const row=j=>[m[o+j],m[o+4+j],m[o+8+j],m[o+12+j]],w=row(3);
 const side=(j,k)=>row(j).map((v,i)=>w[i]+v*k);
 return [side(0,1),side(0,-1),side(1,-1),side(1,1),row(2),side(2,-1)];
}
export function visible(cell,planes){
 const [x,y,z]=cell.center,[dx,dy,dz]=cell.extent;
 for(const [a,b,c,d] of planes)if(a*x+b*y+c*z+d+Math.abs(a)*dx+Math.abs(b)*dy+Math.abs(c)*dz<0)return false;
 return true;
}
export function drawVisible(pass,cells,frustum){
 let begin=0,n=0,total=0;
 for(const cell of cells){
   if(!visible(cell,frustum))continue;
   if(begin+n!==cell.first){if(n)pass.drawIndexed(n,1,begin);begin=cell.first;n=0;}
   n+=cell.n;total+=cell.n;
 }
 if(n)pass.drawIndexed(n,1,begin);
 return total/3;
}
