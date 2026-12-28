import {DatabaseSync} from 'node:sqlite'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {fetchRide} from '../worker/server.js'
const db=new DatabaseSync(':memory:')
for(const filename of fs.readdirSync('drizzle').filter(n=>/^\d+_[\w-]+\.sql$/.test(n)).sort()){
 db.exec(fs.readFileSync('drizzle/'+filename,'utf8').replaceAll('--> statement-breakpoint',''))
}
const DB={prepare(sql){return {bind(...args){const s=db.prepare(sql);return {first:()=>s.get(...args),all:()=>({results:s.all(...args)}),run:()=>({meta:s.run(...args)})}}}}}
const url='https://example.test'
const pages={ride:'ride __VIEWER__',library:'library __VIEWER__',login:'Sign in',assets:{'../assets/ride/trail.js':'illustration'}}
const req=async(user,path,method='GET',data,headers={})=>{
  const h={...(user?{'x-internal-rider-id':user,'x-internal-rider-email':user+'@site.test'}:{}),...(method!=='GET'?{Origin:url,'Content-Type':'application/json'}:{}),...headers}
  const r=await fetchRide(new Request(url+path,{method,headers:h,body:data?JSON.stringify(data):null}),{DB},pages)
  assert(r.headers.get('cache-control').includes('no-store'))
  return {status:r.status,value:r.status===302?null:r.headers.get('content-type').startsWith('text/')?await r.text():await r.json()}
}
const actor=async u=>{const hash=(await req(u,'/')).value.split(' ')[1];return(path,method,data,h)=>req(u,path,method,data,{'x-rider-view':hash,...h})}
const a=await actor('a'),b=await actor('b')
const record={title:'Morning <img src=x> & lap',sport:'Ride',distance:2000,elapsed:500,moving:470,source:'CSV',start:'2026-01-10T07:10:00Z',owner:'b',notes:'dropped',setup:{bike:'Raven',custom:[{name:'Fork',value:'10'}]}}
const gps={...record,source:'GPX',start:'2026-01-10T07:10:05Z',points:[[34,-118,32,0,0],[34.01,-118,41,250,1000],[34,-118,32,500,2000]]}
test('gating, authentication and request protections',async()=>{
 for(const path of ['/','/library','/ride/trail.js','/plan','/compare','/garage','/lab/import.js'])assert.equal((await req(null,path)).value,'Sign in')
 for (const path of ['/api/rides','/api/bikes','/api/me'])for(const m of ['GET','PATCH','DELETE','POST'])assert.equal((await req(null,path,m)).status,401)
 assert.equal((await req(null,'/api/rides','GET',null,{'x-internal-rider-id':'a'})).status,401)
 assert.equal((await req('b','/api/rides')).status,403)
 assert.equal((await a('/api/rides','GET',null,{'x-internal-rider-id':'b'})).status,403)
 assert.equal((await a('/api/rides','POST',{items:[gps]},{Origin:'https://other.test'})).status,403)
 assert.equal((await a('/api/rides','POST',{items:[gps]},{'Content-Type':'text/plain'})).status,400)
 assert.equal((await b('/ride/trail.js')).value,'illustration')
})
test('each rider can persist, replace and clear one private goal',async()=>{
 const first=await actor('goal-1'),second=await actor('goal-2')
 const path='/api/goal',result=seconds=>({status:200,value:{seconds}})
 assert.deepEqual(await first(path),result(null))
 assert.deepEqual(await first(path,'PUT',{seconds:600,owner:'goal-2'}),result(600))
 assert.deepEqual(await second(path+'?owner=goal-1'),result(null))
 assert.deepEqual(await second(path,'PUT',{seconds:4410}),result(4410))
 const reopened=await actor('goal-1')
 assert.deepEqual(await reopened(path),result(600))
 assert.deepEqual(await reopened(path,'PUT',{seconds:86400}),result(86400))
 assert.deepEqual(await first(path),result(86400))
 assert.deepEqual(await second(path),result(4410))
 assert.deepEqual(await first(path+'?owner=goal-2','DELETE'),result(null))
 assert.deepEqual(await first(path),result(null))
 assert.deepEqual(await first(path,'DELETE'),result(null))
 assert.deepEqual(await second(path),result(4410))
})

