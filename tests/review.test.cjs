'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {createRequire}=require('node:module');
const root=path.resolve(__dirname,'..');

function run(file,globals={}) {
    const filename=path.join(root,file);
    vm.runInNewContext(fs.readFileSync(filename,'utf8'),globals,{filename});
    return globals;
}
function service(file,overrides) {
    const local=createRequire(path.join(root,'service',file));
    const env=run('service/'+file,{module:{exports:{}},require:k=>Object.hasOwn(overrides,k)?overrides[k]:local(k)});
    return env.module.exports;
}
function catalog(reply,extra={}) {
    const net=require('../service/catalog-net');
    return service('catalog.js',{'./catalog-net':{...net,cached:(k,t,load)=>load(),
        readDocument:async u=>({body:JSON.stringify(await reply(new URL(u).searchParams))})},...extra});
}
function library(){return run('app/library.js',{window:{}}).window.GarageVaultLibrary;}
const movie=i=>({id:String(i),title:'影片 '+i,year:'2001',family:'电影'});

function liveCatalog(body) {
    const net=require('../service/catalog-net');
    return service('catalog.js',{'./catalog-net':{...net,cached:(k,t,load)=>load(),
        readDocument:async()=>({body,url:'https://example.org/channels.m3u'})}});
}

test('M3U channel names retain commas without merging distinct channels',async()=>{
    const c=liveCatalog([
        '#EXTM3U',
        '#EXTINF:-1 tvg-name="News, East" group-title="News, local",News, East',
        'https://example.org/news.m3u8',
        '#EXTINF:-1 group-title="News, local",Sports, East',
        'https://example.org/sports.m3u8',
        '#EXTINF:-1 group-title="News, local",News, East',
        'https://example.org/news-backup.m3u8'
    ].join('\r\n'));
    const r=await c.livePage({source:'live1'});
    assert.deepEqual(Array.from(r.groups),['News, local']);
    assert.deepEqual(Array.from(r.items,m=>m.name),['News, East','Sports, East']);
    assert.deepEqual(Array.from(r.items[0].urls),['https://example.org/news.m3u8','https://example.org/news-backup.m3u8']);
});

test('M3U stream URLs preserve dollar signs and fragments and reject private addresses',async()=>{
    const url='https://example.org/live.m3u8?token=ab$cd#stream';
    const c=liveCatalog([
        '#EXTM3U',
        '#EXTINF:-1,Public channel',url,
        '#EXTINF:-1,Private channel','http://127.0.0.1/private.m3u8',
        '#EXTINF:-1,Invalid channel','file:///private.m3u8'
    ].join('\n'));
    const r=await c.livePage({source:'live1'});
    assert.equal(r.items.length,1);
    assert.equal(r.items[0].urls[0],url);
});

test('TXT live lists keep grouped backup URLs, labels and deduplication',async()=>{
    const c=liveCatalog([
        '央视频道,#genre#',
        'CCTV-1,https://example.org/one.m3u8$Primary#https://example.org/two.m3u8$Backup',
        'CCTV-1,https://example.org/one.m3u8#http://192.168.1.1/private.m3u8',
        '地方频道,#genre#',
        '地方台,https://example.org/local.m3u8'
    ].join('\n'));
    const r=await c.livePage({source:'live1'});
    assert.equal(r.group,'央视频道');
    assert.deepEqual(Array.from(r.groups),['央视频道','地方频道']);
    assert.equal(r.items.length,1);
    assert.equal(r.items[0].name,'CCTV-1');
    assert.deepEqual(Array.from(r.items[0].urls),['https://example.org/one.m3u8','https://example.org/two.m3u8']);
    const local=await c.livePage({source:'live1',group:'地方频道'});
    assert.equal(local.items[0].name,'地方台');
});

test('HTTP CMS catalogs allow browsing and ID lookups but never receive title searches', async () => {
    const calls = [];
    const net = require('../service/catalog-net');
    const c = service('catalog.js', {'./catalog-net': {...net, cached: (_key, _ttl, load) => load(),
        readDocument: async address => {
            calls.push(new URL(address));
            return {body: JSON.stringify({code: 1, list: [{vod_id: 7, vod_name: '示例', vod_year: '2024'}]})};
        }
    }});
    const configured = require('../service/sources.json').sites;
    for (const site of configured.filter(site => site.url && new URL(site.url).protocol === 'http:')) {
        const args = {source: site.id, title: '示例', year: '2024'};
        assert.equal(c.sources().sites.find(s => s.id === site.id).searchable, false);
        assert.equal((await c.sourcePage({...args, query: args.title})).browseOnly, true);
        await assert.rejects(c.browse({...args, query: args.title}), /目录浏览/);
        assert.equal((await c.editions(args)).browseOnly, true);
        await c.poster(args);
        await c.sourcePage({source: site.id});
        await c.detail({source: site.id, id: '7'});
        assert.ok(calls.some(url => url.origin === new URL(site.url).origin && url.searchParams.get('ids') === '7'));
    }
    assert.ok(calls.some(url => url.protocol === 'https:' && url.searchParams.get('wd') === '示例'));
    assert.ok(calls.every(url => url.protocol !== 'http:' || !url.searchParams.has('wd')));
});

test('the launcher, page title and header agree in Chinese and English', () => {
    const manifest = require('../app/appinfo.json');
    const english = require('../app/resources/en/appinfo.json');
    const html = fs.readFileSync(path.join(root,'app/index.html'),'utf8');
    const label = html.match(/<span id="app-name" data-en="([^"]+)">([^<]+)<\/span>/);
    assert.ok(label);
    assert.equal(label[1], english.title);
    assert.equal(label[2], manifest.title);
    assert.equal(html.match(/<title>([^<]+)<\/title>/)[1], manifest.title);

    const brand = {textContent:label[2], dataset:{en:label[1]}};
    const document = {getElementById:() => brand, querySelectorAll:() => []};
    const events = new Map();
    const window = {webOSSystem:{locale:'zh-Hant-HK'}, addEventListener:(event, fn) => events.set(event, fn)};
    const navigator = {language:'en-GB'};
    run('app/ui.js', {window, document, navigator});
    function check(name, lang) {
        assert.equal(brand.textContent, name);
        assert.equal(document.title, name);
        assert.equal(brand.lang, lang);
    }
    check('车房宝库','zh-Hans');
    window.webOSSystem.locale = 'en_US';
    events.get('languagechange')();
    check('Garage Vault','en');
    delete window.webOSSystem;
    navigator.language = 'zh-CN';
    events.get('languagechange')();
    check('车房宝库','zh-Hans');
    navigator.language = 'en-GB';
    events.get('languagechange')();
    check('Garage Vault','en');
});

test('the launcher, splash screen, header and browser tab use the R-star artwork', () => {
    const manifest = require('../app/appinfo.json');
    const html = fs.readFileSync(path.join(root,'app/index.html'),'utf8');
    const header = html.match(/<div class="brand"><img src="([^"]+)"/)[1];
    const favicon = html.match(/<link rel="icon"[^>]* href="([^"]+)"/)[1];
    assert.equal(header, 'rockstar.png');
    assert.equal(favicon, header);
    assert.equal(manifest.iconColor, '#ffb100');
    for (const [asset, expected, width, height] of [
        [manifest.icon, 'rockstar-80.png', 80, 80],
        [manifest.largeIcon, 'rockstar-130.png', 130, 130],
        [manifest.splashBackground, 'rockstar-splash.png', 1920, 1080]
    ]) {
        assert.equal(asset, expected);
        const png = fs.readFileSync(path.join(root, 'app', asset));
        assert.equal(png.toString('ascii', 12, 16), 'IHDR');
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width, height]);
    }
});

