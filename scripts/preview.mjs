import http from 'node:http';
import { Readable } from 'node:stream';
import server from '../dist/server/index.js';
const arg=key=>{const i=process.argv.indexOf('--'+key);return i<0?undefined:process.argv[i+1];};
const port=Number(arg('port')||process.env.PORT||4173);
const local=http.createServer(async (req,res)=>{
 try{
  const method=req.method;
  const body=['GET','HEAD'].includes(method)?undefined:Readable.toWeb(req);
  const request=new Request(new URL(req.url,'http://127.0.0.1:'+port),{method,headers:req.headers,body,duplex:body?'half':undefined});
  const response=await server.fetch(request);
  res.writeHead(response.status,Object.fromEntries(response.headers));
  if(response.body)Readable.fromWeb(response.body).pipe(res);else res.end();
 }catch{res.writeHead(500).end('Local preview failed');}
});
local.listen(port,arg('host')||process.env.HOST||'127.0.0.1');
