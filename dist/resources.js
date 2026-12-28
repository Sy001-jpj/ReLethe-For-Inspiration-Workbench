'use strict';

// Convert only literal color tokens to hex. No user-supplied CSS is rendered.
// A hex code and its RGB equivalent on the same line represent one swatch.
function riverDesignColors(text){
 const colors=new Set();
 const hex=n=>n.toString(16).padStart(2,'0');
 const tokens=/#([a-f0-9]{3,4}|[a-f0-9]{6}|[a-f0-9]{8})(?![a-z0-9_])|\brgba?\(\s*([^()]{1,64})\)/gi;
 for(const [,code,rgb] of text.normalize('NFKC').matchAll(tokens)){
  let value;
  if(code)value=code.length<5?[...code].map(c=>c+c).join(''):code;
  else{
   const parts=rgb.trim().replace(/\s*\/\s*/,' ').split(/\s*,\s*|\s+/);
   if(parts.length<3||parts.length>4)continue;
   const channels=parts.map((part,i)=>{
    if(!/^(?:\d+(?:\.\d+)?|\.\d+)%?$/.test(part))return NaN;
    const n=parseFloat(part),max=part.endsWith('%')?100:i===3?1:255;
    return n<=max?Math.round(n/max*255):NaN;
   });
   if(!channels.every(Number.isFinite))continue;
   value=channels.map(hex).join('');
  }
  if(value.length===8&&value.slice(-2).toLowerCase()==='ff')value=value.slice(0,6);
  colors.add('#'+value.toUpperCase());
 }
 return [...colors];
}

// Entries stay with the workbench JSON, including its existing backup. Never
// render submitted markup or execute skill definitions or pasted prompts.
function createResourceStore({db,active=()=>[],spaceName=()=>'',ids,urlOf,fold,tagKey,persist,saveWithTags}){
 const kinds=['prompt','skill','design','web','video'];
 if(!Array.isArray(db.resources))db.resources=[];
 const get=id=>db.resources.find(x=>x.id===id);
 const linkKind=k=>k==='web'||k==='video';
 // Validate first. The editor only commits metadata once local images are stored.
 function prepare(data,id='',imageTitle=''){
  const old=id&&get(id);
  if(id&&!old)return {error:'missing'};
  if(!kinds.includes(data.kind))return {error:'kind'};
  const url=riverLibraryAddress(data.url,urlOf),kind=data.kind;
  if(!url&&(data.url.trim()||linkKind(kind)))return {error:'url'};
  const body=data.body.trim()?data.body:'';
  const images=data.images??old?.images??[];
  if(!body&&kind==='prompt')return {error:'prompt'};
  if(!body&&!url&&!images.length)return {error:'content'};
  const name=data.title.trim()||body.trim().split(/\r?\n/,1)[0].slice(0,80)||(url&&new URL(url).hostname)||imageTitle||kind;
  const tags=new Map();
  for(const t of data.tags){
   const key=tagKey(t);
   if(key&&!tags.has(key))tags.set(key,t);
  }
  const now=Date.now();
  const item={id:old?.id||ids(),kind,title:name,body,images,url,note:data.note.trim(),tags:[...tags.values()],created:old?.created??now,modified:now};
  if(kind==='design'&&old?.showPalette===true&&riverDesignColors(body).length)item.showPalette=true;
  function commit(){
   const previous=db.resources;
   if(old&&get(id)!==old)return false;
   db.resources=[item,...previous.filter(x=>x!==old)];
   if(saveWithTags())return true;
   db.resources=previous;return false;
  }
  return {item,commit};
 }
 function write(data,id=''){
  const {item,commit,error}=prepare(data,id);
  if(error)return {error};
  return commit()?{item}:{error:'storage'};
 }
 function togglePalette(id){
  const x=get(id);
  if(x?.kind!=='design')return {error:'kind'};
  if(!x.showPalette&&!riverDesignColors(x.body).length)return {error:'colors'};
  const previous=db.resources;
  const item={...x,showPalette:!x.showPalette};
  db.resources=previous.map(entry=>entry===x?item:entry);
  if(persist())return {item};
  db.resources=previous;return {error:'storage'};
 }
 function remove(id){
  const previous=db.resources;
  if(!get(id))return false;
  db.resources=previous.filter(x=>x.id!==id);
  if(persist())return true;
  db.resources=previous;return false;
 }
 // One live collection over existing data. Keep links to the actual ideas and
 // read-only shares. Never duplicate a card or persist a second source of truth.
 const types=[...kinds,'library','star'];
 function items(){
  const libraries=(db.savedLibraries||[]).map(x=>({...x,kind:'library',body:x.share?.desc||''}));
  const stars=active().filter(x=>x.star).map(x=>({...x,kind:'star',workspace:spaceName(x.a)}));
  const stamp=x=>x.modified||x.starredAt||x.created||0;
  return [...db.resources,...libraries,...stars].sort((a,b)=>stamp(b)-stamp(a));
 }
 const filter=(options,list=items())=>riverLibraryFilter(options,list,fold,tagKey);
 return {kinds,types,linkKind,get,prepare,write,togglePalette,remove,items,filter};
}

