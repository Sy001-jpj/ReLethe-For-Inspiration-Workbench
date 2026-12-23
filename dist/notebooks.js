'use strict';

// A linked note uses the original idea as its single source of text and image offsets.
// A standalone page never enters recommendations, idea counts, or published content.
function createRiverBookStore({db,visible,persist,ids}){
 db.notebooks??=[];
 db.pages??=[];
 const folders=a=>db.notebooks.filter(x=>x.a===a);
 const pages=(a,folder='*')=>[...db.pages,...db.ideas.filter(x=>typeof x.noteFolder==='string')]
  .filter(x=>x.a===a&&visible(x)&&(folder==='*'||x.noteFolder===folder))
  .sort((x,y)=>(y.updatedAt||y.created)-(x.updatedAt||x.created));
 const has=(a,id)=>id===''||folders(a).some(x=>x.id===id);
 function change(next){
  const prior={};
  for(const key of Object.keys(next))prior[key]=db[key];
  Object.assign(db,next);
  if(persist())return true;
  Object.assign(db,prior);return false;
 }
 function setFolder(a,name,id=''){
  const title=name.trim();
  const key=s=>s.normalize('NFKC').toLowerCase();
  if(!title||!has(a,id))return {error:'invalid'};
  if(folders(a).some(x=>x.id!==id&&key(x.title)===key(title)))return {error:'duplicate'};
  const folder={a,title,id:id||ids()};
  const notebooks=id?db.notebooks.map(x=>x.id===id?folder:x):[...db.notebooks,folder];
  return change({notebooks})?folder:{error:'storage'};
 }
 function removeFolder(a,id){
  if(!id||!has(a,id))return false;
  const unfile=x=>x.a===a&&x.noteFolder===id?{...x,noteFolder:''}:x;
  return change({notebooks:db.notebooks.filter(x=>x.id!==id),pages:db.pages.map(unfile),ideas:db.ideas.map(unfile)});
 }
 function put(a,old,data){
  const linked=old&&db.ideas.includes(old);
  const key=linked?'ideas':'pages',list=db[key];
  const {title,noteFolder,body,images}=data;
  if(!has(a,noteFolder)||!title.trim()||old&&(!list.includes(old)||old.a!==a||!visible(old)))return false;
  const item={...(old||{id:ids(),a,created:Date.now(),kind:'page'}),title,noteFolder,body,images,updatedAt:Date.now()};
  return change({[key]:old?list.map(x=>x===old?item:x):[item,...list]});
 }
 function detach(x){
  if(!db.ideas.includes(x))return false;
  const y={...x};delete y.noteFolder;
  return change({ideas:db.ideas.map(item=>item===x?y:item)});
 }
 return {folders,pages,has,setFolder,removeFolder,put,detach};
}

