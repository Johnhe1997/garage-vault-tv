'use strict';

// Build the installable package without the LG command-line tools:  node tools/package.js
// The result has the same layout that `ares-package app service -o dist` produces. The source
// files are packed as written, so what runs on the television is exactly what is in this folder.
const fs=require('fs');
const path=require('path');
const zlib=require('zlib');
const crypto=require('crypto');

const root=path.join(__dirname,'..');
const app=JSON.parse(fs.readFileSync(path.join(root,'app','appinfo.json'),'utf8'));
const service=JSON.parse(fs.readFileSync(path.join(root,'service','package.json'),'utf8'));
if(app.version!==service.version)throw Error('应用版本 '+app.version+' 与服务版本 '+service.version+' 不一致。');
if(!service.name.startsWith(app.id+'.'))throw Error('服务名必须以应用 ID 开头。');

// Fixed archive timestamps allow the tagged sources to reproduce the published bytes.
const timestamp=0;
function octal(value,length) {return value.toString(8).padStart(length-1,'0')+'\0';}
function entry(name,body) {
    const directory=body===null,header=Buffer.alloc(512);
    let short=name,prefix='';
    if(Buffer.byteLength(short)>100) {
        const cut=name.lastIndexOf('/',Buffer.byteLength(name)-Math.min(100,Buffer.byteLength(name))+154);
        prefix=name.slice(0,cut);short=name.slice(cut+1);
        if(Buffer.byteLength(short)>100 || Buffer.byteLength(prefix)>155)throw Error('路径过长：'+name);
    }
    header.write(short,0,100);
    header.write(octal(directory?0o755:0o644,8),100);header.write(octal(0,8),108);header.write(octal(0,8),116);
    header.write(octal(directory?0:body.length,12),124);header.write(octal(timestamp,12),136);
    header.write('        ',148);header.write(directory?'5':'0',156);
    header.write('ustar\0'+'00',257);header.write(prefix,345,155);
    let sum=0;
    for(const byte of header)sum+=byte;
    header.write(sum.toString(8).padStart(6,'0')+'\0 ',148);
    if(directory)return [header];
    return [header,body,Buffer.alloc((512-body.length%512)%512)];
}
function archive(entries) {
    return zlib.gzipSync(Buffer.concat([...entries.flatMap(([name,body])=>entry(name,body)),Buffer.alloc(1024)]),{level:9});
}
function files(directory,base='') {
    const out=[];
    for(const item of fs.readdirSync(directory,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)) {
        if(item.name==='.DS_Store' || item.name.startsWith('._') || item.name==='node_modules')continue;
        const relative=base+item.name,full=path.join(directory,item.name);
        if(item.isDirectory())out.push([relative+'/',null],...files(full,relative+'/'));
        else if(item.isFile())out.push([relative,fs.readFileSync(full)]);
    }
    return out;
}

const places={app:'usr/palm/applications/'+app.id+'/',service:'usr/palm/services/'+service.name+'/',package:'usr/palm/packages/'+app.id+'/'};
const manifest=Buffer.from(JSON.stringify({id:app.id,version:app.version,app:app.id,services:[service.name]},null,2)+'\n');
const data=[['usr/',null],['usr/palm/',null],['usr/palm/applications/',null],['usr/palm/packages/',null],['usr/palm/services/',null],
    [places.app,null],[places.package,null],[places.service,null],
    ...files(path.join(root,'app')).map(([name,body])=>[places.app+name,body]),
    [places.package+'packageinfo.json',manifest],
    ...files(path.join(root,'service')).map(([name,body])=>[places.service+name,body])];
const size=data.reduce((total,[,body])=>total+(body ? body.length : 0),0);
const control=Buffer.from(['Package: '+app.id,'Version: '+app.version,'Section: misc','Priority: optional','Architecture: all',
    'Installed-Size: '+size,'Maintainer: N/A <nobody@example.com>','Description: Garage Vault for LG webOS',
    'webOS-Package-Format-Version: 2','webOS-Packager-Version: x.y.x',''].join('\n'));

function member(name,body) {
    const header=Buffer.from(name.padEnd(16)+String(timestamp).padEnd(12)+'0'.padEnd(6)+'0'.padEnd(6)+'100644'.padEnd(8)+String(body.length).padEnd(10)+'`\n');
    return [header,body,Buffer.alloc(body.length%2,'\n')];
}
const ipk=Buffer.concat([Buffer.from('!<arch>\n'),...member('debian-binary',Buffer.from('2.0\n')),
    ...member('control.tar.gz',archive([['control',control]])),...member('data.tar.gz',archive(data))]);
const outputDir=process.argv[2] ? path.resolve(process.argv[2]) : path.join(root,'dist');
const output=path.join(outputDir,'garage-vault-tv_'+app.version+'_all.ipk');
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,ipk);
console.log(path.relative(root,output));
console.log(data.filter(([,body])=>body).length+' 个文件，'+ipk.length+' 字节');
console.log('SHA-256 '+crypto.createHash('sha256').update(ipk).digest('hex'));