function riverLibraryAddress(input,urlOf){
 const raw=input.trim();
 if(!raw)return '';
 if(/^https?:\/\//i.test(raw))return urlOf(raw)?raw:'';
 if(/^[^\s/:?#]+\.[^\s/:?#]+(?::\d+)?(?:[/?#]|$)/u.test(raw)&&urlOf('https://'+raw))return 'https://'+raw;
 return '';
}

function riverLibraryFilter({kind='',tag='',q='',labels={}}={},list,fold,tagKey){
 const terms=fold(q).split(/\s+/u).filter(Boolean);
 return list.filter(x=>{
  if(kind&&x.kind!==kind)return false;
  if(tag===null?x.tags.length:tag&&!x.tags.some(t=>tagKey(t)===tag))return false;
  if(!terms.length)return true;
  const text=fold([x.title,x.summary,x.body,x.note,x.url,x.kind,labels[x.kind],x.owner,x.workspace,
   x.share?.title,...x.tags,...x.tags.map(t=>'#'+t)].join(' '));
  let inner;
  return terms.every(t=>{
   if(text.includes(t))return true;
   if(x.kind!=='library'||!x.share)return false;
   inner??=fold(x.share.ideas.map(i=>[i.title,i.summary,i.body].join(' ')).join(' '));
   return inner.includes(t);
  });
 });
}

function createRiverLibraryImages(getFile){
 // Read only visible previews from the current local file database. Grid and reader
 // have separate lifetimes, so closing the reader leaves the card previews intact.
 const viewers=new Map();
 function dispose(root){
  const viewer=viewers.get(root);
  if(!viewer)return;
  viewer.observer.disconnect();
  for(const url of viewer.urls)URL.revokeObjectURL(url);
  viewers.delete(root);
 }
 function mount(root){
  dispose(root);
  const images=root.querySelectorAll('img[data-review-photo],img[data-reference-photo]');
  if(!images.length)return;
  const urls=new Set();
  async function showImage(img){
   const fallback=()=>{img.hidden=true;img.nextElementSibling.hidden=false};
   try{
    const blob=await getFile(img.dataset.reviewPhoto||img.dataset.referencePhoto);
    if(!img.isConnected||viewers.get(root)?.urls!==urls)return;
    if(!riverPhotoTypes.has(blob.type))return fallback();
    const url=URL.createObjectURL(blob);
    urls.add(url);img.onerror=fallback;img.src=url;
   }catch{fallback()}
  }
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting){
    observer.unobserve(entry.target);showImage(entry.target);
   }
  },{rootMargin:'240px'});
  viewers.set(root,{observer,urls});
  for(const img of images)observer.observe(img);
 }
 return {mount,dispose};
}