test('goal writes enforce the viewer, origin, method and whole-second range',async()=>{
 const path='/api/goal',user=await actor('goal-3')
 const valid={seconds:3600}
 assert.equal((await user(path,'PUT',valid)).status,200)
 for(const method of ['GET','PUT','DELETE']){
   const data=method==='PUT'?{seconds:4000}:undefined
   assert.equal((await req(null,path,method,data)).status,401)
   assert.equal((await req('goal-3',path,method,data)).status,403)
   assert.equal((await user(path,method,data,{Origin:'https://other.test'})).status,403)
   assert.equal((await user(path,method,data,{'Sec-Fetch-Site':'cross-site'})).status,403)
 }
 for(const method of ['POST','PATCH'])assert.equal((await user(path,method,valid)).status,405)
 for(const seconds of [null,undefined,true,'600',599,600.5,86401,[],{}]){
   assert.equal((await user(path,'PUT',{seconds})).status,400)
 }
 assert.equal((await user(path,'PUT',valid,{'Content-Type':'text/plain'})).status,400)
 assert.equal((await user(path,'PUT')).status,413)
 assert.deepEqual((await user(path)).value,valid)
})

test('two isolated riders, richer duplicate, versioning and deletion',async()=>{
 const resp=await a('/api/rides','POST',{items:[record,gps,gps]})
 assert.equal(resp.status,201);assert.deepEqual(resp.value.result.map(r=>r.status),['added','upgraded','duplicate'])
 const id=resp.value.result[0].id, path='/api/rides/'+id
 assert.equal((await b(path)).status,404)
 assert.equal((await b('/api/rides?owner=a')).value.items.length,0)
 assert.equal((await b(path,'PATCH',{version:2,title:'Other',setup:{}})).status,409)
 assert.equal((await b(path+'?version=2','DELETE')).status,404)
 const r=(await a(path)).value;assert.equal(r.setup.bike,'Raven');assert.equal(r.points.length,3);assert.equal(r.source,'GPX');assert.equal(r.version,2)
 assert(!('owner'in r));assert(!('points'in(await a('/api/rides')).value.items[0]))
 const change={title:'Laguna',setup:{weightKg:68,frontPsi:22,notes:'Easy lap'},version:2}
 assert.equal((await a(path,'PATCH',change)).value.version,3)
 assert.equal((await a(path,'PATCH',change)).status,409)
 assert.equal((await a(path)).value.setup.weightKg,68)
 assert.equal((await b('/api/rides','POST',{items:[gps]})).value.result[0].status,'added')
 assert.equal((await a(path+'?version=3','DELETE')).status,200)
 assert.equal((await a(path)).status,404)
 assert.equal((await b('/api/rides')).value.items.length,1)
})
test('presets isolated and input guarded',async()=>{
 const preset={name:'Bike 1',setup:{bike:'Trail',frontPsi:21,rearPsi:25,tires:'2.4',weightKg:70}}
 const id=(await a('/api/bikes','POST',preset)).value.id,p='/api/bikes/'+id
 assert.equal((await b(p)).status,404);assert.equal((await b('/api/bikes')).value.items.length,0)
 assert.equal((await b(p,'PATCH',{...preset,version:1})).status,409)
 assert.equal((await b(p+'?version=1','DELETE')).status,404)
 assert.equal((await a(p,'PATCH',{...preset,name:'Revised',version:1})).status,200)
 assert.equal((await a(p)).value.name,'Revised')
 assert.equal((await a(p+'?version=2','DELETE')).status,200)
 const items=[{...record,distance:-1},{...gps,points:[[100,0,0,1,0],[0,0,0,9,2000]]},{...gps,sport:'Walk'},{...gps,setup:{weightKg:'very heavy'}}]
 assert((await a('/api/rides','POST',{items})).value.result.every(r=>r.status==='skipped'))
})
test('manual edits update moving time but never change recorded timing',async()=>{
 for(const source of ['Manual','FIT']){
   const start=source==='Manual'?'2026-02-04T07:30:00Z':'2026-02-05T07:30:00Z';
   const add=await a('/api/rides','POST',{items:[{...record,elapsed:1200,moving:900,start,source,setup:{stops:5}}]});
   const p='/api/rides/'+add.value.result[0].id;
   const edit=(stops,version)=>a(p,'PATCH',{version,title:'Commute',setup:{stops}});
   assert.equal((await edit(10,1)).status,200);
   assert.equal((await a(p)).value.moving,source==='Manual'?600:900);
   if(source==='Manual')assert.equal((await edit(21,2)).status,400)
 }
 assert.equal((await a('/plan/')).status,302)
});

