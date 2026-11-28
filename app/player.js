'use strict';
window.DanboPlayer = (() => {
  const layer = document.getElementById('player');
  const video = document.getElementById('video');
  const controls = document.getElementById('player-controls');
  const toggle = document.getElementById('play-toggle');
  const next = document.getElementById('next-stream');
  const back = document.getElementById('leave-player');
  const status = document.getElementById('player-status');
  let current=null,index=0,timer=0,lastSave=0,lastSecond=-1;
  let ready=false,resumeAt=0,lastPosition=0,generation=0,failed=false;
  const attempted=new Set();
  function position() {
    const time=Number(video.currentTime);
    if(ready && !resumeAt && (time>0 || !lastPosition))lastPosition=Math.max(0,time || 0);
    return resumeAt || lastPosition;
  }
  function restore() {
    if(!current || !ready || !resumeAt || !Number.isFinite(video.duration) || video.duration<=0)return;
    const target=Math.min(resumeAt,Math.max(0,video.duration-1));
    if(Math.abs(video.currentTime-target)<1) {resumeAt=0;lastPosition=video.currentTime;return;}
    try {video.currentTime=target;} catch (_) {return;}
    if(Math.abs(video.currentTime-target)<1){resumeAt=0;lastPosition=target;}
  }

  function clock(value) {
    const n = Math.floor(Math.max(0, Number(value) || 0));
    const h = Math.floor(n / 3600), m = Math.floor(n / 60) % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(n % 60).padStart(2, '0');
  }
  function syncTime() {
    if (!current || !ready || resumeAt || video.error || video.readyState < 2) return;
    const second = Math.floor(video.currentTime);
    if (lastSecond === second) return;
    lastSecond = second;
    const suffix = Number.isFinite(video.duration) ? ' / ' + clock(video.duration) : '';
    status.textContent = current.live ? '直播中' : clock(second) + suffix;
  }
  function show() {
    controls.classList.remove('inactive');
    clearTimeout(timer);
    if (current && !failed && !video.paused && !video.error && video.readyState >= 2) {
      timer = setTimeout(() => controls.classList.add('inactive'), 4500);
    }
  }
  function save(force) {
    if (!current || !ready || resumeAt || !current.onProgress || video.readyState < 1) return;
    if (force || Date.now() - lastSave > 5000) {
      lastSave = Date.now();
      current.onProgress(Math.floor(position()),Number.isFinite(video.duration)?video.duration:0,video.ended,index);
    }
  }
  function failure() {
    if(!current || failed)return;
    failed=true;
    const ticket=generation,offset=position();
    if(!current.live) {
      for(let step=1;step<current.urls.length;step++) {
        const candidate=(index+step)%current.urls.length;
        if(attempted.has(candidate))continue;
        status.textContent='这条线路未能播放，正在尝试其他线路…';show();
        Promise.resolve().then(()=>{
          if(!current || ticket!==generation || !failed)return;
          index=candidate;loadLine(offset);
        });
        return;
      }
    }
    status.textContent=current.live && current.urls.length>1 ? '这条线路未能播放，可切换线路重试。' : '当前线路未能播放，可重试或返回更换片源。';
    toggle.textContent='重试';show();
  }
  function play() {
    const ticket=generation;
    const job = video.play();
    if (job && job.catch) job.catch(error => {
      if (!current || ticket!==generation || error.name==='AbortError') return;
      if (error.name === 'NotAllowedError') {
        status.textContent = '按确定键开始播放。'; toggle.textContent = '播放'; show();
      } else failure();
    });
  }
  function showSource() {
    if(!current)return;
    const actual=ready && video.videoWidth && video.videoHeight ? '实播 '+video.videoWidth+'×'+video.videoHeight : '';
    const parts=[current.sources?.[index] || current.source,current.lines?.[index],current.qualities?.[index],actual].filter(Boolean).flatMap(s=>s.split(' · '));
    document.getElementById('player-source').textContent=[...new Set(parts)].join(' · ');
  }
  function loadLine(offset) {
    generation++;attempted.add(index);ready=false;failed=false;
    resumeAt=current.live?0:Math.max(0,Number(offset)||0);lastPosition=resumeAt;lastSecond=-1;
    showSource();
    toggle.textContent = '播放';
    status.textContent = '正在连接' + (current.urls.length > 1 ? '线路 ' + (index + 1) + ' / ' + current.urls.length : '视频') + '…';
    video.src = current.urls[index];
    video.load();
    show(); play();
  }
  function open(item) {
    if (!item.urls || !item.urls.length) return;
    current=item;index=0;lastSave=0;attempted.clear();
    layer.hidden = false;
    document.getElementById('player-title').textContent = item.title;
    next.hidden = item.urls.length < 2;
    document.getElementById('rewind').hidden = !!item.live;
    document.getElementById('forward').hidden = !!item.live;
    toggle.focus();loadLine(item.start);
  }
  function close() {
    if (!current) return;
    save(true);
    const onClose = current.onClose;
    current=null;ready=false;generation++;clearTimeout(timer); video.pause();
    video.removeAttribute('src'); video.load(); layer.hidden = true;
    if (onClose) onClose();
  }
  function togglePlay() {
    if (!current) return;
    if(video.error || failed){attempted.clear();loadLine(position());}
    else if (video.paused) play(); else video.pause();
    show();
  }
  function seek(delta) {
    if (!current || !ready || current.live || !Number.isFinite(video.duration)) return;
    resumeAt=0;video.currentTime=Math.min(Math.max(0,video.currentTime+delta),video.duration);lastPosition=video.currentTime;
    show();
  }
  toggle.onclick = togglePlay;
  next.onclick=()=>{if(!current)return;const time=position();save(true);attempted.clear();index=(index+1)%current.urls.length;loadLine(time);};
  back.onclick = close;
  document.getElementById('rewind').onclick = () => seek(-30);
  document.getElementById('forward').onclick = () => seek(30);
  video.onclick = () => { show(); toggle.focus(); };
  video.addEventListener('error', failure);
  video.addEventListener('loadedmetadata', () => {
    if (!current) return;
    ready=true;showSource();restore();
  });
  video.addEventListener('canplay',restore);
  video.addEventListener('resize',showSource);
  video.addEventListener('seeked',()=>{if(ready && resumeAt && Math.abs(video.currentTime-resumeAt)<1)resumeAt=0;});
  video.addEventListener('playing', () => {
    if (!current || !ready) return;
    restore();toggle.textContent = '暂停'; lastSecond = -1; syncTime(); save(true); show();
  });
  video.addEventListener('pause', () => {
    if (!current || !ready || failed) return;
    toggle.textContent = video.ended ? '重播' : '播放'; save(true); show();
  });
  video.addEventListener('waiting', () => {
    if (!current || video.error) return;
    status.textContent = '正在缓冲…'; lastSecond = -1; show();
  });
  video.addEventListener('timeupdate', () => { if(ready)position();syncTime();save(false); });
  video.addEventListener('ended', () => {
    if (!current) return;
    lastPosition=video.currentTime;resumeAt=0;status.textContent = '播放完毕'; toggle.textContent = '重播'; save(true); show();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && current) { save(true); video.pause(); }
  });
  return { open, close, togglePlay, seek, show, isOpen: () => !!current,
    controlsHidden: () => controls.classList.contains('inactive') };
})();
