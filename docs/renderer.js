import {dress22} from "./edge22.js";
import {frames22} from './frames22.js';
import {cabRenderer20} from './cab20.js';
import {windscreen19} from './driverView19.js';
import {makeFilm} from './film18.js';
import {spallBatch23} from './shards23.js';
import {shadowSchedule21} from './pacing21.js';
import {createDrums16} from './drums16.js';
import {bindStreet,indexedStreet} from './street_skin.js';
import {partitionYard,planes,drawVisible,visible} from './district.js';
import {loadRig} from './rig6.js';
import {buildYard} from './yard.js';
import {createEffects} from './effects.js';
import {createSensors} from './sensors15.js';
const actorCode={excavator:6,dozer:7,crane:8,truck:9,truck2:19,grader:10};

export const vec=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=a=>{let s=1/Math.hypot(...a);return a.map(v=>v*s)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function frame(m,offset,eye,aim,x,y,ortho=false,roll=0) {
  const forward=unit(vec(aim,eye,-1)),r0=unit(cross(forward,Math.abs(forward[2])>0.99999999?[0,1,0]:[0,0,1])),u0=cross(r0,forward),right=roll?r0.map((v,i)=>v*Math.cos(roll)-u0[i]*Math.sin(roll)):r0,up=cross(right,forward);
  const near=ortho?.1:.14,far=ortho?168:280,invZ=(ortho?1:far)/(far-near);
  for(let i=0;i<3;i++){
    const at=offset+4*i;
    m[at]=right[i]/x;m[at+1]=up[i]/y;m[at+2]=forward[i]*invZ;m[at+3]=ortho?0:forward[i];
  }
  m.set([-dot(eye,right)/x,-dot(eye,up)/y,(-dot(eye,forward)-near)*invZ,ortho?1:-dot(eye,forward)],offset+12);
  if(!ortho){m.set(right,36);m[39]=x;m.set(up,40);m[43]=y;m.set(forward,44);}
}

// One shared directional light, one orthographic atlas and one render target.
// Each machine has a small pose buffer. Swapping drivers requires no GPU rebuild.
export function siteMatrix(m,{x=0,y=0,z=0,yaw=0}={}){
 const c=Math.cos(yaw),s=Math.sin(yaw);
 m.set([c,s,0,0,-s,c,0,0,0,0,1,0,x,y,z,1]);return m;
}
// Apply the scene transform to crane joints just once per update. The baked rig
// restores all movable slots on every update, but slot 0 is immutable.
export function sitePose(dst,src,site){
 const c=site[0],s=site[1];
 for(let i=0;i<src.length;i+=4){
  const x=src[i],y=src[i+1],w=src[i+3];
  dst[i]=c*x-s*y+w*site[12];dst[i+1]=s*x+c*y+w*site[13];
  dst[i+2]=src[i+2]+w*site[14];dst[i+3]=w;
 }
 return dst;
}
// The exact bounds of each rigid slot are computed once. At runtime, transform
// the slot boxes (including cables and hydraulic cylinders) and union them.
export function slotBoxes(vertices){
 const boxes=[];
 for(let i=0;i<vertices.length;i+=10){
  const id=vertices[i+9],o=boxes[id]??(boxes[id]=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity]);
  for(let j=0;j<3;j++){const t=vertices[i+j];if(t<o[j])o[j]=t;if(t>o[3+j])o[3+j]=t;}
 }
 const live=[];
 boxes.forEach((b,id)=>{
   for(let i=0;i<3;i++){b[i+3]=(b[i+3]-b[i])*.5;b[i]+=b[i+3]}
   live.push([...b,16*id]);
 });
 return live;
}
export function worldBox(box,slots,m){
 const lo=box.center,hi=box.extent;
 lo.fill(Infinity);hi.fill(-Infinity);
 for(const b of slots){
  for(let j=0;j<3;j++){
   const k=b[6]+j,a=m[k],c=m[k+4],d=m[k+8];
   const h=m[k+12]+a*b[0]+c*b[1]+d*b[2],r=Math.abs(a)*b[3]+Math.abs(c)*b[4]+Math.abs(d)*b[5];
   if(h-r<lo[j])lo[j]=h-r;if(h+r>hi[j])hi[j]=h+r;
  }
 }
 for(let j=0;j<3;j++){hi[j]=(hi[j]-lo[j])*.5;lo[j]+=hi[j];hi[j]+=.01;}
 return box;
}
export function projectPoint(m,rect,p){
 const x=p[0],y=p[1],z=p[2],w=m[3]*x+m[7]*y+m[11]*z+m[15];
 if(w<.14||w>280)return null;
 const u=(m[0]*x+m[4]*y+m[8]*z+m[12])/w,v=(m[1]*x+m[5]*y+m[9]*z+m[13])/w;
 if(Math.max(Math.abs(u),Math.abs(v))>1)return null;
 return [rect.left+rect.width*.5*(1+u),rect.top+rect.height*.5*(1-v)];
}
// Travel front to back through the visible pad, then bisect the first crossing.
// Input and output are CSS pixels, independent of dynamic render scale and DPR.
export function pickBed(m,rect,cx,cy,surface){
 if(!surface||!rect.width||!rect.height)return null;
 const u=(2*(cx-rect.left)/rect.width-1)*m[39],v=(1-2*(cy-rect.top)/rect.height)*m[43];
 if(Math.abs(u)>m[39]+1e-6||Math.abs(v)>m[43]+1e-6)return null;
 const x=m[32],y=m[33],z=m[34];
 const a=m[44]+u*m[36]+v*m[40],b=m[45]+u*m[37]+v*m[41],c=m[46]+u*m[38]+v*m[42];
 let near=.14,far=280;
 for(const [origin,d] of [[x,a],[y,b]]){
  if(Math.abs(d)<1e-10){if(Math.abs(origin)>14)return null;continue}
  const t=(-14-origin)/d,h=(14-origin)/d;
  near=Math.max(near,Math.min(t,h));far=Math.min(far,Math.max(t,h));
 }
 if(near>=far)return null;
 const gap=t=>z+c*t-surface(x+a*t,y+b*t);
 let prior=near;
 const count=Math.max(1,Math.ceil((far-near)*Math.max(Math.abs(a),Math.abs(b))/.035));
 if(gap(near)<0)return null;
 for(let i=1;i<=count;i++){
  let t=near+(far-near)*i/count;
  if(gap(t)<=0){
   for(let n=0;n<19;n++){
    const h=(prior+t)*.5;if(gap(h)<0)t=h;else prior=h;
   }
   const px=x+a*t,py=y+b*t;
   return [px,py,surface(px,py)];
  }
  prior=t;
 }
 return null;
}

