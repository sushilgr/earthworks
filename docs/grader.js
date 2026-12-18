// Six-wheel motor grader, original design. Static indexed mesh, no imports.
// Metres, +X forward, +Y left, +Z up, z=0 ground. x -4.1..3.7.
// Vertices: position, normal, sRGB 0..1, joint. Counter-clockwise triangles.
//   0 body    1 blade assembly (lift along z and yaw about x=0 y=0; cutting edge z=0, 3.55 wide)
//   2/3 front left/right x=2.80    4/5 middle left/right x=-1.60    6/7 rear left/right x=-2.88    (y = +-1.0, z = .58)
// The blade's king post slides and turns in a fixed sleeve, so joint 1 needs no other moving parts.
// The result is built once and shared.
let built;
export function buildGrader(){return built??=build()}

function build(){
  const V=[],I=[],PI=Math.PI,TAU=PI*2,cos=Math.cos,sin=Math.sin,abs=Math.abs;
  const YEL=0xbd8d31,YEL2=0xa97b2b,CHAR=0x2f3233,CHAR2=0x3b3f40,BLACK=0x17191a,STEEL=0x7d8180,BARE=0x8b8378,
    ALLOY=0x9da1a0,CHROME=0xb7bbba,RUBBER=0x242423,GLASS=0x24323a,AMBER=0xd98a24,RED=0xa3211c,WHITE=0xd9d8d0,LENS=0xd3d9d8,RUST=0x7a4e33;
  let slot=0;
  const rgb=c=>[(c>>16)/255,(c>>8&255)/255,(c&255)/255],mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>v<a?a:v>b?b:v;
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
  const bolt=(p,d,r=.013,c=STEEL)=>cyl(p,add(p,mul(d,.012)),r,c,5,r*.9,2);
  const both=fn=>{for(const s of [1,-1])fn(s)};

  function beam(a,b,w,h,c){
    const [u,v]=basis(sub(b,a)),q=(p,i,j)=>add(p,add(mul(u,i*w/2),mul(v,j*h/2))),m=mul(add(a,b),.5),S=[[-1,-1],[1,-1],[1,1],[-1,1]],A=S.map(([i,j])=>q(a,i,j)),B=S.map(([i,j])=>q(b,i,j));
    const f=P=>face(P,c,sub(mul(P.reduce(add),1/P.length),m));f(A);f(B);for(let i=0;i<4;i++)f([A[i],A[(i+1)%4],B[(i+1)%4],B[i]])
  }
  // ------------------------------------------------------------------ wheels
  const SC=.58/.51;                                               // profiles below are drawn for a .51 wheel
  function tyre(X,cy,s,W,c,segs,lugs){
    const P=(r,a,y)=>[X+r*SC*cos(a),cy+s*y,.58+r*SC*sin(a)],h=W/2;
    const prof=[[.292,h-.030],[.365,h],[.425,h-.002],[.468,h-.016],[.484,h-.040],[.484,-h+.040],[.468,-h+.016],[.425,-h+.002],[.365,-h],[.292,-h+.030]],tone=[1.05,1.18,1.25,1.0,.62,.62,1,1.2,1.1,1];
    sheet(prof.map(([r,y])=>Array.from({length:segs+1},(_,i)=>P(r,TAU*i/segs,y))),k=>shade(c,tone[k]),p=>{
      const dx=p[0]-X,dz=p[2]-.58,r=Math.hypot(dx,dz),y=(p[1]-cy)*s,e=step(.44,.49,r/SC)*(1-step(h-.06,h,abs(y))*.6);return [dx/r*(.1+e),s*Math.sign(y)*(1.05-e),dz/r*(.1+e)]});
    // Open chevron traction lugs, staggered left and right.
    const n=lugs,g=TAU/n*.30,top=shade(c,1.32),side=shade(c,.86);
    for(let k=0;k<n;k++)for(const q of [1,-1]){
      const a=TAU*(k+(q>0?0:.5))/n,i=-.012*q,o=(h-.010)*q,t=.135,m=(r,y,e)=>P(r,a+e+(abs(y)>.05?t:0),y);
      const B=[m(.478,i,-g),m(.478,o,-g),m(.478,o,g),m(.478,i,g)],T=[m(.51,i,-g*.88),m(.505,o*.97,-g*.84),m(.505,o*.97,g*.84),m(.51,i,g*.88)];
      face(T,top,sub(P(.6,a+t/2,(i+o)/2),P(.45,a+t/2,(i+o)/2)));
      for(let j=0;j<3;j++){const e=j+1,Q=[B[j],B[e],T[e],T[j]];face(Q,side,sub(mul(Q.reduce(add),.25),P(.494,a+t/2,(i+o)/2)))}
    }
  }
  function lathe(X,cy,s,prof,c,n){                                // bands [r,y], hard between bands
    for(let k=0;k+1<prof.length;k++){
      const r=prof[k][0]*SC,y=prof[k][1],R=prof[k+1][0]*SC,Y=prof[k+1][1],l=Math.hypot(R-r,Y-y),nr=(Y-y)/l,ny=-(R-r)/l,q=V.length/10,C=rgb(shade(c,prof[k][2]||1));
      for(let i=0;i<=n;i++){const a=TAU*i/n,N=[nr*cos(a),s*ny,nr*sin(a)];for(const [e,w] of [[r,y],[R,Y]])put([X+e*cos(a),cy+s*w,.58+e*sin(a)],N,C)}
      for(let i=0;i<n;i++){
        const a=q+i*2,p=j=>V.slice(j*10,j*10+3),N=V.slice(a*10+3,a*10+6),w=cross(sub(p(a+2),p(a)),sub(p(a+3),p(a)));
        if(R>1e-6){if(dot(w,N)>0)I.push(a,a+2,a+3,a,a+3,a+1);else I.push(a,a+3,a+2,a,a+1,a+3)}else if(dot(cross(sub(p(a+2),p(a)),sub(p(a+1),p(a))),N)>0)I.push(a,a+2,a+1);else I.push(a,a+1,a+2)
      }
    }
  }
  function wheel(id,X,s,front){
    slot=id;grime=1.2;const cy=s*1.0,rim=shade(YEL,.97);
    const hole=(r,a,y,q)=>face(Array.from({length:8},(_,i)=>{const t=TAU*i/8;return [X+r*cos(a)+q*cos(t),cy+s*y,.58+r*sin(a)+q*sin(t)]}),0x0f1011,[0,s,0]);
    const nut=(r,a,y,q,h,c)=>{const p=[X+r*cos(a),cy+s*y,.58+r*sin(a)];cyl(p,add(p,[0,s*h,0]),q,c,6,q*.82,2)};
    tyre(X,cy,s,.36,RUBBER,36,22);
    // Three-piece rim with a lock ring, dished disc and a planetary or plain hub.
    lathe(X,cy,s,[[.300,.146,.8],[.304,.172,.8],[.286,.176,1.06],[.276,.160,.7],[.268,.080,.92],[.226,.035],[.150,.048,1.04],[.146,.084,.9]],rim,28);
    if(front){lathe(X,cy,s,[[.146,.084],[.090,.090],[.084,.142],[.066,.158],[0,.160]],CHAR2,16);for(let k=0;k<6;k++)nut(.072,TAU*k/6,.155,.008,.010,STEEL)}
    else{lathe(X,cy,s,[[.146,.084],[.122,.100],[.112,.168],[.094,.180],[0,.182]],shade(YEL2,.9),16);for(let k=0;k<8;k++)nut(.086,TAU*k/8,.180,.009,.008,STEEL)}
    for(let k=0;k<10;k++){nut(.150,TAU*(k+.5)/10,.044,.015,.030,0x77736a);if(k%2)hole(.232,TAU*k/10,.0478,.025)}
    lathe(X,cy,-s,[[.292,.178],[.272,.155],[.258,.060],[.170,.050],[.160,.165],[0,.165]],CHAR,16);
    grime=1
  }

  // ------------------------------------------------------------------ helpers for painted work
  const paint=p=>blend(blend(YEL,0xa98a4e,.45*step(.35,.8,noise(p[0]*1.3+2,p[1]*1.9,p[2]*2.1+4))),RUST,.46*step(.58,.88,noise(p[0]*2.9+3,p[1]*3.3+7,p[2]*3.7)));
  const skin=(rows,out,k=1)=>sheet(rows,(a,i)=>shade(paint(rows[a][i]),k),out);
  const plate=(P,c,out)=>face(P,P.map(p=>rgb(typeof c==='function'?c(p):c)),out);
  // Paint losses: a thin primer halo around bare steel.
  function chips(list,map,o,seed=1){list.forEach(([u,v],k)=>{const a=.016+.026*cell(k,seed,5),ring=(q,d)=>Array.from({length:7},(_,i)=>{const t=TAU*i/7,r=a*q*(.75+.35*cell(k,i,seed+11));return add(map(u+r*1.5*cos(t),v+r*sin(t)),mul(o,d))});face(ring(.85,.0012),0x97642f,o);face(ring(.45,.002),0x80664d,o)})}
  // Lamp with a steel can, bezel and stepped lens facing +-X.
  function lamp(x,y,z,r,d,c=LENS){cyl([x-d*.07,y,z],[x,y,z],r*.78,CHAR2,12,r*1.10,1);cyl([x,y,z],[x+d*.008,y,z],r*1.10,CHAR,12,r*1.02,0);cyl([x+d*.004,y,z],[x+d*.012,y,z],r,c,12,r*.78,2)}

  // ------------------------------------------------------------------ front frame
  const SPINE=[[3.16,1.10],[2.86,1.16],[2.56,1.32],[2.20,1.58],[1.80,1.80],[1.35,1.935],[.85,1.985],[.40,1.960],[.05,1.870],[-.20,1.720],[-.46,1.50]];
  const spine=t=>{const k=clamp(Math.floor(t),0,SPINE.length-2),f=t-k,g=i=>SPINE[clamp(i,0,SPINE.length-1)],[a,b,c,d]=[g(k-1),g(k),g(k+1),g(k+2)];return [0,1].map(j=>.5*(2*b[j]+(c[j]-a[j])*f+(2*a[j]-5*b[j]+4*c[j]-d[j])*f*f+(3*b[j]-a[j]-3*c[j]+d[j])*f*f*f))};
  const spineAt=t=>{const p=spine(t),a=spine(t-.02),b=spine(t+.02),d=unit([b[0]-a[0],0,b[1]-a[1]]);let n=[-d[2],d[0]];if(n[1]<0)n=[-n[0],-n[1]];return {p,n}};
  function frame(){
    slot=0;
    const M=22,S=Array.from({length:M+1},(_,i)=>spineAt(i/M*(SPINE.length-1))),at=(i,y,h)=>[S[i].p[0]+S[i].n[0]*h,y,S[i].p[1]+S[i].n[1]*h],hh=i=>mix(.135,.165,Math.sin(PI*i/M));
    // Welded box section: web plates between slightly wider flanges.
    const row=f=>S.map((_,i)=>f(i));
    for(const s of [-1,1]){skin([row(i=>at(i,s*.130,-hh(i)+.014)),row(i=>at(i,s*.130,hh(i)-.014))],()=>[0,s,0],.97);
      for(const t of [-1,1]){skin([row(i=>at(i,s*.155,t*(hh(i)-.014))),row(i=>at(i,s*.155,t*(hh(i)+.010)))],()=>[0,s,0],1.04);const R=[row(i=>at(i,s*.130,t*(hh(i)-.014))),row(i=>at(i,s*.155,t*(hh(i)-.014)))];skin(R,p=>[0,0,-t],.7)}}
    for(const t of [-1,1])skin([row(i=>at(i,-.155,t*(hh(i)+.010))),row(i=>at(i,.155,t*(hh(i)+.010)))],p=>[0,0,t],t>0?1.05:.72);
    // Nose casting, push block and tow pin.
    prism([[2.60,.96],[3.40,.92],[3.46,1.00],[3.46,1.20],[3.18,1.285],[2.66,1.17]],1,-.175,.175,YEL2,.018);
    prism([[3.46,-.60],[3.58,-.60],[3.655,-.50],[3.655,.50],[3.58,.60],[3.46,.60]],2,.66,1.06,YEL,.022);
    box(3.40,3.48,-.42,.42,.74,1.02,CHAR);box(3.652,3.668,-.44,.44,.72,.80,CHAR);for(let k=0;k<8;k++){const y=-.44+k*.11;face([[3.6685,y,.725],[3.6685,y+.11,.725],[3.6685,y+.11,.795],[3.6685,y,.795]],k%2?WHITE:RED,[1,0,0])}
    for(const y of [-.40,-.14,.14,.40])bolt([3.655,y,.98],[1,0,0],.018);
    both(s=>{tube([[3.64,s*.27,.86],[3.675,s*.27,.86],[3.690,s*.27,.885],[3.690,s*.27,.925],[3.675,s*.27,.95],[3.64,s*.27,.95]],.012,0x8e2b22,6)});
    // Front axle: arched beam on a centre pin, lean link, steering rams and knuckles.
    prism([[-.72,.49],[-.50,.50],[-.20,.66],[.20,.66],[.50,.50],[.72,.49],[.72,.68],[.24,.90],[-.24,.90],[-.72,.68]].filter((_,i)=>![1,2,3,4].includes(i)),0,2.735,2.865,YEL2,.018);
    cyl([2.58,0,.955],[3.02,0,.955],.085,STEEL,14,.085,3);box(2.64,2.96,-.16,.16,.84,1.02,CHAR2,.02);
    both(s=>{
      prism([[2.70,.36],[2.90,.36],[2.93,.58],[2.90,.80],[2.70,.80],[2.67,.58]],1,s>0?.70:-.815,s>0?.815:-.70,CHAR2,.016);
      cyl([2.80,s*.745,.33],[2.80,s*.745,.83],.045,STEEL,10,.045,3);
      cyl([2.655,s*.12,.80],[2.655,s*.44,.69],.036,YEL2,10);cyl([2.655,s*.44,.69],[2.655,s*.70,.60],.018,CHROME,8);cyl([2.655,s*.70,.565],[2.655,s*.70,.64],.034,CHAR2,8,.034,3);
      tube([[2.64,s*.14,.83],[2.58,s*.12,.96],[2.52,s*.13,1.12],[2.42,s*.145,1.30]],.011,BLACK,5)
    });
    cyl([2.965,-.69,.74],[2.965,.69,.74],.022,STEEL,8);both(s=>box(2.90,2.985,s>0?.67:-.72,s>0?.72:-.67,.71,.77,CHAR2));
    // Headlamps and indicators on a cross bar over the nose.
    tube([[2.90,-.50,1.50],[2.90,-.38,1.56],[2.90,.38,1.56],[2.90,.50,1.50]],.020,CHAR2,8);both(s=>{beam([2.90,s*.10,1.28],[2.90,s*.16,1.56],.05,.018,CHAR2);box(2.86,2.97,Math.min(s*.27,s*.49),Math.max(s*.27,s*.49),1.585,1.735,CHAR,.018);lamp(2.975,s*.38,1.66,.056,1);box(2.88,2.96,Math.min(s*.50,s*.555),Math.max(s*.50,s*.555),1.60,1.70,AMBER,.01);tube([[2.86,s*.38,1.62],[2.78,s*.28,1.52],[2.70,s*.15,1.36]],.008,BLACK,5)});
    // Hydraulic lines clipped along the spine.
    both(s=>{for(const [h,r] of [[.055,.013],[.018,.011],[-.030,.013]])tube(Array.from({length:11},(_,i)=>{const q=spineAt(1.7+i*.72);return [q.p[0]+q.n[0]*h,s*(.130+r),q.p[1]+q.n[1]*h]}),r,h===.018?STEEL:BLACK,5);
      for(const t of [2.4,3.7,5,6.3,7.6]){const q=spineAt(t),e=h=>[q.p[0]+q.n[0]*h,s*.146,q.p[1]+q.n[1]*h];beam(e(-.055),e(.080),.016,.036,CHAR2)}});
    chips([[2.0,.02],[1.15,-.06],[.62,.05],[1.55,.09]],(u,v)=>{let t=4;for(let k=0;k<20;k++)t+=(spine(t)[0]-u)*1.6;const q=spineAt(t);return [q.p[0]+q.n[0]*v,.130,q.p[1]+q.n[1]*v]},[0,1,0],3);
    chips([[1.85,.04],[.95,.08],[1.35,-.07]],(u,v)=>{let t=4;for(let k=0;k<20;k++)t+=(spine(t)[0]-u)*1.6;const q=spineAt(t);return [q.p[0]+q.n[0]*v,-.130,q.p[1]+q.n[1]*v]},[0,-1,0],4)
  }
  // Fixed drawbar: a yoke and sleeve around the king post, hung from the saddle.
  function drawbar(){
    slot=0;
    prism(Array.from({length:10},(_,i)=>[.33*cos(TAU*(i+.5)/10),.36*sin(TAU*(i+.5)/10)]),2,1.225,1.325,YEL2,.014);
    cyl([0,0,1.205],[0,0,1.70],.165,YEL,20,.165,1);cyl([0,0,1.325],[0,0,1.375],.195,YEL2,20,.185,2);for(let k=0;k<8;k++){const a=TAU*(k+.5)/8;bolt([.255*cos(a),.255*sin(a),1.325],[0,0,1],.018)}
    both(s=>{beam([.16,s*.25,1.275],[2.34,s*.055,1.005],.085,.095,YEL);beam([1.05,s*.165,1.165],[1.05,0,1.165],.05,.06,YEL2)});
    cyl([2.30,0,1.00],[2.50,0,.985],.075,CHAR2,12);cyl([2.47,0,.985],[2.62,0,.975],.050,STEEL,10,.075);
    // Saddle over the spine with two lift cylinders and the side-shift ram.
    const q=spineAt(7.1),X=q.p[0],Z=q.p[1];
    prism([[-.20,-.20],[.20,-.20],[.20,.17],[.12,.235],[-.12,.235],[-.20,.17]].map(([y,z])=>[y,Z+z]),0,X-.075,X+.075,YEL2,.014);
    both(s=>{
      prism([[.18,-.02],[.52,.08],[.56,.14],[.52,.20],[.18,.16]].map(([y,z])=>[s*y,Z+z]),0,X-.045,X+.045,YEL2,.010);
      const a=[X,s*.50,Z+.14],b=[.10,s*.345,1.30],m=lerp(a,b,.60);
      cyl([X-.085,s*.50,Z+.14],[X+.085,s*.50,Z+.14],.034,STEEL,10,.034,3);cyl(add(a,mul(sub(a,b),.16)),m,.052,YEL,14);cyl(lerp(a,b,.575),lerp(a,b,.615),.060,CHAR2,14,.060,3);cyl(m,b,.026,CHROME,10);
      cyl([.03,s*.345,1.315],[.17,s*.345,1.315],.048,CHAR2,10,.048,3);
      tube([add(a,[.05,0,.12]),[X+.13,s*.42,Z+.26],[X+.10,s*.24,Z+.25],[X+.06,s*.14,Z+.14]],.011,BLACK,5);tube([add(m,[.055,0,.02]),[X+.12,s*.46,Z-.10],[X+.11,s*.30,Z-.05],[X+.05,s*.14,Z-.03]],.011,BLACK,5);
      box(X+.06,X+.14,Math.min(s*.22,s*.34),Math.max(s*.22,s*.34),Z+.19,Z+.29,CHAR,.016);face([[X+.1405,s*.235,Z+.205],[X+.1405,s*.325,Z+.205],[X+.1405,s*.325,Z+.275],[X+.1405,s*.235,Z+.275]],LENS,[1,0,0])
    });
    cyl([X-.06,-.30,Z-.10],[-.04,.04,1.50],.036,YEL2,10);cyl([-.02,.02,1.515],[-.10,.20,1.375],.020,CHROME,8)
  }

  // ------------------------------------------------------------------ blade assembly (joint 1)
  // Round parts are centred on x=0 y=0 so lift and yaw keep them inside the fixed sleeve.
  function blade(){
    slot=1;grime=.8;
    const prof=z=>{const t=(z-.02)/.60;return .075-.60*t*(1-t)+(t>.5?-.03*(t-.5)*2:0)},H=.605,W=1.775;
    const worn=p=>{const q=noise(p[0]*2+5,p[1]*2.3,p[2]*5.1);return blend(blend(YEL,0x8d8a82,step(.60,.36,p[2]+.16*(q-.5))),0x7a5c43,.45*step(.52,.85,noise(p[1]*1.3+9,p[2]*4,3)))};
    const zs=[.135,.20,.27,.35,.43,.50,.56,H],ny=14,Yv=i=>mix(-W,W,i/ny);
    const F=zs.map(z=>Array.from({length:ny+1},(_,i)=>[prof(z),Yv(i),z])),B=zs.map(z=>Array.from({length:ny+1},(_,i)=>[prof(z)-.026,Yv(i),z]));
    sheet(F,(k,i)=>worn(F[k][i]),()=>[1,0,0]);sheet(B,(k,i)=>shade(paint(B[k][i]),.94),()=>[-1,0,0]);
    both(s=>{for(let k=0;k+1<zs.length;k++){const a=prof(zs[k]),b=prof(zs[k+1]);face([[a,s*W,zs[k]],[b,s*W,zs[k+1]],[b-.026,s*W,zs[k+1]],[a-.026,s*W,zs[k]]],BARE,[0,s,0])}});
    prism([[prof(H)+.004,H-.012],[prof(H)+.004,H+.010],[prof(H)-.042,H+.010],[prof(H)-.042,H-.012]],1,-W,W,YEL2);                       // top stiffener
    // Bolted cutting edge in three lengths with end bits; its lower lip is the z=0 datum.
    for(const [a,b,c] of [[-1.775,-1.555,0x6c6963],[-1.555,0,0x8f8c85],[0,1.555,0x85827b],[1.555,1.775,0x6c6963]]){
      prism([[.080,0],[.092,.003],[-.028,.172],[-.042,.165],[.062,0]],1,a,b,c);const n=b-a>1?7:2;for(let k=0;k<n;k++){const y=mix(a,b,(k+.5)/n);bolt([.030,y,.090],unit([.169,0,.120]),.019,0x55514b)}
    }
    // Slide rails, ribs and side-shift cylinder behind the board.
    for(const z of [.215,.500])prism([[prof(z)-.024,z-.035],[prof(z)-.066,z-.022],[prof(z)-.066,z+.022],[prof(z)-.024,z+.035]],1,-1.42,1.42,z<.3?STEEL:shade(STEEL,.85));
    for(const y of [-1.60,-.98,.98,1.60]){const R=zs.map(z=>[prof(z)-.024,z]);for(let k=0;k+1<R.length;k++){const [a,u]=R[k],[b,v]=R[k+1];for(const t of [-1,1])face([[a,y+t*.011,u],[b,y+t*.011,v],[b-.045,y+t*.011,v],[a-.045,y+t*.011,u]],YEL2,[0,t,0]);face([[a-.045,y-.011,u],[b-.045,y-.011,v],[b-.045,y+.011,v],[a-.045,y+.011,u]],YEL2,[-1,0,0])}}
    cyl([-.185,-.62,.355],[-.185,.40,.355],.038,YEL2,12);cyl([-.185,.40,.355],[-.185,1.24,.355],.019,CHROME,10);box(-.215,-.085,1.22,1.27,.30,.41,CHAR2);box(-.215,-.120,-.67,-.60,.30,.41,CHAR2);
    // Arms from the circle, blade-pitch links and shoes riding on the rails.
    both(s=>{const y=s*.52,w=.030;
      prism([[-.46,.700],[.10,.700],[-.30,.550]],1,y-w,y+w,YEL);prism([[-.30,.61],[-.135,.61],[-.135,.20],[-.205,.17],[-.245,.24]],1,y-w*.9,y+w*.9,YEL,.010);
      for(const z of [.215,.500])box(prof(z)-.105,prof(z)-.050,y-.085,y+.085,z-.055,z+.055,CHAR2,.012);
      cyl([-.235,y-s*.05,.235],[-.235,y+s*.055,.235],.030,STEEL,10,.030,3);cyl([-.40,y-s*.075,.655],[-.225,y-s*.075,.445],.028,YEL2,10);cyl([-.225,y-s*.075,.445],[-.165,y-s*.075,.375],.015,CHROME,8)
    });
    // Circle: toothed ring, web plates, hub and king post.
    const N=40,z0=.700,z1=.785,ro=.600,ri=.480,ring=(r,z)=>Array.from({length:N+1},(_,i)=>[r*cos(TAU*i/N),r*sin(TAU*i/N),z]);
    sheet([ring(ro,z0),ring(ro,z1)],YEL2,p=>[p[0],p[1],0]);sheet([ring(ri,z0),ring(ri,z1)],shade(YEL2,.8),p=>[-p[0],-p[1],0]);sheet([ring(ri,z1),ring(ro,z1)],BARE,()=>[0,0,1]);sheet([ring(ri,z0),ring(ro,z0)],shade(YEL2,.6),()=>[0,0,-1]);
    for(let k=0;k<48;k++){const a=TAU*k/48,g=.040,q=(r,e,z)=>[r*cos(a+e),r*sin(a+e),z],A=[q(ro-.002,-g,0),q(ro+.030,-g*.5,0),q(ro+.030,g*.5,0),q(ro-.002,g,0)],h=z=>A.map(p=>[p[0],p[1],z]),L=h(.712),T=h(.765),o=[cos(a),sin(a),0];face(T,STEEL,[0,0,1]);for(let i=0;i<3;i++)face([L[i],L[i+1],T[i+1],T[i]],i===1?STEEL:shade(STEEL,.75),add(o,[[sin(a),-cos(a),0],[0,0,0],[-sin(a),cos(a),0]][i]))}
    for(let k=0;k<4;k++){const a=PI/4+PI/2*k;beam([.14*cos(a),.14*sin(a),.745],[.50*cos(a),.50*sin(a),.745],.12,.055,YEL2)}
    cyl([0,0,.690],[0,0,.815],.205,YEL,20,.190,3);cyl([0,0,.815],[0,0,1.36],.125,CHROME,20,.125,2);cyl([0,0,.815],[0,0,.850],.150,CHAR2,18,.142,2);
    cyl([.345,.10,.785],[.345,.10,.825],.070,CHAR2,12,.062,2);cyl([.345,.10,.825],[.345,.10,.845],.040,BLACK,10);                      // circle drive motor
    chips([[-1.30,.52],[-.62,.56],[.35,.53],[1.05,.55],[1.50,.50]],(u,v)=>[prof(v),u,v],[1,0,0],6);
  }

  // ------------------------------------------------------------------ cab
  const PB=[[-.20,.40],[-.50,.665],[-1.42,.665]],PT=[[-.275,.385],[-.53,.635],[-1.42,.625]],Z0=1.20,Z1=2.86;
  const plan=(i,z)=>{const m=i>2,k=m?5-i:i,t=clamp((z-1.5)/(Z1-1.5),0,1),x=mix(PB[k][0],PT[k][0],t),y=mix(PB[k][1],PT[k][1],t);return [x,m?-y:y,z]};   // corners 0..5 run front-left, left, rear-left, rear-right, right, front-right
  function wall(i,j,sill,split){
    const C=[-.8,0,2],P=(t,z,d=0)=>{const a=plan(i,z),b=plan(j,z),n=unit([a[1]-b[1],b[0]-a[0],0]),p=lerp(a,b,t),o=dot(n,sub(p,C))<0?-1:1;return [p[0]-n[0]*o*d,p[1]-n[1]*o*d,z]},mid=P(.5,2),o=unit([mid[0]-C[0]*(abs(mid[1])<.1?1:0)-(abs(mid[1])<.1?0:mid[0]-(i===0||i===4?.10:0)),abs(mid[1])<.1?0:mid[1],0]);
    const L=Math.hypot(...sub(P(1,2),P(0,2))),e=.052/L,top=Z1-.075,quad=(t0,t1,z0,z1,c,d=0)=>face([P(t0,z0,d),P(t1,z0,d),P(t1,z1,d),P(t0,z1,d)],c,o);
    if(sill>1.5){quad(0,1,Z0,1.5,[0,0,0,0].map(()=>rgb(YEL)));quad(0,1,1.5,sill,YEL)}else quad(0,1,Z0,sill,YEL);
    const zs=[sill,mix(sill,top,.5),top],spans=split?[[e,split-e*.45],[split+e*.45,1-e]]:[[e,1-e]];
    let a=0;for(const [u,v] of [...spans,[1,1]]){quad(a,u,sill,Z1,CHAR2);a=v}
    for(const [u,v] of spans){
      quad(u,v,top,Z1,CHAR2);const q=(t,z)=>P(t,z,.026),h=.018/L;
      for(let k=0;k<2;k++){face([q(u,zs[k]),q(v,zs[k]),q(v,zs[k+1]),q(u,zs[k+1])],[k?.95:.8,k?.95:.8,k?1.25:.95,k?1.25:.95].map(m=>rgb(shade(GLASS,m))),o)}
      for(const [A,B,t] of [[[u,sill],[u,top],1],[[v,sill],[v,top],-1]]){face([P(...A),P(...B),q(...B),q(...A)],BLACK,mul(sub(P(1,2),P(0,2)),t));quad(t>0?u:v-h,t>0?u+h:v,sill,top,BLACK,.020)}
      face([P(u,sill),P(v,sill),q(v,sill),q(u,sill)],shade(CHAR2,1.1),[0,0,1]);face([P(u,top),P(v,top),q(v,top),q(u,top)],BLACK,[0,0,-1]);quad(u,v,sill,sill+.018,BLACK,.020)
    }
    return P
  }
  function cab(){
    slot=0;
    face([0,1,2,3,4,5].map(i=>plan(i,Z0)),CHAR,[0,0,-1]);
    const front=wall(5,0,1.76),ql=wall(0,1,1.50),left=wall(1,2,1.46,.76);wall(2,3,2.04,.5);const right=wall(3,4,1.46,.24);wall(4,5,1.50);
    // Roof: overhanging cap, raised crown, lamps and beacon.
    const R=(g,f)=>[[f-.03,.44+g],[-.47+g,.715+g],[-1.49-g,.700+g],[-1.49-g,-.700-g],[-.47+g,-.715-g],[f-.03,-.44-g]];
    prism(R(0,-.12),2,2.858,2.955,YEL,.026);prism(R(-.10,-.24),2,2.955,2.995,shade(YEL,1.05),.018);
    for(const y of [-.36,-.14,.14,.36]){box(-.165,-.085,y-.062,y+.062,2.868,2.945,CHAR,.016);face([[-.0845,y-.050,2.880],[-.0845,y+.050,2.880],[-.0845,y+.050,2.933],[-.0845,y-.050,2.933]],LENS,[1,0,0])}
    both(s=>{box(-1.555,-1.49,Math.min(s*.48,s*.62),Math.max(s*.48,s*.62),2.868,2.945,CHAR,.016);face([[-1.5555,s*.495,2.88],[-1.5555,s*.605,2.88],[-1.5555,s*.605,2.933],[-1.5555,s*.495,2.933]],LENS,[-1,0,0])});
    cyl([-1.10,.30,2.995],[-1.10,.30,3.025],.066,CHAR,12);cyl([-1.10,.30,3.025],[-1.10,.30,3.105],.053,AMBER,12,.044);cyl([-1.10,.30,3.105],[-1.10,.30,3.118],.044,AMBER,12,.018);
    box(-1.36,-.86,-.50,.08,2.985,3.048,shade(YEL2,.95),.014);for(let k=0;k<5;k++)box(-1.28+k*.08,-1.24+k*.08,-.42,0,3.048,3.054,CHAR,0,'a');                       // air-conditioning pack
    // Wipers, doors, handles, rails and mirrors.
    tube([front(.5,1.80,-.02),front(.40,2.05,-.028),front(.30,2.24,-.024)],.007,BLACK,5);beam(front(.30,2.02,-.022),front(.30,2.48,-.022),.012,.018,BLACK);
    both(s=>{
      const D=(x,z,d=0)=>{const w=s>0?left:right,t=(x-plan(1,z)[0])/(plan(2,z)[0]-plan(1,z)[0]);return w(s>0?t:1-t,z,-d)},o=[0,s,0];
      for(const [a,b] of [[[-.56,1.25],[-.56,2.80]],[[-1.205,1.25],[-1.205,2.80]]])face([D(a[0]-.005,a[1],.002),D(a[0]+.005,a[1],.002),D(b[0]+.005,b[1],.002),D(b[0]-.005,b[1],.002)],0x161717,o);
      face([D(-1.20,1.245,.002),D(-.56,1.245,.002),D(-.56,1.255,.002),D(-1.20,1.255,.002)],0x161717,o);face([D(-1.14,1.275,.002),D(-.62,1.275,.002),D(-.62,1.345,.002),D(-1.14,1.345,.002)],shade(YEL2,.86),o);
      const hY=s*.667;box(-.72,-.60,Math.min(hY,hY+s*.010),Math.max(hY,hY+s*.010),1.385,1.44,CHAR2);box(-.705,-.615,Math.min(hY+s*.018,hY+s*.034),Math.max(hY+s*.018,hY+s*.034),1.402,1.422,CHROME);for(const x of [-.70,-.62])box(x-.007,x+.007,Math.min(hY,hY+s*.02),Math.max(hY,hY+s*.02),1.404,1.420,CHROME);
      for(const z of [1.34,2.62]){const p=D(-1.222,z);box(-1.248,-1.196,Math.min(p[1],p[1]+s*.022),Math.max(p[1],p[1]+s*.022),z-.045,z+.045,CHAR2)}
      tube([[-.475,s*.655,1.42],[-.455,s*.725,1.45],[-.470,s*.725,1.95],[-.500,s*.710,2.42],[-.52,s*.645,2.45]],.014,CHROME,7);tube([[-1.335,s*.655,1.30],[-1.335,s*.725,1.33],[-1.335,s*.720,2.10],[-1.335,s*.650,2.14]],.014,CHROME,7);
      // Mirror on a tubular bracket.
      tube([[-.36,s*.53,1.98],[-.24,s*.80,2.00],[-.20,s*1.02,2.06],[-.20,s*1.02,2.52],[-.28,s*.78,2.62],[-.40,s*.54,2.62]],.011,CHAR2,7);
      box(-.262,-.205,s*1.02-.085,s*1.02+.085,2.14,2.48,CHAR,.018);face([[-.2625,s*1.02-.064,2.162],[-.2625,s*1.02+.064,2.162],[-.2625,s*1.02+.064,2.458],[-.2625,s*1.02-.064,2.458]],[rgb(0x6d7f88),rgb(0x6d7f88),rgb(0xa7b5ba),rgb(0xa7b5ba)],[-1,0,0]);
      // Stairs: two grated treads on side plates, then the engine-side walkway.
      for(const [z,x0,x1,a,b] of [[.70,-1.01,-.81,.68,.95],[.955,-1.01,-.80,.66,.95]]){box(x0,x1,Math.min(s*a,s*b),Math.max(s*a,s*b),z,z+.028,CHAR2);for(let i=0;i<5;i++){const y=s*(a+.035+i*.050);box(x0+.015,x1-.015,y-.010,y+.010,z+.028,z+.036,STEEL,0,'ab')}face([[x1+.001,s*(a+.02),z+.006],[x1+.001,s*(b-.02),z+.006],[x1+.001,s*(b-.02),z+.022],[x1+.001,s*(a+.02),z+.022]],0xb9a24c,[1,0,0])}
      for(const x of [-1.000,-.820])beam([x,s*.80,.715],[x,s*.66,1.22],.016,.055,CHAR2)
    });
    chips([[-.80,1.36],[-1.30,1.28],[-.60,1.31]],(u,v)=>[u,.665,v],[0,1,0],8);chips([[-.95,1.37],[-.55,1.40]],(u,v)=>[u,-.665,v],[0,-1,0],9)
  }

  // ------------------------------------------------------------------ rear frame, tandems and engine
  function rear(){
    slot=0;
    // Under-cab box, articulation hinge and steering rams.
    prism([[-1.36,1.00],[-.70,1.00],[-.50,1.205],[-1.36,1.205]],1,-.20,.20,YEL2,.016);
    for(const z of [.86,1.08])prism([[-1.62,-.20],[-1.28,-.13],[-1.24,0],[-1.28,.13],[-1.62,.20]],2,z,z+.05,YEL2,.010);cyl([-1.36,0,.82],[-1.36,0,1.19],.055,STEEL,14,.055,3);
    both(s=>{cyl([-1.72,s*.36,.98],[-1.28,s*.27,1.03],.036,YEL2,10);cyl([-1.28,s*.27,1.03],[-1.02,s*.22,1.06],.018,CHROME,8);
      box(-3.80,-1.56,Math.min(s*.28,s*.38),Math.max(s*.28,s*.38),.80,1.05,CHAR,.018);
      // Tandem chain case with covers, oscillating on the axle.
      prism([[-3.02,.385],[-1.46,.385],[-1.335,.48],[-1.31,.60],[-1.37,.73],[-1.50,.79],[-2.98,.79],[-3.11,.73],[-3.17,.60],[-3.145,.48]],1,Math.min(s*.60,s*.805),Math.max(s*.60,s*.805),YEL2,.022);
      cyl([-2.24,s*.36,.60],[-2.24,s*.62,.60],.175,CHAR2,16,.20,2);cyl([-2.24,s*.803,.60],[-2.24,s*.825,.60],.135,YEL,16,.128,2);for(let k=0;k<6;k++){const a=TAU*k/6;bolt([-2.24+.098*cos(a),s*.825,.60+.098*Math.sin(a)],[0,s,0],.012)}
      for(const x of [-2.62,-1.86]){cyl([x,s*.80,.68],[x,s*.816,.68],.030,STEEL,6)}
      tube([[-2.10,s*.40,.86],[-1.98,s*.56,.90],[-1.80,s*.60,.80]],.010,BLACK,5)
    });
    box(-2.46,-2.02,-.40,.40,.44,.80,CHAR2,.04);box(-3.55,-1.62,-.27,.27,.66,.86,shade(CHAR,.9),.03);
    // Engine hood: crowned skin falling to the radiator.
    const H=[[-1.425,.500,1.990],[-1.90,.505,1.985],[-2.45,.505,1.960],[-2.95,.500,1.915],[-3.35,.490,1.850],[-3.60,.475,1.775],[-3.70,.460,1.715]];
    const sect=([x,w,t])=>{const r=.11,P=[[x,w,1.05],[x,w,1.32],[x,w,1.60],[x,w,t-r]];for(let i=1;i<=3;i++){const a=PI/2*i/3;P.push([x,w-r+r*cos(a),t-r+r*Math.sin(a)-.012])}P.push([x,w*.4,t+.004],[x,0,t+.008]);return [...P,...P.slice(0,-1).reverse().map(([a,b,c])=>[a,-b,c])]};
    const HR=H.map(sect);skin(HR,p=>[.02,p[1],(p[2]-1.5)*1.4]);const wide=x=>{let k=0;while(k<H.length-2&&H[k+1][0]>x)k++;const t=(x-H[k][0])/(H[k+1][0]-H[k][0]);return [mix(H[k][1],H[k+1][1],t),mix(H[k][2],H[k+1][2],t)]};
    both(s=>{
      const at=(x,z,d=0)=>[x,s*(wide(x)[0]+d),z],o=[0,s,0],strip=(x,X,z,Z,c,d=.002)=>face([at(x,z,d),at(X,z,d),at(X,Z,d),at(x,Z,d)],c,o);
      for(const x of [-1.50,-2.14,-2.80,-3.42])strip(x-.004,x+.004,1.10,1.82,0x1c1c1a);for(const [a,b] of [[-1.50,-2.14],[-2.14,-2.80],[-2.80,-3.42]]){strip(b,a,1.096,1.104,0x1c1c1a);strip(b,a,1.816,1.824,0x1c1c1a);
        const c=(a+b)/2;box(c-.035,c+.035,Math.min(s*.500,s*.520),Math.max(s*.500,s*.520),1.745,1.785,CHAR2)}
      // Pressed louvre banks, dark behind.
      for(const [x0,n,z0,z1] of [[-2.08,8,1.24,1.64],[-2.74,8,1.24,1.64],[-3.34,6,1.30,1.58]]){strip(x0-.015,x0+n*.066+.005,z0-.012,z1+.012,0x1e1f1e,.0022);for(let k=0;k<n;k++){const x=x0+k*.066,y=wide(x)[0];plate([[x,s*(y+.004),z0],[x+.044,s*(y+.024),z0],[x+.044,s*(y+.024),z1],[x,s*(y+.004),z1]],paint,[-.4,s,0]);face([[x+.044,s*(y+.024),z0],[x+.044,s*y,z0],[x+.044,s*y,z1],[x+.044,s*(y+.024),z1]],shade(YEL2,.6),[1,0,0]);face([[x,s*(y+.004),z1],[x+.044,s*(y+.024),z1],[x+.044,s*y,z1]],YEL,[0,0,1])}}
      // Walkway with open grating and toe edge, clear of the tyres.
      const a=.515,b=1.00;box(-3.44,-1.46,Math.min(s*(b-.03),s*b),Math.max(s*(b-.03),s*b),1.215,1.275,CHAR2);box(-3.44,-1.46,Math.min(s*a,s*(a+.03)),Math.max(s*a,s*(a+.03)),1.215,1.255,CHAR2);for(let k=0;k<20;k++){const x=-3.42+k*.1025;box(x,x+.030,Math.min(s*(a+.03),s*(b-.03)),Math.max(s*(a+.03),s*(b-.03)),1.225,1.252,k%5?STEEL:CHAR2,0,'')}
      for(const x of [-1.62,-2.42,-3.28])beam([x,s*.36,1.02],[x,s*.94,1.215],.05,.05,CHAR2);
      tube([[-1.62,s*.505,1.87],[-1.64,s*.575,1.90],[-2.50,s*.575,1.885],[-3.18,s*.565,1.80],[-3.20,s*.495,1.77]],.014,CHAR2,7);
      tube([[-3.40,s*.985,1.27],[-3.40,s*.985,1.80],[-3.34,s*.985,1.86],[-2.72,s*.985,1.86],[-2.66,s*.985,1.80],[-2.66,s*.985,1.27]],.016,YEL,7);tube([[-3.40,s*.985,1.56],[-2.66,s*.985,1.56]],.012,YEL,6);
      chips([[-1.66,1.50],[-1.80,1.20],[-2.45,1.15],[-3.05,1.70],[-1.95,1.74],[-2.98,1.16]],(u,v)=>at(u,v),o,s>0?12:13)
    });
    // Rear end: radiator guard, fan ring, counterweight bumper, lamps and hitch.
    const X=-3.70,gy=.370,gz=[1.12,1.62],E=HR[H.length-1].map(p=>[p[1],p[2]]);
    for(let k=0;k+1<E.length;k++){const n=p=>[clamp(p[0],-gy,gy),clamp(p[1],...gz)],P=[E[k],E[k+1],n(E[k+1]),n(E[k])].filter((p,i,L)=>Math.hypot(p[0]-L[(i+3)%L.length][0],p[1]-L[(i+3)%L.length][1])>1e-6);if(P.length>2)face(P.map(([y,z])=>[X,y,z]),shade(YEL,.94),[-1,0,0])}
    face([[X,-.460,1.05],[X,.460,1.05],[X,gy,gz[0]],[X,-gy,gz[0]]],shade(YEL,.94),[-1,0,0]);face([[X+.07,-gy,gz[0]],[X+.07,gy,gz[0]],[X+.07,gy,gz[1]],[X+.07,-gy,gz[1]]],0x101212,[-1,0,0]);
    for(const [a,b,o] of [[[-gy,gz[0]],[-gy,gz[1]],[0,1,0]],[[gy,gz[0]],[gy,gz[1]],[0,-1,0]],[[-gy,gz[0]],[gy,gz[0]],[0,0,1]],[[-gy,gz[1]],[gy,gz[1]],[0,0,-1]]])face([[X,...a],[X,...b],[X+.07,...b],[X+.07,...a]],shade(YEL2,.6),o);
    {const n=20,c=[0,1.37],r=(x,q)=>Array.from({length:n+1},(_,i)=>[x,c[0]+q*cos(TAU*i/n),c[1]+q*Math.sin(TAU*i/n)]);sheet([r(X+.066,.235),r(X+.020,.225)],CHAR2,p=>[-.3,-p[1],c[1]-p[2]]);for(let k=0;k<6;k++){const a=TAU*k/6,q=(r,e,x)=>[x,r*cos(a+e),1.37+r*Math.sin(a+e)];face([q(.05,-.3,X+.06),q(.21,-.18,X+.060),q(.21,.22,X+.034),q(.05,.5,X+.04)],0x34393a,[-1,0,0])}cyl([X+.065,0,1.37],[X+.026,0,1.37],.055,CHAR2,12)}
    for(let k=0;k<11;k++){const y=-gy+.034+k*.0604;box(X-.004,X+.010,y-.006,y+.006,gz[0],gz[1],CHAR2)}for(const z of [1.245,1.37,1.495])box(X-.012,X-.002,-gy,gy,z-.008,z+.008,CHAR2);
    prism([[-3.66,-.62],[-3.98,-.62],[-4.055,-.50],[-4.055,.50],[-3.98,.62],[-3.66,.62]],2,.70,1.04,YEL2,.024);prism([[-3.66,-.60],[-3.96,-.60],[-4.03,-.49],[-4.03,.49],[-3.96,.60],[-3.66,.60]],2,1.04,1.048,STEEL);
    for(let k=0;k<10;k++){const y=-.45+k*.09;face([[-4.0565,y,.735],[-4.0565,y+.09,.735],[-4.0565,y+.09,.800],[-4.0565,y,.800]],k%2?WHITE:RED,[-1,0,0])}
    both(s=>{box(-4.062,-4.050,Math.min(s*.25,s*.47),Math.max(s*.25,s*.47),.855,.985,BLACK);for(const [y,c] of [[.415,RED],[.305,AMBER]]){cyl([-4.060,s*y,.92],[-4.070,s*y,.92],.044,STEEL,12,.042,0);cyl([-4.066,s*y,.92],[-4.076,s*y,.92],.038,c,12,.029,2)}
      tube([[-3.94,s*.565,1.045],[-3.94,s*.565,1.42],[-3.90,s*.555,1.47],[-3.74,s*.50,1.47]],.015,YEL,7);lamp(-3.74,s*.395,1.725,.040,-1)});
    box(-4.085,-4.05,-.10,.10,.80,.96,CHAR2,.012);cyl([-4.072,0,.765],[-4.072,0,.995],.022,STEEL,10,.022,3);
    // On top: exhaust, intake pre-cleaner, filler caps.
    const ex=-2.22,ey=.20;cyl([ex,ey,1.955],[ex,ey,1.995],.105,CHAR,16,.098,2);cyl([ex,ey,1.99],[ex,ey,2.36],.075,0x6a5a4c,16,.075,2);cyl([ex,ey,2.35],[ex,ey,2.40],.075,0x6a5a4c,16,.046,0);tube([[ex,ey,2.38],[ex,ey,2.60],[ex-.015,ey,2.68],[ex-.06,ey,2.75],[ex-.13,ey,2.79]],.043,0x8c8a84,12);cyl([ex-.122,ey,2.786],[ex-.136,ey,2.793],.044,0x171514,12,.040,2);
    for(let r=0;r<4;r++)for(let k=0;k<9;k++){const a=TAU*(k+(r%2?.5:0))/9,q=.0758,d=.16,z=2.05+r*.07;face([[ex+q*cos(a-d),ey+q*Math.sin(a-d),z],[ex+q*cos(a+d),ey+q*Math.sin(a+d),z],[ex+q*cos(a+d),ey+q*Math.sin(a+d),z+.042],[ex+q*cos(a-d),ey+q*Math.sin(a-d),z+.042]],0x292623,[cos(a),Math.sin(a),0])}
    cyl([-2.62,-.20,1.93],[-2.62,-.20,2.17],.050,CHAR2,12);cyl([-2.62,-.20,2.17],[-2.62,-.20,2.20],.060,CHAR,14,.098,0);cyl([-2.62,-.20,2.20],[-2.62,-.20,2.31],.098,0x3a4143,14,.090);cyl([-2.62,-.20,2.31],[-2.62,-.20,2.335],.090,CHAR,14,.05);
    cyl([-3.15,.22,1.875],[-3.15,.22,1.925],.048,CHAR2,12,.044);cyl([-3.42,0,1.815],[-3.42,0,1.865],.042,STEEL,12,.038);
    for(const [x,X] of [[-1.60,-2.02],[-2.78,-3.00]]){const z=wide((x+X)/2)[1]+.010;for(let k=0;k<5;k++)box(X,x,-.12+k*.055,-.095+k*.055,z-.02,z+.006,CHAR2)}
  }

  grime=1.35;frame();drawbar();blade();grime=1.35;cab();rear();
  wheel(2,2.80,1,true);wheel(3,2.80,-1,true);wheel(4,-1.60,1,false);wheel(5,-1.60,-1,false);wheel(6,-2.88,1,false);wheel(7,-2.88,-1,false);
  return {vertices:new Float32Array(V),indices:new Uint32Array(I)}
}
