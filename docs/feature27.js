// Earthworks showcase contract HUD. Link feature27.css, then:
//   const hud=mountFeature27(document.body,{onAction});hud.update(state);hud.destroy();
// onAction(action): 'start', 'again', 'retry', 'manual', 'camera', 'pause', 'sound' or 'exit'.
// A full-screen layer that lets the pointer through everywhere except its buttons.
// update() may run every frame: it writes only what changed. No window or document listeners.
const art={
  go:'<path d="M5 12h14m-5-5 5 5-5 5"/>',
  again:'<path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v5h5"/>',
  wheel:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="m3.5 10 6.5 1.5m10.5-1.5L14 11.5M12 14v7"/>',
  pause:'<path d="M8 5v14m8-14v14"/>',play:'<path d="M7 4.5v15l12-7.5z"/>',
  sound:'<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5zM15.5 9a4 4 0 0 1 0 6m2.5-8.5a8 8 0 0 1 0 11"/>',
  mute:'<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5zM16 9.5l5 5m0-5-5 5"/>',
  exit:'<path d="M6 6l12 12M18 6 6 18"/>'
};
const icon=k=>`<svg class="f27-i" viewBox="0 0 24 24" aria-hidden="true">${art[k]}</svg>`;
const button=(action,label,look,glyph,phases)=>`<button type="button" class="f27-b ${look}" data-do="${action}"${phases?` data-in="${phases}"`:''}>${glyph?icon(glyph):''}<span class="f27-word">${label}</span></button>`;
const names=['Strike','Haul','Clear'],phases=['ready','running','held','complete'];
const steps=look=>`<ol class="f27-steps ${look}">${names.map((n,i)=>`<li><i>${i+1}</i><span>${n}</span></li>`).join('')}</ol>`;
const digits=new Intl.NumberFormat('en-US'),kg=v=>digits.format(Math.max(0,Math.round(Number(v)||0))),say=v=>String(v??'').trim();
const once=new Set(['start','again','retry','manual','exit']);