// Clip finish profiles against the actual exterior fracture paths once, at
// construction time. Every vertex keeps the backing shard ID. The sill, sash
// and cornice consequently break along exactly the same seams as their host.
export function cutFinishes(p,lot){
 if(!lot || lot.mode===2)return new Float32Array();
 const stream=p.mesh,parts=p.bodies,faces=[],out=[];
 for(let i=0;i<stream.length;i+=36){
  if(stream[i+11]!==0||stream[i+4]>-.999999||stream[i]!==0||stream[i+2]!==0)continue;
  const id=stream[i+9],at=id*12,y=parts[at+1]+stream[i+1];
  // Do not attach a second facade to the rear frame or to rotated slabs.
  if(Math.abs(parts[at+7]-1)>1e-5||y>3.345||y<2.9)continue;
  const x=stream[i+18],z=stream[i+19];
  const f=faces[id]??(faces[id]={id,kind:parts[at+8],front:stream[i+1],ring:[],x0:x,x1:x,z0:z,z1:z});
  f.ring.push([x,z]);
  f.x0=Math.min(x,f.x0);f.x1=Math.max(x,f.x1);
  f.z0=Math.min(z,f.z0);f.z1=Math.max(z,f.z1);
 }
 function clip(ring,axis,side,value){
  const dst=[];let a=ring.at(-1),da=(a[axis]-value)*side;
  for(const b of ring){
   const db=(b[axis]-value)*side;
   if((da<0)!==(db<0)){
    const h=da/(da-db);dst.push([a[0]+h*(b[0]-a[0]),a[1]+h*(b[1]-a[1])]);
   }
   if(db>=0)dst.push(b);a=b;da=db;
  }
  return dst;
 }
 function attach(f,poly,d,k,shade){
  const ox=parts[f.id*12],oz=parts[f.id*12+2],back=f.front+.002,front=f.front-d;
  const vertex=(p,y,nx,ny,nz)=>out.push(p[0]-ox,y,p[1]-oz,nx,ny,nz,p[0],p[1],k,f.id,shade,4);
  const n=poly.length,mid=[0,0];
  for(const a of poly){mid[0]+=a[0]/n;mid[1]+=a[1]/n;}
  for(let j=0;j<n;j++){
   const a=poly[j],b=poly[(j+1)%n],dx=b[0]-a[0],dz=b[1]-a[1];
   const len=Math.hypot(dx,dz);if(len<.00005)continue;
   vertex(mid,front,0,-1,0);vertex(a,front,0,-1,0);vertex(b,front,0,-1,0);
   const nx=dz/len,nz=-dx/len;
   vertex(a,front,nx,0,nz);vertex(a,back,nx,0,nz);vertex(b,front,nx,0,nz);
   vertex(b,front,nx,0,nz);vertex(a,back,nx,0,nz);vertex(b,back,nx,0,nz);
  }
 }
 const facesByKind=[[],[],[],[],[]];
 for(const f of faces)if(f&&f.ring.length>=3)facesByKind[f.kind].push(f);
 const infill=[...facesByKind[0],...facesByKind[1],...facesByKind[4]];
 function trim(group,x,z,w,h,d,k,shade=1){
  const x0=x-w*.5,x1=x+w*.5,z0=z-h*.5,z1=z+h*.5;
  for(const f of group){
   if(f.x0>=x1||f.x1<=x0||f.z0>=z1||f.z1<=z0)continue;
   let r=f.ring;
   if(f.x0<x0)r=clip(r,0,1,x0);if(r.length<3)continue;
   if(f.x1>x1)r=clip(r,0,-1,x1);if(r.length<3)continue;
   if(f.z0<z0)r=clip(r,1,1,z0);if(r.length<3)continue;
   if(f.z1>z1)r=clip(r,1,-1,z1);if(r.length>=3)attach(f,r,d,k,shade);
  }
 }
 const {floors,bays}=lot,span=bays===4?2.16:2.36,left=9.48-bays*span*.5;
 const [,lintel,piers,glass]=facesByKind;
 const stone=5,trimMetal=6,frame=7,accent=8;
 for(let floor=0;floor<floors;floor++){
  const start=floor*3.12,roof=start+3.12,top=floor===floors-1;
  for(let i=0;i<=bays;i++){
   const x=left+i*span;
   trim(piers,x,start+2.579,.505,.128,.064,stone);
   trim(piers,x,start+2.469,.46,.059,.033,stone,.84);
   if(!floor){
    trim(piers,x,.157,.501,.285,.084,stone,.69);
    trim(piers,x,.342,.499,.058,.068,stone,.89);
   }
  }
  for(let bay=0;bay<bays;bay++){
   const x=left+(bay+.5)*span,w=span-.52;
   if(floor||bay!==Math.floor(bays/2)){
    // Deep set sash pockets, a central meeting rail and a narrow top light.
    for(const direction of [-1,1]){
     const u=x+direction*w*.25;
     for(const sign of [-1,1])trim(glass,u+sign*(w*.25-.051),start+1.87,.063,1.545,.077,frame);
     trim(glass,u,start+1.84,w*.5-.047,.067,.089,frame);
     trim(glass,u,start+2.607,w*.5-.047,.078,.080,frame);
     trim(glass,u,start+1.136,w*.5-.047,.076,.083,frame);
     trim(glass,u,start+2.234,.025,.708,.039,frame,.86);
    }
    trim(infill,x,start+1.018,w-.027,.086,.157,stone);
    trim(infill,x,start+.945,w-.089,.046,.074,stone,.80);
   }
   if(!floor)trim(infill,x,.145,w-.028,.256,.107,stone,.76);
   // Pressed-metal cornice with individual raised dentils and a drip edge.
   trim(lintel,x,roof-.385,span-.024,.068,.057,stone,.88);
   trim(lintel,x,roof-.071,span-.018,.117,top?.188:.073,top?trimMetal:stone);
   trim(lintel,x,roof-.158,span-.021,.053,top?.125:.045,top?accent:stone,.82);
   if(top){
    trim(lintel,x,roof-.256,span-.025,.141,.032,trimMetal,.83);
    for(let j=-4;j<=4;j++)trim(lintel,x+j*span/9,roof-.247,.097,.104,.091,accent);
   }
  }
 }
 return new Float32Array(out);
}

