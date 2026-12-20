import {BladeSkin39,meshHeightAt} from './blade39.js';
import {BucketSkin38} from './bucket38.js';
// Earthworks • phase 8. Distances are metres, the material audit lives in the solver.
// Geometry is indexed once. A changed bed needs two scalar buffers, no CPU meshing.
const N=201, COUNT=N*N, CELL=.14, EDGE=14, TRACK=1024, PITCH=(7.2+Math.PI*.9)/50;
const cap=(a,b,x)=>Math.max(a,Math.min(b,x));
function rng(seed) { return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296) }

// Seamless height and pigment field. Bake gravel shoulders, sheltered depressions and
// quartz fragments once; both near and far shading use the same filtered normal map.
export function soilMaterial(){
 const w=512, count=w*w, mask=w-1, h=new Float32Array(count), tone=new Float32Array(count),stone=new Float32Array(count);
 const rand=rng(691372);
 for(let cells=4;cells<=256;cells*=2){
  const grid=Float32Array.from({length:cells*cells},()=>rand()-.5), dx=cells/w;
  const amplitude=.095+.034*Math.log2(cells), chroma=.22/Math.pow(cells,.24);
  for(let y=0;y<w;y++){
   const j=Math.floor(y*dx),v=y*dx-j,a=j*cells,b=((j+1)%cells)*cells,t=v*v*(3-2*v);
   for(let x=0;x<w;x++){
    const k=y*w+x,i=Math.floor(x*dx),n=(i+1)%cells,u=x*dx-i,s=u*u*(3-2*u);
    const g=(grid[a+i]*(1-s)+grid[a+n]*s)*(1-t)+(grid[b+i]*(1-s)+grid[b+n]*s)*t;
    tone[k]+=chroma*g;h[k]+=amplitude*g;
   }
  }
 }
 for(let k=0;k<count;k++){const speck=rand()-.5;h[k]+=.095*speck;tone[k]+=.115*speck;}
 for(let i=0;i<4900;i++){
  const cx=rand()*w,cy=rand()*w,theta=rand()*6.283185,co=Math.cos(theta),si=Math.sin(theta);
  const r=.7+Math.pow(rand(),6)*5.1,s=r*(.42+.61*rand()),size=Math.ceil(r*1.55),value=rand();
  const rise=(.23+.32*rand())*Math.min(1,r*.53), quartz=value>.82;
  for(let j=-size;j<=size;j++)for(let u=-size;u<=size;u++){
   const x=Math.floor(cx)+u,y=Math.floor(cy)+j,k=(y&mask)*w+(x&mask);
   const dx=x-cx,dy=y-cy,a=(dx*co+dy*si)/r,b=(dy*co-dx*si)/s;
   const dist=Math.max(Math.abs(a),Math.abs(b),Math.abs(a*.72+b*.83),Math.abs(a*.66-b*.79));
   if(dist>1.32)continue;
   if(dist>1){const w=(1.32-dist)*3;h[k]-=.13*w*rise;tone[k]-=.1*w;continue}
   const core=Math.min(1,(1-dist)*3);
   h[k]+=rise*(Math.min(.96,(1-dist)*2.5)+a*.061-b*.14);
   tone[k]+=core*((value-.52)*.27+(quartz?.048:0));stone[k]=Math.max(stone[k],core*(.35+.65*value));
  }
 }
 const pixels=new Uint8Array(count*4);
 for(let y=0;y<w;y++)for(let x=0;x<w;x++){
  const k=x+w*y, a=4*k;
  pixels[a]=cap(0,255,128+135*(h[((x-1)&mask)+w*y]-h[((x+1)&mask)+w*y]));
  pixels[a+1]=cap(0,255,128+135*(h[x+w*((y-1)&mask)]-h[x+w*((y+1)&mask)]));
  pixels[a+2]=cap(0,255,128+tone[k]*332);pixels[a+3]=cap(0,255,stone[k]*255);
 }
 return pixels;
}
export function bedIndices(){
 const ind=new Uint16Array((N-1)*(N-1)*6);
 let n=0;
 for(let j=0;j<N-1;j++)for(let i=0;i<N-1;i++){
  const a=j*N+i,b=a+1,c=a+N,d=c+1;
  if((i+j)&1){ind[n++]=a;ind[n++]=b;ind[n++]=d;ind[n++]=a;ind[n++]=d;ind[n++]=c}
  else {ind[n++]=a;ind[n++]=b;ind[n++]=c;ind[n++]=b;ind[n++]=d;ind[n++]=c}
 }
 return ind;
}
const smooth=t=>{t=cap(0,1,t);return t*t*(3-2*t)};
export function surfaceAt(heights,x,y){
 if(!heights||Math.abs(x)>=EDGE||Math.abs(y)>=EDGE)return -.02;
 const u=x/CELL+100,v=y/CELL+100,i=Math.floor(u),j=Math.floor(v);
 const s=u-i,t=v-j,k=i+j*N;
 const z=(1-t)*(heights[k]*(1-s)+heights[k+1]*s)+t*(heights[k+N]*(1-s)+heights[k+N+1]*s);
 return -.02+(z+.02)*smooth((EDGE-Math.max(Math.abs(x),Math.abs(y)))/.84);
}

export {meshHeightAt} from './blade39.js';

