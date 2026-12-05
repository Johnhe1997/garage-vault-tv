'use strict';
// Playback goes through the television's own media pipeline: the <video> element hands the
// address to the hardware decoders, which is the route that keeps 4K, HDR, Dolby Vision and
// surround sound intact on a webOS set. This file tunes how that pipeline is asked to start,
// watches it for stalls, and draws the on-screen controls.
window.GarageVaultPlayer = (() => {
  const $ = id => document.getElementById(id);
  const layer=$('player'), video=$('video'), controls=$('player-controls');
  const toggle=$('play-toggle'), playLabel=$('play-label'), scrubber=$('scrubber'), status=$('player-status');
  const lineButton=$('next-stream'), nextButton=$('next-episode'), episodeButton=$('episodes-open');
  const audioButton=$('audio-open'), subsButton=$('subs-open'), restartButton=$('restart'), back=$('leave-player');
  const panel=$('player-panel'), panelList=$('panel-list'), upNext=$('up-next'), upNextPlay=$('up-next-play'), flashNode=$('player-flash');
  const played=$('bar-played'), loaded=$('bar-buffer'), thumb=$('bar-thumb');
  const UI=window.GarageVaultUI;
  const onTelevision=!!(window.PalmSystem || window.webOSSystem) ||
    typeof navigator!=='undefined' && /Web0S|webOS/i.test(navigator.userAgent || '');
  const encode=typeof escape==='function' ? escape : encodeURIComponent;

  let current=null,held=null,index=0,generation=0,phase='idle';
  let ready=false,failed=false,resumeAt=0,lastPosition=0,lastSave=0,lastSecond=-1;
  let progressed=false,lastProgress=0,stableSeconds=0;
  let tuned=false,outputSizeOnly=false,handedStart=0,rejected=0,verdictDue=false,tuningOff=false;
  let hideTimer=0,watchTimer=0,seekTimer=0,nextTimer=0,flashTimer=0;
  let nextRemaining=0,nextDeadline=0;
  let pendingSeek=null,seekOrigin=0,burst=0,lastNudge=0,panelAnchor=null,reconnects=0;
  const attempted=new Set(),plainTried=new Set();
  let reduceBitrateOnStall=false,lowerRateLine=-1;
  const deferredLiveLines=new Set();
  let liveMirrorWaitMs=0;

  if(UI && toggle.prepend)toggle.prepend(UI.icon('play','when-paused'),UI.icon('pause','when-playing'));

  function clock(value) {
    const n=Math.floor(Math.max(0,Number(value) || 0));
    const h=Math.floor(n/3600), m=Math.floor(n/60)%60;
    return (h ? h+':'+String(m).padStart(2,'0') : m)+':'+String(n%60).padStart(2,'0');
  }
  function focus(node) {
    if(!node)return;
    try {node.focus({preventScroll:true});} catch (_) {node.focus();}
  }
  function duration() {return Number.isFinite(video.duration) && video.duration>0 ? video.duration : 0;}
  function position() {
    const time=Number(video.currentTime);
    if(ready && !resumeAt && (time>0 || !lastPosition))lastPosition=Math.max(0,time || 0);
    return resumeAt || lastPosition;
  }

  // ---- Asking the television's pipeline for the best start ----
  function kind(url) {
    const path=String(url).split(/[?#]/)[0].toLowerCase();
    if(/\.m3u8$/.test(path) || /\.m3u8(?:[?&#]|$)/i.test(String(url)))return 'hls';
    return /\.(?:mp4|m4v|mov)$/.test(path) ? 'mp4' : '';
  }
  // LG documents these as the `mediaOption` parameter. Without it an adaptive stream is
  // capped at 1920 × 1080, and a resumed film is first loaded from its opening scene.
  function pipelineOptions(type,start,spec) {
    const option={};
    const width=Number(spec?.width) || 0,height=Number(spec?.height) || 0;
    const measured=width>0 && height>0;
    if(type==='hls' && (spec?.adaptive || !measured || width>1920 || height>1080)) {
      // On a C2 a fixed 1080p stream reports a 4K video element when given a 4K ceiling.
      option.adaptiveStreaming={adaptiveResolution:true,seamlessPlay:true,
        maxWidth:measured?Math.min(width,4096):3840,maxHeight:measured?Math.min(height,2160):2160};
      const rate=Number(spec && spec.bitrate) || 0;
      // Open an adaptive ladder at its best rung instead of climbing up from the lowest.
      if(spec && spec.adaptive && rate>0)option.adaptiveStreaming.bps={start:Math.round(Math.min(rate*1.5,80000000))};
    }
    if(start>=1)option.transmission={playTime:{start:Math.floor(start*1000)}};
    if(!Object.keys(option).length)return null;
    return {mediaTransportType:type==='hls'?'HLS':'URI',option};
  }
  function clearMedia() {
    while(video.firstChild)video.removeChild(video.firstChild);
    video.removeAttribute('src');
  }
  function stopTimers() {
    for(const t of [hideTimer,watchTimer,seekTimer,nextTimer])clearTimeout(t);
    hideTimer=watchTimer=seekTimer=nextTimer=0;
  }

  // ---- Presentation ----
  function setPhase(next,text) {
    phase=next;layer.setAttribute('data-phase',next);
    if(text!==undefined)status.textContent=text;
    const playing=next==='playing' || next==='buffering' || next==='connecting';
    playLabel.textContent=next==='error' ? '重试' : next==='ended' ? '重播' : playing ? '暂停' : '播放';
    toggle.setAttribute('data-state',playing?'playing':'paused');
  }
  function controlsHidden() {return controls.classList.contains('inactive');}
  function hide() {
    if(!panel.hidden || pendingSeek!==null)return;
    controls.classList.add('inactive');
  }
  function show() {
    if(held)return;
    controls.classList.remove('inactive');
    clearTimeout(hideTimer);
    if(current && phase==='playing' && panel.hidden && upNext.hidden)hideTimer=setTimeout(hide,4500);
  }
  function showSource() {
    if(!current)return;
    const actual=ready && video.videoWidth && video.videoHeight ?
      (outputSizeOnly?'管线输出 ':'实播 ')+video.videoWidth+'×'+video.videoHeight : '';
    const parts=[current.sources?.[index] || current.source,current.lines?.[index],current.qualities?.[index],actual].filter(Boolean).flatMap(s=>s.split(' · '));
    $('player-source').textContent=[...new Set(parts)].join(' · ');
  }
  function bufferedEnd(time) {
    const ranges=video.buffered;
    if(!ranges || !ranges.length)return 0;
    for(let i=0;i<ranges.length;i++)if(ranges.start(i)<=time+1 && ranges.end(i)>=time)return ranges.end(i);
    return 0;
  }
  function paint(force) {
    if(!current)return;
    const total=duration();
    const time=pendingSeek!==null ? pendingSeek : resumeAt || Number(video.currentTime) || 0;
    const ratio=total ? Math.min(1,Math.max(0,time/total)) : 0;
    played.style.width=(ratio*100).toFixed(2)+'%';thumb.style.left=(ratio*100).toFixed(2)+'%';
    loaded.style.width=total ? (Math.min(1,bufferedEnd(time)/total)*100).toFixed(2)+'%' : '0%';
    const second=Math.floor(time);
    if(!force && second===lastSecond)return;
    lastSecond=second;
    const now=new Date(),hm=d=>String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
    $('player-clock').textContent=hm(now);
    if(current.live) {$('time-now').textContent='';$('time-left').textContent='';$('player-ends').textContent='直播';return;}
    $('time-now').textContent=clock(time);
    $('time-left').textContent=total ? '-'+clock(total-time) : '';
    $('player-ends').textContent=total ? '结束于 '+hm(new Date(now.getTime()+(total-time)*1000)) : '';
  }
  function flash(text) {
    flashNode.textContent=text;flashNode.classList.remove('on');
    clearTimeout(flashTimer);
    // Restart the fade even when the same label is shown twice in a row.
    void flashNode.offsetWidth;flashNode.classList.add('on');
    flashTimer=setTimeout(()=>flashNode.classList.remove('on'),900);
  }

  // ---- History ----
  function save(force) {
    if(!current || !ready || resumeAt || !current.onProgress || video.readyState<1)return;
    if(force || Date.now()-lastSave>5000) {
      lastSave=Date.now();
      current.onProgress(Math.floor(position()),Number.isFinite(video.duration)?video.duration:0,video.ended,index);
    }
  }

  // ---- Starting and recovering a line ----
  function restore() {
    if(!current || !ready || !resumeAt || !Number.isFinite(video.duration) || video.duration<=0)return;
    if(video.canSeek===false){resumeAt=0;lastPosition=Number(video.currentTime)||0;return;}
    const target=Math.min(resumeAt,Math.max(0,video.duration-1));
    // A stream handed its start position opens on the segment that contains it.
    const reached=handedStart ? video.currentTime>=Math.max(target-12,target*.85) && video.currentTime<target+3 : Math.abs(video.currentTime-target)<1;
    if(reached) {resumeAt=0;handedStart=0;lastPosition=video.currentTime;return;}
    if(handedStart)return;
    try {video.currentTime=target;} catch (_) {return;}
    if(Math.abs(video.currentTime-target)<1){resumeAt=0;lastPosition=target;}
  }
  function play() {
    const ticket=generation;
    if(phase==='paused')setPhase('connecting','');
    if(!watchTimer)watchProgress();
    const job=video.play();
    if(job && job.catch)job.catch(error=>{
      if(!current || ticket!==generation || error.name==='AbortError')return;
      if(error.name==='NotAllowedError') {stopWatching();setPhase('paused','按确定键开始播放');show();}
      else failure();
    });
  }
  function lowerBitrateOption() {
    const here=current.specs?.[index];
    if(!reduceBitrateOnStall || !here?.bitrate || here.adaptive)return -1;
    let best=-1;
    current.specs.forEach((line,i)=>{
      // Near-identical encodes cannot relieve a constrained connection.
      if(current.urls[i] && !attempted.has(i) && line?.bitrate>0 && !line.adaptive && line.bitrate<=here.bitrate*.75 &&
        (best<0 || line.bitrate<current.specs[best].bitrate))best=i;
    });
    return best;
  }
  function loadLine(offset,plain) {
    generation++;attempted.add(index);ready=false;failed=false;pendingSeek=null;
    lowerRateLine=lowerBitrateOption();
    stopTimers();burst=0;lastNudge=0;
    resumeAt=current.live?0:Math.max(0,Number(offset)||0);lastPosition=resumeAt;lastSecond=-1;
    progressed=false;lastProgress=resumeAt;stableSeconds=0;
    const url=current.urls[index],type=kind(url),ticket=generation;
    const request=onTelevision && !plain && !tuningOff && type ? pipelineOptions(type,resumeAt,current.specs?.[index]) : null;
    outputSizeOnly=!video.nativeVideoSize && type==='hls' && !!(current.specs?.[index]?.adaptive || request?.option.adaptiveStreaming);
    tuned=!!request;handedStart=request && request.option.transmission ? resumeAt : 0;
    if(plain)plainTried.add(index);else verdictDue=false;
    showSource();
    const name=[current.sources?.[index] || current.source,current.urls.length>1 ? '线路 '+(index+1)+' / '+current.urls.length : ''].filter(Boolean).join(' · ');
    setPhase('connecting','正在连接'+(name ? ' '+name : '')+'…');
    updateEpisodeGuide();
    clearMedia();
    if(request) {
      const source=document.createElement('source');
      source.setAttribute('src',url);
      source.setAttribute('type',(type==='hls'?'application/vnd.apple.mpegurl':'video/mp4')+';mediaOption='+encode(JSON.stringify(request)));
      // A rejected <source> reports its error on itself, not on the video element.
      source.addEventListener('error',()=>{if(ticket===generation)failure();});
      video.appendChild(source);
    } else video.src=url;
    video.load();
    paint(true);show();play();
  }
  function failure() {
    if(!current || failed)return;
    failed=true;
    const ticket=generation,offset=position();
    stopWatching();
    function later(run) {Promise.resolve().then(()=>{if(current && ticket===generation && failed)run();});}
    // The same address is asked once more without tuning before the line is given up.
    if(tuned && !progressed && !plainTried.has(index)) {
      verdictDue=true;
      later(()=>loadLine(offset,true));
      return;
    }
    verdictDue=false;
    for(let step=1;step<current.urls.length;step++) {
      const candidate=(index+step)%current.urls.length;
      if(attempted.has(candidate))continue;
      setPhase('connecting','这条线路未能播放，正在尝试其他线路…');show();
      later(()=>{index=candidate;loadLine(offset);});
      return;
    }
    // Give slow live mirrors their full startup window if the alternatives failed.
    if(deferredLiveLines.size) {
      const next=deferredLiveLines.values().next().value;
      deferredLiveLines.delete(next);
      later(()=>{index=next;loadLine(0);});
      return;
    }
    // The decoder can still be buffering after the last progress timeout.
    // Keep the retry position and release the connection when the error is shown.
    lastPosition=offset;ready=false;
    video.pause();clearMedia();video.load();
    setPhase('error',current.urls.length>1 ? '所有线路均未能播放，可重试或返回更换片源' : '当前线路未能播放，可重试或返回更换片源');
    show();focus(toggle);
  }
  function stopWatching() {clearTimeout(watchTimer);watchTimer=0;}
  function watchProgress() {
    stopWatching();
    const ticket=generation;
    const tryOtherLiveLine=liveMirrorWaitMs>0 && !progressed && attempted.size<current.urls.length;
    const timeout=tryOtherLiveLine ? liveMirrorWaitMs : lowerRateLine>=0 ? (progressed?6000:12000) : (progressed?22000:25000);
    watchTimer=setTimeout(()=>{
      watchTimer=0;
      if(!current || ticket!==generation || failed || phase==='paused' || video.ended || document.hidden)return;
      if(tryOtherLiveLine)deferredLiveLines.add(index);
      if(lowerRateLine>=0) {
        const offset=position();
        save(true);index=lowerRateLine;loadLine(offset);return;
      }
      if(current.urls.length===1 && reconnects<2 && !(tuned && !progressed && !plainTried.has(index))) {
        reconnects++;loadLine(position(),plainTried.has(index));return;
      }
      failure();
    },timeout);
  }

  // ---- Seeking ----
  function commitSeek() {
    clearTimeout(seekTimer);
    if(pendingSeek===null || !current)return;
    const target=pendingSeek;pendingSeek=null;
    resumeAt=0;video.currentTime=target;lastPosition=target;
    paint(true);show();
  }
  // Presses gather into one seek, and a held key covers ground faster the longer it is held.
  function nudge(direction) {
    if(!current || current.live || !ready)return;
    if(video.canSeek===false){flash('当前片源不支持快进或快退');return;}
    if(!duration())return;
    const now=Date.now();
    if(now-lastNudge>900)burst=0;
    lastNudge=now;burst++;
    const stride=burst>24 ? 60 : burst>8 ? 30 : 10;
    if(pendingSeek===null)seekOrigin=Number(video.currentTime) || 0;
    const base=pendingSeek===null ? seekOrigin : pendingSeek;
    pendingSeek=Math.min(Math.max(0,base+direction*stride),Math.max(0,duration()-1));
    const delta=pendingSeek-seekOrigin;
    flash((delta<0?'−':'+')+clock(Math.abs(delta)));
    paint(true);show();
    clearTimeout(seekTimer);seekTimer=setTimeout(commitSeek,450);
  }
  function seek(delta) {
    if(!current || !ready || current.live || !Number.isFinite(video.duration) || video.canSeek===false)return;
    pendingSeek=null;resumeAt=0;
    video.currentTime=Math.min(Math.max(0,video.currentTime+delta),video.duration);lastPosition=video.currentTime;
    paint(true);show();
  }
  function restart() {
    if(!current || current.live)return;
    hideUpNext();pendingSeek=null;
    if(!ready || failed || video.canSeek===false) {attempted.clear();plainTried.clear();loadLine(0);return;}
    resumeAt=0;video.currentTime=0;lastPosition=0;
    if(video.paused)play();
    paint(true);show();
  }

  // ---- Lines, episodes and tracks ----
  function switchLine(next) {
    if(!current || !current.urls[next])return;
    reduceBitrateOnStall=false;
    liveMirrorWaitMs=0;deferredLiveLines.clear();
    if(next===index) {
      lowerRateLine=-1;
      if(watchTimer)watchProgress();
      return;
    }
    const time=position();
    save(true);attempted.clear();plainTried.clear();index=next;loadLine(time);
  }
  function closePanel(silent) {
    if(panel.hidden)return;
    panel.hidden=true;
    if(!silent) {focus(panelAnchor && !panelAnchor.hidden ? panelAnchor : toggle);show();}
  }
  function openPanel(title,rows,choose,anchor,tiles) {
    $('panel-title').textContent=title;panelAnchor=anchor;
    panelList.replaceChildren();panelList.classList.toggle('tiles',!!tiles);
    let active=null,preferred=null;
    for(const row of rows) {
      const item=document.createElement('button');
      item.type='button';
      const name=document.createElement('strong');name.textContent=row.label;item.appendChild(name);
      if(row.note) {const note=document.createElement('small');note.textContent=row.note;item.appendChild(note);}
      item.setAttribute('aria-pressed',String(!!row.active));
      item.onclick=()=>{closePanel();choose(row.value);};
      if(row.active)active=item;
      if(row.focus)preferred=item;
      panelList.appendChild(item);
    }
    panel.hidden=false;clearTimeout(hideTimer);controls.classList.remove('inactive');
    const first=active || preferred || panelList.firstChild;
    focus(first);
    if(first && first.scrollIntoView)first.scrollIntoView({block:'center'});
  }
  function openLines() {
    if(!current)return;
    const rows=current.urls.map((_,i)=>{
      const names=[current.sources?.[i] || current.source,current.lines?.[i]].filter(Boolean);
      return {label:[...new Set(names)].join(' · ') || '线路 '+(i+1),note:current.qualities?.[i] || '',value:i,active:i===index};
    });
    openPanel('线路',rows,switchLine,lineButton);
  }
  function openEpisodes(page) {
    const list=current && current.episodes;
    if(!list)return;
    const size=48,pages=Math.ceil(list.labels.length/size);
    if(!Number.isInteger(page))page=Math.floor(list.index/size);
    const from=page*size,to=Math.min(list.labels.length,from+size);
    const rows=[];
    if(pages>1)rows.push({label:'切换分组',value:-1});
    for(let i=from;i<to;i++)rows.push({label:list.labels[i],value:i,active:i===list.index,focus:i===from});
    const compact=rows.every(r=>r.label.length<=7), title=pages>1 ? '选集 · '+(from+1)+'–'+to : '选集';
    openPanel(title,rows,i=>{
      if(!current || i===list.index)return;
      if(i===-1) {
        const ranges=Array.from({length:pages},(_,n)=>({label:(n*size+1)+'–'+Math.min((n+1)*size,list.labels.length),value:n,active:n===page}));
        openPanel('选择集数范围',ranges,openEpisodes,episodeButton,true);return;
      }
      const run=current.onEpisode;
      hold('正在准备 '+list.labels[i]+'…');run(i);
    },episodeButton,compact);
  }
  function captionTracks() {
    const out=[];
    try {
      const tracks=video.textTracks;
      for(let i=0;tracks && i<tracks.length;i++)if(/subtitles|captions/.test(tracks[i].kind))out.push(tracks[i]);
    } catch (_) {}
    return out;
  }
  function refreshTracks() {
    let voices=0;
    try {voices=video.audioTracks ? video.audioTracks.length : 0;} catch (_) {}
    audioButton.hidden=voices<2;
    subsButton.hidden=!captionTracks().length;
  }
  function openAudio() {
    const tracks=video.audioTracks;
    if(!tracks || tracks.length<2)return;
    const rows=[];
    for(let i=0;i<tracks.length;i++)rows.push({label:tracks[i].label || tracks[i].language || '音轨 '+(i+1),value:i,active:!!tracks[i].enabled});
    openPanel('音轨',rows,chosen=>{
      // Enable the new voice before silencing the old one so the picture never loses sound.
      tracks[chosen].enabled=true;
      for(let i=0;i<tracks.length;i++)if(i!==chosen)tracks[i].enabled=false;
    },audioButton);
  }
  function openCaptions() {
    const tracks=captionTracks();
    if(!tracks.length)return;
    const rows=[{label:'关闭',value:-1,active:!tracks.some(t=>t.mode==='showing')}];
    tracks.forEach((t,i)=>rows.push({label:t.label || t.language || '字幕 '+(i+1),value:i,active:t.mode==='showing'}));
    openPanel('字幕',rows,chosen=>tracks.forEach((t,i)=>{t.mode=i===chosen?'showing':'disabled';}),subsButton);
  }

  function updateEpisodeGuide() {
    const ticket=generation, item=current;
    hideUpNext();closePanel(true);
    const apply=info=>{
      if(ticket!==generation || current!==item || failed)return;
      item.episodes=info.episodes;item.onEpisode=info.onEpisode;item.next=info.next;
      $('player-title').textContent=info.title || item.title;
      nextButton.hidden=!item.next;
      episodeButton.hidden=!(item.episodes && item.episodes.labels.length>1);
      if(phase==='ended' && item.next)countdown();
    };
    const info=item.episodeGuide?.(index);
    if(info?.then) {apply({});info.then(apply);}
    else apply(info || item);
  }

  // ---- Continuing to the next episode ----
  function freezeCountdown() {
    clearTimeout(nextTimer);nextTimer=0;
    if(nextDeadline)nextRemaining=Math.max(0,nextDeadline-Date.now());
    nextDeadline=0;
  }
  function hideUpNext() {freezeCountdown();upNext.hidden=true;}
  function goNext() {
    if(!current || !current.next || document.hidden)return;
    const next=current.next;
    hold('正在准备 '+next.label+'…');next.run();
  }
  function resumeCountdown() {
    if(!current || upNext.hidden || document.hidden || nextTimer)return;
    const ticket=generation;
    nextDeadline=Date.now()+nextRemaining;
    (function tick() {
      nextTimer=0;
      if(!current || ticket!==generation || upNext.hidden)return;
      if(document.hidden) {freezeCountdown();return;}
      nextRemaining=Math.max(0,nextDeadline-Date.now());
      if(!nextRemaining) {goNext();return;}
      upNextPlay.textContent='立即播放 · '+Math.ceil(nextRemaining/1000);
      nextTimer=setTimeout(tick,nextRemaining%1000 || 1000);
    })();
  }
  function countdown() {
    if(!current || !current.next)return;
    $('up-next-title').textContent=current.next.label;
    upNext.hidden=false;controls.classList.add('inactive');
    nextRemaining=8000;upNextPlay.textContent='立即播放 · 8';
    if(!document.hidden) {focus(upNextPlay);resumeCountdown();}
  }
  // Keep the screen on the player while the next episode's lines are being compared.
  function hold(text) {
    if(!current)return;
    save(true);
    const item=current;
    stopTimers();generation++;hideUpNext();closePanel(true);
    video.pause();clearMedia();video.load();
    current=null;ready=false;failed=false;held=item;
    controls.classList.add('inactive');setPhase('handoff',text);
  }

  // ---- Opening and closing ----
  function open(item) {
    if(!item || !item.urls || !item.urls.length)return;
    if(current)save(true);
    stopTimers();hideUpNext();closePanel(true);
    current={...item};held=null;index=0;lastSave=0;reconnects=0;attempted.clear();plainTried.clear();
    reduceBitrateOnStall=!!item.reduceBitrateOnStall && !item.live;
    deferredLiveLines.clear();liveMirrorWaitMs=item.live ? window.GarageVaultPlatform?.liveMirrorWaitMs || 0 : 0;
    layer.hidden=false;
    layer.classList.toggle('live',!!item.live);
    restartButton.hidden=!!item.live;
    lineButton.hidden=item.urls.length<2;
    audioButton.hidden=subsButton.hidden=true;
    focus(item.live?toggle:scrubber);
    loadLine(item.start);
  }
  function close() {
    if(!current && !held)return;
    if(current)save(true);
    const item=current || held,aborted=!current;
    current=null;held=null;ready=false;generation++;
    stopTimers();hideUpNext();closePanel(true);
    video.pause();clearMedia();video.load();
    layer.hidden=true;setPhase('idle','');
    if(aborted && item.onAbort)item.onAbort();
    if(item.onClose)item.onClose();
  }
  function togglePlay() {
    if(!current)return;
    hideUpNext();
    if(video.error || failed){attempted.clear();plainTried.clear();reconnects=0;loadLine(position());}
    else if(video.paused)play(); else video.pause();
    show();
  }
  function goBack() {
    if(!current && !held)return false;
    if(!panel.hidden) {closePanel();return true;}
    if(!upNext.hidden) {hideUpNext();setPhase('ended','播放完毕');show();focus(toggle);return true;}
    if(current && !controlsHidden() && phase==='playing') {hide();return true;}
    close();return true;
  }

  // ---- Remote control ----
  function handleKey(e) {
    if(!current && !held)return false;
    if(held)return true;
    const code=e.keyCode || e.which;
    const direction={37:'left',38:'up',39:'right',40:'down'}[code] || {ArrowLeft:'left',ArrowUp:'up',ArrowRight:'right',ArrowDown:'down'}[e.key];
    const confirm=code===13 || e.key==='Enter';
    if(code===415) {if(video.paused)togglePlay(); else show();return true;}
    if(code===19) {if(!video.paused)togglePlay(); else show();return true;}
    if(code===179 || code===250 || code===10252) {togglePlay();return true;}
    if(code===413) {close();return true;}
    if(code===412 || code===417) {nudge(code===412?-1:1);return true;}
    if(current.live && current.onStep) {
      if(code===33 || code===427) {current.onStep(1);return true;}
      if(code===34 || code===428) {current.onStep(-1);return true;}
    }
    if(!panel.hidden || !upNext.hidden)return false;
    if(confirm && e.repeat && (controlsHidden() || document.activeElement===scrubber))return true;
    if(controlsHidden()) {
      if(confirm) {focus(current.live?toggle:scrubber);togglePlay();return true;}
      if(direction==='left' || direction==='right') {
        if(current.live) {show();focus(toggle);}
        else {focus(scrubber);show();nudge(direction==='left'?-1:1);}
        return true;
      }
      if(direction) {
        if(current.live && current.onStep) {current.onStep(direction==='up'?1:-1);return true;}
        show();focus(current.live?toggle:scrubber);return true;
      }
      return false;
    }
    show();
    if(document.activeElement===scrubber) {
      if(direction==='left' || direction==='right') {nudge(direction==='left'?-1:1);return true;}
      if(confirm) {togglePlay();return true;}
      if(direction==='up') {if(phase==='playing')hide();return true;}
    }
    return false;
  }

  toggle.onclick=togglePlay;
  scrubber.onclick=togglePlay;
  back.onclick=close;
  restartButton.onclick=restart;
  lineButton.onclick=openLines;
  episodeButton.onclick=openEpisodes;
  nextButton.onclick=goNext;
  audioButton.onclick=openAudio;
  subsButton.onclick=openCaptions;
  upNextPlay.onclick=goNext;
  $('up-next-cancel').onclick=()=>{goBack();};
  video.onclick=()=>{if(controlsHidden()) {show();focus(current && current.live?toggle:scrubber);} else togglePlay();};
  layer.onmousemove=()=>{if(current)show();};
  video.addEventListener('error',failure);
  video.addEventListener('loadedmetadata',()=>{
    if(!current || failed)return;
    ready=true;
    showSource();restore();refreshTracks();paint(true);
  });
  video.addEventListener('canplay',restore);
  video.addEventListener('resize',showSource);
  video.addEventListener('trackschange',refreshTracks);
  video.addEventListener('progress',()=>paint(false));
  video.addEventListener('seeked',()=>{
    if(ready && resumeAt && Math.abs(video.currentTime-resumeAt)<1)resumeAt=0;
    lastProgress=Number(video.currentTime) || 0;
    paint(true);
  });
  video.addEventListener('playing',()=>{
    if(!current || !ready || failed)return;
    if(handedStart) {restore();handedStart=0;}
    restore();refreshTracks();showSource();setPhase('playing','');lastSecond=-1;lastProgress=Number(video.currentTime) || 0;
    if(!watchTimer)watchProgress();
    paint(true);save(true);show();
  });
  video.addEventListener('pause',()=>{
    if(!current || !video.paused || failed || video.ended)return;
    stopWatching();setPhase('paused','');save(true);show();
  });
  video.addEventListener('waiting',()=>{
    if(!current || video.error || failed || phase==='paused')return;
    if(ready)setPhase('buffering','');
    lastSecond=-1;show();
  });
  video.addEventListener('timeupdate',()=>{
    if(current && ready && !failed && !resumeAt && !video.paused && !video.ended && !video.seeking) {
      const time=Number(video.currentTime) || 0, delta=time-lastProgress;
      lastProgress=time;
      if(delta>0) {
        if(!progressed) {
          if(tuned)rejected=0;
          else if(verdictDue && ++rejected>=2)tuningOff=true;
          verdictDue=false;progressed=true;
        }
        stableSeconds+=Math.min(delta,1);
        if(stableSeconds>=8) {attempted.clear();attempted.add(index);deferredLiveLines.clear();reconnects=0;stableSeconds=0;}
        watchProgress();
        if(phase==='buffering')setPhase('playing','');
      }
    }
    paint(false);save(false);
  });
  video.addEventListener('ended',()=>{
    if(!current)return;
    lastPosition=video.currentTime;resumeAt=0;stopWatching();save(true);
    setPhase('ended','');
    if(current.next)countdown(); else {show();focus(toggle);}
  });
  for(const list of [video.audioTracks,video.textTracks]) {
    if(list && list.addEventListener) {list.addEventListener('addtrack',refreshTracks);list.addEventListener('removetrack',refreshTracks);}
  }
  document.addEventListener('visibilitychange',()=>{
    if(!current)return;
    if(document.hidden) {freezeCountdown();stopWatching();save(true);video.pause();}
    else if(!upNext.hidden) {
      if(!upNext.contains(document.activeElement))focus(upNextPlay);
      resumeCountdown();
    } else show();
  });
  return {open,close,hold,togglePlay,seek,switchLine,show,handleKey,back:goBack,isOpen:()=>!!(current || held),
    scope:()=>!panel.hidden ? panel : !upNext.hidden ? upNext : controls,
    controlsHidden,state:()=>({phase,index,tuned,ready,label:playLabel.textContent})};
})();
