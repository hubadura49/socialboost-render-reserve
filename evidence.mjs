// Generated from the unchanged v4.12 worker evidence reader. Run native/build.mjs to regenerate.
const SERVICE_PLATFORMS=["instagram","tiktok","youtube","telegram","facebook","x","pinterest","threads"];

function normalizeSocialProfile(platform,value){
 if(!SERVICE_PLATFORMS.includes(platform)||typeof value!=="string"||value.length>500)return null;
 value=value.trim();
 if(/^@?[A-Za-z0-9_.-]{1,60}$/.test(value)){
  const handle=value.replace(/^@/,""),hosts={instagram:"www.instagram.com/",facebook:"www.facebook.com/",tiktok:"www.tiktok.com/@",youtube:"www.youtube.com/@",telegram:"t.me/",x:"x.com/",pinterest:"www.pinterest.com/",threads:"www.threads.com/@"};
  value="https://"+hosts[platform]+handle;
 }
 let u;try{u=new URL(value);}catch{return null;}
 if(u.protocol!=="https:"||u.username||u.password||u.port)return null;
 const host=u.hostname.toLowerCase(),path=u.pathname.replace(/\/+$/,"");
 const slug="[A-Za-z0-9_.-]+";
 const simple=new RegExp("^/"+slug+"$");
 let canonicalHost="",canonicalPath=path,query="";
 if(platform==="instagram"&&["instagram.com","www.instagram.com","m.instagram.com"].includes(host)&&simple.test(path)&&!/^\/(p|reel|reels|tv|stories|explore|accounts|direct)$/i.test(path))canonicalHost="www.instagram.com";
 if(platform==="facebook"&&["facebook.com","www.facebook.com","m.facebook.com"].includes(host)){
  if(path==="/profile.php"&&/^\d+$/.test(u.searchParams.get("id")||"")){canonicalHost="www.facebook.com";query="?id="+u.searchParams.get("id");}
  else if(simple.test(path)&&!/^\/(groups|events|watch|marketplace|login|help|share|reels|profile\.php)$/i.test(path)||/^\/people\/[A-Za-z0-9_.-]+\/\d+$/.test(path))canonicalHost="www.facebook.com";
 }
 if(platform==="tiktok"&&["tiktok.com","www.tiktok.com"].includes(host)&&/^\/@[A-Za-z0-9_.-]+$/.test(path))canonicalHost="www.tiktok.com";
 if(platform==="youtube"&&["youtube.com","www.youtube.com","m.youtube.com"].includes(host)&&/^\/(?:@[^/]+|(?:channel|c|user)\/[A-Za-z0-9_.-]+)$/.test(path))canonicalHost="www.youtube.com";
 if(platform==="telegram"&&["t.me","telegram.me","www.t.me"].includes(host)&&/^\/[A-Za-z0-9_]{5,32}$/.test(path)&&!/^\/(joinchat|share|proxy|socks|login)$/i.test(path))canonicalHost="t.me";
 if(platform==="x"&&["x.com","www.x.com","twitter.com","www.twitter.com"].includes(host)&&/^\/[A-Za-z0-9_]{1,15}$/.test(path)&&!/^\/(home|explore|search|settings|messages|login|signup|i)$/i.test(path))canonicalHost="x.com";
 if(platform==="pinterest"&&["pinterest.com","www.pinterest.com"].includes(host)&&simple.test(path)&&!/^\/(pin|ideas|search|login|settings)$/i.test(path))canonicalHost="www.pinterest.com";
 if(platform==="threads"&&["threads.net","www.threads.net","threads.com","www.threads.com"].includes(host)&&/^\/@[A-Za-z0-9_.-]+$/.test(path))canonicalHost="www.threads.com";
 if(!canonicalHost)return null;
 return "https://"+canonicalHost+canonicalPath+query;
}

const bioCodeValid=c=>typeof c==="string"&&/^SB-[A-F0-9]{16}$/.test(c);
function hasBioCode(description,challenge){
 if(!bioCodeValid(challenge)||typeof description!=="string")return false;
 return new RegExp("(^|[^A-Za-z0-9_-])"+challenge+"($|[^A-Za-z0-9_-])").test(description);
}

