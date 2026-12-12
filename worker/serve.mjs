export default {async fetch(req){
  const path=new URL(req.url).pathname;
  if(path==='/api/source')return sourceApi(req);
  if(path.startsWith('/api/'))return api(req,path,rank);
  if(req.method!=='GET'&&req.method!=='HEAD')return new Response('Method not allowed',{status:405,headers:{allow:'GET, HEAD'}});
  if(!Object.hasOwn(assets,path))return new Response('Not found',{status:404});
  const [body,type]=assets[path];
  const headers={'content-type':type+'; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',
     'referrer-policy':'no-referrer','content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://api.datacite.org https://api.crossref.org; base-uri 'none'; object-src 'none'; form-action 'self'"};
  return new Response(req.method==='HEAD'?null:body,{headers});
}};
