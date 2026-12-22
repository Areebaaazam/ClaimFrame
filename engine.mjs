const kinds=['pending','supports','contradicts','context'];
class InputError extends Error { constructor(message,status=400){super(message);this.status=status;} }
function string(v,label,max,min=0){
  if(typeof v!=='string'||v.trim().length<min||v.trim().length>max)throw new InputError(label+' must have '+min+'–'+max+' characters.');
  return v.trim();
}
function groupKey(label){return label.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');}
function citation(v,i){
  let u;try{u=new URL(string(v,'Source '+i+' link',500,9));}catch{throw new InputError('Source '+i+' needs a valid HTTPS link.');}
  if(u.protocol!=='https:'||u.username||u.password)throw new InputError('Source '+i+' needs a valid HTTPS link.');
  const domain=u.hostname.toLowerCase().replace(/^www\./,'');
  const path=u.pathname.replace(/\/$/,'');
  const arxiv=domain==='arxiv.org'&&path.match(/^\/(?:abs|pdf|html)\/(.+?)(?:v\d+)?(?:\.pdf)?$/i);
  const doi=domain==='doi.org'||domain==='dx.doi.org';
  const arxivDoi=doi&&path.match(/^\/10\.48550\/arxiv\.(.+?)(?:v\d+)?$/i);
  const key=arxiv?'arxiv:'+arxiv[1].toLowerCase():arxivDoi?'arxiv:'+arxivDoi[1].toLowerCase():doi?'doi:'+path.toLowerCase():domain+path+queryKey(u);
  return {url:u.href,key};
}
function queryKey(u){const p=new URLSearchParams(u.search);for(const k of [...p.keys()])if(/^utm_|^fbclid$|^gclid$/i.test(k))p.delete(k);p.sort();return p.size?'?'+p:'';}
export function normalize(input){
  if(!input||typeof input!=='object'||Array.isArray(input))throw new InputError('Send a workspace object.');
  const claim=string(input.claim,'Claim',350,8);
  if(!Array.isArray(input.aspects)||!input.aspects.length||input.aspects.length>5)throw new InputError('Enter between one and five aspects.');
  const aspects=input.aspects.map((v,i)=>string(v,'Aspect '+(i+1),100,3));
  if(new Set(aspects.map(groupKey)).size!==aspects.length||aspects.some(v=>!groupKey(v)))throw new InputError('Give each aspect a different name.');
  if(!Array.isArray(input.sources)||!input.sources.length||input.sources.length>12)throw new InputError('Add between one and twelve sources.');
  const seen=new Set(), groupNames=new Map();
  const sources=input.sources.map((s,i)=>{
    if(!s||typeof s!=='object')throw new InputError('Invalid source '+(i+1)+'.');
    const j=i+1,title=string(s.title,'Source '+j+' title',180,2),link=citation(s.url,j);
    if(seen.has(link.key))throw new InputError('Source '+j+' duplicates an earlier link. Keep one card per paper and combine its excerpts.');
    seen.add(link.key);
    const excerpt=string(s.excerpt,'Source '+j+' excerpt',5000,20);
    const location=string(s.location??'','Source '+j+' location',100);
    const benchmark=string(s.benchmark??'','Source '+j+' benchmark',70), group=groupKey(benchmark);
    if(group&&!groupNames.has(group))groupNames.set(group,benchmark);
    const reviews=s.reviews??[];
    if(!Array.isArray(reviews)||reviews.length>aspects.length||reviews.some(x=>!kinds.includes(x)))throw new InputError('Source '+j+' has an invalid review.');
    return {title,url:link.url,excerpt,location,benchmark:group?groupNames.get(group):'',group,reviews:aspects.map((_,k)=>reviews[k]??'pending')};
  });
  const excluded=input.excluded??[];
  if(!Array.isArray(excluded)||excluded.length>12||excluded.some(k=>typeof k!=='string'||!groupNames.has(k)))throw new InputError('An excluded benchmark is not in this workspace.');
  return {claim,aspects,sources,excluded:[...new Set(excluded)]};
}
export function stress(w){
  const excluded=new Set(w.excluded), retained=w.sources.filter(s=>!excluded.has(s.group)), groups=[];
  for(const s of w.sources)if(s.group&&!groups.some(g=>g.key===s.group))groups.push({key:s.group,label:s.benchmark,count:w.sources.filter(row=>row.group===s.group).length,excluded:excluded.has(s.group)});
  const count=(rows,i)=>{
    const support=rows.filter(s=>s.reviews[i]==='supports');
    return {papers:support.length,groups:new Set(support.map(s=>s.group).filter(Boolean)).size,ungrouped:support.filter(s=>!s.group).length,
      contradictions:rows.filter(s=>s.reviews[i]==='contradicts').length,pending:rows.filter(s=>s.reviews[i]==='pending').length};
  };
  const dimensions=w.aspects.map((name,i)=>{
    const before=count(w.sources,i),after=count(retained,i);
    const label=after.contradictions>0?(after.papers?'Mixed evidence':'Contradictory evidence'):after.papers?'Support remains':before.papers?'Support removed':after.pending?'Needs review':'No support marked';
    return {name,before,after,label};
  });
  return {groups,dimensions,sourceCount:w.sources.length,remainingSources:retained.length,unmapped:retained.filter(s=>!s.group).length,
    status:dimensions.some(d=>d.label==='Support removed')?'Support narrowed':dimensions.some(d=>d.after.contradictions)?'Contradictory evidence remains':dimensions.some(d=>d.after.papers)?'Support remains':'No reviewed support'};
}
const response=(data,status=200,extra={})=>Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','cross-origin-resource-policy':'same-origin','x-frame-options':'DENY','permissions-policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=()',...extra}});
async function boundedJson(request){
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')??''))throw new InputError('Send application/json.',415);
  const cap=300000;
  if(Number(request.headers.get('content-length'))>cap)throw new InputError('Workspace is too large.',413);
  if(!request.body)throw new InputError('A JSON workspace is required.');
  const reader=request.body.getReader(), decoder=new TextDecoder();
  let text='',bytes=0;
  try{
    while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;
      if(bytes>cap){reader.cancel().catch(()=>{});throw new InputError('Workspace is too large.',413);}
      text+=decoder.decode(value,{stream:true});
    }
    text+=decoder.decode();
    try{return JSON.parse(text);}catch{throw new InputError('The workspace is not valid JSON.');}
  }finally{reader.releaseLock();}
}
export async function api(request,path,ranker){
  if(path==='/api/health')return request.method==='GET'?response({status:'ok',version:3}):response({error:'Method not allowed.'},405,{allow:'GET'});
  if(!['/api/analyze','/api/stress'].includes(path))return response({error:'Unknown endpoint.'},404);
  if(request.method!=='POST')return response({error:'Method not allowed.'},405,{allow:'POST'});
  try{
    const workspace=normalize(await boundedJson(request));
    return response({workspace,report:stress(workspace),...(path==='/api/analyze'?{matches:ranker(workspace),model:'TF–IDF passage ranker v1'}:{})});
  }catch(e){return e instanceof InputError?response({error:e.message},e.status):response({error:'The analysis could not be completed.'},500);}
}

