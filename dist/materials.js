'use strict';
// Knowledge bases classify material IDs independently of the workspace and idea links.
function createRiverMaterials({
 db,files,live,area,spaceName,fileRow,what,glyph,size,fileTx,dropPreview,
 $,many,dialog,T,esc,ids,fold,urlOf,icon,B,mini,primary,field,memo,pick,val,picker,owner,
 title,help,empty,submit,cancel,modal,close,render,paint,persist,say,segment,tones
}){
 db.materialLibraries??=[];
 const bases=()=>db.materialLibraries,base=k=>k&&bases().find(x=>x.id===k);
 const loose=()=>T('未分类','Unsorted'),allLabel=()=>T('全部素材','All materials');
 const dest=x=>base(x?.libraryId)?.id||'';
 const name=x=>x?.kind?(base(x.libraryId)?.title||loose()):'';
 const label=k=>k==='all'?allLabel():base(k)?.title||loose();
 const count=n=>T(n+' 份素材',n+' item'+(n===1?'':'s'));
 const addLabel=()=>T('添加素材','Add material');
 const newLabel=()=>T('新建知识库','New library');
 const choices=()=>[['',loose()],...bases().map(x=>[x.id,x.title])];
 const select=(k='',l=T('所属知识库','Material library'))=>pick(l,'libraryId',choices(),k);
 const colors=['mint','blue','purple','amber','rose','cyan'];
 let view='home',query='';
 const reset=(k='home')=>{view=k;query=''};
 const currentId=()=>base(view)?.id||'';
 const match=(x,q)=>!q||fold([x.title,x.body,x.url,x.path,x.a>=0?spaceName(x.a):'',name(x)].join(' ')).includes(q);
 const searchBox=(id,text,q='')=>`<div class="search-field">${icon('search')}<input type="search" autocomplete="off" id="${id}" aria-label="${text}" placeholder="${text}" value="${esc(q)}"></div>`;

 function folderCard(k,n){
  const x=base(k),l=label(k);
  const note=x?.desc||(!k?T('还没放入知识库的素材','Materials without a library'):'');
  return `<article class="kb-card" data-tone="${x?.tone||'gray'}">
   <button type="button" class="kb-enter" data-open="kb-open:${k}" aria-label="${esc(l)}">
    <span class="kb-icon">${icon(k?'folder-closed':'inbox')}</span>
    <strong>${esc(l)}</strong>${note?`<span class="kb-description">${esc(note)}</span>`:''}
    <span class="kb-count">${count(n)}${icon('chevron-right')}</span>
   </button>
   ${x?`<div class="kb-actions">${mini('kb-edit:'+k,T('编辑知识库','Edit library')+' · '+l,'pencil')+mini('kb-delete:'+k,T('删除知识库','Delete library')+' · '+l,'trash-2')}</div>`:''}
  </article>`;
 }
 function content(){
  const items=files(),q=fold(query),home=view==='home';
  let folders='';
  if(home){
   const counts=new Map();
   for(const x of items){const key=dest(x);counts.set(key,(counts.get(key)||0)+1)}
   const shown=[...bases(),{id:'',title:loose()}].filter(x=>!q||fold(x.title+' '+(x.desc||'')).includes(q));
   if(shown.length)folders=`<div class="kb-sub"><h2>${T('我的知识库','My libraries')}</h2>
     <button type="button" class="kb-text" data-open="kb-open:all">${allLabel()} ${items.length}${icon('chevron-right')}</button></div>
     <div class="kb-grid">${shown.map(x=>folderCard(x.id,counts.get(x.id)||0)).join('')}
      ${!q&&!bases().length&&items.length?`<button type="button" class="kb-new" data-open="kb-new:existing">${icon('folder-plus')}${T('从已有素材建库','Create from existing materials')}</button>`:''}
     </div>`;
   if(!q)return folders;
  }
  const list=items.filter(x=>(home||view==='all'||view===dest(x))&&match(x,q));
  if(!list.length)return folders||empty(q?T('没有找到匹配的知识库或素材。','No matches.'):
   view===''?T('没有未分类的素材。','No unsorted materials.'):T('这里还没有素材。可以添加文件、链接，或从已有素材中选择。','Add files, links or existing materials here.'),
   q?'search':'folder-open',q?B('kb-clear',T('清空搜索','Clear search')):currentId()&&items.length?B('kb-existing',T('从已有素材添加','Add existing materials'),'folder-input'):B('kb-add',addLabel(),'plus'));
  return folders+`<div class="kb-list">
   <div class="kb-sub kb-batch">
    <label class="check"><input id="kb-all" type="checkbox">${T('全选','Select all')}</label>
    <small id="kb-count" aria-live="polite">${count(list.length)}</small>
    <button class="btn quiet" type="button" data-open="kb-move" disabled>${icon('folder-input')}${T('移动到','Move to')}</button>
   </div>
   ${list.map(x=>`<div class="kb-line"><input name="kb-multi" type="checkbox" value="${x.id}" aria-label="${esc(T('选择 ','Select ')+x.title)}">${fileRow(x)}</div>`).join('')}
  </div>`;
 }
 function html(){
  if(view!=='home'&&view!=='all'&&view&&!base(view))reset();
  const x=base(view),home=view==='home';
  const search=home?T('搜索知识库或素材','Search libraries or materials'):T('搜索素材','Search materials');
  return `<div class="kb-page">
   ${home?'':`<button type="button" class="kb-text kb-back" data-open="kb-open:home">${icon('arrow-left')}${T('素材库','Materials')}</button>`}
   <div class="kb-heading">
    ${home?title(T('素材库','Materials')):title(label(view),x?.desc)}
    <div class="inline">
     ${home?B('kb-add',addLabel(),'file-up')+primary('kb-new',newLabel(),'plus'):
       (x?B('kb-edit:'+x.id,T('编辑知识库','Edit library'),'pencil'):'')+primary('kb-add',addLabel(),'plus')}
    </div>
   </div>
   <div class="kb-tools">${searchBox('kb-search',search,query)}
    <div class="inline">${home?B('archive',T('归档文件','Archive files'),'archive','quiet')+B('index',T('索引关联','Connections'),'link','quiet'):
     (x?B('kb-existing',T('从已有素材添加','Add existing materials'),'folder-input','quiet'):B('kb-new',newLabel(),'folder-plus','quiet'))}
    </div>
   </div>
   <div id="kb-content">${content()}</div>
  </div>`;
 }
 function update(){
  $('#kb-content').innerHTML=content();paint();
 }
 function checkedBoxes(selector,root){
  return many(selector,root).filter(el=>el.checked);
 }
 function syncBulk(toggle=false){
  const inputs=many('[name=kb-multi]'),all=$('#kb-all');
  if(toggle)inputs.forEach(el=>el.checked=all.checked);
  const n=inputs.filter(el=>el.checked).length;
  all.checked=n===inputs.length;all.indeterminate=n>0&&n<inputs.length;
  $('#kb-count').textContent=n?T('已选 '+n+' 份',n+' selected'):count(inputs.length);
  $('[data-open="kb-move"]').disabled=!n;
 }


 // Creation and bulk filing share a searchable selector. Only checked items change libraries.
 function existing(){
  const list=files().sort((a,b)=>Number(!!dest(a))-Number(!!dest(b)));
  if(!list.length)return help(T('还没有可选择的素材。','No existing materials to choose from.'));
  return `<div class="kb-existing">
    ${searchBox('kb-pick-search',T('按素材或知识库名称查找','Find materials by title or library'))}
    <div class="kb-sub"><label class="check"><input type="checkbox" id="kb-pick-all">${T('全选当前结果','Select results')}</label>
    <small id="kb-pick-count" aria-live="polite"></small></div>
    <div class="checks">${list.map(x=>`<label class="check" data-source="${dest(x)}" data-search="${esc(fold([x.title,name(x),x.a>=0?spaceName(x.a):''].join(' ')))}">
      <input type="checkbox" name="kb-source" value="${x.id}">${icon(x.glyph)}
      <span class="grow">${esc(x.title)}<small>${esc(what(x))}</small></span></label>`).join('')}
     <p id="kb-pick-empty" hidden>${T('没有可移入的匹配素材。','No matching items to move.')}</p>
    </div>
    ${help(T('已分类的素材会移到新位置，工作台归属和想法关联保持不变。','Moving materials keeps their workspace and idea links.'))}
   </div>`;
 }
 function syncPick(toggle=false){
  const all=$('#kb-pick-all');if(!all)return;
  const form=all.form,to=form.elements.libraryId?.value,q=fold($('#kb-pick-search').value);
  let visible=0,checked=0,total=0;
  for(const input of many('[name=kb-source]',form)){
   const row=input.closest('label'),included=to===row.dataset.source;
   if(included)input.checked=false;
   row.hidden=included||!row.dataset.search.includes(q);
   if(!row.hidden){
    if(toggle)input.checked=all.checked;
    visible++;if(input.checked)checked++;
   }
   if(input.checked)total++;
  }
  $('#kb-pick-count').textContent=T('已选 '+total+' 份',total+' selected');
  $('#kb-pick-empty').hidden=!!visible;
  all.disabled=!visible;all.checked=!!visible&&checked===visible;all.indeterminate=!!checked&&checked<visible;
 }
 function edit(k='',selected=[],expand=false){
  const x=base(k),tone=x?.tone||colors[bases().length%colors.length];
  const fields=field(T('知识库名称','Library name'),'baseName',x?.title,T('例如，飞行游戏参考','e.g. Flight design'),'required autofocus maxlength="60"')+
    memo(T('描述（可选）','Description (optional)'),'desc',x?.desc,T('这个知识库用来收集什么？','What belongs in this library?'),2)+
    `<div class="field">${T('文件夹颜色','Folder color')}<div class="kb-colors">
     ${colors.map(color=>{
      const [,zh,en]=tones.find(t=>t[0]===color);
      return `<label data-tone="${color}" title="${T(zh,en)}"><input type="radio" name="tone" aria-label="${T(zh,en)}" value="${color}" ${tone===color?'checked':''}>${icon('folder-closed')}</label>`;
     }).join('')}</div></div>`;
  const add=x?'':selected.length?help(T('将移入已选的 '+selected.length+' 份素材。',selected.length+' materials will be moved here.')):
    files().length?`<details class="kb-choose"${expand?' open':''}><summary>${T('选择已有素材（可选）','Select existing materials (optional)')}</summary>${existing()}</details>`:'';
  modal(x?T('编辑知识库','Edit library'):newLabel(),'kb-edit',fields+add,cancel()+submit(x?T('保存','Save'):T('创建知识库','Create library')),'kb-editor');
  const f=dialog.querySelector('form');
  f.dataset.library=k;f.preselected=selected;syncPick();
 }
 function remove(k){
  const x=base(k);if(!x)return;
  modal(T('删除知识库？','Delete library?'),'kb-delete',`<b>${esc(x.title)}</b>`+
   help(T('库内素材将回到「未分类」，文件副本、工作台归属和已有的关联都会保留。','Materials return to Unsorted. File copies, workspaces and links will be kept.')),
   cancel()+submit(T('删除知识库','Delete library')),'compact');
  dialog.querySelector('form').dataset.library=k;
 }
 function move(id){
  const selected=id?[id]:checkedBoxes('[name=kb-multi]').map(b=>b.value);
  if(!selected.length)return;
  if(!bases().length)return edit('',selected);
  const items=selected.map(live).filter(Boolean),from=dest(items[0]);
  const targets=choices().filter(([k])=>items.some(x=>dest(x)!==k));
  if(!targets.length)return edit('',selected);
  modal(T('移入知识库','Move to library'),'kb-move',`<b>${esc(items.length===1?items[0].title:count(items.length))}</b>`+
   pick(T('移动到','Move to'),'libraryId',targets,targets.find(([k])=>k&&k!==from)?.[0])+
   help(T('选择「未分类」可移出原知识库。移动会保留原有的工作台和想法关联。','Workspace and idea links are preserved. Unsorted removes the library assignment.')),
   B('kb-new-selected',newLabel(),'folder-plus','quiet')+cancel()+submit(T('确认移动','Move')),'kb-move');
  dialog.querySelector('form').preselected=selected;
 }
 function transact(next,selected,k,notice,route){
  const prev=db.materialLibraries,prevFiles=db.files,set=new Set(selected);
  db.materialLibraries=next;
  db.files=prevFiles.map(x=>set.has(x.id)?{...x,libraryId:k}:x);
  if(!persist()){db.materialLibraries=prev;db.files=prevFiles;return say('')}
  close(true);
  if(route!==undefined)reset(route);
  render();say(notice);
 }
 function saveLibrary(f){
  const k=f.dataset.library,x=base(k),title=val(f,'baseName');
  if(!title||['未分类','全部素材','Unsorted','All materials'].some(s=>fold(s)===fold(title))||
     bases().some(b=>b!==x&&fold(b.title)===fold(title))){
   f.elements.baseName.focus();return say(T('请填写一个未被使用的知识库名称。','Enter a unique library name.'));
  }
  const item={id:k||ids(),title,desc:val(f,'desc'),tone:val(f,'tone')};
  const selected=f.preselected.length?f.preselected:checkedBoxes('[name=kb-source]',f).map(b=>b.value);
  transact(x?bases().map(b=>b===x?item:b):[item,...bases()],selected,item.id,
   x?T('知识库已更新','Library updated'):T('已创建「'+title+'」','Library created'),x?undefined:item.id);
 }


 function filePicker(){
  return `<div class="kb-pick-files">
   <div class="inline">${picker('kb-files',T('选择文件','Choose files'))}${picker('kb-folder',T('选择文件夹','Choose folder'),true)}</div>
   <div id="kb-local-list" aria-live="polite"></div>
   ${help(T('可多选。只将勾选的文件副本保存在当前浏览器，原文件保持不变。','Select multiple files. Only checked copies are kept in this browser. Your originals stay in place.'))}
  </div>`;
 }
 function localReferences(file,a=area()){
  if(a<0)return;
  dropPreview();
  modal(T('从本地导入参考文献','Import local references'),'kb-local',
   `<div class="kb-target">${icon('book-open')}${esc(spaceName(a))} · ${T('参考文献','References')}</div>`+
   filePicker()+select()+
   help(T('可导入 PDF、Word、Markdown、TXT、BibTeX 等文件。再次选择可继续添加。','Choose PDF, Word, Markdown, TXT, BibTeX or other files. Pick again to add more.')),
   cancel()+submit(T('导入文献','Import references')),'kb-import');
  const f=dialog.querySelector('form');f.workspace=a;
  if(file)stage(f,[file]);
 }
 function stage(f,list,folder=false){
  f.pending??=[];
  const prev=f.pending,known=new Set(prev.map(it=>it.key));
  let skipped=0;
  for(const file of list){
   const path=file.webkitRelativePath||file.name;
   if(folder&&(path.split('/').some(v=>v.startsWith('.'))||/^~\$/.test(file.name)||
     (f.dataset.mode==='kb-local'&&!/\.(pdf|docx?|odt|rtf|txt|md|markdown|mdx|bib|bibtex|ris|enw|caj|epub|tex|csv|xlsx?|pptx?|html?|xml)$/i.test(file.name)))){skipped++;continue}
   const key=JSON.stringify([path,file.size,file.lastModified]);
   if(known.has(key)){skipped++;continue}
   known.add(key);prev.push({file,key,path,selected:!folder});
  }
  const hint=folder?T('请勾选要导入的文件。','Select the files to import.'):'';
  const skip=skipped?T('已跳过 '+skipped+' 个重复、隐藏或不匹配的文件。','Skipped '+skipped+' duplicate, hidden or unsupported files.'):'';
  $('#kb-local-list').innerHTML=(prev.length?`<div class="kb-sub"><label class="check"><input type="checkbox" id="kb-local-all">${T('全选','Select all')}</label>
    <small id="kb-local-count"></small>${B('kb-reset-local',T('清空','Clear'),'','quiet')}</div>
   <div class="checks">${prev.map((it,i)=>`<label class="check"><input type="checkbox" name="kb-local-file" value="${i}" ${it.selected?'checked':''}>
    <span class="grow">${esc(it.path)}</span><small>${size(it.file.size)}</small></label>`).join('')}</div>`:'')+
   ((hint||skip)?help((prev.length?hint:'')+skip):'');
  syncFiles(f);
 }
 function syncFiles(f,all=false){
  const toggle=$('#kb-local-all');if(!toggle)return;
  let n=0;
  for(const input of many('[name=kb-local-file]',f)){
   if(all)input.checked=toggle.checked;
   f.pending[input.value].selected=input.checked;if(input.checked)n++;
  }
  const total=f.pending.length;
  toggle.checked=n===total;toggle.indeterminate=n>0&&n<total;
  $('#kb-local-count').textContent=T('已选 '+n+' / '+total+' 个文件',n+' of '+total+' selected');
 }
 function add(mode=0){
  const target=currentId()||(mode===2?bases()[0]?.id:'');
  const labels=[T('本地文件','Local files'),T('链接 / 笔记','Link / note'),T('已有素材','Existing')];
  modal(addLabel(),'kb-add',
   segment('kb-source',labels,mode)+select(target)+
   `<fieldset class="kb-pane">${filePicker()}</fieldset>
    <fieldset class="kb-pane">${field(T('素材名称','Material title'),'materialName','','','required maxlength="180"')}
     ${field(T('链接（可选）','URL (optional)'),'url','','https://','type="url"')}
     ${memo(T('笔记 / 摘录','Note or excerpt'),'body','','',3)}</fieldset>
    <fieldset class="kb-pane">${existing()}</fieldset>`+
   pick(T('所属工作台（可选）','Workspace (optional)'),'a',[[-1,T('暂不关联','Unassigned')],...db.spaces.flatMap((s,i)=>s.removedAt?[]:[[i,s.title]])],-1),
   cancel()+submit(T('添加','Add')),'kb-import');
  switchSource(mode);
 }
 function switchSource(i){
  const f=dialog.querySelector('form');
  f.dataset.source=i;
  many('[data-open^="kb-source:"]',f).forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  many('.kb-pane',f).forEach((el,j)=>{el.hidden=el.disabled=i!==j});
  f.elements.a.closest('label').hidden=i===2;
  f.elements.a.options[0].textContent=i===0?T('暂不关联，进入待确认清单','Unassigned · To review'):T('暂不关联','Unassigned');
  f.querySelector('[type=submit]').textContent=i===2?T('移入知识库','Move to library'):T('添加','Add');
  if(i===2)syncPick();
 }
 function importLocal(f){
  const refs=f.dataset.mode==='kb-local',k=val(f,'libraryId'),a=refs?f.workspace:+val(f,'a');
  const selected=(f.pending||[]).filter(it=>it.selected).map(it=>it.file);
  if(!selected.length)return say(T('请先选择并勾选要导入的文件。','Select at least one file.'));
  return ingest(f,a,k,selected,[],refs?'ref':'archive');
 }
 // Use one copy store and one set of IDs across the archive, workspace and library views.
 async function ingest(f,a,k,local,paths,kind){
  if(f.dataset.busy)return;
  const tick=Date.now();
  const copies=local.map(file=>({id:ids(),a,kind,title:file.name,glyph:glyph(file.name),blob:true,size:file.size,libraryId:k,created:tick}));
  const indexed=paths.map(path=>({id:ids(),a,kind,title:path.split(/[\\/]/).filter(Boolean).pop()||path,path,glyph:glyph(path),libraryId:k,created:tick}));
  const records=[...copies,...indexed];
  const locked=many('button,input,textarea,select',f).filter(el=>!el.disabled);
  f.dataset.busy='1';locked.forEach(el=>el.disabled=true);
  try{
   if(copies.length)await fileTx('readwrite',store=>copies.forEach((x,i)=>store.put(local[i],x.id)));
   const previous=db.files;db.files=[...records,...previous];
   if(!persist()){
    db.files=previous;
    if(copies.length)await fileTx('readwrite',store=>copies.forEach(x=>store.delete(x.id)));
    throw Error('Storage unavailable');
   }
   if(dialog.contains(f))close(true);
   if(f.dataset.mode==='kb-add')reset(k);
   render();
   const n=records.length;
   say(kind==='ref'?T('已将 '+n+' 份文献导入「'+spaceName(a)+'」','Imported '+n+' references into '+spaceName(a)):
     a<0?T('已保存到「'+label(k)+'」，可在待确认清单中关联工作台。','Saved to '+label(k)+'. Assign a workspace in To review.'):
     T('已保存到「'+label(k)+'」','Saved to '+label(k)));
  }catch{say(T('文件保存失败，请检查文件权限或浏览器存储空间。','Could not save files. Check permissions and browser storage.'))}
  finally{locked.forEach(el=>el.disabled=false);delete f.dataset.busy}
 }


 function submitForm(f){
  const mode=f.dataset.mode,k=val(f,'libraryId');
  if(mode==='kb-edit')return saveLibrary(f);
  if(mode==='kb-delete'){
   const id=f.dataset.library;
   return transact(bases().filter(b=>b.id!==id),db.files.filter(x=>x.libraryId===id).map(x=>x.id),'',
    T('已删除知识库，素材已保留。','Library deleted. Materials kept.'),'home');
  }
  if(mode==='kb-local'||mode==='kb-add'&&f.dataset.source==='0')return importLocal(f);
  if(k&&!base(k))return say(T('请选择有效的知识库。','Choose an available library.'));
  if(mode==='kb-add'&&f.dataset.source==='1'){
   const title=val(f,'materialName'),url=val(f,'url'),body=val(f,'body');
   if(!title||url&&!urlOf(url)||(!url&&!body))return say(T('请填写名称，并提供有效链接或笔记。','Enter a name and a valid link or note.'));
   const x={id:ids(),kind:'ref',a:+val(f,'a'),libraryId:k,title,glyph:url?'link':'notebook-pen',url:urlOf(url),body,created:Date.now()};
   db.files.unshift(x);
   if(!persist()){db.files.shift();return say('')}
   close(true);reset(k);render();return say(T('已添加到「'+label(k)+'」','Added to '+label(k)));
  }
  if(mode==='kb-move'||mode==='kb-add'){
   const selected=f.preselected||checkedBoxes('[name=kb-source]',f).map(input=>input.value);
   if(!selected.length)return say(T('请先勾选要移入的素材。','Select materials to move.'));
   transact(bases(),selected,k,T('已移至「'+label(k)+'」','Moved to '+label(k)),mode==='kb-add'?k:undefined);
  }
 }
 function input(el){
  if(el.id==='kb-search'){query=el.value;return update()}
  if(el.id==='kb-all'||el.name==='kb-multi')return syncBulk(el.id==='kb-all');
  if(el.id==='kb-pick-search')return syncPick();
  const f=el.form;
  if(f?.dataset.mode?.startsWith('kb-')){
   if(el.id==='kb-pick-all'||el.name==='kb-source'||el.name==='libraryId')syncPick(el.id==='kb-pick-all');
   if(el.id==='kb-local-all'||el.name==='kb-local-file')syncFiles(f,el.id==='kb-local-all');
  }
 }
 function filesPicked(el){
  const list=Array.from(el.files);el.value='';
  if(list.length)stage(el.form,list,el.dataset.picker==='kb-folder');
 }
 function action(k,id,b){
  switch(k){
   case 'kb-new':return edit('',[],id==='existing');
   case 'kb-new-selected':return edit('',b.form.preselected);
   case 'kb-edit':return edit(id);
   case 'kb-open':reset(id);render();window.scrollTo(0,0);return;
   case 'kb-delete':return remove(id);
   case 'kb-add':return add();
   case 'kb-existing':return add(2);
   case 'kb-source':return switchSource(+id);
   case 'kb-move':return move(id);
   case 'kb-ref':return localReferences();
   case 'kb-from-folder':return localReferences(b.form.openFile,+b.form.dataset.space);
   case 'kb-clear':query=$('#kb-search').value='';update();$('#kb-search').focus();return;
   case 'kb-reset-local':b.form.pending=[];$('#kb-local-list').innerHTML='';return;
  }
 }
 return {html,name,select,reset,action,input,filesPicked,submitForm,ingest};
}

