// Clip finish profiles against the actual exterior fracture paths once, at
// construction time. Every vertex keeps the backing shard ID. The sill, sash
// and cornice consequently break along exactly the same seams as their host.
export function cutFinishes(p,lot){
 if(!lot || lot.mode===2)return new Float32Array();
 const stream=p.mesh,parts=p.bodies,faces=[],out=[];
 for(let i=0;i<stream.length;i+=36){
  const ring=stream[i+11]===5&&stream[i+22]<0&&stream[i+34]<0;
  if(!ring&&(stream[i+11]!==0||stream[i+4]>-.999999||stream[i]!==0||stream[i+2]!==0))continue;
  const id=stream[i+9],at=id*12,y=parts[at+1]+stream[i+1];
  // Do not attach a second facade to the rear frame or to rotated slabs.
  if(Math.abs(parts[at+7]-1)>1e-5||y>3.345||y<2.9)continue;
  const x=stream[i+18],z=stream[i+19];
  const f=faces[id]??(faces[id]={id,kind:parts[at+8],front:stream[i+1],ring:[],x0:x,x1:x,z0:z,z1:z});
  f.ring.push([x,z]);
  f.x0=Math.min(x,f.x0);f.x1=Math.max(x,f.x1);
  f.z0=Math.min(z,f.z0);f.z1=Math.max(z,f.z1);
 }
 function clip(ring,axis,side,value){
  const dst=[];let a=ring.at(-1),da=(a[axis]-value)*side;
  for(const b of ring){
   const db=(b[axis]-value)*side;
   if((da<0)!==(db<0)){
    const h=da/(da-db);dst.push([a[0]+h*(b[0]-a[0]),a[1]+h*(b[1]-a[1])]);
   }
   if(db>=0)dst.push(b);a=b;da=db;
  }
  return dst;
 }
 function attach(f,poly,d,k,shade){
  const ox=parts[f.id*12],oz=parts[f.id*12+2],back=f.front+.002,front=f.front-d;
  const vertex=(p,y,nx,ny,nz)=>out.push(p[0]-ox,y,p[1]-oz,nx,ny,nz,Math.abs(nx)>.65?y:p[0],Math.abs(nz)>.65?y:p[1],k,f.id,shade,4);
  const n=poly.length,mid=[0,0];
  for(const a of poly){mid[0]+=a[0]/n;mid[1]+=a[1]/n;}
  for(let j=0;j<n;j++){
   const a=poly[j],b=poly[(j+1)%n],dx=b[0]-a[0],dz=b[1]-a[1];
   const len=Math.hypot(dx,dz);if(len<.00005)continue;
   vertex(mid,front,0,-1,0);vertex(a,front,0,-1,0);vertex(b,front,0,-1,0);
   const nx=dz/len,nz=-dx/len;
   vertex(a,front,nx,0,nz);vertex(a,back,nx,0,nz);vertex(b,front,nx,0,nz);
   vertex(b,front,nx,0,nz);vertex(a,back,nx,0,nz);vertex(b,back,nx,0,nz);
  }
 }
 const facesByKind=[[],[],[],[],[]];
 for(const f of faces)if(f&&f.ring.length>=3)facesByKind[f.kind].push(f);
 const infill=[...facesByKind[0],...facesByKind[1],...facesByKind[4]];
 function trim(group,x,z,w,h,d,k,shade=1){
  const x0=x-w*.5,x1=x+w*.5,z0=z-h*.5,z1=z+h*.5;
  for(const f of group){
   if(f.x0>=x1||f.x1<=x0||f.z0>=z1||f.z1<=z0)continue;
   let r=f.ring;
   if(f.x0<x0)r=clip(r,0,1,x0);if(r.length<3)continue;
   if(f.x1>x1)r=clip(r,0,-1,x1);if(r.length<3)continue;
   if(f.z0<z0)r=clip(r,1,1,z0);if(r.length<3)continue;
   if(f.z1>z1)r=clip(r,1,-1,z1);if(r.length>=3)attach(f,r,d,k,shade);
  }
 }
 const {floors,bays}=lot,span=bays===4?2.16:2.36,left=9.48-bays*span*.5;
 const [,lintel,piers,glass]=facesByKind;
 const stone=5,trimMetal=6,frame=7,accent=8;
 for(let floor=0;floor<floors;floor++){
  const start=floor*3.12,roof=start+3.12,top=floor===floors-1;
  for(let i=0;i<=bays;i++){
   const x=left+i*span;
   trim(piers,x,start+2.579,.505,.128,.064,stone);
   trim(piers,x,start+2.469,.46,.059,.033,stone,.84);
   if(!floor){
    trim(piers,x,.157,.501,.285,.084,stone,.69);
    trim(piers,x,.342,.499,.058,.068,stone,.89);
   }
  }
  for(let bay=0;bay<bays;bay++){
   const x=left+(bay+.5)*span,w=span-.52;
   if(floor||bay!==Math.floor(bays/2)){
    // Deep set sash pockets, a central meeting rail and a narrow top light.
    for(const direction of [-1,1]){
     const u=x+direction*w*.25;
     for(const sign of [-1,1])trim(glass,u+sign*(w*.25-.051),start+1.87,.063,1.545,.077,frame);
     trim(glass,u,start+1.84,w*.5-.047,.067,.089,frame);
     trim(glass,u,start+2.607,w*.5-.047,.078,.080,frame);
     trim(glass,u,start+1.136,w*.5-.047,.076,.083,frame);
     trim(glass,u,start+2.234,.025,.708,.039,frame,.86);
    }
    trim(infill,x,start+1.018,w-.027,.086,.157,stone);
    trim(infill,x,start+.945,w-.089,.046,.074,stone,.80);
   }
   if(!floor)trim(infill,x,.145,w-.028,.256,.107,stone,.76);
   // Pressed-metal cornice with individual raised dentils and a drip edge.
   trim(lintel,x,roof-.385,span-.024,.068,.057,stone,.88);
   trim(lintel,x,roof-.071,span-.018,.117,top?.188:.073,top?trimMetal:stone);
   trim(lintel,x,roof-.158,span-.021,.053,top?.125:.045,top?accent:stone,.82);
   if(top){
    trim(lintel,x,roof-.256,span-.025,.141,.032,trimMetal,.83);
    for(let j=-4;j<=4;j++)trim(lintel,x+j*span/9,roof-.247,.097,.104,.091,accent);
   }
  }
 }
 return new Float32Array(out);
}
