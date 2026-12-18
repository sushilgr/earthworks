// Pier 15 additional actors. As with the primary tipper, all mesh positions
// are in common rest space. Every palette and joint buffer is owned locally.
import {appendLidarHead16} from './lidar16.js';
import {buildTruck} from './truck.js';
import {buildGrader} from './grader.js';

function enamel(v,end){
 // Select warm ivory and ochre by chroma. Retain source luminance variation,
 // seals, rubber, glass, bare steel, reflectors and the aged steel bed liner.
 for(let j=0;j<end;j+=10){
   const s=v[j+9],r=v[j+6],g=v[j+7],b=v[j+8];
   if(!s&&v[j]>2.34&&v[j+2]>.76&&r>.43&&r>g*1.02&&r<g*1.135&&g>b*1.075&&g<b*1.26){
     const dirt=Math.max(0,Math.min(.45,1.1-v[j+2]));
     v[j+6]=r*(.23+.36*dirt);v[j+7]=g*(.595+.06*dirt);v[j+8]=b*(.705-.1*dirt)
   }else if((s===1||s===2)&&r>g*1.23&&r<g*1.7&&g>b*1.58&&r>.33){
     v[j+6]=Math.min(.93,r*1.028);v[j+7]=g*.711;v[j+8]=b*.84
   }
 }
}
export function createSecondTruckRig(){
 const source=buildTruck(),extra=[],tri=[],first=source.vertices.length/10;
 // Inscribed fleet number 02 on each cab door. The digit strokes follow
 // the door plane between its kick plate and pressed swage.
 const ink=[.89,.865,.77];
 for(const s of [-1,1]){
   const stripe=(a,b,y,h)=>{
     const k=first+extra.length/10;
     for(const [u,v] of [[a,y],[b,y],[b,y+h],[a,y+h]])
       extra.push(3.258-s*u,s*1.041,1.335+v,0,s,0,...ink,0);
     tri.push(k,k+1,k+2,k,k+2,k+3)
   };
   stripe(-.14,-.025,0,.027);stripe(-.14,-.025,.156,.027);
   stripe(-.14,-.112,.027,.129);stripe(-.053,-.025,.027,.129);
   for(const h of [0,.078,.156])stripe(.01,.132,h,.027);
   stripe(.01,.038,.027,.051);stripe(.104,.132,.105,.051)
 }
 // Three telescoping stages. Slot 9 is left free, as it is reserved for
 // the stationary receiving pad on the other truck.
 for(const [id,r,c] of [[10,.15,[.17,.19,.19]],[11,.115,[.57,.59,.57]],[12,.086,[.81,.83,.81]]]){
   for(let k=0;k<16;k++){
     const q=first+extra.length/10;
     for(const [a,d] of [[k,0],[k+1,0],[k+1,1],[k,1]]){
       const x=Math.cos(Math.PI*a/8),y=Math.sin(Math.PI*a/8);
       extra.push(r*x,r*y,d,x,y,0,...c,id)
     }
     tri.push(q,q+1,q+2,q,q+2,q+3)
   }
 }
 appendLidarHead16(extra,tri,first);
 const vertices=new Float32Array(source.vertices.length+extra.length),indices=new Uint32Array(source.indices.length+tri.length);
 vertices.set(source.vertices);enamel(vertices,source.vertices.length);vertices.set(extra,source.vertices.length);
 indices.set(source.indices);indices.set(tri,source.indices.length);
 const m=new Float32Array(13*16);
 m[144]=m[149]=m[154]=m[159]=1;
 function update(t){
   t.pose(m);
   const X=m[12]+.04*m[0]+.66*m[8],Y=m[13]+.04*m[1]+.66*m[9],Z=m[14]+.04*m[2]+.66*m[10];
   const dx=m[28]+1.46*m[16]+1.03*m[24]-X,dy=m[29]+1.46*m[17]+1.03*m[25]-Y,dz=m[30]+1.46*m[18]+1.03*m[26]-Z;
   const len=Math.hypot(dx,dy,dz),u=dx/len,v=dy/len,w=dz/len;
   for(let j=0;j<3;j++){
     const span=1.33,along=j*(len-span)/2,i=(10+j)*16;
     m[i]=m[5]*w-m[6]*v;m[i+1]=m[6]*u-m[4]*w;m[i+2]=m[4]*v-m[5]*u;
     m[i+4]=m[4];m[i+5]=m[5];m[i+6]=m[6];
     m[i+8]=u*span;m[i+9]=v*span;m[i+10]=w*span;
     m[i+12]=X+u*along;m[i+13]=Y+v*along;m[i+14]=Z+w*along;m[i+15]=1
   }
   return m.length
 }
 return {vertices,indices,matrices:m,update}
}

// T(world hub) · Rz(yaw) · Ry(-pitch) · Rx(roll) · T(-rest hub).
// Positive pitch raises the nose and positive roll raises the left side.
function pose(m,j,x,y,z,yaw,pitch,roll,px=0,py=0,pz=0){
 const i=j*16,c=Math.cos(yaw),s=Math.sin(yaw),p=Math.cos(pitch),q=Math.sin(pitch),a=Math.cos(roll),b=Math.sin(roll);
 m[i]=c*p;m[i+1]=s*p;m[i+2]=q;
 m[i+4]=-s*a-c*q*b;m[i+5]=c*a-s*q*b;m[i+6]=p*b;
 m[i+8]=s*b-c*q*a;m[i+9]=-c*b-s*q*a;m[i+10]=p*a;
 m[i+12]=x-m[i]*px-m[i+4]*py-m[i+8]*pz;
 m[i+13]=y-m[i+1]*px-m[i+5]*py-m[i+9]*pz;
 m[i+14]=z-m[i+2]*px-m[i+6]*py-m[i+10]*pz;
 m[i+15]=1
}
const axles=[2.8,-1.6,-2.88];
export function createGraderRig(){
 const {vertices,indices}=buildGrader(),m=new Float32Array(8*16);
 function update(t){
   const {x,y,z=0,yaw=0,pitch=0,roll=0,spin=0,bladeLift=0,bladeYaw=0,steer=0,wheelZ}=t;
   const c=Math.cos(yaw),s=Math.sin(yaw),k=Math.tan(steer)/5.04;
   pose(m,0,x,y,z,yaw,pitch,roll);
   // Hydraulically level the cutting edge independently of cab roll.
   pose(m,1,x,y,z+bladeLift,yaw+bladeYaw,0,t.bladeRoll??0);
   for(let j=0;j<6;j++){
     const a=axles[j>>1],b=j%2?-1:1,turn=j<2?Math.atan2(k*5.04,1-k*b):0;
     const hubZ=wheelZ?.[j]??(z+.58+a*m[2]+b*m[6]);
     pose(m,j+2,x+c*a-s*b,y+s*a+c*b,hubZ,yaw+turn,-spin,0,a,b,.58)
   }
   return m.length
 }
 return {vertices,indices,matrices:m,update}
}
