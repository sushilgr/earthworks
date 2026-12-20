// Static edition. A shift stays in this browser for this site.
export const browserSaves=true;
// A saved shift replays its command stream with the original solver.
// Pin that pairing when opening a shift. The editor can rewrite the URL later.
const query=new URLSearchParams(typeof location==='undefined'?'':location.search);
const replay=query.has('lab')&&
 ['manual','auto','backup'].includes(query.get('resume25'))&&
 !['tour','play','showcase','benchmark'].some(k=>query.has(k));
export const priorSoil=replay&&query.get('savedSoil')==='impact';
export const flowSoil=replay&&query.get('savedSoil')==='flow';
export function browserSlot(path='',body,previous=flowSoil?'flow':priorSoil){
 const prefix=(previous===true?'earthworks/rbd34/':previous==='flow'?'earthworks/soil36/':'earthworks/blade39/')+location.pathname.replace(/[^/]*$/,'')+'/',read=key=>JSON.parse(localStorage.getItem(prefix+key)||'null');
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
