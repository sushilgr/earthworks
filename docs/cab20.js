import {cabGeometry20,controls20,switches20} from './dash20.js';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b));
export const seat20=t=>t.seat20??=( {range:1,hoist:2,park:false,ignition:true,lamp:false,hazard:false,wipe:false,page:0,held:'',steer:0,focus:0,mirrors:[[0,0],[0,0]]} );
export function resetSeats(y){for(const t of [y.truck,y.truck2]){delete t.seat20;seat20(t)}}
export function manual20(t,axis,brake){
 const u=seat20(t),key=axis('w','s');
 if(key)u.range=Math.sign(key);
 const throttle=key||(u.held==='throttle'?u.range:0);
 return {manual:true,unit:t.east?'B':'A',throttle,steer:u.held==='wheel'?u.steer:axis('a','d'),
   lift:(axis('i','k')||(u.held==='raise'?1:u.held==='lower'?-1:0))*[.32,.65,1][u.hoist],
   brake:brake||u.held==='brake'?1:0,park:u.park,ignition:u.ignition}
}
function rotate(m,j,x,y,z,angle,ny=0,nz=1){
 const c=Math.cos(angle),s=Math.sin(angle),a=-s*nz,b=s*ny,d=ny*ny*(1-c)+c,e=ny*nz*(1-c),h=nz*nz*(1-c)+c;
 m.set([c,a,b,x-c*x-a*y-b*z,-a,d,e,y+a*x-d*y-e*z,-b,e,h,z+b*x-e*y-h*z],24+16*j)
}
export function ray20(p,x,y){
 const a=(2*x-1)*p[3],b=(1-2*y)*p[7],r=[0,1,2].map(k=>a*p[k]+b*p[k+4]+p[k+8]);
 const at=(z)=>[p[12]+r[0]*(z-p[14])/r[2],p[13]+r[1]*(z-p[14])/r[2]];
 if(r[2]<=.05)return;
 const candidates=[];
 for(const v of controls20){
   const {key:k,x:X,y:Y,z:Z}=v;
   let z=Z-(k==='park'||k==='ignition'?.050:v.joint<23?.036:k==='port'||k==='starboard'?.023:0);
   let [u,w]=at(z),dx=u-X,dy=w-Y;
   let match;
   if(k==='wheel'||k==='horn'){
     const q=Math.tan(.30);z=(.484+q*(p[13]+.438-r[1]*p[14]/r[2]))/(1-q*r[1]/r[2]);
     [u,w]=at(z);const dist=Math.hypot(u,(w+.438)/.9553);
     match=k==='wheel'?dist>.075&&dist<=.187:dist<=.075
   }else if(k==='port'||k==='starboard')match=Math.abs(dx)<.102*Z&&Math.abs(dy)<.131*Z;
   else if(k.startsWith('flow'))match=Math.abs(dx)<.023&&Math.abs(dy)<.022;
   else if(k==='throttle'||k==='brake')match=Math.abs(dx)<(k==='brake'?.064:.041)&&Math.abs(dy)<.067;
   else match=Math.abs(dx)<(['drive','neutral','reverse'].includes(k)?.026:.032)&&Math.abs(dy)<.034;
   if(match&&z>p[14])candidates.push({v,z})
 }
 candidates.sort((a,b)=>a.z-b.z);return candidates[0]?.v
}
export async function cabRenderer20(dev,format,aa,film,code){
 const module=dev.createShaderModule({label:'Pier 20 interior',code});
 const errors=(await module.getCompilationInfo()).messages.filter(m=>m.type==='error');
 if(errors.length)throw Error(errors.map(e=>'Cab '+e.lineNum+' '+e.message).join(' '));
 const init=dev.createRenderPipelineAsync({label:'Cab panels and joints',layout:'auto',
  vertex:{module,entryPoint:'vs',buffers:[{arrayStride:64,attributes:[0,12,24,36,48].map((offset,shaderLocation)=>({offset,shaderLocation,format:shaderLocation===4?'float32x4':'float32x3'}))}]},
  fragment:{module,entryPoint:'fs',targets:[{format,blend:{color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},alpha:{srcFactor:'one',dstFactor:'zero'}}}]},
  primitive:{topology:'triangle-list'},multisample:{count:aa},depthStencil:{format:'depth24plus',depthWriteEnabled:true,depthCompare:'less'}});
 const {indices,vertices,atlas,axes}=cabGeometry20(),q=dev.queue,B=GPUBufferUsage;
 const upload=(a,usage)=>{const b=dev.createBuffer({size:a.byteLength,usage:usage|B.COPY_DST});q.writeBuffer(b,0,a);return b};
 const m=new Float32Array(24+16*48);
 for(let i=0;i<48;i++)m[24+i*16]=m[24+i*16+5]=m[24+i*16+10]=1;
 const vb=upload(vertices,B.VERTEX),ib=upload(indices,B.INDEX),ubo=upload(m,B.UNIFORM);
 const texture=dev.createTexture({size:[2048,2048],format:'rgba8unorm',mipLevelCount:8,usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});
 let prev=atlas;
 for(let i=0;i<8;i++){
  const w=2048>>i;
  if(i){const smaller=document.createElement('canvas');smaller.width=smaller.height=w;smaller.getContext('2d',{alpha:false}).drawImage(prev,0,0,w,w);prev=smaller}
  q.copyExternalImageToTexture({source:prev},{texture,mipLevel:i},[w,w])
 }
 const pipeline=await init,group=dev.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[{buffer:ubo},texture.createView(),dev.createSampler({minFilter:'linear',magFilter:'linear',mipmapFilter:'linear'}),...film.glass].map((resource,binding)=>({binding,resource}))});
 function set(j,light=0,highlight=false,symbol=0,amber=false,travel=0){
   const k=24+16*j;
   m[k+12]=+light;m[k+13]=+highlight;m[k+14]=symbol;m[k+15]=+amber;
   if(j>=10&&j<=25)m[k+11]=travel
 }
 function digits(at,value,count){
   let n=Math.round(clamp(value,0,10**count-1));
   for(let j=count-1;j>=0;j--){set(at+j,0,false,(n||j===count-1)?n%10:15);n=Math.floor(n/10)}
 }
 function draw(pass,w,h,p,view,cam,sun){
   const t=p[cam.cab],s=seat20(t),d=t.traction19,time=p.clock/240;
   const {basis,shift}=cam,turn=t.steer||0;
   const local=(a,b,c,i)=>{for(let k=0;k<3;k++){const b0=basis[k];m[i+k]=a*b0[0]+b*b0[1]+c*b0[2]}};
   for(let j=0;j<3;j++){const k=36+j*4;local(view[k],view[k+1],view[k+2],j*4);m[j*4+3]=view[k+3]}
   m.set(shift,12);m[15]=s.ignition?1:0;local(...sun,16);m[19]=1-(p.weather?.sky||0)*.8;
   m[20]=p.weather?.rain||0;m[21]=+s.wipe;
   rotate(m,1,0,-.438,.484,turn*4.75,-Math.sin(.30),Math.cos(.30));
   set(1,0,s.focus===26||s.focus===23);
   const swipe=s.wipe?1.49*(.5-.5*Math.cos(time*5.3)):0;
   for(let j=0;j<2;j++)rotate(m,4+j,j?.078:-.657,-.288,.95,swipe);
   const needles=[Math.abs(t.speed)*3.6/40,(s.ignition?d.engineRPM:0)/3000,d.brakeBar/12,t.carried/16000];
   for(let j=0;j<4;j++)rotate(m,6+j,...axes[j],(.75-clamp(needles[j])*1.5)*Math.PI);
   const range=p.crew||p.plan.perimeter?(Math.abs(t.speed)<.04?0:Math.sign(t.speed)):s.range;
   const state=[s.ignition,s.park,s.lamp,s.wipe,d.absEnabled,d.tcEnabled,range===-1,range===0,range===1,s.held==='raise',s.held==='lower',s.hazard&&time%1<.51,s.page!==0];
   for(const c of controls20){
     const j=c.joint,v=j>=29?s.hoist===j-29:!!state[j-10],b=s.held===c.key;
     const depressed=j===24?d.brakePressure*.044:j===25?d.throttle*.052:j===11&&s.park?-.017:(b||v)&&j<23?.003:0;
     set(j,v?.96:0,s.focus===j,0,j===21||j===11,depressed)
   }
   set(32,0,false,s.park?13:range<0?11:!range?10:p.crew&&Number(d.gear)?+d.gear:12);
   digits(33,Math.abs(t.speed)*3.6,2);
   digits(35,[t.carried,d.engineRPM,100*d.maxSlip,t.distance][s.page],4);set(39,0,false,s.page);
   const warning=[d.abs,d.tc,t.holdLane||p.fleet.nav?.routes?.[t.east?'B':'A']?.sensorStop,s.park,s.lamp,s.wipe];
   for(let k=0;k<6;k++)set(40+k,warning[k]?1:0,false,0,k<4);
   q.writeBuffer(ubo,0,m);
   pass.setViewport(0,0,w,h,0,.075);pass.setPipeline(pipeline);pass.setBindGroup(0,group);
   pass.setVertexBuffer(0,vb);pass.setIndexBuffer(ib,'uint32');pass.drawIndexed(indices.length)
 }
 return {draw,triangles:indices.length/3,pick:(x,y)=>ray20(m,x,y)}
}
