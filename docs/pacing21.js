// Bound atlas reuse to one 60 Hz step. Keep the sun transform with its
// atlas. Measurements and changed site layouts always use fresh depth.
// At Balanced and Light keep the atlas for one additional fixed step
// for steady geometry or heavy debris. Poses and color update every step.
export function shadowSchedule21(){
 let prev=-Infinity,look,plan,broken,rev,rig;
 const stats={draws:0,reused:0,maxAgeTicks:0};
 return {stats,reset(){stats.draws=stats.reused=stats.maxAgeTicks=0;prev=-Infinity},
  time(p,scene,dt,scale,sensor){
   const tick=p.clock,age=tick-prev,count=p.stats.broken;
   const heavy=count-p.stats.sleeping>188;
   const key=p.fleet?.nav?.revision,version=p.crane?.state.generation;
   if(age<=0||age>4||scale>.90||!dt||sensor||scene!==plan||
     look!==scene.look||(!heavy&&broken!==count)||key!==rev||rig!==version||
     p.fleet?.nav?.site22?.blade?.active||p.truck2?.sweeper21?.active){
     prev=tick;plan=scene;look=scene.look;broken=count;rev=key;rig=version;stats.draws++;
   }else{
     stats.reused++;stats.maxAgeTicks=Math.max(stats.maxAgeTicks,age)
   }
   return prev
  }}
}
// On a 120 Hz panel, do not show a result one callback early simply
// because a light solve took less than 8 ms. Use the next fixed slot.
// Never withhold a late pose, a final pose or an interactive paused view.
export function presentation21(){
 let last=-Infinity;
 return (now,slot,active,finished)=>{
   if(!slot&&active&&!finished&&now-last<19)return false;
   last=now;return true
 }
}
// Retain the worst intervals, including those late in a shift.
export function frameLog21(){
 const draw=[],hud=[],stalls=[],buckets=[0,0,0,0,0];
 let prior={};
 return {draw,hud,stalls,buckets,mark(gap,tick,frameCost,hudCost,busy,sensor,broken,parts){
   buckets[gap<=18?0:gap<=25?1:gap<=34?2:gap<=50?3:4]++;
   if(gap>20){
    stalls.push({ms:+gap.toFixed(3),tick,prior});stalls.sort((a,b)=>b.ms-a.ms);if(stalls.length>24)stalls.length=24
   }
   prior={tick,drawMs:+frameCost.toFixed(2),hudMs:+hudCost.toFixed(2),busy,sensor,broken};
   if(parts&&frameCost>10){
     const keys=['sensors','camera','scene','terrainAndBuildings','shadow','drawable','main','finishAndSubmit'];
     const detail=prior.cpuStageMs={};
     for(let j=0;j<keys.length;j++)detail[keys[j]]=+(parts[j+1]-parts[j]).toFixed(3)
   }
   draw.push(frameCost)
 }}
}
