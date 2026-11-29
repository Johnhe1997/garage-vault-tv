'use strict';

// Keep simultaneous provider lookups bounded, including when the selected episode changes.
window.GarageVaultSourceChoice=function(api,isCurrent,discoveryDone,changed) {
  const choices=new Map(),waits=new Set();
  let round=null,inFlight=0;
  function complete() {return !!round && !round.queue.length && !round.pending && discoveryDone();}
  function notify() {
    if(isCurrent())changed();
    for(const check of [...waits])check();
  }
  function pump() {
    while(isCurrent() && round && inFlight<3 && round.queue.length) {
      const job=round,key=job.queue.shift(),choice=choices.get(key);
      if(!choice)continue;
      inFlight++;job.pending++;
      api('streamQuality',{source:choice.source,id:choice.id,episode:job.episode}).then(r=>{
        if(job===round && isCurrent() && choices.has(key))job.rows.set(key,(r.items || []).map(line=>({...line,key,source:choice.source,id:choice.id})));
      }).catch(()=>{}).finally(()=>{
        job.pending--;inFlight--;pump();if(round===job)notify();
      });
    }
  }
  function add(key,choice) {
    if(choices.has(key))return;
    choices.set(key,choice);
    if(round){round.queue.push(key);pump();}
  }
  function remove(key) {choices.delete(key);if(round)round.rows.delete(key);}
  function forEpisode(episode) {
    if(round && round.episode===episode)return;
    round={episode,rows:new Map(),queue:[...choices.keys()],pending:0};
    pump();notify();
  }
  function ranked(preferred) {
    if(!round)return [];
    const lines=[];
    for(const key of choices.keys())if(round.rows.has(key))lines.push(...round.rows.get(key));
    return lines.sort((a,b)=>a.rank===b.rank?Number(b.key===preferred)-Number(a.key===preferred):a.rank>b.rank?-1:1);
  }
  function wait(ms,key) {
    const job=round;
    const ready=()=>!isCurrent() || job!==round || (key && job?.rows.has(key)) || complete();
    if(ready())return Promise.resolve();
    return new Promise(resolve=>{
      const finish=()=>{clearTimeout(timer);waits.delete(check);resolve();};
      const check=()=>{if(ready())finish();};
      const timer=setTimeout(finish,ms);waits.add(check);check();
    });
  }
  return {add,remove,forEpisode,ranked,wait,complete,notify,get episode(){return round?.episode;}};
};
