// Constant-radius tangents in metres. See perimeter17.js.
const names=['east','north','west','south'],H=Math.PI/2,R=.965;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const mod=(x,l)=>(x%l+l)%l,delta=(x,l)=>mod(x+.5*l,l)-.5*l;
const rnd=x=>Math.round(x*1000)/1000;
function street(e,n,w,s,r){
 const parts=[],station={},corners=[];let L=0;
 function line(x,y,i,length){
   station[names[i]]=L+length*.5;
   const yaw=(i+1)*H;parts.push({x,y,yaw,c:Math.cos(yaw),b:Math.sin(yaw),s:L,d:length});L+=length
 }
 function bend(x,y,i){
   corners.push({at:L,d:r*H});
   parts.push({x,y,yaw:i*H,s:L,d:r*H,r});L+=r*H
 }
 line(e,s+r,0,n-s-2*r);bend(e-r,n-r,0);
 line(e-r,n,1,e-w-2*r);bend(w+r,n-r,1);
 line(w,n-r,2,n-s-2*r);bend(w+r,s+r,2);
 line(w+r,s,3,e-w-2*r);bend(e-r,s+r,3);
 function pose(u,o={}){
   const a=mod(u,L);let p=parts[0];
   for(let j=1;j<8&&parts[j].s<=a;j++)p=parts[j];
   const v=a-p.s;
   if(p.r){
     const q=p.yaw+v/r;
     o.x=p.x+r*Math.cos(q);o.y=p.y+r*Math.sin(q);o.yaw=q+H;o.k=1/r
   }else{
     o.x=p.x+p.c*v;o.y=p.y+p.b*v;o.yaw=p.yaw;o.k=0
   }
   return o
 }
 function locate(x,y){
   let best=Infinity,z=0;
   for(let i=0;i<8;i++){
     const p=parts[i],dx=x-p.x,dy=y-p.y;
     let v;
     if(p.r){
       const a=mod(Math.atan2(dy,dx)-p.yaw,Math.PI*2);
       if(a>H)continue;
       v=r*a
     }else v=clamp(dx*p.c+dy*p.b,0,p.d);
     const d=p.r?(Math.hypot(dx,dy)-r)**2:(dx-p.c*v)**2+(dy-p.b*v)**2;
     if(d<best){best=d;z=p.s+v}
   }
   return mod(z,L)
 }
 function path(at,dist,dir){
    const n=Math.max(1,Math.ceil(dist/.78)),out=[];
    for(let i=0;i<=n;i++){const q=pose(at+dir*dist*i/n);out.push({x:q.x,y:q.y})}
    return out
 }
 return {L,station,pose,locate,path,corners}
}

export const roads23=['east','north','west','south'];
export function lanes23(){
 // The northwest curb is the limiting inside turn. At 5.0 m the inner
 // crawler track clears the raised pavement even with yaw tracking error.
 return {inner:street(22.9,21.68,-25.84,-20.42,5.0),outer:street(27.75,26.10,-29.36,-25.14,12.22)}
}
