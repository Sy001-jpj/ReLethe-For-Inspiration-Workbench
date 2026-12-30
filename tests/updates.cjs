'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const path = require('node:path');
const fs = require('node:fs');
const {execFileSync} = require('node:child_process');
const {tmpdir} = require('node:os');
const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'dist/updates.js'), 'utf8');
const origin = 'https://example.org/ReLethe/';
const repository = 'example/ReLethe';
const endpoint = 'https://api.github.com/repos/example/ReLethe/releases/latest';
const build = (version, repo=repository) => ({version, repository:repo});
const html = v => '<meta name="relethe-version" content="' + v + '">';

function demo(responses=[], href=origin, version='1.0.0'){
 const body={},footer={},calls=[],visits=[],toasts=[],clean=[];
 const dialog={open:false,querySelector(k){return k==='footer'?footer:k==='.modal-body'?body:true}};
 const ctx = {
  document:{querySelector:()=>({content:version})}, URL, AbortController,
  history:{replaceState(state,title,url){clean.push(url)}},
  location:{href,replace:to=>visits.push(to)},
  setTimeout:(fn,ms)=>ms===3000?queueMicrotask(fn):setTimeout(fn,ms),clearTimeout,
  async fetch(url,options){
    calls.push({url,options});
    const item=responses.shift();
    if(item===undefined)throw Error('no response');
    if(item instanceof Error)throw item;
    return {ok:typeof item!=='number',status:item,json:async()=>item,text:async()=>item};
  }
 };
 vm.createContext(ctx);vm.runInContext(source,ctx);
 const label=(_,l)=>l;
 const client=ctx.createRiverUpdates({
  T:s=>s,esc:s=>s,icon:()=>'',dialog,modal:()=>{dialog.open=true},
  primary:label,B:label,say:s=>toasts.push(s),paint(){}
 });
 return {ctx,client,body,footer,calls,visits,toasts,clean};
}

