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
 return {list,write,read};
}
function riverBackupStore(){return riverBrowserHistory()}
