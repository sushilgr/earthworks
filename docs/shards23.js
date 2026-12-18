// Low-profile, fractured pavement spalls. A unique local triangle surface is
// shared by the color, shadow, semantic and roof-ray passes for each ID.
const bank=new Map();
export function spall23(id){
 if(bank.has(id))return bank.get(id);
 let rng=8437+id*191;
 const rand=()=>((rng=Math.imul(1664525,rng)+1013904223>>>0)/4294967296);
 const r=.123+rand()*.037,h=.111+.044*rand(),sides=7+(id%3);
 const tint=[[.51,.468,.401],[.40,.38,.35],[.53,.318,.23],[.61,.565,.49],[.325,.326,.315]][id%5];
 const v=[],ix=[],xyz=[],rings=[[],[],[]];
 const cross=(a,b,c)=>{
   const [x,y,z]=b.map((f,j)=>f-a[j]),[u,w,h]=c.map((f,j)=>f-a[j]);
   return [y*h-z*w,z*u-x*h,x*w-y*u]
 };
 function tri(a,b,c,light){
   const n=cross(a,b,c),q=Math.hypot(...n),f=light*(.82+.31*rand());
   for(const p of [a,b,c]){ix.push(v.length/10);xyz.push(...p);v.push(...p,n[0]/q,n[1]/q,n[2]/q,tint[0]*f,tint[1]*f,tint[2]*f,6100+id)}
 }
 for(let j=0;j<sides;j++){
   const a=(j+.27*rand())*Math.PI*2/sides,s=r*(.85+rand()*.18);
   for(let k=0;k<3;k++){
    const d=s*(k===0?.91:k===1?1:.58+rand()*.32);
    rings[k].push([d*Math.cos(a),d*Math.sin(a)*.93,k===0?0:k===1?h*(.5+.28*rand()):h*(.82+.18*rand())])
   }
 }
 for(let i=0;i<sides;i++){
  const j=(i+1)%sides;
  tri([0,0,0],rings[0][j],rings[0][i],.62);
  for(let z=0;z<2;z++){
   const a=rings[z],b=rings[z+1];tri(a[i],a[j],b[i],.87);tri(a[j],b[j],b[i],z?1.07:.89)
  }
  tri([r*.14,0,h],rings[2][i],rings[2][j],1.08)
 }
 const shape={vertices:Float32Array.from(v),indices:Uint32Array.from(ix),xyz,r,h,kg:Math.PI*r*r*h*.67*(id%5===2?1840:2320)};
 bank.set(id,shape);return shape
}
export function spallBatch23(geom,q){
 let mesh,v,seen,pose=-1;
 return field=>{
  if(!field)return null;
  if(seen!==field){
    const count=field.rocks.reduce((n,o)=>n+spall23(o.id).vertices.length,0);
    v=new Float32Array(count);const indices=Uint32Array.from({length:count/10},(_,i)=>i);
    mesh?.v.destroy();mesh?.i.destroy();mesh=geom({vertices:v,indices});seen=field;pose=-1
  }
  if(pose===field.rev)return mesh;
  let k=0;
  for(const o of field.rocks){
    const a=spall23(o.id).vertices,c=Math.cos(o.yaw),s=Math.sin(o.yaw),m=Math.cos(o.pitch),n=Math.sin(o.pitch);
    for(let i=0;i<a.length;i+=10){
      const x=a[i]*m-a[i+2]*n,l=a[i+3]*m-a[i+5]*n;
      v[k++]=o.x+x*c-a[i+1]*s;v[k++]=o.y+x*s+a[i+1]*c;v[k++]=o.z+a[i]*n+a[i+2]*m;
      v[k++]=l*c-a[i+4]*s;v[k++]=l*s+a[i+4]*c;v[k++]=a[i+3]*n+a[i+5]*m;
      v[k++]=a[i+6];v[k++]=a[i+7];v[k++]=a[i+8];v[k++]=a[i+9]
    }
  }
  q.writeBuffer(mesh.v,0,v);pose=field.rev;return mesh
 }
}