test('a later page requested during an in-flight fetch is fulfilled without discarding overflow',async()=>{
    let release,requests=0;
    const gate=new Promise(r=>release=r);
    const c=library().library([{id:'s'}],'',{},async()=>{
        const n=++requests;if(n===1)await gate;
        return {items:Array.from({length:26},(_,i)=>movie((n-1)*26+i)),total:52,next:n===1?{page:2}:null};
    });
    const first=c.fill(1),next=c.fill(2);release();await Promise.all([first,next]);
    assert.equal(c.state(2).items.length,25);
    assert.equal(c.state(2).items[0].id,'25');assert.equal(c.state(3).items.length,2);assert.equal(requests,2);
    assert.equal(c.upTo(2).length,50);assert.equal(c.upTo(3).length,52);
});

test('a failed channel can retry from the same cursor and add artwork to an already visible title',async()=>{
    let fail=true;
    const c=library().library([{id:'one'},{id:'two'}],'',{},async(_,p)=>{
        if(p.source==='two' && fail)throw Error('temporary');
        return {items:[{...movie(1),picture:p.source+'.jpg'}],total:1,next:null};
    });
    await c.fill(1);const m=c.state(1).items[0];assert.equal(c.state(1).failed.length,1);
    c.retry();fail=false;await c.fill(1,true);
    assert.equal(c.state(1).items.length,1);assert.equal(m.refs.length,2);assert.deepEqual([...m.pictures],['two.jpg']);
});

test('saved identity survives a source change and distinguishes remakes, seasons and commentary',()=>{
    const {sameWork}=library(),a={...movie(1),subject:'8888'};
    assert(sameWork('siteA',a,'douban',{...a,id:'8888'}));
    assert(sameWork('siteA',a,'siteB',{...movie(88),title:a.title}));
    assert(!sameWork('siteA',a,'siteB',{...a,year:'1970'}));
    assert(!sameWork('siteA',{...a,title:'节目第一季'},'siteB',{...a,title:'节目第二季'}));
    assert(!sameWork('siteA',a,'siteB',{...a,title:a.title+'[电影解说]'}));
    assert(!sameWork('siteA',a,'siteB',{...a,subject:'9999'}));
});

// A stand-in for the page: every element records what the player does to it.
function player(globals={},attach){
    const elements=new Map(),timers=[],pending=new Map();
    let now=0;
    function setTimer(fn,ms) {
        const id=timers.push(fn);
        pending.set(id,{at:now+ms,fn});
        return id;
    }
    function advance(ms) {
        const end=now+ms;
        while(pending.size) {
            const [id,timer]=[...pending].sort((a,b)=>a[1].at-b[1].at)[0];
            if(timer.at>end)break;
            pending.delete(id);now=timer.at;timer.fn();
        }
        now=end;
    }
    function node() {
        const classes=new Set(),attrs={},kids=[];
        return {classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k),toggle:(k,v)=>v?classes.add(k):classes.delete(k)},
            style:{},events:{},attrs,kids,hidden:false,focus(){},play(){return Promise.resolve();},pause(){},load(){this.currentTime=0;},
            getAttribute(k){return attrs[k];},setAttribute(k,v){attrs[k]=v;},
            removeAttribute(k){delete attrs[k];if(k==='src' && !Object.getOwnPropertyDescriptor(this,k)?.get)delete this.src;},
            appendChild(c){kids.push(c);return c;},removeChild(c){kids.splice(kids.indexOf(c),1);},get firstChild(){return kids[0];},
            replaceChildren(){kids.length=0;},
            readyState:4,duration:600,currentTime:0,addEventListener(k,fn){this.events[k]=fn;},
            dispatchEvent(event){this.events[event.type]?.();}};
    }
    function get(id) {
        if(!elements.has(id))elements.set(id,node());
        return elements.get(id);
    }
    get('player-panel').hidden=true;get('up-next').hidden=true;
    const document={getElementById:get,createElement:node,addEventListener(){},body:node()},window={...globals};
    if(attach) {
        const video=get('video');
        video.parentNode={replaceChild:surface=>elements.set('video',surface)};
        attach(video,document,window);
    }
    const env=run('app/player.js',{window,document,
        setTimeout:setTimer,clearTimeout:id=>pending.delete(id)});
    return {player:env.window.GarageVaultPlayer,get,video:get('video'),timers,advance};
}

test('switching playback URLs restores the current position and never saves a transitional zero',()=>{
    const {player:p,get,video:v}=player(),saved=[];
    p.open({urls:['https://example.org/one.mp4','https://example.org/two.mp4'],lines:['A','B'],source:'S',start:17,
        onProgress:(pos,dur,end,index)=>saved.push([pos,index])});
    v.events.loadedmetadata();assert.equal(v.currentTime,17);
    v.currentTime=64;v.events.timeupdate();p.switchLine(1);
    v.events.pause();v.events.timeupdate();
    assert(!saved.some(([n])=>n===0));v.events.loadedmetadata();assert.equal(v.currentTime,64);
    v.events.playing();assert.deepEqual(saved.at(-1),[64,1]);assert.equal(get('player-source').textContent,'S · B');p.close();
});

test('a player retry retains position, and a later film starts independently',()=>{
    const {player:p,video:v}=player();p.open({urls:['https://example.org/one.mp4']});
    v.events.loadedmetadata();v.currentTime=32;v.events.timeupdate();v.events.error();
    p.togglePlay();v.events.loadedmetadata();assert.equal(v.currentTime,32);p.close();
    p.open({urls:['https://example.org/another.mp4']});v.events.loadedmetadata();assert.equal(v.currentTime,0);
});

test('poster loading can replace a wide still with a portrait and releases offscreen observers',async()=>{
    let io;const watched=new Set(),draws=[];
    class Observer {constructor(cb){this.cb=cb;io=this;}observe(f){watched.add(f);}unobserve(f){watched.delete(f);}}
    class Img {set src(u){this.naturalWidth=u==='wide'?600:400;this.naturalHeight=u==='wide'?300:600;queueMicrotask(()=>this.onload?.());}removeAttribute(){}}
    const set=new Set(),frame={classList:{add:k=>set.add(k),remove:k=>set.delete(k),toggle:(k,v)=>v?set.add(k):set.delete(k)},prepend(){}},img={};
    const env=run('app/posters.js',{window:{},Image:Img,IntersectionObserver:Observer,document:{createElement:()=>({setAttribute(){},getContext:()=>({drawImage:(...a)=>draws.push(a)})})},setTimeout,clearTimeout});
    const loader=env.window.GarageVaultPosterLoader,m={...movie(1),picture:'wide',pictures:[]};
    loader.attach(frame,img,m,'one',false,async()=>({url:'',next:0}));io.cb([{isIntersecting:true,target:frame}]);
    await new Promise(setImmediate);assert.equal(img.src,'wide');assert(set.has('matted'));assert.equal(draws.length,1);
    m.pictures.push('portrait');loader.refresh(frame);await new Promise(setImmediate);
    assert.equal(img.src,'portrait');assert(!set.has('matted'));
    const unseen={};loader.attach(unseen,{},movie(2),'one',false,async()=>({}));assert(watched.has(unseen));
    loader.release({contains:()=>true});assert.equal(watched.size,0);
});

