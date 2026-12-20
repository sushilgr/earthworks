// Pier 17. Each truck carries an independent full-azimuth scanner. A capture
// copies the physics state synchronously, before yielding the simulation.
// This module has no renderer or DOM dependency. Offline readers can import it.
import {scanBlade39} from './blade39.js?v=blade1';
import {field18} from './lidar18-profile.js';
// Simulated bumper-range sensors. These design parameters are separate
// from the measured-coverage roof profile and from the main cloud export.
// Five additional elevation channels are normally gated off. In a stopped
// rear verification they sample the last metre under the short-range fan.
export const inspection21=Object.freeze([-39,-43,-49,-55,-62]);
export const proximity19=Object.freeze({
 model:'Rear proximity scanner / design specification',mount_m:[-2.43,0,.82],
 elevation_deg:[-3.1,-3.8,-4.6,-5.5,-6.6,-8,-10,-13,-17,-22,-30],
 azimuth_deg:{start:164,step:1,count:33},maxRange_m:15,nominalHz:5,
 frame:'Body +X forward +Y left +Z up. Sweep is centered on the negative X axis.',
 calibration:'Virtual design. Shares the selected roof profile radial scatter; no field fit for this mount.'
});
export const frontProximity19=Object.freeze({
 ...proximity19,model:'Front proximity scanner / design specification',mount_m:[5.34,0,.68],
 elevation_deg:[-1.8,-2.2,-2.7,-3.1,-3.6,-4.1,-4.7,-5.4,-6.1,-7,-8,-9.4,-11.3,-14,-18,-24,-34],
 azimuth_deg:{start:-16,step:1,count:33},frame:'Body +X forward +Y left +Z up. Sweep is centered on the positive X axis.'
});
const ideal=Object.freeze({
 profile:'ideal',radialSigma_m:0,
 model:'virtual roof scanner 16 × 360',vehicle:'Truck 02',unit:'B',vehicleId:2,clockHz:240,nominalHz:5,
 mount_m:[3.12,0,3.16],azimuth_deg:{start:0,step:1,count:360},
 elevation_deg:[-42,-34,-28,-23,-19,-15,-12,-9,-6,-4,-2,0,2,5,9,15],
 minRange_m:.25,maxRange_m:60,frame:'Vehicle +X forward +Y left +Z up. World rotation Rz(yaw) Ry(-pitch) Rx(roll) in radians.',
 returns:'Nearest geometric surface per beam, all directions at one simulation instant. Each carrier occludes its own rays. No motion distortion, multipath or random range noise.',
 intensity:'Synthetic, normalized incidence, class reflectivity and range falloff with two-way weather attenuation exp(-2 × extinction × range). Not calibrated to a physical model.'
});
export const calibration16=Object.freeze({...ideal,profile:'field',profileId:field18.id,
 model:'virtual roof scanner 16 × 360, Spot03 coverage fit',elevation_deg:field18.elevation_deg,radialSigma_m:field18.radialSigma_m,
 returns:'Nearest geometric surface then radial scatter clipped to ±3 sigma and instrument range. Instantaneous, deterministic per unit, tick and beam. No motion skew or multipath.',
 provenance:'GOOSE-Ex Spot03, reprojected to virtual roof height. Scatter includes terrain roughness. This is an empirical proxy, not measured truck hardware.'
});
const firstB=calibration16,firstA=Object.freeze({...firstB,vehicle:'Truck 01',unit:'A',vehicleId:1});
const idealA=Object.freeze({...ideal,vehicle:'Truck 01',unit:'A',vehicleId:1});
export function scannerCalibration17(unit='B',profile='field'){
 if(unit!=='A'&&unit!=='B')throw RangeError('Unknown roof scanner '+unit);
 if(profile==='ideal')return unit==='A'?idealA:ideal;
 if(profile!=='field')throw RangeError('Unknown LiDAR profile '+profile);
 return unit==='A'?firstA:firstB
}
export const columns16=['world_x_m','world_y_m','world_z_m','intensity','range_m','class','instance','beam'];
const STRIDE=8;
function ranges(scan){
 const bins=new Float32Array(360),drumBins=new Float32Array(360),rockBins=new Float32Array(360),barrierBins=new Float32Array(360),obstacleBins=new Float32Array(360),p=scan.points;
 const own=scan.vehicleId??scan.calibration?.vehicleId??2;
 for(let i=0;i<p.length;i+=STRIDE){
  const cls=p[i+5],id=p[i+6],k=p[i+7]%360,d=p[i+4];
  if(cls===2||cls===12||(cls===9&&id===own)||(cls===1&&p[i+2]<.20))continue;
  if(!bins[k]||bins[k]>d)bins[k]=d;
  if(cls===3&&id>=10001){
   const kind=scan.obstacles?.[id-10001]?.kind,channel=kind==='barrier'?barrierBins:kind==='rock'?rockBins:drumBins;
   if(!channel[k]||channel[k]>d)channel[k]=d;
   if(!obstacleBins[k]||obstacleBins[k]>d)obstacleBins[k]=d
  }
 }
 return Object.assign(scan,{bins,drumBins,rockBins,barrierBins,obstacleBins})
}
export function packScan16(scan){return scanRecord22(scan).write()}
export function scanRecord22(scan){
 const {tick,origin,yaw,pitch,roll,points,count}=scan;
 if(points.length!==STRIDE*count)throw Error('Invalid scan shape');
 const unit=scan.unit??'B',calibration=scan.calibration||scannerCalibration17(unit);
 const header={schema:'earthworks.lidar.v1',unit,vehicleId:calibration.vehicleId,worldFromSensor:scan.worldFromSensor,obstacles:scan.obstacles,tick,time_s:tick/240,origin,yaw,pitch,roll,extinction:scan.extinction??0,count,stride:STRIDE,
   calibration,columns:columns16,dtype:'float32_le',beam:'360 * ring + azimuth_deg',byteLengthPoints:points.byteLength};
 const text=new TextEncoder().encode(JSON.stringify(header)),n=(text.length+3)&~3;
 const length=4+n+points.byteLength;
 return {length,write(out=new Uint8Array(length),at=0){
   new DataView(out.buffer,out.byteOffset+at,4).setUint32(0,n,true);
   out.fill(32,at+4,at+4+n);out.set(text,at+4);
   out.set(new Uint8Array(points.buffer,points.byteOffset,points.byteLength),at+4+n);
   return out
 }}
}
export function decodeScan16(src,byteOffset=0){
 const b=ArrayBuffer.isView(src)?new Uint8Array(src.buffer,src.byteOffset,src.byteLength):new Uint8Array(src);
 if(!Number.isSafeInteger(byteOffset)||byteOffset<0||byteOffset+4>b.length)throw Error('Truncated LiDAR record');
 const n=new DataView(b.buffer,b.byteOffset+byteOffset,4).getUint32(0,true),j=byteOffset+4+n;
 if(n>65536||j>b.length)throw Error('Invalid LiDAR header');
 const info=JSON.parse(new TextDecoder().decode(b.subarray(byteOffset+4,j)));
 const size=info.count*STRIDE*4;
 // The original v1 stream carried only the east truck, with no explicit ID.
 info.unit??='B';info.vehicleId??=scannerCalibration17(info.unit).vehicleId;
 if(info.vehicleId!==scannerCalibration17(info.unit).vehicleId)throw Error('Inconsistent LiDAR vehicle');
 if(info.schema!=='earthworks.lidar.v1'||info.dtype!=='float32_le'||info.stride!==STRIDE||!Number.isInteger(info.count)||info.count<0||info.count>5760||
   info.byteLengthPoints!==size||j+size>b.length)throw Error('Invalid LiDAR point array');
 const start=b.byteOffset+j;
 const points=start%4?new Float32Array(b.slice(j,j+size).buffer):new Float32Array(b.buffer,start,size/4);
 return ranges({...info,points,byteLength:4+n+size})
}
export function ply16(scan){
 const head=new TextEncoder().encode(['ply','format binary_little_endian 1.0','comment Pier 17 world metres Z up. Tick '+scan.tick,
  'comment '+scan.calibration.vehicle+' sensor XYZ '+scan.origin.join(' '),'element vertex '+scan.count,
  ...['x','y','z','intensity','range'].map(k=>'property float '+k),'property uchar class','property uint instance','property ushort beam','end_header',''].join('\n'));
 const out=new Uint8Array(head.length+27*scan.count);out.set(head);
 const v=new DataView(out.buffer),p=scan.points;
 for(let i=0,j=head.length;i<p.length;i+=8,j+=27){
  for(let k=0;k<5;k++)v.setFloat32(j+4*k,p[i+k],true);
  v.setUint8(j+20,p[i+5]);v.setUint32(j+21,p[i+6],true);v.setUint16(j+25,p[i+7],true)
 }
 return out
}
const radarGrids21=new WeakMap();
export function drawLidar16(canvas,scan,rangeM=25){
 const ctx=canvas.getContext('2d',{willReadFrequently:true}),w=canvas.width,h=canvas.height,x=w/2,y=h/2,s=.47*Math.min(w,h)/rangeM;
 let grid=radarGrids21.get(canvas);
 if(!grid||grid.w!==w||grid.h!==h||grid.rangeM!==rangeM){
 ctx.fillStyle='#101e23';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#304347';ctx.lineWidth=.7;
 ctx.beginPath();
 for(let r=5;r<=rangeM;r+=5){ctx.moveTo(x+r*s,y);ctx.arc(x,y,r*s,0,2*Math.PI)}
 ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();
 grid={w,h,rangeM,base:ctx.getImageData(0,0,w,h).data,work:ctx.createImageData(w,h)};
 radarGrids21.set(canvas,grid)
 }
 const im=grid.work,buf=im.data;buf.set(grid.base);
 if(!scan){ctx.putImageData(im,0,0);return}
 const c=Math.cos(scan.yaw),sn=Math.sin(scan.yaw),[ox,oy]=scan.origin,p=scan.points;

 // Surface first, elevated hits and temporary obstacles on top.
 for(let pass=0;pass<3;pass++)for(let i=0;i<p.length;i+=8){
  const cls=p[i+5],drum=cls===3&&p[i+6]>=10001,actor=cls>=5&&cls<=10;
  if((drum?2:cls===1||cls===2?0:1)!==pass)continue;
  const a=p[i]-ox,b=p[i+1]-oy,u=Math.round(x+(a*sn-b*c)*s),v=Math.round(y-(a*c+b*sn)*s);
  if(u<1||u>=w-1||v<1||v>=h-1)continue;
  const k=4*(u+v*w),gain=Math.min(1,.62+p[i+3]*1.15);
  for(let j=0;j<(drum?4:1);j++){
   const off=k+4*((j&1)+(j>>1)*w);
   buf[off]=drum?255:gain*(actor?255:cls===2?83:94);
   buf[off+1]=drum?112:gain*(actor?204:cls===2?149:224);
   buf[off+2]=drum?44:gain*(actor?99:cls===2?154:210);buf[off+3]=255
  }
 }
 ctx.putImageData(im,0,0);ctx.fillStyle='#fff4d3';ctx.beginPath();ctx.moveTo(x,y-4);ctx.lineTo(x-2.5,y+2);ctx.lineTo(x+2.5,y+2);ctx.fill()
}
// A rubber-isolated aluminium post, sealed cable collar and smoked aperture.
// Existing truck joints use rest-space vertices, so this belongs to slot 0.
export function appendLidarHead16(v,i,base=0){
 const rings=[[2.71,.120,0],[2.76,.120,1],[2.78,.068,1],[2.965,.068,0],[2.98,.123,1],[3.04,.123,1],[3.055,.105,2],[3.115,.105,0],[3.119,.11,0],[3.20,.11,2],[3.21,.11,1],[3.236,.121,1],[3.26,.108,1],[3.262,0,1]];
 const colors=[[.10,.145,.17],[.77,.775,.741],[.055,.203,.213]],n=18;
 for(let k=1;k<rings.length;k++){
  const [z0,r0,id]=rings[k-1],[z1,r1]=rings[k],d=Math.hypot(z1-z0,r1-r0);
  for(let a=0;a<n;a++){
   const j=base+v.length/10;
   for(const [t,z,r] of [[a,z0,r0],[a+1,z0,r0],[a+1,z1,r1],[a,z1,r1]]){
    const c=Math.cos(t*Math.PI*2/n),s=Math.sin(t*Math.PI*2/n);
    v.push(3.12+r*c,r*s,z,c*(z1-z0)/d,s*(z1-z0)/d,(r0-r1)/d,...colors[id],0)
   }
   i.push(j,j+1,j+2);if(r1)i.push(j,j+2,j+3)
  }
 }
}
const truckMatrices=t=>t.pose(new Float32Array(144));
const scalar=(s,keys)=>Object.fromEntries(keys.split(' ').map(k=>[k,ArrayBuffer.isView(s[k])?s[k].slice():s[k]]));
export function lidarSnapshot16(y,unit='B',profile='field'){
 const cal=scannerCalibration17(unit,profile),truck=truckMatrices(y.truck),truck2=truckMatrices(y.truck2);
 const t=unit==='A'?y.truck:y.truck2,m=unit==='A'?truck:truck2,[a,b,h]=cal.mount_m;
 const origin=[0,1,2].map(k=>m[12+k]+a*m[k]+b*m[k+4]+h*m[k+8]);
 // Row-major 4x4 transforms are directly usable with homogeneous column vectors.
 const worldFromSensor=[m[0],m[4],m[8],origin[0],m[1],m[5],m[9],origin[1],m[2],m[6],m[10],origin[2],0,0,0,1];
 const parts=new Float32Array((y.furniture?.stats.pieces||0)*15);let i=0;
 for(const f of y.furniture?.items||[])for(const p of f.parts){
  parts.set(p.p,i);parts.set(p.h,i+3);parts.set(p.u[0],i+6);parts.set(p.u[1],i+9);parts.set(p.u[2],i+12);i+=15
 }
 const surface=y.earth.heights.slice(),offset=y.truck.road?.offsets;
 if(offset)for(let i=0;i<surface.length;i++)surface[i]+=offset[i];
 const {seed,district,lots,site}=y.plan;
 const rig='x y z yaw pitch roll slew leftDistance rightDistance q pins links lift tilt bucketKg dynamicSoil38';
 const extinction=.001+.014*(y.weather?.fog||0)+.003*(y.weather?.rain||0);
 const rear19=t.speed<-.015||t.phase==='return'||y.fleet.nav?.routes?.[unit]?.direction<0;
 const recovery=y.fleet.nav?.recovery21;
 const clearing=y.fleet.nav?.site22,tool=y.field23?null:clearing?.blade?.active?clearing.blade:y.truck2?.sweeper21;
 // Capture poses once. The worker owns this copy, never the live mission state.
 const chips=y.field23?.rocks,spalls23=chips?.length?new Float64Array(chips.length*6):null;
 if(spalls23){
  let k=0;
  for(const o of chips){
   spalls23[k++]=o.id;spalls23[k++]=o.x;spalls23[k++]=o.y;spalls23[k++]=o.z;
   spalls23[k++]=o.yaw;spalls23[k++]=o.pitch
  }
 }
 const mobile=clearing?.units[unit];
 const inspect21=(rear19&&Math.abs(t.speed)<.04&&mobile?.state==='verifying'&&!tool?.active)||unit==='B'&&rear19&&t.phase==='return'&&Math.abs(t.speed)<.04&&
   recovery?.state==='verifying'&&recovery.rescans>=5&&!recovery.requested&&!t.sweeper21?.active;
 return {tick:y.clock,spalls23,inspect21:!y.field23&&inspect21,blade21:tool?.active?{...tool}:null,unit,profile,rear19,vehicleId:cal.vehicleId,worldFromSensor,extinction,origin,yaw:t.yaw,pitch:t.pitch,roll:t.bodyRoll,truck2,truck,surface,parts,
  enabled38:[!!y.truck.enabled,!!y.truck2.enabled,!!y.grader.enabled],
  plan:{seed,district,fleet:+!!y.fleet.enabled,lots:lots.map(l=>({...l,site:{...l.site}})),site:{...site}},
  flakes34:y.cranes.map(p=>p.grains?.length?p.grains.slice():null),
  bodies:y.cranes.map((p,i)=>lots[i].street&&!p.state.broken?null:p.bodies.slice()),
  excavator:scalar(y.earth.excavator,rig),dozer:scalar(y.earth.dozer,rig),
  blade39:scanBlade39(y.earth.blade39,surface),
  fill38:y.earth.fill38?.[0]>.025?y.earth.fill38.slice():null,
  crane:scalar(y.crane.state,'slew angle tip ball cable trackLeft trackRight carrierPitch carrierRoll'),
  grader:scalar(y.grader,'x y z yaw pitch roll spin bladeLift bladeYaw bladeRoll steer wheelZ'),
  obstacles:(y.fleet.nav?.obstacles||[]).map(({kind,x,y,r,h,z,hx,hy,yaw},i)=>({
   id:10001+i,kind:kind==='barrier'||kind==='rock'?kind:'drum',x,y,r,h,z:z??-.02,hx,hy,yaw:yaw??(kind==='barrier'?0:i*.48)}))}
}
export function createLidar16(unit='B',options={}){
 if(unit&&typeof unit==='object'){options=unit;unit=options.unit??'B'}
 const calibration=scannerCalibration17(unit,options.profile);
 let latest=null,sequence=0,previous=null,epoch=0,local=null,worker=null;
 const pending=new Map(),stats={requested:0,completed:0,errors:0,inFlight:0,lastMs:0,lastTick:-1,lastPoints:0,nativeScans:0,meanMs:0,maxMs:0};
 function finish(k,scan,error,native=false){
  const req=pending.get(k);if(!req)return;
  pending.delete(k);stats.inFlight=pending.size;
  if(error){stats.errors++;stats.lastError=String(error);req.reject(Error(error));return}
  if(req.epoch===epoch&&(!latest||latest.tick<=scan.tick)){
   latest=ranges(scan);stats.completed++;stats.lastMs=scan.computeMs;stats.lastTick=scan.tick;stats.lastPoints=scan.count;
   if(native)stats.nativeScans++;
   stats.meanMs+=(scan.computeMs-stats.meanMs)/stats.completed;
   stats.maxMs=Math.max(stats.maxMs,scan.computeMs)
  }else ranges(scan);
  req.resolve(scan)
 }
 function start(){
  if(worker||local)return;
  if(typeof Worker==='undefined'||options.local){
   local=import('./lidar16-ray.js').then(m=>m.makeRaycaster16(options));return
  }
  worker=new Worker(new URL('./lidar16-worker.js?v=blade1',import.meta.url),{type:'module'});
  worker.onmessage=({data:{k,scan,error,native}})=>finish(k,scan,error,native);
  worker.onerror=e=>{
   e.preventDefault();for(const k of pending.keys())finish(k,null,e.message||'LiDAR worker failed');
   worker?.terminate();worker=null
  }
 }
 function capture(y){
  const revision=y.fleet?.nav?.revision,fieldRev=y.field23?.rev;
  if(previous&&previous.tick===y.clock&&previous.plan===y.plan&&previous.revision===revision&&previous.fieldRev===fieldRev)return previous.promise;
  const k=++sequence,frame=lidarSnapshot16(y,unit,calibration.profile);
  const promise=new Promise((resolve,reject)=>{
   start();
   pending.set(k,{resolve,reject,epoch});stats.requested++;stats.inFlight=pending.size;
   if(worker)try{
    const arrays=[frame.truck,frame.truck2,frame.parts,frame.surface,...frame.bodies.filter(Boolean),...frame.flakes34.filter(Boolean)];
    if(frame.spalls23)arrays.push(frame.spalls23);
    if(frame.blade39)arrays.push(frame.blade39);
    if(frame.fill38)arrays.push(frame.fill38);
    worker.postMessage({k,frame},arrays.map(a=>a.buffer))
   }catch(e){finish(k,null,e)}
   else local.then(cast=>{
     const prior=cast.rangeStats?.exposures,scan=cast(frame);
     finish(k,scan,null,cast.rangeStats?.exposures!==prior)
   }).catch(e=>finish(k,null,e))
  });
  previous={tick:y.clock,plan:y.plan,revision,fieldRev,promise};
  const req=pending.get(k);if(req)req.promise=promise;
  return promise
 }
 function reset(){
  epoch++;latest=previous=null;
  for(const req of pending.values())req.resolve(null);pending.clear();
  Object.assign(stats,{requested:0,completed:0,errors:0,inFlight:0,lastMs:0,lastTick:-1,lastPoints:0,lastError:'',nativeScans:0,meanMs:0,maxMs:0})
 }
 return {capture,unit,calibration,get latest(){return latest},stats,reset,drain:()=>Promise.all([...pending.values()].map(r=>r.promise)),
  dispose(){reset();worker?.terminate();worker=local=null}}
}
