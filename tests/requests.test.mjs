import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createWorker} from '../host/worker.mjs';
import {startLocal} from '../host/dev.mjs';
import {pages} from '../build/pages.js';

const origin='https://rides.example.invalid',path='/api/requests';
const record={title:'Café climb',area:'Orange County',note:'A short family lap',consent:true};
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const key={...publicKey.export({format:'jwk'}),kid:'local',use:'sig',alg:'RS256'};
const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
const viewer=async r=>{
  assert.equal(r.status,200);
  const result=(await r.text()).match(/name="viewer" content="([a-f0-9]{64})"/)?.[1];
  assert(result);return result
};
const forged={'x-internal-rider-id':'manager','x-internal-rider-email':'manager@example.invalid',
  'x-internal-course-admin':'true','cf-access-authenticated-user-email':'manager@example.invalid'};

// Exercise the production adapter with locally signed fixtures and a D1 shim.
// No external fetches, files or credentials are used for the database or keys.
function setup(t){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const apply=file=>db.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));
  apply('0000_rider_library.sql');apply('0001_rider_goals.sql');
  db.exec("INSERT INTO rider_goals VALUES ('existing',2100)");
  apply('0002_course_requests.sql');apply('0003_recording_and_garage.sql');
  assert.equal(db.prepare("SELECT seconds FROM rider_goals WHERE owner='existing'").get().seconds,2100);
  const DB={prepare(sql){
    const stmt=db.prepare(sql);
    return {bind(...args){return {first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})}}}
  }};
  const env={COURSE_ADMIN_EMAIL:'manager@example.invalid',ACCESS_HOST:new URL(origin).host,ACCESS_TEAM:'demo',ACCESS_AUD:'a'.repeat(64),DB};
  const worker=createWorker(async()=>Response.json({keys:[key]}));
  async function actor(name){
    const now=Math.floor(Date.now()/1000);
    const claims={type:'app',iss:'https://demo.cloudflareaccess.com',aud:[env.ACCESS_AUD],
      sub:name,email:name+'@example.invalid',iat:now-1,exp:now+300};
    const signed=encode({alg:'RS256',kid:key.kid})+'.'+encode(claims);
    const jwt=signed+'.'+sign('RSA-SHA256',Buffer.from(signed),privateKey).toString('base64url');
    const send=(url,method='GET',body,headers={})=>worker.fetch(new Request(origin+url,{
      method,headers:{...forged,'Cf-Access-Jwt-Assertion':jwt,Origin:origin,'Content-Type':'application/json',...headers},
      body:body===undefined?undefined:JSON.stringify(body)
    }),env);
    const view=await viewer(await send('/requests'));
    const api=async(url=path,method='GET',body,status=200,headers={})=>{
      const response=await send(url,method,body,{'X-Rider-View':view,...headers});
      assert.equal(response.status,status,method+' '+url);
      assert.match(response.headers.get('Cache-Control'),/no-store/);
      return response.json()
    };
    return {api,send,view}
  }
  return {env,actor}
}

test('only the configured signed Access email can review, with rider and origin checks intact',async t=>{
  const {env,actor}=setup(t),manager=await actor('manager'),person=await actor('person');
  for(const route of ['/requests','/journal',path]){
    assert.equal((await manager.send(route,'GET',undefined,{'Cf-Access-Jwt-Assertion':''})).status,401);
  }
  assert.equal(await viewer(await manager.send('/journal')),manager.view);
  const redirect=await person.send('/requests/?tab=mine');
  assert.equal(redirect.headers.get('Location'),'/requests?tab=mine');
  for(const invalid of [undefined,'',true,'manager@example.invalid,person@example.invalid','other@example.invalid']){
    env.COURSE_ADMIN_EMAIL=invalid;
    assert.deepEqual(await manager.api(),{admin:false,enabled:invalid==='other@example.invalid',items:[],queue:[]});
  }
  env.COURSE_ADMIN_EMAIL='  Manager@EXAMPLE.invalid ';
  assert.deepEqual(await manager.api(),{admin:true,enabled:true,items:[],queue:[]});
  assert.deepEqual(await person.api(path+'?admin=true&owner=manager'),{admin:false,enabled:true,items:[],queue:[]});
  assert.deepEqual(await person.api('/api/me'),{email:'person@example.invalid',requestsEnabled:true});
  await person.api(path,'GET',undefined,403,{'X-Rider-View':manager.view});
  for(const headers of [{Origin:''},{Origin:'https://another.invalid'},{'Sec-Fetch-Site':'cross-site'}])
    await person.api(path,'POST',record,403,headers);
  assert.deepEqual((await manager.api()).queue,[]);
});

