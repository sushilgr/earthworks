// One contiguous block per view. The original Frame is 576 bytes. Align
// each range for WebGPU and bind only its own bytes, including on Metal.
// Mirror copies are recorded after sensor capture, never before it.
export function frames22(dev,slots,words=144){
 const B=GPUBufferUsage,q=dev.queue,bytes=words*4,align=dev.limits.minUniformBufferOffsetAlignment;
 const step=Math.ceil(bytes/align)*align,span=step/4;
 const table=new Float32Array(slots*span),mirror=new Float32Array(table.length);
 const buffer=dev.createBuffer({label:'Pier 22 · frame rows',size:table.byteLength,usage:B.UNIFORM|B.COPY_DST});
 const stats={frames:0,copies:0,writes:0,rows:0};
 const range=slot=>{
  if(slot<0||slot>=slots)throw RangeError('Frame slot '+slot);
  return {buffer,offset:slot*step,size:bytes}
 };
 return {range,stats,put(i,src){table.set(src,i*span)},
  flush(n){q.writeBuffer(buffer,0,table,0,n*span);stats.frames++;stats.rows+=n;stats.writes++},
  mirrorSource:()=>dev.createBuffer({label:'Rear-view frame rows',size:table.byteLength,usage:B.COPY_SRC|B.COPY_DST}),
  reflect(encoder,src,data,n){
    const end=n*span;mirror.set(table.subarray(0,end));
    const lens=data.subarray(0,16),head=data.subarray(32,47);
    for(let j=0;j<end;j+=span){mirror.set(lens,j);mirror.set(head,j+32)}
    q.writeBuffer(src,0,mirror,0,end);encoder.copyBufferToBuffer(src,0,buffer,0,end*4);
    stats.copies++;stats.writes++;
  }
 }
}

// The bed kernel is a pure four-pass integer stencil. Store only its opening
// input/output pairs while the disposable loading scene is running. On a fresh
// start, compare every cell including all barrier and activity bits. Stop using
// the prefix at the first difference. Poses and controls always run live.
export function openingBed22(host,count=8){
 const rows=[],stats={stored:0,hits:0,misses:0,dispatched:0};
 let recording=true,next=0;
 return {stats,begin(){recording=false;next=0;stats.hits=stats.misses=stats.dispatched=0},
  destroy:()=>host.destroy(),
  async step(src,out){
   if(!recording&&next<rows.length){
    const row=rows[next++];let j=0;
    if(src.length===row.src.length)while(j<src.length&&src[j]===row.src[j])j++;
    if(j===src.length&&j===row.src.length){
     out.set(row.dst);stats.hits++;return out
    }
    next=rows.length;stats.misses++
   }
   const copy=recording&&rows.length<count?src.slice():null;
   stats.dispatched++;
   const dst=await host.step(src,out);
   if(copy){rows.push({src:copy,dst:dst.slice()});stats.stored=rows.length}
   return dst
  }
 }
}
