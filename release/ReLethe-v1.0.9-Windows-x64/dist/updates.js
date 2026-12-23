'use strict';

// The running client reads its build from the HTML. The live manifest is always fetched afresh.
function riverVersion(raw){
 const match=typeof raw==='string'&&/^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:\+[A-Za-z0-9.-]+)?$/.exec(raw.trim());
 if(!match||!match.slice(1).every(p=>Number.isSafeInteger(+p)))throw Error('version');
 return match.slice(1).join('.');
}
function compareRiverVersions(a,b){
 const right=riverVersion(b).split('.');
 for(const [i,value] of riverVersion(a).split('.').entries()){
  const d=Number(value)-Number(right[i]);if(d)return Math.sign(d);
 }
 return 0;
}
function riverManifest(data){
 const repository=String(data?.repository??'').trim();
 if(repository&&!/^[\w-]+\/[\w.-]+$/.test(repository)||/\/\.{1,2}$/.test(repository))throw Error('repository');
 return {version:riverVersion(data?.version),repository};
}
async function riverLatest(site,request){
 if(!site.repository)return site.version;
 const url='https://api.github.com/repos/'+site.repository+'/releases/latest';
 const latest=await request(url,true);
 if(!latest||latest.draft||latest.prerelease)throw Error('release');
 const tag=riverVersion(latest.tag_name);
 return compareRiverVersions(tag,site.version)>0?tag:site.version;
}