// The pad distances integrate both travel and belt slip. Paint the imprint in world
// coordinates only while the belts move. New cuts or a covering layer suppress it.
export class Imprints {
 constructor(stride=2){this.stride=stride;this.mask=new Uint8Array(TRACK*TRACK*stride);this.reset()}
 reset(){this.mask.fill(0);this.last=Object.create(null);}
 stamp(st,region=null){
  const {x,y,yaw,leftDistance:left,rightDistance:right}=st, prior=this.last[st.machine];
  if(!prior){this.last[st.machine]=[left,right];return null}
  if(Math.max(Math.abs(left-prior[0]),Math.abs(right-prior[1]))<.025)return null;
  prior[0]=left;prior[1]=right;
  const px=TRACK/(EDGE*2),step=1/px,co=Math.cos(yaw),si=Math.sin(yaw);
  const a=Math.max(0,Math.floor((x-2.49+EDGE)*px)),b=Math.min(TRACK,Math.ceil((x+2.49+EDGE)*px));
  const c=Math.max(0,Math.floor((y-2.49+EDGE)*px)),d=Math.min(TRACK,Math.ceil((y+2.49+EDGE)*px));
  // Bounding rectangles for the two 3.60 x 0.61 m belt footprints.
  // Keep the original pixel test for tread coverage, including reversals.
  const halfX=Math.abs(co)*1.80+Math.abs(si)*.305,halfY=Math.abs(si)*1.80+Math.abs(co)*.305;
  const lx=x+1.20*si,ly=y-1.20*co,rx=x-1.20*si,ry=y+1.20*co;
  const l0=Math.max(a,Math.floor((lx-halfX+EDGE)*px)),l1=Math.min(b,Math.ceil((lx+halfX+EDGE)*px));
  const l2=Math.max(c,Math.floor((ly-halfY+EDGE)*px)),l3=Math.min(d,Math.ceil((ly+halfY+EDGE)*px));
  const r0=Math.max(a,Math.floor((rx-halfX+EDGE)*px)),r1=Math.min(b,Math.ceil((rx+halfX+EDGE)*px));
  const r2=Math.max(c,Math.floor((ry-halfY+EDGE)*px)),r3=Math.min(d,Math.ceil((ry+halfY+EDGE)*px));
  if(region){region(l0,l2,l1,l3);region(r0,r2,r1,r3)}
  for(let j=c;j<d;j++){
   const leftRow=j>=l2&&j<l3,rightRow=j>=r2&&j<r3;
   if(!leftRow&&!rightRow)continue;
   const start=leftRow&&rightRow?Math.min(l0,r0):leftRow?l0:r0,end=leftRow&&rightRow?Math.max(l1,r1):leftRow?l1:r1;
   let dx=(start+.5)*step-EDGE-x,dy=(j+.5)*step-EDGE-y;
   for(let i=start;i<end;i++,dx+=step){
    const lateral=dy*co-dx*si,r=Math.abs(Math.abs(lateral)-1.20);
    if(r>.305)continue;
    const along=dx*co+dy*si;if(Math.abs(along)>1.80)continue;
    const phase=(along+(lateral>0?right:left))/PITCH;
    const rib=Math.abs(phase-Math.floor(phase)-.5);
    const tread=78+Math.min(165,Math.max(0,(.19-rib)*1110))+(r>.234?10:0);
    this.mask[(j*TRACK+i)*this.stride]=Math.round(tread*Math.min(1,(.305-r)*32));
   }
  }
  return {x:a,y:c,w:b-a,h:d-c};
 }
 // Keep tyres in a separate channel so fine tread can survive the deep rut
 // cut by the same wheel. The pattern follows measured path length and the
 // steered footprint, including reversing over an existing impression.
 tyres(road,region=null){
   const px=TRACK/28,step=1/px;
   let x0=TRACK,y0=TRACK,x1=0,y1=0;
   // Keep signed rolling distance and interpolation independent for each
   // vehicle. A shared previous wheel would draw a false transverse track.
   let base=0;
   for(const contacts of road.stations?.values()??[road.wheels]){
   for(let k=0;k<6;k++){
     const w=contacts[k],old=this.last[base+k];
     if(!w.seen||w.load<50)continue;
     const travel=old?Math.hypot(w.x-old.x,w.y-old.y):0;
     if(old&&travel<.014)continue;
     const count=travel>1.5?1:Math.max(1,Math.ceil(travel/.125));
     const c=Math.cos(w.heading),s=Math.sin(w.heading);
     const strength=(.69+.31*road.wetness)*(.69+.31*cap(0,1,w.load/28000));
     for(let m=1;m<=count;m++){
       const f=1-m/count,x=w.x+(old?f*(old.x-w.x):0),y=w.y+(old?f*(old.y-w.y):0);
       const dist=w.s+(old?f*(old.s-w.s):0);
       const a=Math.max(0,Math.floor((x+EDGE-.335)*px)),b=Math.min(TRACK,Math.ceil((x+EDGE+.335)*px));
       const d=Math.max(0,Math.floor((y+EDGE-.335)*px)),e=Math.min(TRACK,Math.ceil((y+EDGE+.335)*px));
       x0=Math.min(x0,a);x1=Math.max(x1,b);y0=Math.min(y0,d);y1=Math.max(y1,e);
       if(region&&a<b&&d<e)region(a,d,b,e);
       for(let j=d;j<e;j++){
         const dy=(j+.5)*step-EDGE-y;
         for(let i=a;i<b;i++){
           const dx=(i+.5)*step-EDGE-x,t=dx*c+dy*s;
           if(Math.abs(t)>.105)continue;
           const across=dy*c-dx*s;
           const v=k<2?Math.abs(across)/.165:Math.abs(Math.abs(across)-.139)/.117;
           if(v>=1)continue;
           const u=(dist+t+.051*v)/.158;
           const block=1-smooth((Math.abs(u-Math.floor(u)-.5)-.24)/.18);
           const groove=1-smooth((Math.abs(v-.46)-.04)/.12);
           const tone=strength*(79+129*block+28*v)*(1-.60*groove)*smooth((1-v)/.19);
           const at=(j*TRACK+i)*this.stride+1;
           this.mask[at]=Math.max(this.mask[at],Math.round(tone));
         }
       }
     }
     if(old){old.x=w.x;old.y=w.y;old.s=w.s}
     else this.last[base+k]={x:w.x,y:w.y,s:w.s}
   }
   base+=6
   }
   // Strip only the tyre channel behind the active moldboard. Crawler
   // marks, unswept shoulders and tracks on parallel lanes remain intact.
   const strokes=road.bladeMarks;
   if(strokes){
     const first=Math.max(this.last.blade??0,strokes.count-strokes.capacity);
     for(let q=first;q<strokes.count;q++){
       const k=q%strokes.capacity*strokes.stride,data=strokes.data;
       const x=data[k],y=data[k+1],c=Math.cos(data[k+2]),s=Math.sin(data[k+2]),ds=data[k+3],half=data[k+4]/2;
       const rx=Math.abs(s)*half+Math.abs(c)*.09,ry=Math.abs(c)*half+Math.abs(s)*.09;
       const a=Math.max(0,Math.floor((Math.min(x,x-c*ds)+EDGE-rx)*px)),b=Math.min(TRACK,Math.ceil((Math.max(x,x-c*ds)+EDGE+rx)*px));
       const d=Math.max(0,Math.floor((Math.min(y,y-s*ds)+EDGE-ry)*px)),e=Math.min(TRACK,Math.ceil((Math.max(y,y-s*ds)+EDGE+ry)*px));
       x0=Math.min(x0,a);x1=Math.max(x1,b);y0=Math.min(y0,d);y1=Math.max(y1,e);
       if(region&&a<b&&d<e)region(a,d,b,e);
       for(let j=d;j<e;j++)for(let i=a;i<b;i++){
         const dx=(i+.5)*step-EDGE-x,dy=(j+.5)*step-EDGE-y,along=dx*c+dy*s;
         if(along<=.09&&along>=-ds-.09&&Math.abs(dy*c-dx*s)<=half)
           this.mask[(j*TRACK+i)*this.stride+1]=0
       }
     }
     this.last.blade=strokes.count
   }
   return x1>x0&&y1>y0?{x:x0,y:y0,w:x1-x0,h:y1-y0}:null;
 }
}

