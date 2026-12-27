'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');
const app=read('app.js');
function setup(hidden=false){
 const db={lang:'en',spaces:[{title:'Flight <test>'},{title:'Research'}],chats:{0:[],1:[]}};
 const routes=[],events={},callbacks=[];
 const target={addEventListener(){}};
 const card={...target,hidden:true,matches:()=>false,replaceChildren(){this.innerHTML=''}};
 const dialog={...target,open:false};
 const root={querySelector:q=>q==='#reply-alert'?card:null,querySelectorAll:()=>[]};
 const window={...target};window.top=window;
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
 return {db,api,service,complete,events,callbacks,routes,card,document,dialog,T};
}
test('A hidden browser tab waits for visibility',()=>{
 const {complete,document,events,card,callbacks}=setup(true);
 complete(0,'test');assert.equal(card.hidden,true);
 document.hidden=false;events.visibilitychange();
 assert.equal(card.hidden,false);assert.match(card.innerHTML,/Flight &lt;test>/);assert.match(card.innerHTML,/View details/);
 assert.doesNotMatch(card.innerHTML,/Private/);callbacks[0]();assert.equal(card.hidden,true);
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
 const {api,db,service,T}=setup();
 let reject=false,n=0,wait;
 const pendingChat=new Set();
 Object.assign(api,{db,replies:service,T,area:()=>0,projects:()=>[],pendingChat,provider:()=> 'test',render(){},
  persist(){},remote:()=>true,ids:()=>String(++n),now:()=>10,tab:1,$:()=>null,generate:async()=>{
   if(reject)throw Error('offline');
   return new Promise(res=>{wait=res});
  }});
 vm.runInContext(app.slice(app.indexOf(' async function sendChat('),app.indexOf(" const bell=$('#reminder-bell')")),api);
 await api.sendChat('');const job=api.sendChat('First');await api.sendChat('Duplicate');
 assert.equal(db.chats[0].length,1);
 wait('Reply');await job;
 assert.equal(service.notices().length,1);assert.equal(service.resolve(db.chats[0][1].id).a,0);
 reject=true;await api.sendChat('Fail');assert.equal(service.notices().length,1);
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
