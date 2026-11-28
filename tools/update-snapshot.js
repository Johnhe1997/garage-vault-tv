'use strict';

// Generate the in-package catalog for a date published by the data archive.
const fs=require('fs');
const path=require('path');
const {decks,archiveUrl,parseArchive}=require('../service/discovery-data');
const {readDocument}=require('../service/catalog-net');

async function build() {
    const day=process.argv[2];
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day || '')) throw Error('请指定已发布的榜单日期，例如 2026-11-28。');
    const keys=Object.keys(decks), all={};
    async function collect(key) {
        const doc=await readDocument(archiveUrl(key,day.replace(/-/g,'')),true);
        all[key]=parseArchive(JSON.parse(doc.body));
        console.log(key,all[key].items.length,all[key].asOf);
    }
    for (let i=0;i<keys.length;i+=3) await Promise.all(keys.slice(i,i+3).map(collect));
    const output={decks:{},subjects:{}};
    for (const key of keys) {
        const {items,asOf}=all[key], ids=[], variants={};
        for (const row of items) {
            ids.push(row.id);
            if (!output.subjects[row.id]) output.subjects[row.id]=row;
            else {
                const delta=Object.fromEntries(Object.entries(row).filter(([field,v])=>output.subjects[row.id][field]!==v));
                if (Object.keys(delta).length) variants[row.id]=delta;
            }
        }
        output.decks[key]={asOf,ids,variants};
    }
    const dest=path.join(__dirname,'../service/discovery-seed.json');
    const temp=dest+'.'+process.pid+'.new';
    try {fs.writeFileSync(temp,JSON.stringify(output)+'\n');fs.renameSync(temp,dest);}
    finally {if(fs.existsSync(temp))fs.unlinkSync(temp);}
}
build().catch(e=>{console.error(e.message);process.exitCode=1;});