function gravelMap(dev){
 const T=GPUTextureUsage;
 const texture=dev.createTexture({size:[512,512],format:'rgba8unorm',usage:T.TEXTURE_BINDING|T.COPY_DST,mipLevelCount:10});
 let src=soilMaterial();
 for(let k=0,n=512;k<10;k++,n>>=1){
  dev.queue.writeTexture({texture,mipLevel:k},src,{bytesPerRow:n*4},[n,n]);
  if(n===1)break;
  const next=new Uint8Array(n*n);
  for(let j=0;j<n;j+=2)for(let i=0;i<n;i+=2){
   const s=4*(j*n+i),t=j*n+2*i;
   for(let ch=0;ch<4;ch++)next[t+ch]=(src[s+ch]+src[s+4+ch]+src[s+n*4+ch]+src[s+n*4+4+ch]+2)>>2;
  }
  src=next;
 }
 return texture;
}
export function chipShape(){
 const g=(1+Math.sqrt(5))*.5;
 const points=[[-1,g,0],[1,g,0],[-1,-g,0],[1,-g,0],[0,-1,g],[0,1,g],[0,-1,-g],[0,1,-g],[g,0,-1],[g,0,1],[-g,0,-1],[-g,0,1]];
 const facets=[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,
   3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1];
 const perturb=rng(3592);
 for(const p of points)for(let i=0;i<3;i++)p[i]=p[i]*(.44+.16*perturb())+.18*(perturb()-.5);
 return new Float32Array(facets.flatMap(i=>points[i]));
}

// A single instanced mesh with a craggy core and five embedded lobes.
// Large pieces get the full silhouette. Small freshly
// broken particles use the first faces only; the simulation is unchanged.
const MAX_GRAINS=3156;
export function grainShape37(){
 const template=chipShape(),out=[];
 function body(x,y,z,rx,ry,rz,angle){
   const c=Math.cos(angle),s=Math.sin(angle);
   for(let j=0;j<template.length;j+=3){
     const u=template[j],v=template[j+1],w=template[j+2];
     out.push(x+c*rx*u-s*ry*v,y+s*rx*u+c*ry*v,z+rz*w);
   }
 }
 body(0,0,0,1.02,.90,.83,0);
 body(-.53,.26,.10,.59,.52,.49,.67);
 body(.49,-.30,-.08,.58,.55,.43,1.3);
 body(.21,.32,.47,.45,.37,.32,1.7);
 body(-.12,-.43,-.38,.48,.43,.38,3.2);
 body(-.28,-.39,.39,.40,.42,.30,-1.75);
 return new Float32Array(out);
}
const ROCKS=5300, CLOUD=192;

// Group by physical size. The smallest fragments need only a core at
// game scale. No per-frame array construction or sorting callbacks.
function bands37(a,n,r){
 let high=n;
 for(let i=0;i<high;){
   const offset=i*12;
   if(a[offset+3]>=r){++i;continue}
   const swap=--high*12;
   for(let j=0;j<12;++j){
     const t=a[offset+j];a[offset+j]=a[swap+j];a[swap+j]=t
   }
 }
 return high
}

