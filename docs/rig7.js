/* Earthworks earthmoving rigs. See Tools/rig7.py for the deterministic bake.
 * Packed vertex output: XYZ metres, outward normal, sRGB [0,1], rig slot.
 * Render one indexed CCW triangle list using matrices[uint(slot)].
 * All frames are right-handed, Z up. Matrices are column-major.
 */
import {hoseSlots,addHoses34,poseHoses34} from './flex34.js';
export const rigSlots7 = 160; // original packed slots, extended after validation
export async function loadRig7(machine) {
  if(machine!=='excavator'&&machine!=='dozer')throw Error('Unknown machine '+machine);
  const url=new URL('./'+machine+'.bin',import.meta.url);
  const res = await fetch(url);
  if (!res.ok) throw Error('Earthworks mesh HTTP ' + res.status);
  const stream = res.body.pipeThrough(new DecompressionStream('deflate'));
  return decodeRig7(await new Response(stream).arrayBuffer(),machine);
}

// The optional decode API accepts the inflated ArrayBuffer for offline tools.
export function decodeRig7(raw,machine) {
  const dv = new DataView(raw);
  const nv = dv.getUint32(4,true), ni = dv.getUint32(8,true);
  if (dv.getUint32(0,false)!==0x52494737 || dv.getUint32(12,true)!==rigSlots7 ||
      nv>1e6 || ni>6e6 || ni%3 || raw.byteLength<16+12*nv+ni)
    throw Error('Invalid earthmoving geometry');
  const vertices = new Float32Array(nv*10), indices = new Uint32Array(ni);
  let k=16;
  for(let i=0;i<nv;i++,k+=12){
    const j=10*i, slot=dv.getUint8(k+11);
    if(slot>=rigSlots7) throw Error('Earthworks bone out of range');
    vertices[j]=dv.getInt16(k,true)*.0002;
    vertices[j+1]=dv.getInt16(k+2,true)*.0002;
    vertices[j+2]=dv.getInt16(k+4,true)*.0002;
    let x=dv.getInt8(k+6)/127, y=dv.getInt8(k+7)/127;
    const z=1-Math.abs(x)-Math.abs(y);
    if(z<0){
      const ox=x;
      x=(1-Math.abs(y))*(x<0?-1:1);
      y=(1-Math.abs(ox))*(y<0?-1:1);
    }
    const f=1/Math.sqrt(x*x+y*y+z*z);
    vertices[j+3]=x*f; vertices[j+4]=y*f; vertices[j+5]=z*f;
    vertices[j+6]=dv.getUint8(k+8)/255;
    vertices[j+7]=dv.getUint8(k+9)/255;
    vertices[j+8]=dv.getUint8(k+10)/255;
    vertices[j+9]=slot;
  }
  let last=0;
  for(let i=0;i<ni;i++){
    let v=0,s=0,b;
    do {
      if(s>28) throw Error('Invalid earthmoving index encoding');
      b=dv.getUint8(k++); v|=(b&127)<<s; s+=7;
    } while(b&128);
    last+=(v>>>1)^-(v&1);
    if(last<0||last>=nv)throw Error('Earthworks index out of range');
    indices[i]=last;
  }
  // Preserve sub-grid fillets on the hydraulic line fittings and wear plates.
  if(k<raw.byteLength){
    const count=dv.getUint32(k,true);k+=4;
    if(count>nv||k+count*16!==raw.byteLength)throw Error('Invalid position refinement data');
    for(let i=0;i<count;i++,k+=16){
      const j=dv.getUint32(k,true);
      if(j>=nv)throw Error('Refinement vertex out of range');
      for(let a=0;a<3;a++)vertices[10*j+a]=dv.getFloat32(k+4+a*4,true);
    }
  }
  if(k!==raw.byteLength)throw Error('Unexpected earthmoving payload length');
  return Object.assign(createRigPose7(machine),machine==='excavator'?addHoses34(vertices,indices):{vertices,indices});
}


