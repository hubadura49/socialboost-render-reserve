import http from 'node:http';
import {pathToFileURL} from 'node:url';
import {createClient,secretValid} from './protocol.mjs';
import {processReserveJob} from './reserve.mjs';
import {createWakeService} from './wake.mjs';
function reply(res,status,value){res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(value));}
export function createServer(service){
 const server=http.createServer({requestTimeout:10000,headersTimeout:5000,maxHeaderSize:8192},(req,res)=>{
  if(req.method==='GET'&&req.url==='/health'){reply(res,service.healthy()?200:503,{ok:service.healthy()});return;}
  if(req.method!=='POST'||req.url!=='/wake'){reply(res,404,{error:'Not found'});return;}
  // Wake has no body; never accept profile URLs or arbitrary inspection requests.
  if(req.headers['transfer-encoding']||req.headers['content-length']&&req.headers['content-length']!=='0'){
   req.resume();reply(res,400,{error:'Unexpected body'});return;
  }
  const r=service.accept(req.headers);reply(res,r.status,{state:r.state});
 });
 server.keepAliveTimeout=5000;
 return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const secret=process.env.BIO_RESERVE_SECRET;
 if(!secretValid(secret)){console.error('Set the dedicated BIO_RESERVE_SECRET in Render Environment');process.exit(1);}
 const port=Number(process.env.PORT||10000);
 if(!Number.isInteger(port)||port<1||port>65535){console.error('Invalid PORT');process.exit(1);}
 const client=createClient(secret,{reserve:true,timeoutMs:10000});
 const service=createWakeService({secret,client,processJob:processReserveJob});
 const server=createServer(service);
 server.listen(port,'0.0.0.0',()=>console.log('SocialBoost v4.19.1 reserve ready; waiting for signed real-job wake requests'));
 let closing=false;
 function stop(){
  if(closing)return;closing=true;service.stop();server.close();
  const timeout=setTimeout(()=>process.exit(0),40000);timeout.unref();
  service.settle().finally(()=>{clearTimeout(timeout);process.exit(0);});
 }
 process.on('SIGTERM',stop);process.on('SIGINT',stop);
}
