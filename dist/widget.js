'use strict';

// Position the editor around the saved centre of the ball. Merely opening it
// near a corner should never move the ball away from the user's chosen spot.
function capturePosition(x,y,width,height,vw,vh){
 const axis=(center,length,extent)=>{
  const pad=Math.max(0,Math.min(10,Math.floor((extent-length)/2)));
  return Math.round(Math.max(pad,Math.min(center-length/2,extent-length-pad)));
 };
 return [axis(x,width,vw),axis(y,height,vh)];
}
// Keep the boat in place. Only use the right side when the left edge
// would cut the action off. These are logical pixels, shared with Layout.cs.
const CAPTURE_BALL=56,CAPTURE_ACTION=240,CAPTURE_GAP=12;
function captureStrip(x,y,vw,vh){
 const size=Math.min(CAPTURE_BALL,vw,vh);
 const [bx,by]=capturePosition(x,y,size,size,vw,vh);
 const margin=Math.min(10,Math.max(0,(vw-size)/2));
 const leftRoom=bx-margin,rightRoom=vw-margin-bx-size;
 const arm=CAPTURE_ACTION+CAPTURE_GAP;
 const reverse=leftRoom<arm&&rightRoom>leftRoom;
 const room=reverse?rightRoom:leftRoom;
 const extra=Math.min(arm,room>=184?room:Math.max(0,vw-2*margin-size));
 const left=reverse?Math.min(bx,vw-margin-size-extra):Math.max(margin,bx-extra);
 return {left:Math.round(left),top:by,width:size+extra,reverse};
}
// Keep the four commands beside the ball, including at the top and bottom edges.
function captureMenu(x,y,vw,vh){
 const size=Math.min(CAPTURE_BALL,vw,vh),pad=Math.max(0,Math.min(10,Math.floor((Math.min(vw,vh)-size)/2)));
 const [bx,by]=capturePosition(x,y,size,size,vw,vh);
 const leftRoom=bx-pad,rightRoom=vw-pad-bx-size;
 const arm=176+CAPTURE_GAP;
 const reverse=leftRoom<arm&&rightRoom>leftRoom;
 const room=reverse?rightRoom:leftRoom;
 const extra=Math.min(arm,room>=140?room:Math.max(0,vw-2*pad-size));
 const width=size+extra,height=Math.min(188,vh-2*pad);
 const left=reverse?Math.min(bx,vw-pad-width):Math.max(pad,bx-extra);
 const top=Math.round(Math.max(pad,Math.min(by+(size-height)/2,vh-pad-height)));
 return {left,top,width,height,reverse,offset:by-top};
}
function mountRiverCapture({save,host=null,restore=null,command=null}){
 const draftKey='relethe:widget:draft',positionKey='relethe:widget:position';
 const read=key=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}};
 const write=(key,value)=>{
  try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify(value));return true}
  catch{return false}
 };
 const stored=read(draftKey),position=read(positionKey);
 let anchor=Array.isArray(position)&&position.length===2&&position.every(Number.isFinite)?position:null;
 let state,open=false,drag=null,dragged=false,busy=false,timeout=0,feedback=0;
 let popup='',hiddenByUser=false;
 let dest=Number.isInteger(stored?.dest)?stored.dest:-1;
 let request=stored?.id||null;
 const post=data=>host?.postMessage(JSON.stringify(data));
 const t=(zh,en)=>state.lang==='zh'?zh:en;
 const svg=name=>'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+riverIcons[name]+'</svg>';
 const el=document.createElement('aside');
 el.id='river-capture';
 el.hidden=true;
 el.className=host?'floating-native':'floating-page';
 el.innerHTML=`
  <button type="button" class="float-ball" aria-controls="float-actions float-menu" aria-expanded="false" aria-haspopup="menu">
   <img draggable="false" alt="" src="./relethe-white.webp">
  </button>
  <div id="float-actions" class="float-strip" hidden>
   <button type="button" class="float-jot" aria-controls="float-card">${svg('square-pen')}<span></span></button>
  </div>
  <div id="float-menu" role="menu" tabindex="-1" hidden>
   <button type="button" role="menuitem" tabindex="-1" data-command="restart">${svg('refresh-cw')}<span></span></button>
   <button type="button" role="menuitem" tabindex="-1" data-command="settings">${svg('settings')}<span></span></button>
   <button type="button" role="menuitem" tabindex="-1" data-command="hide">${svg('eye-off')}<span></span></button>
   <button type="button" role="menuitem" tabindex="-1" data-command="exit">${svg('power')}<span></span></button>
  </div>
  <section id="float-card" hidden>
   <header>
    <div class="float-grip">
     <img draggable="false" alt="" src="./relethe-boat.webp"><strong></strong>
     <span aria-hidden="true"></span>
    </div>
    <button type="button" class="float-main">${svg('maximize')}</button>
    <button type="button" class="float-close">${svg('minus')}</button>
   </header>
   <textarea maxlength="600" rows="3" autocomplete="off" spellcheck="false"></textarea>
   <div class="float-info"><span role="status" aria-live="polite"></span><small dir="ltr"></small></div>
   <footer>
    <label class="float-target">${svg('inbox')}<span></span>${svg('chevron-down')}<select></select></label>
    <button type="button" class="float-save"><span></span>${svg('arrow-up')}</button>
   </footer>
  </section>`;
 document.body.append(el);
 // A browser tab cannot create a desktop window. Keep its workbench in
 // the DOM so folding and restoring cannot discard unfinished form fields.
 const workbench=!host&&restore?document.getElementById('alethe-river'):null;
 let back=null;
 if(workbench){
  workbench.inert=true;
  document.documentElement.setAttribute('data-river-folded','');
  back=document.createElement('button');back.type='button';back.id='river-return';
  back.innerHTML=svg('maximize')+'<span></span>';back.addEventListener('click',restore);
  document.body.append(back);
 }
 const get=s=>el.querySelector(s),ball=get('.float-ball'),panel=get('section'),bar=get('.float-grip');
 const text=get('textarea'),select=get('select'),send=get('.float-save'),status=get('[role=status]');
 const strip=get('.float-strip'),jot=get('.float-jot'),menu=get('#float-menu');
 const items=Array.from(menu.querySelectorAll('[role=menuitem]'));
 const close=get('.float-close'),main=get('.float-main'),count=get('small');
 text.value=typeof stored?.text==='string'?stored.text.slice(0,600):'';
 function place(){
  if(host||el.hidden)return;
  const [x,y]=anchor||[innerWidth-62,innerHeight-90];
  if(popup){
   const p=(popup==='menu'?captureMenu:captureStrip)(x,y,innerWidth,innerHeight);
   el.toggleAttribute('data-reverse',p.reverse);
   el.style.width=p.width+'px';el.style.left=p.left+'px';el.style.top=p.top+'px';
   if(popup==='menu'){
    el.style.height=p.height+'px';el.style.setProperty('--ball-y',p.offset+'px');
   }else el.style.removeProperty('height');
   return;
  }
  el.style.removeProperty('width');el.style.removeProperty('height');
  const [left,top]=capturePosition(x,y,el.offsetWidth,el.offsetHeight,innerWidth,innerHeight);
  el.style.left=left+'px';el.style.top=top+'px';
 }
 function showPopup(kind,reverse=false,offset=0){
  const enteringMenu=kind==='menu'&&popup!=='menu';
  popup=open?'':kind;
  strip.hidden=popup!=='peek';menu.hidden=popup!=='menu';
  el.toggleAttribute('data-peek',popup==='peek');
  el.toggleAttribute('data-menu',popup==='menu');
  el.toggleAttribute('data-reverse',!!popup&&reverse);
  ball.setAttribute('aria-expanded',String(!!popup));
  if(popup==='menu'&&host)el.style.setProperty('--ball-y',Math.max(0,Number(offset)||0)+'px');
  place();
  if(enteringMenu&&popup)menu.focus({preventScroll:true});
 }
 function requestPopup(kind){
  if(open||popup===kind||drag||el.hidden)return;
  if(host)post({type:kind});else showPopup(kind);
 }
 function dismiss(focus=false){
  if(!popup)return;
  showPopup('');post({type:'unpeek'});
  if(focus)ball.focus({preventScroll:true});
 }
 jot.addEventListener('click',()=>expand(true));
 function outside(e){
  if(popup&&!ball.contains(e.target)&&!jot.contains(e.target)&&!menu.contains(e.target))dismiss();
 }
 function blur(){if(!drag)dismiss()}
 if(!host){
  document.addEventListener('pointerdown',outside,true);
  window.addEventListener('blur',blur);
 }
 function showCommands(e){
  e.preventDefault();e.stopPropagation();
  requestPopup('menu');
 }
 // Some embedded browsers disable the native context menu. Accept either
 // event and make opening the same menu idempotent.
 ball.addEventListener('contextmenu',showCommands);
 ball.addEventListener('pointerup',e=>{if(e.button===2)showCommands(e)});
 menu.addEventListener('contextmenu',e=>e.preventDefault());
 menu.addEventListener('click',e=>{
  const item=e.target.closest('[data-command]');
  if(!item||popup!=='menu')return;
  const action=item.dataset.command;
  if(host){
   showPopup('');
   post({type:'menu-action',action});
  }else{
   dismiss();
   if(action==='hide'){hiddenByUser=true;el.hidden=true;back?.focus({preventScroll:true})}
   else command?.(action);
  }
 });
 menu.addEventListener('keydown',e=>{
  const i=items.indexOf(document.activeElement);
  let next;
  if(e.key==='ArrowDown')next=(i+1)%items.length;
  else if(e.key==='ArrowUp')next=i<1?items.length-1:i-1;
  else if(e.key==='Home')next=0;
  else if(e.key==='End')next=items.length-1;
  else if(e.key==='Tab'){e.preventDefault();dismiss(true);return}
  else return;
  e.preventDefault();e.stopPropagation();items[next].focus({preventScroll:true});
 });
 function name(node,value){node.title=value;node.setAttribute('aria-label',value)}
 function destination(){
  get('.float-target span').textContent=select.selectedOptions[0]?.textContent||'';
  get('.float-target svg').innerHTML=riverIcons[dest===-1?'inbox':'folder-closed'];
 }
 function controls(){
  const has=!!text.value.trim();
  send.disabled=!has||busy;select.disabled=busy;text.readOnly=busy;
  count.textContent=text.value.length+' / 600';
  ball.toggleAttribute('data-draft',has);
 }
 function message(s='',error=false){
  clearTimeout(feedback);
  status.toggleAttribute('data-error',error);
  status.textContent=s||t('Ctrl + Enter 保存','Ctrl + Enter to save');
  status.title=status.textContent;
 }
 function draft(){
  return write(draftKey,text.value?{text:text.value,dest,id:request}:null);
 }
 function edited(){
  request=null;controls();
  if(!draft())message(t('草稿暂未写入本机','Draft could not be stored'),true);
  else message();
 }
 function configure(config){
  state=config;
  el.lang=state.lang==='zh'?'zh-CN':'en';
  el.dataset.theme=state.dark?'dark':'light';
  el.dataset.size=String(state.size);
  const title=t('灵感速记','Quick capture');
  el.setAttribute('aria-label',title);get('strong').textContent=title;
  ball.setAttribute('aria-label',t('展开灵感速记 · 右击打开菜单 · 可拖动','Open quick capture · Right-click for menu · Drag to move'));
  menu.setAttribute('aria-label',t('悬浮球菜单','Floating ball menu'));
  const labels=t(['重启','设置','隐藏','退出'],['Restart','Settings','Hide','Exit']);
  items.forEach((item,i)=>item.querySelector('span').textContent=labels[i]);
  items[3].setAttribute('aria-description',host?t('退出洄川','Quit ReLethe'):t('退出悬浮模式，回到首页','Exit floating mode and return to Today'));
  get('.float-jot span').textContent=t('记录灵感瞬间','Capture an idea');
  if(back)back.querySelector('span').textContent=t('返回工作台','Open workbench');
  name(main,t('返回工作台','Open workbench'));name(close,t('收为悬浮球 (Esc)','Fold to ball (Esc)'));
  bar.title=t('拖动调整位置','Drag to move');
  text.placeholder=t('写下灵感，或粘贴链接…','Capture an idea or paste a link…');
  text.setAttribute('aria-label',title);select.setAttribute('aria-label',t('保存到','Save to'));
  get('.float-save span').textContent=t('保存','Save');
  const missing=!state.spaces.some(([id])=>id===dest);
  if(missing){dest=-1;request=null;draft()}
  select.replaceChildren(...state.spaces.map(([id,label])=>new Option(label,String(id),false,id===dest)));
  destination();controls();message(missing?t('原仓库已移除，请确认保存位置','Workspace removed. Check destination.'):'',missing);
  el.hidden=hiddenByUser;place();
 }
 function expand(value,notify=true){
  showPopup('');
  open=value;panel.hidden=!open;ball.hidden=open;
  el.toggleAttribute('data-open',open);
  if(notify)post({type:open?'expand':'fold'});
  place();
  if(open)text.focus({preventScroll:true});else ball.focus({preventScroll:true});
 }
 function complete(data){
  if(!busy||request!==data.id)return;
  clearTimeout(timeout);busy=false;
  if(data.result==='saved'){
   text.value='';request=null;draft();
   message(t('已存入','Saved to ')+select.selectedOptions[0].textContent);
   feedback=setTimeout(()=>message(),2400);
  }else if(data.result==='storage')message(t('存储不足，未保存','Storage full. Not saved.'),true);
  else if(data.result==='invalid'){request=null;message(t('请检查保存位置','Check destination'),true)}
  else message(t('未收到确认，请重试','No confirmation. Retry.'),true);
  controls();if(open)text.focus({preventScroll:true});
 }
 function submit(){
  if(busy||!text.value.trim())return;
  request=request||crypto.randomUUID();draft();busy=true;controls();
  message(t('正在保存…','Saving…'));
  const data={type:'capture',text:text.value,dest,id:request};
  timeout=setTimeout(()=>complete({id:data.id,result:'timeout'}),6000);
  try{if(host)post(data);else complete(save(data))}catch{complete({id:data.id,result:'error'})}
 }
 text.addEventListener('input',edited);
 select.addEventListener('change',()=>{dest=Number(select.value);destination();edited()});
 send.addEventListener('click',submit);
 close.addEventListener('click',()=>expand(false));
 main.addEventListener('click',()=>{
  if(restore)return restore();
  expand(false);post({type:'restore'});
 });
 function escapePage(e){
  if(e.isComposing||e.key!=='Escape'||!workbench)return;
  e.preventDefault();e.stopPropagation();
  if(open)expand(false);
  else if(popup)dismiss(true);
  else restore();
 }
 if(workbench)document.addEventListener('keydown',escapePage,true);
 el.addEventListener('keydown',e=>{
  if(e.isComposing||e.keyCode===229)return;
  if(e.target===ball&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){
   e.preventDefault();e.stopPropagation();requestPopup('peek');return;
  }
  if(e.target===ball&&(e.key==='ContextMenu'||e.key==='F10'&&e.shiftKey)){
   showCommands(e);return;
  }
  if(e.key==='Escape'&&popup){e.preventDefault();e.stopPropagation();dismiss(true);return}
  if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();expand(false)}
  if(e.target===text&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)){
   e.preventDefault();if(!e.repeat)submit();
  }
 });
 // Only a primary click reveals the capture action. Dragging never opens it.
 ball.addEventListener('click',e=>{
  if(e.button!==0||dragged&&e.detail)return;
  if(popup==='peek')dismiss();else requestPopup('peek');
 });
 for(const node of [bar,ball]){
  node.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0)return;
   dragged=false;
   const r=node===ball&&popup?ball.getBoundingClientRect():el.getBoundingClientRect();
   drag={id:e.pointerId,startX:e.screenX,startY:e.screenY,x:e.clientX-r.left,y:e.clientY-r.top};
   node.setPointerCapture(e.pointerId);
   if(host)post({type:'drag-start',x:drag.x,y:drag.y});
  });
  node.addEventListener('pointermove',e=>{
   if(!drag||drag.id!==e.pointerId)return;
   if(!dragged&&Math.hypot(e.screenX-drag.startX,e.screenY-drag.startY)<4)return;
   dragged=true;
   if(popup)dismiss();
   if(host)return post({type:'drag'});
   anchor=[e.clientX-drag.x+el.offsetWidth/2,e.clientY-drag.y+el.offsetHeight/2];
   place();
  });
  const release=e=>{
   if(!drag||drag.id!==e.pointerId)return;
   drag=null;
   if(host)post({type:'drag-end'});
   else if(dragged){
    const r=el.getBoundingClientRect();
    anchor=[r.left+r.width/2,r.top+r.height/2];write(positionKey,anchor);
   }
  };
  for(const event of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(event,release);
 }
 if(!host)window.addEventListener('resize',place);
 function destroy(){
  if(workbench){
   document.removeEventListener('keydown',escapePage,true);back.remove();
   document.documentElement.removeAttribute('data-river-folded');workbench.inert=false;
  }
  clearTimeout(timeout);clearTimeout(feedback);
  window.removeEventListener('blur',blur);
  document.removeEventListener('pointerdown',outside,true);window.removeEventListener('resize',place);el.remove();
 }
 return {configure,complete,showPopup,fold:()=>expand(false,false),destroy};
}

