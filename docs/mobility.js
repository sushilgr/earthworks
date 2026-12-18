// Crawler motion in metres, kilogrammes and seconds. The drive uses the
// 43-tonne carrier mass from Plant.h. Motion is integrated, never interpolated
// between addresses. Only reset() is allowed to place the carrier directly.
const PI=Math.PI, TAU=2*PI, dt=1/240;
const mass=43000,gravity=9.81,gauge=1.20,halfContact=1.8,topSpeed=2.05,maxYaw=.66;
const maxX=33,maxY=28,clearRadius=2.80;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const wrap=a=>a-TAU*Math.floor((a+PI)/TAU);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const input=x=>Number.isFinite(x)?clamp(x,-1,1):0;

export function trackHeight(earth,x,y){
 // Exact extents of the soil, central apron, streets and walkways in yard.js.
 if(Math.abs(x)<=14&&Math.abs(y)<=14)return earth.surface(x,y);
 if((x>=-21.05&&x<16.05&&y>=-14.05&&y<16.05)||
    (x>18.8&&x<31)||(x>-32.2&&x< -23.4)||
    (y>18.6&&y<29)||(y> -28&&y< -16.6))return -.02;
 const park=y> -57.6&&y< -47.2&&((x> -20&&x< -4.2)||(x> -.4&&x<15.6));
 return park?.23:.13
}
function footprint(b,hx,hy){
 return {x:b.x,y:b.y,hx,hy,c:Math.cos(b.yaw||0),s:Math.sin(b.yaw||0),extent:Math.hypot(hx,hy)}
}
function clearance(o,x,y){
 const dx=x-o.x,dy=y-o.y;
 const a=Math.max(0,Math.abs(dx*o.c+dy*o.s)-o.hx),b=Math.max(0,Math.abs(-dx*o.s+dy*o.c)-o.hy);
 return a*a+b*b
}
function updateMover(b,m){
 if(!m){b.x=b.y=200;return}
 b.x=m.x;b.y=m.y;b.c=Math.cos(m.yaw||0);b.s=Math.sin(m.yaw||0)
}
// 2-D SAT on the actual track envelope. The structure of each building is
// kept out of the travel lane even after a partial breach.
function overlap(o,x,y,c,s,hx=2.28,hy=1.53){
 const dx=x-o.x,dy=y-o.y,reach=o.extent+2.79;
 if(Math.abs(dx)>reach||Math.abs(dy)>reach)return false;
 const cc=Math.abs(c*o.c+s*o.s),ss=Math.abs(s*o.c-c*o.s);
 return Math.abs(dx*c+dy*s)<hx+cc*o.hx+ss*o.hy&&Math.abs(dy*c-dx*s)<hy+ss*o.hx+cc*o.hy&&
   Math.abs(dx*o.c+dy*o.s)<o.hx+cc*hx+ss*hy&&Math.abs(dy*o.c-dx*o.s)<o.hy+ss*hx+cc*hy
}
function collides(obs,x,y,yaw){
 if(Math.abs(x)>maxX||Math.abs(y)>maxY)return true;
 const c=Math.cos(yaw),s=Math.sin(yaw);
 for(let k=0;k<obs.length;k++)if(overlap(obs[k],x,y,c,s))return true;
 return false
}

