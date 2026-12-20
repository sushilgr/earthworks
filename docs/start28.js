// Earthworks start menu. The page works without this file: every entry is a plain link.
// This adds the moving backdrop, the scene change when an experience is pointed at or focused,
// left and right arrows between the two main entries, and the saved-shift link.
import {browserSaves,browserSlot} from './storage28.js?v=blade1';
const root=document.querySelector('.start28');
if(root)start(root);

function start(root){
  const calm=matchMedia('(prefers-reduced-motion: reduce)');
  const film=root.querySelector('.s28-film'),ways=[...root.querySelectorAll('.s28-way')],entries=ways.map(way=>way.querySelector('.s28-go'));
  let pointed='',focused='',timer=0;

  // Scene: what is pointed at wins, then what has focus. With neither, the two scenes take turns.
  const show=scene=>{if(root.dataset.scene!==scene)root.dataset.scene=scene};
  function settle(){
    const scene=pointed||focused;
    if(scene)show(scene);
    clearInterval(timer);timer=0;
    if(!scene&&!calm.matches&&!document.hidden)timer=setInterval(()=>show(root.dataset.scene==='lab'?'play':'lab'),11000);
  }
  for(const way of ways){
    const scene=way.dataset.scene;
    way.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'){pointed=scene;settle()}});
    way.addEventListener('pointerleave',()=>{if(pointed===scene){pointed='';settle()}});
    way.addEventListener('focusin',()=>{focused=scene;settle()});
    way.addEventListener('focusout',e=>{if(!way.contains(e.relatedTarget)&&focused===scene){focused='';settle()}});
  }

  // Film: always silent and inline. It stays off for people who ask for less motion, and the still shows instead.
  function roll(){
    if(!film||calm.matches||document.hidden)return;
    film.muted=true;
    try{const started=film.play();if(started&&started.catch)started.catch(()=>{})}catch{}
  }
  function rest(){if(film)try{film.pause()}catch{}}
  if(film){
    film.muted=true;film.defaultMuted=true;film.playsInline=true;film.loop=true;film.volume=0;
    film.addEventListener('playing',()=>root.classList.add('is-live'));
    film.addEventListener('error',()=>root.classList.remove('is-live'));
    film.addEventListener('volumechange',()=>{if(!film.muted)film.muted=true});
  }
  const mood=()=>{if(calm.matches){rest();root.classList.remove('is-live')}else roll();settle()};
  if(calm.addEventListener)calm.addEventListener('change',mood);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)rest();else roll();settle()});
  addEventListener('pageshow',e=>{if(e.persisted){roll();settle()}});

  // Left and right move between Enter Playground and Enter the Lab.
  root.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
    const at=entries.indexOf(document.activeElement),to=at+(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0);
    if(at>=0&&to!==at&&entries[to]){e.preventDefault();entries[to].focus()}
  });

  // Saved shift: shown only when this browser holds one.
  for(const previous of [false,'flow',true]){
    const resume=root.querySelector(previous==='flow'?'.s28-flow':previous?'.s28-prior':'.s28-resume');
    if(resume&&browserSaves)Promise.resolve().then(()=>browserSlot('',undefined,previous)).then(info=>{
      const slot=info.latest||(info.backup?'backup':'');
      if(!slot)return;
      resume.href='./?lab=1&resume25='+encodeURIComponent(slot)+(previous==='flow'?'&savedSoil=flow':previous?'&savedSoil=impact':'');
      resume.closest('li').hidden=false
    }).catch(()=>{});
  }

  roll();settle();
}