test('only the shared suggestion reaches review. A rider retains private read and delete rights',async t=>{
  const {actor,env}=setup(t);
  env.COURSE_ADMIN_EMAIL='manager@example.invalid';
  const {api:review}=await actor('manager'),{api:owner}=await actor('cyclist'),{api:other}=await actor('friend');
  const privateRide={sport:'Ride',source:'GPX',title:'Private lap',distance:10,elapsed:30,
    points:[[33,-117,10,0,0],[33.0001,-117,11,30,10]],setup:{notes:'Private notes'}};
  const {result:[ride]}=await owner('/api/rides','POST',{items:[privateRide]},201);
  assert.deepEqual((await review()).queue,[]);
  await review('/api/rides/'+ride.id,'GET',undefined,404);
  const item=await owner(path,'POST',record,201);
  assert.match(item.id,/^[\da-f-]{36}$/);assert.notEqual(item.id,ride.id);
  assert(Number.isSafeInteger(item.created));
  const {title,area,note}=record;
  assert.deepEqual(item,{id:item.id,title,area,note,created:item.created,status:'submitted'});
  const single=path+'/'+item.id;
  assert.deepEqual(await owner(),{admin:false,enabled:true,items:[item],queue:[]});
  assert.deepEqual(await other(),{admin:false,enabled:true,items:[],queue:[]});
  assert.deepEqual(await review(),{admin:true,enabled:true,items:[],queue:[item]});
  for(const actor of [review,other]){
    await actor(single,'GET',undefined,404);
    await actor(single,'DELETE',undefined,404);
  }
  for(const actor of [other,owner])await actor(single,'PATCH',{status:'built'},404);
  for(const invalid of [{status:'done'},{status:'planned',owner:'friend'},{status:'built',note:'edited'},{}])
    await review(single,'PATCH',invalid,400);
  for(const status of ['reviewing','planned','built','submitted']){
    assert.deepEqual(await review(single,'PATCH',{status}),{...item,status});
    assert.deepEqual(await owner(single),{...item,status});
  }
  assert.deepEqual(await owner(single,'DELETE'),{deleted:true});
  await review(single,'PATCH',{status:'planned'},404);
  await owner(single,'DELETE',undefined,404);
  assert.deepEqual((await review()).queue,[]);
  assert.equal((await owner('/api/rides/'+ride.id)).title,privateRide.title);
});

test('submissions require an explicit opt-in, exact field list and bounded plain text',async t=>{
  const {actor}=setup(t),{api}=await actor('friend');
  for(const invalid of [
    {consent:undefined},{consent:'true'},{consent:false},{area:' '},{title:null},{note:[]},
    {title:'\u200b'},{area:'\ud800'},{note:null},
    {title:'t'.repeat(101)},{area:'a'.repeat(101)},{note:'n'.repeat(401)},
    {title:'demo@example.invalid'},{note:'https://example.invalid/file'},{note:'www.example.invalid'},
    {area:'33.12345, -117.67890'},{note:'33.12345\n-117.67890'},
    {rideId:'private'},{owner:'other'},{points:[]},{email:'someone'},{status:'planned'},{admin:true}
  ])await api(path,'POST',{...record,...invalid},400);
  await api(path,'POST',record,400,{'Content-Type':'text/plain'});
  await api(path,'POST',{...record,note:'z'.repeat(8193)},413);
  await api(path,'POST',record,413,{'Content-Length':'9000'});
  await api(path,'PUT',record,405);
  await api(path+'/not-a-request','GET',undefined,404);
  assert.deepEqual((await api()).items,[]);
  const max={title:'T'.repeat(100),area:'A'.repeat(100),note:'N'.repeat(400),consent:true};
  assert.equal((await api(path,'POST',max,201)).note,max.note);
  const clean=await api(path,'POST',{title:'  Lake \n loop ',area:' \u202e California ',consent:true},201);
  assert.equal(clean.title,'Lake loop');assert.equal(clean.area,'California');assert.equal(clean.note,'');
});

