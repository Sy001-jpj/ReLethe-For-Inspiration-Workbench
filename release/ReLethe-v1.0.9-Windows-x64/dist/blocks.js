'use strict';

// Only small, searchable metadata lives in the desk. Sources live in IndexedDB,
// under new keys on edit, so a failed write never replaces the previous version.
function createRiverBlockStore({db,ids,fileTx,persist}){
 const F=riverBlockFiles;
 if(!Array.isArray(db.uiBlocks))db.uiBlocks=[];
 const forget=keys=>keys.length?fileTx('readwrite',s=>keys.forEach(k=>s.delete(k))):Promise.resolve();
 const get=async meta=>{
  const files=await fileTx('readonly',s=>s.get(meta.key));
  if(!files)throw Error('missing');
  return F.validate({...meta,files});
 };
 async function save(input,replace){
  const data=input.map(F.validate),prev=db.uiBlocks;
  if(!data.length||replace&&(!prev.includes(replace)||input.length!==1))throw Error('stale');
  const used=new Set(prev.filter(x=>x!==replace).map(x=>x.title.toLowerCase()));
  const records=data.map(block=>{
   let title=block.title,n=1;
   while(used.has(title.toLowerCase()))title=block.title.slice(0,110)+' ('+(++n)+')';
   used.add(title.toLowerCase());
   return {id:replace?.id||ids(),key:'ui:'+ids(),title,url:block.url,entry:block.entry,
    names:block.files.map(x=>x.name),size:F.size(block.files)};
  });
  await fileTx('readwrite',s=>data.forEach((x,i)=>s.put(x.files,records[i].key)));
  if(db.uiBlocks===prev){
   db.uiBlocks=records.concat(prev.filter(x=>x!==replace));
   if(persist()){
    if(replace)await forget([replace.key]).catch(()=>{});
    return records;
   }
   db.uiBlocks=prev;
  }
  await forget(records.map(r=>r.key)).catch(()=>{});
  throw Error('storage');
 }
 async function remove(meta){
  const prev=db.uiBlocks;db.uiBlocks=prev.filter(x=>x!==meta);
  if(!persist()){db.uiBlocks=prev;throw Error('storage')}
  await forget([meta.key]);
 }
 const snapshot=async(list=db.uiBlocks)=>({format:'relethe-ui-blocks',version:1,blocks:await Promise.all(list.map(get))});
 return {get,save,remove,snapshot};
}