// Sparse search on a 1 m eight-connected grid. The path is shortened by
// line-of-sight checks. A disk bounds the whole undercarriage through a pivot.
// The final clearance of a destination is verified again using oriented boxes.
export function plotRoute(start,end,obs,earth){
 const X=maxX*2+1,Y=maxY*2+1,N=X*Y;
 const free=(x,y,r=clearRadius)=>{
   for(let j=0;j<obs.length;j++){
    const o=obs[j];if(Math.abs(x-o.x)>o.extent+r||Math.abs(y-o.y)>o.extent+r)continue;
    if(clearance(o,x,y)<r*r)return false
   }
   return true
 };
 const looseStart=!free(start.x,start.y),looseEnd=!free(end.x,end.y);
 function open(a,b){
   const len=dist(a,b),steps=Math.ceil(len/.46);
   for(let k=1;k<=steps;k++){
     const t=k/steps,x=a.x+t*(b.x-a.x),y=a.y+t*(b.y-a.y);
     if(free(x,y))continue;
     if(looseStart&&a===start&&len*t<=3.6&&!collides(obs,x,y,start.yaw))continue;
     if(looseEnd&&b===end&&len*(1-t)<=3.6&&!collides(obs,x,y,end.yaw))continue;
     return false
   }
   return true
 }
 const dst={x:end.x,y:end.y,yaw:end.yaw};
 if(collides(obs,end.x,end.y,end.yaw))return [];
 if(open(start,end))return [dst];
 const cost=new Float64Array(N).fill(Infinity),prior=new Int32Array(N).fill(-1);
 const tested=new Int8Array(N),closed=new Uint8Array(N);
 const index=(x,y)=>(x+maxX)+(y+maxY)*X;
 const xy=i=>({x:i%X-maxX,y:Math.floor(i/X)-maxY});
 let queue=[];
 function push(id,g,prev){
   if(cost[id]<=g)return;
   cost[id]=g;prior[id]=prev;
   const node={id,f:g+dist(xy(id),end)};
   let i=queue.length;
   while(i>0){const p=(i-1)>>1;if(queue[p].f<=node.f)break;queue[i]=queue[p];i=p}
   queue[i]=node
 }
 function pop(){
   const ret=queue[0],v=queue.pop();
   if(queue.length){
     let i=0;
     while(2*i+1<queue.length){
       let j=2*i+1;if(j+1<queue.length&&queue[j+1].f<queue[j].f)j++;
       if(queue[j].f>=v.f)break;queue[i]=queue[j];i=j
     }
     queue[i]=v
   }
   return ret.id
 }
 const sx=Math.round(start.x),sy=Math.round(start.y),span=looseStart?4:2;
 for(let x=sx-span;x<=sx+span;x++)for(let y=sy-span;y<=sy+span;y++){
   if(Math.abs(x)>maxX||Math.abs(y)>maxY||!free(x,y))continue;
   const pt={x,y};if(open(start,pt))push(index(x,y),dist(start,pt),-1)
 }
 let found=-1;
 while(queue.length){
   const id=pop();if(closed[id])continue;closed[id]=1;
   const here=xy(id);
   if(dist(here,end)<4.5&&open(here,end)){found=id;break}
   for(let k=-1;k<=1;k++)for(let j=-1;j<=1;j++){
     if(!k&&!j)continue;const x=here.x+k,y=here.y+j;
     if(Math.abs(x)>maxX||Math.abs(y)>maxY)continue;
     const i=index(x,y);if(closed[i])continue;
     if(!tested[i])tested[i]=free(x,y)?1:-1;
     if(tested[i]<0||k&&j&&!free(x-k*.5,y-j*.5))continue;
     const rough=earth&&Math.abs(x)<14&&Math.abs(y)<14?Math.abs(earth.surface(x,y)):0;
     push(i,cost[id]+(k&&j?Math.SQRT2:1)+rough*1.3,id)
   }
 }
 if(found<0)return [];
 const raw=[end];for(let i=found;i>=0;i=prior[i])raw.push(xy(i));
 raw.reverse();
 let at=start;const result=[];
 for(let i=0;i<raw.length;){
   let j=raw.length-1;
   while(j>i&&!open(at,raw[j]))j--;
   at=raw[j];result.push(at===end?dst:at);i=j+1
 }
 return result
}