// Favorites and reviews share controls and search rules, but filter different lists.
function createRiverLibraryUI(ctx,prefix,glyph,selectedTag){
 const {T,icon,esc,tagKey,tagChip,tagCounts,dialog,close,modal,memo,say,B}=ctx;
 const typeIcon=k=>'<span class="res-icon" data-kind="'+k+'">'+icon(glyph[k])+'</span>';
 function chips(list,clickable=true){
  return list.map(t=>clickable?`<button type="button" data-open="${prefix}-tag" data-tag="${esc(tagKey(t))}" aria-pressed="${selectedTag()===tagKey(t)}">${tagChip(t)}</button>`:tagChip(t)).join('');
 }
 function link(x,full=false){
  if(!x.url||!ctx.urlOf(x.url))return '';
  return `<a class="res-link" target="_blank" rel="noopener noreferrer" href="${esc(x.url)}" title="${esc(x.url)}">
   <span>${esc(full?x.url:new URL(x.url).hostname)}</span>${icon('arrow-up-right')}</a>`;
 }
 function categoryButtons(types,all,kind,labels){
  const counts={all:all.length};
  for(const x of all)counts[x.kind]=(counts[x.kind]||0)+1;
  return types.map(k=>`<button data-open="${prefix}-kind:${k}" data-kind="${k}" type="button" aria-pressed="${(kind||'all')===k}">
    ${typeIcon(k)}<span>${labels[k]}</span><small>${counts[k]||0}</small></button>`).join('');
 }
 function tagFilters(scope,tag){
  const tags=tagCounts(scope).map(t=>t.name);
  const untagged=scope.some(x=>!x.tags.length);
  if(tag===null?!untagged:tag&&!tags.some(t=>tagKey(t)===tag))tag='';
  const filters=tags.length?`<div class="res-tags" role="group" aria-label="${T('索引标签','Tags')}">
   <b>${T('索引标签','Tags')}</b>
   <button class="res-any" type="button" data-open="${prefix}-tag" data-tag="" aria-pressed="${tag===''}">${T('全部','All')}</button>
   <div class="res-chips">${chips(tags)}</div>
   ${untagged?`<button class="res-any" type="button" data-open="${prefix}-tag" aria-pressed="${tag===null}">${T('未分类','Untagged')}</button>`:''}</div>`:'';
  return {tag,html:filters};
 }
 async function copy(text){
  if(!text)return;
  try{await navigator.clipboard.writeText(text);say(T('已复制','Copied'));return}catch{}
  // File URLs and some embedded browsers can deny Clipboard API access.
  const area=document.createElement('textarea'),active=document.activeElement;
  area.value=text;area.readOnly=true;area.style.cssText='position:fixed;left:-9999px;top:0';
  (dialog.open?dialog:document.body).append(area);
  let copied=false;
  try{area.select();copied=document.execCommand('copy')}catch{}finally{area.remove();active?.focus({preventScroll:true})}
  if(copied)return say(T('已复制','Copied'));
  if(dialog.open)close(true);
  modal(T('手动复制','Copy manually'),prefix+'-manual',memo(T('按 Ctrl+C 或 ⌘C 复制','Press Ctrl+C or ⌘C to copy'),'manual','','',7),B('close',T('完成','Done')));
  const target=dialog.querySelector('textarea');target.value=text;target.readOnly=true;target.select();
 }
 return {typeIcon,chips,link,categoryButtons,tagFilters,copy};
}