test('JSON catalog validation handles vacant results and one malformed row independently',async()=>{
    const c1=catalog(()=>null);
    await assert.rejects(c1.sourcePage({source:'danbo_resource_19'}),/有效/);
    const c2=catalog(()=>({code:1,list:[null,{vod_id:1,vod_name:'Movie'}],pagecount:1,total:1}));
    assert.equal((await c2.sourcePage({source:'danbo_resource_19'})).items.length,1);
    const c3=catalog(()=>({code:1,total:'0',pagecount:0}));assert.equal((await c3.sourcePage({source:'danbo_resource_19'})).next,null);
});

test('an upstream without page counts ends when the same result page repeats',async()=>{
    const c=catalog(()=>({code:1,pagecount:null,list:[{vod_id:1,vod_name:'Movie A'}]}));
    const one=await c.sourcePage({source:'danbo_resource_19'});assert(one.next);assert.equal(one.total,null);
    const two=await c.sourcePage({source:'danbo_resource_19',cursor:one.next});assert.equal(two.next,null);assert.equal(two.items.length,0);
});

test('category cursors visit every remaining lane after a short lane ends',async()=>{
    const c=catalog(p=>{
        if(p.get('ac')==='list')return {code:1,list:[],'class':[{type_id:4,type_name:'喜剧片'},{type_id:7,type_name:'动作片'}]};
        const t=p.get('t'),n=Number(p.get('pg'));return {code:1,page:n,pagecount:t==='4'?1:3,list:[{vod_id:Number(t)*10+n,vod_name:t+'-'+n,type_name:'电影'}]};
    });
    let cursor=null;const rows=[];do{const r=await c.sourcePage({source:'danbo_resource_19',filters:{kind:'电影'},cursor});rows.push(r.items[0].title);cursor=r.next;}while(cursor);
    assert.deepEqual(rows,['4-1','7-1','7-2','7-3']);
});

test('edition matching rejects a commentary even when its publisher copied the feature film ID',async()=>{
    const c=catalog(()=>({code:1,pagecount:1,list:['片名','片名[电影解说]'].map((t,i)=>({vod_id:i+4,vod_douban_id:8888,
        vod_name:t,vod_year:'1924',type_name:'喜剧片',vod_play_url:'正片$https://example.org/movie.mp4'}))}));
    const r=await c.editions({source:'danbo_resource_19',title:'片名',year:'1924',subject:'8888',family:'电影'});
    assert.deepEqual(Array.from(r.items,m=>m.title),['片名']);assert(r.items[0].playable);
});

test('the legacy browse method handles native adapters and browse-only catalogs',async()=>{
    const c=catalog(()=>{throw Error('unexpected CMS request');},{'./archive':{page:async(site,p)=>({items:[movie(p.cursor.page)],total:101,next:{page:3}})}});
    const r=await c.browse({source:'archive_classics',page:2});assert.equal(r.pages,5);assert.equal(r.items[0].id,'2');
    await assert.rejects(c.browse({source:'danbo_resource_124',query:'test'}),/仅开放/);
});

test('mainland and Hong Kong filters account for spacing, traditional names, and co-productions',()=>{
    const {areaMatches}=require('../service/catalog-types');
    assert(!areaMatches('中国大陆','中国 香港'));assert(!areaMatches('中国大陆','中國臺灣'));
    assert(areaMatches('中国台湾','中國臺灣'));assert(areaMatches('中国大陆','中國香港 / 中國大陸'));
    assert(areaMatches('中国香港','中國香港 / 中國大陸'));
});

test('an incomplete result can be retried without caching the missing rows',async()=>{
    const {cached}=require('../service/catalog-net');let calls=0;
    async function load(){return {partial:++calls===1};}
    assert((await cached('test-partial',10000,load,r=>!r.partial)).partial);
    assert(!(await cached('test-partial',10000,load,r=>!r.partial)).partial);
    await cached('test-partial',10000,load,r=>!r.partial);assert.equal(calls,2);
});

test('automatic failover tries each equivalent line once, retains progress, and leaves retry available',async()=>{
    const {player:p,video:v,get}=player();p.open({urls:['https://example.org/one.mp4','https://example.org/two.mp4','https://example.org/three.mp4']});
    v.events.loadedmetadata();v.currentTime=42;v.events.timeupdate();v.events.error();await Promise.resolve();
    assert(v.src.endsWith('two.mp4'));v.events.error();await Promise.resolve();assert(v.src.endsWith('three.mp4'));
    v.events.loadedmetadata();assert.equal(v.currentTime,42);v.events.error();await Promise.resolve();
    assert.equal(v.src,undefined);assert.equal(get('play-label').textContent,'重试');assert.equal(p.state().phase,'error');
    p.togglePlay();assert(v.src.endsWith('three.mp4'));v.events.loadedmetadata();assert.equal(v.currentTime,42);p.close();
});

test('archive alternate encodes share a master while an independent edit stays explicitly selectable',async()=>{
    const net=require('../service/catalog-net');
    const a=service('archive.js',{'./catalog-net':{...net,cached:(k,t,load)=>load(),readDocument:async()=>({body:JSON.stringify({
        metadata:{collection:['prelinger'],title:'Documentary',year:'1935'},files:[
         {name:'edit.mp4',height:240,source:'original',size:100},
         {name:'low.mp4',height:240,source:'derivative',original:'master.mpg',size:10},
         {name:'high.mp4',height:480,source:'derivative',original:'master.mpg',size:80}]
    })})}});
    const d=await a.detail({id:'fixture',collection:'prelinger'},{id:'sample_id'}),t=d.tracks;
    assert.equal(t[0].episodes[0].edition,t[1].episodes[0].edition);
    assert.notEqual(t[1].episodes[0].edition,t[2].episodes[0].edition);assert(t[2].name.includes('原始文件'));
});

test('a missing subject detail does not discard verified shows on the same filtered page',async()=>{
    const real=require('../service/catalog-net'),rows=[
        {id:'8888801',title:'Valid',card_subtitle:'2020 / 法国 / 真人秀'},
        {id:'8888802',title:'Unconfirmed'}];
    let fail=true;
    const d=service('discovery.js',{'./catalog-net':{...real,cached:real.cached,readDocument:async u=>{
        if(u.includes('/j/new_search_subjects'))return {body:JSON.stringify({data:rows})};
        if(fail)throw Error('temporary');
        return {body:JSON.stringify({subject:{id:'8888802',region:'英国',types:['真人秀'],release_year:2020}})};
    }}});
    const query={section:'tv',page:1,values:{'地区':'国外','类型':'综艺'}};
    const first=await d.discover(query);assert(first.partial);assert.deepEqual(Array.from(first.items,x=>x.title),['Valid']);
    fail=false;const second=await d.discover(query);assert(!second.partial);assert.equal(second.items.length,2);
});

