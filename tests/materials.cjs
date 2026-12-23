'use strict';
// Offline units. Never read a local document, open a chooser, or connect to a server.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ctx=vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../dist/materials.js'),'utf8'),ctx);
const fixture=(title,folder='')=>({name:title,webkitRelativePath:folder?folder+'/'+title:'',size:80,lastModified:1});
function mock({save=true,fileStore=true}={}){
 const db={files:[{id:'existing',a:0,title:'Old note',kind:'ref'}],materialLibraries:[{id:'kb',title:'Images'}],
           ideas:[{id:'idea',links:['existing']}]};
 const store=new Map(),notices=[],controls=[{disabled:false}];
 let n=0;
 const materials=ctx.createRiverMaterials({
  db,ids:()=>String(++n),glyph:()=>'file',many:(q)=>q.startsWith('button,')?controls:[],
  T:s=>s,spaceName:a=>'workspace'+a,esc:s=>s,size:String,B:()=>'',help:s=>s,
  val:(form,key)=>form[key]||'',$:key=>key==='#kb-local-list'?{}:null,
  dialog:{contains:()=>true},close(){},render(){},say:m=>notices.push(m),persist:()=>save,
  async fileTx(mode,fn){
   if(!fileStore)throw Error('no space');
   fn({put:(item,id)=>store.set(id,item),delete:id=>store.delete(id)});
  }
 });
 const form={dataset:{mode:'kb-local'},workspace:2,libraryId:'kb'};
 return {db,form,store,notices,controls,materials};
}
test('folder filtering, hidden paths, duplicates and unchecked documents',async()=>{
 const {materials,form,store,db}=mock();
 const a=fixture('a.pdf','Docs'), b=fixture('b.bib','Docs');
 materials.filesPicked({form,files:[a,b,a,fixture('~$draft.docx'),fixture('img.png'),fixture('a.md','.cache')],dataset:{picker:'kb-folder'}});
 assert.equal(form.pending.length,2);assert.ok(form.pending.every(it=>!it.selected));
 await materials.submitForm(form);assert.equal(store.size,0);
 form.pending[1].selected=true;
 await materials.submitForm(form);
 assert.equal(store.size,1);assert.equal(store.get(db.files[0].id),b);
});
test('one copy per chosen document, scoped to both the selected workspace and library',async()=>{
 for(const workspace of [0,1,2,12]){
  const {db,materials,form,store,controls,notices}=mock();
  form.workspace=workspace;
  const docs=[fixture('Study 1.md'),fixture('Study 2.docx')];
  materials.filesPicked({form,files:docs,dataset:{picker:'kb-files'}});
  await materials.submitForm(form);
  assert.equal(db.files.length,3);assert.equal(store.size,2);
  docs.forEach((doc,i)=>{
   const x=db.files[i];
   assert.equal(x.kind,'ref');assert.equal(x.a,workspace);assert.equal(x.blob,true);
   assert.equal(x.title,doc.name);assert.equal(x.libraryId,'kb');assert.equal(store.get(x.id),doc);
  });
  assert.ok(!controls[0].disabled);assert.match(notices[0],/已将 2 份文献/);
 }
});
test('moving and deleting a collection leaves workspace, original copy and links intact',async()=>{
 const {db,materials,form,store}=mock();
 materials.filesPicked({form,files:[fixture('A.ris')],dataset:{picker:'kb-files'}});
 await materials.submitForm(form);
 materials.submitForm({dataset:{mode:'kb-move'},preselected:['existing'],libraryId:'kb'});
 assert.ok(db.files.every(x=>x.libraryId==='kb'));
 materials.submitForm({dataset:{mode:'kb-delete',library:'kb'}});
 assert.equal(db.materialLibraries.length,0);assert.ok(db.files.every(x=>!x.libraryId));
 assert.equal(db.files[0].a,2);assert.equal(db.files[1].a,0);assert.equal(store.size,1);
 assert.equal(store.get(db.files[0].id).name,'A.ris');
 assert.deepEqual(db.ideas[0].links,['existing']);
});
test('failed metadata or file write never reports success and rolls back partial import',async()=>{
 for(const settings of [{save:false},{fileStore:false}]){
  const {db,materials,form,store,notices,controls}=mock(settings);
  materials.filesPicked({form,files:[fixture('a.txt'),fixture('b.txt')],dataset:{picker:'kb-files'}});
  await materials.submitForm(form);
  assert.equal(db.files.length,1);assert.equal(db.files[0].id,'existing');assert.equal(store.size,0);
  assert.ok(!form.dataset.busy&&!controls[0].disabled);assert.match(notices[0],/文件保存失败/);
 }
});