test('stable releases compare numbers and reject untrusted coordinates',()=>{
 const {ctx}=demo();
 assert.equal(ctx.compareRiverVersions('v1.10.0','1.9.99'),1);
 assert.equal(ctx.compareRiverVersions('2.0.0','v2.0.0'),0);
 assert.equal(ctx.compareRiverVersions('1.2.3','2.0.0'),-1);
 for(const v of ['v1.1.0-beta','01.2.0','0.5','1.foo.0'])assert.throws(()=>ctx.riverVersion(v));
 for(const repo of ['//example.com/a','bad/..','a/b?x=1','a/b/c'])assert.throws(()=>ctx.riverManifest(build('1.0.0',repo)));
});
test('no repository configured only requests the same-site manifest',async()=>{
 const d=demo([build('1.0.0','')]);await d.client.check();await d.client.update();
 assert.match(d.body.innerHTML,/当前已是最新版本/);
 assert.doesNotMatch(d.footer.innerHTML,/自动更新/);assert.equal(d.calls.length,1);
 assert.match(d.calls[0].url,/^\.\/version\.json\?check=/);
 assert.equal(d.calls[0].options.cache,'no-store');assert.equal(d.visits.length,0);
});
test('a newer same-site build can be applied without GitHub',async()=>{
 const site=build('1.1.0','');
 const d=demo([site,site,html(site.version)]);await d.client.check();
 assert.match(d.footer.innerHTML,/自动更新/);await d.client.update();
 assert.deepEqual(d.visits,[origin+'?relethe_update=1.1.0']);
});
test('latest release check, user initiation, then verified same-origin reload', async()=>{
 const d=demo([build('1.0.0'),{tag_name:'v1.0.1'},build('1.0.0'),build('1.0.1'),html('1.0.1')],origin+'?q=foo#tab');
 await d.client.check();
 assert.equal(d.calls[1].url,endpoint);assert.equal(d.calls[1].options.credentials,'omit');
 assert.equal(d.calls[1].options.referrerPolicy,'no-referrer');assert.ok(!d.calls[1].options.body);
 assert.match(d.body.innerHTML,/发现新版本.*1\.0\.1/);assert.match(d.footer.innerHTML,/自动更新/);
 assert.equal(d.visits.length,0);await d.client.update();
 assert.equal(d.calls.length,5);assert.deepEqual(d.visits,[origin+'?q=foo&relethe_update=1.0.1#tab']);
 const ok=demo([],d.visits[0],'1.0.1');ok.client.afterLoad();
 assert.match(ok.toasts[0],/已更新至 v1\.0\.1/);assert.deepEqual(ok.clean,[origin+'?q=foo#tab']);
 const stale=demo([],d.visits[0]);stale.client.afterLoad();
 assert.match(stale.toasts[0],/尚未加载/);
});
test('an equal or older release never downgrades the workspace',async()=>{
 for(const version of ['v1.0.0','v0.9.1']){
  const d=demo([build('1.0.0'),{tag_name:version}]);await d.client.check();
  assert.match(d.body.innerHTML,/当前已是最新版本/);assert.doesNotMatch(d.footer.innerHTML,/自动更新/);
 }
});
test('no false success on network failure, rate limit, invalid or unpublished release',async()=>{
 for(const item of [404,403,429,503,Error('offline'),{tag_name:'v1.5.0',prerelease:true},{draft:true},{tag_name:'nightly'}]){
  const d=demo([build('1.0.0'),item]);await d.client.check();
  assert.match(d.body.innerHTML,/未能检测新版本/);assert.match(d.footer.innerHTML,/重新检测/);
  assert.doesNotMatch(d.body.innerHTML,/已是最新/);assert.equal(d.visits.length,0);
 }
});
test('wait for real deployed HTML instead of claiming a partial deployment succeeded',async()=>{
 const d=demo([build('1.0.0'),{tag_name:'v1.3.0'},...Array(10).fill([build('1.3.0'),html('1.0.0')]).flat()]);
 await d.client.check();await d.client.update();
 assert.equal(d.visits.length,0);assert.match(d.body.innerHTML,/新版本还在部署/);assert.match(d.footer.innerHTML,/重试更新/);
});
test('a cancelled check and failed or mismatched update leave the page intact',async()=>{
 const d=demo([build('1.1.0')]);const work=d.client.check();d.client.cancel();await work;
 assert.doesNotMatch(d.footer.innerHTML,/自动更新/);
 for(const response of [Error('offline'),build('1.1.0','other/project')]){
  const d=demo([build('1.0.0'),{tag_name:'v1.1.0'},response]);await d.client.check();await d.client.update();
  assert.match(d.body.innerHTML,/更新未完成/);assert.equal(d.visits.length,0);
 }
});
test('release script stamps the manifest and all script and stylesheet URLs idempotently',()=>{
 const stage=fs.mkdtempSync(path.join(tmpdir(),'relethe-'));
 try{
  for(const file of ['dist/index.html','scripts/prepare-release.mjs']){
   fs.mkdirSync(path.dirname(path.join(stage,file)),{recursive:true});
   fs.copyFileSync(path.join(root,file),path.join(stage,file));
  }
  const run=(tag)=>execFileSync(process.execPath,['scripts/prepare-release.mjs',tag,repository],{cwd:stage,stdio:'pipe'});
  for(const tag of ['v1.9.9','v1.10.0','v1.10.0'])run(tag);
  const page=fs.readFileSync(path.join(stage,'dist/index.html'),'utf8');
  assert.ok(page.includes(html('1.10.0')));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(stage,'dist/version.json'),'utf8')),build('1.10.0'));
  const assets=Array.from((page).matchAll(/(?:src|href)="(\.\/[^"]+\.(?:js|css)[^"]*)"/g),m=>m[1]);
  assert.ok(assets.length>1);assert.ok(assets.every(url=>/\.(?:js|css)\?v=1\.10\.0$/.test(url)));
  assert.throws(()=>run('v9.0.0-alpha'));
  const tag='v1.10.0',name='ReLethe-v1.10.0-Windows-x64.zip';
  const asset={id:76,name,state:'uploaded',digest:'sha256:'+'a'.repeat(64),size:1400399,
   browser_download_url:`https://github.com/${repository}/releases/download/${tag}/${name}`};
  const release={tag_name:tag,prerelease:false,draft:false,assets:[asset]};
  const file=path.join(stage,'event.json');
  function publish(data){
   fs.writeFileSync(file,JSON.stringify({action:'published',repository:{full_name:repository},release:data}));
   execFileSync(process.execPath,['scripts/prepare-release.mjs',tag,repository,'--published'],
    {cwd:stage,env:{...process.env,GITHUB_EVENT_PATH:file},stdio:'pipe'});
   return JSON.parse(fs.readFileSync(path.join(stage,'dist/version.json')));
  }
  assert.deepEqual(publish({...release,body:'private',assets:[{...asset,uploader:'opaque'}]}).release,release);
  for(const assets of [[],[asset,asset],[{...asset,digest:null}],[{...asset,browser_download_url:'https://invalid/'}]])
   assert.deepEqual(publish({...release,assets}),build('1.10.0'));
  assert.throws(()=>publish({...release,prerelease:true}));
  assert.throws(()=>publish({...release,tag_name:'v1.11.0'}));
 }finally{fs.rmSync(stage,{recursive:true,force:true})}
});

