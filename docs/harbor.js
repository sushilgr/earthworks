// East River shipyard backdrop for the demolition block. Z up, metres, all geometry at y >= 29.
// buildHarbor({seed,district}) returns {vertices,indices,animated}. Vertices are 10 floats:
// position, normal, rgb, tag. Tags: 0 paint, 2 stone/concrete, 3 brick, 4 glass, 5 ribbed
// metal, 6 water, 9 wood, 14 skyline walls, 15 skyline windows.
// animated lists vertex ranges {name,first,count,pivot} that may be moved as rigid pieces.
export function buildHarbor({seed=1729,district=0}={}) {
  district=[0,1,2].includes(Number(district))?Number(district):0;
  const vertices=[], indices=[], pi=Math.PI, tau=pi*2, cos=Math.cos, sin=Math.sin;
  let state=87439;
  const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const mix=(a,b)=>a+(b-a)*rand(), pick=a=>a[Math.floor(rand()*a.length)];
  // Added detail draws from its own stream, so the original layout never shifts.
  let seedB=52817;
  const roll=()=>((seedB=(Math.imul(seedB,1664525)+1013904223)>>>0)/4294967296);
  const vary=(a,b)=>a+(b-a)*roll();
  const scale=(v,s)=>[v[0]*s,v[1]*s,v[2]*s];
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>scale(a,1/Math.hypot(...a));
  const shade=(color,k)=> {
    const c=t=>Math.min(255,Math.round(t*k));
    return (c(color>>16)<<16)|(c(color>>8&255)<<8)|c(color&255)
  };
  const charcoal=0x383e40, rust=0x955a3a, metal=0x869398, canvas=0xe1d6bb;
  const orange=0xd86c32, gold=0xd9a342, tar=0x474b49, steel=0x536064;
  let trim=0xada08a;
  const concrete=0xb3aea1, oak=0xb58a5c;
  let tx=0, ty=0, ca=1, sa=0;
  function at(x,y,theta,fn) {
    const a=ca,b=sa,u=tx,v=ty;
    tx+=a*x-b*y; ty+=b*x+a*y;
    ca=a*cos(theta)-b*sin(theta); sa=b*cos(theta)+a*sin(theta);
    fn();tx=u;ty=v;ca=a;sa=b;
  }
  function face(p,col,tag=0,ao=0) {
    const base=vertices.length/10, n=unit(cross(sub(p[1],p[0]),sub(p[2],p[0])));
    const nx=ca*n[0]-sa*n[1],ny=sa*n[0]+ca*n[1];
    const r=(col>>16)/255, g=(col>>8&255)/255, b=(col&255)/255;
    for(let i=0;i<p.length;i++){
      const [x,y,z]=p[i], factor=ao&&i<2?1-ao:1;
      vertices.push(tx+ca*x-sa*y,ty+sa*x+ca*y,z,nx,ny,n[2],r*factor,g*factor,b*factor,tag);
      if(i>=2)indices.push(base,base+i-1,base+i)
    }
  }
  const quad=(a,b,c,d,col,tag,ao)=>face([a,b,c,d],col,tag,ao);
  function plane(x,y,z,w,d,col,tag=0){
    w*=.5;d*=.5;
    quad([x-w,y-d,z],[x+w,y-d,z],[x+w,y+d,z],[x-w,y+d,z],col,tag)
  }
  function front(x,y,z,w,h,col,tag=0,ao=0){
    w*=.5;h*=.5;
    quad([x-w,y,z-h],[x+w,y,z-h],[x+w,y,z+h],[x-w,y,z+h],col,tag,ao)
  }
  function prism(a,b,c,d,e,f,g,h,col,tag=0,ao=0){
    quad(a,b,f,e,col,tag,ao);quad(b,c,g,f,col,tag,ao);
    quad(c,d,h,g,col,tag,ao);quad(d,a,e,h,col,tag,ao);
    quad(e,f,g,h,col,tag);quad(d,c,b,a,shade(col,.77),tag)
  }
  function box(x,y,z,w,d,h,col,tag=0,ao=0){
    const a=x-w/2,b=x+w/2,c=y-d/2,f=y+d/2,p=z-h/2,q=z+h/2;
    prism([a,c,p],[b,c,p],[b,f,p],[a,f,p],[a,c,q],[b,c,q],[b,f,q],[a,f,q],col,tag,ao)
  }
  const zaxis=[0,0,1];
  function frame(a,b){
    const z=unit(sub(b,a)),u=unit(cross(Math.abs(z[2])>.96?[0,1,0]:zaxis,z));
    return [u,cross(z,u)];
  }
  function beam(a,b,w,col,h=w,tag=0){
    const [r,s]=frame(a,b), u=scale(r,w/2),v=scale(s,h/2);
    const p=add(u,v),q=sub(u,v);
    prism(sub(a,p),add(a,q),add(a,p),sub(a,q),sub(b,p),add(b,q),add(b,p),sub(b,q),col,tag)
  }
  function cylinder(a,b,r,col,n=12,R=r,tag=0,cap=true){
    const [u,v]=frame(a,b), A=[],B=[];
    for(let i=0;i<n;i++){
      const t=tau*i/n,d=add(scale(u,cos(t)),scale(v,sin(t)));
      A.push(add(a,scale(d,r))); B.push(add(b,scale(d,R)))
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      quad(A[i],A[j],B[j],B[i],col,tag)
    }
    if(cap){face(A.reverse(),shade(col,.78),tag);face(B,col,tag)}
  }
  function drum(x,y,z,r,h,color,n=12,R=r,tag=0,cap=true){
    cylinder([x,y,z],[x,y,z+h],r,color,n,R,tag,cap)
  }
  const mix3=(a,b,t)=>a+(b-a)*t, mix2=(a,b,t)=>[mix3(a[0],b[0],t),mix3(a[1],b[1],t)];
  const pick3=a=>a[Math.floor(roll()*a.length)];
  // Smooth surface through a grid of points, rows[k][i]. Colour is per row band.
  function loft(rows,cols,{closed=false,tag=0,flip=1}={}){
    const n=rows[0].length,m=rows.length;
    const normal=(k,i)=>{
      const row=rows[k],a=row[closed?(i+1)%n:Math.min(n-1,i+1)],b=row[closed?(i+n-1)%n:Math.max(0,i-1)];
      const q=cross(sub(a,b),sub(rows[Math.min(m-1,k+1)][i],rows[Math.max(0,k-1)][i]));
      const l=Math.hypot(...q)||1;
      return scale(q,flip/l)
    };
    for(let k=0;k+1<m;k++){
      const col=Array.isArray(cols)?cols[k]:cols,base=vertices.length/10;
      const R=(col>>16)/255,G=(col>>8&255)/255,B=(col&255)/255;
      for(const h of [k,k+1])for(let i=0;i<n;i++){
        const [x,y,z]=rows[h][i],v=normal(h,i);
        vertices.push(tx+ca*x-sa*y,ty+sa*x+ca*y,z,ca*v[0]-sa*v[1],sa*v[0]+ca*v[1],v[2],R,G,B,tag)
      }
      for(let i=0;i<(closed?n:n-1);i++){
        const j=(i+1)%n,a=base+i,b=base+j,c=base+n+j,d=base+n+i;
        if(flip>0)indices.push(a,b,c,a,c,d);else indices.push(a,c,b,a,d,c)
      }
    }
  }
  // Tapered round section along a bent path.
  function tube(path,radii,col,n=6,tag=0,loop=false){
    const m=path.length;
    let side=null;
    const rows=path.map((p,k)=>{
      const a=path[loop?(k+m-1)%m:Math.max(0,k-1)],b=path[loop?(k+1)%m:Math.min(m-1,k+1)];
      const t=unit(sub(b,a));
      if(!side)side=frame(a,b)[0];
      side=unit(sub(side,scale(t,side[0]*t[0]+side[1]*t[1]+side[2]*t[2])));
      const v=cross(t,side),w=Array.isArray(radii)?radii[k]:radii;
      return Array.from({length:n},(_,i)=>{
        const q=tau*i/n;
        return add(p,add(scale(side,w*cos(q)),scale(v,w*sin(q))))
      })
    });
    if(loop)rows.push(rows[0]);
    loft(rows,col,{closed:true,tag})
  }
  // Upright tyre or ring whose axle points along local y.
  function ring(x,y,z,R,w,col,n=12,m=6,tag=0){
    tube(Array.from({length:n},(_,i)=>[x+R*cos(tau*i/n),y,z+R*sin(tau*i/n)]),w,col,m,tag,true)
  }
  // A weathered, stencilled quay sign. Only long horizontal spans are emitted.
  const font={
    P:'1e11111e101010',I:'1f04040404041f',E:'1f10101e10101f',R:'1e11111e141211',
    0:'0e11111111110e',6:'0e10101e11110e',8:'0e11110e11110e',1:'040c040404040e',
    W:'1111111515150a',H:'1111111f111111',A:'0e11111f111111',F:'1f10101e101010',
    S:'0f10100e01011e',D:'1e11111111111e',O:'0e11111111110e',C:'0e11101010110e',K:'11121418141211',
    N:'11111915131111',U:'1111111111110e',T:'1f040404040404',Y:'11110a04040404',L:'1010101010101f',
    M:'111b1515111111',G:'0e11101711110f',B:'1e11111e11111e',2:'0e11010204081f',3:'1f02040201110e',
    4:'02060a121f0202',5:'1f101e0101110e',7:'1f010204080808',9:'0e11110f01020c'
  };
  function lettering(text,x,y,z,size,col){
    let cursor=x-(text.length*6-1)*size*.5;
    for(const ch of text){
      if(font[ch])for(let i=0;i<7;i++){
        const mask=parseInt(font[ch].slice(i*2,i*2+2),16);
        for(let k=0;k<5;k++)if(mask&(16>>k)){
          let j=k+1;while(j<5&&(mask&(16>>j)))j++;
          front(cursor+(k+j)*size*.5,y,z+(3-i)*size,(j-k)*size,size,col);
          k=j-1
        }
      }
      cursor+=6*size
    }
  }

  const solids=[],ground=0;let jib=0;
  function tank(x,y,z,r){
    at(x,y,0,()=>{
      const q=r*.61;
      for(let a of [-q,q])for(let b of [-q,q]){
        beam([a*1.15,b*1.15,z],[a,b,z+1.75],.125,charcoal);
        beam([a*1.14,b*1.14,z+.12],[-a,b,z+1.63],.045,charcoal);
        beam([a*1.14,b*1.14,z+.12],[a,-b,z+1.63],.045,charcoal)
      }
      drum(0,0,z+1.65,r+.12,.14,charcoal,18);
      const f=z+1.79,h=r*1.97;
      for(let i=0;i<32;i++){
        const p=tau*i/32,q=tau*(i+1)/32;
        quad([r*cos(p),r*sin(p),f],[r*cos(q),r*sin(q),f],
             [r*cos(q),r*sin(q),f+h],[r*cos(p),r*sin(p),f+h],shade(0x87674c,mix(.83,1.13)),0,.19);
      }
      for(let k of [.04,.16,.31,.51,.72,.94])drum(0,0,f+h*k,r+.021,.045,charcoal,32,r+.021,0,false);
      drum(0,0,f+h,r+.15,.07,steel,24);
      drum(0,0,f+h+.07,r+.13,r*.58,0x53676a,24,.09);
      drum(0,0,f+h+.05+r*.58,.085,.2,charcoal,8);
      for(let a of [-.19,.19])box(a,-r-.115,f+h/2-.52,.035,.04,h+1.95,steel);
      for(let k=-4;k<=Math.floor(h/.29)+1;k++)box(0,-r-.12,f+k*.29,.40,.033,.027,steel)
    })
  }
  function escape(x,z,floors,story){
    at(x,0,0,()=>{
      const c=0x3c3e3a;
      for(let i=0;i<floors;i++){
        const h=z+i*story;
        box(0,-.73,h,3.65,1.41,.105,c);
        for(let a of [-1.66,1.66]){
          beam([a,-.08,h-.87],[a,-1.4,h-.04],.067,c);
          box(a,-.72,h+1,.05,1.38,.055,c)
        }
        for(let k=-8;k<=8;k++)box(k*.211,-1.395,h+.51,.026,.033,1,c);
        for(let dh of [.20,.82,1])box(0,-1.404,h+dh,3.48,.052,.039,c);
        if(i+1<floors){
          const sign=i%2?1:-1;
          for(let y of [-.42,-1.11]){
            beam([-1.4*sign,y,h],[1.4*sign,y,h+story],.099,c);
            beam([-1.4*sign,y,h+.8],[1.4*sign,y,h+story+.8],.04,c)
          }
          for(let j=1;j<15;j++){
            const x=(j/15-.5)*2.8*sign;
            box(x,-.765,h+j*story/15,.222,.78,.042,c);
            if(j%3===0)box(x,-1.11,h+j*story/15+.42,.029,.03,.86,c)
          }
        }
      }
      for(let x of [-1.62,-1.21])box(x,-1.64,z-1.1,.037,.045,2.61,c);
      for(let j=0;j<9;j++)box(-1.415,-1.64,z-j*.281,.424,.042,.035,c)
    })
  }
  function window(x,z,w,h,frameColor,hero){
    const glass=pick([0x5c7177,0x627a80,0x465d63,0x53686b,0x546a71,0x605d53]);
    front(x,-.026,z,w+.11,h+.13,0x373c3d);
    front(x,-.049,z,w,h,glass,4,.24);
    if(rand()>.68)front(x-w/4,-.064,z+h*.258,w*.472,h*.437,shade(glass,.78),4);
    for(let y of (hero?[-1/6,1/6]:[0]))front(x,-.078,z+y*h,w,.055,frameColor);
    front(x,-.083,z,.058,h,frameColor);
    if(hero&&w>1.8)for(let a of [-.25,.25])front(x+w*a,-.085,z,.033,h,frameColor);
    if(hero){
      box(x,-.095,z-h/2-.078,w+.32,.222,.111,trim,2);
      box(x,-.072,z+h/2+.115,w+.29,.18,.165,shade(trim,.93),2)
    }else front(x,-.086,z-h/2-.093,w+.17,.12,trim)
  }
  function shutter(x,z,w,h,c){
    front(x,-.045,z,w+.12,h+.1,charcoal);
    front(x,-.064,z,w,h,c,5,.23);
    for(let j=1;j<14;j++)front(x,-.082,z-h/2+h*j/14,w,.026,shade(c,.68));
    for(let k=-1;k<=1;k++)front(x+w*.247*k,-.1,z+.61,w*.19,.31,0x46585d,4);
    box(x,-.092,z+h/2+.11,w+.19,.25,.23,steel);
    for(let s of [-1,1]){
      const pos=x+s*(w*.5+.14);
      box(pos,-.081,z,.148,.23,h+.27,0x9e9284,2);
      drum(pos,-.68,ground,.081,1.09,gold,8);
      drum(pos,-.68,.76,.084,.12,charcoal,8,.084,0,false)
    }
    box(x,-.33,z+h/2+.46,w+.53,.76,.116,0x576264);
    box(x,-.65,z+h/2+.385,.63,.11,.057,canvas)
  }
  function arch(x,z,w,brick){
    const n=8,rise=.13,W=w/2+.17,f=u=>z+rise*(1-u*u);
    for(let k=0;k<n;k++){
      const a=-1+2*k/n+.012,b=-1+2*(k+1)/n-.012;
      if(k===3||k===4)continue;
      quad([x+a*W,-.112,f(a)],[x+b*W,-.112,f(b)],[x+b*W*1.06,-.112,f(b)+.27],[x+a*W*1.06,-.112,f(a)+.27],
           shade(brick,vary(.70,1.02)),3)
    }
    prism([x-.12,-.17,z+.06],[x+.12,-.17,z+.06],[x+.12,-.02,z+.06],[x-.12,-.02,z+.06],
          [x-.17,-.17,z+.47],[x+.17,-.17,z+.47],[x+.17,-.02,z+.47],[x-.17,-.02,z+.47],trim,2)
  }
  function sawtooth(w,d,z,col,tag,wall,wallTag){
    const n=Math.max(2,Math.round(w/3.7)),s=(w-.5)/n,H=1.55,a=.3,b=d-.3;
    for(let k=0;k<n;k++){
      const p=-w/2+.25+k*s,q=p+s-.04;
      quad([p,a,z],[q,a,z+H],[q,b,z+H],[p,b,z],shade(col,vary(.93,1.05)),tag);
      quad([q,a,z],[q,b,z],[q,b,z+H],[q,a,z+H],0x64808a,4);
      for(let j=0;j<=6;j++){const y=a+(b-a)*j/6;box(q+.03,y,z+H/2,.06,.09,H,0x4b5654)}
      box(q,d/2,z+H+.04,.18,d-.5,.09,charcoal);
      face([[p,a,z],[q,a,z],[q,a,z+H]],wall,wallTag);
      face([[q,b,z],[p,b,z],[q,b,z+H]],wall,wallTag)
    }
  }
  function gable(w,d,z,H,col,tag,wall,wallTag,o=.28){
    const e=H*o/(w/2),W=w/2+o,Z=z-e;
    face([[-w/2,0,z],[w/2,0,z],[0,0,z+H]],wall,wallTag);
    face([[w/2,d,z],[-w/2,d,z],[0,d,z+H]],wall,wallTag);
    quad([W,-o,Z+.1],[W,d+o,Z+.1],[0,d+o,z+H+.1],[0,-o,z+H+.1],col,tag);
    quad([-W,d+o,Z+.1],[-W,-o,Z+.1],[0,-o,z+H+.1],[0,d+o,z+H+.1],shade(col,.96),tag);
    for(const y of [-o,d+o])for(const s of [-1,1])beam([s*W,y,Z+.06],[0,y,z+H+.06],.10,trim,.2);
    box(0,d/2,z+H+.12,.34,d+2*o,.10,shade(col,.7))
  }
  function barrel(w,d,z,H,col,tag,wall,wallTag,o=.25){
    const n=12,R=(w*w/4+H*H)/(2*H),t=Math.asin(Math.min(1,w/2/R)),pt=(k,y,g)=>{
      const q=t-2*t*k/n;return [(R+g)*sin(q),y,z+H-R+(R+g)*cos(q)]};
    const row=(y,g)=>Array.from({length:n+1},(_,k)=>pt(k,y,g));
    loft([row(-o,.1),row(d+o,.1)],col,{tag,flip:-1});
    face(row(0,0),wall,wallTag);
    face(row(d,0).reverse(),wall,wallTag);
    for(const y of [-o,d+o])for(let k=0;k<n;k++)beam(pt(k,y,.04),pt(k+1,y,.04),.09,trim,.16)
  }
  function mansard(w,d,z,cols,col){
    const H=2.25,i=.95,a=-w/2+.1,b=w/2-.1,p=.1,q=d-.1;
    prism([a,p,z],[b,p,z],[b,q,z],[a,q,z],[a+i,p+i,z+H],[b-i,p+i,z+H],[b-i,q-i,z+H],[a+i,q-i,z+H],col,0,.12);
    box(0,d/2,z+H+.05,w-2*i+.12,d-2*i+.12,.13,shade(trim,.9),2);
    const dormers=(len,n)=>{
      for(let k=0;k<n;k++){
        const x=len*((k+.5)/n-.5);if(Math.abs(x)>len/2-1.5)continue;
        box(x,.66,z+.92,1.18,1.05,1.5,trim,2);
        front(x,.12,z+.93,.84,1.12,0x50656c,4,.2);
        front(x,.10,z+.95,.84,.05,trim);front(x,.10,z+.93,.05,1.12,trim);
        prism([x-.74,.02,z+1.67],[x+.74,.02,z+1.67],[x+.74,1.5,z+1.67],[x-.74,1.5,z+1.67],
              [x-.10,.02,z+2.0],[x+.10,.02,z+2.0],[x+.10,1.5,z+2.0],[x-.10,1.5,z+2.0],shade(col,.86))
      }
    };
    dormers(w,cols);at(0,d,pi,()=>dormers(w,cols));
    const m=Math.max(2,Math.round(d/3.4));
    for(const s of [-1,1])at(s*w/2,d/2,s*pi/2,()=>dormers(d,m))
  }
  function plant(w,d,q,monitor){
    // Skylight or long clerestory, packaged air handler, vents and a hatch.
    const flip=roll()<.5?-1:1,ly=d*vary(.60,.72);
    if(monitor){
      const L=w*.66,D=3.1;
      box(0,d*.5,q+.62,L,D,1.24,0x7d8580);
      for(const s of [-1,1])at(0,d*.5+s*D/2,s<0?0:pi,()=>{
        front(0,-.03,q+.74,L-.3,.72,0x5d7880,4);
        for(let k=0;k<=9;k++)front((k/9-.5)*(L-.3),-.05,q+.74,.07,.76,0x3f4a49)
      });
      at(0,d*.5-D/2,0,()=>{
        const o=.2;
        quad([-L/2-o,-o,q+1.24],[L/2+o,-o,q+1.24],[L/2+o,D/2,q+1.78],[-L/2-o,D/2,q+1.78],0x66716f);
        quad([L/2+o,D+o,q+1.24],[-L/2-o,D+o,q+1.24],[-L/2-o,D/2,q+1.78],[L/2+o,D/2,q+1.78],0x626d6b);
        for(const s of [-1,1])face(s<0?[[-L/2,D,q+1.24],[-L/2,0,q+1.24],[-L/2,D/2,q+1.74]]:[[L/2,0,q+1.24],[L/2,D,q+1.24],[L/2,D/2,q+1.74]],0x7d8580)
      })
    }else{
      const lx=-flip*w*.08,L=Math.min(5.4,w*.32);
      box(lx,ly,q+.22,L+.2,2.1,.44,0x6f746f);
      for(const s of [-1,1]){
        const e=s*.98;
        face(s<0?[[lx-L/2,ly+e,q+.44],[lx+L/2,ly+e,q+.44],[lx+L/2,ly,q+1.16],[lx-L/2,ly,q+1.16]]
                :[[lx+L/2,ly+e,q+.44],[lx-L/2,ly+e,q+.44],[lx-L/2,ly,q+1.16],[lx+L/2,ly,q+1.16]],0x6d8588,4);
        for(let k=0;k<=6;k++){const x=lx-L/2+L*k/6;beam([x,ly+e*1.01,q+.45],[x,ly,q+1.18],.05,0xb9b7a6)}
        face(s<0?[[lx-L/2,ly+.98,q+.44],[lx-L/2,ly-.98,q+.44],[lx-L/2,ly,q+1.16]]
                :[[lx+L/2,ly-.98,q+.44],[lx+L/2,ly+.98,q+.44],[lx+L/2,ly,q+1.16]],0x8d9188)
      }
    }
    const ax=flip*w*.36,ay=d*.30;
    for(const s of [-1,1])box(ax+s*.75,ay,q+.09,.12,1.3,.18,charcoal);
    box(ax,ay,q+.68,1.9,1.24,1,0x9aa19b);
    for(let k=0;k<6;k++)front(ax-.32,ay-.634,q+.36+k*.13,1.05,.05,0x4f5856);
    drum(ax+.36,ay,q+1.18,.42,.13,charcoal,12);
    for(let k=0;k<3;k++){
      const px=flip*w*.40-flip*k*1.12,py=d*.86;
      drum(px,py,q,.29,.77,metal,10);
      drum(px,py,q+.77,.4,.28,steel,10,.44);
      drum(px,py,q+1.05,.472,.13,metal,10,.23)
    }
  }
  function signboard(text,x,z,back,ink,size=.123,y=-.245){
    const W=(text.length*6-1)*size;
    box(x,y,z,W+.95,.2,size*7+.55,back);
    box(x,y-.03,z+size*3.5+.30,W+1.07,.26,.086,ink);
    lettering(text,x,y-.121,z,size,ink)
  }
  function gooseneck(x,z,y=-.2){
    tube([[x,y,z],[x,y-.26,z+.22],[x,y-.54,z+.18],[x,y-.64,z]],.024,charcoal,5);
    drum(x,y-.64,z-.16,.19,.16,0x3f5a52,10,.05);
    plane(x,y-.64,z-.158,.2,.2,0xf0dfb4)
  }
  function canopy(x,W){
    box(x,-1.02,3.72,W,1.85,.10,0x4e5c5b);
    for(const y of [-1.93,-.14])box(x,y,3.72,W+.08,.09,.21,steel);
    for(const s of [-1,0,1]){
      const u=x+s*(W/2-.1);
      box(u,-1.02,3.645,.075,1.8,.10,steel);
      beam([u,-1.82,3.8],[u,-.12,4.62],.038,charcoal);
      box(u,-.13,4.62,.17,.07,.2,charcoal)
    }
  }
  function dock(w,cols){
    for(let j=0;j<cols;j++){
      const x=w*((j+.5)/cols-.5);
      box(x,-.845,.023,w/cols-.022,1.68,.096,shade(0xa79983,1-.03*(j%3)),2,.12);
      box(x,-1.69,.005,w/cols-.035,.107,.073,0x8d8273,2)
    }
  }
  function arcade(x,w,leafColor,awning){
    const r=w/2,c=2.12,disc=(R,y,z0)=>[[x-R,y,z0],[x+R,y,z0],...Array.from({length:9},(_,k)=>[x+R*cos(pi*k/8),y,c+R*sin(pi*k/8)])];
    face(disc(r+.17,-.03,.30),trim,2);
    face(disc(r,-.05,.34),leafColor?0x465a60:0x55707a,4);
    front(x,-.07,c,w,.075,0x4b4a42);
    if(leafColor)for(const s of [-1,1]){
      front(x+s*r*.5,-.075,.34+.86,r*.93,1.70,leafColor,9);
      front(x+s*r*.5,-.09,1.52,r*.56,.68,0x3f555c,4)
    }else for(const u of [-.33,.33])front(x+w*u,-.07,1.23,.05,1.78,0x4b4a42);
    for(const q of [.25,.5,.75])beam([x,-.075,c],[x+r*.97*cos(pi*q),-.075,c+r*.97*sin(pi*q)],.035,0x4b4a42,.045);
    box(x,-.14,c+r+.13,.26,.2,.42,trim,2);
    if(awning){
      const W=r+.28,n=6;
      for(let k=0;k<n;k++){
        const a=x-W+2*W*k/n,b=a+2*W/n,col=k%2?0xd8ccb0:awning;
        quad([a,-1.22,2.42],[b,-1.22,2.42],[b,-.12,3.02],[a,-.12,3.02],col);
        quad([a,-1.22,2.20],[b,-1.22,2.20],[b,-1.22,2.42],[a,-1.22,2.42],shade(col,.88))
      }
      for(const s of [-1,1])beam([x+s*W,-.1,2.28],[x+s*W,-1.2,2.40],.03,charcoal)
    }
  }
  function mill(x,y,a,o){
    const {w,d,floors,cols,brick,skin,roof,bay,phase,sign}=o,port=district===2;
    const story=o.story,h=.68+floors*story,frameCol=o.frame;
    at(x,y,a,()=>{
      solids.push({x:tx,y:ty,c:ca,s:sa,w:w/2,d,h});
      box(0,d/2,h/2-.02,w,d,h,brick,skin,.16);
      box(0,d/2,.26,w+.21,d+.2,.59,port?shade(trim,.82):0x908679,2,.25);
      box(0,d/2,h-.25,w+.41,d+.44,.26,trim,2);
      box(0,d/2,h+.025,w+.26,d+.24,.22,port?trim:0x6b6960,port?2:0);
      const pitched=roof==='gable'||roof==='mansard';
      if(!pitched){
        box(0,d/2,h+.24,w+.12,d+.12,.23,brick,skin);
        plane(0,d/2,h+.368,w-.45,d-.44,tar);
        for(const y of [-.02,d+.02])box(0,y,h+.385,w+.28,.34,.07,trim,2);
        for(const s of [-1,1])box(s*(w/2+.02),d/2,h+.385,.34,d+.28,.07,trim,2)
      }
      for(let i=1;i<floors;i++)box(0,d/2,.46+story*i,w+.21,d+.21,port&&i===1?.2:.119,port?trim:shade(brick,.78),port?2:0);
      const leafy=pick([0x5f7d74,0x52697a,0x75846a,0x86594a]),cloth=pick([0x9c5640,0x56776f,0x526c80,0xb08a4c]);
      const balcony=1+Math.floor(rand()*Math.max(1,floors-1)),odd=Math.floor(rand()*2);
      function wall(length,n,side){
        const dx=length/n;
        for(let j=0;j<=n;j++){
          const u=-length*.5+j*dx;
          if(port){
            // Alternating quoins at the corners, slim pilasters between them.
            if(j===0||j===n){if(!side)for(let z=.8,k=0;z<h-.6;z+=.46,k++)box(u,-.06,z,k%2?.62:.94,.2,.38,trim,2)}
            else if(!side&&o.pilaster)box(u,-.06,h*.5+1.6,.30,.14,h-4.2,shade(trim,.96),2)
          }else{
            box(u,-.097,h*.5,.327,.239,h-.52,shade(brick,1.055),skin,.13);
            box(u,-.129,h-.59,.43,.31,.233,trim,2)
          }
          if(j===n)break;
          const loc=u+.5*dx;
          for(let i=0;i<floors;i++){
            const z=.51+story*(i+.5),open=!i&&!side&&(j+phase)%bay===0;
            if(port&&!side){
              if(!i){arcade(loc,Math.min(1.75,dx*.66),open?leafy:0,(j+odd)%3===0&&o.awnings?cloth:0);continue}
              const W=Math.min(1.28,dx*.48),H=story*.60;
              window(loc,z,W,H,frameCol,true);
              if(i===1)prism([loc-W/2-.2,-.2,z+H/2+.19],[loc+W/2+.2,-.2,z+H/2+.19],[loc+W/2+.2,0,z+H/2+.19],[loc-W/2-.2,0,z+H/2+.19],
                             [loc-.06,-.2,z+H/2+.46],[loc+.06,-.2,z+H/2+.46],[loc+.06,0,z+H/2+.46],[loc-.06,0,z+H/2+.46],trim,2);
              if(o.shutters&&i>1)for(const s of [-1,1]){
                const X=loc+s*(W/2+.31);
                front(X,-.05,z,.46,H+.04,leafy);
                for(const k of [-.25,.25])front(X,-.066,z+k*H,.34,H*.42,shade(leafy,.80))
              }
              if(i===balcony&&(j+odd)%2===0){
                box(loc,-.46,z-H/2-.16,W+1.0,.92,.13,trim,2);
                for(const g of [.02,.78])box(loc,-.89,z-H/2-.02+g,W+.96,.045,.05,charcoal);
                for(let k=0;k<=9;k++)box(loc+(k/9-.5)*(W+.92),-.89,z-H/2+.36,.026,.026,.8,charcoal);
                for(const s of [-1,1])box(loc+s*(W/2+.47),-.46,z-H/2+.74,.04,.86,.05,charcoal)
              }
            }else if(port)window(loc,z,Math.min(1.4,dx*.5),story*.58,frameCol,false);
            else if(open)shutter(loc,1.556,Math.min(3.6,dx-.77),Math.min(3.14,story-.35),o.door);
            else{
              const W=dx*(side?.6:o.glass);
              window(loc,z,W,story*.618,frameCol,!side);
              if(!side&&(i<floors-1||roof!=='flat'))arch(loc,z+story*.309+.20,W,brick)
            }
          }
        }
      }
      wall(w,cols,false);
      const m=Math.max(2,Math.round(d/3.5));
      for(const s of [-1,1])at(s*w/2,d/2,s*pi*.5,()=>wall(d,m,true));
      at(0,d,pi,()=>wall(w,cols,true));
      dock(w,cols);
      // Corbels, cast tie plates, lamps, downpipes and service gear.
      const n=Math.floor(w/(port?.62:.46));
      for(let k=0;k<n;k++)box((k+.5)*w/n-w/2,-.165,h-(port?.46:.80),.21,port?.30:.21,.19,port?trim:shade(brick,vary(.84,1.06)),port?2:skin);
      if(!port){
        box(0,-.135,h-.93,w,.15,.07,shade(brick,.86),skin);
        for(let i=1;i<floors;i++)for(let j=1;j<cols;j++){
          const x=w*(j/cols-.5),z=.76+story*i;
          beam([x-.14,-.232,z-.14],[x+.14,-.232,z+.14],.045,charcoal,.03);
          beam([x-.14,-.232,z+.14],[x+.14,-.232,z-.14],.045,charcoal,.03)
        }
        if(o.canopy)for(let j=0;j<cols;j++)if((j+phase)%bay===0)canopy(w*((j+.5)/cols-.5),Math.min(w/cols*1.02,4.2));
        const e=w/2-.62;
        box(-e,-.15,1.62,.42,.19,.62,0x77807c);
        front(-e,-.25,1.74,.17,.17,0x39474a,4);
        tube([[-e,-.17,1.9],[-e,-.17,2.9],[-e-.2,-.17,3.1],[-e-.2,-.17,h-1]],.032,metal,5)
      }
      for(let j=1;j<cols;j+=2)gooseneck(w*(j/cols-.5)+.04,3.62);
      for(const s of [-1,1]){
        const u=w*s*.42*(port?1.13:1);
        cylinder([u,-.28,.04],[u,-.28,h-.1],.085,port?shade(trim,.75):steel,8);
        for(let z=1;z<h;z+=3.24)box(u,-.238,z,.22,.303,.074,0x353d3c)
      }
      if(o.escape)escape(w*.5-w*1.5/cols,story+.72,floors-1,story);
      if(sign)signboard(sign,-w*.17,h-(port?.02:.184)+(port?1.0:0),port?0x3d5458:0x354849,canvas,.123,port?.35:-.245);
      // Rooflines.
      const top=h+.368,slate=port?pick([0x5b676d,0x667073,0x9a6148]):0x5d6462;
      if(roof==='saw')sawtooth(w,d,top,slate,0,brick,skin);
      else if(roof==='gable'){
        const H=Math.min(3.4,w*vary(.16,.21));
        gable(w+.1,d,h+.14,H,slate,0,brick,skin);
        cylinder([0,-.04,h+.14+H*.42],[0,.02,h+.14+H*.42],H*.20,trim,16);
        cylinder([0,-.07,h+.14+H*.42],[0,.02,h+.14+H*.42],H*.15,0x4b636b,16,H*.15,4);
        for(const s of [-1,1])drum(s*w*.2,d*.7,h+H*.55,.30,1.1,metal,10)
      }else if(roof==='mansard')mansard(w,d,h+.13,cols,slate);
      else{
        plant(w,d,top,roof==='monitor');
        if(roof==='step')for(const [W,H] of [[.56,.62],[.30,1.18]]){
          box(0,.12,top+H/2,w*W,.30,H,brick,skin);box(0,.12,top+H+.04,w*W+.16,.40,.09,trim,2)
        }
        if(port){
          const k=Math.round(w/1.5);
          for(let i=0;i<=k;i++)box(w*(i/k-.5),.02,top+.36,.2,.2,.66,trim,2);
          box(0,.02,top+.72,w+.2,.26,.1,trim,2);box(0,.02,top+.40,w,.09,.07,trim,2)
        }
      }
      if(o.tank)tank(w*-.24,d*.62,h+.35,1.48);
      if(port)for(const s of [-1,1])if(rand()<.75){
        const X=s*w*.30,Y=d*vary(.45,.6),Z=h+(roof==='flat'?.3:roof==='gable'?1:2.2);
        box(X,Y,Z+.75,1.25,.7,1.9,shade(brick,.86),3);box(X,Y,Z+1.74,1.4,.84,.12,trim,2);
        for(const q of [-.34,0,.34])drum(X+q,Y,Z+1.8,.12,.42,0xa0614a,8,.10)
      }
      if(o.cupola){
        const Z=h+(roof==='mansard'?2.45:.36),Y=roof==='mansard'?d*.42:2.1;
        box(0,Y,Z+.55,2.3,2.3,1.1,trim,2);
        drum(0,Y,Z+1.1,.92,1.75,shade(trim,.94),8,.92,2);
        for(let k=0;k<8;k++)at(.0,Y,tau*(k+.5)/8,()=>front(0,-.875,Z+1.95,.42,1.15,0x4b636b,4));
        drum(0,Y,Z+2.85,1.12,.14,trim,16,1.12,2);
        for(const [r0,r1,z0,z1] of [[1.02,.86,0,.42],[.86,.5,.42,.86],[.5,.12,.86,1.12]])drum(0,Y,Z+2.99+z0,r0,z1-z0,0x6b9482,16,r1);
        drum(0,Y,Z+4.1,.05,1.3,0xc49a4c,6,.02)
      }
    })
  }
  function shed(x,y,a,o){
    const {w,d,h,cols,skinColor:c,roof,bay,phase,sign}=o;
    at(x,y,a,()=>{
      solids.push({x:tx,y:ty,c:ca,s:sa,w:w/2,d,h});
      box(0,d/2,h/2,w,d,h,c,5,.22);
      box(0,d/2,.42,w+.16,d+.16,.92,0x9a9486,2,.28);
      box(0,d/2,h-.10,w+.2,d+.2,.24,shade(c,.62));
      const pale=shade(c,1.22),dark=shade(c,.60),H=Math.min(4.7,h-1.75);
      function wall(length,n,side,rear){
        const dx=length/n;
        for(let j=0;j<=n;j++){
          const u=-length/2+j*dx;
          box(u,-.10,h/2,.22,.24,h-.1,dark);
          if(j===n)break;
          const loc=u+dx/2,open=!side&&!rear&&(j+phase)%bay===0;
          if(open){
            shutter(loc,.02+H/2,dx*.80,H,o.door);
            lettering(String(1+(j+phase)%9),loc,-.125,H*.60,.10,canvas);
            for(const s of [-1,1])for(let k=0;k<5;k++)front(loc+s*(dx*.40+.145),-.215,.3+k*.42,.15,.21,k%2?0x2f3433:0xd2a342)
          }else if(!side&&!rear&&j===o.person){
            front(loc,-.03,1.42,1.16,2.22,charcoal);front(loc,-.05,1.42,1.02,2.08,pale);
            front(loc,-.07,1.92,.44,.56,0x4b636b,4);box(loc,-.42,.36,1.5,.8,.16,concrete,2)
          }
          // High glazing band with mullions; a few panes painted over.
          const z=h-1.02,W=dx-.5;
          front(loc,-.03,z,W+.12,1.06,0x39423f);
          front(loc,-.05,z,W,.94,0x5d7880,4,.2);
          const k=Math.max(3,Math.round(W/.85));
          for(let i=1;i<k;i++)front(loc-W/2+W*i/k,-.07,z,.05,.94,0x414b49);
          front(loc,-.07,z,W,.045,0x414b49);
          if(rand()<.4)front(loc-W/2+W*(Math.floor(rand()*k)+.5)/k,-.065,z+.235,W/k-.07,.42,shade(c,.9));
          // Mismatched replacement sheets and rust runs below the band.
          if(!open&&rand()<.42){
            const p=mix(-.28,.28)*dx;front(loc+p,-.03,h*.44,dx*mix(.20,.36),h*.38,shade(c,pick([.80,1.14,1.24])),5)
          }
          for(let i=0;i<2;i++){
            const p=loc+mix(-.44,.44)*W,q=mix(.5,1.5);
            if(!open||Math.abs(p-loc)>dx*.41)quad([p-.02,-.04,z-.58-q],[p+.02,-.04,z-.58-q],[p+.07,-.04,z-.56],[p-.07,-.04,z-.56],shade(rust,mix(.75,1.05)))
          }
        }
      }
      wall(w,cols,false,false);
      const m=Math.max(2,Math.round(d/4.4));
      for(const s of [-1,1])at(s*w/2,d/2,s*pi/2,()=>wall(d,m,true,false));
      at(0,d,pi,()=>wall(w,cols,false,true));
      dock(w,cols);
      const roofColor=shade(pick([0x8b979a,0x77898f,0x93928a]),1);
      let peak=h;
      if(roof==='saw'){sawtooth(w,d,h+.03,roofColor,5,c,5);peak=h+1.6}
      else{
        const rise=roof==='barrel'?w*.17:w*.135;peak=h+rise;
        (roof==='barrel'?barrel:gable)(w,d,h,rise,roofColor,5,c,5);
        for(let k=0;k<4;k++){                                    // ridge ventilators
          const Y=d*(k+.5)/4;
          drum(0,Y,peak+.08,.26,.42,metal,10);drum(0,Y,peak+.5,.40,.42,0xa9b2b0,12,.34);drum(0,Y,peak+.92,.34,.14,0xa9b2b0,12,.06)
        }
        cylinder([0,-.10,h+rise*.62],[0,.03,h+rise*.62],Math.min(.75,rise*.27),charcoal,16);
        for(let k=0;k<5;k++)box(0,-.13,h+rise*.62+(k-2)*rise*.085,rise*.40,.05,.05,metal)
      }
      if(sign)signboard(sign,0,roof==='saw'?h+.48:h-.02,0x2f4650,canvas,.14);
      if(o.canopy)for(let j=0;j<cols;j++)if((j+phase)%bay===0){
        const X=w*((j+.5)/cols-.5),W=w/cols*.92;
        box(X,-.95,H+.62,W,1.8,.09,dark);
        for(const s of [-1,1])beam([X+s*W/2,-.1,H-.15],[X+s*W/2,-1.75,H+.56],.08,dark)
      }
      for(let j=1;j<cols;j++)gooseneck(w*(j/cols-.5),h-1.9);
      for(const s of [-1,1]){
        const u=s*(w/2-.26);
        cylinder([u,-.30,.04],[u,-.30,h-.2],.09,0x8e9997,8);
        box(u-s*.02,-.30,h-.16,.34,.30,.28,0x8e9997)
      }
      // Extract duct climbing one side of the front.
      const e=o.duct*(w/2-.85);
      if(Math.abs(e)>1){
        tube([[e,-.05,1.5],[e,-.46,1.5],[e,-.46,2.0],[e,-.46,h+.5],[e,-.46,h+1.15]],.19,0x98a3a2,9);
        drum(e,-.46,h+1.15,.32,.16,steel,10,.08);
        for(const z of [2.4,h-1.6])box(e,-.26,z,.5,.4,.07,steel)
      }
    })
  }
  function stack(x,y,r,h,kind){
    if(kind===1){
      drum(x,y,-.05,r*.62,h,0x7f9096,14,r*.52);
      for(const f of [.3,.6,.88])drum(x,y,h*f,r*.70,.12,steel,14,r*.70);
      drum(x,y,h-1.5,r*.545,.8,0xb35c3d,14,r*.54);
      for(let k=0;k<3;k++){const q=tau*k/3+.4;beam([x,y,h*.86],[x+3.2*cos(q),y+3.2*sin(q),0],.03,charcoal)}
      return
    }
    drum(x,y,-.05,r,h,0x874f3c,16,r*.68,3);
    drum(x,y,h-.08,r*.715,.61,0xd4c6ae,16,r*.695);
    drum(x,y,h+.53,r*.70,1.55,0x8f543e,16,r*.645,3);
    drum(x,y,h+2.08,r*.73,.22,0x5f5247,16);
    for(let k=1;k<5;k++)drum(x,y,h*k/5,r*(1-.32*k/5)+.035,.09,charcoal,16,r*(1-.32*k/5)+.03,0,false)
  }
  function quayCrane(x,y,turn,luff,c){
    at(x,y,0,()=>{
      const X=2.05,Y=1.75,Z=5.1,dark=shade(c,.62);
      for(const b of [-Y,Y]){
        box(0,b,.10,6.2,.12,.12,0x4d4a45);
        for(const a of [-X,X]){
          box(a,b,.42,1.15,.40,.46,dark);
          for(const k of [-.32,.32])cylinder([a+k,b-.12,.26],[a+k,b+.12,.26],.20,0x55504a,12);
          beam([a,b,.6],[a*.70,b*.72,Z],.30,c)
        }
        beam([-X*.86,b*.87,2.6],[X*.86,b*.87,2.6],.16,c)
      }
      for(const a of [-X,X])beam([a*.86,-Y*.87,2.6],[a*.86,Y*.87,2.6],.16,c);
      box(0,0,Z,3.5,3.1,.36,c);
      drum(0,0,Z+.18,1.05,.38,0x4d5654,18);
      for(let k=0;k<14;k++)beam([X*.92,-Y*.95,.8+k*.31],[X*.92,-Y*.95+.4,.8+k*.31],.03,canvas);
      jib=vertices.length/10;at(0,0,turn,()=>{                                        // jib points along local +y
        const B=Z+.56,foot=[0,1.0,B+.5],L=12.5,tip=[0,1.0+L*cos(luff),B+.5+L*sin(luff)],mast=[0,-.5,B+5.3];
        box(0,-.75,B+.12,2.3,4.0,.24,dark);
        box(0,-1.5,B+1.18,2.1,2.2,1.9,c,5);
        box(0,-1.5,B+2.18,2.3,2.4,.12,shade(c,1.15));
        box(0,-2.95,B+.75,2.2,.7,1.4,0x6a6c66,2);
        for(let k=0;k<4;k++)at(0,-1.5,k*pi/2,()=>front(k%2?.0:0,-1.12,B+1.4,.9,.45,0x46585d));
        box(1.35,.45,B+1.05,.95,1.25,1.55,c);
        at(1.35,.45,pi,()=>front(0,-.645,B+1.22,.80,.95,0x4b636b,4));
        for(const s of [-1,1])at(1.35+s*.475,.45,s*pi/2,()=>front(0,-.02,B+1.28,1.0,.75,0x4b636b,4));
        box(1.35,.45,B+1.88,1.08,1.4,.10,shade(c,1.2));
        for(const s of [-1,1]){
          beam([s*.85,.35,B+.2],[s*.14,-.5,B+5.3],.15,c);beam([s*.85,-1.9,B+2.2],[s*.14,-.5,B+5.3],.12,c)
        }
        // Tapered lattice jib.
        const point=(t,s,v)=>{
          const g=.48*(1-.62*Math.abs(t-.22)),q=add(scale(foot,1-t),scale(tip,t));
          return [s*g,q[1]-v*g*sin(luff),q[2]+v*g*cos(luff)]
        };
        const n=11;
        for(const s of [-1,1])for(const v of [-.7,.7])for(const [p,q] of [[0,.22],[.22,1]])beam(point(p,s,v),point(q,s,v),.085,c);
        for(let k=0;k<n;k++){
          const p=k/n,q=(k+1)/n,f=k%2?1:-1;
          for(const s of [-1,1])beam(point(p,s,-.7*f),point(q,s,.7*f),.045,c);
          for(const v of [-.7,.7])beam(point(p,-f,v),point(q,f,v),.045,c)
        }
        for(const s of [-.12,.12]){beam(add(mast,[s,0,0]),add(tip,[s,0,.1]),.028,charcoal);beam(add(mast,[s,0,0]),[s*4,-2.9,B+1.4],.04,charcoal)}
        cylinder([-.16,tip[1],tip[2]],[.16,tip[1],tip[2]],.30,steel,14);
        const low=3.7;
        for(const s of [-.05,.05])beam([s,tip[1]+.22,tip[2]],[s,tip[1]+.22,low],.022,charcoal);
        box(0,tip[1]+.22,low-.2,.30,.22,.46,0xd2a342);
        tube([[0,tip[1]+.22,low-.4],[0,tip[1]+.22,low-.62],[0,tip[1]+.40,low-.76],[0,tip[1]+.44,low-.58]],.045,charcoal,6)
      })
    })
  }
  function tug(x,y,a){
    at(x,y,a,()=>{
      const N=44,black=0x27363b,cream=0xd8cfb6,buff=0xb98a4c,red=0x7a3527,deckCol=0x5d4a3d,white=0xe4dfd0;
      const beamAt=t=>1.86*(t<.24?Math.pow(1-Math.pow(1-t/.24,2.5),.42):t<.52?1:Math.pow(Math.max(0,1-Math.pow((t-.52)/.48,2.25)),.80));
      const sheer=t=>.12+.12*Math.pow(Math.max(0,.3-t)/.3,2)+.82*Math.pow(Math.max(0,t-.34)/.66,2);
      const lenAt=t=>-5.45+11.3*t;
      // One closed loop per level, clustered at bow and stern.
      const loop=(fn)=>Array.from({length:N},(_,i)=>{
        const q=tau*i/N,t=.5-.5*cos(q);
        return fn(t,sin(q)>1e-9?-1:sin(q)<-1e-9?1:0)
      });
      const level=(z,fat,rake)=>loop((t,s)=>[lenAt(t)-rake*Math.pow(t,7)+rake*.45*Math.pow(1-t,9),s*beamAt(t)*fat,z]);
      const top=(dz,fat)=>loop((t,s)=>[lenAt(t)+(fat-1)*(t-.5)*4,s*beamAt(t)*fat,sheer(t)+dz]);
      loft([level(-1.95,.58,1.45),level(-1.5,.84,.96),level(-1.13,.91,.72),level(-1.03,.925,.66),
            loop((t,s)=>[lenAt(t)-.30*Math.pow(t,7),s*beamAt(t)*.965,mix3(-1.03,sheer(t),.52)]),top(0,1),top(.46,1.018)],
           [red,red,white,black,black,black],{closed:true});
      // Gunwale cap, inner bulwark, stanchions and planked deck.
      loft([top(.46,1.035),top(.53,1.035)],buff,{closed:true});
      loft([top(.53,1.035),top(.53,.945)],buff,{closed:true});
      loft([top(.53,.95),top(0,.95)],cream,{closed:true});
      for(let k=1;k<N/2;k++){
        const t=.5-.5*cos(tau*k/N),u=.5-.5*cos(tau*(k+1)/N),b=beamAt(t)*.955,c=k+1<N/2?beamAt(u)*.955:0;
        const p=lenAt(t),q=lenAt(u),z=sheer(t),Z=sheer(u);
        face(c?[[p,-b,z],[q,-c,Z],[q,c,Z],[p,b,z]]:[[p,-b,z],[q,0,Z],[p,b,z]],shade(deckCol,k%2?1:.92),9);
        if(k>2&&k<N/2-2&&k%2)for(const s of [-1,1])beam([p,s*b*.985,z],[p,s*b*.965,z+.46],.05,cream,.10)
      }
      // Rubbing strake, bow pudding and tyre fenders on lanyards.
      tube(top(-.10,1.025),.085,0x1f2527,6,0,true);
      const side=loop((t,s)=>[lenAt(t)-.30*Math.pow(t,7),s*beamAt(t)*.965,mix3(-1.03,sheer(t),.52)]),rim=top(0,1);
      tube(side.map((p,i)=>add(scale(p,.72),scale(rim[i],.28))),.05,0x1f2527,5,0,true);
      const nose=[];
      for(let k=-6;k<=6;k++){const t=1-.17*Math.pow(Math.abs(k)/6,1.7),s=Math.sign(k);nose.push([lenAt(t)+.10,s*(beamAt(t)+.07),sheer(t)+.20])}
      tube(nose,nose.map((_,k)=>.10+.15*sin(pi*(k+.6)/13.2)),0x2b2d2b,8);
      for(const s of [-1,1])for(let k=0;k<5;k++){
        const t=.17+k*.125,x=lenAt(t),y=s*(beamAt(t)+.13),z=sheer(t)-.43;
        ring(x,y,z,.27,.105,k%2?0x252827:0x313431,12,6);
        beam([x-.12,y-.06*s,z+.25],[x-.16,s*beamAt(t)*1.03,sheer(t)+.52],.03,0xb7a683);
        beam([x+.12,y-.06*s,z+.25],[x+.16,s*beamAt(t)*1.03,sheer(t)+.52],.03,0xb7a683)
      }
      // Hawse pipe and stowed anchor each side.
      for(const s of [-1,1]){
        const t=.86,x=lenAt(t),y=s*(beamAt(t)+.02),z=sheer(t)-.30;
        beam([x,y,z+.12],[x-.12,y+.05*s,z-.40],.07,steel);
        beam([x-.34,y+.07*s,z-.26],[x+.11,y+.05*s,z-.46],.085,steel)
      }
      // Walls follow any counter-clockwise footprint; openings are placed per wall.
      function shell(poly,z,h,col,lean=0,each){
        const n=poly.length,T=poly.map(([x,y])=>[x+lean,y,z+h]);
        for(let i=0;i<n;i++){
          const a=poly[i],b=poly[(i+1)%n];
          quad([...a,z],[...b,z],T[(i+1)%n],T[i],col,0,.14);
          if(each){const l=Math.hypot(b[0]-a[0],b[1]-a[1]);at((a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(b[1]-a[1],b[0]-a[0]),()=>each(i,l))}
        }
        return T
      }
      function lid(poly,z,h,grow,col){
        const cx=poly.reduce((s,p)=>s+p[0],0)/poly.length;
        const P=poly.map(([x,y])=>[cx+(x-cx)*(1+grow),y*(1+grow)]);
        face(P.map(p=>[...p,z]).reverse(),shade(col,.7));
        shell(P,z,h,col);
        face(P.map(p=>[...p,z+h]),col)
      }
      // Main deckhouse: rounded front, painted dado, portholes and doors.
      const low=[[-2.95,-1.10],[1.55,-1.10],[2.25,-.72],[2.5,0],[2.25,.72],[1.55,1.10],[-2.95,1.10]];
      shell(low,.02,.42,0x6d3b2c);
      shell(low,.44,1.18,cream,0,(i,l)=>{
        const port=x=>{
          cylinder([x,-.035,1.17],[x,.02,1.17],.185,buff,14);
          cylinder([x,-.05,1.17],[x,.02,1.17],.135,0x3d5560,14,.135,4)
        };
        if(i===0||i===5){
          for(const x of [-.55,.25,1.05,1.75])port(i===0?x:-x);
          const x=i===0?-1.55:1.55;
          front(x,-.03,.92,.70,1.34,0x5e3a28,9);
          front(x,-.045,.92,.58,1.22,0x7a4c31,9);
          front(x,-.06,1.22,.32,.34,0x3d5560,4);
          box(x,-.05,.25,.78,.14,.06,buff)
        }else if(i===6){
          front(.45,-.03,.92,.70,1.34,0x7a4c31,9);port(-.45)
        }else port(0)
      });
      lid(low,1.62,.10,.065,buff);
      // Wheelhouse with raked corner posts, full glazing and an eyebrow visor.
      const high=[[-.55,-.92],[1.12,-.92],[1.66,-.56],[1.84,0],[1.66,.56],[1.12,.92],[-.55,.92]];
      shell(high,1.72,.62,0x8a4a33,0,(i,l)=>front(0,-.014,2.03,l-.14,.40,0x9d5a3e,9));
      shell(high,2.34,.78,cream,0,(i,l)=>{
        const n=i===0||i===5?3:i===6?2:1,w=l/n;
        for(let k=0;k<n;k++){
          const x=-l/2+w*(k+.5);
          front(x,-.012,2.72,w-.07,.66,charcoal);
          front(x,-.024,2.72,w-.13,.58,pick3([0x4a626b,0x3f565f,0x587079]),4,.2)
        }
        box(0,-.03,2.35,l,.07,.06,buff)
      });
      lid(high,3.12,.07,.17,0x5f4436);
      lid(high,3.19,.09,.08,cream);
      for(const s of [-1,1])at(.28,s*.955,s<0?0:pi,()=>{
        box(0,-.03,1.92,1.34,.05,.27,0x2f4a4c);
        lettering('HARPER',0,-.062,1.92,.033,white)
      });
      // Boat-deck rail around the house top.
      const rail=[[-.75,-1.06],[-2.95,-1.06],[-2.95,1.06],[-.75,1.06]];
      for(let i=0;i<3;i++){
        const a=rail[i],b=rail[i+1],n=i===1?3:4;
        for(const z of [2.05,2.40])beam([...a,z],[...b,z],.03,white);
        for(let k=0;k<=n;k++){const p=mix2(a,b,k/n);beam([...p,1.7],[...p,2.41],.032,white)}
      }
      // Raked funnel with band, cap and twin exhausts.
      const stack=(z,r,x)=>Array.from({length:16},(_,i)=>[x+r*1.28*cos(tau*i/16),r*.86*sin(tau*i/16),z]);
      loft([stack(1.72,.50,-1.55),stack(2.65,.47,-1.64),stack(2.98,.46,-1.67),stack(3.32,.45,-1.70),stack(3.40,.49,-1.71),stack(3.48,.49,-1.71)],
           [buff,white,buff,black,black],{closed:true});
      face(stack(3.47,.48,-1.71),0x1d2122);
      for(const y of [-.14,.14])tube([[-1.72,y,3.4],[-1.75,y,3.78],[-1.86,y,3.90]],.065,0x4a4340,7);
      // Mast, crosstree, lamps, radar, searchlight and horn.
      const mast=[-.34,0,3.25],truck=[-.62,0,6.05];
      cylinder(mast,truck,.07,buff,8,.032);
      beam([-.49,-.62,4.75],[-.49,.62,4.75],.05,buff);
      for(const s of [-1,1]){
        beam([-.49,.58*s,4.75],[-.60,0,5.75],.014,charcoal);
        beam([-.60,0,5.8],[-2.85,.98*s,1.75],.016,charcoal);
        beam([-.34,0,3.95],[.05,.5*s,3.28],.035,buff);
        drum(-.49,.58*s,4.78,.05,.13,white,8);
        box(.72,s*.99,3.36,.30,.05,.17,s<0?0x2f6a48:0x99352b);
        drum(.72,s*1.04,3.30,.05,.13,s<0?0x58b884:0xd85a45,8)
      }
      beam([-.60,0,5.95],[5.55,0,1.50],.016,charcoal);
      for(const z of [4.25,5.2])drum(-.40-(z-4)*.1+.09,0,z,.06,.15,0xf1e7c6,8);
      drum(.35,0,3.28,.06,.34,white,8);
      box(.35,0,3.68,.16,1.15,.10,white);
      drum(1.22,0,3.28,.035,.20,steel,6);
      cylinder([1.12,0,3.56],[1.42,0,3.57],.13,steel,12,.155);
      cylinder([1.42,0,3.57],[1.425,0,3.57],.135,0xf0e8cc,12);
      cylinder([.85,.42,3.36],[1.32,.42,3.36],.028,0xc79a48,8,.085);
      for(const s of [-1,1])beam([.0,.62*s,3.28],[-.12,.66*s,4.95],.016,charcoal,.016);
      // House-top gear: raft canister, cowl vents, lifebuoys.
      cylinder([-2.62,-.42,2.0],[-2.62,.42,2.0],.22,white,12);
      for(const y of [-.26,.26])box(-2.62,y,1.86,.40,.06,.26,steel);
      for(const s of [-1,1]){
        tube([[-.92,s*.80,1.72],[-.92,s*.80,2.22],[-.86,s*.80,2.38],[-.70,s*.80,2.44]],[.09,.09,.13,.19],cream,8);
        cylinder([-.69,s*.80,2.444],[-.685,s*.80,2.446],.175,0x803a2c,10);
        ring(-1.85,s*1.10,2.06,.21,.055,0xd0572f,14,6)
      }
      // Working deck: towing bitts, winch, hatch, coiled hawser and cleats.
      for(const [x,w] of [[-3.5,.46],[4.15,.30]]){
        const z=sheer((x+5.45)/11.3)-.02;
        for(const s of [-1,1]){drum(x,s*w,z,.105,.66,0x33413f,10);drum(x,s*w,z+.66,.135,.05,buff,10)}
        cylinder([x,-w-.22,z+.42],[x,w+.22,z+.42],.062,0x33413f,8)
      }
      const wz=sheer(.83);
      cylinder([3.35,-.36,wz+.02],[3.35,.36,wz+.02],.20,0x8a9a96,12);
      for(const s of [-1,1])cylinder([3.35,.36*s,wz+.02],[3.35,.44*s,wz+.02],.30,0x3f5a52,14);
      box(3.35,0,wz-.17,.62,1.06,.12,steel);
      box(-4.35,0,.24,.82,.80,.17,0x55645f);box(-4.35,0,.35,.90,.88,.05,buff);
      for(let k=0;k<3;k++)tube(Array.from({length:14},(_,i)=>[-3.0+(.31-k*.03)*cos(tau*i/14)-.12,1.28+(.20-k*.02)*sin(tau*i/14)*.8,.18+k*.07]),.036,0xc4b184,5,9,true);
      for(const s of [-1,1])for(const t of [.10,.33,.62,.80]){
        const x=lenAt(t),y=s*beamAt(t)*.99,z=sheer(t)+.55;
        for(const u of [-.09,.09])drum(x+u,y,z-.02,.035,.12,steel,6);
        beam([x-.20,y,z+.10],[x+.20,y,z+.10],.05,steel)
      }
      // Ladder to the wheelhouse roof.
      for(const y of [-.18,.18])beam([-.62,y,1.74],[-.60,y,3.42],.03,white);
      for(let k=0;k<6;k++)beam([-.615,-.18,1.95+k*.25],[-.615,.18,1.95+k*.25],.024,white);
      beam([-5.52,0,.60],[-5.95,0,1.95],.03,buff)
    })
  }
  function cargo(x,y,a,z,c){
    at(x,y,a,()=>{
      box(0,0,z+1.29,6.09,2.43,2.58,c,5,.21);
      for(let s of [-1,1]){
        for(let k of [-1,1])box(2.994*s,1.183*k,z+1.295,.18,.155,2.62,shade(c,.74));
        for(let h of [.089,2.534])box(0,s*1.205,z+h,6.096,.138,.143,shade(c,.89));
        at(3.046*s,0,s*pi/2,()=>{
          for(let t of [-1,1]){
            front(t*.535,-.03,z+1.31,1.021,2.366,shade(c,.89),5);
            for(let k of [-1,1])box(t*.535+k*.318,-.064,z+1.29,.049,.045,2.41,metal);
            for(let h of [.34,1.29,2.17])box(t*.959,-.059,z+h,.21,.046,.075,steel)
          }
        })
      }
      front(-2.43,-1.234,z+1.92,.64,.36,canvas);
      front(-2.43,-1.242,z+1.924,.525,.216,shade(c,.73));
      for(let k=-2;k<=2;k++)front(2.36,-1.243,z+1.94+k*.076,.35-.054*Math.abs(k),.03,canvas)
    })
  }
  function reel(x,y,a,r,c){
    at(x,y,a,()=>{
      for(const s of [-1,1]){
        cylinder([0,s*.40-.05,r],[0,s*.40+.05,r],r,c,18,r,9);
        cylinder([0,s*.46-.02,r],[0,s*.46+.02,r],r*.16,steel,10)
      }
      cylinder([0,-.36,r],[0,.36,r],r*.74,0x3c4040,18);
      for(const s of [-1,1])box(s*r*.62,0,.07,.16,.9,.14,0x79573a,9)
    })
  }
  function plates(x,y,a){
    at(x,y,a,()=>{
      for(const k of [-1,0,1])box(k,0,.07,.14,1.5,.14,0x79573a,9);
      let z=.15;
      for(let k=0;k<7;k++){box(mix(-.06,.06),mix(-.05,.05),z+.035,2.9,1.36,.055,shade(pick([0x75695f,0x8a5a41,0x5f6b70]),mix(.85,1.1)));z+=.075}
    })
  }
  function propeller(x,y,a){
    at(x,y,a,()=>{
      const c=0xb08a4a,z=1.32;
      for(const s of [-1,1])beam([s*.95,.12,.08],[s*.2,.12,1.0],.14,0x79573a,.2,9);
      box(0,.12,.08,2.5,.5,.16,0x79573a,9);
      cylinder([0,-.30,z],[0,.30,z],.20,c,14,.25);
      for(let k=0;k<4;k++){
        const q=tau*k/4+.39,rows=[];
        for(let i=0;i<=5;i++){
          const t=i/5,R=.18+1.0*t,w=.12+.40*Math.sin(pi*Math.min(1,.16+.80*t)),p=.62*(1-.55*t);
          rows.push([-1,0,1].map(u=>{const g=u*w,b=q+g*cos(p)/R;return [R*cos(b),g*sin(p),z+R*sin(b)]}))
        }
        loft(rows,c)
      }
    })
  }
  // ------------------------------------------------------------------ harbor
  const DECK=.13,SEA=-1.24,ANIMATED=[];
  const key=(Math.trunc(Number(seed)||0)>>>0)+Math.imul(district+5,0x9e3779b1);
  const scramble=v=>{v=Math.imul(v^(v>>>16),0x85ebca6b);v=Math.imul(v^(v>>>13),0xc2b2ae35);return (v^(v>>>16))>>>0};
  const reseed=n=>{state=scramble(key+n);seedB=scramble(state^0x5bd1e995)};
  const deal=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  const rect=(x0,y0,x1,y1,z,col,tag)=>quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],col,tag);
  // Build at model size, then enlarge about (x,y,z). Returns the vertex range.
  function scaled(k,x,y,z,fn){
    const first=vertices.length/10;fn();
    for(let i=first*10;i<vertices.length;i+=10){vertices[i]=x+(vertices[i]-x)*k;vertices[i+1]=y+(vertices[i+1]-y)*k;vertices[i+2]=z+(vertices[i+2]-z)*k}
    return {first,count:vertices.length/10-first}
  }

  // ---- water, apron and piers
  const PIERS=[[-96,-23,36.4,71],[26,96,36.4,62]];
  function sea(){
    for(let i=-8;i<8;i++)for(let j=0;j<5;j++)plane((i+.5)*20,39+j*20,SEA,20,20,0x456c79,6);
  }
  // Wall on the line a-b seen from its right: granite courses, piles, fenders and ladders.
  function quayFace(x0,y0,x1,y1){
    const l=Math.hypot(x1-x0,y1-y0);
    at((x0+x1)/2,(y0+y1)/2,Math.atan2(y1-y0,x1-x0),()=>{
      front(0,0,-1.1,l,2.46,0x827b6e,2);
      for(let r=0;r<3;r++){
        const n=Math.round(l/2.3),z=-.98+r*.44;
        for(let k=0;k<n;k++)front(-l/2+(k+.5+(r%2?.25:-.25))*l/n*.995,-.03,z,l/n-.09,.38,shade([0x9c9482,0x8c877b,0xa49a86][(k*7+r*3)%3],vary(.93,1.05)),2)
      }
      box(0,-.07,DECK-.11,l,.34,.24,0xb1aa9a,2);
      box(0,-.2,-.35,l,.16,.24,0x5f4b37,9);
      for(let x=-l/2+1.2,k=0;x<l/2;x+=2.6,k++){
        drum(x,-.33,-2.1,.17,2.55,0x5b4734,8,.16,9);drum(x,-.33,.45,.175,.05,0x8f877a,8);
        if(k%3===1)for(const z of [-.75,-.1])ring(x+1.3,-.34,z,.34,.13,0x24282a,10,5)
      }
      for(let x=-l/2+5;x<l/2;x+=15){for(const s of [-.2,.2])beam([x+s,-.36,-1.6],[x+s,-.36,DECK+.5],.05,0xc09a3e);for(let k=0;k<6;k++)beam([x-.2,-.36,-1.3+k*.28],[x+.2,-.36,-1.3+k*.28],.035,0xc09a3e)}
    })
  }
  const bollard=(x,y)=>{drum(x,y,DECK,.26,.12,0x4c4f4e,10);drum(x,y,DECK+.1,.17,.42,0x33393a,10,.15);drum(x,y,DECK+.5,.27,.12,0x3e4546,10)};
  function quays(){
    // Pavement strip that meets the street block at y=29, then the working quay.
    for(let x=-160;x<160;x+=20)rect(x,29,x+20,33.6,DECK,0xaaa598,2);
    for(let x=-46;x<=58;x+=2)rect(x-.018,29,x+.018,33.55,DECK+.005,0x7d786f,2);
    rect(-160,31.3,160,31.34,DECK+.005,0x7d786f,2);
    for(let x=-150;x<160;x+=20)box(x,33.75,DECK-.4,20,.3,.8,0xbab4a5,2);
    for(let x=-160;x<160;x+=20)rect(x,33.9,x+20,36.4,DECK,0x8f887b,2);
    for(let x=-58;x<74;x+=3.4)rect(x-.03,33.9,x+.03,36.4,DECK+.006,0x6a655c,2);
    for(const [a,b,c,d] of PIERS){
      for(let x=a;x<b-.1;x+=(b-a)/5)for(let y=c;y<d-.1;y+=(d-c)/3)rect(x,y,x+(b-a)/5,y+(d-c)/3,DECK,shade(0x928a7c,vary(.95,1.04)),2);
      for(let x=a+4;x<b;x+=4.2)rect(x-.03,c,x+.03,d,DECK+.006,0x6f695f,2);
      for(let y=c+4;y<d;y+=4.2)rect(a,y-.03,b,y+.03,DECK+.006,0x6f695f,2)
    }
    const [L,R]=PIERS;
    quayFace(L[1],L[2],L[1],L[3]);quayFace(L[1],L[3],L[0],L[3]);quayFace(R[0],R[3],R[0],R[2]);quayFace(R[1],R[3],R[0],R[3]);quayFace(R[0],36.4,L[1],36.4);
    quayFace(160,36.4,R[1],36.4);quayFace(L[0],36.4,-160,36.4);
    for(let y=40;y<70;y+=5.6)bollard(L[1]-.9,y);for(let y=40;y<61;y+=5.6)bollard(R[0]+.9,y);for(let x=-18;x<24;x+=6.6)bollard(x,35.7);
    // Safety rail along the open middle, kept light so the river shows through.
    for(let x=-21.5;x<25;x+=2.9){box(x,34.25,DECK+.52,.07,.07,1.04,0x48575a);if(x<22)for(const z of [.42,.74,1.06])beam([x,34.25,DECK+z-.04],[x+2.9,34.25,DECK+z-.04],.04,0x5a6a6c)}
    // Crane rails and sleepers.
    for(const [x0,x1,y] of [[-44,-24.6,42.9],[-44,-24.6,49.6],[27.4,44,41.0],[27.4,44,47.7]]){
      box((x0+x1)/2,y,DECK+.06,x1-x0,.12,.12,0x6d6963);rect(x0,y-.3,x1,y+.3,DECK+.01,0x5d5850,2)
    }
  }

  // ---- ships. Local +x is the bow; z0 is the keel.
  function hull(L,B,D,z0,bands,o={}){
    const half=t=>B/2*(t<.16?.62+.38*Math.pow(t/.16,.6):t<.62?1:Math.pow(Math.max(0,1-Math.pow((t-.62)/.38,2.1)),.85));
    const body=h=>h<.4?.62+.38*Math.pow(h/.4,.55):1,sheer=t=>.9*Math.pow(Math.max(0,t-.45)/.55,2)+.35*Math.pow(Math.max(0,.2-t)/.2,2);
    const P=(t,h,s,o=0)=>[L*(t-.5)+(t>.7?Math.pow((t-.7)/.3,3)*(h-.35)*L*.055:t<.1?-(1-t/.1)*Math.max(0,h-.45)*L*.04:0),s*(half(t)*(body(h)*(1-t*t*t)+t*t*t*(.25+.75*h))+o),z0+h*D+sheer(t)*h];
    const T=[0,.03,.08,.16,.28,.40,.52,.62,.70,.77,.83,.88,.92,.955,.98,1],H=[0,.06,.16,.28,.40,.46,.70,.93,1];
    for(const s of [-1,1])loft(H.map(h=>T.map(t=>P(t,h,s))),bands,{flip:-s});
    for(let k=0;k+1<H.length;k++)quad(P(0,H[k],1),P(0,H[k],-1),P(0,H[k+1],-1),P(0,H[k+1],1),bands[k]);
    for(let k=0;k+1<T.length;k++){const a=P(T[k],.93,-1),b=P(T[k+1],.93,-1),c=P(T[k+1],.93,1),d=P(T[k],.93,1);if(k+2<T.length)quad(a,b,c,d,o.deck||0x6a4f3d,o.deck?0:9);else face([a,b,d],o.deck||0x6a4f3d)}
    // Plating seams, rubbing strake and cap rail follow the shell.
    const strip=(h0,h1,t0,t1,s,c)=>{const q=[P(t0,h0,s,.02),P(t1,h0,s,.02),P(t1,h1,s,.02),P(t0,h1,s,.02)];face(s<0?q:q.reverse(),c)};
    for(const s of [-1,1]){
      for(let k=1;k<T.length-2;k++)for(let j=4;j+1<H.length;j++)strip(H[j],H[j+1],T[k],T[k]+.05/L*1.6,s,shade(bands[j],.72));
      for(const h of [.58,.82])for(let k=0;k<T.length-2;k++)strip(h,h+.008,T[k],T[k+1],s,shade(bands[6],.75));
      tube(T.map(t=>P(t,1,s)),.09,o.rail||0xc9bfa4,5)
    }
    return P
  }
  function scaffold(P,L,s,z,top){
    for(let k=0;k<=12;k++){
      const t=.08+k*.065,y=P(t,.7,s)[1]+s*.8,x=L*(t-.5),X=L*(t+.065-.5),Y=P(t+.065,.7,s)[1]+s*.8;
      for(const q of [0,1.1])beam([x,y+s*q,z],[x,y+s*q,top],.09,0x8b9492);
      if(k===12)continue;
      for(let j=1;j<=3;j++){
        const h=z+(top-z-1)*j/3;
        const a=[x,y,h],b=[X,Y,h],c=[X,Y+s*1.1,h],d=[x,y+s*1.1,h];face(s>0?[a,b,c,d]:[d,c,b,a],j%2?0xa0794f:0x8f6b45,9);
        beam([x,y+s*1.1,h-.06],[X,Y+s*1.1,h-.06],.12,0x8a6843,.12,9);beam([x,y+s*1.1,h+.95],[X,Y+s*1.1,h+.95],.05,0xcaa34c);
        if((k+j)%2)beam([x,y+s*1.1,h-(top-z-1)/3],[X,Y+s*1.1,h],.06,0x8b9492)
      }
    }
  }
  function buildingShip(x,y,a){
    at(x,y,a,()=>{
      const L=46,D=8.2,z0=DECK+1.15,grey=0x77868a,red=0x8c4433,primer=0xa4593f;
      const P=hull(L,10,D,z0,[red,red,red,red,0x3b4143,primer,grey,grey],{deck:0x7e6a58,rail:0x9fa6a2});
      for(let k=0;k<13;k++){box(-L/2+3+k*3.2,0,DECK+.55,.9,2.4,1.1,k%2?0x7b5f43:0x8a6b4a,9);for(const s of [-1,1])if(k<11)beam([-L/2+3+k*3.2,s*5.6,DECK],[-L/2+3+k*3.2,s*4.3,z0+1.9],.26,0x80633f,.26,9)}
      for(const s of [-1,1]){
        // Plates still in primer, with two open frames amidships.
        for(const [t,h,c] of [[.30,.7,primer],[.44,.46,primer],[.54,.7,0x8f5a44],[.66,.46,0x9b9c92],[.20,.46,0x9b9c92]])
          face([P(t,h,s,.035),P(t+.075,h,s,.035),P(t+.075,h+.22,s,.035),P(t,h+.22,s,.035)][s<0?'slice':'reverse'](),c);
        for(let j=0;j<6;j++)face([P(.905,.40+j*.075,s,.06),P(.913,.40+j*.075,s,.06),P(.913,.43+j*.075,s,.06),P(.905,.43+j*.075,s,.06)][s<0?'slice':'reverse'](),0xe2dcc8)
      }
      scaffold(P,L,-1,DECK,z0+D+.6);scaffold(P,L,1,DECK,z0+D+.6);
      // Half-built deckhouse: plated aft, bare frames forward.
      const d=z0+D*.93;
      house(-13,0,d,9,7,2.7,0xa9aca0,5);house(-14,0,d+2.7,6.4,6,2.5,0xa4593f,4);
      for(let k=0;k<=5;k++)for(const s of [-1,1]){const X=-8+k*2.1;beam([X,s*3.2,d],[X,s*3.2,d+3],.16,primer);if(k<5)beam([X,s*3.2,d+3],[X+2.1,s*3.2,d+3],.14,primer);if(s>0)beam([X,-3.2,d+3],[X,3.2,d+3],.14,primer)}
      cylinder([-.9,-.5,z0+1.2],[-.9,.5,z0+1.2],.01,steel,3);
      // Propeller and rudder at the stern.
      box(-L/2-.5,0,z0+1.9,1.5,.2,3.4,0x6f3a2d);cylinder([-L/2-.1,0,z0+1.4],[-L/2+1.6,0,z0+1.4],.28,0xb08a46,10);
      for(let k=0;k<4;k++){const q=k*pi/2+.5;beam([-L/2+.2,.2*cos(q),z0+1.4+.2*sin(q)],[-L/2+.05,1.15*cos(q),z0+1.4+1.15*sin(q)],.12,0xc29a50,.62)}
    })
  }
  // Deckhouse tier with real window frames on all four sides.
  function house(x,y,z,w,d,h,c,n,tag=0){
    box(x,y,z+h/2,w,d,h,c,tag,.12);box(x,y,z+h+.05,w+.5,d+.5,.1,shade(c,1.12));
    for(let k=0;k<4;k++)at(x,y,k*pi/2,()=>{
      const l=k%2?d:w,o=k%2?w:d,m=k%2?Math.max(2,Math.round(n*d/w)):n;
      for(let i=0;i<m;i++){const X=(i+.5-m/2)*l/m;front(X,-o/2-.02,z+h*.60,Math.min(.95,l/m*.72),.86,0x3b4244);front(X,-o/2-.035,z+h*.60,Math.min(.80,l/m*.6),.70,pick3([0x4a626b,0x3f565f,0xc9a566]),4)}
      front(0,-o/2-.015,z+.18,l,.2,shade(c,.7))
    })
  }
  function freighter(x,y,a,c){
    at(x,y,a,()=>{
      const L=48,D=7.6,z0=-4.35,P=hull(L,9.2,D,z0,[0x7d3a2b,0x7d3a2b,0x7d3a2b,0x7d3a2b,0xd8d2c0,c,c,shade(c,1.12)]),d=z0+D*.93;
      for(const s of [-1,1]){
        for(let k=0;k<13;k++){const q=P(.12+k*.058,.82,s,.03);cylinder([q[0],q[1]-s*.05,q[2]+.1],[q[0],q[1]+s*.02,q[2]+.1],.17,0xcdb777,8)}
        const q=P(.93,.78,s,.1);beam(q,[q[0]-.15,q[1],q[2]-1],.14,steel);beam([q[0]-.6,q[1],q[2]-.8],[q[0]+.35,q[1],q[2]-1],.15,steel)
      }
      house(-16.5,0,d,9,7.4,2.6,0xdfd8c6,7);house(-17,0,d+2.7,7,6.6,2.4,0xdfd8c6,6);house(-16.2,0,d+5.2,4.2,6,2.3,0xe6e0d0,4);
      box(-16.2,0,d+7.75,4.6,9.6,.12,0xb98a4c);
      const fz=d+5.1;drum(-19.3,0,fz,1.05,3.6,c,16,.92);drum(-19.3,0,fz+1.5,1.03,.9,0xe1d8bd,16,1.0);drum(-19.3,0,fz+3.5,1.02,.35,0x22282a,16);
      beam([-16,0,d+7.8],[-16.3,0,d+12.6],.16,0xd7c79f);beam([-16.2,-1.6,d+10.6],[-16.2,1.6,d+10.6],.1,0xd7c79f);box(-15.9,0,d+9.2,.3,2,.18,0xeeeae0);
      for(const s of [-1,1]){at(-14,s*3.6,0,()=>{tube([[-2,0,d+3.4],[-1.4,s*.35,d+3.05],[0,s*.5,d+2.95],[1.4,s*.35,d+3.05],[2,0,d+3.4]].map(p=>[p[0]-2.8,p[1]+s*.4,p[2]+.5]),[.06,.42,.52,.42,.06],0xcf6f35,8);for(const q of [-4.2,-1.4])beam([q,0,d+2.7],[q,s*.95,d+5],.1,0xe6e0d0)})}
      // Hatches, derrick posts, booms and rigging.
      for(const [X,w] of [[-5.5,8],[6,8.4]]){
        box(X,0,d+.55,w,5.2,1.1,0x55625f);for(let k=0;k<7;k++)box(X-w/2+(k+.5)*w/7,0,d+1.16,w/7-.12,5.4,.14,k%2?0x7a6e58:0x877a62,9);
      }
      for(const X of [.2,12.2]){
        for(const s of [-1,1])drum(X,s*1.7,d,.22,9.4,0xd3b06a,10,.14);
        beam([X,-1.7,d+8.3],[X,1.7,d+8.3],.2,0xd3b06a);box(X,0,d+.8,1.4,2.2,1.6,0x6a7774);
        for(const s of [-1,1])for(const q of X<5?[-1,1]:[-1]){const e=[X+q*8,s*1.2,d+7];beam([X,s*1.7,d+1.8],e,.15,0xd3b06a);beam([X,s*1.7,d+9],e,.035,charcoal);beam(e,[e[0],e[1],d+3],.03,charcoal)}
      }
      beam([12.2,0,d+9],P(1,1,1).map((v,i)=>i===1?0:v),.04,charcoal);
      for(const s of [-1,1])for(let k=0;k<9;k++){const p=P(.28+k*.065,1,s),q=P(.345+k*.065,1,s);beam(p,[p[0],p[1],p[2]+.8],.05,0xe0dac9);for(const h of [.4,.8])beam([p[0],p[1],p[2]+h],[q[0],q[1],q[2]+h],.035,0xe0dac9)}
      const b=P(.94,.93,1);box(b[0]-.8,0,b[2]+.35,1.5,1.7,.6,0x4b5b59);cylinder([b[0]-.8,-1,b[2]+.75],[b[0]-.8,1,b[2]+.75],.3,0x7d8a86,10)
    })
  }
  function barge(x,y,a,c){
    at(x,y,a,()=>{
      prism([-8,-2.9,-1.9],[8,-2.9,-1.9],[8,2.9,-1.9],[-8,2.9,-1.9],[-9,-3.1,-.1],[9,-3.1,-.1],[9,3.1,-.1],[-9,3.1,-.1],c,0);
      for(let k=0;k<11;k++)box(-8.2+k*1.64,-3.08,-.75,.1,.12,1.1,shade(c,.7));
      box(0,0,-.02,18,6.2,.12,0x7a6a52,9);
      for(const s of [-1,1]){box(0,s*3,.2,17.4,.16,.36,0x8c7350,9);for(const X of [-7.5,7.5]){drum(X,s*2.4,.04,.14,.55,0x303839,8);drum(X,s*2.4,.55,.2,.07,0x303839,8)}}
      for(let k=0;k<3;k++)for(let j=0;j<5-k;j++)cylinder([-6.4,-1.9+j*.88+k*.44,.42+k*.76],[3.2,-1.9+j*.88+k*.44,.42+k*.76],.43,k%2?0x8f7458:0x9c8060,10,.43,9);
      box(6,0,1.05,2.2,3,2.1,0x9a5a40,5);box(6,0,2.15,2.5,3.3,.12,0x5f6a66);at(6,0,0,()=>front(0,-1.53,1.3,.9,.7,0x46585d,4))
    })
  }

  // ---- giant cantilever crane, the shipyard's landmark
  function hammerhead(x,y,turn,c){
    at(x,y,0,()=>{
      const H=25,n=6,dark=shade(c,.62),w=z=>4.1-1.5*z/H,X=[[-1,-1],[1,-1],[1,1],[-1,1]];
      const p=(k,z)=>[X[k][0]*w(z),X[k][1]*w(z),DECK+z];
      for(let k=0;k<4;k++){
        const q=(k+1)%4;box(X[k][0]*4.1,X[k][1]*4.1,DECK+.5,1.7,1.7,1,0x9d9686,2);
        beam(p(k,.9),p(k,H),.42,c);
        for(let j=0;j<n;j++){const a=.9+j*(H-.9)/n,b=.9+(j+1)*(H-.9)/n;beam(p(k,a),p(q,b),.17,c);beam(p(q,a),p(k,b),.17,c);beam(p(k,b),p(q,b),.24,c)}
      }
      for(let j=0;j<30;j++)box(w(j*.82)+.45,0,DECK+1+j*.82,.5,.9,.05,0x9aa19c);
      for(const s of [-.45,.45])beam([4.4,s,DECK+.6],[w(H)+.45,s,DECK+H],.07,0xc9a24a);
      box(0,0,DECK+H+.25,6.6,6.6,.5,dark);for(let k=0;k<4;k++)at(0,0,k*pi/2,()=>beam([-3.3,-3.3,DECK+H+1.5],[3.3,-3.3,DECK+H+1.5],.07,0xcaa34c));
      drum(0,0,DECK+H+.5,2.3,.8,0x4d5654,20);
      const first=vertices.length/10;
      at(0,0,turn,()=>{
        const z=DECK+H+1.4,A=-13,B=27,m=16,h=t=>t<0?3.2+1.4*(1-Math.min(1,-t/13)):3.2+1.4*(1-t/27);
        for(const s of [-1.5,1.5]){
          beam([A,s,z],[B,s,z],.38,c);
          for(let k=0;k<m;k++){
            const a=A+(B-A)*k/m,b=A+(B-A)*(k+1)/m,u=k<9?h(a):h(a)*(1-(k-9)/12),v=k+1<9?h(b):h(b)*(1-Math.max(0,k-8)/12);
            beam([a,s,z+u],[b,s,z+v],.28,c);beam([a,s,z],[a,s,z+u],.17,c);beam(k%2?[a,s,z+u]:[a,s,z],k%2?[b,s,z]:[b,s,z+v],.15,c);
            if(s>0){beam([a,-s,z+u],[a,s,z+u],.13,c);beam([a,-s,z],[b,s,z],.11,c)}
            if(s<0&&k%2===0)box((a+b)/2,s-.65,z,b-a+2.4,.8,.05,0x8f9690)
          }
        }
        for(const s of [-2.3,2.3])beam([A,s,z+1.05],[B,s,z+1.05],.05,0xcaa34c);
        box(A+3.4,0,z+2.1,6.2,4.3,3.4,c,5);box(A+3.4,0,z+3.9,6.7,4.8,.22,dark);box(A+.8,0,z-1.3,2.6,3.6,2.4,0x77756c,2);
        for(const q of [0,pi])at(A+3.4,0,q,()=>{for(let k=0;k<4;k++)front(-2.1+k*1.4,-2.18,z+2.4,.95,1,0x46585d,4);lettering(district===1?'IRON WORKS':'DRY DOCK 6',0,-2.23,z+.95,.085,0xe8dfc6)});
        box(4.2,-2.2,z-1.2,2,1.7,2,shade(c,1.1));front(4.2,-3.07,z-1,1.7,1.1,0x4a626b,4);at(5.2,-2.2,pi/2,()=>front(0,-.02,z-1,1.4,1.1,0x4a626b,4));
        for(const tX of [17.5]){
          box(tX,0,z-.1,2.6,3.6,.6,dark);for(const s of [-.4,.4])for(const q of [-.5,.5])beam([tX+s,q,z-.3],[tX+s,q,13.6],.05,charcoal);
          box(tX,0,13.2,1.3,1.5,.9,0xd2a342);tube([[tX,0,12.8],[tX,0,12.3],[tX+.45,0,11.85],[tX+.75,0,12.3]],.13,charcoal,6)
        }
        beam([0,0,z+4.6],[0,0,z+8],.16,c);box(0,0,z+8.1,.35,.35,.3,0xc9493a)
      });
      ANIMATED.push({name:'hammerhead jib',first,count:vertices.length/10-first,pivot:[tx,ty,DECK+H+1]})
    })
  }

  // ---- suspension bridge across the whole view
  function bridge(){
    const c=0x647a80,light=0x8b9da0,Z=13.2,TX=[-56,62],W=3.3;
    const cable=x=>{const mid=3,hs=59,top=41.5,low=17.2;if(x>=TX[0]&&x<=TX[1])return low+(top-low)*Math.pow((x-mid)/hs,2);const e=x<TX[0]?(x+160)/(TX[0]+160):(160-x)/(160-TX[1]);return Z+2+(top-Z-2)*(.82*e+.18*e*e)};
    at(0,101,0,()=>{
      box(0,0,Z-.1,320,8,.36,0x6e7270,2);box(0,-4.05,Z+.1,320,.14,.5,light);
      const n=64,step=5;
      for(let k=0;k<n;k++){
        const x=-160+k*step;
        for(const s of [-W,W]){
          beam([x,s,Z+2.5],[x+step,s,Z+2.5],.26,c);beam([x,s,Z-.5],[x+step,s,Z-.5],.3,c);
          beam([x,s,Z-.5],[x,s,Z+2.5],.15,c);if(s<0)beam(k%2?[x,s,Z+2.5]:[x,s,Z-.5],k%2?[x+step,s,Z-.5]:[x+step,s,Z+2.5],.15,c);
          if(cable(x)>Z+3.2)beam([x,s,Z+2.5],[x,s,cable(x)],.06,light)
        }
        if(k%4===1){beam([x,-W-.4,Z+.2],[x,-W-.4,Z+4.4],.08,light);box(x,-W-.1,Z+4.5,.2,.7,.14,0xf0dfae)}
      }
      for(const s of [-W,W])tube(Array.from({length:81},(_,k)=>[-160+k*4,s,cable(-160+k*4)]),.24,light,5);
      for(const q of [-1,1]){
        const x=q*152;box(x,0,6,15,15,16,0x948b79,2);box(x,0,14.2,16,16,.9,0xb0a68f,2);box(x,0,-.4,16,16,2.6,0xa79d88,2);
        for(let k=0;k<7;k++)front(x,-7.52,1.6+k*1.75,15,.09,0x6c6559,2);
        for(const u of [-4.4,0,4.4]){front(x+u,-7.55,5.4,2.5,7,0x544e45,2);front(x+u,-7.58,5.2,1.9,6,0x3b4649,4);front(x+u,-7.6,9.1,2.9,.35,0xbdb39c,2)}
        for(const u of [-q*pi/2])at(x-q*7.5,0,u,()=>{for(let k=0;k<7;k++)front(0,-.03,1.6+k*1.75,15,.09,0x6c6559,2);for(const p of [-4,4]){front(p,-.05,5.4,2.5,7,0x544e45,2);front(p,-.08,5.2,1.9,6,0x3b4649,4)}})
      }
      for(const x of TX){
        // Granite footing, then a riveted steel portal tower.
        box(x,0,-.6,11,14,3.4,0x9a917f,2);box(x,0,1.4,9.6,12.6,.8,0xb0a68f,2);for(let k=0;k<5;k++)front(x,-7.02,-.9+k*.5,11,.06,0x6f695d,2);
        for(const sy of [-1,1]){
          const leg=(z,a,b)=>[x+a*(1.75-.6*z/42),sy*W+b*.75,z];
          for(const a of [-1,1])for(const b of [-1,1])beam(leg(1.8,a,b),leg(42,a,b),.42,c);
          for(let j=0;j<12;j++){
            const p=1.8+j*3.35,q=p+3.35;for(const b of sy<0?[-1]:[1]){beam(leg(p,-1,b),leg(q,1,b),.15,c);beam(leg(p,1,b),leg(q,-1,b),.15,c);beam(leg(q,-1,b),leg(q,1,b),.18,c)}
          }
          box(x,sy*W,42.2,3.4,2.5,.6,light);drum(x,sy*W,42.5,.75,1.3,light,12,.5);drum(x,sy*W,43.8,.18,1.9,light,8,.04)
        }
        for(const [z,h] of [[10.4,1.1],[26,1.2],[33.5,1],[40.6,1.5]]){box(x,0,z,2.4,2*W-1,h,c)}
        for(const a of [-1.2,1.2]){beam([x+a,-W,27],[x+a,W,33],.16,c);beam([x+a,W,27],[x+a,-W,33],.16,c)}
      }
    })
  }

  // ---- Manhattan. Every wall carries window geometry; tag 14 walls, 15 glass.
  const GLASS=[0x41525c,0x4b5f69,0x384850,0x566b74,0x46565d],LIT=[0xe0b874,0xd9c79a];
  const pane=()=>rand()<.11?pick(LIT):pick(GLASS);
  function windows(l,o,z,h,col,kind,cheap){                        // wall on local y=-o, width l
    const rows=Math.max(2,Math.round(h/3.5)),rh=h/rows;
    if(kind===1||cheap){
      for(let r=0;r<rows;r++)front(0,-o-.06,z+(r+.54)*rh,l*.93,rh*.56,pick(GLASS),15);
      const n=Math.max(3,Math.round(l/(kind===1?1.9:2.3)));for(let k=1;k<n;k++)front(-l*.465+l*.93*k/n,-o-.12,z+h/2,kind===1?.16:.75,h,kind===1?shade(col,1.18):col,14);
      return
    }
    const n=Math.max(3,Math.round(l/2.05)),cw=l*.94/n;
    for(let r=0;r<rows;r++)for(let k=0;k<n;k++)front((k+.5-n/2)*cw,-o-.06,z+(r+.54)*rh,cw*.56,rh*.56,pane(),15);
    if(kind===2)for(let k=0;k<=n;k+=2)front((k-n/2)*cw,-o-.16,z+h/2,.42,h,shade(col,1.10),14);
    for(const q of [.2,h-.35])front(0,-o-.14,z+q,l,.42,shade(col,1.16),14)
  }
  function tier(x,y,z,w,d,h,col,kind,from=0,tag=14){
    box(x,y,z+h/2,w,d,h,col,tag,.1);
    const cut=Math.max(0,Math.min(h-4,from-z));
    const face=(l,o,cheap)=>{if(cut>3){windows(l,o,z,cut,col,kind,true);windows(l,o,z+cut,h-cut,col,kind,cheap)}else windows(l,o,z,h,col,kind,cheap)};
    at(x,y,0,()=>face(w,d/2,false));
    for(const s of [-1,1])at(x,y,s*pi/2,()=>face(d,w/2,s*(x-5)>0));
    at(x,y,pi,()=>windows(w,d/2,z,h,col,1,true));
    box(x,y,z+h+.12,w+.5,d+.5,.36,shade(col,1.14),tag)
  }
  function waterTank(x,y,z,r=1.25){
    for(const a of [-1,1])for(const b of [-1,1])beam([x+a*r*.7,y+b*r*.7,z],[x+a*r*.6,y+b*r*.6,z+2],.14,0x4b4a45);
    drum(x,y,z+2,r,2.6,0x7c5a3f,10,r,9);drum(x,y,z+4.6,r*1.1,1,0x5c4a3c,10,.08,9)
  }
  function tower(x,y,w,d,h,style,col,from=0){
    if(style===0){                                                // prewar block with tanks
      tier(x,y,0,w,d,h,col,0,from);const t=h+.3;box(x+w*.2,y,t+1.1,w*.32,d*.4,2.2,shade(col,.85),14);front(x+w*.2,y-d*.2-.05,t+1.2,w*.22,1,0x4b5a60,15);waterTank(x-w*.22,y,t)
    }else if(style===1){                                          // curtain wall
      tier(x,y,0,w,d,h,col,1,from);const t=h+.3;box(x,y,t+1.3,w*.7,d*.6,2.6,shade(col,.8),14);for(let k=0;k<5;k++)front(x,y-d*.3-.06,t+.4+k*.45,w*.66,.16,shade(col,.5),5);
      beam([x+w*.2,y,t+2.6],[x+w*.2,y,t+9],.2,0x8b9290)
    }else if(style===2){                                          // stepped deco tower and mast
      const a=h*.55,b=h*.25,c=h*.12,e=h*.08;tier(x,y,0,w,d,a,col,2,from);tier(x,y,a+.3,w*.76,d*.78,b,col,2,from);tier(x,y,a+b+.6,w*.54,d*.56,c,shade(col,1.04),2);tier(x,y,a+b+c+.9,w*.34,d*.36,Math.max(4,e),shade(col,1.08),2);
      const t=a+b+c+Math.max(4,e)+1.2;drum(x,y,t,w*.14,2.6,shade(col,1.1),8,w*.05,14);drum(x,y,t+2.6,.28,h*.14,0xa9b1ae,6,.05)
    }else if(style===3){                                          // masonry shaft under a copper pyramid
      tier(x,y,0,w,d,h*.82,col,2,from);tier(x,y,h*.82+.3,w*.8,d*.8,h*.1,col,0);const t=h*.92+.7,R=w*.41,S=d*.41,q=h*.17;
      const P=[[x-R,y-S,t],[x+R,y-S,t],[x+R,y+S,t],[x-R,y+S,t]],T=[[x-.5,y-.5,t+q],[x+.5,y-.5,t+q],[x+.5,y+.5,t+q],[x-.5,y+.5,t+q]];
      for(let k=0;k<4;k++){const j=(k+1)%4;quad(P[k],P[j],T[j],T[k],0x6f9c8c,5);for(const u of [0,.25,.5,.75])beam(mixp(P[k],P[j],u),mixp(T[k],T[j],u),.14,0x86b09e)}
      for(const s of [-1,1])box(x+s*R*.5,y-S*.80,t+q*.18,1.1,1.1,1.8,col,14);
      drum(x,y,t+q,.5,1.6,0xd2b15f,8);drum(x,y,t+q+1.6,.45,2.2,0x7da795,8,.03)
    }else{                                                        // slab with a sloping crown
      tier(x,y,0,w,d,h,col,1,from);const t=h+.3,k=h*.12;
      quad([x-w/2,y-d/2,t],[x+w/2,y-d/2,t],[x+w/2,y+d/2,t+k],[x-w/2,y+d/2,t+k],0x5d7680,15);quad([x+w/2,y+d/2,t],[x-w/2,y+d/2,t],[x-w/2,y+d/2,t+k],[x+w/2,y+d/2,t+k],col,14);
      face([[x-w/2,y+d/2,t],[x-w/2,y-d/2,t],[x-w/2,y+d/2,t+k]],col,14);face([[x+w/2,y-d/2,t],[x+w/2,y+d/2,t],[x+w/2,y+d/2,t+k]],col,14);
      for(let j=1;j<6;j++)beam([x-w/2+w*j/6,y-d/2,t+.06],[x-w/2+w*j/6,y+d/2,t+k+.06],.16,shade(col,1.2))
    }
  }
  const mixp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
  function manhattan(){
    box(0,160,-1,320,74,2.4,0x858279,2);box(0,122.8,.9,320,1,1.4,0xa39d8e,2);
    for(let x=-150;x<155;x+=7.5)box(x,122.6,-.4,.7,.8,2.2,0x6c5b48,9);
    const warm=[0xa8937a,0x9d8570,0xb5a488,0x8f7564,0xa79b88,0xb39a7c],cool=[0x74868d,0x83939a,0x68797f,0x8d9a9c],brick=[0x8f5440,0x9b6248,0x7f4a3a,0xa26c50];
    // Waterfront: finger piers, brick warehouses, gables and tanks.
    let u=-150;
    while(u<148){
      const w=mix(8,14);if(u+w>158)break;const h=mix(6,12.5),c=pick(brick),x=u+w/2;tier(x,130,1.2,w,9,h,c,0,0,3);const t=h+1.5;
      if(rand()<.4){const R=w/2,q=2.6;quad([x-R,125.4,t],[x+R,125.4,t],[x+R,130,t+q],[x-R,130,t+q],0x5c6463,5);quad([x+R,134.6,t],[x-R,134.6,t],[x-R,130,t+q],[x+R,130,t+q],0x5c6463,5);for(const s of [-1,1])face([[x+s*R,130-4.6*s,t],[x+s*R,130+4.6*s,t],[x+s*R,130,t+q]],c,3)}
      else if(rand()<.6)waterTank(x+w*.15,130,t,1.05);else box(x-w*.2,130,t+.8,2,2.4,1.6,shade(c,.8),3);
      u+=w+mix(.5,2.4)
    }
    for(const x of [-112,-84,-28,4,34,92,124]){box(x,116.5,-.3,7,12,.8,0x75624b,9);for(let k=0;k<4;k++)for(const s of [-3,3])drum(x+s,111.5+k*3.2,-2,.25,2,0x5b4734,6,.25,9);tier(x,117.5,.1,6,8,4.6,pick([0x6f8f8b,0x9a6a4b,0x84948f]),0,0,5);quad([x-3.3,113.2,5],[x+3.3,113.2,5],[x+3.3,117.5,6.8],[x-3.3,117.5,6.8],0x59625f,5);quad([x+3.3,121.8,5],[x-3.3,121.8,5],[x-3.3,117.5,6.8],[x+3.3,117.5,6.8],0x59625f,5)}
    // Two tall clusters with a low saddle, so the middle of the view stays light.
    const crest=x=>17+40*Math.exp(-Math.pow((x+60)/30,2))+46*Math.exp(-Math.pow((x-68)/27,2));
    for(const [y,f,from] of [[145,.62,9],[161,.92,16],[177,1.16,26]]){
      let u=-152+mix(0,5);
      while(u<146){
        const w=mix(9,15.5);if(u+w>158)break;const x=u+w/2,h=Math.max(15,crest(x)*f*mix(.72,1.18)),style=h<27?pick([0,0,1,0]):h<42?pick([0,1,2,4,3]):pick([2,1,4,2,3]);
        tower(x,y+mix(-1.5,1.5),w,mix(9,12),h,style,pick(style===1||style===4?cool:warm),from);
        u+=w+mix(1.2,4)
      }
    }
  }

  // Phase 8 pieces are modelled on z=0; raise them to the deck.
  const raised=fn=>{const b=vertices.length;fn();for(let i=b;i<vertices.length;i+=10)vertices[i+2]+=DECK};

  // ---- composition
  reseed(1);sea();quays();
  const tint=pick([0xc78a3a,0xc26a38,0x5f8798]),other=pick([0x5f8798,0x7f9a86,0xb5583c]);
  const slew=(x,y,k,turn,luff,c,name)=>{jib=0;const r=scaled(k,x,y,DECK,()=>{const b=vertices.length/10;quayCrane(x,y,turn,luff,c);for(let i=b*10;i<vertices.length;i+=10)vertices[i+2]+=DECK});ANIMATED.push({name,first:jib,count:r.first+r.count-jib,pivot:[x,y,DECK]})};
  const tug0=scaled(1.45,9,50,SEA,()=>tug(9,50,2.86));
  ANIMATED.unshift({name:'tug',...tug0,pivot:[9,50,SEA]});
  // Foam at the bow and a widening wake astern. Tug heading is 2.86 rad.
  at(9,50,2.86,()=>{
    for(const s of [-1,1])for(let k=0;k<9;k++){
      const x=7.6-k*3.4,X=x-3.4,y=s*(1.1+k*.62),Y=s*(1.1+(k+1)*.62),w=.42-.025*k,c=[0x9dbabf,0x86a8b0,0x7098a3,0x608995,0x547e8c][Math.min(4,k>>1)];
      face(s>0?[[x,y,SEA+.05],[x,y+w,SEA+.05],[X,Y+w,SEA+.05],[X,Y,SEA+.05]]:[[x,y,SEA+.05],[X,Y,SEA+.05],[X,Y-w,SEA+.05],[x,y-w,SEA+.05]],c,6)
    }
    // Churned water: one broken-edged ribbon that settles into the river colour.
    let a=.9,b=.9;
    for(let k=0;k<16;k++){
      const x=-8.4-k*1.3,c=1.0+k*.075+mix(-.16,.16),d=1.0+k*.075+mix(-.16,.16),f=k/16,tone=(p,q)=>Math.round(p+(q-p)*Math.sqrt(f));
      quad([x-1.3,-c,SEA+.06],[x,-a,SEA+.06],[x,b,SEA+.06],[x-1.3,d,SEA+.06],tone(0x93,0x4b)<<16|tone(0xb2,0x74)<<8|tone(0xb8,0x81),6);a=c;b=d;
      if(k<5)for(const s of [-1,1]){const y=s*mix(.2,.8);quad([x-mix(.7,1.2),y-.12,SEA+.09],[x,y-.10,SEA+.09],[x,y+.10,SEA+.09],[x-1.0,y+.14,SEA+.09],0xa3bfc3,6)}
    }
  });
  barge(-18.5,47,pi/2+.02,0x6a4a3b);barge(-17.2,88,.12,0x56646a);
  slew(-31,46.2,1.95,mix(-.5,-.1),mix(.72,.95),tint,'west crane jib');
  slew(33.5,44.3,1.85,mix(-.1,.45),mix(.72,.95),other,'east crane jib');
  hammerhead(-35.5,64,pi+mix(-.12,.12),0x7d8f86);
  buildingShip(-67.5,60.5,0);
  freighter(43,67.6,pi,pick([0x2f4d58,0x3c5a4c,0x56323a]));
  bridge();
  reseed(2);
  // Yard buildings face the block from the piers.
  const names=deal([['FOUNDRY 4','IRON WORKS','CASTING 2'],['DRY DOCK 3','PLATE SHOP','RIGGING'],['CUSTOMS','WHARF 9','ROPE WORKS']][district]);
  raised(()=>{
  shed(-54,38.2,0,{w:20,d:11,h:7.4,cols:4,skinColor:pick([0x7593a2,0x66879a,0x7f9a94]),roof:'saw',bay:2,phase:0,person:1,sign:names[0],door:0xb39a68,canopy:true,duct:1});
  mill(58.5,40.6,0,{w:22,d:12,floors:3,cols:7,story:3.4,brick:pick([0x9d5d46,0x8a4f3e,0xa4604a]),skin:3,roof:pick(['step','saw','monitor']),bay:3,phase:1,sign:names[1],frame:0x3f4f49,glass:.66,door:0x536768,canopy:true,escape:true,tank:false});
  mill(-80,38.4,0,{w:20,d:12,floors:3,cols:6,story:3.4,brick:pick([0x98553f,0x8f4e39]),skin:3,roof:'flat',bay:3,phase:0,sign:names[2],frame:0x373c3b,glass:.64,door:0x7b4a38,canopy:false,escape:false,tank:true});
  shed(84,40.6,0,{w:19,d:12,h:7,cols:4,skinColor:pick([0x809ba6,0x8e8a72]),roof:'gable',bay:2,phase:1,person:0,sign:'',door:0x8e4f3b,canopy:false,duct:-1});
  stack(-95.5,44,1.6,23,0);stack(74,57,1.35,19,0);
  });
  const steelBox=[0x476566,0x9b573e,0x586f74,0x975d3b,0x4d7088,0xb08a4c];
  for(const [x,y,n] of [[43.4,52.6,3],[43.4,55.6,2],[36.6,54.2,2],[-37,40,1],[-39.5,55.8,1]])for(let k=0;k<n;k++)cargo(x+mix(-.1,.1),y,mix(-.02,.02),DECK+k*2.625,pick(steelBox));
  raised(()=>{
  propeller(-28.2,38.6,.2);
  for(const [x,y] of [[-27,55],[-27,58.5],[29.4,54]])reel(x,y,mix(-.2,.2),.8,0x8c6a45);
  for(const [x,y] of [[-31,38.2],[30,38]])plates(x,y,0);
  });
  // Mooring dolphins in the open water.
  for(const [x,y] of [[-9,73],[21,76],[-12,39.6]])for(let k=0;k<5;k++){const q=tau*k/5;beam([x+.75*cos(q),y+.75*sin(q),-2.4],[x+.28*cos(q),y+.28*sin(q),1.5],.34,0x5b4734,.34,9);if(!k)drum(x,y,.75,.62,.22,0x3a4040,12)}
  reseed(3);manhattan();
  return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices),animated:ANIMATED}
}
