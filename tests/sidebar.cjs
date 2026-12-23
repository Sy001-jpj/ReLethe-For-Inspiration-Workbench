'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');
const js=read('app.js'),css=read('dashboard.css'),html=read('index.html');
const sidebar=js.slice(js.indexOf(" const splitter=$('#rail-handle')"),js.indexOf(' function widthSettings()'));

function harness(data=new Map(),desktop=true){
 const nodes=new Map();
 function element(key){
  if(nodes.has(key))return nodes.get(key);
  const attributes=new Map(),classes=new Set(),events=new Map();
  const el={
   attributes,events,firstElementChild:{},clientWidth:1300,
   classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)},
   style:{setProperty:(k,v)=>attributes.set(k,v)},
   setAttribute:(k,v)=>attributes.set(k,String(v)),
   toggleAttribute:(k,v)=>v?attributes.set(k,''):attributes.delete(k),
   hasAttribute:k=>attributes.has(k),
   addEventListener:(type,fn)=>events.set(type,fn),
   getBoundingClientRect:()=>({top:20,bottom:40,height:20}),
   focus(){this.focused=true},select(){this.selected=true},
   setPointerCapture:id=>el.pointer=id,hasPointerCapture:id=>id===el.pointer,releasePointerCapture:()=>el.pointer=null
  };
  nodes.set(key,el);return el;
 }
 const root=element('root'),rail=element('rail'),search=element('search'),media=element('media');
 media.matches=desktop;
 const env=vm.createContext({
  root,rail,search,window:element('window'),matchMedia:()=>media,T:zh=>zh,menu:v=>rail.mobileOpen=v,
  toolTip:{place(){}},menuAnchor:null,closePopup(){},$:k=>k==='#width-control'?null:element(k),
  localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
 });
 vm.runInContext(sidebar+'\nresizeLayout();',env);
 return {root,rail,search,media,toggle:element('.rail-toggle'),split:element('#rail-handle'),env};
}
test('Resized width and folded state persist independently across reloads and mobile breakpoints',()=>{
 const data=new Map(),a=harness(data);
 assert.equal(a.toggle.attributes.get('aria-label'),'折叠侧边栏');
 const pointer={button:0,isPrimary:true,pointerId:3,clientX:325,preventDefault(){}};
 a.split.events.get('pointerdown')(pointer);
 a.split.events.get('pointermove')({...pointer,clientX:271});
 a.split.events.get('pointerup')(pointer);
 assert.equal(a.root.attributes.get('--rail-size'),'271px');
 a.env.setFold(true);assert(a.root.hasAttribute('data-folded'));
 assert.equal(a.env.$('.nav-scroll').inert,true);
 assert.equal(a.env.$('.ar-identity').inert,true);
 const b=harness(data);
 assert(b.root.hasAttribute('data-folded'));assert.equal(b.toggle.title,'展开侧边栏');
 assert.equal(b.toggle.attributes.get('aria-expanded'),'false');
 b.media.matches=false;b.media.events.get('change')();
 assert(!b.root.hasAttribute('data-folded'));
 b.env.focusSearch();assert.equal(b.rail.mobileOpen,true);
 b.media.matches=true;b.media.events.get('change')();
 assert(b.root.hasAttribute('data-folded'));assert.equal(b.rail.mobileOpen,false);
 b.env.setFold(false);assert(!b.root.hasAttribute('data-folded'));
 assert.equal(b.env.$('.nav-scroll').inert,false);
 assert.equal(b.env.$('.ar-identity').inert,false);
 assert.equal(b.root.attributes.get('--rail-size'),'271px');
 assert.equal(harness(data).toggle.attributes.get('aria-expanded'),'true');
});
test('Keyboard search on a folded sidebar preserves the fold preference and the resize handle keeps keyboard controls',()=>{
 const a=harness();
 a.env.setFold(true);a.env.focusSearch();
 assert(a.search.focused&&a.search.selected);assert(a.rail.classList.contains('finding'));
 a.search.events.get('blur')();assert(!a.rail.classList.contains('finding'));
 assert(a.root.hasAttribute('data-folded'));
 a.env.setFold(false);
 const press=key=>a.split.events.get('keydown')({key,preventDefault(){}});
 press('Home');assert.equal(a.root.attributes.get('--rail-size'),'192px');
 press('ArrowRight');assert.equal(a.root.attributes.get('--rail-size'),'200px');
 press('Enter');assert.equal(a.root.attributes.get('--rail-size'),'325px');
 assert(html.includes('data-open="rail-toggle"')&&js.includes("case 'rail-toggle':"));
 assert(!html.includes('rail-find'));
 assert(html.includes('aria-keyshortcuts="Control+k Meta+k"'));
 assert(js.includes('toggleRail.focus({preventScroll:true})'));
 assert(css.includes('#alethe-river[data-folded]'));
});
test('Each light panel stop is lighter than the frame, cooler than neutral and below the white card surface',()=>{
 const light=css.split(':root[data-theme')[0];
 const color=s=>s.slice(1).match(/../g).map(h=>parseInt(h,16));
 const base=color(light.match(/--bg-base:(#\w+)/)[1]);
 const white=color(read('desk.css').match(/--surface:(#\w+)/)[1]);
 assert.deepEqual(white,[255,255,255]);
 const panel=light.match(/--panel-tint:(.+?);/)[1].match(/#[\da-f]{6}/gi);
 assert(panel.length>=2);
 for(const stop of panel){
  const rgb=color(stop);
  assert(rgb.every((v,i)=>v>base[i]&&v<white[i]));
  assert(rgb[0]<rgb[1]&&rgb[0]<rgb[2]);
  assert(Math.max(...rgb)-Math.min(...rgb)<10);
 }
 assert(css.includes('background-image:var(--panel-tint)'));
 assert.match(read('materials.css'),/\.kb-card,\.kb-new\{[^}]*background:var\(--surface\)/);
 assert.match(css,/data-theme="dark"[^}]+--panel-tint:none/);
});

test('All seven tool destinations share a single strip across collapsed, desktop and mobile modes',()=>{
 assert.equal((html.match(/class="more-nav"/g)||[]).length,1);
 const nav=js.slice(js.indexOf("$('.more-nav').innerHTML="),js.indexOf('  renderIdentity();'));
 assert.deepEqual(Array.from(nav.matchAll(/\['([a-z]+)','/g),m=>m[1]),
  ['notes','calendar','archive','pending','clean','index','stats']);
 assert.match(nav,/aria-current="page"/);
 assert.match(nav,/class="tool-link"/);
 assert.match(html,/id="pinned-spaces"[^]*?class="model-pool"[^]*?id="work-title"/);
 const nodes=new Map();
 function mock(id){
  if(nodes.has(id))return nodes.get(id);
  const events=new Map();
  const node={id,events,hidden:true,style:{},addEventListener:(k,cb)=>events.set(k,cb),
    append(child){child.parentElement=this;this.child=child}};
  nodes.set(id,node);return node;
 }
 let folded=false;
 const rail={getBoundingClientRect:()=>({left:folded?0:58}),offsetWidth:68};
 const env=vm.createContext({$:mock,dialog:{open:false},desktopRail:{matches:true},rail,
  root:{hasAttribute:()=>folded},window:mock('window'),document:{createElement:mock},innerHeight:800});
 const tips=vm.runInContext(js.slice(js.indexOf(' const toolTip='),js.indexOf(' function nav(){'))+'\ntoolTip',env);
 const links=mock('.more-nav'),tip=mock('#rail-tip');
 const button={getAttribute:()=>'Inbox',dataset:{count:'3'},closest:()=>button,
  matches:()=>true,setAttribute(){},removeAttribute(){},getBoundingClientRect:()=>({top:220,height:40})};
 tip.offsetHeight=32;
 tips.place(false,true);assert.equal(links.parentElement,mock('.tool-strip'));
 links.events.get('pointerover')({target:button,pointerType:'mouse'});
 assert(tips.visible());assert.equal(tip.textContent,'Inbox');assert.equal(tip.child.textContent,'3');
 assert.equal(tip.style.left,'66px');
 folded=true;tips.place(folded,true);
 assert.equal(links.parentElement,mock('.tool-strip'));assert(!tips.visible());
 assert.match(read('sidebar.css'),/\.ar-brand,\.ar-identity,\.nav-scroll,\.ar-navigation\{display:none\}/);
 links.events.get('focusin')({target:button});
 assert(tips.visible());assert.equal(tip.style.left,'76px');
 mock('window').events.get('scroll')();assert(!tips.visible());
 env.desktopRail.matches=false;tips.place(false,false);
 assert.equal(links.parentElement,mock('.nav-scroll'));
 links.events.get('pointerover')({target:button,pointerType:'touch'});assert(!tips.visible());
});