// The enclosing original geometry hides the internal faces until a shard
// separates. Partition it once instead of regenerating the mesh on impact.
export function batchStone(stream){
 let skin=0;
 for(let j=11;j<stream.length;j+=36)if(stream[j]!==1)skin+=36;
 let a=0,b=skin,first=0;
 const packed=new Float32Array(stream.length);
 for(let i=36;i<=stream.length;i+=36){
  const core=stream[i-25]===1;
  if(i===stream.length||core!==(stream[i+11]===1)){
   packed.set(stream.subarray(first,i),core?b:a);
   if(core)b+=i-first;else a+=i-first;first=i;
  }
 }
 return {packed,skin:skin/12};
}

// A hidden fracture face is always between two pieces from one parent. Show
// the full cut of that member when its first piece detaches. Store spans once
// and bridge the smallest gaps if a collapse makes the draw list too long.
export function fractureSpans(packed,skin,bodies){
 const spans=[];
 for(let t=skin;t<packed.length/12;t+=3){
  const id=bodies[packed[t*12+9]*12+10],last=spans.at(-1);
  if(last&&last.id===id)last.end=t+3;
  else spans.push({id,first:t,end:t+3});
 }
 return spans;
}
export function exposedSpans(b){
 const p=b.source,parts=p.bodies,open=b.open;
 const runs=[{first:0,end:b.skin}];
 if(p.state.broken){
  open.fill(0);
  for(let j=0;j<parts.length;j+=12)if(parts[j+9])open[parts[j+10]]=1;
  for(const span of b.spans)if(open[span.id]){
   const last=runs.at(-1);
   if(span.first-last.end<=720)last.end=span.end;
   else runs.push({first:span.first,end:span.end});
  }
  while(runs.length>7){
   let k=1,gap=Infinity;
   for(let j=1;j<runs.length;j++){
    const d=runs[j].first-runs[j-1].end;
    if(d<gap){k=j;gap=d;}
   }
   runs[k-1].end=runs[k].end;runs.splice(k,1);
  }
 }
 b.mesh.n=0;
 for(const s of runs)b.mesh.n+=s.end-s.first;
 b.mesh.runs=runs;
}