// As a packet settles, the five outer grains shrink into the bed.
// Stop submitting those vertices once their projected area reaches zero.
// Partition the private upload copy in place. Simulation order never changes.
function freePackets38(a,n){
  let end=n;
  for(let i=0;i<end;){
    const p=8*i,spread=a[p+7];
    if(spread>=0||spread<-.33){++i;continue}
    const k=8*--end;
    for(let j=0;j<8;j++){const v=a[p+j];a[p+j]=a[k+j];a[k+j]=v}
  }
  return end
}
export class SoilDetails {
 constructor(){
  this.roll=new BladeSkin39();this.skin=new BucketSkin38();this.sand=new Float32Array(8320*8);this.specks=0;this.large=0;this.medium=0;
  this.clusters=new Float32Array(MAX_GRAINS*12);this.clusterCount=0;
  this.rocks=new Float32Array(8*ROCKS);this.fog=new Float32Array(8*CLOUD);
  this.puffs=Array.from({length:CLOUD},()=>({active:false}));
  this.reference=new Float32Array(COUNT);
  // A bounded table of immutable grain patterns. The height, exposure
  // and coverage by the moving strip are evaluated on every live pose.
  this.patterns=null;
  this.pebbles=[];const rand=rng(1162);
  for(let k=0;k<175;k++){
   const x=25*(rand()-.5),y=25*(rand()-.5),s=.15+.58*rand(),num=3+Math.floor(6*rand());
   for(let j=0;j<num;j++){
    const t=rand()*6.283185,r=s*rand();
    this.pebbles.push([x+Math.cos(t)*r,y+Math.sin(t)*r,.012+.046*rand()**2,.73+.55*rand(),rand()*6.28]);
   }
  }
  this.fixed=new Float32Array(8*this.pebbles.length);
  for(const a of this.pebbles)a.push(Math.round(a[0]/CELL+100)+N*Math.round(a[1]/CELL+100));
  this.reset();
 }
 reset(){
  this.roll.visible=false;this.skin.visible=false;this.free38=this.specks=0;this.clusterCount=0;this.fixedCount=-1;this.rand=rng(51179);this.cursor=0;this.rocksUsed=this.dustUsed=0;
  this.previous=Object.create(null);this.oldFill=this.land=0;this.impact=null;
  for(const o of this.puffs)o.active=false;
 }
 piece(x,y,z,r,red,green,blue,theta){
  if(this.rocksUsed>=ROCKS||r<.004)return;
  const k=this.rocksUsed++*8, a=this.rocks;
  a[k]=x;a[k+1]=y;a[k+2]=z;a[k+3]=r;a[k+4]=red;a[k+5]=green;a[k+6]=blue;a[k+7]=theta;
 }
 spawn(x,y,z,size,vx,vy,force){
  const r=this.rand,o=this.puffs[this.cursor]; this.cursor=(this.cursor+1)%CLOUD;
  o.x=x;o.y=y;o.z=z;o.vx=vx+.57*(r()-.5);o.vy=vy+.57*(r()-.5);o.vz=.22+.6*r()+force*.28;
  o.t=0;o.life=.54+r()*.72;o.scale=size*(.53+.75*r());o.rot=r()*6.28;
  o.alpha=(.14+.105*r())*force;o.shade=.35+.59*r();o.seed=r()*12;o.active=true;
 }
 // Finer aggregates remain exposed where the moving front deposits
 // new soil. Anchor each patch in yard space, bury it under the next
 // pass, and fade it with the local thickness if the bank is cut away.
 // The deterministic sample order and cap keep revisits independent
 // of display cadence, including a resumed shift.
 bank(p,bed){
   const f=p.blade39,a=this.clusters,b=this.reference;
   if(!f||f[1]<1)return;
   const patterns=this.patterns??=new Float64Array(1024*64);
   const nx=f[13],ny=f[14],limit=Math.min(this.clusterCount+1024,MAX_GRAINS);
   const n=1/Math.max(.001,Math.hypot(nx,ny));
   for(let k=227,step=0;step<13467&&this.clusterCount<limit;step++,k=(k+13139)%COUNT){
     const h=p.heights[k]-b[k];
     if(h<.034||k<6*N||k>195*N||k%N<6||k%N>194)continue;
     const x=(k%N-100)*CELL,y=((k/N|0)-100)*CELL;
     const u=x-f[10],v=y-f[11],s=(u*nx+v*ny)*n,t=(v*nx-u*ny)*n;
     const clear=Math.max(Math.abs(s-.37)-.79,Math.abs(t)-2.05);
     const hidden=f[0]>.09?Math.min(1,f[0]/36)*cap(0,1,1-clear*3):0;
     if(hidden>.995)continue;
     const gain=cap(0,1,(h-.034)*6)*(1-hidden);
     let seed=Math.imul(k^1548873,0x7feb352d)>>>0;
     const count=2+(seed>>>29);
     // Each record holds a nonzero cell id and up to nine seven-word
     // seeds. A collision recomputes the same values in the same order.
     const slot=(k&1023)*64;
     if(patterns[slot]!==k){
       patterns[slot]=k;
       for(let j=0,at=slot+1;j<count;j++,at+=7){
         seed=(Math.imul(seed,1664525)+1013904223)>>>0;
         const angle=(seed>>>9)*.000000375;
         patterns[at]=x+((seed&255)-127.5)*.00103;
         patterns[at+1]=y+(((seed>>8)&255)-127.5)*.00103;
         patterns[at+2]=.007+.0195*((seed>>>16)/65536)**2.5;
         patterns[at+3]=Math.sin(angle);patterns[at+4]=Math.cos(angle);
         patterns[at+5]=(seed&65535)/65536;patterns[at+6]=.91+.28*((seed>>>4)&255)/255
       }
     }
     for(let j=0,at=slot+1;j<count&&this.clusterCount<limit;j++,at+=7){
        const r=patterns[at+2]*gain;
        if(r<.0038)continue;
        const X=patterns[at],Y=patterns[at+1],q=this.clusterCount++*12;
        a[q]=X;a[q+1]=Y;a[q+2]=meshHeightAt(bed,X,Y)-r*.054;a[q+3]=r;
        a[q+4]=0;a[q+5]=0;a[q+6]=patterns[at+3];a[q+7]=patterns[at+4];
        a[q+8]=patterns[at+5];a[q+9]=patterns[at+6];
        a[q+10]=.22;a[q+11]=.17
     }
   }
 }
 advance(p,dt,bed=p.heights,refresh=true){
  const s=p.state,marks=p.marks,pts=p.particles;
  this.rocksUsed=0;this.dustUsed=0;
  const layer=p.grains37;
  this.clusterCount=layer?.count||0;
  if(this.clusterCount)this.clusters.set(layer.chunks.subarray(0,this.clusterCount*12));
  this.specks=layer?.specks||0;
  if(this.specks)this.sand.set(layer.sand.subarray(0,this.specks*8));
  this.roll.update(p.blade39,bed,meshHeightAt);
  this.skin.update(p.excavator||s,p.fill38,this);
  this.bank(p,bed);
  this.free38=freePackets38(this.sand,this.specks);
  this.medium=bands37(this.clusters,this.clusterCount,.013);
  this.large=bands37(this.clusters,this.medium,.021);
  let lowest=1e6,nearGround=null;
  for(let i=0;i<pts.length;i+=8){
   const a=pts[i],b=pts[i+1],z=pts[i+2],r=pts[i+3],vx=pts[i+4],vy=pts[i+5],vz=pts[i+6],air=pts[i+7]>.5;
   if(r<=0||air&&layer)continue;
   const height=surfaceAt(bed,a,b);
   if(z-height<-.9*r)continue;
   // Render a thin skin of the mobile layer only. Its volume is already included in bed.
   const seed=(r*573.92+(air?vx*4.37+vy*8.53:0));
   const tint=.88+.2*(seed-Math.floor(seed));
   if(!air){
    // Fine grains remain attached to real MPM samples. They sit
    // lower in the new rolling surface so the larger clods read separately.
    this.piece(a,b,Math.min(z,height+.006),r*(layer?.42:1),.50*tint,.326*tint,.202*tint,seed);
   }else{
    if(vz<0&&z-height<lowest){lowest=z-height;nearGround=[a,b,height,vx,vy]}
    const roll=seed*6.28+z*1.91;
    this.piece(a,b,z,r,.512*tint,.339*tint,.22*tint,roll);
    for(let j=0;j<4;j++){
     const angle=roll+2.4*j,rad=r*(.79+.24*j);
     this.piece(a+rad*Math.cos(angle),b+rad*Math.sin(angle),z+r*Math.sin(seed+2*j),r*(.19+.044*j),.566*tint,.39*tint,.239*tint,angle);
    }
   }
  }
  if(nearGround&&lowest<.65)this.impact=nearGround;
  // Bed pebbles depend only on the height/mark fields. Moving parcels,
  // aggregate chips and dust keep their original order and update rate.
  if(refresh||this.fixedCount<0){
   let n=0;const dst=this.fixed;
   for(const a of this.pebbles){
    const exposure=1-2.1*marks[a[5]];if(exposure<.13)continue;
    const r=a[2]*exposure,t=a[3];if(r<.004)continue;
    dst[n++]=a[0];dst[n++]=a[1];dst[n++]=surfaceAt(bed,a[0],a[1])-r*.18;dst[n++]=r;
    dst[n++]=.51*t;dst[n++]=.394*t;dst[n++]=.289*t;dst[n++]=a[4]
   }
   this.fixedCount=n/8;
   this.fixedView=this.fixed.subarray(0,n)
  }
  const nFixed=Math.min(this.fixedCount,ROCKS-this.rocksUsed);
  if(nFixed>0){
   this.rocks.set(nFixed===this.fixedCount?this.fixedView:this.fixedView.subarray(0,nFixed*8),this.rocksUsed*8);
   this.rocksUsed+=nFixed
  }
  // C++ exposes total soil removal and the dozer's share. Attribute each
  // dust source to its own tool even if both tracks move in the same tick.
  const emitFrom=(s,cutTotal)=>{
   const bulldozer=s.machine==='dozer';
   const t=this.previous[s.machine]??(this.previous[s.machine]={cut:cutTotal,belt:0,emit:0});
   const cut=Math.max(0,cutTotal-t.cut);t.cut=cutTotal;
   if(dt<=0)return;
   const x=s.x,y=s.y,co=Math.cos(s.yaw),si=Math.sin(s.yaw);
   const drive=Math.min(1,Math.abs(s.speed)*.8+s.slip*.55);
   const force=Math.min(1,cut/(Math.max(.001,dt)*(bulldozer?3600:1100))+(s.activity||0)*.53);
   t.emit+=layer?0:dt*(force>.005?4+force*29:0);t.belt+=drive*dt*12;
   const r=this.rand;
   while(t.emit>=1){
    t.emit--;
    const span=(r()-.5)*(bulldozer?3.2:1.12),theta=s.yaw+(bulldozer?0:s.slew);
    const dx=s.tip[0]-Math.sin(theta)*span,dy=s.tip[1]+Math.cos(theta)*span;
    this.spawn(dx,dy,surfaceAt(bed,dx,dy)+.066,.55,co*s.speed*.44,si*s.speed*.44,.36+.58*force);
   }
   while(t.belt>=1){
    t.belt--;
    const travel=s.speed>=0?-1.72:1.72,b=r()<.5?-1.25:1.25;
    const u=x+co*travel-si*b,v=y+si*travel+co*b;
    this.spawn(u,v,surfaceAt(bed,u,v)+.07,.415,-co*s.speed*.26,-si*s.speed*.26,.49);
   }
  };
  if(p.shared){
   emitFrom(p.excavator,p.excavator.cutKg);
   emitFrom(p.dozer,p.dozer.pushedKg);
  }else emitFrom(s,s.cutKg);
  const landed=Math.max(0,s.depositedKg-this.oldFill);this.oldFill=s.depositedKg;
  this.land+=layer?0:Math.min(landed*.028,dt*58);
  while(this.land>=1){
   this.land--;const a=this.impact;if(!a)continue;
   this.spawn(a[0]+(this.rand()-.5)*.3,a[1]+(this.rand()-.5)*.3,a[2]+.11,.72,a[3]*.15,a[4]*.15,.94);
  }
  if(layer?.clouds){
   // Retire the wide, almost transparent tail before it consumes fill rate.
   const fine=layer.fines;
   for(let j=0;j<layer.clouds*8;j+=8){
    if(fine[j+7]<.004)continue;
    const dst=this.dustUsed++*8;
    for(let x=0;x<8;x++)this.fog[dst+x]=fine[j+x];
   }
  }
  for(const o of this.puffs){
   if(!o.active)continue;
   o.t+=dt;
   if(o.t>=o.life){o.active=false;continue}
   const q=o.t/o.life,drag=Math.exp(-dt*2.9);
   o.vx*=drag;o.vy*=drag;o.vz*=Math.exp(-dt*1.26);
   o.x+=(o.vx+.285)*dt;o.y+=(o.vy+.064)*dt;o.z+=o.vz*dt;
   if(this.dustUsed>=CLOUD)continue;
   const k=this.dustUsed++*8,a=this.fog;
   a[k]=o.x;a[k+1]=o.y;a[k+2]=o.z;a[k+3]=o.scale*(.23+q*1.06);
   a[k+4]=o.shade;a[k+5]=o.seed;a[k+6]=o.rot+q*.74;a[k+7]=o.alpha*Math.min(1,q*11)*(1-q)**1.53;
  }
 }
}

