import http from 'node:http';
import { Readable } from 'node:stream';
import server from '../dist/server/index.js';
const arg=key=>{const i=process.argv.indexOf('--'+key);return i<0?undefined:process.argv[i+1];};
const port=Number(arg('port')||process.env.PORT||4173);
const host=arg('host')||process.env.HOST||'127.0.0.1';
if(host!=='127.0.0.1')throw new Error('Local preview must bind 127.0.0.1; use the static Pages edition for public sharing.');
if(!Number.isSafeInteger(port)||port<0||port>65535)throw new Error('Invalid local preview port.');
const fail=(res,status,message)=>res.writeHead(status,{'content-type':'text/plain; charset=utf-8','x-content-type-options':'nosniff','cache-control':'no-store','connection':'close'}).end(message);
const local=http.createServer({requestTimeout:30000,headersTimeout:10000,maxHeaderSize:8192},async (req,res)=>{
 try{
  const hosts=req.rawHeaders.filter((v,i)=>i%2===0&&v.toLowerCase()==='host');
  const actual=local.address().port;
  if(hosts.length!==1||!['127.0.0.1:'+actual,'localhost:'+actual].includes(req.headers.host))return fail(res,403,'Use the localhost address shown by the launcher.');
  if(!req.url.startsWith('/')||req.url.startsWith('//')||req.url.includes('\\'))return fail(res,400,'Invalid request target.');
  const method=req.method;
  const body=['GET','HEAD'].includes(method)?undefined:Readable.toWeb(req);
  const request=new Request(new URL(req.url,'http://'+req.headers.host),{method,headers:req.headers,body,duplex:body?'half':undefined});
  const response=await server.fetch(request);
  res.writeHead(response.status,Object.fromEntries(response.headers));
  if(response.body)Readable.fromWeb(response.body).pipe(res);else res.end();
 }catch{if(!res.headersSent)fail(res,500,'Local preview failed');else res.destroy();}
});
local.listen(port,host,()=>console.log('ClaimFrame: http://127.0.0.1:'+local.address().port+'/'));
