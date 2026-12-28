'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'..','dist','resources.js'),'utf8');
const createStore=vm.runInNewContext(code+';createResourceStore',{URL});
const entry=(kind,data={})=>({kind,title:'',body:'',url:'',note:'',tags:[],...data});
function init(db={}){
 let n=0;
 const fold=t=>t.normalize('NFKC').toLowerCase().trim();
 const state={canSave:true};
 function urlOf(text){
  try{const u=new URL(text);return !u.username&&!u.password&&/^https?:$/.test(u.protocol)&&u.href}
  catch{return ''}
 }
 const persist=()=>state.canSave;
 const store=createStore({db,ids:()=>String(++n),urlOf,fold,tagKey:t=>fold(t).replace(/^#/,''),
  persist,saveWithTags:persist});
 return {db,store,state};
}
test('An old workspace opens without adding sample entries or changing existing data',()=>{
 const {db,store}=init({ideas:[{id:'x'}],draft:'preserve'});
 assert.equal(db.resources.length,0);
 assert.deepEqual([...store.kinds],['prompt','skill','design','web','video']);
 assert.deepEqual(db.ideas,[{id:'x'}]);assert.equal(db.draft,'preserve');
});
test('Five categories keep the raw content, source links, tags and annotations separately after a reload',()=>{
 const {db,store}=init();
 const body='\n  {{ context }}\n    <b>  text</b>   \n';
 const url='https://example.org/play?t=111&v=abc#details';
 for(const kind of store.kinds){
  const {item}=store.write(entry(kind,{body,url,note:'  check the spacing  ',tags:['UX','ux','Design']}));
  assert.equal(item.body,body);assert.equal(item.url,url);assert.equal(item.note,'check the spacing');
  assert.deepEqual([...item.tags],['UX','Design']);assert.equal(item.title,'{{ context }}');
 }
 const restored=init(JSON.parse(JSON.stringify(db))).store;
 assert.equal(restored.filter().length,5);
 for(const kind of store.kinds){
  const records=restored.filter({kind});
  assert.equal(records.length,1);assert.equal(records[0].body,body);
  assert.equal(records[0].url,url);
 }
});
test('Text requirements and address validation apply to each module',()=>{
 const {store}=init();
 assert.equal(store.write(entry('other')).error,'kind');
 assert.equal(store.write(entry('prompt',{url:'https://example.org',body:'  '})).error,'prompt');
 for(const kind of ['skill','design']){
  assert.equal(store.write(entry(kind)).error,'content');
  assert.equal(store.write(entry(kind,{body:'instruction'})).item.body,'instruction');
  assert.equal(store.write(entry(kind,{url:'example.org/help'})).item.url,'https://example.org/help');
 }
 for(const kind of ['web','video']){
  for(const url of ['','  ','javascript:alert(1)','file:///app','https://user@example.com/path','https://','data:text/plain,abc']){
   assert.equal(store.write(entry(kind,{body:'caption',url})).error,'url');
  }
  const x=store.write(entry(kind,{url:'www.example.org:8443/path?q=a&b=c'})).item;
  assert.equal(x.title,'www.example.org');assert.equal(x.url,'https://www.example.org:8443/path?q=a&b=c');
 }
});
test('Combined filters match title, body, indexed tags, URL and notes. Editing retains identity',()=>{
 const {store}=init();
 const {item}=store.write(entry('prompt',{title:'UI',body:'重绘卡片',url:'https://example.org',tags:['Web','配色'],note:'适合夜间主题'}));
 store.write(entry('video',{url:'example.org',tags:['Web']}));
 const matches=store.filter({kind:'prompt',tag:'web',q:'UI #配色 主题 example.org 重绘'});
 assert.equal(matches.length,1);assert.equal(matches[0],item);
 assert.equal(store.filter({kind:'video',q:'主题'}).length,0);
 const changed=store.write(entry('design',{body:'Token'}),item.id).item;
 assert.equal(item.id,changed.id);assert.equal(item.created,changed.created);
 assert.equal(store.filter({kind:'prompt'}).length,0);
 assert.equal(store.get(item.id),changed);
 assert(store.remove(item.id));assert(!store.remove(item.id));
 assert.equal(store.write(entry('design',{body:'duplicate'}),item.id).error,'missing');
});
test('Storage failures roll back additions, edits and deletions',()=>{
 const {db,store,state}=init();
 const {item}=store.write(entry('prompt',{body:'original'}));
 const before=db.resources;state.canSave=false;
 for(const id of ['',item.id]){
  assert.equal(store.write(entry('skill',{body:'update'}),id).error,'storage');
  assert.equal(db.resources,before);assert.equal(store.get(item.id).body,'original');
 }
 assert.equal(store.remove(item.id),false);assert.equal(db.resources,before);
});

function collection(){
 const db={
  resources:[
   {id:'p',kind:'prompt',title:'Helper',body:'  {{topic}}\n',url:'',note:'For editing',tags:['Writing'],modified:5},
   {id:'v',kind:'video',title:'Clip',url:'https://example.org',body:'',note:'02:25',tags:[],modified:2}
  ],
  ideas:[
   {id:'s',title:'Pinned draft',a:0,body:'Use this opening',tags:['writing'],star:true,created:1,starredAt:6},
   {id:'unstarred',title:'Unstarred',a:0,tags:[],star:false},
   {id:'trash',title:'In trash',tags:[],star:true,trash:true},
   {id:'hidden',title:'Removed workspace',tags:[],star:true,removed:true}
  ],
  savedLibraries:[
   {id:'f',title:'Examples',owner:'小林',share:{title:'From the team',desc:'Reference',ideas:[{title:'编辑技巧',summary:'素材',body:'具体例子'}]},tags:['WRITING'],created:4},
   {id:'l',title:'Shared link',url:'https://example.org/lib',tags:[],created:3}
  ]
 };
 const active=()=>db.ideas.filter(x=>!x.trash&&!x.removed);
 const fold=s=>String(s||'').toLowerCase().trim().normalize('NFKC');
 const store=createStore({db,active,spaceName:()=> 'Studio',fold,tagKey:fold,persist:()=>true});
 return {store,db};
}
test('Favorites combines the original three sources without rewriting them or copying starred ideas',()=>{
 const {store,db}=collection();
 const snapshot=JSON.stringify(db);
 assert.deepEqual([...store.types],['prompt','skill','design','web','video','library','star']);
 assert.deepEqual([...store.items()].map(x=>x.id),['s','p','f','l','v']);
 assert.deepEqual([...store.filter({kind:'library'})].map(x=>x.id),['f','l']);
 assert.equal(JSON.stringify(db),snapshot);
 assert.equal(store.get('s'),undefined);
 assert.equal(store.remove('s'),false);
 assert.equal(store.remove('f'),false);
 assert.equal(JSON.stringify(db),snapshot);
});
test('Tag search, untagged entries and keyword filters work across saved links, resources, stars and share files',()=>{
 const {store}=collection();
 assert.equal(store.filter({tag:'writing'}).length,3);
 assert.equal(store.filter({q:'#writing'}).length,3);
 assert.equal(store.filter({tag:null}).length,2);
 assert.equal(store.filter({tag:null,kind:'video'}).length,1);
 assert.equal(store.filter({tag:null,kind:'star'}).length,0);
 assert.equal(store.filter({q:'素材 具体例子 小林 team'})[0].id,'f');
 assert.equal(store.filter({q:'https://example.org'}).length,2);
 assert.equal(store.filter({q:'02:25'})[0].kind,'video');
 assert.equal(store.filter({q:'studio draft'})[0].kind,'star');
 assert.equal(store.filter({q:'分享库',labels:{library:'分享库'}}).length,2);
});
test('Editing, removing, restoring, and un-starring the original idea immediately update the collection',()=>{
 const {store,db}=collection();
 const draft=db.ideas[0];
 draft.title='Edited in workspace';
 assert.equal(store.filter({q:'Edited in workspace'}).length,1);
 draft.trash=true;
 assert.equal(store.filter({kind:'star'}).length,0);
 draft.trash=false;
 assert.equal(store.filter({kind:'star'}).length,1);
 draft.star=false;
 assert.equal(store.filter({kind:'star'}).length,0);
 assert.equal(db.ideas[0].title,'Edited in workspace');
 assert.equal(db.resources.length,2);assert.equal(db.savedLibraries.length,2);
});
test('Category-specific updates leave other saved types intact even when IDs match',()=>{
 const {store,db}=collection();
 db.savedLibraries[0].id=db.ideas[0].id='p';
 assert.equal(store.items().filter(x=>x.id==='p').length,3);
 assert(store.remove('p'));
 assert.equal(store.items().filter(x=>x.id==='p').length,2);
 assert.equal(db.savedLibraries.length,2);
 assert.equal(db.ideas[0].star,true);
});
test('One sidebar favorite entry directly follows UI Blocks and Today opens the same page',()=>{
 const file=name=>fs.readFileSync(path.join(__dirname,'..','dist',name),'utf8');
 const html=file('index.html'),app=file('app.js');
 assert.match(html,/data-open="blocks"[^]*?<\/button>\s*<button [^>]*data-open="saved"/);
 assert.equal((html.match(/data-open="saved"/g)||[]).length,2);
 assert.doesNotMatch(html,/data-open="resources"/);
 assert.doesNotMatch(app,/case 'resources':/);
 assert.match(app,/case 'saved':return favorites\.html\(\)/);
});

test('Reference images stay separate from the raw text across all five favorite categories',()=>{
 const {store,db}=init();
 const text='  Keep this\n    spacing', url='https://example.org/asset?a=1';
 for(const kind of store.kinds){
  const images=[1,2].map(i=>({id:'image:'+kind+i,at:0,type:'image/png',size:31}));
  const draft=store.prepare(entry(kind,{body:text,url,images,tags:['blue'],note:'Test'}));
  assert(!store.get(draft.item.id));
  assert(draft.commit());
  const saved=init(JSON.parse(JSON.stringify(db))).store.get(draft.item.id);
  assert.deepEqual(saved.images,images);
  assert.equal(saved.body,text);assert.equal(saved.url,url);
  assert.equal(saved.note,'Test');assert.equal(saved.tags[0],'blue');
 }
});

test('Image-only designs and skills are valid. Required prompt text and web or video URLs still apply',()=>{
 const {store}=init(),images=[{id:'image:only',at:0,type:'image/png'}];
 for(const kind of ['design','skill']){
  const result=store.prepare(entry(kind,{images}),'','Reference');
  assert.equal(result.item.title,'Reference');
 }
 assert.equal(store.prepare(entry('prompt',{images})).error,'prompt');
 for(const kind of ['web','video'])assert.equal(store.prepare(entry(kind,{images})).error,'url');
});

test('Pending reference images roll back on failed saves, and old images are only pruned after a successful edit',async()=>{
 const {store,state}=init(),disk=new Map(),photos=fs.readFileSync(path.join(__dirname,'..','dist','pictures.js'),'utf8');
 const makePhotos=vm.runInNewContext(photos+';createRiverPhotoStore');
 const files=makePhotos({fileTx:async(_,fn)=>fn({put:(v,id)=>disk.set(id,v),delete:id=>disk.delete(id)})});
 const old={id:'image:old',at:0},fresh={id:'image:new',at:0};
 disk.set(old.id,'previous');
 const {item}=store.write(entry('design',{title:'Palette',images:[old]}));
 const draft=store.prepare(entry('design',{title:'New',images:[fresh]}),item.id);
 const save=()=>files.save({owner:{},images:draft.item.images,before:item.images,blobs:new Map([[fresh.id,'new']]),commit:draft.commit});
 state.canSave=false;
 await assert.rejects(save());
 assert.equal(store.get(item.id),item);
 assert.deepEqual([...disk],[[old.id,'previous']]);
 state.canSave=true;await save();
 assert.equal(store.get(item.id).id,item.id);
 assert.deepEqual([...disk],[[fresh.id,'new']]);
 assert.equal(draft.commit(),false);
});

test('HEX and RGB tokens produce one swatch per distinct color in reading order',()=>{
 const colors=vm.runInNewContext(code+';riverDesignColors');
 assert.deepEqual([...colors('樱粉：#FFC0D4 RGB(255,192,212)\n冰青：#AEFDFF RGB(174,253,255)')],['#FFC0D4','#AEFDFF']);
 assert.deepEqual([...colors('海松：＃326d5c  浅紫：RGB（200，180，227）#C8B4E3')],['#326D5C','#C8B4E3']);
 assert.deepEqual([...colors('#fff #FFFFFF #FFFFFFFF rgb(100% 0% 0%) rgba(0, 12, 255, .5) #f0f8')],['#FFFFFF','#FF0000','#000CFF80','#FF00FF88']);
 assert.deepEqual([...colors('rgb(256,0,0) rgb(-1, 30, 0) #abcde #aaabaag #hello rgb(3, var(--x), 4)')],[]);
});
test('Palette visibility belongs to one Design card, survives edits, and never changes the source text or order',()=>{
 const {db,store,state}=init();
 const body='#FFC0D4 RGB(255,192,212)\n#AEFDFF';
 const a=store.write(entry('design',{body})).item;
 const b=store.write(entry('design',{body:'no values'})).item;
 const p=store.write(entry('prompt',{body})).item;
 assert.equal(store.togglePalette(p.id).error,'kind');
 assert.equal(store.togglePalette(b.id).error,'colors');
 assert.equal(store.togglePalette(a.id).item.showPalette,true);
 assert.deepEqual([...db.resources].map(x=>x.id),[p.id,b.id,a.id]);
 assert.equal(store.get(a.id).body,body);assert.equal(store.get(b.id).showPalette,undefined);
 state.canSave=false;
 assert.equal(store.togglePalette(a.id).error,'storage');
 assert.equal(store.get(a.id).showPalette,true);
 state.canSave=true;
 assert.equal(store.write(entry('design',{body:'#f0f'}),a.id).item.showPalette,true);
 assert.equal(store.togglePalette(a.id).item.showPalette,false);
 store.togglePalette(a.id);
 assert.equal(store.write(entry('skill',{body}),a.id).item.showPalette,undefined);
});
