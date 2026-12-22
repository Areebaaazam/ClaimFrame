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
export async function boundedRegistryJson(res){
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
