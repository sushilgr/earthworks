// Open-front push-wall bunker for a waterfront recycling depot: precast blocks, steel nosings,
// one hazard band per wall end and a control pedestal on the back wall. Static indexed mesh.
// Local metres, z=0 ground, open on +X. Clear inside: x > -2.95, |y| < 2.35.
// Vertices: position, normal, sRGB 0..1, slot (always 9). Counter-clockwise triangles.
// No slab: the walls have no underside. The result is built once and shared.
let built;
export function buildReceiving(){return built??=build()}

function build(){
  const V=[],I=[],PI=Math.PI,TAU=PI*2,SLOT=9,TOP=1.325;
  const CONC=0x8d897e,WARM=0x948873,COOL=0x7f8280,AGG=0xa49a88,DEEP=0x211f1b,DAMP=0x55564b,MOSS=0x565a40,SOIL=0x7b6850,RUST=0x77482c,RUST2=0x5a3a28,
    STEEL=0x6a6863,WORN=0x8d8a83,BLACK=0x242422,YELLOW=0xb08f35,BOX=0x5d6763,CHAR=0x2d3030;
  const clamp=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,step=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
  const rgb=c=>Array.isArray(c)?c:[(c>>16)/255,(c>>8&255)/255,(c&255)/255],tint=(a,b,t)=>{a=rgb(a);b=rgb(b);return a.map((v,i)=>mix(v,b[i],t))},shade=(c,k)=>rgb(c).map(v=>clamp(v*k,0,1));
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l]};
  let state=0x51ab3e7d;const die=()=>{state=Math.imul(state^(state>>>15),state|1);state^=state+Math.imul(state^(state>>>7),state|61);return ((state^(state>>>14))>>>0)/4294967296},span=(a,b)=>a+(b-a)*die();
  const cell=(x,y,z)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1274126177);h=Math.imul(h^(h>>>13),1103515245);return ((h^(h>>>16))>>>0)/4294967296};
  const noise=(x,y,z)=>{const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),s=v=>v*v*(3-2*v),a=s(x-X),b=s(y-Y),c=s(z-Z);let r=0;for(let i=0;i<8;i++)r+=cell(X+(i&1),Y+(i>>1&1),Z+(i>>2))*(i&1?a:1-a)*(i&2?b:1-b)*(i&4?c:1-c);return r};
  // Flat convex polygon; c is one colour or one per vertex, out picks the winding.
  function face(P,c,out){
    let n=[0,0,0];for(let i=2;i<P.length;i++)n=add(n,cross(sub(P[i-1],P[0]),sub(P[i],P[0])));
    if(Math.hypot(...n)<1e-10)return;
    const many=Array.isArray(c)&&typeof c[0]!=='number';let C=P.map((_,i)=>rgb(many?c[i]:c));
    if(dot(n,out)<0){P=[...P].reverse();C.reverse();n=mul(n,-1)}
    n=unit(n);const b=V.length/10;P.forEach((p,i)=>V.push(...p,...n,...C[i],SLOT));
    for(let i=2;i<P.length;i++)if(Math.hypot(...cross(sub(P[i-1],P[0]),sub(P[i],P[0])))>1e-9)I.push(b,b+i-1,b+i)
  }

  // ---------------------------------------------------------------- small parts
  // Weathered steel: rust gathers low and in patches.
  const steel=(p,base=STEEL,k=1)=>{const q=noise(p[0]*7+3,p[1]*7+8,p[2]*6+1);return shade(tint(tint(base,RUST,clamp((q-.36)*1.8,0,.72)),RUST2,.45*step(.5,0,p[2])),k*(.9+.2*q))};
  const paintOf=c=>{const k=typeof c==='function'?c:rgb(c);return typeof c==='function'?c:()=>k};
  function prism(poly,axis,a,b,c,skip='',bevel=0){
    const n=poly.length,at=(p,w)=>axis===0?[w,p[0],p[1]]:axis===1?[p[0],w,p[1]]:[p[0],p[1],w],g=[0,1].map(k=>poly.reduce((s,p)=>s+p[k],0)/n),mid=at(g,(a+b)/2),f=paintOf(c);
    const In=bevel?poly.map(p=>p.map((v,k)=>v+Math.sign(g[k]-v)*Math.min(bevel,Math.abs(g[k]-v)))):poly,go=Q=>face(Q,Q.map(p=>f(p)),sub(mul(Q.reduce(add),1/Q.length),mid));
    if(!skip.includes('a'))go(In.map(p=>at(p,a)));if(!skip.includes('b'))go(In.map(p=>at(p,b)));
    for(let i=0;i<n;i++){const j=(i+1)%n;go([at(poly[i],a),at(poly[j],a),at(poly[j],b-bevel),at(poly[i],b-bevel)]);if(bevel)go([at(poly[i],b-bevel),at(poly[j],b-bevel),at(In[j],b),at(In[i],b)])}
  }
  const box=(x0,x1,y0,y1,z0,z1,c,skip='',bevel=0)=>prism([[y0,z0],[y1,z0],[y1,z1],[y0,z1]],0,x0,x1,c,skip,bevel);
  function bar(a,b,r,c,n=6,R=r,cap=2,open=1){                     // smooth round bar or cone
    const d=unit(sub(b,a)),u=unit(cross(Math.abs(d[2])>.9?[1,0,0]:[0,0,1],d)),v=cross(d,u),f=paintOf(c),q=V.length/10,m=Math.round(n*open),l=Math.hypot(...sub(b,a));
    const ring=(o,s)=>Array.from({length:n},(_,i)=>add(o,add(mul(u,s*Math.cos(TAU*i/n)),mul(v,s*Math.sin(TAU*i/n)))));
    for(let i=0;i<=m;i++){const h=TAU*i/n,e=add(mul(u,Math.cos(h)),mul(v,Math.sin(h))),N=unit(add(e,mul(d,(r-R)/l)));for(const [o,s] of [[a,r],[b,R]]){const p=add(o,mul(e,s));V.push(...p,...N,...rgb(f(p)),SLOT)}}
    for(let i=0;i<m;i++){const k=q+i*2;I.push(k,k+2,k+3,k,k+3,k+1)}
    if(cap&1)face(ring(a,r),c==null?0:f(a),mul(d,-1));if(cap&2)face(ring(b,R),f(b),d)
  }
  function tube(path,r,c,n=6){
    const m=path.length,q=V.length/10,f=paintOf(c);let u=null;
    path.forEach((p,k)=>{const d=unit(sub(path[Math.min(m-1,k+1)],path[Math.max(0,k-1)]));u=u?unit(sub(u,mul(d,dot(u,d)))):unit(cross(Math.abs(d[2])>.9?[1,0,0]:[0,0,1],d));const v=cross(d,u);
      for(let i=0;i<=n;i++){const h=TAU*i/n,e=add(mul(u,Math.cos(h)),mul(v,Math.sin(h))),P=add(p,mul(e,r));V.push(...P,...e,...rgb(f(P)),SLOT)}});
    for(let k=0;k+1<m;k++)for(let i=0;i<n;i++){const a=q+k*(n+1)+i,b=a+n+1;I.push(a,a+1,b+1,a,b+1,b)}
  }
  const bolt=(p,d,r=.013,h=.009)=>bar(p,add(p,mul(d,h)),r,p=>steel(p,0x4e4a45),4,r*.72,2);

  // ---------------------------------------------------------------- precast blocks
  // Wall frame: u along the wall, d outward from the inside face, z up.
  const walls=[
    {len:[-3.28,3.28],T:.362,at:([u,d,z])=>[u,2.362+d,z],n:5,end:true,id:1},
    {len:[-3.28,3.28],T:.362,at:([u,d,z])=>[u,-2.362-d,z],n:5,end:true,id:2},
    {len:[-2.362,2.362],T:.295,at:([u,d,z])=>[-2.965-d,u,z],n:4,end:false,id:3}];
  const nosings=[[0,[-1.58,.34]],[0,[1.05,3.20]],[1,[-2.86,-.98]],[1,[.62,2.44]],[2,[-2.28,-.52]],[2,[.22,2.20]]];
  const dir=(W,v)=>sub(W.at(v),W.at([0,0,0]));
  function concrete(W,l,tone){                                    // l = [u,d,z] in the wall frame
    const p=W.at(l),q=noise(p[0]*1.7+11,p[1]*1.7+5,p[2]*2.3+7),r=noise(p[0]*6.1,p[1]*6.1+9,p[2]*6.7),inside=l[1]<W.T*.4,z=l[2];
    let c=shade(tint(CONC,tone.hue>.5?WARM:COOL,Math.abs(tone.hue-.5)*1.1),tone.k*(.86+.18*q+.12*r));
    if(inside){c=tint(c,SOIL,.62*step(1.05,.08,z+.35*(q-.5)));c=tint(c,0xa29c8f,.22*step(.62,.8,r)*step(.2,.5,z))}
    else{c=tint(c,DAMP,.60*step(.55,0,z+.3*(q-.5)));c=tint(c,MOSS,.40*step(.5,.75,q)*step(.75,.1,z))}
    return tint(c,0x4a4841,.34*step(1.12,TOP,z)*(.35+q))          // soot and run-off under the top edge
  }
  function block(W,u0,u1,z0,z1,first,last,stains){
    const tone={k:span(.88,1.07),hue:die()},top=z1>TOP-.01,ends=[W.end&&first,W.end&&last],lo=[u0,span(0,.005),z0],hi=[u1,W.T+span(-.006,.004),z1];
    // Visible faces as [axis, side]: inside d-, outside d+, top z+, wall ends u-/u+.
    const seen=(a,s)=>a===1||(a===2?s===1&&top:ends[s]),anyEnd=ends[0]||ends[1];
    const long=u1-u0>.9,div=(a,s,e)=>e===0?(top?3:long?2:1):e===2?(a===1&&s===1&&!anyEnd?1:2):1;
    const edges=new Map(),edge=(a,s,b,t)=>{                       // chamfer width along each edge; chips are local widenings
      const key=a<b?`${a}${s}${b}${t}`:`${b}${t}${a}${s}`;let E=edges.get(key);if(E)return E;
      const r=3-a-b,n=Math.max(seen(a,s)?div(a,s,r):1,seen(b,t)?div(b,t,r):1),low=(a===2&&!s||b===2&&!t)&&z0<.01,free=seen(a,s)&&seen(b,t);
      E=Array.from({length:n+1},(_,k)=>{const q=die(),w=die(),corner=k===0||k===n;const u=r===0?mix(u0,u1,k/n):a===0?(s?u1:u0):t?u1:u0,plate=top&&!low&&(a===2&&s||b===2&&t)&&nosings.some(([w,[p,q]])=>w===W.id-1&&u>p-.12&&u<q+.12);
        return low?0:plate?.015:q<(corner?(free?.42:.20):(free?.30:.10))?mix(.034,corner?.092:.062,w*w):span(.013,.021)});
      edges.set(key,E);return E
    };
    const c=(a,s,b,t,f)=>{const E=edge(a,s,b,t);return E[Math.round(f*(E.length-1))]};
    const point=(a,s,t)=>{const p=[0,0,0];p[a]=s?hi[a]:lo[a];for(const b of [0,1,2])if(b!==a){const r=3-a-b;const e=f=>Math.min(c(a,s,b,f,t[r]),!seen(a,s)&&seen(b,f)?.030:1);p[b]=t[b]===0?lo[b]+e(0):t[b]===1?hi[b]-e(1):mix(lo[b],hi[b],t[b])}return p};
    const look=(a,s,t)=>{                                         // surface colour, broken edges showing aggregate
      const p=point(a,s,t);let w=0;for(const b of [0,1,2])if(b!==a&&(t[b]===0||t[b]===1))w=Math.max(w,c(a,s,b,t[b],t[3-a-b]));
      const k=concrete(W,p,tone);return seen(a,s)?(w>.03?tint(k,AGG,.45):k):shade(tint(k,w>.03?AGG:DEEP,w>.03?.35:.4),.62)
    };
    const vec=(a,s)=>{const v=[0,0,0];v[a]=s?1:-1;return dir(W,v)};
    for(const a of [0,1,2])for(const s of [0,1]){
      if(!seen(a,s))continue;const [p,q]=[0,1,2].filter(b=>b!==a),n=div(a,s,p),m=div(a,s,q),T=(i,j)=>{const t=[0,0,0];t[p]=i/n;t[q]=j/m;return t};
      for(let i=0;i<n;i++)for(let j=0;j<m;j++){const Q=[T(i,j),T(i+1,j),T(i+1,j+1),T(i,j+1)];face(Q.map(t=>W.at(point(a,s,t))),Q.map(t=>look(a,s,t)),vec(a,s))}
    }
    for(let a=0;a<3;a++)for(let b=a+1;b<3;b++)for(const s of [0,1])for(const t of [0,1]){
      if(!seen(a,s)&&!seen(b,t))continue;const r=3-a-b,n=edge(a,s,b,t).length-1,A=k=>{const v=[0,0,0];v[b]=t;v[r]=k/n;return v},B=k=>{const v=[0,0,0];v[a]=s;v[r]=k/n;return v};
      for(let k=0;k<n;k++)face([W.at(point(a,s,A(k))),W.at(point(a,s,A(k+1))),W.at(point(b,t,B(k+1))),W.at(point(b,t,B(k)))],[look(a,s,A(k)),look(a,s,A(k+1)),look(b,t,B(k+1)),look(b,t,B(k))],add(vec(a,s),vec(b,t)))
    }
    for(let k=0;k<8;k++){const s=[k&1,k>>1&1,k>>2],P=[0,1,2].map(a=>point(a,s[a],s));if([0,1,2].some(a=>seen(a,s[a])))face(P.map(W.at),[0,1,2].map(a=>look(a,s[a],s)),[0,1,2].map(a=>vec(a,s[a])).reduce(add))}
    // Rust and run-off streaks sit just proud and fade into this block's own colour.
    for(const S of stains){
      if(S.u-S.w<u0+.03||S.u+S.w>u1-.03)continue;const s=S.out?1:0,a=Math.min(S.z,z1-.022),b=Math.max(S.z-S.len,z0+.022);if(a-b<.05)continue;
      const D=s?hi[1]+.003:lo[1]-.003,n=div(1,s,0),m=div(1,s,2),base=(u,z)=>{const x=clamp((u-u0)/(u1-u0),0,1)*n,y=clamp((z-z0)/(z1-z0),0,1)*m,i=Math.min(n-1,x|0),j=Math.min(m-1,y|0),g=(I,J)=>look(1,s,[I/n,0,J/m]);return tint(tint(g(i,j),g(i+1,j),x-i),tint(g(i,j+1),g(i+1,j+1),x-i),y-j)};
      const f=z=>clamp((z-S.z+S.len)/S.len,0,1),row=z=>[-1,.1,1].map(k=>{const u=S.u+k*S.w*mix(.45,1,f(z));return [[u,D,z],k===.1?tint(base(u,z),S.c,S.k*Math.pow(f(z),.7)):base(u,z)]}),R=[row(a),row(b)];
      for(let i=0;i<2;i++){const Q=[R[0][i],R[0][i+1],R[1][i+1],R[1][i]];face(Q.map(q=>W.at(q[0])),Q.map(q=>q[1]),vec(1,s))}
    }
  }
  // Steel angle over the inside top edge, bolted down, slightly beaten.
  function nosing(W,[a,b]){
    const n=2,P=Array.from({length:n+1},(_,k)=>{const u=mix(a,b,k/n),e=k&&k<n?span(0,.004):0;return [[u,-.001,TOP-.088],[u,-.0095+e,TOP-.088],[u,-.0095+e,TOP+.0085-e],[u,.098,TOP+.0085],[u,.098,TOP-.001]]}),O=[[0,-.4,-1],[0,-1,0],[0,0,1],[0,1,.4]];
    for(let k=0;k<n;k++)for(let i=0;i<4;i++){const Q=[P[k][i],P[k+1][i],P[k+1][i+1],P[k][i+1]];face(Q.map(W.at),Q.map(l=>steel(W.at(l),i===2?WORN:STEEL)),dir(W,O[i]))}
    for(const [k,s] of [[0,-1],[n,1]]){const q=P[k],e=dir(W,[s,0,0]),c=q.map(l=>steel(W.at(l),STEEL,.8));face([q[0],q[1],q[2],[q[2][0],.001,TOP-.001]].map(W.at),c.slice(0,4),e);face([[q[2][0],.001,TOP-.001],q[2],q[3],q[4]].map(W.at),c.slice(1),e)}
    for(const t of [.14,.86])bolt(W.at([mix(a,b,t),.055,TOP+.006]),[0,0,1])
  }
  walls.forEach((W,w)=>{
    const stains=[];
    nosings.filter(q=>q[0]===w).forEach(([,[a,b]])=>{for(const t of [.14,.86])stains.push({u:mix(a,b,t)+span(-.05,.05),z:TOP-.085,len:span(.35,.95),w:span(.035,.085),k:span(.45,.8),c:RUST})});
    for(let k=0;k<5;k++)stains.push({u:mix(W.len[0]+.2,W.len[1]-.2,(k+span(.2,.8))/5),z:TOP-.02,len:span(.4,1.2),w:span(.05,.13),k:span(.35,.65),c:k%3?0x3d3b34:RUST,out:true});
    const L=W.len[1]-W.len[0];
    for(let row=0;row<3;row++){
      const cuts=row&1?[0,...Array.from({length:W.n},(_,k)=>(k+.5)/W.n),1]:Array.from({length:W.n+1},(_,k)=>k/W.n);
      for(let k=0;k+1<cuts.length;k++)block(W,W.len[0]+cuts[k]*L,W.len[0]+cuts[k+1]*L,TOP*row/3,TOP*(row+1)/3,k===0,k+2===cuts.length,stains)
    }
    // Dark core just behind the joints, so no gap ever shows daylight.
    const [a,b]=W.len,ring=(g,z)=>(W.end?[[a+g,.105],[a+g+.07,g],[b-g-.07,g],[b-g,.105],[b-g,W.T-.105],[b-g-.07,W.T-g],[a+g+.07,W.T-g],[a+g,W.T-.105]]:[[a,g],[b,g],[b,W.T-g],[a,W.T-g]]).map(([u,d])=>[u,d,z]);
    const R=[ring(.036,0),ring(.036,TOP-.105),ring(.100,TOP-.036)],mid=[(a+b)/2,W.T/2,0];
    for(let k=0;k<2;k++)for(let i=0;i<R[0].length;i++){const j=(i+1)%R[0].length,Q=[R[k][i],R[k][j],R[k+1][j],R[k+1][i]],o=sub(mul(Q.reduce(add),.25),mid);if(!W.end&&i&1)continue;face(Q.map(W.at),DEEP,dir(W,[Math.abs(o[0])>(b-a)/2-.12?o[0]:0,o[1],k?.05:0]))}
    face(R[2].map(W.at),DEEP,[0,0,1]);
    // Pale bucket scrapes on the working face.
    for(let k=0;k<5;k++){const r=k%3,u=W.len[0]+L*(.12+.76*(k+span(0,1))/5),z=TOP*r/3+span(.12,.32),l=span(.12,.26),h=span(.008,.020),t=span(-.03,.03);face([[u-l,-.0035,z],[u,-.0035,z+t*.5-h*.5],[u+l,-.0035,z+t],[u-l*.2,-.0035,z+t*.5+h*.5]].map(W.at),0x9c968a,dir(W,[0,-1,0]))}
    nosings.filter(q=>q[0]===w).forEach(q=>nosing(W,q[1]))
  });

  // ---------------------------------------------------------------- open ends of the side walls
  const clip=(P,f)=>{const R=[];P.forEach((p,i)=>{const q=P[(i+1)%P.length],a=f(p),b=f(q);if(a>=0)R.push(p);if(a*b<0)R.push(p.map((v,k)=>mix(v,q[k],a/(a-b))))});return R};
  for(const W of walls.slice(0,2)){
    const X=3.2835,out=[1,0,0],A=.085,B=W.T-.085;
    for(let r=0;r<3;r++){                                         // one worn diagonal band, broken at the block joints
      const z0=Math.max(.10,TOP*r/3+.030),z1=Math.min(1.235,TOP*(r+1)/3-.030);
      for(let k=-2;k<10;k++){
        const s=.155,z=k*s;let P=[[A,z],[B,z+(B-A)],[B,z+(B-A)+s],[A,z+s]];P=clip(clip(P,p=>p[1]-z0),p=>z1-p[1]);if(P.length<3)continue;
        const base=k&1?BLACK:YELLOW;face(P.map(([d,z])=>W.at([X,d,z])),P.map(([d,z])=>tint(base,k&1?0x6d6a61:0x97907d,clamp(.12+.55*noise(d*19,z*13+W.id*7,k)+.25*step(.45,.05,z)-.1,0,.8))),out)
      }
    }
    for(let k=0;k<7;k++){                                         // paint losses down to concrete
      const d=span(A+.03,B-.03),z=TOP*(k%3)/3+span(.11,.34),r=span(.008,.022);face(Array.from({length:5},(_,i)=>{const h=TAU*i/6,q=r*span(.75,1.3);return W.at([X+.0012,clamp(d+q*Math.cos(h),A,B),z+q*1.5*Math.sin(h)])}),shade(0x938d80,span(.85,1.05)),out)
    }
    for(const s of [0,1]){                                        // vertical corner angles
      const D=s?W.T+.009:-.0095,o=s?1:-1,In=s?B+.006:A-.006,zs=[.03,.46,.90,TOP-.10],P=z=>[[3.205,D-o*.0085,z],[3.205,D,z],[3.2895,D,z],[3.2895,In,z],[3.281,In,z]],O=[[-1,0,0],[0,o,0],[1,0,0],[0,-o,0]];
      for(let i=0;i<4;i++)for(let k=0;k<(i%3?3:1);k++){const [a,b]=i%3?[zs[k],zs[k+1]]:[zs[0],zs[3]],Q=[P(a)[i],P(a)[i+1],P(b)[i+1],P(b)[i]];face(Q.map(W.at),Q.map(l=>steel(W.at(l),i===2?0x77746c:STEEL)),dir(W,O[i]))}
      const T=P(zs[3]),c=[3.281,D-o*.0085,zs[3]];face([T[0],T[1],T[2],c].map(W.at),steel(W.at(c)),[0,0,1]);face([c,T[2],T[3],T[4]].map(W.at),steel(W.at(c)),[0,0,1]);
      for(const z of [.24,.68,1.10])bolt(W.at([3.288,(D+In)/2,z]),[1,0,0],.012)
    }
  }
  // Cast-in lifting loops, rusted, in the gaps between nosings.
  for(const [w,u] of [[0,-2.55],[0,.70],[1,-.20],[1,2.85]]){
    const W=walls[w],p=[[-.055,TOP-.01],[-.040,TOP+.017],[.040,TOP+.017],[.055,TOP-.01]].map(([a,z])=>W.at([u+a,.18,z]));
    face(Array.from({length:7},(_,i)=>W.at([u+.10*Math.cos(TAU*i/7),.18+.062*Math.sin(TAU*i/7),TOP+.002])),0x4c3d30,[0,0,1]);tube(p,.0065,RUST,4)
  }

  // ---------------------------------------------------------------- control pedestal on the back wall
  const X=-3.112,Y=-1.45,grey=p=>{const q=noise(p[0]*8,p[1]*8+3,p[2]*7);return shade(tint(BOX,RUST,.75*step(.66,.86,q)),.88+.2*q)},dark=p=>steel(p,0x4b4d4a);
  box(X-.11,X+.11,Y-.12,Y+.12,TOP-.002,TOP+.013,dark);for(const s of [-1,1])for(const t of [-1,1])bolt([X+s*.082,Y+t*.092,TOP+.013],[0,0,1],.014,.014);
  box(X-.038,X+.038,Y-.038,Y+.038,TOP+.013,1.56,dark,'');for(const s of [-1,1])prism([[Y+s*.038,TOP+.013],[Y+s*.105,TOP+.013],[Y+s*.038,TOP+.10]],0,X-.005,X+.005,dark);
  const F=-3.022;box(-3.205,F,Y-.175,Y+.175,1.545,1.925,grey,'',.010);
  prism([[-3.222,1.925],[-2.985,1.925],[-2.985,1.938],[-3.222,1.968]],1,Y-.195,Y+.195,p=>shade(grey(p),1.08));   // rain hood
  box(F-.002,F+.010,Y-.150,Y+.150,1.570,1.900,p=>shade(grey(p),1.07),'a',.005);                            // door
  for(const z of [1.63,1.84])bar([F+.008,Y-.157,z-.025],[F+.008,Y-.157,z+.025],.008,dark,6,.008,3);
  box(F+.010,F+.026,Y+.112,Y+.130,1.685,1.755,CHAR,'a',.004);
  box(F+.009,F+.0125,Y-.105,Y+.075,1.665,1.865,0x8c8b82,'a');                                              // blank, weathered control plate
  bar([F+.012,Y-.055,1.805],[F+.016,Y-.055,1.805],.040,YELLOW,9);bar([F+.016,Y-.055,1.805],[F+.034,Y-.055,1.805],.013,CHAR,8,.013,0);bar([F+.034,Y-.055,1.805],[F+.048,Y-.055,1.805],.028,0x8f2a22,8,.021,2);
  for(const [y,z,c] of [[.035,1.825,0x3d6b4b],[.035,1.765,0x2a2b2a],[-.065,1.705,0x9b7a34]]){bar([F+.012,Y+y,z],[F+.019,Y+y,z],.019,STEEL,8,.017);bar([F+.019,Y+y,z],[F+.027,Y+y,z],.0125,c,8,.011)}
  bar([F+.012,Y+.035,1.705],[F+.020,Y+.035,1.705],.019,STEEL,8);box(F+.020,F+.034,Y+.029,Y+.041,1.688,1.722,CHAR,'a');   // selector
  // Two-aspect signal with hoods, facing the open front.
  bar([X,Y,1.945],[X,Y,1.990],.024,dark,8,.024,0);box(X-.050,X+.045,Y-.078,Y+.078,1.985,2.238,CHAR,'',.010);
  for(const [z,c,e] of [[2.172,0x9c2f25,0xb8463a],[2.052,0x2f5f48,0x3f7a5d]]){
    const f=X+.045;bar([f-.001,Y,z],[f+.006,Y,z],.050,0x1b1d1d,12,.048);bar([f+.006,Y,z],[f+.016,Y,z],.042,c,12,.026,0);face(Array.from({length:12},(_,i)=>[f+.016,Y+.026*Math.cos(TAU*i/12),z+.026*Math.sin(TAU*i/12)]),e,[1,0,0]);
    const n=6,R=(x,r,i)=>{const h=PI*(-.10+1.20*i/n);return [x,Y+r*Math.cos(h),z+r*Math.sin(h)]};
    for(let i=0;i<n;i++){const m=PI*(-.10+1.20*(i+.5)/n),o=[0,Math.cos(m),Math.sin(m)],g=x=>f+(x?mix(.034,.088,Math.sin(m)*.5+.5):0);for(const [r,k,q] of [[.053,1,CHAR],[.050,-1,0x161717]])face([R(g(0),r,i),R(g(0),r,i+1),R(g(1),r,i+1),R(g(1),r,i)],q,mul(o,k));face([R(g(1),.050,i),R(g(1),.050,i+1),R(g(1),.053,i+1),R(g(1),.053,i)],0x3c3f3f,[1,0,0])}
  }
  // Rigid conduit: out of the box, over the wall and down its rear face to a pull box.
  const Z=-3.2805,y=Y+.10,zinc=c=>p=>tint(shade(c,.85+.25*noise(p[0]*9,p[1]*9,p[2]*5)),RUST,.7*step(.62,.85,noise(p[0]*6,p[1]*6+4,p[2]*4))),pipe=zinc(0x7f8380),pipeB=zinc(0x6c7072);
  bar([-3.150,y,1.505],[-3.150,y,1.547],.022,CHAR,8,.022,1);tube([[-3.150,y,1.520],[-3.152,y,1.435],[-3.185,y,1.392],[-3.245,y,1.372],[-3.274,y,1.345],[Z,y,1.290],[Z,y,.50]],.0155,pipe,6);
  bar([-3.150,Y-.10,1.505],[-3.150,Y-.10,1.547],.016,CHAR,8,.016,1);tube([[-3.150,Y-.10,1.52],[-3.155,Y-.10,1.425],[-3.200,Y-.10,1.380],[-3.262,Y-.10,1.360],[-3.283,Y-.10,1.32],[-3.283,Y-.10,1.22],[-3.283,Y-.02,1.12],[-3.283,Y+.035,1.04],[-3.283,Y+.04,.50]],.011,pipeB,5);
  for(const z of [1.16,.86,.60]){box(-3.2985,-3.258,y-.026,y+.026,z-.013,z+.013,dark,'b');for(const s of [-1,1]){box(-3.266,-3.258,y+s*.044-.018,y+s*.044+.018,z-.013,z+.013,dark,'b')}}
  box(-3.298,-3.256,Y-.02,Y+.16,.30,.50,grey,'b');bar([Z,y-.03,.02],[Z,y-.03,.30],.0155,pipe,6,.0155,0);
  for(const [a,b] of [[.0,.325],[.14,.325],[.0,.475],[.14,.475]])bolt([-3.2975,Y+a,b],[-1,0,0],.007,.002);
  return {vertices:new Float32Array(V),indices:new Uint32Array(I)}
}