test('a long series keeps episodes past the former 1300-item cutoff',async()=>{
    const episodes=Array.from({length:1321},(_,i)=>'第'+(i+1)+'集$https://example.org/'+(i+1)+'.mp4');
    const c=catalog(()=>({code:1,list:[{vod_id:5,vod_name:'长剧',vod_play_from:'line',vod_play_url:episodes.join('#')}]}));
    const d=await c.detail({source:'danbo_resource_19',id:'5'});assert.equal(d.tracks[0].episodes.length,1321);
    assert.equal(d.tracks[0].episodes[1320].label,'第1321集');
});

test('an ongoing series with an open-ended release year matches an edition without a subject ID',async()=>{
    const c=catalog(()=>({code:1,list:[{vod_id:71,vod_name:'Series',type_name:'日本动漫',vod_year:'1996',vod_play_url:'E1$https://example.org/1.mp4'}]}));
    const r=await c.editions({source:'danbo_resource_19',title:'Series',year:'1996–',family:'动漫'});
    assert.equal(r.items.length,1);assert.equal(r.items[0].id,'71');
    const lib=library().library([{id:'x'},{id:'y'}],'',{},async(_,p)=>({items:[{...movie(17),year:p.source==='x'?'1996–':'1996'}],next:null,total:1}));
    await lib.fill(1);assert.equal(lib.state(1).items.length,1);
});

const quality=require('../service/quality');
const hls=(...rows)=>['#EXTM3U',...rows].join('\n');
test('quality compares playable HLS video variants, ignoring audio, iframe tracks and 8K renditions',()=>{
    const text=hls('#EXT-X-I-FRAME-STREAM-INF:RESOLUTION=7680x4320,URI="thumbs.m3u8"',
        '#EXT-X-STREAM-INF:BANDWIDTH=30000000,CODECS="mp4a.40.2"','audio/index.m3u8',
        '#EXT-X-STREAM-INF:BANDWIDTH=4000000,RESOLUTION=1920x1080','low.m3u8',
        '#EXT-X-STREAM-INF:BANDWIDTH=30000000,RESOLUTION=7680x4320','8k.m3u8',
        '#EXT-X-STREAM-INF:BANDWIDTH=9000000,AVERAGE-BANDWIDTH=7000000,RESOLUTION=3840x2160,FRAME-RATE=59.94,VIDEO-RANGE=PQ,CODECS="hvc1.2.4.L153,mp4a.40.2"','hi/index.m3u8?sig=abc');
    const best=quality.master(text,'https://example.org/title/master.m3u8');
    assert.equal(best.spec.height,2160);assert.equal(best.spec.hdr,'HDR');assert.equal(best.spec.fps,59.94);
    assert.equal(best.spec.bitrate,7000000);assert.equal(best.url,'https://example.org/title/hi/index.m3u8?sig=abc');assert(!best.adaptive);
});

test('multivariant HLS with separate audio, captions or session keys retains the full master',()=>{
    for(const tag of ['#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",NAME="original",URI="audio.m3u8"',
        '#EXT-X-SESSION-KEY:METHOD=AES-128,URI="key"','#EXT-X-DEFINE:NAME="id",VALUE="123"']){
        const best=quality.master(hls(tag,'#EXT-X-STREAM-INF:BANDWIDTH=7000000,RESOLUTION=1920x1080','video.m3u8'),'https://example.org/master.m3u8');
        assert.equal(best.spec.height,1080);assert.equal(best.url,'');assert(best.adaptive);
    }
    assert.deepEqual(quality.master(hls('#EXTINF:3,','segment.ts'),'https://example.org/media.m3u8'),{});
    assert(quality.master('not a manifest','https://example.org/m.m3u8').failed);
});

test('equal-resolution candidates use HDR, then frame rate and bitrate within the C2 decoder limits',()=>{
    const rank=(height,fps,bitrate,range)=>quality.specification({height,range,fps,bitrate}).rank;
    assert(rank(2160,24,2000000)>rank(1080,60,24000000,'PQ'));
    assert(rank(1080,24,4000000,'PQ')>rank(1080,60,8000000));
    assert(rank(1080,60,3000000)>rank(1080,24,9000000));
    assert(rank(720,24,4000000)>rank(720,24,3000000));
    assert(quality.specification({width:3840,height:2160,fps:60,codecs:'avc1.640033'}).unsupported);
    assert(!quality.specification({width:3840,height:2160,fps:120,codecs:'hvc1.2.4'}).unsupported);
    const audio=hls('#EXT-X-STREAM-INF:BANDWIDTH=600000,CODECS="mp4a.40.2"','audio.m3u8');
    assert(quality.master(audio,'https://example.org/m.m3u8').unsupported);
});

test('compares the requested episode across sources, does not rank quality from the title or episode number',async()=>{
    const t=(name,episodes)=>({name,episodes:episodes.map((label,i)=>({label,url:'https://example.org/'+i+'.mp4'}))});
    const movie={title:'4K影院',tracks:[t('VIP',['第1集','第12集']),t('1080p',['EP12']),t('another',['第2集']),t('DVD',['预告'])]};
    const q=service('quality.js',{'./catalog-net':{...require('../service/catalog-net'),cached:(k,t,f)=>f(),readDocument:async()=>{throw Error('no file header');}}});
    const res=await q.summarize(movie,'第12集');
    assert.deepEqual(Array.from(res.items,l=>[l.track,l.episode,l.quality,l.marked]),[[0,1,'',false],[1,0,'1080p',true]]);
    assert.equal(quality.episodeKey('正片'),quality.episodeKey('HD中字'));
    assert.notEqual(quality.episodeKey('正片'),quality.episodeKey('导演剪辑版'));
    assert.notEqual(quality.episodeKey('正片'),quality.episodeKey('全集'));
});

test('an advertised 4K line uses the resolution in its stream manifest and keeps its original URL for fallback',async()=>{
    const net=require('../service/catalog-net');
    const q=service('quality.js',{'./catalog-net':{...net,cached:(k,t,f)=>f(),readDocument:async u=>({url:u,body:hls(
        '#EXT-X-STREAM-INF:BANDWIDTH=2000000,RESOLUTION=1280x720','720.m3u8')})}});
    const res=await q.summarize({tracks:[{name:'4K',episodes:[{label:'正片',url:'https://example.org/m.m3u8'}]}]},'HD中字');
    const row=res.items[0];assert.equal(row.quality,'720p · 2 Mbps');assert(!row.marked);assert.equal(row.bitrate,2000000);
    assert.equal(row.master,'https://example.org/m.m3u8');assert.equal(row.url,'https://example.org/720.m3u8');
});

