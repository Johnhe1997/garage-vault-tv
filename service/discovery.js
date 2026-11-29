'use strict';

const {URL} = require('url');
const fields = require('./discovery-filters.json');
const {cached,readDocument,positive,cleanText} = require('./catalog-net');
const {archiveUrl,subject,parseArchive} = require('./discovery-data');
const seed = require('./discovery-seed.json');
const PAGE = 20;
const titles = {hot_gaia:'热门电影',tv_hot:'热播剧集',show_hot:'热播综艺',movie:'电影筛选',tv:'电视筛选',
    rank_list_movie:'电影榜单',rank_list_tv:'电视榜单'};

function discoveryConfig() {
    return {sections:Object.entries(titles).map(([id,name])=>({id,name,fields:fields[id]}))};
}
function tvDate(offset) {
    const d=new Date(Date.now()+8*3600000-offset*86400000);
    return d.toISOString().slice(0,10);
}
// All archived lists preserve the publisher's order and display the date the list was sampled.
async function deck(key) {
    return cached('deck:'+tvDate(0)+':'+key,20*60000,async()=>{
        const local=seed.decks[key];
        for (let n=0;n<3;n++) {
            const date=tvDate(n);
            if (local && date<=local.asOf) break;
            try {
                const file=await readDocument(archiveUrl(key,date.replace(/-/g,'')),true);
                return parseArchive(JSON.parse(file.body));
            } catch (err) {
                if (!/HTTP 404\b/.test(err.message)) break;
            }
        }
        if (!local) throw Error('这份榜单暂时无法读取。');
        return {items:local.ids.map(id=>({...seed.subjects[id],...local.variants[id]})),asOf:local.asOf};
    });
}
function slice(list, page, ranked) {
    const pages=Math.max(1,Math.ceil(list.items.length/PAGE));
    const current=Math.min(page,pages), start=(current-1)*PAGE;
    return {items:list.items.slice(start,start+PAGE).map((row,i)=>ranked ? {...row,rank:start+i+1} : row),
        page:current,pages,asOf:list.asOf};
}
function selections(section, supplied) {
    const result={};
    for (const field of fields[section]) {
        const allowed=field.value.find(v => v.v===(supplied || {})[field.key]);
        result[field.key]=(allowed || field.value[0]).v;
    }
    return result;
}
function yearRange(text) {
    if (!text) return '';
    if (/^\d{4}$/.test(text)) return text+','+text;
    if (text==='更早') return '1880,1959';
    const raw=Number(text.replace('年代',''));
    if (!raw) return '';
    const first=raw<100 ? 1900+raw : raw;
    return first+','+(first+9);
}

