/* Earthworks crane. See Tools/rig6.py for the deterministic bake.
 * Packed vertex output: XYZ metres, outward normal, sRGB [0,1], rig slot.
 * Render one indexed CCW triangle list using matrices[uint(slot)].
 * All frames are right-handed, Z up. Matrices are column-major.
 */
// The compact bake predates a drivable crane. Rebind its two groups of
// 50 steel shoes and rubber pads at load time. Offsets are the four groups
// baked by Tools/rig6.py from machine.json. Preserve the original binary.
const bakedSlots=23;
export const rigSlots=123;
const trackLength=7.2+.9*Math.PI,spacing=trackLength/50;
function loop(t,out,offset){
  t-=trackLength*Math.floor(t/trackLength);
  let x,z;
  if(t<3.6){x=t-1.8;z=0}
  else if((t-=3.6)<Math.PI*.45){x=1.8+.45*Math.sin(t/.45);z=.45*(1-Math.cos(t/.45))}
  else if((t-=Math.PI*.45)<3.6){x=1.8-t;z=.9-.022*Math.sin(2*Math.PI*t/3.6)**2}
  else{t-=3.6;x=-1.8-.45*Math.sin(t/.45);z=.45*(1+Math.cos(t/.45))}
  out[offset]=x;out[offset+1]=z;
}
function pad(p,i,d){
  loop((i+.05)*spacing-d,p,0);loop((i+.95)*spacing-d,p,2);
  const x=p[2]-p[0],z=p[3]-p[1],r=1/Math.sqrt(x*x+z*z);
  p[0]=(p[0]+p[2])*.5;p[1]=(p[1]+p[3])*.5;p[2]=x*r;p[3]=z*r
}
function bindTracks(v){
  if(v.length<27144*10)throw Error('Crane is missing its undercarriage');
  const q=new Float64Array(4);
  for(const [start,count,sign] of [[11944,72,-1],[15544,80,-1],[19544,72,1],[23144,80,1]]){
    for(let i=0;i<50;i++){
      pad(q,i,0);
      const [u,h,c,s]=q,k=start+i*count;
      for(let j=k*10;j<(k+count)*10;j+=10){
        if(v[j+9]!==0||Math.abs(v[j+1]-sign*1.2)>.36)
          throw Error('Incompatible Crane RIG6 shoe topology');
        const x=v[j]-u,z=v[j+2]-h,nx=v[j+3],nz=v[j+5];
        v[j]=x*c+z*s;v[j+1]-=sign*1.2;v[j+2]=-x*s+z*c;
        v[j+3]=nx*c+nz*s;v[j+5]=-nx*s+nz*c;
        v[j+9]=bakedSlots+i+(sign>0?50:0)
      }
    }
  }
}
export async function loadRig(url = new URL('./rig6.bin', import.meta.url)) {
  const res = await fetch(url);
  if (!res.ok) throw Error('Crane mesh HTTP ' + res.status);
  const stream = res.body.pipeThrough(new DecompressionStream('deflate'));
  return decodeRig(await new Response(stream).arrayBuffer());
}

