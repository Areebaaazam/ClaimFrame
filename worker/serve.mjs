export default {async fetch(req){
  if(req.method==='POST'&&(req.headers.has('origin')&&req.headers.get('origin')!==new URL(req.url).origin || ['cross-site','same-site'].includes(req.headers.get('sec-fetch-site'))))return response({error:'Cross-origin API writes are not permitted.'},403);
  const path=new URL(req.url).pathname;
  if(path==='/api/source')return sourceApi(req);
  if(path.startsWith('/api/'))return api(req,path,rank);
  if(req.method!=='GET'&&req.method!=='HEAD')return new Response('Method not allowed',{status:405,headers:{allow:'GET, HEAD'}});
  if(!Object.hasOwn(assets,path))return new Response('Not found',{status:404});
  const [body,type]=assets[path];
  const headers={'content-type':type+'; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff',
     'referrer-policy':'no-referrer','cross-origin-resource-policy':'same-origin','x-frame-options':'DENY','permissions-policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=()','content-security-policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self' https://api.datacite.org https://api.crossref.org; base-uri 'none'; object-src 'none'; form-action 'none'; frame-ancestors 'none'"};
  return new Response(req.method==='HEAD'?null:body,{headers});
}};
