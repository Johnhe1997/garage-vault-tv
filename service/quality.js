'use strict';

const {URL}=require('url');
const {publicHttp,readDocument,cached}=require('./catalog-net');

const probeSlots=4,waiters=[];
let running=0;
async function readMedia(url,deadline,mode=true) {
    if(running>=probeSlots) {
        if(waiters.length>=24)throw Error('画质比较繁忙');
        await new Promise(resolve=>waiters.push(resolve));
    } else running++;
    try {return await readDocument(url,true,0,deadline,mode);}
    finally {if(waiters.length)waiters.shift()();else running--;}
}

function number(value,max) {
    const n=Number(value);
    return Number.isFinite(n) && n>0 && n<=max ? n : 0;
}
function specification(raw={},profile,displayHeight=0) {
    const width=number(raw.width,32768),height=number(raw.height,32768);
    const fps=number(raw.fps,1000),bitrate=number(raw.bitrate,1000000000);
    const codecs=String(raw.codecs || ''),range=String(raw.range || '').toUpperCase();
    const hdr=/\b(?:dvh1|dvhe|dva1|dvav)\b/i.test(codecs)?'杜比视界':range==='PQ'?'HDR':range==='HLG'?'HLG':'';
    const avc=/\bavc[13]\b/i.test(codecs),sixty=hdr==='杜比视界' || /\b(?:av01|vp09|vp9)\b/i.test(codecs);
    const q60r=profile==='samsung-q60r';
    const maxFps=q60r ? (avc && width>3840 ? 30 : 60) : avc ? (width>1920 || height>1080?30:60) : sixty ? 60 : 120;
    // The R55 has a 4K panel. Leave codec and frame-rate decisions to Media3 on each firmware.
    const unsupported=profile==='hisense-55v1kd-r' ? width>3840 || height>2160 :
        profile!=='android-tv' && (q60r && /\b(?:av01|dvh1|dvhe|dva1|dvav|dts[cehl])\b/i.test(codecs) || width>4096 || height>2160 || fps>maxFps+.1 || /\b(?:vvc1|vvi1|theora)\b/i.test(codecs));
    // Scope films can have fewer than 2160 picture lines in a full-width 4K frame.
    const resolution=Math.max(height,Math.min(2160,Math.round(width*9/16)));
    const channels=number(raw.channels,32),atmos=!!raw.atmos;
    const pixels=height*(width || Math.round(height*16/9));
    const bits=[resolution,Math.round(pixels/100),hdr==='杜比视界'?2:hdr?1:0,Math.round(fps*100),atmos?1:0,channels,Math.round(bitrate/1000)];
    // Prefer a known stream within the projector's native display resolution.
    if(profile==='xgimi-z7x')bits.unshift(resolution>0 && resolution<=1080 ? 1 : 0);
    if(profile==='android-tv' && displayHeight>0) {
        const fits=resolution>0 && resolution<=displayHeight;
        bits.unshift(fits ? 2 : resolution ? 1 : 0, resolution>displayHeight ? 32768-resolution : 0);
    }
    const rank=(unsupported?'0':'2')+bits.map(n=>String(n).padStart(8,'0')).join('');
    const label=[width && height && Math.abs(height-resolution)>16 ? width+'×'+height : height?height+'p':'',
        hdr,fps?Number(fps.toFixed(2))+' fps':'',atmos?'杜比全景声':channels?channels+' 声道':'',bitrate>=100000?Number((bitrate/1000000).toFixed(1))+' Mbps':''].filter(Boolean).join(' · ');
    return {width,height,fps,bitrate,hdr,rank,label,unsupported};
}
function declared(name) {
    const s=String(name || '').normalize('NFKC');
    const p=s.match(/(?:^|[^\da-z])(4320|2160|1440|1080|720|576|540|480|360|240)p(?:\d{2})?(?![a-z\d])/i);
    if(p)return {height:Number(p[1])};
    const k=s.match(/(?:^|[^\da-z])([48])k(?![a-z\d])/i);
    return k ? {height:Number(k[1])*540} : {};
}
function attributes(line) {
    const fields={};
    for(const m of line.matchAll(/(?:^|,)([A-Z0-9-]+)=("[^"]*"|[^,]*)/g))fields[m[1]]=m[2].replace(/^"|"$/g,'');
    return fields;
}
function master(body,base,profile,displayHeight) {
    const lines=body.trim().split(/\r?\n/).map(x=>x.trim());
    if(lines[0]!=='#EXTM3U')return {failed:true};
    const dependent=lines.some(l=>/^#EXT-X-(?:MEDIA:|SESSION-KEY:|DEFINE:|CONTENT-STEERING:|SESSION-DATA:)/.test(l));
    const groups=new Map();
    for(const line of lines)if(line.startsWith('#EXT-X-MEDIA:')) {
        const a=attributes(line.slice(13));
        if(a.TYPE==='AUDIO' && a['GROUP-ID']) {
            const group=groups.get(a['GROUP-ID']) || [];group.push(a);groups.set(a['GROUP-ID'],group);
        }
    }
    const videoRates=new Set();
    let spec=null,variantCount=0,best=null,allCompatible=true;
    for(const line of lines) {
        if(line.startsWith('#EXT-X-STREAM-INF:')) {spec=attributes(line.slice(18));continue;}
        if(!spec || !line || line[0]==='#')continue;
        const a=spec;spec=null;
        const uri=publicHttp(line,base);
        if(!uri){allCompatible=false;continue;}
        variantCount++;
        const size=/^(\d+)x(\d+)$/i.exec(a.RESOLUTION || '');
        if(!size && a.CODECS && !/(?:avc[13]|hvc1|hev1|dvh[1e]|dvhe|av01|vp0?[89]|mp4v|vvc1|vvi1)/i.test(a.CODECS)) {
            allCompatible=false;continue;
        }
        const audio=groups.get(a.AUDIO) || [],primary=audio.find(r=>r.DEFAULT==='YES') || (audio.length===1?audio[0]:null);
        const channels=(primary?.CHANNELS || '').split('/');
        const q=specification({width:size?.[1],height:size?.[2],fps:a['FRAME-RATE'],channels:channels[0],atmos:channels.includes('JOC'),
            bitrate:Number(a['AVERAGE-BANDWIDTH']) || a.BANDWIDTH,codecs:a.CODECS,range:a['VIDEO-RANGE']},profile,displayHeight);
        if(q.unsupported){allCompatible=false;continue;}
        if(q.bitrate)videoRates.add(q.bitrate);
        const adaptive=profile==='tcl-65a400-pro' || profile==='hisense-55v1kd-r' || profile==='android-tv' || dependent || !!(a.AUDIO || a.VIDEO || a.SUBTITLES || a['CLOSED-CAPTIONS'] && a['CLOSED-CAPTIONS']!=='NONE' || line.includes('{$'));
        if(!best || q.rank>best.spec.rank)best={spec:q,url:adaptive?'':uri,adaptive};
    }
    // AVPlay can reduce bandwidth only when it receives the master playlist.
    // Keep a compatible child when another rendition exceeds this TV's decoder.
    if(best && profile==='samsung-q60r' && allCompatible && videoRates.size>1)
        return {spec:best.spec,url:'',adaptive:true,adaptiveBitrate:true};
    if(best)return best;
    if(variantCount || lines.some(l=>l.startsWith('#EXT-X-I-FRAME-STREAM-INF:')))return {unsupported:true};
    const init=lines.find(l=>l.startsWith('#EXT-X-MAP:'));
    if(init && !lines.some(l=>l.startsWith('#EXT-X-KEY:') && !l.includes('METHOD=NONE'))) {
        const a=attributes(init.slice(11));
        if(a.URI && (!a.BYTERANGE || /^\d+(?:@0)?$/.test(a.BYTERANGE)))return {init:publicHttp(a.URI,base)};
    }
    return {};
}
// Read the video track's display dimensions from a fast-start MP4 or fMP4 init.
function mp4Size(bytes) {
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
    function fourCC(at) {return String.fromCharCode(bytes[at],bytes[at+1],bytes[at+2],bytes[at+3]);}
    function boxes(start,end) {
        const result=[];
        for(let i=start;i+8<=end;) {
            const length=view.getUint32(i),type=fourCC(i+4);
            if(length<8)break;
            const last=Math.min(i+length,end);
            result.push({type,start:i+8,end:last,full:i+length<=end});
            i=last;
        }
        return result;
    }
    const moov=boxes(0,bytes.length).find(b=>b.type==='moov');
    if(!moov)return null;
    for(const track of boxes(moov.start,moov.end).filter(b=>b.type==='trak')) {
        const children=boxes(track.start,track.end);
        const header=children.find(b=>b.type==='tkhd' && b.full && b.end-b.start>=84),media=children.find(b=>b.type==='mdia');
        if(!header || !media)continue;
        const handler=boxes(media.start,media.end).find(b=>b.type==='hdlr' && b.end-b.start>=12);
        if(!handler || fourCC(handler.start+8)!=='vide')continue;
        const width=view.getUint32(header.end-8)>>>16,height=view.getUint32(header.end-4)>>>16;
        if(width && height)return {width,height};
    }
    return null;
}
async function fileSize(url,deadline) {
    return cached('media-header:'+url,300000,async()=>{
        try{return mp4Size((await readMedia(url,deadline,'header')).body);}catch(_){return null;}
    },Boolean);
}
async function inspect(url,deadline,profile,displayHeight) {
    return cached('media-quality:'+(profile || '')+':'+displayHeight+':'+url,300000,async()=>{
        try {
            const doc=await readMedia(url,deadline),p=master(doc.body,doc.url,profile,displayHeight);
            if(p.init){const size=await fileSize(p.init,deadline);if(size)p.spec=specification(size,profile,displayHeight);}
            return p;
        } catch(_){return {failed:true};}
    },r=>!r.failed);
}

// Episode numbers and dates are identities. Only conventional single-film labels are aliases.
function episodeKey(value) {
    const s=String(value || '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,'');
    const e=s.match(/^(?:第0*(\d+)[集话話期]|(?:ep(?:isode)?|e)0*(\d+)|0*(\d+))$/);
    if(e)return 'episode:'+Number(e[1] || e[2] || e[3]);
    if(/^(正片|全片|播放|电影|電影|fullmovie|(?:hd|bd|dvd|sd|蓝光|高清|超清|标清|4k|[0-9]{3,4}p)(?:国英双语|中英双字|中字|国语|高清|标清|超清|原声|完整版|高清版)*|正片(?:中字|高清|国语))$/.test(s))return 'feature';
    return s;
}
function selectEpisode(track,wanted) {
    if(!wanted)return 0;
    let i=track.episodes.findIndex(e=>e.label===wanted);
    if(i<0){const k=episodeKey(wanted);i=track.episodes.findIndex(e=>episodeKey(e.label)===k);}
    return i;
}
async function summarize(data,wanted,profile,displayHeight=0) {
    const tracks=(data.tracks || []).filter(t=>t.episodes.length),target=wanted || tracks[0]?.episodes[0].label || '';
    const items=[],deadline=Date.now()+6500;
    for(const [track,t] of tracks.entries()) {
        const episode=selectEpisode(t,target);if(episode<0)continue;
        const e=t.episodes[episode],q=specification(t.spec || declared(t.name+' '+e.label),profile,displayHeight);
        items.push({track,episode,label:e.label,name:t.name,edition:e.edition || '',url:e.url,spec:q,marked:!t.spec && !!q.height,direct:e.direct!==false});
    }
    let cursor=0;
    async function worker() {
        while(cursor<items.length) {
            const item=items[cursor++];
            const path=new URL(item.url).pathname,until=Math.min(deadline,Date.now()+4500);
            if(Date.now()>=deadline)continue;
            if(!/\.m3u8$/i.test(path)) {
                if((!item.spec.height || item.marked) && /\.(?:mp4|m4v|mov)$/i.test(path)) {
                    const size=await fileSize(item.url,until);
                    if(size){item.spec=specification(size,profile,displayHeight);item.marked=false;}
                }
                continue;
            }
            const p=await inspect(item.url,until,profile,displayHeight);
            if(p.failed){item.failed=true;continue;}
            if(p.unsupported){item.spec.unsupported=true;continue;}
            if(p.spec) {
                if(!p.spec.height && item.spec.height) {
                    const hint=item.spec;
                    item.spec=specification({height:hint.height,width:hint.width,fps:p.spec.fps || hint.fps,bitrate:p.spec.bitrate},profile,displayHeight);
                } else {item.spec=p.spec;item.marked=false;}
                item.adaptive=!!p.adaptive;
                item.adaptiveBitrate=!!p.adaptiveBitrate;
                if(p.url && p.url!==item.url){item.master=item.url;item.url=p.url;}
            }
        }
    }
    await Promise.all([worker(),worker()]);
    function lineRank(item) {
        const status=item.spec.unsupported?'0':item.failed?'1':'2';
        let preference='';
        if(profile==='samsung-q60r') {
            const fixedHD=item.spec.height>0 && item.spec.height<=1080;
            preference=item.adaptiveBitrate?'2':fixedHD?'1':'0';
        }
        return status+(item.direct?'1':'0')+preference+item.spec.rank.slice(1);
    }
    return {items:items.map(i=>({track:i.track,episode:i.episode,label:i.label,name:i.name,edition:i.edition,
        url:i.url,master:i.master || '',rank:lineRank(i),
        quality:i.spec.label,width:i.spec.width,height:i.spec.height,bitrate:i.spec.bitrate || 0,
        marked:!!i.marked,adaptive:!!i.adaptive,unsupported:!!i.spec.unsupported,failed:!!i.failed}))};
}
module.exports={summarize,master,episodeKey,specification,mp4Size};
