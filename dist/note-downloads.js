'use strict';

// The filename is a portable suggestion. Keep the original title inside the note.
function riverNoteFilename(title){
 let stem=title.normalize('NFC').trim().replace(/(?:\.md|\.markdown)$/i,'')
  .replace(/[\\/:*?"<>|\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]+/g,'-')
  .replace(/^[. ]+|[. ]+$/g,'').trim();
 if(!stem)stem='ReLethe';
 if(/^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(stem))stem='_'+stem;
 // Leave room for an extension and a copy number on filesystems with byte limits.
 const encoder=new TextEncoder();
 let safe='',length=0;
 for(const ch of stem){
  length+=encoder.encode(ch).byteLength;
  if(length>180||safe.length+ch.length>112)break;
  safe+=ch;
 }
 return safe.replace(/[. ]+$/g,'')+'.md';
}

// Text already contains the editor's fenced code. Insert images at their UTF-16
// offsets without rewriting indentation, Markdown, or any surrounding prose.
async function riverMarkdownBody({body='',images=[],pending},imageURL,imageLabel){
 const parts=riverPhotoParts(body,images);
 for(const [i,img] of images.entries()){
  const url=await imageURL(img.id,pending?.get(img.id));
  parts[i]+='\n\n!['+imageLabel+' '+(i+1)+']('+url+')\n\n';
 }
 return parts.join('');
}
async function riverWriteNote(handle,blob){
 const stream=await handle.createWritable();
 try{await stream.write(blob);await stream.close()}
 catch(e){try{await stream.abort()}catch{}throw e}
}

// A remembered folder never implies permission to replace an existing note.
async function riverNewNoteFile(folder,filename){
 for(let i=1;;i++){
  const name=i===1?filename:filename.slice(0,-3)+' ('+i+').md';
  try{await folder.getFileHandle(name)}
  catch(e){
   if(e.name==='TypeMismatchError')continue;
   if(e.name!=='NotFoundError')throw e;
   return folder.getFileHandle(name,{create:true});
  }
 }
}

function createRiverNoteDownloads({db,T,esc,icon,paint,ids,persist,fileTx,photoDataURL,download,say,host=window}){
 const pending=new Set(),sessions=new Map();
 const owner=a=>a===-1?db:db.spaces[a];
 const preference=a=>sessions.get(a)??owner(a)?.noteDestination;
 const canChoose=()=>host.isSecureContext&&typeof host.showDirectoryPicker==='function';
 const canSaveAs=()=>host.isSecureContext&&typeof host.showSaveFilePicker==='function';
 const pickerId=a=>'relethe-notes-'+(a===-1?'inbox':a);
 const forget=async key=>{
  if(key?.startsWith('note-dir:'))try{await fileTx('readwrite',s=>s.delete(key))}catch{}
 };
 function location(a){
  const target=preference(a);
  const name=target?.name||(canSaveAs()?T('每次询问','Ask every time'):T('浏览器下载目录','Browser downloads'));
  const choose=target?T('更换文件夹','Change folder'):T('选择文件夹','Choose folder');
  return '<div class="path-line"><span class="path-name">'+icon(target?'folder-open':'download')+
   '<span>'+T('笔记下载位置','Note downloads')+'</span><b dir="auto" title="'+esc(name)+'">'+esc(name)+'</b></span>'+
   '<span class="path-actions">'+(canChoose()?'<button type="button" data-open="book-directory">'+choose+'</button>':'')+
   (target?'<button type="button" data-open="book-reset-dir">'+T('恢复默认','Reset')+'</button>':'')+'</span></div>'+
   (target?'<p class="hint">'+T('仅用于本仓库的 Markdown 下载。同名文件自动编号。','For Markdown downloads in this workspace. Duplicate filenames are numbered.')+'</p>':
    !canChoose()&&!canSaveAs()?'<p class="hint">'+T('此浏览器不支持直接选择目录。可在浏览器下载设置中开启每次询问保存位置。','To choose a location, enable “Ask where to save each file” in your browser settings.')+'</p>':'');
 }
 async function configure(a,form,reset){
  if(pending.has(a)||!owner(a)||(!reset&&!canChoose()))return;
  pending.add(a);
  try{
   const chosen=reset?null:await host.showDirectoryPicker({id:pickerId(a),mode:'readwrite'});
   const workspace=owner(a),previous=workspace.noteDestination;
   if(!chosen){
    delete workspace.noteDestination;
    if(previous&&!persist()){workspace.noteDestination=previous;return say('')}
    sessions.delete(a);
   }else{
    const meta={key:'note-dir:'+ids(),name:chosen.name};
    try{
     await fileTx('readwrite',s=>s.put(chosen,meta.key));
     workspace.noteDestination=meta;
     if(!persist())throw Error('storage');
     sessions.set(a,{...meta,handle:chosen});
    }catch{
     if(previous)workspace.noteDestination=previous;else delete workspace.noteDestination;
     await forget(meta.key);
     sessions.set(a,{name:chosen.name,handle:chosen});
     say(T('此目录仅在本次打开期间可用。','This folder is available only for this session.'));
    }
   }
   if(previous!==workspace.noteDestination)await forget(previous?.key);
   const row=form.querySelector('.note-destination');
   if(row&&form.isConnected){row.innerHTML=location(a);paint()}
  }catch(e){
   if(e.name!=='AbortError')say(T('未能设置下载目录。请在独立窗口打开工作台并允许文件夹访问。','Open ReLethe in its own window and allow folder access.'));
  }finally{pending.delete(a)}
 }
 async function folderFor(a,target){
  const dir=target.handle||await fileTx('readonly',s=>s.get(target.key));
  const options={mode:'readwrite'};
  if(!dir||dir.kind!=='directory')throw Error('folder');
  if(dir.queryPermission&&await dir.queryPermission(options)!=='granted'){
   if(!dir.requestPermission||await dir.requestPermission(options)!=='granted')throw Error('folder');
  }
  sessions.set(a,{...target,handle:dir});
  return dir;
 }
 async function save(a,note,button){
  if(!note||pending.has(a)||!owner(a))return;
  const title=note.title?.trim()||T('未命名笔记','Untitled note');
  if(!note.title?.trim()&&!note.body?.trim()&&!note.images?.length){
   say(T('先写一点内容再下载吧。','Add a title or content before downloading.'));return;
  }
  const filename=riverNoteFilename(title),target=preference(a);
  pending.add(a);
  if(button){button.disabled=true;button.setAttribute('aria-busy','true')}
  let step='destination';
  try{
   let handle,folder;
   // Invoke native pickers in the click handler, before awaiting any image reads.
   if(target)folder=await folderFor(a,target);
   else if(canSaveAs()){
    try{
     handle=await host.showSaveFilePicker({id:pickerId(a),suggestedName:filename,
      types:[{description:'Markdown',accept:{'text/markdown':['.md']}}],excludeAcceptAllOption:true});
    }catch(e){
     // A sandboxed embed may expose the API but disallow opening a picker.
     if(e.name!=='SecurityError'&&e.name!=='NotSupportedError')throw e;
    }
   }
   step='images';
   const body=await riverMarkdownBody(note,photoDataURL,T('图片','Image'));
   const blob=new Blob(['# ',title,'\n\n',body,body.endsWith('\n')?'':'\n'],{type:'text/markdown;charset=utf-8'});
   step='write';
   if(folder)handle=await riverNewNoteFile(folder,filename);
   if(handle){
    await riverWriteNote(handle,blob);
    const path=(folder?folder.name+' / ':'')+handle.name;
    say(T('已保存到 '+path,'Saved to '+path));
   }else{
    download(blob,filename);
    say(T('已交给浏览器下载，请在下载列表查看。','Check your browser downloads for the Markdown file.'));
   }
  }catch(e){
   if(e.name==='AbortError'&&step==='destination')return;
   if(step==='images')say(T('图片读取失败，未导出笔记。请检查正文图片。','Could not read a note image. Check the images and try again.'));
   else if(target)say(T('无法写入下载目录，请在笔记底部重新选择文件夹或恢复默认。','Cannot write to this folder. Choose it again or reset Note downloads in the editor.'));
   else say(T('下载失败，请检查文件权限或选择其他位置。','Could not save the note. Check permissions or choose another location.'));
  }finally{
   pending.delete(a);
   if(button){button.disabled=false;button.removeAttribute('aria-busy')}
  }
 }
 return {location,configure,save};
}
