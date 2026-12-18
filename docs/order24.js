// Earthworks, Pier 23: contract and dispatch card. Link order24.css, then:
//   const card=mountOrder24(hud,{onAction});card.update(state);card.destroy();
// update() may run every frame. It writes only what changed and never rebuilds a button under the pointer.
const art={
  pick:'<circle cx="12" cy="12" r="6.5"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',
  dig:'<path d="M4 8h14l-1.5 8.5a3 3 0 0 1-3 2.5H9zM18 8c0-3-2-5-5-5M5.5 13 3 15m4 1.5L4.8 19"/>',
  push:'<path d="M18 4c-3 4-3 12 0 16M14 12H3m4-4-4 4 4 4"/>',
  intervene:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="m3.5 10 6.5 1.5m10.5-1.5L14 11.5M12 14v7"/>',
  focus:'<path d="M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5"/><circle cx="12" cy="12" r="2.5"/>',
  save:'<path d="M12 3v12m-5-5 5 5 5-5M4 20h16"/>'
};
const icon=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${art[k]}</svg>`;
const button=(action,phases,label,look,glyph)=>`<button type="button" class="${look}" data-action="${action}" data-in="${phases}">${glyph?icon(glyph):''}<span>${label}</span></button>`;
const tool=(action,phases,label)=>`<button type="button" class="o24-tool" data-action="${action}" data-in="${phases}" title="${label}" aria-label="${label}">${icon(action)}</button>`;
const names={ready:'Ready',picking:'Marking rubble',selected:'Rubble marked',auto:'Crew working',manual:'You have control',hold:'On hold',complete:'Complete'};
const span=(v,top)=>Math.min(top,Math.max(0,Number(v)||0));

export function mountOrder24(host,{onAction}={}){
  const root=document.createElement('section');root.className='order24';root.setAttribute('aria-label','Contract');
  root.innerHTML=`<div class="o24-head"><p class="o24-stage" role="status"></p>
${tool('focus','ready selected auto manual hold complete','Focus camera')}${tool('save','auto manual hold','Save log')}</div>
<h2 class="o24-title"></h2><div class="o24-line"><div class="o24-fill"></div></div>
<div class="o24-tally"><span class="o24-amount"></span><span class="o24-share"></span><span class="o24-score"><b></b><span>/ 100</span></span></div>
<p class="o24-text o24-brief"></p><p class="o24-text o24-detail"></p>
<div class="o24-acts">
${button('pick','ready','Mark rubble','o24-main o24-wide','pick')}
${button('cancel','picking','Stop marking','o24-wide')}
${button('dig','selected','Dig &amp; haul','','dig')}${button('push','selected','Push clear','','push')}
${button('pick','selected','Choose other rubble','o24-quiet o24-wide')}
${button('intervene','auto hold','Take over','o24-wide','intervene')}
${button('resume','manual hold','Resume','o24-main')}${button('cancel','manual hold','Cancel job','')}
${button('next','complete','New contract','o24-main o24-wide')}${button('save','complete','Save log','o24-wide','save')}</div>`;
  const $=name=>root.querySelector('.o24-'+name),buttons=[...root.querySelectorAll('button')];
  const [stage,title,line,fill,tally,amount,share,score,brief,detail]=['stage','title','line','fill','tally','amount','share','score','brief','detail'].map($);
  const points=score.firstElementChild,by=(action,phase)=>buttons.find(b=>b.dataset.action===action&&b.dataset.in.split(' ').includes(phase));
  const dig=by('dig','selected'),push=by('push','selected'),resume=by('resume','hold'),seen=new Map();
  let last=-1e9,phase='',gone=false;
  const changed=(key,value)=>seen.get(key)!==value&&(seen.set(key,value),true);
  const text=(node,value)=>{if(changed(node,value)){node.textContent=value;node.hidden=!value;node.title=value.length>60?value:''}};
  const show=(node,yes)=>{if(node.hidden===yes)node.hidden=!yes};

  root.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;
    if(e.detail>0){                                        // a double click must not land on the next phase's button
      b.blur();if(e.timeStamp-last<300)return;last=e.timeStamp;
    }
    onAction?.(b.dataset.action);
  });
  // Space and Enter press the focused button. Keep them from also pausing the site.
  root.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&e.target.closest('button'))e.stopPropagation()});

  function update(s={}){
    if(gone)return;
    const next=names[s.phase]?s.phase:'ready',say=v=>String(v??'').trim();
    const held=root.contains(document.activeElement)?document.activeElement:null;
    if(next!==phase){
      phase=next;root.dataset.phase=phase;
      for(const b of buttons)show(b,b.dataset.in.split(' ').includes(phase));
    }
    const working=phase==='auto'||phase==='manual'||phase==='hold',done=phase==='complete',ready=phase==='ready';
    const b=say(s.brief),d=say(s.detail);
    text(stage,say(s.stage)||names[phase]);text(title,say(s.title)||'Contract');
    const lead=ready||!d?b:'';
    text(brief,lead);text(detail,d===lead?'':d);
    text(amount,ready||phase==='picking'?'':say(s.amount));
    const part=done?1:working?span(s.progress,1):0,percent=Math.floor(part*100+1e-6);
    text(share,working?percent+'%':'');
    if(changed('fill',part.toFixed(3)))fill.style.transform=`scaleX(${part.toFixed(3)})`;
    if(changed('bar',working?percent:-1)){
      if(working){line.setAttribute('role','progressbar');line.setAttribute('aria-label','Contract progress');line.setAttribute('aria-valuemin','0');line.setAttribute('aria-valuemax','100');line.setAttribute('aria-valuenow',percent)}
      else for(const a of ['role','aria-label','aria-valuemin','aria-valuemax','aria-valuenow'])line.removeAttribute(a);
    }
    const mark=done&&Number.isFinite(Number(s.score??NaN))?String(Math.round(span(s.score,100))):'';
    if(changed('score',mark)){points.textContent=mark;score.setAttribute('aria-label',`Score ${mark} of 100`);score.setAttribute('role','img')}
    show(score,!!mark);show(tally,!(amount.hidden&&share.hidden&&score.hidden));
    for(const [node,able] of [[dig,!!s.canDig],[push,!!s.canPush],[resume,!!s.canResume]])if(changed(node,able))node.disabled=!able;
    if(changed('lead',!!s.canDig)){dig.classList.toggle('o24-main',!!s.canDig);push.classList.toggle('o24-main',!s.canDig)}
    // Keyboard users keep their place when the button they pressed goes away.
    if(held&&(held.hidden||held.disabled))buttons.find(x=>!x.hidden&&!x.disabled&&!x.classList.contains('o24-tool'))?.focus({preventScroll:true});
  }
  update();host.append(root);
  return{update,destroy(){if(!gone){gone=true;root.remove()}}};
}
