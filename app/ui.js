'use strict';
// Small DOM helpers and the icon set shared by the browser and the player.
window.GarageVaultUI = (() => {
  const paths = {
    play:'M8 5.2v13.6a.6.6 0 0 0 .92.5l10.6-6.8a.6.6 0 0 0 0-1L8.92 4.7a.6.6 0 0 0-.92.5z',
    pause:'M6.5 5h3.6v14H6.5zM13.9 5h3.6v14h-3.6z',
    next:'M5.5 5.3v13.4a.5.5 0 0 0 .8.4L15 12.4V19h2.5V5H15v6.6L6.3 4.9a.5.5 0 0 0-.8.4z',
    restart:'M12 5.5V2.6L7.4 6.7 12 10.8V7.6a4.9 4.9 0 1 1-4.9 4.9H5a7 7 0 1 0 7-7z',
    back:'M14.6 4.9 7.5 12l7.1 7.1 1.5-1.5L10.5 12l5.6-5.6z',
    search:'M10.6 3.8a6.8 6.8 0 1 0 4.2 12.2l4.5 4.5 1.5-1.5-4.5-4.5a6.8 6.8 0 0 0-5.7-10.7zm0 2.1a4.7 4.7 0 1 1 0 9.4 4.7 4.7 0 0 1 0-9.4z',
    person:'M12 11.6a3.9 3.9 0 1 0 0-7.8 3.9 3.9 0 0 0 0 7.8zm0 1.9c-4.2 0-7.6 2-7.6 4.7v2h15.2v-2c0-2.7-3.4-4.7-7.6-4.7z',
    plus:'M10.9 4.5h2.2v6.4h6.4v2.2h-6.4v6.4h-2.2v-6.4H4.5v-2.2h6.4z',
    check:'M9.3 16.3 5 12l-1.5 1.5 5.8 5.8L20.6 8l-1.5-1.5z',
    filter:'M3.5 6.4h10v2.1h-10zM17.5 6.4h3v2.1h-3zM13.6 4.6h2.2v5.7h-2.2zM3.5 15.5h3v2.1h-3zM10.5 15.5h10v2.1h-10zM6.6 13.7h2.2v5.7H6.6z',
    list:'M4 5.6h3v2.6H4zM9 5.9h11V8H9zM4 10.7h3v2.6H4zM9 11h11v2.1H9zM4 15.8h3v2.6H4zM9 16.1h11v2.1H9z',
    lines:'M4 15.5h2.8V20H4zM8.7 11.5h2.8V20H8.7zM13.4 7.5h2.8V20h-2.8zM18.1 3.5h2.8V20h-2.8z',
    audio:'M4 9.2v5.6h3.6l4.9 4.1V5.1L7.6 9.2zm11.2-1.6v8.8a5 5 0 0 0 0-8.8zm0-3.7v2.2a7.2 7.2 0 0 1 0 11.8v2.2a9.3 9.3 0 0 0 0-16.2z',
    captions:'M4.4 5h15.2A1.4 1.4 0 0 1 21 6.4v11.2a1.4 1.4 0 0 1-1.4 1.4H4.4A1.4 1.4 0 0 1 3 17.6V6.4A1.4 1.4 0 0 1 4.4 5zM6 10.6v2h5v-2zm7 0v2h5v-2zm-7 3.6v2h8v-2zm10 0v2h2v-2z',
    star:'M12 3.2l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17.1 6.6 20l1.1-6.1-4.5-4.3 6.1-.8z',
    info:'M12 2.8a9.2 9.2 0 1 0 0 18.4 9.2 9.2 0 0 0 0-18.4zm0 2.1a7.1 7.1 0 1 1 0 14.2 7.1 7.1 0 0 1 0-14.2zM10.9 10.4h2.2v6.4h-2.2zM10.9 7.2h2.2v2.2h-2.2z',
    more:'M9.4 4.9 16.5 12l-7.1 7.1-1.5-1.5 5.6-5.6-5.6-5.6z',
    close:'M6.3 4.8 12 10.5l5.7-5.7 1.5 1.5-5.7 5.7 5.7 5.7-1.5 1.5-5.7-5.7-5.7 5.7-1.5-1.5 5.7-5.7-5.7-5.7z'
  };
  function icon(name, cls) {
    const space='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(space,'svg'), shape=document.createElementNS(space,'path');
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    svg.setAttribute('class','icon'+(cls?' '+cls:''));
    shape.setAttribute('d',paths[name] || '');svg.appendChild(shape);
    return svg;
  }
  function el(tag, cls, content) {
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(content!==undefined && content!==null)node.textContent=content;
    return node;
  }
  function button(label, run, key, cls) {
    const node=el('button',cls,label);
    node.type='button';
    if(key)node.dataset.key=key;
    if(run)node.onclick=run;
    return node;
  }
  // A button with a leading icon. The label stays real text for the screen reader.
  function action(name, label, run, key, cls) {
    const node=button('',run,key,cls);
    node.append(icon(name),el('span','label',label));
    return node;
  }
  function clock(value) {
    const n=Math.floor(Math.max(0,Number(value) || 0));
    const h=Math.floor(n/3600), m=Math.floor(n/60)%60;
    return (h ? h+':'+String(m).padStart(2,'0') : m)+':'+String(n%60).padStart(2,'0');
  }
  const brand = document.getElementById('app-name');
  const defaultName = brand.textContent;
  function updateAppName() {
    const locale = window.webOSSystem?.locale || window.PalmSystem?.locale || navigator.language;
    const english = /^en(?:[-_]|$)/i.test(locale);
    const name = english ? brand.dataset.en : defaultName;
    brand.lang = english ? 'en' : 'zh-Hans';
    brand.textContent = name;
    document.title = name;
  }
  updateAppName();
  window.addEventListener('languagechange', updateAppName);
  document.querySelectorAll('[data-icon]').forEach(node=>node.prepend(icon(node.dataset.icon)));
  return {icon,el,button,action,clock};
})();
