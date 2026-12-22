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
