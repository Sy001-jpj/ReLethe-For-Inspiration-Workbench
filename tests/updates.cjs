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
  for(const file of ['dist/index.html','dist/widget.html','scripts/prepare-release.mjs']){
   fs.mkdirSync(path.dirname(path.join(stage,file)),{recursive:true});
   fs.copyFileSync(path.join(root,file),path.join(stage,file));
  }
  const run=(tag)=>execFileSync(process.execPath,['scripts/prepare-release.mjs',tag,repository],{cwd:stage,stdio:'pipe'});
  for(const tag of ['v1.9.9','v1.10.0','v1.10.0'])run(tag);
  const page=fs.readFileSync(path.join(stage,'dist/index.html'),'utf8');
  assert.ok(page.includes(html('1.10.0')));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(stage,'dist/version.json'),'utf8')),build('1.10.0'));
  const widget=fs.readFileSync(path.join(stage,'dist/widget.html'),'utf8');
  const assets=Array.from((page+widget).matchAll(/(?:src|href)="(\.\/[^"]+\.(?:js|css)[^"]*)"/g),m=>m[1]);
  assert.ok(assets.length>1);assert.ok(assets.every(url=>/\.(?:js|css)\?v=1\.10\.0$/.test(url)));
  assert.throws(()=>run('v9.0.0-alpha'));
 }finally{fs.rmSync(stage,{recursive:true,force:true})}
});

test('offer a verifiable deployed update even when GitHub rate limits the public API',async()=>{
 const site=build('1.0.5');
 const d=demo([site,429,site,html(site.version)]);
 await d.client.check();assert.match(d.footer.innerHTML,/自动更新/);
 await d.client.update();assert.deepEqual(d.visits,[origin+'?relethe_update=1.0.5']);
});
