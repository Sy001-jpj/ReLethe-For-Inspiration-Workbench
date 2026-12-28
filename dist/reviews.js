'use strict';

const riverReviewKinds=Object.freeze(['film','book','music','podcast','game','stage']);

function createReviewStore({db,ids,tagKey,fold,urlOf,persist,saveWithTags}){
 db.reviews??=[];
 const get=id=>db.reviews.find(x=>x.id===id);
 const filter=(options,list=db.reviews)=>riverLibraryFilter(options,list,fold,tagKey);

 // Validate before saving image blobs. Only call commit once their writes succeeded.
 function prepare(data,id='',imageTitle=''){
  const old=id?get(id):null;
  if(id&&!old)return {error:'missing'};
  if(!riverReviewKinds.includes(data.kind))return {error:'kind'};
  const url=riverLibraryAddress(data.url,urlOf);
  if(data.url.trim()&&!url)return {error:'url'};
  if(!data.title.trim()&&!data.body.trim()&&!data.images.length&&!url)return {error:'empty'};
  const title=data.title.trim()||data.body.trim().split(/\r?\n/,1)[0].slice(0,100)||
   (url?new URL(url).hostname:imageTitle);
  const tags=new Map();
  for(const name of data.tags){
   const key=tagKey(name);
   if(key&&!tags.has(key))tags.set(key,name);
  }
  const modified=Date.now();
  const item={id:old?.id||ids(),kind:data.kind,title,body:data.body,images:data.images,
   url,note:data.note.trim(),tags:[...tags.values()],created:old?.created??modified,modified};
  function commit(){
   const previous=db.reviews;
   if(old&&get(old.id)!==old)return false;
   db.reviews=[item,...previous.filter(x=>x!==old)];
   if(saveWithTags())return true;
   db.reviews=previous;
   return false;
  }
  return {item,commit};
 }
 function remove(id){
  const previous=db.reviews;
  if(!get(id))return false;
  db.reviews=previous.filter(x=>x.id!==id);
  if(persist())return true;
  db.reviews=previous;
  return false;
 }
 return {get,filter,prepare,remove};
}

