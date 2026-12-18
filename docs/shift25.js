// Earthworks, Pier 23: shift board. Link shift25.css, then:
//   const board=mountShift25(hud,{onAction});board.update(state);board.destroy();
// onAction(action,id): id is the queue item's id for 'up', 'down' and 'remove', otherwise undefined.
// update() may run every frame. It writes only what changed and keeps each queue row's buttons in place by id.
const art={
  scan:'<path d="M12 12 19 5M5.6 5.6a9 9 0 1 0 12.8 0M8.5 8.5a5 5 0 1 0 7 0"/><circle cx="12" cy="12" r="1.2"/>',
  dig:'<path d="M4 8h14l-1.5 8.5a3 3 0 0 1-3 2.5H9zM18 8c0-3-2-5-5-5M5.5 13 3 15m4 1.5L4.8 19"/>',
  push:'<path d="M18 4c-3 4-3 12 0 16M14 12H3m4-4-4 4 4 4"/>',
  up:'<path d="m6 14 6-6 6 6"/>',down:'<path d="m6 10 6 6 6-6"/>',remove:'<path d="M6 6l12 12M18 6 6 18"/>',
  run:'<path d="M7 4.5v15l12-7.5z"/>',pause:'<path d="M8 5v14m8-14v14"/>',
  save:'<path d="M12 3v12m-5-5 5 5 5-5M4 20h16"/>',load:'<path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v5h5"/>',
  sensors:'<path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  collapse:'<path d="m6 14 6-6 6 6"/>'
};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${art[k]}</svg>`;
const button=(action,label,look,glyph)=>`<button type="button" class="${look}" data-action="${action}">${glyph?icon(glyph):''}<span>${label}</span></button>`;
const small=(action,label,glyph=action)=>`<button type="button" class="s25-icon" data-action="${action}" title="${label}" aria-label="${label}">${icon(glyph)}</button>`;
const digits=new Intl.NumberFormat('en-US'),count=v=>digits.format(Math.max(0,Math.round(Number(v)||0))),say=v=>String(v??'').trim();

export function mountShift25(host,{onAction}={}){
  const root=document.createElement('section');root.className='shift25';root.setAttribute('aria-label','Shift board');
  root.innerHTML=`<div class="s25-head"><h2 class="s25-title">Shift board</h2><span class="s25-brief"></span>${small('collapse','Collapse shift board')}</div>
<div class="s25-body" id="s25-body">
<div class="s25-tally"><span><b class="s25-done">0</b>done</span><span><b class="s25-points">0</b>points</span></div>
<p class="s25-now" role="status"></p>
<div class="s25-part"><span>Sensor fusion</span>${button('sensors','Sensors','s25-text','sensors')}</div>
<p class="s25-line s25-view"></p><p class="s25-line s25-meta"></p>
${button('scan','Scan rubble','s25-main s25-scan','scan')}
<div class="s25-pair s25-add">${button('queueDig','Queue dig','','dig')}${button('queuePush','Queue push','','push')}</div>
<div class="s25-part"><span class="s25-queue">Queue</span></div>
<ol class="s25-list" aria-label="Queued work"></ol><p class="s25-empty">Nothing queued yet.</p>
${button('run','Run queue','s25-run','run')}
<div class="s25-part"><span>Site</span><span class="s25-saved"></span></div>
<div class="s25-pair s25-site">${button('save','Save','','save')}${button('load','Resume','','load')}</div></div>`;
  const $=name=>root.querySelector('.s25-'+name),act=name=>root.querySelector(`button[data-action=${name}]`);
  const [brief,body,done,points,now,view,meta,add,queue,list,empty,saved]=['brief','body','done','points','now','view','meta','add','queue','list','empty','saved'].map($);
  const fold=act('collapse'),run=act('run'),runLabel=run.lastElementChild,runIcon=run.firstElementChild;
  const gates={canScan:act('scan'),canAddDig:act('queueDig'),canAddPush:act('queuePush'),canSave:act('save'),canLoad:act('load'),canRun:run};
  const seen=new Map(),rows=new Map();let order='',gone=false;
  const changed=(key,value)=>seen.get(key)!==value&&(seen.set(key,value),true);
  const text=(node,value,hide=true)=>{if(changed(node,value)){node.textContent=value;if(hide)node.hidden=!value;node.title=value.length>44?value:''}};
  fold.setAttribute('aria-controls','s25-body');

  root.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;
    if(e.detail>0)b.blur();                               // after a mouse click, driving keys go back to the site
    const id=b.closest('.s25-job')?.dataset.id;
    onAction?.(b.dataset.action,id===undefined?undefined:Number(id));
  });
  // Space and Enter press the focused button. Keep them from also pausing the site.
  root.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&e.target.closest('button'))e.stopPropagation()});

  function row(id){
    const li=document.createElement('li');li.className='s25-job';li.dataset.id=id;
    li.innerHTML=`${icon('dig')}<span class="s25-what"><span class="s25-name"></span><span class="s25-sub"></span></span>
