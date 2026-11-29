'use strict';

const {URL}=require('url');
const {cached,readDocument,cleanText,positive}=require('./catalog-net');

// Chinese release titles and original titles, used when the Archive only has an English title.
const classics=[
    ['福尔摩斯二世','Sherlock Jr',1924],['将军号','The General',1926],['淘金记','The Gold Rush',1925],
    ['歌剧魅影','The Phantom of the Opera',1925],['海底两万里','20,000 Leagues Under the Sea',1916],
    ['失落的世界','The Lost World',1925],['卡里加利博士的小屋','The Cabinet of Dr. Caligari',1920],
    ['大都会','Metropolis',1927],['安全至下','Safety Last',1923],['战舰波将金号','Battleship Potemkin',1925],
    ['日出','Sunrise',1927],['小孩','The Kid',1921],['一条安达鲁狗','Un Chien Andalou',1929],
    ['诺斯费拉图','Nosferatu',1922],['月球旅行记','A Trip to the Moon',1902],['船长二世','Steamboat Bill Jr',1928]
];
const genres={动作:'action',喜剧:'comedy',爱情:'romance',科幻:'science fiction',悬疑:'mystery',剧情:'drama',
    犯罪:'crime',惊悚:'thriller',恐怖:'horror',冒险:'adventure',奇幻:'fantasy',家庭:'family',
    历史:'history',战争:'war',动画:'animation',古装:'costume',武侠:'wuxia'};
const areas={'中国大陆':'China','中国香港':'Hong Kong','中国台湾':'Taiwan','美国':'United States',
    '日本':'Japan','韩国':'Korea','英国':'United Kingdom','法国':'France','泰国':'Thailand','印度':'India'};
