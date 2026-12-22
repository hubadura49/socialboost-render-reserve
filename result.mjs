import {SERVICE_PLATFORMS,directProfileUrl,normalizeSocialProfile,samePublicProfile,bioCodeValid} from './evidence.mjs';
const reasons=new Set(['description_found','not_found','direct_disabled_or_invalid_profile','redirect_limit','redirect_blocked','redirect_loop','http_error','body_unavailable_or_limit','no_supported_description','timeout','fetch_or_parse_error','provider_cooldown','browser_member_limit','browser_shared_limit','browser_busy']);
const deny=(reason='fetch_or_parse_error',http_status=null)=>({state:'unavailable',reason,http_status});
export function validJob(job){
 return !!job&&SERVICE_PLATFORMS.includes(job.platform)&&/^biojob_[a-f0-9]{32}$/.test(job.id||'')&&/^lease_[a-f0-9]{32}$/.test(job.lease_token||'')&&typeof job.profile_url==='string'&&!!directProfileUrl(job.platform,job.profile_url)&&bioCodeValid(job.challenge)&&Number.isSafeInteger(job.expires_at)&&Number.isSafeInteger(job.lease_until);
}
export function safeResult(job,r){
 if(!r||!['verified','not_found','unavailable'].includes(r.state)||!reasons.has(r.reason)||!(r.http_status===null||Number.isInteger(r.http_status)&&r.http_status>=100&&r.http_status<=599))return deny();
 if((r.state==='verified')!==(r.reason==='description_found')||(r.state==='not_found')!==(r.reason==='not_found')||r.state!=='unavailable'&&r.http_status!==200)return deny();
 const clean={state:r.state,reason:r.reason,http_status:r.http_status};
 if(r.state!=='verified')return clean;
 const canonical=normalizeSocialProfile(job.platform,r.canonical),subject=r.subject??null;
 if(!canonical||canonical!==r.canonical)return deny();
 if(job.platform==='youtube'&&subject!==null){
  if(typeof subject!=='string'||!/^UC[A-Za-z0-9_-]{22}$/.test(subject)||canonical!=='https://www.youtube.com/channel/'+subject||job.profile_url.includes('/channel/')&&!samePublicProfile('youtube',job.profile_url,canonical))return deny();
 }else if(!samePublicProfile(job.platform,job.profile_url,canonical)||subject!==null&&(!['tiktok','pinterest'].includes(job.platform)||typeof subject!=='string'||!/^\d{1,40}$/.test(subject)))return deny();
 return {...clean,canonical,subject};
}
