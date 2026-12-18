import {world} from './world.js';
export function shot28(y){
 const t=y.clock/240, b=world(y.plan.site,...y.crane.state.ball);
 if(t<2.22)return {eye:[17.7-1.95*t,-17.8+t,10.35-t],aim:[-3.6+.54*t,6.7,3.75],fov:.353};
 if(t<5.9){
   const k=(t-2.22)/3.68;
   return {eye:[-4.35+1.22*k,1.33+.87*k,3.38-.65*k],aim:[.61+.34*b[0],6.34+2.24*k,1.04+.45*b[2]],fov:.301}
 }
 if(t<9.3){
   const k=(t-5.9)/3.4;
   return {eye:[-2.65-1.32*k,1.25-2.52*k,4.6+1.52*k],aim:[.36,8.93,3.53],fov:.339}
 }
 return {eye:[12.7+.64*(t-9.3),-11.5-.71*(t-9.3),8.65+.59*(t-9.3)],aim:[.27,7,3.33],fov:.386}
}
