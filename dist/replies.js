'use strict';

// Keep the reply ID with the message. Notifications carry no prompt, response or API credentials.
function riverReplyLog(db,visible){
 const prefs=db.replyPrefs??={};
 const enabled=()=>prefs.enabled!==false;
 const items=()=>(db.replyNotices||[]).filter(x=>visible(x)&&db.chats[x.a]?.some(m=>m.role==='assistant'&&m.id===x.id));
 function record(a,id,at){
  if(!enabled()||!visible({a}))return false;
  const notice={a,id,at};
  db.replyNotices=[notice,...(db.replyNotices||[]).filter(x=>x.id!==id)].slice(0,10);
  return true;
 }
 return {prefs,enabled,record,items};
}
function createRiverReplies({db,inView,spaceName,firstSpace,T,esc,icon,mini,B,box,help,modal,dialog,close,paint,persist,say,openNotice,root}){
 const log=riverReplyLog(db,x=>x.a>=0&&inView(x));
 const {prefs}=log,card=root.querySelector('#reply-alert');
 const host=window===window.top&&window.location.origin==='https://relethe.example'?window.chrome?.webview:null;
 const browser=window.isSecureContext&&window===window.top?window.Notification:null;
 const desktop=()=>host?prefs.desktop!==false:!!prefs.desktop&&browser?.permission==='granted';
 const title=()=>T('对话完成提醒','Chat notifications');
 const done=()=>T('已完成','Done');
 const detail=()=>T('查看详情','View details');
 const settingsLabel=()=>T('通知设置','Notification settings');
 const message=()=>T('AI 已回复你的消息，可以继续对话了。','Your AI reply is ready. Continue the conversation.');
 const name=a=>a<0?T('AI 对话','AI chat'):spaceName(a);
 const send=payload=>host.postMessage(JSON.stringify(payload));
 const system=new Map();
 let current=null,timer=0,queue=[];
 const summary=(id,a)=>({id,name:name(a).slice(0,140),status:done(),hint:id==='preview'?T('这是提醒预览。正式提醒可直达对应回复。','Preview only. A real alert opens the reply.'):message(),
   detail:detail(),settings:settingsLabel(),close:T('关闭','Close'),dark:document.documentElement.dataset.theme==='dark'});
 function notices(){
  return log.items().map(x=>({id:'reply-'+x.id,stamp:'reply-'+x.id,title:name(x.a),hint:
   T('AI 对话已完成','AI reply ready')+' · '+new Date(x.at).toLocaleTimeString(db.lang==='en'?'en-GB':'zh-CN',{hour:'2-digit',minute:'2-digit'}),icon:'message-circle'}));
 }
 function showNext(){
  if(current||!queue.length)return;
  const next=queue[0];
  if(next.id!=='preview'&&!log.items().some(x=>x.id===next.id)){queue.shift();return showNext()}
  if(host&&desktop()){
   try{
    const item=summary(next.id,next.a);
    send({type:'show',...item});current={...queue.shift(),native:true};return;
   }catch{/* A missing host still allows in-app alerts. */}
  }
  if(dialog.open||document.hidden)return;
  current=queue.shift();
  const item=summary(current.id,current.a);
  card.innerHTML=`<header><img src="./relethe-boat.webp" alt=""><b>ReLethe</b>
    ${mini('reply-settings',item.settings,'settings')}${mini('reply-close',item.close,'x')}</header>
   <div class="reply-title"><span>${item.status}</span><strong>${esc(item.name)}</strong></div>
   <p>${item.hint}</p><button type="button" class="reply-view" data-open="reply-details">${item.detail}</button>`;
  paint();card.hidden=false;arm();
 }
 function pause(){clearTimeout(timer)}
 function arm(){
  pause();
  if(!current||current.native||document.hidden||card.matches(':hover,:focus-within'))return;
  timer=setTimeout(()=>dismiss(),9000);
 }
 function dismiss(){
  if(!current)return;
  pause();
  if(current.native){try{send({type:'hide',id:current.id})}catch{}}
  current=null;card.hidden=true;card.replaceChildren();
  queueMicrotask(showNext);
 }
 function clear(id){
  queue=queue.filter(x=>id&&x.id!==id);
  for(const [key,n] of system)if(!id||key===id){system.delete(key);n.close()}
  if(current&&(!id||current.id===id))dismiss();
 }
 function enqueue(item){
  queue.push(item);queue=queue.slice(-10);showNext();
 }
 function reveal(id){
  if(id==='preview'){dismiss();return settingsDialog()}
  if(!log.items().some(x=>x.id===id)){clear(id);return say(T('请先在清理空间中还原这个仓库。','Restore this workspace in Clean up first.'))}
  if(openNotice('reply-'+id)===false)clear(id);
 }
 function notify(a,id){
  const item={id,a};
  if(!host&&desktop()&&(document.hidden||!document.hasFocus())){
   try{
    const n=new browser(T('ReLethe · 对话已完成','ReLethe · Reply ready'),
     {body:name(a)+'\n'+message(),icon:new URL('./relethe-icon.png',document.baseURI).href,tag:'relethe-'+id,silent:true});
    system.set(id,n);
    n.onclick=()=>{window.focus();reveal(id);n.close()};
    n.onclose=()=>system.delete(id);
    n.onerror=()=>{if(system.delete(id))enqueue(item)};
    return;
   }catch{/* Some browsers expose the API but do not support a tab notification. */}
  }
  enqueue(item);
 }
 function toggle(k,label,active,disabled=false){
  return `<button type="button" role="switch" class="reply-toggle" aria-checked="${!!active}" aria-label="${label}" data-open="reply-${k}" ${disabled?'disabled':''}><span></span></button>`;
 }
 function settings(){
  const enabled=log.enabled(),canAsk=host||browser&&browser.permission!=='denied';
  const external=host?T('桌面弹窗','Desktop pop-up'):T('浏览器桌面通知','Browser notifications');
  const hint=host?T('切换应用或最小化洄川时，仍在屏幕左下角提醒。','Show a bottom-left alert even when ReLethe is minimized.'):
    !browser?T('请在独立的 HTTPS 浏览器标签页中开启桌面通知。','Open in a separate HTTPS tab to enable desktop notifications.'):
    browser.permission==='denied'?T('浏览器已阻止通知，可在网站权限中重新允许。','Allow notifications in your browser’s site permissions.'):
    T('切换应用时可接收浏览器通知，位置由操作系统决定。','When you switch apps, your system chooses where browser alerts appear.');
  return `<div class="reply-options">
   <div><span class="grow"><b>${T('回复完成时提醒我','Notify me when a reply is ready')}</b>${help(T('提醒仅显示仓库名称，消息正文保持私密。','Notifications show the workspace name and keep message text private.'))}</span>
   ${toggle('enabled',title(),enabled)}</div>
   <div><span class="grow"><b>${external}</b>${help(hint)}</span>${toggle('desktop',external,enabled&&desktop(),!enabled||!canAsk)}</div>
   <div class="reply-preview">${B('reply-test',T('预览提醒','Preview alert'),'bell') }
   ${host?B('reply-shortcut',T('创建桌面快捷方式','Create desktop shortcut'),'external-link'):''}
   ${host?B('reply-reset',T('恢复默认窗口大小','Reset window size'),'panels-top-left'):''}</div></div>`;
 }
 function refresh(){
  const targets=root.querySelectorAll('.reply-options');
  for(const target of targets)target.outerHTML=settings();
  if(targets.length)paint()
 }
 function settingsDialog(){
  if(dialog.open&&close()===false)return;
  modal(title(),'reply-options','<div id="reply-dialog">'+settings()+'</div>',B('close',T('完成','Done')),'compact');
 }
 async function action(k){
  if(k==='reply-close')return dismiss();
  if(k==='reply-details'&&current)return reveal(current.id);
  if(k==='reply-settings'){dismiss();return settingsDialog()}
  if(k==='reply-test'){
   if(dialog.open)close(true);
   dismiss();queue.unshift({id:'preview',a:log.items()[0]?.a??firstSpace()});return showNext();
  }
  if(k==='reply-reset'){if(host)send({type:'reset'});return}
 if(k==='reply-shortcut'){if(host)send({type:'shortcut'});return}
  if(k==='reply-enabled'){
   prefs.enabled=!log.enabled();if(!prefs.enabled)clear();
  }else if(k==='reply-desktop'&&log.enabled()){
   if(host)prefs.desktop=!desktop();
   else if(desktop())prefs.desktop=false;
   else{
    try{
     const permission=browser?.permission==='granted'?'granted':await browser?.requestPermission();
     prefs.desktop=permission==='granted';
    }catch{prefs.desktop=false}
    if(!prefs.desktop)say(T('未获得桌面通知权限，仍会显示应用内提醒。','Permission not granted. In-app alerts remain available.'));
   }
   if(!prefs.desktop)clear();
  }else return;
  persist();refresh();(dialog.open?dialog:root).querySelector('[data-open="'+k+'"]')?.focus({preventScroll:true});
 }
function shortcutReply(state){
 if(state==='ok')say(T('已在桌面创建 ReLethe 快捷方式。','ReLethe shortcut created on your desktop.'));
 else if(state==='exists')say(T('桌面已有 ReLethe 快捷方式，未覆盖。','A ReLethe shortcut already exists on the desktop.'));
 else say(T('未能创建快捷方式，可手动把 ReLethe.exe 发送到桌面。','Could not create the shortcut. Send ReLethe.exe to the desktop manually.'));
}
 if(host)host.addEventListener('message',e=>{
  if(typeof e.data!=='string')return;
  if(e.data.indexOf('shortcut:')===0){shortcutReply(e.data.slice(9));return}
  if(!current?.native)return;
  const [act,id]=e.data.split(':');
  if(id!==current.id)return;
  if(act==='details'){dismiss();reveal(id)}
  if(act==='settings'){dismiss();settingsDialog()}
  if(act==='dismiss')dismiss();
  if(act==='fallback'){current.native=false;queue.unshift(current);current=null;prefs.desktop=false;refresh();showNext()}
 });
 card.addEventListener('mouseenter',pause);card.addEventListener('mouseleave',arm);
 card.addEventListener('focusin',pause);card.addEventListener('focusout',()=>queueMicrotask(arm));
 card.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();dismiss()}});
 dialog.addEventListener('close',()=>{refresh();showNext();arm()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else{showNext();arm()}});
 window.addEventListener('focus',()=>{if(!host)refresh()});
 return {record:log.record,notify,notices,resolve:id=>log.items().find(x=>x.id===id),action,clear,
  settings:()=>box(title(),settings(),'bell')};
}