test('Q60R auto playback keeps a compatible bitrate ladder ahead of a fixed file', async()=>{
    const playlist='https://example.org/film.m3u8';
    const body=hls('#EXT-X-STREAM-INF:BANDWIDTH=550000,RESOLUTION=640x360','low.m3u8',
        '#EXT-X-STREAM-INF:BANDWIDTH=4700000,RESOLUTION=1920x1080','high.m3u8');
    const q=service('quality.js',{'./catalog-net':{...require('../service/catalog-net'),
        cached:(key,time,load)=>load(),readDocument:async url=>({url,body})}});
    const film={tracks:[
        {name:'自动',episodes:[{label:'正片',url:playlist}]},
        {name:'4K',spec:{width:3840,height:2160},episodes:[{label:'正片',url:'https://example.org/4k.mp4'}]},
        {name:'HD',spec:{width:1920,height:1080},episodes:[{label:'正片',url:'https://example.org/hd.mp4'}]}
    ]};
    const [adaptive,fixed,hd]=(await q.summarize(film,'正片','samsung-q60r')).items;
    assert.equal(adaptive.url,playlist);assert.equal(adaptive.adaptive,true);
    assert.ok(adaptive.rank>hd.rank && hd.rank>fixed.rank);assert.equal(fixed.url,film.tracks[1].episodes[0].url);
    const [other,uhd]=(await q.summarize(film,'正片')).items;
    assert.equal(other.url,'https://example.org/high.m3u8');assert.ok(other.rank<uhd.rank);
    const mixed=body+'\n#EXT-X-STREAM-INF:BANDWIDTH=8000000,RESOLUTION=3840x2160,CODECS="av01.0.08M"\nunsupported.m3u8';
    assert.equal(q.master(mixed,playlist,'samsung-q60r').url,'https://example.org/high.m3u8');
    const audioOnly=body+'\n#EXT-X-STREAM-INF:BANDWIDTH=64000,CODECS="mp4a.40.2"\naudio.m3u8';
    assert.equal(q.master(audioOnly,playlist,'samsung-q60r').url,'https://example.org/high.m3u8');
});

test('quality lookups discard results for previous episodes and prefer the active source only on an equal rank',async()=>{
    const env=run('app/source-choice.js',{window:{},setTimeout,clearTimeout}),calls=[],deferred=[];
    let done=false;
    const q=env.window.GarageVaultSourceChoice((method,p)=>new Promise(resolve=>{calls.push(p);deferred.push(resolve);}),()=>true,()=>done,()=>{});
    const result=(rank)=>({items:[{track:0,episode:0,rank}]});
    q.add('a',{source:'a',id:1});q.add('b',{source:'b',id:2});q.forEpisode('第1集');q.forEpisode('第2集');
    assert.equal(calls.length,3);deferred[0](result('9'));deferred[1](result('9'));await new Promise(setImmediate);
    assert.deepEqual(Array.from(q.ranked()),[]);assert.equal(calls.length,4);deferred[2](result('2'));deferred[3](result('3'));
    await new Promise(setImmediate);assert.equal(q.ranked('a')[0].key,'b');assert(!q.complete());
    q.add('c',{source:'c',id:3});deferred[4](result('3'));done=true;q.notify();await q.wait(80);
    assert.equal(q.ranked('c')[0].key,'c');assert(q.complete());
});

test('width and Dolby Vision distinguish candidates at the same nominal resolution',()=>{
    const q=quality.specification;
    assert(q({width:1920,height:1080,bitrate:2000000}).rank>q({width:1440,height:1080,bitrate:4000000}).rank);
    assert(q({width:3840,height:2160,codecs:'dvh1.05.09'}).rank>q({width:3840,height:2160,range:'PQ'}).rank);
});

test('the default audio group determines audio quality without dropping audio or claiming an unselected Atmos dub',()=>{
    const doc=hls('#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="g",NAME="Original",CHANNELS="2",DEFAULT=YES,URI="en.m3u8"',
        '#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="g",NAME="Dub",CHANNELS="16/JOC",DEFAULT=NO,URI="de.m3u8"',
        '#EXT-X-STREAM-INF:RESOLUTION=1920x1080,BANDWIDTH=4000000,AUDIO="g"','video.m3u8');
    const item=quality.master(doc,'https://example.org/m.m3u8');
    assert.match(item.spec.label,/2 声道/);assert(!item.spec.label.includes('全景声'));assert(item.adaptive);assert.equal(item.url,'');
    assert(quality.master(doc.replace('CHANNELS="2"','CHANNELS="16/JOC"'),'https://example.org/m.m3u8').spec.label.includes('杜比全景声'));
});

test('a bounded MP4 initialization header identifies only the video track, and an encrypted init is left untouched',async()=>{
    function box(type,...contents){const body=Buffer.concat(contents),head=Buffer.alloc(8);head.writeUInt32BE(body.length+8);head.write(type,4);return Buffer.concat([head,body]);}
    function trak(type,w,h){const hdr=Buffer.alloc(84),handler=Buffer.alloc(12);hdr.writeUInt32BE(w*65536,76);hdr.writeUInt32BE(h*65536,80);handler.write(type,8);
        return box('trak',box('tkhd',hdr),box('mdia',box('hdlr',handler)));}
    const bytes=box('moov',trak('soun',0,0),trak('vide',1280,720));
    assert.deepEqual(quality.mp4Size(bytes),{width:1280,height:720});assert.equal(quality.mp4Size(bytes.subarray(0,12)),null);
    const net=require('../service/catalog-net'),requests=[];
    const q=service('quality.js',{'./catalog-net':{...net,cached:(k,t,f)=>f(),readDocument:async (url,s,h,d,mode)=>{
        requests.push([url,mode]);return {url,body:mode==='header'?bytes:hls('#EXT-X-MAP:URI="init.mp4"','#EXTINF:5,','a.m4s')};}}});
    const result=await q.summarize({tracks:[{name:'line',episodes:[{label:'E1',url:'https://example.org/episode.m3u8'}]}]},'第1集');
    assert.equal(result.items[0].quality,'720p');assert.deepEqual(requests.map(r=>r[1]),[true,'header']);
    assert(!quality.master(hls('#EXT-X-KEY:METHOD=AES-128,URI="key"','#EXT-X-MAP:URI="init.mp4"'),'https://example.org/m.m3u8').init);
});

test('the player shows the actual decoded size and attributes an automatic failover to its real provider',async()=>{
    const {player:p,video:v,get}=player();const logs=[];
    p.open({urls:['https://example.org/a.mp4','https://example.org/b.mp4'],sources:['甲','乙'],lines:['主线','备线'],qualities:['1080p','720p'],
        onProgress:(pos,duration,end,index)=>logs.push([pos,index])});
    v.videoWidth=1920;v.videoHeight=1080;v.events.loadedmetadata();assert.match(get('player-source').textContent,/甲.*实播 1920×1080/);
    v.currentTime=35;v.events.timeupdate();v.events.error();await Promise.resolve();
    v.videoWidth=1280;v.videoHeight=720;v.events.loadedmetadata();v.events.playing();assert.match(get('player-source').textContent,/乙.*实播 1280×720/);
    assert.deepEqual(logs.at(-1),[35,1]);p.close();
});

const request=source=>JSON.parse(unescape(source.attrs.type.split('mediaOption=')[1]));

