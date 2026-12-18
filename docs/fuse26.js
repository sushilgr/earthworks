// The semantic gate operates on the same exposure as each RGB-D patch.
// Count only its depth-connected neighbours: a classified surface behind
// a bucket edge cannot authorize the bucket itself. No yard input or IDs.
export function fuse26(frame,seg,old){
 const {width:w,height:h,depth:d,tick}=frame,{mask,probabilities:probs}=seg;
 if(tick!==old.tick||mask.length!==w*h||probs.length!==w*h)throw Error('Mismatched segmentation and proposal frame');
 const detections=[];
 let marked=0;
 for(let i=0;i<mask.length;i++)marked+=mask[i];
 for(const p of old.detections){
   const x=Math.floor(p.u*w),y=Math.floor(p.v*h),at=y*w+x,z=d[at];
   if(!(x>=0&&x<w&&y>=0&&y<h&&z>0))continue;
   const r=Math.min(3,Math.max(1,Math.round(.105*frame.calibration.fx/z)));
   let n=0,hits=0,total=0;
   for(let j=Math.max(0,y-r);j<=Math.min(h-1,y+r);j++)
     for(let i=Math.max(0,x-r);i<=Math.min(w-1,x+r);i++){
       const k=j*w+i;
       if(!d[k]||Math.abs(d[k]-z)>.165)continue;
       n++;total+=probs[k];hits+=mask[k]
     }
   if(n<3||hits<2||(!mask[at]&&hits/n<.55))continue;
   const maskScore=.45*probs[at]+.55*total/n;
   const score=.83*p.score+.17*maskScore;
   detections.push({...p,maskPixels:hits,maskScore,score})
 }
 detections.sort((a,b)=>b.score-a.score);
 return {tick,detections,stats:{...old.stats,candidates:old.detections.length,accepted:detections.length,marked,threshold:seg.threshold}}
}
