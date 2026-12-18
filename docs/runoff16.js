// Depth-averaged water film on a 28 cm grid. Flux is limited by the upstream
// volume, so an abrupt excavation or a drying front cannot create water.
const n=101,N=n*n,dx=.28,area=dx*dx,clamp=x=>Math.max(0,Math.min(1,x));
export function runoff16(yard){
 const head=new Float32Array(N),depth=new Float32Array(N),change=new Float32Array(N);
 const seed=yard.plan.seed*7.347;
 const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;const r=(a,b)=>{const n=Math.sin(35.87*a+72.45*b+seed)*39549.134;return (n-Math.floor(n))-.5};return ((1-u)*r(i,j)+u*r(i+1,j))*(1-v)+v*((1-u)*r(i,j+1)+u*r(i+1,j+1))};
 const surface=new Uint8Array(N),mask=new Float32Array(N);
 const {truck:a,truck2:b}=yard;
 let revision=0,initial=0,input=0,out=0,transfer=0,max=0,last=0,volume=0;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const k=i+n*j,x=i*dx-14,y=j*dx-14;
   // Shallow microrelief below the wheel contact grid spacing.
   mask[k]=.018*noise(.29*x,.43*y)+.008*noise(.8*x+2.1,.79*y)+.003*noise(2.6*x,2.8*y);
   depth[k]=Math.max(0,(yard.weather.wet-.44)*.008-mask[k]*.62)*clamp(yard.weather.wet*3);
   initial+=depth[k]*area
 }
 function step(dt){
   const {heights}=yard.earth,{offsets}=a.road,w=yard.weather;
   // 0 to 54 mm/h rain, reduced infiltration at saturation. No regrading
   // of the solid column here. Water and loose aggregate have separate budgets.
   const rain=dt*w.rain*.000015,drain=dt*(.0000035+.000011*(1-w.wet)+.000016*(1-w.sky));
   change.fill(0);
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){
     const k=i+n*j,idx=i*2+402*j;
     const z=heights[idx]+offsets[idx]+mask[k];
     const old=depth[k]+rain,loss=Math.min(old,drain+((!i||!j||j===n-1||i===n-1)?old*.45:0));
     input+=rain*area;out+=loss*area;
     depth[k]=old-loss;head[k]=z+depth[k]
   }
   // Elevate hydraulic head inside contact patches, then transfer to
   // adjacent cells. Driver speed and water availability limit the wake.
   for(const t of [a,b]){
     if(Math.abs(t.speed)<.05)continue;
     let wet=0;
     for(const q of t.road.wheels){
       if(!q.seen||Math.abs(q.x)>13.69||Math.abs(q.y)>13.69)continue;
       const k=Math.round(q.x/dx+50)+n*Math.round(q.y/dx+50);
       wet+=depth[k];
       head[k]+=.08*clamp(Math.abs(t.speed)/2.5);
     }
     t.spray16=clamp(wet/.019);
   }
   for(let j=0;j<n;j++)for(let i=0;i<n;i++){
     const k=i+n*j;if(depth[k]<.00003)continue;
     const v=head[k],l=i?Math.max(0,v-head[k-1]):0,r=i<n-1?Math.max(0,v-head[k+1]):0;
     const u=j?Math.max(0,v-head[k-n]):0,d=j<n-1?Math.max(0,v-head[k+n]):0;
     const diff=l+r+u+d;
     if(!diff)continue;
     const a=Math.min(depth[k]*.76/diff,dt*1.71);
     change[k]-=a*diff;transfer+=a*diff*area;
     if(l)change[k-1]+=a*l;if(r)change[k+1]+=a*r;if(u)change[k-n]+=a*u;if(d)change[k+n]+=a*d;
   }
   volume=max=0;
   for(let k=0;k<N;k++){
     const v=depth[k]=Math.max(0,depth[k]+change[k]);volume+=v*area;max=Math.max(max,v);
     surface[k]=Math.min(255,Math.round(v*27000));
   }
   revision++;
 }
 // Settle initial rainfall before the first frame.
 for(let i=0;i<7;i++)step(0.1);
 return {surface,get revision(){return revision},advance(tick){while(tick-last>=24){step(.1);last+=24}},
  audit(){return {cellM:dx,initialM3:initial,rainM3:input,lossM3:out,storedM3:volume,transportM3:transfer,balanceM3:initial+input-out-volume,maxM:max,revision}}}
}
