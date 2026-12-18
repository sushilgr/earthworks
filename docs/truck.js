// Tandem-axle construction dump truck, short conventional nose. Static indexed mesh.
// Truck-local metres: +X nose, +Y driver's left, +Z up, z=0 ground, origin at the bed centre.
// Vertices: position, normal, sRGB 0..1, rig slot. Counter-clockwise triangles.
//   0 chassis and cab         1 bed, pivot x=-2.21 z=1.14      2 tailgate, hinge x=-2.21 z=2.12
//   3/4 front left/right      5/6 middle left/right            7/8 rear left/right (y = +-.98, z = .51)
// Open bed: x +-2.15, y +-1.13, floor 1.20, rails 2.12. The result is built once and shared.
// Phase 22: chamfered, dented rail lips, chamfered headboard cap and grille shell, and paint lost
// to steel and primer on the rails, tailgate, bumper, wings, bonnet nose, cab sills and steps.
let built;
export function buildTruck(){return built??=build()}
export const truckSlots=9;
export const truckPivots=[[0,0,0],[-2.21,0,1.14],[-2.21,0,2.12],[3.84,.98,.51],[3.84,-.98,.51],[-.3,.98,.51],[-.3,-.98,.51],[-1.63,.98,.51],[-1.63,-.98,.51]];

