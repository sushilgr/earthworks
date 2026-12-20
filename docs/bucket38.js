// Retained dirt occupies the inside of the curved liner. X runs from the
// heel to the lip, Y runs between side plates, +Z enters the bucket.
// Input is a committed surface from the 240 Hz C++ solver, in local metres.
// Render the same indexed skin for color, solar depth and optical sensors.
const W=49,H=33,N=W*H,DX=.020625,DY=.0375625;
const clamp=(t)=>Math.max(0,Math.min(1,t));
const centre=(u)=>4*u*(1-u);
const sin=Math.sin,cos=Math.cos;
// Coherent material relief in moving coordinates. The octave phases are
// independent of frame rate and follow the skin as the load slips.
function ridge38(x,y){
 const a=Math.floor(x),b=Math.floor(y),i=a+713*b;
 let u=x-a,v=y-b;u*=u*(3-2*u);v*=v*(3-2*v);
 return ((hash(i)*(1-u)+hash(i+1)*u)*(1-v)+(hash(i+713)*(1-u)+hash(i+714)*u)*v)*2-1
}
const sample=(a,i,du,dv)=>a[i]+du*(a[i+4]-a[i])+dv*((a[i+100]-a[i])*(1-du)+(a[i+104]-a[i+4])*du);
function hash(n){
 n=Math.imul(n^n>>>16,0x7feb352d);n=Math.imul(n^n>>>15,0x846ca68b);
 return ((n^n>>>16)>>>0)/4294967296
}
export class BucketSkin38 {
 constructor(){
   this.mesh=new Float32Array(N*12);
   this.idx=new Uint16Array((W-1)*(H-1)*6);
   this.faces=new Float32Array(N);
   this.rough=new Float32Array(N);
   let k=0;
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
     const i=x+y*W;this.rough[i]=hash(i+451)*2-1;
     if(x===W-1||y===H-1)continue;
     const a=i,b=i+1,c=i+W,d=c+1;
     // Outward from the material is -Z in the bucket frame.
     if((x+y)%2){this.idx.set([a,c,b,b,c,d],k)}
     else this.idx.set([a,c,d,a,d,b],k);
     k+=6;
   }
   this.seeds=new Float32Array(1280*8);
   for(let j=0;j<this.seeds.length;j++)this.seeds[j]=hash(25865+j);
   this.visible=false;
 }
 update(s,p,details){
   this.visible=false;
   if(!p||p[0]<=.025||!s?.q||!s.forward||!s.up||s.machine==='dozer')return;
   const F=s.forward,U=s.up,T=s.tip,theta=s.q[0]+s.q[1]+s.q[2],ct=cos(theta),st=sin(theta);
   const lx=F[0]*ct+U[0]*st,ly=F[1]*ct+U[1]*st,lz=F[2]*ct+U[2]*st;
   const bx=U[0]*ct-F[0]*st,by=U[1]*ct-F[1]*st,bz=U[2]*ct-F[2]*st;
   const rx=U[1]*F[2]-U[2]*F[1],ry=U[2]*F[0]-U[0]*F[2],rz=U[0]*F[1]-U[1]*F[0];
   const ax=T[0]-1.35*lx,ay=T[1]-1.35*ly,az=T[2]-1.35*lz;
   const mesh=this.mesh,b=this.faces;
   const travel=p[4],moving=p[5],incoming=p[2],outgoing=p[3];
   const phase=travel*.71;
   for(let y=0;y<H;y++){
     const v=y*DY-.601;
     const base=Math.min(15,y>>1),fy=.5*y-base,at=8+100*base;
     const drift=phase*(1-.48*v*v);
     for(let x=0;x<W;x++){
       const i=x+y*W,j=i*12,x0=Math.min(23,x>>1),u=x*DX+.19,fx=.5*x-x0;
       const k=at+x0*4;
       const thickness=sample(p,k+3,fx,fy);
       const original=sample(p,k+2,fx,fy);
       const soft=clamp(thickness*22);
       const flow=u+drift;
       const swell=ridge38(flow*5.27+v*1.37+2.3,v*5.81-flow*1.04+17.1);
       const grit=flow+.035*swell+.013*this.rough[i];
       const rough=ridge38(grit*16.4-v*3.37,v*15.83+grit*4.35);
       const edge=centre(x/(W-1))*centre(y/(H-1));
       const shoulder=ridge38(9.35*flow+3.52*v+.28*swell,8.89*v-3.72*flow);
       const rill=ridge38(21.*flow+24.*v,18.*v-14.*flow);
       const wave=outgoing*clamp((u-.84)*4.7);
       const relief=(.022*rough+(.027+.011*moving)*swell+.010*this.rough[i]
                    +(.023+.009*moving)*shoulder+.009*rill)*(.64+.47*edge)
                    +wave*(.025*swell+.012*rough+.026*shoulder);
       const depth=original+(.007*(1-soft))-soft*relief;
       b[i]=depth;
       mesh[j]=ax+u*lx+v*rx+depth*bx;
       mesh[j+1]=ay+u*ly+v*ry+depth*by;
       mesh[j+2]=az+u*lz+v*rz+depth*bz;
       mesh[j+3]=thickness;
       mesh[j+7]=.83+.15*edge+.11*rough+.155*swell+.13*this.rough[i]+.092*rill;
       mesh[j+8]=flow;mesh[j+9]=v;mesh[j+10]=depth-drift*.72;mesh[j+11]=moving;
     }
   }
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
     const i=x+y*W,j=12*i;
     const a=x>0?i-1:i,c=x<W-1?i+1:i,d=y>0?i-W:i,e=y<H-1?i+W:i;
     const dx=(b[c]-b[a])/((c-a)*DX),dy=(b[e]-b[d])/((e-d)*DY/W);
     const r=1/Math.sqrt(1+dx*dx+dy*dy);
     mesh[j+4]=r*(dx*lx+dy*rx-bx);
     mesh[j+5]=r*(dx*ly+dy*ry-by);
     mesh[j+6]=r*(dx*lz+dy*rz-bz);
     mesh[j+11]=r;
   }
   // Persistent surface coordinates follow the cross-lane flow. Changes
   // in thickness reveal or bury grains continuously at the advancing edge.
   const seed=this.seeds;
   for(let k=0;k<seed.length;k+=8){
     const v=.015+.970*seed[k+1],z=(v-.5)*1.202;
     const xx=seed[k]-(.71/.99)*travel*(1.-.48*z*z);
     const u=xx-Math.floor(xx),x=u*(W-1),y=v*(H-1);
     const i=(x|0)+(y|0)*W,a=x-(x|0),d=y-(y|0);
     const w=(1-a)*(1-d),l=a*(1-d),m=(1-a)*d,n=a*d;
     const h=mesh[i*12+3]*w+mesh[(i+1)*12+3]*l+mesh[(i+W)*12+3]*m+mesh[(i+W+1)*12+3]*n;
     if(h<.005)continue;
     const q=clamp((h-.005)*24)*clamp(centre(u)*8)*clamp(centre(v)*5);
     const pebble=k<8*468;
     const size=seed[k+2],rad=(pebble?.006+.013*size**2:.0026+.0042*size)*q;
     if(rad<.0014)continue;
     const outrun=outgoing*clamp((u-.75)*4);
     const depth=b[i]*w+b[i+1]*l+b[i+W]*m+b[i+W+1]*n-rad*(.08+.34*seed[k+4]+.51*outrun);
     const sx=.19+u*.99,px=ax+sx*lx+z*rx+depth*bx,py=ay+sx*ly+z*ry+depth*by,pz=az+sx*lz+z*rz+depth*bz;
     const angle=6.283185*(seed[k+3]+travel*.4),tone=.79+.39*seed[k+5];
     if(pebble&&details.clusterCount<details.clusters.length/12){
       const j=details.clusterCount++*12,out=details.clusters,t=sin(angle);
       out[j]=px;out[j+1]=py;out[j+2]=pz;out[j+3]=rad;
       out[j+4]=.36*t;out[j+5]=.8*t;out[j+6]=.48*t;out[j+7]=cos(angle);
       out[j+8]=seed[k+6];out[j+9]=tone;out[j+10]=.34;out[j+11]=1
     }else if(!pebble&&details.specks<details.sand.length/8){
       const j=details.specks++*8,out=details.sand;
       out[j]=px;out[j+1]=py;out[j+2]=pz;out[j+3]=rad;
       out[j+4]=tone;out[j+5]=seed[k+6];out[j+6]=angle;out[j+7]=-.19
     }
   }
   this.visible=true
 }
}
