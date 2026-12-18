// Dense RGB-D segmentation. The learned model has no object IDs, camera
// position, pixel coordinates, simulation clock or scene references.
import {threshold26,logit26} from './weights26.js';
export {threshold26};
const byte=x=>x<0?0:x>=255?255:x|0;

const F=32,feat=new Uint8Array(F),hist=new Int32Array(3000);
const luma=(rgb,q)=>rgb[3*q]+2*rgb[3*q+1]+rgb[3*q+2];
export function describe26(frame){
 const {width:w,height:h,calibration:c,rgb,depth:d}=frame;
 if(!Number.isInteger(w)||w<5||!Number.isInteger(h)||h<5||w*h>2097152||d?.length!==w*h||rgb?.length!==3*w*h||!(c?.fx>0&&c.fy>0))throw Error('Expected calibrated RGB and optical depth');
 const {cx,cy,fx,fy}=c,rx=c.right[2]/fx,dy=c.down[2]/fy,z0=c.forward[2]-cx*rx-cy*dy;
 // Height relative to a low percentile in this image. Eye position cancels.
 hist.fill(0);let samples=0;
 for(let y=1;y<h;y+=5)for(let x=1;x<w;x+=5){
  const z=d[y*w+x];if(!(z>0&&z<90))continue;
  const k=1500+Math.round((z0+rx*x+dy*y)*z*15);
  if(k>=0&&k<hist.length){hist[k]++;samples++}
 }
 let left=samples*.085,i=0;while(i<hist.length-1&&hist[i]<left)left-=hist[i++];
 const base=(i-1500)/15;
 const R=c.right[2],D=c.down[2],Z=c.forward[2];
 function sample(p,x,y,f=feat){
  const a=d[p],r=rgb[3*p],g=rgb[3*p+1],b=rgb[3*p+2],l=r+2*g+b;
  const h0=z0+rx*x+dy*y,z=h0*a;
  const lx=x?d[p-1]:a,ux=x<w-1?d[p+1]:a,ly=y?d[p-w]:a,uy=y<h-1?d[p+w]:a;
  // Central difference of reciprocal Z is constant on a plane. Keep the
  // nearer slope at occluding contours to avoid averaging unrelated faces.
  const u=Math.abs(a-lx)<Math.abs(ux-a)?(a-lx)*a/(lx||a):(ux-a)*a/(ux||a);
  const v=Math.abs(a-ly)<Math.abs(uy-a)?(a-ly)*a/(ly||a):(uy-a)*a/(uy||a);
  const nx=-fx*u,ny=-fy*v,nz=a+(x-cx)*u+(y-cy)*v;
  const len=1/Math.sqrt(nx*nx+ny*ny+nz*nz+1e-12);
  const up=Math.abs(nx*R+ny*D+nz*Z)*len;
  const east=Math.abs(nx*c.right[0]+ny*c.down[0]+nz*c.forward[0])*len;
  const north=Math.abs(nx*c.right[1]+ny*c.down[1]+nz*c.forward[1])*len;
  const scale=fy/a;
  const c1=Math.abs(ux+lx-2*a)*scale,c2=Math.abs(uy+ly-2*a)*scale;
  const t=1/(l+60),chroma=Math.max(r,g,b)-Math.min(r,g,b);
  f[0]=byte(.25*l);f[1]=byte(128+990*t*(r-g));f[2]=byte(128+990*t*(g-b));
  f[3]=byte(chroma*t*900);f[4]=byte(255*up);
  // Resolve angles near the horizontal and vertical, including almost-flat slabs.
  f[5]=byte(Math.min(up,Math.sqrt(Math.max(0,1-up*up)))*6000);
  f[6]=byte(32+(z-base)*72);f[7]=byte(170*Math.min(c1,c2));
  f[8]=byte(24*Math.max(c1,c2));f[9]=byte((Math.abs(u)+Math.abs(v))*scale*85);
  let kk=10;
  const radius=Math.min(22,Math.max(3,Math.round(.32*scale)));
  for(let k=0;k<2;k++){
   const step=k?radius:2;
   const i0=x>=step?p-step:p,i1=x+step<w?p+step:p;
   const i2=y>=step?p-step*w:p,i3=y+step<h?p+step*w:p;
   const l0=luma(rgb,i0),l1=luma(rgb,i1),l2=luma(rgb,i2),l3=luma(rgb,i3);
   const a0=d[i0],a1=d[i1],a2=d[i2],a3=d[i3];
   const dz0=(h0-rx*step)*a0-z,dz1=(h0+rx*step)*a1-z,dz2=(h0-dy*step)*a2-z,dz3=(h0+dy*step)*a3-z;
   const fac=scale/step;
   f[kk++]=byte(.4*(Math.abs(l0-l)+Math.abs(l1-l)+Math.abs(l2-l)+Math.abs(l3-l)));
   f[kk++]=byte(.6*(Math.max(l0,l1,l2,l3,l)-Math.min(l0,l1,l2,l3,l)));
   f[kk++]=byte((Math.max(dz0,dz1,dz2,dz3)-Math.min(dz0,dz1,dz2,dz3))*fac*37);
   f[kk++]=byte(Math.max(-dz0,-dz1,-dz2,-dz3)*fac*79);
   const ex=Math.abs(a0+a1-2*a),ey=Math.abs(a2+a3-2*a);
   f[kk++]=byte(123*Math.min(ex,ey)*fac);
   f[kk++]=byte(47*Math.max(ex,ey)*fac);
   f[kk++]=byte(128+fac*(Math.abs(a-a0)+Math.abs(a-a1)+Math.abs(a-a2)+Math.abs(a-a3)-Math.abs(a1-a0)-Math.abs(a3-a2))*8);
  }
  f[24]=byte(Math.min(up,east,north)*4200);
  f[25]=byte(810*Math.min(east,north));
  f[26]=byte(255*Math.min(1,Math.sqrt(Math.max(0,1-Math.max(east,north,up)**2))*5));
  f[27]=byte(128+1050*t*(r-2*g+b));
  const s2=Math.max(3,Math.min(36,Math.round(.60*scale)));
  const k0=x>=s2?p-s2:p,k1=x+s2<w?p+s2:p,k2=y>=s2?p-w*s2:p,k3=y+s2<h?p+w*s2:p;
  let yellow=0,saturation=0,unlevel=0,far=0;
  for(let i=0;i<4;i++){
   const k=i===0?k0:i===1?k1:i===2?k2:k3;
   const rr=rgb[3*k],gg=rgb[3*k+1],bb=rgb[3*k+2];
   yellow+=Math.max(0,Math.min(rr-bb,gg-bb));
   saturation+=Math.max(rr,gg,bb)-Math.min(rr,gg,bb);
   const offset=(i===0?-rx:i===1?rx:i===2?-dy:dy)*s2;
   unlevel+=Math.min(.6,Math.abs(d[k]*(h0+offset)-z));
   far+=Math.min(1,Math.abs(a-d[k]));
  }
  f[28]=byte(yellow);f[29]=byte(saturation);f[30]=byte(unlevel*102);f[31]=byte(far*63);
  return f
 }
 return sample
}
export function segment26(frame){
 const sample=describe26(frame),{width:w,height:h,depth:d}=frame,n=w*h;
 const probabilities=new Float32Array(n),mask=new Uint8Array(n),grid=new Float32Array(n),filtered=new Float32Array(n);
 for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
   const p=y*w+x;if(!(d[p]>0))continue;
   grid[p]=1/(1+Math.exp(-logit26(sample(p,x,y))))
 }
 // Smooth a one-cell neighbourhood on the coarse map before lifting.
 // Depth disagreement prevents evidence from bleeding across a silhouette.
 for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
   const p=y*w+x,a=d[p];if(!(a>0))continue;
   const base=.036+.007*a;
   let acc=grid[p]*1.8,norm=1.8;
   for(let j=Math.max(0,y-2);j<h&&j<=y+2;j+=2)for(let i=Math.max(0,x-2);i<w&&i<=x+2;i+=2){
    const q=j*w+i,diff=(a-d[q])/base;
    const wt=1/(1+diff*diff);
    acc+=grid[q]*wt;norm+=wt;
   }
   filtered[p]=acc/norm
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const p=y*w+x,a=d[p];if(!(a>0))continue;
   if((x|y)&1){
    const i=p-(x&1)-(y&1)*w,j=i+((x&1)&&x+1<w?2:0),k=i+((y&1)&&y+1<h?2*w:0);
    const j2=k+j-i,base=.042+.006*a;
    let acc=0,norm=0;
    for(let t=0;t<4;t++){
     const q=t===0?i:t===1?j:t===2?k:j2;
     const diff=(a-d[q])/base;
     const wt=1/(1+diff*diff);
     acc+=filtered[q]*wt;norm+=wt
    }
    probabilities[p]=acc/Math.max(.05,norm)
   }else probabilities[p]=filtered[p];
   mask[p]=+(probabilities[p]>=threshold26)
 }
 return {mask,probabilities,width:w,height:h,threshold:threshold26}
}
