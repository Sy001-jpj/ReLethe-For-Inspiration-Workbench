'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'../dist',f),'utf8');
const api=vm.createContext({TextEncoder,Blob});
vm.runInContext(['pictures.js','note-downloads.js','notebooks.js'].map(read).join('\n'),api);
const domError=name=>Object.assign(Error(name),{name});
const note={title:'飞行笔记',body:'🌾 Close to the ground.',images:[]};
function directory(name='Projects'){
 const files=new Map();
 return {name,kind:'directory',files,
  async getFileHandle(key,options={}){
   if(!files.has(key)&&!options.create)throw domError('NotFoundError');
   if(files.get(key)==='directory')throw domError('TypeMismatchError');
   return {name:key,async createWritable(){
    let temp;
    return {write:async blob=>{temp=blob},close:async()=>files.set(key,temp)};
   }};
  }
 };
}
function setup({db={spaces:[{},{}],ideas:[],pages:[]},disk=new Map(),host={},extra={}}={}){
 const messages=[],downloads=[];
 let id=0;
 const ctx={db,host:{isSecureContext:true,...host},T:(zh,en)=>en,esc:s=>s.replaceAll('<','&lt;'),icon:()=>'',paint:()=>{},
  ids:()=>String(++id),persist:()=>true,fileTx:async(mode,fn)=>fn({get:k=>disk.get(k),put:(v,k)=>disk.set(k,v),delete:k=>disk.delete(k)}),
  photoDataURL:async(id,file)=>'data:image/png;base64,'+Buffer.from(file?await file.text():id).toString('base64'),
  download:(data,name)=>downloads.push({data,name}),say:msg=>messages.push(msg),...extra};
 const service=api.createRiverNoteDownloads(ctx);
 const row={},form={isConnected:true,querySelector:()=>row};
 return {db,ctx,service,messages,downloads,disk,form,row};
}
test('Portable .md suggestions preserve Unicode, prevent path traversal and use one extension',()=>{
 const name=api.riverNoteFilename;
 assert.equal(name('  飞行测试 🪁.MD '),'飞行测试 🪁.md');
 assert.equal(name('note.markdown'),'note.md');
 assert.equal(name('CON'),'_CON.md');
 assert.equal(name('..'),'ReLethe.md');
 assert.doesNotMatch(name('../chapter:2\\test<>?*|'),/[\/\\<>:?"*|]/);
 const long=name('🪁'.repeat(230));
 assert.ok(Buffer.byteLength(long)<200);assert.ok(!long.includes('\ufffd'));
});
test('Save As is invoked on click, with a per-workspace id and no side effects on a linked note',async()=>{
 let options;
 const folder=directory(),data={...note,summary:'private summary',tags:['x'],links:['ref']};
 const start=JSON.stringify(data);
 const {service,downloads}=setup({host:{showSaveFilePicker:o=>{
  options=o;return folder.getFileHandle('Custom.md',{create:true});
 }}});
 const job=service.save(0,data);
 assert.equal(options.suggestedName,'飞行笔记.md');
 assert.equal(options.types[0].accept['text/markdown'][0],'.md');
 assert.equal(options.id,'relethe-notes-0');
 await job;
 assert.equal(downloads.length,0);
 assert.equal(await folder.files.get('Custom.md').text(),'# 飞行笔记\n\n🌾 Close to the ground.\n');
 assert.equal(JSON.stringify(data),start);
});
test('Draft exports keep code fences and a mix of saved and pending images in order',async()=>{
 const {service,downloads}=setup();
 const snippet=api.riverCodeFence('tsx','  return <b>示例</b>;\n');
 const data=api.riverPhotoBody(['🌾',snippet,'end'],[{id:'one'},{id:'two'}]);
 await service.save(-1,{...data,title:'',pending:new Map([['two',new Blob(['new'])]])});
 assert.equal(downloads.length,1);const {name,data:file}=downloads[0];
 assert.equal(name,'Untitled note.md');assert.equal(file.type,'text/markdown;charset=utf-8');
 assert.equal(await file.text(),'# Untitled note\n\n🌾\n\n![Image 1](data:image/png;base64,b25l)\n\n'+snippet+'\n\n![Image 2](data:image/png;base64,bmV3)\n\nend\n');
});
test('A remembered folder survives reload, is scoped to one workspace and can be reset independently of image storage',async()=>{
 const dir=directory('Drafts'),host={showDirectoryPicker:async o=>{assert.equal(o.mode,'readwrite');return dir}};
 const a=setup({host});a.db.spaces[0].imageFolder={key:'other'};
 await a.service.configure(0,a.form,false);
 assert.match(a.row.innerHTML,/Drafts/);
 const b=setup({db:structuredClone(a.db),disk:a.disk,host});
 await b.service.save(0,note);
 assert.equal(dir.files.size,1);
 await b.service.save(1,note);await b.service.save(-1,note);
 assert.equal(b.downloads.length,2);
 await b.service.configure(0,b.form,true);
 assert.equal(b.db.spaces[0].noteDestination,undefined);assert.equal(b.disk.size,0);
 assert.equal(b.db.spaces[0].imageFolder.key,'other');
 await b.service.save(0,note);assert.equal(b.downloads.length,3);
});
test('Download names skip existing files and directories, leaving every previous version intact',async()=>{
 const dir=directory(),{service,form}=setup({host:{showDirectoryPicker:async()=>dir}});
 dir.files.set('飞行笔记.md','old');dir.files.set('飞行笔记 (2).md','directory');
 await service.configure(-1,form,false);
 await service.save(-1,note);await service.save(-1,note);
 assert.equal(dir.files.get('飞行笔记.md'),'old');assert.equal(dir.files.get('飞行笔记 (2).md'),'directory');
 assert.equal(await dir.files.get('飞行笔记 (3).md').text(),await dir.files.get('飞行笔记 (4).md').text());
});
test('Cancelled pickers do not fall back to Downloads, persist a path or show a success message',async()=>{
 const cancel=async()=>{throw domError('AbortError')};
 const {service,form,messages,db,downloads}=setup({host:{showSaveFilePicker:cancel,showDirectoryPicker:cancel}});
 await service.configure(1,form,false);await service.save(1,note);
 assert.equal(messages.length,0);assert.equal(downloads.length,0);assert.equal(db.spaces[1].noteDestination,undefined);
});
test('Denied folder permission and missing image copies do not produce misleading or partial downloads',async()=>{
 const dir=directory();dir.queryPermission=async()=>'prompt';dir.requestPermission=async()=>'denied';
 const {service,form,messages,downloads}=setup({host:{showDirectoryPicker:async()=>dir},extra:{photoDataURL:async()=>{throw Error('missing')}}});
 await service.configure(0,form,false);await service.save(0,note);
 assert.match(messages.at(-1),/Cannot write/);
 dir.requestPermission=async()=>'granted';
 await service.save(0,{...note,images:[{id:'lost',at:0}]});
 assert.match(messages.at(-1),/image/);assert.equal(dir.files.size,0);assert.equal(downloads.length,0);
});
test('An embedded or unsupported browser can still download the note exactly once',async()=>{
 const {service,downloads}=setup({host:{showSaveFilePicker:async()=>{throw domError('SecurityError')}}});
 await Promise.all([service.save(0,note),service.save(0,note)]);
 assert.equal(downloads.length,1);assert.equal(downloads[0].name,'飞行笔记.md');
 await service.save(0,{title:'',body:'  '});assert.equal(downloads.length,1);
});
test('Write errors abort the unfinished stream and restore the download button',async()=>{
 let aborted=false;
 const button={disabled:false,setAttribute(){},removeAttribute(){}};
 const {service,downloads,messages}=setup({host:{showSaveFilePicker:async()=>({createWritable:async()=>({
  write:async()=>{throw Error('disk')},abort:async()=>{aborted=true}
 })})}});
 await service.save(0,note,button);
 assert.ok(aborted);assert.equal(button.disabled,false);assert.equal(downloads.length,0);
 assert.match(messages.at(-1),/Could not save/);
});
test('Both linked and standalone cards expose individual downloads and the editor snapshots its current form',async()=>{
 const {ctx,db,downloads,service}=setup();
 db.ideas.push({...note,id:'linked',noteFolder:'',a:0});
 db.pages.push({...note,id:'standalone',kind:'page',noteFolder:'',a:0});
 const books=api.createRiverNotebooks({...ctx,visible:()=>true,area:()=>0,iso:()=>'',B:()=>'',mini:action=>action,primary:()=>'',noteDownloads:service});
 const page=books.html(0);
 for(const id of ['linked','standalone']){
  assert.ok(page.includes('book-download:'+id));await books.action('book-download',id);
 }
 assert.equal(downloads.length,2);
 assert.match(read('notebooks.js'),/B\('book-download',downloadLabel\(\),'download'\)/);
 assert.match(read('notebooks.js'),/edit\.form\.pictures\.snapshot\(\)/);
 assert.match(read('pictures.js'),/pending:new Map\(blobs\)/);
});