// Retrieval, not entailment. Outputs verbatim source spans and lexical match reasons.
const stop=new Set('a an the in on at to of as is are was were for by and or from with this that it its be being been have has had do does did they them their we our can could may might how what which between about into using these those'.split(' '));
const lexeme=v=>v.length>5&&v.endsWith('ies')?v.slice(0,-3)+'y':v.length>4&&v.endsWith('s')&&!v.endsWith('ss')?v.slice(0,-1):v;
function tokens(text){
  return (text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}’']*/gu)??[])
    .filter(x=>x.length>1&&!stop.has(x)).map(lexeme);
}
function grams(words){
  const f=new Map();
  for(const w of words)f.set(w,(f.get(w)??0)+1);
  for(let i=1;i<words.length;i++){const pair=words[i-1]+' '+words[i]; f.set(pair,(f.get(pair)??0)+1);}
  return f;
}
function passages(text){
  const units=typeof Intl.Segmenter==='function'
    ?[...new Intl.Segmenter('en',{granularity:'sentence'}).segment(text)].map(x=>[x.segment,x.index])
    :[...text.matchAll(/[^.!?]+[.!?]?/g)].map(x=>[x[0],x.index]);
  const out=[];
  for(const [sentence,index] of units){
    const part=sentence.trim();
    if(!part)continue;
    const start=index+sentence.indexOf(part);
    for(let n=0;n<part.length;n+=400){
      let end=Math.min(n+450,part.length);
      const p=part.slice(n,end);
      if(tokens(p).length)out.push({text:p,start:start+n,end:start+end,vector:grams(tokens(p))});
      if(end===part.length)break;
    }
  }
  return out;
}
export function rank(workspace){
  const docs=workspace.sources.flatMap((s,source)=>passages(s.excerpt).map(p=>({...p,source})));
  const df=new Map();
  for(const doc of docs)for(const term of doc.vector.keys())df.set(term,(df.get(term)??0)+1);
  const idf=term=>1+Math.log((1+docs.length)/(1+(df.get(term)??0)));
  const magnitude=vector=>Math.hypot(...vector.values());
  const weights=vector=>new Map([...vector].map(([term,n])=>[term,(1+Math.log(n))*idf(term)*(term.includes(' ')?1.25:1)]));
  for(const d of docs){d.vector=weights(d.vector);d.length=magnitude(d.vector);}
  return workspace.aspects.map((aspect,i)=>{
    const query=weights(grams(tokens(aspect))), claim=weights(grams(tokens(workspace.claim)));
    const qlen=magnitude(query),clen=magnitude(claim);
    const hits=[];
    for(const d of docs){
      if(!qlen||!d.length)continue;
      let dot=0,context=0;const terms=[];
      for(const [term,v] of query){const t=d.vector.get(term);if(t){dot+=t*v;if(!term.includes(' '))terms.push(term);}}
      if(!terms.length)continue;
      for(const [term,v] of claim)context+=v*(d.vector.get(term)??0);
      const score=.9*dot/(qlen*d.length)+.1*(clen?context/(clen*d.length):0);
      hits.push({source:d.source,start:d.start,end:d.end,excerpt:d.text,score:Math.round(score*1000)/1000,matchedTerms:terms});
    }
    const seen=new Set();
    return {aspect:i,candidates:hits.sort((a,b)=>b.score-a.score||a.source-b.source||a.start-b.start).filter(h=>{
      if(seen.has(h.source))return false;seen.add(h.source);return true;
    }).slice(0,5)};
  });
}

