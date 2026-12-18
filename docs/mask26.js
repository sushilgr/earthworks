// A picture-in-picture exposure remains aligned even when the player orbits
// faster than the inference cadence. Display predicted pixels only.
export function createScope26(host){
 const el=document.createElement('aside');
 el.className='scope26';el.hidden=true;
 el.setAttribute('aria-label','Rubble segmentation');
 el.innerHTML='<div><b>RUBBLE MASK</b><span>5 Hz</span></div><canvas aria-label="RGB exposure with predicted rubble highlighted in mint"></canvas><div><span class="coverage26">Waiting for camera</span><span class="age26"></span></div>';
 host.append(el);
 const canvas=el.querySelector('canvas'),g=canvas.getContext('2d',{alpha:false});
 const pct=el.querySelector('.coverage26'),age=el.querySelector('.age26'),heading=el.querySelector('b');
 let last=null,rgba=null;
 function update(visible,v,tick){
   if(el.hidden===visible)el.hidden=!visible;
   if(!visible)return;
   if(!v?.mask||!v?.rgb){
     if(last){g.clearRect(0,0,canvas.width,canvas.height);last=null}
     pct.textContent='Waiting for camera';age.textContent='';return
   }
   const stale=tick-v.tick>144;
   if(last===v&&!stale)return;
   if(stale){heading.textContent='STALE IMAGE';age.textContent='Hold';return}
   last=v;heading.textContent='RUBBLE MASK';
   const {rgb,mask,width:w,height:h}=v;
   if(!rgba||w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;rgba=g.createImageData(w,h)}
   const a=rgba.data;
   for(let i=0,k=0,p=0;i<mask.length;i++,k+=3,p+=4){
     const t=mask[i]?(!mask[i-1]||!mask[i+1]||!mask[i-w]||!mask[i+w]?1:.59):0;
     a[p]=rgb[k]*(1-t)+65*t;a[p+1]=rgb[k+1]*(1-t)+246*t;a[p+2]=rgb[k+2]*(1-t)+190*t;a[p+3]=255
   }
   g.putImageData(rgba,0,0);
   pct.textContent=(100*v.stats.marked/mask.length).toFixed(1)+'% of image';
   age.textContent=(v.tick/240).toFixed(1)+' s'
 }
 return {update}
}
