'use strict';
window.GarageVaultLibrary = (() => {
  const pageSize=25;
  const currentYear=new Date().getFullYear();
  const years=Array.from({length:currentYear-2019},(_,i)=>String(currentYear-i));
  function field(key,name,choices) {
    return {key,name,value:['',...choices].map(v=>({v,n:v || '全部'}))};
  }
  const section={id:'library',name:'全部片库',fields:[
    field('kind','分类',['电影','剧集','动漫','综艺','纪录片','短剧','体育']),
    field('genre','题材',['动作','喜剧','爱情','科幻','悬疑','剧情','犯罪','惊悚','恐怖','冒险','奇幻','家庭','历史','战争','古装','武侠','动画']),
    field('area','地区',['中国大陆','中国香港','中国台湾','美国','日本','韩国','英国','法国','泰国','印度']),
    field('year','年份',[...years,'2010年代','2000年代','1990年代','1980年代','更早'])
  ]};

  async function pool(list,limit,work) {
    let index=0;
    async function run() {
      while(index<list.length) {
        const item=list[index++];
        await work(item);
      }
    }
    await Promise.all(Array.from({length:Math.min(list.length,limit)},run));
  }

  function normalized(title) {
    return String(title || '').normalize('NFKC').toLowerCase().replace(/[\s·•.。:：、，,！!？?'“”‘’《》()（）\-—]/g,'');
  }
  // Keep season identity in sync with the independently packaged service/catalog.js.
  function seasonNumber(title) {
    const text=String(title || '').normalize('NFKC');
    const chinese=text.match(/第\s*([零〇一二两兩三四五六七八九十百\d]+)\s*[季部]/);
    const english=text.match(/\b(?:season|s)\s*(\d{1,3})(?![a-z\d])/i) ||
        text.match(/[a-z\d](?:Season|SEASON|S)(\d{1,3})(?![A-Za-z\d])/);
    const label=chinese?.[1] || english?.[1];
    if(!label)return null;
    if(/^\d+$/.test(label))return Number(label);
    const digits='零一二三四五六七八九';
    let total=0,unit=0;
    for(const c of label.replace(/[〇两兩]/g,c=>c==='〇'?'零':'二')) {
      if(c==='十' || c==='百') {
        total+=(unit || 1)*(c==='十'?10:100);
        unit=0;
      } else {
        unit=digits.indexOf(c);
        if(unit<0)return null;
      }
    }
    return total+unit;
  }
  function sameWork(source,a,otherSource,b) {
    if(source===otherSource && a.id && String(a.id)===String(b.id))return true;
    if(a.family && b.family && a.family!==b.family)return false;
    const left=normalized(a.title),right=normalized(b.title);
    const cut=t=>(t.match(/解说|预告|花絮|剪辑/) || [''])[0];
    if(cut(a.title+' '+(a.kind || ''))!==cut(b.title+' '+(b.kind || '')))return false;
    const subject=source==='douban'?a.id:a.subject, other=otherSource==='douban'?b.id:b.subject;
    if(subject && other && String(subject)!==String(other))return false;
    const yearA=String(a.year || '').slice(0,4),yearB=String(b.year || '').slice(0,4);
    if(yearA && yearB && yearA!==yearB)return false;
    const seasonA=seasonNumber(a.title),seasonB=seasonNumber(b.title);
    if(seasonA!==null && seasonB!==null && seasonA!==seasonB)return false;
    if(subject && other)return true;
    if((a.refs || []).some(r=>r.source===otherSource && String(r.id)===String(b.id)))return true;
    return !!left && left===right && /^\d{4}$/.test(yearA) && yearA===yearB &&
      !!(a.family && a.family===b.family || a.kind && a.kind===b.kind);
  }
  // Episode aliases must agree with the names accepted by the quality comparison.
  function episodeKey(value) {
    const s=String(value || '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,'');
    const e=s.match(/^(?:第0*(\d+)[集话話期]|(?:ep(?:isode)?|e)0*(\d+)|0*(\d+))$/);
    if(e)return 'episode:'+Number(e[1] || e[2] || e[3]);
    if(/^(正片|全片|播放|电影|電影|fullmovie|(?:hd|bd|dvd|sd|蓝光|高清|超清|标清|4k|[0-9]{3,4}p)(?:国英双语|中英双字|中字|国语|高清|标清|超清|原声|完整版|高清版)*|正片(?:中字|高清|国语))$/.test(s))return 'feature';
    return s;
  }
  function library(sites,query,filters,api) {
    const origins=sites.map(site=>({site,cursor:null,done:!!query && site.searchable===false,error:false,total:null}));
    const titles=[], bySubject=new Map(), byName=new Map(), byNative=new Map();
    const listeners=new Set();
    let pending=null, stopped=false, requestedPage=0, forced=false;
    function append(m,origin) {
      if(!m || !m.id || !m.title)return;
      const native=origin.site.id+'/'+m.id;
      if (byNative.has(native)) return;
      const year=(String(m.year || '').match(/^(?:18|19|20)\d{2}(?!\d)/) || [''])[0];
      const name=year && m.family ? [normalized(m.title),year,m.family].join('|') : '';
      const byTitle=name ? byName.get(name) || [] : [];
      const withId=m.subject ? bySubject.get(m.subject) || [] : [];
      let found=withId.find(x=>sameWork(origin.site.id,m,x.source,x));
      if(!found) {
        const compatible=byTitle.filter(x=>sameWork(origin.site.id,m,x.source,x));
        if(compatible.length===1)found=compatible[0];
      }
      if (!found) {
        found={...m,source:origin.site.id,refs:[],pictures:[]};titles.push(found);
        if(name) {byTitle.push(found);byName.set(name,byTitle);}
      } 
      if (m.subject) {
        if (!found.subject) found.subject=m.subject;
        if(!withId.includes(found))withId.push(found);
        bySubject.set(m.subject,withId);
      }
      if(m.picture && !found.picture)found.picture=m.picture;
      if(m.picture && m.picture!==found.picture && found.pictures.length<4 && !found.pictures.includes(m.picture))found.pictures.push(m.picture);
      found.refs.push({source:origin.site.id,id:m.id,playable:m.playable});
      byNative.set(native,found);
    }
    function emit() {for(const cb of listeners) cb();}
    function more() {return origins.some(o=>!o.done && !o.error);}
    async function batch() {
      const ready=origins.filter(o=>!o.done && !o.error), rows=new Map();
      await pool(ready,6,async origin=>{
        if(stopped)return;
        try {
          const data=await api('sourcePage',{source:origin.site.id,query,filters,cursor:origin.cursor});
          if(stopped)return;
          if(!data || !Array.isArray(data.items))throw Error('片源未返回列表');
          origin.cursor=data.next;origin.done=!data.next;
          if(data.total!==null) origin.total=data.total;
          const items=data.items;
          // Show early results without reordering a card under the remote's focus.
          if(items.length) append(items[0],origin);
          rows.set(origin,items);
        } catch (_) {origin.error=true;}
        emit();
      });
      if(stopped)return;
      const max=Math.max(0,...Array.from(rows.values(),v=>v.length));
      for(let i=1;i<max;i++) for(const o of ready) {
        const r=rows.get(o);if(r && r[i]) append(r[i],o);
      }
      emit();
    }
    return {
      origins,
      watch(cb) {listeners.add(cb);return ()=>listeners.delete(cb);},
      stop(){stopped=true;listeners.clear();},
      retry() {origins.forEach(o=>{o.error=false;});},
      // Every title up to the end of this page, for a wall that grows as the viewer scrolls.
      upTo(page) {return titles.slice(0,page*pageSize);},
      state(page) {
        const start=(page-1)*pageSize;
        return {items:titles.slice(start,start+pageSize),lastPage:Math.max(1,Math.ceil(titles.length/pageSize)),more:more(),next:titles.length>start+pageSize,
          busy:!!pending,failed:origins.filter(o=>o.error), known:origins.filter(o=>o.total!==null).length};
      },
      fill(page,force=false) {
        if(stopped || !more() || !force && titles.length>=page*pageSize)return Promise.resolve();
        requestedPage=Math.max(requestedPage,page);forced=forced || force;
        if(pending)return pending;
        pending=Promise.resolve().then(async()=>{
          while(requestedPage && !stopped) {
            const target=requestedPage*pageSize, mustFetch=forced;
            requestedPage=0;forced=false;
            if(!mustFetch && titles.length>=target)continue;
            for(let i=0;i<3 && more() && !stopped;i++) {
              await batch();
              if(titles.length>=target)break;
            }
          }
        }).finally(()=>{pending=null;emit();});
        emit();return pending;
      }
    };
  }
  return {section,library,pool,pageSize,sameWork,episodeKey};
})();