function createRiverBlocks(ctx){
 const {db,root,dialog,$,T,esc,ids,icon,B,primary,mini,field,opts,segment,title,submit,cancel,modal,close,paint,render,say,dirty,download,iso}=ctx;
 const F=riverBlockFiles,store=createRiverBlockStore(ctx);
 let query='',filter=0,draft=null,editing=null,selected=0,batch=null,mode='code',starter=false,dark=false;
 const inputs='accept=".tsx,.jsx,.ts,.js,.mjs,.css,.html,.htm,.zip,.json,.md,.txt" multiple';
 const imports=()=>T('导入组件','Import block'),preview=()=>T('预览','Preview'),source=()=>T('源代码','Source');
 const saved=id=>db.uiBlocks.find(x=>x.id===id);
 const sample=i=>({...riverBlockStarters[i],title:T(riverBlockStarters[i].zh,riverBlockStarters[i].title)});
 const label=n=>T(n+' 个文件',n+' file'+(n===1?'':'s'));
 const paste=()=>T('粘贴代码','Paste code');
 const fileLabel=()=>T('选择文件','Choose files');
 const match=(meta,q)=>[meta.title,meta.entry,meta.url,meta.names?.join(' ')].join(' ').toLowerCase().includes(q);
 function problem(e){
  return ({
   format:T('请选择 ReLethe 导出的组件 JSON，或导入源码文件。','Choose an exported UI Blocks JSON file or import source files.'),
   archive:T('导入的 JSON 过大，请分批导入。','This JSON file is too large. Import smaller batches.'),
   entry:T('请选择一个包含代码的 TSX、JSX、JS、TS 或 HTML 入口文件。','Select a non-empty TSX, JSX, JS, TS or HTML entry file.'),
   url:T('请填写有效的 http 或 https 来源网址。','Use an http or https source URL.'),
   title:T('组件名称需要 1 至 120 个字符。','Use 1 to 120 characters for the block name.'),
   size:T('每个组件最多 64 个文件，合计 2 MB。','Each block can contain up to 64 files and 2 MB of source.'),
   duplicate:T('存在同名文件，请检查文件名。','Some files share the same name. Check the filenames.'),
   file:T('请选择组件源码、配套 CSS、说明文档或组件 ZIP。文件名不能包含特殊路径。','Choose component source, CSS, documentation or a source ZIP with valid filenames.'),
   zip:T('无法读取此 ZIP，请使用未加密的源码压缩包。','Use an unencrypted source ZIP.'),
  })[e?.reason]||T('无法读取或保存组件。请检查文件编码、浏览器存储空间和权限。','Could not read or save the block. Check UTF-8 encoding and browser storage.');
 }
 function host(url){
  try{return new URL(url).hostname}catch{return ''}
 }
 const emptyList=()=>`<div class="ub-drop">
  <div class="ub-paper" aria-hidden="true"><i></i><i></i><span>${icon('code-xml')}</span></div>
  <div><h3>${T('把组件文件拖到这里','Drop component files here')}</h3>
  <p>${T('支持 TSX、JSX、HTML、CSS、源码 ZIP 与组件库 JSON','TSX, JSX, HTML, CSS, source ZIPs or library JSON')}</p></div>
  <div class="inline">${B('ub-pick',fileLabel(),'folder-open')}${B('ub-paste',paste(),'clipboard-list')}</div>
 </div>`;
 function card(meta,i,demo){
  const format=F.type(meta.entry),id=demo?'s'+i:meta.id;
  const count=demo?meta.files.length:meta.names.length;
  const about=esc(meta.title),open=T('预览 ','Preview ')+about;
  const action='ub-view:'+id;
  const face=demo?`<div class="ub-stage ub-demo" data-demo="${i}"></div>`:
   `<button type="button" class="ub-stage ub-cover" aria-label="${open}" data-open="${action}">
     <span class="ub-cover-icon">${icon('file-code-2')}</span>
     <span class="ub-file-name">${esc(meta.entry.split('/').at(-1))}</span>
     <strong>${icon('play')}${preview()}</strong>
    </button>`;
  return `<article class="ub-card ub-tone-${demo?i:meta.title.charCodeAt(0)%3}">
    ${face}
    <div class="ub-meta">
     <button type="button" data-open="${action}" title="${open}" class="ub-details">
      <b dir="auto">${about}</b><small>${format} <span>·</span> ${label(count)}${meta.url?' · '+esc(host(meta.url)):''}</small>
     </button>
     ${mini('ub-source:'+id,source()+' · '+meta.title,'code-xml')}
     ${mini('ub-download:'+id,T('下载源码','Download source')+' · '+meta.title,'download')}
    </div>
   </article>`;
 }
 function content(){
  const q=query.toLowerCase().trim(),show=x=>(!filter||F.type(x.entry)===(filter===1?'React':'HTML'))&&match(x,q);
  const list=db.uiBlocks.filter(show);
  const starters=riverBlockStarters.map((x,i)=>[sample(i),i]).filter(([x])=>show(x));
  const heading=(s,n)=>`<h2>${s} <small>${n}</small></h2>`;
  return (list.length?heading(T('我的组件','My blocks'),list.length)+'<div class="ub-grid">'+list.map((m,i)=>card(m,i,false)).join('')+'</div>':
   !db.uiBlocks.length&&!q&&!filter?emptyList():'')+
   (starters.length?`<section class="ub-examples">${heading(T('示例组件','Starter blocks'),starters.length)}
    <div class="ub-grid">${starters.map(([m,i])=>card(m,i,true)).join('')}</div></section>`:'')+
   (!list.length&&!starters.length?`<div class="empty">${icon('search')}<p>${T('没有找到匹配的组件。','No matching blocks.')}</p>${B('ub-clear',T('清除筛选','Clear filters'))}</div>`:'');
 }
 function html(){
  return `<div class="ub-page">
   <div class="ub-head">${title('UI Blocks')}
    <div class="inline"><a href="https://bencho.dev/blocks" class="ub-ref" target="_blank" rel="noopener noreferrer">Bencho ${icon('arrow-up-right')}</a>
    ${db.uiBlocks.length?B('ub-export',T('导出组件库','Export library'),'upload'):''}
    ${primary('ub-new',imports(),'plus')}</div>
   </div>
   <div class="ub-tools">
    <label class="ub-search">${icon('search')}<input id="ub-query" type="search" value="${esc(query)}" aria-label="${T('搜索组件','Search blocks')}" placeholder="${T('搜索组件、文件或来源','Search blocks, files or sources')}"></label>
    ${segment('ub-filter',[T('全部','All'),'React','HTML'],filter)}
   </div>
   <input id="ub-local" type="file" ${inputs} hidden>
   <div id="ub-results">${content()}</div>
   <div class="ub-overlay" hidden>${icon('folder-input')}${T('松开以导入','Drop to import')}</div>
  </div>`;
 }
 function results(q){
  const items=db.uiBlocks.filter(x=>match(x,q));
  return {count:items.length,html:!items.length?'':'<div class="solo">'+items.map(x=>`<div class="item-row"><button class="item-name" type="button" data-open="ub-view:${x.id}">
   <span class="small-glyph">${icon('blocks')}</span><span class="grow"><b>${esc(x.title)}</b><small>UI Blocks · ${esc(x.entry)}</small></span></button></div>`).join('')+'</div>'};
 }
 // Only trusted, built-in samples mount automatically. Opening source or importing never runs it.
 function run(stage,block,night=document.documentElement.dataset.theme==='dark'){
  stage.replaceChildren();
  const frame=document.createElement('iframe'),status=document.createElement('span');
  frame.title=preview()+' · '+block.title;
  frame.setAttribute('sandbox','allow-scripts');
  frame.setAttribute('allow',"camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'; payment 'none'");
  frame.referrerPolicy='no-referrer';
  frame.style.colorScheme=night?'dark':'light';
  frame.src='./ui-preview.html?v='+document.querySelector('meta[name=relethe-version]').content;
  const channel=new MessageChannel();
  status.className='ub-state';status.textContent=T('正在加载…','Loading…');
  const error=text=>{
   if(!stage.contains(frame))return;
   frame.remove();status.hidden=false;status.textContent=text;status.classList.add('ub-error');
   status.setAttribute('role','alert');channel.port1.close();
  };
  const timer=setTimeout(()=>error(T('预览加载超时，仍可查看和下载源码。','Preview timed out. You can still open or download the source.')),14000);
  channel.port1.onmessage=e=>{
   clearTimeout(timer);
   if(e.data?.error)return error(String(e.data.error).slice(0,460));
   if(e.data?.ready)status.hidden=true;
  };
  let delivered=false;
  frame.addEventListener('load',()=>{
   if(delivered)return error(T('已停止预览中的页面跳转。','Navigation stopped in preview.'));
   if(!frame.isConnected)return;
   delivered=true;
   frame.contentWindow.postMessage({type:'render-block',entry:block.entry,files:block.files,lang:db.lang,dark:night},'*',[channel.port2]);
  });
  stage.dispose=()=>{clearTimeout(timer);channel.port1.close()};
  stage.append(frame,status);
 }
 function stop(container){
  container.querySelectorAll('.ub-stage').forEach(el=>el.dispose?.());
 }
 function demos(){
  for(const el of root.querySelectorAll('.ub-demo'))run(el,sample(+el.dataset.demo));
 }
 function refresh(){
  const node=$('#ub-results');if(!node)return;
  stop(node);node.innerHTML=content();paint();demos();
 }
 function mount(){
  const page=$('.ub-page');if(!page)return;
  demos();
  const overlay=page.querySelector('.ub-overlay');
  page.addEventListener('dragover',e=>{
   if(!e.dataTransfer.types.includes('Files'))return;
   e.preventDefault();overlay.hidden=false;
  });
  page.addEventListener('dragleave',e=>{if(!page.contains(e.relatedTarget))overlay.hidden=true});
  page.addEventListener('drop',e=>{
   e.preventDefault();overlay.hidden=true;if(e.dataTransfer.files.length)load(e.dataTransfer.files);
  });
 }
 const stub=()=>({title:'',url:'',entry:'Component.tsx',files:[{name:'Component.tsx',text:''}]});
 const isStub=()=>draft.files.length===1&&!draft.files[0].text.trim();
 const byId=async id=>/^s[0-2]$/.test(id)?sample(+id.slice(1)):store.get(saved(id));
 function open(block=stub(),meta=null,tab='code',example=false){
  draft=structuredClone(block);selected=draft.files.findIndex(f=>f.name===draft.entry);editing=meta;starter=example;batch=null;
  mode=tab;dark=document.documentElement.dataset.theme==='dark';
  const name=meta||starter?esc(block.title):imports();
  const bar=`<div class="ub-tabs">
    ${B('ub-preview',preview(),'play')}${B('ub-code',source(),'code-xml')}
    <span class="ub-spacer"></span>
    ${mini('ub-theme',T('切换预览主题','Toggle preview theme'),'moon')}
    ${mini('ub-reload',T('重新运行','Run again'),'refresh-cw')}
    ${mini('ub-expand',T('切换大视图','Toggle large view'),'maximize')}
   </div>`;
  const body=bar+`<div id="ub-live" class="ub-stage"></div>
   <div id="ub-code" class="ub-code">
    <div class="ub-fields">
     ${field(T('组件名称','Block name'),'blockName',block.title,T('自动识别或自定义','Auto-detect or enter a name'),'maxlength="120"')}
     ${field(T('来源链接（可选）','Source URL (optional)'),'blockURL',block.url,'https://bencho.dev/blocks/…','maxlength="2048"')}
    </div>
    <div id="ub-files"></div>
    <div class="ub-editor"><div class="ub-filebar"></div><textarea dir="ltr" rows="10" spellcheck="false" autocomplete="off" autocapitalize="off" id="ub-text" aria-label="${T('组件代码','Component code')}" placeholder="${T('粘贴 React、HTML 或 Bencho 的代码片段…','Paste React, HTML or a Bencho code snippet…')}"></textarea></div>
    <p class="hint">${T('可选择 TSX 和 CSS 一起导入，也可粘贴代码后添加 CSS。预览内置 React、Framer Motion 和 Lucide，仅运行你信任的代码。','Import TSX and CSS together, or paste code and add CSS. Preview includes React, Framer Motion and Lucide. Only run code you trust.')}</p>
    <input hidden type="file" id="ub-add" ${inputs}>
    <input hidden type="file" id="ub-folder" multiple webkitdirectory>
   </div>`;
  const foot=(meta?mini('ub-delete',T('删除组件','Delete block'),'trash-2'):'')+
   `<span class="ub-spacer"></span>`+(meta||starter?B('ub-one',T('导出','Export'),'upload')+B('ub-get',T('下载源码','Download source'),'download'):cancel())+
   submit(meta?T('保存修改','Save changes'):starter?T('添加到我的组件','Add to my blocks'):T('保存组件','Save block'));
  modal(name,'ub-edit',body,foot,'ub-dialog');
  drawFiles();switchView(mode);
  if(mode==='code')$('#ub-text').focus({preventScroll:true});
 }
 function drawFiles(){
  const file=draft.files[selected];
  const choices=draft.files.filter(f=>F.entryRE.test(f.name));
  $('#ub-files').innerHTML=`<div class="ub-pickers">${B('ub-append',fileLabel(),'file-up','quiet')}
    ${B('ub-dir',T('导入文件夹','Folder'),'folder-open','quiet')}
    ${!draft.files.some(f=>F.styleRE.test(f.name))?B('ub-css','CSS','plus','quiet'):''}
    <span class="ub-spacer"></span>
    ${choices.length>1?`<label>${T('入口','Entry')} <select id="ub-entry">${opts(choices.map(f=>[f.name,f.name]),draft.entry)}</select></label>`:''}
   </div>`;
  const bar=dialog.querySelector('.ub-filebar');
  bar.innerHTML=`<select id="ub-file" aria-label="${T('源文件','Source file')}">${opts(draft.files.map((f,i)=>[i,f.name]),selected)}</select>
    ${mini('ub-rename',T('重命名文件','Rename file'),'pencil')}
    <span class="ub-spacer"></span>${mini('ub-copy',T('复制代码','Copy code'),'copy')}
    ${mini('ub-single',T('下载当前文件','Download current file'),'download')}
    ${draft.files.length>1?mini('ub-remove',T('移除当前文件','Remove current file'),'x'):''}`;
  $('#ub-text').value=file.text;
  paint();
 }
 function collect(){
  const f=dialog.querySelector('form');
  const title=f.elements.blockName.value.trim(),url=f.elements.blockURL.value.trim();
  const data=F.validate({...draft,title,url});
  return data;
 }
 function view(data){
  const live=$('#ub-live');
  live.dataset.dark=String(dark);live.dispose?.();run(live,data,dark);
 }
 function switchView(tab){
  const code=tab==='code',data=code?null:collect();
  mode=tab;
  $('#ub-live').hidden=code;$('#ub-code').hidden=!code;
  for(const k of ['theme','reload'])dialog.querySelector('[data-open="ub-'+k+'"]').hidden=code;
  for(const k of ['code','preview'])dialog.querySelector('[data-open="ub-'+k+'"]').setAttribute('aria-pressed',k===mode);
  if(!code)view(data);
  else{$('#ub-live').dispose?.();$('#ub-live').replaceChildren()}
  dialog.querySelector('.modal-body').scrollTop=0;
 }
 function setFiles(files){
  const entry=F.inferEntry(files);
  if(!entry)throw Object.assign(Error(),{reason:'entry'});
  const titleInput=dialog.querySelector('[name=blockName]');
  if(!titleInput.value.trim()||titleInput.value===F.base(draft.entry))titleInput.value=F.base(entry);
  const data=F.validate({files,entry,title:titleInput.value||F.base(entry)});
  draft.files=data.files;draft.entry=entry;
  selected=draft.files.findIndex(f=>f.name===entry);
  dirty();drawFiles();
 }
 async function load(list,append=false){
  const form=append&&dialog.querySelector('form');
  try{
   const {library,files}=await F.fromFiles(Array.from(list),RiverZip);
   if(form&&!form.isConnected||!form&&(!$('.ub-page')||dialog.open))return;
   if(library){
    if(form&&!isStub()&&!confirm(T('放弃编辑中的代码，转到导入组件库？','Discard this draft and review the library import?')))return;
    batch=library;
    const title=T('导入组件库','Import library');
    modal(title,'ub-batch',`<p class="hint">${T('以下组件将作为新副本保存。同名组件会自动编号。','These blocks will be added as new copies. Duplicate names will be numbered.')}</p>
     <div class="ub-list">${library.map(x=>`<div>${icon('blocks')}<b>${esc(x.title)}</b><small>${F.type(x.entry)} · ${label(x.files.length)}</small></div>`).join('')}</div>`,
     cancel()+submit(T('导入 '+library.length+' 个组件','Import '+library.length+' block'+(library.length===1?'':'s'))),'wide');
    return;
   }
   if(!form){
    const data=F.validate({files});open(data);dirty();return;
   }
   const existing=isStub()?[]:draft.files;
   const names=new Set(files.map(x=>x.name.toLowerCase()));
   const same=existing.filter(x=>names.has(x.name.toLowerCase()));
   if(same.length&&!confirm(T('替换编辑器中的同名文件？','Replace the files with matching names in this draft?')))return;
   setFiles([...existing.filter(x=>!same.includes(x)),...files]);
  }catch(e){say(problem(e))}
 }
 async function save(f){
  if(f.dataset.busy)return;
  f.dataset.busy='saving';f.inert=true;
  const many=f.dataset.mode==='ub-batch';
  try{
   const inserted=await store.save(many?batch:[collect()],many?null:editing);
   query='';filter=0;
   close(true);render();say(many?T('已导入 '+inserted.length+' 个组件','Imported '+inserted.length+' blocks'):T('已保存到 UI Blocks','Saved to UI Blocks'));
  }catch(e){say(problem(e))}
  finally{f.inert=false;delete f.dataset.busy}
 }
 function downloadFile(file){
  download(new Blob([file.text],{type:'text/plain;charset=utf-8'}),file.name.split('/').at(-1));
 }
 function sourceFiles(block){
  if(block.files.length===1)return downloadFile(block.files[0]);
  download(new Blob([F.zipSource(block,RiverZip)],{type:'application/zip'}),F.slug(block.title)+'.zip');
 }
 function exportJSON(blocks,name){
  const blob=new Blob([F.encode(blocks)],{type:'application/json'});
  if(blob.size>F.maxArchive)throw Object.assign(Error(),{reason:'archive'});
  download(blob,name+'.uiblocks.json');
 }
 async function action(k,id,b){
  try{
   switch(k){
    case 'ub-new':case 'ub-paste':return open();
    case 'ub-pick':return $('#ub-local').click();
    case 'ub-filter':filter=+id;
     b.parentElement.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));return refresh();
    case 'ub-clear':filter=0;query='';return render();
    case 'ub-export':return exportJSON((await store.snapshot()).blocks,'ReLethe-UI-Blocks-'+iso());
    case 'ub-one':{const block=collect();return exportJSON([block],F.slug(block.title))}
    case 'ub-download':return sourceFiles(await byId(id));
    case 'ub-get':return sourceFiles(collect());
    case 'ub-single':return downloadFile(draft.files[selected]);
    case 'ub-view':case 'ub-source':{
     const block=await byId(id);
     if(b.isConnected&&!dialog.open)open(block,saved(id)||null,k==='ub-source'?'code':'preview',!saved(id));
     return;
    }
    case 'ub-reload':return view(collect());
    case 'ub-theme':dark=!dark;return view(collect());
    case 'ub-expand':dialog.classList.toggle('ub-large');return;
    case 'ub-preview':return switchView('preview');
    case 'ub-code':return switchView('code');
    case 'ub-append':return $('#ub-add').click();
    case 'ub-dir':return $('#ub-folder').click();
    case 'ub-css':{
     const name=draft.files[selected].text.match(/import\s+["']\.\/([^"'\\]+\.css)["']/i)?.[1]||draft.entry.replace(/\.[^.]+$/,'.css');
     draft.files.push({name,text:''});selected=draft.files.length-1;dirty();drawFiles();$('#ub-text').focus();return;
    }
    case 'ub-rename':{
     const file=draft.files[selected],name=prompt(T('文件名（含扩展名）','Filename with extension'),file.name)?.trim();
     if(!name||name===file.name)return;
     const entry=draft.entry===file.name?name:draft.entry;
     const candidate={...draft,entry,files:draft.files.map(x=>x===file?{name,text:file.text||' '}:x)};
     if(!candidate.files.find(x=>x.name===entry)?.text.trim())candidate.files=candidate.files.map(x=>x.name===entry?{...x,text:'_'}:x);
     F.validate({...candidate,title:'Component'});
     file.name=name;draft.entry=entry;dirty();drawFiles();return;
    }
    case 'ub-copy':{
     const text=draft.files[selected].text;
     try{await navigator.clipboard.writeText(text);say(T('代码已复制','Code copied'))}
     catch{$('#ub-text').select();say(T('按 Ctrl+C 或 ⌘C 复制','Press Ctrl+C or ⌘C to copy'))}
     return;
    }
    case 'ub-remove':{
     const file=draft.files[selected];
     if(file.text&&!confirm(T('从草稿移除 ','Remove from this draft · ')+file.name+'?'))return;
     draft.files.splice(selected,1);selected=0;
     if(draft.entry===file.name)draft.entry=F.inferEntry(draft.files)||'';
     dirty();return drawFiles();
    }
    case 'ub-delete':{
     if(!editing||!confirm(T('删除组件「'+editing.title+'」及其本地源码副本？','Delete “'+editing.title+'” and its local source files?')))return;
     await store.remove(editing);close(true);render();say(T('组件已删除','Block deleted'));return;
    }
   }
  }catch(e){say(problem(e))}
 }
 function input(el){
  if(el.id==='ub-query'){query=el.value;return refresh()}
  if(el.form?.dataset.mode!=='ub-edit'||el.type==='file'||el.id==='ub-file')return;
  dirty();
  if(el.id==='ub-text')draft.files[selected].text=el.value;
  if(el.id==='ub-entry')draft.entry=el.value;
 }
 function change(el){
  if(el.id==='ub-file'){selected=Number(el.value);drawFiles();return}
  if(!['ub-local','ub-add','ub-folder'].includes(el.id)||!el.files.length)return;
  const list=Array.from(el.files);el.value='';load(list,el.id!=='ub-local');
 }
 root.addEventListener('paste',e=>{
  if(e.defaultPrevented||!e.clipboardData)return;
  const editor=e.target.id==='ub-text';
  if(editor?(!isStub()||mode!=='code'):(!$('.ub-page')||dialog.open||e.target.closest('input,textarea,select,[contenteditable]')))return;
  const text=e.clipboardData.getData('text/plain');
  if(!text)return;
  try{
   const code=F.pasted(text);e.preventDefault();
   if(editor)setFiles(code.files);else{open(code);dirty()}
  }catch(e){say(problem(e))}
 });
 function dispose(){
  stop(dialog);draft=null;batch=null;editing=null;
 }
 return {html,mount,stop,results,action,save,input,change,dispose,snapshot:store.snapshot};
}
