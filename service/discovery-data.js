'use strict';

const {publicHttp, cleanText} = require('./catalog-net');

const tvNames = {tv_hot:'最近热门剧集', tv_domestic:'最近热门国产剧', tv_american:'最近热门英美剧',
    tv_japanese:'最近热门日剧', tv_korean:'最近热门韩剧', tv_animation:'最近热门动画',
    show_hot:'最近热门综艺', show_domestic:'最近热门国内综艺', show_foreign:'最近热门国外综艺'};
const rankNames = {movie_real_time_hotest:'实时热门电影榜', movie_weekly_best:'最新口碑佳片',
    tv_real_time_hotest:'实时热门电视榜', tv_chinese_best_weekly:'华语口碑好剧',
    tv_global_best_weekly:'全球口碑好剧', show_chinese_best_weekly:'华语口碑综艺', show_global_best_weekly:'全球口碑综艺'};
const decks = {};
for (const region of ['全部','华语','欧美','韩国','日本']) decks['hot-'+region]='movie-hotlist-extra-豆瓣热门-'+region;
for (const [id, name] of Object.entries(tvNames)) decks[id]='movie-hotlist-latest-'+name;
for (const [id, name] of Object.entries(rankNames)) decks[id]='movie-hotlist-realtime-'+name;
decks.movie_top250='movie-top250-movie-v2';

function archiveUrl(key, date) {
    const stem=decks[key];
    if (!stem || !/^\d{8}$/.test(date)) throw Error('榜单编号无效。');
    const section=key==='movie_top250' ? 'data-top' : 'data-hot';
    return 'https://raw.githubusercontent.com/artmono/cinephile-douban/HEAD/'+section+'/'+date.slice(0,6)+'/'+encodeURIComponent(stem+'-'+date+'.json');
}
function subject(row) {
    if(!row || typeof row!=='object')return null;
    const id=String(row.id || ''), title=cleanText(row.title || row.name,150);
    if (!/^\d{1,14}$/.test(id) || !title) return null;
    const rating=Number(row.rating && (row.rating.value || row.rating.average) || row.score || row.rate);
    const subtitle=String(row.card_subtitle || (row.ext && row.ext.card_subtitle) || '').split(/\s*\/\s*/);
    const year=String(row.year || subtitle[0] || '').match(/(?:18|19|20)\d{2}/);
    const pic=row.pic && (row.pic.large || row.pic.normal) || (row.covers || [])[0] || row.cover;
    const image=publicHttp(typeof pic==='string' ? pic : '');
    const still=Array.isArray(row.photos) ? row.photos.map(url=>publicHttp(url)).find(Boolean) : '';
    return {id,title,picture:image,...(still?{still}:{}),year:year ? year[0] : '',rating:rating>0 && rating<=10 ? rating.toFixed(1) : '',
        kind:cleanText(subtitle[2] || (row.genres || []).join(' '),70),area:cleanText(subtitle[1],70)};
}
function parseArchive(json) {
    if (!json || !Array.isArray(json.movies)) throw Error('榜单数据格式已改变。');
    const seen=new Set(), items=[];
    for (const raw of json.movies) {
        const row=subject(raw);
        if (row && !seen.has(row.id)) {seen.add(row.id);items.push(row);}
    }
    const asOf=String(json.update_time || json.release_time || '').slice(0,10);
    if (!items.length || !/^\d{4}-\d\d-\d\d$/.test(asOf)) throw Error('榜单还没有发布。');
    return {items,asOf};
}
module.exports={decks,archiveUrl,subject,parseArchive};