// Least-squares plane through five support stations on each tread, with a
// limited compliance correction so the front idlers ride up over kerbs.
function readSupport(dst,earth,pose){
 let sum=0,sx=0,sy=0,top=-Infinity;
 const c=Math.cos(pose.yaw),s=Math.sin(pose.yaw),h=dst.h;
 for(let k=0;k<10;k++){
   const a=((k%5)-2)*.9,b=k<5?-gauge:gauge;
   const z=trackHeight(earth,pose.x+a*c-b*s,pose.y+a*s+b*c);
   h[k]=z;sum+=z;sx+=a*z;sy+=b*z
 }
 const gx=sx/16.2,gy=sy/14.4;
 const pitch=clamp(gx,-.27,.27),roll=clamp(gy,-.24,.24);
 for(let k=0;k<10;k++)top=Math.max(top,h[k]-((k%5)-2)*.9*pitch-(k<5?-gauge:gauge)*roll);
 dst.gx=gx;dst.gy=gy;dst.pitch=Math.atan(pitch);dst.roll=Math.atan(roll);
 dst.z=.1*sum+Math.max(0,top-.1*sum)*.73;
 return dst
}
export function createMobility(){
 const sup={h:new Float64Array(10)};
 let obstacles=[],cursor=0,dir=0,freeze=0,retry=0,departure=0,routeLength=0;
 const drive={speed:0,yawRate:0,remaining:0,distance:0,trackLeft:0,trackRight:0,stuck:false,
   blocked:false,atTarget:true,navigating:false,goal:null,route:[],pitch:0,roll:0,loadRatio:0,
   drawbarN:0,leftN:0,rightN:0,powerW:0,slip:0,headingError:0,
   reset(plan,earth){
     const p=plan.site={...plan.lots[plan.lot].pad};
     readSupport(sup,earth,p);p.z=sup.z;
     this.speed=this.yawRate=this.remaining=this.distance=this.trackLeft=this.trackRight=0;
     this.drawbarN=this.leftN=this.rightN=this.powerW=this.slip=this.loadRatio=this.headingError=0;
     this.stuck=this.navigating=this.blocked=false;this.atTarget=true;
     this.pitch=sup.pitch;this.roll=sup.roll;this.goal={...p};this.route=[];
     cursor=dir=freeze=retry=0;refresh(plan,earth);return this
   },
   target(plan,earth){
     refresh(plan,earth);
     const p=plan.site,end=this.goal={...plan.lots[plan.lot].pad};
     this.route=plotRoute(p,end,obstacles,earth);
     cursor=dir=freeze=retry=0;this.stuck=!this.route.length;this.blocked=this.stuck;
     this.atTarget=arrived(p);this.navigating=!this.atTarget&&!this.stuck;
     this.remaining=this.route.length?lengthLeft(p):dist(p,end);
     departure=p.yaw;routeLength=this.remaining;
     return !this.stuck
   },
   // Counter-rotate the house while the tracks pivot. Change the boom's
   // world heading in open space, before the final street-side alignment.
   // These are ordinary hydraulic commands, subject to all contact limits.
   pilot22(op,plan,s){
     const d=this.remaining,blend=clamp((routeLength-d-2.5)/Math.max(1,routeLength-8),0,1);
     // Clear the end of the eastern row before bringing the counterweight
     // around. The first waypoint leaves only the width of the crawler.
     const eastExit=this.goal.x>24&&Math.abs(wrap(departure))<.06;
     const open=eastExit?clamp((plan.site.x-14.4)/5,0,1):1;
     const heading=this.atTarget?this.goal.yaw:departure+wrap(this.goal.yaw-departure)*blend*open;
     const err=wrap(heading-plan.site.yaw-s.slew);
     op.slew=clamp(3.3*err-.34*(s.slewRate+this.yawRate)-this.yawRate/.693,-1,1);
     if(!this.atTarget&&(d>2.6||Math.abs(err)>.11||Math.abs(wrap(plan.site.yaw-this.goal.yaw))>.20)){
       op.luff=clamp(6*(1.16-s.angle),-1,1);
       op.winch=clamp(1.7*(s.cable-3.3),-1,1)
     }
     const lot=plan.lots[plan.lot];
     if(lot.street){
       // Don't lower while the carrier is only passing through its final
       // bearing. Approach a street facade with a short, elevated line.
       // The operator (or the next demolition cycle) pays out to strike.
       op.luff=clamp(5*((this.atTarget?1.035:1.16)-s.angle),-1,1);
       op.winch=clamp(1.7*(s.cable-(this.atTarget?4.25:3.30)),-1,1)
     }
     if(lot.mode===2&&lot.floors===3&&d<=2.6){
       op.luff=clamp(6*(55*PI/180-s.angle),-1,1);
       op.winch=clamp(1.7*(s.cable-3.68),-1,1)
     }
     return op
   },
   step(n,cmd={},plan,earth,rig,cranes){
     const p=plan.site,s=rig.state;
     const x0=p.x,y0=p.y,z0=p.z,yaw0=p.yaw,goal=this.goal;
     syncMovers(earth);readSupport(sup,earth,p);
     const travel=input(cmd.travel),steer=input(cmd.steer),manual=!!(travel||steer||cmd.brake);
     const auto=!!cmd.navigate&&!manual;
     if(manual){this.stuck=false;this.route=[];cursor=dir=freeze=retry=0}
     if(auto&&(!this.route.length&&!this.stuck||dist(goal,plan.lots[plan.lot].pad)>.001))this.target(plan,earth);
     if(auto&&this.stuck&&(retry+=n*dt)>1.6)this.target(plan,earth);
     this.navigating=auto&&!this.atTarget&&!this.stuck;
     this.blocked=this.stuck;
     let v=travel*topSpeed,w=steer*maxYaw;
     if(this.navigating)[v,w]=pilot(p);
     if(cmd.brake)v=w=0;
     const gx=sup.gx,gy=sup.gy,soft=Math.abs(p.x)<14&&Math.abs(p.y)<14;
     const lineLoad=clamp(s.tension||0,0,120000);
     const tip=s.tip||[9.86,0,9.47],ball=s.ball||[9.86,0,2.42];
     const lx=ball[0]-tip[0],ly=ball[1]-tip[1],lz=ball[2]-tip[2];
     const pull=lineLoad/Math.max(.2,Math.hypot(lx,ly,lz));
     const fx=pull*lx,fy=pull*ly,fz=-pull*lz;
     const normal=(mass*gravity+fz)/Math.sqrt(1+gx*gx+gy*gy);
     const offsetY=(fy*tip[2]+fz*tip[1])/normal-1.38*gy;
     const offsetX=(fx*tip[2]+fz*tip[0])/normal-1.38*gx;
     const split=clamp(offsetY/gauge,-.82,.82);
     this.loadRatio=Math.max(Math.abs(offsetX)/halfContact,Math.abs(offsetY)/gauge);
     const reserve=clamp(1.14-.54*this.loadRatio,.33,1);
     const limiter=reserve/Math.max(1,(Math.abs(v)+gauge*Math.abs(w))/topSpeed);
     v*=limiter;w*=limiter;
     const inertia=154000+Math.min(55000,Math.max(0,fz)*1.35);
     const mu=soft?.60:.75;
     const brake=!v&&!w;
     const leftCap=Math.min(brake?155000:96500,normal*.5*mu*(1-split));
     const rightCap=Math.min(brake?155000:96500,normal*.5*mu*(1+split));
     const torque=fy*tip[0]-fx*tip[1];
     for(let k=0;k<n;k++){
       const speed=this.speed,yawRate=this.yawRate;
       const roll=normal*(gx+(soft?.042:.026)*Math.tanh(speed/.08))-fx;
       const scrub=normal*(soft?.10:.12)*Math.tanh(yawRate/.074)-torque;
       const accel=clamp((v-speed)/(cmd.brake?.16:.33),-2.05,1.77);
       const yawImpulse=auto?.45:.8,angular=clamp((w-yawRate)/.24,-yawImpulse,yawImpulse);
       const thrust=mass*accel+roll,turn=(inertia*angular+scrub)/gauge;
       const idealL=.5*(thrust+turn),idealR=.5*(thrust-turn);
       let L=clamp(idealL,-leftCap,leftCap),R=clamp(idealR,-rightCap,rightCap);
       const power=Math.max(0,L*(speed+gauge*yawRate))+Math.max(0,R*(speed-gauge*yawRate));
       const ratio=brake?1:Math.min(1,171000/Math.max(1,power));
       L*=ratio;R*=ratio;
       this.leftN=L;this.rightN=R;this.drawbarN=L+R;this.powerW=power*ratio;
       this.slip=clamp((Math.abs(L-idealL)+Math.abs(R-idealR))/250000,0,.28);
       this.speed=clamp(speed+(L+R-roll)*dt/mass,-topSpeed,topSpeed);
       this.yawRate=clamp(yawRate+((L-R)*gauge-scrub)*dt/inertia,-maxYaw,maxYaw);
       // Spring-applied brakes keep the carrier stationary when the boom
       // slews, even if one track unloads under a large pendulum impulse.
       if(!v||!w){
         const bv=Math.max(0,Math.abs(speed)-dt*(cmd.brake?1.9:.59));
         const bw=Math.max(0,Math.abs(yawRate)-dt*.32);
         if(!v)this.speed=clamp(this.speed,-bv,bv);if(!w)this.yawRate=clamp(this.yawRate,-bw,bw);
       }
       if(!v&&Math.abs(this.speed)<.0015)this.speed=0;
       if(!w&&Math.abs(this.yawRate)<.0007)this.yawRate=0;
       if(this.speed===0&&this.yawRate===0)continue;
       let turnStep=this.yawRate*dt,travelStep=this.speed*dt;
       const motion=travelStep/Math.sqrt(1+gx*gx);
       const x=p.x+motion*Math.cos(p.yaw+.5*turnStep),y=p.y+motion*Math.sin(p.yaw+.5*turnStep);
       const clear=(u,v,a)=>!collides(obstacles,u,v,a)&&plan.vehicleClear22?.('crane',u,v,a)!==false&&
         plan.craneClear22?.(u,v,a,this.speed,this.yawRate)!==false;
       if(!clear(x,y,p.yaw+turnStep)||travelStep*gx>0&&Math.abs(gx)>.55){
         this.blocked=true;
         if(turnStep&&clear(p.x,p.y,p.yaw+turnStep)){
           p.yaw+=turnStep;this.speed=0;travelStep=0
         }else{this.speed=0;this.yawRate=0;turnStep=travelStep=0}
       }else{p.x=x;p.y=y;p.yaw+=turnStep}
       this.distance+=Math.abs(travelStep);
       this.trackLeft+=(travelStep+gauge*turnStep)*(1+this.slip);
       this.trackRight+=(travelStep-gauge*turnStep)*(1+this.slip)
     }
     const time=n*dt;
     if(this.navigating){
       if(this.blocked)freeze+=time;else freeze=0;
       if(freeze>.5){this.stuck=true;this.navigating=false;retry=0}
     }
     readSupport(sup,earth,p);
     const relax=1-Math.exp(-time*14);
     this.pitch+=relax*(sup.pitch-this.pitch);this.roll+=relax*(sup.roll-this.roll);
     p.z+=clamp((sup.z-p.z)*relax,-time*1.4,time*1.4);
     const dx=p.x-x0,dy=p.y-y0,dz=p.z-z0,da=p.yaw-yaw0;
     if(dx||dy||Math.abs(dz)>1e-10||da){
       const c=Math.cos(yaw0),b=Math.sin(yaw0);
       rig.shiftFrame(c*dx+b*dy,-b*dx+c*dy,dz,da);
       rig.setSite(p);
     }
     this.atTarget=arrived(p);
     if(this.atTarget)this.navigating=false;
     this.remaining=this.atTarget?0:this.navigating?lengthLeft(p):dist(p,this.goal);
     s.trackLeft=this.trackLeft;s.trackRight=this.trackRight;s.carrierPitch=this.pitch;s.carrierRoll=this.roll;
     s.travelSpeed=this.speed;s.yawRate=this.yawRate;
     return this
   }
 };
 function arrived(p){
   return dist(p,drive.goal)<.095&&Math.abs(wrap(p.yaw-drive.goal.yaw))<.010&&
          Math.abs(drive.speed)<.035&&Math.abs(drive.yawRate)<.018
 }
 function syncMovers(earth){
   updateMover(obstacles[0],earth.excavator);updateMover(obstacles[1],earth.dozer)
 }
 function refresh(plan,earth){
   const blank={x:200,y:200};
   obstacles=[footprint(blank,2.18,1.51),footprint(blank,2.34,1.53),
     ...plan.lots.map(l=>footprint(l.wall,l.wall.hx,l.wall.hy))];
   syncMovers(earth)
 }
 function lengthLeft(p){
   let d=0;
   for(let j=cursor;j<drive.route.length;j++){d+=dist(p,drive.route[j]);p=drive.route[j]}
   return d
 }
 function steering(err){
   const rate=Math.min(.39,Math.sqrt(.675*Math.abs(err)),1.97*Math.abs(err));
   return Math.sign(err)*rate
 }
 function pilot(p){
   const route=drive.route;
   if(cursor>=route.length)return [0,0];
   let a=route[cursor],d=dist(a,p);
   if(cursor+1<route.length&&d<.22){cursor++;dir=0;a=route[cursor];d=dist(a,p)}
   const final=cursor===route.length-1;
   const heading=Math.atan2(a.y-p.y,a.x-p.x);
   if(!dir)dir=Math.abs(wrap(heading-p.yaw))>PI*.515?-1:1;
   if(final&&d<.079){
     const err=wrap(a.yaw-p.yaw);drive.headingError=err;
     return [0,Math.abs(err)<.005?0:steering(err)]
   }
   const err=wrap(heading-p.yaw+(dir<0?PI:0));drive.headingError=err;
   const speed=Math.min(topSpeed,Math.sqrt(Math.max(0,d)*2.6),1.36*d);
   return [dir*speed*clamp(1-(Math.abs(err)/.39)**2,0,1),steering(err)]
 }
 return drive
}
