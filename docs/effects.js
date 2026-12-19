// A fixed-capacity secondary effects pool. Structural debris always belongs to C++.
export async function createEffects(device,layout,format,aa,code,shadowLayout,textures){
 const module=device.createShaderModule({code});
 const blend={color:{operation:'add',srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},alpha:{operation:'add',srcFactor:'zero',dstFactor:'one'}};
 const pipe=await device.createRenderPipelineAsync({
  layout:device.createPipelineLayout({bindGroupLayouts:[layout,shadowLayout]}),
  vertex:{module,entryPoint:'vs',buffers:[{arrayStride:64,stepMode:'instance',attributes:[0,16,32,48].map((offset,shaderLocation)=>({offset,shaderLocation,format:'float32x4'}))}]},
  fragment:{module,entryPoint:'fs',targets:[{format,blend}]},
  primitive:{topology:'triangle-list'},multisample:{count:aa},depthStencil:{format:'depth24plus',depthCompare:'less',depthWriteEnabled:false}});
 const limit=1152,stride=16,cloud=new Float32Array(limit*stride);
 // Predeclare the full shape. Emitting water, chip and dust events into
 // the same object used to put the hottest loop in dictionary mode.
 const pool=Array.from({length:limit},()=>({
   alive:false,low:false,water:false,chip:false,mineral:false,owner:-1,
   age:-0,life:-0,x:-0,y:-0,z:-0,vx:-0,vy:-0,vz:-0,base:-0,floor:-0,
   radius:-0,growth:-0,opacity:-0,red:-0,green:-0,blue:-0,phase:-0,
   spin:-0,aspect:-0,settle:-0,r:-0,alpha:-0
 }));
 const vb=device.createBuffer({size:cloud.byteLength,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.VERTEX});
 const bins=new Int32Array(64),next=new Int32Array(limit);
 const stats={active:0,dust:0,grit:0,visible:0,impacts:0,releases:0,landings:0,scrapes:0,bounces:0,entrained:0,wakeSamples:0,vents:0,fronts:0};
 let used=0,cursor=0,seed=731,budget=136,terrain=null;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const sat=x=>Math.min(1,Math.max(0,x));
 function elevation(x,y,fallback=0){
   return terrain&&Math.abs(x)<14&&Math.abs(y)<14?terrain.surface(x,y):fallback
 }
 // Release events include unloaded connections. A gravity release yields a
 // few falling crumbs, not the energetic jet produced by the wrecking ball.
 // Kinds 0/1/2/3/4 are strike, split, hard contact, scrape and discharge.
 function plume(x,y,z,q,kind,v,brick,owner,floor=0,wood=false){
   if(budget<1||!(q>0))return;
   const hit=kind===0,low=kind===2||kind===3,tool=kind>=3;
   const g=elevation(x,y,floor),grounded=low&&z<g+.62;
   const chips=owner>=0?0:Math.floor((hit?11+q*31:kind===1?.3+q*4:tool?2+q*4:.18+q*3.7)+rand());
   const mist=Math.floor((hit?3+q*5:kind===1?.11+q*.63:tool?1.6+q*2.4:.17+q*1.73)+rand());
   const count=Math.min(40+Math.round(18*q),Math.floor(budget),chips+mist);
   budget-=count;
   const speedScale=hit?1.15:grounded?.81:tool?.62:.49;
   for(let n=0;n<count;n++){
     // Interleave fog with grit so short bursts don't starve either phase.
     const o=pool[cursor];cursor=(cursor+1)%localCount;
     const chip=(((n+1)*chips/(chips+mist))|0)>((n*chips/(chips+mist))|0);
     const theta=rand()*6.283185,c=Math.cos(theta),s=Math.sin(theta),size=rand();
     const speed=(.32+rand()**1.35*(chip?5.1:2.34))*(.42+q*.81)*speedScale;
     const influence=tool?.29:hit?-.105:0;
     o.x=x+.083*c;o.y=y+.083*s;o.z=Math.max(g+.045,z+.028+(chip?.01:rand()*.14));
     o.vx=c*speed+influence*v[0];o.vy=s*speed+influence*v[1];
     o.vz=(chip?(rand()*3.9-(low?.25:.69))*speedScale*(.47+q):(.18+rand()*.63)*(hit?1.45:1.0))+
         (tool?Math.min(.7,Math.max(-.7,v[2]*.3)):hit?-v[2]*.06:0);
     o.owner=owner;o.mineral=false;o.chip=chip;o.water=false;o.alive=true;o.age=0;o.floor=g;o.base=floor;
     o.life=chip?(wood?.78:1.28)+rand()*.91:(tool?1.1:2.18)+rand()*(tool?1.14:2.2);
     o.radius=chip?.008+(.023+.033*q)*size**2:.15+rand()*.235+.146*q;
     o.opacity=chip?.98:(hit?.46:tool?.39:grounded?.47:.395)*(.66+.51*rand())*(.58+.52*q);
     o.growth=chip?0:(.25+rand()*.31)*(tool?.90:1.29)*(.66+.76*q);
     const warm=brick&&rand()>.3,shade=.84+.22*rand();
     o.red=(chip?(warm?.61:.68):.815)*shade;
     o.green=(chip?(warm?.34:.615):warm?.687:.762)*shade;
     o.blue=(chip?(warm?.224:.543):warm?.562:.682)*shade;
     o.phase=rand()*70;o.spin=(rand()-.5)*(chip?23:.61);
     o.aspect=chip?.34+rand()*.87:grounded?1.44+rand()*.32:1+rand()*.27;
     o.low=grounded;o.settle=chip?0:.035+.23*size*size;
     
     if(wood&&chip){o.aspect=.17;o.radius*=1.44;o.red=.59;o.green=.39;o.blue=.23;}
   }
 }
 // One small event per failed fixture. The same bounded particle pool drives
 // wood splinters, dust and the short water jet left by a broken standpipe.
 let street=null,reported=new Set(),sprays=[];
 function streetFX(props,dt){
   if(street!==props){
     street=props;reported.clear();sprays=[];
     for(const a of pool)if(a.owner===-1)a.alive=false
   }
   if(!props||dt<=0)return;
   if(reported.size<props.stats.broken)for(const item of props.items){
     if(!item.broken||reported.has(item))continue;
     reported.add(item);
     const b=item.parts[0],[x,y,z]=b.home;
     const wood=item.kind==='fence'||item.kind==='bench',hose=item.kind==='hydrant';
     if(hose)sprays.push({x,y,z:item.ground,age:0,credit:0});
     plume(x,y,Math.min(z,item.ground+.59),wood?1:.66,1,b.v,false,-1,item.ground,wood);
   }
   for(const o of sprays){
     o.age+=dt;
     const power=Math.min(1,Math.max(0,(8-o.age)/3.5));
     o.credit=Math.min(6,o.credit+dt*power*75);
     while(o.credit>=1&&budget>1){
       o.credit--;budget--;
       const a=pool[cursor];cursor=(cursor+1)%localCount;
       const k=rand()*6.2832,s=.32+rand()*.88;
       Object.assign(a,{owner:-1,alive:true,water:true,low:false,mineral:false,settle:0,base:o.z,x:o.x,y:o.y,z:o.z+.13,floor:o.z,
         vx:Math.cos(k)*s+.32,vy:Math.sin(k)*s+.23,vz:power*(5.9+rand()*2.55),
         age:0,chip:true,radius:.025+.038*rand(),growth:.044,opacity:.61,
         life:1.06+.59*rand(),red:.74,green:.865,blue:.905,phase:rand()*.27,spin:1.86*rand()-.93,aspect:.55})
     }
   }
   if(sprays.length&&sprays[0].age>=8)sprays=sprays.filter(o=>o.age<8)
 }
 // A single fixed-size table combines repeated contact patches in the same
 // half-metre cell. Buried contacts cannot fill the air every solver tick.
 const marks=new Float64Array(2048);
 let clock=0,scene=null,lastTick=-1;
 function suppress(x,y,z,dt){
   const i=((Math.floor(x*2)*73856093)^(Math.floor(y*2)*19349663)^(Math.floor(z*2)*83492791))&2047;
   if(marks[i]>clock)return true;
   marks[i]=clock+dt;return false
 }
 function implementFX(yard){
   if(!yard||yard.clock===lastTick)return;
   lastTick=yard.clock;
   const samples=yard.rubble?.events;
   if(!samples?.length)return;
   for(const b of samples){
     const {x,y,z,vx,vy,vz,kg,kind}=b;
     if(!Number.isFinite(x+y+z+vx+vy+vz+kg)||suppress(x,y,z,.068))continue;
     const power=sat(Math.sqrt(Math.max(0,kg))*(.36+Math.min(5,Math.hypot(vx,vy,vz)))/27);
     plume(x,y,z,.16+.84*power,kind==='blade'||kind==='scoop'?3:4,[vx,vy,vz],false,-2);
     stats.scrapes++;
     // A blade or discharge lofts suspended fines already near the contact.
     for(const a of pool){
       if(!a.alive||a.chip||a.age<.11||a.z-z>1.13)continue;
       const dx=a.x-x,dy=a.y-y,dz=a.z-z;
       const w=1-(dx*dx+dy*dy+dz*dz)*.54;
       if(w<=0)continue;
       const k=.36*power*w;
       a.vx+=k*(vx-a.vx);a.vy+=k*(vy-a.vy);
       a.vz+=k*(.7+.4*Math.abs(vz)-a.vz);
       stats.entrained++;
     }
   }
 }
 // Momentum coupling is one-way from the structural solver into the air.
 // Splat each moving fragment onto the eight nearest points of a 1.35 m
 // velocity grid. Cells share 4096 slots. A key check rejects hash aliases,
 // and a per-frame stamp drops stale momentum when a fragment comes to rest.
 const grid=4096,keys=new Int32Array(grid),stamp=new Uint32Array(grid);
 const air=new Float32Array(grid*4);
 let epoch=0;
 function slot(key){return Math.imul(key,0x9e3779b1)>>>20}
 function wakes(reactors,lots){
   epoch=(epoch+1)>>>0;if(!epoch){stamp.fill(0);epoch=1}
   let live=0;
   for(let i=0;i<reactors.length;i++){
     const v=reactors[i].projectiles;if(!v?.length)continue;
     const {x=0,y=0,z=0,yaw=0}=lots?.[i]?.site??{},c=Math.cos(yaw),s=Math.sin(yaw);
     const n=v.length/9;
     // Rotate the subset for very large collapses. Sleeping bodies have negative mass.
     const step=Math.ceil(n/160);
     for(let j=(epoch%step)*9;j<v.length;j+=step*9){
       if(v[j+8]<=0)continue;
       const u=c*v[j+4]-s*v[j+5],w=s*v[j+4]+c*v[j+5],h=v[j+6];
       const speed2=u*u+w*w+h*h;if(speed2<.36)continue;
       const px=(x+c*v[j+1]-s*v[j+2])/1.35,py=(y+s*v[j+1]+c*v[j+2])/1.35,pz=(z+v[j+3])/1.35;
       const ix=Math.floor(px),iy=Math.floor(py),iz=Math.floor(pz);
       const a=px-ix,b=py-iy,e=pz-iz;
       const scale=Math.min(1,8/Math.sqrt(speed2)),area=Math.min(1.6,v[j+7]*v[j+7]*2.8)*step;
       for(let k=0;k<8;k++){
         const key=ix+(k&1)+(iy+((k>>1)&1))*512+(iz+(k>>2))*262144;
         const at=slot(key),off=at*4;
         if(stamp[at]!==epoch||keys[at]!==key){
           stamp[at]=epoch;keys[at]=key;air[off]=air[off+1]=air[off+2]=air[off+3]=0
         }
         const weight=area*(k&1?a:1-a)*(k&2?b:1-b)*(k&4?e:1-e);
         air[off]+=weight*u*scale;air[off+1]+=weight*w*scale;
         air[off+2]+=weight*h*scale;air[off+3]+=weight;
       }
       if(++live>=512)return live
     }
   }
   return live
 }
 function stir(a,d){
   const key=Math.round(a.x/1.35)+Math.round(a.y/1.35)*512+Math.round(a.z/1.35)*262144;
   const at=slot(key);
   if(stamp[at]!==epoch||keys[at]!==key)return;
   const off=at*4,m=air[off+3];
   if(m<.004)return;
   const k=Math.min(.44,4.2*d)/(1+m);
   a.vx+=k*(air[off]-.78*m*a.vx);a.vy+=k*(air[off+1]-.78*m*a.vy);
   // A downward wake impinging on the ground rolls back into the cloud.
   const vz=air[off+2],rise=vz<0?sat(1-(a.z-a.floor)/.46):0;
   a.vz+=k*(vz*(1-1.43*rise)-.78*m*a.vz);stats.wakeSamples++;
 }
 // The fracture solver reports the opening face and the work dissipated
 // there. A grain jet, a denser short cloud and the low falling component
 // have different drift, drag and lifetimes. Changes of camera do not emit.
 function fractureAir(x,y,z,nx,ny,nz,joules,material,type,owner,floor){
   if(material===3||budget<1||!(joules>.1))return;
   const hit=type===0,down=type===3,split=type===4;
   if(!hit&&suppress(x,y,z,down?.106:.047))return;
   const weight=sat(Math.sqrt(joules/(hit?850:down?480:split?14:76)));
   const count=Math.min(budget|0,Math.ceil((hit?8+15*weight:down?.39+2.12*weight:.79+2.04*weight)));
   const base=elevation(x,y,floor),clay=material===4;
   budget-=count;
   for(let j=0;j<count;j++){
     const a=pool[cursor];cursor=(cursor+1)%localCount;
     const theta=6.283185*rand(),ca=Math.cos(theta),sa=Math.sin(theta);
     const size=rand(),powder=rand(),fall=down||powder<.42;
     const r=hit?(.23+.61*Math.sqrt(rand()))*(.42+.58*weight):(down?.21:.119)*Math.sqrt(rand());
     const u=(.51+.71*rand())*(hit?2.82:down?1.71:1.2)*(.24+weight*.76);
     const fan=(hit?3.39:down?1.36:1.2)*(.28+.72*rand());
     a.owner=owner;a.alive=true;a.chip=a.water=false;a.mineral=true;a.low=down;
     // Spread the radial component in the tangent plane so a frontal
     // strike paints a crown on the workface, instead of filling the wall.
     const tang=hit&&Math.abs(nz)<.83;
     const projX=tang?-ny*ca:ca,projY=tang?nx*ca:sa;
     a.x=x+nx*.06+r*projX;a.y=y+ny*.06+r*projY;
     a.z=Math.max(base+.045,z+.08*nz+.15*(rand()-.4)+(tang?r*sa:0));
     a.vx=nx*u*(down?.18:1.)+projX*fan;a.vy=ny*u*(down?.18:1.)+projY*fan;
     a.vz=(down?.24:.35)*nz*u+(tang?sa*fan*.89:0)+(rand()-.36)*(hit?2.8:.87)-(fall&&!down?.47:0.);
     a.age=0;a.life=(fall?2.74:4.89)+rand()*(fall?1.67:2.01);
     a.radius=.09+size*.195+(hit?.251:split?.137:.109)*weight;
     a.opacity=(.183+weight*.177)*(.69+rand()*.45)*(hit?1.42:down?1.:1.05);
     a.growth=(.31+.46*rand())*(hit?1.17:down?.9:.78);
     a.phase=rand()*91;a.spin=(rand()-.5)*1.18;a.settle=fall?.36+rand()*.63:.043+.13*rand();
     a.floor=base;a.base=floor;a.aspect=down?1.62+.57*rand():.89+.36*rand();
     const warm=clay?.54+.46*rand():0.,shade=.9+.16*rand();
     a.red=shade*(.768+.032*warm);a.green=shade*(.721-.097*warm);a.blue=shade*(.659-.145*warm);
   }
 }
 // Coarse, rolling front of fines driven by the air swept by descending
 // masonry. Use the projected body area times vertical travel, not a timed
 // emitter. Spawn from an actual falling mass, chosen by its flux. This is
 // one-way transport of dust in the wake, not a load on the crane.
 const canopy=80,localCount=limit-canopy;
 let crest=localCount,windSeed=10952;
 const gustNoise=()=>((windSeed=(Math.imul(windSeed,1664525)+1013904223)>>>0)/4294967296);
 function rollOut(p,prev,i,d,x,y,z,c,h,wet){
   if(d<=0)return;
   const v=p.projectiles;
   if(!v||v.length<18*9){prev.volume=0;return}
   const rho=p.state.material===2?2210:1810;
   let flux=0,choice=-1,falling=0;
   for(let j=0;j<v.length;j+=9){
     const velocity=-v[j+6],mass=v[j+8],height=v[j+3];
     if(velocity<1.29||mass<5.||height<.04)continue;
     const side=Math.cbrt(mass/rho);
     const swept=side*side*Math.min(10,velocity-1.29)*(.39+.61*sat(1-height/5));
     flux+=swept;falling++;
     if(gustNoise()*flux<swept)choice=j
   }
   const displaced=Math.max(0,flux-2.8)*sat((falling-8)/38)*d;
   prev.volume=(prev.volume||0)*Math.max(0,1.-.92*d)+displaced*(1.-.78*wet);
   if(choice<0||prev.volume<1.09||displaced===0||frontBudget<1)return;
   prev.volume=Math.min(2.3,prev.volume-1.09);
   frontBudget--;stats.vents++;
   const j=choice,u=v[j+1],w=v[j+2],height=v[j+3];
   const px=x+u*c-w*h,py=y+u*h+w*c,pz=z+height;
   const base=elevation(px,py,z),driving=sat((flux-2.8)/48);
   const down=Math.min(11.,-v[j+6]);
   const curl=gustNoise(),power=gustNoise();
   const skimming=pz-base<2.04+down*.24;
   const angle=6.283185*gustNoise(),cross=Math.cos(angle),radial=Math.sin(angle);
   // Exterior wakes follow the free street side of the wall. Inside,
   // allow a fall through an open floor to propagate in either direction.
   const outward=w<p.bounds.min[1]+1.37?-1.:w>p.bounds.max[1]-1.47?1.:0.;
   const vent=(skimming?.62:.33)*down*(.53+.46*power);
   const along=cross*.67+.12*sat(u-9.48)-.12*sat(9.48-u);
   const across=outward!==0?outward*(.75+.25*Math.abs(radial)):radial;
   const a=pool[crest];if(++crest>=limit)crest=localCount;
   a.alive=a.mineral=true;a.water=a.chip=false;a.low=skimming;a.owner=i;
   a.x=px;a.y=py;a.z=Math.max(base+.13,pz-.13);
   a.base=z;a.floor=base;a.age=0;
   a.vx=c*(along*vent+v[j+4]*.26)-h*(across*vent+v[j+5]*.26);
   a.vy=h*(along*vent+v[j+4]*.26)+c*(across*vent+v[j+5]*.26);
   a.vz=skimming?.29+.12*down+.43*curl:-.34*down;
   a.phase=gustNoise()*117.;a.spin=(gustNoise()-.5)*1.34;
   a.life=3.29+2.47*gustNoise()+.43*driving;
   a.radius=.225+.37*driving+.15*power;
   a.growth=(.82+.81*curl)*(.82+.53*driving);
   a.opacity=(.412+.34*driving)*(.74+.31*power)*(1.-.62*wet);
   a.aspect=skimming?1.18+curl*.61:.79+.33*curl;
   a.settle=.107+.21*gustNoise();
   const shade=.9+.14*gustNoise(),clay=p.state.material===2?0.:gustNoise();
   a.red=.736*shade;a.green=(.704-.054*clay)*shade;a.blue=(.667-.084*clay)*shade;
 }
 let frontBudget=4;
 const histories=[];
 function reset(){
   for(const o of pool)o.alive=false;
   histories.length=0;cursor=used=clock=0;seed=731;budget=136;crest=localCount;frontBudget=4;windSeed=10952;
   street=null;reported.clear();sprays=[];marks.fill(0);lastTick=-1;scene=null;
   for(const key in stats)stats[key]=0
 }
 const still=[0,0,0];
 function advance(reactors,dt,lots,rig,site,props,yard,cam){
   const d=Math.max(0,Math.min(dt,.08333));
   if(scene!==props){reset();scene=props}
   terrain=yard?.earth?.surface?yard.earth:null;
   clock+=d;frontBudget=Math.min(4,frontBudget+41*d);budget=Math.min(136,budget+305*d);
   streetFX(props,d);
   implementFX(yard);
   for(let i=0;i<reactors.length+(rig?1:0);i++){
     const moving=i===reactors.length,p=moving?rig:reactors[i],s=p.state,ev=p.events;
     let prev=histories[i];
     if(prev?.source!==p||prev.generation!==s.generation){
       for(const a of pool)if(a.owner===i)a.alive=false;
       prev=histories[i]={source:p,generation:s.generation,last:-1,spall:0,lastBall:-1};
     }
     if(prev.last===s.time)continue;
     prev.last=s.time;
     const spall=Math.max(0,(s.spallEnergyJ||0)-prev.spall);prev.spall=s.spallEnergyJ||0;
     if(!ev.length&&!p.bursts?.length&&(moving||!p.projectiles||p.projectiles.length<18*9))continue;
     const {x=0,y=0,z=0,yaw=0}=(moving?site:lots?.[i]?.site)??{},c=Math.cos(yaw),h=Math.sin(yaw);
     if(!moving)rollOut(p,prev,i,d,x,y,z,c,h,yard?.weather?.wet||0);
     const brick=s.material!==2;
     if(p.bursts&&!moving){
       const b=p.bursts;
       // Primary impacts keep priority when multiple seams open at once.
       for(let pass=0;pass<2;pass++)for(let k=0;k<b.length;k+=9){
          if((b[k+8]===0)!==(pass===0))continue;
          if(!pass&&clock-(prev.crush??-1)<.075)continue;
          if(!pass)prev.crush=clock;
          fractureAir(x+c*b[k]-h*b[k+1],y+h*b[k]+c*b[k+1],z+b[k+2],
              c*b[k+3]-h*b[k+4],h*b[k+3]+c*b[k+4],b[k+5],b[k+6],b[k+7],b[k+8],i,z);
       }
     }
     for(let j=0;j<ev.length;j+=5){
       const kind=ev[j+4],impulse=Math.abs(ev[j+3]);
       const px=x+c*ev[j]-h*ev[j+1],py=y+h*ev[j]+c*ev[j+1],pz=z+ev[j+2];
       if(kind===0){
         // A remote ball collision also appears on the held hoist.
         if(moving||clock-prev.lastBall<.075)continue;
         prev.lastBall=clock;
         const v=rig?.state.velocity??s.velocity;
         const yawRig=rig?site?.yaw||0:yaw,co=Math.cos(yawRig),si=Math.sin(yawRig);
         const q=sat(Math.sqrt(Math.max(0,s.lastImpactJ||0)/68000)+.05);
         if(!p.bursts?.length)plume(px,py,pz,q,0,[co*v[0]-si*v[1],si*v[0]+co*v[1],v[2]],brick,i,z);
         stats.impacts++;
       }else if(kind===1){
         if(suppress(px,py,pz,.047))continue;
         plume(px,py,pz,.13+.87*sat(Math.sqrt(impulse/1450+spall/920)),1,still,brick,i,z);
         stats.releases++;
       }else if(impulse>85&&!suppress(px,py,pz,.125)){
         plume(px,py,pz,sat(Math.sqrt((impulse-80)/1030)),2,still,brick,i,z);
         stats.landings++;
       }
     }
   }
   // Height-dependent river breeze, rolling eddies and finite suspension.
   // The puff dilutes as its envelope expands. Camera changes never age it.
   const eye=cam?.eye,aim=cam?.aim;
   const fx=eye&&aim?aim[0]-eye[0]:0,fy=eye&&aim?aim[1]-eye[1]:0,fz=eye&&aim?aim[2]-eye[2]:0;
   const inv=1/(Math.hypot(fx,fy,fz)||1),wx=yard?.weather;
   const wind=(wx?wx.wx*.23:.48)+.13*Math.sin(.87*clock),gust=(wx?wx.wy*.23:0)+.19*Math.sin(clock*.53);
   const ball=rig?.state.ball,rx=Math.cos(site?.yaw||0),ry=Math.sin(site?.yaw||0);
   const bx=ball?site.x+rx*ball[0]-ry*ball[1]:-1e6,by=ball?site.y+ry*ball[0]+rx*ball[1]:-1e6,bz=ball?ball[2]+(site.z||0):0;
   const drag=Math.exp(-1.39*d),powderDrag=Math.exp(-2.58*d),wake=d>0&&wakes(reactors,lots);
   bins.fill(-1);
   stats.active=stats.dust=stats.grit=0;
   let screen=0,frontFill=0;stats.fronts=0;
   for(let k=0;k<limit;k++){
     const a=pool[k];if(!a.alive)continue;
     const broad=k>=localCount;
     a.age+=d;if(a.age>=a.life){a.alive=false;continue}
     if(a.chip){a.vz-=9.81*d;}
     else {
       if(wake)stir(a,d);
       if(a.mineral&&d>0){
         // Exclude the moving steel sphere. Remove the inward velocity
         // component, letting the cloud roll up along its shoulders.
         const dx=a.x-bx,dy=a.y-by,dz=a.z-bz,L=dx*dx+dy*dy+dz*dz;
         if(L<.608&&L>.000001){
           const len=Math.sqrt(L),u=dx/len,v=dy/len,w=dz/len;
           const gap=.78-len;
           const n=Math.max(0,-u*a.vx-v*a.vy-w*a.vz)+Math.min(1.21,gap*4);
           a.x+=gap*u;a.y+=gap*v;a.z+=gap*w;
           a.vx+=n*u;a.vy+=n*v;a.vz+=n*w;
         }
       }
       const eddy=Math.sin(a.phase+1.84*a.age+.41*a.x-.33*a.y);
       const shear=Math.min(1,Math.max(0,(a.z-a.floor)*.83)),jet=(a.low?.2:.31)/(1+1.87*a.age);
       const damp=a.mineral&&!broad?powderDrag:drag;
       const yieldAir=a.mineral?.21*Math.sin(3.3*a.age+a.phase*.61):0;
       a.vx=damp*a.vx+(1-damp)*(wind*(.43+.57*shear)+eddy*.22+yieldAir);
       a.vy=damp*a.vy+(1-damp)*(gust-.15-.12*eddy+.63*yieldAir);
       a.vz=damp*a.vz+(1-damp)*(jet-a.settle+eddy*.126+yieldAir);
     }
     a.x+=a.vx*d;a.y+=a.vy*d;a.z+=a.vz*d;
     a.floor=elevation(a.x,a.y,a.base);
     const h=a.floor+a.radius*(a.chip?.59:.48);
     if(a.z<h){
       if(a.water){a.alive=false;continue}
       a.z=h;
       if(a.chip&&a.vz<0){
         if(a.vz<-.65)stats.bounces++;
         a.vz=a.vz<-.78?-a.vz*(.18+.16*a.aspect):0;
         const slip=Math.max(0,1-6.35*d/Math.max(.035,Math.hypot(a.vx,a.vy)));
         a.vx*=.71*slip;a.vy*=.71*slip;a.spin*=.51;
       }else a.vz=Math.max(0,a.vz);
     }
     stats.active++;if(a.chip)stats.grit++;else stats.dust++;
     const t=a.age/a.life;
     a.r=a.radius+a.growth*a.age/(1+.26*a.age);
     a.alpha=a.opacity*(a.mineral?1./(1.+(broad?.19:.41)*a.age):1)*(a.chip?Math.min(1,5*(1-t)):Math.min(1,a.age*25)*(1-t)*(1-.53*t));
     if(a.alpha<.003)continue;
     const depth=eye&&aim?((a.x-eye[0])*fx+(a.y-eye[1])*fy+(a.z-eye[2])*fz)*inv:12;
     if(depth<.15)continue;
     if(!a.chip){
       // Limit translucent fill at near eye level without culling physics.
       const q=a.r/(depth*(cam?.fov||.37));
       if(q>1.32)continue;
       a.alpha*=sat((1.32-q)*1.19);
       const footprint=q*q*a.aspect*Math.min(1.,a.alpha*4.1);
       if(broad){frontFill+=footprint;stats.fronts++}else screen+=footprint;
     }
     const bin=Math.min(63,Math.floor(depth*2));
     next[k]=bins[bin];bins[bin]=k;
   }
   let j=0;
   const coarseLod=Math.min(1,Math.sqrt(5.2/Math.max(1,frontFill)));
   const lod=Math.min(1,Math.sqrt((10.25-.66*Math.min(5.2,frontFill))/Math.max(1,screen)));
   for(let i=63;i>=0;i--)for(let k=bins[i];k>=0;k=next[k]){
     const a=pool[k];
     cloud[j++]=a.x;cloud[j++]=a.y;cloud[j++]=a.z;cloud[j++]=a.r*(a.chip?1:k>=localCount?coarseLod:lod);
     cloud[j++]=a.red;cloud[j++]=a.green;cloud[j++]=a.blue;cloud[j++]=a.alpha;
     cloud[j++]=a.phase+a.age*a.spin;cloud[j++]=a.aspect;cloud[j++]=a.water?2:a.chip?1:0;cloud[j++]=a.phase;
     cloud[j++]=a.age;cloud[j++]=a.floor;cloud[j++]=a.low?1:0;cloud[j++]=a.age/a.life;
   }
   used=stats.visible=j/stride;
   if(j)device.queue.writeBuffer(vb,0,cloud,0,j);
 }
 return {stats,reset,advance,paint(pass){
   if(!used)return;
   pass.setPipeline(pipe);pass.setBindGroup(1,textures);pass.setVertexBuffer(0,vb);pass.draw(6,used);
 }};
}
