// This bundle is only used in an opaque-origin, script-only sandbox. Never import it into the app.
import * as React from 'react';
import * as Client from 'react-dom/client';
import * as ReactDOM from 'react-dom';
import * as JSX from 'react/jsx-runtime';
import * as Motion from 'framer-motion';
import * as Icons from 'lucide-react';
import {transform} from 'sucrase';

const dependencies=new Map([
 ['react',React],['react/jsx-runtime',JSX],['react-dom/client',Client],['react-dom',ReactDOM],
 ['framer-motion',Motion],['motion/react',Motion],['lucide-react',Icons]
]);
const mount=document.getElementById('root');
function style(text){
 const node=document.createElement('style');node.textContent=text;document.head.append(node);
}
function script(source){
 return new Promise((resolve,reject)=>{
  const node=document.createElement('script'),url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
  node.onload=()=>{URL.revokeObjectURL(url);node.remove();resolve()};
  node.onerror=()=>{URL.revokeObjectURL(url);node.remove();reject(Error('Script could not run.'))};
  node.src=url;document.head.append(node);
 });
}
function path(from,spec){
 const pieces=from.split('/');pieces.pop();
 for(const part of spec.split('/')){
  if(part==='..')pieces.pop();else if(part&&part!=='.')pieces.push(part);
 }
 return pieces.join('/');
}
async function htmlPage(entry,files,msg){
 const parsed=new DOMParser().parseFromString(files.get(entry),'text/html');
 const scripts=[...parsed.querySelectorAll('script')].map(s=>{
  const file=s.getAttribute('src');
  if(!file)return s.textContent;
  const source=files.get(path(entry,file));
  if(source==null||!file.startsWith('.')&&file.includes(':'))throw Error(msg('缺少本地文件','Missing local file')+' · '+file);
  return source;
 });
 const handlers=[];
 for(const node of parsed.querySelectorAll('script,iframe,object,embed,base,meta,link'))node.remove();
 for(const node of parsed.querySelectorAll('*')){
  for(const attr of Array.from(node.attributes)){
   if(/^on[a-z]+$/i.test(attr.name)){
    const id=handlers.length;
    node.setAttribute('data-listener-'+id,'');
    handlers.push('document.querySelector("[data-listener-'+id+']").'+attr.name+'=function(event){\n'+attr.value+'\n};');
    node.removeAttribute(attr.name);
   }
  }
 }
 for(const css of parsed.head.querySelectorAll('style'))style(css.textContent);
 mount.replaceChildren(...parsed.body.childNodes);
 if(handlers.length)await script(handlers.join('\n'));
 for(const source of scripts)await script(source);
}
async function reactPage(entry,files,msg,fail){
 const compiled=new Map(),cache=new Map();
 const constructors=[];
 const extensions=['','.tsx','.jsx','.ts','.js','.mjs','.json','/index.tsx','/index.jsx','/index.js','/index.ts'];
 for(const [file,raw] of files){
  if(!/\.(?:[jt]sx?|mjs)$/i.test(file))continue;
  let source=raw;
  if(file===entry){
   if(/^\s*</.test(source))source='export default function Preview(){return (\n'+source.trim().replace(/;$/,'')+'\n)}';
   else if(!/\bexport\s+(?:default|const|class|function|\{)/.test(source)&&!/\bmodule\.exports\b/.test(source)){
    const name=source.match(/(?:function|class|const|let|var)\s+([A-Z][$\w]*)\b/)?.[1];
    if(name)source+='\nexport default '+name+';';
   }
  }
  try{
   const {code}=transform(source,{filePath:file,transforms:['typescript','jsx','imports'],jsxRuntime:'automatic',production:true});
   constructors.push('window.__register('+JSON.stringify(file)+',function(require,module,exports){\n'+code+'\n});');
  }catch(e){throw Error(file+' · '+e.message)}
 }
 window.__register=(file,factory)=>compiled.set(file,factory);
 try{await script(constructors.join('\n'))}finally{delete window.__register}
 function load(file){
  if(cache.has(file))return cache.get(file).exports;
  const item={exports:{}};cache.set(file,item);
  const factory=compiled.get(file);
  if(!factory)throw Error(msg('没有可预览的入口','Missing entry point')+' · '+file);
  factory(request=>{
   if(dependencies.has(request))return dependencies.get(request);
   if(!request.startsWith('.'))throw Error(msg('预览暂不支持这个依赖','Unavailable preview dependency')+' · '+request);
   const base=path(file,request),dep=extensions.map(x=>base+x).find(x=>files.has(x));
   if(!dep)throw Error(msg('请一起导入本地文件','Include the local file')+' · '+request);
   if(/\.css$/i.test(dep))return {};
   if(/\.json$/i.test(dep))return JSON.parse(files.get(dep));
   return load(dep);
  },item,item.exports);
  return item.exports;
 }
 globalThis.React=React;
 const exports=load(entry),basename=entry.split('/').pop().replace(/\.[^.]*$/,'');
 const component=x=>typeof x==='function'||!!x?.$$typeof;
 const App=[exports?.default,exports?.[basename],exports,...Object.keys(exports||{}).filter(k=>/^[A-Z]/.test(k)).map(k=>exports[k])].find(component);
 if(!App){
  if(mount.childNodes.length)return;
  throw Error(msg('请导出 React 组件，或选择正确的入口文件。','Export a React component or select another entry file.'));
 }
 Client.createRoot(mount,{onUncaughtError:fail}).render(React.isValidElement(App)?App:React.createElement(App));
}
// Never run outside the sandbox. The parent only sends this block and a private one-use status channel.
if(window.parent!==window&&window.origin==='null')window.addEventListener('message',async function first(e){
 if(e.source!==parent||!e.ports[0]||e.data?.type!=='render-block')return;
 removeEventListener('message',first);
 const {entry,files:items,dark,lang}=e.data,port=e.ports[0],msg=(zh,en)=>lang==='zh'?zh:en;
 let failed=false;
 function fail(error){
  if(failed)return;failed=true;
  port.postMessage({error:String(error?.message||error||msg('预览失败','Preview failed')).slice(0,420)});
 }
 addEventListener('error',e=>fail(e.error||e.message));
 addEventListener('unhandledrejection',e=>fail(e.reason));
 document.addEventListener('click',e=>{if(e.target.closest?.('a[href]'))e.preventDefault()},true);
 document.addEventListener('submit',e=>e.preventDefault(),true);
 document.documentElement.dataset.theme=dark?'dark':'light';
 document.documentElement.lang=lang;
 try{
  const files=new Map(items.map(({name,text})=>[name,text]));
  for(const [file,text] of files)if(/\.css$/i.test(file))style(text);
  if(/\.html?$/i.test(entry))await htmlPage(entry,files,msg);
  else await reactPage(entry,files,msg,fail);
  if(!failed)port.postMessage({ready:true});
 }catch(e){fail(e)}
});
