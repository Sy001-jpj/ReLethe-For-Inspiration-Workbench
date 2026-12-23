'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');
const app=read('app.js');
function setup(native=true,hidden=false){
 const db={lang:'en',spaces:[{title:'Flight <test>'},{title:'Research'}],chats:{0:[],1:[]}};
 const outbound=[],routes=[],events={},callbacks=[];
 const target={addEventListener(){}};
 const card={...target,hidden:true,matches:()=>false,replaceChildren(){this.innerHTML=''}};
 const dialog={...target,open:false};
 const root={querySelector:q=>q==='#reply-alert'?card:null,querySelectorAll:()=>[]};
 const window={...target,location:{origin:native?'https://relethe.example':'https://work.example'},chrome:{webview:{
  postMessage:msg=>outbound.push(JSON.parse(msg)),addEventListener:(k,fn)=>{events[k]=fn}
 }}};
 window.top=window;
 const document={...target,hidden,documentElement:{dataset:{theme:'light'}},addEventListener:(k,fn)=>{events[k]=fn}};
 const api=vm.createContext({window,document,queueMicrotask,clearTimeout(){},setTimeout:fn=>callbacks.push(fn)});
 vm.runInContext(read('replies.js'),api);
 const T=(zh,en)=>en;
 const service=api.createRiverReplies({db,inView:x=>!!db.spaces[x.a]&&!db.spaces[x.a].removedAt,spaceName:a=>db.spaces[a].title,
  firstSpace:()=>0,T,esc:s=>s.replaceAll('<','&lt;'),root,dialog,mini:()=>'',paint(){},persist:()=>true,
  say(){},openNotice:id=>routes.push(id),icon:()=>'',B:x=>x,box:(_,s)=>s,help:s=>s,modal(){dialog.open=true},
  close(){dialog.open=false}});
 const complete=(a,id)=>{
  db.chats[a].push({role:'assistant',id,content:'Private response'});
  if(service.record(a,id,Date.now()))service.notify(a,id);
 };
 return {db,api,service,complete,outbound,events,callbacks,routes,card,document,dialog,T};
}
test('Windows gets redacted alerts when minimized, queues workspaces and opens the correct reply',async()=>{
 const {db,complete,outbound,events,routes,service}=setup(true,true);
 db.chats[0].push({role:'user',content:'Private question'});
 complete(0,'first');complete(1,'second');
 assert.equal(outbound.length,1);assert.equal(outbound[0].name,'Flight <test>');
 assert.doesNotMatch(JSON.stringify(outbound),/Private|question|response/);
 events.message({data:'details:unrelated'});assert.deepEqual(routes,[]);
 events.message({data:'details:first'});await Promise.resolve();
 assert.deepEqual(routes,['reply-first']);assert.equal(outbound.at(-1).id,'second');
 events.message({data:'dismiss:second'});
 assert.equal(service.notices().length,2);assert.equal(service.notices()[0].id,'reply-second');
});
test('Alerts can be disabled, previewed and reset without creating fake chat history',async()=>{
 const {service,complete,db,outbound,events,dialog}=setup();
 await service.action('reply-enabled');complete(0,'skipped');assert.equal(outbound.length,0);
 await service.action('reply-test');assert.equal(outbound[0].id,'preview');
 events.message({data:'settings:preview'});assert.equal(dialog.open,true);
 assert.equal(service.notices().length,0);assert.equal(db.replyPrefs.enabled,false);
 await service.action('reply-reset');assert.equal(outbound.at(-1).type,'reset');
});
test('Only the desktop host receives native messages. A hidden browser tab waits for visibility',()=>{
 const {complete,outbound,document,events,card,callbacks}=setup(false,true);
 complete(0,'test');assert.equal(outbound.length,0);assert.equal(card.hidden,true);
 document.hidden=false;events.visibilitychange();
 assert.equal(card.hidden,false);assert.match(card.innerHTML,/Flight &lt;test>/);assert.match(card.innerHTML,/View details/);
 assert.doesNotMatch(card.innerHTML,/Private/);callbacks[0]();assert.equal(card.hidden,true);
});
test('Missing desktop window falls back to the in-app card without duplicating the reply',()=>{
 const {complete,events,card,service}=setup();
 complete(0,'item');events.message({data:'fallback:item'});
 assert.equal(card.hidden,false);assert.equal(service.notices().length,1);
});
test('Removed workspaces, orphan replies and old notices do not accumulate in the bell',()=>{
 const {complete,service,db}=setup();
 for(let i=0;i<15;i++)complete(1,'m'+i);
 assert.equal(service.notices().length,10);
 db.spaces[1].removedAt=1;assert.equal(service.notices().length,0);
 assert.equal(service.record(1,'gone',1),false);
 delete db.spaces[1].removedAt;db.chats[1]=[];assert.equal(service.notices().length,0);
});
test('Only a successful chat generates an alert. Failures, repeated sends and empty prompts do not',async()=>{
 const {api,db,service,outbound,T}=setup();
 let reject=false,n=0,wait;
 const pendingChat=new Set();
 Object.assign(api,{db,replies:service,T,area:()=>0,projects:()=>[],pendingChat,provider:()=> 'test',render(){},
  persist(){},remote:()=>true,ids:()=>String(++n),now:()=>10,tab:1,$:()=>null,generate:async()=>{
   if(reject)throw Error('offline');
   return new Promise(res=>{wait=res});
  }});
 vm.runInContext(app.slice(app.indexOf(' async function sendChat('),app.indexOf(" const bell=$('#reminder-bell')")),api);
 await api.sendChat('');const job=api.sendChat('First');await api.sendChat('Duplicate');
 assert.equal(db.chats[0].length,1);assert.equal(outbound.length,0);
 wait('Reply');await job;
 assert.equal(outbound.length,1);assert.equal(outbound[0].id,db.chats[0][1].id);
 reject=true;await api.sendChat('Fail');assert.equal(outbound.length,1);
 assert.equal(pendingChat.size,0);assert.match(db.chats[0].at(-1).content,/failed/);
});
test('Only the selected reply is marked read. Declining to discard a draft leaves it unread',()=>{
 const {api,db,service,complete}=setup();
 let current=1,decline=true,focus=0,scroll=0;
 complete(0,'item');
 const msg={dataset:{replyId:'item'},focus(){focus++},scrollIntoView(){scroll++},classList:{add(){},remove(){}}};
 Object.assign(api,{db,replies:service,dialog:{open:false},tab:1,area:()=>current,destPage:a=>a,go:a=>{if(!decline)current=a},
  closeBell(){},persist(){},many:()=>[msg]});
 vm.runInContext(app.slice(app.indexOf(' function openNotice(id)'),app.indexOf(" for(const event of ['pointerdown','focusin']",app.indexOf(' function openNotice(id)'))),api);
 assert.equal(api.openNotice('reply-item'),false);assert.equal(db.readNotifications,undefined);
 decline=false;assert.equal(api.openNotice('reply-item'),true);
 assert.equal(focus,1);assert.equal(scroll,1);assert.deepEqual([...db.readNotifications],['reply-item']);
});
