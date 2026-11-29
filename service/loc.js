'use strict';
const {cleanText,positive}=require('./catalog-net');
const {areaMatches,yearMatches}=require('./catalog-types');

// Each asset is the MP4 and poster published on the corresponding loc.gov/item/{id} page.
const films=[
    {id:'00694220',asset:'00000765',title:'火车大劫案',originalTitle:'The Great Train Robbery',year:'1903',family:'电影',genre:'犯罪 西部',area:'美国',width:1920},
    {id:'2021604034',asset:'02757922',title:'蝉',originalTitle:'Cicada',year:'1939',family:'纪录片',genre:'自然',area:'美国'},
    {id:'fia54004124',asset:'00050768',title:'从小麦到面包',originalTitle:'From Wheat to Bread',year:'1945',family:'纪录片',genre:'教育',area:'美国'},
    {id:'00694010',asset:'00008602',title:'达德离家',originalTitle:'Dud Leaves Home',year:'1919',family:'动漫',genre:'动画 喜剧',area:'美国'},
    {id:'2006640759',asset:'00010518',title:'买牛',originalTitle:'Buying a Cow',year:'1908',family:'电影',genre:'喜剧',area:'法国'},
    {id:'mp73135300',asset:'00830144',title:'兄弟的爱国心',originalTitle:"The Rival Brothers' Patriotism",year:'1911',family:'电影',genre:'历史 剧情',area:'美国'},
    {id:'2015600171',asset:'00056155',title:'1945年新闻回顾',originalTitle:'News Parade of the Year 1945',year:'1945',family:'纪录片',genre:'历史',area:'美国'},
    {id:'mp76000126',asset:'00180631',title:'探访萨加莫尔山的西奥多·罗斯福',originalTitle:'A Visit to Theodore Roosevelt at His Home at Sagamore Hill, Oyster Bay, L.I., 1912',year:'1920',family:'纪录片',genre:'历史',area:'美国'}
];
function media(film,ext) {
    return 'https://tile.loc.gov/storage-services/service/mbrs/ntscrm/'+film.asset+'/'+film.asset+ext;
}
function card(film) {
    const {id,title,originalTitle,year,family,genre,area}=film;
    return {id,title,originalTitle,year,family,genre,area,kind:family,picture:media(film,'.gif'),playable:true};
}
function page(site,p) {
    const filters=p.filters || {}, query=cleanText(p.query,80).toLowerCase();
    const matches=films.filter(f=>(!filters.kind || f.family===filters.kind) && (!filters.genre || f.genre.includes(filters.genre)) &&
        areaMatches(filters.area,f.area) && yearMatches(filters.year,f.year) &&
        (f.title+' '+f.originalTitle).toLowerCase().includes(query));
    const page=positive(p.cursor?.page,1);
    return {items:page===1 ? matches.map(card) : [],next:null,total:query || Object.values(filters).some(Boolean) ? null : matches.length};
}
function detail(site,p) {
    const film=films.find(f=>f.id===String(p.id));
    if(!film)throw Error('放映厅没有收录这部影片。');
    return {...card(film),synopsis:film.originalTitle,director:'',actors:'',tracks:[{name:'MP4',spec:{width:film.width || 1440,height:1080},
        episodes:[{label:'正片',url:media(film,'.mp4'),direct:true,edition:film.asset}]}]};
}
function editions(site,p) {
    const title=cleanText(p.title,150).toLowerCase(),year=String(p.year || '').slice(0,4);
    const items=films.filter(f=>f.year===year && (!p.family || f.family===p.family) &&
        [f.title,f.originalTitle.toLowerCase()].includes(title)).map(f=>({...card(f),match:true}));
    return {items,confirmed:items.length===1};
}
module.exports={page,detail,editions};
