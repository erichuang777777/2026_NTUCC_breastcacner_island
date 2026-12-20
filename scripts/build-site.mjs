import {readFile,writeFile,mkdir,cp,readdir,stat,rm} from 'node:fs/promises';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
const source=path.resolve('webgl-prototype'),out=path.resolve('public');await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
const files=(await readdir(source)).filter(name=>/\.(html|css|js|json)$/.test(name));
for(const name of files)await cp(path.join(source,name),path.join(out,name));
await cp(path.join(source,'vendor'),path.join(out,'vendor'),{recursive:true});
const assets=JSON.parse(await readFile('deployment/assets.json','utf8'));
const headers=[];
for(const name of assets){
 if(name.includes('..')||path.isAbsolute(name))throw Error('Invalid asset path');
 const from=path.join(source,'assets',name),to=path.join(out,'assets',name);
 await mkdir(path.dirname(to),{recursive:true});
 // Only Netlify serves _headers. Local static servers need the original GLB bytes.
 if(process.env.NETLIFY==='true'&&name.endsWith('.glb')&&(!name.includes('/')||name.startsWith('characters/v09-chibi'))){
  await writeFile(to,gzipSync(await readFile(from)));
  headers.push(`/assets/${name}\n  Content-Encoding: gzip\n  Content-Type: model/gltf-binary`);
 }else await cp(from,to);
}
if(headers.length)await writeFile(path.join(out,'_headers'),headers.join('\n')+'\n');
for(const name of ['index.html','taiwan-study.html','mobile-controller.html','education-admin.html','resident-setup.html','event-join.html','character-study.html'])await stat(path.join(out,name));
await writeFile(path.join(out,'deployment.json'),JSON.stringify({builtAt:new Date().toISOString(),assets:assets.length,backend:'Netlify Functions + Postgres + Blobs'}));
console.log(`Built ${files.length} source files and ${assets.length} runtime assets in public/`);
