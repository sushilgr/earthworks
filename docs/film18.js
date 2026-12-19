// Four render passes. The camera recorder has its own integer attachments,
// hence exposure, lens glow and dithering never bleed into labels or depth.
export async function makeFilm(dev,screen,code){
 const module=dev.createShaderModule({label:'Harbor light · lens response',code});
 const errors=(await module.getCompilationInfo()).messages.filter(m=>m.type==='error');
 if(errors.length)throw Error(errors.map(m=>m.lineNum+' '+m.message).join(' '));
 const pipeline=entryPoint=>dev.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'quad18'},fragment:{module,entryPoint,targets:[{format:entryPoint==='finish18'?screen:'rgba16float'}]},primitive:{topology:'triangle-list'}});
 const [extract,blur,finish]=await Promise.all(['prefilter18','soften18','finish18'].map(pipeline));
 const optics=dev.createBuffer({size:16,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.UNIFORM});
 const glass=Array.from({length:2},()=>dev.createTexture({label:'Convex truck mirror',size:[240,240],format:'rgba16float',usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}).createView());
 const sampler=dev.createSampler({minFilter:'linear',magFilter:'linear'});
 let textures=[],views=[],stages=[],last='',msView;
 function resize(w,h,ms){
   for(const t of textures)t.destroy();
   textures=[1,4,8,16].map(q=>dev.createTexture({label:'Pier 18 · 1/'+q,size:[Math.ceil(w/q),Math.ceil(h/q)],format:'rgba16float',usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}));
   views=textures.map(t=>t.createView());msView=ms?.createView();
   stages=[extract,blur,blur,finish].map((pipe,i)=>{
     const res=i===3?[views[0],sampler,views[3],{buffer:optics},...glass]:[views[i],sampler];
     const bind=dev.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:res.map((resource,binding)=>({resource,binding}))});
     return {pipe,bind}
   });
 }
 function composite(encoder,out,look,amount,cab=false,focus=0){
    const distance=look==='survey'||cab||!focus?0:Math.round(focus*200)/200;
    const key=look+'/'+amount+'/'+cab+'/'+distance;
    if(last!==key){last=key;dev.queue.writeBuffer(optics,0,new Float32Array([amount,look==='late'?1.21:look==='dappled'?1.22:1.19,cab?1:-distance,look==='survey'?0:1]))}
    for(let i=look==='survey'||amount===0?3:0;i<4;i++){
      const pass=encoder.beginRenderPass({colorAttachments:[{view:i===3?out:views[i+1],loadOp:'clear',storeOp:'store'}]});
      const {pipe,bind}=stages[i];pass.setPipeline(pipe);pass.setBindGroup(0,bind);pass.draw(3);pass.end()
    }
 }
 return {resize,composite,glass,get resolved(){return views[0]},get multi(){return msView}}
}