// Registry lookup, not arbitrary URL fetching. Only fixed registry origins are contacted.
function parseIdentifier(value){
  let raw=string(value,'DOI or arXiv ID',180,5);
  const arxiv=raw.match(/^(?:arxiv:\s*|https:\/\/(?:www\.)?arxiv\.org\/(?:abs|pdf|html)\/)?(\d{4}\.\d{4,5}|[a-z][a-z.-]+\/\d{7})(?:v\d+)?(?:\.pdf)?$/i);
  if(arxiv)return '10.48550/arxiv.'+arxiv[1].toLowerCase();
  raw=raw.replace(/^(?:doi:\s*|https:\/\/(?:dx\.)?doi\.org\/)/i,'');
  if(!/^10\.\d{4,9}\/[a-z0-9._;()/:+\-]+$/i.test(raw))throw new InputError('Enter a DOI or an arXiv ID, not a website URL.');
  return raw.toLowerCase();
}
function registryText(s){
  return String(s??'').replace(/<\!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]*>/g,' ')
     .replace(/&(?:amp|lt|gt|quot|apos|nbsp|#\d{1,7}|#x[0-9a-f]{1,6});/gi,x=>{
        const name=x.slice(1,-1).toLowerCase(), map={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
        if(Object.hasOwn(map,name))return map[name];
        const code=name.startsWith('#x')?parseInt(name.slice(2),16):Number(name.slice(1));
        return code<=0x10ffff?String.fromCodePoint(code):' ';
     }).replace(/\s+/g,' ').trim();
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
async function registryRecord(doi,requester=fetch){
  const arxiv=/^10\.48550\/arxiv\.(\d{4}\.\d{4,5})$/.exec(doi);
  const encoded=arxiv?'10.48550/arXiv.'+arxiv[1]:encodeURIComponent(doi);
  const records=doi.startsWith('10.48550/')?['DataCite']:['Crossref','DataCite'];
  let unavailable=false;
  for(const provider of records){
    const url=(provider==='Crossref'?'https://api.crossref.org/works/':'https://api.datacite.org/dois/')+encoded;
    try{
      const r=await requester(url,{headers:{accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(11000)});
      if(r.status===404)continue;
      if(!r.ok){unavailable=true;continue;}
      const data=await boundedRegistryJson(r), m=provider==='Crossref'?data.message:data.data?.attributes;
      const title=registryText(provider==='Crossref'?m?.title?.[0]:m?.titles?.[0]?.title).slice(0,180);
      if(!title){unavailable=true;continue;}
      let excerpt=registryText(provider==='Crossref'?m.abstract:m.descriptions?.find(d=>d.descriptionType==='Abstract')?.description);
      const truncated=excerpt.length>5000;
      if(truncated)excerpt=excerpt.slice(0,4999).trimEnd()+'…';
      return {title,url:'https://doi.org/'+doi,excerpt,location:excerpt?'Registry abstract':'',benchmark:'',provider,truncated};
    }catch{unavailable=true;}
  }
  throw new InputError(unavailable?'The metadata registry did not respond. Try again or paste the excerpt manually.':'That identifier was not found. Check the spelling or paste the citation manually.',unavailable?502:404);
}
async function sourceApi(request,requester=fetch){
  if(request.method!=='POST')return response({error:'Method not allowed.'},405,{allow:'POST'});
  try{
    const body=await boundedJson(request),doi=parseIdentifier(body?.id);
    return response({paper:await registryRecord(doi,requester)});
  }catch(e){return e instanceof InputError?response({error:e.message},e.status):response({error:'Paper lookup failed.'},500);}
}

export default {fetch(request){const path=new URL(request.url).pathname;return path==='/api/source'?sourceApi(request):api(request,path,rank);}};
