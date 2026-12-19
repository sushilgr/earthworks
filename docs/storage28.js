// Static edition. A shift stays in this browser for this site.
export const browserSaves=true;
export function browserSlot(path='',body){
 // Preserve the published alpha’s saves. These replays need the same solver.
 const prefix='earthworks/rbd34/'+location.pathname.replace(/[^/]*$/,'')+'/',read=key=>JSON.parse(localStorage.getItem(prefix+key)||'null');
 const slot=path.slice(1);
 if(slot&&!['manual','auto','backup'].includes(slot))throw Error('Unknown shift');
 const describe=v=>v&&({time:v.time,tick:v.tick,summary:v.summary});
 if(!slot){
   const manual=describe(read('manual')),auto=describe(read('auto')),backup=describe(read('backup'));
   return {manual,auto,backup,latest:manual&&(!auto||manual.time>=auto.time)?'manual':auto?'auto':null}
 }
 if(!body)return read(slot);
 if(slot==='backup')throw Error('Read-only shift');
 const doc={...JSON.parse(body),time:new Date().toISOString()};
 if(slot==='manual'&&read(slot))localStorage.setItem(prefix+'backup',localStorage.getItem(prefix+slot));
 localStorage.setItem(prefix+slot,JSON.stringify(doc));return describe(doc)
}