// One mirror per GPU stream. Compare raw 32-bit words so signed zero and
// partially updated arrays remain exact. A changed span costs one queue
// operation even when many separate soil cells within it changed.
function deltaStream(q,buffer,length,stats){
 const mirror=new Uint32Array(length);
 let source=null,words=null,valid=0;
 return (values,start=0,count=values.length-start,force=false)=>{
   if(values!==source){source=values;words=new Uint32Array(values.buffer,values.byteOffset,values.length)}
   let a=start,b=start+count;
   if(!force){
     const n=Math.min(b,valid);
     while(a+4<=n&&!((words[a]^mirror[a])|(words[a+1]^mirror[a+1])|
       (words[a+2]^mirror[a+2])|(words[a+3]^mirror[a+3])))a+=4;
     while(a<n&&words[a]===mirror[a])a++;
     if(a===b)return false;
     if(b<=valid){
       while(b-4>=a&&!((words[b-1]^mirror[b-1])|(words[b-2]^mirror[b-2])|
         (words[b-3]^mirror[b-3])|(words[b-4]^mirror[b-4])))b-=4;
       while(b>a&&words[b-1]===mirror[b-1])b--
     }
   }
   if(a>=b)return false;
   q.writeBuffer(buffer,a*4,values,a,b-a);
   if(a===0&&b===words.length)mirror.set(words);
   else mirror.set(words.subarray(a,b),a);
   valid=Math.max(valid,b);stats.bufferBytes+=4*(b-a);stats.bufferWrites++;
   return true
 }
}
// Keep distant wheel sets separate. Small adjacent patches share a transfer.
// A bounded list also covers the worst case of many grader strokes per frame.
function trackWriter(q,texture,prints,stats){
 const boxes=new Int32Array(4*8),packed=new Uint16Array(256*256);
 const pixels=new Uint16Array(prints.mask.buffer);let used=0;
 function region(x,y,b,e){
   if(!(x<b&&y<e))return;
   let best=-1,waste=Infinity;
   for(let j=0;j<used;j+=4){
     const l=boxes[j],t=boxes[j+1],r=boxes[j+2],d=boxes[j+3];
     const cost=(Math.max(r,b)-Math.min(l,x))*(Math.max(d,e)-Math.min(t,y))-(r-l)*(d-t)-(b-x)*(e-y);
     if(cost<waste){best=j;waste=cost}
   }
   if(used<boxes.length&&waste>2048){
     boxes[used++]=x;boxes[used++]=y;boxes[used++]=b;boxes[used++]=e
   }else{
     boxes[best]=Math.min(boxes[best],x);boxes[best+1]=Math.min(boxes[best+1],y);
     boxes[best+2]=Math.max(boxes[best+2],b);boxes[best+3]=Math.max(boxes[best+3],e)
   }
 }
 function flush(){
   for(let j=0;j<used;j+=4){
     const x=boxes[j],y=boxes[j+1],w=boxes[j+2]-x,h=boxes[j+3]-y;
     let source=prints.mask,stride=TRACK*2,offset=(y*TRACK+x)*2;
     if(w*h<=packed.length){
       let n=0;
       for(let k=y*TRACK+x,end=k+h*TRACK;k<end;k+=TRACK)
         for(let i=k,to=k+w;i<to;i++)packed[n++]=pixels[i];
       source=new Uint8Array(packed.buffer,0,n*2);stride=w*2;offset=0
     }
     q.writeTexture({texture,origin:[x,y]},source,{offset,bytesPerRow:stride},[w,h]);
     stats.textureBytes+=w*h*2;stats.textureWrites++
   }
   used=0
 }
 return {region,flush}
}

