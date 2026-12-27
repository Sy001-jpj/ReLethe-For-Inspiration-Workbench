'use strict';

// One controller per workbench. Only the main page can commit to the idea store.
function createRiverFloating({T,box,help,B,segment,say,spaceName,listSpaces,storeCapture,refreshCapture,openSettings,exitCapture}){
 const key='relethe:widget:enabled';
 let enabled=false,local=null,last='',folded=false;
 try{enabled=localStorage.getItem(key)==='1'}catch{}
 const config=()=>({lang:T('zh','en'),dark:document.documentElement.dataset.theme==='dark',
  size:riverType.index(),spaces:[[-1,spaceName(-1)],...listSpaces().map(({i,s})=>[i,s.title])]});
 function commit({id,text,dest}){
  let result='invalid';
  if(enabled&&typeof id==='string'&&/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)){
   result=storeCapture(text,dest,id);
   if(result==='saved')queueMicrotask(refreshCapture);
  }
  return {id,result};
 }
 function sync(){
  if(!enabled){
   local?.destroy();local=null;folded=false;last='';return;
  }
  if(!folded)return;
  const state=config(),next=JSON.stringify(state);
  if(next===last)return;
  last=next;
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
  return T('点「最小化」收起当前页面。左击悬浮球记录灵感，右击打开菜单。点「返回工作台」恢复。','Minimize this page to a ball. Click to capture or right-click for the menu. Select Open workbench to return.');
 }
 function toggle(){
  enabled=!enabled;
  try{localStorage.setItem(key,enabled?'1':'0')}catch{say(T('开关仅本次生效。','Preference only saved for this session.'))}
  sync();refresh();
 }
 function action(k,id){
  if(k==='floating-toggle')return toggle();
  if(k==='floating-minimize'&&enabled){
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
  return '<div class="river-size"><b>'+T('界面字号','Text size')+'</b>'+
   segment('floating-size',T(['紧凑','标准','大号'],['Small','Default','Large']),riverType.index())+'</div>';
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
