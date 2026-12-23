'use strict';

// The switches shortlist models. Selecting a destination is a separate, explicit action.
// A previous single connection becomes a profile. Only non-secret metadata is migrated.
function createModelPool(db,persist){
 const builtins=['claude','gemini','mistral','deepseek'],ids=[...builtins,'custom'];
 const keys=new Map();
 const validEndpoint=raw=>{
  try{
   const u=new URL(raw);
   return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&
    !raw.includes('?')&&!raw.includes('#')&&!/\s/.test(raw);
  }catch{return false}
 };
 const old=db.settings||{},previous=db.modelPool;
 const profiles={};
 for(const id of ids){
  const src=previous?.profiles?.[id];
  if(src&&typeof src.endpoint==='string'&&validEndpoint(src.endpoint)&&typeof src.model==='string'&&src.model)
   profiles[id]={endpoint:src.endpoint,model:src.model,anonymous:src.anonymous===true};
 }
 const enabled=Array.isArray(previous?.enabled)?ids.filter(id=>previous.enabled.includes(id)):builtins.slice(0,3);
 let active=previous?.active;
 if(!previous&&old.endpoint&&validEndpoint(old.endpoint)&&old.model){
  const model=String(old.model);
  active=builtins.find(id=>model.toLowerCase().startsWith(id))||'custom';
  profiles[active]={endpoint:old.endpoint,model,anonymous:!!old.anonymous};
  if(!enabled.includes(active))enabled.push(active);
 }
 if(!enabled.includes(active)||!profiles[active])active='local';
 db.modelPool={profiles,enabled,active};db.settings={};
 const state=()=>db.modelPool;
 const profile=id=>ids.includes(id)?state().profiles[id]:undefined;
 const included=id=>state().enabled.includes(id);
 const ready=id=>!!(profile(id)&&(profile(id).anonymous||keys.has(id)));
 const current=()=>included(state().active)&&ready(state().active)?state().active:'local';
 function connection(){
  const id=current();
  if(id==='local')return null;
  return {...profile(id),token:keys.get(id)||''};
 }
 function change(mutator){
  const prior=state();
  db.modelPool={...prior,profiles:{...prior.profiles},enabled:[...prior.enabled]};
  mutator(state());
  if(persist())return true;
  db.modelPool=prior;
  return false;
 }
 function toggle(id){
  if(!ids.includes(id)||id==='custom'&&!profile(id))return false;
  return change(next=>{
   if(included(id)){
    next.enabled=next.enabled.filter(item=>item!==id);
    if(next.active===id)next.active='local';
   }else next.enabled.push(id);
  });
 }
 function choose(id){
  if(id!=='local'&&(!included(id)||!ready(id)))return false;
  return change(next=>next.active=id);
 }
 function configure(id,raw,model,token=''){
  const endpoint=raw.trim().replace(/\/+$/,'');
  model=model.trim();
  if(!ids.includes(id)||!validEndpoint(endpoint)||!model)return 'invalid';
  const before=profile(id);
  const same=before?.endpoint===endpoint;
  const key=token.trim()||(same?keys.get(id):'')||'';
  if(same&&!before.anonymous&&!key)return 'key';
  const saved=change(next=>{
   next.profiles[id]={endpoint,model,anonymous:!key};
   if(!included(id))next.enabled.push(id);
   next.active=id;
  });
  if(!saved)return 'storage';
  if(key)keys.set(id,key);else keys.delete(id);
  return 'saved';
 }
 function remove(id){
  if(!profile(id))return false;
  if(!change(next=>{
   delete next.profiles[id];
   next.enabled=next.enabled.filter(x=>x!==id);
   if(next.active===id)next.active='local';
  }))return false;
  keys.delete(id);return true;
 }
 return {ids,profile,included,ready,current,connection,toggle,choose,configure,remove,hasKey:id=>keys.has(id),clearKeys:()=>keys.clear()};
}

