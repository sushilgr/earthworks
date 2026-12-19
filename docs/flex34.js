// Four flexible elbow runs from the closed H22 rig. Each sleeve is a rigid
// local span so LiDAR uses the same geometry as depth, identity and RGB.
// No animation clock, skinned vertex readback or per-tick typed allocations.
import {rings34 as rings,hoseSamples34 as map} from './apex34.js';
export const hoseSlots=4*(rings-1);
const baseSlot=160,stride=rings*2*3,deg=180/Math.PI;
export function addHoses34(v,ind){
 const sides=8,verts=new Float32Array(v.length+10*2*sides*hoseSlots);
 const ids=new Uint32Array(ind.length+6*sides*hoseSlots);
 verts.set(v);ids.set(ind);
 let j=v.length,k=ind.length;
 for(let id=0;id<hoseSlots;id++){
  const seg=id%(rings-1),crimp=seg===0||seg===rings-2,r=crimp?.0186:.0155;
  const c=crimp?[.364,.343,.297]:[.088,.089,.083];
  const start=j/10;
  for(let i=0;i<sides;i++){
    const theta=i*(Math.PI*2/sides),x=Math.cos(theta),y=Math.sin(theta);
    for(const z of [-.084,1.084]){
     verts[j++]=r*x;verts[j++]=r*y;verts[j++]=z;
     verts[j++]=x;verts[j++]=y;verts[j++]=0;
     verts[j++]=c[0];verts[j++]=c[1];verts[j++]=c[2];verts[j++]=id+baseSlot;
    }
    const a=start+i*2,b=start+((i+1)%sides)*2;
    ids[k++]=a;ids[k++]=b;ids[k++]=b+1;ids[k++]=a;ids[k++]=b+1;ids[k++]=a+1;
  }
 }
 return {vertices:verts,indices:ids}
}
export function poseHoses34(m,theta){
 const degree=Math.max(0,Math.min(125,155+theta*deg)),index=Math.min(124,Math.floor(degree));
 const hi=(degree-index)*.0001,lo=.0001-hi;
 const b=2*16,h=6*16;
 for(let tube=0;tube<4;tube++){
  const side=tube<2?-1:1;
  let at=index*stride+(tube&1)*3*rings,offset=16*(baseSlot+tube*(rings-1));
  let x0=0,y0=0,z0=0;
  for(let j=0;j<rings;j++,at+=3){
    const a=map[at]*lo+map[at+stride]*hi,b1=side*(map[at+1]*lo+map[at+stride+1]*hi);
    const c=map[at+2]*lo+map[at+stride+2]*hi;
    const x=m[h+12]+a*m[b]+b1*m[b+4]+c*m[b+8];
    const y=m[h+13]+a*m[b+1]+b1*m[b+5]+c*m[b+9];
    const z=m[h+14]+a*m[b+2]+b1*m[b+6]+c*m[b+10];
    if(j){
     const u=x-x0,v=y-y0,w=z-z0;
     const ax=m[b+5]*w-m[b+6]*v,ay=m[b+6]*u-m[b+4]*w,az=m[b+4]*v-m[b+5]*u;
     const f=1/Math.sqrt(ax*ax+ay*ay+az*az),s=f/Math.sqrt(u*u+v*v+w*w);
     m[offset]=ax*f;m[offset+1]=ay*f;m[offset+2]=az*f;
     m[offset+4]=(v*az-w*ay)*s;m[offset+5]=(w*ax-u*az)*s;m[offset+6]=(u*ay-v*ax)*s;
     m[offset+8]=u;m[offset+9]=v;m[offset+10]=w;
     m[offset+12]=x0;m[offset+13]=y0;m[offset+14]=z0;m[offset+15]=1;offset+=16
    }
    x0=x;y0=y;z0=z;
  }
 }
}
