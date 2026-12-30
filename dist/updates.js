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

function createRiverUpdates(ctx){
 const {T,esc,icon,modal,dialog,primary,B,say,paint}=ctx;
 const current=riverVersion(document.querySelector('meta[name="relethe-version"]').content);
 let target='',source='',operation,checking=false,quiet=false;
 const report=(status,version='',reason='')=>ctx.onCheck?.(status,version,quiet,{reason});
 const active=op=>operation===op&&!op.signal.aborted&&(quiet||dialog.open&&!!dialog.querySelector('[data-mode="version"]'));
 const cancel=()=>{
  operation?.abort();operation=null;
  if(checking){checking=false;report('cancel')}
  quiet=false;
 };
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
   local:T('直接打开的本地文件无法在线更新。请打开已部署的网页版。','This local file cannot update itself. Open the hosted site to update.'),
   release:T('找不到公开的正式发布版本，请检查仓库或稍后重试。','No public stable release was found. Check the repository or try later.'),
   limit:T('GitHub 暂时限制了请求次数，请稍后重试。','GitHub rate limit reached. Please try later.'),
   repository:T('更新源配置有误，请检查发布仓库。','Check the release repository configuration.'),
   version:T('无法识别版本号，请使用 v1.2.3 这样的正式版本。','Expected a stable release such as v1.2.3.')
  };
  state('error',T('未能检测新版本','Could not check for updates'),reasons[error.message]||
    T('暂时无法连接更新源，请检查网络后重试。','The update source is unavailable. Check your connection and retry.'),
    dismiss()+primary('version-check',T('重新检测','Retry')));
 }
 async function check(silent=false){
  target=source='';
  const op=begin();
  quiet=silent;checking=true;
  report('checking');
  if(!quiet)modal(T('检测新版本','Check for updates'),'version','',dismiss(),'compact version-dialog');
  if(!quiet)state('busy',T('正在检测新版本…','Checking for updates…'),'',dismiss());
  try{
   if(location.protocol==='file:')throw Error('local');
   const site=await manifest(op);if(!active(op))return;
   source=site.repository;
   try{target=await riverLatest(site,(url,github)=>request(url,op,github))}
   catch(error){
    // A deployed upgrade is already verifiable on this origin even if GitHub is unavailable.
    if(compareRiverVersions(site.version,current)<=0)throw error;
    target=site.version;
   }
   if(!active(op))return;
   const newer=compareRiverVersions(target,current)>0;
   checking=false;report(newer?'ready':'current',target);
   if(quiet){operation=null;quiet=false;return}
   if(newer){
    state('ready',T('发现新版本','Update available')+'  v'+target,
     T('更新会刷新工作台。请先保存正在编辑的内容，已保存的本地数据会保留。','The workspace will reload. Save unfinished edits first. Stored data will be preserved.'),
     B('close',T('暂不更新','Later'))+primary('version-update',T('自动更新','Update now'),'download'));
   }else state('ok',T('当前已是最新版本','You’re up to date'),'',done());
  }catch(error){
   if(!active(op))return;
   checking=false;report('error','',error.message);
   if(quiet){operation=null;quiet=false;return}
   failure(error);
  }
 }
 // Reload only the verified build served from the current web origin.
 async function update(){
  if(!operation||quiet||checking||!active(operation)||!target||compareRiverVersions(target,current)<=0)return;
  if(ctx.prepareUpdate){
   const pending=operation;
   if(pending.saving)return;
   pending.saving=true;
   let safe=false;
   try{safe=await ctx.prepareUpdate()}catch{}
   if(!active(pending))return;
   pending.saving=false;
   if(!safe){say(T('请先保存草稿，等待对话与备份完成。','Save drafts and wait for chats and backups to finish.'));return}
  }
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
 return {check,update,cancel,afterLoad,current,engaged:()=>!!operation,
  get releasePage(){return source?'https://github.com/'+source+'/releases/latest':''}};
}