function createRiverModels({db,T,esc,icon,$,B,field,val,submit,cancel,modal,dialog,close,persist,say,paint}){
 const pool=createModelPool(db,persist);
 const name=id=>({claude:'Claude',gemini:'Gemini',mistral:'Mistral',deepseek:'DeepSeek',
  custom:T('自定义','Custom'),local:T('本地规则','Local rules')})[id];
 const remote=()=>pool.current()!=='local';
 const provider=()=>remote()?pool.profile(pool.current()).model:name('local');
 const status=id=>!pool.profile(id)?T('待配置','Setup needed'):pool.ready(id)?pool.profile(id).model:T('需填写密钥','Key required');
 const shown=()=>pool.ids.filter(id=>id!=='custom'||pool.profile(id));
 function mark(id){
  if(id==='local'||id==='custom')return '<span class="model-symbol" aria-hidden="true">'+icon(id==='local'?'hard-drive':'bot')+'</span>';
  return '<span class="model-symbol logo-'+id+'" aria-hidden="true"></span>';
 }
 function switcher(id){
  return `<button type="button" role="switch" class="model-switch" data-open="model-toggle:${id}" aria-label="${name(id)}" aria-checked="${pool.included(id)}" title="${pool.included(id)?T('从对话选项中移除','Hide in chat'):T('加入对话选项','Show in chat')}"><span></span></button>`;
 }
 function renderRail(){
  const title=T('模型选择','Model pool'),settings=T('模型设置','Model settings');
  $('.model-pool').innerHTML=`<div class="pool-head">
   <span id="model-pool-title">${title}</span>
   <button type="button" class="model-adjust" data-open="model-menu" aria-label="${settings}" title="${settings}" aria-haspopup="dialog">${icon('adjust')}</button>
  </div><div class="pool-items">${shown().map(id=>`<div class="pool-row">
    <button type="button" class="pool-name" data-open="model-edit:${id}" aria-haspopup="dialog" title="${esc(name(id)+' · '+status(id))}" aria-label="${T('配置 ','Configure ')+name(id)}">${mark(id)}<span>${name(id)}</span>${pool.current()===id?icon('check'):''}</button>
    ${switcher(id)}</div>`).join('')}</div>`;
 }
 function choices(){
  const list=shown().filter(pool.included);
  return `<label class="model-chooser">${mark(pool.current())}<select data-model-select aria-label="${T('对话模型','Chat model')}">${['local',...list].map(id=>
    `<option value="${id}" ${id===pool.current()?'selected':''}>${esc(name(id)+(id!=='local'&&!pool.ready(id)?' · '+status(id):''))}</option>`).join('')}
    <option value="manage">${T('模型设置…','Model settings…')}</option></select>${icon('chevron-down')}</label>`;
 }
 function info(){
  if(!remote())return T('当前使用本地规则。选择已配置的模型即可自由对话。','Local rules are active. Select a configured model for free-form chat.');
  const p=pool.profile(pool.current());
  return name(pool.current())+' · '+p.model+' · '+new URL(p.endpoint).host+'　'+T('发送时会附上近期对话和本工作台的想法标题、摘要与评分。','Requests include recent chat, idea titles, summaries and scores.');
 }
 const chooser=()=>'<div class="chat-model">'+choices()+'</div>';
 const hint=()=>'<p class="hint model-hint">'+esc(info())+'</p>';
 const settings=()=>'<div class="model-settings-rows">'+listRows()+'</div>';
 function listRows(){
  const active=pool.current();
  return `<div class="model-choices">${['local',...pool.ids].map(id=>{
   const local=id==='local',ready=local||pool.ready(id),selected=active===id;
   const description=local?T('无需联网','Works offline'):pool.ready(id)?status(id)+' · '+new URL(pool.profile(id).endpoint).host:status(id);
   const primary=selected?'':ready&&(local||pool.included(id))?B('model-use:'+id,T('使用','Use'),'','quiet'):'';
   return `<div class="model-option">${mark(id)}<div class="model-description"><strong>${name(id)}</strong>
      <small title="${esc(description)}">${esc(description)}</small></div>
      ${selected?'<span class="model-in-use">'+T('使用中','Active')+'</span>':primary}
      ${!local?B('model-edit:'+id,pool.profile(id)?T('编辑','Edit'):T('配置','Set up')):''}
      ${!local&&(id!=='custom'||pool.profile(id))?switcher(id):''}</div>`;
  }).join('')}</div><p class="hint">${T('侧栏开关决定哪些模型出现在对话选项里。每次只使用一个模型，对话、大纲和教程共用当前选择。','Sidebar switches control which models appear in chat. One selected model handles chat, outlines and tutorials.')}</p>`;
 }
 function refresh(focusId='',origin){
  renderRail();
  for(const el of document.querySelectorAll('#alethe-river .model-settings-rows'))el.innerHTML=listRows();
  if($('.chat-model'))$('.chat-model').innerHTML=choices();
  if($('.model-hint'))$('.model-hint').textContent=info();
  paint();
  if(focusId){
   const parent=origin||(dialog.open?dialog:$('.model-pool'));
   parent.querySelector('[data-open="model-toggle:'+focusId+'"]')?.focus({preventScroll:true});
  }
 }
 function manager(){
  modal(icon('adjust')+T('模型设置','Model settings'),'model-menu',settings(),B('close',T('完成','Done'),'','solid'),'model-dialog');
 }
 function edit(id){
  if(!pool.ids.includes(id))return;
  const config=pool.profile(id);
  const keyLabel=config&&!config.anonymous&&!pool.hasKey(id)?T('API 密钥','API key'):T('API 密钥（可选）','API key (optional)');
  const form=field(T('接口地址（OpenAI 兼容）','OpenAI-compatible base URL'),'endpoint',config?.endpoint,'https://…/v1','type="url" autofocus required autocomplete="off"')+
    field(T('模型名称','Model ID'),'model',config?.model,T('填写接口提供的模型 ID','Model ID from the provider'),'required maxlength="200"')+
    field(keyLabel,'apiKey','',pool.hasKey(id)?T('留空沿用本页密钥','Leave blank to keep the key for this page'):'sk-…','type="password" autocomplete="new-password"')+
    '<p class="hint">'+T('仅使用可信、允许浏览器访问的 HTTPS 接口。密钥仅在本页有效，刷新后需重新填写。保存不会发送内容，发起对话或生成时才会连接该接口。','Use a trusted HTTPS endpoint that allows browser requests. Keys stay in memory until reload. Saving does not send content. Only chat and generation contact this endpoint.')+'</p>';
  modal(mark(id)+esc(name(id))+' · '+T('模型设置','Model settings'),'model-edit',form,
   (config?B('model-remove:'+id,T('断开连接','Disconnect'),'','model-disconnect'):'')+cancel()+submit(T('保存并使用','Save and use')),'model-dialog');
  dialog.querySelector('form').dataset.profile=id;
 }
 function save(f){
  const id=f.dataset.profile,previous=pool.profile(id),endpoint=val(f,'endpoint').replace(/\/+$/,'');
  if(previous&&previous.endpoint!==endpoint&&pool.hasKey(id)&&!val(f,'apiKey')){
   say(T('更换接口后需重新填写密钥，原密钥不会转发。','Enter the key again for the new endpoint. The previous key will not be forwarded.'));return;
  }
  const result=pool.configure(id,endpoint,val(f,'model'),val(f,'apiKey'));
  if(result==='invalid')return say(T('请填写 HTTPS 接口地址和模型名称。','Enter an HTTPS endpoint and model ID.'));
  if(result==='key')return say(T('请重新填写密钥。','Re-enter the key to use this connection.'));
  if(result!=='saved')return say('');
  close(true);refresh();say(T('已选用 ','Now using ')+name(id));
 }
 function use(id){
  if(!pool.choose(id))return say('');
  if(dialog.open)close(true);
  refresh();say(T('已选用 ','Now using ')+name(id));
 }
 function select(el){
  const id=el.value;
  if(id==='manage'||id!=='local'&&!pool.ready(id)){
   el.value=pool.current();
   return id==='manage'?manager():edit(id);
  }
  use(id);
  $('[data-model-select]')?.focus({preventScroll:true});
 }
 function action(k,id,button){
  if(k==='model-menu')return manager();
  if(k==='model-use')return use(id);
  if(!pool.ids.includes(id))return;
  if(k==='model-edit')return edit(id);
  if(k==='model-toggle'){
   const wasActive=pool.current()===id;
   if(!pool.toggle(id))return say('');
   refresh(id,button?.closest('.model-settings-rows'));
   if(wasActive)say(T('已切回本地规则','Switched to local rules'));
   else if(pool.included(id)&&!pool.ready(id))say(T('已加入对话选项，配置接口后即可使用。','Added to chat options. Configure the connection before use.'));
  }
  if(k==='model-remove'){
   if(!confirm(T('断开 '+name(id)+' 并清除该模型的连接配置？','Disconnect '+name(id)+' and remove this configuration?')))return;
   if(!pool.remove(id))return say('');
   close(true);refresh();say(T('已断开连接','Disconnected'));
  }
 }
 return {renderRail,remote,provider,connection:pool.connection,clearKeys:pool.clearKeys,settings,hint,chooser,action,select,save};
}
