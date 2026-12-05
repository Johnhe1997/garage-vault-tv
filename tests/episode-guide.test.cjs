'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {standIn,defer,flush}=require('./fixtures/front-end.cjs');

const title='示例剧集';
function movie(id,labels) {
    return {id,title,year:'2024',family:'剧集',subject:'9001',tracks:[{name:'测试线路',episodes:labels.map(label=>({label,url:`https://example.org/${id}-${label}.mp4`}))}]};
}
const a=movie('11',['第1集']), b=movie('22',['EP2','EP1']);
function fixture(quality,details) {
    const series={a,b};
    const h=standIn(async(method,p)=>{
        if(method==='sources')return {sites:[{id:'a',name:'甲'},{id:'b',name:'乙'}],defaultSource:'a',live:[{id:'live'}]};
        if(method==='discoveryConfig')return {sections:[]};
        if(method==='discover')return {items:[]};
        if(method==='editions')return {items:[{id:series[p.source].id,title,match:true,playable:true}]};
        if(method==='detail')return p.source==='b' && details ? details.promise : series[p.source];
        if(method==='streamQuality'){
            if(quality)await quality.promise;
            const tracks=series[p.source].tracks;
            const episode=tracks[0].episodes.findIndex(e=>e.label.endsWith(p.episode.match(/\d+/)[0]) || e.label===p.episode);
            return {items:episode<0 ? [] : [{...tracks[0].episodes[episode],track:0,episode,name:tracks[0].name,edition:'',rank:p.source==='b'?'9':'1'}]};
        }
        throw Error('Unexpected catalogue request: '+method);
    },[{source:'a',movie:a,episode:'第1集',position:120,duration:600,track:'测试线路'}]);
    return {...h,card:()=>h.get('main').querySelectorAll('.card').find(n=>n.dataset.key?.startsWith('resume-a-11'))};
}
function realPlayer(h) {
    const video=h.get('video');
    Object.assign(video,{currentTime:0,duration:600,paused:true,readyState:4,ended:false,
        load(){this.currentTime=0;this.paused=true;},play(){this.paused=false;return Promise.resolve();},pause(){this.paused=true;}});
    vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../app/player.js'),'utf8'),h.globals);
    return h.window.GarageVaultPlayer;
}

test('the winning source supplies episode indexes and next episode for a different label and order',async()=>{
    const quality=defer();
    const h=fixture(quality);
    await flush();h.card().click();await flush();
    quality.resolve();await flush();
    const item=h.opens[0];
    assert.equal(item.urls[0],b.tracks[0].episodes[1].url);
    const guide=await item.episodeGuide(0);
    assert.equal(guide.episodes.labels.join(','),'EP2,EP1');assert.equal(guide.episodes.index,1);
    assert.equal(guide.next.label,'EP2');guide.next.run();await flush();
    assert.equal(h.opens[1].urls[0],b.tracks[0].episodes[0].url);
    guide.onEpisode(0);await flush();
    assert.equal(h.opens[2].urls[0],b.tracks[0].episodes[0].url);
});

test('late details cannot override the guide after switching lines, and cached details work on return',async()=>{
    const quality=defer(),details=defer();
    const h=fixture(quality,details);
    await flush();h.card().click();await flush();quality.resolve();await flush();
    const item=h.opens[0], p=realPlayer(h);
    p.open(item);
    assert.equal(h.get('episodes-open').hidden,true);
    p.switchLine(1);
    details.resolve(b);await flush();
    assert.equal(p.state().index,1);assert.equal(h.get('next-episode').hidden,true);
    assert.equal(h.get('episodes-open').hidden,true);
    p.switchLine(0);
    assert.equal(h.get('next-episode').hidden,false);assert.equal(h.get('episodes-open').hidden,false);
    h.get('episodes-open').click();
    assert.equal(h.get('panel-list').firstChild.textContent,'EP2');
    h.get('panel-list').firstChild.click();await flush();
    assert.equal(h.opens[1].urls[0],b.tracks[0].episodes[0].url);
    p.close();
});

test('when the selected source finishes before its details arrive, its next countdown starts once details resolve',async()=>{
    const quality=defer(),details=defer();
    const h=fixture(quality,details);
    await flush();h.card().click();await flush();quality.resolve();await flush();
    const p=realPlayer(h), v=h.get('video');p.open(h.opens[0]);
    v.events.loadedmetadata();v.events.playing();v.currentTime=600;v.ended=true;v.events.ended();
    assert.equal(h.get('up-next').hidden,true);
    details.resolve(b);await flush();
    assert.equal(h.get('up-next').hidden,false);
    assert.equal(h.get('up-next-title').textContent,'EP2');
    p.close();
});
