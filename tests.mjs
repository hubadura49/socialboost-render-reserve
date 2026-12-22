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

// v4.19.1: diagnostics alone never grant ownership or expand network access.
import {directInspect} from './direct.mjs';
import {summarizeXPublicHtml} from './evidence.mjs';
const xProfile='https://x.com/testworker',xCode='SB-0123456789ABCDEF';
const wrap=(head='',body='')=>'<!doctype html><html><head>'+head+'</head><body>'+body+'</body></html>';
const canon='<link rel="canonical" href="'+xProfile+'">';
const meta=(name,value)=>'<meta name="'+name+'" content="'+value+'">';
const og=(property,value)=>'<meta property="'+property+'" content="'+value+'">';
const ld=obj=>'<script type="application/ld+json">'+JSON.stringify(obj)+'</script>';
const schema=(url=xProfile,description=xCode)=>({'@type':'ProfilePage',mainEntity:{'@type':'Person',url,description}});
async function directFixture(p,profile,body,{status=200,headers={'content-type':'text/html'}}={}){
 let reads=0;const logs=[],oldFetch=globalThis.fetch,oldLog=console.log;
 try{
  globalThis.fetch=async()=>{reads++;return new Response(body,{status,headers});};
  console.log=(...args)=>logs.push(args.join(' '));
  const result=await directInspect(p,profile,xCode);
  return {result,logs,reads};
 }finally{globalThis.fetch=oldFetch;console.log=oldLog;}
}
test('X bootstrap page without BIO gives useful indicators and no raw user data',()=>{
 const html=wrap(canon,'<script>window.__INITIAL_STATE__={"entities":{"users":{}}};</script>');
 const d=summarizeXPublicHtml(xProfile,html,xCode);
 assert.equal(d.raw_code_present,false);assert.equal(d.head_parsed,true);assert.equal(d.canonical_matches,1);
 assert.equal(d.hints.initial_state_marker,true);assert.equal(d.structured.profile_pages,0);
 assert.ok(!JSON.stringify(d).includes(xProfile));assert.ok(!JSON.stringify(d).includes(xCode));
});
test('X diagnostics detect real meta descriptions and code but meta alone is not proof',async()=>{
 const html=wrap(canon+og('og:url',xProfile)+meta('description','private display name '+xCode)+og('og:description',xCode)+meta('twitter:description',xCode));
 const {result,logs,reads}=await directFixture('x',xProfile,html);
 assert.equal(result.state,'unavailable');assert.equal(result.reason,'no_supported_description');assert.equal(reads,1);assert.equal(logs.length,1);
 const d=JSON.parse(logs[0].replace('X BIO diagnostic v4.19.1 ',''));
 assert.equal(d.raw_code_present,true);assert.equal(d.meta_description_has_code,true);assert.equal(d.og_description_has_code,true);assert.equal(d.twitter_description_has_code,true);
 assert.equal(d.canonical_matches,1);assert.equal(d.og_url_matches,1);assert.equal(d.html_bytes,Buffer.byteLength(html));
 for(const privateValue of [xCode,xProfile,'private display name','testworker'])assert.ok(!logs[0].includes(privateValue));
});
test('X diagnosis distinguishes matching and unrelated ProfilePage entity, not arbitrary body text',()=>{
 const foreign=summarizeXPublicHtml(xProfile,wrap(canon+ld(schema('https://x.com/otheruser')),xCode),xCode);
 assert.equal(foreign.structured.profile_pages,1);assert.equal(foreign.structured.main_entity_descriptions,1);
 assert.equal(foreign.structured.any_main_entity_description_has_code,true);assert.equal(foreign.structured.matching_entity_description_has_code,false);
 const own=summarizeXPublicHtml(xProfile,wrap(canon+ld(schema())),xCode);
 assert.equal(own.structured.matching_main_entity_urls,1);assert.equal(own.structured.matching_entity_description_has_code,true);
});
test('X body-only code remains unavailable; fixed field hints identify bootstrap candidate',async()=>{
 const html=wrap(canon,'<script>window.__INITIAL_STATE__={"screen_name":"other","description":"'+xCode+'"};</script><p>'+xCode+'</p>');
 const {result,logs,reads}=await directFixture('x',xProfile,html);
 assert.equal(result.state,'unavailable');assert.equal(reads,1);
 const d=JSON.parse(logs[0].replace('X BIO diagnostic v4.19.1 ',''));
 assert.equal(d.raw_code_present,true);assert.equal(d.hints.screen_name_field,true);assert.equal(d.fields.description_has_literal_code,true);
 assert.equal(d.structured.matching_entity_description_has_code,false);
});
test('Valid X ProfilePage still verifies without diagnostics; exact code absence stays not_found',async()=>{
 let fixture=await directFixture('x',xProfile,wrap(canon+ld(schema())));
 assert.equal(fixture.result.state,'verified');assert.equal(fixture.logs.length,0);
 fixture=await directFixture('x',xProfile,wrap(canon+ld(schema(xProfile,'no code'))));
 assert.equal(fixture.result.state,'not_found');assert.equal(fixture.logs.length,0);
});
test('X diagnostics bound extra full parse, retain actual head and literal code presence',()=>{
 const txt=wrap(canon+meta('description',xCode),' '.repeat(1100000));
 const d=summarizeXPublicHtml(xProfile,txt,xCode);
 assert.equal(d.full_parse_skipped,true);assert.equal(d.head_parsed,true);assert.equal(d.raw_code_present,true);assert.equal(d.meta_description_has_code,true);
});
test('X login redirect is not followed or treated as evidence, non-X requests stay unchanged',async()=>{
 const r=await directFixture('x',xProfile,null,{status:302,headers:{location:'https://x.com/i/flow/login'}});
 assert.equal(r.result.state,'unavailable');assert.equal(r.result.reason,'redirect_blocked');assert.equal(r.reads,1);assert.equal(r.logs.length,0);
 const other=await directFixture('instagram','https://www.instagram.com/testworker',wrap('',xCode));
 assert.equal(other.result.state,'unavailable');assert.equal(other.logs.length,0);assert.equal(other.reads,1);
});
