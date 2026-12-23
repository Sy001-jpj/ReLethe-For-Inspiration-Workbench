'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const path=require('node:path');
const fs=require('node:fs');
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');
const js=read('app.js'),html=read('index.html');
function load(saved){
 const env=vm.createContext({crypto:require('node:crypto').webcrypto,URL,document:{documentElement:{}},root:{},
  $:()=>null,storeKey:'legacy',localStorage:{getItem:id=>id.endsWith(':2')?JSON.stringify(saved??null):null}});
 const start=js.indexOf(" const key='alethe:creative-desk:2'"),end=js.indexOf(' const T=(zh,en)');
 assert(start>0&&end>start);
 return vm.runInContext(read('language.js')+'\n'+js.slice(start,end)+
  '\n;({db,localize,upgrade,riverProduct,riverSuggestedTags,root,document})',env);
}
test('A fresh desk and the initial page use English. Settings and tab share a name, the wordmark stays ReLethe',()=>{
 const app=load();
 assert.equal(app.db.lang,'en');
 assert.equal(app.document.title,'ReLethe For Inspiration Workbench');
 assert.equal(app.document.documentElement.lang,'en');
 assert(html.includes('<title>'+app.document.title+'</title>'));
 assert(html.includes('<span>ReLethe</span>'));
 assert.match(js,/product-signature.*esc\(document\.title\)/);
 assert(js.includes("segment('lang',['English','中文'],db.lang==='en'?0:1)"));
 assert.equal(app.db.files.length,0);
 app.localize('zh');
 const again=load(app.db);
 assert.equal(again.document.title,'洄川 · 灵感工作台');
 assert.equal(again.root.lang,'zh-CN');
 assert.equal(again.document.documentElement.lang,'zh-CN');
 again.localize('en');
 assert.equal(again.document.title,app.riverProduct('en'));
 assert.equal(load({...again.db,lang:undefined}).db.lang,'en');
});
test('The demo workspaces, materials and tags switch both ways and keep completed steps, IDs and links',()=>{
 const demo=load().upgrade();
 const key='0~'+demo.ideas[0].steps[0][1];
 demo.finished.push(key);
 const app=load(demo),db=app.db;
 assert.equal(db.spaces[0].title,'Game Creation');
 assert.equal(db.ideas[0].tags.join(', '),'Indie games, Flight');
 assert.equal(db.files[0].title,'Wheat field flight reference.mp4');
 assert.doesNotMatch(JSON.stringify([db.spaces,db.ideas,db.files]),/[\u3400-\u9fff]/);
 assert.equal(db.finished[0],'0~'+db.ideas[0].steps[0][1]);
 app.localize('zh');
 assert.equal(db.finished[0],key);
 assert.equal(JSON.stringify(db.ideas),JSON.stringify(demo.ideas));
 assert.equal(JSON.stringify(db.files),JSON.stringify(demo.files));
 app.localize('en');
 assert.equal(db.ideas[0].links[0],db.files[0].id);
 assert.equal(db.files[2].title,'Experiment log.xlsx');
});
test('Switching preserves renamed files, customized samples, tag choices and user text',()=>{
 const demo=load().upgrade();
 demo.spaces[0].title='私人手帐';
 demo.ideas[0].title='初稿';
 demo.ideas[0].tags=['独立游戏','旅行计划'];
 demo.ideas[0].customTags=true;
 demo.tagLibrary=[{name:'工具教程',color:'blue'}];
 demo.files[0].title='中国之旅.mp4';
 demo.files.push({...demo.files[2],kind:'file',id:'original'});
 demo.ideas.push({...demo.ideas[2],id:'original'});
 const app=load(demo),db=app.db;
 assert.equal(db.spaces[0].title,'私人手帐');
 assert.equal(db.ideas[0].title,'初稿');
 assert.equal(db.ideas[0].tags.join(','),'独立游戏,旅行计划');
 assert.equal(db.ideas[1].tags.join(','),'工具教程,Screen recording');
 assert.equal(db.files[0].title,'中国之旅.mp4');
 assert.equal(db.files.at(-1).title,demo.files[2].title);
 assert.equal(JSON.stringify(db.ideas.at(-1)),JSON.stringify(demo.ideas.at(-1)));
 app.localize('zh');app.localize('en');
 assert.equal(db.ideas[0].tags[1],'旅行计划');
});
test('Default keyword tags follow UI language even with mixed-language input',()=>{
 const tags=load().riverSuggestedTags;
 assert.equal(tags('游戏飞行 video AI','en','收集').join(','),'Games,Flight,Video,AI');
 assert.equal(tags('Game flight 视频 AI','zh','收集').join(','),'游戏,飞行,视频,AI');
 assert.equal(tags('Cloud','en','未分类')[0],'Idea');
 assert.equal(tags('Cloud','en','example.org')[0],'example.org');
 assert.equal(tags('Train','en','Inbox')[0],'Inbox');
});
