// Pier 20 truck cab trim: roof liner, visors, pillars, doors, footwell, seats, column, steering wheel.
// Metres from the driver's eye. x right, y up, z forward. No imports. Built once and shared.
// Vertex: position, normal, sRGB 0..1, roughness, metallic, part (0 static, 1 steering wheel).
// Wheel pivot [0,-.346,.484], axis [0,-sin(.30),cos(.30)] = [0,-.295520,.955336] pointing away from
// the driver. Positive angle, v*cos+cross(axis,v)*sin+axis*dot(axis,v)*(1-cos), steers left.
// buildTrim20(y) moves wheel, column and stalks to another pivot height; the default is the briefed -.346.
const built=new Map();
export function buildTrim20(pivotY=-.346){const y=Number.isFinite(pivotY)?pivotY:-.346;if(!built.has(y))built.set(y,build(y));return built.get(y)}

function build(pivotY){
  const V=[],I=[],{PI,sin,cos,abs,min,max,hypot,floor,round}=Math,TAU=PI*2;let part=0;
  const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,mix=(a,b,t)=>a+(b-a)*t,step=(a,b,v)=>{v=clamp((v-a)/(b-a));return v*v*(3-2*v)};
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(hypot(...a)||1));
  const cell=(x,y,z)=>{let h=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1274126177);h=Math.imul(h^(h>>>13),1103515245);return ((h^(h>>>16))>>>0)/4294967296};
  const noise=(x,y,z)=>{const X=floor(x),Y=floor(y),Z=floor(z),s=v=>v*v*(3-2*v),a=s(x-X),b=s(y-Y),c=s(z-Z);let r=0;for(let i=0;i<8;i++)r+=cell(X+(i&1),Y+(i>>1&1),Z+(i>>2))*(i&1?a:1-a)*(i&2?b:1-b)*(i&4?c:1-c);return r};
  // Finishes: colour, roughness, metallic, strength of the mottling.
  const SKIN=[[.150,.152,.153],.64,0,.22],HARD=[[.118,.121,.123],.56,0,.14],PAD=[[.185,.183,.176],.78,0,.20],LINER=[[.325,.318,.300],.93,0,.14],LEATHER=[[.112,.108,.104],.46,0,.22],
    CLOTH=[[.205,.205,.200],.92,0,.22],MAT=[[.098,.097,.094],.90,0,.30],SEAL=[[.052,.053,.054],.82,0,.10],ALLOY=[[.585,.590,.588],.34,.92,.10],DARK=[[.245,.250,.252],.38,.85,.10],THREAD=[[.640,.520,.340],.80,0,.16],AMBER=[[.690,.395,.130],.52,0,.12],PALE=[[.760,.750,.700],.55,0,.05];
  const put=(p,n,m,dust=0)=>{
    const [c,r,k,s]=m,q=noise(p[0]*31+40,p[1]*31+40,p[2]*31+40),t=noise(p[0]*7+9,p[1]*7+11,p[2]*7+13),v=1+s*(.6*(q-.5)+.8*(t-.5)),d=clamp(dust*(.5+.9*t)+(k?0:.055*max(0,n[1])*t)),D=[.47,.42,.345];
    V.push(...p,...n,...c.map((x,i)=>clamp(mix(x*v,D[i],d))),clamp(mix(r,.93,d*.8)+.10*(q-.5)),k*(1-d),part);return V.length/12-1
  };
  const P=i=>[V[i*12],V[i*12+1],V[i*12+2]],N=i=>[V[i*12+3],V[i*12+4],V[i*12+5]];
  const tri=(a,b,c)=>{const g=cross(sub(P(b),P(a)),sub(P(c),P(a)));if(hypot(...g)<2e-10)return;dot(g,add(add(N(a),N(b)),N(c)))<0?I.push(a,c,b):I.push(a,b,c)};
  const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)};

  // Smooth surface f(u,v); out gives the visible side.
  function grid(nu,nv,f,m,out,dust){
    const b=V.length/12,e=1e-3;
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      const u=i/nu,v=j/nv,p=f(u,v);let n=unit(cross(sub(f(u+e,v),f(u-e,v)),sub(f(u,v+e),f(u,v-e))));const o=typeof out==='function'?out(p):out;if(dot(n,o)<0)n=mul(n,-1);
      put(p,n,typeof m==='function'?m(u,v,p):m,dust?dust(p,n):0)
    }
    for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=b+j*(nu+1)+i;quad(a,a+1,a+nu+2,a+nu+1)}
  }
  const WORLD=[[1,0,0],[0,1,0],[0,0,1]];
  // Rounded block, half sizes h, optional displacement along the normal.
  function block(o,h,r,m,B=WORLD,div=1,arc=2,bump,dust){
    r=min(r,...h.map(x=>x*.999));if(r<.0062)arc=1;
    const line=k=>{const a=h[k],L=[],dv=Array.isArray(div)?div[k]:div;for(let i=0;i<arc;i++)L.push(-a+r*(1-Math.tan(PI/4*(1-i/arc))));for(let i=0;i<=dv;i++)L.push(mix(-a+r,a-r,i/dv));for(let i=arc-1;i>=0;i--)L.push(a-r*(1-Math.tan(PI/4*(1-i/arc))));return L};
    const world=p=>add(o,add(add(mul(B[0],p[0]),mul(B[1],p[1])),mul(B[2],p[2]))),turn=n=>add(add(mul(B[0],n[0]),mul(B[1],n[1])),mul(B[2],n[2]));
    for(let k=0;k<3;k++)for(const s of [-1,1]){
      const A=(k+1)%3,C=(k+2)%3,LA=line(A),LC=line(C),b=V.length/12;
      for(const c of LC)for(const a of LA){
        const p=[0,0,0];p[k]=s*h[k];p[A]=a;p[C]=c;const q=p.map((x,i)=>clamp(x,-(h[i]-r),h[i]-r));let n=unit(sub(p,q)),w=add(q,mul(n,r));
        if(bump){const e=1.5e-3,d=bump(w),g=[0,1,2].map(i=>{const t=[...w];t[i]+=e;return (bump(t)-d)/e}),gn=dot(g,n);w=add(w,mul(n,d));n=unit(sub(n,sub(g,mul(n,gn))))}
        const pw=world(w),nw=turn(n);put(pw,nw,typeof m==='function'?m(w,n):m,dust?dust(w,n):0)
      }
      const L=LA.length;for(let j=0;j+1<LC.length;j++)for(let i=0;i+1<L;i++){const a=b+j*L+i;quad(a,a+1,a+L+1,a+L)}
    }
  }
  const smooth=(Q,k)=>{const R=[];for(let i=0;i+1<Q.length;i++){const a=Q[max(0,i-1)],b=Q[i],c=Q[i+1],d=Q[min(Q.length-1,i+2)];for(let j=0;j<k;j++){const t=j/k;R.push(b.map((_,x)=>.5*(2*b[x]+(c[x]-a[x])*t+(2*a[x]-5*b[x]+4*c[x]-d[x])*t*t+(3*b[x]-a[x]-3*c[x]+d[x])*t*t*t)))}}R.push(Q[Q.length-1]);return R};
  function tube(Q,r,m,n=8,cap=true){                                  // r: number, or function of 0..1 along the path
    const L=Q.length-1,b=V.length/12;let d=unit(sub(Q[1],Q[0])),u=unit(cross(abs(d[1])>.9?[1,0,0]:[0,1,0],d));
    for(let k=0;k<=L;k++){
      d=unit(sub(Q[min(L,k+1)],Q[max(0,k-1)]));u=unit(sub(u,mul(d,dot(u,d))));const v=cross(d,u),R=typeof r==='function'?r(k/L):r;
      for(let i=0;i<=n;i++){const a=TAU*(i%n)/n,e=add(mul(u,cos(a)),mul(v,sin(a)));put(add(Q[k],mul(e,R)),e,typeof m==='function'?m(k/L,a):m)}
    }
    for(let k=0;k<L;k++)for(let i=0;i<n;i++){const a=b+k*(n+1)+i;quad(a,a+1,a+n+2,a+n+1)}
    if(cap)for(const k of [0,L]){const e=unit(sub(Q[k],Q[k?L-1:1])),c=put(Q[k],e,typeof m==='function'?m(k/L,0):m),s=V.length/12;for(let i=0;i<=n;i++)put(P(b+k*(n+1)+i),e,typeof m==='function'?m(k/L,0):m);for(let i=0;i<n;i++)tri(c,s+i,s+i+1)}
  }
  function lathe(o,axis,rows,m,n=16,ref){                              // rows: [radius, height, finish?]
    const d=unit(axis),u=unit(ref??cross(abs(d[1])>.9?[1,0,0]:[0,1,0],d)),v=cross(d,u);
    for(let k=0;k+1<rows.length;k++){
      const [r,h,f]=rows[k],[R,H]=rows[k+1],l=hypot(R-r,H-h);if(l<1e-7)continue;const b=V.length/12;
      for(let i=0;i<=n;i++){const a=TAU*(i%n)/n,e=add(mul(u,cos(a)),mul(v,sin(a))),q=unit(add(mul(e,(H-h)/l),mul(d,(r-R)/l)));put(add(add(o,mul(e,r)),mul(d,h)),q,f??m);put(add(add(o,mul(e,R)),mul(d,H)),q,f??m)}
      for(let i=0;i<n;i++){const a=b+2*i;quad(a,a+2,a+3,a+1)}
    }
  }
  const bolt=(o,d,r=.005)=>lathe(o,d,[[r*1.35,0,DARK],[r*1.02,r*.24],[r*.86,r*.82],[r*.46,r*.85],[r*.42,r*.30,SEAL],[0,r*.30]],ALLOY,8);
  function stitch(Q,n,w=.0011,len=.55,m=THREAD){                        // raised thread laid along a path with surface normals n(k)
    let total=0;const S=[0];for(let i=1;i<Q.length;i++)S.push(total+=hypot(...sub(Q[i],Q[i-1])));const gap=.0125,count=max(1,round(total/gap));let k=0;
    for(let i=0;i<count;i++){const s=(i+.5)*total/count;while(k+2<S.length&&S[k+1]<s)k++;const t=(s-S[k])/(S[k+1]-S[k]),p=Q[k].map((x,j)=>mix(x,Q[k+1][j],t)),z=unit(sub(Q[k+1],Q[k])),y0=typeof n==='function'?n(p):n,y=unit(sub(y0,mul(z,dot(z,y0)))),x=cross(y,z);box(add(p,mul(y,w*.35)),[w,w*.75,gap*len*.5],m,[x,y,z],true)}
  }
  function box(o,h,m,B=WORLD,open=false){                                          // plain block for slats and thread
    for(let k=0;k<3;k++)for(const s of [-1,1]){if(open&&(k===2||(k===1&&s<0)))continue;const A=(k+1)%3,C=(k+2)%3,n=mul(B[k],s),q=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,c])=>put(add(o,add(mul(n,h[k]),add(mul(B[A],a*h[A]),mul(B[C],c*h[C])))),n,m));quad(...q)}
  }
  const ridge=(x,w)=>{const a=abs(x)/w;return a>=1?0:(1-a*a)**2};          // rounded pulse, 1 at the centre

  // ------------------------------------------------------------------ roof liner, header and visors
  const roofY=(x,z)=>.402+.060*step(.84,.25,z)-.052*step(.78,1.0,abs(x-.13)/.99*.99)-.020*step(-.15,-.55,z);
  const press=(x,z)=>{let d=0;for(const c of [-.50,-.185,.445,.76])d+=ridge(x-c,.020);return -.0065*d*step(.74,.66,z)-.005*ridge(z-.70,.014)-.005*ridge(z-.10,.014)};
  grid(46,18,(u,v)=>{const x=mix(-.872,1.132,u),z=mix(.846,-.56,v);return [x,roofY(x,z)-press(x,z),z]},LINER,[0,-1,0]);
  tube([-.84,-.5,-.1,.36,.76,1.10].map(x=>[x,.400,.852]),.0225,SKIN,12);                       // header roll
  stitch([[-.79,.3795,.838],[1.05,.3795,.838]],[0,-.75,-.66],.0010);
  for(const [a,b] of [[-.685,.075],[.185,.945]]){
    const t=.17,Y=[0,cos(t),-sin(t)],Z=[0,sin(t),cos(t)],c=(a+b)/2,w=(b-a)/2,o=[c,.3200,.8120];
    block(o,[w,.0530,.0085],.0080,(p,n)=>abs(n[2])>.8&&abs(p[0])<w-.022&&abs(p[1])<.036?PAD:SKIN,[[1,0,0],Y,Z],[26,8,1],2,p=>-.0016*(ridge(abs(p[0])-(w-.018),.005)*(abs(p[1])<.042?1:0)+ridge(abs(p[1])-.040,.005)*(abs(p[0])<w-.014?1:0)));
    const at=(x,y,z)=>add(o,add([x,0,0],add(mul(Y,y),mul(Z,z))));
    for(const y of [-.046,.046])stitch([at(-w+.02,y,-.0085),at(w-.02,y,-.0085)],mul(Z,-1),.0009);
    tube([at(-w-.018,.056,0),at(w+.018,.056,0)],.0052,DARK,8);
    for(const s of [-1,1]){const p=at(s*(w+.010),.060,.002);block(add(p,[0,.010,.004]),[.013,.017,.013],.005,HARD);bolt(add(p,[0,.002,-.0095]),[0,-.2,-1],.0040)}
  }
  // Overhead lamp and console between the visors.
  block([.130,.402,.600],[.105,.020,.105],.014,HARD,WORLD,1,2);block([.130,.381,.600],[.060,.0035,.034],.003,PALE);
  for(const s of [-1,1]){block([.130+s*.082,.381,.600],[.012,.004,.020],.003,DARK);bolt([.130+s*.082,.3815,.672],[0,-1,0],.0042)}

  // ------------------------------------------------------------------ slim A pillars
  for(const s of [-1,1]){
    const X=s<0?-.814:1.074,A=[X,-.318,.9854],B=[X,.392,.8487],d=unit(sub(B,A)),f=unit(cross([1,0,0],d)),fw=f[2]>0?f:mul(f,-1);
    const body=(u,v)=>{const a=TAU*u,q=abs(cos(a))**.62*Math.sign(cos(a)),w=abs(sin(a))**.62*Math.sign(sin(a)),fl=1+.75*step(.12,0,v)+.55*step(.93,1.02,v),g=1-.10*ridge(w-.15,.16)*(q*s<0?1:0);return add(add(add(A,mul(sub(B,A),v)),[q*.0135*fl*g,0,0]),mul(fw,w*.0265*(1+.35*(fl-1))+.010))};
    grid(20,16,body,SKIN,p=>{const t=dot(sub(p,A),d);return sub(p,add(add(A,mul(d,t)),mul(fw,.010)))});
    const run=(x,z)=>smooth([0,.25,.5,.75,1].map(v=>add(add(add(A,mul(sub(B,A),v)),[x,0,0]),mul(fw,z))),3);
    tube(run(0,.0385),.0058,SEAL,8);tube(run(-s*-.0125,.0310),.0038,SEAL,6);
    stitch(run(0,-.0172),mul(fw,-1),.0009);
    for(const v of [.14,.50,.86])bolt(add(add(A,mul(sub(B,A),v)),add([-s*.0132,0,0],mul(fw,.012))),[-s,0,0],.0036);
  }

  // ------------------------------------------------------------------ doors
  const SILL=-.225;
  for(const s of [-1,1]){
    const X=s<0?-.872:1.132,inn=-s,top=SILL,bot=-1.0;
    const rise=(y,z)=>{
      const arm=step(-.500,-.455,y)*step(-.372,-.402,y)*step(-.24,-.17,z)*step(.60,.46,z),pocket=step(-.955,-.925,y)*step(-.735,-.765,y)*step(-.16,-.10,z)*step(.30,.24,z);
      const insert=step(-.365,-.352,y)*step(-.252,-.265,y)*step(-.24,-.22,z)*step(.63,.61,z),lower=step(-.515,-.530,y)*step(-.715,-.700,y)*step(-.22,-.20,z)*step(.62,.60,z);
      return .016+.046*arm+.030*pocket+.010*step(-.27,-.235,y)-.006*insert-.004*lower-.004*ridge(y+.525,.007)-.004*ridge(y+.725,.007)-.004*ridge(z-.655,.007)*step(-.97,-.94,y)
    };
    grid(30,44,(u,v)=>{const z=mix(.985,-.300,u),y=mix(bot,top,v);return [X+inn*rise(y,z),y,z]},(u,v,p)=>{const [,y,z]=p;return (y>-.362&&y<-.255&&z>-.23&&z<.62)||(y<-.52&&y>-.71&&z>-.21&&z<.61)?LEATHER:y>-.50&&y<-.37&&z<.55?PAD:y<-.73?HARD:SKIN},[inn,0,0],(p,n)=>.42*step(-.72,-.99,p[1]));
    const on=(y,z,e=0)=>[X+inn*(rise(y,z)+e),y,z],row=(y,a,b)=>Array.from({length:25},(_,i)=>on(y,mix(a,b,i/24)));
    for(const [a,b,n] of [[-.354,-.263,5],[-.700,-.531,9]])grid(6,n*5,(u,v)=>{const z=mix(.606,-.206,u),y=mix(a,b,v),e=min(step(0,.02,u),step(1,.98,u),step(0,.05,v),step(1,.95,v));return [X+inn*(rise(y,z)+e*(.0015+.0052*abs(sin(v*n*PI))**.55)),y,z]},LEATHER,[inn,0,0]);
    block([X+inn*.030,-.268,.958],[.024,.052,.034],.012,SKIN);                                  // closes the corner behind the pillar foot
    for(const y of [-.244,-.371,-.5125])stitch(row(y,.60,-.21),[inn,0,0]);
    // Window ledge, frame and glass channel.
    block([X+inn*.006,SILL+.004,.345],[.026,.0135,.640],.011,SKIN,WORLD,[1,1,6],2);
    block([X-inn*.004,.390,.270],[.026,.024,.585],.014,SKIN,WORLD,[1,1,5],2);
    block([X-inn*.002,.075,-.335],[.030,.335,.045],.016,SKIN,WORLD,[1,4,1],2);
    const chan=smooth([[X+inn*.010,SILL+.020,.935],[X+inn*.010,SILL+.020,.35],[X+inn*.010,SILL+.020,-.27],[X+inn*.010,-.185,-.288],[X+inn*.010,.07,-.288],[X+inn*.010,.335,-.288],[X+inn*.010,.364,-.26],[X+inn*.010,.364,.30],[X+inn*.010,.364,.835]],2);
    tube(chan,.0065,SEAL,8);tube(chan.map(p=>add(p,[inn*.007,0,0])),.0026,SEAL,6);
    // Pull handle, latch, lock pin, speaker and kick plate.
    const H=[[-.348,.445],[-.342,.425],[-.334,.385],[-.331,.315],[-.334,.245],[-.342,.205],[-.348,.185]],hx=[.012,.034,.048,.052,.048,.034,.012];
    tube(smooth(H.map(([y,z],i)=>on(-.31,z,hx[i]).map((c,k)=>k===1?y+.030:c)),4),t=>.0100+.0022*ridge(t-.5,.36),LEATHER,12);
    for(const z of [.450,.180]){const p=on(-.318,z,.002);lathe(p,[inn,0,0],[[.0205,0,DARK],[.0200,.005,DARK],[.0165,.0085],[.0150,.0120],[0,.0125]],HARD,18);bolt(add(p,[inn*.0122,0,0]),[inn,0,0],.0048)}
    {const p=on(-.300,.560,.001);block(add(p,[inn*.003,0,0]),[.006,.026,.047],.005,DARK,WORLD,1,2);block(add(p,[inn*.008,0,0]),[.003,.019,.039],.002,SEAL);const c=cos(.22),q=sin(.22);block(add(p,[inn*.016,.001,-.004]),[.0045,.0095,.035],.004,ALLOY,[[c,0,inn*q],[0,1,0],[-inn*q,0,c]],1,3)}
    lathe([X+inn*.010,SILL+.014,-.120],[0,1,0],[[.0085,0,SEAL],[.0080,.006,SEAL],[.0042,.007],[.0048,.026],[.0030,.031],[0,.0315]],HARD,12);
    {const p=on(-.845,.470,.001),rows=[[.088,0,DARK],[.086,.007,DARK],[.079,.009]];for(let i=0;i<6;i++){const r=.076-i*.0112;rows.push([r,.0035,SEAL],[r-.0014,.0085],[r-.0062,.0085],[r-.0076,.0035,SEAL])}rows.push([.004,.0060],[0,.0065]);lathe(p,[inn,0,0],rows,HARD,20);for(let i=0;i<4;i++){const a=PI/4+i*PI/2;bolt(add(p,[inn*.0065,.0825*sin(a),.0825*cos(a)]),[inn,0,0],.0030)}}
    block([X+inn*.020,-.985,.30],[.008,.030,.560],.006,ALLOY,WORLD,[1,1,4],1);
    for(const z of [.80,.30,-.20])bolt([X+inn*.0282,-.985,z],[inn,0,0],.0050);
    for(const [y,z] of [[-.955,.930],[-.955,-.270],[-.560,-.272],[-.560,.680]])bolt(on(y,z),[inn,0,0],.0052);
    // Demister pod above the end of the dash.
    {
      const c=[X+inn*.030,-.252,.800],a=.34,x=[inn*cos(a),0,-sin(a)],z=[inn*sin(a),0,cos(a)],B=[x,[0,1,0],z],at=(i,j,k)=>add(c,add(mul(x,i),add([0,j,0],mul(z,k))));
      block(c,[.020,.034,.072],.013,SKIN,B,1,2);block(at(.0190,0,0),[.0045,.0262,.0600],.0042,DARK,B,1,2);block(at(.0215,0,0),[.0028,.0215,.0550],.0020,SEAL,B);
      for(let i=0;i<6;i++){const t=.48,u=add(mul(x,cos(t)),[0,sin(t),0]),w=cross(z,u);box(at(.0235,-.0172+i*.0069,0),[.0052,.0010,.0535],HARD,[u,w,z])}
      for(const k of [-.018,.018])box(at(.0222,0,k),[.0030,.0205,.0012],HARD,B);block(at(.0285,.0000,0),[.0040,.0060,.0045],.0016,ALLOY,B);
      for(const k of [-.0655,.0655])bolt(at(.0198,0,k),x,.0030)
    }
  }
  // Grab handle on the passenger pillar, outside the windscreen opening.
  {const Q=smooth([[1.062,-.150,.928],[1.044,-.130,.915],[1.036,-.040,.895],[1.036,.090,.870],[1.044,.180,.853],[1.062,.200,.855]],5);tube(Q,.0098,LEATHER,12);for(const p of [Q[0],Q[Q.length-1]])lathe(add(p,[.006,0,0]),[-1,0,0],[[.0175,0,DARK],[.0165,.009,DARK],[.0120,.013],[0,.0135]],HARD,16)}

  // ------------------------------------------------------------------ footwell
  const hump=(x,z)=>.135*step(.145,.215,x)*step(.470,.400,x)*step(1.02,.5,abs(z-.30));
  const FY=-1.030,toe=z=>.330*step(.78,1.10,z);
  const wells=[[-.760,.105],[.515,1.030]];
  grid(44,22,(u,v)=>{const x=mix(-.868,1.128,u),z=mix(1.02,-.46,v);return [x,FY+hump(x,z)+toe(z)+.030*step(.80,.866,abs(x-.13)*.866)-.016*max(...wells.map(([a,b])=>step(a,a+.045,x)*step(b,b-.045,x)))*step(-.10,-.04,z)*step(.91,.85,z),z]},CLOTH,[0,1,0],p=>.10+.22*step(.1,.6,p[2])*step(.40,0,abs(p[0]+.25)));
  for(const [a,b] of wells)grid(6,108,(u,v)=>{const z=mix(-.095,.905,v),x=mix(a,b,u),e=min(step(0,.03,u),step(1,.97,u),step(0,.012,v),step(1,.988,v));return [x,FY+hump(x,z)+toe(z)+.001+e*(.009+.0050*step(.20,.75,.5-.5*cos(v*27*TAU))),z]},MAT,[0,1,0],p=>.10+.26*step(.1,.6,p[2])*step(.36,0,abs(p[0]-(a+b)/2)));
  grid(40,6,(u,v)=>{const x=mix(-.868,1.128,u);return [x,mix(FY+toe(1.02),-.640,v),1.018+.004*sin(u*40)]},HARD,[0,0,-1]);
  block([-.665,-.925,.770],[.052,.012,.135],.008,HARD,[[1,0,0],[0,cos(.62),-sin(.62)],[0,sin(.62),cos(.62)]],2,2);   // left foot rest
  for(let i=0;i<6;i++){const k=-.10+i*.040;box(add([-.665,-.925,.770],add(mul([0,cos(.62),-sin(.62)],.0135),mul([0,sin(.62),cos(.62)],k))),[.043,.0026,.0055],SEAL,[[1,0,0],[0,cos(.62),-sin(.62)],[0,sin(.62),cos(.62)]])}

  // ------------------------------------------------------------------ seats
  function seat(cx,full){
    const w=.262,o=[cx,-.735,-.135],cush=p=>{const side=step(.150,.215,abs(p[0])),mid=1-side,t=p[1]>0?1:0;return t*(.024*side*(1-.5*step(.10,.24,p[2]))+mid*(-.0070*ridge(((p[2]+.02)/.088%1+1.5)%1-.5,.40)-.002))-.0060*ridge(abs(p[0])-.158,.030)*t-.005*ridge(p[1]-.012,.006)};
    block(o,[w,.078,.268],.050,(p,n)=>n[1]>.5&&abs(p[0])<.156?CLOTH:LEATHER,WORLD,full?[16,2,20]:[12,2,11],2,cush);
    for(const s of [-1,1]){stitch(Array.from({length:21},(_,i)=>[cx+s*.1690,-.735+.0795+.0035,mix(-.335,.060,i/20)]),[0,1,0]);tube(smooth([[-.21],[0],[.21]].map(([x])=>[cx+x,-.724,.1345]),3),.0032,THREAD,6)}
    block([cx,-.860,-.120],[.200,.052,.205],.012,HARD);for(const s of [-1,1]){block([cx+s*.190,-.955,-.120],[.016,.055,.235],.006,DARK);bolt([cx+s*.190,-.934,.117],[0,0,1],.0060)}
    if(!full)return;
    const t=.20,Y=[0,cos(t),-sin(t)],Z=[0,sin(t),cos(t)],b=add([cx,-.665,-.395],mul(Y,.330)),back=p=>{const f=p[2]>0?1:0,side=step(.145,.210,abs(p[0]));return f*(.028*side+(1-side)*(-.0070*ridge(((p[1]+.02)/.088%1+1.5)%1-.5,.40)))-.006*ridge(abs(p[0])-.153,.030)*f};
    block(b,[.250,.335,.062],.048,(p,n)=>n[2]>.5&&abs(p[0])<.150&&p[1]<.27?CLOTH:LEATHER,[[1,0,0],Y,Z],[16,24,1],2,back);
    block(add(b,mul(Y,.425)),[.135,.072,.045],.036,LEATHER,[[1,0,0],Y,Z],[4,2,1],3);for(const s of [-1,1])tube([add(add(b,mul(Y,.33)),[s*.060,0,0]),add(add(b,mul(Y,.375)),[s*.060,0,0])],.0062,ALLOY,8);
    block([cx-.275,-.690,-.170],[.012,.026,.034],.006,HARD);block([cx-.2885,-.672,-.170],[.004,.008,.017],.002,[[.62,.12,.09],.5,0,.06])
  }
  seat(.715,true);seat(0,false);

  // ------------------------------------------------------------------ steering wheel and column
  const PV=[0,pivotY,.484],T=.30,U=[0,cos(T),sin(T)],F=[0,sin(T),-cos(T)],A=mul(F,-1),R=[1,0,0],E=.162;
  const W=(x,y,f=0)=>add(PV,add(add(mul(R,x),mul(U,y)),mul(F,f)));      // f is toward the driver
  // Column: clamshell shroud, gaiter ring and two stalks.
  {
    const oval=(u,v)=>{const a=TAU*u,s=mix(.022,.212,v),k=1+.16*step(.35,0,v)+.10*step(.75,1,v),c=cos(a),q=sin(a),e=.80,x=abs(c)**e*Math.sign(c)*.0360*k,y=(abs(q)**e*Math.sign(q)*.0330-.0060)*k-.0016*0;return W(x,y,-s)};
    grid(30,16,oval,HARD,p=>{const d=sub(p,PV),f=dot(d,F);return sub(d,add(mul(F,f),mul(U,-.006)))});
    for(const s of [-1,1])tube(smooth([.03,.09,.15,.205].map(q=>W(s*.0405*(1+.16*step(.35,0,(q-.022)/.19)),-.0060,-q)),3),.0016,SEAL,6);
    lathe(W(0,-.004,-.016),F,[[.0440,-.010],[.0445,-.002],[.0400,.003],[.0300,.004]],SEAL,28);
    for(const q of [.060,.160])bolt(W(0,.0268,-q),U,.0040);
    for(const s of [-1,1]){
      const Q=smooth([W(s*.030,-.006,-.048),W(s*.058,-.005,-.047),W(s*.096,.001,-.043),W(s*.136,.006,-.037)],5),L=Q.length-1,dir=unit(sub(Q[L],Q[L-1]));
      lathe(W(s*.034,-.006,-.048),[s,0,0],[[.0150,0,SEAL],[.0140,.008,SEAL],[.0100,.011],[.0085,.018],[.0050,.019]],HARD,16);
      tube(Q,t=>mix(.0066,.0050,t),HARD,12);
      lathe(Q[L],dir,[[.0050,-.002],[.0084,.001],[.0090,.004,DARK],[.0090,.0065,DARK],[.0080,.007],[.0084,.010],[.0088,.028],[.0078,.033],[.0040,.0355],[0,.0360]],HARD,18);
      for(let i=0;i<10;i++){const a=TAU*i/10,x=unit(cross([0,1,0],dir)),y=cross(dir,x),e=add(mul(x,cos(a)),mul(y,sin(a)));box(add(add(Q[L],mul(dir,.0190)),mul(e,.0087)),[.0007,.0010,.0075],SEAL,[cross(dir,e),e,dir])}
      for(let i=0;i<3;i++){const p=Q[round(L*(.50+.13*i))];box(add(p,mul(F,.0056)),[.0008,.0026,.0006],PALE,[R,U,F])}
    }
  }
  part=1;
  {
    // Leather rim: thumb swells at ten and two, finger scallops behind, seam facing the hub.
    const NU=128,NV=14,near=(a,b)=>{let d=abs(a-b)%TAU;return d>PI?TAU-d:d};
    const thick=(a,t)=>{const g=max(...[.62,PI-.62].map(b=>step(.40,.10,near(a,b)))),behind=max(0,-sin(t));return .0098*(1+.10*g+.055*g*behind*cos(a*46)-.06*ridge(near(t,PI),.22))};
    const rim=(a,t)=>{const r=thick(a,t),q=E+r*cos(t);return W(q*cos(a),q*sin(a),r*1.04*sin(t))};
    const grip=a=>max(...[.50,PI-.50].map(b=>step(.50,.44,near(a,b))));
    grid(NU,NV,(u,v)=>rim(TAU*u,TAU*v),(u,v)=>{const g=grip(TAU*u);return g>.5?[[.150,.146,.140],.68,0,.50]:LEATHER},p=>{const d=sub(p,PV),x=dot(d,R),y=dot(d,U),l=hypot(x,y);return sub(p,W(x/l*E,y/l*E))});
    for(const b of [.06,.94,PI-.94,PI-.06]){const Q=Array.from({length:17},(_,i)=>rim(b,TAU*i/16));tube(Q,.0011,SEAL,6,false)}
    for(let i=0;i<84;i++){                                              // crossed thread, seam side tipped toward the driver
      const a=TAU*(i+.5)/84,t=PI-.42,p=rim(a,t),r=unit(add(mul(R,cos(a)),mul(U,sin(a)))),c=add(mul(R,-sin(a)),mul(U,cos(a))),n=unit(add(mul(r,cos(t)),mul(F,sin(t)))),s=cross(n,c);
      for(const k of [-1,1]){const z=unit(add(c,mul(s,k*.62)));box(add(p,mul(n,.0003)),[.00050,.00045,.0031],THREAD,[cross(n,z),n,z],true)}
    }
    grid(8,12,(u,v)=>{const a=PI/2+mix(-.034,.034,u),t=TAU*v,r=.0104,q=E+r*cos(t);return W(q*cos(a),q*sin(a),r*1.04*sin(t))},AMBER,p=>{const d=sub(p,PV),x=dot(d,R),y=dot(d,U),l=hypot(x,y);return sub(p,W(x/l*E,y/l*E))});
    // Four spokes: satin alloy over a dark moulded back. The upper opening stays clear for the gauges.
    for(const [a,w] of [[-.10,.0150],[PI+.10,.0150],[-1.16,.0105],[PI+1.16,.0105]]){
      const r=add(mul(R,cos(a)),mul(U,sin(a))),c=add(mul(R,-sin(a)),mul(U,cos(a))),wide=q=>w*(1+.75*step(.075,.036,q)+.38*step(.125,.157,q)),lift=q=>mix(.0105,.0005,step(.045,.150,q));
      const face=(u,v,d,k)=>{const q=mix(.036,.1555,u),s=mix(-1,1,v),e=1-abs(s)**4;return add(add(add(PV,mul(r,q)),mul(c,s*wide(q)*k)),mul(F,lift(q)+d*e))};
      grid(16,6,(u,v)=>face(u,v,.0052,1),SKIN,F);grid(16,6,(u,v)=>face(u,v,-.0085,1),HARD,A);
      grid(16,6,(u,v)=>add(face(mix(.22,.94,u),v,.0030,.56),mul(F,.0034*(1-abs(mix(-1,1,v))**6))),ALLOY,F);
      const at=q=>add(add(PV,mul(r,q)),mul(F,lift(q)+.0056));bolt(at(.137),F,.0034);
      if(w>.012)for(const [q,k] of [[.076,DARK],[.094,DARK],[.112,DARK]])block(add(at(q),mul(F,.0008)),[.0066,.0052,.0018],.0015,k,[r,c,F],1,2);
      else block(at(.092),[.018,.0026,.0012],.0011,SEAL,[r,c,F])
    }
    // Hub: padded horn button inside an alloy bezel.
    const squ=(a,k)=>{const c=abs(cos(a))**3.1,s=abs(sin(a))**3.1;return k/(c+s)**(1/3.1)};
    grid(40,5,(u,v)=>{const a=TAU*u,r=squ(a,mix(.0520,.0475,v));return W(r*cos(a)*1.12,r*sin(a)*.94,mix(-.012,.0170,step(0,1,v)))},HARD,p=>sub(p,PV));
    grid(40,6,(u,v)=>{const a=TAU*u,t=PI*v,r=squ(a,.0462+.0026*cos(t));return W(r*cos(a)*1.12,r*sin(a)*.94,.0168+.0030*sin(t))},ALLOY,p=>{const d=sub(p,PV),x=dot(d,R),y=dot(d,U),l=hypot(x,y)||1;return add(mul(F,1),mul(add(mul(R,x/l),mul(U,y/l)),.2))});
    grid(40,8,(u,v)=>{const a=TAU*u,k=mix(.0005,.0436,v),r=squ(a,k);return W(r*cos(a)*1.12,r*sin(a)*.94,.0262-.0088*(k/.0436)**4-.0011*ridge(k-.0345,.0016))},(u,v)=>v>.95?SEAL:LEATHER,F);
    stitch(Array.from({length:61},(_,i)=>{const a=TAU*i/60,r=squ(a,.0372);return W(r*cos(a)*1.12,r*sin(a)*.94,.0219)}),F,.0007,.60);
    // Raised horn symbol.
    const hf=.0262;block(W(-.0085,0,hf),[.0030,.0030,.0007],.0006,PALE,[R,U,F]);
    {const z=.0007,q=[[-.0058,-.0020],[.0060,-.0078],[.0060,.0078],[-.0058,.0020]].map(([x,y])=>put(W(x,y,hf+z),F,PALE));quad(...q);box(W(.0072,0,hf),[.0010,.0092,.0008],PALE,[R,U,F])}
    lathe(W(0,0,-.012),A,[[.0500,0],[.0440,.006],[.0360,.008],[.0300,.012],[0,.012]],HARD,28);
  }
  return {vertices:new Float32Array(V),indices:new Uint32Array(I)}
}