function plain(value) {return cleanText(Array.isArray(value)?value.join(' / '):value,300);}
function normal(value) {return plain(value).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');}
function quote(value) {return '"'+value.replace(/[^\p{L}\p{N} .,'’-]/gu,' ').trim()+'"';}
function valid(id) {return /^[\w][\w.-]{0,99}$/.test(id);}
function quoteId(id) {return '"'+id+'"';}
function sourceQuery(site) {
    return 'collection:'+site.collection+' AND mediatype:movies AND format:"MPEG4" AND NOT access-restricted-item:true'+
        (site.years ? ' AND year:['+site.years.join(' TO ')+']' : '')+
        (site.films ? ' AND identifier:('+Object.keys(site.films).map(quoteId).join(' OR ')+')' : '');
}
function original(title) {
    const key=normal(title);
    return classics.find(([cn,en])=>normal(cn)===key || normal(en)===key);
}
function card(site,row) {
    const id=plain(row.identifier), raw=plain(row.title), year=plain(row.year || row.date).slice(0,4);
    if (!valid(id) || !raw || site.films && !Object.prototype.hasOwnProperty.call(site.films,id)) return null;
    const withoutQuotes=raw.trim().replace(/^["'“‘《]+/,''),titleKey=normal(withoutQuotes), alias=classics.find(([,en,y])=>(year===String(y) || en==='The General' && year==='1927') &&
        (titleKey===normal(en) || titleKey.startsWith(normal(en)) && /[\s.(:（"'”-]/.test(withoutQuotes.slice(en.length,en.length+1))));
    const family=site.collection==='prelinger' ? '纪录片' : '电影';
    return {id,title:site.films ? site.films[id] : alias?alias[0]:raw,originalTitle:raw,year,kind:family,family,genre:plain(row.subject),
        area:site.films ? '中国大陆' : plain(row.coverage),remark:'',subject:'',picture:'https://archive.org/services/img/'+encodeURIComponent(id),playable:true};
}
async function rows(site,query,page) {
    const key=JSON.stringify(['archive-search',site.id,query,page]);
    return cached(key,240000,async()=>{
        const u=new URL('https://archive.org/advancedsearch.php');
        u.searchParams.set('q',query);u.searchParams.set('output','json');u.searchParams.set('rows','24');u.searchParams.set('page',String(page));
        for(const name of ['identifier','title','year','subject','coverage']) u.searchParams.append('fl[]',name);
        for(const sort of ['downloads desc','identifier asc']) u.searchParams.append('sort[]',sort);
        const result=JSON.parse((await readDocument(u.href,true)).body).response;
        if(!result || !Array.isArray(result.docs)) throw Error('档案馆暂未返回影片目录。');
        return {items:result.docs.map(d=>card(site,d)).filter(Boolean),total:Number(result.numFound)||0};
    });
}
function withTitle(site,query,title) {
    const found=original(title),word=found?found[1]:title;
    const ids=Object.entries(site.films || {}).filter(([,name])=>name.includes(title)).map(([id])=>quoteId(id));
    return query+' AND (title:'+quote(word)+(ids.length ? ' OR identifier:('+ids.join(' OR ')+')' : '')+')';
}
async function page(site,p) {
    const f=p.filters || {},n=positive(p.cursor && p.cursor.page,1),matches=site.collection==='prelinger' ? '纪录片' : '电影';
    if(f.kind && f.kind!==matches) return {items:[],next:null,total:null};
    let query=sourceQuery(site);
    if(p.query) query=withTitle(site,query,cleanText(p.query,80));
    if(f.genre && genres[f.genre]) query+=' AND subject:'+quote(genres[f.genre]);
    if(site.films && f.area && f.area!=='中国大陆') return {items:[],next:null,total:null};
    if(!site.films && f.area && areas[f.area]) query+=' AND coverage:'+quote(areas[f.area]);
    if(f.year) {
        if(f.year==='更早') query+=' AND year:[* TO 1979]';
        else if(/^\d{4}年代$/.test(f.year)) query+=' AND year:['+f.year.slice(0,4)+' TO '+(Number(f.year.slice(0,4))+9)+']';
        else if(/^\d{4}$/.test(f.year)) query+=' AND year:'+f.year;
    }
    const data=await rows(site,query,n);
    return {items:data.items,next:n*24<data.total?{page:n+1}:null,total:!p.query && !Object.values(f).some(Boolean) ? data.total : null};
}
async function detail(site,p) {
    const id=String(p.id || '');
    if(!valid(id) || site.films && !Object.prototype.hasOwnProperty.call(site.films,id)) throw Error('档案编号无效。');
    return cached('archive-detail:'+site.id+':'+id,300000,async()=>{
        const doc=JSON.parse((await readDocument('https://archive.org/metadata/'+encodeURIComponent(id),true)).body);
        const m=doc.metadata || {}, collections=[].concat(m.collection || []);
        if(!collections.includes(site.collection) || String(m['access-restricted-item']).toLowerCase()==='true') throw Error('这份影像未开放播放。');
        const movie=card(site,{...m,identifier:id});
        if (!movie) throw Error('未找到节目。');
        const files=(doc.files || []).filter(f=>f && typeof f.name==='string' && String(f.private || '').toLowerCase()!=='true' && /\.mp4$/i.test(f.name) &&
            !/(?:trailer|sample|preview|thumb)/i.test(f.name));
        files.sort((a,b)=>Number(b.height || 0)-Number(a.height || 0) ||
            Number(a.source==='original')-Number(b.source==='original') || Number(b.size || 0)-Number(a.size || 0));
        return {...movie,director:plain(m.creator),actors:'',synopsis:cleanText([movie.originalTitle,m.description].filter(Boolean).join('　'),1000),
            tracks:files.map((f,i)=>({name:['MP4',f.height ? f.height+'p' : '版本 '+(i+1),f.source==='original'?'原始文件':''].filter(Boolean).join(' · '),
                spec:{width:Number(f.width)||0,height:Number(f.height)||0,fps:Number(f.fps)||0,
                    bitrate:Number(f.length)>0?Math.round(Number(f.size)*8/Number(f.length))||0:0},
                episodes:[{label:'正片',direct:true,edition:f.original || f.name,
                url:'https://archive.org/download/'+encodeURIComponent(id)+'/'+f.name.split('/').map(encodeURIComponent).join('/')}]}))};
    });
}
async function editions(site,p) {
    const title=cleanText(p.title,150),year=String(p.year || '').slice(0,4),alias=original(title);
    if(!title || !/^\d{4}$/.test(year) || (site.years && (Number(year)<site.years[0] || Number(year)>site.years[1])) ||
        (p.family && p.family!==(site.collection==='prelinger'?'纪录片':'电影'))) return {items:[],confirmed:false};
    const result=await rows(site,withTitle(site,sourceQuery(site),title)+' AND year:'+year,1);
    const items=result.items.filter(m=>normal(m.title)===normal(title) || normal(m.originalTitle)===normal(title) ||
        alias && normal(m.title)===normal(alias[0])).map(m=>({...m,match:true}));
    return {items,confirmed:items.length===1};
}
module.exports={page,detail,editions};
