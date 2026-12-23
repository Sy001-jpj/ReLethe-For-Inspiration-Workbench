'use strict';

// A portable share contains only the fields named here. Never deserialize a desk backup as a share.
const riverShareLimit=2*1024*1024;
function riverShare(data){
 const required=s=>typeof s==='string'&&s.trim()!=='';
 if(data?.kind!=='relethe-shared-library'||data.version!==1||!required(data.id)||data.id.length>100||
    !required(data.title)||typeof data.desc!=='string'||!Array.isArray(data.ideas)||!data.ideas.length)
  throw Error('Invalid ReLethe share');
 const ideas=data.ideas.map(x=>{
  if(!required(x?.title)||typeof x.summary!=='string'||typeof x.body!=='string')throw Error('Invalid idea');
  return {title:x.title,summary:x.summary,body:x.body};
 });
 return {kind:data.kind,version:1,id:data.id,title:data.title,desc:data.desc,ideas};
}

function createRiverFavorites({db,active,dialog,$,T,esc,iso,ids,icon,B,primary,mini,field,memo,val,cancel,submit,
 modal,close,render,persist,say,download,urlOf,title,segment,empty,help,cards,tagKey,tagChip,tagCounts,colorFor,
 startTags,tagHead,tagPreview,selectedTags,saveWithTags}){
 db.savedLibraries??=[];
 const libs=()=>db.savedLibraries;
 const lookup=id=>libs().find(x=>x.id===id);
 const label=()=>T('收藏分享库','Save shared library');
 const size=n=>T(n+' 条灵感',n+' idea'+(n===1?'':'s'));
 const source=x=>x.share?T('洄川分享文件','ReLethe file')+' · '+size(x.share.ideas.length):new URL(x.url).hostname;
 const by=x=>x.owner?T('来自 ','From ')+esc(x.owner)+' · ':'';
 let group=0,category='',draftFile=null;

 function libraryCards(list){
  return `<div class="ideas saved-libs">${list.map(x=>{
   const link=x.share?'':urlOf(x.url);
   const name=esc(x.title),open=link?T('打开原库','Open library'):T('查看内容','Read library');
   const lead=link?`<a href="${esc(link)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"`:
    `<button type="button" data-open="saved-read:${x.id}"`;
   return `<article class="idea-card saved-lib">
    ${lead} class="lib-main" aria-label="${open} · ${name}">
     <span class="lib-name"><span class="lib-art">${icon(link?'folder-closed':'book-open')}</span><strong>${name}</strong>${icon(link?'arrow-up-right':'chevron-right')}</span>
     <span class="lib-source">${by(x)}${esc(source(x))}</span>
     ${x.note||x.share?.desc?`<span class="lib-note">${esc(x.note||x.share.desc)}</span>`:''}
    </${link?'a':'button'}>
    <div class="lib-chips">${x.tags.length?x.tags.map(t=>tagChip(t)).join(''):`<button type="button" data-open="saved-tags:${x.id}">${icon('plus')}${T('添加标签','Add tags')}</button>`}</div>
    <div class="line card-footer"><time>${iso(x.created)}</time><div class="row-actions">
     ${mini('saved-edit:'+x.id,T('编辑收藏和标签','Edit library and tags'),'pencil')}
     ${mini('saved-remove:'+x.id,T('取消收藏分享库','Unsave library'),'bookmark-check',true)}
    </div></div></article>`;
  }).join('')}</div>`;
 }

 function filters(items){
  const counts=tagCounts(items),loose=items.filter(x=>!x.tags.length).length;
  if(!counts.some(t=>t.key===category)&&!(category===null&&loose))category='';
  if(!counts.length){category='';return ''}
  const chip=(name,key,n)=>`<button type="button" data-open="saved-filter" class="keyword" aria-pressed="${category===key}"
    ${key===null?'':`data-tag="${esc(key)}"`} ${key?`data-tone="${colorFor(key)}"`:''}>
    ${category===key&&key?icon('check'):''}<span>${esc(name)}</span>${n?`<small>${n}</small>`:''}</button>`;
  return `<div class="keyword-list saved-filters" role="group" aria-label="${T('按标签筛选','Filter by tag')}">
   ${chip(T('全部标签','All tags'),'')}${counts.map(t=>chip(t.name,t.key,t.n)).join('')}${loose?chip(T('未分类','Untagged'),null,loose):''}
  </div>`;
 }

 function html(home=false){
  const ideas=active().filter(x=>x.star);
  const libraries=group===2?[]:libs(),stars=group===1?[]:ideas;
  const pills=filters([...libraries,...stars]);
  const matches=x=>category===null?!x.tags.length:!category||x.tags.some(t=>tagKey(t)===category);
  const saved=libraries.filter(matches),mine=stars.filter(matches);
  const controls=segment('saved-group',[T('全部','All'),T('分享库','Libraries'),T('灵感','Ideas')].map((s,i)=>
   s+`<span>${[libs().length+ideas.length,libs().length,ideas.length][i]}</span>`),group);
  let body=(saved.length?libraryCards(saved):'')+(mine.length?cards(mine):'');
  if(!body)body=empty(group===2?T('给灵感卡片点亮星标，就能在这里找到它。','Star an idea to find it here.'):
    T('收到别人分享的库？粘贴链接或选择洄川分享文件，给它加上自己的标签。','Save a shared link or a ReLethe file and organize it with your own tags.'),group===2?'star':'bookmark');
  return `<div class="desk-ui saved-surface">
   ${home?'':title(T('我的收藏','Favorites'))}
   <div class="saved-bar">${controls}${primary('saved-add',label(),'plus')}</div>
   ${pills}${body}
  </div>`;
 }

 function results(query){
  const hits=libs().filter(x=>[x.title,x.owner,x.note,x.url,x.share?.desc,...x.tags].join(' ').toLowerCase().includes(query));
  return {count:hits.length,html:hits.length?libraryCards(hits):''};
 }


 function editor(item,showTags=false){
  const x=item||{tags:[]};
  draftFile=null;startTags(x);
  const address=field(T('分享链接','Shared link'),'url',x.url,T('粘贴对方分享的库链接','Paste the link you received'),'type="url" inputmode="url" autofocus')+
   help(T('链接保存在当前浏览器，打开原库需要对方授予的访问权限。','Saved in this browser. Access is controlled by the original owner.'));
  const file=`<label class="field">${T('洄川分享文件','ReLethe share file')}<input type="file" name="share" accept=".json,application/json"></label>
   <p id="share-note" class="hint" role="status">${fileHint()}</p>`;
  const src=item?(x.share?`<div class="lib-file">${icon('book-open')}${esc(x.share.title)} · ${size(x.share.ideas.length)}</div>`:address):
   segment('saved-kind',[T('分享链接','Link'),T('分享文件','File')],0)+
   `<div id="lib-url">${address}</div><div id="lib-file" hidden>${file}</div>`;
  const meta=`<div class="lib-fields">
    ${field(T('库名称','Library name'),'libraryName',x.title,T('留空时使用来源名称','Defaults to the source name'),'maxlength="160"')}
    ${field(T('分享人（可选）','Shared by (optional)'),'owner',x.owner,T('昵称或账号','Name or account'),'maxlength="80"')}
   </div>
   <div class="lib-tags-field"><span>${T('我的标签','My tags')}</span><div id="saved-tags" class="lib-chips"></div></div>
   ${memo(T('备注（可选）','Note (optional)'),'note',x.note,T('为什么收藏这个库？','Why save this library?'),2)}`;
  modal(item?T('编辑收藏','Edit favorite'):label(),'saved-editor',src+meta,cancel()+submit(item?T('保存','Save'):T('收藏','Save')),'saved-editor',x.id||'',{head:tagHead()});
  const f=dialog.querySelector('form');
  f.dataset.library=x.id||'';
  tagPreview();
  if(showTags)$('#pick-tags').click();
 }
 const fileHint=()=>T('选择对方从仓库菜单「分享仓库」导出的 JSON 文件（最大 2 MB）。收藏后可在本地只读查看。','Choose a JSON file from Share workspace (up to 2 MB). A read-only copy is saved locally.');
 function kind(file){
  $('#lib-file').hidden=!file;$('#lib-url').hidden=file;
  $('#lib-url input').disabled=file;$('#lib-file input').disabled=!file;
  manyKind().forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Number(file))));
  $('.alert').hidden=true;
 }
 const manyKind=()=>dialog.querySelectorAll('[data-open^="saved-kind:"]');
 async function chooseFile(input){
  const file=input.files[0],hint=$('#share-note');
  draftFile=null;
  if(!file){hint.textContent=fileHint();return}
  if(file.size>riverShareLimit){hint.textContent=T('文件超过 2 MB，请对方分批导出。','File exceeds 2 MB. Ask for a smaller selection.');return}
  hint.textContent=T('正在读取…','Reading…');
  try{
   const data=riverShare(JSON.parse((await file.text()).replace(/^\uFEFF/,'')));
   if(!input.isConnected||input.files[0]!==file)return;
   draftFile=data;
   hint.textContent=data.title+' · '+size(data.ideas.length)+T(' · 只读副本',' · Read-only copy');
  }catch{
   if(input.isConnected&&input.files[0]===file)hint.textContent=T('无法识别此文件。请使用「分享仓库」导出的分享文件。','Choose a valid file exported from Share workspace.');
  }
 }
 function save(f){
  const old=lookup(f.dataset.library),isFile=old?!!old.share:!$('#lib-file').hidden;
  const share=isFile?(old?.share||draftFile):null;
  const raw=val(f,'url'),url=isFile?'':urlOf(raw);
  if(isFile&&!share)return say(T('请先选择有效的洄川分享文件。','Choose a valid ReLethe file first.'));
  if(!isFile&&(!url||!/^https?:\/\//i.test(raw))){
   f.elements.url.focus();
   return say(T('请填写以 https:// 或 http:// 开头的有效链接。','Enter a valid https:// or http:// link.'));
  }
  const duplicate=libs().find(x=>x!==old&&(share?x.share?.id===share.id:x.url===url));
  if(duplicate)return say(T('已收藏为「'+duplicate.title+'」，可以直接编辑它的标签。','Already saved as “'+duplicate.title+'”. Edit its tags instead.'));
  const name=val(f,'libraryName')||share?.title||new URL(url).hostname;
  const item={id:old?.id||ids(),created:old?.created||Date.now(),title:name,owner:val(f,'owner'),note:val(f,'note'),url,share,tags:selectedTags()};
  const previous=libs();
  db.savedLibraries=old?previous.map(x=>x===old?item:x):[item,...previous];
  if(!saveWithTags()){db.savedLibraries=previous;return say('')}
  if(!old){category='';if(group===2)group=1}
  else if(category===null?item.tags.length:category&&!item.tags.some(t=>tagKey(t)===category))category='';
  draftFile=null;close(true);render();
  say(old?T('收藏已更新','Favorite updated'):T('已收藏分享库','Shared library saved'));
 }
 function remove(x){
  if(!confirm(T('取消收藏「'+x.title+'」？只会移除本地收藏，不影响对方的原库。','Unsave “'+x.title+'”? Only your local copy will be removed.')))return;
  const previous=libs();
  db.savedLibraries=previous.filter(item=>item!==x);
  if(!persist()){db.savedLibraries=previous;return say('')}
  render();say(T('已取消收藏','Library removed from favorites'));
 }
 function read(x){
  const s=x.share;
  const entries=s.ideas.map((item,i)=>`<details class="share-idea" ${i===0?'open':''}>
   <summary>${esc(item.title)}</summary>${item.summary?`<p>${esc(item.summary)}</p>`:''}
   ${item.body?`<div class="read">${esc(item.body)}</div>`:''}</details>`).join('');
  modal(esc(x.title),'info',`<p class="hint">${by(x)}${size(s.ideas.length)} · ${T('只读副本','Read-only copy')}</p>
    ${x.tags.length?`<div class="lib-chips">${x.tags.map(t=>tagChip(t)).join('')}</div>`:''}
    ${s.desc?`<p class="read">${esc(s.desc)}</p>`:''}${entries}`,
   B('saved-edit:'+x.id,T('编辑收藏','Edit favorite'),'pencil')+primary('close',T('关闭','Close')),'wide saved-reader');
 }


 // Export only explicitly selected cards. Each download has its own share ID.
 function shareWorkspace(i){
  const space=db.spaces[i],ideas=active().filter(x=>x.a===i);
  const checklist=ideas.length?`<div class="share-select"><div class="sheet-head"><h3>${T('选择灵感','Choose ideas')}</h3>
   ${B('saved-all',T('全选','Select all'),'','quiet')}</div>
   ${ideas.map(x=>`<label class="check"><input type="checkbox" name="card" value="${esc(x.id)}"><span>${esc(x.title)}</span></label>`).join('')}</div>`:
    help(T('这个仓库还没有可分享的灵感。','There are no ideas to share yet.'));
  modal(T('分享仓库','Share workspace'),'saved-export',`<div class="lib-file">${icon('folder-closed')}${esc(space.title)}</div>`+
   help(T('文件只包含仓库名称、描述，以及所选灵感的标题、摘要和正文文字。不会包含本地图片和文件夹信息。','Includes only the workspace name, description, and selected titles, summaries and text. Local images and folder details stay private.'))+
   checklist+help(T('把下载的文件发给对方。对方可在「我的收藏」中选择「收藏分享库」→「分享文件」。','Send the file yourself. Recipients can select Favorites → Save shared library → File.')),
   cancel()+(ideas.length?submit(T('下载分享文件','Download file')):''),'saved-export');
  dialog.querySelector('form').dataset.workspace=i;
 }
 function exportShare(f){
  const i=Number(f.dataset.workspace),space=db.spaces[i];
  const selected=new Set(new FormData(f).getAll('card'));
  const ideas=active().filter(x=>x.a===i&&selected.has(x.id));
  if(!ideas.length)return say(T('请至少选择一条灵感。','Select at least one idea.'));
  const data=riverShare({kind:'relethe-shared-library',version:1,id:ids(),title:space.title,desc:space.desc||'',ideas});
  const blob=new Blob([JSON.stringify(data)],{type:'application/json'});
  if(blob.size>riverShareLimit)return say(T('分享文件超过 2 MB，请分批导出。','Share exceeds 2 MB. Export fewer items at a time.'));
  download(blob,'ReLethe-'+space.title.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').slice(0,70)+'.share.json');
  close(true);
 }
 function action(key,id,button){
  switch(key){
   case 'saved-add':return editor();
   case 'saved-kind':return kind(id==='1');
   case 'saved-edit':case 'saved-tags':return editor(lookup(id),key==='saved-tags');
   case 'saved-remove':return remove(lookup(id));
   case 'saved-read':return read(lookup(id));
   case 'saved-group':group=Number(id);category='';return render();
   case 'saved-filter':{
    const tag=button.dataset.tag??null;
    category=category===tag?'':tag;return render();
   }
   case 'saved-all':{
    const boxes=Array.from(dialog.querySelectorAll('input[name="card"]')),checked=boxes.some(b=>!b.checked);
    boxes.forEach(b=>b.checked=checked);
    button.textContent=checked?T('全不选','Deselect all'):T('全选','Select all');return;
   }
  }
 }
 return {html,results,action,save,chooseFile,shareWorkspace,exportShare};
}