function createRiverNotebooks(ctx){
 const {db,visible,ids,persist,panel,dialog,T,esc,iso,icon,B,primary,mini,submit,cancel,field,val,opts,modal,close,
  render,say,go,area,destPage,spaceName,empty,pictures,saveIdea,trash,noteDownloads}=ctx;
 const store=createRiverBookStore({db,visible,persist,ids});
 const selected=new Map();
 const folderOf=a=>selected.get(a)??'*';
 const all=()=>T('全部笔记','All notes'),unfiled=()=>T('未分类','Unfiled');
 const label=(a,id)=>id==='*'?all():store.folders(a).find(x=>x.id===id)?.title||unfiled();
 const entries=a=>[['',unfiled()],...store.folders(a).map(x=>[x.id,x.title])];
 const folderOptions=(a,id)=>opts(entries(a),id);
 const addLabel=()=>T('新建文件夹','New folder');
 const pageLabel=()=>T('新建页面','New page');
 const selector=()=>T('选择笔记','Choose notes');
 const newLabel=()=>T('新建笔记','New note');
 const heading=()=>T('思路笔记','Notes');
 const downloadLabel=()=>T('下载 Markdown','Download Markdown');
 const kind=x=>x.kind==='page'?'file-text':'link-2';
 let edit=null;
 function card(x){
  const standalone=x.kind==='page';
  const pieces=riverPhotoParts(x.body||'',x.images||[]).flatMap(riverNotePieces);
  const snippet=pieces.filter(p=>typeof p==='string').join(' ').trim()||
   pieces.find(p=>p?.code?.trim())?.code.trim()||
   (x.images?.length?T(x.images.length+' 张图片',x.images.length+' images'):'');
  return `<article class="book-card"><button type="button" data-open="book-open:${x.id}">
   <span class="book-meta">${icon(kind(x))}<span>${esc(standalone?T('独立页面','Page'):T('关联想法','Linked idea'))}</span><time>${iso(x.updatedAt||x.created)}</time></span>
   <strong>${esc(x.title)}</strong><span class="book-snippet">${esc(snippet)}</span>
  </button><div class="book-base"><span>${icon('folder')}${esc(label(x.a,x.noteFolder))}</span>${mini('book-download:'+x.id,downloadLabel()+' · '+x.title,'download')}${mini('book-remove:'+x.id,standalone?T('移入回收站','Move to trash'):T('解除笔记关联','Unlink note'),standalone?'trash-2':'unlink')}</div></article>`;
 }
 function html(a){
  if(edit)return '<div class="book-mount"></div>';
  const id=folderOf(a),items=store.pages(a,id);
  const tools=primary('book-new',newLabel(),'plus')+B('book-choose',selector(),'folder-open');
  const tabs=[['*',all()],...entries(a)];
  const nav=store.folders(a).length?`<div class="book-folders" role="group" aria-label="${T('笔记本','Notebooks')}">
   ${tabs.map(([key,name])=>`<button type="button" data-open="book-select:${key}" aria-pressed="${id===key}">${icon(key==='*'?'layers':'folder')}<span>${esc(name)}</span></button>`).join('')}</div>`:'';
  return `<div class="toolbar">${tools}<span class="count">${T(items.length+' 篇笔记',items.length+' notes')}</span></div>${nav}`+
    (items.length?'<div class="book-grid">'+items.map(card).join('')+'</div>':
     empty(id==='*'?T('把零散的思路写成一页笔记，或建个文件夹分开整理。','Start a page or group your notes in a folder.'):
      T('这里还没有笔记。','No notes here yet.'),'notebook-pen',B('book-page',pageLabel(),'file-text')));
 }
 function choice(action,glyph,title,desc){
  return `<button type="button" data-open="book-${action}" class="book-choice"><span class="small-glyph">${icon(glyph)}</span><span class="grow"><b>${title}</b><small>${esc(desc)}</small></span>${icon('chevron-right')}</button>`;
 }
 function menu(){
  const a=area(),id=folderOf(a);
  modal(newLabel(),'book-new',`<div class="book-choices">
   ${choice('folder','folder-plus',addLabel(),T('在当前仓库创建一个笔记本','Group pages in a notebook'))}
   ${choice('page','file-text',pageLabel(),T('在「'+label(a,id==='*'?'':id)+'」中新建一页','Write in '+label(a,id==='*'?'':id)))}</div>`,'','compact book-popup');
 }
 function choose(){
  const a=area(),items=store.pages(a),current=folderOf(a);
  const counts=new Map([['*',items.length]]);
  for(const x of items)counts.set(x.noteFolder,(counts.get(x.noteFolder)||0)+1);
  const list=[['*',all()],...entries(a)].map(([id,title])=>`<div class="book-option">
   <button type="button" data-open="book-select:${id}" aria-pressed="${current===id}">${icon(id==='*'?'layers':'folder')}<span>${esc(title)}</span><small>${counts.get(id)||0}</small>${current===id?icon('check'):''}</button>
   ${id&&id!=='*'?mini('book-folder:'+id,T('重命名文件夹','Rename folder'),'pencil')+mini('book-delete:'+id,T('删除文件夹','Delete folder'),'trash-2'):''}</div>`).join('');
  modal(selector(),'book-choose','<div class="book-options">'+list+'</div>',B('book-folder',addLabel(),'folder-plus'),'compact');
 }
 function folderDialog(id=''){
  const item=store.folders(area()).find(x=>x.id===id);
  modal(item?T('重命名文件夹','Rename folder'):addLabel(),'book-folder',
   field(T('文件夹名称','Folder name'),'folderName',item?.title||'',T('例如，分镜草稿','e.g. Storyboards'),'required autofocus maxlength="60"'),
   cancel()+submit(item?T('保存','Save'):T('创建','Create')),'compact');
  dialog.querySelector('form').dataset.folder=id;
 }
 function saveFolder(f){
  const a=area(),result=store.setFolder(a,val(f,'folderName'),f.dataset.folder);
  if(result.error){
   say(result.error==='duplicate'?T('这个仓库已有同名文件夹。','This workspace already has a folder with that name.'):
     result.error==='invalid'?T('请填写文件夹名称。','Enter a folder name.'):'');
   f.elements.folderName.focus();return;
  }
  close(true);
  if(edit){
   edit.form.elements.noteFolder.innerHTML=folderOptions(a,result.id);
   edit.form.dataset.changed='true';return;
  }
  selected.set(a,result.id);render();
 }
 function deleteFolder(id){
  if(!id||!store.has(area(),id))return;
  const msg=T('删除「'+label(area(),id)+'」？里面的笔记将保留在「未分类」。','Delete this folder? Its pages will stay in Unfiled.');
  if(!confirm(msg))return;
  if(!store.removeFolder(area(),id))return say('');
  if(folderOf(area())===id)selected.set(area(),'');
  close(true);render();
 }

 // Keep the mounted image field and the original form together when expanding
 // an unsaved idea. This preserves clipboard blobs, insertion points and undo.
 function open(a,x=null,source=null){
  const form=source?.form||document.createElement('form');
  const linked=!!source||!!x&&x.kind!=='page';
  const previous=source?.old||x;
  const folder=previous?.a===a?previous?.noteFolder:null;
  const requested=folder??folderOf(a);
  const choice=store.has(a,requested)?requested:'';
  const surface=form.querySelector('.picture-field');
  surface?.querySelector('[data-open=book-write]')?.remove();
  form.dataset.mode='book-page';form.className='book-editor';form.autocomplete='off';
  if(source?.changed)form.dataset.changed='true';
  form.innerHTML=`<div class="book-actions">
   ${B('book-back',T('返回笔记','Back to notes'),'arrow-left','quiet')}
   <div class="book-dest">${icon('folder')}<select name="noteFolder" aria-label="${T('所属文件夹','Folder')}">${folderOptions(a,choice)}</select>${mini('book-folder',addLabel(),'folder-plus')}</div>
   <div class="book-output">${B('book-download',downloadLabel(),'download')}${submit(T('保存笔记','Save note'))}</div></div>
   <section class="book-paper">
    <input type="hidden" name="a" value="${a}">
    <div class="book-type">${icon(linked?'link-2':'notebook-pen')}${linked?T('保存后，标题和正文会同步到想法卡片。','Saving also updates the idea title and body.'):heading()}</div>
    <input type="text" class="book-title" name="title" aria-label="${T('笔记标题','Note title')}" value="${esc(x?.title)}" maxlength="250" placeholder="${T('笔记标题','Note title')}" required>
    ${surface?'':pictures.markup()}
   </section>`;
  if(surface){form.querySelector('.book-paper').append(surface);form.pictures.layout()}
  else pictures.mount(form,db.spaces[a]||db,x||{body:''});
  const destination=document.createElement('div');
  destination.className='picture-path note-destination';destination.innerHTML=noteDownloads.location(a);
  form.querySelector('.book-paper').append(destination);
  const changed=()=>{form.dataset.changed='true'};
  form.addEventListener('input',changed);form.addEventListener('change',changed);
  form.addEventListener('keydown',e=>{
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'&&!e.isComposing){
    e.preventDefault();if(!form.dataset.busy)form.requestSubmit();
   }
  });
  edit={form,a,source,old:x};
  render();window.scrollTo(0,0);
  (x?.title?form.querySelector('.picture-body textarea'):form.elements.namedItem('title')).focus({preventScroll:true});
 }
 function mount(){
  if(edit)panel.querySelector('.book-mount')?.replaceWith(edit.form);
 }
 function hasChanges(){
  return !!(edit?.form.dataset.changed||edit?.form.dataset.busy);
 }
 function leave(force=false){
  if(!edit)return true;
  if(!force&&(edit.form.dataset.busy||hasChanges()&&!confirm(T('放弃尚未保存的笔记修改？','Discard unsaved note changes?'))))return false;
  edit.form.pictures.dispose();edit=null;return true;
 }
 function saved(folder,message=''){
  const a=edit.a;
  leave(true);if(folderOf(a)!=='*'||folder)selected.set(a,folder);
  render();window.scrollTo(0,0);say(message||T('笔记已保存','Note saved'));
 }
 async function save(form){
  if(form!==edit?.form||form.dataset.busy||!form.reportValidity())return;
  const title=val(form,'title'),noteFolder=val(form,'noteFolder');
  if(!title){form.elements.namedItem('title').focus();return say(T('请填写笔记标题。','Enter a title.'))}
  const {a,source,old}=edit;
  if(!store.has(a,noteFolder))return say(T('请重新选择文件夹。','Choose a folder again.'));
  if(source)return saveIdea(form,false,source);
  const data={title,noteFolder,...form.pictures.read()};
  const result=await form.pictures.commit(db.spaces[a]||db,data.images,()=>store.put(a,old,data));
  if(result)saved(noteFolder,result.message);
 }
 function fromCard(source){
  const a=source.data.a;
  source.form.remove();close(true);
  go(destPage(a),4);open(a,source.data,source);
 }
 function results(q){
  const list=db.pages.filter(x=>visible(x)&&[x.title,x.body,label(x.a,x.noteFolder),spaceName(x.a)].join(' ').toLowerCase().includes(q));
  return {count:list.length,html:list.length?'<div class="solo">'+list.map(x=>`<div class="item-row"><button type="button" class="item-name" data-open="book-find:${x.id}">
   <span class="small-glyph">${icon('notebook-pen')}</span><span class="grow"><b>${esc(x.title)}</b><small>${esc([spaceName(x.a),heading(),label(x.a,x.noteFolder)].join(' · '))}</small></span></button></div>`).join('')+'</div>':''};
 }
 function action(k,id,button){
  const a=area();
  switch(k){
   case 'book-directory':case 'book-reset-dir':
    if(edit&&!edit.form.dataset.busy)return noteDownloads.configure(edit.a,edit.form,k==='book-reset-dir');
    return;
   case 'book-download':{
    if(id)return noteDownloads.save(a,store.pages(a).find(x=>x.id===id),button);
    if(!edit||edit.form.dataset.busy)return;
    const draft={title:val(edit.form,'title'),...edit.form.pictures.snapshot()};
    return noteDownloads.save(edit.a,draft,button);
   }
   case 'book-new':return menu();
   case 'book-choose':return choose();
   case 'book-select':
    if(id!=='*'&&!store.has(a,id))return;
    close(true);selected.set(a,id);return render();
   case 'book-folder':return folderDialog(id);
   case 'book-delete':return deleteFolder(id);
   case 'book-page':close(true);return open(a);
   case 'book-find':{
    const x=db.pages.find(x=>x.id===id&&visible(x));
    if(x){go(destPage(x.a),4);open(x.a,x)}return;
   }
   case 'book-open':{
    const x=store.pages(a).find(x=>x.id===id);
    if(x)open(a,x);return;
   }
   case 'book-back':if(leave())render();return;
   case 'book-remove':{
    const x=store.pages(a).find(x=>x.id===id);
    if(!x)return;
    if(x.kind==='page')return trash([x]);
    if(!confirm(T('从思路笔记中移除？想法卡片和正文将完整保留。','Unlink this note? The original idea and content will stay intact.')))return;
    if(!store.detach(x))return say('');
    render();return;
   }
  }
 }
 return {html,action,mount,save,saveFolder,fromCard,saved,results,hasChanges,leave};
}
