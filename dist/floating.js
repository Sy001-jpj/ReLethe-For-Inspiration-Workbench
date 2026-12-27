'use strict';

// One controller per workbench. Only the main page can commit to the idea store.
function createRiverFloating({T,box,help,B,segment,say,spaceName,listSpaces,storeCapture,refreshCapture,openSettings,exitCapture}){
 const key='relethe:widget:enabled';
 let enabled=false,local=null,last='',folded=false;
 try{enabled=localStorage.getItem(key)==='1'}catch{}
 const desktop=window===window.top&&location.origin==='https://relethe.example'&&window.reletheWidgetHost
  ?window.chrome?.webview:null;
 let host=desktop,launch=null;
 const post=data=>host.postMessage(JSON.stringify(data));
 const config=()=>({type:'widget-config',lang:T('zh','en'),dark:document.documentElement.dataset.theme==='dark',
  size:riverType.index(),spaces:[[-1,spaceName(-1)],...listSpaces().map(({i,s})=>[i,s.title])]});
 function commit({id,text,dest}){
  let result='invalid';
  if(enabled&&typeof id==='string'&&/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)){
   result=storeCapture(text,dest,id);
   if(result==='saved')queueMicrotask(refreshCapture);
  }
  return {type:'widget-result',id,result};
 }
 function sync(){
  if(!enabled){
   if(host&&last)post({type:'widget-off'});
   local?.destroy();local=null;folded=false;last='';return;
  }
  // Enablement survives restart, a minimized session never does. On Windows
  // the host receives configuration now and creates its view only on minimize.
  if(!host&&!folded)return;
  const state=config(),next=JSON.stringify(state);
  if(next===last)return;
  last=next;
  if(host){post(state);return}
  if(!local)local=mountRiverCapture({save:commit,restore,command:pageCommand});
  local.configure(state);
 }
 function pageCommand(action){
  // Browser controls affect this page and never close the user's browser.
  if(action==='restart'){location.reload();return}
  if(action==='settings'){restore();openSettings()}
  if(action==='exit'){restore();exitCapture()}
 }
 function restore(){
  if(!folded)return;
  folded=false;local?.destroy();local=null;last='';
  document.querySelector('[data-open="floating-minimize"]')?.focus({preventScroll:true});
 }
 function refresh(){
  const control=document.querySelector('[data-open="floating-toggle"]');
  if(!control)return;
  control.setAttribute('aria-checked',String(enabled));
  const fold=document.querySelector('[data-open="floating-minimize"]');
  if(fold)fold.hidden=!enabled;
  document.querySelector('#float-hint').textContent=hint();
 }
 function hint(){
  return host
   ?T('最小化后显示悬浮球，恢复窗口后隐藏。左击记录灵感，右击打开菜单。','Minimize to show the ball. Click to capture an idea or right-click for the menu. Restore the window to hide it.')
   :T('点「最小化」收起当前页面。左击悬浮球记录灵感，右击打开菜单。点「返回工作台」恢复。','Minimize this page to a ball. Click to capture or right-click for the menu. Select Open workbench to return.');
 }
 function sizeLabel(){
  if(!launch)return T('每次启动时居中打开。','Open centered on each launch.');
  const value=launch.width+' × '+launch.height;
  if(!launch.saved)return value+T(' · 仅本次生效',' · This session only');
  return value+(launch.matched?T(' · 已按 Codex 固定',' · Saved from Codex'):T(' · 固定默认值',' · Fixed default'));
 }
 function reportSize(data){
  if(![data.width,data.height].every(n=>Number.isInteger(n)&&n>0&&n<=65536))return;
  launch=data;
  const hint=document.querySelector('#launch-size-label');
  if(hint)hint.textContent=sizeLabel();
  if(data.result==='missing')say(T('请先打开 Codex 桌面版，再点匹配。原尺寸已保留。','Open Codex and try again. Your saved size is unchanged.'));
  if(data.result==='write-error')say(T('保存失败，仍沿用原来的启动尺寸。','Could not save. Your startup size is unchanged.'));
  if(data.result==='matched')say(T('已固定启动窗口大小，下次打开也会使用。','Startup size saved for future launches.'));
 }
 if(desktop)desktop.addEventListener('message',e=>{
  const data=e.data;
  if(data?.type==='startup-size')return reportSize(data);
  if(!enabled||!host||!data||typeof data!=='object')return;
  switch(data.type){
   case 'widget-settings':openSettings();break;
   case 'widget-capture':post(commit(data));break;
   case 'widget-failed':
    host=null;last='';folded=false;refresh();
    say(T('桌面悬浮窗未能启动。再次点「最小化」可以使用页内速记。','Desktop widget unavailable. Choose Minimize again to capture in this page.'));break;
  }
 });
 function toggle(){
  enabled=!enabled;
  try{localStorage.setItem(key,enabled?'1':'0')}catch{say(T('开关仅本次生效。','Preference only saved for this session.'))}
  sync();refresh();
 }
 function action(k,id){
  if(k==='floating-match'&&desktop)return desktop.postMessage(JSON.stringify({type:'match-codex'}));
  if(k==='floating-toggle')return toggle();
  if(k==='floating-minimize'&&enabled){
   if(host)return post({type:'widget-minimize'});
   folded=true;sync();return;
  }
  if(k==='floating-size'){
   const value=riverType.sizes[Number(id)];
   riverType.apply(value);
   try{localStorage.setItem(riverType.key,value)}catch{say(T('字号仅本次生效。','Text size only saved for this session.'))}
   document.querySelectorAll('[data-open^="floating-size:"]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===riverType.index())));
   sync();
  }
 }
 function display(){
  const launchRow=desktop?'<div class="river-size startup-size"><div><b>'+T('启动窗口大小','Startup window size')+'</b>'+
   help(sizeLabel()).replace('<p ','<p id="launch-size-label" aria-live="polite" ')+'</div>'+
   B('floating-match',T('匹配并固定 Codex 尺寸','Match and save Codex size'),'panels-top-left')+'</div>':'';
  return '<div class="river-size"><b>'+T('界面字号','Text size')+'</b>'+
   segment('floating-size',T(['紧凑','标准','大号'],['Small','Default','Large']),riverType.index())+'</div>'+launchRow;
 }
 function settings(){
  const label=T('开启悬浮球','Enable floating ball');
  const fold='<div class="float-fold">'+B('floating-minimize',T('最小化','Minimize'),'minus')
   .replace('<button ','<button '+(enabled?'':'hidden '))+'</div>';
  return box(T('悬浮速记','Floating capture'),
   '<div class="float-option"><div><b>'+label+'</b>'+help(hint()).replace('<p ','<p id="float-hint" ')+'</div>'+
   '<button type="button" data-open="floating-toggle" role="switch" aria-label="'+label+'" aria-describedby="float-hint" aria-checked="'+enabled+'"><span></span></button></div>'+fold,'pen-line');
 }
 return {settings,display,action,sync};
}