test('on the television an adaptive stream is asked for 4K and handed its resume point',()=>{
    const {player:p,video:v}=player({PalmSystem:{}}),saved=[];
    p.open({urls:['https://example.org/show/index.m3u8?sign=1'],specs:[{adaptive:true,bitrate:16000000}],start:95,onProgress:pos=>saved.push(pos)});
    const source=v.firstChild,asked=request(source);
    assert.equal(v.src,undefined);assert.equal(source.attrs.src,'https://example.org/show/index.m3u8?sign=1');
    assert(source.attrs.type.startsWith('application/vnd.apple.mpegurl;mediaOption='));
    assert.equal(asked.mediaTransportType,'HLS');
    assert.deepEqual({...asked.option.adaptiveStreaming},{adaptiveResolution:true,seamlessPlay:true,maxWidth:3840,maxHeight:2160,bps:{start:24000000}});
    assert.equal(asked.option.transmission.playTime.start,95000);
    // The pipeline opens on the segment that holds the resume point, so no second seek is made.
    v.events.loadedmetadata();assert.equal(v.currentTime,0);
    v.currentTime=91;v.events.playing();assert.equal(v.currentTime,91);assert.equal(saved.at(-1),91);p.close();
});

test('a television that ignores the handed start still resumes, and a plain file needs no request',()=>{
    const {player:p,video:v}=player({PalmSystem:{}});
    p.open({urls:['https://example.org/film.mp4'],start:300});
    assert.equal(request(v.firstChild).option.transmission.playTime.start,300000);
    assert.equal(request(v.firstChild).option.adaptiveStreaming,undefined);
    v.events.loadedmetadata();v.events.playing();assert.equal(v.currentTime,300);p.close();
    p.open({urls:['https://example.org/film.mp4']});assert.equal(v.firstChild,undefined);assert(v.src.endsWith('film.mp4'));p.close();
    p.open({urls:['https://example.org/film.mkv'],start:40});assert.equal(v.firstChild,undefined);
    v.events.loadedmetadata();assert.equal(v.currentTime,40);p.close();
});

test('a tuned request the set rejects is asked again plainly before the line is given up',async()=>{
    const {player:p,video:v,get}=player({PalmSystem:{}});
    p.open({urls:['https://example.org/a.m3u8','https://example.org/b.m3u8'],start:12});
    assert(p.state().tuned);v.firstChild.events.error();await Promise.resolve();
    assert(!p.state().tuned);assert.equal(v.firstChild,undefined);assert(v.src.endsWith('a.m3u8'));
    v.events.error();await Promise.resolve();
    assert(p.state().tuned);assert.equal(v.firstChild.attrs.src,'https://example.org/b.m3u8');
    v.firstChild.events.error();await Promise.resolve();v.events.loadedmetadata();assert.equal(v.currentTime,12);
    assert.equal(p.state().index,1);assert.notEqual(get('play-label').textContent,'重试');p.close();
});

test('repeated fast-forward presses gather into one seek',()=>{
    const {player:p,video:v,timers}=player();
    p.open({urls:['https://example.org/film.mp4']});v.events.loadedmetadata();v.events.playing();
    v.currentTime=100;
    for(let i=0;i<3;i++)assert(p.handleKey({keyCode:417}));
    assert.equal(v.currentTime,100);timers.at(-1)();assert.equal(v.currentTime,130);
    assert(p.handleKey({keyCode:412}));timers.at(-1)();assert.equal(v.currentTime,120);p.close();
});

test('the next episode follows after a countdown, and leaving during the handover cancels it',()=>{
    const {player:p,video:v,get}=player(),log=[];
    p.open({urls:['https://example.org/e1.mp4'],next:{label:'第2集',run:()=>log.push('next')},
        onProgress:(pos,duration,ended)=>log.push(ended?'ended':'save'),onAbort:()=>log.push('abort'),onClose:()=>log.push('close')});
    v.events.loadedmetadata();v.events.playing();v.currentTime=600;v.ended=true;v.events.ended();
    assert.equal(get('up-next').hidden,false);assert.equal(get('up-next-title').textContent,'第2集');
    assert.match(get('up-next-play').textContent,/立即播放/);
    get('up-next-play').onclick();
    assert.equal(log.at(-1),'next');assert(p.isOpen());assert.equal(p.state().phase,'handoff');assert(p.handleKey({keyCode:13}));
    p.back();assert(!p.isOpen());assert.deepEqual(log.slice(-2),['abort','close']);
    // A film with nothing after it simply stops.
    p.open({urls:['https://example.org/film.mp4']});v.events.loadedmetadata();v.ended=true;v.events.ended();
    assert.equal(get('up-next').hidden,true);assert.equal(get('play-label').textContent,'重播');p.close();
});

test('Media3 reopens a finished film on the first replay action',()=>{
    for(const requested of [true,false]) {
        const calls=[];
        const bridge={open:(...args)=>calls.push(['open',...args]),command:(...args)=>calls.push(['command',...args])};
        let update;
        const {player:p,video:v,get}=player({},(video,document,window)=>{
            const {module}=run('android/web/media3-player.js',{module:{exports:{}},document,window,Event});
            module.exports.attachPlayer(video,bridge);
            update=next=>window.androidTvPlaybackUpdate(1,0,next);
        });
        const url='https://example.org/film.mp4', playing={ready:true,playing:true,requested:true,duration:60,position:17};
        p.open({urls:[url]});
        update(playing);
        get('play-toggle').onclick();
        update({...playing,playing:false,requested:false});
        get('play-toggle').onclick();
        assert.equal(v.currentTime,17);
        assert.deepEqual(calls.slice(-2).map(call=>call.slice(0,3)),[['command',1,'pause'],['command',1,'play']]);
        update(playing);
        update({...playing,playing:false,ended:true,requested,position:60});
        assert.equal(get('play-label').textContent,'重播');
        get('play-toggle').onclick();
        assert.deepEqual(calls.slice(-2),[['open',2,url,true],['command',2,'play',0,0]]);
        assert.equal(v.currentTime,0);
        p.close();
    }
});

test('a live channel fails over to its other addresses and steps between channels',async()=>{
    const {player:p,video:v}=player(),steps=[];
    p.open({title:'一台',urls:['https://example.org/1.m3u8','https://example.org/2.m3u8'],live:true,onStep:d=>steps.push(d)});
    v.events.error();await Promise.resolve();assert(v.src.endsWith('2.m3u8'));
    v.duration=Infinity;v.events.loadedmetadata();v.events.playing();
    assert(p.handleKey({keyCode:33}));assert(p.handleKey({keyCode:34}));assert.deepEqual(steps,[1,-1]);
    assert(p.handleKey({keyCode:427}));assert(p.handleKey({keyCode:428}));assert.deepEqual(steps,[1,-1,1,-1]);
    assert(p.handleKey({keyCode:417}));assert.equal(v.currentTime,0);p.close();
});

test('a Q60R live mirror gets a full retry if no faster address starts',async()=>{
    const {player:p,video:v,advance}=player({GarageVaultPlatform:{liveMirrorWaitMs:9000}});
    p.open({live:true,urls:['https://example.org/slow.m3u8','https://example.org/other.m3u8']});
    advance(8999);assert.equal(p.state().index,0);
    advance(1);await Promise.resolve();assert.equal(p.state().index,1);
    v.events.error();await Promise.resolve();assert.equal(p.state().index,0);
    advance(15000);assert.equal(p.state().phase,'connecting');
    v.events.loadedmetadata();v.events.playing();v.currentTime=2;v.events.timeupdate();
    assert.equal(p.state().phase,'playing');p.close();
});

