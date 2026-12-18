// Fixed bunker, conveyor and aggregate skin share the truck draw call.
// Stockpile mass is integrated by the earth grid. The loose grains below
// follow its surface and disappear when the underlying material is cleared.
import {buildReceiving} from './receiving.js';
import {fillYard,bunker} from './stock.js';
import {meshHeightAt} from './terrain.js';
const BELT=14,BARS=33,ROCK=BELT+BARS,DIR=.526,STATION=13,Y=-6.55;
const sub=(a,b)=>a.map((x,i)=>x-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const k=Math.hypot(...a)||1;return a.map(x=>x/k)};
export function receiver(v,i,base){
 let seed=87871;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const wall=buildReceiving(),k0=base+v.length/10;
 for(let j=0;j<wall.vertices.length;j+=10){
    const a=wall.vertices;
    v.push(a[j]+bunker.x,a[j+1]+bunker.y,a[j+2],...a.subarray(j+3,j+9),STATION);
 }
 for(const j of wall.indices)i.push(k0+j);
 const iron=[.248,.282,.274],zinc=[.52,.538,.504],black=[.131,.15,.144],orange=[.84,.465,.118];
 function face(p,c,s=STATION){
   const n=norm(cross(sub(p[1],p[0]),sub(p[2],p[0]))),k=base+v.length/10;
   for(const x of p)v.push(...x,...n,...c,s);
   for(let j=2;j<p.length;j++)i.push(k,k+j-1,k+j)
 }
 function box(x,y,z,a,b,h,c,theta=0,s=STATION){
   const u=Math.cos(theta),w=Math.sin(theta),p=[];
   for(let k=0;k<8;k++){
    const X=k&1?a/2:-a/2,Z=k&4?h/2:-h/2;
    p.push([x+X*u-Z*w,y+(k&2?b:-b)/2,z+X*w+Z*u])
   }
   for(const k of [[0,2,3,1],[4,5,7,6],[1,3,7,5],[0,4,6,2],[2,6,7,3],[0,1,5,4]])face(k.map(k=>p[k]),c,s)
 }
 function beam(x,z,X,Z,y,width,height,c){
   box((x+X)/2,y,(z+Z)/2,Math.hypot(X-x,Z-z),width,height,c,Math.atan2(Z-z,X-x))
 }
 const top=x=>.052+Math.max(0,5.35-x)*DIR;
 const head=1.13,foot=5.35,end=9.4;
 beam(head,top(head)-.07,foot,-.017,Y,2.29,.127,black);
 box((foot+end)/2,Y,.021,end-foot,2.35,.052,black);
 for(let sign of [-1,1]){
   const a=Y+sign*1.185;
   beam(head-.075,top(head)+.06,foot,.092,a,.109,.218,iron);
   beam(head-.075,top(head)+.186,foot,.218,a,.132,.041,orange);
   beam(head,top(head)-.27,4.84,.031,a,.088,.118,zinc);
   box(7.375,a,.036,4.05,.115,.067,iron);
   for(let j=0;j<=9;j++){
     const x=1.23+.4*j;
     box(x,a+sign*.068,top(x)+.04,.065,.044,.19,j%2?orange:zinc,-.48)
   }
   for(const x of [1.34,3.02,4.45]){
     const z=top(x)-.13;
     box(x,a,z/2,.135,.102,z,iron);
     box(x,a,.052,.37,.34,.104,iron);
     box(x,a,.10+z*.24,.15,.119,.17,orange);
     if(x<4)beam(x,.18,x+1.08,top(x+1.08)-.24,a,.064,.062,zinc)
   }
   box(1.15,a+sign*.083,2.18,.42,.16,.305,orange);
   box(1.15,a+sign*.18,2.18,.138,.07,.138,iron);
   for(let j=0;j<6;j++)box(5.56+j*.72,a,.071,.32,.109,.008,orange)
 }
 // Flight bars follow the working surface at the same linear speed as the C++ contact.
 for(let j=0;j<BARS;j++)box(0,0,0,.044,2.21,.029,j%5?iron:zinc,0,BELT+j);
 const grains=[],palette=[[.52,.47,.411],[.38,.359,.344],[.64,.557,.48],[.694,.63,.534],[.37,.264,.205],[.49,.31,.236],[.58,.532,.455]];
 for(let n=0;n<2900;n++){
   const x=(n%3===0?.18:-7.8)+(rand()-.5)*(n%3===0?4.1:7.2),y=(n%3===0?Y:-7.89)+(rand()-.5)*(n%3===0?4.05:6.0);
   const z=fillYard(x,y);if(z<.055)continue;
   const slot=ROCK+grains.length,side=4+(rand()>.62?1:0),a=rand()*6.28;
   const w=.048+Math.pow(rand(),2)*.205,h=w*(.39+rand()*.58),lo=[],hi=[];
   const paint=palette[Math.floor(rand()*palette.length)].map(v=>v*(.85+.23*rand()));
   for(let k=0;k<side;k++){
     const u=a+6.283*k/side+(rand()-.5)*.29,dx=Math.cos(u)*w*(.82+.41*rand()),dy=Math.sin(u)*w*(.56+.33*rand());
     lo.push([dx,dy,-h*(.6+rand()*.42)]);hi.push([dx*(.54+.36*rand()),dy*(.58+.36*rand()),h*(.51+.63*rand())])
   }
   for(let k=0;k<side;k++){
     const f=(k+1)%side;
     face([lo[k],lo[f],hi[f],hi[k]],paint,slot);
     face([hi[k],hi[f],[.04*w,0,h*1.06]],paint,slot)
   }
   grains.push([x,y,z])
 }
 let stamp=-1,prev=null;
 const hyp=Math.hypot(1,DIR),len=(foot-head)*hyp+end-foot;
 function update(m,t){
   const time=t.beltSeconds||0;
   m.set([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],STATION*16);
   for(let j=0;j<BARS;j++){
     const d=(time*1.74+len*j/BARS)%len,flat=d<=end-foot;
     const x=flat?end-d:foot-(d-end+foot)/hyp,u=flat?1:1/hyp,w=flat?0:-DIR/hyp;
     m.set([u,0,w,0,0,1,0,0,-w,0,u,0,x,Y,top(x)+.009,1],(BELT+j)*16)
   }
   const tick=Math.floor(time*5);if(tick===stamp&&t.surface===prev)return ROCK*16;
   stamp=tick;prev=t.surface;
   for(let j=0;j<grains.length;j++){
     const [x,y,z]=grains[j],h=prev?meshHeightAt(prev,x,y):z,k=(ROCK+j)*16;
     m[k]=m[k+5]=m[k+10]=m[k+15]=1;
     m[k+12]=x;m[k+13]=y;m[k+14]=h<.034?-1:h-.011
   }
   return m.length
 }
 return {slots:ROCK+grains.length,update}
}