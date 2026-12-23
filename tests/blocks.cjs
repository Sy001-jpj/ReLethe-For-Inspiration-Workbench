'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {createHash}=require('node:crypto');
const {File}=require('node:buffer');
const source=name=>fs.readFileSync(path.join(__dirname,'../dist',name),'utf8');
const context=vm.createContext({TextEncoder,TextDecoder,File,URL,Uint8Array,Uint16Array,Uint32Array,Int32Array});
const {F,zip,examples,store}=vm.runInContext(['ui-zip.js','ui-files.js','ui-starters.js','blocks.js'].map(source).join('\n;\n')+
 '\n;({F:riverBlockFiles,zip:RiverZip,examples:riverBlockStarters,store:createRiverBlockStore})',context);
const raw=x=>JSON.parse(JSON.stringify(x));
const sample={title:'Counter',entry:'Counter.tsx',url:'https://bencho.dev/blocks',files:[
 {name:'Counter.tsx',text:'import "./Counter.css";\r\nexport function Counter(){ return <button>一</button> }\r\n'},
 {name:'Counter.css',text:'button { background: var(--bg) }\n'},
 {name:'tokens.css',text:':root { --bg: #fff }\n'}
]};
test('React and HTML starter blocks validate without entering the user library',()=>{
 assert.deepEqual(Array.from(examples,x=>F.type(F.validate(x).entry)),['React','React','HTML']);
 assert.match(source('app.js'),/Materials'\)\]\)\+item\(\['blocks','blocks','UI Blocks'\]/);
 const db={};store({db});
 assert.equal(db.uiBlocks.length,0);
});
test('Pasted React source can contain exported configuration, TS types and a named component',()=>{
 const tsx='const H = 44;\nexport const EFFECTS = ["A"] as const;\nexport function Counter({n=0}:{n?:number}) {return <b>{n}</b>}';
 const b=F.validate(F.pasted(tsx));
 assert.equal(b.entry,'Counter.tsx');assert.equal(b.files[0].text,tsx);
 const parts=F.pasted('Use this button\n```sh\nnpm install react\n```\n\nCounter.tsx\n```tsx\n'+tsx+'\n```\nCounter.css\n```css\nb{color:red}\n```');
 assert.deepEqual(Array.from(parts.files,x=>x.name),['Counter.tsx','Counter.css']);
 assert.equal(F.pasted('<button>Click</button>').entry,'index.html');
});
test('Source ZIP, JSON library, multi-file imports and backups preserve file text and metadata',async()=>{
 const files=sample.files.map(f=>new File([f.text],f.name));
 assert.deepEqual(raw((await F.fromFiles(files,zip)).files),sample.files);
 const bytes=F.zipSource(sample,zip);
 assert.deepEqual(raw(F.unpack(bytes,zip)),sample.files);
 assert.deepEqual(raw((await F.fromFiles([new File([bytes],'Counter.zip')],zip)).files),sample.files);
 const json=F.encode([sample,...examples]);
 const data=await F.fromFiles([new File([json],'blocks.uiblocks.json')],zip);
 assert.equal(data.library.length,4);assert.deepEqual(raw(data.library[0]),sample);
 assert.deepEqual(raw(F.parse(JSON.stringify({uiBlockSources:JSON.parse(json)}))[0]),sample);
});
test('Invalid paths, entry files, source URLs, sizes and duplicate names are rejected',()=>{
 for(const name of ['../test.jsx','foo/../../test.jsx','C:\\test.tsx','node_modules/pkg/index.tsx','/index.html','x.exe','COM1.tsx','constructor/index.html']){
  assert.throws(()=>F.validate({files:[{name,text:'hello'}]}),/file/);
 }
 assert.throws(()=>F.validate({...sample,files:sample.files.concat({name:'TOKENS.css',text:''})}),/duplicate/);
 assert.throws(()=>F.validate({...sample,entry:'none.js'}),/entry/);
 assert.throws(()=>F.validate({...sample,url:'javascript:void(0)'}),/url/);
 assert.throws(()=>F.validate({files:[{name:'main.tsx',text:'a'.repeat(2*1024*1024+1)}]}),/size/);
 assert.throws(()=>F.parse('{"blocks":[],"version":2}'),/format/);
 const bytes=zip.zipSync({'../item.html':new TextEncoder().encode('x')});
 assert.throws(()=>F.unpack(bytes,zip),/file/);
});
test('Failed saves roll back metadata and file copies, successful edits keep identity',async()=>{
 const db={},disk=new Map();
 let id=0,ok=true;
 const api=store({db,ids:()=>String(++id),persist:()=>ok,fileTx:async(mode,fn)=>fn(diskProxy())});
 function diskProxy(){return {get:key=>disk.get(key),put:(value,key)=>disk.set(key,value),delete:key=>disk.delete(key)}}
 const [first,next]=await api.save([sample,sample]);
 assert.equal(next.title,'Counter (2)');assert.equal(disk.size,2);
 assert.ok(!('files' in db.uiBlocks[0]));assert.deepEqual(raw(await api.get(first)),sample);
 ok=false;await assert.rejects(api.save([{...sample,title:'Draft'}],first),/storage/);
 assert.equal(db.uiBlocks[0],first);assert.equal(disk.size,2);
 await assert.rejects(api.remove(first),/storage/);
 assert.equal(db.uiBlocks.length,2);assert.equal(disk.size,2);
 ok=true;const [updated]=await api.save([{...sample,title:'Updated'}],first);
 assert.equal(updated.id,first.id);assert.notEqual(updated.key,first.key);assert.ok(!disk.has(first.key));
 assert.deepEqual(Array.from((await api.snapshot()).blocks,x=>x.title),['Updated','Counter (2)']);
 await api.remove(next);assert.equal(disk.size,1);assert.equal(db.uiBlocks[0],updated);
});
test('Only the bundled preview runtime can bootstrap the sandbox',()=>{
 const app=source('blocks.js'),page=source('ui-preview.html');
 assert.match(app,/setAttribute\('sandbox','allow-scripts'\)/);
 assert.doesNotMatch(app,/allow-same-origin|allow-top-navigation/);
 assert.ok(!source('index.html').includes('ui-preview.html'));
 const script=page.match(/<script>([\s\S]*?)<\/script>/)[1];
 const digest=createHash('sha256').update(script.replace(/\r\n?/g,'\n')).digest('base64');
 assert.ok(page.includes("script-src 'sha256-"+digest+"' blob:"));
 assert.ok(page.includes("connect-src 'none'"));
 new vm.Script(script);
});