function createRiverUpdates({T,esc,icon,modal,dialog,primary,B,say,paint}){
 const current=riverVersion(document.querySelector('meta[name="relethe-version"]').content);
 let target='',source='',operation;
 const active=op=>operation===op&&!op.signal.aborted&&dialog.open&&!!dialog.querySelector('[data-mode="version"]');
 const cancel=()=>{operation?.abort();operation=null};
 const begin=()=>{cancel();return operation=new AbortController()};
 function state(kind,text,description,foot){
  const body=dialog.querySelector('.modal-body');
  const glyph=kind==='ok'?'circle-check':kind==='ready'?'download':kind==='error'?'triangle-alert':'refresh-cw';
  body.innerHTML=`<div class="version-view" data-status="${kind}" role="status">
   <img src="./relethe-boat.webp" alt="" width="72" height="49">
   <span>ReLethe · v${current}</span><h3>${icon(glyph)}${esc(text)}</h3>
   ${description?`<p>${esc(description)}</p>`:''}
   ${source?`<a target="_blank" rel="noopener noreferrer" href="https://github.com/${esc(source)}/releases/latest">${T('查看发布说明','Release notes')}${icon('arrow-up-right')}</a>`:''}
  </div>`;
  dialog.querySelector('footer').innerHTML=foot;
  paint();
 }
 const done=()=>primary('close',T('完成','Done'));
 const dismiss=()=>B('close',T('取消','Cancel'));
 async function request(url,op,github=false,html=false){
  const controller=new AbortController(),stop=()=>controller.abort();
  op.signal.addEventListener('abort',stop,{once:true});
  const timeout=setTimeout(stop,10000);
  try{
   const response=await fetch(url,{signal:controller.signal,cache:'no-store',redirect:'error',
    credentials:github?'omit':'same-origin',referrerPolicy:'no-referrer',
    headers:github?{Accept:'application/vnd.github+json'}:{}});
   if(!response.ok){
    if(github&&response.status===404)throw Error('release');
    if(github&&[403,429].includes(response.status))throw Error('limit');
    throw Error('network');
   }
   return html?await response.text():await response.json();
  }finally{clearTimeout(timeout);op.signal.removeEventListener('abort',stop)}
 }
 const manifest=async op=>riverManifest(await request('./version.json?check='+Date.now(),op));
 function failure(error){
  const reasons={
   release:T('找不到公开的正式发布版本，请检查仓库或稍后重试。','No public stable release was found. Check the repository or try later.'),
   limit:T('GitHub 暂时限制了请求次数，请稍后重试。','GitHub rate limit reached. Please try later.'),
   repository:T('更新源配置有误，请检查发布仓库。','Check the release repository configuration.'),
   version:T('无法识别版本号，请使用 v1.2.3 这样的正式版本。','Expected a stable release such as v1.2.3.')
  };
  state('error',T('未能检测新版本','Could not check for updates'),reasons[error.message]||
    T('暂时无法连接更新源，请检查网络后重试。','The update source is unavailable. Check your connection and retry.'),
    dismiss()+primary('version-check',T('重新检测','Retry')));
 }
 async function check(){
  target=source='';
  const op=begin();
  modal(T('检测新版本','Check for updates'),'version','',dismiss(),'compact version-dialog');
  state('busy',T('正在检测新版本…','Checking for updates…'),'',dismiss());
  try{
   const site=await manifest(op);if(!active(op))return;
   source=site.repository;
   try{target=await riverLatest(site,(url,github)=>request(url,op,github))}
   catch(error){
    // A deployed upgrade is already verifiable on this origin even if GitHub is unavailable.
    if(compareRiverVersions(site.version,current)<=0)throw error;
    target=site.version;
   }
   if(!active(op))return;
   if(compareRiverVersions(target,current)>0){
    state('ready',T('发现新版本','Update available')+'  v'+target,
     T('更新会刷新工作台。请先保存正在编辑的内容，已保存的本地数据会保留。','The workspace will reload. Save unfinished edits first. Stored data will be preserved.'),
     B('close',T('暂不更新','Later'))+primary('version-update',T('自动更新','Update now'),'download'));
   }else state('ok',T('当前已是最新版本','You’re up to date'),'',done());
  }catch(error){if(active(op))failure(error)}
 }
 // Never install code from a release attachment or redirect the user's local data to a new origin.
 async function update(){
  if(!target||compareRiverVersions(target,current)<=0)return;
  const op=begin();
  state('busy',T('正在更新…','Updating…'),T('等待本站的新版文件就绪。','Waiting for the new version on this site.'),dismiss());
  try{
   for(let i=0;i<10;i++){
    if(!active(op))return;
    const live=await manifest(op);if(!active(op))return;
    if(live.repository!==source)throw Error('repository');
    if(compareRiverVersions(live.version,target)>=0){
     const url=new URL(location.href);
     url.searchParams.set('relethe_update',live.version);
     const html=await request(url.href,op,false,true);
     const found=html.match(/<meta\s+name="relethe-version"\s+content="([^"]+)"/i);
     if(!active(op))return;
     if(found&&compareRiverVersions(found[1],live.version)>=0){
      location.replace(url.href);return;
     }
    }
    if(i<9)await new Promise(resolve=>setTimeout(resolve,3000));
   }
   if(active(op))state('error',T('新版本还在部署','Release not yet deployed'),
    T('本站尚未提供新版文件。当前版本仍可使用，请稍后重试。','This site is still serving the previous build. Try again later.'),
    dismiss()+primary('version-update',T('重试更新','Retry update')));
  }catch{
   if(active(op))state('error',T('更新未完成','Update not completed'),
    T('无法获取新版文件，请稍后重新检测。原有数据已保留。','The new files could not be loaded. Please try again later.'),
    dismiss()+primary('version-check',T('重新检测','Retry')));
  }
 }
 function afterLoad(){
  const url=new URL(location.href),expected=url.searchParams.get('relethe_update');
  if(!expected)return;
  url.searchParams.delete('relethe_update');
  history.replaceState(history.state,'',url.href);
  try{say(compareRiverVersions(current,expected)>=0?T('已更新至 ','Updated to ')+'v'+current:
    T('尚未加载新版本，请稍后重新检测。','This site is still serving the old version. Check again later.'))}catch{}
 }
 return {check,update,cancel,afterLoad,current};
}
