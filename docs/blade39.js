// The 32 × 21 C++ section covers the material between the steel and
// the front bank. Render and shadow the same strip at half-cell spacing.
// The solver owns the volume. Only micro-relief lives in the mesh.
const cols=41,rows=63,head=16,off=240;
const cap=x=>Math.max(0,Math.min(x,1));
const mix=(a,b,k)=>a+k*(b-a);
function hash(x){
 x=Math.imul(x^(x>>>16),0x7feb352d);
 x=Math.imul(x^(x>>>15),0x846ca68b);
 return ((x^(x>>>16))>>>0)/4294967296
}
function rough(u,v){
 const a=Math.floor(u),b=Math.floor(v),n=a+907*b;
 let x=u-a,y=v-b;x=x*x*(3-2*x);y=y*y*(3-2*y);
 return mix(mix(hash(n),hash(n+1),x),mix(hash(n+907),hash(n+908),x),y)*2-1
}
export class BladeSkin39 {
 constructor(){
    this.visible=false;
    this.mesh=new Float32Array(cols*rows*12);
    this.idx=new Uint16Array(6*(rows-1)*(cols-1));
    let k=0;
    for(let j=0;j<rows-1;j++)for(let i=0;i<cols-1;i++){
       const a=i+j*cols,b=a+1,c=a+cols,d=c+1;
       if((i+j)&1)this.idx.set([a,b,c,c,b,d],k);
       else this.idx.set([a,b,d,a,d,c],k);
       k+=6
    }
 }
 update(p,field,ground){
   this.visible=!!(p&&p[0]>.09);
   if(!this.visible)return;
   const m=this.mesh,Fx=p[13],Fy=p[14],norm=1/Math.hypot(Fx,Fy),x=Fx*norm,y=Fy*norm;
   let travel=0;
   for(let j=0;j<28;j++)travel+=p[head+8*j+4];
   // Use the integrated motion of the band. Adjacent strips slip
   // independently without a jump in UVs when a swath clears the tool.
   const mean=travel/28;
   for(let j=0;j<rows;j++){
     const lane=Math.max(0,Math.min(27,.5*j-2));
     const l=Math.min(26,lane|0),b=head+8*l,w=lane-l;
     const phase=.48*mean+.092*Math.tanh(mix(p[b+4],p[b+12],w)-mean);
     const side=mix(p[b+3],p[b+11],w);
     const shear=mix(p[b+6],p[b+14],w);
     const t=(j*.5-15.5)*(3.84/28);
     const v0=Math.min(30,j>>1),ty=.5*j-v0,row=off+v0*84;
     for(let i=0;i<cols;i++){
       const u0=Math.min(19,i>>1),tx=.5*i-u0,at=row+4*u0,k=(j*cols+i)*12;
       const d=mix(mix(p[at+3],p[at+7],tx),mix(p[at+87],p[at+91],tx),ty);
       const s=-.256+.032*i;
       const wx=p[10]+x*s-y*t,wy=p[11]+y*s+x*t;
       const base=ground(field,wx,wy);
       const cover=cap(d*36),flow=s-phase;
       const v=t-side*(.016+.093*s);
       // Cross-bedded detail advects towards the toe. Break up the
       // crest with transported lumps instead of world-locked stripes.
       const wave=rough(4.56*flow+1.4*v,5.3*v-2.1*flow);
       const lump=rough(9.62*flow-6.41*v,8.53*v+4.62*flow+.61*wave);
       const grit=rough(21.34*flow+7*v,12.1*v-9.9*flow+.18*lump);
       const ridge=rough(13.61*flow+3.65*v,12.31*v-3.77*flow);
       const relief=(wave*.022+lump*.018+grit*.012+ridge*.013)*cover*(.68+.4*shear);
       const h=Math.max(-.018,d+relief-(1-cover)*.018);
       m[k]=wx;m[k+1]=wy;m[k+2]=base+h;m[k+3]=h;
       m[k+7]=.99+.16*wave+.19*lump+.16*grit+.095*ridge;
       const offset=-phase+.011*lump;
       m[k+8]=offset*(.85*x+.526*y)+(v-t)*(.526*x-.85*y);
       m[k+9]=offset*(-.526*x+.85*y)+(v-t)*(.85*x+.526*y);
       m[k+10]=base+h;
     }
   }
   for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
     const a=j*cols+i,k=a*12;
     const l=i?a-1:a,r=i+1<cols?a+1:a;
     const b=j?a-cols:a,t=j+1<rows?a+cols:a;
     const du=(m[r*12+2]-m[l*12+2])/((r-l)*.032);
     const dv=(m[t*12+2]-m[b*12+2])/((t-b)*(3.84/56)/cols);
     const z=1/Math.sqrt(1+du*du+dv*dv);
     m[k+4]=(-du*x+dv*y)*z;m[k+5]=(-du*y-dv*x)*z;m[k+6]=z;m[k+11]=z
   }
 }
}

// Surface sampling shared with the independent LiDAR snapshots. The solver
// tabulates metres over its base grid. Both views add the same road relief.
const N=201,CELL=.14,EDGE=14;
const smooth=t=>{t=cap(t);return t*t*(3-2*t)};
function edgeHeight(heights,offsets,index,ix,iy){
 const margin=Math.min(ix,iy,200-ix,200-iy);
 const h=heights[index]+(offsets?offsets[index]:0);
 return margin>=6?h:-.02+(h+.02)*smooth(margin/6)
}
// Match the exact alternating triangle split and the per-vertex apron taper.
// Pointer hits follow the surface a player can see, including steep cell edges.
export function meshHeightAt(heights,x,y,offsets){
 if(!heights||Math.max(Math.abs(x),Math.abs(y))>=EDGE)return -.02;
 const u=x/CELL+100,v=y/CELL+100,i=Math.min(199,Math.floor(u)),j=Math.min(199,Math.floor(v));
 const a=u-i,b=v-j,k=i+N*j;
 // Interior triangles never use the edge taper. The rolling strip and
 // exposed bank sample thousands of these points on a single frame.
 let l,r,s,t;
 if(!offsets&&i>=6&&i<194&&j>=6&&j<194){
   l=heights[k];r=heights[k+1];s=heights[k+N];t=heights[k+N+1]
 }else{
   l=edgeHeight(heights,offsets,k,i,j);r=edgeHeight(heights,offsets,k+1,i+1,j);
   s=edgeHeight(heights,offsets,k+N,i,j+1);t=edgeHeight(heights,offsets,k+N+1,i+1,j+1)
 }
 if((i+j)&1)return a>b?l+(r-l)*a+(t-r)*b:l+(t-s)*a+(s-l)*b;
 return a+b<1?l+(r-l)*a+(s-l)*b:t+(s-t)*(1-a)+(r-t)*(1-b);
}

export function scanBlade39(p,ground){
  if(!p||p[0]<=.09)return null;
  const sample=p.slice();
  for(let k=off;k<sample.length;k+=4){
    sample[k+2]=meshHeightAt(ground,p[k],p[k+1])+p[k+3]
  }
  return sample
}
