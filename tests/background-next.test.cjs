'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const vm=require('node:vm');

function ending(hidden=false) {
    const elements=new Map(), events={}, timers=new Map();
    let now=0,timerId=0,starts=0;
    function get(id) {
        if(!elements.has(id)){
            const classes=new Set();
            elements.set(id,{hidden:id==='up-next'||id==='player-panel',style:{},events:{},
                classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k),toggle(){}},
                focus(){document.activeElement=this;},contains(node){return node===get('up-next-play')||node===get('up-next-cancel');},
                setAttribute(){},removeAttribute(){},addEventListener(k,fn){this.events[k]=fn;}});
        }
        return elements.get(id);
    }
    const document={getElementById:get,hidden,addEventListener:(k,fn)=>events[k]=fn};
    const video=get('video');
    Object.assign(video,{paused:false,currentTime:0,duration:60,readyState:4,
        pause(){this.paused=true;},load(){this.currentTime=0;},play(){this.paused=false;}});
    const env={window:{},document,Date:class extends Date{static now(){return now;}},
        setTimeout:(fn,ms)=>{const id=++timerId;timers.set(id,{at:now+ms,fn});return id;},clearTimeout:id=>timers.delete(id)};
    vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../app/player.js'),'utf8'),env);
    const player=env.window.GarageVaultPlayer;
    player.open({urls:['https://example.org/episode1.mp4'],next:{label:'第2集',run:()=>{starts++;}}});
    video.events.loadedmetadata();video.events.playing();video.currentTime=60;video.ended=true;video.events.ended();
    return {get,player,starts:()=>starts,show(visible,notify=true){document.hidden=!visible;if(notify)events.visibilitychange();},
        advance(ms){const end=now+ms;while(timers.size){
            const [id,timer]=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];
            if(timer.at>end)break;
            timers.delete(id);now=timer.at;timer.fn();
        }now=end;}};
}

for(const elapsed of [2400,7900])test(`next episode pauses at ${elapsed}ms while the app is hidden`,()=>{
    const h=ending();h.advance(elapsed);h.show(false);h.advance(12000);
    assert.equal(h.starts(),0);assert.equal(h.player.state().phase,'ended');
    h.show(true);h.advance(7999-elapsed);assert.equal(h.starts(),0);
    h.advance(1);assert.equal(h.starts(),1);h.advance(8000);assert.equal(h.starts(),1);
});

test('an episode that ends in the background counts down only in front and can still be cancelled',()=>{
    const h=ending(true);h.advance(12000);assert.equal(h.starts(),0);
    h.show(true);h.advance(1000);assert.match(h.get('up-next-play').textContent,/7$/);
    h.get('up-next-cancel').onclick();h.advance(12000);
    assert.equal(h.starts(),0);assert.equal(h.player.state().phase,'ended');
});

test('a queued final tick observes the hidden flag before visibilitychange is dispatched',()=>{
    const h=ending();
    h.advance(7999);h.show(false,false);h.advance(10000);
    assert.equal(h.starts(),0);assert.equal(h.player.state().phase,'ended');
    h.show(true);h.advance(8000);assert.equal(h.starts(),1);
});
