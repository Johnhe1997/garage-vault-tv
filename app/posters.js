'use strict';
window.GarageVaultPosterLoader=(()=>{
  const mounted=new Map(),memo=new Map(),images=[],lookups=[];
  let loading=0,searching=0;
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries) if(entry.isIntersecting) {
      const r=mounted.get(entry.target);
      if(r) {r.visible=true;observer.unobserve(r.frame);advance(r);}
    }
  },{rootMargin:'160px'});

  function urls(r) {
    const m=r.movie,local=window.GarageVaultBundledPosters || {},id=r.discovery ? m.id : m.subject;
    const result=[];
    const classic=window.GarageVaultClassicPosters?.[String(m.year || '').slice(0,4)+'/'+m.title];
    if(classic && (!m.family || m.family==='电影'))result.push('posters/'+classic);
    if(id && local[id] && m.family!=='解说')result.push('posters/'+id+'.webp');
    if(!r.discovery)result.push(m.picture,...(m.pictures || []));
    else if(m.picture && !/^https?:\/\/[^/]*(?:doubanio|douban)\.com\//i.test(m.picture))result.push(m.picture);
    if(r.remoteUrl)result.push(r.remoteUrl);
    return result.filter(Boolean);
  }
  function show(r,image,url) {
    const ratio=image.naturalWidth/image.naturalHeight;
    const score=1-Math.abs(Math.log(ratio/(2/3)))+.12*Math.min(image.naturalWidth/480,1);
    if(score<=r.score+.025)return;
    r.score=score;r.good=ratio>=.49 && ratio<=.84 && image.naturalWidth>=150;
    r.img.src=url;r.frame.classList.add('ready');r.frame.classList.remove('missing');
    // Fill visible margins behind the uncropped artwork with its own colours.
    const useMatte=Math.abs(Math.log(ratio/(2/3)))>.065;
    r.frame.classList.toggle('matted',useMatte);
    if(useMatte) {
      if(!r.matte) {
        r.matte=document.createElement('canvas');r.matte.className='matte';r.matte.width=4;r.matte.height=6;
        r.matte.setAttribute('aria-hidden','true');r.frame.prepend(r.matte);
      }
      // Only the decorative matte uses a crop. The foreground always shows the full source.
      const scale=Math.max(r.matte.width/image.naturalWidth,r.matte.height/image.naturalHeight);
      const w=image.naturalWidth*scale,h=image.naturalHeight*scale;
      const ctx=r.matte.getContext('2d');if(ctx)ctx.drawImage(image,(r.matte.width-w)/2,(r.matte.height-h)/2,w,h);
    }
  }
  function advance(r) {
    if(!r.visible || r.dead || r.queued || r.good)return;
    const url=urls(r).find(url=>!r.tried.has(url));
    if(url){r.queued=true;r.tried.add(url);images.push({r,url});pumpImages();return;}
    if(r.next && !r.looking && (r.discovery || r.movie.subject || r.movie.year && (r.score===-Infinity || r.movie.family==='电影'))) {
      r.looking=true;lookups.push(r);pumpLookups();return;
    }
    if(!r.looking && r.score===-Infinity)r.frame.classList.add('missing');
  }
  function pumpImages() {
    while(loading<6 && images.length) {
      const {r,url}=images.shift();if(r.dead)continue;
      loading++;
      const image=new Image();image.decoding='async';
      const timer=setTimeout(()=>finish(false),9000);
      function finish(ok) {
        image.onload=image.onerror=null;clearTimeout(timer);r.cancel=null;r.queued=false;loading--;
        if(!ok)image.removeAttribute('src');
        if(!r.dead){if(ok && image.naturalWidth && image.naturalHeight)show(r,image,url);advance(r);}
        pumpImages();
      }
      r.cancel=()=>finish(false);image.onload=()=>finish(true);image.onerror=()=>finish(false);image.src=url;
    }
  }
  function pumpLookups() {
    while(searching<2 && lookups.length) {
      const r=lookups.shift();if(r.dead)continue;
      searching++;
      const current=r.next;r.next=0;
      r.api('poster',{subject:r.discovery?r.movie.id:r.movie.subject || '',year:r.movie.year,title:r.movie.title,
        family:r.movie.family || '',source:r.source,next:current}).then(item=>{
        if(r.dead)return;
        if(item.url) {
          r.remoteUrl=item.url;r.next=item.next>current ? item.next : 0;
          memo.set(r.key,{url:item.url,next:r.next});if(memo.size>200)memo.delete(memo.keys().next().value);
        }
      }).catch(()=>{}).finally(()=>{searching--;r.looking=false;advance(r);pumpLookups();});
    }
  }
  function attach(frame,img,movie,source,discovery,api) {
    const key=JSON.stringify([source,discovery ? movie.id : movie.subject || movie.id,movie.title,movie.year,movie.family]);
    const cached=memo.get(key);
    const r={frame,img,movie,source,discovery,api,key,next:cached?cached.next:1,remoteUrl:cached?.url,
      visible:false,tried:new Set(),score:-Infinity};
    mounted.set(frame,r);observer.observe(frame);
  }
  function release(root) {
    const disposed=[];
    for(const [frame,r] of mounted) if(root.contains(frame)) {
      r.dead=true;observer.unobserve(frame);mounted.delete(frame);disposed.push(r);
    }
    for(let i=images.length-1;i>=0;i--)if(images[i].r.dead)images.splice(i,1);
    for(let i=lookups.length-1;i>=0;i--)if(lookups[i].dead)lookups.splice(i,1);
    for(const r of disposed)if(r.cancel)r.cancel();
  }
  function refresh(frame) {const r=mounted.get(frame);if(r)advance(r);return !!r && !r.good;}
  return {attach,release,refresh};
})();
