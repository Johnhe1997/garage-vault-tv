'use strict';

// Open the television interface in a desktop browser:  node tools/preview.js [port]
// The page is served from app/ and its catalogue calls go to the same service code the
// television runs, so lists, title pages and playback behave as they do on the set.
const http=require('http');
const fs=require('fs');
const path=require('path');
const catalog=require('../service/catalog');

const root=path.join(__dirname,'..','app');
const port=Number(process.argv[2]) || 8787;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
    '.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.json':'application/json; charset=utf-8'};
const bridge=`window.WebOSServiceBridge=class {
  call(uri,body) {
    const method=uri.slice(uri.lastIndexOf('/')+1);
    fetch('/__luna/'+method,{method:'POST',body}).then(r=>r.text()).then(text=>{
      if(!this.cancelled && this.onservicecallback)this.onservicecallback(text);
    }).catch(error=>{
      if(!this.cancelled && this.onservicecallback)this.onservicecallback(JSON.stringify({returnValue:false,errorText:error.message}));
    });
  }
  cancel() {this.cancelled=true;}
};`;

http.createServer((request,response)=>{
    let url,name;
    try {
        url=new URL(request.url,'http://localhost');
        name=url.pathname==='/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
        if(name.includes('\0'))throw Error();
    } catch (_) {response.writeHead(400);response.end('Invalid path');return;}
    if(url.pathname.startsWith('/__luna/')) {
        if(request.method!=='POST') {response.writeHead(405,{Allow:'POST'});response.end();return;}
        const method=url.pathname.slice(8);
        const chunks=[];let size=0;
        request.on('data',chunk=>{
            if(response.writableEnded)return;
            size+=chunk.length;
            if(size>65536) {chunks.length=0;response.writeHead(413);response.end();return;}
            chunks.push(chunk);
        });
        request.on('end',()=>{
            if(response.writableEnded)return;
            const body=Buffer.concat(chunks).toString('utf8');
            const reply=data=>{response.writeHead(200,{'Content-Type':types['.json']});response.end(JSON.stringify(data));};
            if(!Object.prototype.hasOwnProperty.call(catalog,method))return reply({returnValue:false,errorText:'没有这个方法。'});
            Promise.resolve().then(()=>catalog[method](body ? JSON.parse(body) : {})).then(
                data=>reply({returnValue:true,data}),
                error=>reply({returnValue:false,errorCode:1,errorText:error.message || '片源暂时不可用。'}));
        });
        return;
    }
    if(url.pathname==='/__bridge.js') {
        response.writeHead(200,{'Content-Type':types['.js']});response.end(bridge);return;
    }
    const file=path.join(root,name);
    if(!file.startsWith(root+path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
        response.writeHead(404);response.end('Not found');return;
    }
    let data=fs.readFileSync(file);
    if(name==='index.html')data=Buffer.from(String(data).replace('<script defer src="ui.js">','<script src="/__bridge.js"></script>\n  <script defer src="ui.js">'));
    response.writeHead(200,{'Content-Type':types[path.extname(file)] || 'application/octet-stream','Cache-Control':'no-store'});
    response.end(data);
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'  （按 Ctrl+C 结束）'));
