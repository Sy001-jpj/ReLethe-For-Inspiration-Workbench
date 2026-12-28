'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const {webcrypto:crypto}=require('node:crypto');
const {File,Blob}=require('node:buffer');
const sources=['pictures.js','ui-files.js','saved.js','reviews.js','backup-format.js','backup-store.js']
 .map(file=>fs.readFileSync(path.join(__dirname,'../dist',file),'utf8')).join('\n;\n');
const make=(extra={})=>vm.runInNewContext(sources+'\n;({archive:riverArchive,restore:riverRestore,db:riverFileDb,history:riverBrowserHistory})',
 {crypto,File,Blob,atob,URL,Uint8Array,TextEncoder,TextDecoder,...extra});
const {archive}=make();
const page=()=>({
 schema:2,lang:'zh',time:'25',draft:'草稿',settings:{},finished:['i~Next'],
 spaces:[{title:'工作台',desc:'说明',icon:'layers',folderKey:'folder:private',noteDestination:{key:'notes:one'}}],
 ideas:[{id:'i',title:'创作',a:0,summary:'简介',body:'正文',scores:[1,2,3],links:['f'],records:[{name:'步骤',body:'开始'}],
  tags:['工具'],star:true,images:[{id:'image:a',type:'image/png',at:1,savedTo:'local',filename:'test.png'}]}],
 tagLibrary:[{name:'工具',color:'mint'}],
 files:[{id:'f',title:'note.txt',kind:'archive',a:0,blob:true,size:3,libraryId:'lib'},
  {id:'external',title:'PDF',a:0,kind:'ref',path:'D:\\linked.pdf'}],
 blobs:{'image:a':'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',f:'data:text/plain;base64,YWJj'},
 materialLibraries:[{id:'lib',title:'资料',tone:'blue'}],notebooks:[{a:0,id:'n',title:'计划'}],
 pages:[{id:'p',kind:'page',title:'备注',body:'笔记',a:0,noteFolder:'n',images:[]}],
 savedLibraries:[{id:'s',title:'外部',tags:[],url:'https://example.org/'}],
 resources:[{id:'r',title:'prompt',tags:['工具'],body:'多行\n文本',note:'注释',kind:'prompt'}],
 uiBlocks:[{id:'u',key:'ui:old',title:'demo',entry:'index.html'}],
 uiBlockSources:{format:'relethe-ui-blocks',version:1,blocks:[{title:'demo',entry:'index.html',files:[{name:'index.html',text:'<p>Hello</p>'}]}]},
 calendar:{items:[{id:'evt',kind:'event',title:'创作',day:'2026-12-27',body:'',start:5,end:65,color:'sky'}],view:'week',clock:'24',first:'1',height:64},
 stats:[{id:'m',a:0,date:'2026-12-27',platform:'test',title:'作品',views:10,likes:1,comments:2,saves:2,shares:0}],
 chats:{0:[{role:'user',content:'问题'},{role:'assistant',id:'reply',content:'答案'}]},
 modelPool:{active:'custom',profiles:{},enabled:['custom']},replyNotices:[{id:'reply',a:0,at:50}]
});
test('legacy workbench import preserves relationships and restores actual file copies and component sources',async()=>{
 const old=page(),{data,storage}=await archive.decode('\uFEFF'+JSON.stringify(old));
 assert.equal(data.reviews.length,0);
 for(const key of ['calendar','resources','savedLibraries','chats','tagLibrary','stats','pages','notebooks','files','materialLibraries'])
  assert.equal(JSON.stringify(data[key]),JSON.stringify(old[key]));
 assert.equal(data.ideas[0].links[0],data.files[0].id);
 assert.equal(storage.size,3);
 assert.equal(await storage.get('f').text(),'abc');
 assert.equal(storage.get('image:a').type,'image/png');
 assert.notEqual(data.uiBlocks[0].key,'ui:old');
 assert.equal(storage.get(data.uiBlocks[0].key)[0].text,'<p>Hello</p>');
 assert.equal(data.modelPool.active,'local');
 assert(!data.spaces[0].folderKey&&!data.spaces[0].noteDestination&&!data.ideas[0].images[0].savedTo);
 assert(!data.blobs&&!data.uiBlockSources);
});
test('portable backup omits local handles and database name, detects a modified file',async()=>{
 const work=page();work.storageGeneration='old';
 const json=await archive.encode(work);
 assert(!/folder:private|notes:one|storageGeneration|savedTo|test.png/.test(json));
 assert((await archive.decode(json)).created>0);
 await assert.rejects(archive.decode(json.replace('创作','变更')),/checksum/);
 await assert.rejects(archive.decode(json.replace('YWJj','Zm9v')),/checksum/);
});
test('rejects unsupported, partial, malformed or unsafe backups before restoring',async()=>{
 for(const mutate of [
  d=>d.schema=3,d=>delete d.spaces,d=>delete d.blobs.f,d=>d.blobs.f='data:text/plain;base64,AA==',
  d=>d.blobs['image:a']='data:text/html;base64,QQ==',d=>delete d.uiBlockSources,
  d=>d.uiBlockSources.blocks[0].files[0].name='../demo.html',d=>d.uiBlocks[0].id='f',
  d=>d.ideas[0].id='a" hidden',d=>d.ideas[0].scores=['abc',0,1],d=>d.spaces[0].icon='x"><img>',
  d=>d.ideas[0].images=null,d=>d.chats[0][0].role='x" hidden',d=>d.calendar.items[0].color='"',
  d=>d.savedLibraries[0].url='javascript:void(0)',d=>d.storageGeneration='../',
  d=>d.resources[0].kind='other',d=>d.uiBlockSources.blocks=[]
 ]){
  const raw=page();mutate(raw);
  await assert.rejects(archive.decode(JSON.stringify(raw)),String(mutate));
 }
 for(const raw of ['null','{','{"__proto__":{}}','{"kind":"relethe-shared-library"}',JSON.stringify(page().uiBlockSources)])
  await assert.rejects(archive.decode(raw));
});
test('restore atomically switches metadata after the entire file transaction and cleans failed staging attempts',async()=>{
 for(const failure of ['open','write','commit','changed','quota','none']){
  let current='old',writes=0,deleted=[],staged,finished=false;
  const indexedDB={
   open(name){
    const req={};staged=name;
    queueMicrotask(()=>{
     if(failure==='open')return req.onerror();
     req.result={close(){},transaction(){
      const tx={objectStore:()=>({put(){if(failure==='write')throw Error();writes++}}),abort(){tx.onabort()}};
      queueMicrotask(()=>{
       if(failure==='changed')current='new edit';
       if(failure==='commit')return tx.onabort();
       finished=true;tx.oncomplete();
      });
      return tx;
     }};
     req.onsuccess();
    });
    return req;
   },
   deleteDatabase(name){deleted.push(name)}
  };
  const localStorage={getItem:()=>current,setItem:(key,value)=>{
   assert(finished&&writes===3);if(failure==='quota')throw Error('quota');current=value;
  }};
  const api=make({localStorage,indexedDB});
  const restoring=api.restore('desk',await archive.decode(JSON.stringify(page())),'old',()=>true);
  if(failure==='none'){
   await restoring;
   assert.equal(staged,api.db(JSON.parse(current).storageGeneration));
   assert.equal(deleted.length,0);
  }else{
   await assert.rejects(restoring);
   assert.equal(current,failure==='changed'?'new edit':'old');
   assert.deepEqual(deleted,[staged]);assert.notEqual(staged,api.db());
  }
 }
});

