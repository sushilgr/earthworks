// Re-render just the worksite and skyline into a small HDR reflection cube.
// The main shadow map is reused. Rebuild one side at a time as a wall opens.
// Ground and machines consume the same filtered lighting. No screen-edge UVs.
const faces=[[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0],[0,-1,0]];
const origin=[0,.25,3.62];
const kernel=`
@group(0) @binding(0) var src:texture_2d<f32>;
@group(0) @binding(1) var dst:texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(8,8) fn filterFaces(@builtin(global_invocation_id) g:vec3u){
 let pixel=vec2i(g.xy);
 if(any(g.xy>=textureDimensions(dst))){return;}
 let q=pixel*2;
 let a=textureLoad(src,q,0).rgb;
 let b=textureLoad(src,q+vec2i(0,1),0).rgb;
 let c=textureLoad(src,q+vec2i(1,0),0).rgb;
 let d=textureLoad(src,q+vec2i(1,1),0).rgb;
 textureStore(dst,pixel,vec4f(sqrt(.25*(a*a+b*b+c*c+d*d)),1.));
}`;
export async function reflections34(dev,aa,rows,frame){
 const T=GPUTextureUsage,edge=256,levels=7;
 const cube=dev.createTexture({label:'Earthworks · waterfront radiance',size:[edge,edge,6],mipLevelCount:levels,format:'rgba16float',usage:T.RENDER_ATTACHMENT|T.TEXTURE_BINDING|T.STORAGE_BINDING});
 const blank=dev.createTexture({size:[1,1,6],format:'rgba16float',usage:T.TEXTURE_BINDING}).createView({dimension:'cube'});
 const temp=(format)=>dev.createTexture({size:[edge,edge],format,usage:T.RENDER_ATTACHMENT,sampleCount:aa}).createView();
 const color=aa>1?temp('rgba16float'):null,z=temp('depth24plus');
 const mip=await dev.createComputePipelineAsync({label:'Earthworks · filter probe',layout:'auto',compute:{module:dev.createShaderModule({code:kernel}),entryPoint:'filterFaces'}});
 const finish=rows.mirrorSource();
 const bank=faces.map((dir,i)=>{
   const slice=Array.from({length:levels},(_,k)=>cube.createView({dimension:'2d',baseArrayLayer:i,arrayLayerCount:1,baseMipLevel:k,mipLevelCount:1}));
   return {row:rows.mirrorSource(),aim:dir.map((x,j)=>origin[j]+x),side:slice[0],chain:slice.slice(1).map((resource,k)=>
     dev.createBindGroup({layout:mip.getBindGroupLayout(0),entries:[{binding:0,resource:slice[k]},{binding:1,resource}]}))};
 });
 let identity=null,start=-1,last=-1,destroyed=0,cover=0,lighting=null,queued=0,face=0;
 const stats={faces:0,refreshes:0};
 function update(encoder,p,uniforms,count,draw,look,exposure=false,sun=false,cab=false){
   const t=p.clock,amount=p.stats?.broken||0,cloud=p.weather?.sky||0;
   const cold=identity!==p.plan||last>t||look!==lighting;
   if(!cold&&(queued===0&&(Math.abs(amount-destroyed)>=5||Math.abs(cover-cloud)>.11||t-start>240*7))){
     queued=6;start=t;destroyed=amount;cover=cloud;
   }
   if(cold){
     queued=6;face=0;start=t;identity=p.plan;destroyed=amount;cover=cloud;lighting=look;
   }else{
     // One face per opportunity. Give sensor exposures the full frame.
     // Prefer a frame that already has fresh shadow depth. Limit deferral
     // when a high refresh of the sun or mirrors leaves no such slot.
     const busy=amount-p.stats.sleeping>202;
     const gap=busy?92:12;
     if(queued===0||exposure||t-last<gap||((sun||cab)&&t-last<gap+12))return;
   }
   const saved=uniforms.slice(0,48);
   for(let n=0;n<(cold?6:1);n++){
     const b=bank[face];
     frame(uniforms,0,origin,b.aim,1,1,false,(face===2||face===3)?Math.PI/2:0);
     uniforms.set(origin,32);
     rows.reflect(encoder,b.row,uniforms,count);
     const pass=encoder.beginRenderPass({label:'Earthworks · reflect yard',
       colorAttachments:[{view:color||b.side,resolveTarget:color?b.side:undefined,loadOp:'clear',clearValue:{r:.55,g:.63,b:.72,a:1},storeOp:color?'discard':'store'}],
       depthStencilAttachment:{view:z,depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'discard'}});
     draw(pass,false,false,true,true);
     const filter=encoder.beginComputePass();filter.setPipeline(mip);
     let size=edge;
     for(const group of b.chain){size>>=1;filter.setBindGroup(0,group);filter.dispatchWorkgroups(Math.ceil(size/8),Math.ceil(size/8))}
     filter.end();face=(face+1)%6;queued--;stats.faces++;
   }
   uniforms.set(saved);
   rows.reflect(encoder,finish,uniforms,count);
   last=t;if(!queued)stats.refreshes++;
 }
 return {view:cube.createView({dimension:'cube'}),blank,update,stats}
}
