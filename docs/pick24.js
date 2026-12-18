// Sensor instance = 1 + 2048 * lot + body. The solver's projectile stream
// contains detached fragments only, with negative mass denoting native sleep.
// Read the small active ledger on demand, never scan wall triangles or the GPU.
import {frame,projectPoint} from './renderer.js';

const indices=new WeakMap();
const bounds={left:0,top:0,width:1,height:1};
function index(yard){
 let db=indices.get(yard);
 if(!db||db.plan!==yard.plan){
  db={plan:yard.plan,entries:[],hover:null};
  indices.set(yard,db)
 }
 return db
}
export function candidates24(yard){
 const {islands,cargo}=yard.block,db=index(yard),list=[];
 for(const a of islands){
  const f=a.p.projectiles;
  if(!f?.length)continue;
  const t=a.world,held=a.account.held;
  const slots=db.entries[a.i]??(db.entries[a.i]=[]);
  for(let k=0;k<f.length;k+=9){
   const body=f[k],mass=f[k+8],kg=Math.abs(mass),radius=f[k+7],key=a.i*2048+body;
   if(!(kg>0&&kg<=500&&radius>0&&radius<=.69)||held.has(body)||cargo.items.has(key)||cargo.ledger.has(key))continue;
   // Slow contact jitter is common on freshly settled heaps. Reject flying
   // fragments, including a ballistic apex suspended over the work face.
   const z=t.z+f[k+3];
   if(!(z<=1.4&&z>=-.02-radius))continue;
   const vx=f[k+4],vy=f[k+5],vz=f[k+6];
   if(mass>0&&(!(vx*vx+vy*vy+vz*vz<=.30*.30)||Math.abs(vz)>.14))continue;
   const x=t.x+t.c*f[k+1]-t.s*f[k+2],y=t.y+t.s*f[k+1]+t.c*f[k+2];
   if(!Number.isFinite(x+y))continue;
   // Immutable snapshots keep a selected target fixed as the live pile moves.
   let row=slots[body];
   if(!row||row.x!==x||row.y!==y||row.z!==z||row.kg!==kg||row.radius!==radius){
    row=slots[body]=Object.freeze({lot:a.i,body,instance:key+1,key,x,y,z,radius,kg})
   }
   list.push(row)
  }
 }
 return list
}

// The WebGPU pass treats fov as tan(vertical FOV / 2). Reuse the real frame
// constructor, including camera roll and its fallback for a vertical view.
const m=new Float32Array(48),last=new Float64Array(9).fill(NaN);
function projection(view,aspect){
 const {eye:e,aim:a,fov:f,roll:r=0}=view;
 if(!(aspect>0&&f>0&&Number.isFinite(aspect+f+r+e[0]+e[1]+e[2]+a[0]+a[1]+a[2])))return false;
 if(last[0]!==e[0]||last[1]!==e[1]||last[2]!==e[2]||last[3]!==a[0]||last[4]!==a[1]||last[5]!==a[2]||last[6]!==f||last[7]!==r||last[8]!==aspect){
  last.set(e,0);last.set(a,3);last[6]=f;last[7]=r;last[8]=aspect;
  frame(m,0,e,a,f*aspect,f,false,r)
 }
 return Number.isFinite(m[0])
}
export function project24(view,aspect,x,y,z){
 if(!Number.isFinite(x+y+z)||!projection(view,aspect))return null;
 return projectPoint(m,bounds,[x,y,z])
}

// A single bite is local to the clicked body. Limit the neighbourhood both
// horizontally and vertically so a high layer cannot select through a heap.
function bite(list,target){
 const near=[];
 for(const q of list){
  if(q===target)continue;
  const x=q.x-target.x,y=q.y-target.y,z=q.z-target.z,r2=x*x+y*y;
  if(r2>.62*.62||Math.abs(z)>.43)continue;
  near.push({q,d:r2+1.35*z*z})
 }
 near.sort((a,b)=>a.d-b.d||a.q.key-b.q.key);
 const items=[target];let kg=target.kg;
 for(const {q} of near){
  if(kg+q.kg>1500)continue;
  items.push(q);kg+=q.kg;
  if(items.length===7)break
 }
 return {items,kg}
}

export function pick24(yard,view,aspect,u,v,preview=null){
 if(!(u>=0&&u<=1&&v>=0&&v<=1)||!projection(view,aspect))return null;
 const list=preview||candidates24(yard),db=index(yard),old=preview?null:db.hover;
 let winner=null,prior=null;
 for(const q of list){
  const {x,y,z,radius}=q;
  const depth=m[3]*x+m[7]*y+m[11]*z+m[15];
  if(depth<.14||depth>280)continue;
  const a=.5+.5*(m[0]*x+m[4]*y+m[8]*z+m[12])/depth;
  const b=.5-.5*(m[1]*x+m[5]*y+m[9]*z+m[13])/depth;
  const radiusUV=radius/(2*view.fov*depth);
  // Both distances are in viewport-height units. No nearest-body fallback
  // or remote pick when the cursor lies outside every projected circle.
  const du=(u-a)*aspect,dv=v-b,d2=du*du+dv*dv;
  if(d2>radiusUV*radiusUV)continue;
  const front=depth-radius*Math.sqrt(Math.max(0,1-d2/(radiusUV*radiusUV)));
  const hit={target:q,u:a,v:b,depth,radiusUV,front};
  if(!winner||front<winner.front-1e-6||(Math.abs(front-winner.front)<=1e-6&&q.key<winner.target.key))winner=hit;
  if(q.key===old?.key)prior=hit
 }
 if(preview)return winner;
 if(!winner){db.hover=null;return null}
 // A previous hit may win a sub-centimetre depth tie during hand jitter,
 // only if the pointer remains inside its actual silhouette.
 if(prior&&prior.front<=winner.front+.009&&Math.hypot((old.u-u)*aspect,old.v-v)<.0015)winner=prior;
 db.hover={key:winner.target.key,u,v};
 return {...winner,...bite(list,winner.target)}
}