if(document.documentElement.hasAttribute('data-capture-window')&&window===window.top&&
   location.origin==='https://relethe.example'&&window.chrome?.webview){
 const host=window.chrome.webview,widget=mountRiverCapture({host});
 host.addEventListener('message',event=>{
  if(typeof event.data!=='string')return;
  let data;
  try{data=JSON.parse(event.data)}catch{return}
  if(data?.type==='widget-config')widget.configure(data);
  if(data?.type==='widget-result')widget.complete(data);
  if(data?.type==='widget-peek')widget.showPopup('peek',data.reverse);
  if(data?.type==='widget-menu')widget.showPopup('menu',data.reverse,data.offset);
  if(data?.type==='widget-unpeek')widget.showPopup('');
  if(data?.type==='widget-fold')widget.fold();
 });
 // Report the WebView's true CSS scale. Window DPI alone can leave a
 // 350-pixel native surface with only 175 CSS pixels for the whole editor.
 let scale=window.devicePixelRatio||1,media;
 function observeScale(){
  media?.removeEventListener('change',observeScale);
  const next=window.devicePixelRatio||1;
  if(next!==scale){
   scale=next;host.postMessage(JSON.stringify({type:'scale',scale}));
  }
  media=window.matchMedia('(resolution: '+scale+'dppx)');
  media.addEventListener('change',observeScale);
 }
 observeScale();
 window.addEventListener('resize',()=>{if(window.devicePixelRatio!==scale)observeScale()});
 host.postMessage(JSON.stringify({type:'ready',scale,cssWidth:innerWidth,cssHeight:innerHeight}));
}