test('metadata and repeated waiting events cannot postpone failover or recycle stalled lines',async()=>{
    const {player:p,video:v,advance}=player();
    p.open({urls:['https://example.org/a.mp4','https://example.org/b.mp4']});
    v.events.loadedmetadata();advance(20000);v.events.waiting();advance(5000);await Promise.resolve();
    assert.equal(p.state().index,1);
    v.events.loadedmetadata();v.events.playing();advance(23000);v.events.playing();advance(2000);await Promise.resolve();
    assert.equal(p.state().phase,'error');p.close();
});

test('a frozen clock after real playback recovers from that position without a waiting event',async()=>{
    const {player:p,video:v,advance}=player();
    p.open({urls:['https://example.org/a.mp4','https://example.org/b.mp4']});
    v.events.loadedmetadata();v.events.playing();v.currentTime=32;v.events.timeupdate();
    advance(21000);v.events.timeupdate();advance(1000);await Promise.resolve();
    assert.equal(p.state().index,1);v.events.loadedmetadata();assert.equal(v.currentTime,32);
    v.paused=true;v.events.pause();advance(60000);assert.equal(p.state().phase,'paused');p.close();
});

test('single-line timeout retries and the manual retry have independent budgets',async()=>{
    const {player:p,video:v,advance}=player();let loads=0;
    v.load=()=>{if(v.src)loads++;v.currentTime=0;};
    p.open({urls:['https://example.org/a.mp4']});
    for(let i=0;i<3;i++){v.events.loadedmetadata();advance(25000);}
    assert.equal(loads,3);assert.equal(p.state().phase,'error');assert.equal(v.src,undefined);
    p.togglePlay();advance(25000);assert.equal(loads,5);p.close();
});

test('automatic fixed bitrate recovery keeps the position and a manual line choice',()=>{
    const {player:p,video:v,advance}=player();
    const movie={urls:['https://example.org/high.mp4','https://example.org/medium.mp4','https://example.org/low.mp4'],
        specs:[{bitrate:6500000},{bitrate:3100000},{bitrate:1000000}],reduceBitrateOnStall:true};
    p.open(movie);v.events.loadedmetadata();v.currentTime=21;v.events.timeupdate();advance(6100);
    assert.equal(p.state().index,2);v.events.loadedmetadata();assert.equal(v.currentTime,21);
    p.switchLine(0);v.events.loadedmetadata();v.currentTime=22;v.events.timeupdate();advance(6100);
    assert.equal(p.state().index,0);p.close();
});

test('a short native checkpoint is preserved when the pipeline initially reports zero',()=>{
    const {player:p,video:v}=player({PalmSystem:{}}),saved=[];
    p.open({urls:['https://example.org/show.mp4'],start:8,onProgress:n=>saved.push(n)});
    v.events.loadedmetadata();v.events.timeupdate();v.events.playing();
    assert.equal(v.currentTime,8);assert(!saved.includes(0));p.close();
});

test('a measured fixed HLS rendition keeps its own native size and can still resume',async()=>{
    const {player:p,video:v,get}=player({PalmSystem:{}});
    const item={urls:['https://example.org/known.m3u8'],specs:[{width:1920,height:1080,adaptive:false}]};
    p.open(item);assert.equal(v.firstChild,undefined);assert.equal(v.src,item.urls[0]);
    v.videoWidth=1920;v.videoHeight=1080;v.events.loadedmetadata();
    assert.equal(get('player-source').textContent,'实播 1920×1080');p.close();
    p.open({...item,start:40});const options=request(v.firstChild).option;
    assert.equal(options.transmission.playTime.start,40000);assert.equal(options.adaptiveStreaming,undefined);p.close();
});

test('adaptive HLS keeps the measured maximum and identifies the pipeline output size',()=>{
    const {player:p,video:v,get}=player({PalmSystem:{}});
    p.open({urls:['https://example.org/adaptive.m3u8'],specs:[{width:1280,height:720,adaptive:true}]});
    const cap=request(v.firstChild).option.adaptiveStreaming;assert.equal(cap.maxWidth,1280);assert.equal(cap.maxHeight,720);
    v.videoWidth=1280;v.videoHeight=720;v.events.loadedmetadata();assert.equal(get('player-source').textContent,'管线输出 1280×720');p.close();
});

test('the in-player episode picker can reach the last episode from the first group',()=>{
    const {player:p,get}=player(),selected=[];
    p.open({urls:['https://example.org/e1.mp4'],episodes:{labels:Array.from({length:1321},(_,i)=>'第'+(i+1)+'集'),index:0},onEpisode:i=>selected.push(i)});
    get('episodes-open').onclick();get('panel-list').kids[0].onclick();
    assert.equal(get('panel-list').kids.length,28);get('panel-list').kids.at(-1).onclick();
    const final=get('panel-list').kids.at(-1);assert.equal(final.firstChild.textContent,'第1321集');final.onclick();
    assert.deepEqual(selected,[1320]);p.close();
});

