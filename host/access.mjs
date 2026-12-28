// Only Cloudflare Access application assertions signed with RS256.
// See https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/
const decoder=new TextDecoder('utf-8',{fatal:true});
const bytes=new TextEncoder();
const algorithm={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'};
const keyId=value=>typeof value==='string'&&/^[\w.-]{1,180}$/.test(value);
function assert(ok){if(!ok)throw Error('Invalid Access assertion');}
function decode(segment){
  assert(/^[\w-]+$/.test(segment));
  return Uint8Array.from(atob(segment.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
}
function parse(segment){
  const value=JSON.parse(decoder.decode(decode(segment)));
  assert(value&&typeof value==='object'&&!Array.isArray(value));
  return value;
}
export function accessConfig(env){
  const {ACCESS_TEAM:team,ACCESS_AUD:aud,ACCESS_HOST:host}=env;
  if(typeof team!=='string'||!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(team)||
     typeof host!=='string'||!/^[a-z0-9.-]+$/.test(host)||!host.includes('.')||
     typeof aud!=='string'||!/^[0-9a-f]{64}$/i.test(aud))return null;
  return {issuer:'https://'+team+'.cloudflareaccess.com',host,aud};
}
export class AccessKeysUnavailable extends Error {}

// Share only completed public keys. A Worker's in-flight fetch and response
// body belong to the current request, even when several requests arrive cold.
export function verifier(fetchKeys){
  let cached,sequence=0;
  async function loadKeys(issuer){
    const res=await fetchKeys(issuer+'/cdn-cgi/access/certs',{
      redirect:'error',signal:AbortSignal.timeout(5000),headers:{Accept:'application/json'}
    });
    assert(res.ok);
    const {keys}=await res.json();
    assert(Array.isArray(keys)&&keys.length>0&&keys.length<=32);
    const verified=new Map();
    for(const jwk of keys){
      if(!jwk||jwk.kty!=='RSA'||(jwk.alg&&jwk.alg!=='RS256')||(jwk.use&&jwk.use!=='sig')||
         !keyId(jwk.kid)||jwk.d)continue;
      const key=await crypto.subtle.importKey('jwk',jwk,algorithm,false,['verify']);
      assert(key.algorithm.modulusLength>=2048&&!verified.has(jwk.kid));
      verified.set(jwk.kid,key);
    }
    assert(verified.size>0);
    return verified;
  }
  async function signingKey(issuer,kid){
    const now=Date.now();
    let entry=cached;
    // Unknown key IDs may trigger an early refresh one minute after success.
    if(!entry||entry.issuer!==issuer||entry.until<=now||(!entry.keys.has(kid)&&entry.retry<=now)){
      const order=++sequence;
      let keys;
      try{keys=await loadKeys(issuer)}
      catch{
        // Another request may have completed a valid refresh in the meantime.
        if(cached?.issuer===issuer&&cached.until>Date.now()&&cached.keys.has(kid))return cached.keys.get(kid);
        throw new AccessKeysUnavailable();
      }
      const ready=Date.now();
      entry={issuer,keys,order,until:ready+300000,retry:ready+60000};
      // A slow, older response must not undo a newer key rotation.
      if(!cached||order>cached.order)cached=entry;
      else if(cached.issuer===issuer)entry=cached;
    }
    const key=entry.keys.get(kid);assert(key);return key;
  }
  return async function verify(assertion,{issuer,aud}){
    assert(typeof assertion==='string'&&assertion.length<=16384);
    const pieces=assertion.split('.');
    assert(pieces.length===3);
    const [head,body,sig]=pieces,h=parse(head);
    assert(h.alg==='RS256'&&!('crit' in h)&&!('b64' in h)&&keyId(h.kid));
    const signature=decode(sig),key=await signingKey(issuer,h.kid);
    assert(await crypto.subtle.verify(algorithm,key,signature,bytes.encode(head+'.'+body)));
    const p=parse(body),now=Math.floor(Date.now()/1000);
    const targets=Array.isArray(p.aud)?p.aud:[p.aud];
    assert(p.iss===issuer&&targets.includes(aud)&&p.type==='app');
    assert(Number.isSafeInteger(p.exp)&&p.exp>now&&Number.isSafeInteger(p.iat)&&p.iat<=now+30&&p.iat<p.exp);
    if(p.nbf!=null)assert(Number.isSafeInteger(p.nbf)&&p.nbf<=now);
    assert(typeof p.sub==='string'&&/^[a-zA-Z0-9_.:@|-]{1,255}$/.test(p.sub));
    assert(typeof p.email==='string'&&p.email.length<=254&&/^[\x21-\x7e]+$/.test(p.email)&&/^[^,@]+@[^,@]+$/.test(p.email));
    return {id:issuer+'|'+p.sub,email:p.email};
  };
}
