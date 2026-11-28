'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const main = $('main'), picker = $('picker'), sourceButton = $('source');
  const player = window.DanboPlayer;
  const tabs = {library:'全部片库',search:'搜索',live:'直播',history:'历史',favorites:'收藏'};
  const discoverySource='douban';
  let sections=[], sectionId='hot_gaia', discoverPage=1, draft={}, facetAnchor=null;
  const savedFilters=readSaved('filters',{});
  const preferences=savedFilters && typeof savedFilters==='object' && !Array.isArray(savedFilters) ? savedFilters : {};
  const library = {page:1}, search = {draft:'',query:'',page:1}, live = {group:'',page:1};
  let registry, site, liveSite, tab = 'library', detailView = null;
  let version = 0, returnFocus = '', pickerAnchor, catalogScroll = 0;
  const activeCalls = new Set();
  const episodesPerPage=48;
  const catalogs={},sourceTotals=new Map();
  let unwatch=null;

  function readSaved(key, otherwise) {
    try { const value = localStorage.getItem('danbo.' + key); return value ? JSON.parse(value) : otherwise; }
    catch (_) { return otherwise; }
  }
  function store(key, value) { try { localStorage.setItem('danbo.' + key, JSON.stringify(value)); } catch (_) {} }
  function validSaved(r) {return !!(r && typeof r.source==='string' && r.movie?.id && typeof r.movie.title==='string');}
  function sameSaved(source,movie,r) {return window.DanboLibrary.sameWork(source,movie,r.source,r.movie);}
  function historyItems() {
    const records = readSaved('history', []);
    return Array.isArray(records) ? records.filter(validSaved).slice(0,60) : [];
  }
  function savedFavorites() {
    const value=readSaved('favorites',[]);
    return Array.isArray(value) ? value.filter(validSaved).slice(0,200) : [];
  }
  function favoriteButton(source,movie) {
    const current=()=>savedFavorites().some(r=>sameSaved(source,movie,r));
    const b=button('',()=>{
      let list=savedFavorites();
      if(list.some(r=>sameSaved(source,movie,r)))list=list.filter(r=>!sameSaved(source,movie,r));
      else {
        const {id,title,picture,year,remark,kind,rating,area,subject,family}=movie;
        list.unshift({source,movie:{id,title,picture,year,remark,kind,rating,area,subject,family}});
      }
      store('favorites',list.slice(0,200)); refresh();
    },'favorite');
    function refresh() { const active=current(); b.textContent=active?'已收藏':'收藏'; b.setAttribute('aria-pressed',String(active)); }
    refresh(); return b;
  }
  function record(source, movie, episode, track, position, duration, ended,edition) {
    const rest = historyItems().filter(r => r.source !== source || r.movie.id !== movie.id);
    const {id,title,picture,year,kind,remark,area,subject,family} = movie;
    rest.unshift({source,movie:{id,title,picture,year,kind,remark,area,subject,family},episode,track,position,duration,ended,...(edition?{edition}:{})});
    store('history',rest.slice(0,60));
  }
  function api(method, params = {}) {
    return new Promise((resolve, reject) => {
      if (typeof WebOSServiceBridge !== 'function') { reject(new Error('电视数据服务未就绪。')); return; }
      const bridge = new WebOSServiceBridge();
      let complete = false;
      activeCalls.add(bridge);
      function done(error, data) {
        if (complete) return;
        complete = true; clearTimeout(timer); activeCalls.delete(bridge);
        if (error) reject(error); else resolve(data);
      }
      const timer = setTimeout(() => {
        done(new Error('片源响应超时，可重试或切换片源。'));
        try { bridge.cancel(); } catch (_) {}
      }, method==='discover' && (params.values?.['地区']==='国外' || params.values?.['类型']==='综艺') ? 55000 : 26000);
      bridge.onservicecallback = raw => {
        try {
          const reply = JSON.parse(raw);
          done(reply.returnValue ? null : new Error(reply.errorText || '电视数据服务暂时不可用。'), reply.data);
        } catch (e) { done(e); }
      };
      try { bridge.call('luna://com.local.danbotv.catalog/' + method, JSON.stringify(params)); }
      catch (error) { done(error); }
    });
  }
  function el(tag, cls, content) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (content !== undefined) node.textContent = content;
    return node;
  }
  function button(label, run, key, cls) {
    const node = el('button', cls, label);
    node.type = 'button';
    if (key) node.dataset.key = key;
    if (run) node.onclick = run;
    return node;
  }
  function focus(node) {
    if (!node) return;
    try { node.focus({preventScroll:true}); } catch (_) { node.focus(); }
    if (main.contains(node) || picker.contains(node) || $('filter-sheet').contains(node) || $('category-bar').contains(node)) node.scrollIntoView({block:'nearest', inline:'nearest'});
  }
  function canRestore(previous) {
    if(!picker.hidden || !$('filter-sheet').hidden || player.isOpen())return false;
    const active=document.activeElement;
    return active===document.body || active===main || active===previous || !active?.isConnected;
  }
  function clearMain() {
    window.DanboPosterLoader.release(main);
    main.replaceChildren();main.scrollTop=0;
  }
  function focusKey(key) { return [...main.querySelectorAll('[data-key]')].find(node => node.dataset.key === key); }
  function activeTab() { return tab==='discover' ? document.querySelector('#category-bar [aria-current]') : document.querySelector('nav button[data-tab="'+tab+'"]'); }
  function label(list, id) { const hit = list.find(entry => entry.id === id); return hit ? hit.name : ''; }
  function heading(text) {
    const head = el('div','heading'); head.append(el('h1','',text));
    main.append(head); return head;
  }
  function notice(container, message, retry) {
    const box = el('div','notice'); box.setAttribute('role','status');box.append(el('p','',message));
    if (retry) box.append(button('重试', retry, 'retry'));
    container.append(box); return box;
  }
  function artwork(movie,fromDiscovery) {
    const art=el('span','art'),placeholder=el('span','fallback'),img=el('img','poster');
    art.setAttribute('aria-hidden','true');img.alt='';art.append(placeholder,img);
    window.DanboPosterLoader.attach(art,img,movie,site,fromDiscovery,api);
    return art;
  }
  function card(movie,source,fromHistory) {
    const key='movie-'+source+'-'+movie.id;
    const tile=button('',()=>openDetail(source,movie,key),key,'card');
    const sub=fromHistory || [movie.rank?'第 '+movie.rank+' 名':'',movie.rating?movie.rating+' 分':'',movie.year,movie.kind,movie.remark].filter(Boolean).join(' · ');
    const copy=el('span','card-copy');
    copy.append(el('strong','',movie.title),el('small','',sub));
    tile.append(artwork(movie,source===discoverySource),copy);
    tile.title=movie.title;tile.setAttribute('aria-label',movie.title+(sub?'，'+sub:''));
    return tile;
  }
  function pagination(container, data, turn) {
    const known=Number.isInteger(data.pages);
    if (data.page<=1 && (known ? data.pages<=1 : !data.hasMore)) return;
    const bar = el('div','pages');
    const prev = button('上一页', () => turn(data.page-1), 'prev'), next = button('下一页', () => turn(data.page+1), 'next');
    prev.disabled = data.page <= 1; next.disabled = known ? data.page>=data.pages : !data.hasMore;
    bar.append(prev, el('span','',known ? data.page+' / '+data.pages : '第 '+data.page+' 页'), next); container.append(bar);
  }
  function showPicker(title, options, current, anchor, select) {
    $('picker-title').textContent = title;
    const choices = $('choices'); choices.replaceChildren();
    pickerAnchor = anchor;
    for (const option of options) {
      const item = button(option.name, () => { closePicker(); select(option.id); });
      item.setAttribute('aria-pressed', String(option.id === current));
      choices.append(item);
    }
    picker.hidden = false;
    focus(choices.querySelector('[aria-pressed="true"]') || choices.querySelector('button'));
  }
  function closePicker() {
    picker.hidden = true;
    if (pickerAnchor && pickerAnchor.isConnected) focus(pickerAnchor);
  }
  function selectedSection() { return tab==='library' ? window.DanboLibrary.section : sections.find(s=>s.id===sectionId); }
  function activeFields(section) {
    const result={};
    for(const f of section.fields) {
      const current=(preferences[section.id] || {})[f.key];
      result[f.key]=(f.value.find(v=>v.v===current) || f.value[0]).v;
    }
    return result;
  }
  function populateSections() {
    const bar=$('category-bar');
    for(const section of sections) {
      const b=button(section.name,()=>{
        if(tab==='discover' && !detailView && sectionId===section.id) {openFacets(b);return;}
        sectionId=section.id;discoverPage=1;tab='discover';detailView=null;draw();
      });
      b.dataset.section=section.id;bar.append(b);
    }
  }
  function closeFacets() {
    $('filter-sheet').hidden=true;
    if(facetAnchor && facetAnchor.isConnected) focus(facetAnchor);
  }
  function renderFacets(restoreField,restoreValue) {
    const section=selectedSection(), rows=$('facet-rows'); rows.replaceChildren();
    for(const field of section.fields) {
      const row=el('section','facet-row');row.append(el('h3','',field.name));
      const group=el('div','facet-options');group.setAttribute('role','group');group.setAttribute('aria-label',field.name);
      for(const choice of field.value) {
        const b=button(choice.n,()=>{
          draft[field.key]=choice.v;
          if (section.id==='tv') {
            if(field.key==='类型' && choice.v==='综艺') draft['电视剧形式']='';
            if(field.key==='类型' && choice.v==='电视剧') draft['综艺形式']='';
            if(field.key==='电视剧形式' && choice.v) {draft['类型']='电视剧';draft['综艺形式']='';}
            if(field.key==='综艺形式' && choice.v) {draft['类型']='综艺';draft['电视剧形式']='';}
          }
          renderFacets(field.key,choice.v);
        });
        b.dataset.field=field.key;b.dataset.value=choice.v;b.setAttribute('aria-pressed',String(draft[field.key]===choice.v));
        group.append(b);
      }
      row.append(group);rows.append(row);
    }
    const options=[...rows.querySelectorAll('button')];
    focus(options.find(b=>b.dataset.field===restoreField && b.dataset.value===restoreValue) || rows.querySelector('[aria-pressed="true"]'));
  }
  function openFacets(anchor) {
    const section=selectedSection();if (!section) return;
    facetAnchor=anchor;draft=activeFields(section);$('filter-heading').textContent=section.name.endsWith('筛选') ? section.name : section.name+' · 筛选';
    $('filter-sheet').hidden=false;renderFacets();
  }
  $('apply-filters').onclick=()=>{preferences[selectedSection().id]={...draft};store('filters',preferences);discoverPage=1;library.page=1;closeFacets();draw();};
  $('cancel-filters').onclick=closeFacets;
  $('reset-filters').onclick=()=>{draft=Object.fromEntries(selectedSection().fields.map(f=>[f.key,f.value[0].v]));renderFacets();};
  $('filter-open').onclick=()=>openFacets($('filter-open'));
  function clock() {
    const date=new Date();const weekday='日一二三四五六'[date.getDay()];
    $('clock').textContent=(date.getMonth()+1)+'月'+date.getDate()+'日 | 周'+weekday+' '+String(date.getHours()).padStart(2,'0')+':'+String(date.getMinutes()).padStart(2,'0');
  }
  clock();setInterval(clock,30000);
  function updateHeader() {
    document.body.classList.toggle('with-detail',!!detailView);
    document.querySelectorAll('nav [data-tab],nav [data-section]').forEach(b=>{
      const active=b.dataset.section ? (tab==='discover' && b.dataset.section===sectionId) : b.dataset.tab===tab && tab!=='discover';
      if (active) b.setAttribute('aria-current','page'); else b.removeAttribute('aria-current');
    });
    $('list-date').textContent='';
    $('filter-open').hidden=!registry || !['library','discover'].includes(tab) || !!detailView;
    sourceButton.hidden=!registry || !!detailView;
    if (!sourceButton.hidden) sourceButton.textContent=tab==='live' ? '频道表 · '+label(registry.live,liveSite) : registry.sites.length+' 个点播源';
  }
  function showSources() {
    if (tab==='live') {
      showPicker('选择频道表',registry.live,liveSite,sourceButton,value=>{
        liveSite=value;live.group='';live.page=1;store('live',value);draw();
      });return;
    }
    pickerAnchor=sourceButton;$('picker-title').textContent='已接入的点播源';
    const choices=$('choices');choices.replaceChildren();
    const origins=catalogs.library?.session.origins || [];
    for (const site of registry.sites) {
      const state=origins.find(o=>o.site.id===site.id);
      const count=sourceTotals.get(site.id);
      const info=state?.error ? '暂未响应' : Number.isFinite(count) ? count.toLocaleString()+' 条' : '';
      choices.append(el('p','source-status',[site.name,info,site.searchable===false?'仅支持浏览':''].filter(Boolean).join(' · ')));
    }
    const close=button('返回',closePicker,'close-origins');choices.append(close);picker.hidden=false;focus(close);
  }
  sourceButton.onclick=showSources;
  function switchTab(value) {
    if(!registry)return;
    if(value==='discover')value='library';
    if(tab==='library' && value==='library' && !detailView && document.activeElement?.dataset.tab==='library') {
      openFacets(document.activeElement);return;
    }
    tab=value;detailView=null;catalogScroll=0;draw();
  }
  document.querySelectorAll('nav button[data-tab]').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));

  async function drawDiscovery(options,token) {
    const section=selectedSection();
    const body=el('div');main.append(body);notice(body,'正在读取'+section.name+'…');
    const values=activeFields(section);
    const changed=section.fields.filter(f=>values[f.key]!==f.value[0].v).map(f=>f.value.find(v=>v.v===values[f.key]).n);
    const anchor=activeTab(),oldFocus=document.activeElement;
    function stamp(date) {$('list-date').textContent=[...changed,date?('片单更新 '+date):''].filter(Boolean).join(' · ');}
    stamp('');
    try {
      const data=await api('discover',{section:sectionId,values,page:discoverPage});
      if(token!==version)return;
      discoverPage=data.page;body.replaceChildren();stamp(data.asOf);
      const grid=el('div','grid');body.append(grid);
      data.items.forEach(m=>grid.append(card(m,discoverySource)));
      if(data.partial)notice(body,'部分节目资料未能核对，可重试本页。',()=>draw({key:'first'}));
      if(!data.items.length && !data.partial)notice(body,data.hasMore?'本页没有符合条件的节目，可继续翻页。':'没有符合这些条件的节目。');
      pagination(body,data,n=>{discoverPage=n;draw({key:'first'});});
      if(options.scroll)main.scrollTop=options.scroll;
      if(canRestore(oldFocus)) {
        const restore=focusKey(options.key) || (options.key==='first' ? grid.querySelector('button') || body.querySelector('.pages button:not(:disabled)') : anchor);
        focus(restore || anchor);
      }
    } catch(e) {
      if(token!==version)return;body.replaceChildren();notice(body,e.message,()=>draw());
      if(canRestore(oldFocus))focus(anchor);
    }
  }

  function searchBar() {
    const form = el('form','query-form'), field = el('input');
    field.type='search'; field.maxLength=80; field.placeholder='输入片名'; field.setAttribute('aria-label','片名');
    field.id='query'; field.dataset.key='query'; field.value=search.draft;
    field.oninput = () => { search.draft=field.value; };
    const submit = button('搜索',null,'submit','primary'); submit.type='submit';
    form.onsubmit = e => {
      e.preventDefault(); search.draft=field.value; search.query=field.value.trim(); search.page=1;
      field.blur(); draw({key:'first'});
    };
    form.append(field,submit); main.append(form); return field;
  }
  function drawLibrary(options,token,body) {
    const isSearch=tab==='search', mode=tab, region=isSearch ? search : library;
    const filters=isSearch ? {} : activeFields(window.DanboLibrary.section);
    const term=isSearch ? search.query : '', key=JSON.stringify([term,filters]);
    if (!catalogs[mode] || catalogs[mode].key!==key) {
      catalogs[mode]?.session.stop();
      const preferred=[site,...registry.sites.filter(s=>s.id.startsWith('git_')).map(s=>s.id)];
      const ordered=[...new Set([...preferred,...registry.sites.map(s=>s.id)])].map(id=>registry.sites.find(s=>s.id===id));
      catalogs[mode]={key,session:window.DanboLibrary.library(ordered,term,filters,api)};
    }
    const session=catalogs[mode].session,anchor=activeTab(),priorFocus=document.activeElement;
    const summary=el('p','source-summary');
    for(const origin of registry.sites)summary.append(el('span','',origin.name+(isSearch && origin.searchable===false ? '（仅浏览）' : '')));
    body.append(summary);
    const values=Object.values(filters).filter(Boolean);
    if(values.length) $('list-date').textContent=values.join(' · ');
    const status=el('div','source-status'), grid=el('div','grid'), controls=el('div','pages');
    status.setAttribute('role','status');
    const prev=button('上一页',()=>turn(-1),'prev'),pageName=el('span'),next=button('下一页',()=>turn(1),'next');
    const scan=button('继续检索',()=>session.fill(region.page,true),'continue');
    const retry=button('重试未响应的片源',()=>{session.retry();session.fill(region.page,true);},'retry');
    controls.append(prev,pageName,next,scan,retry);body.append(grid,status,controls);
    let shown=0,restored=false;const frames=[];
    function turn(change) {region.page+=change;draw({key:'first'});}
    function paint() {
      if(token!==version) return;
      const current=session.state(region.page);
      if(!current.busy && !current.more && !current.failed.length && region.page>current.lastPage) {
        region.page=current.lastPage;draw({key:'last'});return;
      }
      const activeBefore=document.activeElement;
      const waiting=session.origins.filter(o=>!o.done && !o.error && o.cursor===null).length;
      const failed=current.failed.length;
      for(const o of session.origins) if(o.total!==null)sourceTotals.set(o.site.id,o.total);
      status.textContent=current.busy ? (waiting ? '正在汇集片源，尚有 '+waiting+' 个待响应…' : '正在读取更多节目…') :
        [current.items.length ? '' : current.more ? '这批节目没有符合条件的条目，可继续检索。' :
            (failed ? '已响应的片源中没有找到节目。' : '没有找到符合条件的节目。'),
          failed ? failed+' 个片源暂未响应' : ''].filter(Boolean).join('　');
      status.hidden=!status.textContent;
      for(;shown<current.items.length;shown++) {
        const item=current.items[shown],tile=card(item,item.source);grid.append(tile);frames.push(tile.firstElementChild);
      }
      for(const frame of frames)window.DanboPosterLoader.refresh(frame);
      prev.disabled=region.page===1;
      const full=current.items.length===window.DanboLibrary.pageSize;
      next.disabled=!current.next && (!current.more || current.busy || !full);
      prev.hidden=next.hidden=region.page===1 && !current.next && !current.more;
      pageName.textContent='第 '+region.page+' 页';
      scan.hidden=current.busy || !current.more || full;
      retry.hidden=!failed || current.busy;
      if([scan,retry,next,prev].includes(activeBefore) && (activeBefore.disabled || activeBefore.hidden) && canRestore(activeBefore))
        focus(grid.lastElementChild || [retry,scan,prev,next].find(b=>!b.hidden && !b.disabled) || anchor);
      if(!restored) {
        const first=grid.querySelector('button');
        let goal=focusKey(options.key) || (options.key==='first'?first:options.key==='last'?grid.lastElementChild:null);
        if(!goal && !options.key)goal=anchor;
        if(!goal && !current.busy && !current.more)goal=[retry,prev,next].find(b=>!b.hidden && !b.disabled) || anchor;
        if(goal) {
          restored=true;
          if(canRestore(priorFocus)) {if(options.scroll)main.scrollTop=options.scroll;focus(goal);}
        }
      }
    }
    unwatch=session.watch(paint);paint();session.fill(region.page).catch(()=>{});
  }
  async function draw(options = {}) {
    if (unwatch) {unwatch();unwatch=null;}
    if (detailView) { await drawDetail(); return; }
    const token = ++version; updateHeader(); clearMain();
    if (tab==='discover') {await drawDiscovery(options,token);return;}
    const head = tab==='library' ? null : heading(tabs[tab]);
    let field = null;
    if (tab === 'search') field=searchBar();
    const body=el('div'); main.append(body);
    if (tab === 'search' && !search.query) { focus(field); return; }
    if (tab==='library' || tab==='search') {drawLibrary(options,token,body);return;}
    if (tab==='history' || tab==='favorites') {
      const items=tab==='history' ? historyItems() : savedFavorites();
      if (items.length) {
        const grid=el('div','grid');
        items.forEach(r=>grid.append(card(r.movie,r.source,[label(registry.sites,r.source),r.episode].filter(Boolean).join(' · '))));
        body.append(grid);
      } else notice(body,tab==='history'?'还没有观看记录。':'还没有收藏。进入节目详情，按「收藏」即可保存。');
      if (options.scroll) main.scrollTop=options.scroll;
      focus(focusKey(options.key) || main.querySelector('.card') || activeTab()); return;
    }
    notice(body,'正在读取频道表…');
    const oldFocus=document.activeElement;
    try {
      const data=await api('livePage',{source:liveSite,group:live.group,page:live.page});
      if(token!==version)return;
      body.replaceChildren();live.page=data.page;live.group=data.group;
      const filters=el('div','filters'), groups=data.groups.map(v=>({id:v,name:v}));
      const filter=button(data.group+' ▾',()=>showPicker('频道分组',groups,live.group,filter,v=>{
        live.group=v;live.page=1;draw();
      }),'filter');
      filters.append(filter);head.append(filters);
      const grid=el('div','channel-list');
      data.items.forEach((m,i)=>{
        const key='channel-'+i;
        grid.append(button(m.name,()=>player.open({title:m.name,source:label(registry.live,liveSite)+' · '+live.group,
          urls:m.urls,live:true,onClose:()=>focus(focusKey(key))}),key));
      });
      body.append(grid);
      pagination(body,data,page=>{live.page=page;draw({key:'first'});});
      if (options.scroll) main.scrollTop=options.scroll;
      const content=main.querySelector('.card,.channel-list button');
      const picked=focusKey(options.key) || content || field || activeTab();
      if(canRestore(oldFocus))focus(picked);
    } catch (error) {
      if (token!==version) return;
      body.replaceChildren(); notice(body,error.message,()=>draw()); if(canRestore(oldFocus))focus(focusKey('retry'));
    }
  }
  function openDetail(source, movie, key) {
    catalogScroll=main.scrollTop; returnFocus=key;
    if(unwatch){unwatch();unwatch=null;}
    const view={source,movie,data:null,choices:new Map(),checked:new Set(),failed:new Set(),blocked:new Set(),detailErrors:new Map(),serial:0,trackIndex:0,episodePage:0,manual:'',starting:null};
    detailView=view;
    view.quality=window.DanboSourceChoice(api,()=>detailView===view,()=>view.checked.size===registry.sites.length,()=>refreshQuality(view));
    drawDetail();
  }
  function exitDetail() {
    detailView=null;draw({key:returnFocus,scroll:catalogScroll});
  }
  function editionKey(source,id) {return source+'/'+id;}
  function addEdition(view,source,id,title) {
    const key=editionKey(source,id);
    if(!view.choices.has(key) && !view.blocked.has(key)) {
      const choice={source,id,title};view.choices.set(key,choice);view.quality.add(key,choice);
    }
  }
  function resumeLines(view,lines) {
    const h=view.resume;
    if(!h || view.manual || view.quality.episode!==h.episode)return lines;
    const savedKey=editionKey(h.source,h.movie.id);
    const edition=h.edition || lines.find(l=>l.key===savedKey && l.name===h.track)?.edition;
    if(edition)return lines.filter(l=>l.key===savedKey && l.edition===edition);
    return lines.filter(l=>!l.edition || l.key===savedKey);
  }
  function refreshQuality(view) {
    if(detailView!==view || !view.status)return;
    fillProviders(view);
    if(!view.data || view.loading || view.starting || player.isOpen() || view.manual==='track' || !view.quality.complete())return;
    const ranked=resumeLines(view,view.quality.ranked(view.active));
    const best=ranked.find(l=>!l.failed && !l.unsupported && !view.detailErrors.has(l.key) && (!view.manual || l.key===view.active));
    if(!best)return;
    // Keep the episode under the remote stable while the viewer is navigating.
    if(view.playback.contains(document.activeElement))return;
    if(best.key!==view.active){selectEdition(view,best.key);return;}
    if(best.track!==view.trackIndex) {
      const refocus=view.playAction.contains(document.activeElement)?'play':null;
      view.trackIndex=best.track;view.episodePage=Math.floor(best.episode/episodesPerPage);renderPlayback(view,refocus);
    }
  }
  function fillProviders(view) {
    if(detailView!==view || !view.list?.isConnected)return;
    const counts=new Map(),numbers=new Map(),qualities=new Map();
    for(const line of view.quality.ranked(view.active))if(!qualities.has(line.key))qualities.set(line.key,line);
    for(const c of view.choices.values()) counts.set(c.source,(counts.get(c.source)||0)+1);
    for(const [key,choice] of view.choices) {
      let b=view.nodes.get(key);
      if(!b) {
        b=button('',()=>{view.manual='source';view.starting=null;view.playError='';selectEdition(view,key,true);},'provider-'+key);
        view.nodes.set(key,b);view.list.append(b);
      }
      const number=(numbers.get(choice.source)||0)+1;numbers.set(choice.source,number);
      const edition=counts.get(choice.source)>1 ? ' · 版本 '+number : '';
      const q=qualities.get(key);
      const spec=q && !q.failed && !q.unsupported && q.quality ? ' · '+q.quality.split(' · ')[0] : '';
      b.textContent=label(registry.sites,choice.source)+edition+spec+(view.detailErrors.has(key)?' · 重试':'');
      if(choice.title)b.title=choice.title;
      b.setAttribute('aria-pressed',String(key===view.active));
    }
    for(const [key,b] of view.nodes) if(!view.choices.has(key)) {b.remove();view.nodes.delete(key);}
    const left=registry.sites.length-view.checked.size,failed=view.failed.size;
    const browseOnly=registry.sites.filter(s=>s.searchable===false && !counts.has(s.id)).map(s=>s.name);
    const active=view.quality.ranked(view.active).find(l=>l.key===view.active && l.track===view.trackIndex);
    const mode=view.starting?'正在选择播放线路':view.manual?'手动选择':!view.choices.size?'':!view.quality.complete()?'正在比较画质':
      active?.quality && !active.failed && !active.unsupported ? '画质优先'+(active.adaptive?' · 自适应上限':'')+' · '+active.quality+(active.marked?'（片源标注）':''):'画质优先 · 规格未确认';
    view.status.textContent=[view.playError || mode,view.choices.size ? '已找到 '+counts.size+' 个片源' : left ? '正在匹配片源' : '暂未找到匹配线路',
      left ? '还有 '+left+' 个待查询' : '',failed ? failed+' 个暂未响应' : '',browseOnly.length ? browseOnly.join('、')+'仅支持浏览' : ''].filter(Boolean).join(' · ');
    view.retry.hidden=!failed || left>0;
    view.auto.hidden=!view.manual;
  }
  async function selectEdition(view,key,manual=false) {
    if(detailView!==view || !view.choices.has(key))return;
    if(key===view.active && view.data){refreshQuality(view);return;}
    const oldFocus=document.activeElement,keepPlay=view.playAction.contains(oldFocus);
    const sequence=++view.serial,choice=view.choices.get(key);
    view.active=key;view.detailErrors.delete(key);view.data=null;view.loading=true;view.trackIndex=0;view.episodePage=0;view.playAction.replaceChildren();
    view.playback.hidden=false;view.playback.replaceChildren(el('p','source-status','正在读取'+label(registry.sites,choice.source)+'的线路…'));fillProviders(view);
    try {
      const data=await api('detail',{source:choice.source,id:choice.id});
      if(detailView!==view || view.serial!==sequence)return;
      const playable=data.tracks.filter(t=>t.episodes.length);
      if(!playable.length) {view.blocked.add(key);throw Error('这份节目资料没有播放线路。');}
      view.data={...data,tracks:playable};view.playSource=choice.source;view.loading=false;
      const previous=historyItems().find(r=>r.source===choice.source && String(r.movie.id)===String(data.id) && !r.ended);
      if(view.quality.episode===undefined) {
        view.firstEpisode=view.resume?.episode || playable[0].episodes[0].label;
        view.quality.forEpisode(view.firstEpisode);
      }
      const best=resumeLines(view,view.quality.ranked(key)).find(l=>l.key===key && !l.failed && !l.unsupported);
      view.trackIndex=best?best.track:Math.max(0,previous?playable.findIndex(t=>t.name===previous.track):0);
      const savedEpisode=best?best.episode:previous ? playable[view.trackIndex].episodes.findIndex(e=>e.label===previous.episode) : -1;
      view.episodePage=Math.floor(Math.max(0,savedEpisode)/episodesPerPage);
      renderPlayback(view);
      fillProviders(view);
      if(!manual && (canRestore(view.back) || keepPlay && canRestore(oldFocus))) focus(focusKey('play'));
      refreshQuality(view);
    } catch(e) {
      if(detailView!==view || view.serial!==sequence)return;
      view.loading=false;view.active='';
      if(view.blocked.has(key)){view.choices.delete(key);view.quality.remove(key);}else view.detailErrors.set(key,e.message);
      view.playback.replaceChildren(el('p','notice',label(registry.sites,choice.source)+' · '+e.message));
      const other=[...view.choices.keys()].find(k=>!view.detailErrors.has(k));
      fillProviders(view);if(other && !manual)selectEdition(view,other);
    }
  }
  async function findEditions(view,sites) {
    const m=view.movie,isDiscovery=view.source===discoverySource;
    await window.DanboLibrary.pool(sites,6,async origin=>{
      if(detailView!==view)return;
      try {
        const result=await api('editions',{source:origin.id,subject:isDiscovery?m.id:m.subject || '',title:m.title,year:m.year,
          family:isDiscovery ? '' : m.family || ''});
        if(detailView!==view)return;
        for(const row of result.items) if(row.match && row.playable) addEdition(view,origin.id,row.id,row.title);
        view.failed.delete(origin.id);
      } catch(_){if(detailView===view)view.failed.add(origin.id);}
      if(detailView!==view)return;
      view.checked.add(origin.id);view.quality.notify();
      if(!view.active && !view.loading){const key=[...view.choices.keys()].find(k=>!view.detailErrors.has(k));if(key)selectEdition(view,key);}
    });
  }
  function drawDetail() {
    const view=detailView,m=view.movie,isDiscovery=view.source===discoverySource;
    ++version;updateHeader();clearMain();
    const block=el('div','detail'),info=el('div');block.append(artwork(m,isDiscovery),info);main.append(block);
    view.meta=el('p','meta',[m.rating ? m.rating+' 分' : '',m.year,m.area,m.kind].filter(Boolean).join(' · '));
    view.credits=el('dl','credits');view.synopsis=el('p','synopsis');
    view.synopsisToggle=button('展开简介',()=>{
      const expanded=view.synopsis.classList.toggle('expanded');
      view.synopsisToggle.textContent=expanded?'收起简介':'展开简介';view.synopsisToggle.setAttribute('aria-expanded',String(expanded));
    },'synopsis','synopsis-toggle');view.synopsisToggle.hidden=true;
    info.append(el('h1','',m.title),view.meta,view.credits,view.synopsis,view.synopsisToggle);
    const actions=el('div','actions');view.playAction=el('span');
    view.back=button('返回',exitDetail,'detail-back');
    actions.append(view.playAction,favoriteButton(view.source,m),view.back);info.append(actions);
    const panel=el('section','provider-panel');view.list=el('div','provider-list');view.nodes=new Map();
    view.status=el('p','source-status');view.status.setAttribute('role','status');
    view.retry=button('重试未响应的片源',()=>{
      const failed=registry.sites.filter(s=>view.failed.has(s.id));
      failed.forEach(s=>view.checked.delete(s.id));fillProviders(view);findEditions(view,failed);
    },'retry-providers');view.retry.hidden=true;
    view.auto=button('恢复画质优先',()=>{view.manual='';view.playError='';view.starting=null;focus(view.back);refreshQuality(view);},'auto-quality');view.auto.hidden=true;
    panel.append(el('h2','','播放片源'),view.status,view.list,view.retry,view.auto);info.append(panel);
    view.playback=el('section','playback-section');main.append(view.playback);
    const resume=historyItems().find(r=>!r.ended && r.position>5 && (!r.duration || r.position+10<r.duration) && registry.sites.some(s=>s.id===r.source) && sameSaved(view.source,m,r));
    view.resume=resume;
    if(resume)addEdition(view,resume.source,resume.movie.id,m.title);
    if(!isDiscovery) {
      const refs=m.refs || [{source:view.source,id:m.id}];
      for(const r of refs) if(r.playable!==false) addEdition(view,r.source,r.id,m.title);
    }
    fillProviders(view);focus(view.back);
    if(view.choices.size)selectEdition(view,view.choices.keys().next().value);
    const preferred=new Set([view.source,site,...registry.sites.filter(s=>s.id.startsWith('git_')).map(s=>s.id)]);
    for(const origin of registry.sites) if(origin.searchable===false)view.checked.add(origin.id);
    fillProviders(view);
    const order=registry.sites.filter(s=>s.searchable!==false).sort((a,b)=>Number(preferred.has(b.id))-Number(preferred.has(a.id)));
    findEditions(view,order);
  }
  async function startPlayback(view,group,ep,start,key) {
    if(detailView!==view || view.starting || !view.data)return;
    const movie=view.data,source=view.playSource,sourceKey=view.active,track=movie.tracks[group],entry=track.episodes[ep];
    const ticket={};view.starting=ticket;view.playError='';
    const lines=view.quality.ranked(sourceKey);
    if(!lines.some(l=>l.key===sourceKey && l.track===group && l.episode===ep) && view.quality.episode!==entry.label)
      view.quality.forEpisode(entry.label);
    fillProviders(view);
    await view.quality.wait(view.manual==='track'?500:5500);
    if(detailView!==view || ticket!==view.starting || view.active!==sourceKey)return;
    let ranked=view.quality.ranked(sourceKey);
    if(start>0)ranked=resumeLines(view,ranked);
    if(view.manual)ranked=ranked.filter(l=>l.key===sourceKey);
    const raw={source,id:movie.id,key:sourceKey,track:group,episode:ep,label:entry.label,name:track.name,
      edition:entry.edition || '',url:entry.url,quality:''};
    const specified=ranked.find(l=>l.key===sourceKey && l.track===group && l.episode===ep);
    const first=view.manual==='track' ? specified || raw :
      ranked.find(l=>!l.failed && !l.unsupported) || ranked.find(l=>!l.unsupported) || (specified?.unsupported && !view.manual ? null : raw);
    if(!first) {
      view.starting=null;view.playError='当前找到的线路均超出电视支持的规格';fillProviders(view);return;
    }
    const options=[],seen=new Set();
    function add(line,url) {
      if(url && !seen.has(url)){seen.add(url);options.push({...line,url});}
    }
    add(first,first.url);
    if(view.manual==='track')add(first,first.master);
    const compatible=l=>!l.edition && !first.edition || l.key===first.key && l.edition===first.edition;
    for(const l of ranked)if(!l.unsupported && !l.failed && compatible(l))add(l,l.url);
    for(const l of [first,...ranked])if(!l.unsupported && compatible(l))add(l,l.master);
    if(compatible(raw) && !specified?.unsupported)add(raw,raw.url);
    // A slow metadata server must not remove existing same-edition fallback tracks.
    if(first.key===sourceKey)for(const [i,t] of movie.tracks.entries()) {
      const e=t.episodes.find(e=>e.label===entry.label && (e.edition || '')===first.edition);
      if(e && !ranked.some(l=>l.key===sourceKey && l.track===i && l.unsupported))add({...raw,track:i,name:t.name},e.url);
    }
    view.starting=null;
    player.open({title:movie.title+' · '+first.label,source:label(registry.sites,first.source),
      sources:options.map(l=>label(registry.sites,l.source)),lines:options.map(l=>l.name),
      qualities:options.map(l=>l.quality && !l.failed ? (l.adaptive?'自适应上限 ':'')+l.quality:''),urls:options.map(l=>l.url),start,
      onProgress:(pos,duration,ended,index)=>{
        const l=options[index],m=l.key===sourceKey ? movie : {...movie,id:l.id,title:view.movie.title,
          picture:view.movie.picture || movie.picture,subject:(view.source===discoverySource?view.movie.id:view.movie.subject) || movie.subject};
        record(l.source,m,l.label,l.name,pos,duration,ended,l.edition);
      },
      onClose:()=>{
        if(detailView!==view)return;
        view.resume=historyItems().find(r=>!r.ended && r.position>5 && (!r.duration || r.position+10<r.duration) && sameSaved(view.source,view.movie,r));
        renderPlayback(view,key);refreshQuality(view);
      }});
    fillProviders(view);
  }
  function renderPlayback(view,refocus) {
    if(detailView!==view || !view.data)return;
    const m=view.data,origin=view.playSource;
    view.playback.replaceChildren();view.playAction.replaceChildren();
    view.meta.textContent=[view.movie.rating ? view.movie.rating+' 分' : '',m.year,m.area,m.kind,label(registry.sites,origin)].filter(Boolean).join(' · ');
    view.credits.replaceChildren();
    for(const [label,text] of [['导演',m.director],['主演',m.actors]])if(text)view.credits.append(el('dt','',label),el('dd','',text));
    view.credits.hidden=!view.credits.childElementCount;
    if(view.synopsis.textContent!==(m.synopsis || '')) {
      view.synopsis.textContent=m.synopsis || '';view.synopsis.classList.remove('expanded');
      view.synopsisToggle.textContent='展开简介';view.synopsisToggle.setAttribute('aria-expanded','false');
      view.synopsisToggle.hidden=view.synopsis.scrollHeight<=view.synopsis.clientHeight+1;
    }
    const previous=view.resume || historyItems().find(r=>String(r.movie.id)===String(m.id) && r.source===origin && !r.ended);
    const current=m.tracks[view.trackIndex];
    const line=previous && view.quality.episode===previous.episode ? view.quality.ranked(view.active).find(l=>l.key===view.active && l.track===view.trackIndex) : null;
    const sameEdition=(e)=>!e.edition && !previous?.edition || previous?.source===origin && String(previous.movie.id)===String(m.id) &&
      (previous.edition ? previous.edition===e.edition : !e.edition || m.tracks.find(t=>t.name===previous.track)?.episodes.some(old=>old.edition===e.edition));
    const savedEpisode=previous ? (line && sameEdition(current.episodes[line.episode])?line.episode:current.episodes.findIndex(e=>e.label===previous.episode && sameEdition(e))) : -1;
    const resume=savedEpisode>=0 && previous.position>5 && (!previous.duration || previous.position+10<previous.duration);
    const firstLine=view.quality.episode===view.firstEpisode && view.quality.ranked(view.active).find(l=>l.key===view.active && l.track===view.trackIndex);
    view.playAction.append(button(resume?'继续播放':'播放',()=>startPlayback(view,view.trackIndex,resume?savedEpisode:firstLine?.episode || 0,resume?previous.position:0,'play'),'play','primary'));
    const manyTracks=m.tracks.length>1,entries=m.tracks[view.trackIndex].episodes,manyEpisodes=entries.length>1;
    view.playback.hidden=!manyTracks && !manyEpisodes;
    if(manyTracks || manyEpisodes)view.playback.append(el('h2','',manyTracks && manyEpisodes?'线路与选集':manyTracks?'播放线路':'选集'));
    if(manyTracks) {
      const lines=el('div','track-list');view.playback.append(lines);
      m.tracks.forEach((t,i)=>{
        const b=button(t.name,()=>{view.manual='track';view.starting=null;view.playError='';view.trackIndex=i;view.episodePage=0;renderPlayback(view,'track-'+i);fillProviders(view);},'track-'+i);
        b.setAttribute('aria-pressed',String(i===view.trackIndex));lines.append(b);
      });
    }
    if(manyEpisodes) {
      const pageCount=Math.ceil(entries.length/episodesPerPage);
      view.episodePage=Math.min(view.episodePage,pageCount-1);
      const start=view.episodePage*episodesPerPage,end=Math.min(start+episodesPerPage,entries.length);
      if(pageCount>1) {
        const pager=el('div','episode-pager');
        const prev=button('上一组',()=>{view.episodePage--;renderPlayback(view,'episode-'+(start-episodesPerPage));},'episode-prev');
        const next=button('下一组',()=>{view.episodePage++;renderPlayback(view,'episode-'+end);},'episode-next');
        prev.disabled=!start;next.disabled=end===entries.length;
        pager.append(el('span','',(start+1)+'–'+end+' / '+entries.length+' 集'),prev,next);view.playback.append(pager);
      }
      const episodes=el('div','episode-list');view.playback.append(episodes);
      entries.slice(start,end).forEach((e,offset)=>{
        const i=start+offset;episodes.append(button(e.label,()=>startPlayback(view,view.trackIndex,i,0,'episode-'+i),'episode-'+i));
      });
    }
    if(refocus)focus(focusKey(refocus));
  }
  function goBack() {
    if (player.isOpen()) { player.close(); return; }
    if (!$('filter-sheet').hidden) { closeFacets(); return; }
    if (!picker.hidden) { closePicker(); return; }
    if (detailView) { exitDetail(); return; }
    if (tab!=='library') {switchTab('library');return;}
    window.close();
  }
  function navigate(direction) {
    const scope=player.isOpen() ? $('player-controls') : !$('filter-sheet').hidden ? $('filter-sheet') : !picker.hidden ? picker : $('shell');
    const items=[...scope.querySelectorAll('button:not(:disabled),input:not(:disabled)')].filter(n=>n.getClientRects().length);
    const current=document.activeElement;
    if (!items.includes(current)) { focus(items[0]); return; }
    const a=current.getBoundingClientRect();
    const horizontal=direction==='left' || direction==='right';
    const sign=direction==='left' || direction==='up' ? -1 : 1;
    const ax=(a.left+a.right)/2, ay=(a.top+a.bottom)/2;
    let best=null, score=Infinity;
    items.forEach(n=>{
      if(n===current) return;
      const b=n.getBoundingClientRect(), bx=(b.left+b.right)/2, by=(b.top+b.bottom)/2;
      const forward=(horizontal ? bx-ax : by-ay)*sign;
      const cross=Math.abs(horizontal ? by-ay : bx-ax);
      if(forward<2) return;
      const overlap=horizontal ? Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top) : Math.min(a.right,b.right)-Math.max(a.left,b.left);
      if (horizontal && overlap<1) return;
      if (!horizontal && (sign<0 ? b.bottom>a.top+3 : b.top<a.bottom-3)) return;
      const cost=forward+cross*1.8+(overlap<=0 ? innerWidth*2 : 0);
      if(cost<score) {best=n;score=cost;}
    });
    focus(best);
  }
  document.addEventListener('keydown',e=>{
    if(e.isComposing || e.keyCode===229) return;
    const input=e.target instanceof HTMLInputElement;
    const code=e.keyCode || e.which;
    if(code===461 || e.key==='Escape' || (e.key==='Backspace' && !input)) {
      e.preventDefault(); goBack(); return;
    }
    if(player.isOpen()) {
      if ([415,19,250,413,412,417].includes(code)) {
        e.preventDefault();
        if(code===413) player.close();
        else if(code===412 || code===417) player.seek(code===412?-30:30);
        else if(code===250 || (code===415 && $('video').paused) || (code===19 && !$('video').paused)) player.togglePlay();
        return;
      }
      if(player.controlsHidden() && (e.key==='Enter' || /^Arrow/.test(e.key) || (code>=37 && code<=40))) {
        e.preventDefault(); player.show(); focus($('play-toggle')); return;
      }
      player.show();
    }
    if ((code===13 || e.key==='Enter') && e.target instanceof HTMLButtonElement) {
      e.preventDefault();
      if (!e.repeat && !e.target.disabled) e.target.click();
      return;
    }
    const directions={37:'left',38:'up',39:'right',40:'down'};
    const direction=directions[code] || ({ArrowLeft:'left',ArrowUp:'up',ArrowRight:'right',ArrowDown:'down'})[e.key];
    if(direction && !(input && (direction==='left' || direction==='right'))) {
      e.preventDefault(); navigate(direction);
    }
  });
  async function boot() {
    const token=++version;clearMain();updateHeader();
    heading(document.querySelector('.brand').textContent.trim()); notice(main,'正在读取栏目…');
    try {
      const [config,discovery]=await Promise.all([api('sources'),api('discoveryConfig')]);
      if(token!==version) return;
      registry=config;sections=discovery.sections;populateSections();
      const savedSite=readSaved('source',''), savedLive=readSaved('live','');
      site=registry.sites.some(s=>s.id===savedSite) ? savedSite : registry.defaultSource;
      liveSite=registry.live.some(s=>s.id===savedLive) ? savedLive : registry.live[0].id;
      await draw();
    } catch(error) {
      if(token!==version) return;
      main.replaceChildren(); heading('片库'); notice(main,error.message,boot); focus(focusKey('retry'));
    }
  }
  boot();
})();
