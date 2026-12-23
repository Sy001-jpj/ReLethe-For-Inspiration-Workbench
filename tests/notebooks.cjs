'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=file=>fs.readFileSync(path.join(__dirname,'../dist',file),'utf8');
const api=vm.createContext({});
vm.runInContext(source('pictures.js')+'\n'+source('notebooks.js'),api);

function setup(db={ideas:[],spaces:[{},{}]}){
 let sequence=0,available=true;
 const ctx={db,ids:()=>String(++sequence),persist:()=>available,
  visible:x=>!x.trash&&(x.a<0||!db.spaces[x.a].removedAt)};
 const store=api.createRiverBookStore(ctx);
 return {ctx,db,store,fail:()=>available=false};
}
const page=(noteFolder='',title='分镜')=>({noteFolder,title,body:'先看前景，再看远山。',images:[]});

test('Older ideas stay outside Notes until linked and notebook names are local to their workspace',()=>{
 const {db,store:s}=setup();
 const legacy={id:'old',a:0,title:'已有想法',body:'正文'};
 db.ideas.push(legacy);
 assert.equal(s.pages(0).length,0);
 const first=s.setFolder(0,'  飞行  '),other=s.setFolder(1,'飞行'),inbox=s.setFolder(-1,'飞行');
 assert.equal(first.title,'飞行');
 assert.equal(s.setFolder(0,' 飞行').error,'duplicate');
 assert.equal(s.setFolder(0,' \t ').error,'invalid');
 assert.equal(s.put(0,null,page(other.id)),false);
 assert.equal(s.put(0,null,page(first.id)),true);
 assert.equal(s.put(-1,null,page(inbox.id)),true);
 assert.equal(s.pages(0,first.id).length,1);
 assert.equal(s.pages(1).length,0);
 assert.equal(s.pages(-1).length,1);
 assert.deepEqual(db.ideas,[legacy]);
 assert.equal(s.setFolder(0,'起飞',first.id).id,first.id);
 assert.equal(s.folders(0)[0].title,'起飞');
 assert.equal(s.folders(1)[0].title,'飞行');
});
test('Linked cards keep their metadata and image offsets. Saving and unlinking never duplicate or delete the idea',()=>{
 const {store:s,db}=setup();
 const card={id:'card',a:0,title:'旧标题',body:'旧正文',tags:['A'],summary:'摘要',records:[{name:'草图'}],links:['ref'],noteFolder:''};
 db.ideas.push(card);
 const {id}=s.setFolder(0,'项目');
 const content=api.riverPhotoBody(['🌿麦田','山谷','海边'],[{id:'one'},{id:'two'}]);
 assert.ok(s.put(0,card,{...page(id,'新标题'),...content}));
 assert.equal(db.pages.length,0);
 assert.equal(s.pages(0,id)[0],db.ideas[0]);
 const updated=db.ideas[0];
 assert.equal(updated.title,'新标题');
 assert.equal(updated.summary,card.summary);
 assert.equal(updated.tags,card.tags);
 assert.equal(updated.records,card.records);
 assert.equal(updated.links,card.links);
 assert.deepEqual(Array.from(api.riverPhotoParts(updated.body,updated.images)),['🌿麦田','山谷','海边']);
 assert.equal(s.put(1,updated,page()),false);
 assert.ok(s.detach(updated));assert.equal(s.pages(0).length,0);
 assert.equal(db.ideas.length,1);assert.equal(db.ideas[0].body,updated.body);
 assert.equal(db.ideas[0].images,updated.images);
});
test('Moving, removing, restoring and reloading pages keep the right folder',()=>{
 const {db,store:s}=setup();
 const {id}=s.setFolder(0,'参考');
 assert.ok(s.put(0,null,page()));
 assert.ok(s.put(0,db.pages[0],page(id,'第二稿')));
 assert.equal(db.pages.length,1);
 assert.equal(s.pages(0,'').length,0);
 db.ideas.push({id:'linked',a:0,noteFolder:id});
 db.spaces[0].removedAt=5;assert.equal(s.pages(0).length,0);
 delete db.spaces[0].removedAt;assert.equal(s.pages(0).length,2);
 db.pages[0].trash=true;
 assert.equal(s.removeFolder(1,id),false);
 assert.ok(s.removeFolder(0,id));assert.equal(s.pages(0,'').length,1);
 db.pages[0].trash=false;
 const copy=setup(JSON.parse(JSON.stringify(db)));
 assert.equal(copy.store.pages(0,'').length,2);
 assert.equal(copy.db.pages[0].title,'第二稿');
 assert.equal(copy.store.folders(0).length,0);
});
test('A failed write rolls back both lists, folder membership, and newly pasted blobs',async()=>{
 const {ctx,db,store:s,fail}=setup(),folder=s.setFolder(0,'笔记本');
 s.put(0,null,page(folder.id));
 db.ideas.push({a:0,id:'linked',noteFolder:folder.id,body:'原文'});
 const start=JSON.stringify(db),files=new Map();fail();
 assert.equal(s.setFolder(0,'新名称',folder.id).error,'storage');
 assert.equal(s.removeFolder(0,folder.id),false);
 assert.equal(s.detach(db.ideas[0]),false);
 const photos=api.createRiverPhotoStore({...ctx,fileTx:async(mode,fn)=>fn({put:(v,k)=>files.set(k,v),delete:k=>files.delete(k)})});
 const images=[{id:'image:1',at:0}];
 await assert.rejects(photos.save({owner:db.spaces[0],blobs:new Map([['image:1',new Blob(['test'])]]),images,
  commit:()=>s.put(0,db.pages[0],{...page(folder.id,'修改'),images})}));
 assert.equal(files.size,0);
 assert.equal(JSON.stringify(db),start);
});
test('Search and rendering escape note and folder names and respect workspace visibility',()=>{
 const {ctx,db,store:s}=setup(),folder=s.setFolder(0,'<草稿>');
 const view=api.createRiverNotebooks({...ctx,T:zh=>zh,esc:x=>String(x).replaceAll('<','&lt;'),spaceName:a=>'库'+a,iso:()=>'',primary:()=>'',B:()=>'',icon:()=>'',mini:()=>''});
 s.put(0,null,page(folder.id,'<绘制>'));
 assert.equal(view.results('远山').count,1);
 assert.equal(view.results('草稿').count,1);
 assert.doesNotMatch(view.html(0),/<草稿>|<绘制>/);
 assert.match(view.html(0),/&lt;绘制>/);
 db.spaces[0].removedAt=2;assert.equal(view.results('远山').count,0);
});
