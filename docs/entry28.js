export function entry28({y,lab,refresh,notify}){
 const body=document.body,by=id=>document.getElementById(id);
 body.classList.add('public28');body.classList.toggle('lab28',lab);
 const name=lab?'Physical AI Lab':'Playground';
 document.title=name+' · Earthworks';document.querySelector('header .where').textContent=name;
 if(lab){
   const link=document.createElement('a');link.className='inspector28';link.href='./sensor28.html';link.target='_blank';link.rel='noopener';
   link.textContent='Sensor replay ↗';link.title='Open recorded sensor frames in a new tab';by('map25').before(link);return
 }
 const dock=document.createElement('div');dock.id='dock28';
 dock.innerHTML='<button data-short="studio">Site tools</button><button data-short="map">Map</button><button data-short="tasks" aria-pressed="false">Goals</button><button data-short="keys" aria-pressed="true">Keys</button>';
 by('hud').append(dock);
 const card=document.createElement('dialog');card.id='studio28';
 const tools=[
 ['config','Design a block','Set the footprint, floors, material, landscape and crane setup.'],
 ['sculpt','Sculpt the terrain','Paint a ridge, carve a trench or smooth the surface.'],
 ['optics18','Light & detail','Adjust sunlight, bloom and render quality.'],
 ['help','Operate a machine','Find the drive, boom, winch, bucket and blade controls.'],
 ['openMap','Move the crane','Choose another demolition site on the block.'],
 ['restart','Reset this site','Restore the starting layout and clear changes after confirmation.']
 ];
 card.innerHTML='<div class="row"><small>PLAYGROUND</small><button class="close" aria-label="Close site tools">×</button></div><h2>Site tools</h2><div class="pick28">'+tools.map(([id,title,copy])=>'<button data-tool="'+id+'"><strong>'+title+'</strong><span>'+copy+'</span></button>').join('')+'</div><p>For an open earthmoving yard, choose Demo in the block designer. Haul adds a truck and a loading pad.</p><a href="./?tour=1">Open the guided tour on a fresh site →</a>';
 body.append(card);
 card.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   card.close();if(b.dataset.tool)by(b.dataset.tool).click()
 });
 dock.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   const a=b.dataset.short;
   if(a==='studio')card.showModal();
   if(a==='map')by('openMap').click();
   if(a==='tasks')b.setAttribute('aria-pressed',String(body.classList.toggle('tasks28')));
   if(a==='keys')b.setAttribute('aria-pressed',String(!body.classList.toggle('hideKeys28')));
   b.blur();refresh()
 })
}
