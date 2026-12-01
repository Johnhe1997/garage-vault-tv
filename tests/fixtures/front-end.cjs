'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const source = name => fs.readFileSync(path.join(root,'app',name+'.js'),'utf8');
const defer = () => {let resolve; const promise=new Promise(ok=>resolve=ok); return {resolve,promise};};
const flush = () => new Promise(resolve=>setImmediate(resolve));
function standIn(catalog,history=[]) {
  const rect={left:0,top:0,right:1280,bottom:720,width:1280,height:720};
  let document;
  class Element {
    constructor(tag){
      this.tagName=tag;
      this.children=[];this.style={};this.dataset={};this.attrs={};this.events={};
      this.classes=new Set();
      this.classList={add:c=>this.classes.add(c),remove:c=>this.classes.delete(c),contains:c=>this.classes.has(c),toggle:(c,add)=>add?this.classes.add(c):this.classes.delete(c)};
      this.scrollTop=this.scrollLeft=0;this.scrollHeight=this.clientHeight=720;this.scrollWidth=this.clientWidth=1280;
      this.ownText='';this.hidden=false;
    }
    get className(){return [...this.classes].join(' ');}
    set className(v){this.classes.clear();for(const c of v.split(/\s+/))if(c)this.classes.add(c);}
    get textContent(){return this.ownText+this.children.map(n=>n.textContent).join('');}
    set textContent(t){this.replaceChildren();this.ownText=String(t);}
    get childElementCount(){return this.children.length;}
    get lastChild(){return this.children.at(-1);}
    get firstChild(){return this.children[0];}
    get lastElementChild(){return this.lastChild;}
    get firstElementChild(){return this.firstChild;}
    get isConnected(){return this===document.body || (this.parentElement?.isConnected ?? false);}
    append(...nodes){for(let n of nodes){if(typeof n==='string'){const text=new Element('#text');text.ownText=n;n=text;}n.parentElement=this;this.children.push(n);}}
    prepend(...nodes){for(const n of nodes)n.parentElement=this;this.children.unshift(...nodes);}
    appendChild(node){this.append(node);return node;}
    replaceChildren(...nodes){for(const n of this.children)n.parentElement=null;this.children=[];this.ownText='';this.append(...nodes);}
    remove(){const p=this.parentElement;if(!p)return;p.children.splice(p.children.indexOf(this),1);this.parentElement=null;}
    removeChild(n){n.remove();return n;}
    setAttribute(k,v){this.attrs[k]=String(v);}
    getAttribute(k){return this.attrs[k]??null;}
    removeAttribute(k){delete this.attrs[k];if(k==='src' && Object.getOwnPropertyDescriptor(this,'src')?.configurable)delete this.src;}
    addEventListener(name,fn){this.events[name]=fn;}
    dispatchEvent(event){this.events[event.type]?.(event);}
    getBoundingClientRect(){return rect;}
    focus(){document.activeElement=this;}
    contains(n){return this===n||this.children.some(c=>c.contains(n));}
    getClientRects(){return this.hidden?[]:[rect];}
    scrollIntoView(){}
    matches(selector){return selector.split(',').some(s=>{
      if(s.startsWith('.'))return this.classes.has(s.slice(1));
      if(s.startsWith('#'))return this.id===s.slice(1);
      if(s==='[data-reveal]')return 'reveal' in this.dataset;
      const m=s.match(/^\[data-key="(.*)"\]$/);if(m)return this.dataset.key===m[1];
      return false;
    });}
    closest(s){return this.matches(s)?this:this.parentElement?.closest(s)??null;}
    querySelectorAll(s){return this.children.flatMap(n=>[...(n.matches(s)?[n]:[]),...n.querySelectorAll(s)]);}
    querySelector(s){return this.querySelectorAll(s)[0]??null;}
    click(){return this.onclick?.();}
  }
  const body=new Element('body'), elements=new Map(), events={};
  document={body,activeElement:body,hidden:false,getElementById(id){
    if(!elements.has(id)){const n=new Element('div');n.id=id;elements.set(id,n);body.append(n);}
    return elements.get(id);
  },createElement:n=>new Element(n),createElementNS:(_,n)=>new Element(n),
  querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(k,fn)=>events[k]=fn};
  const get=id=>document.getElementById(id);
  const mine=new Element('button');mine.dataset.tab='mine';body.append(mine);
  document.querySelectorAll=selector=>selector.includes('#topbar')?[mine]:[];
  for(const id of ['picker','filter-sheet','player-panel','up-next'])get(id).hidden=true;
  const saved=new Map([['danbo.history',JSON.stringify(history)]]);
  const storage={getItem:k=>saved.get(k)??null,setItem:(k,v)=>saved.set(k,v)};
  const timerMap = new Map(); let timerId=0, time=0;
  const set=(fn,ms)=>{const id=++timerId;timerMap.set(id,{at:time+ms,fn});return id;};
  const clear=id=>timerMap.delete(id);
  const advance=ms=>{
    const end=time+ms;
    while(timerMap.size){
      const [id,{at,fn}]=[...timerMap].sort((a,b)=>a[1].at-b[1].at)[0];
      if(at>end)break;
      time=at;timerMap.delete(id);fn();
    }
    time=end;
  };
  const opens=[];
  const mockPlayer={open(item){opens.push(item);},isOpen:()=>false};
  const window={GarageVaultPlatform:{catalog},GarageVaultPlayer:mockPlayer,
    GarageVaultPosterLoader:{attach(){},release(){}},GarageVaultBackdrop:()=>({clear(){},select(){},poster(){}}),addEventListener(){}};
  const globals=vm.createContext({window,document,localStorage:storage,setTimeout:set,clearTimeout:clear,setInterval(){},
    getComputedStyle:()=>({paddingLeft:0}),CSS:{escape:x=>x},performance:{now:()=>0},navigator:{language:'zh'},
    HTMLInputElement:Element,HTMLButtonElement:Element,Event,console});
  for(const name of ['ui','library','source-choice','app'])vm.runInContext(source(name),globals,{filename:name});
  return {window,document,events,get,mine,opens,advance,storage,globals};
}
module.exports={standIn,defer,flush};
