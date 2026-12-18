// Dump truck driver's cab for a transparent Canvas2D laid over the first-person road view.
// createCockpit19(canvas) -> {draw(data), dispose()}. No imports, network or page elements.
// The cab is painted once per size, light or wetness step. Each frame only repaints the
// instrument and steering wheel area, and does nothing at all when no reading has changed.
// Lengths are fractions of canvas height; u is measured from the centre line.
export function createCockpit19(canvas){
  const ctx=canvas.getContext('2d'),PI=Math.PI,TAU=PI*2,{min,max,abs,sin,cos,round,floor,exp}=Math;
  const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v,num=(v,d=0)=>Number.isFinite(+v)?+v:d,mix=(a,b,t)=>a+(b-a)*t;
  const FACE='"DIN Alternate","Bahnschrift","Roboto Condensed","Helvetica Neue",Arial,sans-serif';
  const RATED=12200,TOP=.60;                        // payload rating in kg; first row held in the dash layers
  const SPEED={u:-.205,y:.776,r:.083,lo:0,hi:80},TACH={u:.205,y:.776,r:.083,lo:0,hi:30};
  const BRAKE={u:-.387,y:.782,r:.060,lo:0,hi:12},LOAD={u:.387,y:.782,r:.060,lo:0,hi:16};
  const WHEEL={y:1.050,rx:.44,ry:.190,tube:.036},LCD={u:-.098,y:.727,w:.196,h:.112};
  const LAMPS=['beam','abs','tc','hold','brake','load','wet'];
  let W=0,H=0,cx=0,off=0,S=null,last=null,seen=[],dead=false,clock=null,unit='',lightStep=-1,wetStep=-1;
  const now={speed:0,rpm:0,bar:0,load:0,steer:0};

  const sheet=(w,h)=>{
    w=max(1,round(w));h=max(1,round(h));
    const c=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):Object.assign(canvas.ownerDocument.createElement('canvas'),{width:w,height:h});
    return {c,g:c.getContext('2d'),w,h}
  };
  const random=s=>()=>{s=Math.imul(s^s>>>15,1|s);s^=s+Math.imul(s^s>>>7,61|s);return ((s^s>>>14)>>>0)/4294967296};
  const X=u=>cx+u*H,Y=y=>y*H;
  const ramp=(g,x0,y0,x1,y1,stops)=>{const k=g.createLinearGradient(x0,y0,x1,y1);stops.forEach(([t,c])=>k.addColorStop(t,c));return k};
  const ball=(g,x,y,r,stops,fx=x,fy=y)=>{const k=g.createRadialGradient(fx,fy,0,x,y,r);stops.forEach(([t,c])=>k.addColorStop(t,c));return k};
  const disc=(g,x,y,r,fill)=>{g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=fill;g.fill()};
  const ring=(g,x,y,r,w,stroke,a=0,b=TAU)=>{g.beginPath();g.arc(x,y,r,a,b);g.lineWidth=w;g.strokeStyle=stroke;g.stroke()};
  const plate=(g,x,y,w,h,r,fill)=>{g.beginPath();g.roundRect(x,y,w,h,r);if(fill){g.fillStyle=fill;g.fill()}};
  const text=(g,s,x,y,size,fill,align='center',weight=600)=>{g.font=`${weight} ${size}px ${FACE}`;g.textAlign=align;g.textBaseline='middle';g.fillStyle=fill;g.fillText(s,x,y)};
  // Same noise every time, so nothing crawls when the window is resized.
  function grainTile(){
    const t=sheet(128,128),d=t.g.createImageData(128,128),r=random(91);
    for(let i=0;i<d.data.length;i+=4){const v=r();d.data[i]=d.data[i+1]=d.data[i+2]=v>.5?255:0;d.data[i+3]=abs(v-.5)*54}
    t.g.putImageData(d,0,0);return t
  }

  // ------------------------------------------------------------------ cab outline
  const edge=u=>{const a=abs(u),s=clamp((a-.475)/.125);return mix(.6615,.7055,s*s*(3-2*s))+.016*clamp((a-.6)/.45)**2};
  function dashPath(g,drop=0){
    const e=W/H/2;g.beginPath();g.moveTo(X(-e),Y(1.01));
    for(let i=0;i<=90;i++){const u=mix(-e,e,i/90);g.lineTo(X(u),Y(edge(u)+drop))}
    g.lineTo(X(e),Y(1.01));g.closePath()
  }
  function bolt(g,x,y,r,turn=0){
    disc(g,x+r*.14,y+r*.22,r*1.16,'rgba(0,0,0,.5)');
    disc(g,x,y,r,ball(g,x,y,r,[[0,'#a7a8a4'],[.62,'#7c7d7a'],[1,'#3f4140']],x-r*.35,y-r*.4));
    g.beginPath();for(let i=0;i<6;i++){const a=turn+i*TAU/6;g.lineTo(x+cos(a)*r*.55,y+sin(a)*r*.55)}g.closePath();g.fillStyle='#1b1c1c';g.fill();
    g.lineWidth=max(.6,r*.09);g.strokeStyle='rgba(225,222,210,.35)';g.stroke()
  }
  function vent(g,x,y,w,h){
    const r=h*.16;plate(g,x-h*.05,y-h*.04,w+h*.1,h*1.12,r*1.3,'rgba(0,0,0,.46)');
    plate(g,x,y,w,h,r,ramp(g,0,y,0,y+h,[[0,'#a9a9a3'],[.07,'#62635f'],[.5,'#3d3f3e'],[.94,'#282a2a'],[1,'#777771']]));
    const b=h*.085,ix=x+b,iy=y+b,iw=w-2*b,ih=h-2*b;plate(g,ix,iy,iw,ih,r*.7,'#080909');
    g.save();g.clip();
    for(let i=1;i<5;i++){g.fillStyle='rgba(255,255,255,.035)';g.fillRect(ix+iw*i/5,iy,max(1,h*.018),ih)}
    const n=5,s=ih/n;for(let i=0;i<n;i++){const q=iy+i*s;g.fillStyle=ramp(g,0,q+s*.2,0,q+s*.86,[[0,'#74756f'],[.14,'#4a4c4a'],[.6,'#292b2b'],[1,'#121313']]);g.fillRect(ix,q+s*.24,iw,s*.56)}
    plate(g,ix+iw*.47,iy+ih*.30,iw*.06,ih*.40,h*.02,ramp(g,0,iy+ih*.3,0,iy+ih*.7,[[0,'#8a8a84'],[1,'#2d2f2f']]));g.restore()
  }
  function knob(g,x,y,r,angle,kind){
    const a0=PI*.75,a1=PI*2.25;
    for(let i=0;i<=10;i++){
      const a=mix(a0,a1,i/10),t=i/10,c=kind==='heat'?`rgb(${round(mix(86,214,t))},${round(mix(148,92,t))},${round(mix(196,62,t))})`:'rgba(214,211,198,.72)';
      g.beginPath();g.moveTo(x+cos(a)*r*1.24,y+sin(a)*r*1.24);g.lineTo(x+cos(a)*r*1.40,y+sin(a)*r*1.40);g.lineWidth=max(1,r*.075);g.strokeStyle=c;g.stroke()
    }
    disc(g,x+r*.05,y+r*.12,r*1.12,'rgba(0,0,0,.55)');
    g.beginPath();for(let i=0;i<56;i++){const a=i*TAU/56,q=r*(i&1?1:.95);g.lineTo(x+cos(a)*q,y+sin(a)*q)}g.closePath();
    g.fillStyle=ramp(g,x-r,y-r,x+r,y+r,[[0,'#6c6d69'],[.45,'#2e3030'],[1,'#141515']]);g.fill();
    disc(g,x,y,r*.76,ball(g,x,y,r*.8,[[0,'#4c4e4c'],[.8,'#2b2d2d'],[1,'#191a1a']],x-r*.3,y-r*.4));
    ring(g,x,y,r*.76,max(.7,r*.035),'rgba(220,218,206,.28)',PI*.95,PI*1.8);
    g.beginPath();g.moveTo(x+cos(angle)*r*.22,y+sin(angle)*r*.22);g.lineTo(x+cos(angle)*r*.88,y+sin(angle)*r*.88);g.lineWidth=max(1.2,r*.12);g.lineCap='round';g.strokeStyle='#dedacb';g.stroke();g.lineCap='butt'
  }
  function glyph(g,kind,x,y,s,c){                                     // plain line pictograms, half size s
    g.save();g.translate(x,y);g.lineWidth=max(1,s*.17);g.strokeStyle=g.fillStyle=c;g.lineCap=g.lineJoin='round';g.beginPath();
    const L=(...p)=>{for(let i=0;i<p.length;i+=4){g.moveTo(p[i]*s,p[i+1]*s);g.lineTo(p[i+2]*s,p[i+3]*s)}};
    if(kind==='beam'||kind==='lamp'){const d=kind==='lamp'?.28:0;g.moveTo(.05*s,-.62*s);g.bezierCurveTo(1.05*s,-.6*s,1.05*s,.6*s,.05*s,.62*s);g.closePath();L(-.95,-.5+d,-.22,-.5,-.95,-.16+d,-.22,-.16,-.95,.18+d,-.22,.18,-.95,.5+d,-.22,.5)}
    else if(kind==='left'||kind==='right'){const k=kind==='left'?-1:1;[[.95,0],[.05,-.82],[.05,-.36],[-.85,-.36],[-.85,.36],[.05,.36],[.05,.82]].forEach(([a,b],i)=>i?g.lineTo(a*k*s,b*s):g.moveTo(a*k*s,b*s));g.closePath();g.fill()}
    else if(kind==='hold'||kind==='brake'||kind==='abs'){g.arc(0,0,.62*s,0,TAU);g.moveTo(-.68*s,-.68*s);g.arc(0,0,.95*s,PI*1.25,PI*.75,true);g.moveTo(.68*s,-.68*s);g.arc(0,0,.95*s,-PI*.25,PI*.25)}
    else if(kind==='tc'){L(-.62,-.72,.62,-.72,-.62,-.72,-.78,-.1,.62,-.72,.78,-.1,-.78,-.1,.78,-.1);g.moveTo(-.6*s,.2*s);g.bezierCurveTo(-.2*s,.45*s,-.95*s,.62*s,-.45*s,.95*s);g.moveTo(.35*s,.2*s);g.bezierCurveTo(.75*s,.45*s,0,.62*s,.5*s,.95*s)}
    else if(kind==='load'){L(-.95,-.45,.35,-.45,-.95,-.45,-.7,.25,.35,-.45,.35,.25,-.7,.25,.95,.25,.35,-.1,.95,-.1,.95,-.1,.95,.25);g.moveTo(-.2*s,.62*s);g.arc(-.42*s,.62*s,.22*s,0,TAU);g.moveTo(.86*s,.62*s);g.arc(.64*s,.62*s,.22*s,0,TAU)}
    else if(kind==='wet'){g.moveTo(-.95*s,-.1*s);g.quadraticCurveTo(0,-1*s,.95*s,-.1*s);L(0,.75,.55,-.35,-.5,.35,-.5,.45,-.1,.15,-.1,.25,.7,.35,.7,.45)}
    else if(kind==='fan'){for(let i=0;i<3;i++){const a=i*TAU/3;g.moveTo(0,0);g.bezierCurveTo(cos(a)*s,sin(a)*s,cos(a+.9)*s,sin(a+.9)*s,0,0)}}
    else if(kind==='tip'){L(-.9,.5,.9,.5,-.9,.5,.5,-.45,.5,-.45,.85,.1)}
    else if(kind==='pto'){g.arc(0,0,.5*s,0,TAU);for(let i=0;i<8;i++){const a=i*TAU/8;L(cos(a)*.62,sin(a)*.62,cos(a)*.95,sin(a)*.95)}}
    else if(kind==='hazard'){g.moveTo(0,-.85*s);g.lineTo(.95*s,.75*s);g.lineTo(-.95*s,.75*s);g.closePath();g.moveTo(0,-.2*s);g.lineTo(.4*s,.48*s);g.lineTo(-.4*s,.48*s);g.closePath()}
    g.stroke();
    if(kind==='hold')text(g,'P',0,s*.04,s*.92,c,'center',700);
    if(kind==='brake')text(g,'!',0,s*.04,s*.98,c,'center',700);
    if(kind==='abs')text(g,'ABS',0,s*.04,s*.52,c,'center',700);
    g.restore()
  }
  function rocker(g,x,y,w,h,kind,ink,tone='#d9d5c6'){
    plate(g,x-w*.07,y-h*.05,w*1.14,h*1.1,w*.15,'#0b0c0c');
    plate(g,x,y,w,h,w*.11,ramp(g,0,y,0,y+h,[[0,'#5a5c59'],[.07,'#3b3d3c'],[.49,'#2c2e2e'],[.51,'#1b1c1c'],[.93,'#262828'],[1,'#0f1010']]));
    g.fillStyle='rgba(235,232,220,.13)';g.fillRect(x+w*.08,y+h*.50,w*.84,max(1,h*.014));
    for(const q of [g,ink])glyph(q,kind,x+w/2,y+h*.29,w*.25,tone);
    disc(g,x+w/2,y+h*.79,w*.065,'#54584f')
  }
  function plateScrews(g,x,y,w,h,m,r){[[m,m],[w-m,m],[m,h-m],[w-m,h-m]].forEach(([a,b],i)=>bolt(g,x+a,y+b,r,i*.7+.2))}

  // ------------------------------------------------------------------ dials
  const angle=(d,v)=>PI*(.75+1.5*clamp((v-d.lo)/(d.hi-d.lo),-.012,1.02));
  function dial(g,ink,d,o){
    const x=X(d.u),y=Y(d.y),r=d.r*H;
    disc(g,x,y+r*.05,r*1.13,'rgba(0,0,0,.6)');
    const m=g.createConicGradient(-PI*.75,x,y);[[0,'#f1efe6'],[.12,'#8f908c'],[.25,'#3d3f3f'],[.42,'#85867f'],[.52,'#d6d3c6'],[.63,'#5b5d5b'],[.8,'#2f3131'],[.92,'#a9a9a2'],[1,'#f1efe6']].forEach(([t,c])=>m.addColorStop(t,c));
    disc(g,x,y,r*1.075,m);disc(g,x,y,r*1.005,'#0a0b0b');
    disc(g,x,y,r*.975,ball(g,x,y,r,[[0,'#262827'],[.7,'#191b1b'],[1,'#0d0e0e']],x,y-r*.25));
    for(const [a,b,c] of o.bands??[])ring(g,x,y,r*.915,r*.055,c,angle(d,a),angle(d,b));
    const n=o.major.length-1,parts=n*o.minor;
    for(const q of [g,ink]){
      for(let i=0;i<=parts;i++){
        const a=angle(d,mix(d.lo,d.hi,i/parts)),big=i%o.minor===0,k=big?.74:.83;
        q.beginPath();q.moveTo(x+cos(a)*r*.885,y+sin(a)*r*.885);q.lineTo(x+cos(a)*r*k,y+sin(a)*r*k);q.lineWidth=max(.8,r*(big?.030:.014));q.strokeStyle=big?'#ece8da':'rgba(222,218,204,.66)';q.stroke()
      }
      o.major.forEach((s,i)=>{const a=angle(d,mix(d.lo,d.hi,i/n));text(q,s,x+cos(a)*r*.565,y+sin(a)*r*.565,r*o.size,'#ece8da')});
      text(q,o.name,x,y+r*(o.ny??.46),r*(o.ns??.135),'rgba(226,222,208,.88)');text(q,o.unit,x,y+r*(o.uy??.63),r*(o.us??.125),'rgba(206,202,188,.72)',undefined,500)
    }
  }

  // ------------------------------------------------------------------ painted once per size
  function paintDash(){
    const base=sheet(W,H-off),ink=sheet(W,H-off),g=base.g,k=ink.g,r=random(1907),e=W/H/2,tile=grainTile();
    g.translate(0,-off);k.translate(0,-off);
    const px=max(1,H/839);
    // Parked wiper blades and the black ceramic edge of the glass.
    for(const [a,b,c,d] of [[-.82,.700,-.07,.6565],[.10,.6575,.86,.706]]){g.beginPath();g.moveTo(X(a*min(1,e/1.02)),Y(b));g.quadraticCurveTo(X((a+c)/2),Y(min(b,d)+.004),X(c*min(1,e/1.02)),Y(d));g.lineWidth=H*.0050;g.strokeStyle='#131414';g.lineCap='round';g.stroke();g.lineWidth=H*.0013;g.strokeStyle='rgba(150,152,148,.5)';g.stroke();g.lineCap='butt'}
    dashPath(g,-.0035);g.fillStyle='#0c0d0d';g.fill();
    dashPath(g);g.save();g.clip();
    // Padded top, then the harder fascia below it.
    g.fillStyle=ramp(g,0,Y(.655),0,Y(1),[[0,'#716f66'],[.045,'#5a5953'],[.12,'#42433f'],[.24,'#2b2c2c'],[.30,'#202121'],[1,'#181919']]);g.fillRect(0,Y(.65),W,H);
    const spread=ball(g,cx,Y(.60),H*.95,[[0,'rgba(255,244,214,.15)'],[.6,'rgba(255,244,214,.05)'],[1,'rgba(0,0,0,.12)']]);g.fillStyle=spread;g.fillRect(0,Y(.65),W,H*.35);
    g.fillStyle=g.createPattern(tile.c,'repeat');g.globalAlpha=.42;g.fillRect(0,Y(.65),W,H*.36);g.globalAlpha=1;
    const trace=(drop,w,c,dash)=>{g.beginPath();for(let i=0;i<=120;i++){const u=mix(-e,e,i/120);g[i?'lineTo':'moveTo'](X(u),Y(edge(u)+drop))}g.lineWidth=w;g.strokeStyle=c;if(dash)g.setLineDash(dash);g.stroke();g.setLineDash([])};
    trace(.0012,2.2*px,'rgba(255,248,226,.30)');trace(.0190,3*px,'rgba(0,0,0,.55)');trace(.0208,1*px,'rgba(255,246,220,.13)');trace(.0160,1.5*px,'rgba(204,178,132,.60)',[6.5*px,4*px]);
    // Side fascias: brushed panels with vents, climate controls and switches.
    const side=s=>{
      const inner=.508,outer=e-.018,w=outer-inner;if(w<.12)return;
      const x0=s<0?X(-outer):X(inner),pw=w*H,y0=Y(.752),ph=Y(.262),q=min(1,w/.495);
      plate(g,x0-3*px,y0-3*px,pw+6*px,ph+6*px,15*px,'rgba(0,0,0,.62)');
      plate(g,x0,y0,pw,ph,13*px,ramp(g,0,y0,0,y0+ph,[[0,'#86847b'],[.025,'#66655f'],[.5,'#4c4d4a'],[1,'#343535']]));g.save();g.clip();
      for(let i=0;i<150;i++){g.fillStyle=`rgba(${r()>.5?'255,250,235':'0,0,0'},${.012+.030*r()})`;g.fillRect(x0,y0+ph*r(),pw,max(1,px*(.5+r())))}g.restore();
      g.lineWidth=px;g.strokeStyle='rgba(255,248,228,.17)';plate(g,x0+px,y0+px,pw-2*px,ph,12*px);g.stroke();
      bolt(g,x0+13*px,y0+13*px,4.6*px,.3);bolt(g,x0+pw-13*px,y0+13*px,4.6*px,1.1);
      const at=f=>x0+pw*f,vh=H*.070*mix(.84,1,q),vy=y0+H*.018;
      vent(g,at(.075),vy,pw*.395,vh);vent(g,at(.530),vy,pw*.395,vh);
      const ky=y0+H*.134,kr=H*.0225*mix(.78,1,q),ry=y0+H*.178,rw=H*.037*mix(.74,1,q),rh=H*.054;
      if(s>0){
        [[.19,-2.2,'heat','HEAT'],[.5,-1.1,'','FAN'],[.81,-.3,'','VENT']].forEach(([f,a,t,n])=>{knob(g,at(f),ky,kr,a,t);for(const z of [g,k])text(z,n,at(f)+(f===.5?0:0),ky+kr*1.40,H*.0102,'rgba(222,218,204,.82)')});
        ['hazard','fan','tip','pto','wet','lamp'].forEach((n,i)=>rocker(g,at(.085+i*.166)-rw*.5+pw*.0,ry,rw,rh,n,k,i===0?'#d4684e':undefined))
      }else{
        knob(g,at(.17),ky,kr,-2.5,'');for(const z of [g,k]){glyph(z,'lamp',at(.17),ky+kr*1.52,H*.0072,'rgba(222,218,204,.85)')}
        // Spring brake valve: yellow square knob with worn corners.
        const bx=at(.44),b=H*.0235*mix(.8,1,q);g.save();g.translate(bx,ky);disc(g,0,b*.18,b*1.45,'rgba(0,0,0,.5)');disc(g,0,0,b*1.32,'#1d1e1e');g.rotate(PI/4);plate(g,-b*.88,-b*.88,b*1.76,b*1.76,b*.22,ramp(g,-b,-b,b,b,[[0,'#e2b64a'],[.5,'#b98a27'],[1,'#7d5a18']]));plate(g,-b*.70,-b*.70,b*1.40,b*1.40,b*.16,ramp(g,-b,-b,b,b,[[0,'#c99a32'],[1,'#a87a22']]));g.rotate(-PI/4);text(g,'PARK',0,-b*.17,b*.42,'#2b2312',undefined,700);text(g,'PULL',0,b*.28,b*.32,'#3a2f18');g.restore();
        // Riveted data plate.
        const tx=at(.615),tw=pw*.325,ty=ky-H*.0245,th=H*.049;plate(g,tx+px,ty+2*px,tw,th,3*px,'rgba(0,0,0,.5)');plate(g,tx,ty,tw,th,3*px,ramp(g,tx,ty,tx+tw,ty+th,[[0,'#b5b2a5'],[.4,'#8d8b80'],[.6,'#a5a296'],[1,'#706e66']]));
        text(g,'UNIT '+unit,tx+tw*.5,ty+th*.27,th*.30,'#1f201e',undefined,700);text(g,'TARE 12 800 kg',tx+tw*.5,ty+th*.56,th*.185,'#2b2c29');text(g,'RATED LOAD 12 200 kg',tx+tw*.5,ty+th*.79,th*.165,'#2b2c29');
        for(const f of [.045,.955])disc(g,tx+tw*f,ty+th*.5,th*.055,'#4d4c46');
        ['lamp','beam','wet','tc','tip','hazard'].forEach((n,i)=>rocker(g,at(.085+i*.166)-rw*.5,ry,rw,rh,n,k,i===5?'#d4684e':undefined))
      }
    };side(-1);side(1);
    // Instrument binnacle.
    const bx=X(-.478),bw=.956*H,by=Y(.684),bh=.215*H;
    plate(g,bx-5*px,by-4*px,bw+10*px,bh+9*px,34*px,'#090a0a');plate(g,bx,by,bw,bh,30*px,ramp(g,0,by,0,by+bh,[[0,'#151616'],[.16,'#2c2e2e'],[.6,'#393b39'],[1,'#222323']]));
    g.save();g.clip();g.fillStyle=g.createPattern(tile.c,'repeat');g.globalAlpha=.30;g.fillRect(bx,by,bw,bh);g.globalAlpha=1;
    g.fillStyle=ramp(g,0,by,0,by+H*.035,[[0,'rgba(0,0,0,.75)'],[1,'rgba(0,0,0,0)']]);g.fillRect(bx,by,bw,H*.035);g.restore();
    g.lineWidth=1.2*px;g.strokeStyle='rgba(255,247,224,.14)';plate(g,bx+px,by+px,bw-2*px,bh-2*px,29*px);g.stroke();
    for(const [u,y,t] of [[-.455,.715,.2],[.455,.715,.8],[-.455,.868,1.3],[.455,.868,.5]])bolt(g,X(u),Y(y),4.4*px,t);
    dial(g,k,SPEED,{major:['0','10','20','30','40','50','60','70','80'],minor:5,size:.185,name:'SPEED',unit:'km/h'});
    dial(g,k,TACH,{major:['0','5','10','15','20','25','30'],minor:5,size:.20,name:'ENGINE',unit:'rpm × 100',bands:[[10,17,'rgba(88,148,92,.85)'],[24,30,'rgba(196,58,42,.92)']]});
    dial(g,k,BRAKE,{major:['0','4','8','12'],minor:4,size:.24,name:'BRAKE',unit:'bar',ns:.145,us:.14,ny:.52,uy:.69});
    dial(g,k,LOAD,{major:['0','4','8','12','16'],minor:4,size:.24,name:'LOAD',unit:'tonnes',ns:.145,us:.14,ny:.52,uy:.69,bands:[[RATED/1000,16,'rgba(196,58,42,.92)']]});
    // Information display well.
    const lx=X(LCD.u),ly=Y(LCD.y),lw=LCD.w*H,lh=LCD.h*H;plate(g,lx-5*px,ly-4*px,lw+10*px,lh+8*px,8*px,ramp(g,0,ly,0,ly+lh,[[0,'#050606'],[.9,'#1a1b1b'],[1,'#5b5c58']]));
    plate(g,lx,ly,lw,lh,5*px,ramp(g,0,ly,0,ly+lh,[[0,'#0d1514'],[1,'#121c1a']]));
    // Lower column shroud behind the wheel.
    g.fillStyle=ramp(g,0,Y(.90),0,Y(1),[[0,'rgba(0,0,0,.65)'],[.2,'rgba(0,0,0,.25)'],[1,'rgba(0,0,0,.5)']]);g.fillRect(X(-.478),Y(.903),.956*H,H*.1);
    plate(g,X(-.115),Y(.892),.23*H,.14*H,26*px,ramp(g,X(-.115),0,X(.115),0,[[0,'#161717'],[.3,'#383a39'],[.55,'#2b2d2c'],[1,'#111212']]));
    // Dust lies on the pad, in the seams and along the lower lip; hands have polished the hood.
    for(let i=0;i<1500;i++){
      const u=mix(-e,e,r()),f=r()**2.2,y=edge(u)+.002+f*.036,s=px*(.35+1.0*r());g.globalAlpha=.07+.20*r()*(1-f);g.fillStyle=r()>.3?'#c7b696':'#8d7c62';g.fillRect(X(u),Y(y),s*(1+r()),s)
    }
    for(let i=0;i<30;i++){const u=mix(-e,e,r()),x=X(u),y=Y(edge(u)+.012),w=H*(.04+.10*r());g.globalAlpha=.05+.06*r();g.save();g.translate(x,y);g.scale(1,.13);disc(g,0,0,w,ball(g,0,0,w,[[0,'#cbb994'],[1,'rgba(203,185,148,0)']]));g.restore()}
    for(let i=0;i<46;i++){const u=mix(-e,e,r()),y=.745+.25*r();if(abs(u)<.48&&y<.9)continue;g.globalAlpha=.05+.10*r();g.beginPath();g.moveTo(X(u),Y(y));g.lineTo(X(u)+px*(r()-.5)*46,Y(y)+px*(r()-.5)*9);g.lineWidth=px*(.5+.5*r());g.strokeStyle='#d8d0bc';g.stroke()}
    g.globalAlpha=1;g.restore();
    return {base,ink}
  }
  function paintLamps(){                                              // one sprite pair per lamp
    const s=round(H*.034),set={},tones={beam:'#6fb4ff',abs:'#ffb52e',tc:'#ffb52e',hold:'#ff5a43',brake:'#ff5a43',load:'#ffb52e',wet:'#7fd08a',left:'#63dd7c',right:'#63dd7c'};
    for(const n in tones)set[n]=[0,1].map(on=>{const t=sheet(s,s),c=s/2;if(on){disc(t.g,c,c,c,ball(t.g,c,c,c,[[0,tones[n]+'70'],[.55,tones[n]+'26'],[1,tones[n]+'00']]))}glyph(t.g,n,c,c,s*.29,on?tones[n]:'rgba(150,152,146,.24)');return t.c});
    return {set,s}
  }
  function paintRim(){
    const t=sheet((WHEEL.rx*2+WHEEL.tube*2)*H,H*.24),g=t.g,ox=t.w/2,top=H-t.h,y=Y(WHEEL.y)-top,w=WHEEL.tube*H;
    const pass=(dy,lw,c)=>{g.beginPath();g.ellipse(ox,y+dy,WHEEL.rx*H,WHEEL.ry*H,0,PI,TAU);g.lineWidth=lw;g.strokeStyle=c;g.stroke()};
    pass(w*.30,w*1.10,'rgba(0,0,0,.42)');pass(0,w,'#101111');pass(-w*.03,w*.86,'#1d1e1e');pass(-w*.09,w*.62,'#2b2c2b');pass(-w*.15,w*.40,'#3b3c3a');pass(-w*.22,w*.20,'#504f4b');
    const shine=ramp(g,ox-WHEEL.rx*H,0,ox+WHEEL.rx*H,0,[[0,'rgba(255,248,230,0)'],[.22,'rgba(255,248,230,.05)'],[.40,'rgba(255,248,230,.34)'],[.56,'rgba(255,248,230,.16)'],[.8,'rgba(255,248,230,.03)'],[1,'rgba(255,248,230,0)']]);pass(-w*.27,w*.09,shine);
    return {c:t.c,x:round(cx-ox),y:top}
  }
  function paintGlass(){                                              // reflections over needles and display
    const t=sheet(.956*H,.215*H),g=t.g;g.translate(-X(-.478),-Y(.684));
    for(const d of [SPEED,TACH,BRAKE,LOAD]){
      const x=X(d.u),y=Y(d.y),r=d.r*H;g.save();g.beginPath();g.arc(x,y,r*.97,0,TAU);g.clip();
      g.fillStyle=ramp(g,x-r,y-r,x+r*.3,y+r*.5,[[0,'rgba(232,240,246,.17)'],[.42,'rgba(232,240,246,.045)'],[.43,'rgba(232,240,246,0)']]);g.fillRect(x-r,y-r,2*r,2*r);ring(g,x,y,r*.95,r*.05,'rgba(0,0,0,.35)',PI,TAU);g.restore()
    }
    const x=X(LCD.u),y=Y(LCD.y),w=LCD.w*H,h=LCD.h*H;g.beginPath();g.moveTo(x,y);g.lineTo(x+w*.52,y);g.lineTo(x+w*.30,y+h);g.lineTo(x,y+h);g.closePath();g.fillStyle='rgba(226,238,240,.035)';g.fill();return t
  }

  // Combine the painted parts for the present light and wetness.
  function compose(light,wet){
    const {base,ink,lit}=S,g=lit.g,dark=1-light;
    g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-over';g.globalAlpha=1;g.clearRect(0,0,lit.w,lit.h);g.drawImage(base.c,0,0);
    g.globalCompositeOperation='source-atop';g.fillStyle=`rgba(7,10,17,${.70*dark})`;g.fillRect(0,0,lit.w,lit.h);
    if(wet>0){g.fillStyle=ramp(g,0,Y(.655)-off,0,Y(.75)-off,[[0,`rgba(150,172,188,${.13*wet})`],[1,'rgba(150,172,188,0)']]);g.fillRect(0,0,lit.w,lit.h)}
    g.globalCompositeOperation='source-over';
    if(dark>.05){g.globalAlpha=dark*.82;g.drawImage(ink.c,0,0);g.globalAlpha=1}
    // Frame: header, sun visor and slim pillars go straight on the canvas.
    ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.clearRect(0,0,W,H);
    const px=max(1,H/839),hy=H*.036,pt=W*.0300,pb=W*.0135;
    ctx.fillStyle=ramp(ctx,0,hy*.7,0,hy+H*.030,[[0,'rgba(20,30,34,.46)'],[1,'rgba(20,30,34,0)']]);ctx.fillRect(0,hy*.7,W,H*.030+hy*.3);
    const frame=()=>{
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(W,0);ctx.lineTo(W,Y(.73));ctx.lineTo(W-pb,Y(.73));ctx.lineTo(W-pt*.86,hy+H*.055);ctx.quadraticCurveTo(W-pt,hy,W-pt-H*.052,hy);
      ctx.quadraticCurveTo(cx,hy*.72,pt+H*.052,hy);ctx.quadraticCurveTo(pt,hy,pt*.86,hy+H*.055);ctx.lineTo(pb,Y(.73));ctx.lineTo(0,Y(.73));ctx.closePath()
    };
    frame();ctx.fillStyle='#242625';ctx.fill();ctx.save();ctx.clip();
    ctx.fillStyle=ramp(ctx,0,0,0,hy,[[0,'#1c1d1d'],[.5,'#343633'],[.9,'#4a4a45'],[1,'#232424']]);ctx.fillRect(0,0,W,hy*1.02);
    for(const s of [0,1]){const a=s?W:0,b=s?W-pt:pt;ctx.fillStyle=ramp(ctx,a,0,b,0,[[0,'#151616'],[.45,'#343633'],[.72,'#51514b'],[.86,'#2a2b2b'],[1,'#0d0e0e']]);ctx.fillRect(min(a,b),hy,pt,Y(.73)-hy)}
    ctx.fillStyle=ctx.createPattern(S.tile.c,'repeat');ctx.globalAlpha=.26;ctx.fillRect(0,0,W,hy);ctx.fillRect(0,0,pt,Y(.73));ctx.fillRect(W-pt,0,pt,Y(.73));ctx.globalAlpha=1;
    ctx.fillStyle=`rgba(7,10,17,${.66*dark})`;ctx.fillRect(0,0,W,Y(.73));ctx.restore();
    frame();ctx.lineWidth=2.6*px;ctx.strokeStyle='#090a0a';ctx.stroke();ctx.lineWidth=.8*px;ctx.strokeStyle=`rgba(236,230,212,${.22*light+.04})`;ctx.stroke();
    for(const f of [.115,.24,.76,.885])bolt(ctx,W*f,hy*.46,3.5*px,f*9);
    for(const s of [0,1])for(const y of [.14,.60]){const w=mix(pt*.86,pb,(y-.09)/.64)*.46;bolt(ctx,s?W-w:w,Y(y),3.3*px,y*7)}
    // Rain caught on the outer edge of the glass. The road itself stays clear.
    if(wet>.04){
      const r=random(77),n=round(150*wet);
      for(let i=0;i<n;i++){
        const low=r()<.62,s=r()<.5?-1:1,u=r(),x=low?W*(.03+.94*u):(s<0?pt+W*.028*u*u:W-pt-W*.028*u*u),q=low?edge((x-cx)/H)-.006-.026*r()**2:.07+.58*r(),z=px*(.8+2.3*r()**2);
        ctx.beginPath();ctx.ellipse(x,Y(q),z*.82,z,0,0,TAU);ctx.fillStyle='rgba(24,32,36,.30)';ctx.fill();ctx.beginPath();ctx.arc(x-z*.25,Y(q)-z*.32,z*.30,0,TAU);ctx.fillStyle=`rgba(240,246,248,${.25+.4*light})`;ctx.fill()
      }
    }
    ctx.drawImage(lit.c,0,off);
    // Rain and wiper edges sit just above the pad, so remember what is under the live area.
    const a=S.area;S.under.g.clearRect(0,0,a.w,a.h);S.under.g.drawImage(canvas,a.x,a.y,a.w,a.h,0,0,a.w,a.h)
  }
  function drop(){if(S){for(const t of [S.base,S.ink,S.lit,S.under,S.glass,S.wheel])t.c.width=t.c.height=1;S=null}}
  function rebuild(w,h){
    drop();if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
    W=w;H=h;cx=W/2;off=floor(H*TOP);
    const x=max(0,floor(X(-.485))),y=floor(Y(.684)),d=paintDash();
    S={...d,lit:sheet(W,H-off),tile:grainTile(),lamps:paintLamps(),rim:paintRim(),glass:paintGlass(),area:{x,y,w:min(W-x,round(H*.97)),h:H-y}};
    S.under=sheet(S.area.w,S.area.h);S.wheel=sheet(S.rim.c.width,S.rim.c.height);lightStep=wetStep=-1;seen.length=0
  }

  // ------------------------------------------------------------------ every frame
  function needle(d,v,tone){
    const x=X(d.u),y=Y(d.y),r=d.r*H,a=angle(d,v),c=cos(a),s=sin(a);
    const shape=(dx,dy)=>{ctx.beginPath();ctx.moveTo(x+dx+c*r*.84,y+dy+s*r*.84);ctx.lineTo(x+dx-s*r*.040,y+dy+c*r*.040);ctx.lineTo(x+dx-c*r*.21-s*r*.026,y+dy-s*r*.21+c*r*.026);ctx.lineTo(x+dx-c*r*.21+s*r*.026,y+dy-s*r*.21-c*r*.026);ctx.lineTo(x+dx+s*r*.040,y+dy-c*r*.040);ctx.closePath()};
    shape(r*.03,r*.055);ctx.fillStyle='rgba(0,0,0,.45)';ctx.fill();shape(0,0);ctx.fillStyle=tone;ctx.fill();
    disc(ctx,x,y+r*.02,r*.135,'rgba(0,0,0,.55)');disc(ctx,x,y,r*.118,'#2c2e2e');disc(ctx,x-r*.02,y-r*.025,r*.07,'#50524f')
  }
  function meter(x,y,w,h,v,tone,label){
    text(ctx,label,x,y+h*.55,H*.0112,'rgba(184,206,196,.80)','left');const a=x+H*.026;w-=H*.026;
    ctx.fillStyle='rgba(172,204,192,.13)';ctx.fillRect(a,y,w,h);ctx.fillStyle=tone;ctx.fillRect(a,y,w*clamp(v),h);
    ctx.fillStyle='#0f1817';for(let i=1;i<10;i++)ctx.fillRect(a+w*i/10,y,max(1,H*.0012),h)
  }
  function wheel(steer,dark){
    const t=S.wheel,g=t.g;g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-over';g.clearRect(0,0,t.w,t.h);g.translate(-S.rim.x,-S.rim.y);
    const x=cx,y=Y(WHEEL.y),k=WHEEL.ry/WHEEL.rx,R=WHEEL.rx*H,turn=-steer;
    g.save();g.translate(x,y);g.scale(1,k);g.rotate(turn);
    for(const a of [-PI*.125,-PI*.875,PI*.24,PI*.76]){
      g.save();g.rotate(a);g.beginPath();g.moveTo(R*.14,-R*.120);g.quadraticCurveTo(R*.5,-R*.058,R*.985,-R*.088);g.lineTo(R*.985,R*.088);g.quadraticCurveTo(R*.5,R*.058,R*.14,R*.120);g.closePath();
      g.fillStyle=S.spoke;g.fill();g.lineWidth=H*.0022;g.strokeStyle='rgba(8,9,9,.9)';g.stroke();
      g.beginPath();g.moveTo(R*.30,0);g.lineTo(R*.82,0);g.lineWidth=R*.036;g.lineCap='round';g.strokeStyle='rgba(9,10,10,.72)';g.stroke();g.lineCap='butt';g.restore()
    }
    g.restore();
    g.beginPath();g.ellipse(x,y+H*.004,R*.315,R*.315*k*1.20,0,0,TAU);g.fillStyle='#0c0d0d';g.fill();
    g.beginPath();g.ellipse(x,y,R*.300,R*.300*k*1.20,0,0,TAU);g.fillStyle=S.hub;g.fill();g.lineWidth=H*.0016;g.strokeStyle='rgba(232,226,208,.20)';g.stroke();
    g.drawImage(S.rim.c,S.rim.x,S.rim.y);
    // Stitching and the top marker turn with the wheel.
    g.beginPath();g.ellipse(x,y+H*.0105,R,WHEEL.ry*H,0,0,TAU);g.setLineDash(S.stitch);g.lineDashOffset=-turn*R;g.lineWidth=H*.0020;g.strokeStyle='rgba(196,170,124,.62)';g.stroke();g.setLineDash([]);
    const m=-PI/2+turn;if(sin(m)<.1){g.beginPath();g.ellipse(x,y-H*.0015,R,WHEEL.ry*H,0,m-.030,m+.030);g.lineWidth=H*.0300;g.strokeStyle='rgba(186,118,44,.80)';g.stroke();g.beginPath();g.ellipse(x,y-H*.0085,R,WHEEL.ry*H,0,m-.030,m+.030);g.lineWidth=H*.0060;g.strokeStyle='rgba(255,214,150,.28)';g.stroke()}
    if(dark>0){g.globalCompositeOperation='source-atop';g.fillStyle=`rgba(7,10,17,${.64*dark})`;g.fillRect(S.rim.x,S.rim.y,t.w,t.h)}
  }
  function draw(data){
    if(dead||!data)return;last=data;
    const cw=canvas.clientWidth,ch=canvas.clientHeight;if(!cw||!ch)return;
    const dpr=clamp(num(globalThis.devicePixelRatio,1),.5,1.5),w=max(2,round(cw*dpr)),h=max(2,round(ch*dpr));
    const id=String(data.unit??'01').slice(0,4);
    if(!S||w!==W||h!==H||id!==unit||canvas.width!==w||canvas.height!==h){
      if(id!==unit)clock=null;unit=id;rebuild(w,h);
      const R=WHEEL.rx*H,k=WHEEL.ry/WHEEL.rx;
      S.spoke=ramp(ctx,0,-R*.12,0,R*.12,[[0,'#6b6b65'],[.16,'#3d3f3d'],[.7,'#292b2a'],[1,'#151616']]);
      S.hub=ramp(ctx,0,Y(WHEEL.y)-R*.3*k*1.2,0,Y(WHEEL.y),[[0,'#4b4c48'],[.18,'#343634'],[1,'#1b1c1c']]);S.stitch=[H*.0060,H*.0052]
    }
    const light=round(clamp(num(data.light,1))*20),wet=round(clamp(num(data.wet))*8);
    if(light!==lightStep||wet!==wetStep){lightStep=light;wetStep=wet;compose(light/20,wet/8);seen.length=0}
    // Needles have a little inertia. They snap on the first frame, after a seek or a long pause.
    const t=num(data.time),dt=clock===null?9:t-clock;clock=t;
    const speed=num(data.speedKph),rpm=max(0,num(data.engineRPM)),bar=max(0,num(data.brakeBar)),kg=max(0,num(data.loadKg)),steer=clamp(num(data.steer),-1.2,1.2);
    const snap=dt<0||dt>.4,ease=(a,b,k)=>{if(snap)return b;const v=a+(b-a)*(1-exp(-dt*k));return abs(b-v)<1e-3?b:v};
    now.speed=ease(now.speed,abs(speed),16);now.rpm=ease(now.rpm,rpm/100,14);now.bar=ease(now.bar,bar,16);now.load=ease(now.load,kg/1000,4);now.steer=ease(now.steer,steer*3.2,18);
    const blink=((t%.72)+.72)%.72<.38;
    const side=data.turn===undefined?(steer>.20?1:steer<-.20?-1:0):Math.sign(num(data.turn));
    const gear=String(data.gear??'N').slice(0,2),slip=clamp(num(data.maxSlip)),thr=clamp(num(data.throttle)),brk=clamp(num(data.brakePressure));
    const on={beam:!!data.pass||light<8,abs:!!data.abs,tc:!!data.tc,hold:!!data.hold,brake:brk>.03,load:kg>RATED,wet:wet>1,left:side>0&&blink,right:side<0&&blink};
    let flags=0,bit=1;for(const n in on){if(on[n])flags|=bit;bit<<=1}
    if(data.manual)flags|=bit;
    const state=[round(now.speed*40),round(now.rpm*80),round(now.bar*80),round(now.load*60),round(now.steer*700),flags,gear,round(abs(speed)),round(kg/100),round(slip*100),round(thr*100),round(brk*100)];
    if(seen.length&&state.every((v,i)=>v===seen[i]))return;seen=state;

    const a=S.area,night=1-light/20;ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    ctx.save();ctx.beginPath();ctx.rect(a.x,a.y,a.w,a.h);ctx.clip();
    ctx.clearRect(a.x,a.y,a.w,a.h);ctx.drawImage(S.under.c,a.x,a.y);
    const L=S.lamps,lamp=(n,u,y)=>ctx.drawImage(L.set[n][on[n]?1:0],round(X(u)-L.s/2),round(Y(y)-L.s/2));
    LAMPS.forEach((n,i)=>lamp(n,(i-3)*.0295,.7045));lamp('left',-.300,.7085);lamp('right',.300,.7085);
    needle(SPEED,now.speed,'#e8743a');needle(TACH,now.rpm,'#e8743a');needle(BRAKE,now.bar,'#e9e4d3');needle(LOAD,now.load,'#e9e4d3');
    // Display: mode, gear, road speed, load, slip and pedals.
    const x=X(LCD.u),y=Y(LCD.y),lw=LCD.w*H,p=H*.0075,soft='rgba(184,206,196,.82)',bright='#e4f1e9';
    if(night>.1){ctx.fillStyle=`rgba(70,132,118,${.16*night})`;ctx.fillRect(x,y,lw,LCD.h*H)}
    const amber='#ffb84a',red='#ff6b52';
    text(ctx,data.hold?'HOLD':data.manual?'MANUAL':'AUTO',x+p,y+H*.0110,H*.0125,data.hold?amber:soft,'left',700);
    text(ctx,(kg/1000).toFixed(1)+' t',x+lw-p,y+H*.0110,H*.0135,kg>RATED?red:bright,'right',700);
    text(ctx,gear,x+lw*.20,y+H*.0430,H*.0500,gear==='R'?amber:bright,'center',700);
    text(ctx,String(round(abs(speed))),x+lw*.70,y+H*.0420,H*.0420,bright,'right',700);text(ctx,'km/h',x+lw*.73,y+H*.0490,H*.0125,soft,'left');
    ctx.fillStyle='rgba(184,206,196,.20)';ctx.fillRect(x+p,y+H*.0675,lw-2*p,max(1,H*.0011));
    const mw=lw-2*p,mh=H*.0070;
    meter(x+p,y+H*.0735,mw,mh,slip,slip>.35?red:slip>.15?amber:'#8fd0a8','SLIP');meter(x+p,y+H*.0860,mw,mh,thr,'#8fd0a8','THR');meter(x+p,y+H*.0985,mw,mh,brk,red,'BRK');
    ctx.drawImage(S.glass.c,round(X(-.478)),round(Y(.684)));
    const turn=state[4]/700;if(S.turned!==turn||S.shade!==light){wheel(turn,night);S.turned=turn;S.shade=light}
    ctx.drawImage(S.wheel.c,S.rim.x,S.rim.y);
    ctx.restore()
  }
  const watch=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(last)draw(last)}):null;watch?.observe(canvas);
  return {draw,dispose(){if(dead)return;dead=true;watch?.disconnect();drop();last=null;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height)}}
}