function createRiverFavorites(ctx){
 const {$,dialog,T,icon,B,primary,mini,esc,title,empty,box,field,memo,pick,val,cancel,submit,modal,
  close,render,paint,say,go,tagKey,startTags,tagHead,tagPreview,selectedTags,pictures,panel,libraryImages,fileTx}=ctx;
 const store=createResourceStore(ctx);
 const shared=createSharedLibraries(ctx,reveal);
 const names=()=>({all:T('全部','All'),prompt:'Prompt',skill:'Skill',design:'Design',web:T('网址收藏','Websites'),
  video:T('视频链接','Videos'),library:T('分享库','Libraries'),star:T('星标灵感','Starred')});
 const glyph={all:'layers',prompt:'sparkles',skill:'wrench',design:'palette',web:'globe',video:'play',library:'library',star:'star'};
 const label=()=>T('收藏','Favorites');
 const add=()=>T('新增收藏','Add favorite');
 const addLibrary=()=>T('收藏分享库','Save library');
 let kind='',tag='',q='';
 const reset=()=>{kind='';tag='';q=''};
 const count=n=>T(n+' 条',n+(n===1?' item':' items'));
 const {typeIcon,chips,link,copy,tagFilters,categoryButtons}=createRiverLibraryUI(ctx,'res',glyph,()=>tag);
 // Keep useful filters after editing, clearing only those hiding the saved item.
 function reveal(type,id){
  if(kind&&kind!==type)kind=type;
  const selected=store.items().filter(x=>x.id===id&&x.kind===type);
  if(!store.filter({tag},selected).length)tag='';
  if(!store.filter({q,labels:names()},selected).length)q='';
 }
 function copyButtons(x){
  const contentLabel=({prompt:T('复制 Prompt','Copy prompt'),skill:T('复制 Skill','Copy skill')})[x.kind]||T('复制内容','Copy text');
  const key=esc(x.id)+(x.kind==='star'||x.kind==='library'?':'+x.kind:'');
  return (x.body&&x.kind!=='library'&&(x.kind!=='star'||x.body!==x.url)?B('res-copy:'+key,contentLabel,'copy','res-copy'):'')+
   (x.url?B('res-link:'+key,T('复制链接','Copy link'),'link-2','res-copy'):'');
 }
 function photo(meta,i){
  return `<img data-reference-photo="${esc(meta.id)}" alt="${T('参考图 ','Reference image ')}${i+1}" decoding="async"><span hidden>${T('本机图片不可用','Local image unavailable')}</span>`;
 }
 function swatches(x,interactive=false){
  if(x.kind!=='design'||x.showPalette!==true)return '';
  const colors=riverDesignColors(x.body);
  if(!colors.length)return '';
  const dots=colors.map((color,i)=>{
   const dot=`<span class="res-color" style="background-color:${color}" title="${color}"></span>`;
   return interactive?`<button type="button" data-open="res-color:${esc(x.id)}:${i}" aria-label="${T('复制 ','Copy ')}${color}">${dot}</button>`:dot;
  }).join('');
  return `<span class="res-palette" role="group" aria-label="${T('配色','Palette')} ${colors.join(', ')}">${dots}</span>`;
 }
 function paletteButton(x){
  const label=x.showPalette?T('隐藏配色','Hide palette'):T('显示配色','Show palette');
  return `<button type="button" class="btn res-toggle" data-open="res-palette:${esc(x.id)}" aria-pressed="${!!x.showPalette}">${icon('palette')}<span>${label}</span></button>`;
 }
 function card(x){
  const id=esc(x.id),lib=x.kind==='library',star=x.kind==='star';
  let tools,action='res-view:'+id,source='',footer=copyButtons(x);
  if(lib){
   action='saved-read:'+id;
   tools=mini('saved-edit:'+id,T('编辑收藏和标签','Edit library and tags'),'pencil')+
    mini('saved-remove:'+id,T('取消收藏分享库','Unsave library'),'bookmark-check',true);
   const n=x.share?.ideas.length;
   source=[x.owner,x.share?T(n+' 条灵感',n+(n===1?' idea':' ideas')):''].filter(Boolean).join(' · ');
   source=[source,ctx.iso(x.created)].filter(Boolean).join(' · ');
   if(x.share)footer=B(action,T('查看内容','Read library'),'book-open','res-copy');
   if(!x.tags.length)footer+=B('saved-tags:'+id,T('添加标签','Add tags'),'plus','res-copy');
  }else if(star){
   action='edit:'+id;
   source=[x.workspace,x.published?T('已发布','Published'):T('未发布','Unpublished'),ctx.iso(x.created)].join(' · ');
   tools=mini(action,T('想法详情','Idea details'),'pencil')+mini('star:'+id,T('取消收藏','Unsave'),'star',true);
   if(!footer)footer=B(action,T('查看灵感','Open idea'),'lightbulb','res-copy');
   const organize=x.a<0?mini('move:'+id,T('归入工作台','Move to workspace'),'folder-input'):
    mini('publish:'+id,ctx.pub(x),x.published?'undo-2':'check');
   footer+='<div class="res-tools">'+organize+mini('trash:'+id,T('移入回收站','Move to trash'),'trash-2')+'</div>';
  }else{
   tools=mini('res-edit:'+id,T('编辑','Edit'),'pencil')+mini('res-remove:'+id,T('删除','Delete'),'trash-2');
  }
  const text=(x.summary||x.body||'').trim();
  const refs=(!lib&&!star&&x.images)||[];
  const thumbnail=refs.length?`<span class="res-thumb">${photo(refs[0],0)}
    ${refs.length>1?'<small>'+icon('image')+refs.length+'</small>':''}</span>`:'';
  const inside=`<strong>${esc(x.title)}</strong>${swatches(x)}${text&&text!==x.url?'<span class="res-snippet">'+esc(text.slice(0,420))+'</span>':''}${thumbnail}`;
  if(!footer&&refs.length)footer=B(action,T('查看参考图','View references'),'image','res-copy');
  const preview=lib&&!x.share&&ctx.urlOf(x.url)?
   `<a class="res-view" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${inside}</a>`:
   `<button class="res-view" type="button" data-open="${action}">${inside}</button>`;
  return `<article class="res-card" data-kind="${x.kind}">
   <div class="res-meta">${typeIcon(x.kind)}<span>${names()[x.kind]}</span><div class="res-tools">${tools}</div></div>
   ${preview}${source?'<div class="res-origin">'+icon(lib?'book-open':'folder-closed')+'<span>'+esc(source)+'</span></div>':''}
   ${link(x)}
   ${x.note?'<div class="res-note">'+icon('message-circle')+'<span>'+esc(x.note)+'</span></div>':''}
   ${x.tags.length?'<div class="res-chips">'+chips(x.tags)+'</div>':''}
   <div class="res-copybar">${footer}</div></article>`;
 }
 function grid(items){
  return '<div class="res-grid">'+items.map(card).join('')+'</div>';
 }
 function results(search){
  const list=store.filter({q:search,labels:names()});
  const starIds=new Set(list.filter(x=>x.kind==='star').map(x=>x.id));
  return {count:list.length,starIds,html:list.length?box(label(),grid(list),'bookmark'):''};
 }
 function listing(all=store.items()){
  const scope=kind?all.filter(x=>x.kind===kind):all;
  const bar=tagFilters(scope,tag);tag=bar.tag;
  const filters=bar.html;
  const list=store.filter({tag,q,labels:names()},scope);
  const head=`<div class="res-list-title"><h2>${kind?names()[kind]:T('全部收藏','All favorites')}</h2>
    <small aria-live="polite">${count(list.length)}</small>
    ${(kind||tag!==''||q)?B('res-reset',T('清除筛选','Clear filters'),'x','quiet'):''}</div>`;
  if(list.length)return filters+head+grid(list);
  if(tag!==''||q.trim())return filters+head+empty(T('没有匹配的收藏，试试其他关键词或标签。','No matches. Try another keyword or tag.'),'search');
  const hint=({
   prompt:T('保存常用提示词，把角色、任务和输出格式一起留住。','Keep reusable prompts and their output instructions together.'),
   skill:T('保存 Skill 的完整说明、代码或来源链接。','Save skill instructions, code or a source link.'),
   design:T('保存设计规范、配色、参考网站或设计提示词。','Save design guidelines, palettes, inspiration links or prompts.'),
   web:T('收藏常用网站，写下它能帮你做什么。','Save a website with a note about what it does.'),
   video:T('保存视频链接，在注释里标出值得回看的时间点。','Save video links and note the moments worth replaying.'),
   library:T('粘贴分享链接，或选择对方导出的洄川分享文件。','Paste a shared link or import a ReLethe share file.'),
   star:T('在灵感卡片上点亮星标，就能在这里找到它。','Star an idea in any workspace to find it here.')
  })[kind]||T('保存提示词、技能、设计和链接，也可以收藏分享库或给灵感加星标。','Save prompts, skills, designs and links here alongside shared libraries and starred ideas.');
  const first=kind==='star'?T('尚无星标灵感','No starred ideas'):kind==='library'?T('还没有收藏分享库','No saved libraries'):T('添加第一条收藏','Add your first favorite');
  const start=kind==='star'?B('notes',T('打开灵感池','Open Inbox'),'lightbulb'):kind==='library'?B('saved-add',addLibrary(),'plus'):B('res-new',add(),'plus');
  return head+`<div class="res-empty"><span class="res-art">${icon(glyph[kind||'all'])}</span>
   <h3>${first}</h3><p>${hint}</p>${start}</div>`;
 }
 function html(){
  const all=store.items(),labels=names();
  const tabs=categoryButtons(['all',...store.types],all,kind,labels);
  const placeholder=T('搜索标题、内容、链接、标签和注释','Search titles, text, links, tags and notes');
  return `<div class="res-page"><div class="res-heading">${title(label())}
   <div class="res-create">${B('saved-add',addLibrary(),'book-open')}${primary('res-new',add(),'plus')}</div></div>
   <div class="res-kinds" role="group" aria-label="${T('模块','Categories')}">${tabs}</div>
   <label class="res-search">${icon('search')}<input type="search" id="res-query" value="${esc(q)}" placeholder="${T('搜索收藏、标签或注释','Search favorites')}" title="${placeholder}" aria-label="${placeholder}" autocomplete="off"></label>
   <div id="res-results">${listing(all)}</div></div>`;
 }
 function input(el){
  q=el.value;
  $('#res-results').innerHTML=listing();paint();libraryImages.mount(panel);
 }
 function edit(x){
  const k=x?.kind||(store.kinds.includes(kind)?kind:'prompt');
  startTags(x||{tags:[]});
  const fields='<div class="pair res-pair">'+pick(T('模块','Category'),'module',store.kinds.map(type=>[type,names()[type]]),k)+
   field(T('标题','Title'),'resourceName',x?.title,T('可留空，自动提取','Optional, generated if empty'),'autofocus maxlength="160"')+'</div>'+
   '<div class="res-body-field">'+memo(T('内容','Content'),'body','','',4)+'</div>'+
   pictures.referenceMarkup()+
   field(T('链接','URL'),'url',x?.url,'https://…','inputmode="url" autocomplete="off"')+
   '<div class="lib-tags-field"><span>'+T('索引标签','Tags')+'</span><div id="saved-tags" class="lib-chips"></div></div>'+
   memo(T('注释','Notes'),'note',x?.note,T('补充用途、适用场景或时间点，复制时不包含注释','Usage tips or timestamps. Notes stay separate when copying.'),2);
  libraryImages.dispose(dialog);
  modal(x?T('编辑收藏','Edit resource'):add(),'res-editor',fields,cancel()+submit(),'saved-editor res-editor',x?.id||'',{head:tagHead()});
  const f=dialog.querySelector('form');f.dataset.resource=x?.id||'';
  f.elements.namedItem('body').value=x?.body||'';
  pictures.mount(f,{},{images:x?.images||[]});
  change(f);tagPreview();
 }
 function change(f){
  const k=val(f,'module'),body=f.elements.namedItem('body'),url=f.elements.namedItem('url');
  const placeholders={
   prompt:T('粘贴或编写完整提示词','Paste or write your prompt'),
   skill:T('粘贴 Skill 指令或代码，也可以只保存下方的链接','Paste skill instructions or code, or just save a link below'),
   design:T('粘贴设计规范、配色或提示词，也可以只保存链接','Paste a design brief, palette or prompt, or just save a link'),
   web:T('可选，保存网页摘录','Optional excerpt'),video:T('可选，保存视频文字稿','Optional transcript')
  };
  body.placeholder=placeholders[k];
  const linked=store.linkKind(k);
  body.required=k==='prompt';url.required=linked;
  body.rows=linked?2:4;
  body.parentElement.firstChild.nodeValue=(k==='prompt'?'Prompt *':T('内容','Content'));
  url.parentElement.firstChild.nodeValue=linked?T('链接 *','URL *'):T('来源链接（可选）','Source URL (optional)');
  const area=f.querySelector('.res-body-field'),address=url.closest('label'),refs=f.querySelector('.res-references');
  if(linked)area.before(address);else refs.after(address);
 }
 async function save(f){
  if(f.dataset.busy)return;
  const result=store.prepare({kind:val(f,'module'),title:val(f,'resourceName'),body:f.elements.namedItem('body').value,
   ...f.pictures.read(),url:val(f,'url'),note:val(f,'note'),tags:selectedTags()},f.dataset.resource,T('参考图','Reference images'));
  if(result.error){
   const errors={
    url:T('请填写有效的 HTTP 或 HTTPS 链接。','Enter a valid HTTP or HTTPS link.'),
    prompt:T('请填写提示词。','Enter your prompt.'),
    content:T('请填写内容、添加参考图或链接。','Add text, a reference image or a link.'),
    missing:T('无法找到原收藏。','The original resource is unavailable.')
   };
   say(errors[result.error]||'');
   if(result.error!=='storage')f.elements.namedItem(result.error==='url'?'url':'body').focus();
   return;
  }
  const saved=await f.pictures.commit({},result.item.images,result.commit);
  if(!saved)return;
  reveal(result.item.kind,result.item.id);
  close(true);render();say(saved.message||T('已保存收藏','Resource saved'));
 }
 function show(x){
  const refs=x.images?.length?`<section class="res-gallery" aria-label="${T('收藏图片','Favorite images')}">
    ${x.images.map((m,i)=>'<figure>'+photo(m,i)+'</figure>').join('')}</section>`:'';
  const source=x.kind==='design'?`<div class="res-source">${link(x,true)}${paletteButton(x)}</div>`:link(x,true);
  modal(esc(x.title),'res-view',`<div class="res-meta">${typeIcon(x.kind)}${names()[x.kind]}${swatches(x,true)}</div>
   ${x.body?'<pre class="res-full">'+esc(x.body)+'</pre>':''}${source}${refs}
   <div class="res-chips">${chips(x.tags,false)}</div>
   ${x.note?'<div class="res-annotation"><b>'+T('注释','Notes')+'</b><p>'+esc(x.note)+'</p></div>':''}`,
   B('res-edit:'+x.id,T('编辑','Edit'),'pencil')+copyButtons(x),x.images?.length?'wide res-reader':'res-reader');
  libraryImages.mount(dialog);
 }
 async function action(k,id,b,type){
  if(k==='res-new')return edit();
  if(k==='res-reset'){reset();return render()}
  if(k==='res-kind'&&(id==='all'||store.types.includes(id))){
   kind=id==='all'||kind===id?'':id;
   return render();
  }
  if(k==='res-tag'){
   const selected=b.dataset.tag??null;
   if(!$('.res-page')){reset();tag=selected;return go('saved')}
   tag=tag===selected?'':selected;return render();
  }
  if(type==='star'||type==='library'){
   const item=store.items().find(x=>x.kind===type&&x.id===id);
   if(k==='res-link')return copy(item?.url);
   if(k==='res-copy'&&type==='star')return copy(item?.body);
   return;
  }
  const x=store.get(id);
  if(!x)return;
  if(k==='res-palette'){
   const {item,error}=store.togglePalette(id);
   if(error==='colors')return say(T('未找到配色。请在内容中填写 #FFC0D4 或 RGB(255, 192, 212) 等色值。','No colors found. Add a value such as #FFC0D4 or RGB(255, 192, 212) to the content.'));
   if(error)return say('');
   const meta=dialog.querySelector('.res-meta');
   meta.querySelector('.res-palette')?.remove();
   meta.insertAdjacentHTML('beforeend',swatches(item,true));
   b.setAttribute('aria-pressed',String(item.showPalette));
   b.querySelector('span').textContent=item.showPalette?T('隐藏配色','Hide palette'):T('显示配色','Show palette');
   for(const preview of panel.querySelectorAll('.res-view')){
    if(preview.dataset.open!=='res-view:'+id)continue;
    preview.querySelector('.res-palette')?.remove();
    preview.querySelector('strong').insertAdjacentHTML('afterend',swatches(item));
   }
   return;
  }
  if(k==='res-color'&&x.kind==='design'&&x.showPalette)return copy(riverDesignColors(x.body)[Number(type)]);
  if(k==='res-view')return show(x);
  if(k==='res-edit')return edit(x);
  if(k==='res-copy')return copy(x.body);
  if(k==='res-link')return copy(x.url);
  if(k==='res-remove'&&confirm(T('删除这条收藏？','Delete this resource?'))){
   if(!store.remove(id))return say('');
   render();
   try{
    if(x.images?.length)await fileTx('readwrite',s=>x.images.forEach(m=>s.delete(m.id)));
    say(T('收藏已删除','Resource deleted'));
   }catch{say(T('收藏已删除，未能清理本机参考图。','Favorite deleted. Local image cleanup failed.'))}
  }
 }
 return {html,action,input,change,save,results,shared,reset};
}