function build(){
  const V=[],I=[],PI=Math.PI,TAU=PI*2,cos=Math.cos,sin=Math.sin,abs=Math.abs;
  const IVORY=0xd8cfb7,IVORY2=0xc9bfa6,OCHRE=0xb9812f,OCHRE2=0xa57029,OCHRE3=0xc58d3a,CHAR=0x2f3233,CHAR2=0x3b3f40,BLACK=0x17191a,STEEL=0x7d8180,BARE=0x8b8378,
    ALLOY=0x9da1a0,CHROME=0xb7bbba,RUBBER=0x242423,GLASS=0x24323a,AMBER=0xd98a24,RED=0xa3211c,WHITE=0xd9d8d0,LENS=0xd3d9d8,RUST=0x7a4e33;
  let slot=0;
  const rgb=c=>[(c>>16)/255,(c>>8&255)/255,(c&255)/255],mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>v<a?a:v>b?b:v;
  const max0=v=>Math.max(0,v);
  const step=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
  const shade=(c,k)=>{const f=v=>clamp(Math.round(v*k),0,255);return f(c>>16)<<16|f(c>>8&255)<<8|f(c&255)};
  const blend=(a,b,t)=>{const p=rgb(a),q=rgb(b);return p.map((v,i)=>Math.round(mix(v,q[i],t)*255)).reduce((s,v)=>s<<8|v,0)};
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]},lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
  // Deterministic value noise on position, so vertices that coincide always match.
  const cell=(x,y,z)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1274126177);h=Math.imul(h^(h>>>13),1103515245);return ((h^(h>>>16))>>>0)/4294967296};
  const noise=(x,y,z)=>{
    const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),s=v=>v*v*(3-2*v),a=s(x-X),b=s(y-Y),c=s(z-Z);let r=0;
    for(let i=0;i<8;i++)r+=cell(X+(i&1),Y+(i>>1&1),Z+(i>>2))*(i&1?a:1-a)*(i&2?b:1-b)*(i&4?c:1-c);return r
  };
  // Road dust settles low on the bodywork; upward faces hold a little more.
  const DUST=rgb(0x8f7b5f);
  let grime=1;
  function put(p,n,c){
    const k=V.length/10,q=noise(p[0]*4.3+9,p[1]*4.1+5,p[2]*5.7+3),d=clamp(grime*(.50*step(1.25,.25,p[2])*(.45+.9*q)+.10*Math.max(0,n[2])*q+.05*q),0,.75),v=.95+.09*q;
    V.push(p[0],p[1],p[2],n[0],n[1],n[2],mix(c[0]*v,DUST[0],d),mix(c[1]*v,DUST[1],d),mix(c[2]*v,DUST[2],d),slot);return k
  }
  const col=c=>typeof c==='number'?rgb(c):c;
  // Flat convex polygon. `out` is a rough outward direction, used only to pick the winding.
  function face(P,c,out){
    let n=[0,0,0];for(let i=2;i<P.length;i++)n=add(n,cross(sub(P[i-1],P[0]),sub(P[i],P[0])));
    if(out&&dot(n,out)<0){P=[...P].reverse();n=mul(n,-1)}
    n=unit(n);c=Array.isArray(c)&&Array.isArray(c[0])?c:col(c);const b=V.length/10;
    P.forEach((p,i)=>put(p,n,Array.isArray(c[0])?c[i]:c));
    for(let i=2;i<P.length;i++)if(Math.hypot(...cross(sub(P[i-1],P[0]),sub(P[i],P[0])))>1e-9)I.push(b,b+i-1,b+i)
  }
  // Smooth grid rows[k][i]; colour may be fn(k,i). keep(k,i) drops cells.
  function sheet(rows,c,out,keep){
    const m=rows.length,n=rows[0].length,b=V.length/10,f=typeof c==='function'?c:()=>c;
    for(let k=0;k<m;k++)for(let i=0;i<n;i++){
      let q=cross(sub(rows[k][Math.min(n-1,i+1)],rows[k][Math.max(0,i-1)]),sub(rows[Math.min(m-1,k+1)][i],rows[Math.max(0,k-1)][i]));
      const o=out(rows[k][i]);if(dot(q,o)<0)q=mul(q,-1);put(rows[k][i],unit(Math.hypot(...q)<1e-10?o:q),col(f(k,i)))
    }
    for(let k=0;k+1<m;k++)for(let i=0;i+1<n;i++){
      if(keep&&!keep(k,i))continue;
      for(const T of [[[k,i],[k,i+1],[k+1,i+1]],[[k,i],[k+1,i+1],[k+1,i]]]){
        const [p,q,r]=T.map(([a,j])=>rows[a][j]),w=cross(sub(q,p),sub(r,p));if(Math.hypot(...w)<1e-8)continue;
        const id=T.map(([a,j])=>b+a*n+j),u=id.reduce((s,j)=>add(s,[V[j*10+3],V[j*10+4],V[j*10+5]]),[0,0,0]);
        if(dot(w,u)>=0)I.push(id[0],id[1],id[2]);else I.push(id[0],id[2],id[1])
      }
    }
  }
  // Extruded convex outline along axis 0, 1 or 2 from a to b, with chamfered rims.
  const place=(axis,u,v,w)=>axis===0?[w,u,v]:axis===1?[u,w,v]:[u,v,w];
  function prism(poly,axis,a,b,c,bevel=0,skip=''){
    const n=poly.length,cx=poly.reduce((s,p)=>s+p[0],0)/n,cy=poly.reduce((s,p)=>s+p[1],0)/n,mid=place(axis,cx,cy,(a+b)/2);
    const inner=bevel?poly.map((p,i)=>{                          // true inset by `bevel`
      const A=poly[(i+n-1)%n],B=poly[(i+1)%n],e=[p[0]-A[0],p[1]-A[1]],f=[B[0]-p[0],B[1]-p[1]],l=Math.hypot(...e),m=Math.hypot(...f);
      let N=[-e[1]/l,e[0]/l],M=[-f[1]/m,f[0]/m];if(N[0]*(cx-p[0])+N[1]*(cy-p[1])<0){N=[-N[0],-N[1]]}if(M[0]*(cx-p[0])+M[1]*(cy-p[1])<0){M=[-M[0],-M[1]]}
      const k=bevel/(1+N[0]*M[0]+N[1]*M[1]);return [p[0]+(N[0]+M[0])*k,p[1]+(N[1]+M[1])*k]
    }):poly;
    const at=(P,w)=>P.map(([u,v])=>place(axis,u,v,w)),emit=Q=>{const g=mul(Q.reduce(add),1/Q.length);face(Q,c,sub(g,mid))};
    const lo=at(poly,a+bevel),hi=at(poly,b-bevel),L=at(inner,a),H=at(inner,b);
    if(!skip.includes('a'))emit(L);if(!skip.includes('b'))emit(H);
    for(let i=0;i<n;i++){const j=(i+1)%n;emit([lo[i],lo[j],hi[j],hi[i]]);if(bevel){if(!skip.includes('a'))emit([L[i],L[j],lo[j],lo[i]]);if(!skip.includes('b'))emit([H[i],H[j],hi[j],hi[i]])}}
  }
  const box=(x0,x1,y0,y1,z0,z1,c,bevel=0,skip='')=>prism(bevel>.013?[[y0+bevel,z0],[y1-bevel,z0],[y1,z0+bevel],[y1,z1-bevel],[y1-bevel,z1],[y0+bevel,z1],[y0,z1-bevel],[y0,z0+bevel]]:[[y0,z0],[y1,z0],[y1,z1],[y0,z1]],0,x0,x1,c,bevel>.009?bevel:0,skip);
  function basis(d){const a=unit(d),u=unit(cross(abs(a[2])>.9?[1,0,0]:[0,0,1],a));return [u,cross(a,u),a]}
  function cyl(a,b,r,c,n=12,R=r,cap=3){
    const [u,v,d]=basis(sub(b,a)),q=V.length/10,l=Math.hypot(...sub(b,a)),t=(r-R)/l,C=col(c);
    for(let i=0;i<=n;i++){const h=TAU*i/n,e=add(mul(u,cos(h)),mul(v,sin(h))),m=unit(add(e,mul(d,t)));put(add(a,mul(e,r)),m,C);put(add(b,mul(e,R)),m,C)}
    for(let i=0;i<n;i++){const k=q+i*2;I.push(k,k+2,k+3,k,k+3,k+1)}
    const ring=(o,s)=>Array.from({length:n},(_,i)=>add(o,add(mul(u,s*cos(TAU*i/n)),mul(v,s*sin(TAU*i/n)))));
    if(cap&1&&r>.001)face(ring(a,r),c,mul(d,-1));if(cap&2&&R>.001)face(ring(b,R),c,d)
  }
  // Bent round bar with parallel-transported section.
  function tube(path,r,c,n=6){
    const m=path.length,q=V.length/10,C=col(c);let u=null;
    path.forEach((p,k)=>{
      const d=unit(sub(path[Math.min(m-1,k+1)],path[Math.max(0,k-1)]));u=u?unit(sub(u,mul(d,dot(u,d)))):basis(d)[0];const v=cross(d,u);
      for(let i=0;i<=n;i++){const h=TAU*i/n,e=add(mul(u,cos(h)),mul(v,sin(h)));put(add(p,mul(e,Array.isArray(r)?r[k]:r)),e,C)}
    });
    for(let k=0;k+1<m;k++)for(let i=0;i<n;i++){const a=q+k*(n+1)+i,b=a+n+1;I.push(a,a+1,b+1,a,b+1,b)}
  }
  // ---- worn paint. Steel is cool and primer is red oxide, so neither is mistaken for ivory or ochre.
  const PRIMER=rgb(0x6d4a3d),IRON=rgb(0x767c81),tint=(c,k)=>c.map(v=>clamp(v*k,0,1));
  const smear=(p,f)=>noise(p[0]*f+31,p[1]*f+17,p[2]*f+5);
  function patch(P,N,c){                                           // flat overlay with supplied normals
    let w=[0,0,0];for(let i=2;i<P.length;i++)w=add(w,cross(sub(P[i-1],P[0]),sub(P[i],P[0])));
    if(Math.hypot(...w)<1.2e-6)return;if(dot(w,N[0])<0){P=[...P].reverse();N=[...N].reverse()}
    const b=V.length/10;P.forEach((p,i)=>put(p,N[i],tint(c,.86+.30*smear(p,23))));
    for(let i=2;i<P.length;i++){const z=cross(sub(P[i-1],P[0]),sub(P[i],P[0]));if(Math.hypot(...z)>1e-7&&dot(z,N[0])>0)I.push(b,b+i-1,b+i)}
  }
  // Flakes on the triangles emitted since `from`. weight(p,n) is 0..1 and density is per square metre.
  // Outlines stop at the triangle edge, so every flake lies on the real surface.
  function flakes(from,density,size,weight,seed=0){
    const end=I.length;
    for(let t=from;t<end;t+=3){
      const id=[I[t],I[t+1],I[t+2]],T=id.map(i=>V.slice(i*10,i*10+3)),M=id.map(i=>V.slice(i*10+3,i*10+6)),w=cross(sub(T[1],T[0]),sub(T[2],T[0])),area=Math.hypot(...w)/2;if(area<2e-4)continue;
      const n=unit(w),mid=mul(add(add(T[0],T[1]),T[2]),1/3),K=q=>Math.round(q*900),h=k=>cell(K(mid[0])+k*7,K(mid[1])+k*13,K(mid[2])+seed+k),count=Math.min(5,Math.floor(area*density*weight(mid,n)+h(1)));
      const E=[0,1,2].map(i=>{const a=T[i],e=unit(sub(T[(i+1)%3],a));return [a,cross(n,e)]}),u=unit(sub(T[1],T[0])),v=cross(n,u);
      for(let j=0;j<count;j++){
        let a=h(10+j*9),b=h(11+j*9);if(a+b>1){a=1-a;b=1-b}a=.06+a*.82;b=.06+b*.82;if(a+b>.94)continue;
        const c=add(T[0],add(mul(sub(T[1],T[0]),a),mul(sub(T[2],T[0]),b)));if(h(12+j*9)>weight(c,n)*1.6)continue;
        const R=size*(.40+1.1*h(13+j*9)**2),m=R>size*.75?7:5,spin=h(14+j*9)*TAU,lean=.55+.45*h(15+j*9);
        const ring=(k,lift)=>Array.from({length:m},(_,i)=>{const q=spin+TAU*i/m,d=add(mul(u,cos(q)),mul(v,sin(q)*lean));let l=R*k*(.62+.62*cell(K(c[0])+i,K(c[1])-i,K(c[2])+m));for(const [o,e] of E){const z=dot(d,e);if(z<0)l=Math.min(l,dot(sub(c,o),e)/-z*.97)}return add(add(c,mul(d,l)),mul(n,lift))});
        const normal=P=>P.map(()=>unit(add(add(mul(M[0],1-a-b),mul(M[1],a)),mul(M[2],b))));
        if(R>size*.55){const P=ring(1,.0011);patch(P,normal(P),PRIMER)}
        const Q=ring(R>size*.55?.66:.8,.0019);patch(Q,normal(Q),h(16+j*9)>.72?rgb(RUST):IRON)
      }
    }
  }
  // Paint rubbed off a straight edge. at(t) gives the section crossing it: a point on one face, the
  // chamfer points, a point on the other face. Bare metal sits inside a wider ragged primer line.
  function rub(at,n,out,amount,seed=0){
    for(const [grow,lift,c] of [[.011,.0010,PRIMER],[0,.0018,IRON]]){
      let last=null;
      for(let k=0;k<=n;k++){
        const S=at(k/n),L=[0];for(let i=1;i<S.length;i++)L.push(L[i-1]+Math.hypot(...sub(S[i],S[i-1])));
        const m=S.length-1,N=[];for(let i=0;i<m;i++){let e=unit(sub(S[i+1],S[i])),z=unit(sub(at(Math.min(1,k/n+.002))[i],at(Math.max(0,k/n-.002))[i])),w=unit(cross(e,z));N.push(dot(w,out)<0?mul(w,-1):w)}
        const p=S[1],q=smear(p,2.3)*.45+smear(p,13)*.55,j=i=>cell(k*3+i,seed,7);
        const wide=k&&k<n?amount*step(.47,.70,q)*(.30+1.1*j(1))+(q>.49?grow*(.35+.9*j(2)):0):0,on=wide>.0015;
        const lo=Math.max(.002,L[1]-wide*(.1+1.2*j(3))),hi=Math.min(L[m]-.002,L[m-1]+wide*(.1+1.2*j(4)));
        const spot=d=>{let f=0;while(f<m-1&&L[f+1]<=d+1e-9)f++;const g=clamp((d-L[f])/(L[f+1]-L[f]),0,1),e=N[f],h=g<1e-6&&f?unit(add(N[f-1],e)):e;return [add(add(S[f],mul(sub(S[f+1],S[f]),g)),mul(h,lift/Math.max(.6,dot(h,e)))),h]};
        // A patch closes to a point part-way across the chamfer instead of stopping square.
        const row=on?[lo,...L.slice(1,-1),hi].map(spot):null,tip=on?null:spot(mix(L[1],L[m-1],.15+.7*j(5)));
        if(last&&(on||last.on))for(let i=0;i<m;i++){
          const A=last.on?last.row:null,B=row;
          if(A&&B)patch([A[i][0],A[i+1][0],B[i+1][0],B[i][0]],[A[i][1],A[i+1][1],B[i+1][1],B[i][1]],c);
          else{const E=A||B,t=A?tip:last.tip;patch([E[i][0],E[i+1][0],t[0]],[E[i][1],E[i+1][1],t[1]],c)}
        }
        last={row,on,tip}
      }
    }
  }
  const bolt=(p,d,r=.013,c=STEEL)=>cyl(p,add(p,mul(d,.012)),r,c,5,r*.9,2);
  const both=fn=>{for(const s of [1,-1])fn(s)};

  // ------------------------------------------------------------------ wheels
  function tyre(X,cy,s,mid,W,c,segs,lugs,plain=false){
    const P=(r,a,y)=>[X+r*cos(a),cy+s*(mid+y),.51+r*sin(a)],h=W/2;
    const prof=[[.292,h-.030],[.318,h-.008],[.365,h],[.425,h-.002],[.468,h-.016],[.484,h-.040],[.484,-h+.040],[.468,-h+.016],[.425,-h+.002],[.365,-h],[.318,-h+.008],[.292,-h+.030]].filter((_,i)=>i!==1&&i!==10&&!(plain&&(i===3||i===8)));
    const tone=plain?[1,1.1,1,.62,.62,1,1.1,1]:[1.05,1.18,1.25,1.0,.62,.62,1,1.2,1.1,1];
    sheet(prof.map(([r,y])=>Array.from({length:segs+1},(_,i)=>P(r,TAU*i/segs,y))),k=>shade(c,tone[k]),p=>{
      const dx=p[0]-X,dz=p[2]-.51,r=Math.hypot(dx,dz),y=(p[1]-cy)*s-mid,e=step(.44,.49,r)*(1-step(h-.06,h,abs(y))*.6);return [dx/r*(.1+e),s*Math.sign(y)*(1.05-e),dz/r*(.1+e)]});
    // Block tread: staggered, slightly angled shoulder lugs reach the full radius.
    const n=lugs,g=TAU/n*.36,top=shade(c,1.32),side=shade(c,.86);
    for(let k=0;k<n;k++)for(const q of [1,-1]){
      const a=TAU*(k+(q>0?0:.5))/n,i=.008*q,o=(h-.012)*q,t=.055,m=(r,y,e)=>P(r,a+e+(abs(y)>.05?t:0),y);
      const B=[m(.478,i,-g),m(.478,o,-g),m(.478,o,g),m(.478,i,g)],T=[m(.51,i,-g*.88),m(.505,o*.965,-g*.84),m(.505,o*.965,g*.84),m(.51,i,g*.88)];
      const mids=P(.45,a+t/2,(i+o)/2);face(T,top,sub(P(.6,a+t/2,(i+o)/2),mids));
      for(let j=0;j<3;j++){const e=j+1,Q=[B[j],B[e],T[e],T[j]];face(Q,side,sub(mul(Q.reduce(add),.25),P(.494,a+t/2,(i+o)/2)))}
    }
  }
  function lathe(X,cy,s,prof,c,n){                                // bands [r,y], hard between bands
    for(let k=0;k+1<prof.length;k++){
      const [r,y]=prof[k],[R,Y]=prof[k+1],l=Math.hypot(R-r,Y-y),nr=(Y-y)/l,ny=-(R-r)/l,f=prof[k][2]||1;   // prof runs inward and outboard
      const q=V.length/10,C=rgb(shade(c,f)),sg=f<0?-1:1;
      for(let i=0;i<=n;i++){const a=TAU*i/n,N=[nr*cos(a),s*ny,nr*sin(a)];for(const [e,w] of [[r,y],[R,Y]])put([X+e*cos(a),cy+s*w,.51+e*sin(a)],N,C)}
      for(let i=0;i<n;i++){
        const a=q+i*2,p=j=>V.slice(j*10,j*10+3),N=V.slice(a*10+3,a*10+6),w=cross(sub(p(a+2),p(a)),sub(p(a+3),p(a))),pos=dot(w,N)>0;
        if(R>1e-6){if(pos)I.push(a,a+2,a+3,a,a+3,a+1);else I.push(a,a+3,a+2,a,a+1,a+3)}else if(dot(cross(sub(p(a+2),p(a)),sub(p(a+1),p(a))),N)>0)I.push(a,a+2,a+1);else I.push(a,a+1,a+2)
      }
    }
  }
  function wheel(id,X,s,dual){
    slot=id;grime=1.25;const cy=s*.98,rim=dual?0xbeb7a4:0xc6bfab;
    const hole=(r,a,y,q,c)=>face(Array.from({length:8},(_,i)=>{const t=TAU*i/8;return [X+r*cos(a)+q*cos(t),cy+s*y,.51+r*sin(a)+q*sin(t)]}),c,[0,s,0]);
    const nut=(r,a,y,q,h,c)=>{const p=[X+r*cos(a),cy+s*y,.51+r*sin(a)];cyl(p,add(p,[0,s*h,0]),q,c,6,q*.82,2)};
    if(dual){
      tyre(X,cy,s,.13,.23,RUBBER,28,24);tyre(X,cy,s,-.13,.23,shade(RUBBER,.9),18,16,true);
      // Deep outer dish with the drive hub standing in the middle.
      lathe(X,cy,s,[[.300,.208],[.302,.232],[.284,.236],[.274,.222],[.266,.150],[.240,.085],[.150,.076,1.08]],rim,24);
      lathe(X,cy,s,[[.150,.076],[.146,.100],[.098,.106],[.092,.185],[.076,.200],[0,.202]],shade(STEEL,.92),14);
      for(let k=0;k<10;k++){nut(.125,TAU*k/10,.100,.014,.030,0x77736a);if(k%2)hole(.205,TAU*k/10,.0835,.026,0x0f1011)}
      for(let k=0;k<6;k++)nut(.060,TAU*k/6,.199,.009,.010,STEEL);
      lathe(X,cy,-s,[[.285,.235],[.270,.215],[.262,.12],[.205,.10],[0,.10]],CHAR,14)       // brake drum side
    }else{
      tyre(X,cy,s,0,.30,RUBBER,32,26);
      lathe(X,cy,s,[[.300,.118],[.303,.142],[.285,.146],[.275,.132],[.268,.075],[.235,.040],[.175,.060,1.06],[.150,.092,1.1]],rim,28);
      lathe(X,cy,s,[[.150,.092],[.088,.096],[.082,.150],[.066,.165],[0,.167]],ALLOY,18);
      for(let k=0;k<10;k++){nut(.119,TAU*k/10,.093,.014,.032,0x77736a);if(k%2)hole(.215,TAU*k/10,.0500,.024,0x0f1011)}
      lathe(X,cy,-s,[[.290,.148],[.272,.130],[.266,.06],[.20,.05],[.19,.11],[0,.11]],CHAR,16)
    }
    grime=1
  }

  // ------------------------------------------------------------------ chassis
  function chassis(){
    slot=0;
    both(s=>{                                                     // C-section rails, bolted splice plates
      const y=s*.40;box(-2.16,5.06,Math.min(y,y+s*.022),Math.max(y,y+s*.022),.74,.975,CHAR);
      for(const z of [.74,.957])box(-2.16,5.06,Math.min(y-s*.075,y),Math.max(y-s*.075,y),z,z+.018,shade(CHAR,.9));
      for(const [a,b] of [[-1.38,-.55],[2.30,2.72],[3.30,3.52]]){box(a,b,Math.min(y+s*.022,y+s*.036),Math.max(y+s*.022,y+s*.036),.77,.945,CHAR2);for(let x=a+.06;x<b;x+=.14)for(const z of [.81,.905])bolt([x,y+s*.036,z],[0,s,0])}
    });
    for(const x of [-2.1,-.97,.45,1.35,2.3,3.2,4.95])box(x-.05,x+.05,-.39,.39,.77,.94,shade(CHAR,.86));
    // Rear tandem: tube axles, banjo casings, spring packs, walking beams, torque rods.
    for(const X of [-.3,-1.63]){
      cyl([X,-.70,.51],[X,.70,.51],.078,CHAR2,12,.078,0);
      const N=14,ring=(y,r)=>Array.from({length:N+1},(_,i)=>[X+r*cos(TAU*i/N),y,.51+r*sin(TAU*i/N)]);
      sheet([ring(-.24,.08),ring(-.15,.17),ring(-.05,.205),ring(.05,.205),ring(.15,.17),ring(.24,.08)],CHAR2,p=>[p[0]-X,p[1]*.9,p[2]-.51]);
      cyl([X+.10,0,.56],[X+.36,0,.63],.095,CHAR2,12,.055);
      both(s=>{cyl([X-.16,s*.60,.60],[X-.16,s*.60,.76],.072,shade(CHAR2,1.15),12);cyl([X-.16,s*.60,.665],[X-.16,s*.60,.695],.083,STEEL,12)});
      beam([X+.02,0,.70],[X+(X>-1?-.45:.45),0,.90],.045,.05,CHAR2)
    }
    both(s=>{
      const y=s*.555;
      for(let k=0;k<6;k++){                                       // leaves shorten toward the saddle
        const L=.70-k*.095,z=(x)=>.685+.040*k*0+.030*k+.085*(x/.70)**2*-1;
        const top=[],n=4;for(let i=0;i<=n;i++){const x=-L+2*L*i/n;top.push([x,z(x)])}
        for(let i=0;i<n;i++){const [a,p]=top[i],[b,q]=top[i+1],X=-.965,c=k%2?shade(CHAR2,1.18):CHAR2,w=.042;
          face([[X+a,y-w,p+.024],[X+b,y-w,q+.024],[X+b,y+w,q+.024],[X+a,y+w,p+.024]],c,[0,0,1]);face([[X+a,y-w,p],[X+b,y-w,q],[X+b,y+w,q],[X+a,y+w,p]],shade(c,.7),[0,0,-1]);
          for(const t of [-1,1])face([[X+a,y+t*w,p],[X+b,y+t*w,q],[X+b,y+t*w,q+.024],[X+a,y+t*w,p+.024]],c,[0,t,0])}
        for(const e of [0,n])face([[-.965+top[e][0],y-.042,top[e][1]],[-.965+top[e][0],y+.042,top[e][1]],[-.965+top[e][0],y+.042,top[e][1]+.024],[-.965+top[e][0],y-.042,top[e][1]+.024]],STEEL,[e?1:-1,0,0])
      }
      for(const x of [-1.04,-.89])box(x-.012,x+.012,y-.055,y+.055,.50,.90,STEEL);
      prism([[-1.12,.40],[-.81,.40],[-.86,.66],[-1.07,.66]],1,y-.05,y+.05,CHAR2,.012);
      prism([[-1.70,.375],[-.23,.375],[-.23,.435],[-.80,.475],[-1.13,.475],[-1.70,.435]],1,y-.035,y+.035,CHAR,.01);
      for(const X of [-.3,-1.63])prism([[X-.09,.375],[X+.09,.375],[X+.07,.58],[X-.07,.58]],1,y-.045,y+.045,CHAR2,.01);
      cyl([-.965,y-.08,.46],[-.965,y+.09,.46],.062,STEEL,12)
    });
    cyl([.06,0,.63],[2.35,0,.80],.045,STEEL,12);cyl([-1.28,0,.62],[-.46,0,.60],.042,STEEL,10);
    for(const x of [.12,1.10,2.28])box(x-.04,x+.04,-.07,.07,.60+x*.074,.72+x*.074,CHAR2);
    // Front axle: dropped beam, leaf packs, shock absorbers, steering links.
    prism([[-.72,.46],[-.50,.38],[.50,.38],[.72,.46],[.72,.56],[.50,.47],[-.50,.47],[-.72,.56]].slice(0,4).concat([[.72,.55],[-.72,.55]]),0,3.79,3.89,CHAR2,.012);
    both(s=>{
      const y=s*.47;for(let k=0;k<4;k++){const L=.62-k*.12;for(let i=0;i<4;i++){const a=-L+L*i/2,b=a+L/2,f=x=>.60+.026*(3-k)-.07*(1-(x/.62)**2)*.6+.045;prismLeaf(3.84+a,3.84+b,f(a),f(b),y,.036,k%2?CHAR2:shade(CHAR2,1.2))}}
      for(const x of [3.24,4.44])prism([[x-.05,.66],[x+.05,.66],[x+.07,.80],[x-.07,.80]],1,y-.05,y+.05,CHAR2,.01);
      cyl([4.02,s*.60,.50],[4.10,s*.52,.92],.032,shade(CHAR2,1.3),10);cyl([4.02,s*.60,.50],[4.06,s*.56,.71],.040,STEEL,10);
      box(3.74,3.94,s>0?.68:-.80,s>0?.80:-.68,.42,.62,CHAR2,.02)
    });
    cyl([3.66,-.70,.44],[3.66,.70,.44],.020,STEEL,8);beam([3.66,.66,.44],[3.82,.74,.47],.04,.05,CHAR2);
    // Engine sump and gearbox are visible from low cameras.
    box(3.55,4.75,-.27,.27,.62,1.0,shade(CHAR2,.9),.04);box(2.55,3.55,-.22,.22,.62,1.0,CHAR2,.05);
    // Left: twin-strapped alloy fuel tank. Right: battery box, air reservoirs, hydraulic oil.
    tank(1.02,2.18,.82,.70,.245,ALLOY);
    cyl([1.92,.82,.93],[1.92,.82,.98],.045,CHAR,10);
    box(1.50,2.18,-1.10,-.50,.50,.95,CHAR2,.022);
    for(const x of [1.60,1.84,2.08])box(x-.02,x+.02,-1.112,-1.10,.53,.92,shade(CHAR2,1.25));
    for(let k=0;k<4;k++)box(1.64,2.04,-1.109,-1.10,.60+k*.065,.62+k*.065,BLACK);
    for(const z of [.80,.585])cylCap([.42,-.78,z],[1.34,-.78,z],.092,shade(CHAR2,1.2));
    for(const x of [.62,1.14])box(x-.015,x+.015,-.885,-.40,.49,.90,STEEL);
    box(.46,.90,.48,1.02,.52,.95,0x3c4a50,.03);cyl([.68,.80,.95],[.68,.80,.985],.04,0x2f5f86,10);cyl([.68,1.02,.72],[.68,1.026,.72],.035,LENS,10);
    // Air lines and wiring along the rails.
    both(s=>{tube([[-1.9,s*.375,1.0],[-.9,s*.36,.99],[.4,s*.375,1.0],[1.5,s*.36,.985],[2.5,s*.37,1.0]],.011,BLACK,5);tube([[-1.80,s*.60,.74],[-1.84,s*.50,.88],[-1.7,s*.43,.94]],.010,0x7c2d25,5);tube([[-.46,s*.60,.74],[-.52,s*.50,.88],[-.40,s*.43,.94]],.010,0x7c2d25,5)});
    // Hinge carriers, rear light beam, mudflaps.
    both(s=>prism([[-2.275,1.05],[-2.10,1.04],[-1.96,.95],[-1.96,.76],[-2.18,.76],[-2.27,.98]],1,s*.50-.03,s*.50+.03,CHAR2,.008));
    cyl([-2.21,-.56,1.14],[-2.21,.56,1.14],.034,STEEL,12);both(s=>prism([[-2.275,1.04],[-2.145,1.04],[-2.15,1.17],[-2.18,1.20],[-2.24,1.20],[-2.27,1.17]],1,s*.50-.028,s*.50+.028,CHAR2,.006));
    box(-2.285,-2.205,-1.16,1.16,.72,.875,CHAR,.014);
    both(s=>{
      box(-2.302,-2.285,s>0?.46:-1.12,s>0?1.12:-.46,.735,.862,BLACK);
      for(const [y,c] of [[1.04,RED],[.86,RED],[.70,AMBER],[.555,WHITE]]){cyl([-2.302,s*y,.80],[-2.312,s*y,.80],.052,STEEL,11);cyl([-2.312,s*y,.80],[-2.322,s*y,.80],.043,c,11,.034,2)}
      box(-2.215,-2.195,s>0?.74:-1.22,s>0?1.22:-.74,.16,.72,BLACK);box(-2.225,-2.215,s>0?.74:-1.22,s>0?1.22:-.74,.16,.22,STEEL);
      box(.285,.305,s>0?.74:-1.22,s>0?1.22:-.74,.22,.98,BLACK);beam([.295,s*.42,.96],[.295,s*1.2,.96],.03,.03,STEEL)
    });
    box(-2.296,-2.285,-.17,.17,.74,.84,0xc5bfa9);cyl([-2.30,-.30,.79],[-2.32,-.30,.79],.025,WHITE,8);cyl([-2.30,.30,.79],[-2.32,.30,.79],.025,WHITE,8);
    prism([[-.10,.60],[.10,.60],[.10,.72],[-.10,.72]],0,-2.34,-2.2,CHAR2,.012)                   // tow pintle
  }
  function prismLeaf(a,b,p,q,y,w,c){
    const t=.021;face([[a,y-w,p+t],[b,y-w,q+t],[b,y+w,q+t],[a,y+w,p+t]],c,[0,0,1]);face([[a,y-w,p],[b,y-w,q],[b,y+w,q],[a,y+w,p]],c,[0,0,-1]);
    for(const s of [-1,1])face([[a,y+s*w,p],[b,y+s*w,q],[b,y+s*w,q+t],[a,y+s*w,p+t]],c,[0,s,0])
  }
  function beam(a,b,w,h,c){
    const [u,v]=basis(sub(b,a)),q=(p,i,j)=>add(p,add(mul(u,i*w/2),mul(v,j*h/2))),m=mul(add(a,b),.5),S=[[-1,-1],[1,-1],[1,1],[-1,1]],A=S.map(([i,j])=>q(a,i,j)),B=S.map(([i,j])=>q(b,i,j));
    const f=P=>face(P,c,sub(mul(P.reduce(add),1/P.length),m));f(A);f(B);for(let i=0;i<4;i++)f([A[i],A[(i+1)%4],B[(i+1)%4],B[i]])
  }
  function cylCap(a,b,r,c){                                        // reservoir with domed ends
    const d=unit(sub(b,a));cyl(a,b,r,c,14,r,0);for(const [p,e] of [[a,-1],[b,1]])cyl(p,add(p,mul(d,e*.035)),r,c,14,r*.62,2)
  }
  function tank(x0,x1,y,z,r,c){
    const n=20,prof=[[x0+.03,0],[x0,r*.55],[x0,r*.93],[x0+.018,r],[x0+.35,r],[(x0+x1)/2,r],[x1-.35,r],[x1-.018,r],[x1,r*.93],[x1,r*.55],[x1-.03,0]].map(([x,q])=>Array.from({length:n+1},(_,i)=>[x,y+q*cos(TAU*i/n),z+q*sin(TAU*i/n)]));
    sheet(prof.slice(2,9),c,p=>[0,p[1]-y,p[2]-z]);for(const [k,o] of [[2,-1],[8,1]])face(prof[k].slice(0,-1),shade(c,.9),[o,0,0]);
    for(const x of [x0+.22,x1-.22]){const ring=(X,q)=>Array.from({length:n+1},(_,i)=>[X,y+q*cos(TAU*i/n),z+q*sin(TAU*i/n)]);sheet([ring(x-.03,r+.008),ring(x+.03,r+.008)],CHAR2,p=>[0,p[1]-y,p[2]-z]);beam([x,y-r*.8,z+.12],[x,.42,z+.16],.05,.10,CHAR2)}
  }

  // ------------------------------------------------------------------ cab
  // Horizontal section: rounded box, bowed at the windscreen. Index layout is fixed, so
  // pillars, glass and body can be taken from the same loop.
  const SIDE=[0,.085,.42,.70,1],ARC=4,REAR=[0,.16,.5,.84,1],FRONT=[0,.16,.5,.84,1];
  const cabW=z=>z<1.82?1.035:mix(1.035,.925,(z-1.82)/.78),cabF=z=>z<1.82?3.86:mix(3.86,3.43,(z-1.82)/.78),cabR=z=>z<1.82?2.58:mix(2.58,2.61,(z-1.82)/.78);
  function loop(z,inset=0){
    const w=cabW(z)-inset,f=cabF(z)-inset,b=cabR(z)+inset,r=.13-inset*.6,q=.075,P=[];
    for(const t of SIDE)P.push([mix(f-r,b+q,t),w,z]);
    for(let i=1;i<ARC;i++){const a=PI/2+PI/2*i/ARC;P.push([b+q+q*cos(a),w-q+q*sin(a),z])}
    for(const t of REAR)P.push([b,mix(w-q,-w+q,t),z]);
    for(let i=1;i<ARC;i++){const a=PI+PI/2*i/ARC;P.push([b+q+q*cos(a),-w+q+q*sin(a),z])}
    for(const t of [...SIDE].reverse())P.push([mix(f-r,b+q,t),-w,z]);
    const bow=y=>.055*(1-(y/(w-r))**2);
    for(let i=1;i<ARC;i++){const a=-PI/2+PI/2*i/ARC;P.push([f-r+r*cos(a),-w+r+r*sin(a),z])}
    for(const t of FRONT){const y=mix(-w+r,w-r,t);P.push([f+bow(y),y,z])}
    for(let i=1;i<ARC;i++){const a=PI/2*i/ARC;P.push([f-r+r*cos(a),w-r+r*sin(a),z])}
    P.push(P[0]);return P
  }
  // Segment index ranges along the loop: left side 0-3, rear arc 4-7, rear 8-11, arc 12-15, right 16-19, arc 20-23, front 24-27, arc 28-31.
  const PILLAR=new Set([0,3,4,5,6,7,8,11,12,13,14,15,16,19,20,21,22,23,28,29,30,31]);
  function cab(){
    slot=0;
    const radial=p=>[p[0]-3.2,p[1]*1.2,0];
    let mark=I.length;
    sheet([1.07,1.085,1.16,1.30,1.50,1.70,1.80,1.83].map((z,k)=>loop(z,[.03,0,0,0,0,0,.004,.02][k])),k=>k<2?shade(IVORY,.82):IVORY,radial);
    flakes(mark,16,.016,p=>step(1.38,1.09,p[2])*(.35+.65*step(.45,.62,smear(p,3.1))),3);
    face(loop(1.07,.03).slice(0,-1),CHAR,[0,0,-1]);
    sheet([1.83,2.08,2.34,2.59].map(z=>loop(z,.034)),k=>shade(GLASS,[.80,.95,1.12,1.30][k]),radial,(k,i)=>!PILLAR.has(i));
    for(const [a,b,c] of [[1.80,1.845,BLACK],[2.565,2.60,BLACK]])sheet([loop(a,.016),loop(b,.016)],c,radial,(k,i)=>!PILLAR.has(i));   // rubber seals
    sheet([1.80,2.08,2.34,2.62].map(z=>loop(z,0)),IVORY,radial,(k,i)=>PILLAR.has(i));
    // Door frames return to the glass so the windows read as set in.
    both(s=>{
      const at=(z,i,inset)=>loop(z,inset)[s>0?i:20-i];
      for(const [i,o] of [[1,-1],[3,1]])for(const [a,b] of [[1.82,2.20],[2.20,2.60]])face([at(a,i,0),at(b,i,0),at(b,i,.034),at(a,i,.034)],shade(IVORY,.7),[o,0,0]);
      const q=[at(1.83,2,.018),at(2.59,2,.018)];beam(add(q[0],[.16,0,0]),add(q[1],[.16,0,0]),.022,.018,BLACK)    // vent window bar
    });
    for(const s of [-1,1]){const L=loop(1.82),M=loop(2.60),i=s>0?28:24,N=loop(1.82,.034),O=loop(2.60,.034);face([L[i],M[i],O[i],N[i]],shade(IVORY,.65),[0,-s,0])}
    // Roof: drip rail, domed skin, visor, lamps, horns, beacon.
    const roof=[[2.60,-.012],[2.625,-.018],[2.655,.0],[2.69,.05],[2.715,.13],[2.728,.26]].map(([z,d])=>loop(2.60,d).map(p=>[p[0],p[1],z]));
    sheet(roof,k=>k<2?shade(IVORY,.86):IVORY,p=>[(p[0]-3)*.6,p[1]*.6,.35+step(2.63,2.72,p[2])*3]);
    const c=[3.0,0,2.734],e=roof[5].slice(0,-1);for(let i=0;i<e.length;i++)face([c,e[i],e[(i+1)%e.length]],IVORY,[0,0,1]);
    {const n=8,r=(x,z,w)=>Array.from({length:n+1},(_,i)=>{const t=-1+2*i/n;return [x-.10*t*t,t*w,z-.015*t*t]});const T=[r(3.49,2.615,.86),r(3.62,2.575,.88),r(3.70,2.52,.88)];sheet(T,shade(IVORY,.92),()=>[.4,0,1]);sheet(T.map(q=>q.map(p=>[p[0]-.004,p[1],p[2]-.014])),CHAR,()=>[-.4,0,-1]);
      for(const t of [-.8,0,.8])beam([3.50-.10*t*t,t*.86,2.60],[3.60-.10*t*t,t*.86,2.575],.02,.03,CHAR)}
    for(const y of [-.74,-.28,0,.28,.74]){const x=3.40-.10*y*y;box(x-.045,x+.045,y-.045,y+.045,2.665,2.70,CHAR2);prism([[x-.035,2.70],[x+.04,2.70],[x+.025,2.735],[x-.03,2.735]],1,y-.035,y+.035,AMBER,.006)}
    both(s=>{const y=s*.47;cyl([3.0,y,2.765],[3.30,y,2.77],.022,CHROME,10,.030);cyl([3.30,y,2.77],[3.36,y,2.771],.030,CHROME,12,.058,0);cyl([3.355,y,2.771],[3.352,y,2.771],.054,BLACK,12,.054,1);cyl([3.36,y,2.771],[3.345,y,2.771],.056,BLACK,12,.02,0);box(3.04,3.08,y-.02,y+.02,2.71,2.75,STEEL)});
    cyl([2.80,0,2.728],[2.80,0,2.765],.075,CHAR,14);cyl([2.80,0,2.765],[2.80,0,2.85],.060,AMBER,14,.050);cyl([2.80,0,2.85],[2.80,0,2.865],.050,AMBER,14,.02);
    tube([[2.72,.78,2.68],[2.71,.80,2.95],[2.67,.81,3.10]],.005,BLACK,4);
    // Wipers, cowl grille.
    both(s=>{const p=[3.91,s*.10,1.835],q=[3.80,s*.50,2.13];tube([p,lerp(p,q,.5).map((v,i)=>v+(i?0:.02)),add(q,[.025,0,0])],.008,BLACK,5);const t=unit(sub([3.74,s*.50,2.40],[3.90,s*.50,1.90]));beam(add(add(q,[.028,0,0]),mul(t,-.24)),add(add(q,[.028,0,0]),mul(t,.20)),.012,.02,BLACK)});
    // Doors: shut lines, hinges, handles, lower kick panels, grab rails, steps.
    both(s=>{
      const y=s*1.037,Y=s*1.0385,line=(a,b,w=.009)=>{const d=unit(sub([b[0],0,b[1]],[a[0],0,a[1]])),n=[-d[2]*w/2,d[0]*w/2];face([[a[0]+n[0],y,a[1]+n[1]],[b[0]+n[0],y,b[1]+n[1]],[b[0]-n[0],y,b[1]-n[1]],[a[0]-n[0],y,a[1]-n[1]]],0x1d1e1d,[0,s,0])};
      const R=[[3.655,1.80],[3.655,1.32],[3.57,1.13],[2.885,1.13],[2.885,1.80]];for(let i=0;i<4;i++)line(R[i],R[i+1]);
      // Pressed swage and worn kick plate.
      prism([[2.93,1.555],[3.61,1.555],[3.61,1.585],[2.93,1.585]],1,Math.min(Y-s*.002,Y+s*.008),Math.max(Y-s*.002,Y+s*.008),IVORY2,.004);
      face([[2.95,Y,1.155],[3.53,Y,1.155],[3.58,Y,1.30],[2.95,Y,1.30]],IVORY2,[0,s,0]);
      box(2.94,3.09,Math.min(Y,Y+s*.006),Math.max(Y,Y+s*.006),1.655,1.735,CHAR2);box(2.955,3.075,Math.min(Y+s*.02,Y+s*.038),Math.max(Y+s*.02,Y+s*.038),1.685,1.71,CHROME,.006);for(const x of [2.965,3.065])box(x-.008,x+.008,Math.min(Y,Y+s*.022),Math.max(Y,Y+s*.022),1.688,1.707,CHROME);
      for(const z of [1.28,1.68])box(3.64,3.70,Math.min(Y,Y+s*.018),Math.max(Y,Y+s*.018),z-.04,z+.04,shade(IVORY,.88),.006);
      tube([[2.745,s*1.02,1.42],[2.745,s*1.095,1.46],[2.745,s*1.095,1.85],[2.750,s*1.075,2.24],[2.750,s*.96,2.28]],.015,CHROME,8);
      tube([[3.80,s*1.00,1.38],[3.775,s*1.085,1.42],[3.755,s*1.085,1.74],[3.77,s*1.0,1.78]],.013,CHROME,8);
      // Two grated steps on a hanger.
      for(const [z,w,x0,x1] of [[.49,1.13,2.50,3.16],[.79,1.13,2.50,3.16]]){
        const a=.80,b=w;box(x0,x1,Math.min(s*a,s*b),Math.max(s*a,s*b),z,z+.035,CHAR2,.006);
        rub(t=>{const x=mix(x0+.01,x1-.01,t);return [[x,s*(b-.05),z+.035],[x,s*b,z+.035],[x,s*b,z+.004]]},12,[0,s,.8],.014,z>.6?7:3);
        for(let i=0;i<9;i++){const x=x0+.05+i*.07;box(x-.012,x+.012,Math.min(s*(a+.03),s*(b-.03)),Math.max(s*(a+.03),s*(b-.03)),z+.035,z+.042,STEEL,0,'a')}
        face([[x0+.02,s*(b+.0015),z+.008],[x1-.02,s*(b+.0015),z+.008],[x1-.02,s*(b+.0015),z+.028],[x0+.02,s*(b+.0015),z+.028]],0xb9a24c,[0,s,0])
      }
      for(const x of [2.53,3.13])box(x-.018,x+.018,Math.min(s*.82,s*.90),Math.max(s*.82,s*.90),.50,1.08,CHAR2);
      box(2.50,3.16,Math.min(s*.42,s*.82),Math.max(s*.42,s*.82),.60,1.03,shade(CHAR,.9),.02);
      mirror(s)
    });
    // Behind the cab: exhaust on the right, intake and hydraulic reservoir.
    const X=2.463,yE=-.94;
    tube([[2.70,-.52,.66],[2.55,-.80,.66],[X,yE,.74],[X,yE,1.02]],.048,0x6a5a4c,10);
    cyl([X,yE,1.02],[X,yE,1.10],.050,STEEL,14,.092);cyl([X,yE,1.10],[X,yE,2.02],.092,ALLOY,18,.092,0);cyl([X,yE,2.02],[X,yE,2.09],.092,STEEL,14,.052);
    for(let r=0;r<9;r++)for(let k=0;k<7;k++){const a=-PI*.95+k*.31+(r%2?.155:0),z=1.20+r*.088,q=.0925,d=.12;face([[X+q*cos(a-d),yE+q*sin(a-d),z],[X+q*cos(a+d),yE+q*sin(a+d),z],[X+q*cos(a+d),yE+q*sin(a+d),z+.042],[X+q*cos(a-d),yE+q*sin(a-d),z+.042]],0x2a2a29,[cos(a),sin(a),0])}
    for(const z of [1.14,1.98])cyl([X,yE,z],[X,yE,z+.03],.097,CHROME,14,.097,3);
    tube([[X,yE,2.05],[X,yE,2.62],[X,yE-.01,2.78],[X,yE-.05,2.88],[X,yE-.11,2.94]],.050,0x9c9c98,14);
    cyl([X,yE-.10,2.928],[X,yE-.112,2.942],.051,0x1a1817,14,.046,2);
    for(const z of [1.35,1.85])beam([X+.06,yE+.04,z],[2.62,yE+.10,z],.03,.05,CHAR2);
    cyl([2.465,.86,1.20],[2.465,.86,2.10],.088,CHAR2,13);cyl([2.465,.86,2.10],[2.465,.86,2.30],.100,CHAR,13);for(let k=0;k<4;k++)cyl([2.465,.86,2.125+k*.042],[2.465,.86,2.142+k*.042],.104,STEEL,13,.104,3);
    beam([2.50,.82,1.32],[2.62,.78,1.32],.04,.06,CHAR2);
    box(2.37,2.55,-.42,.42,1.02,1.40,CHAR2,.02);cyl([2.46,.2,1.40],[2.46,.2,1.44],.04,STEEL,10);
    for(const y of [-.28,-.10]){tube([[2.47,y,1.41],[2.46,y,1.50],[2.42,y+.04,1.50],[2.385,y+.05,1.36],[2.38,y+.05,1.04]],.014,BLACK,6)}
    // Rear window guard.
    for(let k=0;k<7;k++)cyl([2.562,-.50+k*1/6,1.86],[2.585,-.50+k*1/6,2.56],.008,CHAR2,5,.008,0);for(const z of [1.88,2.21,2.54])cyl([2.56+.03*(z-1.82)/.78,-.54,z],[2.56+.03*(z-1.82)/.78,.54,z],.010,CHAR2,6)
  }
  function mirror(s){
    const y=s*1.31,a=[3.62,s*1.03,1.60],b=[3.58,s*.965,2.42];
    tube([a,[3.66,s*1.18,1.64],[3.66,y,1.70],[3.66,y,2.36],[3.64,s*1.15,2.42],b],.012,CHAR2,7);
    box(3.585,3.655,s*1.31-.095,s*1.31+.095,1.90,2.32,CHAR,.018);
    face([[3.5845,y-.072,1.925],[3.5845,y+.072,1.925],[3.5845,y+.072,2.295],[3.5845,y-.072,2.295]],[rgb(0x6d7f88),rgb(0x6d7f88),rgb(0xa7b5ba),rgb(0xa7b5ba)],[-1,0,0]);
    box(3.60,3.65,y-.08,y+.08,1.73,1.87,CHAR,.014);face([[3.5995,y-.06,1.75],[3.5995,y+.06,1.75],[3.5995,y+.06,1.85],[3.5995,y-.06,1.85]],0x84949a,[-1,0,0]);
    box(3.655,3.668,y-.03,y+.03,2.05,2.10,AMBER)
  }
  // Nose: tilting bonnet, separate wings, grille shell, lamps, bumper.
  function nose(){
    slot=0;
    const H=[[3.84,.80,1.835],[4.02,.775,1.825],[4.30,.735,1.80],[4.62,.69,1.755],[4.88,.655,1.695],[5.00,.635,1.645],[5.06,.615,1.60],[5.085,.595,1.565]];
    const sect=([x,w,t])=>{const r=.17,P=[[x,w+.015,1.12],[x,w+.01,1.28],[x,w,t-r-.06]];for(let i=0;i<=4;i++){const a=PI/2*i/4;P.push([x,w-r+r*cos(a),t-r+r*sin(a)-.018*(1-i/4)])}P.push([x,w*.42,t+.016],[x,0,t+.022]);return [...P,...P.slice(0,-1).reverse().map(([u,v,q])=>[u,-v,q])]};
    let mark=I.length;sheet(H.map(sect),IVORY,p=>[.02,p[1],(p[2]-1.2)*1.3]);
    // Stone strikes gather toward the leading edge, rubbing along the shoulders.
    flakes(mark,115,.0085,p=>step(4.45,5.06,p[0])*(.3+.7*step(.40,.64,smear(p,4.2)))+.16*step(.40,.62,abs(p[1]))*step(1.45,1.58,p[2])*step(.48,.62,smear(p,5.3)),11);
    // Centre pressing and shut lines follow the skin.
    const top=(x,y)=>{let k=0;while(k<H.length-2&&H[k+1][0]<x)k++;const t=(x-H[k][0])/(H[k+1][0]-H[k][0]);return mix(H[k][2],H[k+1][2],t)+.020-.02*abs(y)};
    both(s=>{const X=[4.02,4.30,4.62,4.88,5.00];for(let k=0;k<4;k++)face([[k,0],[k+1,0],[k+1,.016],[k,.016]].map(([i,o])=>{const y=.20-.008*i+o;return [X[i],s*y,top(X[i],y)+.005]}),shade(IVORY,.84),[0,0,1]);
      const w=x=>{let k=0;while(k<H.length-2&&H[k+1][0]<x)k++;return mix(H[k][1],H[k+1][1],(x-H[k][0])/(H[k+1][0]-H[k][0]))};
      // Side louvres and rubber bonnet latch.
      for(let k=0;k<6;k++){const x=4.12+k*.075,y=s*(w(x)+.005);prism([[x,1.40],[x+.045,1.40],[x+.045,1.56],[x,1.56]],1,Math.min(y-s*.01,y+s*.012),Math.max(y-s*.01,y+s*.012),k%2?shade(IVORY,.9):shade(IVORY,.86),.005);face([[x+.047,y+s*.004,1.41],[x+.066,y+s*.003,1.41],[x+.066,y+s*.003,1.55],[x+.047,y+s*.004,1.55]],0x222322,[0,s,0])}
      box(3.94,3.975,Math.min(s*(w(3.95)-.01),s*(w(3.95)+.028)),Math.max(s*(w(3.95)-.01),s*(w(3.95)+.028)),1.30,1.44,BLACK,.008)
    });
    // Grille shell and horizontal bars in front of the radiator core.
    const gz=[1.03,1.50],gy=.475;
    {                                                             // surround follows the bonnet's end section
      const O=[[0,.61,.99],...sect([5.085,.600,1.570]),[0,-.61,.99]].map(p=>[p[1],p[2]]),X=y=>5.088+.010*(1-abs(y)),C=shade(IVORY,.94);
      // The pressed shell turns through a 12 mm chamfer before it meets the bonnet.
      const E=O.map(([y,z])=>[y*.981,z>1.2?z-.012*step(1.2,1.5,z):z]);mark=I.length;
      for(let k=0;k+1<O.length;k++){const P=[[5.079,...O[k]],[5.079,...O[k+1]],[X(E[k+1][0]),...E[k+1]],[X(E[k][0]),...E[k]]],o=[.8,(O[k][0]+O[k+1][0])*.8,k&&k<O.length-2?max0(O[k][1]+O[k+1][1]-2.9):0];face(P,C,o)}
      for(let k=0;k+1<E.length;k++){const [a,b]=[E[k],E[k+1]],n=p=>[clamp(p[0],-gy,gy),clamp(p[1],...gz)],P=[a,b,n(b),n(a)].filter((p,i,L)=>Math.hypot(p[0]-L[(i+3)%L.length][0],p[1]-L[(i+3)%L.length][1])>1e-6);if(P.length>2)face(P.map(([y,z])=>[X(y),y,z]),C,[1,0,0])}
      face([[-.5984,.99],[.5984,.99],[gy,gz[0]],[-gy,gz[0]]].map(([y,z])=>[X(y),y,z]),C,[1,0,0]);
      flakes(mark,200,.0075,p=>.35+.65*step(.42,.62,smear(p,5.1)),23)
    }
    box(4.98,5.03,-gy,gy,gz[0],gz[1],0x111313,0,'a');
    for(const y of [-gy,gy])box(5.02,5.105,y-.018,y+.018,gz[0]-.01,gz[1]+.01,CHROME,.006);for(const z of gz)box(5.02,5.108,-gy,gy,z-.016,z+.016,CHROME,.006);
    for(let k=1;k<9;k++){const z=mix(gz[0],gz[1],k/9);prism([[5.035,z-.012],[5.092,z-.017],[5.100,z-.004],[5.045,z+.010]],1,-gy+.012,gy-.012,k%2?STEEL:shade(STEEL,1.08))}
    for(const y of [-.235,0,.235])box(5.03,5.075,y-.007,y+.007,gz[0],gz[1],CHAR2);
    // Wings: swept skin, flat cheek down to the wheel opening, dark liner.
    both(s=>{
      const path=[[3.175,.70],[3.180,.90],[3.215,1.06],[3.31,1.19],[3.47,1.27],[3.68,1.305],[3.90,1.31],[4.14,1.298],[4.38,1.262],[4.60,1.21],[4.78,1.15],[4.895,1.07],[4.94,.96],[4.945,.82]];
      const arch=path.map((p,i)=>{const a=PI*1.06-(PI*1.12)*i/(path.length-1);return [3.84+.615*cos(a),.51+.615*sin(a)]});
      const nrm=i=>{const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1]);return [-(b[1]-a[1])/l,(b[0]-a[0])/l]};
      const rows=[[1.20,-.045],[1.215,-.02],[1.205,.004],[1.15,.026],[.95,.034],[.56,.040]].map(([y,o])=>path.map((p,i)=>{const n=nrm(i);return [p[0]+n[0]*o,s*(i>10&&y<.7?.60:y),p[1]+n[1]*o]}));
      mark=I.length;sheet(rows,IVORY,p=>[(p[0]-3.95)*.8,s*step(1.0,1.21,abs(p[1])),.75]);
      // Outer edge is rubbed, the front face is peppered by stones.
      flakes(mark,240,.0105,p=>(.55*step(1.12,1.19,abs(p[1]))+.50*step(4.45,4.90,p[0]))*step(.36,.60,smear(p,4.6)),s>0?31:37);
      mark=I.length;sheet([rows[0],arch.map(([x,z])=>[x,s*1.195,z])],k=>k?shade(IVORY,.86):IVORY,()=>[0,s,0]);
      flakes(mark,90,.013,p=>(.25+.75*step(4.1,4.8,p[0]))*step(.40,.62,smear(p,3.9)),s>0?41:43);
      sheet([1.195,.50].map(y=>arch.map(([x,z])=>[x,s*y,z])),0x1d1f1f,p=>[3.84-p[0],0,.51-p[2]]);
      // Rubber wheel-opening lip.
      tube(arch.slice(0,13).map(([x,z])=>[x,s*1.20,z]),.013,BLACK,5);
      // Lamp pod: two projectors, daytime strip, wrapped indicator.
      const f=4.925,a=Math.min(s*.655,s*1.175),b=Math.max(s*.655,s*1.175);
      face([[4.947,s*.60,.82],[4.947,s*1.20,.82],[4.942,s*1.20,.965],[4.942,s*.60,.965]],shade(IVORY,.95),[1,0,0]);
      box(4.80,4.975,a,b,.905,1.105,CHAR,.018);box(4.965,4.982,a+.018,b-.018,.923,1.087,CHROME,.005);
      for(const [y,r] of [[.765,.062],[.925,.062]]){cyl([4.982,s*y,1.012],[4.994,s*y,1.012],r+.010,CHAR2,14,r+.004,2);cyl([4.994,s*y,1.012],[5.000,s*y,1.012],r,LENS,14,r*.8,2);cyl([5.000,s*y,1.012],[5.006,s*y,1.012],r*.42,0x8fa0a6,10,r*.3,2)}
      box(4.982,4.992,Math.min(s*.69,s*1.0),Math.max(s*.69,s*1.0),.930,.943,0xe9ebe6);
      box(4.982,4.998,Math.min(s*1.02,s*1.15),Math.max(s*1.02,s*1.15),.940,1.07,AMBER,.006);box(4.84,4.95,Math.min(s*1.172,s*1.186),Math.max(s*1.172,s*1.186),.955,1.055,AMBER,.004);
      box(3.50,3.58,Math.min(s*1.205,s*1.226),Math.max(s*1.205,s*1.226),1.17,1.205,AMBER,.004)
    });
    // Bumper, lower valance, tow eyes, fog lamps and safety tape.
    const B=[[5.09,-1.205],[5.20,-1.20],[5.275,-1.02],[5.295,-.5],[5.295,.5],[5.275,1.02],[5.20,1.20],[5.09,1.205]];
    prism(B,2,.50,.80,CHAR2,.022);
    {                                                             // scraped along the top chamfer and round both corners
      const inner=B.map((p,i)=>{if(!i||i===B.length-1)return [p[0],p[1]*.982];const a=B[i-1],b=B[i+1],f=(u,v)=>{const l=Math.hypot(v[0]-u[0],v[1]-u[1]);return [-(v[1]-u[1])/l,(v[0]-u[0])/l]},m=f(a,p),n=f(p,b),k=.022/(1+m[0]*n[0]+m[1]*n[1]);return [p[0]+(m[0]+n[0])*k,p[1]+(m[1]+n[1])*k]});
      for(let k=1;k<6;k++)for(const [z,e,o] of [[.80,-1,.8],[.50,1,-.8]]){
        const L=Math.hypot(B[k+1][0]-B[k][0],B[k+1][1]-B[k][1]),q=(P,t)=>[mix(P[k][0],P[k+1][0],t),mix(P[k][1],P[k+1][1],t)];
        rub(t=>{const a=q(B,t),b=q(inner,t);return [[b[0]-.012,b[1]*.99,z],[...b,z],[...a,z+e*.022],[...a,z+e*.085]]},Math.max(4,Math.round(L/.045)),[1,(B[k][1]+B[k+1][1])*.5,o],o>0?.016:.010,k+(o>0?0:60))
      }
    }prism(B.map(([x,y])=>[x-.035,y*.985]),2,.40,.50,BLACK);
    box(4.98,5.12,-.52,.52,.66,.86,CHAR);prism([[5.085,-1.14],[5.18,-1.14],[5.255,-.98],[5.275,-.5],[5.275,.5],[5.255,.98],[5.18,1.14],[5.085,1.14]],2,.80,.808,STEEL);
    both(s=>{
      box(5.288,5.302,Math.min(s*.40,s*.86),Math.max(s*.40,s*.86),.575,.705,BLACK);cyl([5.296,s*.73,.64],[5.308,s*.73,.64],.048,LENS,14,.042,2);
      tube([[5.26,s*.40,.60],[5.302,s*.40,.60],[5.316,s*.40,.64],[5.302,s*.40,.68],[5.26,s*.40,.68]],.013,0x8e2b22,8);
      for(let k=0;k<3;k++){const y=s*(.90+k*.05),Y=s*(.90+(k+1)*.05),x=y=>5.2965-(abs(y)-.5)*.0385+.0015;face([[x(y),y,.745],[x(Y),Y,.745],[x(Y),Y,.775],[x(y),y,.775]],k%2?WHITE:RED,[1,0,0])}
    });
    box(5.294,5.302,-.17,.17,.59,.70,0xc5bfa9);
    for(const y of [-.95,-.3,.3,.95])bolt([5.276-(abs(y)>.5?.0:-.0185),y,.53],[1,0,0],.014)
  }

  // ------------------------------------------------------------------ bed
  // Paint is rubbed to steel along the rails and inside, darkest where loads slide.
  const wear=(p,c)=>{const q=noise(p[0]*3.1+20,p[1]*3.7+4,p[2]*4.9+8);return blend(c,q>.5?BARE:RUST,clamp((q-.30)*1.5,0,.75))};
  function panel(o,u,v,nu,nv,c,out){                              // flat grid whose colour varies per vertex
    const rows=Array.from({length:nv+1},(_,k)=>Array.from({length:nu+1},(_,i)=>add(o,add(mul(u,i/nu),mul(v,k/nv)))));
    sheet(rows,(k,i)=>c(rows[k][i]),()=>out)
  }
  function tape(x0,x1,y,z,s,n){for(let k=0;k<n;k++){const a=mix(x0,x1,k/n),b=mix(x0,x1,(k+1)/n);face([[a,y,z-.022],[b,y,z-.022],[b,y,z+.022],[a,y,z+.022]],k%2?WHITE:RED,[0,s,0])}}
  function bed(){
    slot=1;grime=.8;
    const liner=p=>{const q=noise(p[0]*2.3+7,p[1]*2.9+3,p[2]*3.3+1);return blend(blend(OCHRE2,0x6f6a61,step(2.08,1.45,p[2])*(.55+.45*q)),0x7b5f45,.40*q)};
    // Inside faces lie exactly on the published opening.
    panel([-2.15,-1.13,1.20],[4.30,0,0],[0,2.26,0],14,6,p=>blend(0x77726a,0x6d5843,noise(p[0]*1.9,p[1]*2.7+6,2)),[0,0,1]);
    both(s=>panel([-2.15,s*1.13,1.20],[4.30,0,0],[0,0,.92],14,4,liner,[0,-s,0]));
    panel([2.15,-1.13,1.20],[0,2.26,0],[0,0,.92],7,4,liner,[-1,0,0]);
    // Outside skins, pressed ribs, rails.
    const outside=p=>blend(p[2]>1.9?OCHRE3:OCHRE,RUST,.28*step(.62,.9,noise(p[0]*2.7+3,p[1],p[2]*3.1)));
    both(s=>{
      let mark=I.length;panel([-2.20,s*1.165,1.14],[4.38,0,0],[0,0,.90],14,4,outside,[0,s,0]);
      flakes(mark,15,.017,p=>.35*step(.44,.66,smear(p,2.8))+.65*step(1.82,2.0,p[2])*step(.40,.60,smear(p,3.4)),s>0?51:53);
      const a=s*1.13,b=s*1.23,lo=Math.min(a,b),hi=Math.max(a,b);
      // Rail lip: a 26 mm chamfer in two facets, knocked back a few millimetres where buckets land.
      const lip=x=>{const d=.0065*step(.50,.80,noise(x*3.3+40,s*2+3,1))*step(0,.12,Math.min(x+2.17,2.19-x));return [[a,2.12],[s*(1.2020-d),2.12],[s*(1.2195-d*.8),2.1135-d*.5],[s*(1.2278-d*.3),2.0955-d],[s*1.2278,2.045],[s*1.215,2.03],[s*1.165,2.03]]};
      const X0=-2.17,X1=2.19,RN=20;
      for(let k=0;k<RN;k++){
        const x=mix(X0,X1,k/RN),X=mix(X0,X1,(k+1)/RN),P=lip(x),Q=lip(X);
        for(let i=0;i<6;i++){
          const M=[[x,...P[i]],[X,...Q[i]],[X,...Q[i+1]],[x,...P[i+1]]],o=[[0,0,1],[0,s*.35,1],[0,s,.5],[0,s,0],[0,s*.8,-1],[0,0,-1]][i],c=M.map(p=>rgb(i<3?wear(p,OCHRE3):i===3?outside(p):OCHRE2));
          face([M[0],M[1],M[2]],[c[0],c[1],c[2]],o);face([M[0],M[2],M[3]],[c[0],c[2],c[3]],o)
        }
      }
      for(const [x,o] of [[X0,-1],[X1,1]])face([...lip(x).slice(0,6),[a,2.03]].map(([y,z])=>[x,y,z]),OCHRE2,[o,0,0]);
      rub(t=>{const x=mix(X0+.004,X1-.004,t);return lip(x).slice(0,5).map(([y,z],i)=>[x,y,z])},RN*4,[0,s*.8,.8],.019,s>0?81:87);
      for(let k=0;k<9;k++){                                       // tapered pressed ribs
        const x=-2.02+k*.505,A=[[x-.060,s*1.165],[x-.038,s*1.222],[x+.038,s*1.222],[x+.060,s*1.165]],z0=1.22,z1=2.032;
        for(let i=0;i<3;i++){const [p,q]=[A[i],A[i+1]];for(const [u,v] of [[z0,1.5],[1.5,z1]]){const Q=[[p[0],p[1],u],[q[0],q[1],u],[q[0],q[1],v],[p[0],p[1],v]];face(Q,Q.map(t=>rgb(shade(outside(t),abs(t[1])<1.2?.80:1.06))),[[-1,s*.6,0],[0,s,0],[1,s*.6,0]][i])}}
        face(A.map(([u,v])=>[u,v,z0]),shade(OCHRE2,.8),[0,0,-1])
      }
      box(-2.20,2.19,Math.min(s*1.15,s*1.228),Math.max(s*1.15,s*1.228),1.125,1.225,OCHRE2,.012);
      for(const [x,X] of [[-1.95,-1.35],[-.45,.15],[1.45,2.05]])tape(x,X,s*1.2295,1.175,s,6);
      for(const x of [-2.10,-.60,.62,2.10])box(x-.03,x+.03,Math.min(s*1.215,s*1.2298),Math.max(s*1.215,s*1.2298),1.155,1.195,x<-1?RED:AMBER,.004);
      box(-2.20,2.19,Math.min(s*.36,s*.44),Math.max(s*.36,s*.44),.985,1.115,shade(OCHRE2,.72));           // long sills on the frame
      // Rear corner posts carry the tailgate pins.
      prism([[-2.275,1.125],[-2.15,1.125],[-2.15,2.12],[-2.17,2.185],[-2.25,2.185],[-2.275,2.15]],1,Math.min(s*1.165,s*1.212),Math.max(s*1.165,s*1.212),OCHRE,.010);
      cyl([-2.21,s*1.15,2.12],[-2.21,s*1.218,2.12],.034,STEEL,12);cyl([-2.21,s*1.208,2.12],[-2.21,s*1.229,2.12],.050,CHAR2,6);
      // Tailgate latch arm and pull rod under the side rail.
      prism([[-2.335,1.155],[-2.25,1.13],[-2.20,1.16],[-2.20,1.20],[-2.29,1.245],[-2.335,1.235]],1,Math.min(s*1.06,s*1.10),Math.max(s*1.06,s*1.10),CHAR2,.006);cyl([-2.23,s*1.00,1.155],[-2.23,s*1.16,1.155],.020,STEEL,8)
    });
    // Underside plate and cross-bearers.
    panel([-2.20,-1.165,1.155],[4.38,0,0],[0,2.33,0],4,2,()=>shade(OCHRE2,.6),[0,0,-1]);
    for(let k=0;k<10;k++){const x=-2.05+k*.455;prism([[-1.14,1.155],[-1.14,1.115],[-.95,1.062],[.95,1.062],[1.14,1.115],[1.14,1.155]],0,x-.028,x+.028,shade(OCHRE2,.74))}
    face([[-2.20,-1.13,1.20],[-2.15,-1.13,1.20],[-2.15,1.13,1.20],[-2.20,1.13,1.20]],BARE,[0,0,1]);face([[-2.20,-1.165,1.155],[-2.20,1.165,1.155],[-2.20,1.13,1.20],[-2.20,-1.13,1.20]],OCHRE2,[-1,0,0]);
    both(s=>prism([[-2.275,1.10],[-2.145,1.10],[-2.12,1.16],[-2.27,1.16]],1,s*.42-.03,s*.42+.03,CHAR2));
    // Headboard, spill guard, sheet roller, access ladder.
    panel([2.205,-1.165,1.14],[0,2.33,0],[0,0,.98],6,4,outside,[1,0,0]);
    for(const y of [-.80,-.27,.27,.80])prism([[y-.05,1.18],[y+.05,1.18],[y+.05,2.10],[y-.05,2.10]],0,2.205,2.248,OCHRE2,.010,'a');
    prism([[2.15,2.055],[2.254,2.055],[2.260,2.061],[2.260,2.094],[2.253,2.112],[2.236,2.12],[2.15,2.12]],1,-1.228,1.228,OCHRE2,.010);
    for(const [a,b,q] of [[-1.215,1.215,91]])rub(t=>{const y=mix(a,b,t);return [[2.228,y,2.12],[2.236,y,2.12],[2.253,y,2.112],[2.260,y,2.094],[2.260,y,2.064]]},52,[.8,0,.8],.016,q);
    prism([[-1.20,2.12],[1.20,2.12],[1.12,2.43],[1.04,2.47],[-1.04,2.47],[-1.12,2.43]],0,2.185,2.225,OCHRE,.008);
    rub(t=>{const y=mix(-1.03,1.03,t);return [[2.213,y,2.47],[2.193,y,2.47],[2.185,y,2.462],[2.185,y,2.41]]},44,[-.8,0,.8],.018,95);
    for(const y of [-.95,-.48,0,.48,.95])prism([[2.225,2.104],[2.275,2.12],[2.240,2.42],[2.225,2.42]],1,y-.02,y+.02,OCHRE2);
    cyl([2.255,-1.10,2.505],[2.255,1.10,2.505],.046,0x35403c,12);both(s=>{box(2.205,2.30,Math.min(s*1.10,s*1.13),Math.max(s*1.10,s*1.13),2.40,2.56,CHAR2,.008);cyl([2.255,s*1.13,2.505],[2.255,s*1.165,2.505],.030,STEEL,10)});
    for(let k=0;k<4;k++)tube([[1.62,1.166,1.30+k*.20],[1.62,1.216,1.30+k*.20],[1.86,1.216,1.30+k*.20],[1.86,1.166,1.30+k*.20]],.011,k%2?BARE:OCHRE3,6);
    chips([[-1.76,1.46],[-.71,1.34],[.28,1.72],[1.31,1.29],[-1.29,1.82],[.77,1.36],[2.07,1.62]],(u,v,s)=>[u,s*1.1668,v],[[0,1,0],[0,-1,0]]);
    grime=1
  }
  // Irregular paint losses: primer halo, then bare metal.
  function chips(list,map,outs){
    outs.forEach((o,j)=>list.forEach(([u,v],k)=>{
      const s=o[1]||1,a=.022+.030*cell(k,j,5),ring=(q,d)=>Array.from({length:7},(_,i)=>{const t=TAU*i/7,r=a*q*(.65+.6*cell(k,i,j+11));const p=map(u+(j?.13:0)+r*1.5*cos(t),v+r*sin(t),s);return add(p,mul(o,d))});
      face(ring(.85,0),0x97642f,o);face(ring(.45,.0008),0x80664d,o)
    }))
  }
  function gate(){
    slot=2;grime=.85;
    const paint=p=>blend(OCHRE,RUST,.30*step(.58,.9,noise(p[0],p[1]*2.9+8,p[2]*3.3)));
    panel([-2.15,-1.125,1.206],[0,2.25,0],[0,0,.874],7,4,p=>blend(blend(OCHRE2,0x6f6a61,step(2.08,1.45,p[2])*.8),0x7b5f45,.4*noise(p[1]*3,p[2]*3,4)),[1,0,0]);
    panel([-2.188,-1.125,1.206],[0,2.25,0],[0,0,.874],8,4,paint,[-1,0,0]);
    for(const s of [-1,1])face([[-2.15,s*1.125,1.206],[-2.188,s*1.125,1.206],[-2.188,s*1.125,2.08],[-2.15,s*1.125,2.08]],OCHRE2,[0,s,0]);
    face([[-2.15,-1.125,1.206],[-2.15,1.125,1.206],[-2.188,1.125,1.206],[-2.188,-1.125,1.206]],BARE,[0,0,-1]);face([[-2.15,-1.125,2.08],[-2.15,1.125,2.08],[-2.188,1.125,2.08],[-2.188,-1.125,2.08]],OCHRE3,[0,0,1]);
    for(const [z,h] of [[1.245,.075],[1.64,.065],[2.035,.085]])prism([[-2.186,z-h/2],[-2.215,z-h/2],[-2.246,z-h/2+.018],[-2.246,z+h/2-.018],[-2.215,z+h/2],[-2.186,z+h/2]],1,-1.125,1.125,OCHRE2);
    rub(t=>{const y=mix(-1.075,1.075,t);return [[-2.192,y,2.0775],[-2.215,y,2.0775],[-2.246,y,2.0595],[-2.246,y,2.014]]},48,[-.8,0,.8],.016,101);
    rub(t=>{const y=mix(-1.06,1.06,t);return [[-2.246,y,1.2595],[-2.246,y,1.2255],[-2.215,y,1.2075],[-2.198,y,1.2075]]},40,[-.8,0,-.8],.012,103);
    for(const y of [-.98,-.49,0,.49,.98])for(const [a,b] of [[1.2825,1.6075],[1.6725,1.9925]])prism([[-2.187,y-.045],[-2.232,y-.028],[-2.232,y+.028],[-2.187,y+.045]],2,a,b,OCHRE);
    both(s=>{                                                     // hanger arms to the top pins
      prism([[-2.16,1.98],[-2.262,1.98],[-2.262,2.13],[-2.235,2.168],[-2.185,2.168],[-2.16,2.14]],1,Math.min(s*1.085,s*1.125),Math.max(s*1.085,s*1.125),CHAR2,.006);
      cyl([-2.21,s*1.06,2.12],[-2.21,s*1.145,2.12],.030,STEEL,12);
      cyl([-2.262,s*1.08,1.205],[-2.262,s*1.02,1.205],.018,STEEL,8);box(-2.262,-2.188,Math.min(s*1.005,s*1.02),Math.max(s*1.005,s*1.02),1.21,1.25,CHAR2)
    });
    // Reflective chevrons, warning lamps, coal-door slide.
    for(let k=0;k<10;k++){const y=-1.08+k*.216,m=.075,q=y<-.001?1:-1;face([[-2.2475,y,1.612],[-2.2475,y+.216,1.612],[-2.2475,y+.216,1.668],[-2.2475,y,1.668]],k%2?WHITE:RED,[-1,0,0])}
    box(-2.205,-2.188,-.17,.17,1.30,1.58,CHAR2,.006);box(-2.222,-2.205,-.13,.13,1.325,1.50,BARE,.006);tube([[-2.215,-.07,1.51],[-2.262,-.07,1.53],[-2.262,.07,1.53],[-2.215,.07,1.51]],.010,STEEL,6);
    chips([[-.72,1.42],[.30,1.79],[.66,1.36],[-.31,1.88]],(u,v)=>[-2.1890,u,v],[[-1,0,0]]);
    grime=1
  }

  chassis();cab();nose();bed();gate();
  wheel(3,3.84,1,false);wheel(4,3.84,-1,false);wheel(5,-.3,1,true);wheel(6,-.3,-1,true);wheel(7,-1.63,1,true);wheel(8,-1.63,-1,true);
  return {vertices:new Float32Array(V),indices:new Uint32Array(I),slots:9,pivots:truckPivots}
}
