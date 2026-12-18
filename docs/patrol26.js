// Earthworks, Pier 23: learned rubble and zone dispatch controls for the shift board. Link patrol26.css, then:
//   const patrol=mountPatrol26(document.querySelector('.shift25'),{onAction});patrol.update(state);patrol.destroy();
// onAction('auto'), onAction('mask'), onAction('zone',id) with id 'all', 'west', 'central' or 'east'.
// The controls go straight after the board's Scan rubble button. update() may run every frame: it writes only what changed.
const zones=[['all','All'],['west','West'],['central','Central'],['east','East']];
const toggle=(action,label)=>`<button type="button" class="p26-b" data-p26="${action}" aria-pressed="false"><i class="p26-lamp"></i><span>${label}</span></button>`;

export function mountPatrol26(host,{onAction}={}){
  const root=document.createElement('div');root.className='patrol26';root.setAttribute('role','group');root.setAttribute('aria-label','Rubble dispatch');
  root.innerHTML=`${toggle('auto','Auto dispatch')}${toggle('mask','Show mask')}
<div class="p26-zones" role="group" aria-label="Dispatch zone">${zones.map(([id,label])=>`<button type="button" class="p26-b" data-p26="zone" data-zone="${id}" aria-pressed="false">${label}</button>`).join('')}</div>
<p class="p26-status" hidden><svg viewBox="0 0 24 24" role="img" aria-label="Locked" hidden><path d="M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"/></svg><span></span></p>`;
  const [auto,mask,...picks]=root.querySelectorAll('button'),status=root.querySelector('.p26-status'),lock=status.firstElementChild,line=status.lastElementChild;
  const seen=new Map();let gone=false;
  const changed=(key,value)=>seen.get(key)!==value&&(seen.set(key,value),true);
  const press=(node,on)=>{if(changed(node,on))node.setAttribute('aria-pressed',String(on))};
  const able=(node,yes)=>{if(node.disabled===yes)node.disabled=!yes};

  root.addEventListener('click',e=>{
    e.stopPropagation();                                  // the board reads every button click inside it as one of its own
    const b=e.target.closest('button');if(!b||b.disabled)return;
    if(e.detail>0)b.blur();                               // after a mouse click, driving keys go back to the site
    if(b.dataset.p26==='zone')onAction?.('zone',b.dataset.zone);else onAction?.(b.dataset.p26);
  });
  // Space and Enter press the focused button. Keep them from also pausing the site.
  root.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&e.target.closest('button'))e.stopPropagation()});

  function update(s={}){
    if(gone)return;
    const on=!!s.auto,locked=!!s.locked,zone=String(s.zone??'').trim().toLowerCase(),text=String(s.status??'').trim();
    const held=root.contains(document.activeElement)?document.activeElement:null;
    press(auto,on);press(mask,!!s.mask);
    able(auto,on||(!!s.canAuto&&!locked));                // a running auto dispatch can always be switched off
    able(mask,!!s.canMask);
    for(const b of picks){press(b,b.dataset.zone===zone);able(b,!locked)}
    const say=text||(locked?'Locked':'');
    if(changed('say',say)){line.textContent=say;line.title=say.length>34?say:''}
    if(changed('lock',locked))lock.toggleAttribute('hidden',!locked);   // an SVG element has no hidden property
    if(changed('show',!!say))status.hidden=!say;
    // A keyboard user is not left on a button that has just been disabled.
    if(held?.disabled)[auto,mask,...picks].find(b=>!b.disabled)?.focus({preventScroll:true});
  }
  const scan=host?.querySelector?.('.s25-scan');
  if(scan)scan.after(root);else(host?.querySelector?.('.s25-body')||host).append(root);
  update();
  return{update,destroy(){if(!gone){gone=true;root.remove()}}};
}
