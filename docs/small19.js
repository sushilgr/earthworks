// A broken slab of compact shale. Both the scene and the range worker use the
// same closed, metre-scale surface. Vertex layout follows roadworks.js.
let cached;
export function buildRock19(){
 if(cached)return cached;
 const V=[],I=[],rings=[],n=17;
 let seed=48331;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const d=(a,b)=>a.map((v,i)=>v-b[i]);
 function tri(a,b,c,vein=0){
   const u=d(b,a),v=d(c,a);
   const x=u[1]*v[2]-u[2]*v[1],y=u[2]*v[0]-u[0]*v[2],z=u[0]*v[1]-u[1]*v[0],q=Math.hypot(x,y,z);
   const tint=.85+.21*rand()+vein,k=V.length/10;
   for(const p of [a,b,c]){
     const light=tint*(.73+.25*p[2]/.28+.035*Math.sin(42*p[1]+p[0]*29)+.052*rand());
     V.push(...p,x/q,y/q,z/q,.47*light,.434*light,.388*light,0)
   }
   I.push(k,k+1,k+2)
 }
 const columns=Array.from({length:n},(_,j)=>{
   const theta=2*Math.PI*(j+.22*rand())/n;
   const r=.333+.034*rand();
   return [r*Math.cos(theta),.92*r*Math.sin(theta),.019*(rand()-.5)]
 });
 for(const [scale,h,jitter] of [[.89,0,0],[1,.044,.024],[.976,.115,.018],[.958,.128,.018],[.937,.205,.022],[.79,.257,.005],[.56,.271,.002]]){
   const ring=columns.map(([x,y,a])=>[scale*x,scale*y,h+jitter*(rand()-.5)+a*jitter*12]);
   if(rings.length){
     const prev=rings.at(-1);
     for(let j=0;j<n;j++){
       const i=(j+1)%n,vein=rings.length===3?.18:0;
       tri(prev[j],prev[i],ring[i],vein);tri(prev[j],ring[i],ring[j],vein)
     }
   }
   rings.push(ring)
 }
 for(let j=0;j<n;j++){
   const i=(j+1)%n;
   tri(rings[0][i],rings[0][j],[0,0,0]);
   tri(rings.at(-1)[j],rings.at(-1)[i],[.024,.02,.28])
 }
 return cached={vertices:new Float32Array(V),indices:new Uint32Array(I)}
}
export function rockHazard19(unit,x,y,z,yaw){
 return {kind:'rock',unit,x,y,z,yaw:yaw+(unit==='A'?.23:-.31),r:.38,h:.28}
}