export async function createTerrain(dev,globalLayout,fmt,aa,shadowView,wet='',worksite){
 const response=await fetch(new URL('./terrain.wgsl?v=blade1',import.meta.url));
 if(!response.ok)throw Error('Missing terrain shader');
 const module=dev.createShaderModule({label:'Earthworks • deformable ground',code:(await response.text())+'\n'+(wet||await (await fetch(new URL('./wet16.wgsl?v=impact1',import.meta.url))).text())});
 const messages=(await module.getCompilationInfo()).messages.filter(v=>v.type==='error');
 if(messages.length)throw Error(messages.map(v=>v.lineNum+' '+v.message).join(' '));
 const S=GPUShaderStage,B=GPUBufferUsage,T=GPUTextureUsage,q=dev.queue;
 const buffer=(size,flags,initial)=>{
  const b=dev.createBuffer({size,usage:flags|B.COPY_DST});if(initial)q.writeBuffer(b,0,initial);return b;
 };
 const heights=buffer(COUNT*4,B.STORAGE),marks=buffer(COUNT*4,B.STORAGE),baseline=buffer(COUNT*4,B.STORAGE);
 const indices=bedIndices(),index=buffer(indices.byteLength,B.INDEX,indices);
 const clod=chipShape(),shape=buffer(clod.byteLength,B.VERTEX,clod);
 const gritShape=grainShape37(),gritMesh=buffer(gritShape.byteLength,B.VERTEX,gritShape);
 const grainBuffer=buffer(MAX_GRAINS*48,B.VERTEX);
 const rocks=buffer(ROCKS*32,B.VERTEX),cloud=buffer(CLOUD*32,B.VERTEX);
 const survey=buffer(144,B.UNIFORM),markerData=new Float32Array(36);
 const maps=gravelMap(dev);
 const mantle19=dev.createTexture({size:[201,201],format:'r8unorm',usage:T.TEXTURE_BINDING|T.COPY_DST});
 const clean19=new Uint8Array(40401);
 const water=dev.createTexture({size:[101,101],format:'r8unorm',usage:T.TEXTURE_BINDING|T.COPY_DST});
 let waterTick=-1,lastFilm=null;
 const empty=new Uint8Array(10201);
 const tracks=dev.createTexture({size:[TRACK,TRACK],format:'rg8unorm',usage:T.TEXTURE_BINDING|T.COPY_DST});
 const filter=dev.createSampler({minFilter:'linear',magFilter:'linear',mipmapFilter:'linear',addressModeU:'repeat',addressModeV:'repeat'});
 const compare=dev.createSampler({compare:'less-equal',magFilter:'linear',minFilter:'linear'});
 const common=[0,1,2].map(binding=>({binding,visibility:S.VERTEX,buffer:{type:'read-only-storage'}}));
 const surface=[...common,...[{texture:{sampleType:'depth'}},{sampler:{type:'comparison'}},{texture:{}},{sampler:{}},{texture:{}},{buffer:{type:'uniform'}},{texture:{}},{texture:{viewDimension:'2d-array'}},{texture:{}}].map((entry,i)=>({binding:i+3,visibility:i<2?S.VERTEX|S.FRAGMENT:S.FRAGMENT,...entry}))];
 const dep=dev.createBindGroupLayout({entries:common}),col=dev.createBindGroupLayout({entries:surface});
 const group=(layout,parts)=>dev.createBindGroup({layout,entries:parts.map((resource,binding)=>({binding,resource}))});
 const shared=[heights,marks,baseline].map(buffer=>({buffer}));
 const depthGroup=group(dep,shared),colorGroup=group(col,[...shared,shadowView,compare,maps.createView(),filter,tracks.createView(),{buffer:survey},water.createView(),worksite,mantle19.createView()]);
 // Immutable 3D neighborhoods, submitted as instances. No new particles
 // are allocated on the JavaScript heap while a bucket is pouring.
 const siltData=new Float32Array(9*4*4),siltIndices=new Uint16Array(9*6);
 for(let i=0;i<9;i++){
   const t=i*2.399963,rad=Math.sqrt(i/8),x=Math.cos(t)*rad,y=Math.sin(t)*rad;
   const z=i===0?0:Math.sin(1.48*i)*.76;
   const size=i===0?1:i<4?.77:.56;
   for(let j=0;j<4;j++)siltData.set([x,y,z,size],(i*4+j)*4);
   const a=i*4;siltIndices.set([a,a+1,a+2,a+2,a+1,a+3],i*6)
 }
 const siltShape=buffer(siltData.byteLength,B.VERTEX,siltData);
 const siltIndex=buffer(siltIndices.byteLength,B.INDEX,siltIndices);
 const layout=(which)=>dev.createPipelineLayout({bindGroupLayouts:[globalLayout,which]});
 const colorLayout=layout(col),depthLayout=layout(dep);
 const perInstance={arrayStride:32,stepMode:'instance',attributes:[0,1].map(shaderLocation=>({shaderLocation,format:'float32x4',offset:16*shaderLocation}))};
 const grainSlot={arrayStride:48,stepMode:'instance',attributes:[0,1,3].map((shaderLocation,i)=>({shaderLocation,format:'float32x4',offset:16*i}))};
 const loadSlot={arrayStride:48,attributes:[0,1,2].map((shaderLocation,i)=>({shaderLocation,format:'float32x4',offset:16*i}))};
 const sandSlot={arrayStride:16,attributes:[{shaderLocation:2,format:'float32x4',offset:0}]};
 const triangle={arrayStride:12,attributes:[{shaderLocation:2,format:'float32x3',offset:0}]};
 function build(entry,fragment,buffers=[],shadow=false,transparent=false){
  const capture=fragment.startsWith('capture');
  const blend=transparent?{color:{operation:'add',srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},alpha:{operation:'add',srcFactor:'zero',dstFactor:'one'}}:undefined;
  return dev.createRenderPipelineAsync({label:'Terrain '+entry,layout:shadow?depthLayout:colorLayout,
   vertex:{module,entryPoint:entry,buffers},fragment:shadow?undefined:{module,entryPoint:fragment,targets:[{format:capture?'rgba32uint':fmt,blend}]},
   primitive:{topology:'triangle-list',cullMode:transparent||entry==='sand38'?'none':'back'},multisample:{count:shadow||capture?1:aa},
   depthStencil:{format:shadow?'depth32float':'depth24plus',depthWriteEnabled:!transparent,depthCompare:'less',depthBias:shadow?2:0,depthBiasSlopeScale:shadow?1.55:0}});
 }
 const [field,fieldD,chip,chipD,plume,fieldSensor,chipSensor,crumb,crumbD,crumbSensor,bowl,bowlD,bowlSensor,roll39,rollCapture,sand38,sandSensor]=await Promise.all([build('bed','earth'),build('bedD','',[],true),
  build('chunk','clod',[perInstance,triangle]),build('chunkD','',[perInstance,triangle],true),build('plume','haze',[perInstance],false,true),
  build('bed','captureEarth'),build('chunk','captureClod',[perInstance,triangle]),
  build('grain37','clod',[grainSlot,triangle]),build('grain37D','',[grainSlot,triangle],true),
  build('grain37','captureClod',[grainSlot,triangle]),
  build('bowl38','bowlColor38',[loadSlot]),build('bowlD38','',[loadSlot],true),
  build('bowl38','captureBowl38',[loadSlot]),
  build('roll39','earth',[loadSlot]),build('roll39','captureRoll39',[loadSlot]),build('sand38','silk38',[perInstance,sandSlot]),
  build('sand38','captureSand38',[perInstance,sandSlot])]);
 const prints=new Imprints(),details=new SoilDetails();
 const sandBuffer=buffer(details.sand.byteLength,B.VERTEX);
 const rollBuffer=buffer(details.roll.mesh.byteLength,B.VERTEX);
 const rollFaces=buffer(details.roll.idx.byteLength,B.INDEX,details.roll.idx);
 const loadBuffer=buffer(details.skin.mesh.byteLength,B.VERTEX);
 const loadFaces=buffer(details.skin.idx.byteLength,B.INDEX,details.skin.idx);
 const budget21={bufferBytes:0,bufferWrites:0,textureBytes:0,textureWrites:0,staticBedFrames:0};
 const updateHeights=deltaStream(q,heights,COUNT,budget21),updateMarks=deltaStream(q,marks,COUNT,budget21);
 const updateRocks=deltaStream(q,rocks,ROCKS*8,budget21),updateSurvey=deltaStream(q,survey,36,budget21);
 const track=trackWriter(q,tracks,prints,budget21),lastCover=new Uint8Array(COUNT);
 const coverWords=new Uint32Array(lastCover.buffer,0,COUNT>>2);
 let inputCover,srcWords;
 const stamp=pose=>prints.stamp(pose,track.region);
 const cranePose={machine:'crane',x:0,y:0,yaw:0,leftDistance:0,rightDistance:0};
 function cover(src,reset){
   let a=0,b=COUNT;
   if(!reset){
     if(src!==inputCover){
       inputCover=src;srcWords=src.byteOffset%4===0?new Uint32Array(src.buffer,src.byteOffset,COUNT>>2):null
     }
     if(srcWords){
       // 201² has one final byte after the aligned words.
       let i=0,j=coverWords.length;
       while(i<j&&coverWords[i]===srcWords[i])i++;
       a=i*4;
       if(lastCover[b-1]===src[b-1]){
         while(j>i&&coverWords[j-1]===srcWords[j-1])j--;
         b=j*4
       }
     }
     while(a<b&&lastCover[a]===src[a])a++;
     if(a===b)return;
     while(b>a&&lastCover[b-1]===src[b-1])b--
   }
   const y=Math.floor(a/N),rows=Math.ceil(b/N)-y,start=y*N;
   q.writeTexture({texture:mantle19,origin:[0,y]},src,{offset:start,bytesPerRow:N},[N,rows]);
   lastCover.set(src.subarray(start,start+rows*N),start);
   budget21.textureBytes+=rows*N;budget21.textureWrites++
 }
 let gen=-1,time=-1,revision=-1,machine='',current=null,lastWorld=null;
 let lastRoad=null,lastRuts=-1,epoch=-1,hadParticles=false,view=null;
 const update=(p,dt,marker,brush,plan,ball,rig,road=null)=>{
  const s=p.state,multi=!!(p.excavator&&p.dozer&&plan);
  const origin=multi?p.excavator:s;
  const reset=lastRoad!==road||epoch!==(road?.epoch??-1)||lastWorld!==p||gen!==origin.generation||(!multi&&machine!==s.machine)||origin.time<time||time<0;
  if(reset){
   lastWorld=p;gen=origin.generation;machine=s.machine;prints.reset();details.reset();details.reference.set(p.heights);
   lastRoad=road;epoch=road?.epoch??-1;
   if(road){
     view??=new Float32Array(COUNT);
     for(let k=0;k<COUNT;k++)view[k]=p.heights[k]+road.relief[k]
   }
   q.writeBuffer(baseline,0,road?view:p.heights);
   budget21.bufferBytes+=COUNT*4;budget21.bufferWrites++;
   budget21.textureBytes+=prints.mask.byteLength;budget21.textureWrites++;
   q.writeTexture({texture:tracks},prints.mask,{bytesPerRow:TRACK*prints.stride},[TRACK,TRACK]);
  }
  markerData.fill(0);
  if(brush&&brush[2]>0&&brush[3])markerData.set(brush,4);
  else if(marker)markerData.set(marker,0);
  if(multi){
   const other=s.machine==='excavator'?p.dozer:p.excavator;
   markerData.set([other.x,other.y,other.yaw,1],8);markerData.set(other.tip,12);
   const {x=0,y=0,yaw=0,z=0}=plan.site||{},c=Math.cos(yaw),h=Math.sin(yaw);
   markerData.set([x,y,c,h],16);
   const lots=plan.lots??[plan];
   // Only the three central foundations intersect the 28 m deformable
   // pad. Ignore city foundations outside it even if order changes.
   let i=0;
   for(const lot of lots){
    const b=lot.wall;
    if(!b||lot.street||Math.abs(b.x)>EDGE+b.hx+b.hy||Math.abs(b.y)>EDGE+b.hx+b.hy)continue;
    if(i===3)break;
    const u=Math.abs(Math.cos(b.yaw)),v=Math.abs(Math.sin(b.yaw));
    markerData.set([b.x,b.y,u*b.hx+v*b.hy,v*b.hx+u*b.hy],24+(i++)*4);
   }
   markerData.set([x+c*ball[0]-h*ball[1],y+h*ball[0]+c*ball[1],z+ball[2],1],20);
  }
  updateSurvey(markerData);
  const film=road?.runoff;
  if(lastFilm!==film||film?.revision!==waterTick){
    q.writeTexture({texture:water},film?.surface||empty,{bytesPerRow:101},[101,101]);
    budget21.textureBytes+=101*101;budget21.textureWrites++;
    lastFilm=film;waterTick=film?.revision
  }
  if(!reset&&origin.time===time&&revision===origin.revision&&lastRuts===(road?.revision??-1))return;
  if(reset||lastRuts!==(road?.revision??-1))cover(road?.fines?.cover||clean19,reset);
  const live=p.particles.length>0,whole=reset||revision!==origin.revision||live||hadParticles;
  time=origin.time;revision=origin.revision;hadParticles=live;lastRuts=road?.revision??-1;
  let changed=false;
  if(road){
    current=view;
    const span=road.compose(p.heights,current,whole);
    if(span)changed=updateHeights(current,span[0],span[1],reset)
  }else{
    current=p.heights;
    if(whole)changed=updateHeights(current,0,COUNT,reset)
  }
  if(whole)changed=updateMarks(p.marks,0,COUNT,reset)||changed;
  if(!changed)budget21.staticBedFrames++;
  if(road)prints.tyres(road,track.region);
  if(multi){
   stamp(p.excavator);stamp(p.dozer);
   if(Number.isFinite(rig?.trackLeft)&&Number.isFinite(rig?.trackRight)){
    const site=plan.site;
    cranePose.x=site?.x;cranePose.y=site?.y;cranePose.yaw=site?.yaw;
    cranePose.leftDistance=rig.trackLeft;cranePose.rightDistance=rig.trackRight;
    stamp(cranePose)
   }
  }else stamp(s);
  track.flush();
  details.advance(p,reset?0:cap(0,.12,dt||0),current,changed);
  if(road?.fines?.dirt)for(const o of road.fines.dirt.clods){
   // The blade flow already emits contact-driven grains for this cut.
   if(!o.r||(p.blade39&&o.atBlade))continue;
   const t=o.tone;
   details.piece(o.x,o.y,o.z,o.r,t*(o.rock?.51:.405),t*(o.rock?.448:.28),t*(o.rock?.369:.186),o.a)
  }
  if(road?.fines?.chips)for(const chip of road.fines.chips){
   if(!(chip.r>0))continue;
   const red=Math.sin((chip.seed??chip.yaw)*5.18)>.66,tone=.87+.16*Math.cos((chip.seed??chip.yaw)*3.51);
   details.piece(chip.x,chip.y,chip.z,chip.r,tone*(red?.53:.49),tone*(red?.315:.443),tone*(red?.245:.391),chip.yaw);
  }
  if(details.roll.visible){
   q.writeBuffer(rollBuffer,0,details.roll.mesh);
   budget21.bufferBytes+=details.roll.mesh.byteLength;budget21.bufferWrites++
  }
  if(details.skin.visible){
   const b=details.skin.mesh;
   q.writeBuffer(loadBuffer,0,b);
   budget21.bufferBytes+=b.byteLength;budget21.bufferWrites++
  }
  if(details.specks){
   q.writeBuffer(sandBuffer,0,details.sand,0,details.specks*8);
   budget21.bufferBytes+=details.specks*32;budget21.bufferWrites++
  }
  if(details.rocksUsed)updateRocks(details.rocks,0,details.rocksUsed*8);
  if(details.clusterCount){
   q.writeBuffer(grainBuffer,0,details.clusters,0,details.clusterCount*12);
   budget21.bufferBytes+=details.clusterCount*48;budget21.bufferWrites++
  }
  if(details.dustUsed){
   q.writeBuffer(cloud,0,details.fog,0,details.dustUsed*8);
   budget21.bufferBytes+=details.dustUsed*32;budget21.bufferWrites++
  }
 };
 function paint(pass,shadow,capture=false){
  pass.setBindGroup(1,shadow?depthGroup:colorGroup);
  // Fill depth on the raised strip first. Avoid evaluating the full
  // terrain material again behind the rolling front in a close-up.
  if(details.roll.visible){
   pass.setPipeline(capture?rollCapture:shadow?bowlD:roll39);
   pass.setVertexBuffer(0,rollBuffer);pass.setIndexBuffer(rollFaces,'uint16');pass.drawIndexed(details.roll.idx.length)
  }
  pass.setPipeline(capture?fieldSensor:shadow?fieldD:field);
  pass.setIndexBuffer(index,'uint16');pass.drawIndexed(indices.length);
  if(details.skin.visible){
   pass.setPipeline(capture?bowlSensor:shadow?bowlD:bowl);
   pass.setVertexBuffer(0,loadBuffer);pass.setIndexBuffer(loadFaces,'uint16');pass.drawIndexed(details.skin.idx.length)
  }
  if(details.clusterCount){
   pass.setPipeline(capture?crumbSensor:shadow?crumbD:crumb);
   pass.setVertexBuffer(0,grainBuffer);pass.setVertexBuffer(1,gritMesh);
   const a=details.large,b=details.medium,c=details.clusterCount;
   if(a)pass.draw(shadow?60:gritShape.length/3,a);
   if(b>a)pass.draw(shadow?60:180,b-a,0,a);
   if(!shadow&&c>b)pass.draw(60,c-b,0,b)
  }
  if(details.rocksUsed){
   pass.setPipeline(capture?chipSensor:shadow?chipD:chip);pass.setVertexBuffer(0,rocks);pass.setVertexBuffer(1,shape);
   pass.draw(clod.length/3,details.rocksUsed);
  }
  if(!shadow&&details.specks){
   pass.setPipeline(capture?sandSensor:sand38);pass.setVertexBuffer(0,sandBuffer);pass.setVertexBuffer(1,siltShape);
   pass.setIndexBuffer(siltIndex,'uint16');
   const free=details.free38;
   if(free)pass.drawIndexed(siltIndices.length,free);
   if(details.specks>free)pass.drawIndexed(24,details.specks-free,0,0,free)
  }
 }
 function dust(pass){
  if(!details.dustUsed)return;
  pass.setPipeline(plume);pass.setBindGroup(1,colorGroup);pass.setVertexBuffer(0,cloud);pass.draw(6,details.dustUsed);
 }
 return {update,paint,dust,budget21,height:(x,y)=>meshHeightAt(current,x,y),get triangles(){return indices.length/3+(details.roll.visible?details.roll.idx.length/3:0)+(details.skin.visible?details.skin.idx.length/3:0)+10*details.free38+8*details.specks+60*details.large+40*details.medium+20*details.clusterCount+clod.length/9*details.rocksUsed+2*details.dustUsed},
  get counts(){return {clumps:details.rocksUsed,crumbling:details.clusterCount,dust:details.dustUsed}},
  destroy(){for(const b of [heights,marks,baseline,index,shape,rocks,cloud,gritMesh,grainBuffer,rollBuffer,rollFaces,loadBuffer,loadFaces,sandBuffer,siltShape,siltIndex,survey,maps,tracks,water,mantle19])b.destroy()}};
}
