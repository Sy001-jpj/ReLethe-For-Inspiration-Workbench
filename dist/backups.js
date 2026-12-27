'use strict';

function createRiverBackups(ctx){
 const {db,key,T,esc,icon,box,B,primary,cancel,help,size,iso,dialog,modal,say,download,snapshot,ready}=ctx;
 const store=riverBackupStore();
 const preference='relethe:backup:auto',dirtyKey='relethe:backup:dirty',flash='relethe:backup:restored';
 let enabled=true,started=false,restoring=false,items=[],path='',pending='',prepared=null;
 let timer,scheduled=0,dirty=false,busy=false,failed=false,serial=Promise.resolve();
 const enqueue=fn=>{
  const run=()=>navigator.locks?navigator.locks.request('relethe-backup',fn):fn();
  const result=serial.then(run);serial=result.catch(()=>{});return result;
 };
 const date=n=>new Date(n).toLocaleString(T('zh-CN','en-GB'),{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
 const daily=x=>x.name.startsWith('auto-');
 const automatic=()=>T('自动备份','Automatic backups');
 const preRestore=()=>T('恢复前副本','Before restore');
 const toggle=()=>`<button type="button" class="vault-switch" role="switch" data-open="vault-toggle" aria-checked="${enabled}" aria-label="${automatic()}"><span></span></button>`;
 function status(){
  const last=items.find(daily);
  if(failed)return T('无法保存或读取备份，请检查存储空间和目录权限。','Backup unavailable. Check storage space and permissions.');
  if(!enabled)return T('已关闭自动备份，恢复前仍会保存副本。','Automatic backups off. A copy is still saved before each restore.');
  if(busy)return T('正在保存完整工作台…','Saving the entire workbench…');
  if(enabled&&dirty)return T('有更改待备份','Changes waiting to be backed up');
  if(last)return T('最近自动备份 ','Last automatic backup ')+date(last.time);
  return T('首次修改后自动备份','First backup after an edit');
 }
 function locationInfo(){
  if(!store.desktop)return T('当前浏览器 · 本地存储','Current browser · Local storage');
  return path||T('正在读取数据目录…','Reading data folder…');
 }
 function info(){
  return `<div class="vault-path">${esc(locationInfo())}</div>`+
   (pending?help(T('下次启动时复制到 ','Copying on next launch to ')+pending)+B('vault-unschedule',T('取消更改','Cancel change')):'')+
   help(store.desktop?T('备份保存在数据目录下的 Backups 文件夹。','Backups are saved in the Backups subfolder.'):
     T('自动备份仅保存在当前浏览器。清除网站数据前，请将备份导出到电脑。','Clearing site data also deletes local backups. Export a copy to your computer first.'));
 }
 function html(){
  return box(T('数据存储与备份','Storage & backups'),`
   <div class="vault">
    <section class="vault-row"><div><h3>${automatic()}</h3>
     ${help(T('修改保存后自动备份，每天保留最新一份，最多保留 7 天的记录。','Backs up saved changes. Keeps the latest copy for each of the last 7 active days.'))}
     <div class="vault-status" role="status"></div></div>${toggle()}</section>
    <section class="vault-part">
     <h3>${T('完整工作台','Entire workbench')}</h3>
     ${help(T('包含想法、笔记、图片、附件副本、收藏、组件源码、日历、对话与评估。仅记录路径的外部文件需另行备份。','Includes ideas, notes, images, file copies, favorites, component sources, calendar, chats and metrics. Back up linked files separately.'))}
     <div class="vault-actions">${primary('vault-import',T('导入备份恢复','Restore from file'),'upload')}${B('backup',T('导出数据备份','Export backup'),'download')}${B('vault-list',T('备份历史','Backup history'),'database')}</div>
     <input type="file" id="vault-file" accept=".json,application/json" hidden>
    </section>
    <section class="vault-part"><h3>${T('数据目录','Data location')}</h3><div class="vault-info">${info()}</div>
    <div class="vault-actions">${store.desktop?B('vault-open',T('打开数据目录','Open data folder'),'folder-open')+B('vault-choose',T('更改位置','Change location')):''}${B('storage',T('存储用量','Storage usage'))}${B('markdown',T('导出想法 Markdown','Export ideas as Markdown'),'file-text')}</div>
    </section>
   </div>`,'hard-drive');
 }
 function paint(){
  const target=document.querySelector('.vault-status');
  if(!target)return;
  target.textContent=status();target.classList.toggle('problem',failed);
  document.querySelector('.vault-switch')?.setAttribute('aria-checked',enabled);
  const route=document.querySelector('.vault-info');
  if(route)route.innerHTML=info();
 }
 function update(data){
  if(data.items)items=data.items;
  if(data.root)path=data.root;
  if(data.pending!==undefined)pending=data.pending;
  paint();
 }
 async function refresh(){
  try{update(await store.list())}catch(e){failed=true;update(e);throw e}
 }
 function generationOK(value){
  return (value?JSON.parse(value).storageGeneration:undefined)===db.storageGeneration;
 }
 function maySave(value){return !restoring&&generationOK(value)}
 const consistent=raw=>localStorage.getItem(key)===raw&&JSON.stringify(db)===raw;
 async function backupNow(){
  scheduled=0;
  if(!enabled||!dirty||restoring)return;
  busy=true;paint();
  try{
   const raw=localStorage.getItem(key);
   if(!consistent(raw))throw Error('changed');
   const source=await snapshot();
   if(!enabled||restoring||!consistent(raw))return;
   await store.write('auto-'+iso()+'.json',source);
   if(consistent(raw)){dirty=false;localStorage.removeItem(dirtyKey)}
   failed=false;await refresh();
  }catch{
   if(!failed&&!dialog.open)say(T('自动备份失败。请检查可用空间和附件副本。','Automatic backup failed. Check space and attachments.'));
   failed=true;
  }
  finally{busy=false;paint()}
 }
 function changed(){
  if(!started||!enabled||restoring)return;
  dirty=true;
  try{localStorage.setItem(dirtyKey,'1')}catch{}
  clearTimeout(timer);
  if(!scheduled)scheduled=Date.now();
  timer=setTimeout(()=>enqueue(backupNow),Math.max(0,Math.min(4500,30000-(Date.now()-scheduled))));
  paint();
 }
 function start(){
  started=true;
  try{
   enabled=localStorage.getItem(preference)!=='0';
   const success=sessionStorage.getItem(flash);
   if(success){
    sessionStorage.removeItem(flash);
    const previous=JSON.parse(success);
    if(previous.current===db.storageGeneration){
     say(T('工作台已恢复。可在备份历史中找回恢复前副本。','Workbench restored. Find your previous copy in Backup history.'));
     if(previous.old!==previous.current&&(!previous.old||/^[a-f0-9-]{36}$/.test(previous.old)))
      indexedDB.deleteDatabase(riverFileDb(previous.old));
    }
   }
   if(localStorage.getItem(dirtyKey))changed();
  }catch{}
  refresh().then(()=>{
   if(!items.some(daily)&&(db.spaces.length||db.ideas.length||db.files.length||db.pages.length||db.resources.length||db.savedLibraries.length||db.uiBlocks.length||db.calendar.items.length||db.draft))changed();
  }).catch(()=>{});
  window.addEventListener('storage',e=>{
   if(e.key===preference){enabled=e.newValue!=='0';paint()}
   if(e.key===key&&!generationOK(e.newValue))say(T('工作台已在其他窗口恢复，请重新打开此页。','Workbench restored in another window. Reload this page.'));
  });
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden&&enabled&&dirty&&!busy){clearTimeout(timer);enqueue(backupNow)}
  });
 }
 function history(){
  const body=items.map(x=>`<div class="vault-record"><div><strong>${date(x.time)}</strong>
   <span>${daily(x)?automatic():preRestore()} · ${size(x.size)}</span></div>
   <div class="vault-actions">${B('vault-save:'+x.name,T('导出','Export'))}${B('vault-use:'+x.name,T('恢复','Restore'))}</div></div>`).join('');
  modal(T('备份历史','Backup history'),'vault-list',
   help(T('保留 7 份每日备份和 3 份恢复前副本。备份含个人内容，请妥善保管。','Keeps 7 daily backups and 3 pre-restore copies. Keep these private.'))+
   (body||`<div class="vault-empty">${T('暂无备份记录','No saved backups yet')}</div>`),
   (store.desktop?B('vault-history',T('打开备份文件夹','Open backup folder'),'folder-open'):'')+B('close',T('关闭','Close')));
 }
 const invalid=()=>T('无法读取完整备份。请使用洄川导出的 JSON，并检查文件是否损坏、缺少附件或版本不兼容。','Cannot read this workbench. Check for an invalid or incomplete backup, missing attachments or an incompatible version.');
 function counts(data){
  return [data.spaces.length,data.ideas.length,data.pages.length,data.files.length,
   data.resources.length+data.savedLibraries.length+data.ideas.filter(x=>x.star).length,data.uiBlocks.length,
   data.calendar?.items.length||0,Object.values(data.chats).reduce((n,a)=>n+a.length,0),data.stats.length];
 }
 async function preview(source,name){
  const archive=await riverArchive.decode(source);
  if(restoring||dialog.open&&!dialog.querySelector('[data-mode=vault-list]'))return;
  const labels=[T('工作台','Workspaces'),T('想法','Ideas'),T('笔记','Notes'),T('素材与文献','Materials'),T('收藏','Favorites'),'UI Blocks',T('日历项目','Planner'),T('对话消息','Messages'),T('评估记录','Metrics')];
  const old=counts(db),next=counts(archive.data);
  prepared=archive;
  modal(T('恢复完整工作台','Restore entire workbench'),'vault-restore',
   `<div class="vault-source"><strong>${esc(name)}</strong><span>${archive.created?date(archive.created):T('旧版 JSON 备份','Legacy JSON backup')}</span></div>
   <div class="vault-counts"><span>${T('内容','Content')}</span><span>${T('当前','Current')}</span><span>${T('备份','Backup')}</span>
   ${labels.map((l,i)=>`<span>${l}</span><span>${old[i]}</span><strong>${next[i]}</strong>`).join('')}</div>
   <div class="vault-warn">${T('确认后将用备份替换全部工作台。替换前会先保存当前副本，保存失败会停止恢复。','This replaces all workspaces. If saving the current copy fails, the restore will stop.')}</div>`+
   help(T('恢复后需重新授权外部文件夹，AI 对话将切回本地模式。仅恢复可信备份。','Reconnect external folders after restoring. AI chat returns to local mode. Only restore trusted backups.')),
   cancel()+primary('vault-confirm',T('确认恢复','Confirm restore')));
 }
 async function select(input){
  const file=input.files?.[0];input.value='';
  if(!file||restoring)return;
  try{await preview(await file.text(),file.name)}catch(e){say(e.message==='checksum'?T('备份校验失败，当前数据未改动。','Checksum mismatch. Your data was not changed.'):invalid())}
 }
 async function confirmRestore(button){
  if(restoring||!prepared)return;
  if(!ready())return say(T('请先完成当前编辑或等待对话结束。','Finish editing and wait for active chats first.'));
  const archive=prepared,form=button.form;
  restoring=true;form.dataset.busy='1';form.inert=true;
  clearTimeout(timer);
  let saved=false;
  button.textContent=T('正在备份当前内容…','Saving current workbench…');
  try{
   await enqueue(async()=>{
    const raw=localStorage.getItem(key);
    if(!consistent(raw))throw Error('changed');
    const backup=await snapshot();
    await riverArchive.decode(backup);
    if(!consistent(raw))throw Error('changed');
    await store.write('before-'+Date.now()+'-'+crypto.randomUUID().replaceAll('-','')+'.json',backup);
    saved=true;
    button.textContent=T('正在恢复…','Restoring…');
    await riverRestore(key,archive,raw,()=>ready()&&JSON.stringify(db)===raw);
   });
  }catch(e){
   restoring=false;form.inert=false;delete form.dataset.busy;
   button.textContent=T('确认恢复','Confirm restore');
   say(e.message==='changed'?T('数据已变动，请刷新后重试。','Data changed. Refresh and try again.'):saved?
    T('写入失败，当前工作台未替换。请检查存储空间。','Write failed. Your workbench is unchanged. Check available storage.'):
    T('无法保存恢复前副本，已停止恢复。请检查空间及附件是否完整。','Failed to save the current workbench. Check space and file copies.'));
   if(dirty)changed();refresh().catch(()=>{});return;
  }
  // No operation after the atomic switch should report it as a failed restore.
  try{
   const current=JSON.parse(localStorage.getItem(key)).storageGeneration;
   sessionStorage.setItem(flash,JSON.stringify({old:db.storageGeneration,current}));
   if(enabled)localStorage.setItem(dirtyKey,'1');
  }catch{}
  location.reload();
 }
 async function exportFile(button){
  button.disabled=true;
  try{
   const raw=await snapshot();
   download(new Blob([raw],{type:'application/json'}),'ReLethe-'+iso()+'.json');
  }catch{say(T('无法打包完整备份，请检查附件副本和可用内存。','Backup failed. Check file copies and available memory.'))}
  finally{button.disabled=false}
 }
 async function action(k,id,b){
  if(restoring)return;
  if(k==='vault-import')return document.querySelector('#vault-file').click();
  if(k==='vault-confirm')return confirmRestore(b);
  b.disabled=true;
  try{
   if(k==='vault-toggle'){
    localStorage.setItem(preference,enabled?'0':'1');enabled=!enabled;
    if(enabled)changed();else{clearTimeout(timer);dirty=false;scheduled=0}
    paint();return;
   }
   if(k==='vault-list'){
    await refresh();if(!dialog.open&&b.isConnected)history();return;
   }
   if(k==='vault-save'||k==='vault-use'){
    if(!items.some(x=>x.name===id))return;
    const raw=await enqueue(()=>store.read(id));
    if(!b.isConnected)return;
    if(k==='vault-save')download(new Blob([raw],{type:'application/json'}),id);
    else await preview(raw,id);
    return;
   }
   if(store.desktop&&['vault-choose','vault-open','vault-history','vault-unschedule'].includes(k)){
    update(await store.send(k.slice(6)));
   }
  }catch(e){
   say(e.detail||(k==='vault-use'?invalid():T('无法读写备份，请检查目录权限和可用空间。','Cannot access backups. Check permissions and available storage.')));
  }finally{b.disabled=false}
 }
 return {start,changed,maySave,html,paint,action,select,exportFile,cancel:()=>{if(!restoring)prepared=null}};
}
