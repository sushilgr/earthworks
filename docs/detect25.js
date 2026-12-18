// Geometry-first, single-frame rubble proposals. Inputs are optical Z, RGB8,
// camera calibration and independent roof XYZI. World coordinates are metres.
// One scratch arena per worker. No scene imports or persistent map.
const N=384,CELL=.14,S=N*N;
const F=()=>new Float32Array(S),I=()=>new Int32Array(S);
const high=F(),low=F(),quality=F(),tone=F(),edge=F(),lum=F(),color=F(),
      anchor=I(),laser=I(),touched=I(),count=I(),hist=new Float32Array(960);
const sat=x=>Math.max(0,Math.min(1,x));
const ring=[];
for(let j=-6;j<=6;j++)for(let i=-6;i<=6;i++){
 const r=i*i+j*j;
 if(r<=36)ring.push([i+j*N,r])
}
// A long straight ledge or a vertical screen has consistent support on
// opposite sides of the sample. A compact broken facet usually terminates.
const spans=Array.from({length:8},(_,i)=>{
 const a=i*Math.PI/8;
 return [2,3,4,5,6].map(r=>Math.round(r*Math.cos(a))+N*Math.round(r*Math.sin(a)))
});
function straight(j,z){
 let extent=0;
 for(const axis of spans){
   let v=0;
   for(const dx of axis){
     for(let side=-1;side<2;side+=2){
       const q=j+side*dx;
       if(count[q]&&Math.abs(H[anchor[q]]-z)<.056)v++;
       else if(high[q]>z+1.1&&low[q]<z+.25)v+=.75
     }
   }
   extent=Math.max(extent,v)
 }
 return sat((extent-5.5)/3.5)
}
let next=new Int32Array(12288),X,Y,H;
function ensure(n,m){
 if(!X||X.length<n){X=new Float32Array(n);Y=new Float32Array(n);H=new Float32Array(n)}
 if(next.length<m)next=new Int32Array(m)
}
// Vote for the dominant low horizontal support. The altitude window follows
// the camera. No grade or pile location is supplied by the simulation.
function grade(w,h,d,c,L){
 const {eye,forward,right,down,fx,fy,cx,cy}=c,min=eye[2]-39;
 hist.fill(0);
 for(let y=1;y<h-1;y+=3)for(let x=1;x<w-1;x+=3){
   const p=y*w+x,a=d[p];if(!(a>0&&a<55))continue;
   const z=eye[2]+a*(forward[2]+(x-cx)/fx*right[2]+(y-cy)/fy*down[2]);
   const b=Math.round(20*(z-min));
   if(b>0&&b<hist.length-1)hist[b]+=1
 }
 for(let k=2;k<L.length;k+=4){
   const b=Math.round(20*(L[k]-min));
   if(b>0&&b<hist.length-1)hist[b]+=.65
 }
 let peak=0,index=0;
 for(let j=1;j<hist.length-1;j++){
   const v=hist[j]+.48*(hist[j-1]+hist[j+1]);
   if(v>peak){peak=v;index=j}
 }
 return min+index*.05
}
export function detect25(frame){
 const start=performance.now(),{tick,width:w,height:h,calibration:c,rgb,depth:d,lidar:L}=frame,n=w*h;
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<3||h<3||n>2097152||
    !(rgb instanceof Uint8Array)||rgb.length!==3*n||!(d instanceof Float32Array)||d.length!==n||
    !(L instanceof Float32Array)||L.length%4||!(c?.fx>0&&c?.fy>0))throw TypeError('Expected calibrated RGB8, optical Z and roof XYZI');
 const {eye,forward:f,right:a,down:b,fx,fy,cx,cy}=c;
 ensure(n,L.length/4);anchor.fill(-1);laser.fill(-1);count.fill(0);high.fill(-99);low.fill(99);
 const ground=grade(w,h,d,c,L),range=Math.min(32,Math.max(1,(eye[2]-ground)/Math.max(.18,-f[2])));
 const x0=eye[0]+f[0]*range-.5*N*CELL,y0=eye[1]+f[1]*range-.5*N*CELL;
 let cells=0,rays=0,visible=0;
 for(let k=0;k<L.length;k+=4){
   const z=L[k+2]-ground;
   if(!(z>-.2&&z<5&&L[k+3]>0))continue;
   const x=Math.floor((L[k]-x0)/CELL),y=Math.floor((L[k+1]-y0)/CELL);
   if(x<0||x>=N||y<0||y>=N)continue;
   const j=x+y*N;
   high[j]=Math.max(high[j],z);low[j]=Math.min(low[j],z);
   if(z>.015&&z<1.85){next[k>>2]=laser[j];laser[j]=k;rays++}
 }
 for(let v=0;v<h;v++){
  const dy=(v-cy)/fy,rx=f[0]+dy*b[0],ry=f[1]+dy*b[1],rz=f[2]+dy*b[2];
  for(let u=0,p=v*w;u<w;u++,p++){
   const t=d[p];if(!(t>.14&&t<55))continue;
   const dx=(u-cx)/fx,z=eye[2]-ground+t*(rz+dx*a[2]);
   if(z<-.6||z>6)continue;
   const x=eye[0]+t*(rx+dx*a[0]),y=eye[1]+t*(ry+dx*a[1]);
   const ix=Math.floor((x-x0)/CELL),iy=Math.floor((y-y0)/CELL);
   if(ix<6||ix>=N-6||iy<6||iy>=N-6)continue;
   const j=ix+iy*N;
   high[j]=Math.max(high[j],z);low[j]=Math.min(low[j],z);
   if(z<.065||z>1.55||!v||v>=h-1||!u||u>=w-1)continue;
   const r=rgb[p*3],g=rgb[p*3+1],blue=rgb[p*3+2],l=(r+2*g+blue)*.25;
   const chroma=(Math.max(r,g,blue)-Math.min(r,g,blue))/(l+20);
   const mineral=sat(1.38-1.64*chroma)*sat((l-19)/28)*sat((232-l)/54);
   // Discrete depth curvature vanishes on a continuous planar face. A
   // facet boundary or silhouette is supported by neighboring samples.
   const du=d[p-1]+d[p+1]-2*t,dv=d[p-w]+d[p+w]-2*t;
   const e=sat((Math.abs(du)+Math.abs(dv))/(.045+.85*t/fy));
   const q=.54*mineral+.30*e+.16*sat(z/.24);
   if(!count[j]++){
    touched[cells++]=j;quality[j]=-1;tone[j]=0;edge[j]=0;lum[j]=0;color[j]=0
   }
   visible++;tone[j]+=mineral;edge[j]+=e;lum[j]+=l;
   color[j]+=chroma>.57||l<33?1:0;
   if(q>quality[j]){quality[j]=q;anchor[j]=p;X[p]=x;Y[p]=y;H[p]=z}
  }
 }
 const proposals=[];
 for(let k=0;k<cells;k++){
  const j=touched[k],p=anchor[j],x=X[p],y=Y[p],z=H[p],m=tone[j]/count[j];
  const footprint=d[p]/fy;
  if(m<.29||quality[j]<.54||footprint>.112||z<.105||z>1.36)continue;
  let hits=0,weight=0,signal=0,lx=0,ly=0,lz=0,laserA=0,points=0,rough=0,bright=0,sq=0;
  let zz=0,z2=0,facet=0,broad=0,cool=0,zc=0,tint=0,solid=0,raised=0,obstacles=0,tall=0,metal=0,under=0,occupied=0,grounded=0;
  for(let i=0;i<ring.length;i++){
    const pair=ring[i],u=j+pair[0],r=pair[1],hi=high[u];
    if(hi===-99)continue;
    occupied++;
    if(low[u]<z-.073)under++;
    if(low[u]<.12)grounded++;
    if(hi>1.6){obstacles++;if(r<=6)tall++}
    if(r<=12&&count[u]){metal+=color[u]/count[u];solid++}
    if(count[u]){
     const v=anchor[u],qz=H[v];
     if(r>10&&Math.abs(qz-z)<.077)broad++;
     if(r<=14){
       const red=rgb[3*v],green=rgb[3*v+1],blue=rgb[3*v+2];
       if(red-blue<.12*(green+20)&&green>34&&green<205)cool++;
       if(Math.abs(qz-z)>.09&&Math.abs(qz-z)<.48)facet++;
       zz+=qz;z2+=qz*qz;zc++
     }
    }
    if(r>6)continue;
    if(count[u]&&Math.abs(H[anchor[u]]-z)<.27){
      const n=count[u],l=lum[u]/n;
      raised++;points+=n;tint+=tone[u]/n;rough+=edge[u]/n;bright+=l;sq+=l*l
    }
    for(let l=laser[u];l>=0;l=next[l>>2]){
      const dx=L[l]-x,dy=L[l+1]-y,dz=L[l+2]-ground-z;
      const r2=dx*dx+dy*dy+dz*dz;
      if(r2>.26*.26||Math.abs(dz)>.16)continue;
      const a=(1-r2/(.26*.26))*(.4+.6*sat(L[l+3]*5));
      hits++;if((l>>2)<frame.split)laserA++;
      weight+=a;signal+=L[l+3];lx+=dx*a;ly+=dy*a;lz+=dz*a
    }
  }
  if(points<5||raised<2||occupied<9||under<2||zc<3)continue;
  const contrast=Math.sqrt(Math.max(0,sq/raised-(bright/raised)**2))/255;
  const shape=rough/raised,mat=tint/raised,industrial=metal/Math.max(1,solid);
  const relief=sat(3.2*under/occupied),base=sat(4*grounded/occupied);
  const structure=sat(.52*tall/Math.max(1,raised)+.75*obstacles/occupied);
  const heightSpan=Math.sqrt(Math.max(0,z2/zc-(zz/zc)**2));
  const angular=sat((shape-.27)/.55)*sat((heightSpan-.023)/.14);
  const neutral=sat(2.75*cool/zc);
  const aspect=sat((z-.105)/.225)*sat((1.39-z)/.63);
  const crop=sat((.113-footprint)/.052);
  const fx0=((p%w)-cx)/w,fy0=((p/w|0)-cy)/h;
  const central=sat(1-3.3*fx0*fx0-1.4*fy0*fy0);
  const support=sat(6*facet/zc)*sat(1-2.5*broad/occupied);
  const texture=.5*sat(contrast/.11)+.5*mat;
  const corroboration=sat(.75*weight);
  const raw=.16*angular+.12*texture+.11*aspect+.08*neutral+.09*support+.08*relief+
             .045*base+.09*central+.09*crop+.065*sat(raised/7)+.16*corroboration
             -.12*structure-.32*industrial-.12*(1-crop)-.13*sat((footprint-.066)/.035);
  if(raw<.72)continue;
  const score=sat(raw-.135*straight(j,z));
  if(score<.72)continue;
  const radius=Math.max(.115,Math.min(.43,CELL*Math.sqrt(raised/Math.PI)));
  const sigmaM=Math.min(.50,.52*d[p]/fx+radius*.5+.135*(1-score)+.04*(1-corroboration));
  const fusion=.26*corroboration/Math.max(1e-6,weight);
  proposals.push({x:x+lx*fusion,y:y+ly*fusion,z:ground+z+lz*fusion,
    u:((p%w)+.5)/w,v:((p/w|0)+.5)/h,radius,score,sigmaM,pixels:points,lidarHits:hits,
    lidarA:laserA,lidarB:hits-laserA,intensity:hits?signal/hits:0,contrast,roughness:shape,relief})
 }
 proposals.sort((a,b)=>b.score-a.score);
 const detections=[];
 outer:for(const p of proposals){
   for(const q of detections){
     const dx=q.x-p.x,dy=q.y-p.y,dz=q.z-p.z;
     if(dx*dx+dy*dy+.65*dz*dz<.29*.29)continue outer
   }
   detections.push(p);if(detections.length===48)break
 }
 return {tick,ms:performance.now()-start,detections,stats:{ground,cells,visible,rays,proposals:proposals.length,points:L.length/4}}
}
