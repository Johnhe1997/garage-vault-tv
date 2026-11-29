'use strict';
// Only the selection that still owns the background can publish an image.
window.GarageVaultBackdrop=function(stage,lookup) {
  const bundled=new Set(['36847425','37018308','38535156','38535157','37168181']);
  const cache=new Map();
  let selected=null,timer=0,lookupInFlight=null;

  function remember(key,url) {
    cache.delete(key);cache.set(key,{url,until:Date.now()+(url?86400000:300000)});
    if(cache.size>80)cache.delete(cache.keys().next().value);
  }
  function show(work,image,kind) {
    image.alt='';image.className=kind;
    stage.replaceChildren(image);stage.dataset.work=work.key;
    work.kind=kind;work.url=image.src;
  }
  function poster(feature) {
    const work=selected, img=feature.img;
    if(!work || work.feature!==feature || !work.settled || work.kind==='still' || !img.complete || !img.naturalWidth || img.src===work.url)return;
    const copy=img.cloneNode(false);copy.removeAttribute('class');
    show(work,copy,img.naturalWidth>=img.naturalHeight*1.45?'still':'poster-fallback');
  }
  function tryStill(work,url) {
    if(!url || work!==selected)return Promise.resolve(false);
    return new Promise(resolve=>{
      const image=new Image();image.decoding='async';
      const timeout=setTimeout(()=>finish(false),3200);
      function finish(ok) {
        clearTimeout(timeout);image.onload=image.onerror=null;work.cancel=null;
        const wide=ok && selected===work && image.naturalWidth>=image.naturalHeight*1.42;
        if(wide) {show(work,image,'still');remember(work.key,url);}
        else image.removeAttribute('src');
        resolve(wide);
      }
      work.cancel=()=>finish(false);
      image.onload=()=>finish(true);image.onerror=()=>finish(false);image.src=url;
    });
  }
  async function fill(work) {
    if(work!==selected)return;
    work.settled=true;
    if(stage.dataset.work!==work.key) {stage.replaceChildren();delete stage.dataset.work;}
    const local=bundled.has(work.subject) ? 'backdrops/'+work.subject+'.webp' : '';
    const hit=cache.get(work.key),fresh=hit && hit.until>Date.now();
    if(local && await tryStill(work,local))return;
    if(work!==selected)return;
    poster(work.feature);
    if(work.kind==='still' || fresh && !hit.url)return;
    const movie=work.feature.movie;
    const candidates=[...new Set([fresh && hit.url,movie.still].filter(url=>url && url!==local))];
    for(const url of candidates) {
      if(work!==selected || await tryStill(work,url))return;
    }
    // Avoid a queue of lookups when the remote is held down.
    if(lookupInFlight)await lookupInFlight;
    if(work!==selected || !work.subject || work.kind==='still')return;
    const job=lookup(work.subject).catch(()=>null);
    lookupInFlight=job;
    const result=await job;
    if(lookupInFlight===job)lookupInFlight=null;
    if(work!==selected || work.kind==='still')return;
    if(result?.url && !candidates.includes(result.url) && await tryStill(work,result.url))return;
    if(work===selected)remember(work.key,'');
  }
  function select(feature) {
    if(!feature)return;
    const {source,movie}=feature;
    const subject=String((source==='douban'?movie.id:movie.subject) || '');
    const id=/^[1-9]\d{0,13}$/.test(subject) && movie.family!=='解说' ? subject : '';
    const key=id ? 'douban/'+id : source+'/'+movie.id;
    if(selected?.key===key) {selected.feature=feature;poster(feature);return;}
    const first=!selected;
    clearTimeout(timer);if(selected?.cancel)selected.cancel();
    const work={feature,subject:id,key,kind:'',url:'',settled:false,cancel:null};
    selected=work;timer=setTimeout(()=>fill(work),first?0:150);
  }
  function clear() {
    clearTimeout(timer);if(selected?.cancel)selected.cancel();selected=null;
    stage.replaceChildren();delete stage.dataset.work;
  }
  return {select,poster,clear};
};
