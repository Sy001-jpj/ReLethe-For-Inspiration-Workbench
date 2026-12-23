'use strict';
const riverProduct=lang=>lang==='zh'?'洄川 · 灵感工作台':'ReLethe For Inspiration Workbench';

// These translations only apply to the three built-in examples with reserved IDs.
const riverEnglishSamples=[
 {space:'Game Creation',desc:'Game mechanics, playable prototypes and monetization ideas',
  title:'Goosebound',summary:'Fly around the world on a white goose. Cross canyons, wheat fields and coastlines in 40 days and make it home.',
  body:'Let the player control altitude. Skim the wheat to feel the speed, then climb high enough to see the next island.',
  tags:['Indie games','Flight'],steps:[
   [10,'Sketch a low flight','Draw the horizon and mark the gap between the goose and the wheat.'],
   [25,'Storyboard a low flight','Draw three frames, from takeoff to the descent and a low pass over the wheat. Circle the fastest-looking shot.'],
   [60,'Record two flights','Keep height, speed and route constant. Compare one shot with wheat in the foreground and one without.']],
  note:'Nearby grass flashes past, but the mountains barely move.',age:'3 months ago',
  hint:'Let wheat brush past the camera to make Goosebound feel faster.',
  detail:'From the train, the grass flashed past my window while the distant mountains barely moved.',
  file:'Wheat field flight reference.mp4',caption:'Compare the sense of speed at high and low altitude.'},
 {space:'Video Creation',desc:'Video topics, scripts and editing ideas',
  title:'Exam booklet tutorial',summary:'Show a page before and after matching each past exam question to its solution.',body:'',
  tags:['Tutorials','Screen recording'],steps:[
   [10,'Write the opening line','Start with the first question and solution side by side. Explain the tool in one sentence.'],
   [10,'Write the opening line','Start with the first question and solution side by side. Explain the tool in one sentence.'],
   [45,'Edit a 30-second demo','Show the finished page, the folder of files and the one-click export.']],
  note:'Show the finished page in the very first second.',age:'Last week',
  hint:'Open the tutorial with a question and its solution on the same page.',
  detail:'Show the result first, then go back to the messy downloads folder.',
  file:'Sample exam booklet.pdf',caption:'An example of a question and its solution for the opening shot.'},
 {space:'Paper ideas',desc:'Research questions, references and experiment notes',
  title:'Traffic flow forecasting',summary:'Compare morning and evening peak forecasts using the same horizon and input window across models.',body:'',
  tags:['Traffic forecasting','Controlled experiments'],steps:[
   [10,'Choose a baseline model','Write down the model name and why it makes a useful baseline.'],
   [20,'Plan the comparison','List the time step, inputs and split. Pick one variable to change.'],
   [50,'Plot a common time interval','Plot observations, the baseline and your model, then mark differences near rush hour.']],
  note:'Would the results hold with a different time window?',age:'2 weeks ago',
  hint:'Isolate the effect of input window length on traffic forecasts.',
  detail:'Would changing only the input window affect the traffic forecast?',
  file:'Experiment log.xlsx',caption:'Record model names, input windows and errors.'}
];

function riverLanguage(data,lang,chinese){
 data.lang=lang==='zh'?'zh':'en';
 const en=data.lang==='en';
 // Match each default field independently, leaving edits, attachments, names and IDs intact.
 function localize(x,key,zhValue,enValue){
  if(x&&x[key]===(en?zhValue:enValue))x[key]=en?enValue:zhValue;
 }
 for(const [i,s] of riverEnglishSamples.entries()){
  const example=data.files.find(f=>f.kind==='example'&&f.id==='f'+i);
  const idea=data.ideas.find(x=>x.id==='w'+i),note=data.ideas.find(x=>x.id==='n'+i);
  if(!example&&!idea&&!note)continue;
  const space=data.spaces[i],base=chinese.ideas[i],n=chinese.ideas[3+i];
  localize(space,'title',chinese.spaces[i].title,s.space);
  localize(space,'desc',chinese.spaces[i].desc,s.desc);
  localize(example,'title',chinese.files[i].title,s.file);
  localize(example,'body',chinese.files[i].body,s.caption);
  for(const key of ['title','body','summary'])localize(idea,key,base[key],s[key]);
  localize(note,'title',n.title,s.note);
  localize(note,'summary',n.summary,s.hint);
  localize(note,'body',n.body,s.detail);
  localize(note,'age',n.age,s.age);
  if(!idea)continue;
  const from=en?base.steps:s.steps,to=en?s.steps:base.steps;
  if(JSON.stringify(idea.steps)===JSON.stringify(from)){
   idea.steps=to.map(step=>[...step]);
   data.finished=data.finished.map(k=>{
    const idx=from.findIndex(step=>k===i+'~'+step[1]);
    return idx<0?k:i+'~'+to[idx][1];
   });
  }
  if(!idea.customTags){
   const prev=en?base.tags:s.tags,next=en?s.tags:base.tags;
   idea.tags=idea.tags.map(t=>{
    const index=prev.indexOf(t);
    if(index<0||idea.tags.includes(next[index])||data.tagLibrary?.some(x=>x.name===t))return t;
    return next[index];
   });
  }
 }
}

// Recognize keywords in either language. Store generated labels in the chosen language.
const riverTopics=[
 ['原型','Prototype','prototypes|prototyping'],['工具','Tools','tool'],['游戏','Games','game|gaming'],
 ['玩法','Gameplay'],['飞行','Flight','fly|flying'],['交互','Interaction','interactive'],['关卡','Levels','level'],
 ['视觉','Visuals','visual'],['视频','Video','videos'],['拍摄','Filming','film'],['分镜','Storyboard','storyboards|storyboarding'],
 ['脚本','Script','scripts|scripting'],['教程','Tutorial','tutorials'],['摄影','Photography'],['文章','Writing','article|articles'],
 ['灵感','Inspiration','ideas?'],['设计','Design','designing'],['研究','Research'],['实验','Experiment','experiments'],
 ['交通','Traffic'],['数据','Data'],['模型','Models','model'],['论文','Paper','papers|thesis'],
 ['AI','AI'],['HTML','HTML'],['Blender','Blender'],['小红书','Xiaohongshu','rednote'],
 ['抖音','Douyin'],['B站','Bilibili'],['公众号','WeChat']
].map(([zh,en,more])=>[zh,en,new RegExp('(?:^|[^a-z0-9])(?:'+en+(more?'|'+more:'')+')(?![a-z0-9])','i')]);
function riverSuggestedTags(text,lang,fallback){
 const matches=[];
 for(const [zh,en,re] of riverTopics){
  if(/[\u3400-\u9fff]/.test(zh)&&text.includes(zh)||re.test(text))matches.push(lang==='zh'?zh:en);
  if(matches.length===4)break;
 }
 return matches.length?matches:[lang!=='zh'&&/[\u3400-\u9fff]/.test(fallback)?'Idea':fallback];
}
