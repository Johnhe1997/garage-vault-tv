'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const test=require('node:test');
const vm=require('node:vm');

function playing() {
    const elements=new Map(), timers=new Map();
    let sequence=0;
    function get(id) {
        if(!elements.has(id)){
            const classes=new Set();
            elements.set(id,{hidden:id==='up-next'||id==='player-panel',style:{},events:{},
                classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k),toggle(){}},
                focus(){document.activeElement=this;},setAttribute(){},removeAttribute(){},
                addEventListener(k,fn){this.events[k]=fn;}});
        }
        return elements.get(id);
    }
    const document={getElementById:get,addEventListener(){}};
    const video=get('video');
    Object.assign(video,{paused:true,currentTime:0,duration:600,readyState:4,load(){this.currentTime=0;},
        pause(){this.paused=true;this.events.pause();},play(){this.paused=false;}});
    const env={window:{},document,setTimeout:(fn,ms)=>{const id=++sequence;timers.set(id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id)};
    vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../app/player.js'),'utf8'),env);
    const player=env.window.GarageVaultPlayer;
    player.open({urls:['https://example.org/episode1.mp4']});
    video.events.loadedmetadata();video.events.playing();
    return {get,player,video,fire(ms){for(const [id,timer] of timers)if(timer.ms===ms){timers.delete(id);timer.fn();return;}}};
}

for(const hidden of [false,true])test(`pressing and holding OK toggles only once with controls ${hidden?'hidden':'visible'}`,()=>{
    const h=playing();
    if(hidden)h.fire(4500);
    assert.equal(h.player.controlsHidden(),hidden);
    assert(h.player.handleKey({keyCode:13,repeat:false}));
    assert(h.video.paused);
    for(let i=0;i<3;i++)assert(h.player.handleKey({key:'Enter',repeat:true}));
    assert(h.video.paused);
    assert(h.player.handleKey({keyCode:13,repeat:false}));
    assert(!h.video.paused);
});

test('held right still gathers repeated directions into a seek',()=>{
    const h=playing();h.video.currentTime=100;
    for(let i=0;i<3;i++)assert(h.player.handleKey({keyCode:39,repeat:i>0}));
    h.fire(450);assert.equal(h.video.currentTime,130);
});