test('duplicate detection and the 20-request cap are per rider, with capacity restored on withdrawal',async t=>{
  const {actor,env}=setup(t);
  env.COURSE_ADMIN_EMAIL='manager@example.invalid';
  const {api}=await actor('person'),{api:review}=await actor('manager');
  const submitted=await api(path,'POST',record,201);
  await api(path,'POST',{...record,title:' CAFE\u0301   CLIMB ',area:'ORANGE COUNTY',note:'new note'},409);
  const independent=await review(path,'POST',record,201);
  assert.notEqual(independent.id,submitted.id);
  for(let i=1;i<20;i++)await api(path,'POST',{...record,area:'Area '+i},201);
  const next={...record,area:'Another county'};
  await api(path,'POST',next,429);
  assert.equal((await api()).items.length,20);
  assert.equal((await review()).queue.length,21);
  await api(path+'/'+submitted.id,'DELETE');
  await api(path,'POST',next,201);
});

test('a double submit creates one suggestion and concurrent writes never exceed the cap',async t=>{
  const {actor}=setup(t),{send,api,view}=await actor('person');
  const submit=async data=>(await send(path,'POST',data,{'X-Rider-View':view})).status;
  const duplicate=await Promise.all([submit(record),submit({...record,title:'  CAFÉ CLIMB  '})]);
  assert.deepEqual(duplicate.sort(),[201,409]);
  const statuses=await Promise.all(Array.from({length:20},(_,i)=>submit({...record,area:'District '+i})));
  assert.equal(statuses.filter(s=>s===201).length,19);
  assert.equal(statuses.filter(s=>s===429).length,1);
  assert.equal((await api()).items.length,20);
});

test('loopback Rider A reviews only the explicit suggestion submitted by Rider B',async t=>{
  const demo=await startLocal();t.after(()=>demo.close());
  const url=demo.origin;
  for(const route of ['/journal','/requests'])assert.equal(await (await fetch(url+route)).text(),pages.login);
  assert.equal((await fetch(url+path,{headers:forged})).status,401);
  async function login(profile){
    const res=await fetch(url+'/login',{method:'POST',redirect:'manual',headers:{Origin:url},body:new URLSearchParams({profile})});
    const Cookie=res.headers.get('Set-Cookie').split(';')[0];
    const view=await viewer(await fetch(url+'/requests',{headers:{Cookie}}));
    return async (route=path,method='GET',data,status=200)=>{
      const response=await fetch(url+route,{method,headers:{...forged,Cookie,Origin:url,'X-Rider-View':view,'Content-Type':'application/json'},
        body:data?JSON.stringify(data):undefined});
      assert.equal(response.status,status);return response.json()
    }
  }
  const a=await login('A'),b=await login('B');
  assert.equal((await a()).admin,true);assert.equal((await b()).admin,false);
  const item=await b(path,'POST',record,201);
  assert.deepEqual((await a()).queue,[item]);
  await a(path+'/'+item.id,'PATCH',{status:'reviewing'});
  assert.equal((await b()).items[0].status,'reviewing');
  await b(path+'/'+item.id,'DELETE');
  assert.deepEqual((await a()).queue,[]);
});

test('missing or malformed reviewer disables new submissions and keeps withdrawal available',async t=>{
  const {actor,env}=setup(t),{api}=await actor('friend');
  const item=await api(path,'POST',record,201);
  for(const invalid of [undefined,'',false,'not-an-address','x@y.invalid,other@y.invalid','x@y.invalid;other@y.invalid']){
    env.COURSE_ADMIN_EMAIL=invalid;
    assert.equal((await api('/api/me')).requestsEnabled,false);
    assert.deepEqual(await api(),{enabled:false,admin:false,items:[item],queue:[]});
    const result=await api(path,'POST',{...record,title:'Another'},503);
    assert.match(result.error,/paused/);
  }
  await api(path+'/'+item.id,'DELETE');
  assert.deepEqual((await api()).items,[]);
  env.COURSE_ADMIN_EMAIL='reviewer@example.invalid';
  assert.equal((await api('/api/me')).requestsEnabled,true);
  await api(path,'POST',record,201);
});
