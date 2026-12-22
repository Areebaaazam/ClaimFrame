import assert from 'node:assert/strict';
import app,{boundedRegistryJson} from './dist/server/index.js';
const base='https://claimframe.test';
const hit=(p,init)=>app.fetch(new Request(base+p,init));
const send=(path,body)=>hit(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
const w={claim:'Image models struggle with spatial relations and attribute binding.',aspects:['Spatial relations','Attribute binding'],sources:[
 {title:'Paper one',url:'https://arxiv.org/abs/2310.11513',excerpt:'Results showed failures in spatial relations and attribute binding. This work also lists runtime.',benchmark:'Shared Bench',reviews:['supports','supports']},
 {title:'Paper two',url:'https://example.org/paper',excerpt:'Spatial relations were wrong in more than half of the tests.',benchmark:'shared-bench',reviews:['supports','context']},
 {title:'Paper three',url:'https://example.org/third',excerpt:'Attribute binding accuracy was lower for small objects.',benchmark:'Holdout A',reviews:['pending','supports']},
 {title:'Paper four',url:'https://example.org/fourth',excerpt:'This reports faster training times on a separate graphics card.',reviews:['pending','contradicts']},
]};
assert.equal((await (await hit('/api/health')).json()).version,3);
assert.equal((await hit('/api/unknown')).status,404);
assert.equal((await hit('/api/analyze')).status,405);
assert.equal((await hit('/api/analyze',{method:'POST',body:'x'})).status,415);
assert.equal((await hit('/api/analyze',{method:'POST',headers:{'content-type':'application/json'},body:'{'})).status,400);
assert.equal((await send('/api/analyze',{claim:'x'.repeat(300001)})).status,413);
assert.equal((await send('/api/analyze',{...w,excluded:['nonexistent']})).status,400);
assert.equal((await send('/api/analyze',{...w,sources:[{...w.sources[0],url:'javascript:alert(1)'}]})).status,400);
assert.equal((await send('/api/analyze',{...w,sources:[w.sources[0],{...w.sources[0],url:'https://arxiv.org/pdf/2310.11513v1.pdf#page=2'}]})).status,400);
const ranked=await (await send('/api/analyze',w)).json();
assert.equal(ranked.report.groups.length,2);
assert.equal(ranked.report.dimensions[0].before.groups,1);
assert.equal(ranked.report.dimensions[0].before.papers,2);
for(const m of ranked.matches)for(const row of m.candidates)assert.equal(w.sources[row.source].excerpt.slice(row.start,row.end),row.excerpt);
assert.deepEqual(ranked.matches[0].candidates.map(x=>x.source).sort(),[0,1]);
assert.ok(ranked.matches[1].candidates.every(r=>r.source!==3));
const changed=await (await send('/api/stress',{...ranked.workspace,excluded:['sharedbench']})).json();
assert.equal(changed.report.remainingSources,2);
assert.equal(changed.report.unmapped,1);
assert.equal(changed.report.dimensions[0].label,'Support removed');
assert.equal(changed.report.dimensions[1].label,'Mixed evidence');
const restored=await (await send('/api/stress',{...changed.workspace,excluded:[]})).json();
assert.deepEqual(restored.report,ranked.report);
const page=await hit('/');
assert.match(await page.text(),/Bring your own evidence/);
assert.match(page.headers.get('content-security-policy'),/script-src 'self'/);
for(const url of ['/app.js','/workspace.js','/frame.js','/style.css','/claimframe.svg','/build-notes.txt'])assert.equal((await hit(url)).status,200);
assert.equal((await hit('/constructor')).status,404);
assert.equal((await hit('/',{method:'HEAD'})).body,null);
console.log('Passed: live handler routing, validation, bounds, duplicate DOI-style/arXiv routes, passage provenance, grouping, contradiction handling, exclude and restore, mixed evidence, and frontend assets.');
assert.equal((await hit('/api/source')).status,405);
assert.equal((await send('/api/source',{id:'https://example.org/private'})).status,400);
assert.equal((await send('/api/source',{id:'10.1234/x?not-a-doi'})).status,400);
assert.equal((await send('/api/analyze',{...w,sources:[w.sources[0],{...w.sources[0],url:'https://doi.org/10.48550/arxiv.2310.11513'}]})).status,400);

const withValidation=await (await hit('/')).text();
for(const marker of ['12-PAPER VALIDATION','12 → 10','2 → 1','id="validation"','See the 12 source papers'])assert.ok(withValidation.includes(marker));
const report=await hit('/validation-report.md');
assert.equal(report.status,200);
assert.equal((await report.text()).split('https://doi.org/10.48550/arXiv.').length-1,12);
console.log('Passed: public validation summary and its 12-source report.');

assert.equal((await hit('/api/analyze',{method:'POST',headers:{'content-type':'application/json','origin':'https://other.example'},body:JSON.stringify(w)})).status,403);
assert.equal((await hit('/api/stress',{method:'POST',headers:{'content-type':'application/json','sec-fetch-site':'cross-site'},body:JSON.stringify(w)})).status,403);
assert.equal((await hit('/api/analyze',{method:'POST',headers:{'content-type':'application/json','origin':base,'sec-fetch-site':'same-origin'},body:JSON.stringify(w)})).status,200);
assert.equal((await hit('/')).headers.get('x-frame-options'),'DENY');
assert.equal((await hit('/api/health')).headers.get('cross-origin-resource-policy'),'same-origin');
assert.match((await hit('/')).headers.get('content-security-policy'),/frame-ancestors 'none'/);
console.log('Passed: cross-origin writes denied, same-origin requests preserved, anti-framing and response isolation headers.');

await assert.rejects(()=>boundedRegistryJson(new Response('x'.repeat(2*1024*1024+1))),/too large/i);
await assert.rejects(()=>boundedRegistryJson(new Response('{}',{headers:{'content-length':'3000000'}})),/too large/i);
assert.deepEqual(await boundedRegistryJson(new Response('{"ok":true}')),{ok:true});
console.log('Passed: streamed registry response limits and valid JSON.');