test('restore inserts new GPS data but never upgrades a matching saved summary',async()=>{
 const first=await actor('restore-rides-1'),second=await actor('restore-rides-2')
 const summary={...record,title:'Keep this summary',setup:{bike:'Original',notes:'Keep me'}}
 const richer={...gps,title:'Imported GPS',setup:{bike:'Different'},power:180}
 const other={...richer,start:'2026-01-11T07:10:00Z'}
 const initial=(await first('/api/rides','POST',{items:[summary]})).value.result[0]
 const path='/api/rides/'+initial.id
 const before=(await first(path)).value
 assert.equal(before.source,'CSV');assert.equal(before.version,1);assert.deepEqual(before.points,[])
 const insert=(user,items)=>user('/api/rides','POST',{restore:true,items})
 // The GPS start is five seconds later. Exercise the nearby-start match too.
 const response=await insert(first,[summary,richer,other,other])
 assert.equal(response.status,201)
 const rows=response.value.result
 assert.deepEqual(rows.map(r=>r.status),['duplicate','duplicate','added','duplicate'])
 assert.equal(rows[0].id,initial.id);assert.equal(rows[1].id,initial.id)
 assert.equal(rows[2].id,rows[3].id);assert.notEqual(rows[2].id,initial.id)
 assert.deepEqual((await first(path)).value,before)
 const gpsPath='/api/rides/'+rows[2].id
 const saved=(await first(gpsPath)).value
 assert.equal(saved.timed,1);assert.equal(saved.pointCount,3);assert.equal(saved.power,180)
 assert.equal((await insert(first,[other])).value.result[0].status,'duplicate')
 assert.deepEqual((await first(gpsPath)).value,saved)
 assert.equal((await first('/api/rides')).value.items.length,2)
 const independent=(await insert(second,[richer,other])).value.result
 assert.deepEqual(independent.map(r=>r.status),['added','added'])
 assert.equal((await second(path)).status,404)
 assert.equal((await first('/api/rides/'+independent[0].id)).status,404)
 assert.deepEqual((await first(path)).value,before)
})

test('restore matches trimmed case-insensitive setup names within one account',async()=>{
 const first=await actor('restore-kits-1'),second=await actor('restore-kits-2')
 const kit={name:'Trail One',setup:{bike:'Original',frontPsi:18,notes:'Preserve this setup'}}
 const conflict={name:'  tRAIL oNe  ',setup:{bike:'Replacement',frontPsi:31},restore:true}
 const original=await first('/api/bikes','POST',kit)
 const path='/api/bikes/'+original.value.id,before=(await first(path)).value
 const response=await first('/api/bikes','POST',conflict)
 assert.equal(response.status,200);assert.deepEqual(response.value,{status:'duplicate'})
 assert.deepEqual((await first(path)).value,before)
 assert.equal((await first('/api/bikes')).value.items.length,1)
 const other=await second('/api/bikes','POST',conflict)
 assert.equal(other.status,201);assert.ok(other.value.id);assert.notEqual(other.value.id,original.value.id)
 assert.equal((await second(path)).status,404)
 const copied=(await second('/api/bikes/'+other.value.id)).value
 assert.equal(copied.name,'tRAIL oNe');assert.deepEqual(copied.setup,conflict.setup)
 assert.equal((await second('/api/bikes','POST',{...kit,restore:true})).value.status,'duplicate')
 assert.equal((await second('/api/bikes')).value.items.length,1)
 assert.deepEqual((await second('/api/bikes/'+other.value.id)).value,copied)
})

