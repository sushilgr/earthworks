// Calibrated to the interior of the short-nose truck mesh. A camera follows the
// sprung chassis, not the axle plane. A mirror sits on each existing door arm.
const transform=new Float32Array(9*16);
export function cabView19(t,unit,aspect,yaw=0,pitch=0,zoom=1){
 t.pose(transform);
 const m=transform,world=(x,y,z)=>[0,1,2].map(j=>m[12+j]+x*m[j]+y*m[4+j]+z*m[8+j]);
 const seat=t.seat20;
 const shift=[seat?.lean??0,seat?.rise??0,0];
 const eye=world(3.005,.418-shift[0],2.324+shift[1]);
 const basis=[[-m[4],-m[5],-m[6]],[m[8],m[9],m[10]],[m[0],m[1],m[2]]];
 const a=Math.max(-1.57,Math.min(1.57,yaw)),b=Math.max(-1.02,Math.min(.58,pitch))-.132;
 const aim=world(3.005+Math.cos(a)*Math.cos(b),.418-shift[0]+Math.sin(a)*Math.cos(b),2.324+shift[1]+Math.sin(b));
 const mirrors=[1,-1].map((sign,k)=>({
   eye:world(3.53,sign*1.344,2.237),aim:world(-2.85,sign*2.79+(seat?.mirrors[k][0]||0),.35+(seat?.mirrors[k][1]||0)),fov:.545
 }));
 return {eye,aim,basis,shift,fov:Math.max(.525,.84/aspect)*Math.max(.55,Math.min(1.22,zoom)),roll:t.bodyRoll,cab:unit==='A'?'truck':'truck2',mirrors};
}
// Filter only the local driver's opaque windscreen and its frame. All receiver,
// bucket, ground and obstacle indices remain intact. Original mesh casts shadows.
export function windscreen19(rig){
 const {vertices:v,indices:i}=rig,kept=[];
 for(let k=0;k<i.length;k+=3){
  const a=i[k]*10,b=i[k+1]*10,c=i[k+2]*10;
  if(v[a+9]===0){
   const x=(v[a]+v[b]+v[c])/3,z=(v[a+2]+v[b+2]+v[c+2])/3;
   if(x>1.61&&x<3.852&&z>1.27)continue
  }
  kept.push(i[k],i[k+1],i[k+2])
 }
 return new Uint32Array(kept)
}
