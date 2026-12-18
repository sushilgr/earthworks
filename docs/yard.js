import {buildHarbor} from "./harbor.js";
// Front Street waterfront and breakaway pavement furniture. Z up, metres, crane world coordinates.
// All meshes share the indexed 40-byte layout. Slot 9 is a surface tag:
// 0 paint, 1 asphalt and paving, 2 stone and concrete, 3 brick, 4 glass, 5 ribbed
// metal, 7 leaves and grass, 8 road paint, 9 wood and bark. Leaves are two-sided
// triangles whose normals follow the crown: draw them without culling or flipping.
//
// buildYard({seed,district}): 0 tenements, 1 cast-iron lofts, 2 brownstones. The seed
// varies every building, shop, fixture and tree. Streets and the work zone never move.
// The central work pad carries portable barricades. All names are invented.
// The layout and renderer consume the same indexed building spans. Keep the active
// seed and one design preview. Picking a target never rebuilds the district.
const registry=new Map();
export function buildYard({seed=1729,district=0,city=false,fleet=0}={}){
 const key=[seed,district,city,fleet].join('/');
 if(!registry.has(key)){
  if(registry.size>1)registry.delete(registry.keys().next().value);
  registry.set(key,generate(seed,district,city,fleet));
 }
 return registry.get(key)
}
function generate(seed,district,city,fleet){
  const parcels=[];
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
    4:'02060a121f0202',5:'1f101e0101110e',7:'1f010204080808',9:'0e11110f01020c',
    J:'0702020202120c',Q:'0e11111115120d',V:'11111111110a04',X:'11110a040a1111',Z:'1f01020408101f'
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

  function tank(x,y,z,r){
    at(x,y,0,()=>{
      const q=r*.61;
      for(let a of [-q,q])for(let b of [-q,q]){
        beam([a*1.15,b*1.15,z],[a,b,z+1.75],.125,charcoal);
        beam([a*1.14,b*1.14,z+.12],[-a,b,z+1.63],.045,charcoal);
        beam([a*1.14,b*1.14,z+.12],[a,-b,z+1.63],.045,charcoal)
      }
      drum(0,0,z+1.65,r+.12,.14,charcoal,14);
      const f=z+1.79,h=r*1.97;
      for(let i=0;i<20;i++){
        const p=tau*i/20,q=tau*(i+1)/20;
        quad([r*cos(p),r*sin(p),f],[r*cos(q),r*sin(q),f],
             [r*cos(q),r*sin(q),f+h],[r*cos(p),r*sin(p),f+h],shade(0x87674c,mix(.83,1.13)),0,.19);
      }
      for(let k of [.05,.24,.48,.76])drum(0,0,f+h*k,r+.021,.045,charcoal,20,r+.021,0,false);
      drum(0,0,f+h,r+.15,.07,steel,20);
      drum(0,0,f+h+.07,r+.13,r*.58,0x53676a,20,.09);
      drum(0,0,f+h+.05+r*.58,.085,.2,charcoal,8);
      for(let a of [-.19,.19])box(a,-r-.115,f+h/2-.52,.035,.04,h+1.95,steel);
      for(let k=-4;k<=Math.floor(h/.29)+1;k++)box(0,-r-.12,f+k*.29,.40,.033,.027,steel)
    })
  }
  // Set-back towers and slabs for the middle distance and beyond.
  function skyline(x,y,z,w,d,h,col,style,detail){
    box(x,y,z+h/2,w,d,h,col,14,.16);
    const top=z+h;
    if(style===1||style===4){
      const step=Math.min(4.5,h*.15);
      for(let k=0;k<3;k++){
        box(x,y,top+step*(k+.5),w*(.82-.19*k),d*(.8-.16*k),step,shade(col,1.04-.05*k),14,.2)
      }
      if(style===4){
        drum(x,y,top+3*step,.75,3.3,col,8,.31);
        drum(x,y,top+3*step+3,.18,5.8,steel,6,.064)
      }
    }else{
      box(x+.11*w,y,top+.56,w*.54,d*.65,1.1,shade(col,.86));
      box(x-.17*w,y+.2*d,top+.37,w*.54,d*.33,.86,metal)
    }
    if(detail){
      const rows=Math.max(2,Math.floor(h/3.65));
      const tone=shade(col,style===2?.65:.73);
      for(let k=0;k<rows;k++){
        const zz=z+(k+.51)*h/rows;
        front(x,y-d*.5-.047,zz,w*.92,1.47,shade(tone,mix(.8,1.05)),15);
        if(k%2===0){
          const s=x<5?1:-1;
          at(x+s*(w/2+.06),y,s*pi/2,()=>front(0,0,zz,d*.9,1.56,shade(tone,.83),15))
        }
      }
      for(let j=1;j<7;j++){
        const px=x-w*.45+w*.9*j/7;
        front(px,y-d*.5-.081,z+h*.505,style===2?.13:.51,h*.965,col)
      }
    }
  }
  // Raises whatever fn builds onto the pavement.
  function lift(fn,z=.13){const a=vertices.length;fn();for(let i=a+2;i<vertices.length;i+=10)vertices[i]+=z}
  function cone3(x,y){at(x,y,0,()=>lift(()=>cone(0,0)))}
  function cone(x,y){
    box(x,y,.018,.445,.445,.076,charcoal);
    drum(x,y,.056,.17,.252,orange,10,.126);
    drum(x,y,.308,.126,.128,0xe6d8b6,10,.102);
    drum(x,y,.436,.102,.121,orange,10,.081);
    drum(x,y,.557,.081,.092,canvas,10,.063);
    drum(x,y,.649,.063,.132,orange,10,.04)
  }
  function barrier3(x,y,a){at(x,y,a,()=>lift(()=>barrier(0,0,0)))}
  function barrier(x,y,a){
    at(x,y,a,()=>{
      const w=2.8;
      box(0,0,.103,w,.56,.246,0xb8afa0,2,.24);
      const p=w/2;
      prism([-p,-.28,.222],[p,-.28,.222],[p,.28,.222],[-p,.28,.222],
            [-p,-.12,.511],[p,-.12,.511],[p,.12,.511],[-p,.12,.511],concrete,2);
      box(0,0,.71,w,.24,.402,0xada494,2);
      for(let k=0;k<2;k++)at(0,0,k*pi,()=>{
        front(0,-.129,.702,2.61,.248,0xdbc9a7);
        for(let i=-3;i<=3;i++){
          const u=i*.36;
          quad([u-.14,-.138,.578],[u+.028,-.138,.578],[u+.155,-.138,.826],[u-.013,-.138,.826],0xc55c32)
        }
      })
    })
  }
  const solids=[];
  // Moves a point out of any warehouse, so limbs grow away from the walls.
  function clear(p,m=.5){
    for(const b of solids){
      const X=p[0]+tx-b.x,Y=p[1]+ty-b.y,u=b.c*X+b.s*Y,v=b.c*Y-b.s*X;
      if(p[2]>b.h+m||Math.abs(u)>b.w+m||v<-m||v>b.d+m)continue;
      const out=[[0,-v-m],[0,b.d+m-v],[-u-b.w-m,0],[b.w+m-u,0]].sort((a,b)=>Math.hypot(...a)-Math.hypot(...b))[0];
      p=[p[0]+b.c*out[0]-b.s*out[1],p[1]+b.s*out[0]+b.c*out[1],p[2]]
    }
    return p
  }
  // One pointed leaf spray. The normal is supplied by the crown.
  function leaf(p,along,across,n,col){
    const base=vertices.length/10,r=(col>>16)/255,g=(col>>8&255)/255,b=(col&255)/255;
    const e=add(p,scale(along,.16));
    for(const [q,k] of [[sub(e,across),.90],[add(p,add(scale(along,.30),across)),.97],[add(p,along),1.08]])
      vertices.push(tx+q[0],ty+q[1],q[2],...n,Math.min(1,r*k),Math.min(1,g*k),Math.min(1,b*k),7);
    indices.push(base,base+1,base+2)
  }
  const ball=()=>{
    const z=vary(-1,1),a=roll()*tau,q=Math.sqrt(1-z*z);
    return [q*cos(a),q*sin(a),z]
  };
  // Trunk, scaffold limbs, branches, twigs, then leaf sprays along the twigs.
  function tree(x,y,s,form,leaves){
    at(x,y,0,()=>{
      const tint=pick3(district===1?[0x7d8450,0x86874e,0x737c50]:district===2?[0x64804a,0x71874a,0x5c7a50,0x7c8c4c]:[0x71824a,0x7a863f,0x66794a,0x5f7848,0x728455]);
      const bark=[0x685746,0x5d5247,0x776b5b][form];
      const tall=[1,1.10,.92][form],wide=[1,.84,1.13][form];
      const tips=[];
      function grow(p,dir,len,r,end,steps,sides,lift,bend){
        const path=[p],radii=[r];
        for(let k=1;k<=steps;k++){
          dir=unit(add(dir,[vary(-bend,bend),vary(-bend,bend),vary(-bend,bend)*.6+lift]));
          p=clear(add(p,scale(dir,len/steps)),.42);
          path.push(p);radii.push(r+(end-r)*k/steps)
        }
        tube(path,radii,shade(bark,vary(.86,1.12)),sides,9);
        return {path,dir,at:f=>{const u=f*steps,k=Math.min(steps-1,Math.floor(u)),t=u-k;return add(scale(path[k],1-t),scale(path[k+1],t))}}
      }
      const lean=[vary(-.05,.05),vary(-.05,.05)],H=3.75*s*tall;
      const spine=[[0,0,-.06],[0,0,.10],[.01,0,.42],...[.28,.5,.72,1].map(f=>clear([lean[0]*H*f+vary(-.06,.06)*s,lean[1]*H*f+vary(-.06,.06)*s,H*f],.6))];
      tube(spine,[.36,.27,.205,.18,.155,.115,.05].map(v=>v*s),bark,9,9);
      const trunk=z=>{
        let k=1;while(k<spine.length-2&&spine[k+1][2]<z)k++;
        const t=(z-spine[k][2])/(spine[k+1][2]-spine[k][2]);
        return add(scale(spine[k],1-t),scale(spine[k+1],t))
      };
      for(let k=0;k<4;k++){                                     // root flare
        const a=tau*(k+.5*roll())/4;
        tube([[.12*s*cos(a),.12*s*sin(a),.30*s],[.27*s*cos(a),.27*s*sin(a),.07],[.50*s*cos(a),.50*s*sin(a),-.05]],[.10*s,.085*s,.03*s],shade(bark,.9),5,9)
      }
      const turn=roll()*tau,limbs=8;
      for(let i=0;i<limbs;i++){
        const f=i/(limbs-1),a=turn+i*2.39996+vary(-.25,.25),z=(1.72+1.95*f)*s*tall;
        const rise=mix3(.46,1.45,f)+vary(-.10,.14),q=[cos(a),sin(a),rise];
        const limb=grow(trunk(z),unit(q),s*mix3(2.35,1.50,f)*wide*vary(.86,1.12),s*mix3(.095,.06,f),s*.028,4,6,.05,.22);
        for(let j=0;j<3;j++){
          const t=[.42,.70,.97][j],side=(j%2?1:-1)*vary(.65,1.15);
          const d=limb.dir,e=j===2?d:unit([d[0]*cos(side)-d[1]*sin(side),d[0]*sin(side)+d[1]*cos(side),d[2]+vary(-.25,.35)]);
          const arm=grow(limb.at(t),e,s*vary(.72,1.08)*(j===2?.8:1),s*.030,s*.012,3,3,.07,.30);
          for(let k=0;k<3;k++){
            const w=(k-1)*vary(.6,1.1),d=arm.dir;
            const g=unit([d[0]*cos(w)-d[1]*sin(w),d[0]*sin(w)+d[1]*cos(w),d[2]+vary(-.45,.35)]);
            const twig=grow(arm.at(.50+.25*k),g,s*vary(.36,.62),s*.012,s*.005,1,3,0,.3);
            tips.push({p:twig.at(.72),r:s*vary(.36,.62),d:g})
          }
        }
      }
      for(let k=0;k<5;k++)tips.push({p:add(spine[6],scale(ball(),.45*s)),r:s*vary(.42,.58),d:zaxis});
      // Crown frame for soft shading and darker interior leaves.
      const mid=scale(tips.reduce((q,t)=>add(q,t.p),[0,0,0]),1/tips.length);
      const reach=Math.max(...tips.map(t=>Math.hypot(...sub(t.p,mid))));
      const count=Math.round(leaves/tips.length);
      for(const t of tips){
        const tone=vary(.84,1.14),warm=roll();
        const c=warm>.86?0x8f8f45:warm<.16?shade(tint,.86):tint;
        for(let k=0;k<count;k++){
          const b=ball(),q=t.r*Math.pow(roll(),.42);
          let p=add(t.p,[b[0]*q*1.12,b[1]*q*1.12,b[2]*q*.74]);
          const safe=clear(p,.38);
          if(safe!==p||(p[0]+tx>-23&&p[0]+tx<18&&p[1]+ty>-16&&p[1]+ty<18))continue;
          const away=sub(p,mid),depth=Math.min(1,Math.hypot(...away)/reach);
          const along=scale(unit(add(add(scale(b,.8),scale(t.d,.45)),add(scale(ball(),.75),[0,0,-.30]))),s*vary(.17,.30));
          const across=scale(unit(cross(along,ball())),s*vary(.050,.085));
          const n=unit(add(add(scale(unit(away),.72),scale(b,.55)),add(scale(ball(),.38),[0,0,.34])));
          const light=(.50+.36*depth+.20*(b[2]*.5+.5)+.09*away[2]/reach)*tone*vary(.86,1.16);
          leaf(p,along,across,n,shade(c,light))
        }
      }
    })
  }

  // ------------------------------------------------------------------ city plan
  // Work zone x -21..16, y -14..16 holds paving only. Around it: a raised walk,
  // streets on all four sides, then blocks. Tall things keep 2.5 m from the zone.
  const Z=.13, AV=[18.8,31], WS=[-32.2,-23.4], NS=[18.6,29], SS=[-28,-16.6];
  const road=0x5b5c5c, walkCol=0xa8a194, curbCol=0x8f8c86, line=0xd9d4c4, amber=0xcf9d3a, iron=0x2d3231;
  const hash=v=>{v=Math.imul(v^(v>>>16),0x85ebca6b);v=Math.imul(v^(v>>>13),0xc2b2ae35);return (v^(v>>>16))>>>0};
  const key=(Math.trunc(Number(seed)||0)>>>0)+Math.imul(district+11,0x9e3779b1);
  state=hash(key);seedB=hash(key^0x5bd1e995);
  const integer=(a,b)=>a+Math.floor(rand()*(b-a+1)), chance=p=>rand()<p;
  const deal=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=integer(0,i);[a[i],a[j]]=[a[j],a[i]]}return a};
  const rect=(x0,y0,x1,y1,z,col,tag)=>quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],col,tag);
  function tiles(x0,y0,x1,y1,z,col,tag,size=16){
    const m=Math.max(1,Math.round((x1-x0)/size)),n=Math.max(1,Math.round((y1-y0)/size));
    for(let i=0;i<m;i++)for(let j=0;j<n;j++)rect(x0+(x1-x0)*i/m,y0+(y1-y0)*j/n,x0+(x1-x0)*(i+1)/m,y0+(y1-y0)*(j+1)/n,z,col,tag)
  }
  // Open-backed block on a wall: face, top, soffit and two ends.
  function ledge(x,z,w,d,h,col,tag=2,y=0){
    const a=x-w/2,b=x+w/2,f=y-d,p=z-h/2,q=z+h/2;
    quad([a,f,p],[b,f,p],[b,f,q],[a,f,q],col,tag);quad([a,f,q],[b,f,q],[b,y,q],[a,y,q],col,tag);
    quad([a,y,p],[b,y,p],[b,f,p],[a,f,p],shade(col,.72),tag);
    quad([a,y,p],[a,f,p],[a,f,q],[a,y,q],col,tag);quad([b,f,p],[b,y,p],[b,y,q],[b,f,q],col,tag)
  }
  // Raised pavement with granite kerb; joints are ruled only near the site.
  function pavement(x0,y0,x1,y1,joint){
    // A 19 mm eased arris catches grazing light. The same triangles
    // feed street LiDAR. Keep distant blocks on the cheaper sharp profile.
    const bevel=joint?.019:0;
    tiles(x0+bevel,y0+bevel,x1-bevel,y1-bevel,Z,walkCol,2,22);
    const rim=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
    const cap=rim.map(([x,y])=>[x+(x===x0?bevel:-bevel),y+(y===y0?bevel:-bevel),Z]);
    for(let k=0;k<4;k++){
      const next=(k+1)%4,A=rim[k],B=rim[next],top=Z-bevel;
      quad([...A,-.1],[...B,-.1],[...B,top],[...A,top],curbCol,2);
      if(bevel)quad([...A,top],[...B,top],cap[next],cap[k],shade(curbCol,1.06),2);
    }
    if(joint){
      const e=.17,c=shade(curbCol,1.06);
      rect(x0+bevel,y0+bevel,x1-bevel,y0+e,Z+.002,c,2);rect(x0+bevel,y1-e,x1-bevel,y1-bevel,Z+.002,c,2);rect(x0+bevel,y0+e,x0+e,y1-e,Z+.002,c,2);rect(x1-e,y0+e,x1-bevel,y1-e,Z+.002,c,2);
      const long=x1-x0>y1-y0,L=long?x1-x0:y1-y0,n=Math.round(L/1.8);
      for(let k=1;k<n;k++){
        const u=L*k/n;
        if(long)rect(x0+u-.018,y0+e,x0+u+.018,y1-e,Z+.005,0x7d786f,2);else rect(x0+e,y0+u-.018,x1-e,y0+u+.018,Z+.005,0x7d786f,2)
      }
    }
  }
  const paint=(x,y,w,d,c=line)=>plane(x,y,-.010,w,d,c,8);
  function zebra(x0,y0,x1,y1,acrossX){
    const L=acrossX?x1-x0:y1-y0,n=Math.round(L/1.15);
    for(let k=0;k<n;k++){const u=(k+.5)*L/n;if(acrossX)paint(x0+u,(y0+y1)/2,.56,y1-y0);else paint((x0+x1)/2,y0+u,x1-x0,.56)}
  }
  function streets(){
    tiles(-21.06,-14.06,16.06,16.06,-.02,0xaa937b,1,14);                    // the pad itself is cut out by the renderer
    for(const [a,b] of [AV,WS])tiles(a,-140,b,29,-.02,road,1,20);
    const gaps=[[-150,WS[0]],[WS[1],AV[0]],[AV[1],150]];
    for(const [a,b] of gaps)for(const [c,d] of [NS,SS,[-74,-65]])tiles(a,c,b,d,-.02,road,1,20);
    for(const [a,b] of gaps)for(const [c,d] of [[-65,-28],[-140,-74]])pavement(a,c,b,d,false);
    pavement(-150,SS[1],WS[0],NS[0],false);pavement(AV[1],SS[1],150,NS[0],false);
    // Walk around the site, a hand's width outside the zone.
    pavement(WS[1],16.05,AV[0],NS[0],true);if(fleet){
      pavement(WS[1],SS[1],5.35,-14.05,true);pavement(9.75,SS[1],AV[0],-14.05,true);
      tiles(5.35,SS[1],9.75,-14.05,-.02,road,1);for(let x of [5.52,9.58])paint(x,-15.3,.1,2.48,amber)
    }else pavement(WS[1],SS[1],AV[0],-14.05,true);
    pavement(WS[1],-14.05,-21.05,16.05,true);if(fleet){
      pavement(16.05,-14.05,AV[0],.41,true);pavement(16.05,8.10,AV[0],16.05,true);
      tiles(16.05,.41,AV[0],8.10,-.02,0x9c8c78,1);
      for(let y of [.68,7.87]){for(let j=0;j<8;j++)paint(14.7+1.6*j,y,1.12,.135,amber)}
      for(let j=0;j<6;j++)paint(20.96,2.48+j*.64,.22,.37,line)
    }else pavement(16.05,-14.05,AV[0],16.05,true);
    // Crossings, stop bars, lanes and ramps.
    for(const [a,b] of [AV,WS]){
      zebra(a+.5,16.2,b-.5,18.4,true);zebra(a+.5,-16.4,b-.5,-14.2,true);zebra(a+.5,-30.3,b-.5,-28.2,true);
      paint((a+b)/2,a<0?25.92:14.9,b-a-1,.36);paint((a+b)/2,a<0?-13.5:-31.8,b-a-1,.36)
    }
    for(const [c,d] of [NS,SS])for(const [a,b] of [[16.2,18.5],[31.3,33.6],[-34.6,-32.5],[-23.1,-21.1]])zebra(a,c+.5,b,d-.5,false);
    for(const x of [22.87,26.93])for(let y=-60;y<29;y+=6.4)if(!(y>11&&y<33)&&!(y>-35&&y<-13))paint(x,y,.12,2.7);
    for(let x=-120;x<130;x+=13)if(!(x>12&&x<37)&&!(x<-18&&x>-38))for(const s of [-.11,.11])paint(x+3,23.8+s,10.5,.10,amber);
    for(let x=-19;x<14;x+=11.4)for(const s of [-.11,.11])paint(x+5,-22.3+s,10.2,.10,amber);
    for(const [x,y] of [[17.4,17.9],[17.4,29.7],[32,17.9],[32,29.7],[-22.3,17.9],[-22.3,29.7],[-33.4,17.9],[-33.4,29.7]])plane(x,y,Z+.012,1.15,.62,0xa8553b,2);
    for(const [x,y] of [[24.9,23.6],[-27.6,25.9],[-9.4,21.6],[6.8,25.8],[24.1,2.4],[-28.4,-6],[3.2,-20.1]]){
      drum(x,y,-.03,.42,.026,0x4a4b49,14);plane(x,y,-.002,.5,.07,0x5e5f5c);plane(x,y,-.002,.07,.5,0x5e5f5c)
    }
    for(const [x,y,w,d] of [[8.4,24.9,3.4,1.5],[-13.2,22,2.2,2.6],[21.1,-4.2,1.6,4.2],[-29.6,8.6,1.7,3.1],[-6,-25,4,1.4],[28.6,11,1.4,3]])plane(x,y,-.013,w,d,0x484a4a,1)
  }

  // ------------------------------------------------------------------ facades
  // The wall plane is y=0 and backs onto the breakable shell, so every recess is
  // built by bringing its surround forward. Added detail draws from its own stream
  // (die), which leaves the shared rand and roll sequences exactly as they were.
  let dieState=1;
  const die=()=>((dieState=(Math.imul(dieState,1664525)+1013904223)>>>0)/4294967296);
  const among=a=>a[Math.floor(die()*a.length)],span=(a,b)=>a+(b-a)*die();
  const mute=(c,k=.22,l=1)=>{const r=c>>16,g=c>>8&255,b=c&255,y=.30*r+.59*g+.11*b,f=v=>Math.max(0,Math.min(255,Math.round((v+(y-v)*k)*l)));return f(r)<<16|f(g)<<8|f(b)};
  const pane=()=>pick3([0x3f4d52,0x47555a,0x384448,0x4e5b5d,0x414c4b,0x6b6350]);
  // Horizontal rail with front, top and soffit only. y0 is the outer face.
  function rail(x,z,w,h,y0,y1,col,tag=0){
    const a=x-w/2,b=x+w/2,p=z-h/2,q=z+h/2;
    quad([a,y0,p],[b,y0,p],[b,y0,q],[a,y0,q],col,tag);quad([a,y0,q],[b,y0,q],[b,y1,q],[a,y1,q],col,tag);quad([a,y1,p],[b,y1,p],[b,y0,p],[a,y0,p],shade(col,.7),tag)
  }
  // Upright with front and both cheeks.
  function post(x,z,w,h,y0,y1,col,tag=0){
    const a=x-w/2,b=x+w/2,p=z-h/2,q=z+h/2;
    quad([a,y0,p],[b,y0,p],[b,y0,q],[a,y0,q],col,tag);quad([a,y1,p],[a,y0,p],[a,y0,q],[a,y1,q],shade(col,.88),tag);quad([b,y0,p],[b,y1,p],[b,y1,q],[b,y0,q],shade(col,.88),tag)
  }
  function block(x,z,w,h,y0,y1,col,tag=0){
    post(x,z+h/2,w,h,y0,y1,col,tag);quad([x-w/2,y0,z+h],[x+w/2,y0,z+h],[x+w/2,y1,z+h],[x-w/2,y1,z+h],shade(col,1.08),tag)
  }
  // Flat side plate at x=u facing s, from a [y,z] outline that its first point can see whole.
  function cheek(u,s,P,col,tag=0){
    let a=0;P.forEach(([y,z],i)=>{const [Y,Z]=P[(i+1)%P.length];a+=y*Z-Y*z});
    const q=P.map(([y,z])=>[u,y,z]);face(a*s>0?q:q.reverse().slice(-1).concat(q.slice(0,-1)),col,tag)
  }
  // Thin raised rectangle outline, for panels and sign borders.
  function outline(x,y,z,w,h,t,col,tag=0){
    front(x,y,z+h/2-t/2,w,t,col,tag);front(x,y,z-h/2+t/2,w,t,shade(col,.82),tag);
    for(const s of [-1,1])front(x+s*(w/2-t/2),y,z,t,h-2*t,col,tag)
  }
  // Drawn sign lettering: strokes on a 4 x 6 grid.
  const strokes={A:'002640 1232',B:'00063645443303 3342413000',C:'4536160501103041',D:'00062644422000',E:'40000646 0333',F:'000646 0333',
    G:'453616050110304143 4323',H:'0006 4046 0343',I:'0006',J:'4641301001',K:'0006 4602 1340',L:'060040',M:'0006234640',N:'00064046',
    O:'103041453616050110',P:'00063645443303',Q:'103041453616050110 2240',R:'00063645443303 2340',S:'453616050413334241301001',T:'0646 2026',
    U:'060110304146',V:'062046',W:'0610243046',X:'0046 0640',Y:'0623 4623 2320',Z:'06460040',0:'103041453616050110',1:'152620',
    2:'05163645440040',3:'064624334241301001',4:'30360242',5:'4606033342413001',6:'4536160501103041423303',7:'064610',
    8:'130405163645443313 130201103041423313',9:'011030414536160504133343'};
  function signwriting(text,x,y,z,H,fit,col,weight=.15,tight=1.75){
    const wide=ch=>ch===' '?1.6:ch==='I'?0:4;
    let W=-tight;for(const ch of text)W+=wide(ch)+tight;
    const v=H/6,u=Math.min(v*.86,fit/(W+.8)),t=Math.min(H*weight,u*1.15)/2;let cx=x-W*u/2;
    for(const ch of text){
      for(const path of (strokes[ch]||'').split(' '))for(let i=0;i+3<path.length;i+=2){
        const a=cx+path[i]*u,b=z-H/2+path[i+1]*v,c=cx+path[i+2]*u,d=z-H/2+path[i+3]*v,l=Math.hypot(c-a,d-b),p=(c-a)/l*t,q=(d-b)/l*t;
        quad([a-p+q,y,b-q-p],[c+p+q,y,d+q-p],[c+p-q,y,d+q+p],[a-p-q,y,b-q+p],col)
      }
      cx+=(wide(ch)+tight)*u
    }
  }
  function sash(x,z,w,h,o,main){
    // Double-hung window: deep brickmould, the upper light proud of the lower.
    const a=x-w/2,b=x+w/2,p=z-h/2,q=z+h/2,m=.085,Y=-.115,c=o.casing,mid=z+h*.02;
    const top=pane();
    front(x,-.034,(mid+q)/2,w,q-mid,top,4,.12);front(x,-.018,(p+mid)/2,w,mid-p,shade(top,.86),4,.2);
    for(const s of [-1,1]){
      front(x+s*(w/2+m/2),Y,z,m,h+2*m,c);
      const u=x+s*w/2;quad([u,s<0?Y:-.01,p],[u,s<0?-.01:Y,p],[u,s<0?-.01:Y,q],[u,s<0?Y:-.01,q],shade(c,.8));
      if(main)front(x+s*(w/2-.026),-.058,z,.052,h,o.sash)
    }
    front(x,Y,q+m/2,w,m,c);quad([a,-.01,q],[b,-.01,q],[b,Y,q],[a,Y,q],shade(c,.6));
    front(x,-.058,q-.028,w,.056,o.sash);if(main)front(x,-.042,p+.045,w,.09,shade(o.sash,.94));
    const k=roll();
    if(k<.34){                                                    // roller shade with hem and pull
      const r=vary(.22,.62),col=pick3([0xc4bca6,0xaca48f,0xa5a69b]);
      front(x,-.040,q-h*r/2,w*.94,h*r,col);front(x,-.044,q-h*r+.03,w*.94,.03,shade(col,.74))
    }else if(k<.46)for(const s of [-1,1]){                        // gathered curtains
      const col=pick3([0xa39681,0x84625a,0x7c8680]);
      for(let j=0;j<(main?2:1);j++)front(x+s*w*(.43-j*.11),-.040-j*.003,z,w*.11,h*.95,shade(col,j?.82:1))
    }
    rail(x,mid,w,.062,-.074,-.02,o.sash);
    if(o.lights){front(x,-.061,(mid+q)/2,.03,q-mid,o.sash);if(o.kind==='ten'&&o.belts)for(const s of [-1,1])front(x+s*w*.25,-.0605,(mid+q)/2,.022,q-mid,o.sash);else front(x,-.045,(p+mid)/2,.03,mid-p,o.sash)}
    // Weathered sill and head.
    const A=a-.16,B=b+.16;quad([A,-.21,p-.15],[B,-.21,p-.15],[B,-.21,p-.06],[A,-.21,p-.06],o.stone,2);quad([A,-.21,p-.06],[B,-.21,p-.06],[B,0,p+.005],[A,0,p+.005],shade(o.stone,1.06),2);
    quad([A,0,p-.15],[B,0,p-.15],[B,-.21,p-.15],[A,-.21,p-.15],shade(o.stone,.62),2);if(main)for(const s of [-1,1])cheek(s<0?A:B,s,[[0,p-.15],[-.21,p-.15],[-.21,p-.06],[0,p+.005]],o.stone,2);
    if(o.head==='hood'){
      ledge(x,q+.20,w+.36,.15,.22,o.stone);ledge(x,q+.355,w+.56,.25,.09,shade(o.stone,1.05));
      if(main&&o.kind==='brown')for(const s of [-1,1])post(x+s*(w/2+.12),q+.20,.11,.23,-.225,-.14,shade(o.stone,.93),2)
    }else if(o.head==='arch'){
      const R=w/2+.17,n=5,f=u=>q+.07+.17*(1-u*u),e=-.135;
      for(let j=0;j<n;j++){
        const u=-1+2*j/n,r=u+2/n-.018,col=shade(o.brick,j%2?.86:1.02);
        quad([x+u*R,e,f(u)],[x+r*R,e,f(r)],[x+r*R*1.07,e,f(r)+.24],[x+u*R*1.07,e,f(u)+.24],col,o.skin);
        quad([x+u*R*1.07,e,f(u)+.24],[x+r*R*1.07,e,f(r)+.24],[x+r*R*1.07,0,f(r)+.24],[x+u*R*1.07,0,f(u)+.24],col,o.skin)
      }
      post(x,q+.385,.17,.33,-.18,-.1,o.stone,2)
    }else{ledge(x,q+.20,w+.36,.135,.22,o.stone);if(main&&o.kind==='ten')front(x,-.139,q+.20,w*.62,.07,shade(o.stone,.84),2)}
    if(!main)return;
    const g=roll();
    if(g<.13){                                                    // window air conditioner on brackets
      const W=w*.62;block(x,p+.01,W,.37,-.50,-.06,0xa5a59b);
      front(x-W*.12,-.505,p+.195,W*.62,.27,0x5d605b);for(let j=0;j<3;j++)front(x-W*.12,-.509,p+.11+j*.085,W*.60,.018,0x8d8e86);front(x+W*.34,-.505,p+.195,W*.2,.25,0x83847b);
      for(const s of [-1,1])front(x+s*(W/2+(w-W)/4),-.048,p+.20,(w-W)/2,.38,0x8d8a7e);front(x,-.2105,p-.22,.035,.16,shade(o.stone,.55))
    }else if(g<.21){                                              // planted window box
      block(x,p-.07,w*.92,.17,-.40,-.215,0x5e4435,9);
      for(let j=0;j<9;j++){
        const u=x+w*.42*vary(-1,1),r=vary(.16,.32),bend=vary(-.1,.1);
        face([[u-.12,-.36,p+.08],[u+.12,-.26,p+.08],[u+bend,-.36,p+.06+r]],j%3?0x55693f:pick3([0x8f4a41,0xb08a4b,0xb5a9a0]),j%3?7:0)
      }
    }
  }
  function cornice(len,h,o){
    // Pressed metal: architrave, panelled frieze, dentils, scrolled brackets, crown.
    const c=o.corn,n=Math.max(4,Math.round(len/1.02)),W=len-.12;
    ledge(0,h-.40,len+.04,.13,.62,c,0);rail(0,h-.735,len+.10,.07,-.19,0,shade(c,1.08));
    ledge(0,h-.04,len+.34,.50,.12,c,0);ledge(0,h+.065,len+.46,.58,.09,shade(c,1.07),0);ledge(0,h+.137,len+.56,.66,.055,shade(c,1.14),0);
    for(let k=0;k<=n;k++){
      const x=(k/n-.5)*W,a=x-.075,b=x+.075,P=[[-.40,h-.10],[-.40,h-.22],[-.24,h-.50],[-.13,h-.66]];
      for(let i=0;i<3;i++){const [y,z]=P[i],[Y,q]=P[i+1];quad([a,Y,q],[b,Y,q],[b,y,z],[a,y,z],shade(c,[1.02,.90,.78][i]))}
      for(const s of [-1,1])cheek(x+s*.075,s,[...P,[-.1,h-.10]],shade(c,.88))
    }
    for(let k=0;k<n;k++){const x=((k+.5)/n-.5)*W,w=W/n;front(x,-.142,h-.42,w*.58,.27,shade(c,.80));front(x,-.146,h-.42,w*.46,.18,shade(c,.94));for(let j=0;j<3;j++)front(x+(j-1)*w*.21,-.20,h-.145,w*.105,.085,shade(c,1.10))}
    front(0,-.14,h-.145,W,.10,shade(c,.62))
  }
  function fireEscape(x,base,floors,story,W=3.1){
    at(x,0,0,()=>{
      const c=pick3([0x2f3331,0x3a3430,0x32403a]),D=-1.12,a=-W/2,b=W/2;
      for(let i=0;i<floors;i++){
        const h=base+i*story;
        box(0,D/2-.04,h,W,1.06,.06,c);
        for(const u of [a+.1,b-.1])beam([u,-.02,h-.75],[u,D+.1,h-.04],.05,c);
        box(0,D,h+.98,W,.05,.05,c);front(0,D,h+.16,W,.04,c);
        for(const u of [a,b]){
          quad([u,0,h+.96],[u,D,h+.96],[u,D,h+1.01],[u,0,h+1.01],c);
          for(let k=1;k<4;k++)quad([u,D*k/4-.014,h],[u,D*k/4+.014,h],[u,D*k/4+.014,h+.97],[u,D*k/4-.014,h+.97],c)
        }
        for(let k=0;k<=15;k++)front(a+W*k/15,D,h+.5,.028,.96,c);
        if(i+1<floors){
          const s=i%2?1:-1,p=-.95*s,q=.95*s;
          for(const y of [-.42,-.92])beam([p,y,h],[q,y,h+story],.05,c,.13);
          beam([p,-.94,h+.78],[q,-.94,h+story+.78],.035,c);
          for(let k=1;k<10;k++){const u=p+(q-p)*k/10;plane(u,-.67,h+story*k/10,.22,.48,shade(c,1.2))}
        }
      }
      for(const u of [a+.34,a+.76])box(u,D+.07,base-.95,.035,.035,2.1,c);
      for(let k=0;k<7;k++)front(a+.55,D+.07,base-1.85+k*.29,.42,.03,c)
    })
  }
  // Goods stand between the dark back glass (y=-.04) and the shopfront line (y=-.24).
  function goods(trade,x,w,z){
    const ink=[0x6e5a45,0x7f7058,0x4b4a42,0x6f4139,0x43514f,0x675d45,0x50583f,0x8e8369];
    const shelf=(h,d=.10)=>rail(x,h,w,.028,-.05-d,-.05,0x4a3b2f,9);
    if(/BOOK|CHESS/.test(trade)){
      for(let r=0;r<3;r++){
        const h=z+.02+r*.43;if(r)shelf(h-.014);let u=x-w/2+.03;
        while(u<x+w/2-.07){const t=span(.045,.085),q=span(.20,.31);if(die()<.12){u+=span(.06,.16);continue}front(u+t/2,-.10-.02*die(),h+q/2,t*.9,q,among(ink),9);u+=t}
      }
      for(const s of [-.25,.22])quad([x+s*w-.11,-.21,z+.01],[x+s*w+.11,-.21,z+.01],[x+s*w+.11,-.15,z+.30],[x+s*w-.11,-.15,z+.30],among(ink))
    }else if(/BAKE|DELI|COFFEE|DINER|PIZZA|BARBER/.test(trade)){
      const col=among([0xb9b09b,0x8b4b41,0x6f7a6c]),n=10;         // cafe curtain on a brass rod
      for(let k=0;k<n;k++){const a=x-w/2+w*k/n,b=a+w/n,f=k%2?-.07:-.045,g=k%2?-.045:-.07;quad([a,f,z+.42],[b,g,z+.42],[b,g,z+1.0],[a,f,z+1.0],shade(col,k%2?.86:1))}
      front(x,-.08,z+1.01,w,.022,0x8f7a4c);
      for(let k=0,m=Math.max(3,Math.round(w/.27));k<m;k++){        // loaves, jars or bottles on the sill
        const u=x-w/2+w*(k+.5)/m;
        if(/BAKE|DELI|PIZZA/.test(trade)){const c=among([0x9b7248,0x86603c,0xa98355]);prism([u-.10,-.21,z],[u+.10,-.21,z],[u+.10,-.10,z],[u-.10,-.10,z],[u-.07,-.185,z+.10],[u+.07,-.185,z+.10],[u+.07,-.125,z+.10],[u-.07,-.125,z+.10],c,9)}
        else drum(u,-.15,z,.045,span(.13,.24),among([0x5d4a38,0x7d7a6b,0x44504c]),6,.035)
      }
    }else if(/TAILOR|FABRIC|LAUNDRY/.test(trade)){
      for(const s of w>1.1?[-.27,.27]:[0]){                        // dress form
        const u=x+s*w,c=among([0x4b5155,0x6b5148,0x8b8371,0x3e4a44]);
        drum(u,-.135,z,.016,.34,0x33302c,5);
        const R=[[.34,.13],[.55,.095],[.80,.13],[.98,.12],[1.05,.045],[1.12,.04]].map(([h,r])=>Array.from({length:7},(_,i)=>{const q=pi+pi*i/6;return [u+r*cos(q)*1.15,-.10+r*sin(q)*.8,z+h]}));
        loft(R,[c,c,c,c,0xa39379]);front(u,-.205,z+.70,.018,.28,shade(c,1.5))
      }
      for(let k=0;k<3;k++)cylinder([x-.2,-.15,z+.045+(k===2?.075:0)],[x+.2,-.15,z+.045+(k===2?.075:0)],.042,among(ink),6)
    }else if(/HARDWARE|LOCK|SHOE/.test(trade)){
      front(x,-.05,z+.78,w*.94,.92,0x6b5c47,9);                    // pegboard with hung stock
      for(let r=0;r<2;r++)for(let k=0,m=Math.max(4,Math.round(w/.2));k<m;k++){
        const u=x-w*.43+w*.86*(k+.5)/m,h=z+1.12-r*.42,l=span(.18,.31),c=among([0x8c8f8a,0x5a5e5c,0x77533a,0x8b7a50]);
        front(u,-.075,h-l/2,.028,l,c);front(u,-.078,h-l,span(.06,.12),.065,shade(c,.75))
      }
      for(let k=0,m=Math.max(3,Math.round(w/.3));k<m;k++)block(x-w/2+w*(k+.5)/m,z,w/m*.78,span(.10,.24),-.20,-.09,among(ink),9)
    }else if(/FLOWER/.test(trade)){
      for(let k=0,m=Math.max(3,Math.round(w/.33));k<m;k++){
        const u=x-w/2+w*(k+.5)/m,c=among([0x9c6a62,0xa8925a,0xa79c92,0x77677c]);drum(u,-.14,z,.07,.24,0x7f8682,7,.09);
        for(let j=0;j<9;j++){const q=span(-.16,.16),h=span(.34,.72);face([[u-.02,-.14,z+.22],[u+q+.045,-.16,z+h],[u+q-.045,-.11,z+h+.03]],shade(0x52663f,span(.8,1.15)),7);if(j%2)front(u+q,-.175,z+h+.03,.065,.06,shade(c,span(.85,1.1)))}
      }
    }else if(/PRODUCE|GROCERY/.test(trade)){
      for(let r=0;r<2;r++){const h=z+r*.46;if(r)shelf(h-.014,.14);for(let k=0,m=Math.max(5,Math.round(w/.15));k<m;k++){const u=x-w/2+w*(k+.5)/m,c=among(ink);drum(u,-.13,h,.05,.15,c,5,.05,0,false);front(u,-.177,h+.075,.05,.06,0xada38c);}}
      for(let k=0;k<3;k++)block(x+(k-1)*w*.3,z+.94,w*.24,.17,-.15,-.06,among(ink),9);shelf(z+.926,.1)
    }else{                                                        // records, cameras, antiques
      for(let r=0;r<2;r++){const h=z+.02+r*.48;if(r)shelf(h-.014,.12);for(let k=0,m=Math.max(3,Math.round(w/.34));k<m;k++){
        const u=x-w/2+w*(k+.5)/m,c=among(ink),s=span(.23,.30);quad([u-s/2,-.19,h],[u+s/2,-.19,h],[u+s/2,-.10,h+s],[u-s/2,-.10,h+s],c);quad([u-s*.3,-.178,h+s*.2],[u+s*.3,-.178,h+s*.2],[u+s*.3,-.132,h+s*.72],[u-s*.3,-.132,h+s*.72],among([0xa79d86,0x8a5a4c,0x5d6f70]))}}
    }
    // Enamel pendant: a dark shade around a lit bulb.
    const c=among([0x37443f,0x2f3231,0x6a6a5f]);front(x,-.13,2.28,.012,.30,0x2a2a28);drum(x,-.13,2.06,.105,.085,c,7,.03,0,false);front(x,-.13,2.055,.10,.045,0xe6cf9c)
  }
  // Street shop: piers, stall risers, deep display bays, recessed door, signboard.
  function shopfront(w,o,name,g){
    const c=o.shopCol,n=Math.max(2,Math.round(w/1.75)),door=integer(0,n-1),dx=(w-.5)/n,warm=pick([0x5b5442,0x514b3e,0x3e4a4c]);
    const trade=o.name||'',F=-.26,lip=shade(c,1.16),low=shade(c,.74),style=Math.floor(die()*3),riser=Math.floor(die()*3),loft=o.kind==='loft',head=g-.82-2.815;
    front(0,-.03,Z+(g-Z)/2,w-.16,g-Z,shade(c,.42));
    for(let k=0;k<n;k++){
      const x=-w/2+.25+dx*(k+.5),W=dx-.10;
      if(k===door){
        const leaf=pick3([0x573c30,0x35443f,0x42454a]),D=.96,L=2.28,s=x<0?1:-1;
        // Splayed entry: tiled floor, glazed returns and a panelled soffit.
        quad([x-W/2,F,Z+.012],[x+W/2,F,Z+.012],[x+D/2+.06,-.05,Z+.012],[x-D/2-.06,-.05,Z+.012],0x8b867a,2);
        quad([x-W/2+.1,F+.03,Z+.015],[x+W/2-.1,F+.03,Z+.015],[x+D/2-.02,-.09,Z+.015],[x-D/2+.02,-.09,Z+.015],0x59564f,2);
        for(const q of [-1,1]){
          const a=[x+q*W/2,F],b=[x+q*(D/2+.06),-.05],wall=(p,r,col,tag)=>q<0?quad([...a,p],[...b,p],[...b,r],[...a,r],col,tag):quad([...b,p],[...a,p],[...a,r],[...b,r],col,tag);
          wall(Z,.72,c,0);wall(.72,2.40,0x46524f,4);wall(2.40,2.80,low,0)
        }
        front(x,F+.02,2.80+(head+.015)/2,W,head+.015,head>.3?c:low);
        quad([x-D/2-.06,-.05,2.80],[x+D/2+.06,-.05,2.80],[x+W/2,F,2.80],[x-W/2,F,2.80],low);
        // Leaf: stiles and rails over glass, kick plate, pull, hinges, letter slot.
        front(x,-.042,Z+L/2,D,L,shade(leaf,.6),9);front(x,-.047,1.50,D-.26,1.36,warm,4,.1);
        for(const q of [-1,1])post(x+q*(D/2-.065),Z+L/2,.13,L,-.085,-.04,leaf,9);
        for(const [h,t] of [[Z+.15,.30],[.775,.15],[Z+L-.07,.14]])rail(x,h,D-.26,t,-.084,-.04,leaf,9);
        outline(x,-.066,.565,D-.30,.26,.035,shade(leaf,1.25),9);front(x,-.089,Z+.13,D-.30,.20,0x80704c);front(x,-.089,.79,.24,.045,0x8d7a50);
        const u=x+s*(D/2-.065);front(u,-.088,1.12,.06,.30,0x83734d);post(u,1.16,.025,.22,-.15,-.12,0xa18a58);
        for(const h of [.42,1.95])front(x-s*(D/2-.012),-.088,h,.03,.10,0x77705c);
        // Street number on the transom light, opening card behind the door.
        front(x,-.05,2.60,D,.27,0x4d5552,4);rail(x,2.435,D+.12,.06,-.10,-.04,lip);
        const markNo=101+2*Math.floor(die()*49); // Keep the seeded detail sequence unchanged.
        signwriting(String(city?[37,39,41,43,51,53,55,57,132,130,128,126,124][parcels.length]??markNo:markNo),x,-.056,2.60,.14,.5,0xb7a06a,.17);
        quad([x-.15,-.054,1.50],[x+.15,-.054,1.50],[x+.15,-.054,1.67],[x-.15,-.054,1.67],0xc9c1aa);signwriting('OPEN',x,-.058,1.585,.085,.24,0x6b3029,.18)
      }else{
        for(let i=0;i<9;i++)roll();
        const back=.725,G=W-.10;
        front(x,-.04,1.56,W,1.68,shade(warm,.72),4,.18);
        quad([x-W/2,F+.02,back],[x+W/2,F+.02,back],[x+W/2,-.04,back],[x-W/2,-.04,back],0x6a5540,9);
        // Stall riser: moulded panel, glazed tile or cellar grille.
        front(x,F+.04,.43,W,.60,c);
        if(riser===0||riser===2&&k%2)outline(x,F+.028,.44,W-.14,.40,.04,lip);
        if(riser===1){const m=Math.max(4,Math.round(W/.21));for(let r=0;r<2;r++)for(let j=0;j<m;j++)front(x-W/2+W*(j+.5)/m,F+.03,.31+r*.22,W/m-.018,.20,shade(among([c,c,lip]),span(.88,1.08)),2)}
        else if(riser===2&&!(k%2)){front(x,F+.03,.43,W*.7,.30,0x1f2221);for(let j=0;j<9;j++)front(x-W*.35+W*.7*(j+.5)/9,F+.024,.43,.022,.30,0x555750)}
        front(x,F+.036,.165,W,.07,shade(c,.6));
        rail(x,.72,W,.065,F-.035,-.2,lip);                         // sill
        goods(trade,x,G,back+.005);
        // Frame on the street line: bar, prismatic transom lights, slim stiles.
        rail(x,2.40,W,.07,F,-.05,lip);rail(x,2.785,W,.06,F,-.05,c);
        front(x,-.17,2.59,W,.33,0x6b726b,4);
        if(head>.3){front(x,F+.02,2.815+head/2,W,head,c);outline(x,F+.014,2.815+head/2,W-.14,head-.16,.03,lip)}else front(x,F+.02,2.815+head/2,W,head,low);const m=Math.max(3,Math.round(W/.3));for(let j=1;j<m;j++)front(x-W/2+W*j/m,-.185,2.59,.022,.33,low);
        for(const q of [-1,1])post(x+q*(W/2-.02),1.56,.045,1.64,F+.01,-.05,c);
        // Gilt on the glass line.
        const gilt=0xae9a66;
        if(k===(door+1)%n||n===2)signwriting(trade?['EST 1908','REPAIRS','WALK IN','SINCE 1921'][Math.floor(die()*4)]:'EST 1908',x,F+.015,2.22,.085,G*.72,gilt,.14)
      }
    }
    // Piers: cast-iron pilasters on lofts, boxed timber elsewhere.
    for(let k=0;k<=n;k++){
      const x=-w/2+.25+dx*k,end=k===0||k===n,W=end?.26:.12,y=end?-.34:-.30;
      post(x,(Z+g-.82)/2,W,g-.82-Z,y,-.03,c);
      if(end){
        block(x,Z,W+.07,.34,y-.04,-.03,low);rail(x,g-.90,W+.09,.10,y-.05,-.03,lip);
        if(loft)for(const u of [-.07,0,.07])front(x+u,y-.004,1.70,.028,1.95,shade(c,.66));else outline(x,y-.005,1.68,W-.08,1.9,.028,lip)
      }
    }
    // Signboard between consoles under a moulded crown.
    const board=style===2?mute(0xb9b09a,.1):style===1?shade(c,.62):shade(c,.86),ink=style===2?among([0x2f3634,0x54302a,0x2d3a46]):mute(o.ink,.12,.92),B=g-.46;
    ledge(0,B,w-.10,.30,.72,c,0);front(0,-.306,B,w-.86,.52,board);outline(0,-.311,B,w-.86,.52,.026,style===2?low:mute(0xa08a55,.15));
    ledge(0,g-.075,w+.02,.40,.07,lip,0);ledge(0,g-.015,w+.06,.44,.06,shade(c,1.24),0);rail(0,g-.80,w-.10,.05,-.34,-.2,lip);
    for(const s of [-1,1]){post(s*(w/2-.19),B+.02,.20,.60,-.41,-.28,c);rail(s*(w/2-.19),B-.31,.24,.07,-.43,-.28,low)}
    if(name){
      const H=style===0?.30:.27,weight=style===0?.17:.20,fit=w-1.25;
      if(style===1)signwriting(name,.014,-.3125,B-.016,H,fit,shade(c,.30),weight);
      signwriting(name,0,style===1?-.335:-.315,B,H,fit,ink,weight);
      if(!o.awning&&!o.escape&&die()<.75)for(let k=0,m=Math.max(2,Math.round(w/2.1));k<m;k++){ // gooseneck sign lamps
        const x=(k+.5-m/2)*(w-1.2)/m,q=0x2e3432;front(x,-.405,g+.11,.03,.24,q);quad([x-.015,-.40,g+.22],[x+.015,-.40,g+.22],[x+.015,-.56,g+.18],[x-.015,-.56,g+.18],q);drum(x,-.56,g+.05,.10,.12,q,6,.03,0,false)
      }
      if(/BARBER/.test(name)){const x=-w/2+.25+dx*(door+(door===0?1:0)),y=-.46;for(let k=0;k<9;k++)drum(x,y,1.35+k*.085,.062,.085,[0x9a9788,0x7f3a34,0x3b4c5e][k%3],7,.062,0,false);for(const h of [1.28,2.115])drum(x,y,h,.085,.075,0x8a8a80,7,.07);rail(x,1.30,.05,.04,y,-.3,0x6d6e67)}
    }
    if(o.awning){
      // Faded canvas on a folding frame, with cheeks, sag and a cut valance.
      const W=w/2-.35,m=Math.max(6,Math.round(w/.55)),q=g-.86,f=-1.45,my=-.80,mz=q-.335;
      for(let k=0;k<m;k++){
        const a=-W+2*W*k/m,b=a+2*W/m,col=shade(o.stripe&&k%2?0xb7ad98:o.awning,span(.95,1.04)),dip=q-.86+(k%2?.03:0);
        quad([a,my,mz],[b,my,mz],[b,-.28,q],[a,-.28,q],col);quad([a,f,q-.62],[b,f,q-.62],[b,my,mz],[a,my,mz],shade(col,.96));
        face([[a,f,dip+.03],[(a+b)/2,f-.01,dip-.03],[b,f,dip+.03],[b,f,q-.62],[a,f,q-.62]],shade(col,.86))
      }
      for(const s of [-1,1]){cheek(s*W,s,[[-.28,q-.80],[-.28,q],[my,mz],[f,q-.62],[f,q-.80]],shade(o.awning,.82));quad([s*(W-.05),-.28,q-.78],[s*(W-.05),f,q-.64],[s*(W-.05),f,q-.61],[s*(W-.05),-.28,q-.75],iron)}
    }
    if(o.stand)for(const s of [-1,1]){                            // slatted produce stand on trestles
      const x=s*w*.27,y0=-1.135,y1=-.40,h=t=>Z+.50+t*.28;
      for(let r=0;r<2;r++){const a=y0+(y1-y0)*r/2,b=y0+(y1-y0)*(r+1)/2,z=h(r/2),q=h((r+1)/2);front(x,a,z+.07,1.6,.17,r?0x7d6446:0x8a7050,9);quad([x-.8,a,z],[x+.8,a,z],[x+.8,b,q],[x-.8,b,q],0x4c3c2d,9)}
      for(const v of [-1,1])cheek(x+v*.8,v,[[y0,Z+.48],[y1,Z+.76],[y1,Z+.96],[y0,Z+.66]],0x77603f,9);
      for(const u of [-.68,.68])for(const y of [-1.08,-.5])post(x+u,Z+.25,.055,.5,y,y+.05,0x54432f,9);
      for(let r=0;r<2;r++)for(let k=0;k<4;k++){
        const col=mute([0x9c4a3d,0xb98544,0x6b7f45,0xa99750,0x7c4a50,0x8a9a5c][(k+r*3+(s>0?2:0))%6],.08),u=x-.6+k*.4,y=y0+.19+r*.38,z=h(r/2+.25)+.02;
        for(const [a,b] of [[-.09,-.07],[.09,-.05],[0,.09]]){const t=.095,v=shade(col,span(.85,1.12)),p=[u+a,y+b-.02,z+.13];for(const [i,j,e,l] of [[-t,-t,t,-t],[t,-t,t,t],[t,t,-t,t],[-t,t,-t,-t]])face([[u+a+i,y+b+j,z],[u+a+e,y+b+l,z],p],v,7)}
      }
      quad([x-.17,y0-.012,Z+.60],[x+.17,y0-.012,Z+.60],[x+.17,y0-.012,Z+.76],[x-.17,y0-.012,Z+.76],0xbdb49d)
    }
  }
  function stoop(x,top,brown){
    const n=8,L=1.75;
    for(let k=0;k<n;k++)ledge(x,Z+(top-Z)*(k+.5)/n,1.5,L*(1-k/n)+.35,(top-Z)/n,shade(brown,1.10),2);
    for(const s of [-1,1]){
      const u=x+s*.86;
      prism([u-.11,-L-.35,Z],[u+.11,-L-.35,Z],[u+.11,0,Z],[u-.11,0,Z],[u-.11,-L-.35,Z+.36],[u+.11,-L-.35,Z+.36],[u+.11,0,top+.22],[u-.11,0,top+.22],brown,2);
      beam([u,-L-.25,Z+1.12],[u,-.1,top+.98],.055,iron,.05);
      for(let k=0;k<9;k++){const t=(k+.5)/9,y=-L-.25+(L+.15)*t,z=mix3(Z+.32,top+.2,t);quad([u,y-.014,z],[u,y+.014,z],[u,y+.014,z+.80],[u,y-.014,z+.80],iron)}
      drum(u,-L-.30,Z,.10,1.2,iron,7,.08);drum(u,-L-.30,Z+1.2,.12,.12,iron,7,.02)
    }
  }
  // Repairs, rust ties and a rainwater pipe. Kept off the windows and near wall tone.
  function aging(o,g,h){
    const {w,d,floors,story,brick,skin,kind}=o,side=die()<.5?-1:1;
    if(kind!=='loft')for(let k=0;k<3;k++){                        // repointed and patched areas between storeys
      const i=Math.floor(die()*floors),x=span(-.34,.34)*w,z=g+story*i+.24,a=span(.5,1.2);
      front(x,-.006-.002*k,z,a,.24,shade(brick,among([.86,.92,1.07])),skin);front(x+a*.2,-.0065-.002*k,z+.16,a*.5,.10,shade(brick,.90),skin)
    }
    if(kind==='ten'&&die()<.6)for(const s of [-1,1])for(let i=1;i<floors;i++){       // tie-rod anchors
      const x=s*(w/2-.42),z=g+story*i+.22;for(const q of [.6,-.6])quad([x-.16*cos(q)-.02,-.03,z-.16*sin(q)-.02],[x+.16*cos(q)-.02,-.03,z+.16*sin(q)-.02],[x+.16*cos(q)+.02,-.03,z+.16*sin(q)+.02],[x-.16*cos(q)+.02,-.03,z-.16*sin(q)+.02],0x3b3431)
    }
    const x=side*(w/2-.10),lo=kind==='brown'?Z:g+.1,c=shade(o.corn,.72);       // leader and hopper head
    post(x,(lo+h-.95)/2,.09,h-.95-lo,-.13,0,c);block(x,h-1.06,.22,.24,-.22,0,c);
    for(let z=lo+1.1;z<h-1.4;z+=2.4)rail(x,z,.15,.045,-.145,0,shade(c,1.25));
    for(let i=0;i<floors;i++)if(die()<.5)front(x-side*.16,-.011,g+story*(i+.5),.14,story*.7,shade(brick,.86),skin)
  }
  function house(o){
    const {w,d,floors,bays,kind,brick,skin,story}=o,brown=kind==='brown',loft=kind==='loft';
    const g=brown?4.75:loft?4.35:3.9,h=g+floors*story+.55,parlor=1.62;
    solids.push({x:tx,y:ty,c:ca,s:sa,w:w/2,d,h});
    dieState=hash(key+Math.round(97*tx)+Math.imul(Math.round(89*ty),31)+7);
    box(0,d/2,h/2,w,d,h,brick,skin,.14);aging(o,g,h);
    function facade(len,n,main){
      const dx=len/n,W=loft?dx*.70:Math.min(1.16,dx*.56),H=story*(loft?.68:.60);
      for(let i=0;i<floors;i++){
        const z=g+story*(i+.5)-.02;
        for(let j=0;j<n;j++)sash((j+.5)*dx-len/2,z,W,i===floors-1?H*.94:H,o,main);
        if(loft||i===0||(o.belts&&i===floors-1))ledge(0,g+story*i+.03,len+.04,loft?.22:.12,loft?.24:.16,loft?o.stone:shade(o.stone,.95),loft?0:2)
      }
      if(loft)for(let j=0;j<=n;j++){
        const u=Math.max(-len/2+.16,Math.min(len/2-.16,j*dx-len/2));
        ledge(u,(h+g)/2-.3,.30,.17,h-g-.7,o.stone,0);
        for(const v of [-.07,.07])front(u+v,-.174,(h+g)/2-.3,.035,h-g-1.1,shade(o.stone,.82));
        for(let i=0;i<floors;i++){ledge(u,g+story*(i+1)-.26,.44,.25,.15,shade(o.stone,1.08),0);ledge(u,g+story*i+.30,.40,.22,.22,shade(o.stone,.94),0)}
      }else if(o.quoins&&main)for(const s of [-1,1])for(let z=g+.4,k=0;z<h-1;z+=.52,k++)ledge(s*(len/2-(k%2?.15:.22)),z,k%2?.30:.44,.06,.36,o.stone);
      cornice(len,h,o)
    }
    facade(w,bays,true);
    for(const s of [-1,1])if(o.corner===s)at(s*w/2,d/2,s*pi/2,()=>{
      const n=Math.max(3,Math.round(d/(loft?3:2.6)));
      facade(d,n,false);
      if(brown)for(let j=0;j<n;j++){sash((j+.5)*d/n-d/2,3.3,1.0,1.9,o,false)}
      else at(-s*(d/2-2.3),0,0,()=>shopfront(4.4,{...o,awning:o.awning,stand:false},'',g));
      if(!brown)for(let j=2;j<n;j++)sash(s*((j+.5)*d/n-d/2),2.2,.9,1.3,o,false);
      ledge(0,.42,d,.10,.62,shade(o.stone,.8))
    });
    if(brown){
      // Raised parlour floor, stoop, hooded double door, garden level and area rail.
      const side=o.flip?1:-1,dx=w/bays,door=side*(w/2-dx/2);
      for(let j=0;j<bays;j++){
        const x=(j+.5)*dx-w/2;
        if(Math.abs(x-door)<.1){
          // Panelled double doors set deep behind consoles and a heavy hood.
          front(x,-.025,parlor+1.40,1.50,2.85,shade(o.casing,.8));
          for(const s of [-1,1]){
            const u=x+s*.335,c=o.doorCol;front(u,-.045,parlor+1.14,.64,2.28,c,9);front(u,-.05,parlor+1.58,.40,1.06,0x3f4b4d,4,.15);
            outline(u,-.062,parlor+1.58,.48,1.14,.04,shade(c,1.22),9);outline(u,-.062,parlor+.52,.48,.66,.04,shade(c,1.22),9);front(u,-.058,parlor+.52,.30,.46,shade(c,.84),9);
            front(u,-.06,parlor+.09,.60,.13,0x75674a);post(x+s*.045,parlor+1.03,.035,.13,-.11,-.05,0x9b8657);
            post(x+s*.70,parlor+1.40,.07,2.85,-.16,-.02,o.casing);
            post(x+s*.90,parlor+1.22,.30,2.44,-.33,0,o.stone,2);block(x+s*.90,parlor,.38,.30,-.38,0,shade(o.stone,.92),2);outline(x+s*.90,-.335,parlor+1.35,.18,1.7,.025,shade(o.stone,.86),2);
            for(let k=0;k<3;k++)post(x+s*.90,parlor+2.52+k*.13,.24,.13,-.40-k*.07,0,shade(o.stone,1-.05*k),2)
          }
          front(x,-.05,parlor+2.56,1.30,.36,0x575542,4);rail(x,parlor+2.34,1.36,.07,-.12,-.04,o.casing);
          signwriting(String(20+2*Math.floor(die()*40)),x,-.056,parlor+2.56,.19,.6,0xac9a68,.16);
          ledge(x,parlor+2.98,2.26,.60,.12,o.stone);ledge(x,parlor+3.09,2.44,.70,.10,shade(o.stone,1.07));ledge(x,parlor+3.19,2.0,.44,.10,o.stone);
          for(const s of [-1,1]){front(x+s*1.17,-.02,parlor+1.55,.10,.17,0x7c6f4e);front(x+s*1.17,-.024,parlor+1.53,.05,.05,0x2f2d28)}
          stoop(x,parlor,shade(brick,.96))
        }else{
          sash(x,parlor+1.55,1.10,2.15,o,true);sash(x,Z+.78,1.0,.92,{...o,head:'flat'},false);
          for(const k of [-.36,-.18,0,.18,.36])front(x+k,-.15,Z+.78,.024,.98,iron);for(const k of [-.3,.3])front(x,-.152,Z+.78+k,1.0,.024,iron)
        }
      }
      ledge(0,parlor-.10,w,.13,.20,o.stone);
      const a=side<0?-w/2+dx+.25:-w/2+.1,b=side<0?w/2-.1:w/2-dx-.25,y=-1.5,n=Math.round((b-a)/.17);
      for(const z of [Z+.16,Z+.98])box((a+b)/2,y,z,b-a,.04,.045,iron);
      for(let k=0;k<=n;k++)front(a+(b-a)*k/n,y,Z+.56,.026,1.12,iron);
      plane((a+b)/2,-.76,Z+.012,b-a,1.42,0x6c6a62,2)
    }else{
      shopfront(w,o,o.name,g);
      if(o.escape)fireEscape(o.escape*w*.5*(bays>3?.25:0),g+.18,floors,story,Math.min(3.3,w-1.6))
    }
    if(o.year){
      ledge(0,h+.36,2.7,.5,.46,o.corn,0);
      prism([-1.35,-.5,h+.59],[1.35,-.5,h+.59],[1.35,0,h+.59],[-1.35,0,h+.59],[-.12,-.5,h+1.15],[.12,-.5,h+1.15],[.12,0,h+1.15],[-.12,0,h+1.15],o.corn);
      signwriting(String(o.year),0,-.512,h+.36,.28,1.2,mute(canvas,.2,.9),.16);outline(0,-.506,h+.36,2.5,.38,.03,shade(o.corn,1.2))
    }
    // Roofscape.
    plane(0,d/2,h+.012,w-.3,d-.3,pick([0x55585a,0x6a665f,0x4b4e50]));
    for(const s of [-1,1])box(s*(w/2-.12),d/2,h+.30,.24,d,.60,shade(brick,.92),skin);
    box(0,d-.12,h+.30,w,.24,.60,shade(brick,.92),skin);box(0,.12,h+.28,w,.24,.56,shade(brick,.92),skin);
    const s=chance(.5)?1:-1;
    box(s*w*.24,d*.62,h+1.15,2.1,2.7,2.3,shade(brick,.94),skin);box(s*w*.24,d*.62,h+2.35,2.35,2.95,.12,0x5d6261);
    front(s*w*.24,d*.62-1.36,h+1.02,.85,1.9,0x5c6a64);
    for(const k of [.3,.62]){const x=-s*(w/2-.42);box(x,d*k,h+1.0,.62,.95,2,shade(brick,.82),3);box(x,d*k,h+2.05,.76,1.08,.12,o.stone,2);for(const q of [-.22,.22])drum(x,d*k+q,h+2.1,.11,.36,0xa0614a,7,.09)}
    for(let k=0;k<3;k++){const x=mix(-.3,.3)*w,y=mix(.14,.4)*d;drum(x,y,h,.09,mix(.5,.95),metal,6)}
    if(o.tank)tank(-s*w*.12,d*.52,h+.05,1.32);
    else if(chance(.5)){const x=-s*w*.14,y=d*.3;box(x,y,h+.2,1.7,1.2,.4,0x7d817c);prism([x-.85,y-.6,h+.4],[x+.85,y-.6,h+.4],[x+.85,y+.6,h+.4],[x-.85,y+.6,h+.4],[x-.85,y-.04,h+.85],[x+.85,y-.04,h+.85],[x+.85,y+.04,h+.85],[x-.85,y+.04,h+.85],0x64808a,4)}
    if(chance(.45)){const x=s*w*.34,y=d*.25;box(x,y,h+1.5,.04,.04,3,iron);for(const k of [0,1,2])beam([x-.5+.1*k,y,h+2.5+k*.2],[x+.5-.1*k,y,h+2.5+k*.2],.025,iron)}
  }

  // ------------------------------------------------------------------ street life
  function mailbox(x,y,a){
    at(x,y,a,()=>{
      const c=0x3b5a78;
      for(const s of [-1,1])for(const q of [-.16,.16])box(s*.2,q,Z+.08,.05,.05,.16,iron);
      box(0,0,Z+.55,.52,.48,.80,c);
      cylinder([-.26,0,Z+.94],[.26,0,Z+.94],.24,c,12);front(0,-.25,Z+.98,.40,.05,0x22303c);front(0,-.246,Z+.62,.28,.18,0xd8d2c0)
    })
  }
  function basket(x,y){
    for(let k=0;k<10;k++){const q=tau*k/10;beam([x+.23*cos(q),y+.23*sin(q),Z],[x+.30*cos(q),y+.30*sin(q),Z+.86],.022,0x3f5a4c)}
    for(const z of [.12,.46,.84])drum(x,y,Z+z,.235+z*.075,.035,0x3f5a4c,10,.235+z*.075,0,false);
    drum(x,y,Z+.5,.24,.12,0xc9c4b4,8)
  }

  // Only the authored mesh is drawn. Each part has its own rebased indices,
  // local inertia and fracture connection, and is excluded from the static pass.
  const fixtures=[];
  function fixture(kind,x,y,yaw,build,z=Z){
    const f={kind,x,y,z,yaw,ground:z,id:fixtures.length,parts:[]};
    const part=(name,emit)=>{
      const start=vertices.length,base=indices.length;
      emit();
      for(let k=start+2;k<vertices.length;k+=10)vertices[k]+=z;
      if(!city)return;
      const ix=new Uint32Array(indices.length-base);
      for(let j=base;j<indices.length;j++)ix[j-base]=indices[j]-start/10;
      f.parts.push({kind:name,vertices:new Float32Array(vertices.slice(start)),indices:ix});
      vertices.length=start;indices.length=base
    };
    at(x,y,yaw,()=>build(part));if(city)fixtures.push(f)
  }
  const oxide=0x99492d, zinc=0x848a83, black=0x2d3333, ochre=0xd78a32;
  function lamp(x,y,a,sign){
    fixture('lamp',x,y,a,part=>{
      const c=0x485856;
      part('mast',()=>{
        drum(0,0,0,.225,.07,black);drum(0,0,.07,.19,.425,c,12,.145);
        drum(0,0,.47,.159,.055,black);drum(0,0,.51,.124,.21,c,12,.086);
        drum(0,0,.72,.092,5.23,c,12,.063);
        for(const z of [.72,.83,2.35,2.71,5.45,5.85])drum(0,0,z,z>4?.084:.114,.048,zinc,10);
        for(const sx of [-1,1])for(const sy of [-1,1])drum(sx*.13,sy*.13,.07,.021,.027,zinc,6);
        box(0,-.09,1.13,.086,.034,.255,black);
        if(sign){box(.62,0,2.54,1.49,.065,.32,0xc7cbb6);box(.62,0,2.54,1.45,.076,.284,0x28594a);
          lettering(sign,.62,-.042,2.54,.021,canvas)}
      });
      part('head',()=>{
        tube([[0,0,5.92],[0,-.12,6.22],[0,-.42,6.46],[0,-.82,6.58],[0,-1.89,6.68]],.063,c,9);
        cylinder([0,0,5.5],[0,-1.35,6.62],.03,c,7);
        box(0,-2.12,6.66,.365,.8,.16,0x49585a);
        box(0,-2.14,6.565,.31,.72,.052,0xc8c7ac);
        for(let i=0;i<4;i++)box(0,-1.9-i*.15,6.528,.245,.095,.025,0xece5c9)
      })
    })
  }
  function bench(x,y,a){
    fixture('bench',x,y,a,part=>{
      for(const u of [-.72,.72])part('frame',()=>{
        for(const v of [-1,1]){beam([u,v*.23,.04],[u,v*.17,.444],.064,iron);
          box(u,v*.23,.024,.106,.123,.048,black)}
        box(u,0,.411,.073,.54,.066,iron);
        beam([u,.182,.39],[u,.302,.953],.066,iron);
        tube([[u,-.18,.436],[u,-.18,.57],[u,-.13,.64],[u,.187,.665]],.027,iron,8)
      });
      for(let j=0;j<6;j++)part('slat',()=>{
        const seat=j<4,v=seat?-.185+.123*j:.23+.035*(j-4),z=seat?.477:.683+.16*(j-4);
        box(0,v,z,1.97,seat?.11:.044,seat?.061:.144,[0xa36a3c,0x865234,0x98633c][j%3],9,.18);
        for(const u of [-.72,.72])if(seat)drum(u,v,z+.03,.015,.007,zinc,6);else cylinder([u,v-.023,z],[u,v-.029,z],.013,zinc,6)
      })
    })
  }
  function hoarding(x,y,a,z=Z){
    fixture('fence',x,y,a,part=>{
      for(const u of [-1.03,1.03])part('leg',()=>{
        for(const v of [-1,1]){
          beam([u,.33*v,.034],[u,0,1.078],.073,0x795638,.085,9);
          box(u,.32*v,.036,.12,.13,.072,black)
        }
        box(u,0,.282,.076,.565,.073,0x805f44,9)
      });
      for(const h of [.53,.915])part('rail',()=>{
        const y=h<.6?-.214:-.084;
        box(0,y,h,2.63,.073,.23,0xdcd1ac,9,.16);
        for(const k of [-1,1])at(0,y,k>0?0:pi,()=>{
          for(let i=-3;i<=3;i++){const u=i*.353;
            quad([u-.154,-.038,h-.115],[u+.022,-.038,h-.115],[u+.159,-.038,h+.115],[u-.017,-.038,h+.115],0xcb552b,8)}
          for(const u of [-1.03,1.03])cylinder([u,-.038,h],[u,-.055,h],.019,iron,6)
        })
      });
      part('light',()=>{box(1.03,0,1.095,.147,.15,.145,ochre);cylinder([1.03,-.05,1.248],[1.03,.05,1.248],.103,0xf8ac36,12)})
    },z)
  }
  function safetyDrum(x,y,z=Z){
    fixture('drum',x,y,0,part=>part('drum',()=>{
      drum(0,0,0,.344,.076,black,12);
      for(let k=0;k<5;k++){let r=.269-.016*k;drum(0,0,.076+k*.167,r,.167,k%2?0xe9dcc3:0xcd582d,14,r-.016)}
      drum(0,0,.912,.198,.036,oxide,14);
      tube([[-.07,0,.946],[-.07,0,1.007],[.07,0,1.007],[.07,0,.946]],.022,black,7)
    }),z)
  }
  function standpipe(x,y,a=0){
    fixture('hydrant',x,y,a,part=>part('body',()=>{
      const c=0x9f3d29;
      for(const [z,r,h,R,d] of [[0,.196,.085,.196,iron],[.085,.16,.1,.126,c],[.185,.126,.49,.126,c],[.679,.165,.065,.165,iron],[.744,.147,.068,.115,0x9c9e93],[.812,.115,.062,.045,0xc2beaa],[.874,.04,.051,.04,iron]])drum(0,0,z,r,h,d,12,R);
      for(let k=0;k<8;k++)drum(.143*cos(k*pi/4),.143*sin(k*pi/4),.741,.017,.022,zinc,6);
      for(const a of [0,pi/2,-pi/2])at(0,0,a,()=>{
        cylinder([0,-.07,.494],[0,-.21,.494],.084,c,12);
        cylinder([0,-.21,.494],[0,-.24,.494],.094,zinc,12);
        cylinder([0,-.24,.494],[0,-.277,.494],.043,iron,6)
      })
    }))
  }
  function paper(x,y,a){fixture('newsrack',x,y,a,part=>{
    part('stand',()=>{box(0,0,.035,.42,.39,.07,black);box(0,0,.31,.095,.12,.58,iron)});
    part('cabinet',()=>{const c=pick3([0x356782,0xb24e37,0xb28b43]);
      box(0,0,.865,.56,.46,.685,c);box(0,0,1.207,.59,.51,.05,shade(c,.83));
      front(0,-.232,.878,.434,.415,0x292f32);front(0,-.235,.887,.387,.36,0xd4ceb8);
      lettering('NEWS',0,-.237,1.01,.013,black);front(-.08,-.238,.89,.163,.115,0x76796c,4);
      for(let i=0;i<6;i++)front(.094,-.238,.93-.029*i,.136,.01,iron);
      box(0,-.26,.653,.23,.063,.027,zinc)})
    })}
  function single(kind,x,y,yaw,z,fn){
    fixture(kind,x,y,yaw,p=>p(kind,fn),z)
  }
  function safetyCone(x,y,z=Z){single('cone',x,y,0,z,()=>lift(()=>cone(0,0),.02))}
  function bollard(x,y){single('bollard',x,y,0,Z,()=>{
    drum(0,0,0,.143,.09,black,10);drum(0,0,.09,.088,.87,ochre,12);
    for(const z of [.6,.765])drum(0,0,z,.091,.088,black,12);
    drum(0,0,.96,.089,.046,ochre,12,.051)
  })}
  function basketAt(x,y){single('bin',x,y,0,Z,()=>lift(()=>basket(0,0),-Z))}
  function postAt(x,y,a){single('mailbox',x,y,a,Z,()=>lift(()=>{mailbox(0,0,0);lettering('MAIL',0,-.25,Z+.632,.009,0x33495e)},-Z))}

  function shed(w){                                             // pavement scaffold against a frontage
    const y=-2.6,c=0x3f6a55,h=3.35;
    at(0,-2.75,0,()=>solids.push({x:tx,y:ty,c:ca,s:sa,w:w/2,d:2.75,h:4.3}));
    const n=Math.max(2,Math.round(w/2.3));
    for(let k=0;k<=n;k++){const x=-w/2+.2+(w-.4)*k/n;for(const v of [y+.1,-.5])box(x,v,(h+Z)/2,.09,.09,h-Z,0x8e9794);if(k<n)beam([x,y+.1,Z+1.0],[x+(w-.4)/n,y+.1,h-.1],.045,0x8e9794)}
    box(0,y/2-.1,h+.06,w,-y+.1,.12,0x8a6b48,9);
    box(0,y,h+.62,w,.06,1.05,c);for(const s of [-1,1])box(s*(w/2-.03),y/2,h+.62,.06,-y,1.05,c);
    for(let k=1;k<n*2;k++)front(-w/2+w*k/n/2,y-.035,h+.62,.04,1.05,shade(c,.75))
  }
  function miniTank(x,y,z,r){
    for(const a of [-1,1])for(const b of [-1,1])box(x+a*r*.6,y+b*r*.6,z+.9,.14,.14,1.8,charcoal);
    drum(x,y,z+1.8,r,r*1.9,0x7d6049,10,r,9,false);drum(x,y,z+1.8+r*1.9,r*1.1,r*.6,0x5a6466,10,.05)
  }

  // ------------------------------------------------------------------ layout
  const brickSet=[[0x9a5340,0x8a4838,0xa6644a,0xb07c5c,0x7d463a,0xa08468],[0x8d5a46,0xa9754f,0xb59a76,0x77493c,0x9c8064,0x8b5140],[0x93503e,0xa35e45,0x80493b,0xb28a66,0x8e5a48,0x9d6e52]][district].map(c=>mute(c,.27,.95));
  const brownSet=[0x80513e,0x74493a,0x8b6049,0x6b4638,0x94705a].map(c=>mute(c,.24,.97)),loftSet=[0xcbc1a6,0xa9b0a6,0xd3c8b2,0x8fa39b,0xb9ab92].map(c=>mute(c,.28,.90));
  const shops=deal(['DELI','BAKERY','HARDWARE','LAUNDRY','BOOKS','FLOWERS','DINER','TAILOR','BARBER','GROCERY','RECORDS','COFFEE','PRODUCE','SHOE REPAIR','PIZZA','ANTIQUES','FABRICS','CHESS CLUB','LOCKSMITH','CAMERA']);
  let shopNo=0;
  const mixes=[['ten','ten','brown','ten','loft','ten'],['loft','loft','ten','loft','brown','ten'],['brown','brown','ten','brown','brown','loft']][district];
  // A terrace along the current frame's x axis, length len, corner buildings at the flagged ends.
  function terrace(len,n,{left=false,right=false,lo=3,hi=5,extras=true}={}){
    const kinds=deal(mixes),cut=Array.from({length:n},()=>mix(.84,1.18)),sum=cut.reduce((a,b)=>a+b,0);
    let u=-len/2,last=0;const tankAt=integer(0,n-1),shedAt=extras&&chance(.45)?integer(1,Math.max(1,n-2)):-1;
    for(let k=0;k<n;k++){
      const w=len*cut[k]/sum-.02,corner=k===0&&left?-1:k===n-1&&right?1:0;
      let kind=kinds[k%kinds.length];if(corner&&kind==='brown')kind='ten';
      const brown=kind==='brown',loft=kind==='loft';
      let floors=brown?integer(2,3):integer(lo,hi);if(floors===last&&!brown)floors+=floors>lo?-1:1;last=floors;
      const brick=brown?pick(brownSet):loft?pick(loftSet):pick(brickSet),shopName=brown?'':shops[shopNo++%shops.length];
      const o={w,d:mix(10.8,12.6),floors,kind,brick,corner,story:brown?mix(3.15,3.35):loft?mix(3.5,3.8):mix(3.02,3.22),skin:loft?0:brown?2:3,
        bays:brown?3:loft?Math.max(2,Math.round(w/2.2)):Math.max(3,Math.round(w/1.75)),
        stone:brown?shade(brick,1.13):loft?shade(brick,1.05):pick([0xaea48e,0x989080,0xb5ad9b,0x8a6b5b]),
        corn:brown?shade(brick,.82):loft?shade(brick,.95):pick([0x4b5a51,0x5d463c,0x9b917b,0x504d48,0x747c75]),
        casing:pick([0x2e3230,0x3d3a34,0x463d33]),sash:pick([0xb8b09c,0x3b4341,0x644639,0xa19d8f]),lights:chance(.5),
        head:brown?'hood':loft?'flat':pick(['arch','hood','flat','arch']),belts:chance(.5),quoins:chance(.35),flip:chance(.5),
        doorCol:pick([0x5c3a2e,0x32443f,0x3b434d,0x66503a]),shopCol:pick([0x374842,0x50352e,0x37434e,0x5a4e39,0x383a39,0x6b6c64]),ink:pick([0xe2d3a6,0xe8e0cc]),
        name:shopName,awning:chance(.6)&&k!==shedAt?pick([0x7d4a40,0x465f52,0x4c5d6b,0x927b54]):0,stripe:chance(.5),
        stand:['DELI','GROCERY','PRODUCE','FLOWERS'].includes(shopName)&&k!==shedAt,
        escape:!brown&&extras&&chance(loft?.45:.85)?1:0,tank:!brown&&extras&&(k===tankAt||chance(.25)),year:!brown&&chance(.35)?integer(1881,1913):0};
      at(u+w/2+.01,0,0,()=>{
        const start=vertices.length,base=indices.length,si=solids.length;
        house(o);if(k===shedAt&&!brown)shed(w);
        if(city){
          const shell=solids[si],z=Z,height=shell.h-z;
          const ix=new Uint32Array(indices.length-base);
          for(let n=0;n<ix.length;n++)ix[n]=indices[base+n]-start/10;
          parcels.push({x:tx,y:ty,z,yaw:Math.atan2(sa,ca),width:w,depth:o.d,height,story:height/(floors+1),
            floors:floors+1,bays:o.bays,kind,name:shopName,brick,vertices:new Float32Array(vertices.slice(start)),indices:ix});
          vertices.length=start;indices.length=base;
        }
      });
      u+=w+.02
    }
  }
  streets();
  // Three live terraces face the yard. The fourth side opens onto the East River.
  at(35.5,1,-pi/2,()=>terrace(28,4,{left:true,right:true,lo:3,hi:4}));
  at(-36.4,1,pi/2,()=>terrace(28,4,{left:true,right:true,lo:3,hi:4}));
  at(-2.3,-31.6,pi,()=>terrace(35.8,5,{left:true,right:true,lo:2,hi:3,extras:true}));

  // The apron is flush with soil by the reserved foundations. The world samples
  // the generated grade for each pad fixture before the solver is constructed.
  if(city){
    for(const x of [-6.22,1.98,10.18])hoarding(x,8.38,0,0);
    for(const x of [-10.4,-2.14,5.94])safetyDrum(x,8.47,0);
    safetyCone(-4.42,8.36,0);safetyCone(3.77,8.42,0);safetyCone(11.94,8.38,0);
    hoarding(-15.8,.28,pi/2,-.02);safetyDrum(-15.8,-1.5,-.02);
    hoarding(15.06,-1.97,-pi/2,-.02);safetyCone(15.06,.21,-.02)
  }
  for(const [x,y,a] of [[-6,17.16,0],[6.4,17.16,0],[17.35,-3.41,pi/2],[-22.4,-6.53,pi/2],[-12.8,-15.39,0],[fleet?11.1:9.1,-15.48,0]]){
    single('barrier',x,y,a,Z,()=>lift(()=>barrier(0,0,0),.02))
  }
  for(const [x,y] of [[-8.12,17.14],[-3.9,17.22],[4.34,17.18],[8.4,17.11],[17.3,-1.33],[17.46,fleet?.15:4.78],[-22.48,-4.46],[-22.48,-8.57],[-14.87,-15.4],[fleet?12.6:11.3,-15.38]])safetyCone(x,y);
  for(const [x,y,a] of [[17.27,fleet?9.43:8.43,pi/2],[-22.4,3.9,-pi/2],[.43,-15.27,pi],[-15.2,17.33,pi],[-32.91,-9.5,pi/2],[31.8,2.51,-pi/2],[-5.2,-28.78,pi],[7.5,-28.79,pi]])bench(x,y,a);
  for(const [x,y] of [[-11.62,17.77],[18.05,fleet?8.63:6.4],[31.71,-7.8],[-33.1,-7.4],[-22.1,.08],[-15.54,-28.61],[4.44,-28.75]])standpipe(x,y);
  postAt(13.8,17.9,pi);postAt(-18.9,-15.6,0);postAt(31.89,13.5,-pi/2);postAt(-33.02,2.03,pi/2);
  for(const [x,y,a] of [[10.46,17.93,pi],[11.16,17.93,pi],[31.93,11.57,-pi/2],[-33.02,-.28,pi/2],[-2.4,-28.77,pi]])paper(x,y,a);
  for(const [x,y] of [[15.2,17.71],[-20.6,17.8],[31.89,15.18],[-33.1,15.27],[17.78,-14.92],[-17.26,-28.68],[13.25,-28.78],[17.48,10.23],[-22.4,5.66]])basketAt(x,y);
  for(const [x,y,a,sign] of [[31.89,-2.49,-pi/2,'PIER AVE'],[31.92,8.39,-pi/2],[-32.92,3.64,pi/2,'MILL ST'],[-32.92,-3.38,pi/2],[-12.4,-28.89,pi,'MERCER ST'],[11.06,-28.9,pi],[17.42,-11.46,pi/2,'FRONT ST'],[-22.07,11.58,-pi/2,'FRONT ST'],[17.73,15.54,pi,'PIER AVE'],[-22.24,-13.62,0,'MILL ST']])lamp(x,y,a,sign);
  for(const x of [-1.62,0,1.62])bollard(x,17.69);
  for(const y of [-9.33,-7.52,12.91])bollard(17.74,y);
  for(const x of [-7.3,-5.63,4.7,fleet?3.17:6.34])bollard(x,-15.7);
  for(const y of [7.64,9.15,-2.14])bollard(-22.4,y);
  for(const [x,y,a] of [[31.75,-11.22,pi/2],[-32.97,7.87,-pi/2],[-8.77,-28.78,0],[.76,-28.76,0],[14.22,-15.5,0],[-18.85,17.55,0]])hoarding(x,y,a);
  // Street covers and storm drains are flush with the paving.
  for(const [x,y] of [[22.61,-9.12],[-27.81,6.86],[-7.34,-23.62],[8.42,21.21]]){
    drum(x,y,-.019,.42,.006,0x393c3a,24);drum(x,y,-.013,.357,.003,0x56544d,24);
    for(let k=-3;k<=3;k++)for(let j=-3;j<=3;j++)if(j*j+k*k<12)box(x+j*.09,y+k*.09,-.009,.065,.042,.003,0x353732)
  }
  for(const [x,y] of [[19.1,11.45],[19.1,-12.1],[-23.69,-10.14],[-23.69,9.48]]){
    box(x,y,-.016,.465,.87,.008,0x453f36);for(let i=0;i<10;i++)box(x,y-.35+i*.078,-.011,.41,.037,.006,0x242622)
  }
  // Midrise blocks behind the terraces, then towers out to the haze. The two avenues stay open.
  const stoneTones=[0x8f7f70,0x9a8a74,0x7c5a4c,0x86705f,0xa39680,0x74665e,0x8b8f8c],towerTones=[0x9a927f,0x7d8b90,0x8a857a,0x6f7f86,0xa39a86,0x78756f];
  function blocks(x0,x1,y0,y1,rows,lo,hi,tones,detail,tanks){
    const D=(y1-y0)/rows;
    for(let r=0;r<rows;r++){
      let x=x0;
      while(x<x1-3.5){
        const w=Math.min(x1-x,mix(8,15)),h=mix(lo,hi)*(1+.22*r);
        const style=h>34?pick([1,1,4,2,0]):chance(.2)?1:0;
        skyline(x+w/2,y0+D*(r+.5),Z,w-.5,D-mix(.6,2),h,pick(tones),style,detail&&r<2);
        if(tanks&&style===0&&chance(.55))miniTank(x+w*mix(.3,.7),y0+D*(r+.25),Z+h,1.35);
        x+=w
      }
    }
  }
  for(const s of [-1,1])at(s>0?49:-49.9,1,-s*pi/2,()=>{blocks(-25,25.2,0,14,1,17,27,stoneTones,true,true);blocks(-26,26,17,69,3,24,46,towerTones,true,false)});
  at(0,-48.8,pi,()=>blocks(-20,20,0,13,1,12,18,stoneTones,true,true));
  at(0,-77,pi,()=>blocks(-104,104,0,34,2,18,38,towerTones,true,false));
  for(const s of [-1,1])at(s*36,-33,pi,()=>blocks(s>0?-60:-1,s>0?1:60,1,28,2,12,25,stoneTones,true,true));
  // Trees are kept off the drive and away from destructible storefronts.
  for(const [i,[x,y,s]] of [[34,17,.88],[-35.58,17.05,1.02],[34,-15,.79],[-35.6,-15,.94],[-20,-30,.84],[15.5,-30.22,.79],[-40,17.2,1],[41,17.23,.94],[-45,-15.18,1],[45,-15.33,.88]].entries()){
    plane(x,y,Z+.012,1.55,1.55,0x625748,9);
    tree(x,y,s,i%3,2850)
  }
  // Return walls also close the sides visible from a high oblique orbit.
  for(const [x,y1] of [[-96,71],[96,62]]){
    const s=Math.sign(x);
    box(x-s*.13,(36.4+y1)*.5,-1.13,.255,y1-36.4,2.5,0x807761,2);
    for(let y=37.1;y<y1-.3;y+=2.8){
      box(x+s*.051,y,-.85,.23,.25,1.86,0x554335,9);
      box(x+s*.16,y,-.29,.08,.28,.11,0x595d56)
    }
  }
  const harbor=buildHarbor({seed,district}),start=vertices.length/10;
  const v=new Float32Array(vertices.length+harbor.vertices.length),ix=new Uint32Array(indices.length+harbor.indices.length);
  v.set(vertices);v.set(harbor.vertices,vertices.length);ix.set(indices);
  for(let k=0;k<harbor.indices.length;k++)ix[indices.length+k]=start+harbor.indices[k];
  const animated=harbor.animated.filter(o=>o.name==="tug").map(o=>({...o,first:start+o.first}));
  return {vertices:v,indices:ix,parcels,fixtures,animated}
}