// The optional decode API accepts the inflated ArrayBuffer for offline tools.
export function decodeRig(raw) {
  const dv = new DataView(raw);
  const nv = dv.getUint32(4,true), ni = dv.getUint32(8,true);
  if (dv.getUint32(0,false)!==0x52494736 || dv.getUint32(12,true)!==bakedSlots ||
      nv>1e6 || ni>6e6 || ni%3 || raw.byteLength<16+12*nv+ni)
    throw Error('Invalid crane geometry');
  const vertices = new Float32Array(nv*10), indices = new Uint32Array(ni);
  let k=16;
  for(let i=0;i<nv;i++,k+=12){
    const j=10*i, slot=dv.getUint8(k+11);
    if(slot>=bakedSlots) throw Error('Crane bone out of range');
    const cx=(slot===2||slot===18||slot===19)?5.75:0;
    vertices[j]=dv.getInt16(k,true)*.0002+cx;
    vertices[j+1]=dv.getInt16(k+2,true)*.0002;
    vertices[j+2]=dv.getInt16(k+4,true)*.0002;
    let x=dv.getInt8(k+6)/127, y=dv.getInt8(k+7)/127;
    const z=1-Math.abs(x)-Math.abs(y);
    if(z<0){
      const ox=x;
      x=(1-Math.abs(y))*(x<0?-1:1);
      y=(1-Math.abs(ox))*(y<0?-1:1);
    }
    const f=1/Math.sqrt(x*x+y*y+z*z);
    vertices[j+3]=x*f; vertices[j+4]=y*f; vertices[j+5]=z*f;
    vertices[j+6]=dv.getUint8(k+8)/255;
    vertices[j+7]=dv.getUint8(k+9)/255;
    vertices[j+8]=dv.getUint8(k+10)/255;
    vertices[j+9]=slot;
  }
  let last=0;
  for(let i=0;i<ni;i++){
    let v=0,s=0,b;
    do {
      if(s>28) throw Error('Invalid crane index encoding');
      b=dv.getUint8(k++); v|=(b&127)<<s; s+=7;
    } while(b&128);
    last+=(v>>>1)^-(v&1);
    if(last<0||last>=nv)throw Error('Crane index out of range');
    indices[i]=last;
  }
  if(k!==raw.byteLength)throw Error('Unexpected crane payload length');
  bindTracks(vertices);
  return Object.assign(createRigPose(),{vertices,indices});
}

