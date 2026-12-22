// Generated bounded public HTTP reader; never accept partial pages.
import {directProfileUrl,normalizeSocialProfile,samePublicProfile,extractDirectIdentity,bioCodeValid,hasBioCode,summarizeXPublicHtml} from "./evidence.mjs";
const NATIVE_DIRECT_LIMIT=4194304;
const directAvailable=(_env,p,v)=>!!directProfileUrl(p,v);
async function readBoundedHtml(response){
 const type=response.headers.get("Content-Type")||"";
 if(response.status!==200||!/^text\/html(?:\s*;|$)/i.test(type)||!response.body){await response.body?.cancel().catch(()=>{});return null;}
 const length=Number(response.headers.get("Content-Length"));
 if(Number.isFinite(length)&&length>NATIVE_DIRECT_LIMIT){await response.body.cancel().catch(()=>{});return null}
 const reader=response.body.getReader(),decoder=new TextDecoder("utf-8",{fatal:true});let bytes=0,text="";
 try{
  while(true){
   const {done,value}=await reader.read();if(done)break;
   bytes+=value.byteLength;if(bytes>NATIVE_DIRECT_LIMIT){await reader.cancel();return null}
   text+=decoder.decode(value,{stream:true});
  }
  return text+decoder.decode();
 }catch{await reader.cancel().catch(()=>{});return null}finally{reader.releaseLock()}
}
async function readDirectPublicBio(env,platform,profile,diagnostic={}){
 const target=directProfileUrl(platform,profile);
 if(!target||!directAvailable(env,platform,profile)){diagnostic.reason="direct_disabled_or_invalid_profile";return null;}
 const signal=AbortSignal.timeout(8000);
 try{
  let url=target;
  for(let i=0;i<2;i++){
   const res=await fetch(url,{method:"GET",headers:{Accept:"text/html","Cache-Control":"no-cache","User-Agent":"SocialBoost-BioVerification/4.12"},redirect:"manual",cache:"no-store",signal});
   diagnostic.http_status=res.status;
   if(res.status>=300&&res.status<400){
    const location=res.headers.get("Location");await res.body?.cancel().catch(()=>{});
    if(i===1||!location){diagnostic.reason="redirect_limit";return null;}
    const next=new URL(location,url);
    // Record the login wall, but never follow it or forward credentials.
    if(platform==="instagram"&&next.origin==="https://www.instagram.com"&&!next.username&&!next.password&&["/accounts/login","/accounts/login/"].includes(next.pathname))diagnostic.login_redirect=true;
    // Only a canonical equivalent of the SAME profile on an allowed platform host.
    if(next.protocol!=="https:"||next.username||next.password||next.port||!samePublicProfile(platform,target,next.href)){diagnostic.reason="redirect_blocked";return null;}
    const normalized=normalizeSocialProfile(platform,next.href);
    // Rebuild a URL using the normalized trusted host/path, not arbitrary query strings.
    const clean=new URL(normalized);clean.hostname=next.hostname.toLowerCase();
    if(next.pathname.endsWith("/")&&!clean.pathname.endsWith("/"))clean.pathname+="/";
    url=clean.href;
    if(url===target){diagnostic.reason="redirect_loop";return null;}
    continue;
   }
   if(!res.ok){await res.body?.cancel().catch(()=>{});diagnostic.reason="http_error";return null}
   if(!/^text\/html(?:\s*;|$)/i.test(res.headers.get("Content-Type")||"")||!res.body){await res.body?.cancel().catch(()=>{});diagnostic.reason="fetch_or_parse_error";return null;} const html=await readBoundedHtml(res);if(html===null){diagnostic.reason="body_unavailable_or_limit";return null;}
   const identity=extractDirectIdentity(platform,target,html);
   // X-only extra observability, on the already-fetched complete HTTP 200
   // document. A diagnostic exception must not affect verification.
   if(platform==="x"&&!identity){
    try{
     const summary={html_bytes:Buffer.byteLength(html,"utf8"),...summarizeXPublicHtml(target,html,diagnostic.challenge)};
     console.log("X BIO diagnostic v4.19.1 "+JSON.stringify(summary));
    }catch{console.log("X BIO diagnostic v4.19.1 diagnostic_failed");}
   }
   diagnostic.reason=identity?"description_found":"no_supported_description";
   return identity;
  }
 }catch{diagnostic.reason=signal.aborted?"timeout":"fetch_or_parse_error";return null}
 diagnostic.reason="redirect_limit";return null;
}


export async function directInspect(platform,profile,code){
 if(!bioCodeValid(code)||!directProfileUrl(platform,profile))return {state:"unavailable",reason:"direct_disabled_or_invalid_profile",http_status:null};
 const d=platform==="x"?{challenge:code}:{},identity=await readDirectPublicBio({},platform,profile,d),status=d.http_status??null;
 return identity?hasBioCode(identity.description,code)?{state:"verified",reason:"description_found",http_status:200,canonical:identity.canonical,subject:identity.subject}:{state:"not_found",reason:"not_found",http_status:200}:{state:"unavailable",reason:d.reason||"fetch_or_parse_error",http_status:status};
}
