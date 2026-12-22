(()=>{
'use strict';
const by=id=>document.getElementById(id);
const make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;};
const button=(text,cls='quiet')=>{const b=make('button',cls,text);b.type='button';return b;};
const sample={claim:'Text-to-image models still struggle with compositional prompts.',aspects:['Spatial relations','Attribute binding','Higher-order reasoning'],sources:[
 {title:'GenEval',url:'https://arxiv.org/abs/2310.11513',benchmark:'GenEval',location:'Abstract',excerpt:'they are still lacking in complex capabilities such as spatial relations and attribute binding.',reviews:['supports','supports','pending']},
 {title:'T2I-CompBench++',url:'https://arxiv.org/abs/2307.06350v3',benchmark:'T2I-CompBench++',location:'Abstract',excerpt:'they often struggle to effectively compose complex scenes with multiple objects, displaying various attributes and relationships.',reviews:['context','context','pending']},
 {title:'GenAI-Bench',url:'https://arxiv.org/abs/2406.13743',benchmark:'GenAI-Bench',location:'Abstract',excerpt:'they struggle with compositional text prompts involving attributes, relationships, and higher-order reasoning such as logic and comparison.',reviews:['context','context','supports']}]};
const story=[
 ['01 / MAP A DEPENDENCY','Four papers. Two benchmarks.','Citations count papers. ClaimFrame groups them by the benchmark each card declares.','04','PAPERS','02','BENCHMARKS'],
 ['02 / INSPECT THE SOURCE','One phrase can change the claim.','Read what the paper tested. An image can match the requested colour while getting the spatial relationship wrong.','01','CLAIM','03','ASPECTS'],
 ['03 / EXCLUDE AND COMPARE','The paper count drops. So does the coverage.','Remove VisionBench A in the demo. The holdout still supports object attributes, but the spatial result loses all support.','04','BEFORE','01','AFTER']];
const chips=[...document.querySelectorAll('[data-slide]')];
function showSlide(i){
 const [tag,title,copy,a,al,b,bl]=story[i], card=make('div','story-card'), lead=make('div'), data=make('div','story-data');
 lead.append(make('p','micro',tag),make('h3','',title),make('p','',copy));data.setAttribute('aria-hidden','true');
 for(const [value,label] of [[a,al],[b,bl]]){const t=make('span','',value);t.append(make('small','',label));data.append(t);}
 card.append(lead,data);by('story-stage').replaceChildren(card);chips.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
}
chips.forEach((b,i)=>{b.onclick=()=>showSlide(i);b.onkeydown=e=>{const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!d)return;e.preventDefault();const n=(i+d+chips.length)%chips.length;showSlide(n);chips[n].focus();};});
const KEY='claimframe.workspace.v1', fields=by('paper-fields'), switches=[...document.querySelectorAll('[data-stage]')];
let workspace=null, matchResult=null, stage=0, locks=false, sampleLoaded=false, edition=0;
const msg=text=>{by('studio-msg').textContent=text;};
const sourceKeys=['title','url','benchmark','location','excerpt'];
function takeInput(){
 return {claim:by('research-claim').value.trim(),aspects:by('research-aspects').value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean),
  sources:[...fields.children].map(card=>Object.fromEntries(sourceKeys.map(key=>[key,card.querySelector('[data-field="'+key+'"]').value.trim()])))};
}
function sameInputs(a,b){return !!a&&!!b&&a.claim===b.claim&&JSON.stringify(a.aspects)===JSON.stringify(b.aspects)&&a.sources.length===b.sources.length&&a.sources.every((s,i)=>sourceKeys.every(k=>s[k]===(b.sources[i][k]??'')));}
function draft(){
 const raw=takeInput();if(sameInputs(raw,workspace))return workspace;
 // Unchanged excerpts retain explicitly made decisions. A new claim, excerpt, or
 // aspect is unreviewed; edited benchmark mappings reset the exclusion filter.
 if(raw.claim===workspace?.claim){
   for(const s of raw.sources){
     const prev=workspace.sources.find(p=>p.url===s.url&&p.excerpt===s.excerpt);
     if(prev?.reviews)s.reviews=raw.aspects.map(a=>prev.reviews[workspace.aspects.indexOf(a)]??'pending');
   }
 }
 return raw;
}
function importShape(raw){
 const w=raw?.workspace;
 if(raw?.format!==1||!w||typeof w.claim!=='string'||w.claim.length>350||
    !Array.isArray(w.aspects)||w.aspects.length>5||w.aspects.some(v=>typeof v!=='string'||v.length>100)||
    !Array.isArray(w.sources)||w.sources.length>12||w.sources.some(s=>!s||sourceKeys.some(k=>typeof s[k]!=='string'||s[k].length>5000))){
   throw Error('Use a valid ClaimFrame workspace JSON export.');
 }
 return w;
}
function save(){try{localStorage.setItem(KEY,JSON.stringify({format:1,workspace:draft(),sampleLoaded}));}catch{}}
function setStage(n,focus=true){
 stage=n;switches.forEach((b,i)=>{
   b.disabled=locks&&i!==stage||i>0&&!matchResult;
   if(i===n)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
   by('workspace-stage-'+i).hidden=i!==n;
 });
 if(focus)switches[n].focus();
}
function renumber(){
 const all=[...fields.querySelectorAll('legend')];all.forEach((e,i)=>{e.textContent='Paper '+(i+1);e.parentElement.querySelector('button').disabled=all.length===1;});
 by('add-paper').disabled=all.length>=12;
}
function paper(source={}){
 const card=make('fieldset','paper-card'),grid=make('div','paper-grid'), tools=make('div','paper-tools');card.append(make('legend'),grid,tools);
 const list=[['title','Paper title',180,'','text'],['url','Original paper link',500,'https://…','url'],['benchmark','Benchmark name (optional)',70,'Use the same name for shared benchmarks','text'],['location','Page or section (optional)',100,'e.g. Results, p. 7','text'],['excerpt','Evidence excerpt',5000,'Paste a passage from the paper','textarea']];
 for(const [key,label,max,placeholder,type] of list){
   const field=make('label',type==='textarea'?'passage':'',label), input=make(type==='textarea'?'textarea':'input');
   input.dataset.field=key;input.value=typeof source[key]==='string'?source[key]:'';input.maxLength=max;input.placeholder=placeholder;
   if(type!=='textarea')input.type=type;
   if(['title','url','excerpt'].includes(key))input.required=true;
   field.append(input);grid.append(field);
 }
 const remove=button('Remove paper');remove.onclick=()=>{card.remove();changed();renumber();by('add-paper').focus();};tools.append(remove);
 const upload=make('label','outline import-button','Load excerpt from .txt'), file=make('input');file.type='file';file.accept='.txt,text/plain';upload.append(file);tools.append(upload);
 file.onchange=async()=>{const f=file.files?.[0];if(!f)return;
  try{if(f.size>24000)throw Error('Choose a .txt file with up to 5,000 characters.');const text=await f.text();if(text.length>5000)throw Error('Choose a .txt file with up to 5,000 characters.');card.querySelector('[data-field="excerpt"]').value=text;changed();}
  catch(e){msg(e.message);}finally{file.value='';}
 };
 fields.append(card);return card;
}
function changed(){edition++;matchResult=null;sampleLoaded=false;setStage(0,false);msg('');save();}
function load(raw,isSample=false){
 edition++;matchResult=null;workspace=raw;sampleLoaded=isSample;
 by('research-claim').value=raw.claim??'';by('research-aspects').value=(raw.aspects??[]).join('\n');
 fields.replaceChildren();(raw.sources?.length?raw.sources:[{}]).forEach(paper);renumber();setStage(0,false);save();
}
async function call(name,value){
 const engine=(await import('./engine.mjs?v=security2')).default;
 const res=await engine.fetch(new Request(new URL('/api/'+name,location.origin),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(value),signal:AbortSignal.timeout(name==='source'?27000:15000)}));
 const body=await res.json();
 if(!res.ok)throw Error(body.error||'The service could not complete this request.');
 return body;
}
async function boundedRegistryJson(res){
  const cap=2*1024*1024;
  if(Number(res.headers.get('content-length'))>cap||!res.body)throw new Error('Registry response too large or missing.');
  const reader=res.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
  let raw='',bytes=0;
  try{
    while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;
      if(bytes>cap){reader.cancel().catch(()=>{});throw new Error('Registry response too large.');}
      raw+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(raw+decoder.decode());
  }finally{reader.releaseLock();}
}
async function lookupRegistry(id){
  // Public registries allow browser CORS. No claim text or excerpts are sent to them.
  const arxiv=id.trim().match(/^(?:arxiv:\s*|https:\/\/(?:www\.)?arxiv\.org\/(?:abs|pdf|html)\/)?(\d{4}\.\d{4,5})(?:v\d+)?(?:\.pdf)?$/i);
  const doi=(arxiv?'10.48550/arXiv.'+arxiv[1]:id.trim().replace(/^(?:doi:\s*|https:\/\/(?:dx\.)?doi\.org\/)/i,''));
  if(!/^10\.\d{4,9}\/[a-z0-9._;()/:+\-]+$/i.test(doi))return call('source',{id}).then(x=>x.paper);
  const dataCite=/^10\.48550\//i.test(doi);
  const endpoint=dataCite?'https://api.datacite.org/dois/'+(arxiv?doi:encodeURIComponent(doi)):'https://api.crossref.org/works/'+encodeURIComponent(doi);
  const plain=value=>{
    // Read registry JATS as text; no markup is inserted into the page.
    return new DOMParser().parseFromString(String(value??'').replace(/<[^>]*>/g,' '),'text/html').body.textContent.replace(/\s+/g,' ').trim();
  };
  try{
    const res=await fetch(endpoint,{credentials:'omit',redirect:'error',headers:{accept:'application/json'},signal:AbortSignal.timeout(10000)});
    if(!res.ok)throw Error('Registry returned '+res.status);
    const raw=await boundedRegistryJson(res), m=dataCite?raw.data?.attributes:raw.message;
    const title=plain(dataCite?m?.titles?.[0]?.title:m?.title?.[0]).slice(0,180);
    if(!title)throw Error('Paper title missing');
    const abstract=plain(dataCite?m?.descriptions?.find(x=>x.descriptionType==='Abstract')?.description:m?.abstract);
    const truncated=abstract.length>5000;
    return {title,url:'https://doi.org/'+doi.toLowerCase(),excerpt:truncated?abstract.slice(0,4999).trimEnd()+'…':abstract,location:abstract?'Registry abstract':'',benchmark:'',provider:dataCite?'DataCite':'Crossref',truncated};
  }catch{return call('source',{id}).then(x=>x.paper);}
}
function safeLink(url,label='Open original paper'){
 let link;try{link=new URL(url);if(link.protocol!=='https:'||link.username||link.password)throw Error();}catch{return make('span','source-link',label+' (invalid link)');}
 const a=make('a','source-link',label);a.href=link.href;a.target='_blank';a.rel='noopener noreferrer';return a;
}
function review(data){
 const rank=by('ranked-passages'),src=by('review-sources');
 rank.replaceChildren(make('p','hint','Retrieval: '+data.model+'. Similarity is not confidence or support.'));
 data.matches.forEach(({aspect,candidates},i)=>{
   const box=make('details','rank-box');box.open=i===0;
   box.append(make('summary','',workspace.aspects[aspect]+' · '+candidates.length+(candidates.length===1?' candidate':' candidates')));
   if(!candidates.length)box.append(make('p','','No word match found. Read the sources below and review manually.'));
   for(const hit of candidates){
     const row=make('div','rank-entry');
     row.append(safeLink(workspace.sources[hit.source].url,workspace.sources[hit.source].title),make('p','hint','Matched terms: '+hit.matchedTerms.join(', ')),make('blockquote','',hit.excerpt));box.append(row);
   }rank.append(box);
 });
 src.replaceChildren();workspace.sources.forEach((s,i)=>{
   const box=make('details','review-card');box.open=i===0;
   box.append(make('summary','',s.title),make('p','hint',[s.benchmark||'No benchmark assigned',s.location].filter(Boolean).join(' · ')),make('blockquote','',s.excerpt),safeLink(s.url));
   const grid=make('div','review-grid');
   workspace.aspects.forEach((label,j)=>{
     const field=make('label','review-field',label), select=make('select');
     for(const [value,text] of [['pending','Not reviewed'],['supports','Supports'],['contradicts','Contradicts'],['context','Context only']]){
       const opt=make('option','',text);opt.value=value;select.append(opt);
     }
     select.value=s.reviews[j];
     select.onchange=()=>{workspace.sources[i].reviews[j]=select.value;save();msg('Review saved in this browser.');};
     field.append(select);grid.append(field);
   });box.append(grid);src.append(box);
 });
}
async function analyze(value){
 if(locks)return;
 const start=edition, submit=by('workspace-form').querySelector('[type=submit]');locks=true;setStage(0,false);submit.disabled=true;msg('Ranking passages…');
 try{
   const data=await call('analyze',value);if(start!==edition)return;
   workspace=data.workspace;
   // Reflect the normalized link and labels in the saved form before attaching reviews.
   load(workspace,sampleLoaded);
   matchResult=data;
   review(data);
   msg(sampleLoaded?(workspace.sources.some(s=>s.location.startsWith('DataCite'))?'Live example loaded with starter annotations. Review them before comparing.':'Saved real-paper example loaded. The registry is unavailable. Review the starter annotations before comparing.'):'Passages are ready to review. Unreviewed matches don’t count as evidence.');
   setStage(1);
 }catch(e){msg(e.name==='TimeoutError'?'The analysis timed out. Try again.':e.message);}
 finally{locks=false;submit.disabled=false;setStage(stage,false);}
}
function countLabel(v){return v.groups+' labelled '+(v.groups===1?'group':'groups')+' · '+v.papers+' supporting '+(v.papers===1?'paper':'papers')+(v.ungrouped?' · '+v.ungrouped+' unlabelled':'');}
function renderStress(data){
 const r=data.report, root=by('own-groups');root.replaceChildren();
 by('own-claim').replaceChildren(make('h3','',workspace.claim));by('own-status').textContent=r.status;
 by('own-restore').disabled=!workspace.excluded.length;
 by('own-model').parentElement.querySelector('figcaption').textContent=r.groups.length>5?'First 5 benchmark groups':'Reviewed evidence stack';
 window.dispatchEvent(new CustomEvent('claimframe:state',{detail:{target:'own-model',excluded:r.groups.map(g=>g.excluded)}}));
 if(!r.groups.length)root.append(make('p','hint','No benchmark labels. Return to the source fields to add them.'));
 for(const g of r.groups){
   const b=button('','group'), label=make('span');label.append(make('strong','',g.label),make('small','',g.count+' '+(g.count===1?'paper':'papers')));b.append(label,make('b','',g.excluded?'Restore':'Exclude'));b.setAttribute('aria-pressed',String(g.excluded));b.dataset.key=g.key;
   b.onclick=()=>runStress(g.excluded?workspace.excluded.filter(k=>k!==g.key):[...workspace.excluded,g.key],g.key);root.append(b);
 }
 const metrics=by('own-metrics');metrics.replaceChildren();
 for(const [value,text] of [[r.remainingSources+' / '+r.sourceCount,'papers retained'],[String(r.unmapped),'retained without benchmark labels']]){
   const box=make('div','metric');box.append(make('strong','',value),make('span','',text));metrics.append(box);
 }
 const ds=by('own-dimensions');ds.replaceChildren();
 for(const row of r.dimensions){
   const d=make('div','dimension result-row'), summary=make('span');
   summary.append(make('strong','',row.name),make('small','','Before: '+countLabel(row.before)),make('small','','After: '+countLabel(row.after)));
   if(row.after.contradictions||row.after.pending)summary.append(make('small','',row.after.contradictions+' opposing · '+row.after.pending+' unreviewed after exclusion'));
   const tone=row.label==='Support remains'?'kept':row.label==='Support removed'||row.after.contradictions?'lost':'missing';
   d.append(summary,make('strong',tone,row.label));ds.append(d);
 }
 by('own-report').onclick=()=>download('claimframe-report.txt','text/plain',[
   'ClaimFrame · Evidence stress test',workspace.claim,'','Outcome: '+r.status,
   'Excluded benchmarks: '+(r.groups.filter(g=>g.excluded).map(g=>g.label).join(', ')||'None'),
   'Benchmark group labels are reviewer-provided, not proof of statistical independence.','',
   ...r.dimensions.flatMap(d=>[d.name+' — '+d.label,'  Before: '+countLabel(d.before),'  After: '+countLabel(d.after),'  Opposing after: '+d.after.contradictions+'; unreviewed after: '+d.after.pending]),'',
   ...workspace.sources.flatMap(s=>[s.title+' | '+s.url,s.benchmark||'No benchmark assignment',s.location||'No location supplied',s.excerpt,...workspace.aspects.map((a,i)=>a+': '+s.reviews[i]),''])
 ].join('\n'));
}
async function runStress(excluded,refocus){
 if(locks||!workspace)return;const start=edition;locks=true;setStage(stage,false);
 try{
   const data=await call('stress',{...workspace,excluded});if(start!==edition)return;
   workspace=data.workspace;save();const move=stage!==2;
   renderStress(data);msg('Comparison refreshed from your review decisions.');
   locks=false;setStage(2,move);
   if(refocus==='restore')by('own-groups').querySelector('button')?.focus();else if(refocus)[...by('own-groups').children].find(b=>b.dataset.key===refocus)?.focus();
 }catch(e){msg(e.message);}finally{locks=false;setStage(stage,false);}
}
function download(name,type,data){
 const url=URL.createObjectURL(new Blob([data],{type})),a=make('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
}
by('workspace-form').addEventListener('input',e=>{if(e.target.type!=='file')changed();});
by('workspace-form').addEventListener('submit',e=>{e.preventDefault();analyze(draft());});
by('add-paper').onclick=()=>{if(fields.children.length<12){const el=paper();renumber();changed();el.querySelector('input').focus();}};
by('load-real').onclick=async()=>{
 const b=by('load-real');
 if(locks||b.disabled)return;
 const d=takeInput();
 if(!sampleLoaded&&(d.claim||d.sources.some(s=>s.title||s.excerpt))&&!window.confirm('Replace this draft with the real-paper example? Export it first if you want to keep it.'))return;
 const start=edition;b.disabled=true;msg('Fetching three paper records from DataCite…');
 try{
   const built=structuredClone(sample);
   const records=await Promise.all(built.sources.map(s=>lookupRegistry(s.url)));
   if(start!==edition)return;
   built.sources=built.sources.map((s,i)=>{
     const hit=records[i], needle=s.excerpt.toLowerCase(), full=hit.excerpt.toLowerCase();
     // Attach starter annotations only to the hand-checked portion of a live abstract.
     // If the deposited text changes, surface the full registered abstract for manual review.
     const where=full.indexOf(needle);
     const checked=where>=0;
     return {...s,title:hit.title, url:hit.url,
       excerpt:checked?hit.excerpt.slice(where,where+needle.length):hit.excerpt||s.excerpt,
       location:checked?'DataCite abstract · selected passage':hit.excerpt?'DataCite abstract · review needed':'Saved abstract passage · registry has no abstract',
       reviews:checked?s.reviews:s.reviews.map(()=> 'pending')};
   });
   load(built,true);analyze(workspace);
 }catch(e){
   if(start!==edition)return;
   load(structuredClone(sample),true);analyze(workspace);
 }finally{b.disabled=false;}
};
by('lookup-paper').onclick=async()=>{
 const b=by('lookup-paper'), field=by('paper-id'), note=by('lookup-result');
 if(locks||b.disabled)return;
 if(!field.value.trim()){note.textContent='Enter a DOI or arXiv ID.';field.focus();return;}
 if(fields.children.length>=12){note.textContent='Remove a card before importing another paper.';return;}
 const start=edition;b.disabled=true;note.textContent='Looking up paper…';
 try{
   const result=await lookupRegistry(field.value.trim());if(start!==edition)return;
   if(takeInput().sources.some(s=>s.url.toLowerCase()===result.url.toLowerCase())){note.textContent='This paper is already in your workspace.';return;}
   const blank=fields.children.length===1&&!Object.values(takeInput().sources[0]).some(Boolean);
   if(blank)fields.replaceChildren();
   const card=paper(result);renumber();changed();
   note.textContent=result.excerpt?'Imported from '+result.provider+(result.truncated?' (abstract shortened).':' (abstract).')+' Add the benchmark label from the paper.':'Imported the title and link from '+result.provider+'. No abstract was deposited; paste an excerpt.';
   field.value='';card.querySelector('[data-field="benchmark"]').focus();
 }catch(e){note.textContent=e.message;}finally{b.disabled=false;}
};
by('paper-id').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();by('lookup-paper').click();}});
by('begin-stress').onclick=()=>runStress(workspace?.excluded??[]);
by('own-restore').onclick=()=>runStress([],'restore');
by('save-workspace').onclick=()=>{download('claimframe-workspace.json','application/json',JSON.stringify({format:1,workspace:draft()},null,2));msg('Workspace export prepared. It includes your excerpts and decisions.');};
by('workspace-import').onchange=async e=>{
 const f=e.target.files?.[0];if(!f)return;
 try{
   if(locks)throw Error('Finish the current analysis before importing.');
   if(f.size>300000)throw Error('The workspace file is too large.');
   const w=importShape(JSON.parse(await f.text()));
   const existing=takeInput();if((existing.claim||existing.sources.some(s=>s.title||s.excerpt))&&!window.confirm('Replace this browser’s current draft with the imported workspace?'))return;
   load(w);msg('Workspace imported. Select “Find relevant passages” to resume.');
 }catch(err){msg(err instanceof SyntaxError?'This file is not valid JSON.':err.message);}finally{e.target.value='';}
};
switches.forEach((b,i)=>b.onclick=()=>i===2?runStress(workspace?.excluded??[]):setStage(i));
try{
 const stored=JSON.parse(localStorage.getItem(KEY)??'null');
 const w=stored?.workspace;
 if(stored?.format===1&&w&&typeof w.claim==='string'&&Array.isArray(w.aspects)&&Array.isArray(w.sources))load(w,stored.sampleLoaded===true);
 else load({claim:'',aspects:[],sources:[]});
}catch{load({claim:'',aspects:[],sources:[]});}
})();
