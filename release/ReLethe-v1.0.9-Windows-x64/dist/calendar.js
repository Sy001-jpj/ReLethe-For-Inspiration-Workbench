'use strict';
// ReLethe personal planner. Days are local YYYY-MM-DD strings, times are minutes on that day.
function createRiverCalendar({db,panel,dialog,$,T,esc,iso,ids,icon,B,mini,field,memo,pick,val,cancel,submit,modal,close,render,go,persist,say,download}){
 db.calendar??={items:[],view:'week',height:64,clock:'24',first:'1'};
 const state=()=>db.calendar,items=()=>state().items;
 const find=id=>items().find(x=>x.id===id);
 const pad=n=>String(n).padStart(2,'0'),date=s=>new Date(s+'T12:00:00');
 const when=(y,m,d)=>iso(new Date(y,m,d,12));
 function add(day,n){const d=date(day);d.setDate(d.getDate()+n);return iso(d)}
 const monthStart=day=>day.slice(0,7)+'-01';
 function monthMove(day,n){
  const d=date(day),last=new Date(d.getFullYear(),d.getMonth()+n+1,0).getDate();
  return when(d.getFullYear(),d.getMonth()+n,Math.min(d.getDate(),last));
 }
 const weekStart=day=>add(day,-((date(day).getDay()+7-Number(state().first))%7));
 function weekNo(day){
  const th=new Date(day+'T00:00:00Z');
  th.setUTCDate(th.getUTCDate()+3-(th.getUTCDay()+6)%7);
  return 1+Math.floor((Date.UTC(th.getUTCFullYear(),th.getUTCMonth(),th.getUTCDate())-Date.UTC(th.getUTCFullYear(),0,1))/604800000);
 }
 const locale=()=>T('zh-CN','en-US');
 const shortDate=s=>date(s).toLocaleDateString(locale(),{month:'short',day:'numeric'});
 const weekday=s=>date(s).toLocaleDateString(locale(),{weekday:'short'});
 const monthTitle=s=>date(s).toLocaleDateString(locale(),{year:'numeric',month:'short'});
 const timeVal=n=>pad(Math.floor(n/60)%24)+':'+pad(n%60);
 const minutes=s=>Number(s.slice(0,2))*60+Number(s.slice(3));
 const fmt=n=>state().clock==='24'?(n===1440?'24:00':timeVal(n)):(Math.floor(n/60)%12||12)+(n%60?':'+pad(n%60):'')+(n%1440<720?' AM':' PM');
 const range=x=>fmt(x.start)+' – '+fmt(x.end);
 const byTime=(a,b)=>a.day.localeCompare(b.day)||(a.start??1440)-(b.start??1440)||(b.end??0)-(a.end??0);
 const colors=()=>[['jade',T('青绿','Jade')],['lilac',T('淡紫','Lilac')],['rose',T('玫红','Rose')],['sky',T('天蓝','Sky')],['gold',T('杏黄','Amber')]];
 const groups=()=>[['week',T('本周','This week')],['next',T('下周','Next week')],['month',T('本月','This month')],['later',T('以后','Someday')]];
 const tabs=()=>[['task',T('待办','To-dos')],['event',T('日程','Events')],['note',T('笔记','Notes')]];
 const labels=()=>({event:T('新建日程','New event'),task:T('添加待办','Add to-do'),note:T('新建笔记','New note')});
 const views=()=>[['day',T('日','Day')],['week',T('周','Week')],['month',T('月','Month')]];
 const nameOf=k=>Object.fromEntries(tabs())[k];
 const viewName=()=>Object.fromEntries(views())[state().view];
 const dayList=(first,n)=>Array.from({length:n},(_,i)=>add(first,i));
 const sortedEvents=()=>items().filter(x=>x.kind==='event').sort(byTime);
 const today=()=>iso();
 let selected=today(),tab='task',drawer=false,editing=null,yScroll=null,xScroll=0,listScroll=0,focusTime=null;
 // The small month shares the planner's local dates, week start and events. Browsing it
 // leaves the planner untouched until a date or the month heading is opened.
 const foldKey='relethe:layout:home-calendar-collapsed';
 let homeCursor='',homeFolded=false;
 try{homeFolded=localStorage.getItem(foldKey)==='1'}catch{}
 function monthDays(month){
  const first=weekStart(monthStart(month)),last=add(monthMove(monthStart(month),1),-1);
  return dayList(first,add(first,34)<last?42:35);
 }
 function monthPreview(){
  const now=today(),month=homeCursor||monthStart(now),days=monthDays(month);
  const first=weekStart(now),last=add(first,6),counts=new Map();
  for(const item of items()){
   if(item.day&&!item.done)counts.set(item.day,1+(counts.get(item.day)||0));
  }
  const dow=d=>date(d).toLocaleDateString(locale(),{weekday:T('narrow','short')});
  const week=days.slice(0,7).map(d=>'<span>'+dow(d)+'</span>').join('');
  const cells=days.map((day,i)=>{
   if(day.slice(0,7)!==month.slice(0,7))return '<span aria-hidden="true"></span>';
   const count=counts.get(day)||0,active=day===now;
   const text=shortDate(day)+' '+weekday(day)+(active?T('，今天',', today'):'')+
    (count?T('，'+count+' 项安排',', '+count+(count===1?' item':' items')):'');
   const states=[active?'aria-current="date"':'',day>=first&&day<=last?'data-week':'',
     i%7===0||day===month?'data-start':'',i%7===6||days[i+1]?.slice(0,7)!==month.slice(0,7)?'data-end':'',
     count?'data-mark':''].filter(Boolean).join(' ');
   return `<button type="button" data-open="cal-home-day:${day}" title="${esc(text)}" aria-label="${esc(text)}" ${states}><span>${+day.slice(-2)}</span></button>`;
  }).join('');
  return {month,title:monthTitle(month),week,cells,rows:days.length/7};
 }
 function drawPreview(){
  const box=$('.home-month'),show=$('.month-show'),hide=box.querySelector('.month-hide');
  const now=today(),stamp=shortDate(now),label=T('今天','Today')+' · '+stamp+' '+weekday(now);
  box.hidden=homeFolded;
  show.hidden=!homeFolded;
  show.querySelector('span').textContent=stamp;
  show.setAttribute('aria-label',T('展开日历','Show calendar'));
  show.title=T('展开日历','Show calendar')+' · '+label;
  if(homeFolded)return;
  const data=monthPreview();
  box.setAttribute('aria-label',T('日历','Calendar'));
  hide.setAttribute('aria-label',hide.title=T('收起日历','Collapse calendar'));
  hide.querySelector('span').textContent=T('收起','Hide');
  const reset=box.querySelector('.month-today');
  reset.title=T('回到今天','Jump to today');
  const time=reset.querySelector('time');
  time.dateTime=now;time.textContent=label;
  const title=box.querySelector('[data-open="cal-home-month"]');
  title.textContent=data.title;
  title.title=T('查看'+data.title+'的日历','Open month view for '+data.title);
  title.setAttribute('aria-label',title.title);
  for(const [dir,label,bound] of [['prev',T('上个月','Previous month'),'0100-01-01'],['next',T('下个月','Next month'),'9998-12-01']]){
   const b=box.querySelector('[data-open="cal-home-step:'+dir+'"]');
   b.setAttribute('aria-label',label);b.disabled=data.month===bound;
  }
  box.querySelector('.month-week').innerHTML=data.week;
  box.querySelector('.month-days').innerHTML=data.cells;
  box.style.setProperty('--weeks',data.rows);
 }
 function foldMonth(folded){
  homeFolded=folded;
  homeCursor='';
  try{localStorage.setItem(foldKey,folded?'1':'0')}catch{}
  drawPreview();
  $(folded?'.month-show':'.month-hide').focus({preventScroll:true});
 }
 function previewJump(day,view){
  const now=today();
  selected=day||(homeCursor&&homeCursor!==monthStart(now)?homeCursor:now);
  const here=items().filter(x=>x.day===selected&&!x.done);
  const event=here.filter(x=>x.kind==='event').sort(byTime)[0];
  tab=event||view==='month'?'event':here[0]?.kind||'task';
  focusTime=event?.start??null;drawer=false;listScroll=xScroll=0;yScroll=null;
  if(state().view!==view){state().view=view;persist()}
  homeCursor='';
  go('calendar');
 }
 function visibleDays(){
  if(state().view==='day')return [selected];
  if(state().view==='week')return dayList(weekStart(selected),7);
  return monthDays(selected);
 }
 function taskGroup(x){
  if(!x.day)return x.group||'week';
  const first=weekStart(today());
  if(!x.done&&x.day<today())return 'late';
  if(x.day>=first&&x.day<add(first,7))return 'week';
  if(x.day>=add(first,7)&&x.day<add(first,14))return 'next';
  if(x.day.slice(0,7)===today().slice(0,7))return 'month';
  return 'later';
 }
 function sideRow(x){
  const glyph=x.kind==='event'?'<i class="cal-dot"></i>':x.kind==='note'?icon('file-text'):
    `<button type="button" class="cal-check" role="checkbox" aria-label="${esc(x.title)}" aria-checked="${!!x.done}" data-open="cal-check:${x.id}">${x.done?icon('check'):''}</button>`;
  const sub=x.kind==='event'?range(x):x.kind==='note'?x.body:x.day?(x.day===today()?T('今天','Today'):shortDate(x.day)):'';
  const removeTask=x.kind==='task'?mini('cal-delete:'+x.id,T('删除待办「'+x.title+'」','Delete to-do “'+x.title+'”'),'trash-2'):'';
  return `<div class="cal-row" ${x.color?'data-ink="'+x.color+'"':''} ${x.done?'data-done':''}>${glyph}<button type="button" class="cal-entry" data-open="cal-edit:${x.id}" title="${esc(x.title)}"><span>${esc(x.title)}</span>${sub?'<small>'+esc(sub)+'</small>':''}</button>${removeTask}</div>`;
 }
 function side(days){
  const all=items().filter(x=>x.kind===tab);
  let content='';
  if(tab==='task'){
   const buckets=[['late',T('已逾期','Overdue')],...groups()];
   const list=all.map(x=>[x,taskGroup(x)]);
   for(const [id,label] of buckets){
    const rows=list.filter(([,g])=>g===id).map(([x])=>x).sort((a,b)=>Number(a.done)-Number(b.done)||(a.day||'z').localeCompare(b.day||'z'));
    if(!rows.length&&id==='late')continue;
    content+=`<section class="cal-section" data-bucket="${id}"><h3>${label}</h3>${rows.map(sideRow).join('')}${id==='late'?'':`<button class="cal-add-row" type="button" data-open="cal-new:task:${id}" aria-label="${T('添加待办，'+label,'Add to-do, '+label)}">${icon('plus')}${T('待办','To-do')}</button>`}</section>`;
   }
  }else{
   const map=new Map();
   const events=tab==='event';
   const list=events?all.filter(x=>days.includes(x.day)).sort(byTime):all.sort((a,b)=>b.day.localeCompare(a.day));
   for(const x of list){if(!map.has(x.day))map.set(x.day,[]);map.get(x.day).push(x)}
   for(const [day,rows] of map)content+=`<section class="cal-section"><h3>${day===today()?T('今天','Today'):shortDate(day)+' '+weekday(day)}</h3>${rows.map(sideRow).join('')}</section>`;
   if(!list.length)content='<p class="cal-empty">'+(events?T('这段时间还没有日程','No events in this view'):T('还没有笔记','No notes yet'))+'</p>';
   content+=`<button type="button" class="cal-add-row" data-open="cal-new:${tab}">${icon('plus')}${labels()[tab]}</button>`;
  }
  return `<aside class="cal-side" id="planner-list" aria-label="${T('今天的清单','Today’s lists')}"><div class="cal-side-head"><h2>${T('今天','Today')}</h2>${mini('cal-new:'+tab,labels()[tab],'plus')}<span class="cal-hide-side">${mini('cal-drawer',T('关闭清单','Close lists'),'x')}</span></div>
    <nav class="cal-tabs" aria-label="${T('清单类型','List type')}">${tabs().map(([id,label])=>`<button type="button" data-open="cal-tab:${id}" aria-pressed="${tab===id}">${label}</button>`).join('')}</nav>
    <div class="cal-lists">${content}${!items().length?`<button type="button" class="cal-examples" data-open="cal-examples">${icon('layers')}${T('载入日历示例','Load calendar examples')}</button>`:''}</div>
   </aside>`;
 }
 function toolbar(days){
  const v=state().view;
  const week=v==='week'?'<span>/ W'+pad(weekNo(days.find(d=>date(d).getDay()===4)))+'</span>':'';
  const label=v==='day'?date(selected).toLocaleDateString(locale(),{year:'numeric',month:'short',day:'numeric'}):monthTitle(selected);
  const unit=viewName();
  return `<header class="cal-bar">
   <button class="cal-open-side" type="button" data-open="cal-drawer" aria-controls="planner-list" aria-expanded="${drawer}" aria-label="${T('打开清单','Open lists')}">${icon('list-panel')}${T('清单','Lists')}</button>
   <label class="cal-date"><strong>${label}</strong>${week}${icon('chevron-down')}<input id="cal-date-input" type="date" value="${selected}" min="0100-01-01" max="9998-12-31" aria-label="${T('选择日期','Choose date')}"></label>
   <div class="cal-switch" role="group" aria-label="${T('日历视图','Calendar view')}">${views().map(([id,l])=>`<button type="button" data-open="cal-view:${id}" aria-pressed="${v===id}">${l}</button>`).join('')}</div>
   <div class="cal-controls">${mini('cal-step:prev',T('上一'+unit,'Previous '+unit.toLowerCase()),'chevron-left')}${mini('cal-step:next',T('下一'+unit,'Next '+unit.toLowerCase()),'chevron-right')}
    <button class="cal-today" type="button" data-open="cal-today" aria-label="${T('回到今天','Jump to today')}">${T('今天','Today')}</button></div>
   <div class="cal-options">${mini('cal-new:event',T('添加日程','Add event'),'plus')}${mini('cal-export',T('导出日程 (.ics)','Export events (.ics)'),'download')}${mini('cal-settings',T('日历设置','Calendar settings'),'settings')}</div>
  </header>`;
 }
 function dayHeading(day){
  return `<button class="cal-day-head" type="button" data-open="cal-day:${day}" aria-label="${day} ${weekday(day)}" ${day===today()?'aria-current="date"':''} ${day===selected?'data-selected':''}>${weekday(day)} <b>${day.slice(-2)}</b></button>`;
 }
 // Split each connected set of overlapping events into the smallest available lanes.
 function lanes(events){
  let group=[],ends=[],latest=0;
  const blocks=[];
  const place=()=>{for(const [event,i] of group)blocks.push({event,i,n:ends.length});group=[];ends=[]};
  for(const x of events){
   if(x.start>=latest)place();
   let lane=ends.findIndex(t=>t<=x.start);
   if(lane===-1)lane=ends.length;
   ends[lane]=x.end;latest=Math.max(latest,x.end);group.push([x,lane]);
  }
  place();return blocks;
 }
 function compactStart(x){
  const start=fmt(x.start);
  return state().clock==='12'&&start.slice(-2)===fmt(x.end).slice(-2)?start.slice(0,-3):start;
 }
 function block({event:x,i,n}){
  const duration=x.end-x.start,desc=esc(x.title+' · '+range(x));
  return `<button type="button" class="cal-block" data-open="cal-edit:${x.id}" data-ink="${x.color}" aria-label="${desc}" title="${desc}" style="--top:${x.start/60};--len:${duration/60};--x:${i*100/n}%;--w:${100/n}%" ${duration<42?'data-short':''}><strong>${esc(x.title)}</strong><span>${compactStart(x)}<span class="cal-end"> – ${fmt(x.end)}</span></span></button>`;
 }
 function timeGrid(days,byDay){
  const hrs=Array.from({length:24},(_,i)=>i),halves=Array.from({length:48},(_,i)=>i*30);
  // Only one slot per day is on the tab path. Arrow keys move in half-hour steps.
  const columns=days.map(day=>{
   const slots=halves.map(m=>`<button type="button" data-open="cal-slot:${day}:${m}" data-start="${fmt(m)}" tabindex="${m===540?0:-1}" aria-label="${T('新建日程','Create event')} ${day} ${timeVal(m)}"></button>`).join('');
   return `<div class="cal-column" data-date="${day}" ${day===today()?'data-today':''}><div class="cal-slots">${slots}</div>${lanes(byDay.get(day)||[]).map(block).join('')}${day===today()?'<i class="cal-now" aria-hidden="true"></i>':''}</div>`;
  }).join('');
  return `<div class="cal-scroll" style="--days:${days.length};--hour:${state().height}px">
    <div class="cal-layout"><div class="cal-heads"><div class="cal-corner"></div>${days.map(dayHeading).join('')}</div>
    <div class="cal-hours"><div class="cal-scale">${hrs.map(h=>`<span>${fmt(h*60)}</span>`).join('')}</div>${columns}</div>
    </div></div>`;
 }
 function monthGrid(days,byDay){
  const cells=days.map(day=>{
   const list=byDay.get(day)||[];
   return `<div class="cal-cell" ${day.slice(0,7)!==selected.slice(0,7)?'data-out':''}>
    <button type="button" class="cal-cell-head" data-open="cal-day:${day}" aria-label="${day}" ${day===today()?'aria-current="date"':''}><b>${Number(day.slice(-2))}</b>${list.length?'<i>'+list.length+'</i>':''}</button>
    ${list.slice(0,3).map(x=>`<button type="button" class="cal-chip" data-open="cal-edit:${x.id}" data-ink="${x.color}" title="${esc(range(x)+' '+x.title)}">${esc(x.title)}</button>`).join('')}
    ${list.length>3?`<button type="button" class="cal-more" data-open="cal-day:${day}">+${list.length-3}</button>`:''}
    <button type="button" class="cal-fill" data-open="cal-slot:${day}:540" aria-label="${T('新建日程','Create event')} ${day}"></button></div>`;
  }).join('');
  return `<div class="cal-month"><div class="cal-weekdays">${days.slice(0,7).map(d=>'<span>'+weekday(d)+'</span>').join('')}</div><div class="cal-cells" style="--rows:${days.length/7}">${cells}</div></div>`;
 }
 function html(){
  const days=visibleDays(),byDay=new Map();
  for(const x of sortedEvents()){if(!byDay.has(x.day))byDay.set(x.day,[]);byDay.get(x.day).push(x)}
  return `<div class="planner" ${drawer?'data-drawer':''}>
   <h1 class="cal-sr">${T('日历','Calendar')}</h1>
   <button type="button" class="cal-shade" aria-label="${T('收起清单','Hide lists')}" data-open="cal-drawer"></button>
   ${side(days)}<section class="cal-board" aria-label="${T('日历','Calendar')}">${toolbar(days)}${state().view==='month'?monthGrid(days,byDay):timeGrid(days,byDay)}</section></div>`;
 }

 function remember(){
  const scroller=$('.cal-scroll');
  if(scroller){yScroll=scroller.scrollTop;xScroll=scroller.scrollLeft}
  listScroll=$('.cal-lists')?.scrollTop||0;
 }
 function redraw(resetList=false){
  remember();if(resetList)listScroll=0;
  render();
 }
 function updateNow(){
  const line=$('.cal-now'),now=new Date();
  if(line)line.style.top=(now.getHours()+now.getMinutes()/60)*state().height+'px';
 }
 function mount(){
  const scroller=$('.cal-scroll');
  $('.cal-lists').scrollTop=listScroll;
  if(scroller){
   const height=state().height;
   scroller.scrollTop=yScroll??(height*8-15);
   scroller.scrollLeft=xScroll;
   if(focusTime!=null){
    const target=focusTime/60*height;
    if(target<scroller.scrollTop+6||target>scroller.scrollTop+scroller.clientHeight-115)scroller.scrollTop=Math.max(0,target-height*1.4);
   }
   const column=$('.cal-column[data-date="'+selected+'"]');
   if(column&&scroller.scrollWidth>scroller.clientWidth){
    const dx=column.getBoundingClientRect().left-scroller.getBoundingClientRect().left;
    if(dx<$('.cal-scale').offsetWidth-1||dx+column.offsetWidth>scroller.clientWidth+1){
     const scale=$('.cal-scale').offsetWidth,space=scroller.clientWidth-scale;
     const step=column.getBoundingClientRect().width;
     scroller.scrollLeft+=dx-scale-Math.floor((space/step-0.9)/2)*step;
    }
   }
   updateNow();
  }
  focusTime=null;
 }
 function jump(day,view=state().view){
  if(!day||day.length!==10||day<'0100-01-01'||day>'9998-12-31')return;
  selected=day;drawer=false;
  if(state().view!==view){state().view=view;persist()}
  redraw(tab==='event');
 }
 panel.addEventListener('change',e=>{
  if(e.target.id==='cal-date-input'&&e.target.validity.valid)jump(e.target.value);
 });
 panel.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&drawer&&$('.planner')){
   e.stopPropagation();drawer=false;$('.planner').removeAttribute('data-drawer');$('.cal-open-side').setAttribute('aria-expanded','false');$('.cal-open-side').focus();return;
  }
  if(!e.target.closest('.cal-slots'))return;
  const k=e.key;
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))return;
  const [,day,m]=e.target.dataset.open.split(':');
  const newDay=add(day,k==='ArrowLeft'?-1:k==='ArrowRight'?1:0);
  const newMin=Number(m)+(k==='ArrowUp'?-30:k==='ArrowDown'?30:0);
  const next=$('[data-open="cal-slot:'+newDay+':'+newMin+'"]');
  if(next){e.preventDefault();next.focus();next.scrollIntoView({block:'nearest',inline:'nearest'})}
 });
 function open(id){
  const x=find(id);if(!x)return;
  tab=x.kind;listScroll=0;
  if(x.kind==='event'){selected=x.day;focusTime=x.start}
  drawer=x.kind!=='event';
  go('calendar');edit(x.kind,x);
 }
 function edit(kind,x=null,day=selected,start=540,group='week'){
  const isEvent=kind==='event',isTask=kind==='task';
  const obj=x||{kind,title:'',day:isTask?'':day,group,body:''};
  if(isEvent&&!x)Object.assign(obj,{start,end:Math.min(1440,start+60),color:colors()[sortedEvents().length%5][0]});
  editing=obj;
  const title=field(T('标题','Title'),'title',obj.title,T('写下'+nameOf(kind)+'标题','Enter a title'),'autofocus required maxlength="160"');
  let body=title;
  const dates='type="date" min="0100-01-01" max="9998-12-31"';
  if(isTask){
   body+=`<div class="cal-fields">${pick(T('分组','Group'),'group',groups(),obj.group)}${field(T('截止日期（可选）','Due date (optional)'),'day',obj.day,'',dates)}</div>
    <p class="hint">${T('填写截止日期后，待办会按日期自动分组。','A due date groups this to-do automatically.')}</p>`;
  }else body+=field(T('日期','Date'),'day',obj.day,'',dates+' required');
  if(isEvent){
   body+=`<div class="cal-fields">${field(T('开始时间','Start time'),'start',timeVal(obj.start),'','type="time" required')}${field(T('结束时间','End time'),'end',timeVal(obj.end),'','type="time" required')}</div>
    <fieldset class="cal-colors"><legend>${T('日程颜色','Event color')}</legend><div>${colors().map(([k,l])=>`<label data-ink="${k}" title="${l}"><input type="radio" name="color" value="${k}" aria-label="${l}" ${obj.color===k?'checked':''}>${icon('check')}</label>`).join('')}</div></fieldset>`;
  }
  body+=memo(kind==='note'?T('笔记内容','Note'):T('备注','Details'),'body',obj.body,T('补充一些细节…','Add details…'),kind==='note'?6:3);
  if(isTask)body+=`<label class="check"><input type="checkbox" name="done" ${obj.done?'checked':''}>${T('已完成','Completed')}</label>`;
  const heading=x?T('编辑'+nameOf(kind),'Edit '+({task:'to-do',event:'event',note:'note'})[kind]):labels()[kind];
  modal(heading,'cal-edit',body,(x?B('cal-delete:'+x.id,T('删除','Delete'),'trash-2','cal-delete'):'')+cancel()+submit(),'cal-editor');
  if(isEvent){
   const f=dialog.querySelector('form');
   f.elements.start.addEventListener('change',()=>{
    const t=minutes(val(f,'start'));
    if(Number.isFinite(t))f.elements.end.value=timeVal(Math.min(1440,t+obj.end-obj.start));
   });
  }
  if(isTask){
   const f=dialog.querySelector('form');
   const setGroup=()=>{
    const d=f.elements.day.value;
    const g=d&&f.elements.day.validity.valid?taskGroup({day:d,done:obj.done}):obj.group;
    f.elements.group.value=g==='late'?'week':g;
    f.elements.group.disabled=!!d;
   };
   f.elements.day.addEventListener('input',setGroup);setGroup();
  }
 }
 function settings(){
  const s=state();
  const tools=pick(T('每周起始日','Start week on'),'first',[['1',T('周一','Monday')],['0',T('周日','Sunday')]],s.first)+
   pick(T('时间格式','Time format'),'clock',[['24',T('24 小时制','24-hour')],['12',T('12 小时制','12-hour')]],s.clock)+
   pick(T('时间轴间距','Time scale'),'height',[[48,T('紧凑','Compact')],[64,T('标准','Standard')],[86,T('宽松','Roomy')]],s.height);
  modal(T('日历设置','Calendar settings'),'cal-settings',tools+'<p class="hint">'+T('日程、待办和笔记保存在当前浏览器，包含在工作台的数据备份中。','Your events, to-dos and notes are stored in this browser and included in workspace backups.')+'</p>'+(items().some(x=>x.sample)?B('cal-clear-samples',T('移除日历示例','Remove calendar examples'),'trash-2','cal-delete'):''),cancel()+submit(),'cal-editor');
 }
 function save(f){
  const s=state();
  if(f.dataset.mode==='cal-settings'){
   remember();const units=Number(val(f,'height'));
   if(yScroll!==null)yScroll*=units/s.height;
   if(units!==s.height&&yScroll===null)yScroll=units*8-15;
   Object.assign(s,{first:val(f,'first'),clock:val(f,'clock'),height:units});
   persist();close(true);render();say(T('已保存日历设置','Calendar settings saved'));return;
  }
  const x={...editing,id:editing.id||ids(),title:val(f,'title'),day:val(f,'day'),body:val(f,'body'),modified:Date.now()};
  if(!x.title){f.elements.title.focus();return say(T('请填写标题。','Enter a title.'))}
  if(x.kind==='task'){
   x.done=f.elements.done.checked;x.group=val(f,'group');
  }
  if(x.kind==='event'){
   x.start=minutes(val(f,'start'));x.end=minutes(val(f,'end'))||1440;
   x.color=new FormData(f).get('color');
   if(x.start>=x.end){f.elements.end.focus();return say(T('结束时间需晚于开始时间，午夜结束可填 00:00。','Choose a later end time or 00:00 for midnight.'))}
   selected=x.day;focusTime=x.start;drawer=false;
  }
  // Once edited, a sample belongs to the user and survives removal of the rest.
  delete x.sample;
  if(editing.id){delete editing.sample;Object.assign(editing,x)}else items().unshift(x);
  if(x.kind!=='event')tab=x.kind;
  persist();close(true);redraw(!editing.id);say(T('已保存'+nameOf(x.kind),'Saved'));
 }
 function remove(id){
  const x=find(id);
  if(!x||!confirm(T('删除「'+x.title+'」？','Delete “'+x.title+'”?')))return;
  const before=items();
  state().items=before.filter(t=>t.id!==id);
  if(!persist()){state().items=before;return say('')}
  close(true);redraw();
  say(x.kind==='task'?T('已删除待办','To-do deleted'):T('已删除','Deleted'));
 }
 function examples(){
  if(items().length)return;
  selected=today();drawer=false;tab='task';state().view='week';
  const first=weekStart(selected);
  const insert=(kind,title,data)=>items().push({id:ids(),kind,title,body:'',sample:true,day:'',...data});
  for(const [title,group,done] of [
   [T('整理游戏分镜','Review game storyboards'),'week',false],[T('确定视频开场白','Choose a video intro'),'week',false],[T('给灵感添加标签','Tag ideas'),'week',true],
   [T('收集飞行音效','Collect flight sounds'),'next',false],[T('修改论文摘要','Revise the abstract'),'next',false],
   [T('整理测试反馈','Review playtest notes'),'month',false],[T('发布录屏教程','Publish tutorial'),'month',false],
   [T('尝试新的手绘风格','Try a new drawing style'),'later',false]
  ])insert('task',title,{group,done});
  const demos=[
   [0,540,60,'rose',T('创作周会','Weekly kickoff')],[0,835,55,'sky',T('分镜讨论','Storyboard review')],
   [1,600,60,'lilac',T('原型走查','Prototype review')],[1,705,45,'jade',T('素材整理','Sort assets')],[1,840,95,'rose',T('贴地飞行测试','Flight playtest')],
   [2,510,55,'jade',T('灵感回顾','Inspiration')],[2,660,110,'lilac',T('阅读文献','Literature review')],[2,910,70,'sky',T('大纲整理','Outline')],
   [3,600,120,'sky',T('录制工具教程','Record tutorial')],[3,840,115,'lilac',T('视频剪辑','Edit footage')],
   [4,735,60,'rose',T('设计评审','Design review')],[4,960,45,'jade',T('本周复盘','Weekly recap')],
   [5,540,60,'lilac',T('速写练习','Sketching')],[5,660,60,'gold',T('周末采风','Field trip')],[6,870,90,'jade',T('自由创作','Studio time')]
  ];
  for(const [i,start,len,color,title] of demos)insert('event',title,{day:add(first,i),start,end:start+len,color});
  insert('note',T('镜头笔记','Camera notes'),{day:today(),body:T('让麦穗掠过镜头，突出飞行速度。','Let wheat sweep past the camera to suggest speed.')});
  persist();focusTime=510;redraw(true);say(T('已载入示例，可在日历设置中移除。','Examples loaded. Remove them in calendar settings.'));
 }
 function reminders(){
  const now=today();
  return items().filter(x=>!x.sample&&x.day&&(x.kind==='event'&&x.day===now||x.kind==='task'&&!x.done&&x.day<=now)).sort(byTime)
   .map(x=>({id:x.id,stamp:x.id+'@'+x.modified+'@'+now,title:x.title,icon:x.kind==='event'?'calendar-days':'clipboard-list',
    hint:x.kind==='event'?T('今天 · ','Today · ')+range(x):x.day===now?T('今天到期','Due today'):T('已逾期 · ','Overdue · ')+shortDate(x.day)}));
 }
 function exportEvents(){
  const events=sortedEvents();
  if(!events.length)return say(T('添加日程后即可导出。','Add an event before exporting.'));
  const data=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ReLethe//Calendar//EN','CALSCALE:GREGORIAN'];
  const text=v=>v.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/[,;]/g,'\\$&');
  const stamp=(day,n)=>(n===1440?add(day,1):day).replaceAll('-','')+'T'+timeVal(n).replace(':','')+'00';
  for(const x of events){
   data.push('BEGIN:VEVENT','UID:'+x.id+'@relethe','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+Z/,'Z'),'DTSTART:'+stamp(x.day,x.start),'DTEND:'+stamp(x.day,x.end),'SUMMARY:'+text(x.title),'DESCRIPTION:'+text(x.body),'END:VEVENT');
  }
  data.push('END:VCALENDAR','');
  const enc=new TextEncoder();
  function fold(s){
   let line='',bytes=0;
   for(const c of s){const size=enc.encode(c).length;if(bytes+size>75){line+='\r\n ';bytes=1}line+=c;bytes+=size}
   return line;
  }
  download(new Blob([data.map(fold).join('\r\n')],{type:'text/calendar;charset=utf-8'}),'ReLethe-'+today()+'.ics');
 }
 function action(k,id,j){
  switch(k){
   case 'cal-home-hide':return foldMonth(true);
   case 'cal-home-show':return foldMonth(false);
   case 'cal-home-today':{
    homeCursor='';drawPreview();
    $('.month-days [aria-current="date"]')?.focus({preventScroll:true});
    return;
   }
   case 'cal-home-step':{
    const next=monthMove(homeCursor||monthStart(today()),id==='prev'?-1:1);
    if(next.length===10&&next>='0100-01-01'&&next<='9998-12-01')homeCursor=next===monthStart(today())?'':next;
    return drawPreview();
   }
   case 'cal-home-day':return previewJump(id,'day');
   case 'cal-home-month':return previewJump(null,'month');
   case 'cal-tab':tab=id;return redraw(true);
   case 'cal-drawer':drawer=!drawer;$('.planner').toggleAttribute('data-drawer',drawer);$('.cal-open-side').setAttribute('aria-expanded',drawer);return;
   case 'cal-view':return jump(selected,id);
   case 'cal-day':return jump(id,'day');
   case 'cal-today':return jump(today());
   case 'cal-step':{
    const dir=id==='next'?1:-1;
    return jump(state().view==='month'?monthMove(selected,dir):add(selected,dir*(state().view==='week'?7:1)));
   }
   case 'cal-new':return edit(id,null,selected,540,j||'week');
   case 'cal-slot':return edit('event',null,id,+j);
   case 'cal-edit':{const x=find(id);if(x)edit(x.kind,x);return}
   case 'cal-check':{
    const x=find(id);if(!x)return;
    x.done=!x.done;x.modified=Date.now();delete x.sample;persist();redraw();
    $('[data-open="cal-check:'+id+'"]')?.focus({preventScroll:true});return;
   }
   case 'cal-delete':return remove(id);
   case 'cal-settings':return settings();
   case 'cal-examples':return examples();
   case 'cal-clear-samples':{
    if(!confirm(T('移除未编辑的日历示例？','Remove unedited calendar examples?')))return;
    state().items=items().filter(x=>!x.sample);persist();close(true);redraw();return;
   }
   case 'cal-export':return exportEvents();
  }
 }
 return {html,mount,action,save,reminders,open,updateNow,drawPreview};
}
