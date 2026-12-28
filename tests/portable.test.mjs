import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {startLocal} from '../host/dev.mjs';
import {createWorker} from '../host/worker.mjs';
import {pages} from '../build/pages.js';

const forged={'x-internal-rider-id':'spoofed','x-internal-rider-email':'spoofed@example.invalid'};
const view=async r=>(await r.text()).match(/name="viewer" content="([a-f0-9]{64})"/)?.[1];
const config={ACCESS_HOST:'rides.example.invalid',ACCESS_TEAM:'sample-team',ACCESS_AUD:'a'.repeat(64),DB:{prepare(){throw Error('Unexpected database access')}}};
const now=Math.floor(Date.now()/1000);
const claims={type:'app',iss:'https://sample-team.cloudflareaccess.com',aud:[config.ACCESS_AUD],
  sub:'demo-123',email:'synthetic@example.invalid',iat:now-10,exp:now+60};
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...publicKey.export({format:'jwk'}),kid:'fixture',use:'sig',alg:'RS256'};
const encoded=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
function token(body={},header={}){
  const s=encoded({alg:'RS256',kid:'fixture',...header})+'.'+encoded({...claims,...body});
  return s+'.'+sign('RSA-SHA256',Buffer.from(s),privateKey).toString('base64url');
}
function makeWorker(fetchKeys){
  const worker=createWorker(fetchKeys??(async url=>{
    assert.equal(url,claims.iss+'/cdn-cgi/access/certs');
    return Response.json({keys:[jwk]});
  }));
  return (path,assertion,env=config,headers={})=>worker.fetch(new Request('https://'+config.ACCESS_HOST+path,
    {headers:{...forged,...headers,...(assertion?{'Cf-Access-Jwt-Assertion':assertion}:{})}}),env);
}
test('production fails closed for missing configuration, identity or valid Access claims',async()=>{
  const req=makeWorker();
  for(const path of ['/','/library','/api/me','/ride/trail.js','/login','/login.css']){
    assert.equal((await req(path,null,{})).status,503);
    assert.equal((await req(path,null)).status,401);
  }
  const changed=token().split('.');changed[1]=encoded({...claims,sub:'different'});
  for(const t of ['malformed',changed.join('.'),token({aud:['different']}),token({iss:'https://wrong.invalid'}),
    token({type:'service'}),token({email:null}),token({sub:null}),token({exp:now-1}),token({nbf:now+90}),token({},{alg:'none'})]){
    assert.equal((await req('/library',t)).status,401);
  }
  assert.equal((await req('/library',token(),{...config,ACCESS_HOST:'other.invalid'})).status,403);
  assert.equal((await req('/',token(),{...config,ACCESS_TEAM:'invalid/path'})).status,503);
});
test('verified subject controls identity and gated asset access, never inbound identity headers',async()=>{
  const req=makeWorker(),jwt=token();
  const viewer=await view(await req('/library',jwt));assert(viewer);
  const me=await req('/api/me',jwt,config,{'X-Rider-View':viewer});
  assert.deepEqual(await me.json(),{email:claims.email,requestsEnabled:false});
  assert.equal((await req('/api/me',token({sub:'other'}),config,{'X-Rider-View':viewer})).status,403);
  const page=await req('/ride/trail.js',jwt);
  assert.match(page.headers.get('Content-Type'),/javascript/);assert.match(page.headers.get('Cache-Control'),/no-store/);
  assert.equal(await page.text(),pages.assets['../assets/ride/trail.js']);
  assert.equal((await req('/login',jwt)).headers.get('Location'),'/');
  assert.equal((await req('/logout',jwt)).headers.get('Location'),'/cdn-cgi/access/logout');
});
test('concurrent cold sign-ins fetch independently and reuse only completed keys',async()=>{
  const gate=Promise.withResolvers();
  let calls=0;
  const req=makeWorker(async()=>{
    calls++;
    await gate.promise;
    return Response.json({keys:[jwk]});
  });
  const first=req('/library',token()),second=req('/library',token({sub:'another'}));
  gate.resolve();
  const responses=await Promise.all([first,second]);
  assert.deepEqual(responses.map(r=>r.status),[200,200]);
  assert.equal(calls,2);
  const [a,b]=await Promise.all(responses.map(view));
  assert(a&&b&&a!==b);
  assert.equal(await view(await req('/library',token())),a);
  assert.equal(calls,2);
});
test('unavailable or unusable signing keys fail closed with a retry, without caching failures',async()=>{
  const failures=[
    ()=>{throw Error('temporary fixture failure')},
    ()=>new Response(null,{status:503}),
    ()=>new Response('invalid JSON'),
    ()=>Response.json({keys:[]}),
    ()=>Response.json({keys:[{...jwk,kid:''}]}),
    ()=>Response.json({keys:[{kty:'EC',kid:'other'}]})
  ];
  const req=makeWorker(async()=>failures.length?failures.shift()():Response.json({keys:[jwk]}));
  const jwt=token();
  while(failures.length){
    const r=await req('/library',jwt);
    assert.equal(r.status,503);
    assert.equal(r.headers.get('Retry-After'),'5');
    assert.match(r.headers.get('Cache-Control'),/no-store/);
    assert.doesNotMatch(await r.text(),/fixture|viewer/);
  }
  assert.equal((await req('/library',jwt)).status,200);
  assert.equal((await req('/library',token({aud:['wrong']}))).status,401);
});
test('a late response cannot replace a more recent signing key set',async()=>{
  const hold=Promise.withResolvers();
  let calls=0;
  const req=makeWorker(async()=>{
    if(++calls===1){await hold.promise;return Response.json({keys:[jwk]})}
    return Response.json({keys:[jwk,{...jwk,kid:'rotated'}]});
  });
  const slow=req('/library',token()),rotated=token({},{kid:'rotated'});
  assert.equal((await req('/library',rotated)).status,200);
  hold.resolve();
  assert.equal((await slow).status,200);
  assert.equal((await req('/library',rotated)).status,200);
  assert.equal(calls,2);
});
test('a failed early refresh preserves valid keys but expired keys never authenticate',async t=>{
  let ms=now*1000,available=true;
  t.mock.method(Date,'now',()=>ms);
  const req=makeWorker(async()=>available?Response.json({keys:[jwk]}):new Response(null,{status:503}));
  const jwt=token({exp:now+600});
  assert.equal((await req('/library',jwt)).status,200);
  available=false;ms+=61000;
  assert.equal((await req('/library',token({exp:now+600},{kid:'rotated'}))).status,503);
  assert.equal((await req('/library',jwt)).status,200);
  ms+=240000;
  assert.equal((await req('/library',jwt)).status,503);
  available=true;
  assert.equal((await req('/library',jwt)).status,200);
});
test('loopback demo uses generated isolated accounts, revokes sessions and rejects cross-origin writes',async t=>{
  const demo=await startLocal();
  t.after(()=>demo.close());
  const {origin}=demo;
  assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/);
  const get=(path,headers={})=>fetch(origin+path,{redirect:'manual',headers:{...forged,...headers}});
  for(const path of ['/','/library','/plan','/ride/trail.js','/lab/library.js']){
    const r=await get(path);assert.equal(await r.text(),pages.login);
  }
  assert.equal((await get('/api/me')).status,401);
  assert.equal((await get('/login.css')).headers.get('Content-Type'),'text/css; charset=utf-8');
  assert.match(await (await get('/login')).text(),/Rider A/);
  assert.equal((await get('/login')).headers.get('Referrer-Policy'),'same-origin');
  const login=async (profile,Origin=origin)=>{
    const r=await fetch(origin+'/login',{method:'POST',redirect:'manual',headers:{Origin},body:new URLSearchParams({profile})});
    if(r.status!==303)return r.status;
    const set=r.headers.get('Set-Cookie');assert.match(set,/HttpOnly; SameSite=Strict/);
    return set.split(';')[0];
  };
  assert.equal(await login('A','https://other.invalid'),403);
  assert.equal(await login('not-a-profile'),400);
  const a=await login('A'),b=await login('B');
  const ha={Cookie:a,'X-Rider-View':await view(await get('/library',{Cookie:a}))};
  const hb={Cookie:b,'X-Rider-View':await view(await get('/library',{Cookie:b}))};
  const external={...ha,'Sec-Fetch-Site':'cross-site','Sec-Fetch-Dest':'document','Sec-Fetch-Mode':'navigate'};
  assert.equal(await (await get('/',external)).text(),pages.login);
  assert.equal((await get('/api/me',external)).status,403);
  assert(ha['X-Rider-View']);assert.notEqual(ha['X-Rider-View'],hb['X-Rider-View']);
  assert.deepEqual(await (await get('/api/me',ha)).json(),{email:'demo-a@example.invalid',requestsEnabled:true});
  const save=Origin=>fetch(origin+'/api/rides',{method:'POST',headers:{...forged,...ha,Origin,'Content-Type':'application/json'},
    body:JSON.stringify({items:[{source:'CSV',sport:'Ride',title:'Test fixture',distance:1600,elapsed:450}]})});
  assert.equal((await save('https://other.invalid')).status,403);
  assert.equal((await save(origin)).status,201);
  assert.equal((await (await get('/api/rides',ha)).json()).items.length,1);
  assert.equal((await (await get('/api/rides',hb)).json()).items.length,0);
  assert.equal((await get('/logout',ha)).status,303);
  assert.equal((await get('/api/rides',ha)).status,401);
  assert.equal((await get('/api/rides',hb)).status,200);
});