<span class="s25-move">${small('up','Move up')}${small('down','Move down')}${small('remove','Remove')}</span>`;
    const [up,down,remove]=li.querySelectorAll('button');
    return{li,kind:'dig',name:li.querySelector('.s25-name'),sub:li.querySelector('.s25-sub'),up,down,remove,label:null,kg:null,status:null,first:null,last:null};
  }
  function jobs(items){
    const ids=[],used=new Set();
    for(const item of items){const id=Number(item?.id);if(Number.isFinite(id)&&!used.has(id)){used.add(id);ids.push([id,item])}}
    const key=ids.map(([id])=>id).join();
    if(key!==order){
      // A keyboard user keeps their place: same row and button if it survives, else the nearest row.
      const held=list.contains(document.activeElement)?document.activeElement:null,heldId=Number(held?.closest('.s25-job')?.dataset.id);
      const at=held?[...list.children].indexOf(held.closest('.s25-job')):-1,what=held?.dataset.action;
      for(const [id,r] of rows)if(!used.has(id)){r.li.remove();rows.delete(id)}
      ids.forEach(([id],i)=>{let r=rows.get(id);if(!r)rows.set(id,r=row(id));if(list.children[i]!==r.li)list.insertBefore(r.li,list.children[i]||null)});
      order=key;
      if(held)queueMicrotask(()=>{
        if(gone)return;
        const r=rows.get(heldId)||rows.get(ids[Math.min(at,ids.length-1)]?.[0]);
        const next=r?[r[what],r.up,r.down,r.remove].find(b=>b&&!b.disabled):[gates.canScan,fold].find(b=>!b.disabled&&!b.hidden);
        next?.focus({preventScroll:true});
      });
    }
    ids.forEach(([id,item],i)=>{
      const r=rows.get(id),label=say(item.label)||'Rubble',kind=item.kind==='push'?'push':'dig';
      if(r.label!==label){
        r.label=label;r.name.textContent=label;r.name.title=label.length>30?label:'';
        r.up.setAttribute('aria-label',`Move ${label} up`);r.down.setAttribute('aria-label',`Move ${label} down`);r.remove.setAttribute('aria-label',`Remove ${label}`);
      }
      if(r.kg!==item.kg||r.status!==item.status){
        r.kg=item.kg;r.status=item.status;
        const line=[Number(item.kg)>0?count(item.kg)+' kg':'',say(item.status)].filter(Boolean).join(' · ');
        r.sub.textContent=line;r.sub.title=line.length>30?line:'';
      }
      if(r.kind!==kind){r.kind=kind;r.li.firstElementChild.innerHTML=art[kind]}
      if(r.first!==(i===0))r.up.disabled=r.first=i===0;
      if(r.last!==(i===ids.length-1))r.down.disabled=r.last=i===ids.length-1;
    });
    return ids.length;
  }

  function update(s={}){
    if(gone)return;
    const n=jobs(Array.isArray(s.pending)?s.pending:[]),shut=!!s.collapsed,going=!!s.running;
    if(changed('shut',shut)){
      body.hidden=shut;fold.setAttribute('aria-expanded',String(!shut));fold.classList.toggle('s25-shut',shut);
      const label=shut?'Expand shift board':'Collapse shift board';fold.title=label;fold.setAttribute('aria-label',label);
      fold.firstElementChild.innerHTML=shut?art.down:art.up;
    }
    text(brief,shut?[going?'Running':'',n?n+' queued':going?'':'Queue empty'].filter(Boolean).join(' · '):'');
    if(changed('done',s.completed))done.textContent=count(s.completed);
    if(changed('points',s.points))points.textContent=count(s.points);text(now,say(s.current));
    text(view,say(s.perception)||'No scan yet');
    if(changed('found',s.detected)|changed('source',s.source)){
      const found=Math.max(0,Math.round(Number(s.detected)||0));
      text(meta,[found?`${count(found)} ${found===1?'piece':'pieces'} found`:'',say(s.source)].filter(Boolean).join(' · '));
    }
    text(queue,n?`Queue · ${n}`:'Queue',false);
    if(changed('none',n===0)){empty.hidden=n>0;list.hidden=n===0}
    for(const [flag,node] of Object.entries(gates))if(changed(node,!!s[flag]))node.disabled=!s[flag];
    if(changed('add',!!(s.canAddDig||s.canAddPush)))add.hidden=!(s.canAddDig||s.canAddPush);
    if(changed('going',going)){runLabel.textContent=going?'Pause queue':'Run queue';runIcon.innerHTML=going?art.pause:art.run;run.setAttribute('aria-pressed',String(going))}
    text(saved,say(s.saved));
  }
  update();host.append(root);
  return{update,destroy(){if(!gone){gone=true;root.remove()}}};
}
