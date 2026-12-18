// Worn water-filled road barricade: moulded red-orange shell, fluted skirt with fork pockets,
// inset pale reflective panels, capped fill hole, drain plugs and a pinned end coupling.
// Metres, +Z up, long axis X, centred on x=y=0 with its base at z=0. Static indexed mesh, no imports.
// Vertices: position, normal, sRGB 0..1, joint (always 0). Counter-clockwise triangles.
// Knuckles at +X drop into the slot at -X; units in a row sit 1.465 apart.
// Closed underneath. The result is built once and shared.
let built;
export function buildBarricade(){return built??=build()}

function build(){
  const V=[],I=[],PI=Math.PI,TAU=PI*2,cos=Math.cos,sin=Math.sin,X0=-.75,X1=.715,MID=(X0+X1)/2;
  const SHELL=0xb5431f,DEEP=0x7e2e19,PALE=0xc9c4b4,CHALK=0xc98263,DIRT=0x5b4d3c,SOOT=0x32302c,TYRE=0x2c2b29,PIT=0x1d1a18,CAP=0x2e3030,STEEL=0x77756f,RUST=0x744a30;
  const clamp=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,step=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
  const rgb=c=>Array.isArray(c)?c:[(c>>16)/255,(c>>8&255)/255,(c&255)/255],tint=(a,b,t)=>{a=rgb(a);b=rgb(b);return a.map((v,i)=>mix(v,b[i],t))},shade=(c,k)=>rgb(c).map(v=>clamp(v*k,0,1));
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l]};
  const cell=(x,y,z)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1274126177);h=Math.imul(h^(h>>>13),1103515245);return ((h^(h>>>16))>>>0)/4294967296};
  const noise=(x,y,z)=>{const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),s=v=>v*v*(3-2*v),a=s(x-X),b=s(y-Y),c=s(z-Z);let r=0;for(let i=0;i<8;i++)r+=cell(X+(i&1),Y+(i>>1&1),Z+(i>>2))*(i&1?a:1-a)*(i&2?b:1-b)*(i&4?c:1-c);return r};
  const put=(p,n,c)=>{V.push(...p,...n,...rgb(c),0);return V.length/10-1};
  const normal=P=>{let n=[0,0,0];for(let i=2;i<P.length;i++)n=add(n,cross(sub(P[i-1],P[0]),sub(P[i],P[0])));return n};
  // Flat polygon; c is a colour, or a function of position.
  function face(P,c,out){let n=normal(P);if(dot(n,out)<0){P=[...P].reverse();n=mul(n,-1)}n=unit(n);const b=V.length/10;P.forEach(p=>put(p,n,typeof c==='function'?c(p):c));for(let i=2;i<P.length;i++)I.push(b,b+i-1,b+i)}

  // ---------------------------------------------------------------- moulded skin
  // Faces are gathered first; normals then blend across gentle edges and stay crisp on sharp ones.
  const skin=[],lay=(P,out,c)=>{let n=normal(P);if(dot(n,out)<0){P=[...P].reverse();n=mul(n,-1)}skin.push({P,n,u:unit(n),c})};
  function flush(){
    const key=p=>p.map(v=>Math.round(v*2e4)).join(),at=new Map(),made=new Map();skin.forEach(f=>f.P.forEach(p=>{const k=key(p);at.has(k)||at.set(k,[]);at.get(k).push(f)}));
    for(const f of skin){const id=f.P.map(p=>{let n=[0,0,0];for(const g of at.get(key(p)))if(dot(g.u,f.u)>.80)n=add(n,g.n);n=unit(n);const c=rgb(f.c(p)),k=key(p)+n.map(v=>Math.round(v*500))+c.map(v=>Math.round(v*500));if(!made.has(k))made.set(k,put(p,n,c));return made.get(k)});for(let i=2;i<id.length;i++)I.push(id[0],id[i-1],id[i])}
  }
  // Half-width of the plain section at height z.
  const SEC=[[0,.256],[.018,.264],[.104,.264],[.345,.150],[.795,.108],[.820,.098],[.834,.078],[.838,.050]];
  const wide=z=>{let k=0;while(k<SEC.length-2&&SEC[k+1][0]<z)k++;return mix(SEC[k][1],SEC[k+1][1],(z-SEC[k][0])/(SEC[k+1][0]-SEC[k][0]))};
  const FL=[0,1,2,3,4].map(k=>MID+(k-2)*.273),PANELS=[[-.655,-.085],[.050,.620]];
  const ramp=(v,a,b,e)=>clamp(Math.min(v-a,b-v)/e,0,1);
  const flute=(x,z)=>Math.max(...FL.map(c=>Math.min(ramp(x,c-.098,c+.098,.014),z<.2?clamp((z-.104)/.026,0,1):clamp((.345-z)/.025,0,1))));
  const fork=(x,z)=>Math.max(...[1,3].map(k=>Math.min(ramp(x,FL[k]-.098,FL[k]+.098,.014),ramp(z,.018,.088,.008))));
  const inset=(x,z)=>Math.max(...PANELS.map(([a,b])=>Math.min(ramp(x,a,b,.014),ramp(z,.470,.730,.014))));
  const hit=(x,z,s,a,b,w,h)=>Math.exp(-(((x-a)/w)**2)-((z-b)/h)**2)*(s>0?1:.55);
  const dent=(x,z,s)=>step(.42,.50,z)*step(.80,.73,z)*(.011*hit(x,z,s,s*.28,.62,.16,.09)+.007*hit(x,z,s,-s*.48,.56,.12,.08));
  const Y=(x,z,s)=>s*(wide(z)-.012*step(.012,0,Math.min(x-X0,X1-x))-.022*flute(x,z)-.055*fork(x,z)-.016*inset(x,z)-dent(x,z,s));
  // Dirt climbs from the road, tyres rub a dark band along the shoulder, sun chalks the top.
  function weather(c,p,sun=1){
    const [x,y,z]=p,s=y<0?-1:1,q=noise(x*4+9,y*6+4,z*5),r=noise(x*13+2,y*7+6,z*2+5),t=noise(x*3.1+s*7+20,2,z*16);
    c=shade(c,.86+.22*q);c=tint(c,CHALK,sun*.30*step(.55,.84,z)*q);c=tint(c,DIRT,.74*step(.34,.02,z+.16*(q-.5)));
    c=tint(c,TYRE,.62*step(.12,0,Math.abs(z-.385-.03*s))*step(.42,.68,t));return tint(c,SOOT,.40*step(.58,.84,r))
  }
  const shell=s=>p=>{const [x,,z]=p,f=fork(x,z);if(f>.5)return tint(PIT,DIRT,.25);const d=Math.max(flute(x,z),inset(x,z));return tint(weather(SHELL,p),DEEP,.34*d)};

  const LX=[X0,X0+.012,...FL.flatMap(c=>[c-.098,c-.084,c+.084,c+.098]),X1-.012,X1],LZ=[0,.018,.026,.080,.088,.104,.130,.320,.345,.42];
  const UX=[X0,X0+.012,-.655,-.641,-.46,-.28,-.099,-.085,.050,.064,.245,.425,.606,.620,X1-.012,X1],UZ=[.42,.470,.484,.600,.716,.730,.795,.820,.834,.838];
  for(const s of [1,-1]){
    for(const [A,B] of [[LX,LZ],[UX,UZ]])for(let i=0;i+1<A.length;i++)for(let k=0;k+1<B.length;k++)lay([[i,k],[i+1,k],[i+1,k+1],[i,k+1]].map(([a,b])=>[A[a],Y(A[a],B[b],s),B[b]]),[0,s,0],shell(s))
  }
  for(let i=0;i+1<UX.length;i++)lay([[UX[i],-1],[UX[i+1],-1],[UX[i+1],1],[UX[i],1]].map(([x,s])=>[x,Y(x,.838,s),.838]),[0,0,1],shell(1));
  // Ends: plain at +X, a keyed slot for the next unit's knuckles at -X.
  const EZ=[...LZ,...UZ.slice(1)],HS=.040;
  for(let k=0;k+1<EZ.length;k++){const a=EZ[k],b=EZ[k+1],y=(x,z)=>Y(x,z,1),c=p=>tint(weather(SHELL,p),SOOT,.22);
    lay([[X1,-y(X1,a),a],[X1,y(X1,a),a],[X1,y(X1,b),b],[X1,-y(X1,b),b]],[1,0,0],c);
    if(a>.129&&b<.796)for(const s of [1,-1])lay([[X0,s*HS,a],[X0,s*y(X0,a),a],[X0,s*y(X0,b),b],[X0,s*HS,b]],[-1,0,0],c);
    else lay([[X0,-y(X0,a),a],[X0,y(X0,a),a],[X0,y(X0,b),b],[X0,-y(X0,b),b]],[-1,0,0],c)}
  {const D=X0+.046,c=p=>tint(tint(DEEP,SOOT,.45),PIT,p[0]>X0+.02?.6:0),a=.130,b=.795;lay([[D,-HS,a],[D,HS,a],[D,HS,b],[D,-HS,b]],[-1,0,0],c);for(const s of [1,-1])lay([[X0,s*HS,a],[D,s*HS,a],[D,s*HS,b],[X0,s*HS,b]],[0,-s,0],c);lay([[X0,-HS,a],[X0,HS,a],[D,HS,a],[D,-HS,a]],[0,0,1],c);lay([[X0,-HS,b],[X0,HS,b],[D,HS,b],[D,-HS,b]],[0,0,-1],c)}
  {const E=[X0,X0+.012,X1-.012,X1];lay([...E.map(x=>[x,Y(x,0,-1),0]),...E.reverse().map(x=>[x,Y(x,0,1),0])],[0,0,-1],()=>rgb(0x2b241f))}
  flush();

  // ---------------------------------------------------------------- panels, rubs and scuffs
  const on=(x,z,s,d)=>[x,Y(x,z,s)+s*d,z];
  for(const s of [1,-1])PANELS.forEach(([a,b],k)=>{
    const xs=[a+.026,UX[k?10:4],UX[k?11:5],b-.026],zs=[.496,.600,.704],cut=.016,tone=p=>{const g=noise(p[0]*9+3,s*4+6,p[2]*9),e=Math.min(p[0]-xs[0],xs[3]-p[0],p[2]-zs[0],zs[2]-p[2])<.004;return tint(tint(weather(PALE,p,0),0x8b8573,e?.45:0),TYRE,.50*step(.60,.82,g))};
    for(let i=0;i<3;i++)for(let j=0;j<2;j++){                     // sheeting with clipped corners
      let P=[[xs[i],zs[j]],[xs[i+1],zs[j]],[xs[i+1],zs[j+1]],[xs[i],zs[j+1]]];const c=i===0?(j?3:0):i===2?(j?2:1):-1;
      if(c>=0){const [x,z]=P[c],g=c===0||c===3?1:-1,h=c<2?1:-1,A=[x+g*cut,z],B=[x,z+h*cut];P.splice(c,1,...(c===0||c===2?[B,A]:[A,B]))}
      face(P.map(([x,z])=>on(x,z,s,.0025)),tone,[0,s,0])}
    for(const x of [xs[0]+.024,xs[3]-.024])for(const z of [zs[0]+.022,zs[2]-.022])turned(on(x,z,s,.002),[0,s,0],[[.0085,0],[.0055,.005]],metal,5)
  });
  // Tread prints: slanted block rows where a wheel climbed the shoulder.
  for(const [s,x,z,n,l] of [[1,-.42,.372,9,.5],[1,.30,.405,7,-.4],[-1,.02,.375,10,.45],[-1,-.58,.400,6,-.5]])for(let k=0;k<n;k++){
    if(cell(k,n,8)<.16)continue;const u=x+k*.031+.006*cell(k,n,2),h=.018+.026*cell(k,n,3),w=.007+.004*cell(n,k,4),f=(.62-.75*Math.abs(k/(n-1)-.45))*(.6+.5*cell(k,n,6));face([[u,z],[u+w*2,z],[u+w*2+l*h,z+h],[u+l*h,z+h]].map(([a,b])=>on(a,b,s,.0012)),p=>tint(weather(SHELL,p),TYRE,f),[0,s,0])}
  // Long smears and bright gouges down to fresh plastic.
  [[1,-.20,.445,.16,.007,TYRE,.02],[1,.46,.440,.13,.005,TYRE,-.01],[-1,.35,.450,.17,.007,TYRE,.015],[-1,-.30,.440,.12,.005,TYRE,0],[1,-.02,.60,.030,.006,CHALK,.5],[1,.665,.58,.022,.010,CHALK,.3],[-1,-.02,.66,.032,.005,CHALK,-.4],[-1,.664,.50,.020,.012,CHALK,0],[1,-.36,.764,.07,.004,CHALK,.03],[-1,.22,.766,.09,.004,CHALK,-.02],[1,.30,.765,.05,.006,TYRE,.04],[-1,-.45,.763,.06,.005,TYRE,0],[1,-.70,.62,.018,.013,CHALK,0],[-1,-.70,.70,.016,.016,TYRE,0]].forEach(([s,x,z,w,h,c,l],k)=>{
    const P=[[-1,-.1],[-.35,-.9],[.45,-.6],[1,.15],[.3,.8],[-.5,.55]].map(([a,b],i)=>{const u=a*w*(.8+.3*cell(i,k,7));return [x+u,z+b*h*(.7+.6*cell(k,i,5))+l*u]});face(P.map(([a,b])=>on(a,b,s,.0013)),p=>tint(weather(SHELL,p),c,(c===TYRE?.34:.50)+.22*noise(p[0]*31,p[2]*31,k)),[0,s,0])});

  // ---------------------------------------------------------------- hardware
  function metal(p){const q=noise(p[0]*23+3,p[1]*23+8,p[2]*19);return shade(tint(STEEL,RUST,clamp((q-.30)*1.9,0,.9)),.9+.2*q)}
  function dark(p){const q=noise(p[0]*19+6,p[1]*19+2,p[2]*15);return tint(shade(CAP,.85+.35*q),0x6c604f,.35*step(.5,.85,q))}
  function turned(o,d,rows,c,n=8,cap=true){                       // turned part; rows are [radius, distance along d]
    const u=unit(cross(Math.abs(d[2])>.9?[1,0,0]:[0,0,1],d)),v=cross(d,u),p=(r,h,i)=>add(add(o,mul(d,h)),add(mul(u,r*cos(TAU*i/n)),mul(v,r*sin(TAU*i/n))));
    for(let k=0;k+1<rows.length;k++){const [r,h]=rows[k],[R,H]=rows[k+1],b=V.length/10,l=Math.hypot(R-r,H-h);for(let i=0;i<=n;i++){const e=add(mul(u,cos(TAU*i/n)),mul(v,sin(TAU*i/n))),N=unit(add(mul(e,(H-h)/l),mul(d,(r-R)/l)));for(const [a,t] of [[r,h],[R,H]]){const q=p(a,t,i%n);put(q,N,c(q))}}for(let i=0;i<n;i++){const q=b+i*2;I.push(q,q+2,q+3,q,q+3,q+1)}}
    if(cap){const [r,h]=rows[rows.length-1];face(Array.from({length:n},(_,i)=>p(r,h,i)),c,d)}
  }
  function block(x0,x1,y0,y1,z0,z1,c,b){                          // upright block, chamfered on its outer corners and rims
    const L=[[0,z0],[0,z1]].map(([g,z])=>[[x0,y0],[x1-b,y0],[x1,y0+b],[x1,y1-b],[x1-b,y1],[x0,y1]].map(([x,y])=>[x,y,z])),m=[(x0+x1)/2,(y0+y1)/2,0];
    for(let i=0;i<5;i++){const Q=[L[0][i],L[0][i+1],L[1][i+1],L[1][i]],o=sub(mul(Q.reduce(add),.25),m);face(Q,c,[o[0],o[1],0])}face(L[0],c,[0,0,-1]);face(L[1],c,[0,0,1])
  }
  // Coupling: three knuckles with a loose steel pin, its eye folded over the top one.
  const kn=p=>tint(weather(SHELL,p),SOOT,.25);for(const [a,b] of [[.150,.290],[.385,.525],[.620,.760]])block(X1-.002,.750,-.031,.031,a,b,kn,.010);
  turned([.7315,0,.120],[0,0,1],[[.0075,0],[.0075,.670]],metal,6);turned([.7315,0,.760],[0,0,1],[[.0135,0],[.0135,.005]],metal,7);
  {const n=5,P=[[.7315,0,.786],[.7315,.012,.800],[.7315,.034,.800],[.7315,.044,.786],[.7315,.044,.745]],b=V.length/10;P.forEach((p,k)=>{const d=unit(sub(P[Math.min(4,k+1)],P[Math.max(0,k-1)])),u=[1,0,0],v=cross(d,u);for(let i=0;i<=n;i++){const t=TAU*(i%n)/n,e=add(mul(u,cos(t)),mul(v,sin(t))),q=add(p,mul(e,.0065));put(q,e,metal(q))}});for(let k=0;k<4;k++)for(let i=0;i<n;i++){const q=b+k*(n+1)+i,w=q+n+1;I.push(q,q+1,w+1,q,w+1,w)}face(Array.from({length:n},(_,i)=>[.7315+.0065*cos(TAU*i/n),.044+.0065*sin(TAU*i/n),.745]),metal,[0,0,-1])}
  // Screw cap over the fill hole, with a finger bar and tether; a small vent beside it.
  const fx=-.0175;turned([fx,0,.837],[0,0,1],[[.047,0],[.045,.004]],p=>tint(weather(SHELL,p),DEEP,.4),14,false);turned([fx,0,.840],[0,0,1],[[.040,0],[.040,.009],[.036,.012]],dark,14);
  face([[-.030,-.0055],[.030,-.0055],[.030,.0055],[-.030,.0055]].map(([x,y])=>[fx+x,y,.860]),dark,[0,0,1]);for(const s of [1,-1]){face([[fx-.030,s*.0055,.860],[fx+.030,s*.0055,.860],[fx+.033,s*.0085,.852],[fx-.033,s*.0085,.852]],dark,[0,s,.2]);face([[fx+s*.030,-.0055,.860],[fx+s*.030,.0055,.860],[fx+s*.033,.0085,.852],[fx+s*.033,-.0085,.852]],dark,[s,0,.2])}
  turned([fx+.135,0,.837],[0,0,1],[[.013,0],[.0115,.009]],dark,8);
  {const P=[[.040,.8425],[.065,.8400],[.095,.8395],[.123,.8425]];for(let k=0;k<3;k++)face([[fx+P[k][0],-.004,P[k][1]],[fx+P[k+1][0],-.004,P[k+1][1]],[fx+P[k+1][0],.004,P[k+1][1]],[fx+P[k][0],.004,P[k][1]]],dark,[0,0,1])}
  // Drain plugs low on each side.
  for(const s of [1,-1])turned([MID,s*.2635,.054],[0,s,0],[[.019,0],[.017,.003],[.0085,.0035],[.0075,.0060]],dark,7);
  return {vertices:new Float32Array(V),indices:new Uint32Array(I)}
}
