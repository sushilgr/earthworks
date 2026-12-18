// Paid work is defined by the contact/receiving ledger. Rebuilding an order
// from sensor proposals never advances a contract or creates a receipt.
export function stage27(queue){
 let stage='dig';
 for(const receipt of queue.completed){
   if(!(receipt.creditedKg>0&&receipt.instances?.length))continue;
   if(stage==='dig'&&receipt.kind==='dig')stage='push';
   else if(stage==='push'&&receipt.kind==='push')return 'done'
 }
 return stage
}

// The actuator controller must first stop and, where necessary, return the
// empty tool along its own approach. A held load, operator input or traffic
// fault requires supervision. The scanner may only abandon its own order.
export function recover27(y,{log,excluded}){
 const j=y.order24,q=y.queue25;
 const limit=2;
 let count=0,failed=0,resolved=0,wait=null,replacing=false,last=null;
 function reset(){wait=null;replacing=false;failed=0}
 function paid(){
   if(replacing){resolved++;log('recovered',{id:q.completed.at(-1)?.id,after:last?.id,attempts:failed})}
   reset()
 }
 function tryRelease(pendingId){
   const row=q.current,t=y.truck,e=y.earth.excavator,d=y.earth.dozer;
   const reason=j.reason;
   if(!row||row.id!==pendingId||row.source.type!=='sensor'||!row.source.automatic||
      q.pending.length||j.phase!=='hold'||j.route||j.shot>=0||y.travel||failed>=limit)return 'stop';
   if(!j.op?.recovery27?.parked)return 'stop';
   if(!(y.rubble.stats.heldCount===0&&!t.dispatching&&Math.abs(t.carried)<=.01&&t.phase==='ready'&&
      Math.hypot(t.x-t.homeX,t.y-t.homeY)<=.34&&Math.abs(t.tilt)<.01))return 'stop';
   if(!wait){
     wait={start:y.clock,quiet:y.clock,id:row.id};
     log('settling',{id:row.id,kind:row.kind,reason})
   }
   if(wait.id!==row.id||y.clock-wait.start>480)return 'stop';
   if(!(Math.abs(t.speed)<.035&&Math.abs(e.speed)<.045&&Math.abs(e.slewRate)<.035&&
        Math.abs(d.speed)<.055&&Math.abs(d.yawRate)<.06))wait.quiet=y.clock;
   if(y.clock-wait.quiet<120)return 'wait';
   const keys=row.pick.items.map(b=>b.key);
   for(const key of keys)excluded.add(key);
   count++;failed++;replacing=true;
   last={id:row.id,kind:row.kind,zone:row.zone,keys,reason,tick:y.clock};
   log('resurvey',{...last,attempt:failed});
   // This public action is journalled. The queue releases the reservation
   // on its next physical tick and the scanner waits for new observations.
   j.cancel();wait=null;
   return 'released'
 }
 function report(){return {replans:count,resolved,consecutive:failed,limit,replacing,settling:!!wait,last}}
 return {reset,paid,tryRelease,report,get active(){return !!wait||replacing||!!(j.phase==='auto'&&j.op?.recovery27)}}
}
