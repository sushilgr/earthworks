// Reclaimed mineral fill in two heaps, sampled by both the soil solver
// and the rubble solver. Surface stones are an LOD skin, not counted cargo.
export function fillYard(x,y,seed=1729){
 const p=seed*.031;
 const r=.031*Math.sin(7*x+p)*Math.sin(6.36*y)+.021*Math.cos(12.5*x+5.1*y+p);
 const cone=(a,b,h,k)=>Math.max(0,h-.72*Math.hypot(a,b*k));
 let z=Math.max(cone(x+.35,y+6.58,1.36,1.03),cone(x-1.05,y+6.15,.85,1.15));
 z=Math.max(z,cone(x+8.52,y+8.28,2.01,1.04),cone(x+6.56,y+8.29,1.48,1.06),cone(x+8.4,y+6.7,1.45,1.22));
 return Math.max(0,z+Math.min(1,z*4)*r)
}
export const bunker={x:.36,y:-6.55,hx:3.34,hy:2.75,yaw:0};
export const belt={x:3.24,y:-6.55,hx:2.18,hy:1.27,yaw:0};
export function fillVolume(a){
 let t=0;
 for(let j=8;j<=76;j++)for(let i=10;i<=132;i++)t+=Math.max(0,a[j*201+i])*.0196;
 return t
}
