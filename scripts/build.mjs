import {mkdir,readFile,writeFile,rm} from 'node:fs/promises';
const files={'/index.html':['index.html','text/html'],'/style.css':['style.css','text/css'],'/frame.js':['frame.js','text/javascript'],'/app.js':['app.js','text/javascript'],'/workspace.js':['workspace.js','text/javascript'],'/claimframe.svg':['claimframe.svg','image/svg+xml'],'/build-notes.txt':['build-notes.txt','text/plain'],'/validation-report.md':['validation-report.md','text/markdown']};
const assets=Object.fromEntries(await Promise.all(Object.entries(files).map(async([key,[name,type]])=>[key,[await readFile('web/'+name,'utf8'),type]])));
assets['/']=assets['/index.html'];
const core=await readFile('worker/core.mjs','utf8'), ranker=await readFile('worker/ranker.mjs','utf8');
const lookup=await readFile('worker/lookup.mjs','utf8');
const result=core+'\n'+ranker+'\n'+lookup+'\nconst assets='+JSON.stringify(assets)+';\n'+await readFile('worker/serve.mjs','utf8');
await rm('dist',{recursive:true,force:true}); await mkdir('dist/server',{recursive:true});await mkdir('dist/.openai',{recursive:true});
await writeFile('dist/server/index.js',result);
try {
  await writeFile('dist/.openai/hosting.json',await readFile('.openai/hosting.json'));
} catch(e) { if(e.code!=='ENOENT')throw e; }