test('setup restore matches Unicode case and equivalent spellings beyond one page',async()=>{
 const owner='restore-unicode',first=await actor(owner),second=await actor('restore-unicode-other')
 const seed=db.prepare('INSERT INTO bikes(owner,id,name,setup) VALUES (?,?,?,?)')
 for(let i=0;i<251;i++)seed.run(owner,'00000000-0000-4000-8000-'+String(i).padStart(12,'0'),'Kit '+i,'{}')
 const id='ffffffff-ffff-4fff-8fff-ffffffffffff'
 seed.run(owner,id,'Café',JSON.stringify({bike:'Original'}))
 const before=(await first('/api/bikes/'+id)).value
 const insert=(user,name)=>user('/api/bikes','POST',{name,setup:{bike:'Imported'},restore:true})
 for(const name of ['  CAFÉ  ','Cafe\u0301','CAFE\u0301']){
   const result=await insert(first,name)
   assert.equal(result.status,200)
   assert.deepEqual(result.value,{status:'duplicate'})
 }
 assert.deepEqual((await first('/api/bikes/'+id)).value,before)
 assert.equal((await insert(first,'Cafe')).status,201)
 assert.equal((await insert(second,'CAFÉ')).status,201)
 assert.equal((await second('/api/bikes')).value.items.length,1)
})

test('a library backup restores saved samples and setups exactly once across accounts',async()=>{
 const {backups,readBackup,restore}=await import('../assets/lab/transfer.js')
 const source=await actor('restore-source'),target=await actor('restore-target')
 const points=[[34,-118,32,0,0,88,0,0],[34.01,-118,null,250,1000,null,null,null],[34,-118,32,500,2000,125,165,84]]
 const ride={...gps,points,setup:{bike:'Test bike',custom:[{name:'Fork',value:'8 clicks'}]}}
 const preset={name:'Test kit',setup:{frontPsi:21,notes:'Synthetic example'}}
 await source('/api/rides','POST',{items:[ride]})
 await source('/api/bikes','POST',preset)
 const list=async(user,key)=>(await user('/api/'+key)).value.items
 const rides=await list(source,'rides'),presets=await list(source,'bikes')
 const load=async id=>(await source('/api/rides/'+id)).value
 const {value}=await backups(rides,presets,load).next()
 const data=readBackup(JSON.stringify(value.data))
 const api=async(key,method,body)=>(await target('/api/'+key,method,body)).value
 const saveBatch=async(items,options)=>(await api('rides','POST',{items,...options})).result
 const added=await restore(data,{api,saveBatch})
 assert.equal(added.rides,1);assert.equal(added.presets,1);assert.equal(added.interrupted,false)
 // Retry without a cached setup list to exercise both server-side safeguards.
 const retried=await restore(data,{api,saveBatch})
 assert.equal(retried.duplicates,1);assert.equal(retried.conflicts,1)
 assert.equal(retried.rides+retried.presets+retried.unknown+retried.left,0)
 const copies=await list(target,'rides'),kits=await list(target,'bikes')
 assert.equal(copies.length,1);assert.equal(kits.length,1)
 assert.notEqual(copies[0].id,rides[0].id);assert.notEqual(kits[0].id,presets[0].id)
 const saved=(await target('/api/rides/'+copies[0].id)).value
 assert.deepEqual(saved.points,points);assert.deepEqual(saved.setup,ride.setup)
 assert.deepEqual(kits[0].setup,preset.setup);assert.equal(saved.version,1);assert.equal(kits[0].version,1)
})

test('GPS upgrade fills missing preset fields and protects snapshots, including zero values',async()=>{
 const incoming={bike:'Gravel',frontPsi:30,rearPsi:33,tires:'42 mm'};
 for(const [status,old,expected] of [
   ['applied',{},incoming],
   ['partial',{frontPsi:0,custom:[{name:'Fuel',value:'Banana'}]},{...incoming,frontPsi:0}],
   ['skipped',{bike:'Road',frontPsi:88},{bike:'Road',frontPsi:88}]
 ]){
   const user=await actor('preset-'+status);
   const add=async item=>(await user('/api/rides','POST',{items:[item]})).value.result[0];
   const saved={...old,notes:'Wet',weather:'Rain',wind:0};
   const {id}=await add({...record,setup:saved});
   const result=await add({...gps,preset:true,setup:{...incoming,notes:'Ignore me',weather:'Sunny',effort:10}});
   assert.deepEqual(result,{id,status:'upgraded',equipment:status});
   const actual=(await user('/api/rides/'+id)).value;
   assert.equal(actual.pointCount,3);
   assert.deepEqual(actual.setup,{...saved,...expected});
 }
});

