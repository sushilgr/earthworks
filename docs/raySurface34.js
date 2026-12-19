// CPU mirror of brokenSurface in yard.wgsl. A lot is static until a
// damage value changes. Build the eroded local BVH once after separation.
function smooth(x){const k=Math.max(0,Math.min(1,(x-.035)/.915));return k*k*(3-2*k)}
export function erode34(x,y,z,id,rim,gouge,loose,v,j){
 const phase=id*1.79;
 const chip=.5+.5*Math.sin(29*x+19*y+37*z+phase);
 const flank=.5+.5*Math.sin(43*x+31*y-17*z-.7*phase);
 const m=loose?.93:0,r=Math.sqrt(x*x+z*z);
 const l=Math.max(.001,Math.sqrt(x*x+y*y+z*z));
 const relief=rim?gouge*Math.min(1,Math.max(.33,r*3.3))*(.004+.022*chip*chip+.024*flank*flank*chip):0;
 const w=1-m*(.004+.030*flank+.091*flank*flank*chip)*Math.min(1,.276/l);
 const edge=1-relief*Math.min(4,.31/Math.max(.001,r));
 v[j]=x*w*edge+m*.042*y*Math.sin(phase);v[j+1]=y*(1-.052*m*flank*chip)+relief;
 v[j+2]=z*w*edge+m*.037*y*Math.cos(phase);
}
export function stoneBank34(bake,mesh,trim,street){
 const bins=[];
 // Marks are compact per-vertex data. 0 = core, 1 = recessed lip,
 // 2 = glass or steel frame, 3 = clipped street skin.
 function append(stream,decor){
   for(let j=0;j<stream.length;j+=12){
     const id=decor?stream[j+9]>>>5:stream[j+9],b=bins[id]??(bins[id]={raw:[],tags:[],touch:-1});
     const kind=stream[j+8],tag=decor?3:kind===3||kind===7?2:stream[j+10]<0?1:0;
     b.tags.push(tag);b.raw.push(stream[j],stream[j+1],stream[j+2]);
   }
 }
 append(mesh,false);
 if(trim)append(trim,street);
 for(const b of bins){
   if(!b)continue;
   b.raw=new Float32Array(b.raw);b.tags=Uint8Array.from(b.tags);
   b.bvh=bake(b.raw);b.touch=0;
 }
 return bins
}
export function stonePose34(bake,b,id,damage,loose){
 if(!b)return null;
 const level=loose?2:smooth(damage);
 if(b.touch!==level){
   const v=b.raw.slice(),gouge=smooth(damage);
   for(let u=0,j=0;u<b.tags.length;u++,j+=3){
      const tag=b.tags[u];
      if(tag===2||!loose&&tag!==1)continue;
      if(tag===3){v[j]*=.985;v[j+1]*=.985;v[j+2]*=.985;continue}
      erode34(v[j],v[j+1],v[j+2],id,tag===1,gouge,loose,v,j);
   }
   b.touch=level;b.bvh=bake(v);
 }
 return b.bvh
}
export function chipBank34(bake,bytes){
 const v=ArrayBuffer.isView(bytes)?new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4):new Float32Array(bytes);
 if(v.length!==32*72*8)throw Error('Incomplete LiDAR chip shapes');
 return Array.from({length:32},(_,i)=>{
   const raw=[];
   for(let j=0;j<72;j+=3){
     const k=8*(72*i+j);
     if(v[k]===v[k+8]&&v[k+1]===v[k+9]&&v[k+2]===v[k+10])continue;
     for(let n=k;n<k+24;n+=8)raw.push(v[n],v[n+1],v[n+2]);
   }
   return bake(raw)
 })
}
export function addChips34(scene,bank,cloud,lot,site){
 if(!cloud)return;
 const m=new Float64Array(16);
 for(let k=0;k<cloud.length;k+=12){
   const r=cloud[k+3],a=cloud[k+4],b=cloud[k+5];
   const cy=Math.cos(a),sy=Math.sin(a),ct=Math.cos(b),st=Math.sin(b);
   m[0]=cy*ct*r;m[1]=sy*ct*r;m[2]=-st*r;
   m[4]=-sy*r;m[5]=cy*r;
   m[8]=cy*st*r;m[9]=sy*st*r;m[10]=ct*r;
   m[12]=cloud[k];m[13]=cloud[k+1];m[14]=cloud[k+2];m[15]=1;
   scene.add(bank[cloud[k+6]],m,0,14,cloud[k+11]*16+lot,site)
 }
}
