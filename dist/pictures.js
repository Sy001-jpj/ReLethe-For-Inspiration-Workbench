'use strict';

// The body remains plain text for search, shared text and earlier workspaces.
// Image positions are UTF-16 offsets into that string. Equal offsets preserve order.
const riverPhotoTypes=new Map([
 ['image/png','png'],['image/jpeg','jpg'],['image/webp','webp'],['image/gif','gif'],
 ['image/avif','avif'],['image/bmp','bmp']
]);
function riverPhotoParts(body='',images=[]){
 const parts=[];let start=0;
 for(const item of images){
  const end=Math.min(body.length,Math.max(start,Number.isInteger(item.at)?item.at:start));
  parts.push(body.slice(start,end));start=end;
 }
 parts.push(body.slice(start));return parts;
}
function riverPhotoBody(parts,items){
 let body='';
 const images=items.map((x,i)=>{body+=parts[i];return {...x,at:body.length}});
 return {body:body+parts[parts.length-1],images};
}
// Code stays readable in plain-text shares, search and Markdown exports.
// Pick a fence longer than any run inside the snippet, including nested markdown.
function riverCodeFence(language,code){
 const runs=code.match(/`{3,}/g)||[];
 const fence='`'.repeat(runs.reduce((len,run)=>Math.max(len,run.length+1),3));
 return '\n'+fence+language+'\n'+code+'\n'+fence+'\n';
}
function riverNotePieces(text){
 const parts=[],lines=/(^|\n)(`{3,})([a-zA-Z0-9_+.#-]{0,40})\n/g;
 let pos=0,m;
 while((m=lines.exec(text))){
  const start=lines.lastIndex;
  const end=text.indexOf('\n'+m[2],start);
  if(end<0)break;
  const after=end+m[2].length+1;
  if(after<text.length&&text[after]!=='\n')continue;
  const next=Math.min(after+1,text.length);
  parts.push(text.slice(pos,m.index),{language:m[3],code:text.slice(start,end),raw:text.slice(m.index,next)});
  lines.lastIndex=pos=next;
 }
 parts.push(text.slice(pos));return parts;
}
function riverPastedPhotos(transfer){
 const files=Array.from(transfer?.files||[]);
 if(!files.length)for(const item of Array.from(transfer?.items||[])){
  if(item.kind==='file'){const file=item.getAsFile();if(file)files.push(file)}
 }
 return files.filter(x=>x.type.startsWith('image/'));
}
async function riverWritePhoto(folder,blob,unique){
 const ext=riverPhotoTypes.get(blob.type);
 if(!ext)throw Error('Unsupported image');
 // No clipboard filename or path is ever used as a destination. Do not replace existing files.
 for(let i=0;i<4;i++){
  const name='ReLethe-'+unique()+'.'+ext;
  try{await folder.getFileHandle(name);continue}
  catch(error){if(error.name!=='NotFoundError')throw error}
  const target=await folder.getFileHandle(name,{create:true});
  const stream=await target.createWritable();
  try{await stream.write(blob);await stream.close();return name}
  catch(error){try{await stream.abort()}catch{}throw error}
 }
 throw Error('Name in use');
}

// Commit the browser copy and workspace metadata before any optional disk copies.
// Directory handles and image blobs are stored separately from localStorage.
function createRiverPhotoStore({ids,iso,fileTx,getFile,persist}){
 const remove=keys=>keys.length?fileTx('readwrite',store=>keys.forEach(k=>store.delete(k))):Promise.resolve();
 async function save({owner,folder,handle,images=[],before=[],blobs,commit}){
  const old=owner.imageFolder,previous=new Set(before.map(m=>m.id)),kept=new Set(images.map(m=>m.id));
  const added=images.filter(m=>!previous.has(m.id));
  const newFolder=folder&&folder.key!==old?.key;
  const stale=before.filter(m=>!kept.has(m.id)).map(m=>m.id);
  const pending=folder?images.filter(m=>m.savedTo!==folder.key):[];
  if(old&&old.key!==folder?.key)stale.push(old.key);
  if(added.some(m=>!blobs.has(m.id)))throw Error('Missing image');
  const puts=added.map(m=>[m.id,blobs.get(m.id)]);
  if(newFolder){
   if(!handle)throw Error('Missing directory');
   puts.push([folder.key,handle]);
  }
  if(puts.length)await fileTx('readwrite',s=>puts.forEach(([key,value])=>s.put(value,key)));
  if(folder)owner.imageFolder=folder;else delete owner.imageFolder;
  try{
   if(!commit())throw Error('Browser storage unavailable');
  }catch(error){
   if(old)owner.imageFolder=old;else delete owner.imageFolder;
   await remove(puts.map(([key])=>key)).catch(()=>{});
   throw error;
  }
  let written=0;
  if(pending.length){
   try{
    const dir=handle||await getFile(folder.key);
    const mode={mode:'readwrite'};
    if(await dir.queryPermission(mode)!=='granted'&&await dir.requestPermission(mode)!=='granted')throw Error('No permission');
    for(const m of pending){
     try{
      const blob=blobs.get(m.id)||await getFile(m.id);
      const filename=await riverWritePhoto(dir,blob,()=>iso()+'-'+ids());
      m.savedTo=folder.key;m.filename=filename;written++;
     }catch(error){if(error.name==='NotAllowedError')break}
    }
   }catch{/* The persistent browser copies remain available for retry. */}
  }
  const saved=!written||persist();
  const cleaned=await remove(stale).then(()=>true,()=>false);
  return {written,missing:pending.length-written,saved,cleaned};
 }
 return {save};
}

function createRiverPictures({db,T,esc,icon,ids,iso,fileTx,getFile,download,persist,paint,say,dirty}){
 const store=createRiverPhotoStore({ids,iso,fileTx,getFile,persist});
 const supported=()=>window.isSecureContext&&typeof window.showDirectoryPicker==='function';
 const label=()=>T('正文','Content');
 const picture=()=>T('图片','Image');
 const folderUI=()=>'<div class="picture-path"></div>';
 // A favorite has an independent, image-only strip. Never interleave references
 // with prompt text or reuse a workspace's external folder permission.
 const referenceMarkup=()=>`<div class="picture-field res-references">
   <div class="picture-body res-drop" role="group" aria-label="${T('收藏图片','Favorite images')}">
    <button type="button" data-photo="insert" class="res-add-image" aria-label="${T('添加图片','Add images')}"
     title="${T('添加图片，也可按 Ctrl + V 粘贴或拖入图片','Choose images, paste with Ctrl + V or drop files')}">${icon('plus')}</button>
   </div>
   <input type="file" hidden multiple data-photo-files accept="${[...riverPhotoTypes.keys()].join(',')}">
   <button type="button" data-photo="undo" hidden>${icon('undo-2')}${T('撤销移除','Undo removal')}</button>
  </div>`;
 const markup=(write=false,{review=false}={})=>`<div class="picture-field">
   <div class="picture-tools"><label for="idea-body">${label()}</label>
    <div><button type="button" data-photo="undo" hidden>${icon('undo-2')}${T('撤销移除','Undo removal')}</button>
     ${write?'<button type="button" data-open="book-write">'+icon('notebook-pen')+T('写笔记','Write note')+'</button>':''}
     <button type="button" data-photo="insert">${icon('image')}${T('插入图片','Insert image')}</button>${review?'':`
     <button type="button" data-photo="code">${icon('code-xml')}${T('插入代码','Insert code')}</button>`}</div>
    <input type="file" hidden multiple data-photo-files accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp">
   </div>
   <div class="picture-body" role="group" aria-label="${T('图文编辑器','Text and image editor')}"></div>
   ${review?'':folderUI()}
  </div>`;
 function mount(f,workspace,idea){
  const surface=f.querySelector('.picture-body'),settings=f.querySelector('.picture-path');
  const references=surface?.querySelector('.res-add-image');
  const blobs=new Map(),urls=new Map(),items=new Map();
  let current,folder,handle,undo,focused,observer,closed=false;
  const undoButton=f.querySelector('[data-photo=undo]');
  const picker=f.querySelector('[data-photo-files]');
  const texts=()=>Array.from(surface.querySelectorAll(':scope > textarea'));
  const figures=()=>Array.from(surface.querySelectorAll('figure'));
  const own=()=>workspace||db.spaces[Number(f.elements.a.value)]||db;
  const name=folder=>folder?.name||T('本机浏览器','This browser');
  function drawFolder(){
   if(!settings){paint();return}
   const supportedHere=supported();
   const changed=!!idea&&folder?.key!==current.imageFolder?.key;
   const images=surface?figures().map(el=>items.get(el.dataset.image)):[];
   const unsynced=folder&&images.some(m=>!blobs.has(m.id)&&m.savedTo!==folder.key);
   const explain=unsynced?T('有图片尚未写入此文件夹。保存时将重试。','Some images are only in the browser. Save to retry.'):
    folder?T('保存时写入此文件夹，同时保留浏览器副本。','Saving also writes images to this folder. Browser copies are retained.'):
    T('图片保存在本机浏览器。选择文件夹后，保存时会额外写入图片文件。','Images stay in this browser. Choose a folder to also write copies when saving.');
   const choose=folder?T('更换文件夹','Change folder'):T('选择文件夹','Choose folder');
   settings.innerHTML=`<div class="path-line">
     <span class="path-name" title="${esc(name(folder))}">${icon(folder?'folder-open':'hard-drive')}
      <span>${T('图片存放位置','Image storage')}</span><b dir="auto">${esc(name(folder))}</b></span>
     <span class="path-actions">
      ${supportedHere?`<button type="button" data-photo="folder">${choose}</button>`:''}
      ${folder?`<button type="button" data-photo="reset" title="${T('仅保存在本机浏览器','Save in this browser only')}">${T('恢复默认','Reset')}</button>`:''}
     </span></div>
     ${(!idea||folder||changed||!supportedHere)?`<p class="hint">${changed?T('保存后，「'+esc(current.title||'灵感池')+'」里的卡片和笔记将共用此设置。','Saving will apply this setting to cards and notes in this workspace. '):''}${supportedHere?explain:T('此环境无法直接写入文件夹。图片保存在本机浏览器，可逐张下载。','Folder access is unavailable here. Images are stored in this browser and can be downloaded.')}</p>`:''}`;
   paint();
  }
  function changeOwner(){
   current=own();folder=current.imageFolder;handle=null;
   drawFolder();
  }
  async function choose(){
   if(!supported())return;
   const owner=current;
   try{
    const chosen=await window.showDirectoryPicker({mode:'readwrite',id:'relethe-pictures'});
    if(closed||owner!==current||f.dataset.busy)return;
    handle=chosen;
    folder={name:chosen.name,key:'image-dir:'+ids()};
    drawFolder();dirty(f);
   }catch(error){
    if(!closed&&error.name!=='AbortError')say(T('未能选择图片目录。请在独立窗口打开工作台并允许文件夹访问。','Open the workspace in its own window and allow folder access.'));
   }
  }
  function fit(el){
   if(!el.getClientRects().length)return;
   el.style.height='auto';el.style.height=(el.scrollHeight+1)+'px';
  }
  function textBox(value){
   const el=document.createElement('textarea');
   el.rows=1;el.value=value;el.spellcheck=true;
   el.addEventListener('input',()=>fit(el));
   el.addEventListener('focus',()=>{focused=el});
   return el;
  }
  function codeBox(snippet){
   const el=document.createElement('div');el.className='note-code';
   const types=new Map([['',T('纯文本','Plain text')],['javascript','JavaScript'],['typescript','TypeScript'],['jsx','JSX'],['tsx','TSX'],
    ['html','HTML'],['css','CSS'],['python','Python'],['java','Java'],['c','C'],['cpp','C++'],['csharp','C#'],['sql','SQL'],
    ['json','JSON'],['bash','Bash'],['shell','Shell'],['powershell','PowerShell'],['go','Go'],['rust','Rust'],['vue','Vue'],['markdown','Markdown'],['yaml','YAML']]);
   if(!types.has(snippet.language))types.set(snippet.language,snippet.language);
   const copy=T('复制代码','Copy code'),remove=T('移除代码块','Remove code block');
   el.innerHTML=`<div class="code-head">${icon('code-xml')}<select aria-label="${T('代码语言','Code language')}"></select>
    <button type="button" title="${copy}" aria-label="${copy}" data-photo="copy-code">${icon('copy')}</button>
    <button type="button" title="${remove}" aria-label="${remove}" data-photo="remove">${icon('trash-2')}</button></div>
    <textarea dir="ltr" spellcheck="false" autocapitalize="off" autocomplete="off" rows="3" aria-label="${T('代码','Code')}" placeholder="${T('输入或粘贴代码…','Type or paste code…')}"></textarea>`;
   const lang=el.querySelector('select'),input=el.querySelector('textarea');
   for(const [id,text] of types)lang.add(new Option(text,id,false,id===snippet.language));
   input.value=snippet.code;
   input.addEventListener('focus',()=>{focused=el.nextElementSibling});
   input.addEventListener('input',()=>fit(input));
   lang.addEventListener('change',()=>dirty(f));
   el.serialize=()=>snippet.raw&&input.value===snippet.code&&lang.value===snippet.language?
    snippet.raw:riverCodeFence(lang.value,input.value);
   return el;
  }
  function addCode(){
   clearUndo();
   const el=focused?.isConnected?focused:texts().at(-1);
   const start=el.selectionStart,end=el.selectionEnd;
   const block=codeBox({language:'',code:el.value.slice(start,end)}),right=textBox(el.value.slice(end));
   el.value=el.value.slice(0,start);el.after(block,right);dirty(f);layout();paint();
   const code=block.querySelector('textarea');code.focus();code.setSelectionRange(code.value.length,code.value.length);
   block.scrollIntoView({block:'nearest'});
  }
  function layout(){
   const fields=texts();
   fields.forEach((el,i)=>{
    el.setAttribute('aria-label',i?(el.previousElementSibling.matches('.note-code')?T('代码后的正文 ','Text after code '):T('图片后的正文 ','Text after image '))+i:label());
    if(!i){el.id='idea-body';el.name='body'}
    el.placeholder=fields.length===1?(f.dataset.mode==='review-editor'?T('写下你的评论，或直接粘贴图片…','Write your review or paste an image…'):
     f.dataset.mode==='book-page'?T('写下思路，或直接粘贴图片…','Write your thoughts or paste an image…'):T('记录想法的细节，或直接粘贴图片…','Write or paste an image…')):
     i===fields.length-1?T('继续输入或粘贴图片…','Keep writing or paste an image…'):'';
    fit(el);
   });
   surface.querySelectorAll('.note-code textarea').forEach(fit);
   figures().forEach((el,i)=>el.querySelector('img').alt=picture()+' '+(i+1));
   undoButton.hidden=!undo;
   drawFolder();
  }
  function figure(meta){
   items.set(meta.id,meta);
   const el=document.createElement('figure');el.dataset.image=meta.id;
   const remove=T('移除图片','Remove image'),save=T('下载图片','Download image');
   el.innerHTML=`<img alt=""><span class="photo-message">${T('加载中…','Loading…')}</span>
     <div class="photo-actions">
      <button type="button" title="${save}" aria-label="${save}" data-photo="download">${icon('download')}</button>
      <button type="button" title="${remove}" aria-label="${remove}" data-photo="remove">${icon('trash-2')}</button>
     </div>`;
   const img=el.querySelector('img'),message=el.querySelector('.photo-message');
   const error=()=>{img.hidden=true;message.hidden=false;message.textContent=T('图片不可用，请检查本机副本。','Image unavailable. Check the local copy.')};
   img.addEventListener('load',()=>{
    message.hidden=true;
    // The pasted image can finish loading after the caret has been positioned.
    if(!settings&&blobs.has(meta.id)&&focused===document.activeElement&&el.nextElementSibling===focused)
     focused.scrollIntoView({block:'nearest'});
   });
   img.addEventListener('error',error);
   function show(blob){
    if(closed)return;
    if(!riverPhotoTypes.has(blob?.type))return error();
    if(!urls.has(meta.id))urls.set(meta.id,URL.createObjectURL(blob));
    img.src=urls.get(meta.id);
   }
   if(blobs.has(meta.id))show(blobs.get(meta.id));else getFile(meta.id).then(show,error);
   return el;
  }
  function position(el,at){
   focused=el;el.focus({preventScroll:true});el.setSelectionRange(at,at);
   el.scrollIntoView({block:'nearest'});
  }
  function clearUndo(){
   if(!undo)return;
   const id=undo.el.dataset.image;
   if(urls.has(id))URL.revokeObjectURL(urls.get(id));
   blobs.delete(id);urls.delete(id);items.delete(id);
   undo=null;
  }
  function insert(files,at){
   if(closed||!surface||f.dataset.busy)return;
   const accepted=files.filter(file=>riverPhotoTypes.has(file.type)&&file.size);
   if(accepted.length!==files.length)say(T('部分图片格式不可用，请使用 PNG、JPG、WebP 或 GIF。','Some images are unsupported. Try PNG, JPEG, WebP or GIF.'));
   if(!accepted.length)return;
   clearUndo();
   if(references){
    for(const file of accepted){
     const id='image:'+ids();
     blobs.set(id,file);
     references.before(figure({id,type:file.type,size:file.size,at:0}));
    }
    dirty(f);layout();
    references.focus({preventScroll:true});
    references.scrollIntoView({block:'nearest'});
    return;
   }
   const el=at||focused||texts().at(-1),end=el.selectionEnd;
   const rest=el.value.slice(end);
   el.value=el.value.slice(0,el.selectionStart);
   const fragment=document.createDocumentFragment();
   let last;
   accepted.forEach((file,i)=>{
    const id='image:'+ids();
    blobs.set(id,file);
    last=textBox(i===accepted.length-1?rest:'');
    fragment.append(figure({id,type:file.type,size:file.size}),last);
   });
   el.after(fragment);dirty(f);layout();position(last,0);
  }
  function remove(el){
   clearUndo();
   if(references){
    undo={el,next:el.nextElementSibling};
    el.remove();dirty(f);layout();undoButton.focus({preventScroll:true});return;
   }
   const left=el.previousElementSibling,right=el.nextElementSibling;
   const at=left.value.length;
   undo={el,left,at};
   left.value+=right.value;right.remove();el.remove();
   dirty(f);layout();position(left,at);
  }
  function restore(){
   if(!undo)return;
   if(references){
    surface.insertBefore(undo.el,undo.next);undo=null;
    dirty(f);layout();references.focus({preventScroll:true});return;
   }
   const {el,left,at}=undo,right=textBox(left.value.slice(at));
   left.value=left.value.slice(0,at);left.after(el,right);
   undo=null;dirty(f);layout();position(right,0);
  }
  function read(){
   if(references)return {images:figures().map(el=>items.get(el.dataset.image))};
   const parts=[''],images=[];
   for(const el of surface.children){
    if(el.matches('figure')){images.push(items.get(el.dataset.image));parts.push('')}
    else parts[parts.length-1]+=el.matches('.note-code')?el.serialize():el.value;
   }
   return riverPhotoBody(parts,images);
  }
  function dispose(){
   closed=true;observer?.disconnect();
   urls.forEach(url=>URL.revokeObjectURL(url));urls.clear();blobs.clear();
  }
  async function commit(owner,images,action){
   if(f.dataset.busy)return;
   f.dataset.busy='saving';f.inert=true;f.setAttribute('aria-busy','true');
   try{
    for(const el of surface?figures():[]){
     if(blobs.has(el.dataset.image)){
      try{await el.querySelector('img').decode()}
      catch{throw Error('invalid-image')}
     }
    }
    const result=await store.save({owner,folder,handle,images,before:idea?.images,blobs,commit:action});
    if(result.missing)return {message:T('卡片已保存。'+result.missing+' 张图片仅存在浏览器，请重新授权文件夹后保存。','Card saved. '+result.missing+' images remain browser-only. Reauthorize the folder and save again.')};
    if(!result.saved||!result.cleaned)return {message:T('内容已保存，请检查浏览器存储空间。','Saved. Please check browser storage.')};
    return {message:result.written?T('已保存，'+result.written+' 张图片已写入「'+folder.name+'」','Saved '+result.written+' images to '+folder.name):''};
   }catch(error){
    say(error.message==='invalid-image'?T('图片无法读取，请移除后重新粘贴。','Unreadable image. Remove it and paste again.'):
     T('本机保存失败，请检查浏览器存储空间，或恢复默认图片位置后重试。','Save failed. Check browser storage or reset the image folder and try again.'));
    return null;
   }finally{delete f.dataset.busy;f.inert=false;f.removeAttribute('aria-busy')}
  }
  // Snapshot pending Blobs too, without committing a draft or touching its image folder.
  function snapshot(){return {...read(),pending:new Map(blobs)}}
  f.pictures={read,snapshot,changeOwner,dispose,commit,layout};
  f.addEventListener('click',async e=>{
   const button=e.target.closest('[data-photo]');if(!button||f.dataset.busy)return;
   const el=button.closest('figure,.note-code');
   switch(button.dataset.photo){
    case 'insert':return picker.click();
    case 'code':return addCode();
    case 'copy-code':{
     const code=el.querySelector('textarea');
     try{await navigator.clipboard.writeText(code.value);say(T('代码已复制','Code copied'))}
     catch{code.select();say(T('代码已选中，按 Ctrl+C 或 ⌘C 复制。','Code selected. Press Ctrl+C or ⌘C to copy.'))}
     return;
    }
    case 'remove':return remove(el);
    case 'undo':return restore();
    case 'folder':return choose();
    case 'reset':folder=null;handle=null;dirty(f);return drawFolder();
    case 'download':{
     const meta=items.get(el.dataset.image);
     try{
      const blob=blobs.get(meta.id)||await getFile(meta.id);
      download(blob,meta.filename||'ReLethe-'+meta.id.slice(6)+'.'+riverPhotoTypes.get(blob.type));
     }catch{say(T('未找到图片副本。','Image copy unavailable.'))}
    }
   }
  });
  changeOwner();
  if(!idea)return;
  const images=idea.images||[];
  if(references){
   for(const meta of images)references.before(figure(meta));
  }else{
   riverPhotoParts(idea.body,images).forEach((part,i)=>{
    if(i)surface.append(figure(images[i-1]));
    for(const piece of f.dataset.mode==='review-editor'?[part]:riverNotePieces(part))surface.append(typeof piece==='string'?textBox(piece):codeBox(piece));
   });
  }
  if(surface.querySelector('.note-code'))paint();
  picker.addEventListener('change',()=>{
   const files=Array.from(picker.files);picker.value='';
   if(files.length)insert(files);
  });
  (references?f:surface).addEventListener('paste',e=>{
   if(e.target.closest('.note-code'))return;
   if(references&&!surface.contains(e.target)&&e.clipboardData?.getData('text/plain'))return;
   const files=riverPastedPhotos(e.clipboardData);
   if(files.length){e.preventDefault();insert(files,e.target.closest('textarea'))}
  });
  surface.addEventListener('dragover',e=>{
   if(e.dataTransfer.types.includes('Files')){
    e.preventDefault();if(references)surface.classList.add('over');
   }
  });
  if(references)surface.addEventListener('dragleave',e=>{
   if(!surface.contains(e.relatedTarget))surface.classList.remove('over');
  });
  surface.addEventListener('drop',e=>{
   surface.classList.remove('over');
   if(!e.dataTransfer.types.includes('Files'))return;
   e.preventDefault();if(!e.target.closest('.note-code'))insert(Array.from(e.dataTransfer.files),e.target.closest('textarea'));
  });
  if(references){layout();return}
  surface.addEventListener('keydown',e=>{
   if(e.target.closest('.note-code')||e.isComposing||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
   const t=e.target;if(!t.matches('textarea')||t.selectionStart!==t.selectionEnd)return;
   const before=t.selectionStart===0&&t.previousElementSibling;
   const after=t.selectionEnd===t.value.length&&t.nextElementSibling;
   if(before&&e.key==='ArrowLeft'){
    e.preventDefault();const left=before.previousElementSibling;position(left,left.value.length);
   }else if(after&&e.key==='ArrowRight'){
    e.preventDefault();position(after.nextElementSibling,0);
   }else if(before&&e.key==='Backspace'||after&&e.key==='Delete'){
    e.preventDefault();(e.key==='Backspace'?before:after).querySelector('[data-photo=remove]').focus();
   }
  });
  surface.addEventListener('click',e=>{
   if(e.target===surface)texts().at(-1).focus();
  });
  layout();
  let width=0;
  observer=new ResizeObserver(([entry])=>{
   if(width===entry.contentRect.width)return;
   width=entry.contentRect.width;if(width)surface.querySelectorAll('textarea').forEach(fit);
  });
  observer.observe(surface);
 }
 return {mount,markup,folderUI,referenceMarkup};
}