// Right-handed, Z-up metre poses. Local X is forward. A positive boom angle
// raises X. The C++ chassis roll convention lowers +Y for positive roll.
const plus=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,q)=>[a[0]*q,a[1]*q,a[2]*q];
const mad=(a,b,q)=>[a[0]+b[0]*q,a[1]+b[1]*q,a[2]+b[2]*q];
const len=a=>Math.sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2]);
const unit=a=>mul(a,1/(len(a)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const sin=Math.sin,cos=Math.cos;
const zero=[0,0,0],up=[0,0,1],forward=[1,0,0],side=[0,1,0];
const perimeter=7.2+.9*Math.PI,pitchM=perimeter/50,arc=Math.PI*.45;
function pad(out,t){
 t%=perimeter;
 if(t<0)t+=perimeter;
 if(t<3.6){out[0]=t-1.8;out[1]=0;return}
 t-=3.6;
 if(t<arc){out[0]=1.8+.45*sin(t/.45);out[1]=.45*(1-cos(t/.45));return}
 t-=arc;
 if(t<3.6){out[0]=1.8-t;out[1]=.9-.022*sin(2*Math.PI*t/3.6)**2;return}
 t-=3.6;
 out[0]=-1.8-.45*sin(t/.45);out[1]=.45*(1+cos(t/.45));
}
const wheels=[[-1.8,.45,.45],[1.8,.45,.302],
 ...Array.from({length:8},(_,i)=>[-1.36+2.72*i/7,.245,.115]),[-.62,.672,.078],[.62,.672,.078]];
const restQ=[42,-96,-57].map(x=>x*Math.PI/180);

// Standalone inspection and offline trace playback have no cylinder telemetry.
// The live solver supplies these same pin coordinates directly.
export function armPins7(q=restQ){
 let x=.65,z=1.75,c=1,s=0,t=0;
 const anchors=[[.65,-.38,2.25,.74],[-3.10,1.4,-.64,.33],[-2.48,.47,-.073,.414]];
 const pins=[],links=[];
 for(let i=0;i<3;i++){
  const [u,v,j,k]=anchors[i],ax=x+u*c-v*s,az=z+u*s+v*c;
  const rx=x-.42*c-.02*s,rz=z-.42*s+.02*c;
  t+=q[i];c=cos(t);s=sin(t);
  let bx=x+j*c-k*s,bz=z+j*s+k*c;
  if(i===2){
   links.push(rx,rz,bx,bz);
   const dx=bx-rx,dz=bz-rz,d2=dx*dx+dz*dz,d=Math.sqrt(d2);
   const a=(.52*.52-.50*.50+d2)/(2*d),h=Math.sqrt(Math.max(0,.52*.52-a*a));
   bx=rx+(dx*a-dz*h)/d;bz=rz+(dz*a+dx*h)/d;
  }
  pins.push(ax,az,bx,bz);
  const length=[5.70,2.90,1.35][i];x+=length*c;z+=length*s;
 }
 return {pins,links};
}

export function createRigPose7(machine){
 if(machine!=='excavator'&&machine!=='dozer')throw Error('Unknown machine '+machine);
 const matrices=new Float32Array(16*(rigSlots7+(machine==='excavator'?hoseSlots:0))),dozer=machine==='dozer';
 function basis(i,x,y,z,p){
  const offset=i*16;
  for(let j=0;j<3;j++){
   matrices[offset+j]=x[j];matrices[offset+4+j]=y[j];
   matrices[offset+8+j]=z[j];matrices[offset+12+j]=p[j];
  }
  matrices[offset+15]=1;
 }
 for(let i=0;i<rigSlots7;i++)basis(i,forward,side,up,zero);
 // Wheel and track frames are entirely below the slewing ring. Their
 // double-precision inputs are also used for the bounds and both LiDARs.
 // Write each matrix in place, with no per-link vector allocations.
 const prev=new Float64Array(8).fill(NaN),a0=new Float64Array(2),a1=new Float64Array(2);
 function carriage(X,Y,Z,P,slot,ux,uz,cx,cy,cz,roller){
   const ax=X[0]*ux+Z[0]*uz,ay=X[1]*ux+Z[1]*uz,az=X[2]*ux+Z[2]*uz;
   const dx=ay*Y[2]-az*Y[1],dy=az*Y[0]-ax*Y[2],dz=ax*Y[1]-ay*Y[0];
   const n=16*slot,px=P[0]+cx*X[0]+cy*Y[0]+cz*Z[0],
         py=P[1]+cx*X[1]+cy*Y[1]+cz*Z[1],pz=P[2]+cx*X[2]+cy*Y[2]+cz*Z[2];
   matrices[n]=ax;matrices[n+1]=ay;matrices[n+2]=az;
   matrices[n+4]=Y[0];matrices[n+5]=Y[1];matrices[n+6]=Y[2];
   matrices[n+8]=dx;matrices[n+9]=dy;matrices[n+10]=dz;
   matrices[n+12]=roller?px+ax*(-cx)+dx*(-cz):px;
   matrices[n+13]=roller?py+ay*(-cx)+dy*(-cz):py;
   matrices[n+14]=roller?pz+az*(-cx)+dz*(-cz):pz;
 }
 function update({x=0,y=0,z=0,yaw=0,pitch=0,roll=0,slew=0,leftDistance=0,rightDistance=0,
                   q=restQ,pins,links,bucketKg=0,dynamicSoil38=false,lift=.20,tilt=0}={}){
  const cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch),cr=cos(roll),sr=sin(roll);
  const X=[cy*cp,sy*cp,sp],Y=[cy*sp*sr-sy*cr,sy*sp*sr+cy*cr,-cp*sr],Z=cross(X,Y);
  const P=[x,y,z];
  const tr=(x,y,z)=>[P[0]+x*X[0]+y*Y[0]+z*Z[0],P[1]+x*X[1]+y*Y[1]+z*Z[1],P[2]+x*X[2]+y*Y[2]+z*Z[2]];
  const cs=cos(slew),ss=sin(slew),U=mad(mul(X,cs),Y,ss),V=mad(mul(Y,cs),X,-ss);
  const house=(x,y,z)=>tr(cs*x-ss*y,ss*x+cs*y,z);
  basis(0,X,Y,Z,P);basis(1,U,V,Z,P);
  // Pin axes are rigid, sleeves keep a constant length and only the exposed
  // chrome rod is stretched. Segment geometry stores local +Z along the span.
  function segment(i,a,b,ref,scale=true){
   const d=minus(b,a),dir=unit(d),v=unit(cross(ref,dir));
   basis(i,v,cross(dir,v),scale?d:dir,a);
  }
  function pin(i,p){basis(i,U,mul(Z,-1),V,p)}
  function ram(i,a,b,length){
   const axis=unit(minus(b,a));
   segment(i,a,b,V,false);
   const rodStart=Math.min(length-.02,len(minus(b,a))-.0001);
   segment(i+1,mad(a,axis,rodStart),b,V);
   pin(i+2,a);pin(i+3,b);
  }
  if(dozer){
   const D=house(3.25,0,lift);
   const L=mad(mul(V,cos(tilt)),Z,-sin(tilt)),N=cross(U,L);
   basis(2,U,L,N,D);
   const blade=(x,y,z)=>mad(mad(mad(D,U,x),L,y),N,z);
   for(let i=0;i<2;i++){
    const a=i?1:-1;
    const end=blade(-.27,1.58*a,.43);
    segment(29+i,house(-.70,1.59*a,.58),end,V);pin(31+i,end);
    ram(7+i*4,house(1.35,1.04*a,1.82),blade(-.25,1.04*a,1.12),1.11);
   }
  }else{
   let pivot=house(.65,0,1.75),angle=0;
   for(let i=0;i<3;i++){
    angle+=q[i];
    const A=mad(mul(U,cos(angle)),Z,sin(angle)),B=cross(A,V);
    basis([2,6,4][i],A,V,B,pivot);
    if(i===2){
     // Slot 5 is the legacy baked load. The live solver draws its moving
     // free surface with the terrain. Park the old mesh inside the liner.
     const k=dynamicSoil38?.0001:Math.cbrt(Math.min(1,Math.max(.000000000001,bucketKg/1500)));
     basis(5,mul(A,k),mul(V,k),mul(B,k),mad(mad(pivot,A,.607*(1-k)),B,.693*(1-k)));
    }
    pivot=mad(pivot,A,[5.7,2.9,1.35][i]);
   }
   if(!pins||!links)({pins,links}=armPins7(q));
   for(let i=0;i<4;i++){
    const j=4*Math.max(0,i-1),h=i===0?-.36:i===1?.36:0;
    ram(7+4*i,house(pins[j],h,pins[j+1]),house(pins[j+2],h,pins[j+3]),[1.61,1.61,2.45,1.44][i]);
   }
   const rocker=house(links[0],0,links[1]),coupler=house(links[2],0,links[3]),elbow=house(pins[10],0,pins[11]);
   for(let i=0;i<2;i++){
    const s=i?1:-1;
    segment(23+i,mad(rocker,V,s*.16),mad(elbow,V,s*.16),V);
    segment(25+i,mad(elbow,V,s*.1),mad(coupler,V,s*.1),V);
   }
   pin(27,rocker);pin(28,coupler);
   poseHoses34(matrices,q[1]);
  }
  if(Object.is(x,prev[0])&&Object.is(y,prev[1])&&Object.is(z,prev[2])&&
     Object.is(yaw,prev[3])&&Object.is(pitch,prev[4])&&Object.is(roll,prev[5])&&
     Object.is(leftDistance,prev[6])&&Object.is(rightDistance,prev[7]))return matrices;
  prev[0]=x;prev[1]=y;prev[2]=z;prev[3]=yaw;prev[4]=pitch;prev[5]=roll;prev[6]=leftDistance;prev[7]=rightDistance;
  // Same belt arc, sag, mid-chord sampling and pitch as TrackLoop.cpp.
  for(let h=0;h<2;h++){
   const travel=h?rightDistance:leftDistance,side=h?1.20:-1.20;
   for(let i=0;i<12;i++){
    const w=wheels[i],theta=-travel/w[2];
    carriage(X,Y,Z,P,36+12*h+i,cos(theta),sin(theta),w[0],0,w[1],true)
   }
   for(let i=0;i<50;i++){
    const t=(i+.5)*pitchM-travel;
    pad(a0,t-.45*pitchM);pad(a1,t+.45*pitchM);
    const dx=a1[0]-a0[0],dz=a1[1]-a0[1],n=1/Math.sqrt(dx*dx+dz*dz);
    carriage(X,Y,Z,P,60+50*h+i,n*dx,n*dz,(a0[0]+a1[0])*.5,side,(a0[1]+a1[1])*.5,false)
   }
  }
  return matrices;
 }
 update();
 return {machine,matrices,update};
}
