import {directInspect} from './direct.mjs';
import {validJob,safeResult} from './result.mjs';
export async function processReserveJob(client,{inspect=directInspect,cooldowns=new Map()}={}){
 const {job}=await client.claim();
 if(job===null)return {state:'idle'};
 if(!validJob(job))throw Error('Invalid reserve job');
 const remaining=()=>Math.min(job.lease_until,job.expires_at)-client.now();
 if(remaining()<=8)return {state:'expired',platform:job.platform};
 let result;
 if((cooldowns.get(job.platform)||0)>client.now())result={state:'unavailable',reason:'provider_cooldown',http_status:null};
 else{
  try{result=safeResult(job,await inspect(job.platform,job.profile_url,job.challenge));}
  catch{result={state:'unavailable',reason:'fetch_or_parse_error',http_status:null};}
  if(result.http_status===429)cooldowns.set(job.platform,client.now()+900);
  else if(result.http_status===403)cooldowns.set(job.platform,client.now()+60);
 }
 if(remaining()<=1)return {state:'expired',platform:job.platform};
 const receipt=await client.result({id:job.id,lease_token:job.lease_token,...result});
 return {platform:job.platform,state:receipt.result,reason:result.reason,http_status:result.http_status};
}