function createRiverReviews(ctx){
 const {db,$,dialog,panel,T,esc,icon,iso,title,box,empty,B,mini,primary,field,memo,pick,val,
  cancel,submit,modal,close,say,paint,render,go,pictures,startTags,tagHead,tagPreview,selectedTags,
  getFile,fileTx}=ctx;
 const store=createReviewStore(ctx);
 const label=()=>T('书影音评论库','Reviews');
 const write=()=>T('写评论','Write review');
 const names=()=>({film:T('影视','Film & TV'),book:T('图书','Books'),music:T('音乐','Music'),
  podcast:T('播客','Podcasts'),game:T('游戏','Games'),stage:T('舞台剧等','Stage & more')});
 const glyph={film:'clapperboard',book:'book-open',music:'music',podcast:'mic',game:'gamepad-2',stage:'stage'};
 let kind='',tag='',q='';
 function reset(){kind='';tag='';q=''}
 const {typeIcon,chips,link,categoryButtons,tagFilters,copy}=createRiverLibraryUI(ctx,'review',glyph,()=>tag);
 const list=(options,items)=>store.filter({...options,labels:names()},items);

 // Read only visible previews from the current local file database. Grid and reader
 // have separate lifetimes, so closing a review leaves the card previews intact.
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
  const images=root.querySelectorAll('img[data-review-photo]');
  if(!images.length)return;
  const urls=new Set();
  async function showImage(img){
   const fallback=()=>{img.hidden=true;img.nextElementSibling.hidden=false};
   try{
    const blob=await getFile(img.dataset.reviewPhoto);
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
 function photo(meta,index=0){
  return `<img data-review-photo="${esc(meta.id)}" alt="${T('正文图片 ','Review image ')}${index+1}" decoding="async"><span hidden>${T('本机图片不可用','Local image unavailable')}</span>`;
 }
 function copyButtons(x){
  const id=esc(x.id);
  return (x.body.trim()?B('review-copy:'+id,T('复制正文','Copy text'),'copy','res-copy'):'')+
   (x.url?B('review-link:'+id,T('复制链接','Copy link'),'link-2','res-copy'):'');
 }
 function meta(x){
  return typeIcon(x.kind)+'<span>'+esc(names()[x.kind])+'</span><time>'+iso(x.modified)+'</time>';
 }
 function card(x){
  const id=esc(x.id),text=x.body.trim(),images=x.images.length;
  const preview=images?`<span class="review-thumb">${photo(x.images[0])}
   ${images>1?'<small>'+icon('image')+images+'</small>':''}</span>`:'';
  const footer=copyButtons(x)||B('review-view:'+id,T('查看评论','Read review'),'book-open','res-copy');
  return `<article class="res-card review-card" data-kind="${x.kind}">
   <div class="res-meta">${meta(x)}<div class="res-tools">
    ${mini('review-edit:'+id,T('编辑评论','Edit review'),'pencil')}
    ${mini('review-remove:'+id,T('删除评论','Delete review'),'trash-2')}</div></div>
   <button class="res-view" type="button" data-open="review-view:${id}">
    <strong>${esc(x.title)}</strong>
    ${text&&text!==x.title?'<span class="res-snippet">'+esc(text.slice(0,420))+'</span>':''}${preview}
   </button>${link(x)}
   ${x.note?'<div class="res-note">'+icon('message-circle')+'<span>'+esc(x.note)+'</span></div>':''}
   ${x.tags.length?'<div class="res-chips">'+chips(x.tags)+'</div>':''}
   <div class="res-copybar">${footer}</div></article>`;
 }
 const grid=items=>'<div class="res-grid">'+items.map(card).join('')+'</div>';
 function results(query){
  const items=list({q:query});
  return {count:items.length,html:items.length?box(label(),grid(items),'book-heart'):''};
 }
 function listing(){
  const scope=kind?db.reviews.filter(x=>x.kind===kind):db.reviews;
  const filters=tagFilters(scope,tag);tag=filters.tag;
  const entries=list({q,tag},scope),n=entries.length;
  const head=filters.html+`<div class="res-list-title">
   <h2>${kind?esc(names()[kind]):T('全部评论','All reviews')}</h2>
   <small aria-live="polite">${T(n+' 条',n+(n===1?' review':' reviews'))}</small>
   ${(kind||q||tag!=='')?B('review-reset',T('清除筛选','Clear filters'),'x','quiet'):''}</div>`;
  if(n)return head+grid(entries);
  if(q.trim()||tag!=='')return head+empty(T('没有匹配的评论，试试其他关键词或标签。','No matching reviews. Try another keyword or tag.'),'search');
  const hint=({
   film:T('哪个镜头让你在散场后还想起它？','Which scene stayed with you after the credits?'),
   book:T('哪一段文字，让你合上书又翻了回来？','Which passage made you open the book again?'),
   music:T('再听到这首歌时，你想起了什么？','What comes back to you when you hear this song?'),
   podcast:T('哪一段对话，让你按下了暂停键？','What made you pause the conversation?'),
   game:T('游戏里的哪一次选择让你犹豫了？','Which choice in the game made you hesitate?'),
   stage:T('谢幕后，你还记得台上的哪个瞬间？','Which moment on stage stayed with you after the curtain fell?')
  })[kind]||T('可以从一帧画面、一段文字，或一句听后感写起。','Start with a scene, a passage or a thought after listening.');
  return head+`<div class="res-empty review-empty"><span class="res-art">${icon(glyph[kind]||'book-heart')}</span>
   <h3>${T('写下第一篇评论','Write your first review')}</h3><p>${hint}</p>${B('review-new',write(),'pen-line')}</div>`;
 }
 function html(){
  const intro=T('无论你是在欣赏电影、书籍还是音乐，无论你的想法、鉴赏与评析是否已发表于豆瓣等地方，随时可以写入灵感仓库。','Whether you’re watching a film, reading a book or listening to music, you can save your thoughts here anytime, even if you’ve already shared them on Douban or elsewhere.');
  const placeholder=T('搜索标题、正文、标签、链接或注释','Search titles, text, tags, links or notes');
  return `<div class="res-page review-page">
   <div class="res-heading">${title(label())}${primary('review-new',write(),'pen-line')}</div>
   <p class="review-intro">${intro}</p>
   <div class="res-kinds" role="group" aria-label="${T('模块','Categories')}">${categoryButtons(riverReviewKinds,db.reviews,kind,names())}</div>
   <label class="res-search">${icon('search')}<input id="review-query" type="search" autocomplete="off" value="${esc(q)}" placeholder="${T('搜索评论、标签或注释','Search reviews')}" aria-label="${placeholder}" title="${placeholder}"></label>
   <div id="review-results">${listing()}</div></div>`;
 }
 function input(el){
  q=el.value;
  $('#review-results').innerHTML=listing();paint();mount(panel);
 }

 function edit(x){
  const k=x?.kind||kind||'film',labels=names();
  startTags(x||{tags:[]});
  const fields='<div class="pair res-pair">'+pick(T('模块','Category'),'module',riverReviewKinds.map(key=>[key,labels[key]]),k)+
   field(T('标题','Title'),'title',x?.title,T('作品名或评论标题','Work or review title'),'autofocus maxlength="200"')+'</div>'+
   '<div class="lib-tags-field"><span>'+T('索引标签','Tags')+'</span><div id="saved-tags" class="lib-chips"></div></div>'+
   pictures.markup(false,{review:true})+
   field(T('链接','Link'),'url',x?.url,T('作品或评论链接（可选）','URL (optional)'),'inputmode="url" autocomplete="off"')+
   memo(T('注释','Notes'),'note',x?.note,T('页码、时间点或补充说明（可选）','Page, timestamp or other notes (optional)'),2);
  dispose(dialog);
  modal(x?T('编辑评论','Edit review'):write(),'review-editor',fields,cancel()+submit(),'wide saved-editor res-editor review-editor',x?.id||'',{head:tagHead()});
  const form=dialog.querySelector('form');
  form.dataset.review=x?.id||'';
  // Reviews have their own local images. Never inherit an Inbox folder permission.
  pictures.mount(form,{},x||{body:'',images:[]});
  tagPreview();
 }
 async function save(form){
  if(form.dataset.busy)return;
  const data={kind:val(form,'module'),title:val(form,'title'),...form.pictures.read(),
   url:val(form,'url'),note:val(form,'note'),tags:selectedTags()};
  const {item,commit,error}=store.prepare(data,form.dataset.review,names()[data.kind]);
  if(error){
   const messages={
    missing:T('找不到原评论。','The original review is unavailable.'),
    kind:T('请选择评论模块。','Select a category.'),
    url:T('请填写有效的 HTTP 或 HTTPS 链接。','Enter a valid HTTP or HTTPS URL.'),
    empty:T('请写下标题、正文，或添加图片、链接。','Enter a title or text, or add an image or link.')
   };
   say(messages[error]);form.elements.namedItem(error==='url'?'url':'title').focus();return;
  }
  const result=await form.pictures.commit({},item.images,commit);
  if(!result)return;
  if(kind)kind=item.kind;
  if(!list({tag},[item]).length)tag='';
  if(!list({q},[item]).length)q='';
  close(true);render();say(result.message||T('评论已保存','Review saved'));
 }
 function show(x){
  const parts=riverPhotoParts(x.body,x.images);
  const body=parts.map((text,i)=>esc(text)+(i<x.images.length?'<figure>'+photo(x.images[i],i)+'</figure>':'')).join('');
  modal(esc(x.title),'review-reader',`<div class="res-meta">${meta(x)}</div>
   ${body?'<div class="review-body">'+body+'</div>':''}${link(x,true)}
   ${x.tags.length?'<div class="res-chips">'+chips(x.tags,false)+'</div>':''}
   ${x.note?'<div class="res-annotation"><b>'+T('注释','Notes')+'</b><p>'+esc(x.note)+'</p></div>':''}`,
   B('review-edit:'+esc(x.id),T('编辑','Edit'),'pencil')+copyButtons(x),'wide res-reader review-reader');
  mount(dialog);
 }
 async function action(k,id,b){
  if(k==='review-new')return edit();
  if(k==='review-reset'){reset();return render()}
  if(k==='review-kind'&&riverReviewKinds.includes(id)){
   kind=kind===id?'':id;return render();
  }
  if(k==='review-tag'){
   const selected=b.dataset.tag??null;
   if(!$('.review-page')){reset();tag=selected;return go('reviews')}
   tag=tag===selected?'':selected;return render();
  }
  const x=store.get(id);
  if(!x)return;
  if(k==='review-view')return show(x);
  if(k==='review-edit')return edit(x);
  if(k==='review-copy')return copy(x.body);
  if(k==='review-link')return copy(x.url);
  if(k==='review-remove'&&confirm(T('删除这篇评论及其正文图片？','Delete this review and its images?'))){
   if(!store.remove(id))return say('');
   render();
   try{
    if(x.images.length)await fileTx('readwrite',s=>x.images.forEach(m=>s.delete(m.id)));
    say(T('评论已删除','Review deleted'));
   }catch{say(T('评论已删除，未能清理本机图片副本。','Review deleted. Local image cleanup failed.'))}
  }
 }
 return {html,action,input,reset,save,results,mount,dispose};
}
