const video=document.querySelector('video'),caption=document.querySelector('#description');
const items=Array.from(document.querySelectorAll('nav button'));
const lines=items.map(item=>item.dataset.note||caption.textContent);
const source=video.getAttribute('src');
let chapter=-1;
function active(){
 let current=0;
 for(let i=1;i<items.length&&+items[i].dataset.t<=video.currentTime+.001;i++)current=i;
 if(chapter===current)return;
 chapter=current;
 items.forEach((b,i)=>b.setAttribute('aria-current',String(i===current)));
 caption.textContent=lines[current]
}
// A basic local HTTP server may ignore byte ranges. Only on a chapter
// request, use a seekable local copy if there is no server seek window.
const calm=matchMedia('(prefers-reduced-motion: reduce)');
if(calm.matches)video.loop=false;
let chapterSource,pending=0,objectURL;
async function playChapter(t,play=true){
 const request=++pending;
 if(video.readyState===0){
   await new Promise(resolve=>{
     const done=()=>{
       video.removeEventListener('loadedmetadata',done);
       video.removeEventListener('error',done);
       resolve()
     };
     video.addEventListener('loadedmetadata',done);
     video.addEventListener('error',done);
     if(video.networkState!==video.NETWORK_LOADING&&!video.error)video.load()
   });
   if(request!==pending||video.error)return
 }
 if(chapterSource||t>0&&(!video.seekable.length||video.seekable.end(video.seekable.length-1)+.05<t)){
   video.pause();
   caption.textContent='Preparing chapter playback…';
   try{
    chapterSource??=fetch(source).then(res=>{
      if(!res.ok)throw Error('Film unavailable');
      return res.blob()
    }).then(blob=>new Promise((resolve,reject)=>{
      objectURL=URL.createObjectURL(blob);
      video.addEventListener('loadedmetadata',resolve,{once:true});
      video.addEventListener('error',reject,{once:true});
      video.src=objectURL
    }));
    await chapterSource
   }catch{
    caption.textContent='Chapter playback is unavailable. Open Save MP4 to watch the film locally.';
    return
   }
 }
 if(request!==pending)return;
 video.currentTime=t;chapter=-1;active();
 if(play)video.play().catch(()=>{});else video.pause()
}
// Only an explicit chapter selection changes the shared URL. Watching
// straight through never moves the link or adds history entries.
for(const item of items)item.addEventListener('click',()=>{
 history.replaceState(null,'','#'+item.dataset.clip);
 playChapter(+item.dataset.t)
});
function openClip(){
 const target=items.find(item=>item.dataset.clip===location.hash.slice(1));
 if(target)playChapter(+target.dataset.t,!calm.matches);
 else if(!calm.matches)video.play().catch(()=>{})
}
video.addEventListener('timeupdate',active);
video.addEventListener('seeked',active);
video.addEventListener('error',()=>{caption.textContent='The film could not load. Use Save MP4 to try the file directly.'});
active();
addEventListener('hashchange',openClip);
openClip();
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.fullscreenElement)location.assign('./start.html')});
