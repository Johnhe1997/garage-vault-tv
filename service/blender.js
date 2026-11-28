'use strict';

const {cached,readDocument,publicHttp,cleanText,positive}=require('./catalog-net');
const {yearMatches,areaMatches}=require('./catalog-types');
const base='https://video.blender.org', channel='blender_open_movies';
const titles={'big buck bunny':['大雄兔',2008],'elephants dream':['大象之梦',2006],'sintel':['寻龙记',2010],
    'tears of steel':['钢铁之泪',2012],'spring':['春',2019]};
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
function plainTitle(title) {return cleanText(title,140).split(/\s+[–-]\s+/)[0];}
function card(row) {
    const raw=plainTitle(row.name), lower=raw.toLowerCase(), alias=titles[lower];
    const first=String(row.originallyPublishedAt || '').slice(0,4);
    return {id:row.uuid,title:alias ? alias[0]+' · '+raw : raw,originalTitle:raw,
        year:alias ? String(alias[1]) : /^\d{4}$/.test(first) ? first : '',family:'动漫',kind:'动画短片',
        area:'荷兰',genre:'动画',remark:'Blender Studio',subject:'',playable:true,
        picture:publicHttp(row.previewPath || row.thumbnailPath,base)};
}
function dataset() {
    return cached('blender-channel',600000,async()=>{
        const items=[],seen=new Set();
        for(let start=0;;start+=100) {
            const doc=JSON.parse((await readDocument(base+'/api/v1/video-channels/'+channel+'/videos?count=100&start='+start,true)).body);
            if(!Array.isArray(doc.data))throw Error('动画频道暂时没有返回片单。');
            const before=seen.size;
            for(const row of doc.data) if(row && uuid.test(row.uuid) && !seen.has(row.uuid)){seen.add(row.uuid);items.push(card(row));}
            if(before===seen.size)break;
            if(doc.data.length<100 || start+100>=doc.total)break;
        }
        return items;
    });
}
async function page(site,p) {
    const f=p.filters || {},text=cleanText(p.query,80).toLowerCase(), page=positive(p.cursor && p.cursor.page,1);
    const all=await dataset(),items=all.filter(m=>(!f.kind || f.kind===m.family) && (!f.genre || f.genre==='动画') &&
        areaMatches(f.area,m.area) && yearMatches(f.year,m.year) && (!text || (m.title+' '+m.originalTitle+' Blender Studio').toLowerCase().includes(text)));
    return {items:items.slice((page-1)*24,page*24),next:page*24<items.length?{page:page+1}:null,
        total:text || Object.values(f).some(Boolean) ? null : all.length};
}
async function detail(site,p) {
    if(!uuid.test(String(p.id)))throw Error('影片编号无效。');
    return cached('blender-detail:'+p.id,240000,async()=>{
        const row=JSON.parse((await readDocument(base+'/api/v1/videos/'+p.id,true)).body);
        if(!row?.channel || row.channel.name!==channel || row.uuid!==p.id)throw Error('这部影片未在动画频道发布。');
        const tracks=[];
        function add(name,url,spec) {const checked=publicHttp(url,base);if(checked)tracks.push({name,spec,episodes:[{label:'正片',url:checked,direct:true}]});}
        (row.streamingPlaylists || []).forEach(p=>{if(p.playlistUrl)add('自动画质',p.playlistUrl);});
        (row.files || []).filter(f=>f.resolution && f.resolution.id>0 && f.fileUrl).forEach(f=>add(f.resolution.label,f.fileUrl,
            {width:f.width,height:f.height || f.resolution.id,fps:f.fps,bitrate:row.duration>0?Math.round(Number(f.size)*8/row.duration):0}));
        return {...card(row),director:'Blender Studio',actors:'',synopsis:cleanText(row.description,900),tracks};
    });
}
async function editions(site,p) {
    const text=cleanText(p.title,140).toLowerCase(), year=String(p.year || '').slice(0,4);
    if(!text || !year || p.family && !['动漫','电影'].includes(p.family))return {items:[],confirmed:false};
    const all=await dataset();
    const items=all.filter(m=>{
        const alias=titles[m.originalTitle.toLowerCase()];
        return m.year===year && [m.title,m.originalTitle,alias && alias[0]].filter(Boolean).some(t=>t.toLowerCase()===text);
    }).map(m=>({...m,match:true}));
    return {items,confirmed:items.length===1};
}
module.exports={page,detail,editions};
