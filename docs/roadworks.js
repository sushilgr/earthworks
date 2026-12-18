// Weighted roadwork drum: weathered plastic body, four reflective bands, rubber ballast ring,
// carry handle and amber warning lamp. Static indexed mesh, no imports.
// Metres, +Z up, rooted at x=y=z=0 under its centre. The lamp faces +-X.
// Vertices: position, normal, sRGB 0..1, joint (always 0). Counter-clockwise triangles.
// Closed underneath, so it can be knocked over. The result is built once and shared.
let built;
export function buildDrum(){return built??=build()}

function build(){
  const V=[],I=[],PI=Math.PI,TAU=PI*2,N=26,cos=Math.cos,sin=Math.sin;
  const ORANGE=0xc4602c,SHELL=0xae5228,WHITE=0xc9c5b8,RUBBER=0x2a2a28,DIRT=0x5b4d3c,SOOT=0x35322d,CHALK=0xcf8a62,CHAR=0x2b2d2d,CASE=0xb58a35,STEEL=0x77756f,RUST=0x744a30,AMBER=0xd8851f;
  const clamp=(v,a,b)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,step=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
  const rgb=c=>Array.isArray(c)?c:[(c>>16)/255,(c>>8&255)/255,(c&255)/255],tint=(a,b,t)=>{a=rgb(a);b=rgb(b);return a.map((v,i)=>mix(v,b[i],t))},shade=(c,k)=>rgb(c).map(v=>clamp(v*k,0,1));
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l]};
  const cell=(x,y,z)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1274126177);h=Math.imul(h^(h>>>13),1103515245);return ((h^(h>>>16))>>>0)/4294967296};
  const noise=(x,y,z)=>{const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),s=v=>v*v*(3-2*v),a=s(x-X),b=s(y-Y),c=s(z-Z);let r=0;for(let i=0;i<8;i++)r+=cell(X+(i&1),Y+(i>>1&1),Z+(i>>2))*(i&1?a:1-a)*(i&2?b:1-b)*(i&4?c:1-c);return r};
  const put=(p,n,c)=>{V.push(...p,...n,...rgb(c),0);return V.length/10-1};
  function face(P,c,out){
    let n=[0,0,0];for(let i=2;i<P.length;i++)n=add(n,cross(sub(P[i-1],P[0]),sub(P[i],P[0])));
    const many=Array.isArray(c)&&typeof c[0]!=='number';let C=P.map((_,i)=>many?c[i]:c);if(dot(n,out)<0){P=[...P].reverse();C.reverse();n=mul(n,-1)}
    n=unit(n);const b=V.length/10;P.forEach((p,i)=>put(p,n,C[i]));for(let i=2;i<P.length;i++)I.push(b,b+i-1,b+i)
  }

  // ---------------------------------------------------------------- knocked-about body shape
  // Two real dents and a slight overall wobble, applied to shell, bands and scuffs alike.
  const turn=(a,b)=>Math.atan2(sin(a-b),cos(a-b)),bump=(a,z,A,Z,w,h)=>Math.exp(-((turn(a,A)/w)**2)-((z-Z)/h)**2);
  const dent=(a,z)=>step(.09,.22,z)*(-.021*bump(a,z,.75,.60,.42,.115)-.013*bump(a,z,3.75,.33,.36,.085)-.009*bump(a,z,5.2,.80,.30,.07)+.0035*sin(2*a+z*3)+.002*sin(3*a-z*7));
  const at=(a,r,z)=>{const q=r+dent(a,z)*step(.10,.22,r);return [q*cos(a),q*sin(a),z]};
  // Smooth band of revolution; rows run up the outside and then inward over the top.
  function band(rows,paint,n=N){
    const b=V.length/10,m=rows.length,e=.02;
    rows.forEach(([r,z],k)=>{const A=rows[Math.max(0,k-1)],B=rows[Math.min(m-1,k+1)];for(let i=0;i<=n;i++){const a=TAU*(i%n)/n;put(at(a,r,z),unit(cross(sub(at(a+e,r,z),at(a-e,r,z)),sub(at(a,...B),at(a,...A)))),paint(a,z,r,k))}});
    for(let k=0;k+1<m;k++)for(let i=0;i<n;i++){const q=b+k*(n+1)+i,u=q+n+1;I.push(q,q+1,u+1,q,u+1,u)}
  }
  // Dirt climbs from the road, runs streak down from each ledge, sun chalks the upper shell.
  function weather(c,a,z,k=1){
    const x=cos(a),y=sin(a),q=noise(x*3+4,y*3+7,z*5),s=noise(x*9+3,y*9+5,z*1.3+2),r=noise(x*7+1,y*7+9,z*13);
    c=shade(c,.86+.20*q);c=tint(c,CHALK,k*.22*step(.55,.95,z)*q);c=tint(c,DIRT,.72*step(.46,.08,z+.20*(q-.5)));c=tint(c,SOOT,.42*step(.56,.82,s));return tint(c,SOOT,.30*step(.66,.86,r))
  }
  const shell=(a,z)=>weather(SHELL,a,z),sheetOf=(c,z0,z1)=>(a,z)=>{const edge=Math.min(z-z0,z1-z)<.004?1:0;return tint(weather(c,a,z,c===WHITE?0:1),c===WHITE?0x8d8778:0x8a4526,edge*(.18+.5*noise(cos(a)*8+2,sin(a)*8+6,z*20)))};

  // Recycled-rubber ballast ring with grip lugs.
  const rubber=(a,z,r)=>{const q=noise(cos(a)*5+3,sin(a)*5+1,z*9);return tint(shade(RUBBER,.85+.5*q),0x6d6252,(z>.07?.46:.24)*step(.3,.8,q))};
  band([[.336,0],[.3505,.014],[.3505,.052]],rubber);band([[.3505,.052],[.334,.076],[.286,.083]],rubber);
  face(Array.from({length:N},(_,i)=>{const a=TAU*i/N;return [.336*cos(a),.336*sin(a),0]}),0x1b1b1a,[0,0,-1]);
  for(let k=0;k<10;k++){const a=TAU*(k+.5)/10,g=.055,q=(r,s,z)=>[r*cos(a+s*g),r*sin(a+s*g),z],c=p=>tint(rubber(a,p[2]),0x77705f,.18);
    const B=[q(.300,-1,.079),q(.300,1,.079),q(.3335,1,.074),q(.3335,-1,.074)],T=[q(.304,-.75,.091),q(.304,.75,.091),q(.328,.75,.088),q(.328,-.75,.088)];face(T,T.map(c),[0,0,1]);
    for(let i=0;i<4;i++){const j=(i+1)%4,Q=[B[i],B[j],T[j],T[i]];face(Q,Q.map(p=>shade(c(p),.8)),[[-cos(a),-sin(a),.3],[-sin(a),cos(a),.3],[cos(a),sin(a),.3],[sin(a),-cos(a),.3]][i])}}

  // Tapered shell: raised ribs protect the recessed reflective bands.
  const R=z=>mix(.287,.236,(z-.10)/.80),S=[[.150,.302,WHITE],[.337,.489,ORANGE],[.524,.676,WHITE],[.711,.863,ORANGE]];
  band([[.293,.080],[R(.10)+.006,.112],[R(.14)+.004,.140],[R(.15)-.001,.150]],shell);
  S.forEach(([a,b,c],k)=>{
    band([[R(a)-.001,a],[R((a+b)/2)-.001,(a+b)/2],[R(b)-.001,b]],sheetOf(c,a,b));
    if(k<3){const d=S[k+1][0],m=(b+d)/2;band([[R(b)-.001,b],[R(m)+.0085,m],[R(d)-.001,d]],shell)}
  });
  band([[R(.863)-.001,.863],[R(.885)+.006,.884],[R(.92)+.002,.918],[.214,.945],[.192,.950]],shell);
  // Dished lid holding a film of dirty water.
  band([[.192,.950],[.178,.938]],(a,z)=>shade(weather(SHELL,a,.9),.82));
  face(Array.from({length:N},(_,i)=>at(TAU*i/N,.178,.938)),Array.from({length:N},(_,i)=>{const x=cos(TAU*i/N),y=sin(TAU*i/N);return tint(shade(SHELL,.74),0x3a342c,.42+.22*noise(x*1.6+5,y*1.6+2,4))}),[0,0,1]);

  // Scuffs, black tyre rubs and torn sheeting, wrapped on the dented surface.
  const patch=(a,z,w,h,c,seed,lean=0)=>{const n=5,P=Array.from({length:n},(_,i)=>{const t=TAU*(i+.6*cell(seed,i,9))/n,q=.55+.65*cell(i,seed,17),u=w*q*cos(t),v=h*q*sin(t);const Z=z+v+lean*u;return [a+u/.26,Z]}),o=[cos(a),sin(a),0];
    let top=0,under=SHELL;for(const s of S)if(z>s[0]&&z<s[1]){top=1;under=s[2]}face(P.map(([A,Z])=>at(A,(top?R(Z)-.001:R(Z)+.004)/cos(PI/N)+.0006,Z)),P.map(([A,Z],i)=>weather(tint(under,c,.50+.11*(i%3)),A,Z)),o)};
  [[.40,.60,.034,.012,0x4a4640,.25],[.98,.575,.030,.008,0x48443e,.2],[2.05,.26,.026,.014,0x9b5b3a,0],[2.60,.42,.030,.007,0x7c4226,-.3],[3.55,.245,.034,.010,0x4b4740,.15],[4.35,.60,.016,.022,0xa5603a,0],[4.60,.79,.028,.007,0xc99a7a,.3],[5.45,.40,.018,.013,0x6f3c25,0],[5.85,.62,.030,.006,0x57524a,-.2],[1.50,.80,.022,.009,0xc7997b,-.35],[3.05,.63,.014,.018,0x9d5a38,0],[.10,.23,.030,.009,0x46423b,.1],[2.95,.81,.030,.006,0x73402a,.15],[1.75,.40,.015,.016,0xc08a6a,0]].forEach(([a,z,w,h,c,l],k)=>patch(a,z,w,h,c,k+3,l));

  // ---------------------------------------------------------------- fittings
  const metal=p=>{const q=noise(p[0]*23+3,p[1]*23+8,p[2]*19);return shade(tint(STEEL,RUST,clamp((q-.35)*1.9,0,.85)),.9+.2*q)},grub=(c,k=.35)=>p=>{const q=noise(p[0]*17+6,p[1]*17+2,p[2]*15);return tint(shade(c,.88+.2*q),SOOT,k*step(.45,.85,q))};
  function basis(d){const u=unit(cross(Math.abs(d[2])>.9?[1,0,0]:[0,0,1],d));return [u,cross(d,u)]}
  function turned(o,d,rows,c,n=8,cap=true){                       // small turned part; rows are [radius, distance along d], hard bands
    const [u,v]=basis(d),p=(r,h,i)=>add(add(o,mul(d,h)),add(mul(u,r*cos(TAU*i/n)),mul(v,r*sin(TAU*i/n))));
    for(let k=0;k+1<rows.length;k++){const [r,h]=rows[k],[R,H]=rows[k+1],b=V.length/10,l=Math.hypot(R-r,H-h),f=rows[k][2]||c;for(let i=0;i<=n;i++){const e=add(mul(u,cos(TAU*i/n)),mul(v,sin(TAU*i/n))),N=unit(add(mul(e,(H-h)/l),mul(d,(r-R)/l)));for(const [a,t] of [[r,h],[R,H]]){const q=p(a,t,i%n);put(q,N,f(q,i))}}for(let i=0;i<n;i++){const q=b+i*2;I.push(q,q+2,q+3,q,q+3,q+1)}}
    if(cap){const [r,h]=rows[rows.length-1],P=Array.from({length:n},(_,i)=>p(r,h,i));face(P,P.map((q,i)=>(rows[rows.length-1][2]||c)(q,i)),d)}
  }
  function block(x0,x1,y0,y1,z0,z1,c,b=.006){                    // case with chamfered upright corners and lid
    const ring=(g,z)=>[[x0+g+b,y0+g],[x1-g-b,y0+g],[x1-g,y0+g+b],[x1-g,y1-g-b],[x1-g-b,y1-g],[x0+g+b,y1-g],[x0+g,y1-g-b],[x0+g,y0+g+b]].map(([x,y])=>[x,y,z]),L=[ring(0,z0),ring(0,z1-b),ring(b,z1)],m=[(x0+x1)/2,(y0+y1)/2,0];
    for(let k=0;k<2;k++)for(let i=0;i<8;i++){const j=(i+1)%8,Q=[L[k][i],L[k][j],L[k+1][j],L[k+1][i]],o=sub(mul(Q.reduce(add),.25),m);face(Q,Q.map(c),[o[0],o[1],k?.03:0])}face(L[2],L[2].map(c),[0,0,1])
  }
  // Ballast bolts through the shell skirt.
  for(let k=0;k<6;k++){const a=TAU*(k+.25)/6,z=.126,o=at(a,R(z)+.003,z);turned(o,[cos(a),sin(a),0],[[.0150,0],[.0125,.004],[.0075,.011]],metal,5)}
  // Moulded carry handle on bolted pads.
  const path=[[-.098,.940],[-.094,.985],[-.066,1.020],[.066,1.020],[.094,.985],[.098,.940]].map(([y,z])=>[.092,y,z]),hand=grub(SHELL,.55);
  {const n=8,b=V.length/10;path.forEach((p,k)=>{const d=unit(sub(path[Math.min(5,k+1)],path[Math.max(0,k-1)])),u=[1,0,0],v=cross(d,u);for(let i=0;i<=n;i++){const t=TAU*(i%n)/n,e=add(mul(u,cos(t)*.0165),mul(v,sin(t)*.0120)),q=add(p,e);put(q,unit(add(mul(u,cos(t)/.0165),mul(v,sin(t)/.0120))),k===2||k===3?tint(hand(q),0xd49a74,.30):hand(q))}});for(let k=0;k<5;k++)for(let i=0;i<n;i++){const q=b+k*(n+1)+i,w=q+n+1;I.push(q,q+1,w+1,q,w+1,w)}}
  for(const s of [-1,1]){block(.066,.118,s*.098-.026,s*.098+.026,.934,.947,hand,.005);for(const x of [.073,.111])turned([x,s*.098+s*.016,.946],[0,0,1],[[.0068,0],[.0055,.006]],metal,6)}
  // Battery case, strap and double-sided amber lamp.
  const X=-.055,Z=1.148,yellow=grub(CASE,.5),dark=grub(CHAR,.3);
  block(X-.052,X+.052,-.088,.088,.934,.946,metal,.006);block(X-.037,X+.037,-.073,.073,.944,1.058,yellow,.009);
  for(const s of [-1,1])turned([X,s*.080,.945],[0,0,1],[[.0105,0],[.0085,.009]],metal,6);
  for(const s of [-1,1])turned([X+s*.037,-.050,1.030],[s,0,0],[[.0065,0],[.005,.004]],metal,6);
  block(X-.021,X+.021,-.034,.034,1.054,1.080,dark,.005);
  turned([X-.029,0,Z],[1,0,0],[[.0865,0],[.0865,.058]],dark,14,false);
  for(const s of [-1,1]){                                         // bezel, fresnel steps and bright centre
    const lens=k=>(p,i)=>tint(shade(AMBER,(i%3?1.02:.91)*k),SOOT,.22*step(.5,.9,noise(p[1]*30,p[2]*30,s+3))+.16*step(Z,Z-.07,p[2]));
    turned([X+s*.029,0,Z],[s,0,0],[[.0865,0],[.0740,.004,dark],[.0730,-.001,lens(.82)],[.0520,.010,lens(1)],[.0260,.015,lens(1.14)]].map((q,k)=>k===0?[...q,dark]:q),lens(1),14)
  }
  turned([X,.030,Z+.080],[0,0,1],[[.0085,0],[.0065,.016]],()=>rgb(0x4d565a),6);                          // light sensor
  return {vertices:new Float32Array(V),indices:new Uint32Array(I)}
}
