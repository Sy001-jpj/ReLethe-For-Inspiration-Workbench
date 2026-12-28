'use strict';

// The envelope extends earlier workbench JSON. Standalone UI Blocks, shares and path
// references are never treated as a full backup or read from the filesystem.
const riverFileDb=generation=>generation?'alethe-files-'+generation:'alethe-files';
const riverArchive=(()=>{
 const assert=ok=>{if(!ok)throw Error('invalid')};
 const text=x=>typeof x==='string',list=Array.isArray;
 const obj=x=>x!==null&&typeof x==='object'&&!list(x);
 const strings=x=>list(x)&&x.every(text);
 const id=x=>text(x)&&/^[\w-]{1,128}$/.test(x)&&!Object.hasOwn(Object.prototype,x);
 const word=x=>text(x)&&/^[a-zA-Z0-9_-]{1,80}$/.test(x);
 const date=x=>text(x)&&/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x));
 const int=Number.isSafeInteger;
 const format='relethe-workbench';
 async function hash(data){
  if(!globalThis.crypto?.subtle)throw Error('hash');
  const bytes=new TextEncoder().encode(JSON.stringify(data));
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
 }
 function portable(data){
  delete data.storageGeneration;
  delete data.backupMeta;
  for(const owner of [data,...data.spaces]){
   delete owner.folderKey;delete owner.imageFolder;delete owner.noteDestination;
  }
  for(const x of [...data.ideas,...(data.pages||[]),...(data.reviews||[]),...(data.resources||[])])for(const m of x.images||[]){
   delete m.savedTo;delete m.filename;
  }
 }
 async function encode(data){
  portable(data);
  const backupMeta={format,version:1,createdAt:Date.now(),sha256:await hash(data)};
  return JSON.stringify({...data,backupMeta});
 }
 function unpackBlob(input,meta,image){
  assert(text(input));
  const split=input.indexOf(',');
  assert(split>0&&split<512);
  const match=/^data:([\w.+/-]*)(?:;charset=[\w-]+)?;base64$/i.exec(input.slice(0,split));
  assert(match);
  const type=match[1].toLowerCase()||'application/octet-stream';
  if(image)assert(riverPhotoTypes.has(type)&&(!meta.type||type===meta.type));
  const encoded=input.slice(split+1);
  assert(encoded.length%4===0);
  const bytes=atob(encoded);
  assert(meta.size===undefined||meta.size===bytes.length);
  const array=new Uint8Array(bytes.length);
  for(let i=0;i<bytes.length;i++)array[i]=bytes.charCodeAt(i);
  return image?new Blob([array],{type}):new File([array],meta.title,{type});
 }
 function validate(data){
  assert(obj(data)&&data.schema===2&&obj(data.blobs)&&obj(data.chats)&&strings(data.finished));
  assert(['zh','en'].includes(data.lang)&&text(data.draft));
  const identities=new Set(),storage=new Map(),blobs=data.blobs;
  const collections=['spaces','ideas','files','stats','notebooks','pages','materialLibraries','savedLibraries','resources','uiBlocks','reviews'];
  for(const [i,key] of collections.entries()){
   if(i>=4&&data[key]===undefined)data[key]=[];
   assert(list(data[key]));
   for(const x of data[key]){
    assert(obj(x)&&text(x.title));
    if(key!=='spaces'){
     assert(id(x.id)&&!identities.has(x.id));identities.add(x.id);
    }
    if(['ideas','files','stats','pages','notebooks'].includes(key))assert(int(x.a)&&x.a>=-1&&x.a<data.spaces.length);
    for(const key of ['body','summary','desc','note','owner','path','outline','tutorial','platform','topic','age'])
     if(x[key]!=null)assert(text(x[key]));
    for(const key of ['created','modified','updatedAt','removedAt','size'])
     if(x[key]!=null)assert(Number.isFinite(x[key])&&Math.abs(x[key])<8640000000000000);
    for(const key of ['glyph','icon','tone','kind'])if(x[key])assert(word(x[key]));
    for(const key of ['noteFolder','libraryId','to'])if(x[key])assert(id(x[key]));
    if(x.tags!==undefined)assert(strings(x.tags));
    if(x.url){
     assert(text(x.url));const u=new URL(x.url);
     assert(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password);
    }
   }
  }
  for(const x of data.ideas){
   assert(text(x.body)&&text(x.summary)&&strings(x.tags)&&strings(x.links)&&x.links.every(id));
   assert(list(x.scores)&&x.scores.length===3&&x.scores.every(n=>Number.isFinite(n)&&n>=0&&n<=10));
   assert(list(x.records)&&x.records.every(r=>obj(r)&&text(r.name)&&text(r.body)));
   if(x.steps)assert(list(x.steps)&&x.steps.length&&x.steps.every(s=>list(s)&&Number.isFinite(s[0])&&text(s[1])&&text(s[2])));
   if(x.plan)assert(obj(x.plan)&&text(x.plan.title)&&Number.isFinite(x.plan.minutes));
  }
  for(const x of data.stats){
   assert(date(x.date)&&['views','likes','comments','saves','shares'].every(k=>Number.isFinite(x[k])));
  }
  for(const x of data.resources){
   assert(strings(x.tags)&&['prompt','skill','design','web','video'].includes(x.kind)&&text(x.body)&&text(x.note));
   if(x.showPalette!==undefined)assert(x.kind==='design'&&typeof x.showPalette==='boolean');
  }
  for(const x of data.reviews){
   assert(riverReviewKinds.includes(x.kind)&&strings(x.tags)&&text(x.body)&&text(x.note)&&text(x.url));
   assert(Number.isFinite(x.created)&&Number.isFinite(x.modified)&&list(x.images));
   let last=0;
   for(const m of x.images){
    assert(obj(m)&&int(m.at)&&m.at>=last&&m.at<=x.body.length);
    last=m.at;
   }
  }
  for(const x of data.savedLibraries){
   assert(strings(x.tags));
   if(x.share)x.share=riverShare(x.share);
   else assert(!!x.url);
  }
  for(const [key,log] of Object.entries(data.chats)){
   assert(/^-?[0-9]+$/.test(key)&&list(log)&&log.every(m=>obj(m)&&['user','assistant'].includes(m.role)&&text(m.content)&&(!m.id||id(m.id))));
  }
  if(data.tagLibrary!==undefined)assert(list(data.tagLibrary)&&data.tagLibrary.every(x=>obj(x)&&text(x.name)&&word(x.color)));
  if(data.readNotifications!==undefined)assert(strings(data.readNotifications));
  if(data.replyPrefs!==undefined)assert(obj(data.replyPrefs));
  if(data.replyNotices!==undefined)assert(list(data.replyNotices)&&data.replyNotices.every(x=>obj(x)&&int(x.a)&&id(x.id)&&Number.isFinite(x.at)));
  if(data.calendar!==undefined){
   const c=data.calendar;
   assert(obj(c)&&list(c.items)&&['day','week','month'].includes(c.view)&&['0','1','6'].includes(c.first)&&['12','24'].includes(c.clock)&&Number.isFinite(c.height)&&c.height>0&&c.height<=512);
   for(const x of c.items){
    assert(obj(x)&&id(x.id)&&!identities.has(x.id)&&text(x.title)&&text(x.body)&&['task','event','note'].includes(x.kind));
    identities.add(x.id);
    assert(!x.day||date(x.day));
    if(x.group)assert(word(x.group));
    if(x.kind==='event')assert(date(x.day)&&word(x.color)&&int(x.start)&&int(x.end)&&x.start>=0&&x.end<=1440&&x.end>x.start);
   }
  }
  for(const x of data.files){
   assert(['example','archive','ref'].includes(x.kind));
   if(x.blob)storage.set(x.id,unpackBlob(blobs[x.id],x,false));
  }
  for(const x of [...data.ideas,...data.pages,...data.reviews,...data.resources]){
   if(x.images===undefined)continue;
   assert(list(x.images));
   for(const m of x.images){
    assert(obj(m)&&text(m.id)&&/^(?:image|photo):[\w-]{1,128}$/.test(m.id)&&!storage.has(m.id)&&int(m.at)&&m.at>=0);
    storage.set(m.id,unpackBlob(blobs[m.id],m,true));
   }
  }
  assert(storage.size===Object.keys(blobs).length);
  if(data.uiBlocks.length||data.uiBlockSources){
   const source=data.uiBlockSources;
   assert(source?.format==='relethe-ui-blocks'&&source.version===1&&list(source.blocks)&&source.blocks.length===data.uiBlocks.length);
   data.uiBlocks=data.uiBlocks.map((meta,i)=>{
    const b=riverBlockFiles.validate(source.blocks[i]);
    assert(meta.title===b.title&&meta.entry===b.entry);
    const key='ui:'+crypto.randomUUID();
    storage.set(key,b.files);
    return {id:meta.id,key,title:b.title,url:b.url,entry:b.entry,names:b.files.map(f=>f.name),size:riverBlockFiles.size(b.files)};
   });
  }
  delete data.uiBlockSources;delete data.blobs;
  portable(data);
  // Never activate a network destination specified by an imported file.
  data.settings={};
  if(data.modelPool!==undefined){assert(obj(data.modelPool));data.modelPool.active='local'}
  return {data,storage};
 }
 async function decode(raw){
  const data=JSON.parse(raw.replace(/^\uFEFF/,''),(key,v)=>{
   assert(!['__proto__','constructor','prototype','toString','valueOf'].includes(key));return v;
  });
  assert(obj(data)&&!Object.hasOwn(data,'storageGeneration'));
  const meta=data.backupMeta;
  if(meta!==undefined){
   assert(meta?.format===format&&meta.version===1&&int(meta.createdAt));
   delete data.backupMeta;
   if(meta.sha256!==await hash(data))throw Error('checksum');
  }
  return {...validate(data),created:meta?.createdAt};
 }
 return {encode,decode};
})();