test('offer a verifiable deployed update even when GitHub rate limits the public API',async()=>{
 const site=build('1.0.5');
 const d=demo([site,429,site,html(site.version)]);
 await d.client.check();assert.match(d.footer.innerHTML,/自动更新/);
 await d.client.update();assert.deepEqual(d.visits,[origin+'?relethe_update=1.0.5']);
});

test('a quiet probe never renders a dialog, reloads or treats an error as current',async()=>{
 for(const [data,expected] of [
  [[build('1.0.0'),{tag_name:'v1.0.6',draft:false,prerelease:false}],'ready'],
  [[build('1.0.0'),{tag_name:'v1.0.0'}],'current'],
  [[build('1.0.0'),{tag_name:'v1.2.0',prerelease:true}],'error'],
  [[build('1.0.0'),429],'error'],[[Error('offline')],'error']]){
  const d=demo(data),events=[];
  const fail=()=>assert.fail('background check changed the user interface');
  const c=d.ctx.createRiverUpdates({T:x=>x,modal:fail,say:fail,paint:fail,
   onCheck:(...e)=>events.push(e)});
  await c.check(true);
  assert.deepEqual(events.map(x=>x[0]),['checking',expected]);
  assert.ok(events.every(x=>x[2]===true));
  assert.equal(c.engaged(),false);
  await c.update();assert.equal(d.visits.length,0);
 }
});

function center(saved=new Map(),version='1.0.5'){
 const {ctx}=demo();
 let time=JSON.parse(saved.get('relethe:updates:1')||'{}').checked||1000000000,timer,online,blocked=false;
 const checks=[];
 ctx.window={addEventListener:(k,f)=>{if(k==='online')online=f}};
 ctx.document.hidden=false;
 ctx.localStorage={getItem:key=>saved.get(key),setItem:(key,x)=>saved.set(key,x)};
 ctx.setTimeout=(callback,ms)=>{timer=()=>{time+=ms;callback()}};
 const client={current:version,engaged:()=>blocked,
  check(quiet=false){checks.push(quiet);center.report('checking','',quiet)},
  cancel(){center.report('cancel')}};
 const center=ctx.createRiverUpdateCenter({client,T:s=>s,now:()=>time,changed(){}});
 return {center,checks,ctx,online:()=>online(),start:()=>{center.start();timer()},
  block:x=>{blocked=x},advance:ms=>{time+=ms;center.tick()},saved};
}
test('launch, ongoing checks and retry respect visibility, consent and foreground transfers',()=>{
 const m=center();m.start();
 assert.deepEqual(m.checks,[true]);m.advance(3600000);
 assert.equal(m.checks.length,1);
 m.center.report('current','1.0.5',true);
 m.advance(6*3600000-1);assert.equal(m.checks.length,1);
 m.block(true);m.advance(1);assert.equal(m.checks.length,1);
 m.block(false);m.ctx.document.hidden=true;m.advance(200);assert.equal(m.checks.length,1);
 m.ctx.document.hidden=false;m.advance(1);assert.equal(m.checks.length,2);
 m.center.report('error','',true);m.advance(14*60000);assert.equal(m.checks.length,2);
 m.online();assert.equal(m.checks.length,3);
 m.center.toggle();m.advance(86400000);assert.equal(m.checks.length,3);
 const reopened=center(m.saved);reopened.start();assert.deepEqual(reopened.checks,[]);
 reopened.center.review();assert.deepEqual(reopened.checks,[false]);
});
test('notifications are unique by stable version and vanish after upgrading or withdrawing a release',()=>{
 const m=center();m.start();m.center.report('ready','1.0.6',true);
 const first=m.center.notices();assert.equal(first.length,1);assert.ok(first[0].unread);
 m.center.mark();m.center.report('ready','1.0.6',true);assert.equal(m.center.notices()[0].unread,false);
 const next=center(m.saved);next.start();next.center.report('ready','1.0.6',true);
 assert.equal(next.center.notices()[0].unread,false);
 next.center.report('ready','1.0.7',true);assert.equal(next.center.notices()[0].unread,true);
 assert.match(next.center.notices()[0].title,/1\.0\.7/);
 assert.equal(center(m.saved,'1.0.7').center.notices().length,0);
 next.center.report('current','1.0.4',true);assert.equal(next.center.notices().length,0);
});
test('an interactive check always supersedes delayed background results',async()=>{
 const d=demo([build('1.0.0','')]);
 const old=d.ctx.fetch;
 let resolve;
 d.ctx.fetch=()=>new Promise(r=>{resolve=r});
 const background=d.client.check(true);
 d.ctx.fetch=old;
 await d.client.check();
 resolve({ok:true,json:async()=>build('1.1.0','')});
 await background;
 assert.match(d.body.innerHTML,/当前已是最新版本/);assert.equal(d.visits.length,0);
});
