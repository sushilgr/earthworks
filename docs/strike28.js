import {world} from './world.js';
// Inputs only. The 240 Hz crane, contact patch, support network and rubble
// dynamics are live through the whole sequence, including the second draw.
const draws=[[46,8.6,158,0,19,.96,.18],[52.5,8.4,155,-6,21,.93,.162]];
export function swing34(frame,s){
 const second=frame>=319;
 const [pitch,length,cut,advance,ticks,rate,brake]=draws[second?1:0];
 const d=frame-(second?319:0)-cut;
 const clamp=a=>Math.min(1,Math.max(-1,a));
 return {trigger:d<0,luff:clamp(5*(pitch*Math.PI/180-s.angle)),winch:clamp(2.1*(s.cable-length)),
  slew:d<advance?clamp(-2.6*s.slew-.21*s.slewRate):d<advance+ticks?rate:clamp(3.4*(brake-s.slew)-.45*s.slewRate)}
}
const sat=x=>Math.max(0,Math.min(1,x));
function ease(a){const t=sat(a);return t*t*(3-2*t)}
export function lens34(cam,bias=.19){
 const d=Math.hypot(cam.eye[0]-cam.aim[0],cam.eye[1]-cam.aim[1],cam.eye[2]-cam.aim[2]);
 return {...cam,focus34:Math.max(1.05,d-bias)}
}
export function shot28(y){
 const t=y.clock/240;
 // For the softer masonry pass keep the entire falling frame in view.
 // There is no separate animation or scripted collapse.
 if(t>=7.25&&y.plan.material1===1){
   const u=sat((t-7.25)/4.75),v=ease((t-8.41)/3.2);
   return {eye:[7.18-3.65*u,-7.54+1.78*u,4.19-1.28*u],aim:[.12-.26*u,10.61,4.72-2.21*v],fov:.363-.057*v}
 }
 const cam=rail34(y);
 if(t>=3.27&&t<5.92||t>=8.65&&t<10.55)return lens34(cam,.385);
 if(t>=10.55)return lens34(cam,.276);
 return cam
}
function rail34(y){
 const t=y.clock/240, b=world(y.plan.site,...y.crane.state.ball);
 if(t<3.27)return {eye:[16.8-1.72*t,-16.73+t,10.87-1.08*t],aim:[-4.2+.63*t,5.9-.48*t,4.47],fov:.384};
 if(t<5.92){
   // Tangent view: show the contact surface past the silhouette of the ball.
   const k=(t-3.27)/2.65,u=ease((t-4.11)/.573);
   return {eye:[-5.35+1.48*k,4.93+1.61*k,2.75-.93*k],aim:[b[0]*(1.-u)-.08*u,b[1]*(1.-u)+9.27*u,b[2]*(1.-u)+1.53*u],fov:.347-.088*u}
 }
 if(t<8.65){
   const k=(t-5.92)/2.73;
   return {eye:[6.69+3.02*k,-4.36-2.07*k,3.52+1.38*k],aim:[-1.26-k,8.13-1.82*k,2.79+.83*k],fov:.361}
 }
 if(t<10.55){
   const k=(t-8.65)/1.9,a=ease((t-9.34)/.63);
   return {eye:[3.94+.21*k,5.9+.36*k,1.34+.36*k],aim:[b[0]*(1.-a)-.91*a,b[1]*(1.-a)+9.47*a,b[2]*(1.-a)+2.53*a],fov:.345-.076*a}
 }
 const k=ease((t-10.55)/1.55);
 return {eye:[-3.08-.52*k,2.48-1.22*k,1.58+.42*k],aim:[-.39,9.4,3.09],fov:.402+.04*k};
}
