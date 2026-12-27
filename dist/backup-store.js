'use strict';

// Restores write all binary records to an isolated database before the desk
// switches its single localStorage pointer. A failed write cannot touch live data.
function riverDatabase(name,store){
 return new Promise((ok,no)=>{
  const r=indexedDB.open(name,1);
  r.onupgradeneeded=()=>r.result.createObjectStore(store);
  r.onerror=()=>no(r.error);
  r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();ok(r.result)};
 });
}
async function riverTransaction(name,store,mode,run){
 const db=await riverDatabase(name,store);
 try{
  return await new Promise((ok,no)=>{
   const tx=db.transaction(store,mode);
   let request;
   tx.oncomplete=()=>ok(request?.result);
   tx.onabort=()=>no(tx.error||Error('abort'));
   try{request=run(tx.objectStore(store))}catch(e){tx.abort();no(e)}
  });
 }finally{db.close()}
}
async function riverRestore(key,archive,expected,guard){
 const changed=()=>localStorage.getItem(key)!==expected||!guard();
 if(changed())throw Error('changed');
 const storageGeneration=crypto.randomUUID();
 const target=riverFileDb(storageGeneration);
 try{
  const next=JSON.stringify({...archive.data,storageGeneration});
  await riverTransaction(target,'copies','readwrite',store=>{
   for(const [k,item] of archive.storage)store.put(item,k);
  });
  if(changed())throw Error('changed');
  localStorage.setItem(key,next);
 }catch(error){
  try{indexedDB.deleteDatabase(target)}catch{}
  throw error;
 }
}
function riverBrowserHistory(){
 const tx=(mode,fn)=>riverTransaction('relethe-backups','snapshots',mode,fn);
 const sorted=rows=>rows.sort((a,b)=>b.time-a.time||b.name.localeCompare(a.name));
 async function list(){
  const rows=await tx('readonly',s=>s.getAll());
  return {items:sorted(rows.map(({name,time,file})=>({name,time,size:file.size})))};
 }
 async function write(name,raw){
  const file=new Blob([raw],{type:'application/json'}),time=Date.now();
  const daily=name.startsWith('auto-');
  await tx('readwrite',s=>{
   const r=s.getAll();
   r.onsuccess=()=>{
    const rows=r.result.filter(x=>x.name!==name&&x.name.startsWith('auto-')===daily);
    for(const old of sorted(rows).slice(daily?6:2))s.delete(old.name);
    s.put({name,time,file},name);
   };
  });
 }
 async function read(name){
  const row=await tx('readonly',s=>s.get(name));
  return row.file.text();
 }
 return {list,write,read,desktop:false};
}
function riverBackupStore(){
 const host=window.reletheBackupHost&&window===window.top&&location.origin==='https://relethe.example'&&location.pathname==='/index.html'&&window.chrome?.webview;
 if(!host)return riverBrowserHistory();
 const pending=new Map();
 host.addEventListener('message',event=>{
  const m=event.data,call=m?.type==='vault'&&pending.get(m.id);
  if(!call)return;
  clearTimeout(call.timer);pending.delete(m.id);
  if(m.ok)call.ok(m);else call.no(Object.assign(Error('disk'),{detail:m.message,root:m.root}));
 });
 const send=(name,status='',detail='')=>new Promise((ok,no)=>{
  const id=crypto.randomUUID();
  const timer=setTimeout(()=>{pending.delete(id);no(Error('timeout'))},name==='choose'?300000:30000);
  pending.set(id,{ok,no,timer});
  try{host.postMessage(JSON.stringify({type:'vault',name,id,status,detail}))}
  catch(e){clearTimeout(timer);pending.delete(id);no(e)}
 });
 async function write(name,raw){
  try{
   await send('begin',name);
   for(let i=0;i<raw.length;){
    let end=Math.min(i+65536,raw.length);
    if(/[\uD800-\uDBFF]/.test(raw[end-1]))end--;
    await send('append',name,raw.slice(i,end));i=end;
   }
   await send('commit',name);
  }catch(e){await send('cancel').catch(()=>{});throw e}
 }
 async function read(name){
  const chunks=[];let m;
  try{
   do{m=await send(m?'next':'read',name);chunks.push(m.chunk)}while(m.more);
   return chunks.join('');
  }catch(e){await send('cancel').catch(()=>{});throw e}
 }
 return {desktop:true,list:()=>send('list'),send,write,read};
}
