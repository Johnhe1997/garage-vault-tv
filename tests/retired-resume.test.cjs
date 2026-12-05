'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const {standIn,defer,flush}=require('./fixtures/front-end.cjs');

const title='片源升级测试剧';
const old={source:'git_ikun',movie:{id:'9876',title,year:'2024',family:'剧集'},episode:'第7集',track:'旧线路',position:130,duration:600};
const movie=(id,labels)=>({id,title,year:'2024',family:'剧集',tracks:[{name:'新线路',episodes:labels.map(label=>({label,url:`https://example.org/${id}-${label}.mp4`}))}]});
function fixture(details,quality,delayed=new Map()) {
    const calls=[];
    const h=standIn(async(method,p)=>{
        if(method==='sources')return {sites:Object.keys(details).map(id=>({id,name:id})),defaultSource:'a',live:[{id:'live'}]};
        if(method==='discoveryConfig')return {sections:[]};
        if(method==='discover')return {items:[]};
        if(method==='editions')return {items:[{id:details[p.source].id,title,match:true,playable:true}]};
        if(method==='detail')return delayed.has(p.source) ? delayed.get(p.source).promise : details[p.source];
        if(method==='streamQuality'){calls.push(p);return quality ? quality.promise : {items:[]};}
        throw Error('Unexpected catalogue request: '+method);
    },[old]);
    return {...h,calls,card:()=>h.get('main').querySelectorAll('.card').find(n=>n.dataset.key?.startsWith('resume-git_ikun-9876')),
        play:()=>h.get('main').querySelector('[data-key="play"]')};
}

test('a renamed episode resumes from detail even if quality is still pending after 5.5 seconds',async()=>{
    const quality=defer(), a=movie('11',['EP1','EP7']);
    const h=fixture({a},quality);
    await flush();h.card().click();await flush();
    assert.match(h.play().textContent,/继续播放EP7/);
    h.advance(5501);await flush();
    assert.equal(h.opens[0].start,130);assert.equal(h.opens[0].urls[0],a.tracks[0].episodes[1].url);
    assert.deepEqual(h.calls.map(p=>p.episode),['第7集']);
    quality.resolve({items:[]});await flush();assert.equal(h.opens.length,1);
});

test('a matching episode on another provider restores autoplay without waiting for its quality result',async()=>{
    const quality=defer(), delayed=defer(), a=movie('11',['EP1']), b=movie('22',['EP1','EP7']);
    const h=fixture({a,b},quality,new Map([['b',delayed]]));
    await flush();h.card().click();await flush();
    assert.equal(h.opens.length,0);assert.match(h.play().textContent,/^播放$/);
    h.advance(6000);delayed.resolve(b);await flush();
    assert.match(h.play().textContent,/继续播放EP7/);
    h.advance(5501);await flush();
    assert.equal(h.opens[0].start,130);assert.equal(h.opens[0].urls[0],b.tracks[0].episodes[1].url);
});

test('when no provider has the saved episode, the viewer can still choose an available episode',async()=>{
    const a=movie('11',['EP1','EP2']), b=movie('22',['EP1']);
    const h=fixture({a,b});
    await flush();h.card().click();await flush();
    assert.equal(h.opens.length,0);assert.match(h.play().textContent,/播放EP1/);
    h.get('main').querySelector('[data-key="episode-1"]').click();await flush();
    assert.equal(h.opens[0].start,0);assert.equal(h.opens[0].urls[0],a.tracks[0].episodes[1].url);
});

test('choosing an episode cancels an outstanding automatic migration',async()=>{
    const delayed=defer(), a=movie('11',['EP1','EP2']), b=movie('22',['EP1','EP7']);
    const h=fixture({a,b},null,new Map([['b',delayed]]));
    await flush();h.card().click();await flush();
    h.get('main').querySelector('[data-key="episode-1"]').click();await flush();
    delayed.resolve(b);await flush();
    assert.equal(h.opens.length,1);assert.equal(h.opens[0].start,0);
});
