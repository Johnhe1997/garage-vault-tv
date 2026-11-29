(() => {
    const old = 'git_ikun', active = 'danbo_resource_32', title = '片源升级测试剧';
    const movie = {id:'9876',title,year:'2023',family:'剧集',kind:'国产剧'};
    const saved = {source:old,movie,episode:'第02集',track:'旧线路',position:66,duration:2700};
    const get = key => JSON.parse(localStorage.getItem('danbo.'+key) || '[]');
    const other = key => get(key).filter(r => r.movie.title !== title);
    const set = (key,list) => localStorage.setItem('danbo.'+key,JSON.stringify(list));
    const previousCatalog = GarageVaultPlatform.catalog;
    window.retiredTest = {
        seed() {
            set('favorites',[{source:old,movie},...other('favorites')]);
            set('history',[saved,...other('history')]);
        },
        stored() { return ['favorites','history'].every(key => get(key).some(r => r.source===old && r.movie.title===title)); },
        updated() {
            const rows = get('history').filter(r => r.movie.title===title);
            return rows.length===1 && rows[0].source===active && rows[0].movie.id==='42' && rows[0].position===72;
        },
        clean() { ['favorites','history'].forEach(key => set(key,other(key))); },
        retiredCalls:[],
        connect() {
            const replacement = Object.assign({},movie,{id:'42',match:true,playable:true});
            const url = 'https://example.org/episode2.mp4';
            GarageVaultPlatform.catalog = (method,p) => {
                if(p.source===old) retiredTest.retiredCalls.push(method);
                if(method==='editions' && p.title===title) return {items:p.source===active ? [replacement] : []};
                if(p.source===active && p.id==='42') {
                    if(method==='detail') return Object.assign({},replacement,{tracks:[{name:'新线路',episodes:[
                        {label:'EP01',url:'https://example.org/episode1.mp4'},{label:'EP02',url}]}]});
                    if(method==='streamQuality') return {items:p.episode==='第02集' || p.episode==='EP02' ?
                        [{track:0,episode:1,label:'EP02',name:'新线路',url,rank:'1'}] : []};
                }
                return previousCatalog(method,p);
            };
            GarageVaultPlayer.open = config => {
                retiredTest.opened=config.start===66 && config.urls[0]===url && config.episodes.index===1;
                config.onProgress(72,2700,false,0);
            };
        }
    };
})();
