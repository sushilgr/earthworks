// Attach procedural street architecture to the physical envelope. All
// clipping happens in the intact local frame, once per generated building.
// A submitted triangle belongs to exactly one rigid body. No stretching or
// static replacement mesh is used when a support comes loose.
function turn(x,y,z,q){
 const a=q[0],b=q[1],c=q[2],d=q[3];
 const u=2*(b*z-c*y),v=2*(c*x-a*z),w=2*(a*y-b*x);
 return [x+d*u+b*w-c*v,y+d*v+c*u-a*w,z+d*w+a*v-b*u];
}
function hull(input){
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const list=input.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 const chain=[];
 function append(p,k){
  while(chain.length>=k&&cross(chain.at(-2),chain.at(-1),p)<=1e-7)chain.pop();
  chain.push(p);
 }
 for(const p of list)append(p,2);
 const k=chain.length+1;
 for(let i=list.length-2;i>=0;i--)append(list[i],k);
 chain.pop();return chain;
}
function envelope(p,lot){
 const H=lot.story*lot.floors,W=lot.width*.5,D=lot.depth;
 const sides=[
  [1,0,0,2], [1,D,0,2], [0,-W,1,2], [0,W,1,2], [2,H,0,1]
 ].map(([k,w,u,v])=>({k,w,u,v,panels:[],points:[]}));
 const bodies=p.bodies,mesh=p.mesh,poses=[];
 for(let n=0;n<bodies.length;n+=12){
  const q=bodies.slice(n+4,n+8);
  poses.push({offset:bodies.slice(n,n+3),q,inv:[-q[0],-q[1],-q[2],q[3]]});
 }
 for(let j=0;j<mesh.length;j+=12){
  const id=mesh[j+9],pose=poses[id],a=turn(mesh[j],mesh[j+1],mesh[j+2],pose.q);
  for(let k=0;k<3;k++)a[k]+=pose.offset[k];
  for(const side of sides)if(Math.abs(a[side.k]-side.w)<.021){
   (side.points[id]??=[]).push([a[side.u],a[side.v]]);
  }
 }
 for(const side of sides){
  side.points.forEach((points,id)=>{
   const poly=hull(points);if(poly.length<3)return;
   let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;
   const edges=[];let a=poly.at(-1);
   for(const b of poly){
    left=Math.min(left,b[0]);right=Math.max(right,b[0]);
    bottom=Math.min(bottom,b[1]);top=Math.max(top,b[1]);
    const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.sqrt(dx*dx+dy*dy);
    if(len>1e-5)edges.push([-dy/len,dx/len,(dy*a[0]-dx*a[1])/len]);
    a=b;
   }
   if(right-left>.001&&top-bottom>.001)side.panels.push({id,edges,left,right,bottom,top});
  });
  side.points=null;
 }
 return {sides,poses,W,D,H};
}
// The clip planes follow actual prism edges, including diagonals. Propagate
// normals, color gradients and material IDs to the new cut vertices.
function clip(poly,side,panel){
 const {u,v}=side;
 for(const [x,y,z] of panel.edges){
  let a=poly.at(-1),d=a[u]*x+a[v]*y+z;
  const out=[];
  for(const b of poly){
   const next=b[u]*x+b[v]*y+z;
   if((d<0)!==(next<0)){
    const t=d/(d-next),at=[];
    for(let k=0;k<10;k++)at.push(a[k]+(b[k]-a[k])*t);
    out.push(at);
   }
   if(next>=0)out.push(b);
   d=next;a=b;
  }
  if(out.length<3)return null;
  poly=out;
 }
 return poly;
}
export function bindStreet(p,lot,parcel){
 if(!parcel?.indices?.length)throw Error('Missing street geometry for '+lot.i);
 const {poses,sides,W,D,H}=envelope(p,lot);
 if(sides.some(s=>!s.panels.length))throw Error('Physical envelope mismatch at '+lot.i+': '+sides.map(s=>s.panels.length));
 const site=lot.site,c=Math.cos(site.yaw),s=Math.sin(site.yaw);
 const art=parcel.vertices,ix=parcel.indices,verts=[];
 for(let i=0;i<art.length;i+=10){
  const x=art[i]-site.x,y=art[i+1]-site.y;
  verts.push([c*x+s*y,c*y-s*x,art[i+2]-(site.z||0),c*art[i+3]+s*art[i+4],
              c*art[i+4]-s*art[i+3],art[i+5],art[i+6],art[i+7],art[i+8],art[i+9]]);
 }
 const out=[],radii=new Float32Array(poses.length);
 function vertex(id,a){
  const {offset:o,inv:q}=poses[id];
  // The continuous outer skin lies 3–5 mm clear of its backing panels.
  const x=a[0]*(1+.004/W)-o[0],y=(a[1]-.5*D)*(1+.008/D)+.5*D-o[1],z=a[2]*(1+.004/H)-o[2];
  const v=turn(x,y,z,q),n=turn(a[3],a[4],a[5],q);
  radii[id]=Math.max(radii[id],x*x+y*y+z*z);
  // Store planar UVs *before* inverse body rotation and clipping gaps.
  // 5-bit material + body index fits exactly in a float. UVs are in metres.
  const horizontal=Math.abs(a[5])>.75;
  const u=horizontal?a[0]:Math.abs(a[3])>Math.abs(a[4])?a[1]:a[0];
  const t=horizontal?a[1]:a[2];
  const mat=surfaceCode(a[9],a[0],a[1],a[2],a[5],W,D);
  out.push(v[0],v[1],v[2],n[0],n[1],n[2],a[6],a[7],a[8],id*32+mat,u,t);
 }
 function emit(id,poly){
  for(let j=2;j<poly.length;j++){
   const a=poly[0],b=poly[j-1],d=poly[j];
   const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],x=d[0]-a[0],y=d[1]-a[1],z=d[2]-a[2];
   if((v*z-w*y)**2+(w*x-u*z)**2+(u*y-v*x)**2<1e-15)continue;
   vertex(id,a);vertex(id,b);vertex(id,d);
  }
 }
 for(let j=0;j<ix.length;j+=3){
  const a=verts[ix[j]],b=verts[ix[j+1]],d=verts[ix[j+2]];
  const x=(a[0]+b[0]+d[0])/3,y=(a[1]+b[1]+d[1])/3,z=(a[2]+b[2]+d[2])/3;
  if(z<.025&&a[5]<-.995&&Math.abs(x)<W&&y>0&&y<D)continue;
  // Outboard components such as stairs, balconies and storefront awnings
  // belong to the wall, even when their top surface is horizontal.
  let side=sides[0],dist=y;
  if(D-y<dist){side=sides[1];dist=D-y;}
  if(W-Math.abs(x)<dist){side=sides[x>0?3:2];dist=W-Math.abs(x);}
  if(H-z<dist)side=sides[4];
  const {u,v}=side,poly=[a,b,d];
  const l=Math.min(a[u],b[u],d[u]),r=Math.max(a[u],b[u],d[u]),
        low=Math.min(a[v],b[v],d[v]),high=Math.max(a[v],b[v],d[v]);
  const mx=(l+r)*.5,my=(low+high)*.5;
  let nearest=Infinity,owner=-1,drawn=false;
  for(const g of side.panels){
   const dx=Math.max(0,g.left-mx,mx-g.right),dy=Math.max(0,g.bottom-my,my-g.top);
   let gap=dx*dx+dy*dy;
   if(gap<nearest){
    // Resolve overlapping bounding rectangles at diagonal fracture seams.
    for(const e of g.edges)gap+=Math.min(0,e[0]*mx+e[1]*my+e[2])**2;
    if(gap<nearest){nearest=gap;owner=g.id;}
   }
   if(g.left>r||g.right<l||g.top<low||g.bottom>high)continue;
   // Very small details keep their thickness across the building's fine
   // expansion joints. Broader features are split on the prism boundaries.
   if(r-l<.09&&high-low<.09)continue;
   const parts=clip(poly,side,g);if(parts){emit(g.id,parts);drawn=true;}
  }
  if(!drawn)emit(owner,poly);
 }
 for(let j=0;j<radii.length;j++)radii[j]=Math.sqrt(radii[j])+.04;
 return {stream:new Float32Array(out),radii,panels:sides.map(s=>s.panels.length)};
}

// Encode the same wall classes in both indexed and fracture streams. A tag
// offset distinguishes a building surface from pavement or the harbor.
export function indexedStreet(lot,parcel){
 const v=parcel.vertices.slice(),b=lot.site,c=Math.cos(b.yaw),s=Math.sin(b.yaw);
 for(let i=0;i<v.length;i+=10){
  const x=v[i]-b.x,y=v[i+1]-b.y;
  v[i+9]=32+surfaceCode(v[i+9],c*x+s*y,c*y-s*x,v[i+2]-(b.z||0),v[i+5],lot.width*.5,lot.depth);
 }
 return {vertices:v,indices:parcel.indices}
}
function surfaceCode(tag,x,y,z,nz,W,D){
 const panel=Math.abs(nz)<=.75&&z>=-.02&&(Math.min(Math.abs(y),Math.abs(y-D))<.002||Math.abs(Math.abs(x)-W)<.002);
 return panel&&tag===0?16:panel&&tag===2?17:tag
}
