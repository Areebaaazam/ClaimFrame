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
