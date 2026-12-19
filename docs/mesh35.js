// Immutable fracture geometry. This module runs in a worker at load, and
// synchronously for isolated previews and offline consistency tests.
import {bindStreet} from './street_skin.js';
import {cutFinishes} from './finish34.js';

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
export function buildSkin35(p,lot,parcel){
 const {packed,skin}=batchStone(p.mesh);
 const spans=fractureSpans(packed,skin,p.bodies);
 const decor=parcel?bindStreet(p,lot,parcel):null;
 const finish=decor?decor.stream:cutFinishes(p,lot);
 const radii=new Float32Array(p.bodies.length/12);
 for(let t=0;t<packed.length;t+=12){
   const k=packed[t+9],r=packed[t]**2+packed[t+1]**2+packed[t+2]**2;
   if(r>radii[k])radii[k]=r;
 }
 for(let j=0;j<radii.length;j++)radii[j]=Math.max(Math.sqrt(radii[j])+.34,decor?.radii[j]||0);
 return {packed,skin,spans,finish,radii}
}
