'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {standIn,flush}=require('./fixtures/front-end.cjs');

const title='模拟剧集', episode=label=>({label,url:`https://example.org/${encodeURIComponent(label)}.mp4`});
function show(id,plots) {
    return {id,title,year:'2024',family:'剧集',subject:'9001',tracks:plots};
}
const tracks=[{name:'通用',episodes:[episode('第1集'),episode('第2集')]}];
const a=show('11',tracks),b=show('22',tracks);
function history(source,movie,label,position,ended=false,edition='') {
    const {id,title,year,family,subject}=movie;
    return {source,movie:{id,title,year,family,subject},episode:label,track:'通用',position,duration:600,ended,...(edition && {edition})};
}
function library(records,movies={a,b}) {
    return standIn((method,p)=>{
        if(method==='sources')return {sites:Object.keys(movies).map(id=>({id,name:id})),defaultSource:'a',live:[{id:'live'}]};
        if(method==='discoveryConfig')return {sections:[]};
        if(method==='discover' || method==='editions')return {items:[]};
        if(method==='detail')return movies[p.source];
        if(method==='streamQuality')return {items:[]};
        throw Error('Unexpected catalogue request: '+method);
    },records);
}
const cards=(h,prefix)=>h.get('main').querySelectorAll('.card').filter(n=>n.dataset.key?.startsWith(prefix));

test('continue watching prefers the newest equivalent version even when it is completed',async()=>{
    const h=library([history('b',b,'第1集',600,true),history('a',a,'第1集',120)]);
    await flush();
    assert.equal(cards(h,'resume-').length,0);
    h.mine.click();
    assert.equal(cards(h,'history-').length,2);
});

test('continue watching starts the episode and progress displayed on its card',async()=>{
    const h=library([history('b',b,'第2集',210),history('a',a,'第1集',120)]);
    await flush();
    const active=cards(h,'resume-');
    assert.equal(active.length,1);
    assert.match(active[0].textContent,/第2集/);
    active[0].click();await flush();
    assert.match(h.opens[0].title,/第2集/);assert.equal(h.opens[0].start,210);
});

test('writing progress preserves previous episodes and independent cuts of one provider title',async()=>{
    const a=show('11',[
        {name:'通用',episodes:[{...episode('第1集'),edition:'theatrical'},{...episode('第2集'),edition:'theatrical'}]},
        {name:'导演剪辑',episodes:[{...episode('第1集'),edition:'director'}]}]);
    const h=library([history('a',a,'第2集',210,false,'theatrical'),history('a',a,'第1集',120,false,'director'),
        history('a',a,'第1集',75,false,'theatrical')],{a});
    await flush();
    const active=cards(h,'resume-');assert.equal(active.length,2);
    assert.equal(new Set(active.map(n=>n.dataset.key)).size,2);
    active.find(n=>n.textContent.includes('第2集')).click();await flush();
    h.opens[0].onProgress(300,600,false,0);
    const stored=JSON.parse(h.storage.getItem('danbo.history'));
    assert.deepEqual(stored.map(r=>[r.edition,r.episode,r.position]),[
        ['theatrical','第2集',300],['director','第1集',120],['theatrical','第1集',75]]);
});

test('the history view keeps older episodes available and starts the record the user picked',async()=>{
    const h=library([history('a',a,'第2集',210),history('a',a,'第1集',120)]);
    await flush();h.mine.click();
    const entries=cards(h,'history-');
    assert.equal(new Set(entries.map(n=>n.dataset.key)).size,2);
    entries.find(n=>n.textContent.includes('第1集')).click();await flush();
    h.get('main').querySelector('[data-key="play"]').click();await flush();
    assert.match(h.opens[0].title,/第1集/);assert.equal(h.opens[0].start,120);
});

test('retired-source cleanup replaces only the equivalent episode after migration',async()=>{
    const replacement=show('22',[{name:'通用',episodes:[episode('EP01'),episode('EP02')]}]);
    const retired=[history('old',a,'第2集',210),history('old',a,'第1集',120)];
    const h=standIn((method,p)=>{
        if(method==='sources')return {sites:[{id:'b',name:'b'}],defaultSource:'b',live:[{id:'live'}]};
        if(method==='discoveryConfig')return {sections:[]};
        if(method==='discover')return {items:[]};
        if(method==='editions')return {items:[{id:replacement.id,title,match:true,playable:true}]};
        if(method==='detail')return replacement;
        if(method==='streamQuality')return {items:[{track:0,episode:1,label:'EP02',name:'通用',url:episode('EP02').url,edition:'',rank:'1'}]};
        throw Error('Unexpected catalogue request: '+method);
    },retired);
    await flush();cards(h,'resume-')[0].click();await flush();
    assert.equal(h.opens[0].start,210);
    h.opens[0].onProgress(225,600,false,0);
    const stored=JSON.parse(h.storage.getItem('danbo.history'));
    assert.deepEqual(stored.map(r=>[r.source,r.episode,r.position]),[['b','EP02',225],['old','第1集',120]]);
});
