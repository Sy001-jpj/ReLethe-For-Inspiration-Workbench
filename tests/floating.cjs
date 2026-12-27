'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..','dist',file),'utf8');
const js=read('app.js');
const id='df7e586e-6af4-4865-b921-3479981d74f0';
function desk(){
 const db={ideas:[],draft:'Unsent Today text',spaces:[{title:'Study'},{title:'Hidden',removedAt:1}]};
 const env=vm.createContext({db,persist:()=>true,head:(s,n)=>s.slice(0,n),mk:(a,title,data)=>({a,title,...data}),
  suggest:()=>['Idea'],urlOf:s=>s.startsWith('https://')?s:'',inView:x=>x.a<0||!!db.spaces[x.a]&&!db.spaces[x.a].removedAt});
 vm.runInContext(js.slice(js.indexOf(' function storeCapture('),js.indexOf(' function refreshCapture(')),env);
 return env;
}
test('A floating capture stores the original body, tags and URL, preserving the separate Today draft',()=>{
 const {db,storeCapture}=desk();
 assert.equal(storeCapture('  https://example.org/idea  ',0,id),'saved');
 assert.equal(db.draft,'Unsent Today text');
 const idea=db.ideas[0];
 assert.equal(idea.body,'https://example.org/idea');
 assert.equal(idea.a,0);assert.equal(idea.url,idea.body);assert.equal(idea.tags[0],'Idea');
 assert.equal(storeCapture('A second idea',-1,'inbox',true),'saved');
 assert.equal(db.ideas[0].a,-1);assert.equal(db.draft,'');
});
test('Only a successful write clears the Today draft. Full storage rolls back both capture paths',()=>{
 const d=desk();d.persist=()=>false;
 for(const fromHome of [true,false]){
  assert.equal(d.storeCapture('Do not lose this',-1,id,fromHome),'storage');
  assert.equal(d.db.draft,'Unsent Today text');assert.equal(d.db.ideas.length,0);
 }
});
test('A delayed acknowledgement or retry never duplicates a captured idea',()=>{
 const d=desk();
 for(let n=0;n<3;n++)assert.equal(d.storeCapture('One',-1,id),'saved');
 assert.equal(d.storeCapture('Other',-1,id),'invalid');
 assert.equal(d.db.ideas.length,1);
});
test('Removed or non-existent workspaces, invalid text and invalid destinations are rejected',()=>{
 const d=desk();
 for(const dest of [1,-2,0.25,3,'-1',null])assert.equal(d.storeCapture('Note',dest,id),'invalid');
 for(const text of ['  ',null,'x'.repeat(601)])assert.equal(d.storeCapture(text,0,id),'invalid');
 assert.equal(d.db.ideas.length,0);
 assert.equal(d.storeCapture('x'.repeat(600),-1,id),'saved');
});
test('The page ball and panel stay on screen at all four edges, after resizing and at fractional coordinates',()=>{
 const api=vm.createContext({document:{documentElement:{hasAttribute:()=>false}}});
 vm.runInContext(read('widget.js'),api);
 for(const [w,h] of [[320,520],[850,620],[1920,1080],[412,210]]){
  for(const [x,y] of [[0,0],[9999,9999],[-200,780],[w,0],[0,h],[w*.512,h*.553]]){
   for(const [width,height] of [[56,56],[Math.min(448,w-20),Math.min(320,h-20)]]){
    const [left,top]=api.capturePosition(x,y,width,height,w,h);
    assert(Number.isInteger(left)&&Number.isInteger(top));
    assert(left>=0&&top>=0&&left+width<=w&&top+height<=h);
   }
  }
 }
});
function service(){
 const storage=new Map(),local=[];let bringBack;
 const origin='https://work.example',window={};window.top=window;
 const api=vm.createContext({window,location:{origin},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
  document:{documentElement:{dataset:{theme:'dark'}},querySelector:()=>null},riverType:{index:()=>1},
  mountRiverCapture:({restore})=>{bringBack=restore;return {configure:state=>local.push(state),destroy:()=>local.push('off')}},queueMicrotask});
 vm.runInContext(read('floating.js'),api);
 const d=desk();
 const ctrl=api.createRiverFloating({T:(zh,en)=>en,spaceName:()=> 'Inbox',listSpaces:()=>[{i:0,s:{title:'Study',private:'SECRET'}}],
  storeCapture:d.storeCapture,say(){},refreshCapture(){}});
 return {ctrl,db:d.db,local,storage,restore:()=>bringBack()};
}
test('Restoring the page removes only the floating view',()=>{
 const d=service();d.ctrl.action('floating-toggle');d.ctrl.action('floating-minimize');
 assert.equal(d.local[0].spaces[1][1],'Study');
 d.restore();assert.equal(d.local.at(-1),'off');
});
test('A disabled toggle cannot minimize, an armed and restored page has no ball',()=>{
 const d=service();
 d.ctrl.action('floating-minimize');assert.equal(d.local.length,0);
 d.ctrl.action('floating-toggle');d.ctrl.sync();assert.equal(d.local.length,0);
 d.ctrl.action('floating-minimize');d.ctrl.action('floating-minimize');assert.equal(d.local.length,1);
 d.restore();d.ctrl.sync();assert.equal(d.local.at(-1),'off');assert.equal(d.storage.get('relethe:widget:enabled'),'1');
 d.ctrl.action('floating-minimize');assert.equal(d.local.length,3);
});
test('Display preferences use browser text scaling and a safe standard default',()=>{
 const api=vm.createContext({document:{documentElement:{dataset:{}},querySelector:()=>({})},localStorage:{getItem:()=> 'corrupt'}});
 const pref=vm.runInContext(read('appearance.js')+';riverType',api);
 assert.equal(pref.index(),1);pref.apply('large');assert.equal(pref.index(),2);pref.apply('compact');assert.equal(pref.index(),0);
 assert.match(read('web.css'),/font-size:100%/);
 assert.doesNotMatch(read('style.css'),/-webkit-font-smoothing:antialiased/);
});
test('The action keeps the full cyan boat and is the only left-click button',()=>{
 const js=read('widget.js'),css=read('widget.css');
 const strip=js.slice(js.indexOf('<div id="float-actions"'),js.indexOf('<div id="float-menu"'));
 assert.equal((strip.match(/<button /g)||[]).length,1);
 assert.match(strip,/float-jot/);assert.match(js,/记录灵感瞬间/);
 assert.doesNotMatch(js,/float-reminder|记一笔|widget-reminder/);
 assert.doesNotMatch(css,/pearl|\[data-peek\] .float-ball img/);
 assert.match(css,/width:min\(56px/);
 assert.match(js,/jot.addEventListener\('click',\(\)=>expand\(true\)\)/);
});
test('The button appears on the left wherever it fits, with no change in ball position',()=>{
 const strip=vm.runInNewContext(read('widget.js')+';captureStrip',{document:{documentElement:{hasAttribute:()=>false}}});
 for(const width of [320,768,1280,1920]){
  for(const x of [38,Math.min(312,width-38),width-38]){
   const box=strip(x,70,width,550);
   assert.equal(box.reverse,x===38);
   assert(box.left>=10 && box.left+box.width<=width-10);
   assert.equal(box.reverse?box.left+28:box.left+box.width-28,x);
   assert.equal(box.width,Math.min(308,width-20));assert.equal(box.top,42);
  }
 }
});
test('The ball has no hover trigger and right-click commands stay in order',()=>{
 const js=read('widget.js');
 assert.doesNotMatch(js,/pointerenter|pointerleave|mouseenter|mouseover/);
 assert.deepEqual([...js.matchAll(/data-command="(\w+)"/g)].map(m=>m[1]),['restart','settings','hide','exit']);
 assert.match(js,/ball\.addEventListener\('contextmenu',showCommands\)/);
 assert.match(js,/e\.button===2/);
});
test('The four-row menu stays within the display and keeps the boat at each corner',()=>{
 const api=vm.createContext({document:{documentElement:{hasAttribute:()=>false}}});
 vm.runInContext(read('widget.js'),api);
 for(const [w,h] of [[320,180],[365,610],[800,550],[1280,800]]){
  for(const x of [38,w/2,w-38])for(const y of [38,h/2,h-38]){
   const p=api.captureMenu(x,y,w,h);
   assert(p.left>=10&&p.left+p.width<=w-10&&p.top>=10&&p.top+p.height<=h-10);
   assert.equal(p.top+p.offset+28,y);
   assert(p.offset>=0&&p.offset+56<=p.height);
   assert(p.width>=196&&p.width<=244);
   if(x!==w/2){
    assert.equal(p.reverse,x===38);
    assert.equal((p.reverse?p.left:p.left+p.width-56)+28,x);
   }
  }
 }
});
