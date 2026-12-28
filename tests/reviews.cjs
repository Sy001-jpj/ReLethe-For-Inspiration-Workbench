'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');
const source=['resources.js','reviews.js','pictures.js'].map(read).join('\n');
const api=vm.runInNewContext(source+';({createReviewStore,riverReviewKinds,createRiverPictures,createRiverPhotoStore,riverPhotoParts})',{URL});
const row=(extra={})=>({kind:'film',title:'A film',body:'A quiet ending',tags:[],url:'',note:'',images:[],...extra});
function setup(db={}){
 const state={canSave:true};
 let n=0;
 const fold=s=>s.normalize('NFKC').toLowerCase().trim();
 const persist=()=>state.canSave;
 const ctx={db,fold,persist,saveWithTags:persist,ids:()=>'review-'+(++n),tagKey:t=>fold(t.replace(/^#/,'')),urlOf:s=>{
  try{const u=new URL(s);return !u.username&&!u.password&&/^https?:$/.test(u.protocol)&&u.href}catch{return ''}
 }};
 const store=api.createReviewStore(ctx);
 const add=data=>{
  const result=store.prepare(row(data));
  assert.equal(result.commit(),true);
  return result.item;
 };
 return {db,store,add,state};
}

test('Reviews directly follow Favorites and present exactly six categories',()=>{
 assert.match(read('index.html'),/data-open="saved".*<\/button>\s*<button [^>]*data-open="reviews"/);
 const app=read('app.js');
 assert.match(app,/item\(\['saved'.*\+\s*item\(\['reviews','book-heart',T\('书影音评论库'/);
 assert.deepEqual([...api.riverReviewKinds],['film','book','music','podcast','game','stage']);
 const src=read('reviews.js');
 for(const text of ['影视','图书','音乐','播客','游戏','舞台剧等',
  '无论你是在欣赏电影、书籍还是音乐，无论你的想法、鉴赏与评析是否已发表于豆瓣等地方，随时可以写入灵感仓库。'])assert(src.includes(text));
 assert(src.indexOf('class="review-intro"')<src.indexOf('class="res-kinds"'));
});

test('Opening an older workbench does not duplicate favorites or seed reviews',()=>{
 const existing={resources:[{id:'a',title:'b'}],ideas:[{star:true}],pages:[],draft:'do not lose'};
 const original=structuredClone(existing);
 const {db,add}=setup(existing);
 assert.equal(db.reviews.length,0);
 for(const kind of api.riverReviewKinds)add({kind,title:kind});
 const {reviews,...other}=db;
 assert.deepEqual(original,other);
 assert.equal(reviews.length,6);
 assert.equal(setup(JSON.parse(JSON.stringify(db))).store.filter({kind:'stage'}).length,1);
});

test('Review text, notes and source URL stay separate across editing and reclassification',()=>{
 const {db,add,store}=setup();
 const body=' 📚 before\nafter  \n',images=[{id:'image:x',at:3}];
 const first=add({title:'',body,images,tags:['阅读','阅读','Tag','tag'],url:'example.org/reviews?a=1&b=3',note:'  p.120  '});
 assert.equal(first.title,'📚 before');
 assert.equal(first.note,'p.120');
 assert.equal(first.url,'https://example.org/reviews?a=1&b=3');
 assert.equal(first.body,body);assert.deepEqual([...first.tags],['阅读','Tag']);
 assert.deepEqual([...api.riverPhotoParts(body,images)],[' 📚',' before\nafter  \n']);
 const result=store.prepare({...first,kind:'book'},first.id);
 assert.equal(result.commit(),true);assert.equal(db.reviews.length,1);
 assert.equal(db.reviews[0].id,first.id);assert.equal(db.reviews[0].created,first.created);
 assert.equal(db.reviews[0].kind,'book');assert.equal(db.reviews[0].images,images);
});

test('The library and global search intersect category, tag and multiple terms including notes and URL',()=>{
 const {add,store}=setup();
 const hit=add({kind:'podcast',title:'清晨',tags:['声音'],note:'15:34 雨声',url:'https://example.org/listen'});
 add({kind:'music',title:'雨声',tags:['声音']});
 add({kind:'stage',title:'舞台'});
 assert.equal(store.filter({q:'播客 15:34 ＬＩＳＴＥＮ #声音',labels:{podcast:'播客'}})[0],hit);
 assert.equal(store.filter({q:'雨声'}).length,2);
 assert.equal(store.filter({kind:'podcast',tag:'声音',q:'雨声'}).length,1);
 assert.equal(store.filter({kind:'music',tag:'对白'}).length,0);
 assert.equal(store.filter({tag:null}).length,1);
});

test('Empty or unsafe submissions never mutate the library, image-only drafts can be saved',()=>{
 const {store,db}=setup();
 assert.equal(store.prepare(row({title:' ',body:'\n'})).error,'empty');
 for(const url of ['javascript:alert(0)','file:///tmp/image','https://user:pass@example.org','broken link'])
  assert.equal(store.prepare(row({url})).error,'url');
 assert.equal(store.prepare(row({kind:'prompt'})).error,'kind');
 assert.equal(store.prepare(row(),'missing').error,'missing');
 assert.equal(db.reviews.length,0);
 const picture=store.prepare(row({title:'',body:'',images:[{id:'image:1',at:0}]}),'','影视');
 assert.equal(picture.item.title,'影视');assert.equal(picture.commit(),true);
});

test('Failed writes roll back both the review and pending images. Removing one review leaves other entries intact',async()=>{
 const {store,state,add,db}=setup();
 const other=add({title:'keep'});
 const old=add({title:'original',images:[{id:'image:old',at:0}]});
 const items=new Map([['image:old','old bytes']]);
 const photos=api.createRiverPhotoStore({fileTx:async(_,fn)=>fn({put:(blob,key)=>items.set(key,blob),delete:key=>items.delete(key)})});
 const candidate=store.prepare({...old,title:'edited',images:[{id:'image:new',at:2}]},old.id);
 const update=()=>photos.save({owner:{},before:old.images,images:candidate.item.images,
  blobs:new Map([['image:new','new bytes']]),commit:candidate.commit});
 state.canSave=false;
 await assert.rejects(update(),/storage/);
 assert.equal(store.get(old.id),old);assert.deepEqual([...items.keys()],['image:old']);
 assert.equal(store.remove(old.id),false);assert.equal(db.reviews.length,2);
 state.canSave=true;await update();
 assert.deepEqual([...items.keys()],['image:new']);assert.equal(store.get(old.id).title,'edited');
 assert.equal(store.remove(old.id),true);assert.equal(db.reviews.length,1);
 assert.equal(store.get(other.id),other);
});

test('Review editor retains image tools without exposing workspace folder or code controls',()=>{
 const editor=api.createRiverPictures({T:zh=>zh,icon:()=>''});
 const html=editor.markup(false,{review:true});
 assert.match(html,/data-photo="insert"/);assert.match(html,/data-photo-files/);
 assert.doesNotMatch(html,/data-photo="code"|picture-path|book-write/);
 assert.match(editor.markup(true),/book-write.*\n.*data-photo="insert".*\n.*data-photo="code"/);
});
