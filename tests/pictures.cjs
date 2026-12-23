'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const lib=vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../dist/pictures.js'),'utf8'),lib);
const png=new Blob(['png test bytes'],{type:'image/png'});
const img=(id='image:1')=>({id,at:1,type:png.type,size:png.size});
function files(){
 const data=new Map();
 let serial=0;
 const store=lib.createRiverPhotoStore({
  ids:()=>String(++serial),iso:()=>'2026-12-20',persist:()=>true,
  fileTx:async (mode,fn)=>{assert.equal(mode,'readwrite');fn({put:(v,k)=>data.set(k,v),delete:k=>data.delete(k)})},
  getFile:async id=>data.get(id)
 });
 const save=options=>store.save({blobs:new Map(),commit:()=>true,...options});
 return {data,save};
}
function disk(key){
 const entries=new Map(),folder={name:'截图',key:'image-dir:'+key};
 const handle={
  name:folder.name,permission:'granted',
  async queryPermission(m){assert.equal(m.mode,'readwrite');return this.permission},
  async requestPermission(m){assert.equal(m.mode,'readwrite');return this.permission},
  async getFileHandle(name,options){
   if(!options?.create){
    if(entries.has(name))return {};
    throw Object.assign(Error('Not found'),{name:'NotFoundError'});
   }
   assert(!entries.has(name));
   return {async createWritable(){
    let value;
    return {write:async blob=>{value=blob},close:async()=>entries.set(name,value),abort:async()=>{}};
   }};
  }
 };
 return {entries,folder,handle};
}

test('Body text survives inserting adjacent pictures and reopening, including CJK, emoji and line breaks',()=>{
 const parts=['','前文🛶\n','','后文',''];
 const out=lib.riverPhotoBody(parts,[img('1'),img('2'),img('3'),img('4')]);
 assert.equal(out.body,parts.join(''));
 assert.deepEqual(out.images.map(x=>x.at),[0,5,5,7]);
 assert.deepEqual(Array.from(lib.riverPhotoParts(out.body,out.images)),parts);
 assert.deepEqual(Array.from(lib.riverPhotoParts('原来的正文')),['原来的正文']);
 assert.deepEqual(Array.from(lib.riverPhotoParts('图片', [{at:100},{at:-1}])),['图片','','']);
});

test('Clipboard handles files and item-only pastes without duplicating images or intercepting text',()=>{
 const items=[{kind:'file',getAsFile:()=>png},{kind:'string'},{kind:'file',getAsFile:()=>null}];
 assert.deepEqual(Array.from(lib.riverPastedPhotos({items})),[png]);
 assert.deepEqual(Array.from(lib.riverPastedPhotos({items,files:[png,new Blob(['text'],{type:'text/plain'})]})),[png]);
 assert.equal(lib.riverPastedPhotos({items:[{kind:'string'}]}).length,0);
});

test('Each workspace keeps its own folder even when both folders have the same display name',async()=>{
 const {save,data}=files(),a={},b={},first=disk('a'),second=disk('b');
 await save({owner:a,...first});await save({owner:b,...second});
 const images=[img()];
 const r=await save({owner:a,folder:a.imageFolder,images,blobs:new Map([[images[0].id,png]])});
 assert.equal(r.written,1);assert.equal(r.missing,0);
 assert.equal(data.get(images[0].id),png);
 assert.equal(first.entries.get(images[0].filename),png);
 assert.equal(second.entries.size,0);
 const again=await save({owner:a,folder:a.imageFolder,images,before:images});
 assert.equal(again.written,0);assert.equal(first.entries.size,1);
 const moved=await save({owner:b,folder:b.imageFolder,images,before:images});
 assert.equal(moved.written,1);assert.equal(second.entries.size,1);
 assert.equal(images[0].savedTo,b.imageFolder.key);
 await save({owner:b,folder:b.imageFolder,images:[],before:images});
 assert(!data.has(images[0].id));assert.equal(first.entries.size,1);assert.equal(second.entries.size,1);
 await save({owner:b,folder:null});
 assert.equal(b.imageFolder,undefined);
 assert.equal(data.get(a.imageFolder.key),first.handle);
 assert(!data.has(second.folder.key));
});

test('Local browser copies are usable after denied permission, retry and folder change',async()=>{
 const {save,data}=files(),a={},first=disk('one'),second=disk('two'),images=[img()];
 const local=await save({owner:a,images,blobs:new Map([[images[0].id,png]])});
 assert.equal(local.written,0);assert.equal(local.missing,0);
 first.handle.permission='denied';
 const blocked=await save({owner:a,...first,images,before:images});
 assert.equal(blocked.missing,1);
 assert.equal(data.get(images[0].id),png);
 assert.equal(first.entries.size,0);assert.equal(images[0].savedTo,undefined);
 first.handle.permission='granted';
 const retry=await save({owner:a,folder:a.imageFolder,images,before:images});
 assert.equal(retry.written,1);
 await save({owner:a,...second});
 assert.equal(second.entries.size,0);
 assert.equal(data.has(first.folder.key),false);
 await save({owner:a,folder:a.imageFolder,images,before:images});
 assert.equal(first.entries.size,1);assert.equal(second.entries.size,1);
 assert.equal(data.get(images[0].id),png);
});

test('Metadata failure rolls back new images and directory, leaving old data and disk untouched',async()=>{
 const {save,data}=files(),owner={},old=disk('old'),next=disk('next');
 await save({owner,...old});
 await assert.rejects(save({owner,...next,images:[img()],blobs:new Map([['image:1',png]]),commit:()=>false}));
 assert.equal(owner.imageFolder.key,old.folder.key);assert.deepEqual([...data.keys()],[old.folder.key]);
 assert.equal(next.entries.size,0);
 await assert.rejects(save({owner,images:[img()]}),/Missing image/);
 assert.equal(owner.imageFolder.key,old.folder.key);
});

test('Disk writes never use pasted filenames, overwrite an existing file or accept SVG',async()=>{
 const {handle,entries}=disk('x');
 entries.set('ReLethe-duplicate.png','original');
 const names=['duplicate','fresh'];
 const filename=await lib.riverWritePhoto(handle,png,()=>names.shift());
 assert.equal(filename,'ReLethe-fresh.png');assert.equal(entries.get('ReLethe-duplicate.png'),'original');
 await assert.rejects(lib.riverWritePhoto(handle,{type:'image/svg+xml'},()=>''),/Unsupported image/);
 assert.equal(entries.size,2);
});