export function mountFeature27(host,{onAction}={}){
  const root=document.createElement('section');root.className='feature27';root.setAttribute('aria-label','Showcase contract');
  root.innerHTML=`<div class="f27-shade"></div>
<div class="f27-id"><svg class="f27-mark" viewBox="0 0 38 28" aria-hidden="true"><path d="M2 2h34l-5 6H2zm0 9h27l-5 6H2zm0 9h20l-5 6H2z"/></svg>
<span class="f27-brand">Earthworks</span><span class="f27-place"></span><span class="f27-time" role="timer" aria-label="Contract time"></span></div>
<div class="f27-util">${button('sound','Sound','f27-plain','sound')}${button('exit','Exit','f27-plain','exit').replace('<button','<button aria-label="Exit"')}</div>
${steps('f27-track f27-in')}
<div class="f27-main"><div class="f27-say" aria-live="polite"><p class="f27-eyebrow"></p><h2 class="f27-title"></h2><p class="f27-detail"></p></div>
${steps('f27-plan f27-in')}<p class="f27-tally"></p>
<dl class="f27-results f27-in"><div><dt>Time</dt><dd class="f27-took"></dd></div><div><dt>Delivered</dt><dd><b class="f27-sent"></b><span>kg</span></dd></div><div><dt>Cleared</dt><dd><b class="f27-swept"></b><span>kg</span></dd></div></dl>
<div class="f27-acts f27-in">${button('start','Start contract','f27-lead','go','ready')}${button('retry','Try again','f27-lead','again','held')}${button('again','Run again','f27-lead','again','complete')}${button('manual','Take control','','wheel','held complete')}</div></div>
<div class="f27-controls f27-in" role="group" aria-label="Film controls">${button('pause','Pause','','pause')}
<div class="f27-pair" role="group" aria-label="Camera"><button type="button" class="f27-b" data-do="camera" data-film="1">Film</button><button type="button" class="f27-b" data-do="camera" data-film="0">Crew</button></div>
${button('manual','Take control','','wheel')}</div>`;
  const $=name=>root.querySelector('.f27-'+name),buttons=[...root.querySelectorAll('button')],gated=buttons.filter(b=>b.dataset.in);
  const [place,time,track,plan,eyebrow,title,detail,tally,results,took,sent,swept,acts,controls]=['place','time','track','plan','eyebrow','title','detail','tally','results','took','sent','swept','acts','controls'].map($);
  const marks=[...track.children],sound=root.querySelector('[data-do=sound]'),pause=controls.querySelector('[data-do=pause]'),views=[...root.querySelectorAll('[data-film]')];
  const seen=new Map();let phase='',home='Front Street',gone=false,last='',lastAt=-1e9;
  const changed=(key,value)=>seen.get(key)!==value&&(seen.set(key,value),true);
  const text=(node,value)=>{if(changed(node,value)){node.textContent=value;node.hidden=!value}};
  const show=(node,yes)=>{if(node.hidden===yes)node.hidden=!yes};
  const draw=(node,glyph,label)=>{node.firstElementChild.innerHTML=art[glyph];node.lastElementChild.textContent=label};
  track.setAttribute('aria-label','Contract steps');plan.setAttribute('aria-label','Contract steps');

  root.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    const action=b.dataset.do;
    if(e.detail>0)b.blur();                                // after a mouse click, keys go back to the game
    if(action==='camera'&&b.getAttribute('aria-pressed')==='true')return;
    if(e.detail>0&&once.has(action)){                     // a double click sends a one-off action once
      if(action===last&&e.timeStamp-lastAt<400)return;last=action;lastAt=e.timeStamp;
    }
    onAction?.(action);
  });
  // Space and Enter press the focused button. Keep them from also reaching the game's shortcuts.
  root.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&e.target.closest('button'))e.stopPropagation()});

  function update(s={}){
    if(gone)return;
    const next=phases.includes(s.phase)?s.phase:'ready',ready=next==='ready',running=next==='running',held=next==='held',done=next==='complete';
    const at=Math.min(2,Math.max(0,Math.round(Number(s.step)||0))),name=say(s.title),paused=running&&!!s.paused;
    const focused=root.contains(document.activeElement)?document.activeElement:null;
    if(next!==phase){
      phase=next;root.dataset.phase=phase;
      for(const b of gated)show(b,b.dataset.in.split(' ').includes(phase));
      show(track,!ready);show(plan,ready);show(results,done);show(acts,!running);show(controls,running);
    }
    if(ready&&name)home=name;
    const head=name||(ready||done?home:held?'Contract on hold':'');
    text(eyebrow,ready?'Demolition-to-clearance contract':done?'Contract complete':held?`Held at ${names[at]}`:paused?`${names[at]} · paused`:names[at]);
    text(title,head);text(detail,say(s.detail));
    if(changed('fit',head.length>30?'s':head.length>15?'m':'')){if(seen.get('fit'))title.dataset.fit=seen.get('fit');else delete title.dataset.fit}
    text(place,ready||head===home?'':home);text(time,running||held?say(s.time):'');
    if(changed('track',phase+at))marks.forEach((li,i)=>{
      const state=done||i<at?'done':i===at?'now':'next';li.dataset.at=state;
      if(i===at&&!done)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current');
      li.setAttribute('aria-label',`${i+1}. ${names[i]}${state==='done'?', done':state==='now'?held?', on hold':', in progress':''}`);
    });
    if(changed('sent',s.delivered)|changed('swept',s.cleared)){
      const a=kg(s.delivered),b=kg(s.cleared);sent.textContent=a;swept.textContent=b;
      seen.set('line',[a!=='0'?a+' kg delivered':'',b!=='0'?b+' kg cleared':''].filter(Boolean).join(' · '));
    }
    text(tally,running||held?seen.get('line')||'':'');
    if(changed(took,say(s.time)))took.textContent=say(s.time)||'–';
    if(changed('sound',!!s.sound)){sound.setAttribute('aria-pressed',String(!!s.sound));draw(sound,s.sound?'sound':'mute','Sound');sound.title=s.sound?'Sound is on':'Sound is off';sound.setAttribute('aria-label',s.sound?'Sound, on':'Sound, off')}
    if(changed('paused',paused))draw(pause,paused?'play':'pause',paused?'Resume':'Pause');
    if(changed('film',!!s.film))for(const b of views)b.setAttribute('aria-pressed',String((b.dataset.film==='1')===!!s.film));
    // A keyboard user keeps their place when the button they pressed goes away.
    if(focused&&!focused.offsetParent)(buttons.find(b=>b.offsetParent&&b.classList.contains('f27-lead'))||pause).focus({preventScroll:true});
  }
  update();host.append(root);
  return{update,destroy(){if(!gone){gone=true;root.remove()}}};
}
