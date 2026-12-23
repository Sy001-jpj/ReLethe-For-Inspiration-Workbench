'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');
const api=vm.createContext({});
vm.runInContext(source('pictures.js'),api);
const {riverPhotoParts:split,riverPhotoBody:combine,riverNotePieces:pieces,riverCodeFence:fence}=api;
const rebuild=text=>pieces(text).map(x=>typeof x==='string'?x:x.raw).join('');

test('Note code is an inert editable block beside Insert image in both languages',()=>{
 const s=source('pictures.js');
 assert.match(s,/data-photo="insert".*Insert image.*\n\s*<button.*data-photo="code".*插入代码.*Insert code/);
 assert.match(s,/input\.value=snippet\.code/);
 assert.doesNotMatch(s,/innerHTML\s*=\s*snippet|eval\(snippet/);
 const body='正文'+fence('tsx','\treturn <b>示例</b>\n')+'Text after';
 const [before,block,after]=pieces(body);
 assert.equal(before,'正文');assert.equal(after,'Text after');
 assert.equal(block.language,'tsx');assert.equal(block.code,'\treturn <b>示例</b>\n');
 assert.equal(rebuild(body),body);
});
test('Code round-trips adjacent blocks, blank lines, tags, nested Markdown fences and non-ASCII text',()=>{
 const c=['','  <script>1</script>\n  >','  代码\n  用缩进\n\n','```css\nh1{color:red}\n```\n````','console.log("``````")'];
 const body=c.map(x=>fence('markdown',x)).join('');
 const parsed=pieces(body).filter(x=>typeof x!=='string');
 assert.deepEqual(Array.from(parsed,x=>x.code),c);
 assert.equal(rebuild(body),body);
 for(const s of ['hello `inline`\nno changes','```ts\nunclosed','line 1\n```C#\n    test\n```\ntail','📝\n## 标题'])assert.equal(rebuild(s),s);
});
test('Photo positions remain stable when a note contains images next to code and prose',()=>{
 const parts=['🙂 before'+fence('js','console.log("test")')+'after','',fence('python','  print("你好")'),'end'];
 const data=combine(parts,[{id:'a'},{id:'b'},{id:'c'}]);
 assert.equal(data.images[0].at,parts[0].length);
 assert.equal(data.images[1].at,data.images[0].at);
 assert.equal(data.images[2].at,parts.slice(0,3).join('').length);
 const reopened=split(data.body,data.images);
 assert.deepEqual(Array.from(reopened,rebuild),parts);
 assert.equal(JSON.stringify(combine(reopened.map(rebuild),data.images)),JSON.stringify(data));
});
test('About ReLethe is in the personal menu and keeps the first paragraph and campaign line in order',()=>{
 const app=source('app.js'),menu=app.slice(app.indexOf('function personalMenu('),app.indexOf('function helpMenu('));
 assert.match(menu,/personalItem\('product-guide','book-open',T\('产品说明','About ReLethe'\)/);
 assert.match(app,/case 'product-guide':return productGuide\(\)/);
 let prev=0;
 for(const fragment of ['ReLethe（洄川）这个名字是什么意思？','Lethe是遗忘之川的意思，在前面加上Re表示否定，让流入忘川的灵感逆流而归。对应的视觉形象是一个白色纸船在青色遗忘之川里漂泊、打捞灵感。','产品定位','管理零散的灵感，使其变成做得出来的作品。']){
  const idx=menu.indexOf(fragment);assert.ok(idx>prev,fragment);prev=idx;
 }
 assert.ok(fs.existsSync(path.join(__dirname,'../dist/relethe-white.webp')));
});
