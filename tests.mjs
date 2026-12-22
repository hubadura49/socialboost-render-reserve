import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {once} from 'node:events';
import {createWakeService,verifyWakeTicket} from './wake.mjs';
import {createServer} from './server.mjs';
import {processReserveJob} from './reserve.mjs';
import {createClient,ORIGIN} from './protocol.mjs';
const key='c'.repeat(64),now=1760000000;
const ticket=(i=1,t=now,k=key)=>{
 const time=String(t),nonce=i.toString(16).padStart(32,'0'),sig=createHmac('sha256',k).update(['SB-RENDER-WAKE-1',time,nonce].join('\n')).digest('hex');
 return {'x-sb-wake-time':time,'x-sb-wake-nonce':nonce,'x-sb-wake-signature':sig};
};
const job={id:'biojob_'+'1'.repeat(32),member_key:'usr_'+'3'.repeat(32),lease_token:'lease_'+'2'.repeat(32),platform:'instagram',profile_url:'https://www.instagram.com/testworker',challenge:'SB-0123456789ABCDEF',lease_until:now+45,expires_at:now+480};
const valid={state:'verified',reason:'description_found',http_status:200,canonical:job.profile_url,subject:null};
test('wake signature is purpose-bound, tampering/expiry/future time/wrong key rejected',()=>{
 assert.ok(verifyWakeTicket(key,ticket(),now));
 assert.equal(verifyWakeTicket(key,ticket(1,now-181),now),null);
 assert.equal(verifyWakeTicket(key,ticket(1,now+11),now),null);
 assert.equal(verifyWakeTicket(key,ticket(1,now,'a'.repeat(64)),now),null);
 assert.equal(verifyWakeTicket(key,{...ticket(),'x-sb-wake-nonce':'0'.repeat(32)},now),null);
 assert.equal(verifyWakeTicket(key,{},now),null);
});
test('idle service does not poll; authenticated wake drains once; repeated nonce rejected',async()=>{
 let calls=0;const svc=createWakeService({secret:key,client:{},now:()=>now,processJob:async()=>{calls++;return {state:'idle'};},log:()=>{}});
 assert.equal(calls,0);assert.equal(svc.accept({}).status,401);assert.equal(calls,0);
 assert.equal(svc.accept(ticket()).status,202);await svc.settle();assert.equal(calls,1);
 assert.equal(svc.accept(ticket()).status,409);await svc.settle();assert.equal(calls,1);
 assert.equal(svc.accept(ticket(2)).status,202);await svc.settle();assert.equal(calls,2);
});
test('concurrent wake requests do not start parallel claims; bounded drain stops after six jobs',async()=>{
 let count=0,unblock;const waiting=new Promise(r=>unblock=r);
 const svc=createWakeService({secret:key,client:{},now:()=>now,processJob:async()=>{count++;if(count===1)await waiting;return {state:'verified',platform:'instagram'};},log:()=>{}});
 assert.equal(svc.accept(ticket()).state,'accepted');assert.equal(svc.accept(ticket(2)).state,'busy');assert.equal(svc.accept(ticket(3)).state,'busy');
 unblock();await svc.settle();assert.equal(count,6);
 svc.stop();assert.equal(svc.accept(ticket(4)).status,503);
});
test('HTTP service exposes only health and authenticated bodyless wake',async()=>{
 let count=0;const svc=createWakeService({secret:key,client:{},now:()=>now,processJob:async()=>{count++;return {state:'idle'};},log:()=>{}});
 const s=createServer(svc);s.listen(0,'127.0.0.1');await once(s,'listening');const base='http://127.0.0.1:'+s.address().port;
 try{
  assert.equal((await fetch(base+'/health')).status,200);
  assert.equal((await fetch(base+'/inspect')).status,404);
  assert.equal((await fetch(base+'/wake',{method:'POST'})).status,401);
  assert.equal((await fetch(base+'/wake?url=https://example.com',{method:'POST',headers:ticket()})).status,404);
  assert.equal((await fetch(base+'/wake',{method:'POST',headers:ticket(),body:'arbitrary profile'})).status,400);
  assert.equal(count,0);
  assert.equal((await fetch(base+'/wake',{method:'POST',headers:ticket()})).status,202);
  await svc.settle();assert.equal(count,1);
 }finally{s.closeAllConnections();await new Promise(r=>s.close(r));}
});
test('reserve signs dedicated paths, no public wake key in provider job results',async()=>{
 const paths=[];const client=createClient(key,{reserve:true,now:()=>now,transport:async (url,opts)=>{
  const u=new URL(url),p=u.pathname,h=opts.headers;paths.push(p);assert.equal(u.origin,ORIGIN);
  assert.equal(h['X-SB-Signature'],createHmac('sha256',key).update(['SB-BIO-1',p,String(now),h['X-SB-Nonce'],opts.body].join('\n')).digest('hex'));
  assert.ok(!opts.body.includes(key));return Response.json(p.endsWith('claim')?{job}:{result:'verified'});
 }});
 assert.equal((await processReserveJob(client,{inspect:async()=>valid})).state,'verified');
 assert.deepEqual(paths,['/api/verifier/reserve/claim','/api/verifier/reserve/result']);
 assert.equal(client.wakeTicket,undefined);
});
test('wrong profile, denied provider, expired lease and incomplete evidence fail closed',async()=>{
 let posts=[],reads=0;const client={now:()=>now,claim:async()=>({job}),result:async r=>{posts.push(r);return {result:r.state};}};
 const cooldowns=new Map();
 await processReserveJob(client,{inspect:async()=>{reads++;return {...valid,canonical:'https://www.instagram.com/other'};},cooldowns});
 assert.equal(posts.at(-1).state,'unavailable');
 await processReserveJob(client,{inspect:async()=>{reads++;return {state:'unavailable',reason:'http_error',http_status:429};},cooldowns});
 await processReserveJob(client,{inspect:async()=>{reads++;return valid;},cooldowns});
 assert.equal(reads,2);assert.equal(posts.at(-1).reason,'provider_cooldown');
 client.claim=async()=>({job:{...job,lease_until:now-1}});assert.equal((await processReserveJob(client)).state,'expired');
});
