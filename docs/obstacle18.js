// Local terrain estimate and obstacle evidence in world metres. Only measured
// point coordinates and odometry enter this detector. A scan may be sparse,
// reordered or truncated. Never use a simulated class, beam or instance ID.
const clip=(v,a)=>Math.min(a,Math.max(-a,v));
export function createObstacle18(){
 const stats={mode:'adaptive',scans:0,candidates:0,groundRejected:0,isolatedRejected:0,kept:0,confirmed:0,
   gradePct:0,fitSupport:0,peakM:0,coverageLost:false,coverageHolds:0,smallConfirmed:0,sparseConfirmed:0,retainedScans:0,apronMatches:0,apronReferences:0,apronCaution:false};
 const U=new Float32Array(96),V=new Float32Array(96),Z=new Float32Array(96);
 const slopes=[],hits=[],kept=[],relief=[];let confirmed=false;
 let ox,oy,c,s,dir,base,grade,cross,empty=0,scene=null,aux=null,tick=-1;
 const prior=[];
 const compactEnabled=()=>stats.mode==='adaptive'||stats.mode==='phase20'||stats.mode==='phase19';
 function localGround(x,y){
   const dx=x-ox,dy=y-oy;
   return base+grade*dir*(dx*c+dy*s)+cross*(dy*c-dx*s)
 }
 function begin(p,t,d,front=null,scanTick=-1){
   tick=scanTick;stats.apronCaution=false;
   if(d!==1||tick<0||prior.length&&tick<=prior.at(-1).tick)prior.length=0;
   while(prior.length&&tick-prior[0].tick>168)prior.shift();
   hits.length=kept.length=relief.length=0;confirmed=false;stats.scans++;stats.peakM=stats.fitSupport=stats.gradePct=0;
   if(stats.mode==='baseline')return;
   scene=p;aux=front;ox=t.x;oy=t.y;c=Math.cos(t.yaw);s=Math.sin(t.yaw);dir=d;
   base=Number.isFinite(t.z)?t.z:0;grade=cross=0;
   // Lowest sample in each 1 x 1.2 m cell receives one vote, limiting the
   // leverage of dense walls. Anchor the fit to the truck's contact plane.
   Z.fill(Infinity);slopes.length=0;let seen=0;
   for(let i=0;i+2<p.length;i+=8){
     const x=p[i]-ox,y=p[i+1]-oy,z=p[i+2]-base;
     if(!Number.isFinite(x+y+z))continue;
     const u=(x*c+y*s)*dir,v=y*c-x*s;
     if(u>5.55&&u<14.8&&Math.abs(v)<2.3)seen++;
     if(!(Math.abs(z)<1.95))continue;
     if(!(u>=1.5&&u<17.5&&Math.abs(v)<3.6)||u<(dir>0?5.32:2.38)&&Math.abs(v)<1.5)continue;
     const k=6*Math.floor(u-1.5)+Math.floor((v+3.6)/1.2);
     if(z<Z[k]){Z[k]=z;U[k]=u;V[k]=v}
   }
   // With complete forward-sector loss do not infer free space. Allow one
   // dropped sweep. The rear view behind the tipper is intrinsically sparse.
   empty=dir>0&&!seen?empty+1:0;
   stats.coverageLost=empty>=2;
   if(empty===2)stats.coverageHolds++;
   for(let k=0;k<96;k++)if(isFinite(Z[k])&&U[k]>3)slopes.push(Z[k]/U[k]);
   // With no usable ground the flat prior is conservative on an uphill.
   if(slopes.length<6)return;
   slopes.sort((a,b)=>a-b);grade=clip(slopes[slopes.length>>1],.14);
   for(let pass=0;pass<3;pass++){
     let xx=25,xy=0,yy=12,xz=0,yz=0,n=0;
     for(let k=0;k<96;k++)if(isFinite(Z[k])){
       const u=U[k],v=V[k],z=Z[k],res=Math.abs(z-grade*u-cross*v);
       if(res>.22)continue;
       const w=Math.min(1,.065/Math.max(res,.001));
       xx+=w*u*u;xy+=w*u*v;yy+=w*v*v;xz+=w*u*z;yz+=w*v*z;n++
     }
     stats.fitSupport=n;
     if(n<6){grade=cross=0;break}
     const det=xx*yy-xy*xy;
     grade=clip((yy*xz-xy*yz)/det,.14);cross=clip((xx*yz-xy*xz)/det,.10)
   }
   stats.gradePct=100*grade
 }
 function offer(x,y,z,limit,receiving=false,front=false){
   if(!Number.isFinite(x+y+z))return;
   stats.candidates++;
   const legacy=stats.mode==='baseline',height=legacy?z:z-localGround(x,y);
   stats.peakM=Math.max(stats.peakM,height);
   // Preserve the lower fringe separately. Weak observations cannot
   // consume the high-obstacle budget or mask a stronger response.
   if(compactEnabled()&&height>=.125&&relief.length<192)relief.push({x,y,r:.08,height,receiving});
   if(front)return; // Additional rays supply compact and retained evidence only.
   // On the receiving strip retain low returns for vertical-face evidence.
   if(height<(legacy?(receiving?.83:limit):(receiving?.14:.345))){stats.groundRejected++;return}
   hits.push({x,y,r:.08,height,receiving})
 }
 function finish(){
   if(stats.mode==='baseline')kept.push(...hits);
   else {
     // Delivered heaps have broad shoulders and locally steep facets. A
     // standing face has a sharp drop over the same footprint. Accept a
     // compact elevated cluster, or an upright wall even above a wide heap.
     for(const a of hits)if(a.receiving&&a.height>=.72){
       a.face=hits.some(b=>b.receiving&&a.height-b.height>.44&&
           (a.x-b.x)**2+(a.y-b.y)**2<.095**2)
     }
     for(const a of hits){
       if(a.receiving&&a.height<.72)continue;
       let n=0,top=0,first=null,wall=false,shoulders=0;
       for(const b of hits){
         const d=(a.x-b.x)**2+(a.y-b.y)**2;
         if(d>=.70**2){
           if(a.receiving&&d<1.85**2&&b.height>.22)shoulders++;
           continue
         }
         top=Math.max(top,b.height);
         if(b.height>=.72||!b.receiving)n++;
         if(b.face){
           if(first&&(first.x-b.x)**2+(first.y-b.y)**2>.16**2)wall=true;
           first??=b
         }
         if(n>=3&&!a.receiving)break
       }
       if(n>=3&&(!a.receiving||wall||top>=1.06||shoulders<3&&top>=.82))kept.push(a)
     }
   }
   stats.isolatedRejected+=hits.length-kept.length;
   confirmed=kept.length>=3;
   if(!confirmed&&compactEnabled())findCompact();
   if((stats.mode==='adaptive'||stats.mode==='phase20')&&tick>=0&&dir===1)apronProfile();

   stats.kept+=kept.length;if(confirmed)stats.confirmed++;
   return kept
 }
 // A close approach clips the visible skirt of a heap at the bumper.
 // Keep measured world-space profiles for at most 0.70 s. A match needs
 // two distinct earlier viewpoints, a stable crest and a live observation.
 // No empty beam, missing scan or class label can establish a match.
 function apronProfile(){
   const crest=hits.filter(p=>p.receiving&&p.height>=.72);
   if(crest.length<2)return;
   let x=0,y=0,peak=0;
   for(const p of crest){x+=p.x;y+=p.y;peak=Math.max(peak,p.height)}
   x/=crest.length;y/=crest.length;
   if(peak>=1.06||crest.some(p=>p.face||(p.x-x)**2+(p.y-y)**2>.54**2))return;
   const skirt=hits.filter(p=>{
     const d=(p.x-x)**2+(p.y-y)**2;
     return p.receiving&&p.height>.22&&p.height<.65&&d>.70**2&&d<1.85**2
   });
   if(!confirmed&&crest.length>=3&&skirt.length>=6&&skirt.some(p=>
        (p.x-skirt[0].x)**2+(p.y-skirt[0].y)**2>.26**2)){
     prior.push({tick,ox,oy,x,y,peak,crest});
     if(prior.length>4)prior.shift();
     stats.apronReferences++;return
   }
   if(!confirmed||prior.length<2||!kept.every(p=>p.receiving&&p.height>=.72))return;
   const range=(x-ox)*c+(y-oy)*s;
   if(range<5.28||range>7.05||skirt.length>3)return;
   const a=prior.at(-1),b=prior.at(-2);
   if(tick-a.tick>100||a.tick-b.tick<20||Math.hypot(a.ox-b.ox,a.oy-b.oy)<.15||
      Math.hypot(ox-a.ox,oy-a.oy)<.13)return;
   for(const old of [a,b]){
     if((x-old.x)**2+(y-old.y)**2>.19**2||Math.abs(peak-old.peak)>.16)return;
     let matched=0;
     for(const q of crest)if(old.crest.some(p=>(p.x-q.x)**2+(p.y-q.y)**2<.215**2&&Math.abs(p.height-q.height)<.175))matched++;
     if(matched<Math.ceil(.70*crest.length))return
   }
   stats.apronMatches++;stats.apronCaution=true
 }
 // Two distinct beams may resolve an upright obstacle between rings. For
 // low relief, require a shared compact top and inspect the surrounding
 // road for the broad shoulders of a rubble fan or an uneven grade.
 function broadFill(x,y,low){
   // Acquire small targets on the receiving apron only if the survey
   // resolves clean ground on both sides. A cropped heap can look compact
   // at the tipper's near edge. This test never clears a confirmed stop.
   let n=0,left=false,right=false;
   for(const cloud of aux?[scene,aux]:[scene])for(let i=0;i<cloud.length;i+=8){
     const a=cloud[i],b=cloud[i+1],dx=a-x,dy=b-y,d=dx*dx+dy*dy;
     if(d>1.87**2||((a-ox)*c+(b-oy)*s)*dir<(dir>0?5.35:2.4))continue;
     const h=cloud[i+2]-localGround(a,b),v=dy*c-dx*s;
     if(low&&d<.55**2&&h>.335)return true;
     if(d>.55**2&&h>.105&&h<1.35&&++n>=3)return true;
     if(Math.abs(dx*c+dy*s)<.74&&Math.abs(h)<.095&&Math.abs(v)<1.22){
       if(v<-.395)left=true;
       if(v>.395)right=true
     }
   }
   return low&&!(left&&right)
 }
 function findCompact(){
   let tests=0;
   for(let i=0;i<relief.length;i++){
     const a=relief[i];if(a.height<.232)continue;
     for(let j=i+1;j<relief.length;j++){
       const b=relief[j];if(b.height<.232)continue;
       const d=(a.x-b.x)**2+(a.y-b.y)**2;
       if(d<.025**2||d>.41**2)continue;
       const sparse=Math.min(a.height,b.height)>.46;
       if(!sparse&&(Math.min(a.height,b.height)>.36||a.height+b.height<.53||Math.abs(a.height-b.height)>.092))continue;
       if(sparse&&Math.abs(a.height-b.height)>.32)continue;
       if(++tests>192)return; // Bound work on broad, dense deposits.
       const x=(a.x+b.x)/2,y=(a.y+b.y)/2;
       let skirt=0,tall=0;
       for(const p of relief){
         const ds=(p.x-x)**2+(p.y-y)**2;
         if(ds>1.55**2)continue;
         if(ds>.51**2&&p.height>.145)skirt++;
         if(p.height>.368)tall++;
         if(skirt>1||(!sparse&&tall)||(sparse&&a.receiving&&tall>2))break;
       }
       if(skirt>1||(!sparse&&tall)||(sparse&&a.receiving&&tall>2))continue;
       if(a.receiving&&broadFill(x,y,!sparse))continue;
       kept.length=0;kept.push(a,b);confirmed=true;
       a.compact=b.compact=true;
       if(sparse)stats.sparseConfirmed++;else stats.smallConfirmed++;
       return
     }
   }
 }
 function retains(last){
   if(!last?.compact||!compactEnabled())return false;
   if(!relief.some(p=>p.height>=.138&&(p.x-last.x)**2+(p.y-last.y)**2<.60**2))return false;
   stats.retainedScans++;return true
 }
 return {stats,begin,offer,finish,hits,retains,localGround,compactEnabled,get confirmed(){return confirmed},setMode(m){
   if(m!=='adaptive'&&m!=='baseline'&&m!=='phase18'&&m!=='phase19'&&m!=='phase20')return false;
   if(stats.mode!==m){for(const k in stats)stats[k]=0;empty=0;prior.length=0;stats.coverageLost=stats.apronCaution=false;stats.mode=m}
   return true
 }}
}
