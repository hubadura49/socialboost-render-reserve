// Existing SocialBoost v4.12 authenticated job protocol. No node dependencies.
export const ORIGIN='https://mute-band-ec60.maksstognrnk436546.workers.dev';
export const secretValid=s=>typeof s==='string'&&/^[a-f0-9]{64}$/i.test(s);
const encoder=new TextEncoder(),hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
export async function boundedJson(res,max=16384){
 if(Number(res.headers.get('content-length'))>max){await res.body?.cancel().catch(()=>{});throw Error('Oversized response');}
 const reader=res.body?.getReader();if(!reader)throw Error('Empty response');
 const decoder=new TextDecoder('utf-8',{fatal:true});let n=0,s='';
 try{while(true){const {value,done}=await reader.read();if(done)break;n+=value.byteLength;if(n>max){await reader.cancel();throw Error('Oversized response');}s+=decoder.decode(value,{stream:true});}s+=decoder.decode();}
 finally{reader.releaseLock();}
 return JSON.parse(s);
}
export function createClient(secret,{transport=fetch,now=()=>Math.floor(Date.now()/1000),reserve=false,timeoutMs=6000}={}){
 if(!secretValid(secret))throw Error('BIO_BACKEND_SECRET missing');
 async function call(path,payload){
  const body=JSON.stringify(payload),time=String(now()),nonce=hex(crypto.getRandomValues(new Uint8Array(16)));
  const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const signature=hex(await crypto.subtle.sign('HMAC',key,encoder.encode(['SB-BIO-1',path,time,nonce,body].join('\n'))));
  const res=await transport(ORIGIN+path,{method:'POST',headers:{'Content-Type':'application/json','X-SB-Time':time,'X-SB-Nonce':nonce,'X-SB-Signature':signature},body,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(timeoutMs)});
  if(!res.ok){await res.body?.cancel().catch(()=>{});throw Error('SocialBoost HTTP '+res.status);}
  return boundedJson(res);
 }
 const prefix=reserve?'/api/verifier/reserve/':'/api/verifier/';
 return {now,claim:()=>call(prefix+'claim',{}),result:payload=>call(prefix+'result',payload),...(!reserve?{wakeTicket:()=>call('/api/verifier/render-ticket',{})}:{})};
}
