import {build} from 'esbuild';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url));
const licenses=new Set();
async function bundle(entry,out,globalName){
 const result=await build({
  absWorkingDir:here,entryPoints:[entry],outfile:'../../dist/'+out,bundle:true,
  write:false,minify:true,legalComments:'inline',target:'es2021',globalName,format:'iife',metafile:true,
  define:{'process.env.NODE_ENV':'"production"'}
 });
 const target=resolve(here,'../../dist',out);
 if(entry==='runner.js'){
  // Avoid subresource requests from the opaque iframe. Only this exact runtime
  // may bootstrap the preview. Imported sources arrive over a MessageChannel.
  const js=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script').replace(/\r\n?/g,'\n');
  const hash=createHash('sha256').update(js).digest('base64');
  const page=readFileSync(resolve(here,'template.html'),'utf8');
  writeFileSync(target,page.replace('{{hash}}',hash).replace('{{bundle}}',()=>js));
 }else writeFileSync(target,result.outputFiles[0].contents);
 for(const file of Object.keys(result.metafile.inputs)){
  const p=file.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//)?.[1];
  if(p)licenses.add(p);
 }
}
await bundle('runner.js','ui-preview.html');
await bundle('zip.js','ui-zip.js','RiverZip');
const notices=['UI Blocks • Browser libraries'];
for(const p of [...licenses].sort()){
 const dir=resolve(here,p);
 const pkg=JSON.parse(readFileSync(resolve(dir,'package.json')));
 const license=readdirSync(dir).find(s=>/^licen[cs]e(\.(md|txt))?$/i.test(s));
 if(!license)throw Error('Missing license for '+pkg.name);
 notices.push(pkg.name+' '+pkg.version+'\n'+readFileSync(resolve(dir,license),'utf8').trim());
}
writeFileSync(resolve(here,'../../dist/ui-licenses.txt'),notices.join('\n\n').replace(/[ \t]+$/gm,'')+'\n');
