(()=>{
 'use strict';
 const root=document.getElementById('alethe-river');
 const $=s=>root.querySelector(s);
 const home=$('.ar-home'), panel=$('.ar-details'), rail=$('.ar-rail');
 const search=$('.ar-search input'), capture=$('.ar-capture textarea'), time=$('.ar-time select');
 const grid=$('.ar-projects'), toast=$('.ar-toast');

 // Keep the original storage names across the rebrand so existing profiles, ideas and files stay available.
 const storeKey='alethe:creative-desk:1';
 function icon(name){return '<i data-lucide="'+name+'" aria-hidden="true"></i>'}
 function paint(){
  root.querySelectorAll('i[data-lucide]').forEach(el=>{
   const name=el.dataset.lucide;
   if(!Object.hasOwn(riverIcons,name))return;
   el.outerHTML='<svg data-lucide="'+name+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+riverIcons[name]+'</svg>';
  });
 }

 const key='alethe:creative-desk:2',dialog=$('dialog'),ids=()=>crypto.randomUUID(),now=()=>Date.now();
 const iso=(ts=now())=>{let d=new Date(ts);return new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const head=(s,n=60)=>s.length>n?s.slice(0,n)+'…':s;
 const many=(s,el=root)=>Array.from(el.querySelectorAll(s));
 const urlOf=s=>{try{const u=new URL(s);if(/^https?:$/.test(u.protocol)&&!u.username&&!u.password)return u.href}catch{}return ''};
 const mk=(a,title,data={})=>({id:ids(),a,title,summary:'',body:'',tags:[],scores:[5,5,5],created:now(),published:false,star:false,records:[],links:[],...data});
 let current='today',prev=current,tab=0,filter=0,sample=0,stored=true,timer,dirty=false,editing='',rows=[],db,priorFocus;
 let backups;
 const pendingChat=new Set();
 // Migrate the v1 records by their original indices. Never overwrite the old store.
 function upgrade(old){
  const workspaces=['小游戏创作','视频创作','论文研究'];
  const works=[
   {name:'乘鹅旅行记',kind:'gamepad-2',steps:[[10,'画出贴地飞行的关键帧','画一条地平线，标出大鹅与麦穗之间的距离。'],[25,'画三格贴地飞行分镜','画出高空、下降和掠过麦田三个瞬间，圈出最有速度感的一格。'],[60,'录两段飞行对照画面','保持速度、视角和路线相同，分别录下有麦穗和没有麦穗的画面。']]},
   {name:'真题合订工具教程',kind:'clapperboard',steps:[[10,'写一句视频开场白','先展示整理好的第一道题和解析，再用一句话说清合订工具能帮观众省下哪一步。'],[10,'写一句视频开场白','先展示整理好的第一道题和解析，再用一句话说清合订工具能帮观众省下哪一步。'],[45,'录制合订流程','从下载文件夹开始录屏，展示题目、答案的合订过程，最后翻开答案速查表。']]},
   {name:'交通流量预测论文',kind:'graduation-cap',steps:[[10,'选一组对照模型','选一个基线模型，记下模型名称和选用理由。'],[20,'列出实验控制变量','写下数据集、训练集划分、输入窗口和预测步长，圈出下一轮实验唯一要改变的变量。'],[50,'整理一张实验对照表','给基线和改进模型各留一行，列出预测步长、误差和运行时间，未完成的结果留空。']]}
  ];
  const notes=[
   {text:'近处的草一闪而过，远山却没动。',age:'3 个月前',hint:'让麦穗掠过镜头，给《乘鹅旅行记》加点速度感。',detail:'坐高铁看窗外时，近处的草一闪而过，远山却没动。',to:0,refs:[]},
   {text:'把整理好的那一页，放在第一秒。',age:'上周',hint:'录真题合订教程时，先给观众看题目和答案排在一起的样子。',detail:'工具教程先放结果，再从杂乱的下载目录开始讲。',to:1,refs:[]},
   {text:'换一个时间窗口，结论还一样吗？',age:'两周前',hint:'在交通流量预测实验里，单独比较输入窗口长度的影响。',detail:'如果换一个时间窗口，预测效果还是一样吗？这次只改一个参数。',to:2,refs:[]}
  ];
  const assets=[['麦田飞行参考.mp4','video','用于比较高空与贴地飞行时，近景移动的速度。'],['合订本示例.pdf','file-text','开场画面可以选一道题和它对应的答案。'],['实验记录表.xlsx','table-2','记录每次对照实验的数据条件和误差。']];
  if(old?.schema===1){
   workspaces.push(...old.spaces);works.push(...old.works);notes.push(...old.notes);
   old.refs.forEach((v,i)=>notes[i].refs=v);
  }
  const summaries=['骑着一只大白鹅环游世界。用 40 天飞过峡谷、麦田和海岸，再回到出发的地方。','用一页题目与解析的前后对照，演示如何自动整理历年真题。','用相同的预测步长和输入窗口，比较不同模型对早晚高峰的预测效果。'];
  const ideas=works.map((w,i)=>mk(i<3?i:w.area,w.name,{id:'w'+i,summary:summaries[i]||w.steps[0][1],body:i===0?'试试把飞行高度交给玩家。贴地时让麦穗扫过镜头，飞到高空才能看清下一座岛。':'',steps:w.steps,created:now()-i*86400000,tags:[['独立游戏','飞行体验'],['工具教程','录屏'],['交通预测','对照实验']][i]||[],links:i<3?['f'+i]:[]}));
  notes.forEach((n,i)=>{
   ideas.push(mk(-1,head(n.text,65),{id:'n'+i,summary:n.hint||'',body:n.detail||n.text,created:n.created||now()-([90,7,14][i]||0)*86400000,age:n.age,to:n.to==null?'':'w'+n.to,star:old?.saved?.includes(i)||false,url:urlOf(n.text)}));
   for(const j of n.refs||[])if(ideas[j])ideas[j].links.push('n'+i);
  });
  const files=assets.map(([title,glyph,body],i)=>({id:'f'+i,kind:'example',a:i,title,glyph,body}));
  return {schema:2,lang:'en',spaces:workspaces.map((title,i)=>({title,icon:['gamepad-2','clapperboard','graduation-cap'][i]||'layers',desc:['轻量小游戏、玩法原型与变现思路','视频选题、脚本与剪辑思路','研究问题、参考文献与实验记录'][i]||''})),ideas,files,stats:[],chats:{},finished:old?.finished||[],time:old?.time||'25',draft:old?.draft||'',settings:{}};
 }
 const blankDesk=()=>({schema:2,lang:'en',spaces:[],ideas:[],files:[],stats:[],chats:{},finished:[],time:'25',draft:'',settings:{}});
 try{
  db=JSON.parse(localStorage.getItem(key));
  if(db?.schema!==2){
   const old=JSON.parse(localStorage.getItem(storeKey));
   db=old?.schema===1?upgrade(old):blankDesk();
  }
 }catch{db=blankDesk();stored=false}
 function localize(lang){
  db.lang=lang==='zh'?'zh':'en';
  if(db.ideas.some(x=>/^[wn][0-2]$/.test(x.id))||db.files.some(f=>f.kind==='example'))riverLanguage(db,db.lang,upgrade());
  document.title=riverProduct(db.lang);
  root.lang=document.documentElement.lang=db.lang==='zh'?'zh-CN':'en';
 }
 localize(db.lang);
 const T=(zh,en)=>db.lang==='zh'?zh:en;
 const area=()=>current.startsWith('space')?Number(current.slice(5)):-1;
 const visible=x=>!x.trash&&inView(x);
 const active=()=>db.ideas.filter(visible),files=()=>db.files.filter(visible);
 const all=()=>[...db.ideas,...db.files],live=id=>all().find(x=>x.id===id&&visible(x));
 const pool=()=>active().filter(x=>x.a<0),projects=()=>active().filter(x=>x.a>=0),archive=()=>files().filter(x=>x.kind==='archive'),pending=()=>archive().filter(x=>x.a<0);
 const spaceName=a=>db.spaces[a]?.title||T('灵感池','Inbox'),spaceGlyph=a=>db.spaces[a]?.icon||'lightbulb';
 const full=a=>spaceName(a)==='小游戏创作'&&spaceGlyph(a)==='gamepad-2'?T('小游戏创作想法','Game ideas'):spaceName(a);
 const links=x=>x.links.map(live).filter(Boolean),parents=x=>active().filter(y=>y.links.includes(x.id));
 const score=x=>(x.scores.reduce((a,b)=>a+b,0)/3).toFixed(1);
 const B=(act,label,g='',cls='')=>`<button type="button" data-open="${act}" class="btn ${cls}">${g?icon(g):''}${esc(label)}</button>`;
 const primary=(act,l,g)=>B(act,l,g,'solid');
 const submit=(l=T('保存','Save'))=>`<button type="submit" class="btn solid">${esc(l)}</button>`;
 const cancel=()=>B('close',T('取消','Cancel'));
 const mini=(act,l,g,on=false)=>`<button type="button" data-open="${act}" title="${esc(l)}" aria-label="${esc(l)}" class="ar-iconbtn ${on?'marked':''}">${icon(g)}</button>`;
 const val=(f,name)=>f.elements.namedItem(name)?.value.trim()||'';
 const field=(l,n,v='',p='',attr='')=>`<label class="field">${esc(l)}<input name="${n}" value="${esc(v)}" placeholder="${esc(p)}" ${attr}></label>`;
 const memo=(l,n,v='',p='',r=3)=>`<label class="field">${l}<textarea rows="${r}" name="${n}" placeholder="${esc(p)}">${esc(v)}</textarea></label>`;
 const opts=(list,v)=>list.map(([id,l])=>`<option value="${esc(id)}" ${String(id)===String(v)?'selected':''}>${esc(l)}</option>`).join('');
 const pick=(label,name,list,v)=>`<label class="field">${label}<select name="${name}">${opts(list,v)}</select></label>`;
 const spaceOpts=()=>listSpaces().map(({i})=>[i,full(i)]);
 const owner=(a,mode='pool')=>pick(T('所属工作台','Workspace'),'a',[...(mode==='required'?[]:[[-1,mode==='file'?T('不确定分类（进待确认清单）','Unassigned · To review'):spaceName(-1)]]),...spaceOpts()],a);
 const segment=(k,items,i)=>`<div class="seg">${items.map((l,j)=>`<button type="button" data-open="${k}:${j}" aria-pressed="${j===i}">${l}</button>`).join('')}</div>`;
 const title=(l,desc='',g='')=>`<header class="page-title">${g?'<span>'+icon(g)+'</span>':''}<h1>${esc(l)}</h1>${desc?'<p>'+esc(desc)+'</p>':''}</header>`;
 const help=s=>`<p class="hint">${esc(s)}</p>`;
 const empty=(txt,g='lightbulb',extra='')=>`<div class="empty">${icon(g)}<p>${esc(txt)}</p>${extra}</div>`;
 const box=(l,html,g='',extra='')=>`<section class="sheet">${l?`<div class="sheet-head"><h2>${g?icon(g):''}${esc(l)}</h2>${extra}</div>`:''}${html}</section>`;
 const ext=url=>urlOf(url)?`<a class="btn" href="${esc(urlOf(url))}" target="_blank" rel="noopener noreferrer">${esc(new URL(url).hostname)}${icon('arrow-up-right')}</a>`:'';
 function persist(){
  try{
   const prior=localStorage.getItem(key);
   if(backups&&!backups.maySave(prior))return false;
   const raw=JSON.stringify(db);
   if(prior!==raw){localStorage.setItem(key,raw);backups?.changed()}
   stored=true;
  }catch{stored=false}
  return stored;
 }
 function say(msg){
  clearTimeout(timer);const t=dialog.open?$('.alert'):toast;
  t.textContent=stored?msg:T('浏览器存储不足或不可用，请先导出备份。','Storage unavailable. Export a backup.');t.hidden=false;
  timer=setTimeout(()=>t.hidden=true,3400);
 }
 function menu(v){rail.classList.toggle('ar-expanded',v);$('.ar-mobile').setAttribute('aria-expanded',v);$('.ar-mobile').setAttribute('aria-label',v?T('收起导航','Close menu'):T('打开导航','Open menu'))}
 // The same seven links are reused in the full sidebar, icon-only rail and mobile menu.
 const toolTip=(()=>{
  const links=$('.more-nav'),strip=$('.tool-strip'),tip=$('#rail-tip'),scroll=$('.nav-scroll');
  let anchor=null;
  function hide(){
   if(anchor)anchor.removeAttribute('aria-describedby');
   anchor=null;tip.hidden=true;
  }
  function show(b){
   if(!b||!desktopRail.matches||dialog.open)return;
   hide();anchor=b;
   tip.textContent=b.getAttribute('aria-label');
   if(b.dataset.count!=null){
    const badge=document.createElement('span');badge.textContent=b.dataset.count;tip.append(badge);
   }
   b.setAttribute('aria-describedby',tip.id);
   tip.hidden=false;
   const r=b.getBoundingClientRect(),h=tip.offsetHeight;
   tip.style.left=Math.round(rail.getBoundingClientRect().left+(root.hasAttribute('data-folded')?rail.offsetWidth:0)+8)+'px';
   tip.style.top=Math.round(Math.max(6,Math.min(innerHeight-h-6,r.top+(r.height-h)/2)))+'px';
  }
  function place(compact,desktop){
   // Folding never moves workspace shortcuts into the tool strip.
   const parent=desktop?strip:scroll;
   if(compact||links.parentElement!==parent)hide();
   if(links.parentElement!==parent)parent.append(links);
  }
  links.addEventListener('pointerover',e=>{
   const b=e.target.closest('.tool-link');
   if(e.pointerType!=='touch'&&b&&b!==anchor)show(b);
  });
  links.addEventListener('pointerout',e=>{if(anchor&&!anchor.contains(e.relatedTarget))hide()});
  links.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))show(e.target.closest('.tool-link'))});
  links.addEventListener('focusout',hide);
  links.addEventListener('pointerdown',hide);
  window.addEventListener('scroll',hide,{capture:true,passive:true});
  window.addEventListener('resize',hide);
  window.addEventListener('blur',hide);
  return {hide,place,visible:()=>!tip.hidden};
 })();
 function nav(){
  floating.sync();
  labelSplitter();syncFold();
  const item=([k,g,l,n])=>`<button type="button" class="ar-nav" data-open="${k}" title="${esc(l)}" aria-label="${esc(l)}" ${current===k?'aria-current="page"':''}>${icon(g)}<span>${esc(l)}</span>${n==null?'':`<span class="ar-count">${n}</span>`}</button>`;
  $('.ar-tabs').innerHTML=item(['today','house',T('今天','Today')])+item(['assets','folder-closed',T('素材库','Materials')])+item(['blocks','blocks','UI Blocks'])+
   item(['saved','bookmark',T('收藏','Favorites')])+
   item(['reviews','book-heart',T('书影音评论库','Reviews')]);
  closePopup();
  const spaces=listSpaces(),pinned=spaces.filter(({s})=>s.pinnedAt),others=spaces.filter(({s})=>!s.pinnedAt);
  $('#pin-title').textContent=T('置顶','Pinned');
  const picker=$('.pin-pick');
  picker.hidden=!others.length;
  picker.setAttribute('aria-label',picker.title=T('选择置顶仓库','Pin a workspace'));
  picker.querySelector('span').textContent=pinned.length?'':T('选择仓库','Pin a workspace');
  $('#pinned-spaces').innerHTML=pinned.map(workspaceRow).join('');
  $('#regular-spaces').innerHTML=others.map(workspaceRow).join('')||
    '<button class="empty-workspaces" type="button" data-open="new">'+icon('plus')+T('新建仓库','Create a workspace')+'</button>';
  $('#work-title').textContent=T('我的工作台','Workspaces');
  const focusedTool=$('.more-nav .tool-link:focus-visible')?.dataset.open;
  toolTip.hide();
  $('.more-nav').setAttribute('aria-label',T('更多','More'));
  $('.strip-brand').setAttribute('aria-label',T('ReLethe 首页','ReLethe home'));
  models.renderRail();
  $('.more-nav').innerHTML=[
   ['notes','lightbulb',spaceName(-1),pool().length],['calendar','calendar-days',T('日历','Calendar')],['archive','archive',T('归档库','Archive'),archive().length],['pending','circle-help',T('待确认清单','To review'),pending().length],
   ['clean','brush-cleaning',T('清理空间','Clean up')],['index','link',T('索引关联','Connections')],['stats','chart-column',T('全量数据评估','All analytics')]
  ].map(([k,g,l,n])=>`<button type="button" class="tool-link" data-open="${k}" aria-label="${esc(l)}" ${current===k?'aria-current="page"':''} ${n==null?'':'data-count="'+n+'" aria-description="'+n+'"'}>${icon(g)}<span>${esc(l)}</span></button>`).join('');
  if(focusedTool) $('.more-nav .tool-link[data-open="'+focusedTool+'"]')?.focus({preventScroll:true});
  renderIdentity();
  search.placeholder=T('搜索','Search');capture.placeholder=T('随手记下一个灵感，或粘贴链接…','Capture an idea or paste a link…');
  $('.attach span').textContent=T('选择文件','Select files');
  const dest=$('.dest select');dest.innerHTML=opts([[-1,spaceName(-1)],...spaceOpts()],dest.value||-1);$('.dest span').textContent=spaceName(+dest.value);
  $('.ar-brand').setAttribute('aria-label',T('ReLethe 首页','ReLethe home'));
  $('.ar-brand').title=T('让流入忘川的灵感逆流而归。','Let ideas drift back from the river of forgetfulness.');
  document.querySelector('meta[name="description"]').content=$('.ar-brand').title;
  $('.ar-mobile').setAttribute('aria-label',rail.classList.contains('ar-expanded')?T('收起导航','Close menu'):T('打开导航','Open menu'));
  $('.ar-navigation').setAttribute('aria-label',T('洄川导航','ReLethe navigation'));
  $('.ar-highlight').setAttribute('aria-label',T('从旧灵感找到新用途','Rediscover an idea'));
 }
 const timePresets=['10','25','60'];
 const validMinutes=n=>Number.isSafeInteger(n)&&n>0;
 db.time=validMinutes(Number(db.time))?String(Number(db.time)):'25';
 const timeLabel=n=>T('我有 '+n+' 分钟','I have '+n+' min');
 function renderTime(){
  const values=timePresets.includes(db.time)?timePresets:[...timePresets,db.time];
  time.innerHTML=opts([...values.map(n=>[n,timeLabel(n)]),['custom',T('自定义','Custom')]],db.time);
  time.setAttribute('aria-label',T('按可用时间筛选下一步','Choose available time'));
  $('.ar-time-label').textContent=timeLabel(db.time);
 }
 function customTime(){
  // Keep the committed option selected even if the dialog is dismissed.
  time.value=db.time;
  const previous=timePresets.includes(db.time)?'':db.time;
  modal(icon('clock-3')+T('自定义时间','Custom time'),'custom-time',
    `<div class="minute-entry"><input aria-label="${T('分钟数','Minutes')}" name="minutes" inputmode="numeric" enterkeyhint="done" aria-describedby="minute-error" autofocus placeholder="${T('输入分钟数','Enter minutes')}" value="${previous}"><span>${T('分钟','min')}</span></div>
     <p class="minute-error" id="minute-error" role="alert" hidden></p>`,
    cancel()+submit(T('确定','Confirm')),'time-dialog');
  dialog.querySelector('[name=minutes]').select();
 }
 function setTime(n){
  db.time=String(n);
  if(dialog.open)close(true);
  persist();renderHome();paint();
  if(!stored)say('');
 }
 function saveCustomTime(f){
  const input=f.elements.minutes,raw=input.value.trim().replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248));
  if(!/^[0-9]+$/.test(raw)||!validMinutes(Number(raw))){
   const error=$('#minute-error');
   error.textContent=T('请输入大于 0 的整数分钟数。','Enter a positive whole number of minutes.');
   error.hidden=false;input.setAttribute('aria-invalid','true');input.focus();input.select();return;
  }
  setTime(Number(raw));
 }
 // Match actual step lengths so custom durations work across all workspaces.
 function matchingStep(x){
  const budget=Number(db.time);
  return x.steps?.reduce((best,step)=>step[0]<=budget&&(!best||step[0]>best[0])?step:best,null);
 }
 function getStep(x){
  if(x.plan)return [x.plan.minutes,x.plan.title,''];
  const step=matchingStep(x);
  if(step)return step;
  const budget=Number(db.time);
  if(budget<10)return [budget,T('记下一句话','Write one sentence'),T('写下这个想法最吸引你的地方。','Note what interests you most about this idea.')];
  return [10,T('写下接下来的一步','Plan the next step'),T('在制作记录里写下最先要做的事。','Add the first step to your log.')];
 }
 const taskKey=x=>(/^w\d+$/.test(x.id)?x.id.slice(1):x.id)+'~'+getStep(x)[1];
 const isDone=x=>db.finished.includes(taskKey(x));
 const recalls=()=>[...pool().filter(x=>!/^n\d+$/.test(x.id)).sort((a,b)=>(b.updatedAt||b.created)-(a.updatedAt||a.created)),...active().filter(x=>/^n\d+$/.test(x.id))];
 // Example data is only loaded by explicit request from an empty desk.
 const pristine=()=>!db.spaces.length&&!db.ideas.length&&!db.files.length&&!db.stats.length;
 function loadExamples(){
  if(!pristine())return;
  const demo=upgrade();
  db.spaces=demo.spaces;db.ideas=demo.ideas;db.files=demo.files;localize(db.lang);
  sample=0;persist();render();
  say(T('已载入 3 个示例仓库。','Loaded three sample workspaces.'));
 }
 function artwork(g){
  const type=spaceIcons().some(([key])=>key===g)?g:'layers';
  const model=$('#art-'+type);
  if(model?.content)return model.innerHTML;
  return `<svg class="workspace-art" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><use href="#art-${type}"/></svg>`;
 }
 // Pick one next step per live workspace, then rank the workspaces.
 function homeWorkspaces(){
  const best=new Map(),counts=new Map();
  const order=(a,b)=>a.finished-b.finished||a.over-b.over||b.pinned-a.pinned||b.updated-a.updated||a.i-b.i;
  for(const x of projects()){
   const i=x.a;
   counts.set(i,(counts.get(i)||0)+1);
   const item={i,x,finished:Number(!!x.published||isDone(x)),
    over:Number(x.plan?x.plan.minutes>Number(db.time):!!x.steps&&!matchingStep(x)),
    updated:x.updatedAt||x.created||0,pinned:db.spaces[i].pinnedAt||0};
   if(!best.has(i)||order(item,best.get(i))<0)best.set(i,item);
  }
  return listSpaces().map(({s,i})=>({
   ...(best.get(i)||{i,x:null,finished:1,over:0,pinned:s.pinnedAt||0,updated:s.created||0}),
   count:counts.get(i)||0,s
  })).sort(order).slice(0,3);
 }
 // Only offer starter templates when no workspace is available. A click opens
 // the normal editor and nothing is created until the user saves it.
 function starterSpaces(){
  return [
   {icon:'pen-line',title:T('写作灵感','Writing'),desc:T('收集故事片段、人物设定和文章选题。','Collect story fragments, character notes and writing ideas.')},
   {icon:'clapperboard',title:T('影音创作','Video & audio'),desc:T('整理拍摄灵感、脚本分镜和声音素材。','Organize footage ideas, storyboards and audio references.')},
   {icon:'graduation-cap',title:T('学习研究','Study & research'),desc:T('归纳阅读笔记、参考文献和研究问题。','Organize reading notes, references and research questions.')}
  ];
 }
 function workspaceTile({s,i,x,count},starter){
  const main=starter?'starter:'+i:'space'+i;
  const open=starter?T('用此模板创建','Use template'):T('打开仓库','Open workspace');
  const next=x?getStep(x):null;
  const extra=x?(x.plan||x.steps?next[1]:x.summary||x.body||x.url||''):'';
  const text=x?x.title+(extra&&extra!==x.title?' · '+extra:''):s.desc||T('记下这个仓库的第一个想法。','Add the first idea in this workspace.');
  const countLabel=T(count+' 个想法',count+(count===1?' idea':' ideas'));
  const done=x&&(x.published||isDone(x));
  const meta=!x?'':done?icon('circle-check')+(x.published?T('已发布','Published'):T('已完成','Done')):icon('clock-3')+next[0]+T(' 分钟',' min');
  const sub=x?(done?T('查看想法','View idea'):T('继续创作','Continue')):T('新建想法','New idea');
  return `<article class="ar-project workspace-pick">
    <button type="button" class="tile-title" data-open="${main}" title="${esc(open+' · '+s.title)}">
     <span class="tile-art" aria-hidden="true">${artwork(s.icon)}</span><strong dir="auto">${esc(s.title)}</strong>
     ${s.pinnedAt?icon('pin'):''}${starter?'':'<small>'+countLabel+'</small>'}
    </button>
    <p class="ar-task" dir="auto">${esc(head(text,160))}</p>
    <div class="tile-foot">
     ${starter?'<span class="pick-create">'+icon('plus')+open+'</span>':`<span>${meta}</span>
     <button type="button" data-open="${x?'edit:'+x.id:'first-idea:'+i}" title="${esc(sub+' · '+(x?.title||s.title))}">${sub}${icon('chevron-right')}</button>`}
    </div>
   </article>`;
 }
 function renderShortcuts(){
  for(const [cls,title,caption] of [
   ['.import-notes',T('导入灵感碎片','Import notes'),T('从本地笔记中提取','From local notes')],
   ['.import-link',T('导入链接','Import link'),T('收藏网页或视频','Web pages and videos')]
  ]){
   const el=$(cls);
   el.setAttribute('aria-label',title);
   el.querySelector('strong').textContent=title;
   el.querySelector('.import-caption').textContent=caption;
  }
  $('#draft-title').textContent=T('新建想法','New idea');
  $('.draft-edit').title=T('在完整编辑器中打开','Open full editor');
  capture.setAttribute('aria-label',T('添加灵感','Capture an idea'));
  $('.dest select').setAttribute('aria-label',T('保存位置','Save to'));
  $('.ar-send').setAttribute('aria-label',T('保存灵感','Save idea'));
  $('.home-more [data-open=saved] span').textContent=T('收藏','Favorites');
  $('.home-more [data-open=all] span').textContent=T('全部项目','All projects');
 }
 function renderHome(){
  renderTime();
  const list=recalls();sample=sample%list.length||0;
  const n=list[sample],target=live(n?.to);
  refreshTools();
  const first=pristine(),start=first||!n&&!listSpaces().length;
  const welcome=first||!n&&active().length===0;
  $('.ar-kicker').childNodes[1].textContent=welcome?T('灵感工作台','Inspiration Workbench'):T('灵感回顾','Rediscover');
  $('.ar-age').textContent=welcome?'ReLethe':n?n.age||iso(n.created):T('今天','Today');
  $('.ar-copy h2').textContent=welcome?T('从第一个想法开始','Start with your first idea'):n?n.title:T('刚才想到了什么？','What came to mind?');
  $('.ar-copy h2').title=n?.title||'';
  $('.ar-copy p').textContent=welcome?(start?T('创建第一个工作台，收集想法、整理素材、记录创作过程。','Start a workspace for your ideas, materials and creative process.'):T('写下第一个想法，给它添加标签和参考素材。','Add your first idea, then choose tags and materials.')):n?head(n.summary||n.body||T('把这个想法放进正在做的项目。','Add this to a project.'),72):T('先存进灵感池，随时再回来整理。','Save a thought for later.');
  const action=$('.ar-actions .ar-primary');
  action.dataset.open=start?'new':!n?'idea':!projects().length?'edit:'+n.id:'use';
  action.innerHTML='<span>'+(start?T('新建工作台','New workspace'):!n?T('新建想法','New idea'):!projects().length?T('查看灵感','Open note'):target?.links.includes(n.id)?T('查看项目','View project'):T('用到项目里','Use in project'))+'</span>'+icon(!n?'plus':'link-2');
  const swap=$('.ar-swap');
  swap.dataset.open=first?'examples':'swap';
  swap.hidden=!first&&list.length<2;
  swap.innerHTML=icon(first?'layers':'refresh-cw')+(first?T('载入示例','Load examples'):T('换一条','Shuffle'));
  calendar.drawPreview();
  renderShortcuts();
  const items=homeWorkspaces(),starter=items.length===0;
  $('#recommended-title').textContent=starter?T('推荐仓库模板','Workspace templates'):T('推荐仓库','Recommended workspaces');
  const cards=starter?starterSpaces().map((s,i)=>({s,i})):items;
  grid.dataset.size=cards.length;
  grid.innerHTML=cards.map(card=>workspaceTile(card,starter)).join('');
 }

 const badge=x=>`<span class="badge ${x.published?'pub':''}">${x.published?T('已发布','Published'):T('未发布','Unpublished')}</span>`;
 const pub=x=>x.published?T('撤回发布','Unpublish'):T('发布','Publish');
 const pubMsg=x=>x.published?T('已在工作台内标为已发布，未发送到外部平台。','Marked published locally. Nothing posted online.'):T('已改为未发布','Unpublished');
 function cards(list,msg=''){
  if(!list.length)return empty(msg||T('还没有想法卡片，点上方按钮新建或导入碎片。','Create an idea or import your first note.'));
  return `<div class="ideas">${list.map(x=>`<article class="idea-card">
   <button type="button" class="content" data-open="edit:${x.id}">
    <span class="line">${badge(x)}<time>${iso(x.created)}</time></span>
    <strong>${esc(x.title)}</strong><span class="summary">${esc(x.summary||x.body||x.url)}</span>
    <span class="chips">${x.tags.slice(0,3).map(t=>tagChip(t)).join('')}${x.tags.length>3?'<span>+'+(x.tags.length-3)+'</span>':''}</span>
   </button><div class="line card-footer"><span class="score" title="${T('判断指标','Score')}">${icon('chart-column')}<span>${T('判断指标','Score')}</span><b>${score(x)}</b></span>
    <div class="row-actions">
     ${mini('star:'+x.id,x.star?T('取消收藏','Unsave'):T('收藏灵感','Save idea'),'star',x.star)}
     ${mini('edit:'+x.id,T('想法详情','Idea details'),'list')}
     ${x.a<0?mini('move:'+x.id,T('归入工作台','Move to workspace'),'folder-input'):mini('publish:'+x.id,pub(x),x.published?'undo-2':'check')}
     ${mini('trash:'+x.id,T('移入回收站','Move to trash'),'trash-2')}
    </div></div></article>`).join('')}</div>`;
 }
 function ideaList(list,filters=true){
  const shown=list.filter(x=>!filters||!filter||x.published===(filter===1));
  return `<div class="toolbar">${primary('idea',T('新建想法','New idea'),'plus')}${B('import',T('导入灵感碎片','Import notes'))}${B('url',T('导入链接','Import link'))}
    ${filters?segment('filter',[T('全部','All'),T('已发布','Published'),T('未发布','Unpublished')],filter):''}
    <span class="count">${shown.length} / ${list.length}</span></div>`+cards(shown,filter?T('暂无符合筛选条件的想法。','No matching ideas.'):'');
 }
 const workspaceTitle=a=>title(full(a),db.spaces[a].desc);
 function workspace(a){
  const tabs=[[0,T('想法','Ideas'),'lightbulb'],[4,T('思路笔记','Notes'),'notebook-pen']];
  if(a>=0)tabs.push([1,T('AI 对话','AI chat'),'message-circle'],[2,T('参考文献','References'),'book-open'],[3,T('数据评估','Analytics'),'chart-column']);
  const heading=a>=0?workspaceTitle(a):title(spaceName(-1),T('未确认关联的灵感碎片会先落在这里，随时可以归入工作台。','Capture unassigned ideas here and move them into a workspace at any time.'));
  const body=tab===4?books.html(a):tab===1?chatPage(a):tab===2?refsPage(a):tab===3?metricsPage(a):ideaList(active().filter(x=>x.a===a),a>=0);
  return heading+`<div class="subnav">${tabs.map(([i,l,g])=>`<button type="button" aria-pressed="${tab===i}" data-open="tab:${i}">${icon(g)}${l}</button>`).join('')}</div>`+body;
 }
 function modal(label,mode,html,foot=cancel()+submit(),cls='',id='',extras={}){
  closePopup();
  if(!dialog.open)priorFocus=document.activeElement;
  dirty=false;editing=id;dialog.className='desk-ui '+cls;
  dialog.innerHTML=`<form data-mode="${mode}" autocomplete="off"><header class="modal-head"><h2 id="modal-label">${label}</h2>${extras.head||''}${mini('close',T('关闭','Close'),'x')}</header>${extras.top||''}<div class="modal-body">${html}</div><p class="alert" role="status" hidden></p><footer>${foot}</footer></form>`;
  paint();if(!dialog.open)dialog.showModal();document.body.classList.add('modal-open');
  (dialog.querySelector('[autofocus]')||dialog.querySelector('header button')).focus({preventScroll:true});
  $('.modal-body').scrollTop=0;
 }
 function close(force=false){
  if(!dialog.open)return;
  if(!force&&dialog.querySelector('form[data-busy]'))return false;
  if(dirty&&!force&&!confirm(T('放弃尚未保存的修改？','Discard unsaved changes?')))return false;
  if(dialog.querySelector('[data-mode=vault-restore]'))backups.cancel();
  if(dialog.querySelector('[data-mode=version]'))versions.cancel();
  if(dialog.querySelector('[data-mode^="ub-"]'))blocks.dispose();
  dialog.querySelector('form')?.pictures?.dispose();
  libraryImages.dispose(dialog);
  dropPreview();dialog.close();dialog.innerHTML='';dirty=false;editing='';rows=[];document.body.classList.remove('modal-open');
  if(priorFocus?.isConnected)priorFocus.focus({preventScroll:true});
 }
 function finish(msg,route=''){persist();close(true);if(route)go(route);else render();say(msg)}
 const destPage=a=>a<0?'notes':'space'+a;
 function suggest(x){
  return riverSuggestedTags([x.title,x.summary,x.body].join(' '),db.lang,x.url?new URL(x.url).hostname:spaceName(x.a));
 }
 const criteria=()=>[T('可行性','Feasibility'),T('价值感','Value'),T('传播性','Reach')];
 function scores(x){
  return `<div class="scorebox"><div class="sheet-head"><h3>${icon('ruler')}${T('判断指标','Criteria')}</h3><span id="avg">${score(x)} / 10</span></div>${criteria().map((label,i)=>`<label class="meter"><span>${label}</span><input type="range" min="0" max="10" step="1" name="score${i}" value="${x.scores[i]}"><output>${x.scores[i]}</output></label>`).join('')}</div>`;
 }
 // Preserve the string tags in old cards. A color belongs to a keyword across the desk.
 const tones=[['blue','蓝色','Blue'],['mint','薄荷绿','Mint'],['purple','紫色','Purple'],['amber','琥珀色','Amber'],['rose','玫红色','Rose'],['cyan','青色','Cyan'],['orange','橙色','Orange'],['indigo','靛蓝色','Indigo']];
 const fold=text=>String(text||'').normalize('NFKC').trim().toLowerCase();
 const cleanTag=text=>String(text||'').trim().replace(/^[#＃]+/,'').trim();
 const tagKey=text=>fold(cleanTag(text));
 const defaultTone=key=>tones[Array.from(key).reduce((n,c)=>(31*n+c.codePointAt(0))>>>0,7)%tones.length][0];
 const validTone=t=>tones.some(([id])=>t===id);
 const tagColors=new Map((db.tagLibrary||[]).filter(t=>validTone(t.color)).map(t=>[tagKey(t.name),t.color]));
 const colorFor=name=>tagColors.get(tagKey(name))||defaultTone(tagKey(name));
 const tagChip=(name,tone=colorFor(name))=>`<span class="tag-chip" data-tone="${tone}" title="${esc(name)}">${esc(name)}</span>`;
 function uniqueTags(tags){
  const names=new Map();
  for(const t of tags||[]){
   const k=tagKey(t);
   if(k&&!names.has(k))names.set(k,cleanTag(t));
  }
  return names;
 }
 function tagCounts(ideas){
  const counts=new Map();
  for(const idea of ideas)for(const [key,name] of uniqueTags(idea.tags)){
   if(!counts.has(key))counts.set(key,{name,key,n:0});
   counts.get(key).n++;
  }
  return [...counts.values()].sort((a,b)=>b.n-a.n);
 }

 // Ideas, reviews, shared libraries and saved resources share one tag palette.
 let pickerDraft;
 function startTags(x){
  const options=uniqueTags([...x.tags,...tagCounts([...active(),...db.savedLibraries,...(db.resources||[]),...(db.reviews||[])]).map(t=>t.name),...(db.tagLibrary||[]).map(t=>t.name)]);
  pickerDraft={options,selected:uniqueTags(x.tags),changes:new Map(),touched:false,editKey:'',tone:tones[options.size%tones.length][0]};
 }
 const draftColor=k=>pickerDraft.changes.get(k)||colorFor(k);
 function commitTags(draft=pickerDraft){
  if(!draft.changes.size)return;
  const items=new Map((db.tagLibrary||[]).map(t=>[tagKey(t.name),t]));
  for(const [key,color] of draft.changes){
   items.set(key,{name:draft.options.get(key),color});
   tagColors.set(key,color);
  }
  db.tagLibrary=[...items.values()];
 }
 function tagHead(){
  return `<button type="button" id="pick-tags" data-open="tag-menu" aria-expanded="false" aria-controls="tag-panel">
   <span id="tag-dots" aria-hidden="true"></span>${T('选择标签','Select tags')}${icon('chevron-down')}</button>
   <section id="tag-panel" aria-label="${T('选择标签','Select tags')}" hidden>
    <div class="search-field">${icon('search')}<input id="tag-search" aria-label="${T('搜索或新建标签','Find or create a tag')}" placeholder="${T('搜索或新建标签','Find or create a tag')}" maxlength="60" autocomplete="off"></div>
    <div id="tag-builder"></div><div id="tag-options"></div>
    <div class="tag-foot"><small id="tag-count"></small>${B('tag-close',T('完成','Done'),'','quiet')}</div>
   </section>`;
 }
 function tagPreview(){
  const names=[...pickerDraft.selected.values()];
  const bar=$('#saved-tags');
  if(bar){
   bar.innerHTML=names.map(n=>`<button type="button" class="picked-tag" data-open="tag-remove" data-tag="${esc(tagKey(n))}" aria-label="${esc(T('移除标签 ','Remove tag ')+n)}" data-tone="${draftColor(tagKey(n))}"><span>${esc(n)}</span>${icon('x')}</button>`).join('')+
     B('tag-menu',names.length?T('添加','Add'):T('添加标签','Add tags'),'plus','quiet');
   paint();
  }
  $('#tag-dots').innerHTML=names.slice(0,3).map(n=>`<i data-tone="${draftColor(tagKey(n))}"></i>`).join('');
  $('#pick-tags').title=names.join('、')||T('选择标签','Select tags');
  $('#tag-count').textContent=T('已选 '+names.length+' 个标签',names.length+' selected');
 }
 function drawTagMenu(){
  const p=pickerDraft,name=cleanTag($('#tag-search').value),query=tagKey(name);
  const create=!!query&&!p.options.has(query)&&!p.editKey;
  const selected=p.editKey?draftColor(p.editKey):p.tone;
  $('#tag-builder').innerHTML=create||p.editKey?
   `<div class="tag-palette">
     <div class="tag-color-title">${p.editKey?tagChip(p.options.get(p.editKey),selected):tagChip(name,selected)}
     ${p.editKey?mini('tag-color-close',T('返回标签列表','Back to tags'),'x'):B('tag-create',T('新建并选择','Create and select'),'plus','quiet')}</div>
     <div class="swatches" role="group" aria-label="${T('选择颜色','Choose a color')}">${tones.map(([k,zh,en])=>
       `<button type="button" data-open="tag-tone:${k}" data-tone="${k}" title="${T(zh,en)}" aria-label="${T(zh,en)}" aria-pressed="${k===selected}">${k===selected?icon('check'):''}</button>`).join('')}</div>
    </div>`:'';
  const options=[...p.options].filter(([k])=>k.includes(query));
  $('#tag-options').innerHTML=options.map(([k,n])=>{
   const label=T('修改「'+n+'」颜色','Change color of '+n);
   return `<div class="tag-option"><button type="button" data-open="tag-toggle" data-tag="${esc(k)}" aria-pressed="${p.selected.has(k)}">
    ${tagChip(n,draftColor(k))}${p.selected.has(k)?icon('check'):''}</button>
    <button type="button" class="ar-iconbtn" data-open="tag-color" data-tag="${esc(k)}" title="${esc(label)}" aria-label="${esc(label)}">${icon('palette')}</button></div>`;
  }).join('')||(!query?help(T('在上方输入关键词，新建第一个标签。','Enter a keyword above to create a tag.')):'');
  tagPreview();paint();
 }
 function togglePicker(show,focus=true){
  const box=$('#tag-panel');if(!box)return;
  box.hidden=!show;$('#pick-tags').setAttribute('aria-expanded',String(show));
  if(show){
   box.style.setProperty('--tag-left',$('#pick-tags').offsetLeft+'px');
   pickerDraft.editKey='';$('#tag-search').value='';drawTagMenu();
   $('#tag-options').scrollTop=0;$('#tag-search').focus();
  }else if(focus)$('#pick-tags').focus({preventScroll:true});
 }
 function tagAction(action,b,id){
  const p=pickerDraft,input=$('#tag-search'),k=b.dataset.tag;
  if(action==='tag-menu')return togglePicker($('#tag-panel').hidden);
  if(action==='tag-close')return togglePicker(false);
  if(action==='tag-remove'){p.selected.delete(k);dirty=true;tagPreview();return}
  if(action==='tag-toggle'){
   if(p.selected.has(k))p.selected.delete(k);else p.selected.set(k,p.options.get(k));
   p.touched=dirty=true;
   b.setAttribute('aria-pressed',String(p.selected.has(k)));
   b.innerHTML=tagChip(p.options.get(k),draftColor(k))+(p.selected.has(k)?icon('check'):'');
   paint();tagPreview();return;
  }
  if(action==='tag-color')p.editKey=p.editKey===k?'':k;
  if(action==='tag-color-close')p.editKey='';
  if(action==='tag-tone'&&validTone(id)){
   if(p.editKey){p.changes.set(p.editKey,id);dirty=true}
   else p.tone=id;
  }
  if(action==='tag-create'){
   const name=cleanTag(input.value),key=tagKey(name);
   if(!key||p.options.has(key))return;
   p.options=new Map([[key,name],...p.options]);p.selected.set(key,name);p.changes.set(key,p.tone);
   p.touched=dirty=true;
   p.tone=tones[(tones.findIndex(([c])=>c===p.tone)+1)%tones.length][0];
   input.value='';p.editKey='';$('#tag-options').scrollTop=0;
  }
  drawTagMenu();
  if(action==='tag-tone')$('#tag-builder [aria-pressed=true]').focus({preventScroll:true});
  else if(p.editKey)$('#tag-builder [aria-pressed=true]').focus();
  else input.focus();
 }
 const record=(r={})=>`<div class="record">
   <div class="line step-label"><strong></strong>${B('remove-step',T('删除步骤','Delete step'),'trash-2','quiet')}</div>
   ${field(T('步骤名称','Step name'),'step',r.name,T('例如，绘制第一版分镜','Step title'))}
   ${memo(T('制作过程','Process'),'process',r.body,T('记录操作、工具和结果','Instructions and outcome'),3)}
  </div>`;
 function numberSteps(){
  const steps=many('.record',dialog);
  steps.forEach((s,i)=>s.querySelector('strong').textContent=T('步骤 '+(i+1),'Step '+(i+1)));
  $('#log-empty').hidden=!!steps.length;
 }
 function ideaTabs(){
  return `<div role="tablist" class="idea-tabs" aria-label="${T('想法详情','Idea details')}">${[T('内容','Content'),T('制作记录','Log'),T('大纲','Outline'),T('索引关联','Links')].map((l,i)=>
   `<button type="button" role="tab" data-open="idea-tab:${i}" id="idea-tab-${i}" aria-controls="idea-pane-${i}" aria-selected="${i===0}" tabindex="${i===0?0:-1}">${l}</button>`).join('')}</div>`;
 }
 function switchPane(i,focus=false){
  togglePicker(false,false);
  many('.idea-tabs [role=tab]',dialog).forEach((t,n)=>{
   t.setAttribute('aria-selected',String(n===i));t.tabIndex=n===i?0:-1;
   $('#idea-pane-'+n).hidden=n!==i;
   if(focus&&n===i)t.focus({preventScroll:true});
  });
  $('.modal-body').scrollTop=0;
 }
 function manualLinks(x){
  const choices=[...new Set([...links(x),...pool(),...files()])].filter(y=>y!==x);
  const groups=[T('灵感与想法','Notes and ideas'),T('素材与参考文献','Materials and references')];
  return `<div class="line"><h3>${T('关联灵感与素材','Linked notes and materials')}</h3><small id="rel-count" aria-live="polite"></small></div>`+
   (choices.length?`<div class="search-field">${icon('search')}<input id="rel-search" type="search" aria-label="${T('搜索可关联内容','Find items to link')}" placeholder="${T('搜索灵感、标签或素材名称','Search notes, tags or materials')}"></div>
    <div class="link-groups">${groups.map((l,i)=>{
     const list=choices.filter(y=>Number(!!y.kind)===i);
     return list.length?`<section><div class="rel-head"><strong id="rel-label-${i}">${l}</strong><small></small></div>
      <div class="rel-list" tabindex="0" role="region" aria-labelledby="rel-label-${i}">${list.map(y=>
      `<label class="check" data-find="${esc(fold([y.title,materials.name(y),...(y.tags||[])].join(' ')))}"><input type="checkbox" name="rel" value="${esc(y.id)}" ${x.links.includes(y.id)?'checked':''}>
       ${icon(y.glyph||spaceGlyph(y.a))}<span class="grow" title="${esc(y.title+' · '+what(y))}"><span>${esc(y.title)}</span><small>${esc(what(y))}</small></span></label>`).join('')}</div></section>`:'';
    }).join('')}</div><p id="rel-empty" hidden>${T('没有找到匹配的灵感或素材。','No matching items.')}</p>`:
    help(T('灵感池里的碎片和素材库里的文件会出现在这里。','Notes from your inbox and files from Materials will appear here.')));
 }
 function updateRel(){
  const n=many('[name=rel]:checked',dialog).length;
  $('#rel-count').textContent=T('已选 '+n+' 项',n+' selected');
  const input=$('#rel-search');if(!input)return;
  const q=fold(input.value);
  if(input.dataset.filtered===q)return;
  input.dataset.filtered=q;
  for(const section of many('.link-groups section',dialog)){
   const list=section.querySelector('.rel-list');
   let total=0;
   for(const item of many('[data-find]',list)){
    item.hidden=!item.dataset.find.includes(q);if(!item.hidden)total++;
   }
   section.hidden=!total;list.scrollTop=0;
   list.tabIndex=total>3?0:-1;
   section.querySelector('.rel-head small').textContent=total>3?T('共 '+total+' 条',total+' items'):'';
  }
  $('#rel-empty').hidden=!!$('.link-groups section:not([hidden])');
 }
 function editIdea(id,initial=0,fromDraft=false){
  const draft=fromDraft?capture.value.trim():'';
  const destination=fromDraft?+$('.dest select').value:current==='notes'?-1:chooseSpace();
  const x=id?live(id):mk(destination,head(draft.split('\n')[0],65),{body:draft,url:urlOf(draft)});
  if(!x)return;
  startTags(x);
  const fields=field(T('标题','Title'),'title',x.title,T('一句话说清这个想法','Name your idea'),(id?'':'autofocus ')+'required maxlength="250"')+
   memo(T('摘要','Summary'),'summary',x.summary,'',3)+owner(x.a)+pictures.markup(true)+ext(x.url)+
   `<details class="manual-score"><summary>${T('判断指标','Criteria')} <span id="score-label">${score(x)}</span></summary>${scores(x)}</details>`;
  const log=`<div class="line"><h3>${T('制作记录','Production log')}</h3>${B('step',T('添加步骤','Add step'),'plus')}</div>
   <div id="records">${x.records.map(record).join('')}</div>
   <p id="log-empty" class="hint">${T('添加步骤，记录每一步用到的工具、操作和结果。','Add a step to record the tools, process and outcome.')}</p>
   <div class="inline">${B('assist:tutorial',T('扩充为教程','Create tutorial'),'book-open')}</div>
   <div id="tutorial-result">${x.tutorial?output('tutorial',x.tutorial):''}</div>`;
  const [min,task,desc]=getStep(x);
  const outline=`<div class="line"><h3><label for="idea-outline">${T('大纲','Outline')}</label></h3><div class="inline">${mini('copy:outline',T('复制大纲','Copy outline'),'copy')}${B('assist:outline',T('生成大纲','Generate outline'),'sparkles')}</div></div>
   <div class="field"><textarea name="outline" id="idea-outline" rows="9" placeholder="${T('在这里写大纲，或根据想法与制作记录生成。','Write an outline or generate one from this idea and its log.')}">${esc(x.outline)}</textarea></div>`+
   box(T('下一步','Next step'),`<div class="plan-fields">
    ${field(T('任务','Task'),'plan',x.plan||x.steps?task:'',task,'maxlength="240"')}
    ${field(T('预计用时（分钟）','Minutes'),'estimate',min,'','type="number" min="1" step="1" max="999999" inputmode="numeric"')}
   </div>${help(desc||T('首页会根据可用时间推荐这一步。','Home considers this estimate when suggesting tasks.'))}
   <label class="check"><input type="checkbox" name="done" ${isDone(x)?'checked':''}>${T('完成这一步','Mark done')}</label>`,'circle-check');
  const panes=[fields,log,outline,manualLinks(x)].map((html,i)=>`<section role="tabpanel" id="idea-pane-${i}" aria-labelledby="idea-tab-${i}" class="idea-pane" ${i?'hidden':''}>${html}</section>`).join('');
  const label=id?badge(x)+`<span class="idea-owner">${icon(spaceGlyph(x.a))}<span>${esc(full(x.a))}</span></span>`:T('新建想法','New idea');
  modal(label,'idea',panes,id?submit()+B('pub-edit',pub(x)):cancel()+submit(),(id?'drawer':'wide')+' idea-editor',id,{head:tagHead(),top:ideaTabs()});
  if(draft)dialog.querySelector('form').dataset.fromDraft='true';
  pictures.mount(dialog.querySelector('form'),null,x);
  tagPreview();numberSteps();updateRel();
  if(initial)switchPane(initial,true);
  dialog.querySelector('[name=title]').addEventListener('invalid',()=>switchPane(0));
  dialog.querySelector('[name=estimate]').addEventListener('invalid',()=>switchPane(2));
 }
 function readIdea(f){
  const x={title:val(f,'title'),summary:val(f,'summary'),...f.pictures.read(),a:+val(f,'a'),scores:[0,1,2].map(i=>+val(f,'score'+i))};
  x.tags=[...pickerDraft.selected.values()];
  x.records=many('.record',f).map(el=>({name:el.querySelector('input').value.trim(),body:el.querySelector('textarea').value.trim()})).filter(r=>r.name||r.body);
  x.links=[...many('[name=rel]:checked',f).map(el=>el.value),...(live(editing)?.links||[]).filter(id=>!live(id))];
  x.outline=val(f,'outline');
  const old=live(editing),plan=f.elements.namedItem('plan'),estimate=f.elements.namedItem('estimate');
  x.plan=old?.plan||null;
  if(plan.value!==plan.defaultValue||estimate.value!==estimate.defaultValue){
   const title=plan.value.trim()||(!plan.defaultValue&&estimate.value?x.title:'');
   x.plan=title?{title,minutes:Number(estimate.value)||Number(estimate.defaultValue)||10}:null;
  }
  many('[data-result]',f).forEach(r=>x[r.dataset.result]=r.textContent);
  return x;
 }
 function writeNote(f){
  if(f.dataset.busy||!f.elements.estimate.reportValidity())return;
  books.fromCard({form:f,data:readIdea(f),old:live(editing),done:f.elements.done.checked,tags:pickerDraft,changed:dirty});
 }
 async function saveIdea(f,toggle=false,source=null){
  if(f.dataset.busy||!f.reportValidity())return;
  const data=source?{...source.data,title:val(f,'title'),noteFolder:val(f,'noteFolder'),...f.pictures.read()}:readIdea(f);
  const old=source?source.old:live(editing),tags=source?.tags||pickerDraft;
  if(!data.title){switchPane(0);f.elements.title.focus();return say(T('请填写标题','Enter a title'))}
  const x={...(old||mk(data.a,data.title)),...data,updatedAt:now()},moved=!old||old.a!==data.a;
  if(moved&&!source&&x.noteFolder)x.noteFolder='';
  if(tags.touched)x.customTags=true;
  if(!old&&!x.tags.length&&!tags.touched)x.tags=suggest(x);
  const fromDraft=!!f.dataset.fromDraft;
  if(fromDraft&&urlOf(x.body))x.url=urlOf(x.body);
  if(toggle)x.published=!x.published;
  const result=await f.pictures.commit(db.spaces[x.a]||db,x.images,()=>{
   const prior=db.ideas,finished=db.finished,k=taskKey(x);
   db.finished=finished.filter(t=>t!==k);if(source?source.done:f.elements.done.checked)db.finished.push(k);
   db.ideas=old?prior.map(item=>item===old?x:item):[x,...prior];
   const draft=db.draft;
   if(fromDraft)db.draft='';
   if(saveWithTags(tags))return true;
   db.draft=draft;db.ideas=prior;db.finished=finished;return false;
  });
  if(!result)return;
  if(fromDraft)capture.value='';
  if(source)return books.saved(x.noteFolder,result.message);
  filter=0;close(true);
  if(moved)go(destPage(x.a));else render();
  say(result.message||(toggle?pubMsg(x):T('已保存到','Saved to ')+spaceName(x.a)));
 }
 // IDs are the original storage positions. Reordering the visible list must never
 // change the owner of an idea, a file, a conversation or an analytics record.
 // Store the requested width, not the value clamped by a smaller window.
 const splitter=$('#rail-handle'),widthKey='alethe:layout:sidebar-width';
 const collapseKey='relethe:layout:sidebar-collapsed',toggleRail=$('.rail-toggle');
 const desktopRail=matchMedia('(min-width:701px)');
 let folded=false;
 try{folded=localStorage.getItem(collapseKey)==='1'}catch{}
 function syncFold(){
  const compact=folded&&desktopRail.matches;
  root.toggleAttribute('data-folded',compact);
  toolTip.place(compact,desktopRail.matches);
  $('.nav-scroll').inert=compact;
  $('.ar-identity').inert=compact;
  if(!compact)rail.classList.remove('finding');
  toggleRail.setAttribute('aria-expanded',String(!compact));
  toggleRail.setAttribute('aria-label',toggleRail.title=compact?T('展开侧边栏','Expand sidebar'):T('折叠侧边栏','Collapse sidebar'));
  search.setAttribute('aria-label',T('搜索灵感和项目','Search ideas and projects'));
  const add=$('.ar-sectionhead [data-open="new"]');
  add.setAttribute('aria-label',add.title=T('新建工作台','New workspace'));
 }
 function setFold(next){
  endResize();closePopup();menu(false);
  folded=next;
  try{localStorage.setItem(collapseKey,folded?'1':'0')}catch{}
  syncFold();
  if(root.hasAttribute('data-folded'))return;
  const scroller=$('.nav-scroll'),active=$('.nav-scroll [aria-current]');
  if(active){
   const view=scroller.getBoundingClientRect(),target=active.getBoundingClientRect();
   if(target.top<view.top||target.bottom>view.bottom)scroller.scrollTop+=target.top-view.top-(view.height-target.height)/2;
  }
 }
 function focusSearch(){
  closePopup();
  if(root.hasAttribute('data-folded'))rail.classList.add('finding');
  else if(!desktopRail.matches)menu(true);
  search.focus();search.select();
 }
 search.addEventListener('blur',()=>rail.classList.remove('finding'));
 desktopRail.addEventListener('change',()=>{menu(false);closePopup();syncFold()});
 const limit=(n,min,max)=>Math.min(max,Math.max(min,Math.round(n)));
 let savedWidth=0,railWidth=0,drag,layoutSize=0;
 try{savedWidth=Number(localStorage.getItem(widthKey))||0}catch{}
 function bounds(){
  const w=layoutSize||root.clientWidth;
  return {min:192,max:Math.max(192,Math.min(480,Math.floor(w*.4),w-480)),
   initial:w<=1100?limit(w*.22,192,242):Math.min(325,Math.round(w/4))};
 }
 function sizeRail(value=savedWidth){
  const {min,max,initial}=bounds();
  railWidth=limit(value||initial,min,max);
  root.style.setProperty('--rail-size',railWidth+'px');
  rail.toggleAttribute('data-compact',railWidth<256);
  splitter.setAttribute('aria-valuemin',min);
  splitter.setAttribute('aria-valuemax',max);
  splitter.setAttribute('aria-valuenow',railWidth);
  splitter.setAttribute('aria-valuetext',railWidth+' px');
  splitter.firstElementChild.textContent=railWidth+' px';
  const slider=$('#width-control');
  if(slider){
   slider.min=min;slider.max=max;slider.value=railWidth;
   $('#width-value').textContent=railWidth+' px';
  }
 }
 function storeWidth(value){
  savedWidth=value;
  try{if(value)localStorage.setItem(widthKey,String(value));else localStorage.removeItem(widthKey)}
  catch{say(T('本次宽度仅在当前页面生效。','This width applies to this page only.'))}
  sizeRail();
 }
 function endResize(remember=true){
  if(!drag)return;
  const {id,base}=drag;drag=null;
  root.classList.remove('sizing-rail');
  if(splitter.hasPointerCapture(id))splitter.releasePointerCapture(id);
  if(remember&&railWidth!==base)storeWidth(railWidth);else sizeRail();
 }
 function labelSplitter(){
  splitter.setAttribute('aria-label',T('调整侧边栏宽度','Resize sidebar'));
  splitter.title=T('拖动调整宽度，双击恢复默认','Drag to resize. Double-click to reset.');
 }
 splitter.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||drag)return;
  e.preventDefault();closePopup();splitter.focus({preventScroll:true});
  splitter.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,start:e.clientX,base:railWidth};
  root.classList.add('sizing-rail');
 });
 splitter.addEventListener('pointermove',e=>{
  if(drag?.id===e.pointerId)sizeRail(Math.max(1,drag.base+e.clientX-drag.start));
 });
 splitter.addEventListener('pointerup',e=>{if(drag?.id===e.pointerId)endResize()});
 splitter.addEventListener('pointercancel',()=>endResize(false));
 splitter.addEventListener('lostpointercapture',()=>endResize());
 window.addEventListener('blur',()=>endResize());
 splitter.addEventListener('dblclick',()=>storeWidth(0));
 splitter.addEventListener('keydown',e=>{
  if(drag&&e.key==='Escape'){e.preventDefault();e.stopPropagation();endResize(false);return}
  if(drag||e.altKey||e.ctrlKey||e.metaKey)return;
  const {min,max}=bounds(),step=e.shiftKey?1:8;
  const sizes={ArrowLeft:railWidth-step,ArrowRight:railWidth+step,Home:min,End:max,Enter:0};
  if(!Object.hasOwn(sizes,e.key))return;
  e.preventDefault();const n=sizes[e.key];storeWidth(n?limit(n,min,max):0);
 });
 function resizeLayout(){
  const width=root.clientWidth;
  if(width===layoutSize)return;
  layoutSize=width;
  if(drag)endResize(false);
  sizeRail();syncFold();if(menuAnchor)positionPopup();
 }
 function widthSettings(){
  const {min,max}=bounds();
  return `<div class="width-setting"><div class="line"><label for="width-control">${T('侧边栏宽度','Sidebar width')}</label><output id="width-value" for="width-control">${railWidth} px</output></div><div class="width-row"><input type="range" id="width-control" min="${min}" max="${max}" value="${railWidth}">${B('reset-width',T('恢复默认','Reset'),'undo-2','quiet')}</div></div>`;
 }

 const listSpaces=()=>db.spaces.map((s,i)=>({s,i})).filter(({s})=>!s.removedAt)
  .sort((a,b)=>(b.s.pinnedAt||0)-(a.s.pinnedAt||0)||a.i-b.i);
 const firstSpace=()=>listSpaces()[0]?.i??-1;
 const inView=x=>x.a<0||!!db.spaces[x.a]&&!db.spaces[x.a].removedAt;
 const chooseSpace=()=>area()>=0?area():firstSpace();
 const popup=$('#sidebar-menu');
 let menuAnchor=null;
 function workspaceRow({s,i}){
  const label=T(s.title+' 的更多操作','More actions for '+s.title);
  const pencil=T('编辑「'+s.title+'」','Edit '+s.title);
  return `<div class="workspace-row" data-space="${i}">
   <button type="button" class="ar-nav" data-open="space${i}" ${area()===i?'aria-current="page"':''} title="${esc(s.title)}" aria-label="${esc(s.title)}">
    ${icon(s.icon)}<span>${esc(s.title)}</span>${s.pinnedAt?'<span class="pinned-mark" title="'+T('已置顶','Pinned')+'">'+icon('pin')+'</span>':''}
   </button>
   <button type="button" class="workspace-action more-space" aria-haspopup="menu" aria-controls="sidebar-menu" aria-expanded="false" data-open="space-menu:${i}" aria-label="${esc(label)}" title="${T('更多操作','More actions')}">${icon('ellipsis')}</button>
   <button type="button" tabindex="-1" class="workspace-action edit-space" data-open="space-edit:${i}" aria-label="${esc(pencil)}" title="${T('编辑','Edit')}">${icon('square-pen')}</button>
  </div>`;
 }
 function closePopup(focus=false){
  if(!menuAnchor)return;
  const b=menuAnchor;menuAnchor=null;
  b.setAttribute('aria-expanded','false');popup.hidden=true;popup.replaceChildren();
  if(focus&&b.isConnected)b.focus({preventScroll:true});
 }
 function positionPopup(){
  if(!menuAnchor)return;
  const r=menuAnchor.getBoundingClientRect(),w=popup.offsetWidth,h=popup.offsetHeight;
  const top=r.bottom+5+h<=innerHeight-10?r.bottom+5:r.top-h-5;
  popup.style.top=Math.max(10,Math.min(top,innerHeight-h-10))+'px';
  popup.style.left=Math.max(10,Math.min(r.left-6,innerWidth-w-10))+'px';
 }
 function showPopup(b,view,label,html,focusIndex=0){
  closePopup();
  menuAnchor=b;b.setAttribute('aria-expanded','true');
  popup.dataset.view=view;
  popup.setAttribute('aria-label',label);
  popup.innerHTML=html;
  paint();popup.hidden=false;positionPopup();
  many('button',popup).at(focusIndex).focus({preventScroll:true});
 }
 function openPopup(b,i,last=false){
  if(menuAnchor===b)return closePopup(true);
  const s=db.spaces[i],p=!!s.pinnedAt;
  const entry=(action,glyph,label,key='')=>`<button type="button" role="menuitem" tabindex="-1" data-open="space-${action}:${i}" ${key?'aria-keyshortcuts="'+key+'"':''}>${icon(glyph)}<span>${label}</span>${key?'<kbd aria-hidden="true">'+key+'</kbd>':''}</button>`;
  showPopup(b,'workspace',s.title,entry('pin',p?'pin-off':'pin',p?T('取消置顶','Unpin'):T('置顶','Pin'),'P')+
    entry('edit','settings',T('编辑','Edit'),'E')+'<hr role="separator">'+
    entry('share','download',T('分享仓库','Share workspace'))+
    entry('open','folder-open',T('在资源管理器中打开','Open in File Explorer'),'O')+'<hr role="separator">'+
    entry('remove','x',T('移除项目','Remove project')),last?-1:0);
 }
 function choosePin(b){
  if(menuAnchor===b)return closePopup(true);
  const choices=listSpaces().filter(({s})=>!s.pinnedAt);
  if(choices.length)showPopup(b,'pin-list',T('选择置顶仓库','Pin a workspace'),choices.map(({s,i})=>
    `<button type="button" role="menuitem" tabindex="-1" data-open="space-pin:${i}">${icon(s.icon)}<span>${esc(s.title)}</span></button>`).join(''));
 }
 $('.nav-scroll').addEventListener('contextmenu',e=>{
  const r=e.target.closest('.workspace-row');if(!r)return;
  e.preventDefault();openPopup(r.querySelector('.more-space'),+r.dataset.space);
 });
 $('.nav-scroll').addEventListener('keydown',e=>{
  if(!['ArrowUp','ArrowDown','ContextMenu','F10'].includes(e.key))return;
  const r=e.target.closest('.workspace-row');
  if(!r||e.key==='F10'&&!e.shiftKey||e.key.startsWith('Arrow')&&!e.target.matches('.more-space'))return;
  e.preventDefault();openPopup(r.querySelector('.more-space'),+r.dataset.space,e.key==='ArrowUp');
 });
 popup.addEventListener('keydown',e=>{
  if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
  const choices=many('button',popup),n=choices.indexOf(document.activeElement),k=e.key;
  if(k==='ArrowRight'&&e.target.dataset.open==='help-menu'){
   e.preventDefault();return helpMenu();
  }
  if(popup.dataset.view==='help'&&(k==='ArrowLeft'||k==='Escape')){
   e.preventDefault();e.stopPropagation();return personalMenu(4);
  }
  const shortcut=choices.find(b=>b.getAttribute('aria-keyshortcuts')===k.toUpperCase());
  if(k==='Tab'){closePopup(true);return}
  if(!shortcut&&!['Escape','Home','End','ArrowUp','ArrowDown'].includes(k))return;
  e.stopPropagation();e.preventDefault();
  if(k==='Escape')return closePopup(true);
  if(shortcut)return shortcut.click();
  choices[k==='Home'?0:k==='End'?choices.length-1:(n+(k==='ArrowUp'?-1:1)+choices.length)%choices.length].focus();
 });
 const dismiss=e=>{if(menuAnchor&&!popup.contains(e.target)&&!menuAnchor.contains(e.target))closePopup()};
 document.addEventListener('pointerdown',dismiss,true);
 document.addEventListener('focusin',dismiss,true);
 document.addEventListener('scroll',e=>{if(menuAnchor&&!popup.contains(e.target))closePopup()},true);
 window.addEventListener('resize',positionPopup);
 // The workspace profile stays independent of sign-in and exported project data.
 const identity=$('.identity-button'),profileKey='alethe:profile:1';
 function loadProfile(){
  try{
   const p=JSON.parse(localStorage.getItem(profileKey));
   if(typeof p?.nickname==='string'&&p.nickname.trim()&&typeof p.account==='string')return p;
  }catch{}
  return {nickname:T('创作者','Creator'),account:''};
 }
 let profile=loadProfile();
 const initialOf=name=>{
  if(!name)return '·';
  const first=Intl.Segmenter?new Intl.Segmenter().segment(name).containing(0).segment:[...name][0];
  return first.toUpperCase();
 };
 function renderIdentity(){
  const {nickname}=profile;
  $('.ar-profile').textContent=initialOf(nickname);
  $('.identity-text strong').textContent=nickname;
  $('.identity-text span').textContent=T('个人空间','Personal space');
  identity.title=nickname+' · '+T('个人空间','Personal space');
  identity.setAttribute('aria-label',identity.title);
  const greeting=$('.ar-hello h1');
  greeting.textContent=T('你好，','Hello, ')+nickname;
  greeting.title=greeting.textContent;
  $('.ar-hello p').textContent=T('洄川，让流入忘川的灵感逆流而归','Let ideas drift back from the river of forgetfulness.');
  many('.msg.user small').forEach(el=>el.textContent=nickname);
 }
 window.addEventListener('storage',e=>{
  if(e.key!==profileKey)return;
  profile=loadProfile();renderIdentity();
  if(menuAnchor===identity)closePopup(true);
 });
 const personalItem=(act,g,label,extra='',attr='')=>
  '<button type="button" role="menuitem" tabindex="-1" data-open="'+act+'" '+attr+'>'+icon(g)+'<span>'+label+'</span>'+extra+'</button>';
 function personalMenu(focus=0){
  const account=profile.account?'<small dir="auto" id="profile-account">'+esc(profile.account)+'</small>':'';
  const edit=T('修改个人信息','Edit profile');
  showPopup(identity,'profile',T('个人空间','Personal space'),
   personalItem('profile','user-round-pen',edit+account,'','aria-haspopup="dialog" aria-label="'+edit+'"'+(account?' aria-describedby="profile-account"':''))+
   personalItem('settings','settings',T('设置','Settings'),'',current==='settings'?'aria-current="page"':'')+
   personalItem('product-guide','book-open',T('产品说明','About ReLethe'),'','aria-haspopup="dialog"')+
   personalItem('version-check','refresh-cw',T('检测新版本','Check for updates'),'','aria-haspopup="dialog"')+
   personalItem('help-menu','circle-help',T('帮助','Help'),icon('chevron-right'),'aria-haspopup="menu"'),focus);
 }
 identity.addEventListener('keydown',e=>{
  if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;
  e.preventDefault();personalMenu(e.key==='ArrowUp'?-1:0);
 });
 function productGuide(){
  const rows=[
   [T('随手收集','Capture'),T('一句旁白、一张参考图、一段喜欢的交互，都可以先收进灵感池，等有空再整理。','Save a line of narration, a reference photo or a link to an interaction in your Inbox. Sort it when you have time.')],
   [T('把线索连起来','Connect'),T('为作品建一个工作台，用标签找回相关想法，把笔记、素材和参考文献关联起来。喜欢的界面组件也可以存进 UI Blocks，预览后下载源码。','Give each project a workspace. Use tags to find related ideas and link them to notes, materials and references. Keep reusable components in UI Blocks, try them out and download their source.')],
   [T('做完下一步','Make progress'),T('今天只有十分钟？先画一格分镜，或写一句开场白。按可用时间挑一个能完成的步骤，用制作记录留下过程，下次接着做。','Ten minutes today? Sketch one frame or write the opening line. Pick a step that fits the time you have and log what you did so you can pick up where you left off.')]
  ];
  const text=`<article class="product-story">
   <div class="story-origin"><div><h3>${T('ReLethe（洄川）这个名字是什么意思？','What does ReLethe mean?')}</h3>
    <p>${T('Lethe是遗忘之川的意思，在前面加上Re表示否定，让流入忘川的灵感逆流而归。对应的视觉形象是一个白色纸船在青色遗忘之川里漂泊、打捞灵感。','Lethe is the river of forgetfulness. In our name, Re reverses its course, bringing forgotten ideas back to you. A white paper boat drifts along the turquoise river, fishing for inspiration.')}</p></div>
    <img src="./relethe-white.webp" width="864" height="584" alt=""></div>
   <section><h3>${T('产品定位','Who uses ReLethe')}</h3>
    <p>${T('洄川是一款面向独立创作者的灵感工作台。做游戏、剪视频或写论文时，你可以把想法、素材和参考资料放进同一个项目。下次打开，就能看到上次做到了哪里，接下来可以做什么。','ReLethe is an inspiration workbench for independent creators. Whether you are building a game, editing a video or writing a paper, it brings scattered ideas and references into one project and helps you choose what to do next.')}</p></section>
   <section class="story-steps"><h3>${T('管理零散的灵感，使其变成做得出来的作品。','Bring scattered ideas together and turn them into work you can finish.')}</h3>
    ${rows.map(([l,p],i)=>`<div><span aria-hidden="true">${icon(['inbox','link-2','circle-check'][i])}</span><div><h4>${l}</h4><p>${p}</p></div></div>`).join('')}
   </section>
  </article>`;
  modal(T('产品说明','About ReLethe'),'info',text,primary('close',T('完成','Done')),'wide product-guide');
 }
 function helpMenu(focus=1){
  if(dialog.open)close(true);
  showPopup(identity,'help',T('帮助','Help'),
   personalItem('personal-back','chevron-left',T('帮助','Help'),'','aria-label="'+T('返回个人空间','Back to personal space')+'"')+
   '<hr role="separator">'+
   personalItem('privacy','shield-check',T('隐私政策','Privacy policy'),'','aria-haspopup="dialog"')+
   personalItem('updates','megaphone',T('产品更新','Product updates'),'','aria-haspopup="dialog"'),focus);
 }
 function editProfile(){
  modal(icon('user-round-pen')+T('修改个人信息','Edit profile'),'profile',
   '<div class="profile-line"><span class="profile-initial" aria-hidden="true">'+esc(initialOf(profile.nickname))+'</span>'+
   field(T('昵称','Nickname'),'nickname',profile.nickname,T('填写你的昵称','Enter a nickname'),'autofocus maxlength="32" dir="auto" aria-describedby="profile-error"')+'</div>'+
   field(T('账户','Account'),'account',profile.account,T('填写洄川账户名（选填）','ReLethe account name (optional)'),'maxlength="80" dir="auto" autocapitalize="none" spellcheck="false" aria-describedby="profile-note"')+
   '<p id="profile-note" class="hint">'+T('个人资料仅保存在当前浏览器。','Your profile stays in this browser.')+'</p>'+
   '<p id="profile-error" role="alert" hidden></p>',cancel()+submit(),'compact profile-dialog');
  dialog.querySelector('[name=nickname]').select();
 }
 function saveProfile(f){
  const nickname=val(f,'nickname'),account=val(f,'account');
  const error=$('#profile-error');
  if(!nickname){
   error.textContent=T('请填写昵称。','Enter your nickname.');error.hidden=false;
   f.elements.nickname.setAttribute('aria-invalid','true');f.elements.nickname.focus();return;
  }
  const next={nickname,account};
  try{localStorage.setItem(profileKey,JSON.stringify(next))}
  catch{
   error.textContent=T('未能保存个人信息，请检查浏览器存储空间和权限。','Could not save. Check your browser storage and permissions.');
   error.hidden=false;return;
  }
  profile=next;renderIdentity();close(true);say(T('个人信息已保存','Profile saved'));
 }
 function openHelp(key){
  const privacy=key==='privacy';
  const sections=privacy?[
   [T('个人信息','Your profile'),T('你在「个人空间」填写的昵称和账户名仅用于本机显示。','Your nickname and ReLethe account name are for local display.')],
   [T('本机存储','Local storage'),T('想法、草稿、对话、设置和归档副本保存在本机。洄川可以记住你选择的文件夹，按授权读取素材、写入图片或导出笔记。','Ideas, drafts, chats, settings and archived copies stay on this device. ReLethe can remember folders you choose and use your permission to read materials, write images or export notes.')],
   [T('链接与模型服务','Links and models'),T('导入链接时，浏览器可能访问原网页。默认使用本地规则。接入模型后，发起对话或生成内容会将相关想法、提示词或近期对话发送给你选择的服务商。API 密钥仅在本页使用，不写入备份。','Importing a link may contact its website. Local rules are the default. When you connect a model and start a chat or generate content, the selected provider receives relevant ideas, prompts or recent messages. API keys stay in page memory and are excluded from backups.')],
   [T('正文图片','Card images'),T('正文图片保存在本机。为仓库选择图片文件夹后，保存卡片时会把图片写入该文件夹。移除图片不会删除磁盘文件。','Images stay on this device. If you select a folder, saving a card also writes copies to it. Removing images does not delete disk files.')],
   [T('组件与笔记代码','Components and code'),T('UI Blocks 的组件源码保存在本机，并会包含在数据备份中。只预览你信任的代码。笔记中的代码块只保存和展示文本。','UI Blocks stores your source files on this device and includes them in data backups. Only preview code you trust. Code blocks in notes are saved and displayed as text.')],
   [T('版本检测','Version checks'),T('默认自动检测正式版，可在「设置 → 软件更新」关闭。网页版查询本站版本及配置的发布源。文献、个人资料和库内内容不会随检测请求发送。','Automatic checks are on by default. Disable them in Settings → Software updates. Web checks its site and the configured release source. Your references, profile and library data are not sent with the check.')],
   [T('备份与清除','Backup and removal'),T('默认开启自动备份，恢复前另存副本。网页版保存在当前浏览器。备份是含私人内容的明文 JSON。清除浏览器数据前请先导出，分享项目时请排除数据目录和备份。','Backups are on by default. A separate copy is saved before each restore. Web backups stay in your browser. Export before clearing site data. These plain JSON files contain private data. Keep backups and profiles out of shared projects.')]
  ]:[
   [T('个人空间','Personal space'),T('点击侧栏底部的头像，即可修改个人资料、检测新版本或查看帮助。','Select your avatar in the sidebar to edit your profile, check for updates or view help.')],
   [T('自定义可用时间','Custom time'),T('在首页右上角选择「自定义」，输入分钟数。洄川会根据可用时间推荐下一步。','Choose Custom on the home page and enter the minutes you have. Suggestions adapt to your available time.')],
   [T('侧栏与仓库','Sidebar and workspaces'),T('点击 ReLethe 旁的箭头折叠侧栏，再点纸船下方的箭头展开。拖动侧栏边缘调整宽度，双击恢复默认。点击仓库旁的「…」，可以置顶、编辑、打开文件夹或移除项目。','Use the arrow next to ReLethe to collapse the sidebar and the one below the boat to expand it. Drag its edge to resize or double-click to reset it. Use the workspace menu to pin, edit, open a folder or remove a project.')]
  ];
  const list=items=>items.map(([h,p])=>'<section><h3>'+esc(h)+'</h3><p>'+esc(p)+'</p></section>').join('');
  const currentDate='<time datetime="2026-12-30">'+T('2026 年 12 月 30 日','December 30, 2026')+'</time>';
  const olderDate='<time datetime="2026-12-28">'+T('2026 年 12 月 28 日','December 28, 2026')+'</time>';
  const date=privacy?T('更新于 ','Updated ')+currentDate:'<time datetime="2026-12-20">'+T('2026 年 12 月 20 日','December 20, 2026')+'</time>';
  const release=currentDate+list([
   [T('新版本通知','Update notifications'),T('有新版本时，首页铃铛会提醒你。打开通知可查看更新，也可以稍后在「设置 → 软件更新」手动检测。','Look for updates in the home notification bell. You can also check manually in Settings → Software updates.')]
  ])+olderDate+list([
   [T('收藏图片与配色','Favorite images and palettes'),T('编辑收藏时，点击加号、粘贴或拖入图片。打开 Design 卡片，点击「显示配色」就能把正文色值显示在标题下。','Use + to add images, or paste or drop them while editing a favorite. Open a Design card and choose Show palette to display its colors under the title.')],
   [T('书影音评论库','Reviews'),T('在「收藏」下方打开评论库。点击模块筛选，点「写评论」保存正文、图片、链接、索引标签和注释。再次点击模块可查看全部评论。','Open Reviews below Favorites. Select a category, then choose Write review to save text, images, a link, tags and notes. Select the same category again to see all reviews.')],
  ])+'<time datetime="2026-12-27">'+T('2026 年 12 月 27 日','December 27, 2026')+'</time>'+list([
   [T('自动备份与恢复','Backup and restore'),T('在「个人空间 → 设置 → 数据存储与备份」导入旧版 JSON 或选择历史备份，即可恢复完整工作台。确认前可对比数量，恢复前自动保留当前副本。','Restore the full workbench from a JSON file or the backup history in Settings. Review counts before confirming. A copy of the current desk is saved first.')],
   [T('收藏','Favorites'),T('星标想法、分享库和收藏资料可在同一页按标签检索。','Find starred ideas, shared libraries and saved resources together by tag.')]
  ])+'<time datetime="2026-12-22">'+T('2026 年 12 月 22 日','December 22, 2026')+'</time>'+list([
   [T('对话完成提醒','Chat notifications'),T('回复完成后，在左下角点击「查看详情」回到这条回复。可在设置里预览或关闭提醒。','Select View details in the lower-left alert to return to the reply. Preview or turn off alerts in Settings.')],
   [T('下载笔记','Download notes'),T('在笔记卡片或编辑页下载单篇 Markdown，正文、图片和代码会一起保存。可在编辑页底部为当前仓库设置下载目录。','Download a Markdown file from a note card or the editor, including images and code. Set a download folder for each workspace at the bottom of the editor.')],
   ['UI Blocks',T('从素材库下方进入 UI Blocks。可粘贴或导入组件，预览交互效果，下载源码，或导出整个组件库。','Open UI Blocks below Materials. Paste or import a component, try it out, download its source or export the whole library.')],
   [T('插入代码','Insert code'),T('在思路笔记里点「插入图片」旁的「插入代码」，选择语言，保留代码的缩进和换行。','Choose Insert code beside Insert image in Notes. Pick a language and keep your line breaks and indentation.')],
   [T('产品说明','About ReLethe'),T('打开个人空间里的「产品说明」，了解洄川的名字和白色纸船的故事。','Open About ReLethe in Personal space to discover the story behind our name and the white paper boat.')]
  ]);
  const latest='<time datetime="2026-12-21">'+T('2026 年 12 月 21 日','December 21, 2026')+'</time>'+list([
   [T('思路笔记','Notes'),T('在想法卡片的正文旁点「写笔记」，就能在主面板继续写。保存笔记时，标题和正文会同步到原卡片。也可以在「思路笔记」下点「新建笔记」，单独创建文件夹或页面，点「选择笔记」切换文件夹。','Open Write note beside an idea’s content to keep writing in the main panel. Saving syncs its title and content to the original idea. In Notes, use New note to create folders or standalone pages and Choose notes to switch folders.')],
   [T('卡片与日历','Cards and calendar'),T('仓库里的卡片每行最多四张，随可用宽度自动调整。首页日历收窄，灵感回顾有了更多空间。','Workspaces fit up to four cards per row. A narrower home calendar leaves more room for the featured idea.')]
  ]);
  const body=(privacy?'':release+latest)+date+(privacy?'':list([
   [T('今天','Today'),T('点击小日历里的日期查看当天安排。导入笔记、保存链接和新建想法现在集中在同一行。点击「新建想法」可将草稿带入完整编辑器。','Pick a date to see its schedule. Import notes, save a link or start an idea from the same row. Choose New idea to expand the draft in the editor.')],
   [T('快捷导航','Quick navigation'),T('原「更多」的 7 个入口移到了最左侧深色栏。悬停查看名称，点击图标直接打开。折叠后仅保留原有的深色工具栏，展开后恢复工作台。','The seven tools from More now sit in the dark strip on the left. Hover for a name or click to open. Collapse the sidebar to hide workspace shortcuts and keep the tool strip.')],
   [T('模型选择','Model pool'),T('在「我的工作台」上方打开常用模型的开关。点击名称配置接口，再到「AI 对话」选择要用的模型。对话、大纲和教程共用这项选择。','Enable models above Workspaces and click a name to set up its connection. Pick one in AI chat for conversations, outlines and tutorials.')],
   [T('图文卡片','Images in cards'),T('正文支持粘贴图片。每个仓库可指定本地图片文件夹。索引关联的两组列表可分别滚动查看。','Paste images into your cards, set a local folder per workspace and scroll the two lists in Links independently.')],
   [T('素材知识库','Material libraries'),T('在素材库中创建知识库，可批量整理文件和参考资料。点击工作台的「参考文献」即可从本地导入文件。','Create libraries to organize files and references in bulk. Import files directly from the References tab in any workspace.')],
   [T('版本更新','App updates'),T('点击首页的版本通知，或在「设置 → 软件更新」点「检测新版本」。新版就绪后，点「自动更新」刷新当前页面。','Open the update in Notifications or check in Settings → Software updates. Choose Update now to reload the new version from your original site.')],
   [T('置顶与推荐','Pins and recommendations'),T('在侧栏选择仓库置顶。首页从自己的工作台里推荐近期想法，优先考虑未完成的下一步、可用时间和置顶仓库。卡片配图跟随仓库类型。','Pin workspaces in the sidebar. Recommendations use open tasks, time, pins and recent edits. Images follow the workspace type.')],
   [T('标签与检索','Tags and search'),T('打开想法，在「选择标签」里自定义彩色标签。前往「索引关联」的检索库，输入关键词或点选标签即可查找。','Choose colored tags in any idea. In Connections, search the library with keywords or select tags.')],
   [document.title,T('让流入忘川的灵感逆流而归。Lethe 是遗忘之川，在洄川的名字里，Re 表达了对遗忘的否定。','Let ideas drift back from the river of forgetfulness. In our name, Re turns the current of Lethe back towards memory.')],
   [T('设置与仓库','Settings and workspaces'),T('点击侧栏底部的「个人空间」，即可打开「设置」。进入仓库时，名称现在直接显示在页面顶部。','Find Settings in Personal space at the bottom of the sidebar. Workspace pages now start with the name.')]
  ])+'<time datetime="2026-12-18">'+T('2026 年 12 月 18 日','December 18, 2026')+'</time>')+list(sections);
  modal(icon(privacy?'shield-check':'megaphone')+(privacy?T('隐私政策','Privacy policy'):T('产品更新','Product updates')),
   'info',body,B('help-menu:'+(privacy?1:2),T('返回帮助','Back to help'),'chevron-left')+primary('close',T('完成','Done')),'help-dialog '+key);
 }

 function pinSpace(i){
  const s=db.spaces[i],before=s.pinnedAt;
  s.pinnedAt=before?0:Math.max(now(),...db.spaces.map(w=>(w.pinnedAt||0)+1));
  if(!persist()){s.pinnedAt=before;return say('')}
  nav();if(current==='today')renderHome();paint();
  const anchor=$('[data-open="space-menu:'+i+'"]');
  anchor.focus({preventScroll:true});anchor.scrollIntoView({block:'nearest'});
  say(before?T('已取消置顶','Unpinned'):T('已置顶「'+s.title+'」','Pinned '+s.title));
 }
 const spaceIcons=()=>[
  ['gamepad-2',T('游戏','Games')],['clapperboard',T('视频','Videos')],['graduation-cap',T('学术','Academic')],['layers',T('图层','Layers')],['folder-closed',T('文件夹','Folder')],['book-open',T('阅读','Books')],
  ['pen-line',T('写作','Writing')],['palette',T('绘画','Art')],['camera',T('摄影','Photography')],['music',T('音乐','Music')],['mic',T('播客','Podcast')],['shapes',T('设计','Design')],
  ['code-xml',T('编程','Code')],['flask-conical',T('实验','Research')],['briefcase-business',T('工作','Work')],['compass',T('旅行','Travel')],['lightbulb',T('灵感','Inspiration')],['heart',T('生活','Life')]
 ];
 function spaceFields(s){
  const radios=spaceIcons().map(([g,l])=>`<label title="${l}"><input type="radio" name="glyph" value="${g}" aria-label="${l}" ${g===s.icon?'checked':''}><span class="choice-art" aria-hidden="true">${artwork(g)}</span></label>`).join('');
  return `<div class="space-name"><span class="space-symbol">${icon(s.icon)}</span>${field(T('仓库名称','Workspace name'),'name',s.title,T('例如，插画创作','Illustration'),'autofocus required maxlength="24"')}</div>
   <fieldset class="space-icons"><legend>${T('仓库类型','Workspace type')}<span id="category-label">${spaceIcons().find(([k])=>k===s.icon)?.[1]||''}</span></legend><div>${radios}</div></fieldset>
   <label class="field"><span class="line">${T('描述','Description')}<small aria-hidden="true" id="desc-count">${s.desc.length} / ${Math.max(180,s.desc.length)}</small></span>
    <textarea aria-label="${T('描述','Description')}" name="desc" rows="3" maxlength="${Math.max(180,s.desc.length)}" placeholder="${T('添加描述，写下这个仓库的用途…','What will you collect here?')}">${esc(s.desc)}</textarea></label>`+pictures.folderUI();
 }
 function newSpace(preset={title:'',desc:'',icon:'layers'}){
  const first=field(T('第一个项目（可选）','First project (optional)'),'project')+
   `<div class="pair">${field(T('下一步','Next step'),'next')}${pick(T('预计用时','Duration'),'duration',[10,25,60].map(n=>[n,n+T(' 分钟',' min')]))}</div>`;
  modal(T('新建工作台','New workspace'),'space',spaceFields(preset)+first,cancel()+submit(T('创建工作台','Create workspace')),'space-dialog');
  pictures.mount(dialog.querySelector('form'),{});
 }
 function editSpace(i){
  const s=db.spaces[i];
  modal(T('编辑仓库','Edit workspace'),'space',spaceFields(s),cancel()+submit(),'space-dialog',String(i));
  pictures.mount(dialog.querySelector('form'),s);
  dialog.querySelector('[name=name]').select();
 }
 async function saveSpace(f){
  if(f.dataset.busy)return;
  const name=val(f,'name'),creating=editing==='',a=creating?db.spaces.length:+editing;
  if(!name||listSpaces().some(({s,i})=>i!==a&&s.title.toLowerCase()===name.toLowerCase())){
   f.elements.namedItem('name').focus();
   return say(name?T('这个仓库名称已被使用，请换一个。','Choose a unique name.'):T('请填写仓库名称。','Enter a workspace name.'));
  }
  const data={title:name,desc:val(f,'desc'),icon:val(f,'glyph')||'layers'};
  const old=db.spaces[a],space={...(old||{created:now()}),...data};
  const project=val(f,'project'),next=val(f,'next'),duration=+val(f,'duration');
  const idea=creating&&project?mk(a,project,{summary:next,plan:next?{title:next,minutes:duration}:null}):null;
  const result=await f.pictures.commit(space,[],()=>{
   db.spaces[a]=space;
   if(idea)db.ideas.unshift(idea);
   if(persist())return true;
   if(creating)db.spaces.pop();else db.spaces[a]=old;
   if(idea)db.ideas.shift();
   return false;
  });
  if(!result)return;
  close(true);
  if(creating)go('space'+a);else refreshSpaces(a);
  say(result.message||(creating?T('已创建工作台','Workspace created'):T('仓库已更新','Workspace updated')));
 }
 function refreshSpaces(i){
  // Keep unsubmitted settings, file selections and chat drafts intact.
  if(current==='archive'||current==='settings'||area()>=0&&tab===1){
   nav();const select=panel.querySelector('select[name=a]');
   if(select)select.innerHTML=opts([[-1,T('不确定分类（进待确认清单）','Unassigned · To review')],...spaceOpts()],select.value);
   if(area()===i)panel.querySelector('.page-title').outerHTML=workspaceTitle(i);
   paint();
  }else render();
 }
 function removeSpace(i){
  const s=db.spaces[i],n=active().filter(x=>x.a===i).length,m=files().filter(x=>x.a===i).length;
  modal(T('移除项目？','Remove project?'),'space-remove',
   `<div class="workspace-summary"><span class="space-symbol">${icon(s.icon)}</span><div class="grow"><b>${esc(s.title)}</b><small>${T(n+' 个想法 · '+m+' 份资料',n+' ideas · '+m+' materials')}</small></div></div>`+
   help(T('项目将从侧栏移除。想法、资料、对话和评估记录都会保留，可在「清理空间」中恢复。电脑上的文件不会改变。','Hide this project and its contents. Restore everything in Clean up. Files on disk stay untouched.')),
   cancel()+'<button class="btn remove-confirm" type="submit">'+T('移除项目','Remove project')+'</button>','compact',String(i));
 }
 function confirmRemove(){
  const i=+editing,s=db.spaces[i];
  if(area()===i&&!books.leave())return;
  s.removedAt=now();
  if(!persist()){delete s.removedAt;return say('')}
  close(true);
  if(prev==='space'+i)prev='today';
  if(area()===i)go('today');else refreshSpaces(i);
  say(T('已移除「'+s.title+'」','Removed '+s.title));
  toast.insertAdjacentHTML('beforeend','<button type="button" data-open="space-restore:'+i+'">'+T('撤销','Undo')+'</button>');
  clearTimeout(timer);timer=setTimeout(()=>toast.hidden=true,7000);
 }
 function removedSpaces(){
  const items=db.spaces.map((s,i)=>({s,i})).filter(({s})=>s.removedAt).sort((a,b)=>b.s.removedAt-a.s.removedAt);
  if(!items.length)return '';
  return box(T('已移除的项目','Removed projects')+'  '+items.length,items.map(({s,i})=>`<div class="item-row"><span class="small-glyph">${icon(s.icon)}</span><div class="grow"><b>${esc(s.title)}</b><small>${iso(s.removedAt)}</small></div>${B('space-restore:'+i,T('恢复项目','Restore project'),'archive-restore')}</div>`).join(''),'folder-closed');
 }
 function restoreSpace(i){
  const old=db.spaces[i];if(!old?.removedAt)return;
  let name=old.title,n=1;
  const used=new Set(listSpaces().map(({s})=>s.title.toLowerCase()));
  while(used.has(name.toLowerCase())){const suffix=' ('+(++n)+')';name=old.title.slice(0,24-suffix.length)+suffix}
  db.spaces[i]={...old,title:name,removedAt:0};
  if(!persist()){db.spaces[i]=old;return say('')}
  refreshSpaces(i);say(T('已恢复「'+name+'」','Restored '+name));
 }


 // Only read from a folder selected by this user. Folder handles stay in
 // IndexedDB and are deliberately left out of the exported project JSON.
 const localFolders=new Map();
 const supportsDirectory=()=>typeof window.showDirectoryPicker==='function'&&window.isSecureContext;
 const folderLive=f=>f.isConnected&&dialog.open&&f.dataset.mode==='explorer';
 let previewURL='';
 function dropPreview(){if(previewURL)URL.revokeObjectURL(previewURL);previewURL=''}
 function explorerMessage(f,text){
  if(!folderLive(f))return;
  const place=f.querySelector('.explorer-content');place.innerHTML=help(text);
 }
 function folderActions(f){
  const i=+f.dataset.space,folder=localFolders.get(i),s=db.spaces[i];
  const head=f.querySelector('.folder-head');
  head.innerHTML=`<div class="workspace-summary"><span class="space-symbol">${icon(s.icon)}</span><div class="grow"><b>${esc(s.title)}</b><small>${folder?esc(folder.name):T('尚未关联本地文件夹','No folder linked')}</small></div>${folder?mini('folder-unlink',T('解除文件夹关联','Unlink folder'),'unlink'):''}</div>`;
  const select=T('选择文件夹','Choose folder');
  f.querySelector('footer').innerHTML=folder?B('folder-pick',T('更换文件夹','Change folder'),'folder-sync')+
    (supportsDirectory()&&folder.kind==='directory'?primary('folder-pick:open',T('打开系统窗口','Open system picker'),'folder-open'):B('folder-view',T('刷新','Refresh'),'refresh-cw')):
    cancel()+primary('folder-pick',select,'folder-open');
  paint();
 }
 function folderIntro(f){
  folderActions(f);
  f.querySelector('.explorer-content').innerHTML=
   '<div class="folder-intro">'+icon('folder-open')+'<strong>'+T('为这个仓库选择本地文件夹','Choose a folder for this workspace')+'</strong>'+
   help(supportsDirectory()?T('在系统窗口中选定文件夹，下次可从这里直接定位。网页版只读浏览，不会上传或修改本地文件。','Choose a folder in the system picker. View files locally without modifying or uploading them.'):
    T('浏览器会让你选择文件夹。文件仅在本页浏览，不会上传或修改。刷新后需要重新选择。','Choose a folder to view for this session. Files stay on this device. Select again after a refresh.'))+'</div>';
  paint();
 }
 async function openExplorer(i){
  const s=db.spaces[i];
  modal(T('在资源管理器中打开','Open in File Explorer'),'explorer',
   '<div class="folder-head"></div><div class="explorer-content" aria-live="polite"></div><input hidden type="file" webkitdirectory multiple data-folder-picker>',
   cancel(),'explorer');
  const f=dialog.querySelector('form');f.dataset.space=i;
  if(!localFolders.has(i)&&s.folderKey&&supportsDirectory()){
   try{
    const handle=await fileTx('readonly',store=>store.get(s.folderKey));
    if(!folderLive(f))return;
    if(handle?.kind==='directory')localFolders.set(i,handle);
   }catch{}
  }
  if(!folderLive(f))return;
  const folder=localFolders.get(i);
  if(!folder)return folderIntro(f);
  folderActions(f);f.stack=[folder];
  if(folder.kind==='directory'&&supportsDirectory()){
   // The browser opens its native system dialog in the remembered location.
   await chooseFolder(f,true);
  }else await readFolder(f);
 }
 async function chooseFolder(f,reopen=false){
  const i=+f.dataset.space,prevFolder=localFolders.get(i);
  if(!supportsDirectory()||f.legacy){f.querySelector('[data-folder-picker]').click();return}
  const options={mode:'read'};
  if(prevFolder?.kind==='directory')options.startIn=prevFolder;
  else options.id='alethe-'+i;
  let handle;
  try{handle=await window.showDirectoryPicker(options)}
  catch(err){
   if(!folderLive(f))return;
   if(err.name==='AbortError'){
    if(reopen)await readFolder(f,false);
    return;
   }
   f.legacy=true;
   if(reopen)await readFolder(f,false);
   say(T('系统窗口不可用，可以点「选择文件夹」或「更换文件夹」在本页浏览。','System picker unavailable. Choose a folder again to view it for this session.'));
   return;
  }
  if(!folderLive(f))return;
  // Opening a child in the system dialog must not silently rebind the project.
  if(reopen&&prevFolder){
   let parts=null;
   try{parts=await prevFolder.resolve(handle)}catch{}
   if(!folderLive(f))return;
   f.stack=[prevFolder];if(parts?.length)f.stack.push(handle);
   if(!parts)say(T('保留了原来的关联。要切换目录，请点「更换文件夹」。','Use Change folder to link a different location.'));
   return readFolder(f);
  }
  const s=db.spaces[i],key=s.folderKey||'folder:'+ids();
  localFolders.set(i,handle);f.stack=[handle];
  try{
   await fileTx('readwrite',store=>store.put(handle,key));
   s.folderKey=key;
   if(!persist())throw Error();
  }catch{if(folderLive(f))say(T('当前浏览器无法记住目录，刷新后需要重新选择。','The folder will be available for this session only.'))}
  if(!folderLive(f))return;
  folderActions(f);return readFolder(f);
 }
 function legacyFolder(input){
  const f=input.form,files=Array.from(input.files);if(!files.length)return;
  const rootFolder={name:files[0].webkitRelativePath.split('/')[0]||T('本地文件','Local files'),children:new Map()};
  for(const file of files){
   const parts=file.webkitRelativePath.split('/').slice(1,-1);
   let parent=rootFolder;
   for(const name of parts){
    if(!parent.children.has(name))parent.children.set(name,{name,children:new Map()});
    parent=parent.children.get(name);
   }
   parent.children.set(file.name,{name:file.name,file});
  }
  input.value='';const i=+f.dataset.space;
  localFolders.set(i,rootFolder);f.stack=[rootFolder];
  if(db.spaces[i].folderKey)forgetHandle(i);
  folderActions(f);readFolder(f);
 }
 async function forgetHandle(i){
  const s=db.spaces[i],key=s.folderKey;
  if(!key)return;
  delete s.folderKey;persist();
  try{await fileTx('readwrite',store=>store.delete(key))}catch{}
 }
 async function unlinkFolder(f){
  const i=+f.dataset.space;
  f.readId=ids();dropPreview();localFolders.delete(i);f.stack=[];f.entries=[];
  folderIntro(f);await forgetHandle(i);
  if(folderLive(f))say(T('已解除关联，本地文件未改变。','Folder unlinked. Files are unchanged.'));
 }
 const isFolder=x=>x.kind==='directory'||!!x.children;
 async function readFolder(f,ask=true){
  const folder=f.stack.at(-1);if(!folder)return;
  dropPreview();const stamp=ids();f.readId=stamp;
  const pending=()=>folderLive(f)&&stamp===f.readId;
  explorerMessage(f,T('正在读取文件名…','Reading file names…'));
  try{
   const entries=[];
   if(folder.kind==='directory'){
    const mode={mode:'read'};
    const access=ask?await folder.requestPermission(mode):await folder.queryPermission(mode);
    if(!pending())return;
    if(access!=='granted'){
     f.querySelector('.explorer-content').innerHTML=help(T('再次允许只读访问，即可在这里浏览。','Allow read access to view this folder.'))+B('folder-view',T('允许浏览','Allow access'),'folder-open');
     return paint();
    }
    for await(const handle of folder.values()){
     if(!pending())return;
     entries.push(handle);
    }
   }else entries.push(...folder.children.values());
   if(!pending())return;
   const coll=new Intl.Collator(db.lang,{numeric:true});
   f.entries=entries.sort((a,b)=>Number(isFolder(b))-Number(isFolder(a))||coll.compare(a.name,b.name));
   drawFolder(f,0);
  }catch{
   if(pending())explorerMessage(f,T('暂时无法读取这个目录。请检查文件夹是否仍在原处，或更换文件夹。','Location unavailable. Check the folder or choose another one.'));
  }
 }
 function breadcrumbs(f){
  return '<div class="folder-trail">'+f.stack.map((x,i)=>(i?icon('chevron-right'):'')+
   '<button type="button" data-open="folder-back:'+i+'">'+esc(x.name)+'</button>').join('')+'</div>';
 }
 function drawFolder(f,page){
  const items=f.entries,step=65,start=page*step;
  f.pageIndex=page;dropPreview();
  f.querySelector('.explorer-content').innerHTML=breadcrumbs(f)+
   '<div class="folder-items">'+(items.slice(start,start+step).map((h,j)=>
    `<button type="button" data-open="folder-item:${start+j}">${icon(isFolder(h)?'folder-closed':glyph(h.name))}<span class="grow">${esc(h.name)}</span>${icon(isFolder(h)?'chevron-right':'file-search')}</button>`).join('')||help(T('文件夹是空的。','This folder is empty.')))+'</div>'+
   '<div class="line folder-meta"><small>'+T('只读 · '+items.length+' 项','Read only · '+items.length+' items')+'</small><div class="inline">'+
    (page?B('folder-page:'+(page-1),T('上一页','Previous')):'')+(start+step<items.length?B('folder-page:'+(page+1),T('下一页','Next')):'')+'</div></div>';
  paint();
 }
 function parentFolder(f,n){
  f.stack.length=n+1;readFolder(f);
 }
 async function visitEntry(f,index){
  const h=f.entries[index];
  if(isFolder(h)){f.stack.push(h);return readFolder(f)}
  const stamp=ids();f.readId=stamp;f.openFile=null;
  const section=f.querySelector('.explorer-content');
  try{
   const file=h.file||await h.getFile();
   if(!folderLive(f)||stamp!==f.readId)return;
   f.openFile=file;dropPreview();
   let preview='';
   if(/^image\/(png|jpeg|webp|gif|avif)$/.test(file.type)&&file.size<=20*1048576){
    previewURL=URL.createObjectURL(file);
    preview='<img class="folder-image" alt="'+esc(h.name)+'" src="'+previewURL+'">';
   }else if(/\.(txt|md|csv|json|js|py|css|html|mdx|ts|markdown|log|xml|yml)$/i.test(h.name)){
    const body=await file.slice(0,100000).text();
    if(!folderLive(f)||stamp!==f.readId)return;
    preview='<pre class="folder-text">'+esc(body)+(file.size>100000?'\n…':'')+'</pre>';
   }else preview=help(T('这个文件无法在网页中预览，请在系统窗口中查看。','Preview is unavailable. View the file in the system window.'));
   section.innerHTML=breadcrumbs(f)+'<div class="folder-meta line"><b>'+esc(h.name)+'</b><small>'+size(file.size)+'</small></div>'+preview;
  }catch{if(folderLive(f)&&stamp===f.readId)explorerMessage(f,T('文件已移动或无法访问。','File unavailable.'))}
  if(folderLive(f)&&stamp===f.readId){
   section.insertAdjacentHTML('beforeend','<div class="inline extra">'+B('folder-page:'+f.pageIndex,T('返回列表','Back to list'),'chevron-left')+(f.openFile?primary('kb-from-folder',T('添加到参考文献','Add to references'),'book-open'):'')+'</div>');paint();
  }
 }


 const picker=(id,label,folder=false)=>B('browse:'+id,label,folder?'folder-open':'files')+`<input type="file" hidden multiple data-picker="${id}" ${folder?'webkitdirectory':id==='notes'?'accept=".txt,.md,.mdx,.markdown"':''}>`;
 function importDialog(){
  rows=[];
  modal(T('导入灵感碎片','Import notes'),'import',
    `<div class="field">${T('扫描路径','Scan location')}<div class="fileline"><span id="selected">${T('选择 Obsidian 库或本地笔记','Choose an Obsidian vault or notes')}</span>${picker('dir',T('选择文件夹','Folder'),true)+picker('notes',T('选择文件','Files'))}</div>
    ${help(T('读取选中的 Markdown 和 TXT，每个文件最多 1 MB。也可以直接粘贴一段笔记。','Markdown and TXT up to 1 MB each, or paste a note below.'))}</div>`+
    memo(T('粘贴碎片（可选）','Paste a note (optional)'),'paste','',T('在这里粘贴想法…','Paste a thought…'),2)+
    field(T('主题关键词（可选）','Keywords (optional)'),'keywords','',T('例如，小游戏 玩法 变现','Separate keywords with spaces'))+owner(area())+
    `<label class="check"><input type="checkbox" name="auto" checked>${T('自动判断与已有想法的关联（有则并入卡片，无则进灵感池）','Merge matches into ideas and send other notes to the inbox.')}</label>
    <div id="results">${help(T('点「扫描」预览匹配结果，再选择要导入的碎片。','Scan to preview matches.'))}</div>`,
    cancel()+B('scan',T('扫描','Scan'))+submit(T('导入选中','Import selected')),'wide');
 }
 function matchIdea(a,s){
  const list=projects().filter(x=>a<0||x.a===a);
  const names=list.filter(x=>x.title.length>=2&&s.toLowerCase().includes(x.title.toLowerCase()));
  if(names.length===1)return names[0];
  const tags=list.filter(x=>x.tags.filter(t=>t.length>1&&s.includes(t)).length>=2);
  if(!names.length&&tags.length===1)return tags[0];
 }
 async function scan(f){
  const inputs=many('[data-picker]',f).flatMap(el=>Array.from(el.files)),paste=val(f,'paste'),a=+val(f,'a'),auto=f.elements.auto.checked;
  if(!inputs.length&&!paste)return say(T('请先选择文件或粘贴笔记。','Choose files or paste text first.'));
  const terms=val(f,'keywords').toLowerCase().split(/[\s,，、]+/).filter(Boolean),stamp=ids(),items=[];f.dataset.stamp=stamp;
  $('#results').textContent=T('正在扫描…','Scanning…');
  const seen=new Set(active().flatMap(x=>[x.body,...x.body.split('\n\n')]));
  let skipped=0,used=0;
  function add(s,name){
   s=s.trim();
   if(!s||seen.has(s)||s.length+used>1500000){skipped++;return}
   const raw=name+'\n'+s;
   if(terms.length&&!terms.some(t=>raw.toLowerCase().includes(t)))return;
   used+=s.length;seen.add(s);
   const match=auto&&matchIdea(a,raw);
   items.push({title:head(s.match(/^#\s+(.+)$/m)?.[1]||name||s.split('\n')[0],120),body:s,match:match?.id,a:auto?-1:a});
  }
  if(paste)add(paste,'');
  for(const file of inputs){
   if(!f.isConnected||f.dataset.stamp!==stamp)return;
   if(!/\.(txt|mdx?|markdown)$/i.test(file.name)||file.size>1048576){skipped++;continue}
   try{add(await file.text(),file.name.replace(/\.[^.]+$/,''))}catch{skipped++}
  }
  if(!f.isConnected||f.dataset.stamp!==stamp)return;
  rows=items;
  $('#results').innerHTML=help(T('找到 '+rows.length+' 条碎片','Found '+rows.length+' notes')+(skipped?T('，跳过 '+skipped+' 个重复、空白、过大或不支持的文件。',' · Skipped '+skipped+' duplicates or unsupported files.'):'') )+
   `<div class="checks">${rows.map((r,i)=>`<label class="check"><input type="checkbox" name="note" value="${i}" checked><span class="grow"><b>${esc(r.title)}</b>${r.body===r.title?'':'<small>'+esc(head(r.body,65))+'</small>'}</span><small>${esc(r.match?T('并入 · ','Merge · ')+live(r.match).title:spaceName(r.a))}</small></label>`).join('')}</div>`;
 }
 function importNotes(f){
  const selected=many('[name=note]:checked',f).map(el=>rows[+el.value]).filter(Boolean);
  if(!selected.length)return say(T('请先扫描，再勾选要导入的碎片。','Scan and select notes first.'));
  const copy=JSON.stringify(db);let merged=0;
  for(const r of selected){
   const x=live(r.match);
   if(x){x.body=[x.body,r.title===r.body?'':'—— '+r.title,r.body].filter(Boolean).join('\n\n');merged++}
   else{const idea=mk(r.a,r.title,{body:r.body});idea.tags=suggest(idea);db.ideas.unshift(idea)}
  }
  if(!persist()){Object.assign(db,JSON.parse(copy));return say('')}
  finish(T('已导入 '+selected.length+' 条，其中 '+merged+' 条并入已有想法。','Imported '+selected.length+' notes, merged '+merged+'.'),destPage(selected.find(r=>!r.match)?.a??live(selected[0].match).a));
 }
 function urlDialog(){
  modal(T('导入链接','Import link'),'url',field(T('网页 / 视频链接','Web or video link'),'url','','https://www.xiaohongshu.com/explore/…  /  https://b23.tv/…','type="url" autofocus required')+
   help(T('支持小红书、B 站、抖音、公众号和普通网页。尝试读取公开页面，受限时保留原链接。','Read public pages when available. Restricted pages are saved as links.'))+
   owner(area())+`<details><summary>${T('手动补充标题和正文（可选）','Optional title and text')}</summary>${field(T('标题','Title'),'title')+memo(T('正文 / 详情','Details'),'body')}</details>`,cancel()+submit(T('解析并导入','Parse and import')));
 }
 async function importUrl(f){
  const url=urlOf(val(f,'url'));if(!url)return say(T('请填写有效的 http 或 https 链接。','Use an HTTP or HTTPS link.'));
  const a=+val(f,'a'),u=new URL(url),host=u.hostname.replace(/^www\./,'');
  let name=val(f,'title'),summary='',body=val(f,'body');
  const save=f.querySelector('[type=submit]');save.disabled=true;save.textContent=T('解析中…','Reading…');
  if(!name&&!body&&u.protocol==='https:'&&host.includes('.')&&!/^\d+\./.test(host)&&!host.endsWith('.local')){
   try{
    const res=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(4500)});
    if(res.ok&&/text\/html/i.test(res.headers.get('Content-Type'))&&Number(res.headers.get('Content-Length')||0)<2500000){
     const template=document.createElement('template');template.innerHTML=(await res.text()).slice(0,2000000);
     const doc=template.content;
     name=head((doc.querySelector('meta[property="og:title"]')?.content||doc.querySelector('title')?.textContent||'').trim(),200);
     summary=head((doc.querySelector('meta[name="description"],meta[property="og:description"]')?.content||'').trim(),450);
     body=many('article p,main p',doc).map(p=>p.textContent.trim()).filter(Boolean).join('\n\n').slice(0,14000);
    }
   }catch{}
  }
  if(!f.isConnected)return;
  const service=[['xiaohongshu',T('小红书','Xiaohongshu')],['xhslink',T('小红书','Xiaohongshu')],['bilibili',T('B站','Bilibili')],['b23.tv',T('B站','Bilibili')],['douyin',T('抖音','Douyin')],['weixin.qq',T('公众号','WeChat')]].find(([s])=>host.includes(s))?.[1]||host;
  let path=u.pathname.split('/').filter(Boolean).pop()||'';
  try{path=decodeURIComponent(path).replace(/[-_]/g,' ')}catch{}
  const item=mk(a,name||head([service,path].filter(Boolean).join(' · '),120),{url,body,summary:summary||head(body,145)||url});
  item.tags=[...new Set([service,...suggest(item)])].slice(0,4);db.ideas.unshift(item);
  finish(name||body||summary?T('链接已导入','Link imported'):T('该页面限制读取，已保存原链接，可在卡片中补充正文。','Page unavailable. Saved the link for manual editing.'),destPage(a));
 }
 // Keep local files and handles in IndexedDB. Original files are never modified.
 let conn;
 async function fileTx(mode,fn){
  conn??=new Promise((resolve,reject)=>{
   const req=indexedDB.open(riverFileDb(db.storageGeneration),1);
   req.onupgradeneeded=()=>req.result.createObjectStore('copies');
   req.onsuccess=()=>{req.result.onversionchange=()=>req.result.close();resolve(req.result)};req.onerror=()=>reject(req.error);
  });
  const storage=await conn;
  return new Promise((resolve,reject)=>{
   const tx=storage.transaction('copies',mode);let r;
   tx.oncomplete=()=>resolve(r?.result);tx.onabort=tx.onerror=()=>reject(tx.error);
   try{r=fn(tx.objectStore('copies'))}catch(error){tx.abort();reject(error)}
  });
 }
 const size=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':n>=1024?(n/1024).toFixed(1)+' KB':n+' B';
 const glyph=s=>/\.(png|jpe?g|avif|webp|gif)$/i.test(s)?'image':/\.(py|js|html|ts|css|c|cs|java|cpp|go)$/i.test(s)?'file-code-2':/\.(mov|mp4|webm)$/i.test(s)?'video':'file-text';
 const what=x=>[x.kind==='page'?T('思路笔记','Note'):x.kind==='example'?T('示例素材','Example'):x.kind==='ref'?x.blob?T('本地文献','Local reference')+' · '+size(x.size):T('参考资料','Reference'):x.kind==='archive'?x.blob?size(x.size):T('仅路径','Path only'):T('想法','Idea'),x.a<0&&x.kind?x.kind==='archive'?T('待确认','To review'):T('未关联工作台','No workspace'):spaceName(x.a),materials.name(x)].filter(Boolean).join(' · ');
 const row=(x,extra='')=>`<div class="item-row"><button type="button" class="item-name" data-open="${x.kind?'file':'edit'}:${x.id}"><span class="small-glyph">${icon(x.glyph||spaceGlyph(x.a))}</span><span class="grow"><b>${esc(x.title)}</b><small>${esc(what(x))}</small></span></button><div class="inline">${extra}</div></div>`;
 const fileRow=x=>row(x,(x.blob?mini('download:'+x.id,T('下载副本','Download'),'download'):'')+
  mini('kb-move:'+x.id,T('移入知识库','Move to library'),'folder-input')+
  (x.a<0?B('move:'+x.id,T('确认归属','Assign')):mini('connect:'+x.id,T('关联想法','Link idea'),'link'))+mini('trash:'+x.id,T('移入回收站','Move to trash'),'trash-2'));
 async function fileDetail(x){
  modal(esc(x.title),'info',`<div class="inline">${icon(x.glyph)}${esc(what(x))}</div>`+(x.body?`<p class="read">${esc(x.body)}</p>`:'')+ext(x.url)+(x.path?help(x.path):'')+
   (x.blob?'<div id="material-preview" hidden></div>':'')+
   box(T('关联想法','Linked ideas'),parents(x).map(y=>row(y)).join('')||help(T('还没有关联的想法。','No linked ideas.')),'link'),
   (x.blob?B('download:'+x.id,T('下载副本','Download'),'download'):'')+B('kb-move:'+x.id,T('移入知识库','Move to library'),'folder-input')+primary((x.a<0?'move:':'connect:')+x.id,x.a<0?T('确认归属','Assign'):T('关联想法','Link idea')));
  if(!x.blob)return;
  const el=$('#material-preview');
  try{
   const file=await getFile(x.id);
   if(!el.isConnected)return;
   if(/\.(txt|md|mdx|markdown|csv|json|log|bib|bibtex|ris|tex|enw|xml)$/i.test(x.title)){
    const text=await file.slice(0,100000).text();
    el.innerHTML='<pre class="folder-text">'+esc(text)+(file.size>100000?'\n…':'')+'</pre>';
   }else if(/^image\/(png|jpeg|webp|gif|avif)$/.test(file.type)&&file.size<=20*1048576){
    previewURL=URL.createObjectURL(file);
    el.innerHTML='<img class="folder-image" alt="'+esc(x.title)+'" src="'+previewURL+'">';
   }else if(/\.pdf$/i.test(x.title)&&await file.slice(0,5).text()==='%PDF-'){
    if(!el.isConnected)return;
    previewURL=URL.createObjectURL(file.slice(0,file.size,'application/pdf'));
    el.innerHTML=`<a class="btn" href="${previewURL}" target="_blank" rel="noopener noreferrer">${icon('external-link')}${T('打开 PDF','Open PDF')}</a>`;paint();
   }else el.innerHTML=help(T('可下载副本，在本机打开此文件。','Download a copy to open this file locally.'));
  }catch{el.innerHTML=help(T('当前浏览器未找到该副本。','File copy unavailable.'))}
  el.hidden=false;
 }
 const materials=createRiverMaterials({
  db,files,live,area,spaceName,fileRow,what,glyph,size,fileTx,dropPreview,
  $,many,dialog,T,esc,ids,fold,urlOf,icon,B,mini,primary,field,memo,pick,val,picker,owner,
  title,help,empty,submit,cancel,modal,close,render,paint,persist,say,segment,tones
 });
 function archivePage(){
  return title(T('归档库','Archive'),T('为资料和源文件留一份浏览器副本，原文件保持不变。','Keep a browser copy of your files. Originals stay in place.'))+
   box(T('归档','Add files'),`<form class="stack" data-mode="archive">
    <div class="fileline">${picker('archive',T('选择文件','Select files'))}<span id="selected">${T('可一次选择多个文件','Select one or more files')}</span></div>
    ${memo(T('文件路径（每行一个）','File paths (one per line)'),'paths','','D:\\projects\\demo\\src\\main.py\nD:\\assets\\cover.psd',4)}
    ${help(T('选择文件会保存副本。手动填写路径只建立索引，浏览器无法直接读取电脑上的路径。','Select files to save copies. Typed paths are saved as references only.'))}
    <div class="pair">${owner(-1,'file')}${materials.select()}</div><div class="inline">${submit(T('归档','Archive'))}</div></form>`,'plus')+
   box(T('已归档文件','Archived files')+'  '+archive().length,archive().map(fileRow).join('')||help(T('归档库还是空的。','No archived files yet.')),'folder-closed');
 }
 async function archiveFiles(f){
  const paths=[...new Set(val(f,'paths').split(/\r?\n/).map(s=>s.trim()).filter(Boolean))];
  const a=+val(f,'a'),selected=Array.from(f.querySelector('[data-picker]').files);
  if(!paths.length&&!selected.length)return say(T('请选择文件或填写路径。','Select a file or add a path.'));
  return materials.ingest(f,a,val(f,'libraryId'),selected,paths,'archive');
 }
 function moveItem(x){
  if(firstSpace()<0)return newSpace();
  modal(x.kind?T('确认归属','Assign workspace'):T('归入工作台','Move to workspace'),'move',`<b>${esc(x.title)}</b>`+owner(firstSpace(),'required'),cancel()+submit(T('确认','Confirm')),'',x.id);
 }
 function refModal(){
  modal(T('添加参考文献','Add reference'),'ref',field(T('文献 / 资料名称','Title'),'title','','','autofocus required')+
   field(T('来源链接（可选）','Source URL (optional)'),'url','','https://','type="url"')+memo(T('作者、出处与摘录','Author, source and notes'),'body')+
   materials.select()+pick(T('关联想法（可选）','Link idea (optional)'),'idea',[['',T('暂不关联','Not now')],...active().filter(x=>x.a===area()).map(x=>[x.id,x.title])]));
 }
 function saveRef(f){
  const title=val(f,'title'),url=val(f,'url'),idea=live(val(f,'idea'));
  if(!title||url&&!urlOf(url))return say(T('请检查标题和链接格式。','Check the title and URL.'));
  const r={id:ids(),a:area(),libraryId:val(f,'libraryId'),kind:'ref',glyph:'book-open',title,url,body:val(f,'body'),created:now()};
  db.files.unshift(r);if(idea)idea.links.push(r.id);finish(T('已添加参考文献','Reference added'));
 }
 function refsPage(a){
  const items=files().filter(r=>r.a===a||parents(r).some(x=>x.a===a));
  return `<div class="toolbar">${primary('ref',T('添加参考文献','Add reference'),'plus')}${B('kb-ref',T('从本地导入','Import local files'),'file-up')}${B('archive',T('归档文件','Archive files'),'archive')}</div>`+
    (items.length?box(T('文献与关联资料','References and linked materials'),items.map(fileRow).join(''),'book-open'):empty(T('把文献、文章或源文件放在这里，方便创作时查阅。','Add a source, note or file for this workspace.'),'book-open'));
 }
 function connect(x){
  const list=projects().filter(y=>y!==x);
  if(!list.length)return say(T('请先在工作台新建一个想法。','Create a workspace idea first.'));
  modal(T('索引关联','Connections'),'connect',
   (x?`<b>${esc(x.title)}</b>`:'')+
   pick(T('选择想法','Select idea'),'idea',list.map(y=>[y.id,y.title+' · '+spaceName(y.a)]),list.find(y=>y.a===x?.a)?.id)+
   (x?'':pick(T('关联资料或灵感','Material or note'),'item',[...files(),...pool()].map(y=>[y.id,y.title]))),cancel()+submit(T('关联','Link')),'',x?.id);
 }
 // The index only reads visible content. Filtering never changes a saved association.
 const freshIndex=()=>({mode:0,query:'',selected:new Set(),expanded:false,onlyLinked:false,limit:20});
 let library=freshIndex(),indexItems=[],indexTags=[];
 function indexPage(){
  const ideas=active(),byId=new Map([...ideas,...files()].map(x=>[x.id,x]));
  indexTags=tagCounts(ideas);
  const available=new Set(indexTags.map(t=>t.key));
  for(const k of library.selected)if(!available.has(k))library.selected.delete(k);
  indexItems=ideas.map(x=>{
   const related=x.links.map(id=>byId.get(id)).filter(Boolean);
   return {x,related,keys:uniqueTags(x.tags),titles:[x,...related].map(y=>fold(y.title+' '+materials.name(y)))};
  });
  const label=library.mode?T('搜索想法或素材名称','Search idea or material names'):T('输入标签关键词','Search tag keywords');
  return `<div class="index-heading">${title(T('索引关联','Connections'),T('按标签或名称查找想法，查看关联的灵感与素材。','Find ideas by tag or name and explore linked notes and materials.'))}
   ${primary('connect',T('建立关联','Link items'),'plus')}</div>
   <section class="sheet library-panel" aria-labelledby="library-title">
    <div class="sheet-head"><h2 id="library-title">${icon('folder-search')}${T('检索库','Library')}</h2>
      ${segment('library-mode',[T('按标签检索','By tag'),T('按名称检索','By name')],library.mode)}</div>
    <div class="search-field">${icon('search')}<input id="link-search" type="search" autocomplete="off" value="${esc(library.query)}" placeholder="${label}" aria-label="${label}">
    <button type="button" class="ar-iconbtn" aria-label="${T('清空关键词','Clear keywords')}" id="clear-keywords" data-open="clear-keywords" ${library.query?'':'hidden'}>${icon('x')}</button></div>
    <div id="library-tags" ${library.mode?'hidden':''}>${libraryTags()}</div>
   </section>
   <div class="index-summary"><div><strong>${T('检索结果','Results')}</strong><small role="status" id="hit-count"></small></div>
    <label class="check"><input id="linked-only" type="checkbox" ${library.onlyLinked?'checked':''}>${T('仅看已关联','Linked only')}</label></div>
   <div id="links">${indexRows()}</div>`;
 }
 const indexTerms=()=>fold(library.query).split(/[\s,，、]+/).map(t=>library.mode?t:tagKey(t)).filter(Boolean);
 function libraryTags(){
  if(library.mode)return '';
  if(!indexTags.length)return help(T('在想法卡片顶部选择或新建标签，保存后即可检索。','Choose or create tags in an idea and save to index them.'));
  const {selected,expanded}=library,terms=indexTerms();
  const tags=indexTags.filter(t=>selected.has(t.key)||!terms.length||terms.some(w=>t.key.includes(w)));
  const chip=t=>`<button type="button" class="keyword" data-tone="${colorFor(t.name)}" data-open="library-tag" data-tag="${esc(t.key)}" aria-pressed="${selected.has(t.key)}">
    ${selected.has(t.key)?icon('check'):''}<span>${esc(t.name)}</span><small>${t.n}</small></button>`;
  const list=tags.filter((t,i)=>expanded||i<10||selected.has(t.key));
  return `<div class="keyword-list"><button type="button" class="keyword all-tags" data-open="library-all" aria-pressed="${!selected.size&&!terms.length}">${T('全部','All')}</button>
   ${list.map(chip).join('')}
   ${tags.length>10?`<button class="tag-expand" type="button" data-open="library-expand" aria-expanded="${expanded}">${expanded?T('收起','Less'):T('展开全部','Show all')}${icon(expanded?'chevron-up':'chevron-down')}</button>`:''}</div>
   ${selected.size?`<div class="selected-note">${T('同时包含所选标签','Matches all selected tags')}<button data-open="library-reset" type="button">${T('清除筛选','Clear filters')}</button></div>`:''}`;
 }
 function indexItem({x,related,keys}){
  const name=x.a<0?T('灵感池','Inbox'):spaceName(x.a);
  const tags=[...keys].map(([key,label])=>`<button type="button" data-open="library-only-tag" data-tag="${esc(key)}">${tagChip(label)}</button>`).join('');
  return `<article class="sheet result">
   <div class="result-head">
    <button type="button" class="item-name" data-open="edit:${x.id}"><span class="small-glyph">${icon(spaceGlyph(x.a))}</span><span class="grow"><b>${esc(x.title)}</b><small>${esc(name)}</small></span></button>
    <div class="result-tags">${tags}</div>
    ${B('edit:'+x.id+':links',related.length?T('管理关联','Manage links'):T('添加关联','Add links'),'link','quiet')}
   </div>
   ${related.length?`<div class="related-list">${related.map(y=>row(y,mini('unlink:'+x.id+':'+y.id,T('解除关联','Unlink'),'unlink'))).join('')}</div>`:''}
   </article>`;
 }
 function indexRows(){
  const {selected,mode,onlyLinked,limit}=library,terms=indexTerms();
  const matches=indexItems.filter(({keys,titles,related})=>{
   if(onlyLinked&&!related.length)return false;
   if(!mode&&![...selected].every(k=>keys.has(k)))return false;
   const values=mode?titles:[...keys.keys()];
   return terms.every(q=>values.some(v=>v.includes(q)));
  });
  const count=matches.length;
  library.count=count;
  return count?matches.slice(0,limit).map(indexItem).join('')+(count>limit?B('library-more',T('显示更多','Show more')):''):
   empty(indexItems.length?T('没有匹配的想法，试试其他关键词。','No matching ideas. Try another keyword.'):T('创建想法并添加标签后，就能在这里检索。','Create an idea and add tags to search here.'),'search',
    indexItems.length?B('library-reset',T('清除筛选','Clear filters')):B('idea',T('新建想法','New idea'),'plus'));
 }
 function updateIndex(reset=true){
  if(reset)library.limit=20;
  const el=$('#link-search');
  if(el.value!==library.query)el.value=library.query;
  $('#clear-keywords').hidden=!library.query;
  $('#library-tags').innerHTML=libraryTags();
  $('#links').innerHTML=indexRows();
  $('#hit-count').textContent=T(library.count+' 条',library.count+' results');
  paint();
 }
 function libraryAction(action,b,id){
  if(action==='library-mode'||action==='library-only-tag'){
   library=freshIndex();
   if(action==='library-mode')library.mode=+id;
   else library.selected.add(b.dataset.tag);
   render();$('#link-search').focus();return;
  }
  if(action==='library-tag'){
   const k=b.dataset.tag;
   if(library.selected.has(k))library.selected.delete(k);else library.selected.add(k);
   library.query='';
   if(indexTags.findIndex(t=>t.key===k)>=10)library.expanded=true;
  }
  if(action==='library-expand')library.expanded=!library.expanded;
  if(action==='library-all'){library.selected.clear();library.query='';library.expanded=false}
  if(action==='library-reset'){library={...freshIndex(),mode:library.mode};render();$('#link-search').focus();return}
  if(action==='clear-keywords')library.query='';
  if(action==='library-more')library.limit+=20;
  updateIndex(action!=='library-more');
  if(action==='library-tag')many('.keyword[data-tag]').find(el=>el.dataset.tag===b.dataset.tag)?.focus({preventScroll:true});
  else if(action==='library-expand')$('.tag-expand')?.focus({preventScroll:true});
  else if(action!=='library-more')$('#link-search').focus({preventScroll:true});
 }

 function cleanPage(){
  const bin=[...all(),...db.pages].filter(x=>x.trash&&inView(x));
  return title(T('清理空间','Clean up'),T('扫描只读取大小和类型。确认后才会把选中的应用副本移入回收站。','Review file sizes and types. Only confirmed app copies move to trash.'))+
   box('',`<div class="stack"><div class="field">${T('要清理的目录','Location')}<div class="fileline"><span id="selected">${T('归档库 · 浏览器中的副本','Archive · browser copies')}</span>${picker('cleanup',T('选择本地目录','Local folder'),true)}</div></div>
   ${help(T('本地目录仅供查看。浏览器不能移动或删除你电脑上的原文件。','Folders are read-only. Originals stay in place.'))}
   <div class="inline">${primary('clean-scan',T('开始扫描','Scan'),'scan-search')}${B('clean-reset',T('切回归档库','Use archive'))}</div></div>`)+
   `<div id="clean-results">${box('',help(T('还没有扫描结果。','No scan results yet.')))}</div>`+
   removedSpaces()+box(T('应用回收站','App trash')+'  '+bin.length,bin.map(x=>`<div class="item-row"><span class="grow">${esc(x.title)}<small>${esc(what(x))}</small></span>${B('restore:'+x.id,T('还原','Restore'),'archive-restore')}${mini('purge:'+x.id,T('永久删除','Delete permanently'),'trash-2')}</div>`).join('')||help(T('回收站为空。','Nothing in trash.')),'trash-2');
 }
 function cleanScan(){
  const local=Array.from($('[data-picker="cleanup"]').files);
  const list=local.length?local.map(f=>({title:f.webkitRelativePath||f.name,size:f.size})):archive().filter(x=>x.blob);
  list.sort((a,b)=>b.size-a.size);
  const total=list.reduce((s,x)=>s+x.size,0);
  const data=list.length?`<div class="checks">${list.map(x=>`<label class="check">${x.id?`<input type="checkbox" name="clean" value="${x.id}">`:icon(glyph(x.title))}<span class="grow">${esc(x.title)}</span><small>${esc(x.title.match(/\.([a-z0-9]{1,12})$/i)?.[1]?.toUpperCase()||T('文件','File'))} · ${size(x.size)}</small></label>`).join('')}</div>`+
   (local.length?help(T('只读扫描，未更改任何文件。','Read only. No files changed.')):B('clean-move',T('移入应用回收站','Move to trash'),'trash-2')):help(T('没有可清理的副本。路径索引不占用文件存储空间。','No copies. Path entries contain no files.'));
  $('#clean-results').innerHTML=box(T('扫描结果','Results')+' · '+list.length+T(' 个文件',' files')+' · '+size(total),data,'files');paint();
 }
 function trash(items,permanent=false){
  if(!items.length)return say(T('请先勾选文件。','Select files first.'));
  modal(permanent?T('永久删除所选记录？','Delete permanently?'):T('移入应用回收站？','Move to app trash?'),'trash',help(head(items.map(x=>x.title).join('、'),180))+
   help(permanent?T('此操作无法撤销，不影响电脑上的原文件。','This cannot be undone. Originals stay on disk.'):T('可以在「清理空间」中还原，电脑上的原文件保持不变。','Restore from Clean up at any time. Originals stay on disk.')),
   cancel()+submit(permanent?T('永久删除','Delete permanently'):T('确认移入','Move to trash')),'compact');
  dialog.querySelector('form').toTrash={items,permanent};
 }
 async function trashCommit(f){
  const {items,permanent}=f.toTrash;
  if(permanent){
   const keys=items.flatMap(x=>x.blob?[x.id]:(x.images||[]).map(m=>m.id));
   try{if(keys.length)await fileTx('readwrite',s=>keys.forEach(id=>s.delete(id)))}
   catch{return say(T('未能删除副本，请重试。','Could not delete. Try again.'))}
   db.pages=db.pages.filter(x=>!items.includes(x));
   db.ideas=db.ideas.filter(x=>!items.includes(x));db.files=db.files.filter(x=>!items.includes(x));
   for(const x of db.ideas)x.links=x.links.filter(k=>!items.some(y=>y.id===k));
  }else for(const x of items)x.trash=true;
  finish(permanent?T('记录已删除','Deleted'):T('已移入回收站','Moved to trash'));
 }
 const names=()=>[T('浏览量','Views'),T('点赞','Likes'),T('评论','Comments'),T('收藏','Saves'),T('分享','Shares')];
 const metrics=['views','likes','comments','saves','shares'];
 const engagement=r=>r.likes+r.comments+r.saves+r.shares;
 const rate=(n,d)=>d?(100*n/d).toFixed(1)+'%':'—';
 const suggestions=a=>projects().filter(x=>x.a===a).map(x=>`<option value="${esc(x.title)}"></option>`).join('');
 function metricDialog(id){
  if(firstSpace()<0)return newSpace();
  const r=db.stats.find(x=>x.id===id)||{a:chooseSpace(),date:iso()};
  const content=`<div class="pair">${owner(r.a,'required')}${field(T('统计日期','Date'),'date',r.date,'','type="date" required')}</div>
   ${field(T('作品名称','Work title'),'title',r.title,T('输入名称或选择已有想法','Enter or select a title'),'list="suggestions" required autofocus')}<datalist id="suggestions">${suggestions(r.a)}</datalist>
   <div class="pair">${field(T('发布平台','Platform'),'platform',r.platform,T('例如，小红书','e.g. YouTube'),'required')}${field(T('选题类型','Topic'),'topic',r.topic,T('例如，玩法演示','e.g. Gameplay'),'required')}</div>
   <div class="stats-inputs">${metrics.map((k,i)=>field(names()[i],k,r[k]??0,'','type="number" min="0" max="999999999999" step="1" required')).join('')}</div>`;
  modal(id?T('编辑数据','Edit record'):T('录入数据','Add record'),'metrics',content,cancel()+submit(),'wide',id);
 }
 function saveMetric(f){
  const data={id:editing||ids(),a:+val(f,'a')};
  for(const k of ['date','title','platform','topic']){data[k]=val(f,k);if(!data[k])return say(T('请补全作品信息。','Complete all fields.'))}
  for(const k of metrics)data[k]=+val(f,k);
  db.stats=[data,...db.stats.filter(x=>x.id!==editing)];
  if(area()>=0)current='space'+data.a;
  finish(T('已更新历史数据评估。','Analytics updated.'));
 }
 function metricsPage(a=-1){
  const list=db.stats.filter(x=>inView(x)&&(a<0||x.a===a));
  const sum=(arr,fn)=>arr.reduce((s,v)=>s+fn(v),0),fmt=n=>n.toLocaleString('en-US');
  const groups=[...new Set(list.map(r=>r.topic))].map(topic=>{
   const g=list.filter(r=>r.topic===topic);return {topic,count:g.length,views:sum(g,x=>x.views),n:sum(g,engagement)};
  }).sort((x,y)=>y.n-x.n);
  const total=sum(list,engagement),views=sum(list,x=>x.views),max=groups[0]?.n||1;
  const chart=`<div class="stats">${[[T('总浏览量','Total views'),fmt(views)],[T('互动总数','Interactions'),fmt(total)],[T('互动率','Interaction rate'),rate(total,views)]].map(([k,v])=>`<div><small>${k}</small><strong>${v}</strong></div>`).join('')}</div>`+
   groups.map(g=>`<div class="line"><b>${esc(g.topic)} <small>× ${g.count}</small></b><span>${fmt(g.n)} ${T('次互动','interactions')} · ${rate(g.n,g.views)}</span></div><div class="bar"><i style="width:${100*g.n/max}%"></i></div>`).join('')+
   help(T('互动率 =（点赞 + 评论 + 收藏 + 分享）÷ 浏览量。按录入记录合计。','Interaction rate = (likes + comments + saves + shares) / views, aggregated across entries.'));
  return (a<0?title(T('全量数据评估','All analytics'),T('跨工作台汇总所有作品的互动数据，按选题类型做历史评估。','Compare interactions by topic across workspaces.')):'')+
   `<div class="toolbar">${primary('metrics',T('录入数据','Add record'),'plus')}${help(T('历史数据评估 · '+list.length+' 条记录','History · '+list.length+' records'))}</div>`+
   box(T('历史数据评估','Historical performance'),list.length?chart:help(T('还没有数据，先录入几篇作品的数据。','Add a few records to compare performance.')),'chart-column')+
   (list.length?box(T('作品明细','Records'),list.map(r=>`<div class="item-row"><div class="grow"><b>${esc(r.title)}</b><small>${esc([r.date,spaceName(r.a),r.platform,r.topic].join(' · '))}</small><small>${metrics.map((k,i)=>names()[i]+' '+fmt(r[k])).join('　')}</small></div>${mini('metrics:'+r.id,T('编辑数据','Edit'),'pencil')}${mini('remove-metric:'+r.id,T('删除记录','Delete'),'trash-2')}</div>`).join(''),'table-2'):'');
 }


 const models=createRiverModels({db,T,esc,icon,$,B,field,val,submit,cancel,modal,dialog,close,persist,say,paint});
 const remote=models.remote,provider=models.provider;
 function settingsPage(){
  return title(T('设置','Settings'))+updateCenter.settings()+box(T('界面语言','Interface language'),segment('lang',['English','中文'],db.lang==='en'?0:1)+floating.display()+widthSettings(),'languages')+
   floating.settings()+
   replies.settings()+
   box(T('模型设置','Model settings'),models.settings(),'sparkles')+
   backups.html()+
   '<div class="product-signature"><img src="./relethe-boat.webp" alt="" width="46" height="31"><div><strong>'+esc(document.title)+'</strong><p>'+T('让流入忘川的灵感逆流而归。','Let ideas drift back from the river of forgetfulness.')+'</p></div></div>';
 }
 function download(blob,name){
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 }
 async function getFile(id){
  const file=await fileTx('readonly',s=>s.get(id));if(!file)throw Error();return file;
 }
 const allPhotos=(data=db)=>[...data.ideas,...data.pages,...data.reviews,...data.resources].flatMap(x=>x.images||[]);
 async function photoDataURL(id,pending){
  const file=pending??await getFile(id);
  return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.readAsDataURL(file)});
 }
 async function makeSnapshot(){
  const data=structuredClone(db),blobs=Object.create(null);
  if(data.uiBlocks.length)data.uiBlockSources=await blocks.snapshot(data.uiBlocks);
  for(const x of [...data.files.filter(x=>x.blob),...allPhotos(data)])blobs[x.id]=await photoDataURL(x.id);
  return riverArchive.encode({...data,blobs});
 }
 async function markdown(){
  try{
   const contents=new Map(),entries=[...active(),...db.pages.filter(visible)];
   for(const x of entries)contents.set(x.id,await riverMarkdownBody(x,photoDataURL,T('图片','Image')));
   const result=entries.map(x=>x.kind==='page'?[
    '# '+x.title,spaceName(x.a)+' · '+T('思路笔记','Notes')+' · '+(db.notebooks.find(n=>n.id===x.noteFolder)?.title||T('未分类','Unfiled')),contents.get(x.id)
   ].join('\n\n'):[
   '# '+x.title,spaceName(x.a)+' · '+(x.published?T('已发布','Published'):T('未发布','Unpublished'))+' · '+iso(x.created),
   x.tags.map(t=>'#'+t).join(' '),x.summary,contents.get(x.id),x.url,criteria().map((l,i)=>l+' '+x.scores[i]).join(' · '),
   ...x.records.map((r,i)=>(i+1)+'. '+r.name+'\n   '+r.body),x.outline,x.tutorial,
   ...links(x).map(y=>'- '+y.title+' '+(y.url||y.path||''))
  ].filter(Boolean).join('\n\n')).join('\n\n---\n\n');
  download(new Blob(['\uFEFF',result],{type:'text/markdown;charset=utf-8'}),'ReLethe-'+iso()+'.md');
  }catch{say(T('导出未完成，请检查正文图片副本和可用内存。','Export failed. Check image copies and available memory.'))}
 }
 function storageInfo(){
  const total=[...db.files,...allPhotos(),...db.uiBlocks].reduce((s,x)=>s+(x.size||0),0);
  modal(T('数据目录','Data storage'),'info',box('localStorage',help(T('工作台、想法、笔记、评论、对话与索引','Workspaces, ideas, notes, reviews, chats and links')+' · '+size(new Blob([JSON.stringify(db)]).size)),'database')+
   box(T('本地文件 · IndexedDB','Local files · IndexedDB'),help(T('文件副本（含回收站与 UI Blocks）','Files including trash and UI Blocks')+' · '+size(total)),'hard-drive')+
   help(T('此处统计工作台正文与本地副本，不含备份历史。','Includes workbench records and local copies. Backup history is counted separately.')),B('close',T('关闭','Close')));
 }
 const assistLabels=()=>({outline:T('大纲','Outline'),tutorial:T('教程','Tutorial')});
 const output=(k,v)=>`<section class="sheet" id="out-${k}"><div class="sheet-head"><h3>${icon('sparkles')}${assistLabels()[k]}</h3>${mini('copy:'+k,T('复制','Copy'),'copy')}</div><p class="read" data-result="${k}">${esc(v)}</p></section>`;
 function localAssist(k,x){
  const point=x.summary||head(x.body,120)||x.title;
  const category=['gamepad-2','clapperboard','graduation-cap'].indexOf(spaceGlyph(x.a));
  const next=x.plan?.title||x.records.find(r=>r.name)?.name||(x.steps||+db.time<10?getStep(x)[1]:null)||[T('做一个只包含核心操作的可玩片段','Build a prototype of one mechanic'),T('录一段能展示结果的开场镜头','Record an opening shot that shows the result'),T('设计一组单变量对照实验','Design a controlled experiment')][category]||T('做出最小的可展示版本','Draft a small demonstrable version');
  const test=[T('请一位新玩家试玩，观察他第一次停下来的位置。','Watch where a new player first hesitates.'),T('把开头给一位观众看，请他复述视频主题。','Ask a viewer to describe the opening.'),T('保持数据集和评价指标一致，记录对照结果。','Use the same data and metrics for both comparisons.')][category]||T('让一位目标用户试用，记录最困惑的地方。','Ask one user for feedback.');
  if(k==='review'){
   const i=x.scores.indexOf(Math.min(...x.scores));
   const tip=[T('先缩小范围，给第一版设一个明确的完成条件。','Reduce scope and define a clear finish line.'),T('写出目标用户现在最费力的一步，比较使用前后的差别。','Compare the hardest step for users before and after.'),T('选一个最容易看出差别的瞬间，作为开头或封面。','Open with a moment that makes the difference visible.')][i];
   return T('根据你的评分，综合为 ','Your average score is ')+score(x)+'/10\n'+(new Set(x.scores).size===1?T('三项评分相同。','All scores are equal. '):T('优先验证「'+criteria()[i]+'」。','Focus on '+criteria()[i]+'. '))+tip+'\n\n'+next+T('。','. ')+test;
  }
  const steps=x.records.map((r,i)=>`${i+1}. ${r.name||T('步骤','Step')+' '+(i+1)}\n${r.body||T('补充操作和完成后的检查方法。','Add instructions and a way to check the result.')}`);
  if(k==='tutorial')return x.title+T(' · 制作教程',' · Tutorial')+'\n\n'+point+'\n\n'+steps.join('\n\n')+'\n\n'+T('验收方法','Verification')+'\n'+test;
  return [x.title,'1. '+T('核心想法','Core idea')+'\n'+point,'2. '+T('制作计划','Plan')+'\n'+(steps.join('\n')||next),'3. '+T('验证与复盘','Validation')+'\n'+test].join('\n\n');
 }
 async function generate(messages){
  const cfg=models.connection(),headers={'Content-Type':'application/json'};
  if(!cfg)throw Error('No active model');
  if(cfg.token)headers.Authorization='Bearer '+cfg.token;
  const response=await fetch(cfg.endpoint.endsWith('/chat/completions')?cfg.endpoint:cfg.endpoint+'/chat/completions',{method:'POST',headers,body:JSON.stringify({model:cfg.model,messages}),credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(45000)});
  if(!response.ok)throw Error();
  const answer=(await response.json()).choices?.[0]?.message?.content;
  if(typeof answer!=='string'||!answer.trim())throw Error();
  return answer.trim();
 }
 async function assist(k,b){
  if(!['outline','tutorial'].includes(k))return;
  const x={...live(editing),...readIdea(b.form)};
  if(!x.title){switchPane(0);b.form.elements.title.focus();return say(T('请先填写标题。','Add a title first.'))}
  if(k==='tutorial'&&!x.records.length)return say(T('请先填写至少一个制作步骤。','Add a step first.'));
  if(x[k]&&!confirm(T('用新生成的内容替换当前'+assistLabels()[k]+'吗？','Replace the current '+assistLabels()[k].toLowerCase()+'?')))return;
  const label=provider(),old=b.innerHTML;b.disabled=true;b.textContent=T('生成中…','Working…');
  try{
   const reply=remote()?await generate([{role:'user',content:T('用中文为这个想法写一份','Write an English ')+assistLabels()[k]+T('。基于提供的内容，给出具体建议。',' with actionable suggestions.\n')+JSON.stringify({title:x.title,body:x.body,summary:x.summary,ratings:x.scores,steps:x.records})}]):localAssist(k,x);
   if(!b.isConnected)return;
   if(k==='outline'){
    const field=$('#idea-outline');
    if(field.value.trim()!==x.outline&&!confirm(T('大纲已修改，仍要替换吗？','Replace the edits you just made?')))return;
    field.value=reply;field.scrollTop=0;
   }else{
    $('#tutorial-result').innerHTML=output(k,label+'\n\n'+reply);
    paint();$('#out-tutorial').scrollIntoView({block:'nearest'});
   }
   dirty=true;say(T('已生成，点「保存」写入卡片。','Save to keep this result.'));
  }catch{if(b.isConnected)say(T('模型连接失败，请检查接口、授权和浏览器跨域权限。','Connection failed. Check endpoint, authorization and CORS.'))}
  finally{b.disabled=false;b.innerHTML=old}
 }
 function chatPage(a){
  const history=db.chats[a]||[];
  const prompts=[T('哪个想法值得先做？','Which idea comes first?'),T('下一步做什么？','What is next?'),T('帮我列个大纲','Create an outline')];
  return box(T('AI 对话','AI chat'),`<div class="chat" aria-live="polite">${history.map(m=>`<div class="msg ${m.role}"${m.id?' data-reply-id="'+esc(m.id)+'" tabindex="-1"':''}><small>${esc(m.role==='user'?profile.nickname:m.label)}</small><p class="read">${esc(m.content)}</p></div>`).join('')||help(T('从当前工作台的想法出发，排优先级、拆解下一步或生成大纲。','Prioritize ideas, choose a next step or create an outline for this workspace.'))}
   ${pendingChat.has(a)?help(T('正在生成…','Working…')):''}</div><div class="inline extra">${prompts.map(p=>B('prompt',p,'','quiet')).join('')}</div>
   <form class="chat-entry" data-mode="chat">${memo(T('输入消息','Message'),'message','',T('说说你想推进的想法…','What would you like to work on?'),2)}${submit(T('发送','Send'))}</form>
   ${models.hint()}`,'message-circle',models.chooser());
 }
 async function sendChat(msg){
  const a=area();if(!msg||pendingChat.has(a))return;
  const list=projects().filter(x=>x.a===a).sort((x,y)=>score(y)-score(x));
  const target=list.find(x=>msg.includes(x.title))||list.find(x=>!x.published)||list[0];
  const log=db.chats[a]??=[];
  log.push({role:'user',content:msg});
  const label=provider();let completed='';
  pendingChat.add(a);persist();render();
  try{
   let content;
   if(remote())content=await generate([{role:'system',content:T('你是创作助手。请用中文回复，工作台资料如下。\n','You are a creative assistant. Workspace notes follow.\n')+JSON.stringify(list.slice(0,30).map(x=>[x.title,x.summary,score(x)]))},...log.slice(-12).map(({role,content})=>({role,content}))]);
   else if(!target)content=T('这个工作台还没有想法，先在「想法」中新建一张卡片。','Add your first idea to this workspace.');
   else if(/大纲|outline/i.test(msg))content=localAssist('outline',target);
   else if(/下一步|next/i.test(msg))content=target.title+'\n'+getStep(target).slice(1).join('\n');
   else content=T('建议先做「'+target.title+'」。','Start with '+target.title+'.')+'\n'+localAssist('review',target);
   const id=ids();
   log.push({role:'assistant',label,content,id});
   if(replies.record(a,id,now()))completed=id;
  }catch{log.push({role:'assistant',label,content:T('连接失败。请检查接口地址、密钥和跨域权限，然后重试。','Request failed. Check endpoint, key and CORS before retrying.')})}
  finally{
   pendingChat.delete(a);persist();
   if(area()===a&&tab===1){
    const draft=$('.chat-entry textarea'),value=draft?.value||'',focused=draft&&draft===document.activeElement;
    render();
    const field=$('.chat-entry textarea');
    if(field&&value)field.value=value;
    if(field&&focused)field.focus({preventScroll:true});
   }else if(completed&&current==='today'){remindersBox.hidden?refreshTools():drawBell()}
   if(completed)replies.notify(a,completed);
  }
 }


 const bell=$('#reminder-bell'),remindersBox=$('#reminders');
 const replies=createRiverReplies({db,inView,spaceName,firstSpace:()=>listSpaces()[0]?.i??-1,T,esc,icon,mini,B,box,help,modal,dialog,close,paint,persist,say,openNotice,root});
 const floating=createRiverFloating({T,box,help,B,segment,say,spaceName,listSpaces,storeCapture,refreshCapture,
  openSettings(){
   go('settings');
   const toggle=root.querySelector('[data-open="floating-toggle"]');
   toggle?.scrollIntoView({block:'nearest'});toggle?.focus({preventScroll:true});
  },
  exitCapture:()=>go('today')
 });
 function setTheme(mode){
  riverTheme.apply(mode);floating.sync();
  try{localStorage.setItem(riverTheme.key,mode)}catch{say(T('外观仅在本次打开时生效。','Theme applied for this session.'))}
  refreshTools();
 }
 function notices(){
  const result=[...updateCenter.notices(),...replies.notices(),...calendar.reminders()];
  const pendingFiles=pending(),ideas=pool().filter(i=>!live(i.to));
  if(pendingFiles.length)result.push({id:'pending',stamp:'pending-'+pendingFiles.map(x=>x.id).sort().join('/'),title:T('有 '+pendingFiles.length+' 份素材待确认',pendingFiles.length+' files to review'),hint:T('待确认清单','To review'),icon:'inbox'});
  if(ideas.length)result.push({id:'notes',stamp:'notes-'+ideas.map(x=>x.id).sort().join('/'),title:T('有 '+ideas.length+' 条灵感待整理',ideas.length+' unassigned ideas'),hint:spaceName(-1),icon:'lightbulb'});
  const read=new Set(db.readNotifications||[]);
  return result.map(r=>({...r,unread:r.unread??!read.has(r.stamp)}));
 }
 function refreshTools(list=notices()){
  $('.switch-light').setAttribute('aria-label',T('外观','Appearance'));
  for(const b of many('.switch-light button')){
   const mode=b.dataset.open.slice(6);
   b.setAttribute('aria-pressed',document.documentElement.dataset.theme===mode);
   b.setAttribute('aria-label',b.title=mode==='light'?T('日间模式','Light mode'):T('夜间模式','Dark mode'));
  }
  const unread=list.filter(x=>x.unread).length;
  bell.toggleAttribute('data-dot',!!unread);
  const name=T('通知','Notifications');
  bell.setAttribute('aria-label',name);remindersBox.setAttribute('aria-label',name);
  bell.title=unread?T(unread+' 条未读通知',unread+' unread notifications'):name;
 }
 function drawBell(list=notices()){
  refreshTools(list);
  remindersBox.innerHTML=`<header><strong>${T('通知','Notifications')}</strong>${list.some(x=>x.unread)?'<button type="button" data-open="notice:read">'+T('全部已读','Mark all read')+'</button>':''}</header>
  <div class="notices">${list.map(x=>`<button type="button" data-open="notice:${esc(x.id)}" class="notice-row" ${x.unread?'data-dot':''}>${icon(x.icon)}<span>${esc(x.title)}<small>${esc(x.hint)}</small></span></button>`).join('')||'<p>'+T('暂时没有新通知','No notifications')+'</p>'}</div>
  <button type="button" class="notice-planner" data-open="calendar">${icon('calendar-days')}${T('查看日历','View calendar')}${icon('chevron-right')}</button>`;
  paint();
 }
 function closeBell(focus=false){
  remindersBox.hidden=true;bell.setAttribute('aria-expanded','false');
  if(focus)bell.focus();
 }
 function toggleBell(){
  if(!remindersBox.hidden)return closeBell(true);
  closePopup();drawBell();remindersBox.hidden=false;bell.setAttribute('aria-expanded','true');
 }
 function openNotice(id){
  if(id.startsWith('reply-')){
   const key=id.slice(6),item=replies.resolve(key);
   if(!item)return false;
   // Leave the notification unread when a draft's discard prompt is declined.
   if(dialog.open&&close()===false)return false;
   if(area()!==item.a||tab!==1)go(destPage(item.a),1);
   if(area()!==item.a||tab!==1)return false;
   const message=many('.chat [data-reply-id]').find(m=>m.dataset.replyId===key);
   if(!message)return false;
   replies.clear(key);closeBell();
   db.readNotifications=Array.from(new Set([...(db.readNotifications||[]),id])).slice(-100);
   persist();
   message.focus({preventScroll:true});message.scrollIntoView({block:'center'});
   message.classList.add('reply-found');
   setTimeout(()=>message.classList.remove('reply-found'),2500);
   return true;
  }
  const list=notices();
  if(id==='release'||id==='read')updateCenter.mark();
  if(id==='release'){closeBell(true);return updateCenter.review()}
  db.readNotifications=list.filter(n=>n.id!=='release'&&(!n.unread||n.id===id||id==='read')).map(n=>n.stamp);
  persist();
  if(id==='read'){replies.clear();drawBell();bell.focus();return}
  closeBell();
  if(id==='notes'||id==='pending')return go(id);
  calendar.open(id);
 }
 for(const event of ['pointerdown','focusin'])document.addEventListener(event,e=>{
  if(!remindersBox.hidden&&!e.target.closest('.notice-hub'))closeBell();
 });
 const pictures=createRiverPictures({db,T,esc,icon,ids,iso,fileTx,getFile,download,persist,paint,say,dirty:f=>{
  if(f.dataset.mode==='book-page')f.dataset.changed='true';else dirty=true;
 }});
 const noteDownloads=createRiverNoteDownloads({db,T,esc,icon,paint,ids,persist,fileTx,photoDataURL,download,say});
 const books=createRiverNotebooks({db,visible,ids,persist,panel,dialog,T,esc,iso,icon,B,primary,mini,submit,cancel,noteDownloads,
  field,val,opts,modal,close,render,say,go,area,destPage,spaceName,empty,pictures,saveIdea,trash});
 window.addEventListener('beforeunload',e=>{if(books.hasChanges()||dirty&&dialog.querySelector('[data-mode=review-editor],[data-mode=res-editor]')){e.preventDefault();e.returnValue=true}});
 const versions=createRiverUpdates({T,esc,icon,modal,dialog,primary,B,say,paint,
  onCheck:(...args)=>updateCenter.report(...args),
  prepareUpdate:async()=>{
   if(!stored||books.hasChanges()||pendingChat.size||$('.chat-entry textarea')?.value.trim())return false;
   return await backups.flush();
  }});
 const updateCenter=createRiverUpdateCenter({client:versions,T,esc,B,box,changed(){
  updateCenter.sync(panel);
  if(remindersBox.hidden)refreshTools();else drawBell();
  paint();
 }});
 const calendar=createRiverCalendar({db,panel,dialog,$,T,esc,iso,ids,icon,B,mini,field,memo,pick,val,cancel,submit,modal,close,render,go,persist,say,download});
 let reminderDay=iso();
 function tick(){
  if(document.hidden)return;
  updateCenter.tick();
  if(current==='calendar')calendar.updateNow();
  if(reminderDay!==iso()){
   reminderDay=iso();
   if(current==='today'){calendar.drawPreview();remindersBox.hidden?refreshTools():drawBell()}
   if(current==='calendar'&&!dialog.open)render();
  }
 }
 window.setInterval(tick,60000);
 document.addEventListener('visibilitychange',tick);
 function saveWithTags(draft=pickerDraft){
  const original=db.tagLibrary,colors=new Map(tagColors);
  commitTags(draft);
  if(persist())return true;
  db.tagLibrary=original;tagColors.clear();
  colors.forEach((color,key)=>tagColors.set(key,color));
  return false;
 }
 const blocks=createRiverBlocks({db,root,dialog,$,T,esc,ids,icon,B,primary,mini,field,opts,segment,title,submit,cancel,
  modal,close,paint,render,say,dirty:()=>{dirty=true},download,iso,fileTx,persist});
 const libraryImages=createRiverLibraryImages(getFile);
 const libraryContext={db,iso,panel,pictures,fileTx,libraryImages,$,dialog,T,icon,B,primary,mini,esc,title,empty,box,help,
  field,memo,pick,val,cancel,submit,modal,
  close,render,paint,say,go,ids,urlOf,fold,tagKey,tagChip,tagCounts,startTags,tagHead,tagPreview,persist,saveWithTags,
  selectedTags:()=>[...pickerDraft.selected.values()]};
 const favorites=createRiverFavorites({...libraryContext,active,spaceName,download,pub,segment});
 const reviews=createRiverReviews(libraryContext);
 backups=createRiverBackups({db,key,T,esc,icon,box,B,primary,cancel,help,size,iso,dialog,modal,say,download,
  snapshot:makeSnapshot,ready:()=>stored&&!pendingChat.size&&!books.hasChanges()});
 function page(){
  if(area()>=0)return workspace(area());
  switch(current){
   case 'notes':return workspace(-1);
   case 'calendar':return calendar.html();
   case 'archive':return archivePage();
   case 'pending':return title(T('待确认清单','To review'),T('归档时未分类的资料、源码和源文件会出现在这里。确认归属后，就能在对应工作台找到它们。','Assign unclassified files to the right workspace.'))+(pending().length?box(T('等待分类','Waiting for review'),pending().map(fileRow).join('')):empty(T('待确认清单为空。归档时选择「不确定分类」的文件会出现在这里。','Unassigned files will appear here.'),'circle-check',B('archive',T('去归档','Open archive'),'archive')));
   case 'clean':return cleanPage();
   case 'index':return indexPage();
   case 'stats':return metricsPage();
   case 'settings':return settingsPage();
   case 'assets':return materials.html();
   case 'blocks':return blocks.html();
   case 'all':return title(T('全部项目','All projects'),T('查看所有工作台的想法。','Ideas from every workspace.'),'layers')+ideaList(projects());
   case 'saved':return favorites.html();
   case 'reviews':return reviews.html();
   case 'search':{
    const q=search.value.trim().toLowerCase();
    const saved=favorites.results(q),reviewHits=reviews.results(q),notes=books.results(q),ui=blocks.results(q);
    // Matching starred ideas already have a card in Favorites. Keep one result per idea.
    const hits=[...active().filter(x=>!saved.starIds.has(x.id)),...files()].filter(x=>[x.title,x.summary,x.body,x.path,x.url,materials.name(x),x.tags?.join(' '),spaceName(x.a),x.plan?.title,x.steps?.flat().join(' '),x.records?.map(r=>r.name+' '+r.body).join(' ')].join(' ').toLowerCase().includes(q));
    const total=hits.length+saved.count+reviewHits.count+notes.count+ui.count;
    return title(T('搜索结果','Results'),T('共 '+total+' 项',total+' results'),'search')+saved.html+reviewHits.html+notes.html+ui.html+
     (hits.length?box('',hits.map(x=>row(x)).join('')):total?'':empty(T('没有找到相关灵感、笔记、素材、组件、收藏或评论。','No matching ideas, notes, materials, blocks, resources or reviews.'),'search'));
   }
   default:return '';
  }
 }
 function render(){
  closeBell();
  nav();home.hidden=current!=='today';panel.hidden=!home.hidden;
  $('.ar-main').dataset.page=current;
  blocks.stop(panel);
  panel.innerHTML=home.hidden?page():'';
  libraryImages.mount(panel);
  if(current==='blocks')blocks.mount();
  if(current==='settings')backups.paint();
  books.mount();
  if(current==='calendar')calendar.mount();
  if(current==='index')$('#hit-count').textContent=T(library.count+' 条',library.count+' results');
  if(!home.hidden)renderHome();else if($('.chat'))$('.chat').scrollTop=$('.chat').scrollHeight;
  paint();
 }
 function go(k,nextTab=0){
  if(dialog.open&&close()===false)return;
  if(!books.leave()){if(k==='search')search.value='';return}
  if(k!=='search'){menu(false);search.value='';tab=nextTab;filter=0;window.scrollTo(0,0)}
  if(k!=='index'&&k!=='search')library=freshIndex();
  if(k==='assets'&&current!=='search')materials.reset();
  if(k==='saved'&&current!=='search')favorites.reset();
  if(k==='reviews'&&current!=='search')reviews.reset();
  toast.hidden=true;current=k;
  if(area()>=0&&!inView({a:area()}))current='today';
  render();
 }
 // Both launchers use the main desk's single writer. A retry after a lost
 // acknowledgement must not append a second idea or erase the Today draft.
 function storeCapture(text,dest,id,fromHome=false){
  const s=typeof text==='string'?text.trim():'';
  if(!s||s.length>600||!Number.isInteger(dest)||dest< -1||!inView({a:dest}))return 'invalid';
  const existing=db.ideas.find(x=>x.id===id);
  if(existing)return existing.body===s&&existing.a===dest?'saved':'invalid';
  const x=mk(dest,head(s,65),{id,body:s,url:urlOf(s)});
  x.tags=suggest(x);
  const draft=db.draft;
  db.ideas.unshift(x);
  if(fromHome)db.draft='';
  if(persist())return 'saved';
  db.ideas.shift();db.draft=draft;return 'storage';
 }
 function refreshCapture(){
  // Never tear down an open editor, unsent chat, or file picker.
  if(['today','all','search'].includes(current)||(current==='notes'||area()>=0)&&tab===0){
   render();return;
  }
  const button=$('.more-nav [data-open="notes"]'),n=String(pool().length);
  if(button){button.dataset.count=n;button.setAttribute('aria-description',n)}
 }
 function quickSave(){
  const s=capture.value.trim(),dest=+$('.dest select').value;
  if(!s){capture.focus();return say(T('请先写下一句话，或粘贴链接。','Write something first.'))}
  if(storeCapture(s,dest,ids(),true)!=='saved')return say(T('请检查保存位置。','Check the destination.'));
  capture.value='';render();say(T('已存入','Saved to ')+spaceName(dest));capture.focus();
 }
 function useRecall(){
  const n=recalls()[sample];if(!n)return editIdea();
  const target=live(n.to);
  if(!target||target.a<0||target===n)return connect(n);
  if(!target.links.includes(n.id)){target.links.push(n.id);persist();render()}
  editIdea(target.id);
 }
 root.addEventListener('submit',e=>{
  e.preventDefault();const f=e.target;
  if(f.dataset.mode?.startsWith('ub-'))return blocks.save(f);
  if(f.dataset.mode?.startsWith('kb-'))return materials.submitForm(f);
  switch(f.dataset.mode){
   case 'cal-edit':case 'cal-settings':return calendar.save(f);
   case 'res-editor':return favorites.save(f);
   case 'review-editor':return reviews.save(f);
   case 'saved-editor':return favorites.shared.save(f);
   case 'saved-export':return favorites.shared.exportShare(f);
   case 'profile':return saveProfile(f);
   case 'custom-time':return saveCustomTime(f);
   case 'book-folder':return books.saveFolder(f);
   case 'book-page':return books.save(f);
   case 'idea':return saveIdea(f);
   case 'space':return saveSpace(f);
   case 'space-remove':return confirmRemove();
   case 'import':return importNotes(f);
   case 'url':return importUrl(f);
   case 'ref':return saveRef(f);
   case 'archive':return archiveFiles(f);
   case 'connect':{
    const x=live(val(f,'idea')),y=live(editing||val(f,'item'));
    if(!x||!y||x===y)return say(T('请先添加可关联的想法与素材。','Choose an idea and a material.'));
    if(!x.links.includes(y.id))x.links.push(y.id);
    return finish(T('已关联到「'+x.title+'」','Linked to '+x.title));
   }
   case 'move':{const x=live(editing),dest=+val(f,'a');if(x.noteFolder&&x.a!==dest)x.noteFolder='';x.a=dest;return finish(T('已归入','Moved to ')+spaceName(x.a),x.kind?'':destPage(x.a))}
   case 'trash':return trashCommit(f);
   case 'metrics':return saveMetric(f);
   case 'model-edit':return models.save(f);
   case 'chat':return sendChat(val(f,'message'));
  }
 });
 root.addEventListener('click',async e=>{
  const b=e.target.closest('[data-open]');if(!b||b.disabled)return;
  const [k,id,j]=b.dataset.open.split(':'),x=id&&(all().find(item=>item.id===id)||db.pages.find(item=>item.id===id));
  if(popup.contains(b))closePopup(true);
  if(k.startsWith('model-'))return models.action(k,id,b);
  if(k==='book-write')return writeNote(b.form);
  if(k.startsWith('book-'))return books.action(k,id,b);
  if(k.startsWith('vault-'))return backups.action(k,id,b);
  if(k.startsWith('res-'))return favorites.action(k,id,b,j);
  if(k.startsWith('review-'))return reviews.action(k,id,b);
  if(k.startsWith('ub-'))return blocks.action(k,id,b);
  if(k.startsWith('kb-'))return materials.action(k,id,b);
  if(k.startsWith('saved-'))return favorites.shared.action(k,id,b);
  if(k.startsWith('cal-'))return calendar.action(k,id,j);
  if(k==='theme')return setTheme(id);
  if(k==='bell')return toggleBell();
  if(k.startsWith('floating-'))return floating.action(k,id);
  if(k.startsWith('reply-'))return replies.action(k);
  if(k==='notice')return openNotice(id);
  if(k.startsWith('tag-'))return tagAction(k,b,id);
  if(k.startsWith('library-')||k==='clear-keywords')return libraryAction(k,b,id);
  switch(k){
   case 'personal-menu':return menuAnchor===b?closePopup(true):personalMenu();
   case 'profile':return editProfile();
   case 'help-menu':return helpMenu(Number(id)||1);
   case 'personal-back':return personalMenu(4);
   case 'product-guide':return productGuide();
   case 'version-check':return versions.check();
   case 'version-review':return updateCenter.review();
   case 'version-auto':return updateCenter.toggle();
   case 'version-update':return versions.update();
   case 'privacy':case 'updates':return openHelp(k);
   case 'attach':importDialog();dialog.querySelector('select').value=$('.dest select').value;$('[data-picker=notes]').click();return;
   case 'send':return quickSave();
   case 'menu':return menu(!rail.classList.contains('ar-expanded'));
   case 'rail-toggle':return setFold(!folded);
   case 'draft-edit':return editIdea(null,0,true);
   case 'starter':return newSpace(starterSpaces()[+id]);
   case 'swap':sample++;renderHome();paint();return;
   case 'use':return useRecall();
   case 'close':return close();
   case 'new':return newSpace();
   case 'examples':return loadExamples();
   case 'first-idea':go('space'+id);return editIdea();
   case 'reset-width':return storeWidth(0);
   case 'pin-pick':return choosePin(b);
   case 'space-menu':return openPopup(b,+id);
   case 'space-pin':return pinSpace(+id);
   case 'space-edit':return editSpace(+id);
   case 'space-remove':return removeSpace(+id);
   case 'space-restore':return restoreSpace(+id);
   case 'space-share':return favorites.shared.shareWorkspace(+id);
   case 'space-open':return openExplorer(+id);
   case 'folder-pick':return chooseFolder(b.form,id==='open');
   case 'folder-view':return readFolder(b.form);
   case 'folder-item':return visitEntry(b.form,+id);
   case 'folder-back':return parentFolder(b.form,+id);
   case 'folder-unlink':return unlinkFolder(b.form);
   case 'folder-page':return drawFolder(b.form,+id);
   case 'idea':return editIdea();
   case 'edit':return editIdea(id,j==='links'?3:0);
   case 'idea-tab':return switchPane(+id,true);
   case 'url':return urlDialog();
   case 'import':return importDialog();
   case 'scan':return scan(b.form);
   case 'browse':return $('[data-picker="'+id+'"]').click();
   case 'tab':if(tab===+id||!books.leave())return;tab=+id;filter=0;render();return;
   case 'filter':filter=+id;render();return;
   case 'lang':localize(+id?'zh':'en');profile=loadProfile();persist();render();return;
   case 'star':{
    if(!x)return;
    const before=db.ideas;
    const next={...x,star:!x.star,starredAt:x.star?0:now()};
    db.ideas=before.map(item=>item===x?next:item);
    if(!persist()){db.ideas=before;return say('')}
    render();return say(next.star?T('已收藏灵感','Starred'):T('已取消收藏','Unstarred'));
   }
   case 'step':
    $('#records').insertAdjacentHTML('beforeend',record());numberSteps();paint();dirty=true;
    $('#records .record:last-child input').focus();return;
   case 'remove-step':{
    const item=b.closest('.record'),next=item.nextElementSibling||item.previousElementSibling;
    item.remove();numberSteps();dirty=true;
    (next?.querySelector('[name=step]')||$('[data-open="step"]')).focus();return;
   }
   case 'publish':x.published=!x.published;return finish(pubMsg(x));
   case 'pub-edit':return saveIdea(b.form,true);
   case 'assist':return assist(id,b);
   case 'copy':{
    const node=id==='outline'?$('#idea-outline'):$('#out-'+id+' .read');
    const content=node.value??node.textContent;
    if(!content.trim())return say(T('先写下或生成大纲。','Add an outline first.'));
    try{await navigator.clipboard.writeText(content);say(T('已复制','Copied'))}
    catch{
     if(node.select)node.select();
     else{const range=document.createRange();range.selectNodeContents(node);const s=window.getSelection();s.removeAllRanges();s.addRange(range)}
     say(T('已选中内容，按 Ctrl+C 复制。','Press Ctrl+C to copy.'));
    }return;
   }
   case 'prompt':return sendChat(b.textContent);
   case 'trash':return trash([x]);
   case 'purge':return trash([x],true);
   case 'restore':x.trash=false;return finish(T('已还原','Restored'));
   case 'file':return fileDetail(x);
   case 'move':return moveItem(x);
   case 'ref':return refModal();
   case 'connect':return connect(x||null);
   case 'unlink':x.links=x.links.filter(v=>v!==j);return finish(T('已解除关联，原内容仍保留。','Unlinked. Both items were kept.'));
   case 'clean-scan':return cleanScan();
   case 'clean-reset':return render();
   case 'clean-move':return trash(many('[name=clean]:checked').map(i=>live(i.value)).filter(Boolean));
   case 'metrics':return metricDialog(id);
   case 'remove-metric':if(confirm(T('删除这条数据记录？','Delete this record?'))){db.stats=db.stats.filter(r=>r.id!==id);finish(T('记录已删除','Record deleted'))}return;
   case 'download':try{download(await getFile(id),x.title)}catch{say(T('当前浏览器未找到该副本。','Copy not found.'))}return;
   case 'storage':return storageInfo();
   case 'markdown':return markdown();
   case 'backup':return backups.exportFile(b);
   default:go(k);
  }
 });
 dialog.addEventListener('keydown',e=>{
  if(e.isComposing||!$('#tag-panel'))return;
  const target=e.target;
  if(e.key==='Escape'&&!$('#tag-panel').hidden){
   e.preventDefault();e.stopPropagation();togglePicker(false);return;
  }
  if(target.id==='tag-search'&&e.key==='Enter'){
   e.preventDefault();
   const key=tagKey(target.value);
   if(!key)return;
   const existing=many('#tag-options [data-open=tag-toggle]').find(b=>b.dataset.tag===key);
   if(existing){
    if(!pickerDraft.selected.has(key))existing.click();
    target.value='';pickerDraft.editKey='';drawTagMenu();
   }else $('#tag-builder [data-open=tag-create]')?.click();
   return;
  }
  if(target.id==='rel-search'&&e.key==='Enter')e.preventDefault();
  if(!target.matches('.idea-tabs [role=tab]'))return;
  const i=Number(target.dataset.open.split(':')[1]);
  const next={ArrowRight:(i+1)%4,ArrowLeft:(i+3)%4,Home:0,End:3};
  if(Object.hasOwn(next,e.key)){e.preventDefault();switchPane(next[e.key],true)}
 });
 dialog.addEventListener('pointerdown',e=>{
  if($('#tag-panel:not([hidden])')&&!e.target.closest('#tag-panel,#pick-tags'))togglePicker(false,false);
 });
 dialog.addEventListener('focusin',e=>{
  if($('#tag-panel:not([hidden])')&&!e.target.closest('#tag-panel,#pick-tags'))togglePicker(false,false);
 });
 dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
 dialog.addEventListener('click',e=>{if(e.target===dialog)close()});
 root.addEventListener('input',e=>{
  const el=e.target,f=el.form;
  if(el.id==='res-query')return favorites.input(el);
  if(el.id==='review-query')return reviews.input(el);
  if(f?.dataset.mode==='ub-edit'||el.id==='ub-query')return blocks.input(el);
  if(f?.dataset.mode==='profile'){
   el.removeAttribute('aria-invalid');
   $('#profile-error').hidden=true;
   if(el.name==='nickname')$('.profile-initial').textContent=initialOf(el.value.trim());
   return;
  }
  if(f?.dataset.mode==='custom-time'){
   el.removeAttribute('aria-invalid');$('#minute-error').hidden=true;return;
  }
  if(f?.dataset.mode?.startsWith('kb-')||el.id.startsWith('kb-')||el.name?.startsWith('kb-')){
   if(f?.dataset.mode?.startsWith('kb-')&&el.id!=='kb-pick-search')dirty=true;
   return materials.input(el);
  }
  if(el.id==='link-search'){library.query=el.value;library.expanded=false;return updateIndex()}
  if(el.id==='linked-only'){library.onlyLinked=el.checked;return updateIndex()}
  if(el.id==='tag-search'){pickerDraft.editKey='';return drawTagMenu()}
  if(el.id==='rel-search')return updateRel();
  if(el.name==='rel')updateRel();
  if(el.name==='plan'&&f?.dataset.mode==='idea')f.elements.done.checked=false;
  if(['book-folder','idea','ref','space','cal-edit','cal-settings','saved-editor','res-editor','review-editor','model-edit'].includes(f?.dataset.mode))dirty=true;
  if(f?.dataset.mode==='space'&&el.name==='desc')$('#desc-count').textContent=el.value.length+' / '+el.maxLength;
  if(f?.dataset.mode==='import'&&el.name!=='note'){f.dataset.stamp='';rows=[];$('#results').innerHTML=help(T('点「扫描」更新导入预览。','Scan to update results.'))}
  if(el.id==='width-control')return sizeRail(+el.value);
  if(el.type==='range'){
   el.nextElementSibling.value=el.value;
   const rating=(many('.meter input').reduce((n,o)=>n+Number(o.value),0)/3).toFixed(1);
   $('#avg').textContent=rating+' / 10';$('#score-label').textContent=rating;
  }
 });
 root.addEventListener('change',e=>{
  const el=e.target;
  if(el.id==='vault-file')return backups.select(el);
  if(el.form?.dataset.mode==='res-editor'&&el.name==='module'){dirty=true;return favorites.change(el.form)}
  if(el.id.startsWith('ub-'))return blocks.change(el);
  if(el.matches('[data-model-select]'))return models.select(el);
  if(el.form?.dataset.mode==='saved-editor'&&el.name==='share')return favorites.shared.chooseFile(el);
  if(el.id==='width-control')return storeWidth(+el.value);
  if(el.form?.dataset.mode==='idea'&&el.name==='a')el.form.pictures.changeOwner();
  if(el.form?.dataset.mode==='idea'&&el.name==='a'&&$('.idea-owner')){
   $('.idea-owner').innerHTML=icon(spaceGlyph(+el.value))+'<span>'+esc(full(+el.value))+'</span>';paint();
  }
  if(el.name==='glyph'&&el.form?.dataset.mode==='space'&&el.checked){
   $('.space-symbol').innerHTML=icon(el.value);$('#category-label').textContent=el.getAttribute('aria-label');paint();
  }
  if(el.matches('[data-folder-picker]'))return legacyFolder(el);
  if(el.matches('.dest select'))$('.dest span').textContent=spaceName(+el.value);
  if(el.dataset.picker?.startsWith('kb-'))return materials.filesPicked(el);
  if(el.dataset.picker){
   if(['notes','dir'].includes(el.dataset.picker))many('[data-picker]',dialog).forEach(i=>{if(i!==el)i.value=''});
   const list=Array.from(el.files);
   $('#selected').textContent=list.length?(list[0].webkitRelativePath.split('/')[0]||list[0].name)+(list.length>1?' · '+list.length+T(' 个文件',' files'):''):T('未选择文件','No files selected');
   if(el.dataset.picker==='cleanup')$('#clean-results').innerHTML=box('',help(T('点击「开始扫描」读取新目录。','Scan to read the new folder.')));
  }
  if(el.form?.dataset.mode==='metrics'&&el.name==='a')$('#suggestions').innerHTML=suggestions(+el.value);
 });
 search.addEventListener('input',()=>{if(search.value.trim()){if(current!=='search')prev=current;go('search')}else if(current==='search')go(prev)});
 search.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){menu(false);search.blur();window.scrollTo(0,0)}});
 capture.addEventListener('input',()=>{db.draft=capture.value;persist()});
 capture.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();quickSave()}});
 time.addEventListener('change',()=>time.value==='custom'?customTime():setTime(time.value));
 document.addEventListener('keydown',e=>{
  if(dialog.open||document.documentElement.hasAttribute('data-river-folded'))return;
  if(e.key==='Escape'&&e.target.id==='res-query'&&e.target.value)return;
  if(e.key==='Escape'&&toolTip.visible()){toolTip.hide();return}
  if(!$('#reminders').hidden&&e.key==='Escape'){e.preventDefault();closeBell(true);return}
  if(menuAnchor&&e.key==='Escape'){e.preventDefault();closePopup(true);return}
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();focusSearch()}
  if(e.key==='Escape'&&!e.isComposing&&rail.classList.contains('finding')){
   e.preventDefault();toggleRail.focus({preventScroll:true});if(current==='search')go(prev);return;
  }
  if(e.key==='Escape'&&!e.isComposing){if(rail.classList.contains('ar-expanded'))menu(false);else if(current!=='today')go(current==='search'?prev:'today')}
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&e.target.form?.dataset.mode==='chat')e.target.form.requestSubmit();
 });
 resizeLayout();
 new ResizeObserver(resizeLayout).observe(root);
 capture.value=db.draft;render();
 if(stored)persist();if(!stored)say('');else{backups.start();versions.afterLoad();updateCenter.start()}
})();
