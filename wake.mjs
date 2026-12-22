import {createHmac,timingSafeEqual} from 'node:crypto';
import {secretValid} from './protocol.mjs';
const MAX_AGE=180;
export function verifyWakeTicket(secret,headers,now=Math.floor(Date.now()/1000)){
 if(!secretValid(secret)||!headers)return null;
 const ts=headers['x-sb-wake-time'],nonce=headers['x-sb-wake-nonce'],sig=headers['x-sb-wake-signature'];
 if(typeof ts!=='string'||!/^\d{10}$/.test(ts)||Number(ts)>now+10||now-Number(ts)>MAX_AGE||typeof nonce!=='string'||!/^[a-f0-9]{32}$/.test(nonce)||typeof sig!=='string'||!/^[a-f0-9]{64}$/.test(sig))return null;
 const expected=createHmac('sha256',secret).update(['SB-RENDER-WAKE-1',ts,nonce].join('\n')).digest();
 if(!timingSafeEqual(expected,Buffer.from(sig,'hex')))return null;
 return {nonce,expires:Number(ts)+MAX_AGE+1};
}
export function createWakeService({secret,client,processJob,now=()=>Math.floor(Date.now()/1000),clock=Date.now,log=console.log}){
 if(!secretValid(secret))throw Error('BIO_RESERVE_SECRET must be configured');
 const seen=new Map(),cooldowns=new Map();let running=null,stopping=false;
 async function drain(){
  const start=clock();
  // Serial bounded work per genuine wake; no timer, self-ping or background poll.
  for(let i=0;i<6&&!stopping&&clock()-start<30000;i++){
   const r=await processJob(client,{cooldowns});
   if(r.state==='idle')break;
   log('RESERVE',r.platform,r.state,r.http_status??'-',r.reason??'-');
  }
 }
 function accept(headers){
  const t=now(),ticket=verifyWakeTicket(secret,headers,t);
  if(!ticket)return {status:401,state:'unauthorized'};
  for(const [nonce,expiry] of seen)if(expiry<=t)seen.delete(nonce);
  if(seen.has(ticket.nonce))return {status:409,state:'replayed'};
  if(stopping||seen.size>=256)return {status:503,state:'temporarily_unavailable'};
  seen.set(ticket.nonce,ticket.expires);
  if(running)return {status:202,state:'busy'};
  running=Promise.resolve().then(drain).catch(()=>log('RESERVE request failed (network or protocol)')).finally(()=>{running=null;});
  return {status:202,state:'accepted'};
 }
 return {accept,settle:()=>running??Promise.resolve(),stop:()=>{stopping=true;},healthy:()=>!stopping};
}
