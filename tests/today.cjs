'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');

function preview(storage=new Map()){
 const db={},pages=[],nodes=new Map();
 const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
 let now='2026-12-21',focus=null;
 function $(key){
  if(!nodes.has(key))nodes.set(key,{
   setAttribute(k,v){this[k]=v},querySelector:$,focus(){focus=key},
   style:{setProperty(k,v){this[k]=v}}
  });
  return nodes.get(key);
 }
 const iso=d=>d?new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10):now;
 const make=vm.runInNewContext(read('calendar.js')+'\ncreateRiverCalendar',{localStorage});
 const cal=make({db,$,iso,panel:{addEventListener(){}},T:zh=>zh,esc:s=>s,go:k=>pages.push(k),
  mini:()=>'',icon:()=>'',persist:()=>true});
 const update=day=>{if(day)now=day;cal.drawPreview()};
 update();
 return {db,cal,$,pages,update,focus:()=>focus,cells:()=>$('.month-days').innerHTML,
   weeks:()=>$('.home-month').style['--weeks']};
}

test('Today uses local dates, highlights a single day, and updates at a month boundary',()=>{
 const {db,$,cells,update}=preview();
 db.calendar.items=[{kind:'task',day:'2026-12-22',done:true},{kind:'event',day:'2026-12-23',start:650}];
 update();
 assert.equal((cells().match(/data-week/g)||[]).length,7);
 assert.equal((cells().match(/data-mark/g)||[]).length,1);
 assert.match(cells(),/cal-home-day:2026-12-23"[^>]*data-mark/);
 assert.equal($('time').dateTime,'2026-12-21');
 assert.match($('time').textContent,/今天.*12月21日.*周一/);
 for(const current of ['2026-12-31','2027-01-01','2028-02-29']){
  update(current);
  assert.equal((cells().match(/aria-current="date"/g)||[]).length,1);
  assert.match(cells(),new RegExp('cal-home-day:'+current+'"[^>]*aria-current="date"'));
  assert.equal($('time').dateTime,current);
 }
});

test('Preview respects week start and six-week months, and only navigates on selection',()=>{
 const {cal,db,weeks,cells,focus,update,pages}=preview();
 assert.equal(weeks(),5);
 cal.action('cal-home-step','prev');
 assert.equal(weeks(),6);
 assert.match(cells(),/cal-home-day:2026-11-30/);
 assert.doesNotMatch(cells(),/aria-current="date"/);
 db.calendar.first='0';update();
 assert.equal(weeks(),5);
 assert.equal(db.calendar.view,'week');
 assert.deepEqual(pages,[]);
 cal.action('cal-home-today');
 assert.equal(focus(),'.month-days [aria-current="date"]');
 assert.match(cells(),/cal-home-day:2026-12-21/);
 cal.action('cal-home-day','2026-12-25');
 assert.equal(db.calendar.view,'day');
 assert.match(cal.html(),/data-date="2026-12-25"/);
 cal.action('cal-home-step','next');
 cal.action('cal-home-month');
 assert.equal(db.calendar.view,'month');
 assert.match(cal.html(),/cal-day:2027-01-31/);
 assert.deepEqual(pages,['calendar','calendar']);
});

test('Folding persists separately from sidebar state and reopens on the current local date',()=>{
 const storage=new Map([['relethe:layout:sidebar-collapsed','0']]);
 const old=preview(storage);
 old.cal.action('cal-home-hide');
 assert.equal(old.$('.home-month').hidden,true);
 assert.equal(old.focus(),'.month-show');
 const {cal,$,db,update,cells,focus}=preview(storage);
 assert.equal($('.home-month').hidden,true);
 assert.equal($('.month-show').hidden,false);
 update('2027-01-02');
 assert.equal($('span').textContent,'1月2日');
 cal.action('cal-home-show');
 assert.equal($('.home-month').hidden,false);
 assert.equal($('.month-show').hidden,true);
 assert.equal(focus(),'.month-hide');
 assert.match(cells(),/cal-home-day:2027-01-02/);
 assert.equal(db.calendar.view,'week');
 assert.equal(storage.get('relethe:layout:sidebar-collapsed'),'0');
 assert.equal(preview(storage).$('.home-month').hidden,false);
});

function recommendations(db){
 const source=read('app.js');
 function part(a,b){
  const start=source.indexOf(a),end=source.indexOf(b,start+1);
  assert(start>=0&&end>start);
  return source.slice(start,end);
 }
 const js=part(' const esc=s=>',' const many=')+part(' const T=(zh,en)',' const spaceName=')+
  part(' const listSpaces=',' const chooseSpace=')+part(' function matchingStep(',' const recalls=')+
  part(' function homeWorkspaces(',' function renderShortcuts(');
 return vm.runInNewContext(js+';({homeWorkspaces,workspaceTile,starterSpaces})',{db,icon:()=>'',artwork:()=>''});
}
test('Rank distinct live workspaces by available time, pin and recency, excluding the inbox and removed data',()=>{
 const db={spaces:[{title:'A'},{title:'B',pinnedAt:100},{title:'C'},{title:'D'},{title:'E',removedAt:50}],
  time:10,finished:[],ideas:[
   {a:0,id:'a',created:1,title:'A draft'},{a:0,id:'b',created:8,title:'A recent'},
   {a:1,id:'c',created:2,title:'B draft',plan:{minutes:25,title:'Design'}},
   {a:2,id:'d',created:4,title:'C draft'},{a:3,id:'e',created:3,title:'D draft'},
   {a:4,created:10},{a:-1,created:11},{a:0,created:12,trash:true}
  ]};
 const {homeWorkspaces,workspaceTile}=recommendations(db);
 const list=homeWorkspaces();
 assert.deepEqual(Array.from(list,x=>x.i),[0,2,3]);
 assert.equal(list[0].count,2);
 const tile=workspaceTile(list[0],false);
 assert.match(tile,/data-open="space0"/);
 assert.match(tile,/data-open="edit:b"/);
 db.time=25;
 assert.deepEqual(Array.from(homeWorkspaces(),x=>x.i),[1,0,2]);
 db.ideas[2].published=true;
 assert.deepEqual(Array.from(homeWorkspaces(),x=>x.i),[0,2,3]);
});
test('Templates do not create projects and an empty workspace opens its own idea editor',()=>{
 const db={spaces:[],ideas:[],finished:[],time:10};
 const {homeWorkspaces,starterSpaces,workspaceTile}=recommendations(db);
 assert.equal(homeWorkspaces().length,0);
 const templates=starterSpaces();
 assert.equal(templates.length,3);
 assert.match(workspaceTile({s:templates[0],i:0},true),/data-open="starter:0"/);
 assert.equal(db.spaces.length,0);
 db.spaces.push({title:'<My desk>'});
 const list=homeWorkspaces();
 assert.equal(list.length,1);
 const tile=workspaceTile(list[0],false);
 assert.match(tile,/&lt;My desk&gt;/);
 assert.match(tile,/data-open="first-idea:0"/);
});
test('The import cards have static outline icons and the drawer has four rounded corners',()=>{
 const html=read('index.html'),css=read('today.css'),desk=read('desk.css');
 assert.match(html,/data-open="import"[^]*?class="import-symbols"[^]*?data-lucide="folder-open"/);
 assert.match(html,/data-open="url"[^]*?class="import-symbols"[^]*?data-lucide="link"/);
 assert.doesNotMatch(css,/\.import-[^{]*\{[^}]*(?:transform:|animation:)/);
 assert.match(css,/\.today-lead:has\(\.home-month\[hidden\]\)\{\s*grid-template-columns:minmax\(0,1fr\)/);
 assert.match(desk,/dialog\.drawer\{[^}]+border-radius:calc\(var\(--radius-idea\)/);
 assert.match(desk,/\.idea-card\{[^}]+border-radius:var\(--radius-idea\)/);
});
