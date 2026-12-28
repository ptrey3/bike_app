import {DatabaseSync} from 'node:sqlite'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {fetchRide} from '../worker/server.js'
const db=new DatabaseSync(':memory:')
db.exec(fs.readFileSync('drizzle/0000_rider_library.sql','utf8').replaceAll('--> statement-breakpoint',''))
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