const DIRECT_HTML_LIMIT=4*1024*1024;
const DIRECT_SCRIPT_LIMIT=3*1024*1024;
function decodeHtmlText(value){
 return String(value||"").replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(all,key)=>{
  const lower=key.toLowerCase(), named={amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" "};
  if(named[lower]!==undefined)return named[lower];
  const n=lower.startsWith("#x")?parseInt(lower.slice(2),16):parseInt(lower.slice(1),10);
  return Number.isInteger(n)&&n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):"\ufffd";
 });
}
// Numeric Facebook Profile IDs survive the provider's canonical redirect.
// Never infer that a vanity URL, login page, or different ID is equivalent.
function facebookNumericProfileId(value){
 try{
  const u=new URL(value);
  if(u.protocol!=="https:"||u.username||u.password||u.port||!["facebook.com","www.facebook.com","m.facebook.com"].includes(u.hostname))return null;
  const path=u.pathname.replace(/\/+$/,"");
  if(path==="/profile.php"){
   const ids=u.searchParams.getAll("id");
   return ids.length===1&&/^[1-9]\d{0,39}$/.test(ids[0])?ids[0]:null;
  }
  const m=/^\/people\/[A-Za-z0-9_.-]+\/([1-9]\d{0,39})$/.exec(path);
  if(!m||u.searchParams.has("id"))return null;
  return m[1];
 }catch{return null}
}
function samePublicProfile(platform,left,right){
 if(typeof left!=="string"||typeof right!=="string"||!/^https:\/\//i.test(left)||!/^https:\/\//i.test(right))return false;
 const l=normalizeSocialProfile(platform,left),r=normalizeSocialProfile(platform,right);
 if(!l||!r)return false;
 if(platform==="facebook"){
  const a=facebookNumericProfileId(left),b=facebookNumericProfileId(right);
  if(a||b)return !!a&&a===b;
 }
 // YouTube channel IDs are case sensitive; handle URLs are not.
 return platform==="youtube"&&(l.includes("/channel/")||r.includes("/channel/"))?l===r:l.toLowerCase()===r.toLowerCase();
}
function directProfileUrl(platform,profile){
 const p=normalizeSocialProfile(platform,profile);
 if(!p)return null;
 try{
  const u=new URL(p),path=decodeURIComponent(u.pathname);
  if(platform==="youtube"&&!/^\/(?:@[\p{L}\p{N}_.-]{1,100}|channel\/UC[A-Za-z0-9_-]{22}|(?:c|user)\/[A-Za-z0-9_.-]{1,100})$/u.test(path))return null;
  if(platform==="instagram"&&!/^\/[A-Za-z0-9_.]{1,30}$/.test(path))return null;
  if(platform==="threads"&&!/^\/@[A-Za-z0-9_.]{1,30}$/.test(path))return null;
  if(platform==="tiktok"&&!/^\/@[A-Za-z0-9_.-]{1,60}$/.test(path))return null;
  // Canonical profile paths only. Strip all user-supplied URL fragments and tracking parameters.
  if(["instagram","pinterest"].includes(platform))u.pathname+="/";
  return u.href;
 }catch{return null}
}

// Tiny conservative HTML evidence reader: only real tags, raw script nodes and one
// specific public bio element; no best-effort fallback to arbitrary page text.
function parseProfileHtml(html,headOnly=false){
 const out={identities:[],canonicals:[],ogUrls:[],metaDescriptions:[],ogDescriptions:[],twitterDescriptions:[],itemDescriptions:[],headTitles:[],ogTitles:[],twitterTitles:[],pinDescriptions:[],pinOgDescriptions:[],pinTwitterDescriptions:[],pinMetaTitles:[],scripts:[],telegramDescriptions:[],telegramDomains:[]};
 const rawTags=new Set(["script","style","title","textarea","xmp","iframe","noembed","noframes","noscript","plaintext"]);
 const allowedBioTags=new Set(["a","b","strong","i","em","span","u","s","br","wbr","code","small"]);
 let pos=0,inHead=true,inert=[],bio=null,tags=0,seenHead=false;
 function appendText(t){if(bio&&!bio.invalid){bio.text+=decodeHtmlText(t);if(bio.text.length>20000)bio.invalid=true}}
 function endTagAt(start){
  let quote="";
  for(let i=start;i<html.length;i++){
   const c=html[i];
   if(quote){if(c===quote)quote="";continue}
   if(c==='"'||c==="'"){quote=c;continue}
   if(c===">")return i;
   if(i-start>65536)return -1;
  }
  return -1;
 }
 function attributes(raw){
  const attrs=Object.create(null);let i=0;
  while(i<raw.length){
   while(/\s/.test(raw[i]||"")&&i<raw.length)i++;
   if(i>=raw.length||raw[i]==="/")break;
   const m=/^[^\s"'<>/=]+/.exec(raw.slice(i));if(!m)return null;
   const key=m[0].toLowerCase();i+=m[0].length;
   while(i<raw.length&&/\s/.test(raw[i]))i++;
   let value="";
   if(raw[i]==="="){
    i++;while(i<raw.length&&/\s/.test(raw[i]))i++;
    if(raw[i]==='"'||raw[i]==="'"){const q=raw[i++],j=raw.indexOf(q,i);if(j<0)return null;value=raw.slice(i,j);i=j+1}
    else{const m=/^[^\s"'=<>`]+/.exec(raw.slice(i));if(!m)return null;value=m[0];i+=value.length}
   }
   if(Object.hasOwn(attrs,key))return null;
   attrs[key]=decodeHtmlText(value);
  }
  return attrs;
 }
 while(pos<html.length){
  if(++tags>120000)return null;
  const start=html.indexOf("<",pos);
  if(start<0){appendText(html.slice(pos));break}
  appendText(html.slice(pos,start));
  if(html.startsWith("<!--",start)){const end=html.indexOf("-->",start+4);if(end<0)return null;pos=end+3;continue}
  if(html.startsWith("<!",start)||html.startsWith("<?",start)){const end=endTagAt(start+2);if(end<0)return null;pos=end+1;continue}
  const m=/^<(\/?)([A-Za-z][A-Za-z0-9:-]*)(?=[\s/>])/.exec(html.slice(start,start+200));
  if(!m){appendText("<");pos=start+1;continue}
  const close=m[1]==="/",tag=m[2].toLowerCase(),end=endTagAt(start+m[0].length);
  if(end<0)return null;
  const attrs=close?null:attributes(html.slice(start+m[0].length,end));pos=end+1;
  if(tag==="template"||tag==="svg"||tag==="math"){if(close){if(inert.at(-1)!==tag)return null;inert.pop()}else inert.push(tag);if(bio)bio.invalid=true;continue}
  if(!close&&rawTags.has(tag)){
   if(tag==="plaintext")return null;
   const re=new RegExp("</"+tag+"(?=[\\s>])","ig");re.lastIndex=pos;const found=re.exec(html);
   if(!found)return null;
   const raw=html.slice(pos,found.index),finish=endTagAt(found.index+tag.length+2);
   if(finish<0)return null;
   if(tag==="title"&&inHead&&!inert.length&&(!headOnly||seenHead)&&raw.length<=1000){
    if(out.headTitles.length>=3)return null;
    out.headTitles.push(decodeHtmlText(raw));
   }

   if(tag==="script"&&!inert.length&&attrs&&!Object.hasOwn(attrs,"src")&&raw.length<=DIRECT_SCRIPT_LIMIT){
    const type=(attrs.type||"").toLowerCase(),id=attrs.id||"";
    if(type==="application/ld+json"||["__UNIVERSAL_DATA_FOR_REHYDRATION__","__PWS_INITIAL_PROPS__","__PWS_DATA__"].includes(id)||/^\s*(?:var\s+)?(?:ytInitialData\s*=|window\s*\[\s*["']ytInitialData["']\s*\]\s*=)/.test(raw.slice(0,200))){
     if(out.scripts.length>=48)return null;
     out.scripts.push({type,id,raw});
    }
   }
   if(bio)bio.invalid=true;
   pos=finish+1;continue;
  }
  if(inert.length)continue;
  if(headOnly){
   if(tag==="head"&&!close){if(seenHead||!inHead)return null;seenHead=true;}
   if(tag==="head"&&close)return seenHead&&!bio?out:null;
   // A head-less or implicitly closed document never qualifies for this fallback.
   if(tag==="body"&&!close)return null;
   if(!seenHead)continue;
  }
  if(tag==="body"&&!close||tag==="head"&&close)inHead=false;
  if(!close&&attrs&&inHead){
   if(tag==="link"&&(attrs.rel||"").toLowerCase().split(/\s+/).includes("canonical")&&attrs.href){out.identities.push(attrs.href);out.canonicals.push(attrs.href);}
   if(tag==="meta"){
    const property=(attrs.property||attrs.name||"").toLowerCase();
    if(property==="og:url"&&attrs.content){out.identities.push(attrs.content);out.ogUrls.push(attrs.content);}
    if((attrs.property||"").toLowerCase()==="og:title"&&typeof attrs.content==="string"&&out.ogTitles.length<9)out.ogTitles.push(attrs.content);
    if((attrs.name||"").toLowerCase()==="twitter:title"&&!attrs.property&&typeof attrs.content==="string"&&out.twitterTitles.length<9)out.twitterTitles.push(attrs.content);
    if((attrs.name||"").toLowerCase()==="description"&&!attrs.property&&typeof attrs.content==="string"){if(out.metaDescriptions.length>=8)return null;out.metaDescriptions.push(attrs.content);}
    if((attrs.property||"").toLowerCase()==="og:description"&&typeof attrs.content==="string"){if(out.ogDescriptions.length>=8)return null;out.ogDescriptions.push(attrs.content);}
    if((attrs.name||"").toLowerCase()==="twitter:description"&&!attrs.property&&typeof attrs.content==="string"){if(out.twitterDescriptions.length>=8)return null;out.twitterDescriptions.push(attrs.content);}
    if((attrs.itemprop||"").toLowerCase()==="description"&&!attrs.name&&!attrs.property&&typeof attrs.content==="string"){if(out.itemDescriptions.length>=8)return null;out.itemDescriptions.push(attrs.content);}
    // Pinterest emits these three distinct description tags with both name
    // and property and data-app=true. Keep out of the generic adapter.
    if(attrs["data-app"]==="true"&&typeof attrs.content==="string"&&attrs.name&&attrs.property&&attrs.name.toLowerCase()===attrs.property.toLowerCase()){
     const key=attrs.name.toLowerCase(),bucket=key==="description"?out.pinDescriptions:key==="og:description"?out.pinOgDescriptions:key==="twitter:description"?out.pinTwitterDescriptions:key==="og:title"||key==="twitter:title"?out.pinMetaTitles:null;
     if(bucket){if(bucket.length>=8)return null;bucket.push(attrs.content);}
    }



    if(["al:ios:url","al:android:url"].includes(property)&&attrs.content?.startsWith("tg://"))out.telegramDomains.push(attrs.content);
    if(property==="refresh"||attrs["http-equiv"]?.toLowerCase()==="refresh")return null;
   }
  }
  if(bio){
   if(tag==="div"){if(close){bio.depth--;if(!bio.depth){out.telegramDescriptions.push(bio.invalid?null:bio.text);bio=null}}else{bio.depth++;bio.invalid=true}}
   else if(!allowedBioTags.has(tag))bio.invalid=true;
   else if(tag==="br"&&!close)appendText("\n");
  }else if(!close&&tag==="div"&&attrs&&(attrs.class||"").split(/\s+/).includes("tgme_page_description"))bio={depth:1,text:"",invalid:false};
 }
 if(headOnly||inert.length||bio)return null;
 return out;
}
function jsonObject(text){
 if(typeof text!=="string"||text.length>DIRECT_SCRIPT_LIMIT)return null;
 try{return JSON.parse(text)}catch{return null}
}
function youtubeInitialData(text){
 const m=/^\s*(?:var\s+)?(?:ytInitialData\s*|window\s*\[\s*["']ytInitialData["']\s*\]\s*)=\s*/.exec(text);
 if(!m||text[m[0].length]!=="{")return null;
 const start=m[0].length;let depth=0,quote=false,escaped=false;
 for(let i=start;i<text.length;i++){
  const c=text[i];
  if(quote){if(escaped)escaped=false;else if(c==="\\")escaped=true;else if(c==='"')quote=false;continue}
  if(c==='"')quote=true;
  else if(c==="{")depth++;
  else if(c==="}"&&--depth===0)return jsonObject(text.slice(start,i+1));
 }
 return null;
}
function profileType(value,type){return typeof value==="string"&&(value===type||value==="https://schema.org/"+type||value==="http://schema.org/"+type)}
function profileDescription(value){return typeof value==="string"&&value.length<=20000?value:null}
function profileIdentity(platform,requested,evidence){
 return evidence.some(x=>samePublicProfile(platform,requested,x));
}
function uniqueEvidence(items){
 if(!items.length)return null;
 const first=items[0];
 // Conflicting descriptions or identities are ambiguous: fail closed.
 return items.every(i=>i.description===first.description&&i.subject===first.subject&&i.canonical===first.canonical)?first:null;
}
// Instagram's observed public profile template: engagement counts, display name,
// the actual account handle, then a quoted BIO. Parse only that trailing BIO.
// A code in the display name, account statistics, Open Graph text, or a generic
// meta description is NOT ownership proof. The page must have the exact canonical URL.
function instagramMetaBio(value,handle){
 if(typeof value!=="string"||value.length>20000||!(/^[A-Za-z0-9_.]{1,30}$/.test(handle)))return null;
 const prefix=/^\d[\d., ]{0,24}[KMB]?\s+Followers?,\s+\d[\d., ]{0,24}[KMB]?\s+Following,\s+\d[\d., ]{0,24}[KMB]?\s+Posts?\s*-\s*/i.exec(value);
 if(!prefix)return null;
 const rest=value.slice(prefix[0].length);
 const markers=[...rest.matchAll(/\(@([A-Za-z0-9_.]{1,30})\) on Instagram:\s*/gi)];
 const last=markers.at(-1);
 if(!last||!exactHandle(last[1],handle))return null;
 const tail=rest.slice(last.index+last[0].length).trim();
 if(tail.length<2)return null;
 const opening=tail[0],closing=tail.at(-1);
 if(!((opening==='"'&&closing==='"')||(opening==="“"&&closing==="”")))return null;
 return profileDescription(tail.slice(1,-1));
}
// Threads public profile metadata observed in a live user-owned profile:
// count Followers • count Threads • BIO. See the latest conversations with @handle.
// Only the middle BIO is evidence. Require matching standard and OG descriptions,
// an exact canonical or OG profile URL, and no conflicting metadata.
function threadsMetaBio(value,handle){
 if(typeof value!=="string"||value.length>20000||!(/^[A-Za-z0-9_.]{1,30}$/.test(handle)))return null;
 const prefix=/^\d[\d., ]{0,24}[KMB]?\s+Followers?\s*•\s*\d[\d., ]{0,24}[KMB]?\s+Threads?\s*•\s*/i.exec(value);
 if(!prefix)return null;
 const rest=value.slice(prefix[0].length);
 const suffix=/\. See the latest conversations with @([A-Za-z0-9_.]{1,30})\.\s*$/.exec(rest);
 if(!suffix||!exactHandle(suffix[1],handle))return null;
 return profileDescription(rest.slice(0,suffix.index));
}
// Some YouTube JSON fields can describe a legacy http identity. Normalize that
// identifier for comparison only; this never makes a request to the URL.
function youtubeMetadataUrl(value){
 if(typeof value!=="string"||!/^https?:\/\//i.test(value))return null;
 try{const u=new URL(value);if(u.username||u.password||u.port)return null;
  if(u.protocol==="http:")u.protocol="https:";
  return normalizeSocialProfile("youtube",u.href);
 }catch{return null;}
}
// Observed YouTube channel header: the trusted public handle response publishes
// matching canonical and Open Graph /channel/UC... identity plus description
// metadata. Store that stable channel identity, never certify an arbitrary alias.
// Require two independently named URL tags and consistent standard/OG descriptions;
// optional Twitter and itemprop descriptions must agree if present. Strictly
// read a complete HTML head, not arbitrary body, comment or video description.
function youtubeHeadIdentity(requested,head){
 if(!head||head.canonicals.length!==1||head.ogUrls.length!==1||head.metaDescriptions.length!==1||head.ogDescriptions.length!==1||head.twitterDescriptions.length>1||head.itemDescriptions.length>1)return null;
 const canonical=normalizeSocialProfile("youtube",head.canonicals[0]);
 if(!canonical||!/^https:\/\/www\.youtube\.com\/channel\/UC[A-Za-z0-9_-]{22}$/.test(canonical)||!samePublicProfile("youtube",canonical,head.canonicals[0])||!samePublicProfile("youtube",canonical,head.ogUrls[0]))return null;
 const target=directProfileUrl("youtube",requested);
 if(!target||new URL(target).pathname.startsWith("/channel/")&&!samePublicProfile("youtube",target,canonical))return null;
 if(head.identities.some(url=>!samePublicProfile("youtube",canonical,url)))return null;
 const bio=profileDescription(head.metaDescriptions[0]);
 if(bio===null||head.ogDescriptions[0]!==bio||head.twitterDescriptions.some(d=>d!==bio)||head.itemDescriptions.some(d=>d!==bio))return null;
 return {description:bio,subject:new URL(canonical).pathname.split("/")[2],canonical};
}
// Pinterest profile meta format: "Display name | About", not an arbitrary
// search for a code in metadata. Derive the full display name from a
// provider-generated profile title bearing the exact requested username.
function pinterestTitleParts(title){
 if(typeof title!=="string"||title.length>500)return null;
 const match=/^(.+) \(([A-Za-z0-9_.-]{1,60})\)(?: - Profile)? \| Pinterest$/i.exec(title.trim());
 return match&&match[1].length<=250?{name:match[1],handle:match[2]}:null;
}
function pinterestHeadIdentity(requested,head){
 if(!head||head.canonicals.length!==1||head.ogUrls.length!==1||head.pinDescriptions.length!==1||head.pinOgDescriptions.length!==1||head.pinTwitterDescriptions.length!==1||head.headTitles.length!==1)return null;
 if(!samePublicProfile("pinterest",requested,head.canonicals[0])||!samePublicProfile("pinterest",requested,head.ogUrls[0])||head.identities.some(url=>!samePublicProfile("pinterest",requested,url)))return null;
 const handle=new URL(requested).pathname.replace(/^\//,"").replace(/\/+$/,"");
 const titles=[...head.headTitles,...head.pinMetaTitles].map(pinterestTitleParts).filter(Boolean);
 const displayName=titles[0]?.name;
 if(!displayName||titles.some(t=>!exactHandle(t.handle,handle)||t.name!==displayName))return null;
 const meta=head.pinDescriptions[0];
 if(profileDescription(meta)===null||head.pinOgDescriptions[0]!==meta||head.pinTwitterDescriptions[0]!==meta)return null;
 // Generic description tags (if present) may not contradict the provider-specific tags.
 if(head.metaDescriptions.some(d=>d!==meta)||head.ogDescriptions.some(d=>d!==meta)||head.twitterDescriptions.some(d=>d!==meta))return null;
 if(meta===displayName)return {description:"",subject:null,canonical:normalizeSocialProfile("pinterest",requested)};
 const prefix=displayName+" | ";
 if(!meta.startsWith(prefix))return null;
 const description=profileDescription(meta.slice(prefix.length));
 return description===null?null:{description,subject:null,canonical:normalizeSocialProfile("pinterest",requested)};
}
// v4.12.4: Pinterest's public hydration JSON can be the only usable
// evidence when the parsed head contains no canonical/meta fields. Require
// the exact requested username, stable numeric ID, and matching user.about
// in BOTH Redux users and the UserResource data in the same JSON script.
// Never recursively search arbitrary JSON, posts, names, or HTML for a code.
function pinterestStructuredIdentity(requested,handle,page,head,headIdentity,canonicalMatch){
 const record=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
 const positiveId=v=>{const id=numericSubject(v);return id&&/^[1-9]\d{0,39}$/.test(id)?id:null};
 const rows=v=>record(v)&&Object.keys(v).length<=500?Object.values(v):[];
 const evidence=[];let paired=false,blocked=false,legacyUser=false;
 const collect=(u,resourceError=false)=>{
  if(!record(u)||!exactHandle(u.username,handle))return null;
  if(resourceError||u.is_private===true||u.isPrivate===true||u.private_account===true){blocked=true;return null}
  const subject=positiveId(u.id),description=profileDescription(u.about);
  if(headIdentity&&description!==null&&description!==headIdentity.description){blocked=true;return null}
  // Incomplete matching records cannot establish ownership. They must not
  // contradict fully populated records either.
  evidence.push({subject,description});
  return subject&&description!==null?{subject,description}:null;
 };
 for(const script of page.scripts){
  if(!["__PWS_INITIAL_PROPS__","__PWS_DATA__"].includes(script.id)||script.type!=="application/json")continue;
  const data=jsonObject(script.raw),state=data?.initialReduxState||data?.props?.initialReduxState;
  if(!record(state))continue;
  const cached=rows(state.users).map(u=>collect(u)).filter(Boolean);
  if(cached.length)legacyUser=true;
  const resourceRows=rows(state.resources?.UserResource);
  const resources=resourceRows.map(r=>record(r)?collect(r.data,!!r.error||r.status==="error"||r.status==="failure"):null).filter(Boolean);
  if(cached.some(c=>resources.some(r=>r.subject===c.subject&&r.description===c.description)))paired=true;
 }
 if(blocked)return {blocked:true};
 const complete=evidence.filter(e=>e.subject&&e.description!==null);
 if(!complete.length)return null;
 const first=complete[0];
 if(evidence.some(e=>e.subject&&e.subject!==first.subject||e.description!==null&&e.description!==first.description))return {blocked:true};
 // A different canonical or OG URL was rejected before this adapter runs.
 // Without URL metadata, allow only the observed two matching structured
 // records, in an explicitly parsed head with no contradictory profile title.
 const titles=head?[...head.headTitles,...head.pinMetaTitles].map(pinterestTitleParts).filter(Boolean):[];
 if(titles.some(t=>!exactHandle(t.handle,handle)))return {blocked:true};
 const missingPageIdentity=!!head&&!page.identities.length&&!head.identities.length;
 if(!((canonicalMatch&&legacyUser)||(missingPageIdentity&&paired)))return null;
 return {identity:{description:first.description,subject:first.subject,canonical:normalizeSocialProfile("pinterest",requested)}};
}
// Facebook public metadata (observed Ukrainian locale):
// "Display name. 1 222 читачі. BIO". Recognize the exact display name
// from three consistent title fields, then remove the provider's count
// prefix. Never accept a code in a name, count, arbitrary page text or post.
// Retain the exact requested canonical URL and null subject so the existing
// deployed v4.12 backend accepts the result without a protocol/DB change.
function facebookHeadIdentity(requested,head){
 if(!head||head.canonicals.length!==1||head.ogUrls.length!==1||head.headTitles.length!==1||head.ogTitles.length!==1||head.twitterTitles.length!==1||head.metaDescriptions.length!==1||head.ogDescriptions.length!==1||head.twitterDescriptions.length!==1)return null;
 if(!samePublicProfile("facebook",requested,head.canonicals[0])||!samePublicProfile("facebook",requested,head.ogUrls[0])||head.identities.some(url=>!samePublicProfile("facebook",requested,url)))return null;
 const name=head.headTitles[0];
 if(typeof name!=="string"||!name.trim()||name.length>250||head.ogTitles[0]!==name||head.twitterTitles[0]!==name)return null;
 const meta=head.metaDescriptions[0];
 if(profileDescription(meta)===null||head.ogDescriptions[0]!==meta||head.twitterDescriptions[0]!==meta)return null;
 const prefix=name+". ";
 if(!meta.startsWith(prefix))return null;
 // Only the observed Ukrainian followers label and English equivalents.
 // Group separators include ordinary and Unicode non-breaking spaces.
 const tail=meta.slice(prefix.length);
 const match=/^\d[\d., \u00a0\u202f]{0,24}[KMB]?\s+(?:читач|читачі|читачів|followers?)\.(?:\s+([\s\S]*))?$/iu.exec(tail);
 if(!match)return null;
 const description=profileDescription(match[1]||"");
 return description===null?null:{description,subject:null,canonical:normalizeSocialProfile("facebook",requested)};
}
function extractDirectIdentity(platform,requested,html){
 const head=["youtube","pinterest","facebook"].includes(platform)?parseProfileHtml(html,true):null;
 const headIdentity=platform==="youtube"?youtubeHeadIdentity(requested,head):platform==="pinterest"?pinterestHeadIdentity(requested,head):platform==="facebook"?facebookHeadIdentity(requested,head):null;
 const page=parseProfileHtml(html);
 if(!page)return headIdentity;
 const requestedUrl=new URL(requested),handle=decodeURIComponent(requestedUrl.pathname).replace(/^\/@?/,"").replace(/\/+$/,""),found=headIdentity?[headIdentity]:[];
 const canonicalMatch=profileIdentity(platform,requested,page.identities);
 // A canonical identity for a different page is a negative signal, not a license to follow it.
 // YouTube can canonically identify the same handle by stable channel ID, checked below.
 if(page.identities.some(x=>!samePublicProfile(platform,requested,x))&&platform!=="youtube")return null;
 if(platform==="pinterest"){
  const structured=pinterestStructuredIdentity(requested,handle,page,head,headIdentity,canonicalMatch);
  if(structured?.blocked)return null;
  if(structured?.identity)found.push(structured.identity);
 }
 if(platform==="instagram"&&page.canonicals.length===1&&samePublicProfile(platform,requested,page.canonicals[0])&&page.metaDescriptions.length===1){
  const desc=instagramMetaBio(page.metaDescriptions[0],handle);
  if(desc!==null)found.push({description:desc,subject:null,canonical:normalizeSocialProfile(platform,requested)});
 }
 if(platform==="threads"&&canonicalMatch&&page.canonicals.length<=1&&page.metaDescriptions.length===1&&page.ogDescriptions.length===1&&page.twitterDescriptions.length<=1){
  const standard=page.metaDescriptions[0],og=page.ogDescriptions[0];
  const consistent=standard===og&&(!page.twitterDescriptions.length||page.twitterDescriptions[0]===standard);
  const desc=consistent?threadsMetaBio(standard,handle):null;
  if(desc!==null)found.push({description:desc,subject:null,canonical:normalizeSocialProfile(platform,requested)});
 }
 if(platform==="telegram"){
  const telegramDomain=page.telegramDomains.some(value=>{try{const u=new URL(value);return u.protocol==="tg:"&&u.hostname==="resolve"&&u.searchParams.get("domain")?.toLowerCase()===handle.toLowerCase()&&!u.searchParams.has("post")}catch{return false}});
  if((canonicalMatch||telegramDomain)&&page.telegramDescriptions.length===1){
   const desc=profileDescription(page.telegramDescriptions[0]);if(desc!==null)return {description:desc,subject:null,canonical:normalizeSocialProfile(platform,requested)};
  }
 }
 for(const s of page.scripts){
  if(platform==="youtube"){
   const data=youtubeInitialData(s.raw),m=data?.metadata?.channelMetadataRenderer;
   if(headIdentity&&m){
    // A recognized top-level channel record cannot contradict the trusted head.
    if(m.externalId&&m.externalId!==headIdentity.subject)return null;
    if(m.channelUrl&&!samePublicProfile("youtube",headIdentity.canonical,youtubeMetadataUrl(m.channelUrl)))return null;
    if(profileDescription(m.description)!==null&&m.description!==headIdentity.description)return null;
   }
   if(m&&/^UC[A-Za-z0-9_-]{22}$/.test(m.externalId||"")&&profileDescription(m.description)!==null){
    const stable="https://www.youtube.com/channel/"+m.externalId;
    const links=[m.channelUrl,m.vanityChannelUrl,...(Array.isArray(m.ownerUrls)?m.ownerUrls:[])].map(youtubeMetadataUrl).filter(Boolean);
    const correct=(!m.channelUrl||samePublicProfile(platform,stable,youtubeMetadataUrl(m.channelUrl)))&&(profileIdentity(platform,requested,[stable,...links])||(canonicalMatch&&profileIdentity(platform,stable,links)));
    const pageConsistent=!page.identities.length||page.identities.every(x=>samePublicProfile(platform,requested,x)||samePublicProfile(platform,stable,x));
    if(correct&&pageConsistent)found.push({description:m.description,subject:m.externalId,canonical:stable});
   }
  }
  if(platform==="tiktok"&&s.id==="__UNIVERSAL_DATA_FOR_REHYDRATION__"){
   const data=jsonObject(s.raw),detail=data?.__DEFAULT_SCOPE__?.["webapp.user-detail"],u=detail?.userInfo?.user;
   if(detail&&(detail.statusCode===undefined||detail.statusCode===0)&&u&&exactHandle(u.uniqueId,handle)&&u.privateAccount!==true&&profileDescription(u.signature)!==null&&numericSubject(u.id)){
    found.push({description:u.signature,subject:numericSubject(u.id),canonical:normalizeSocialProfile(platform,requested)});
   }
  }
  // Common public structured-data format. Require a ProfilePage + exactly its main entity
  // with an explicit matching profile URL; never accept generic meta descriptions,
  // display names, comments, posts, recommended accounts, or unrelated Person nodes.
  if(s.type==="application/ld+json"){
   const data=jsonObject(s.raw);
   const docs=Array.isArray(data)?data:(Array.isArray(data?.["@graph"])?data["@graph"]:[data]);
   if(docs.length>100)continue;
   for(const doc of docs){
    if(!doc||!profileType(doc["@type"],"ProfilePage"))continue;
    const main=doc.mainEntity;
    if(!main||Array.isArray(main)||!(profileType(main["@type"],"Person")||profileType(main["@type"],"Organization"))||profileDescription(main.description)===null)continue;
    if(!canonicalMatch||!samePublicProfile(platform,requested,main.url))continue;
    if(typeof doc.url==="string"&&!samePublicProfile(platform,requested,doc.url))continue;
    if(typeof main.alternateName==="string"&&main.alternateName.startsWith("@")&&!exactHandle(main.alternateName.slice(1),handle))continue;
    found.push({description:main.description,subject:null,canonical:normalizeSocialProfile(platform,requested)});
   }
  }
 }
 // Prefer exact platform-specific evidence with stable ID, while requiring any
 // duplicate schema evidence to agree on the actual description and profile.
 const specific=found.filter(f=>f.subject!==null);
 if(specific.length){
  const chosen=uniqueEvidence(specific);
  return chosen&&found.every(f=>f.description===chosen.description)?chosen:null;
 }
 return uniqueEvidence(found);
}

function exactHandle(actual,expected){return typeof actual==="string"&&actual.toLowerCase()===expected.toLowerCase()}
function numericSubject(value){
 if(typeof value==="number"&&Number.isSafeInteger(value))value=String(value);
 return typeof value==="string"&&/^-?\d{1,40}$/.test(value)?value:null;
}

export {SERVICE_PLATFORMS,normalizeSocialProfile,samePublicProfile,directProfileUrl,bioCodeValid,hasBioCode,extractDirectIdentity};

// v4.19.1 diagnostic only. No output is consulted by extractDirectIdentity
// or converted into proof. Values read from provider HTML remain internal.
export function summarizeXPublicHtml(requested,html,code){
 const valid=typeof html==="string"&&html.length<=DIRECT_HTML_LIMIT&&bioCodeValid(code)&&!!directProfileUrl("x",requested);
 if(!valid)return {diagnostic_state:"invalid_or_oversized"};
 const head=parseProfileHtml(html,true);
 // Extra full parse bounded to small pages to avoid excessive reserve CPU.
 const fullSkipped=html.length>1048576,full=fullSkipped?null:parseProfileHtml(html);
 const page=full||head;
 const codeIn=values=>values.some(v=>hasBioCode(v,code));
 const metadata={head_parsed:!!head,full_parsed:!!full,full_parse_skipped:fullSkipped};
 if(page){
  Object.assign(metadata,{
   canonical_count:page.canonicals.length,canonical_matches:page.canonicals.filter(v=>samePublicProfile("x",requested,v)).length,
   og_url_count:page.ogUrls.length,og_url_matches:page.ogUrls.filter(v=>samePublicProfile("x",requested,v)).length,
   meta_description_count:page.metaDescriptions.length,meta_description_has_code:codeIn(page.metaDescriptions),
   og_description_count:page.ogDescriptions.length,og_description_has_code:codeIn(page.ogDescriptions),
   twitter_description_count:page.twitterDescriptions.length,twitter_description_has_code:codeIn(page.twitterDescriptions),
   item_description_count:page.itemDescriptions.length,item_description_has_code:codeIn(page.itemDescriptions)
  });
 }
 const structured={jsonld_scripts:0,parsed_jsonld:0,profile_pages:0,matching_main_entity_urls:0,main_entity_descriptions:0,any_main_entity_description_has_code:false,matching_entity_description_has_code:false};
 for(const script of page?.scripts||[]){
  if(script.type!=="application/ld+json")continue;
  structured.jsonld_scripts++;
  const data=jsonObject(script.raw);
  if(!data||typeof data!=="object")continue;
  structured.parsed_jsonld++;
  const docs=Array.isArray(data)?data:(Array.isArray(data["@graph"])?data["@graph"]:[data]);
  if(docs.length>100)continue;
  for(const doc of docs){
   if(!doc||!profileType(doc["@type"],"ProfilePage"))continue;
   structured.profile_pages++;
   const main=doc.mainEntity;
   if(!main||Array.isArray(main)||typeof main!=="object")continue;
   const matches=samePublicProfile("x",requested,main.url);
   if(matches)structured.matching_main_entity_urls++;
   if(profileDescription(main.description)!==null){
    structured.main_entity_descriptions++;
    if(hasBioCode(main.description,code)){
     structured.any_main_entity_description_has_code=true;
     if(matches)structured.matching_entity_description_has_code=true;
    }
   }
  }
 }
 // Fixed-name textual indicators are diagnostic hints, not parsed proof.
 // Never emit an HTML snippet, title, handle, code, URL, provider JSON or token.
 const hints={
  initial_state_marker:/\b__INITIAL_STATE__\b/.test(html),
  profile_page_marker:/"@type"\s*:\s*"(?:https?:\/\/schema\.org\/)?ProfilePage"/.test(html),
  json_description_field:/"description"\s*:/.test(html),
  screen_name_field:/"screen_name"\s*:/.test(html),
  user_description_selector:/data-testid\s*=\s*["']UserDescription["']/i.test(html),
  login_route_marker:/\/i\/flow\/login\b|\/account\/login\b/.test(html),
  jsonld_marker:/application\/ld\+json/i.test(html)
 };
 // Detect literal code under a few fixed candidate JSON field names. These
 // are only hints because arbitrary script text may include unrelated users.
 const fields={description_has_literal_code:false,bio_has_literal_code:false,profile_bio_has_literal_code:false};
 const candidates=/"(description|bio|profile_bio)"\s*:\s*"((?:[^"\\]|\\.){0,20000})"/g;
 for(const m of html.matchAll(candidates)){
  if(m[2].includes(code))fields[m[1]+"_has_literal_code"]=true;
 }
 return {diagnostic_state:"ok",html_chars:html.length,raw_code_present:html.includes(code),...metadata,structured,hints,fields};
}
