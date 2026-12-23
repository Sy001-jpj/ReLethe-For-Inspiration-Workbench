'use strict';

// The portable interchange format contains text only. All names and IDs used by
// the desk are assigned locally. Its preview runtime never sees the desk's data.
const riverBlockFiles=(()=>{
 const utf8=new TextEncoder(),decode=bytes=>new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
 const entryRE=/\.(?:[jt]sx?|mjs|html?)$/i,styleRE=/\.css$/i;
 const allowed=name=>entryRE.test(name)||styleRE.test(name)||/\.(?:json|md|txt)$/i.test(name)||/^(?:.+\/)?licen[sc]e$/i.test(name);
 const safePath=name=>typeof name==='string'&&name.length<=180&&!/[\\:*?"<>|\x00-\x1f\x7f]/.test(name)
  &&name.split('/').every(s=>s&&s.trim()===s&&!/^(?:\.{1,2}|__proto__|prototype|constructor|\.git|node_modules|(?:con|prn|aux|nul|com\d|lpt\d)(?:\..*)?)$/i.test(s)&&!s.endsWith('.'));
 const base=name=>name.split('/').at(-1).replace(/\.[^.]*$/,'');
 const size=files=>files.reduce((sum,f)=>sum+utf8.encode(f.text).length,0);
 const maxBlock=2*1024*1024,maxArchive=24*1024*1024,maxFiles=64;
 const type=entry=>/\.html?$/i.test(entry)?'HTML':'React';
 const slug=text=>text.replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').replace(/[. ]+$/,'').slice(0,80)||'Component';
 const issue=reason=>{throw Object.assign(Error(reason),{reason})};
 const exported=text=>text.match(/\bexport\s+(?:default\s+)?(?:function|class)\s+([A-Z][$\w]*)\b/)?.[1]||text.match(/\bexport\s+const\s+([A-Z][$\w]*)\s*=\s*(?:\(|async\b|React\.|memo\(|forwardRef\()/)?.[1]||text.match(/(?:export\s+(?:default\s+)?)?(?:function|class|const|let)\s+([A-Z][a-zA-Z0-9_$]*)(?=\s*(?:\(|=|extends|<))/)?.[1]||'';
 function inferEntry(files){
  const entries=files.filter(f=>entryRE.test(f.name)&&!/\.d\.ts$/i.test(f.name));
  const find=re=>entries.find(f=>re.test(f.name))?.name;
  return find(/(?:^|\/)index\.html?$/i)||find(/(?:^|\/)(?:App|Preview|Demo)\.[jt]sx?$/)||find(/\.[jt]sx$/i)||find(/\.html?$/i)||entries[0]?.name;
 }
 function validate(raw){
  if(!Array.isArray(raw?.files)||!raw.files.length||raw.files.length>maxFiles)issue('format');
  const names=new Set();
  const files=raw.files.map(f=>{
   if(!safePath(f?.name)||!allowed(f.name)||typeof f.text!=='string'||f.text.includes('\x00'))issue('file');
   const key=f.name.toLowerCase();
   if(names.has(key))issue('duplicate');
   names.add(key);
   return {name:f.name,text:f.text};
  });
  if(size(files)>maxBlock)issue('size');
  const entry=raw.entry||inferEntry(files);
  if(!entryRE.test(entry)||!files.find(f=>f.name===entry)?.text.trim())issue('entry');
  if(raw.title!=null&&typeof raw.title!=='string')issue('format');
  const title=raw.title?.trim()||base(entry);
  if(!title||title.length>120)issue('title');
  let url='';
  if(raw.url){
   if(typeof raw.url!=='string'||raw.url.length>2048)issue('url');
   try{const u=new URL(raw.url);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)issue('url');url=u.href}catch{issue('url')}
  }
  return {title,url,entry,files};
 }
 function encode(blocks){
  return JSON.stringify({format:'relethe-ui-blocks',version:1,blocks:blocks.map(validate)},null,2);
 }
 function parse(text){
  let data;
  try{data=JSON.parse(text.replace(/^\uFEFF/,''))}catch{issue('format')}
  if(data?.uiBlockSources)data=data.uiBlockSources;
  if(data?.format!=='relethe-ui-blocks'||data.version!==1||!Array.isArray(data.blocks)||!data.blocks.length)issue('format');
  return data.blocks.map(validate);
 }
 function pasted(text,preferred='tsx'){
  if(utf8.encode(text).length>maxBlock)issue('size');
  const pieces=[...text.matchAll(/^```[ \t]*([^\r\n]*)\r?\n([\s\S]*?)\r?\n```[ \t]*\r?$/gm)];
  const files=[],seen=new Set();
  const add=(name,code)=>{
   if(seen.has(name.toLowerCase()))return;
   seen.add(name.toLowerCase());files.push({name,text:code});
  };
  const markup=/^\s*(?:<!doctype|<(?:html|head|body|style|main|div|span|label|button|form|section|article|svg|p|h[1-6])\b)/i;
  // A copied prompt may include install instructions, an invocation and the source.
  for(const m of pieces){
   const info=m[1].trim(),code=m[2];
   const key=info.toLowerCase().split(/\s/)[0],lang=({typescript:'tsx',javascript:'jsx',react:'jsx'})[key]||key;
   const previous=text.slice(Math.max(0,m.index-140),m.index).trim().split(/\r?\n/).at(-1)||'';
   const filename=(info+' '+previous).match(/(?:^|[\s"'`:/])([\w$.-]+\.(?:tsx?|jsx?|css|html?))\b/i)?.[1];
   const ext=filename?.split('.').at(-1).toLowerCase()||lang;
   if(!/^(?:[jt]sx?|css|html?)$/.test(ext))continue;
   if(ext==='css'){add(filename||'styles.css',code);continue}
   if(/^html?$/.test(ext)){add(filename||'index.html',code);continue}
   if(!/(?:\b(?:function|class|export|const|let|var)\b|=>)/.test(code))continue;
   add(filename||((exported(code)||'Component')+'.'+ext),code);
  }
  if(!files.some(f=>entryRE.test(f.name))){
   const html=preferred==='html'||markup.test(text)&&!text.includes('className=');
   const lines=text.match(/^((?:import[ \t]|export[ \t]|["']use client["'])[\s\S]*)/m);
   const code=pieces.length&&lines&&!html?lines[1]:text;
   add(html?'index.html':(exported(code)||'Component')+'.'+(html?'html':preferred),code);
  }
  const entry=inferEntry(files);
  return {entry,files,title:base(entry),url:''};
 }
 function unpack(bytes,zip){
  if(bytes.byteLength>maxBlock*2)issue('size');
  let count=0,total=0;
  const only=info=>{
   const name=info.name;
   if(name.endsWith('/')||name.startsWith('__MACOSX/')||name.split('/').some(p=>p.startsWith('._')))return false;
   if(!safePath(name))issue('file');
   if(!allowed(name))issue('file');
   if(++count>maxFiles||(total+=info.originalSize)>maxBlock)issue('size');
   return true;
  };
  let content;
  try{content=zip.unzipSync(bytes,{filter:only})}catch(e){if(e.reason)throw e;issue('zip')}
  const files=Object.entries(content).map(([name,data])=>({name,text:decode(data)}));
  if(files.length!==count)issue('duplicate');
  return files;
 }
 function zipSource(block,zip){
  const input=Object.create(null);
  for(const f of validate(block).files)input[f.name]=utf8.encode(f.text);
  return zip.zipSync(input,{level:6});
 }
 async function fromFiles(list,zip){
  if(!list.length)issue('file');
  if(list.length>maxFiles)issue('size');
  if(list.length===1&&/\.json$/i.test(list[0].name)){
   if(list[0].size>maxArchive)issue('archive');
   return {library:parse(await list[0].text())};
  }
  let files=[];
  if(list.length===1&&/\.zip$/i.test(list[0].name)){
   if(list[0].size>maxBlock*2)issue('size');
   files=unpack(new Uint8Array(await list[0].arrayBuffer()),zip);
  }else{
   if(list.reduce((n,x)=>n+x.size,0)>maxBlock)issue('size');
   for(const file of list){
    const name=file.webkitRelativePath||file.name;
    if(name.split('/').at(-1)==='.DS_Store')continue;
    if(!safePath(name)||!allowed(name))issue('file');
    files.push({name,text:decode(await file.arrayBuffer())});
   }
  }
  if(!files.length)issue('file');
  // Discard just the common container directory of a folder or archive.
  const prefix=files[0].name.split('/')[0]+'/';
  if(files.every(f=>f.name.startsWith(prefix)))for(const f of files)f.name=f.name.slice(prefix.length);
  return {files};
 }
 return {type,base,slug,size,entryRE,styleRE,allowed,inferEntry,validate,encode,parse,pasted,fromFiles,zipSource,unpack,maxArchive};
})();