// This is a per-installation preference. Never carry a pending update or a read
// receipt into another installation through a workspace backup.
function createRiverUpdateCenter({client,T,esc,B,box,changed,now=Date.now}){
 const key='relethe:updates:1',hour=3600000;
 let enabled=true,latest='',seen='',checked=0,next=0,failure=false,busy='',running=false;
 let reason='',route='',remote='';
 const local=location.protocol==='file:';
 try{
  const saved=JSON.parse(localStorage.getItem(key));
  enabled=saved?.enabled!==false;
  if(saved?.current===client.current&&Number.isSafeInteger(saved.checked)&&saved.checked>0&&
     saved.checked<=now()&&now()-saved.checked<7*24*hour){
   const v=riverVersion(saved.latest);
   checked=saved.checked;
   if(compareRiverVersions(v,client.current)>0)latest=v;
   if(saved.seen===latest)seen=latest;
  }
 }catch{}
 function store(){
  try{localStorage.setItem(key,JSON.stringify({enabled,current:client.current,latest:latest||client.current,checked,seen}))}
  catch{/* The current session still works without site storage. */}
 }
 function mark(){
  if(latest&&seen!==latest){seen=latest;store()}
 }
 function report(status,v,quiet,details={}){
  if(status==='checking'){
   busy=quiet?'auto':'manual';failure=false;
  }else{
   busy='';
   failure=status==='error';
   reason=failure?details.reason:'';
   next=now()+(failure?hour/4:6*hour);
   if(status==='ready'||status==='current'){
    route=details.route;remote=v;
    checked=now();
    latest=status==='ready'&&compareRiverVersions(v,client.current)>0?riverVersion(v):'';
    if(!latest||!quiet)seen=latest;
    store();
   }
  }
  changed();
 }
 function tick(){
  if(!running||local||!enabled||busy||document.hidden||now()<next||client.engaged())return;
  client.check(true);
 }
 function start(){
  if(local||running)return;
  running=true;
  // Start after the workspace has loaded. A manual request takes precedence.
  next=now()+2400;
  setTimeout(tick,2500);
  window.addEventListener('online',()=>{if(failure){next=0;tick()}});
 }
 function toggle(){
  enabled=!enabled;store();
  if(!enabled&&busy==='auto')client.cancel();
  if(enabled){next=0;tick()}
  changed();
 }
 function review(){
  mark();changed();
  if(latest&&!failure&&now()-checked<15*60000&&client.review?.(latest))return;
  return client.check();
 }
 function notices(){
  if(!latest)return [];
  return [{id:'release',stamp:'release-'+latest,unread:latest!==seen,icon:'download',
   title:T('发现新版本 ','Update available ')+'v'+latest,
   hint:T('当前 v','Current v')+client.current+T(' · 查看更新',' · View update')}];
 }
 function info(){
  const time=checked?new Date(checked).toLocaleString(T('zh-CN','en-US'),{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'';
  const problems=new Map([
   ['dns',T('域名解析失败','DNS lookup failed')],['proxy',T('代理不可用','Proxy unavailable')],
   ['timeout',T('连接超时','Connection timed out')],['tls',T('证书验证未通过','Certificate check failed')],
   ['gateway',T('网关暂时不可用','Gateway unavailable')],['limit',T('GitHub 请求次数受限','GitHub rate limit')],
   ['asset',T('正式版缺少桌面包','Desktop package missing')],['digest',T('缺少校验值','Missing checksum')],
   ['metadata',T('版本信息无效','Invalid release data')],['version',T('版本号无效','Invalid version')],
   ['release',T('未找到正式版','Release missing')],['redirect',T('下载地址异常','Unexpected redirect')],
   ['local',T('本地文件无法在线更新','Local file')],['size',T('文件大小异常','Invalid response size')]
  ]);
  const origin=new Map([['edge','WebView2'],['api','GitHub API'],['pages','GitHub Pages'],['github',T('GitHub 发布页','GitHub Releases')]]).get(route);
  const status=busy?T('正在检测新版本…','Checking for updates…'):failure?
   T('检测失败 · ','Check failed · ')+(problems.get(reason)||T('更新源无法连接','Cannot reach update service')):latest?T('可更新至 ','Available ')+'v'+latest:
   remote&&compareRiverVersions(remote,client.current)<0?T('本机版本较新','Newer local build'):
   route==='pages'?T('与发布站版本一致','Matches release site'):
   checked?T('已是最新版本','Up to date'):T('尚未检测','Not checked yet');
  const view=latest&&!busy?B('version-review',T('查看更新','View update'),'download','solid'):'';
  const link=client.releasePage?`<a class="release-page" href="${esc(client.releasePage)}" target="_blank" rel="noopener noreferrer">${T('在浏览器中查看发布页','Open releases in browser')}<span aria-hidden="true">↗</span></a>`:'';
  const last=time?T('上次成功检测 ','Last successful check ')+esc(time)+(origin?' · '+esc(origin)+' · v'+esc(remote):''):'';
  return `<div class="release-line"><div class="release-summary" role="status">
   <strong>ReLethe v${esc(client.current)}</strong><span class="release-status" data-tone="${busy?'busy':failure?'fail':latest?'found':'idle'}">${esc(status)}</span>
   ${last?'<small>'+last+'</small>':''}</div>
   <div class="release-actions">${B('version-check',T('检测新版本','Check for updates'),'refresh-cw')}${view}</div></div>${link}`;
 }
 function settings(){
  const label=T('自动检测新版本','Check for updates automatically');
  const line=local?'<p class="hint">'+T('本地文件无法在线更新，请使用已部署的网页版。','Open the hosted site to update this local copy.')+'</p>':
   `<div class="float-option release-auto"><div><b>${label}</b>
    <p class="hint" id="release-hint">${T('启动时和使用期间每 6 小时检测一次。发现新版时只在首页铃铛提醒，由你决定是否更新。','Check on startup and every 6 hours while in use. New versions appear in Notifications. You choose when to update.')}</p></div>
    <button type="button" data-open="version-auto" aria-label="${label}" role="switch" aria-checked="${enabled}" aria-describedby="release-hint"><span></span></button></div>`;
  return box(T('软件更新','Software updates'),'<div id="update-settings">'+info()+'</div>'+line,'refresh-cw');
 }
 function sync(root){
  const el=root.querySelector('#update-settings');
  if(!el)return;
  const focus=el.contains(document.activeElement)?document.activeElement.dataset.open:'';
  el.innerHTML=info();
  root.querySelector('[data-open="version-auto"]')?.setAttribute('aria-checked',String(enabled));
  if(focus)el.querySelector('[data-open="'+focus+'"]')?.focus({preventScroll:true});
 }
 return {start,report,tick,toggle,review,notices,settings,sync,mark};
}