function backdropHarness(lookup=async()=>({url:''})) {
    const timers=new Map(),images=[];let seq=0;
    const stage={dataset:{},replaceChildren(image){this.image=image;}};
    class Image {
        constructor() {images.push(this);this.naturalWidth=1280;this.naturalHeight=720;}
        removeAttribute(){this.src='';}
    }
    const {window}=run('app/backdrop.js',{window:{},Image,
        setTimeout:(fn,ms)=>{const id=++seq;timers.set(id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id)});
    function settle(){for(const [id,t] of [...timers])if(t.ms<=150){timers.delete(id);t.fn();}}
    function feature(id,still) {
        const img={src:'poster-'+id,complete:true,naturalWidth:400,naturalHeight:600,cloneNode(){return {src:this.src,removeAttribute(){}};}};
        return {movie:{id,still},source:'douban',img};
    }
    return {bg:window.GarageVaultBackdrop(stage,lookup),stage,images,settle,feature};
}

test('a late backdrop and a late poster cannot replace the newer focused film',async()=>{
    const h=backdropHarness(),a=h.feature('36847425'),b=h.feature('37018308');
    h.bg.select(a);h.settle();const arrivedLate=h.images[0].onload;
    h.bg.select(b);h.settle();h.images[1].onload();await new Promise(setImmediate);
    arrivedLate();h.bg.poster(a);
    assert.equal(h.stage.dataset.work,'douban/37018308');assert.equal(h.stage.image.src,'backdrops/37018308.webp');
    h.bg.clear();assert.equal(h.stage.image,undefined);
});

test('quickly passed titles start no image requests and missing stills keep the selected poster',async()=>{
    const calls=[],h=backdropHarness(async id=>{calls.push(id);return {url:''};});
    h.bg.select(h.feature('111','passed'));h.bg.select(h.feature('222','portrait'));h.settle();
    assert.equal(h.images.length,1);assert.equal(h.images[0].src,'portrait');
    h.images[0].naturalWidth=400;h.images[0].onload();await new Promise(setImmediate);
    assert.deepEqual(calls,['222']);assert.equal(h.stage.image.src,'poster-222');assert.equal(h.stage.image.className,'poster-fallback');
});

test('leaving a page during an artwork lookup releases the screen and ignores its result',async()=>{
    let finish;const h=backdropHarness(()=>new Promise(r=>finish=r));
    h.bg.select(h.feature('777'));h.settle();h.bg.clear();finish({url:'old-result'});await new Promise(setImmediate);
    assert.equal(h.images.length,0);assert.equal(h.stage.dataset.work,undefined);
});

test('archive artwork stays separate from portraits and matching requires one exact external ID',async()=>{
    const {subject}=require('../service/discovery-data');
    const item=subject({id:'777',title:'电影',pic:{large:'https://example.org/portrait.jpg'},photos:['','https://example.org/still.jpg']});
    assert.equal(item.picture,'https://example.org/portrait.jpg');assert.equal(item.still,'https://example.org/still.jpg');
    const net=require('../service/catalog-net');let ids=['tt1234567'],calls=0;
    const d=service('discovery.js',{'./catalog-net':{...net,cached:(k,t,fn)=>fn(),readDocument:async address=>{
        calls++;assert.match(new URL(address).searchParams.get('query'),/P4529 "777"/);
        return {body:JSON.stringify({results:{bindings:ids.map(value=>({imdb:{value}}))}})};
    }}});
    assert.equal((await d.backdrop({subject:'bad'})).url,'');assert.equal(calls,0);
    assert.equal((await d.backdrop({subject:'777'})).url,'https://images.metahub.space/background/medium/tt1234567/img');
    ids.push('tt2345678');assert.equal((await d.backdrop({subject:'777'})).url,'');
});

test('TCL retains the adaptive master, Z7X picks 1080p and webOS picks its highest compatible variant', () => {
    const {master} = require('../service/quality');
    const base = 'https://example.org/master.m3u8';
    const body = ['#EXTM3U', '#EXT-X-STREAM-INF:BANDWIDTH=8000000,RESOLUTION=3840x2160', '4k.m3u8',
        '#EXT-X-STREAM-INF:BANDWIDTH=4000000,RESOLUTION=1920x1080', 'hd.m3u8'].join('\n');
    const tcl=master(body,base,'tcl-65a400-pro');
    assert.equal(tcl.adaptive,true);
    assert.equal(tcl.url,'');
    assert.equal(tcl.spec.height,2160);
    assert.equal(master(body,base,'xgimi-z7x').url, 'https://example.org/hd.m3u8');
    assert.equal(master(body,base).url, 'https://example.org/4k.m3u8');
    assert.equal(master(body.split('\n').slice(0,3).join('\n'),base,'xgimi-z7x').spec.height, 2160);
});

test('universal Android TV ranks sources for the active display and preserves every HLS master', () => {
    const {master, specification} = require('../service/quality');
    const url = 'https://example.org/master.m3u8';
    const manifest = ['#EXTM3U', ...[720,1080,2160].flatMap(height => [
        '#EXT-X-STREAM-INF:BANDWIDTH=8000000,RESOLUTION=' + height*16/9 + 'x' + height,
        height + '.m3u8'
    ])].join('\n');
    for (const height of [720,1080,2160]) {
        const stream = master(manifest, url, 'android-tv', height);
        assert.equal(stream.spec.height, height);
        assert.equal(stream.adaptive, true);
        assert.equal(stream.url, '');
    }
    // An SD output can scale down the smallest track. Media3 decides decoder support.
    assert.equal(master(manifest, url, 'android-tv', 480).spec.height, 720);
    assert.equal(specification({width:3840,height:2160,fps:60,codecs:'avc1'}, 'android-tv', 2160).unsupported, false);
});

test('Vidda R55 keeps the adaptive master for its 4K panel even on a 1080p desktop', () => {
    const {master, specification} = require('../service/quality');
    const profile = 'hisense-55v1kd-r';
    const body = ['#EXTM3U',
        '#EXT-X-STREAM-INF:BANDWIDTH=20000000,RESOLUTION=7680x4320', '8k.m3u8',
        '#EXT-X-STREAM-INF:BANDWIDTH=8000000,RESOLUTION=3840x2160,FRAME-RATE=60,CODECS="avc1.640034"', '4k.m3u8',
        '#EXT-X-STREAM-INF:BANDWIDTH=4000000,RESOLUTION=1920x1080', 'hd.m3u8'].join('\n');
    const stream = master(body, 'https://example.org/master.m3u8', profile, 1080);
    assert.equal(stream.spec.height, 2160);
    assert.equal(stream.adaptive, true);
    assert.equal(stream.url, '');
    assert.equal(specification({width:4096, height:2160}, profile).unsupported, true);
    assert.equal(specification({width:3840, height:1608}, profile).unsupported, false);
});

test('a retired provider cannot be browsed, matched, probed or reopened from its old ID',async()=>{
    const c=catalog(()=>assert.fail('retired source made a network request')),p={source:'git_ikun',id:'42',title:'影片'};
    const ids=Array.from(c.sources().sites,s=>s.id);
    assert(!ids.includes(p.source));assert(ids.includes('xigua'));assert(ids.includes('archive_chinese_films'));assert(ids.includes('loc_screening_room'));
    for(const method of ['browse','sourcePage','editions','detail','streamQuality','poster'])
        await assert.rejects(c[method](p),/找不到这个片源/);
});

test('the Chinese selection searches partial Chinese titles and limits details to its selected films',async()=>{
    const site=require('../service/sources.json').sites.find(s=>s.id==='archive_chinese_films');
    const net=require('../service/catalog-net');let query;
    const a=service('archive.js',{'./catalog-net':{...net,cached:(k,t,load)=>load(),readDocument:async url=>{
        query=new URL(url).searchParams.get('q');
        return {body:JSON.stringify({response:{numFound:1,docs:[{identifier:'street_angel',title:'Street Angel (馬路天使)',year:1937}]}})};
    }}});
    const page=await a.page(site,{query:'马路',filters:{area:'中国大陆',kind:'电影'}});
    assert.match(query,/OR identifier:\("street_angel"\)/);
    assert.equal(page.items[0].title,'马路天使');assert.equal(page.items[0].area,'中国大陆');
    assert.equal((await a.editions(site,{title:'马路天使',year:'1937',family:'电影'})).confirmed,true);
    assert.equal((await a.editions(site,{title:'马路天使',year:'2025'})).items.length,0);
    await assert.rejects(a.detail(site,{id:'another-film'}),/编号无效/);
});

test('screening room films can be found by either title, filtered and opened on a native MP4 line',async()=>{
    const c=require('../service/catalog'),source='loc_screening_room';
    for(const query of ['火车大','train robbery']){
        const page=await c.sourcePage({source,query,filters:{area:'美国',kind:'电影',year:'更早'}});
        assert.deepEqual(page.items.map(r=>r.title),['火车大劫案']);
    }
    assert.equal((await c.editions({source,title:'火车大劫案',year:'1978'})).items.length,0);
    const d=await c.detail({source,id:'00694220'});
    assert.match(d.tracks[0].episodes[0].url,/^https:\/\/tile\.loc\.gov\/.+\.mp4$/);
    assert.equal(d.tracks[0].spec.width,1920);
    await assert.rejects(c.detail({source,id:'unknown'}),/没有收录/);
});