test('one normalized name per owner for new, concurrent, renamed and legacy setups',async()=>{
 const user=await actor('names'),other=await actor('names-other');
 const create=(name,write=user)=>write('/api/bikes','POST',{name,setup:{frontPsi:24}});
 const responses=await Promise.all([create('Race  CAFÉ'),create(' race cafe\u0301 ')]);
 assert.deepEqual(responses.map(r=>r.status).sort(),[201,409]);
 assert.equal((await create('RACE café',other)).status,201);
 const kit=(await create('Bike B')).value;
 const rename=name=>user('/api/bikes/'+kit.id,'PATCH',{name,version:1,setup:{frontPsi:18}});
 assert.equal((await rename('Race Café')).status,409);
 assert.equal((await user('/api/bikes/'+kit.id)).value.name,'Bike B');
 assert.equal((await rename('bike b')).status,200);
 db.prepare('INSERT INTO bikes(owner,id,name,setup) VALUES (?,?,?,?)').run('names','legacy','Winter   bike','{}');
 assert.equal((await create('Winter bike')).status,409);
 assert.equal((await user('/api/bikes','POST',{name:'Winter Bike',restore:true,setup:{}})).value.status,'duplicate');
});

test('an incomplete recording survives backups and a later CSV clock without becoming a course',async()=>{
 const {normalizeRide,readBackup}=await import('../assets/lab/transfer.js');
 const {isCourse}=await import('../assets/lab/journal.js');
 const user=await actor('recorded-activity');
 const add=async item=>(await user('/api/rides','POST',{items:[item]})).value.result[0];
 const data={...record,source:'TCX',recorded:true,elapsed:null,moving:null,cadence:85,
   points:[[34,-118,20,null,0],[34.01,-118,20,null,1000],[34,-118,20,null,2000]],setup:{notes:'Lunch'}};
 const {id}=await add(data),url='/api/rides/'+id;
 const before=(await user(url)).value;
 assert.equal(before.recorded,true);assert(!isCourse(before));assert.equal(before.timed,0);
 const portable=normalizeRide(before);
 const parsed=readBackup(JSON.stringify({format:'fullerton-loop-library',version:1,rides:[portable],presets:[]}));
 assert.equal(parsed.rides[0].recorded,true);
 assert.equal((await add({...record,setup:{bike:'Blue'}})).status,'upgraded');
 const after=(await user(url)).value;
 assert.equal(after.elapsed,record.elapsed);assert.equal(after.cadence,85);assert.equal(after.setup.notes,'Lunch');
 assert.equal(after.setup.bike,'Blue');assert.deepEqual(after.points,before.points);assert(!after.recorded);
});

test('preview and GPX export split a discontinuous course and leave stops intact',async()=>{
 const {trackGPX}=await import('../assets/lab/transfer.js');
 const user=await actor('segments');
 const item={source:'GPX',title:'Two flats',sport:'Ride',distance:222,
  points:[[33,-117,100,null,0],[33.001,-117,100,null,111],[33.001,-117,100,null,111],[33.15,-117,200,null,111],[33.151,-117,200,null,222]]};
 const {id}=(await user('/api/rides','POST',{items:[item]})).value.result[0];
 const result=(await user('/api/rides/'+id)).value;
 assert.deepEqual(result.preview.map(p=>p.length),[2,2,2,3,2]);assert.equal(result.preview[3][2],1);
 assert.equal(trackGPX(result).match(/<trkseg>/g).length,2);
 // Before move markers the same course had a coordinate-only preview.
 const legacy=JSON.stringify(result.preview.map(p=>p.slice(0,2)));
 const {createHash}=await import('node:crypto');
 const fingerprint=createHash('sha256').update(JSON.stringify([222,legacy,null,null])).digest('hex');
 db.prepare('UPDATE rides SET preview=?,fingerprint=? WHERE id=?').run(legacy,fingerprint,id);
 assert.deepEqual((await user('/api/rides','POST',{items:[item]})).value.result,[{id,status:'duplicate'}]);
});
