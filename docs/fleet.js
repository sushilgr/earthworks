const opts=new URLSearchParams(location.search);
const machine=['dozer','crane'].includes(opts.get('machine'))?opts.get('machine'):'excavator';
const $=id=>document.getElementById(id);
const navigation=document.createElement('nav');
navigation.ariaLabel='Machines';
const names={excavator:'Excavator',dozer:'Bulldozer',crane:'Demolition'};
const pads={excavator:'Dig site',dozer:'Grading pad',crane:'Demolition yard'};
const icons={
 excavator:'M4 19h11a2 2 0 0 1 0 4H4a2 2 0 0 1 0-4ZM3 17v-5h6V7h5l3 10H3Zm11-7 6-8 7 5 1 9-3-7-5-3-4 9m12 1-5 2 3 3h4z',
 dozer:'M4 18h15a2.5 2.5 0 0 1 0 5H4a2.5 2.5 0 0 1 0-5ZM3 16V9h3V5h10l1 6h5v5H3Zm5-6h6V7H8Zm18 0q-2 7 4 12h-6l-1-12zm-7 7 5 3',
 crane:'M4 18h12a2.5 2.5 0 0 1 0 5H4a2.5 2.5 0 0 1 0-5ZM3 16v-6h9l3 6H3Zm10-4L25 1l2 2-12 12M5 9l19-7m3 1v11M24 17a3 3 0 1 0 6 0 3 3 0 1 0-6 0Z'
};
for(const k in names){
 const a=document.createElement('a');a.href='?machine='+k;a.ariaLabel=names[k];a.title=names[k];
 if(k===machine)a.setAttribute('aria-current','page');
 a.innerHTML='<svg viewBox="0 0 32 25"><path d="'+icons[k]+'"/></svg><span>'+names[k]+'</span>';
 navigation.append(a);
}
document.querySelector('.where').innerHTML='<strong>Training yard</strong> &nbsp; / &nbsp; '+pads[machine];
document.querySelector('.fill').before(navigation);
document.body.dataset.machine=machine;
document.title='Earthworks · '+names[machine]+' · Training yard';
if(machine!=='crane'){
 $('config').querySelector('span').textContent='Choose task';$('config').title='Choose task · C';
 $('scene').ariaLabel=names[machine]+' on a deformable earth pad. Drag to orbit, scroll to zoom.';
 $('loading').textContent=machine==='excavator'?'Preparing the dig site…':'Preparing the grading pad…';
}
try{if(machine==='crane')await import('./play.js');
 else await (await import('./worksite.js')).run(machine,opts)}
catch(e){$('boot').classList.remove('gone');$('loading').textContent='Unable to start the yard';$('error').textContent=String(e?.message||e);$('retry').hidden=false;console.error(e)}