export async function makeRenderer(canvas,report,targetSize=null,machine='crane',initialDistrict=undefined){
 const earth=machine!=='crane',sandbox=machine==='sandbox',demolition=!earth||sandbox;
 if(!navigator.gpu) throw Error('WebGPU is unavailable. Open this address in a current hardware-accelerated Chrome browser on a desktop computer.');
 const gpu=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
 if(!gpu) throw Error('No WebGPU adapter is available. Check graphics acceleration and reopen the yard.');
 const dev=await gpu.requestDevice(),q=dev.queue,screen=navigator.gpu.getPreferredCanvasFormat(),fmt='rgba16float';
 const ctx=canvas.getContext('webgpu');
 dev.addEventListener('uncapturederror',e=>report(e.error.message));
 dev.lost.then(v=>report('The GPU connection closed. Reload this tab. '+v.message));
 ctx.configure({device:dev,format:screen,alphaMode:'opaque',usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.COPY_SRC});
 const T=GPUTextureUsage,B=GPUBufferUsage,S=GPUShaderStage;
 function buffer(size,usage,data){const b=dev.createBuffer({size,usage:usage|B.COPY_DST});if(data)q.writeBuffer(b,0,data);return b}
 function geom(g){return {v:buffer(g.vertices.byteLength,B.VERTEX,g.vertices),i:buffer(g.indices.byteLength,B.INDEX,g.indices),n:g.indices.length}}
 const tex=(w,h,format,flags=T.RENDER_ATTACHMENT,samples=1,levels=1)=>dev.createTexture({size:[w,h],format,usage:flags,sampleCount:samples,mipLevelCount:levels});
 const fetchText=async name=>{const r=await fetch(name);if(!r.ok)throw Error('Missing '+name);return r.text()};
 async function stoneTexture(file){
  const res=await fetch(file),d=new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const map=tex(512,512,'rgba8unorm',T.COPY_DST|T.TEXTURE_BINDING,1,10);
  let off=0;
  for(let l=0,n=512;l<10;l++,n>>=1){q.writeTexture({texture:map,mipLevel:l},d,{offset:off,bytesPerRow:n*4},[n,n]);off+=4*n*n;}
  if(off!==d.length)throw Error('Incomplete texture data, '+file);
  return map.createView();
 }
 // Fully prefiltered linear data maps. Only demolition loads the scan bank.
 async function facadeMaps(path,needed){
  const size=needed?1024:1,layers=needed?(path==='facades.z'?14:16):1;
  const bank=dev.createTexture({label:'Masonry • surface and response',size:[size,size,layers],format:'rgba8unorm',usage:T.COPY_DST|T.TEXTURE_BINDING,mipLevelCount:needed?11:1});
  if(needed){
    const prefix=path.slice(0,-2);
    const pieces=await Promise.all([0,1,2,3].map(async i=>{
      const response=await fetch(prefix+'-'+i+'.bin');
      if(!response.ok)throw Error('Could not load surface detail. Check the connection and retry.');
      return response.arrayBuffer()
    }));
    const bytes=new Uint8Array(await new Response(new Blob(pieces).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
    if(bytes.length!==layers*5592404)throw Error('Incomplete masonry texture bank');
    let off=0;
    for(let layer=0;layer<layers;layer++)for(let mip=0,w=size;w;mip++,w>>=1){
      q.writeTexture({texture:bank,mipLevel:mip,origin:[0,0,layer]},bytes.subarray(off,off+w*w*4),{bytesPerRow:w*4},[w,w,1]);
      off+=w*w*4;
    }
  }
  return bank.createView({dimension:'2d-array'});
 }
 const types=sandbox?['excavator','dozer','crane','truck','truck2','grader']:[machine];
 const loadKind=async k=>k==='truck2'?(await import('./fleetRig15.js')).createSecondTruckRig():
  k==='grader'?(await import('./fleetRig15.js')).createGraderRig():k==='truck'?(await import('./truckRig.js')).createTruckRig():k==='crane'?loadRig():(await import('./rig7.js')).loadRig7(k);
 const stone=path=>demolition?stoneTexture(path):tex(1,1,'rgba8unorm',T.TEXTURE_BINDING).createView();
 const [rigs,code,cm,cl,fxCode,facades,worksite,finish18,film]=await Promise.all([Promise.all(types.map(loadKind)),fetchText('yard.wgsl'),stone('core.bin'),stone('spall.bin'),fetchText('effects.wgsl'),facadeMaps('facades.z',demolition),facadeMaps('worksite18.z',true),fetchText('weathering18.wgsl'),fetchText('film18.wgsl').then(s=>makeFilm(dev,screen,s))]);
 const [wet,precip]=await Promise.all(['wet16.wgsl','precip16.wgsl'].map(fetchText));
 const module=dev.createShaderModule({code:code+'\n'+wet+'\n'+precip+'\n'+finish18}), info=await module.getCompilationInfo();
 const err=info.messages.filter(x=>x.type==='error');if(err.length)throw Error(err.map(m=>m.lineNum+' '+m.message).join(' '));
 const shadows=shadowSchedule21();
 const atlas=3072,shadowTex=tex(atlas,atlas,'depth32float',T.RENDER_ATTACHMENT|T.TEXTURE_BINDING);
 const shadowView=shadowTex.createView();let sun=unit([-.43,-.62,.84]);
 const data=new Float32Array(144),anchor=data.subarray(60,76),bodies=buffer(2048*48,B.STORAGE);
 const layout0=dev.createBindGroupLayout({entries:['uniform','read-only-storage','read-only-storage'].map((type,binding)=>({binding,visibility:binding?S.VERTEX:S.VERTEX|S.FRAGMENT,buffer:{type}}))});
 const rows22=frames22(dev,types.length+16);
 const actors=rigs.map((rig,i)=>{
  const uniform=i,joints=buffer(rig.matrices.byteLength,B.STORAGE);
  const group=dev.createBindGroup({layout:layout0,entries:[uniform,joints,bodies].map((b,binding)=>({binding,resource:binding?{buffer:b}:rows22.range(b)}))});
  return {rig,kind:types[i],group,joints,uniform,mesh:geom(dress22(rig,types[i])),local:types[i]==='truck'?[...slotBoxes(rig.vertices).filter(b=>b[6]<13*16),[-.8,-7.2,1.16,11.9,4.9,2.4,13*16]]:slotBoxes(rig.vertices),
    transformed:types[i]==='crane'?new Float32Array(rig.matrices.length):null,box:{center:[0,0,0],extent:[0,0,0]}};
 });
 for(const a of actors)if(a.kind==='truck'||a.kind==='truck2'){
   const ids=windscreen19(a.rig);a.cabMesh={v:a.mesh.v,i:buffer(ids.byteLength,B.INDEX,ids),n:ids.length}
 }
 const hoist=actors.find(a=>a.kind==='crane');
 const layout1=dev.createBindGroupLayout({entries:[{texture:{sampleType:'depth'}},{sampler:{type:'comparison'}},{texture:{}},{texture:{}},{sampler:{}},{texture:{viewDimension:'2d-array'}},{texture:{viewDimension:'2d-array'}}].map((a,binding)=>({...a,binding,visibility:S.FRAGMENT}))});
 const sampler=dev.createSampler({addressModeU:'repeat',addressModeV:'repeat',minFilter:'linear',magFilter:'linear',mipmapFilter:'linear',maxAnisotropy:4});
 const textures=dev.createBindGroup({layout:layout1,entries:[shadowView,dev.createSampler({compare:'less-equal',minFilter:'linear',magFilter:'linear'}),cm,cl,sampler,facades,worksite].map((resource,binding)=>({binding,resource}))});
 const normal=dev.createPipelineLayout({bindGroupLayouts:[layout0,layout1]}),depth=dev.createPipelineLayout({bindGroupLayouts:[layout0]});
 const small={arrayStride:40,attributes:[0,12,24,36].map((offset,shaderLocation)=>({shaderLocation,offset,format:shaderLocation===3?'float32':'float32x3'}))};
 const wall={arrayStride:48,attributes:[0,12,24,32].map((offset,shaderLocation)=>({shaderLocation,offset,format:['float32x3','float32x3','float32x2','float32x4'][shaderLocation]}))};
 const aa=4;
 const cab20=sandbox?await cabRenderer20(dev,fmt,aa,film,await fetchText('cab20.wgsl')):null;
 function pickCab20(e){
   const rect=canvas.getBoundingClientRect();
   return cab20?.pick((e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height)
 }
 const street={arrayStride:48,attributes:[0,12,24,36].map((offset,shaderLocation)=>({offset,shaderLocation,format:'float32x3'}))};
 function pipeline(name,d=false,capture=''){
   const sky=name==='sky';
   return dev.createRenderPipelineAsync({label:capture||name+(d?' shadow':''),layout:d?depth:normal,
    vertex:{module,entryPoint:sky?'skyV':name+(d?'D':''),buffers:sky?[]:[name==='stone'?wall:name==='decor'?street:small]},
    fragment:d?undefined:{module,entryPoint:capture||(sky?'skyF':'solid'),targets:[{format:capture?'rgba32uint':fmt}]},
    primitive:{topology:'triangle-list',cullMode:sky||name==='yard'||name==='decor'?'none':'back'},
    multisample:{count:d||capture?1:aa},
    depthStencil:{format:d?'depth32float':'depth24plus',depthCompare:sky?'less-equal':'less',depthWriteEnabled:!sky,depthBias:d?2:0,depthBiasSlopeScale:d?1.55:0}});
 }
 const weatherFX=await dev.createRenderPipelineAsync({label:'Wind, rain and wheel wakes',layout:dev.createPipelineLayout({bindGroupLayouts:[layout0]}),
  vertex:{module,entryPoint:'rainV'},fragment:{module,entryPoint:'rainF',targets:[{format:fmt,blend:{
    color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},alpha:{srcFactor:'zero',dstFactor:'one'}}}]},
  primitive:{topology:'triangle-list',cullMode:'none'},multisample:{count:aa},depthStencil:{format:'depth24plus',depthCompare:'less',depthWriteEnabled:false}});
 const drums=createDrums16(geom,q);
 const spalls23=sandbox?spallBatch23(geom,q):null;
 const sensors=createSensors(dev);
 const sensorPass=Promise.all(['rig','stone','yard','decor','sky','yard','yard'].map((name,i)=>
   pipeline(name,false,'capture'+['Rig','Stone','Yard','Decor','Sky','Props','Blade'][i])));
 const [rigP,rigZ,wallP,wallZ,siteP,siteZ,decorP,decorZ,skyP,fx,[rigS,wallS,siteS,decorS,skyS,propsS,bladeS]]=await Promise.all([pipeline('rig'),pipeline('rig',true),pipeline('stone'),pipeline('stone',true),pipeline('yard'),pipeline('yard',true),pipeline('decor'),pipeline('decor',true),pipeline('sky'),createEffects(dev,layout0,fmt,aa,fxCode,layout1,textures),sensorPass]);

 let yard,cells,identity,waterline=0,parcels=[],furniture,furnitureSource,furnitureTick=-1,streetCount=0;
 function district(settings){
   const key=settings?JSON.stringify([settings.seed,settings.district,settings.fleet]):'default';
   if(yard&&key===identity)return yard.n/3;
   const map=buildYard({...settings,city:sandbox});
   parcels=map.parcels??[];
   const source=partitionYard(map,earth);
   const replacement=geom(source);
   yard?.v.destroy();yard?.i.destroy();yard=replacement;
   cells=source.cells;waterline=source.waterline;identity=key;return yard.n/3;
 }
 district(initialDistrict);
 const terrain=earth?await (await import('./terrain.js')).createTerrain(dev,layout0,fmt,aa,shadowView,wet,worksite):null;
 let drawn=0,shadowDrawn=0,rigCount=0,stoneCount=0,spallCount=0;
 // Only the active crane has a rig. Static, falling and sleeping structures
 // each retain their own memory and local coordinate frame across restaging.
 const blocks=[];
 // Stable topology. Prop poses and normals are already in world space.
 // Upload only the union of changed float ranges, once per simulation tick.
 function streetProps(p){
   const props=p.furniture;
   if(props!==furnitureSource){
     furniture?.v.destroy();furniture?.i.destroy();
     furniture=props?.indices?.length?geom(props):undefined;
     furnitureSource=props;furnitureTick=p.clock;
   }else if(furniture&&(p.clock!==furnitureTick||props.dirty?.count)){
     const dirty=props.dirty;
     if(!dirty)q.writeBuffer(furniture.v,0,props.vertices);
     else if(dirty.count>0)q.writeBuffer(furniture.v,dirty.first*4,props.vertices,dirty.first,dirty.count);
     furnitureTick=p.clock;
   }
   if(props?.dirty)props.dirty.count=0;
 }
 function createBlock(index){
  const uniform=actors.length+index,poses=buffer(2048*48,B.STORAGE);
  const group=dev.createBindGroup({layout:layout0,entries:[uniform,hoist.joints,poses].map((b,binding)=>({binding,resource:binding?{buffer:b}:rows22.range(b)}))});
  return {group,uniform,poses,mesh:{n:0},cuts:{n:0},finish:{n:0},generation:-1,rev:-1,clock:-1,box:{center:[0,0,0],extent:[0,0,0]}};
 }
 function upload(g,stream){
  g.n=stream.length/12;if(!g.n)return;
  if(!g.v||g.v.size<stream.byteLength){
   g.v?.destroy();g.v=buffer(Math.ceil(stream.byteLength*1.12/256)*256,B.VERTEX);
  }
  q.writeBuffer(g.v,0,stream);
 }
 // A conservative sphere per detached chunk also covers the projecting trim.
 // Positions stay local to the lot, so changing sites needs no mesh rebuild.
 function bounds(b,p,anchor){
  let [x0,y0,z0]=p.bounds.min,[x1,y1,z1]=p.bounds.max;
  const margin=b.street?3.2:.26;
  x0-=margin;x1+=margin;y0-=margin;y1+=margin;z0-=margin;z1+=b.street?9:margin;
  if(p.state.broken){
   const g=p.bodies;
   for(let i=0;i<g.length;i+=12)if(g[i+9]){
    const r=b.radii[i/12],x=g[i],y=g[i+1],z=g[i+2];
    if(x-r<x0)x0=x-r;if(x+r>x1)x1=x+r;
    if(y-r<y0)y0=y-r;if(y+r>y1)y1=y+r;
    if(z-r<z0)z0=z-r;if(z+r>z1)z1=z+r;
   }
  }
  const {center:m,extent:d}=b.box,c=anchor[0],s=anchor[1],x=.5*(x0+x1),y=.5*(y0+y1);
  m[0]=anchor[12]+c*x-s*y;m[1]=anchor[13]+s*x+c*y;m[2]=anchor[14]+(z0+z1)*.5;
  d[0]=.5*(Math.abs(c)*(x1-x0)+Math.abs(s)*(y1-y0));
  d[1]=.5*(Math.abs(s)*(x1-x0)+Math.abs(c)*(y1-y0));d[2]=.5*(z1-z0);
 }
 function bindLot(b,p,lot,i,streetIndex){
  const s=p.state;
  const parcel=lot?.street?parcels[streetIndex]:null;
  if(s.generation!==b.generation||b.source!==p||b.art!==parcel){
   if(b.art!==parcel){
    b.full?.v.destroy();b.full?.i.destroy();
    b.full=parcel?geom(indexedStreet(lot,parcel)):null;
   }
   b.art=parcel;b.street=!!parcel;
   b.source=p;b.generation=s.generation;b.rev=-1;b.clock=-1;b.sleep=-1;
   if(p.bodies.byteLength>b.poses.size)throw Error('Building exceeds 2,048 rigid pieces');
   const {packed,skin}=batchStone(p.mesh);
   if(i<3&&!b.cuts.v)b.cuts.v=buffer(256*1024,B.VERTEX);
   b.skin=skin;b.spans=fractureSpans(packed,skin,p.bodies);
   b.open=new Uint8Array(s.count);b.broken=-1;
   upload(b.mesh,packed);
   const decor=b.street?bindStreet(p,lot,parcel):null;
   upload(b.finish,decor?decor.stream:cutFinishes(p,lot));
   b.radii=new Float32Array(s.count);
   for(let t=0;t<packed.length;t+=12){
    const k=packed[t+9],r=packed[t]**2+packed[t+1]**2+packed[t+2]**2;
    if(r>b.radii[k])b.radii[k]=r;
   }
   for(let j=0;j<b.radii.length;j++)b.radii[j]=Math.max(Math.sqrt(b.radii[j])+.34,decor?.radii[j]||0);
  }
  const changed=b.rev!==p.revision;
  if(changed){b.rev=p.revision;upload(b.cuts,p.cracks);}
  if(b.broken!==s.broken)exposedSpans(b);
  const poseChanged=changed||b.clock<0||b.broken!==s.broken||b.sleep!==s.sleeping||(s.broken>s.sleeping&&b.clock!==s.time);
  if(poseChanged){
   q.writeBuffer(b.poses,0,p.bodies);
   b.clock=s.time;b.sleep=s.sleeping;b.broken=s.broken;
  }
  siteMatrix(anchor,lot?.site);
  if(poseChanged||b.wx!==anchor[12]||b.wy!==anchor[13]||b.wz!==anchor[14]||b.wc!==anchor[0]||b.ws!==anchor[1]){
    bounds(b,p,anchor);b.wx=anchor[12];b.wy=anchor[13];b.wz=anchor[14];b.wc=anchor[0];b.ws=anchor[1];
  }
  // Building uniforms: palette, floors, weathering seed, is a street facade.
  data.set([i%3,lot?.floors??0,lot?.seed??0,lot&&lot.mode!==2?1:0],56);
  data[47]=100+i;
  rows22.put(b.uniform,data);
 }
 let w=0,h=0,z,zView,ms,target,quality=1;
 let rear19=null,lastRear=-999,prevCab='',side19=0;
 function makeMirrors19(){
   const view=kind=>tex(240,240,kind,T.RENDER_ATTACHMENT,aa).createView();
   return {color:view(fmt),depth:view('depth24plus'),source:[rows22.mirrorSource(),rows22.mirrorSource()]};
 }
 // A world-locked sun projection covers both kerbs, all four corners and the
 // moving crane. The depth interval also encloses the tall roof ornaments.
 const focusSun=sandbox?[0,-2,6]:earth?[1,1,2.5]:[5,1,3.7];
 frame(data,16,vec(focusSun,sun,sandbox?82:44),focusSun,sandbox?69:27.5,sandbox?62:27.5,true);
 let sizeDue=true;new ResizeObserver(()=>sizeDue=true).observe(canvas);
 function resize(){
   const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight);
   const scale=Math.min(devicePixelRatio,1.75,Math.sqrt(2170000/(canvas.clientWidth*canvas.clientHeight)))*quality;
   const nw=targetSize?.[0]??Math.max(1,Math.round(canvas.clientWidth*scale)),nh=targetSize?.[1]??Math.max(1,Math.round(nw/aspect));
   sizeDue=false;if(nw===w&&nh===h)return;
   canvas.width=w=nw;canvas.height=h=nh;
   if(targetSize){target?.destroy();target=tex(w,h,screen)}
   z?.destroy();ms?.destroy();z=tex(w,h,'depth24plus',T.RENDER_ATTACHMENT,aa);zView=z.createView();
   if(aa>1)ms=tex(w,h,fmt,T.RENDER_ATTACHMENT,aa);film.resize(w,h,ms);
 }
 function draw(p,plan,cam,dt,trace21=null){
   if(trace21)trace21[2]=performance.now();
   if(sizeDue)resize();
   const movers=sandbox?p.earth:p,crane=sandbox?p.crane:p;
   const st=earth?movers.state:crane.state;
   const buildings=demolition?(sandbox&&p.cranes?p.cranes:[crane]):null;
   const lots=sandbox?(plan.lots??[plan]):null;
   if(sandbox)streetProps(p);
   const aspect=w/h,sy=cam.fov;
   frame(data,0,cam.eye,cam.aim,sy*aspect,sy,false,cam.roll||0);data.set(cam.eye,32);data[35]=st.time;
   const look=plan.look||'harbor',seconds=(p.clock||0)/240;
   // A slow azimuth change and weather-driven cloud attenuation share a
   // simulation clock and one shadow atlas. Survey mode fixes the sun.
   const sunTick=sandbox?shadows.time(p,plan,dt,quality,sensors.due(p.clock)):p.clock;
   const sunSeconds=sandbox?sunTick/240:seconds;
   const az=(look==='late'?-2.88:look==='dappled'?-2.155:-2.315)+(look==='survey'?0:.00072*sunSeconds);
   const altitude=look==='late'?.343:look==='survey'?.842:look==='dappled'?.666:.599+.029*Math.cos(sunSeconds*.006);
   sun=[Math.cos(az)*Math.cos(altitude),Math.sin(az)*Math.cos(altitude),Math.sin(altitude)];
   frame(data,16,vec(focusSun,sun,sandbox?92:48),focusSun,sandbox?69:27.5,sandbox?62:27.5,true);
   data.set(sun,48);data[51]=quality>=.84?1:0;
   // A single world-space stream is shared by shadows, color, mirrors and sensor attachments.
   const fragments=spalls23?.(p.field23);spallCount=(fragments?.n||0)/3;
   const wx=p.weather,warning=sandbox&&p.fleet.enabled?drums(p.fleet.nav.obstacles):null;
   data.fill(0,76);
   if(wx){
     data[35]=p.clock/240;
     data.set([wx.wet,wx.rain,wx.sky,wx.fog,wx.wx,wx.wy,1,0],76);
     for(const [i,t] of [p.truck,p.truck2,p.grader].entries()){
       data.set([t.x,t.y,t.yaw,t.speed],84+4*i);
       if(i===2)break;
       for(let j=0;j<6;j++){
         const v=t.road.wheels[j],k=96+i*24+j*4;
         if(!v.seen)continue;
         data[k]=v.x;data[k+1]=v.y;data[k+2]=t.road.sample(v.x,v.y);
         data[k+3]=Math.max(.62*wx.rain,t.spray16||0)*wx.wet;
       }
     }
   }
   if(sandbox&&p.truck.enabled){
     let mask=0;
     for(let i=0;i<2;i++){
       const t=i?p.truck2:p.truck,u=t?.seat20;
       if(!t?.enabled||!u)continue;
       if(u.lamp)mask|=2<<i;
       if(u.hazard&&seconds%1<.51)mask|=8<<i;
       if(!wx)data.set([t.x,t.y,t.yaw,t.speed],84+4*i)
     }
     data[82]+=mask
   }
   data[83]=look==='survey'?0:look==='late'?2:look==='dappled'?3:1;
   siteMatrix(anchor,sandbox?plan.site:undefined);
   let primary=actors[0];
   for(const a of actors){
     const wheeled=a.kind==='truck'||a.kind==='truck2'||a.kind==='grader';
     a.skip=wheeled&&!p[a.kind]?.enabled;if(a.skip)continue;
     const isCrane=a.kind==='crane',s=wheeled?p[a.kind]:isCrane?crane.state:(sandbox?movers[a.kind]:st);
     if(s===st)primary=a;
     const liveFloats=a.rig.update(s);
     const m=isCrane&&sandbox?sitePose(a.transformed,a.rig.matrices,anchor):a.rig.matrices;
     worldBox(a.box,a.local,m);
     // Bunker aggregate updates at 5 Hz. Send the moving prefix on all
     // other frames so the conveyor and dampers still move at full rate.
     if(a.kind==='truck')q.writeBuffer(a.joints,0,m,0,liveFloats);
     else q.writeBuffer(a.joints,0,m);
     if(isCrane){
       const [x,y,z]=s.ball;
       data[52]=anchor[0]*x+anchor[4]*y+anchor[12];data[53]=anchor[1]*x+anchor[5]*y+anchor[13];data[54]=z+anchor[14];
       if(sandbox)data.set([plan.site.x,plan.site.y,plan.site.yaw,-1],56);
       else data.set([plan.mode===2?0:3.3,(plan.bays??3)*(plan.bays===4?1.08:1.18)+.22,plan.mode===2?2.05:.17,0],56);
     }else{
       data.set(wheeled?[s.x,s.y,s.z??0]:s.tip,52);data.set([s.x,s.y,s.yaw,a.kind==='excavator'?1:wheeled?3:2],56);
     }
     data[47]=actorCode[a.kind];data[55]=waterline;
     rows22.put(a.uniform,data);
   }
   const encoder=dev.createCommandEncoder();
   if(trace21)trace21[3]=performance.now();
   if(earth)terrain.update(movers,dt,plan.marker,plan.brush,sandbox?plan:null,sandbox?crane.state.ball:null,sandbox?crane.state:null,sandbox?p.truck?.road:null);
   if(demolition){
     while(blocks.length>buildings.length){
       const b=blocks.pop();
       b.poses.destroy();
       for(const g of [b.mesh,b.finish,b.full,b.cuts]){g?.v?.destroy();g?.i?.destroy();}
     }
     let nextParcel=0;
     for(let i=0;i<buildings.length;i++){
       const b=blocks[i]??(blocks[i]=createBlock(i));
       bindLot(b,buildings[i],lots?.[i],i,lots?.[i]?.street?nextParcel++:-1);
     }
     fx.advance(buildings,dt,lots,sandbox?crane:null,plan.site,sandbox?p.furniture:null,sandbox?p:null,cam);
   }

   const entries22=actors.length+blocks.length;rows22.flush(entries22);
   const paint=(pass,shadow,capture=false,reflected=false)=>{
     const site=capture?siteS:shadow?siteZ:siteP,rig=capture?rigS:shadow?rigZ:rigP;
     const wall=capture?wallS:shadow?wallZ:wallP,decor=capture?decorS:shadow?decorZ:decorP;
     pass.setBindGroup(0,sandbox?hoist.group:primary.group);if(!shadow)pass.setBindGroup(1,textures);
     const submit=(pipe,g)=>{if(!g.n)return;pass.setPipeline(pipe);pass.setVertexBuffer(0,g.v);
        if(g.i){pass.setIndexBuffer(g.i,'uint32');pass.drawIndexed(g.n);}
        else if(g.runs){for(const run of g.runs)pass.draw(run.end-run.first,1,run.first);}
        else pass.draw(g.n);};
     const clip=planes(data,shadow?16:0);
     pass.setPipeline(site);pass.setVertexBuffer(0,yard.v);pass.setIndexBuffer(yard.i,'uint32');
     const count=drawVisible(pass,cells,clip);
     if(warning)submit(site,warning);
     if(fragments)submit(site,fragments);
     if(furniture){
      if(capture)pass.setPipeline(propsS);
      pass.setVertexBuffer(0,furniture.v);pass.setIndexBuffer(furniture.i,'uint32');
      pass.drawIndexed(furniture.n);
     }
     if(shadow)shadowDrawn=count;else {drawn=count;rigCount=0;}
     for(const a of actors){
       if(a.skip||!visible(a.box,clip))continue;
       pass.setBindGroup(0,a.group);
       const used=!shadow&&!reflected&&a.kind===cam.cab?a.cabMesh:a.mesh;
       submit(rig,used);if(!shadow)rigCount+=used.n/3;
     }
     if(demolition){
       if(!shadow){stoneCount=0;streetCount=0;}
       for(let i=0;i<buildings.length;i++){
        const b=blocks[i];
        if(!visible(b.box,clip))continue;
        pass.setBindGroup(0,b.group);
        // Before impact the clipped skin encloses all interior structure.
        // Reveal the matching physical core only when a panel first moves.
        const split=!b.street||b.broken>0;
        if(split){
         submit(wall,b.mesh);
         submit(b.street?decor:wall,b.finish);
        }else{
         // Until the first release, all transforms are the rest pose. The
         // original indexed mesh shades identically at one third the cost.
         submit(site,b.full);
        }
        if(!shadow){
         submit(wall,b.cuts);
         stoneCount+=((split?b.mesh.n+b.finish.n:b.full.n)+b.cuts.n)/3;
         if(b.street)streetCount++;
        }
       }
     }
     if(earth){pass.setBindGroup(0,primary.group);terrain.paint(pass,shadow,capture);}
     if(!shadow){
       pass.setPipeline(capture?skyS:skyP);pass.setBindGroup(0,primary.group);pass.setBindGroup(1,textures);pass.draw(3);
       if(!reflected&&!capture&&earth)terrain.dust(pass);
       if(!reflected&&!capture&&demolition){pass.setBindGroup(0,hoist.group);fx.paint(pass);}
       if(!reflected&&!capture&&wx){
         pass.setPipeline(weatherFX);pass.setBindGroup(0,primary.group);
         if(wx.rain>.04)pass.draw(6,Math.ceil(3600*wx.rain));
         if(wx.wet>.22&&(Math.abs(p.truck.speed)+Math.abs(p.truck2.speed)>.18))pass.draw(6,540,0,3600);
       }
     }
     if(!shadow&&!capture&&!reflected&&cam.cab)cab20.draw(pass,w,h,p,data,cam,sun);
     pass.end();
   };
   if(trace21)trace21[4]=performance.now();
   if(!sandbox||sunTick===p.clock)paint(encoder.beginRenderPass({colorAttachments:[],depthStencilAttachment:{view:shadowView,depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'store'}}),true);
   if(trace21)trace21[5]=performance.now();
   const out=(target??ctx.getCurrentTexture()).createView();
   if(trace21)trace21[6]=performance.now();
   paint(encoder.beginRenderPass({colorAttachments:[{view:ms?film.multi:film.resolved,resolveTarget:ms?film.resolved:undefined,loadOp:'clear',clearValue:{r:.69,g:.8,b:.89,a:1},storeOp:ms?'discard':'store'}],depthStencilAttachment:{view:zView,depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'discard'}}),false);
   if(trace21)trace21[7]=performance.now();
   const readback=sensors.encode(encoder,p,data,paint);
   if(cam.mirrors){
    rear19??=makeMirrors19();
    const refresh=cam.cab!==prevCab||p.clock<lastRear||dt===0;
    // Secondary views share the shadow atlas and the same pose buffers.
    // Copy only view-dependent uniforms after the primary sensor pass.
    if(refresh||p.clock-lastRear>=8){
     const counts=[drawn,rigCount,stoneCount,streetCount],save=data.slice(0,48);
     for(let j=0;j<(refresh?2:1);j++){
       const side=side19++%2,m=cam.mirrors[side],source=rear19.source[side];
       frame(data,0,m.eye,m.aim,m.fov,m.fov);data.set(m.eye,32);
       rows22.reflect(encoder,source,data,entries22);
       paint(encoder.beginRenderPass({colorAttachments:[{view:rear19.color,resolveTarget:film.glass[side],loadOp:'clear',clearValue:{r:.51,g:.61,b:.64,a:1},storeOp:'discard'}],depthStencilAttachment:{view:rear19.depth,depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'discard'}}),false,false,true);
     }
     [drawn,rigCount,stoneCount,streetCount]=counts;data.set(save);lastRear=p.clock
    }
   }
   prevCab=cam.cab||'';
   film.composite(encoder,out,look,(plan.bloom??28)*.01,false);
   q.submit([encoder.finish()]);readback?.();
   if(trace21)trace21[8]=performance.now();
 }
 return {draw,dev,district,sensors,shadows,transfer22:rows22.stats,pickCab20,cabTriangles:cab20?.triangles,get dust(){return fx?.stats},pick:(cx,cy)=>pickBed(data,canvas.getBoundingClientRect(),cx,cy,terrain?.height),project:xyz=>projectPoint(data,canvas.getBoundingClientRect(),xyz),get culled(){return {drawn,shadowDrawn,total:yard.n/3,buildings:stoneCount,spalls:spallCount,streetVisible:streetCount,streetTotal:parcels.length,furniture:(furniture?.n||0)/3}},info:[gpu.info?.vendor,gpu.info?.architecture,gpu.info?.description].filter(Boolean).join(' '),
   setScale(s){if(s!==quality){quality=s;sizeDue=true;}},get scale(){return quality},get triangles(){return drawn+rigCount+stoneCount+spallCount+(furniture?.n||0)/3+(terrain?.triangles||0);},done:()=>q.onSubmittedWorkDone()};
}