async function publicList(path, params, field) {
    const url=new URL(path,'https://movie.douban.com');
    for (const [key,value] of Object.entries(params)) if (value!=='') url.searchParams.set(key,String(value));
    const result=await readDocument(url.href,true);
    let parsed;
    try {parsed=JSON.parse(result.body);} catch (_) {throw Error('豆瓣公开片库暂时不可用。');}
    if (!Array.isArray(parsed[field])) throw Error('豆瓣公开片库没有返回节目。');
    return {items:parsed[field].map(subject).filter(Boolean),hasMore:parsed[field].length>=PAGE};
}
function criteria(section, values, page) {
    const isMovie=section==='movie';
    const kind=isMovie ? '电影' : values['类型'] || (values['综艺形式']?'综艺':values['电视剧形式']?'电视剧':'电视');
    const tags=[kind], area=values['地区'];
    const genre=isMovie ? values['类型'] : kind==='综艺' ? values['综艺形式'] : values['电视剧形式'];
    if (!isMovie && kind==='综艺' && values['综艺形式']) tags.push(values['综艺形式']);
    if (['华语','欧美'].includes(area)) tags.push(area);
    if (values['平台']) tags.push(values['平台']);
    return {sort:values.sort,range:'0,10',tags:tags.join(','),genres:genre,
        countries:area && !['华语','欧美','国外'].includes(area) ? area : '',year_range:yearRange(values['年代']),start:(page-1)*PAGE};
}
// Some public search tags mix scripted series and variety shows. Check the
// published subject facts before including those titles, in source sort order.
const varietyIds=new Set(['show_hot','show_domestic','show_foreign','show_chinese_best_weekly','show_global_best_weekly'].flatMap(k=>seed.decks[k].ids));
async function subjectFacts(movie,v) {
    const local=seed.subjects[movie.id] || {};
    const facts={area:movie.area || local.area || '',kind:movie.kind || local.kind || '',year:movie.year || local.year || ''};
    if((v['地区']!=='国外' || facts.area) && (v['类型']!=='综艺' || facts.kind || varietyIds.has(movie.id)))return facts;
    const remote=await cached('facts:'+movie.id,86400000,async()=>{
        const doc=await readDocument('https://movie.douban.com/j/subject_abstract?subject_id='+movie.id,true);
        const r=JSON.parse(doc.body).subject;
        if(!r || String(r.id)!==movie.id)throw Error('暂时无法核对节目资料。');
        return {area:cleanText(r.region,80),kind:cleanText([].concat(r.types || []).join(' '),80),year:cleanText(r.release_year,12)};
    });
    for(const key of Object.keys(facts))if(!facts[key])facts[key]=remote[key];
    return facts;
}
function verifyTvPage(v,page) {
    return cached(JSON.stringify(['tv-facts',v,page]),10*60000,async()=>{
        const movies=new Map(),items=[];
        const deadline=Date.now()+30000;
        let hasMore=true,partial=false;
        for(let i=0;i<2 && hasMore;i++) {
            try {
                const batch=await publicList('/j/new_search_subjects',criteria('tv',v,(page-1)*2+i+1),'data');
                hasMore=batch.hasMore;
                for(const m of batch.items)if(!movies.has(m.id))movies.set(m.id,m);
            } catch(e) {if(!movies.size)throw e;partial=true;break;}
        }
        const all=[...movies.values()],checked=new Array(all.length);
        let next=0;
        async function worker(){
            while(next<all.length && Date.now()<deadline) {
                const i=next++;
                try {checked[i]=await subjectFacts(all[i],v);}catch(_){partial=true;}
            }
        }
        await Promise.all(Array.from({length:Math.min(4,all.length)},worker));
        if(next<all.length)partial=true;
        for(let i=0;i<all.length;i++) {
            const m=all[i],f=checked[i];if(!f)continue;
            if(v['地区']==='国外' && (!f.area || /中国|中國|香港|台湾|台灣|澳[门門]/.test(f.area)))continue;
            if(v['类型']==='综艺' && !varietyIds.has(m.id) && !/综艺|真人秀|脱口秀|音乐|歌舞|晚会|舞台艺术|演唱会/.test(f.kind))continue;
            items.push({...m,...f});
        }
        return {items,page,hasMore,partial};
    },data=>!data.partial);
}
async function discover(p) {
    const section=p.section;
    if (!Object.prototype.hasOwnProperty.call(titles,section)) throw Error('找不到这个栏目。');
    const v=selections(section,p.values), page=positive(p.page,1,1000);
    if (section==='tv' && (v['地区']==='国外' || v['类型']==='综艺')) return verifyTvPage(v,page);
    if (section==='movie' || section==='tv' || (section==='hot_gaia' && v.sort!=='recommend')) {
        return cached(JSON.stringify(['discovery',section,v,page]),5*60000,async()=>{
            const batch=section==='hot_gaia'
                ? await publicList('/j/search_subjects',{type:'movie',tag:v.area==='全部'?'热门':v.area,sort:v.sort,
                    page_limit:PAGE,page_start:(page-1)*PAGE},'subjects')
                : await publicList('/j/new_search_subjects',criteria(section,v,page),'data');
            return {...batch,page};
        });
    }
    const ranked=section.startsWith('rank_list');
    const key=ranked ? v['榜单'] : section==='hot_gaia' ? 'hot-'+v.area : v.type;
    return slice(await deck(key),page,ranked);
}
let artworkCooldown=0;
async function backdrop(p) {
    const id=String(p.subject || '');
    if(!/^[1-9]\d{0,13}$/.test(id) || Date.now()<artworkCooldown)return {url:''};
    return cached('backdrop:'+id,86400000,async()=>{
        const query='SELECT DISTINCT ?imdb WHERE { ?work wdt:P4529 "'+id+'"; wdt:P345 ?imdb. } LIMIT 2';
        const url=new URL('https://query.wikidata.org/sparql');
        url.searchParams.set('query',query);url.searchParams.set('format','json');
        try {
            const doc=await readDocument(url.href,true,0,Date.now()+4500);
            const rows=JSON.parse(doc.body).results.bindings;
            const imdb=rows.length===1 && rows[0].imdb?.value;
            return {url:imdb && /^tt\d{7,10}$/.test(imdb) ? 'https://images.metahub.space/background/medium/'+imdb+'/img' : ''};
        } catch(error) {
            if(/HTTP 429\b/.test(error.message))artworkCooldown=Date.now()+60000;
            return {url:''};
        }
    },result=>!!result.url);
}
module.exports={discoveryConfig,discover,backdrop};