function withReview(){
 const d=page();
 d.reviews=[{id:'review1',title:'长镜头',kind:'film',body:'开始🎬结尾',tags:['电影','镜头'],note:'第 3 分钟',
  url:'https://example.org/a',created:100,modified:200,images:[
   {id:'image:first',type:'image/png',at:4},{id:'image:second',type:'image/png',at:4}
  ]}];
 for(const m of d.reviews[0].images)d.blobs[m.id]=d.blobs['image:a'];
 return d;
}

test('Backup round trip keeps inline review images in sequence alongside notes and favorites',async()=>{
 const source=withReview();
 const {data,storage}=await archive.decode(await archive.encode(structuredClone(source)));
 assert.equal(JSON.stringify(data.reviews),JSON.stringify(source.reviews));
 assert.equal(data.resources[0].kind,'prompt');
 assert.equal(storage.size,5);
 for(const m of data.reviews[0].images){
  assert.equal(storage.get(m.id).type,'image/png');
  assert.equal(storage.get(m.id).size,storage.get('image:a').size);
 }
});

test('Review restore rejects invalid image positions, missing bytes, reused keys, unsafe links and unknown categories',async()=>{
 for(const change of [
  r=>{r.images[0].at=7},r=>{r.images[1].at=1},r=>{r.images[1].at=-1},
  r=>{r.images[0].id='image:a'},r=>{r.images[0].id='image:missing'},r=>{r.kind='foreign'},
  r=>{r.url='javascript:alert(1)'},r=>{r.tags=[2]},r=>{r.title=null},r=>{delete r.images}
 ]){
  const src=withReview();
  change(src.reviews[0]);
  await assert.rejects(archive.decode(JSON.stringify(src)));
 }
});

test('Reference images in favorites survive a full backup alongside inline pictures and attachments',async()=>{
 const source=withReview(),resource=source.resources[0];
 resource.images=['image:one','image:two'].map(id=>({id,type:'image/png',at:0}));
 for(const m of resource.images)source.blobs[m.id]=source.blobs['image:a'];
 const restored=await archive.decode(await archive.encode(structuredClone(source)));
 assert.equal(JSON.stringify(restored.data.resources),JSON.stringify(source.resources));
 for(const m of resource.images){
  assert.equal(restored.storage.get(m.id).size,restored.storage.get('image:a').size);
  assert.equal(restored.storage.get(m.id).type,'image/png');
 }
 for(const mutate of [
  s=>{delete s.blobs['image:one']},s=>{s.resources[0].images[0].id='image:a'},
  s=>{s.resources[0].images[0].type='image/gif'},s=>{s.resources[0].images[1].at=-1},
  s=>{s.blobs['image:one']='data:text/html;base64,YWJj'},s=>{s.resources[0].images=null}
 ]){
  const altered=structuredClone(source);mutate(altered);
  await assert.rejects(archive.decode(JSON.stringify(altered)));
 }
});