const plus=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,f)=>[a[0]*f,a[1]*f,a[2]*f];
const length=a=>Math.sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2]);
const unit=a=>mul(a,1/(length(a)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const point=a=>a?.x===undefined?a:[a.x,a.y,a.z];
const zero=[0,0,0], up=[0,0,1], forward=[1,0,0], left=[0,1,0];

export function createRigPose(){
  const matrices=new Float32Array(16*rigSlots);
  function basis(i,x,y,z,p){
    const o=16*i;
    for(let t=0;t<3;t++){
      matrices[o+t]=x[t]; matrices[o+t+4]=y[t];
      matrices[o+t+8]=z[t]; matrices[o+t+12]=p[t];
    }
    matrices[o+15]=1;
  }
  basis(0,forward,left,up,zero);
  function segment(i,a,b){
    const d=minus(b,a), n=unit(d);
    const x=unit(cross(Math.abs(n[2])>.8?left:up,n));
    basis(i,x,cross(n,x),d,a);
  }
  const q=new Float64Array(4);
  let oldL,oldR,oldP,oldB;
  function tracks(L,R,p,b){
    if(L===oldL&&R===oldR&&p===oldP&&b===oldB)return;
    oldL=L;oldR=R;oldP=p;oldB=b;
    const c=Math.cos(p),s=Math.sin(p),cr=Math.cos(b),sr=Math.sin(b);
    // The slewing ring remains level. The lower carriage seats against
    // the fitted contact plane underneath it, preserving the hoist anchor.
    const X=[c,0,s],Y=[-s*sr,cr,c*sr],Z=[-s*cr,-sr,c*cr];
    basis(0,X,Y,Z,zero);
    for(let i=0;i<100;i++){
      const side=i<50?-1.20:1.20;
      pad(q,i%50,i<50?L:R);
      const at=(bakedSlots+i)*16;
      for(let j=0;j<3;j++){
        matrices[at+j]=X[j]*q[2]+Z[j]*q[3];
        matrices[at+4+j]=Y[j];
        matrices[at+8+j]=Z[j]*q[2]-X[j]*q[3];
        matrices[at+12+j]=X[j]*q[0]+Y[j]*side+Z[j]*q[1]
      }
      matrices[at+15]=1
    }
  }
  function update({slew=0,angle=43*Math.PI/180,tip,ball,cable=7.05,guide22=null,
                   trackLeft=0,trackRight=0,carrierPitch=0,carrierRoll=0}={}){
    tracks(trackLeft,trackRight,carrierPitch,carrierRoll);
    const c=Math.cos(slew), s=Math.sin(slew);
    const x=[c,s,0], y=[-s,c,0];
    const house=(u,v,w)=>[u*c-v*s,u*s+v*c,w];
    const foot=house(1.45,0,1.63);
    const cp=Math.cos(angle), sp=Math.sin(angle);
    const bx=house(cp,0,sp), bz=house(-sp,0,cp);
    const boom=(u,v,w)=>plus(foot,house(u*cp-w*sp,v,u*sp+w*cp));
    basis(1,x,y,up,zero);
    basis(2,bx,y,bz,foot);
    const head=point(tip)??boom(11.5,0,0);
    const center=point(ball)??minus(head,[0,0,cable]);
    const guide=point(guide22);
    const ray=minus(guide||head,center), dist=length(ray);
    const axis=dist>1e-6?mul(ray,1/dist):up;
    const right=unit(cross(Math.abs(axis[2])<.2?up:y,axis));
    basis(3,right,cross(axis,right),axis,center);
    for(let i=0;i<2;i++){
      const a=i?1:-1;
      const top=house(-1.30,.48*a,4.95);
      segment(4+i,top,boom(10.72,.48*a,.42));
      segment(6+i,house(i?-.92:-.12,.26*a,1.82),top);
    }
    // Keep the end fitting on the ball. When the C++ unilateral constraint
    // unloads, bend the line into a gravity-aligned arc of the paid-out length.
    const cut=Math.min(.875,dist*.8), end=plus(center,mul(axis,cut));
    if(guide){
      // Split the existing eight spans at the physical edge guide. Keep
      // both endpoints on their fittings and leave the drawn topology fixed.
      const a=minus(guide,head),b=minus(end,guide),l=length(a);
      const split=Math.min(7,Math.max(1,Math.round(8*l/Math.max(.001,l+length(b)))));
      let previous=head;
      for(let i=1;i<=8;i++){
        const p=i<=split?plus(head,mul(a,i/split)):plus(guide,mul(b,(i-split)/(8-split)));
        segment(7+i,previous,p);previous=p
      }
    }else{
    const chord=Math.max(.00001,dist-cut);
    const slack=Math.max(0,cable-dist);
    const down=minus(mul(axis,axis[2]),up);
    const bow=length(down)>.01?unit(down):unit(cross(y,axis));
    let sag=0;
    if(slack>.0002){
      let lo=0,hi=chord+slack;
      for(let i=0;i<13;i++){
        const h=(lo+hi)*.5;
        let arc=0;
        for(let j=0;j<4;j++){
          const rise=h*(7-2*j)/16;
          arc+=2*Math.sqrt(chord*chord/64+rise*rise);
        }
        if(arc<chord+slack)lo=h;else hi=h;
      }
      sag=(lo+hi)*.5;
    }
    let previous=head;
    for(let i=1;i<=8;i++){
      const t=i/8;
      const p=i===8?end:plus(plus(head,mul(axis,-chord*t)),mul(bow,4*sag*t*(1-t)));
      segment(7+i,previous,p);
      previous=p;
    }

    }

    // Visual drum/sheave rotations derived from actual payout. Each part
    // keeps its original local axis. Angles are not integrated by the view.
    function wheel(i,frame,pos,u,v,a,local){
      const ca=Math.cos(a),sa=Math.sin(a);
      const U=plus(mul(u,ca),mul(v,sa)), V=minus(mul(v,ca),mul(u,sa));
      const pt=frame(pos,0,local);
      basis(i,U,y,V,minus(pt,plus(mul(U,pos),mul(V,local))));
    }
    const payout=cable-7.05;
    const back=house(-1.30,0,4.95);
    const travel=length(minus(boom(10.72,0,.42),back))-10.8;
    wheel(16,house,-.12,x,up,-payout/.215,1.82);
    wheel(17,house,-.92,x,up,-travel/.215,1.82);
    wheel(18,boom,11.5,bx,bz,-payout/.243,0);
    wheel(19,boom,10.30,bx,bz,-payout/.0945,.42);
    wheel(20,house,-1.30,x,up,-travel/.18,4.95);
    const deflector=boom(10.30,0,.5145);
    segment(21,house(-1.3,0,5.13),deflector);
    segment(22,deflector,boom(11.5,0,.243));
    return matrices;
  }
  update();
  return {matrices,update};
}
