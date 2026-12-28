// Synthetic records only. Run with node --test transfer.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {backups,readBackup,statsCSV,trackGPX,batches,restore,normalizeRide} from '../assets/lab/transfer.js';

const kit={bike:'Trail bike',tires:'Two wheels',bikeKg:11,weightKg:62,kitKg:2.2,frontPsi:14,rearPsi:15,
  frontTravel:120,rearTravel:110,suspension:'Full',windDir:'Calm',wind:0,stops:0,effort:4,weather:'Sunny',
  traffic:'Clear',surface:'Paved',temp:11,terrain:'Rolling',crr:.012,watts:180,course:'Sample',notes:'A\nline',
  custom:[{name:'Test',value:'yes',id:'do-not-export'}],owner:'do-not-export'};
const bike={name:'Blue',setup:kit,id:'do-not-export',version:3};
const ride={title:'A < B & C 🚲',source:'GPX',start:'2023-10-10T10:00:00.000Z',distance:42,elapsed:12,moving:10,
  gain:2,hr:110,power:120,cadence:90,temp:-3,pointCount:3,timed:1,setup:kit,version:4,id:'do-not-export',
  owner:'do-not-export',preview:[[99,99]],providerId:'do-not-export',object:{email:'do-not-export'},
  points:[[0,0,0,0,0,84,0,0],[.000001,.0000001,null,2,0,null,null,null],[.00038,0,2,12,42,105,145.5,101]]};
const {points,...summary}=ride;
const log={...summary,source:'Manual',pointCount:0,timed:0,moving:12,points:[]};
async function snapshot(){
  const files=[];
  for await(const {data,more} of backups([summary,log],[bike],async id=>{
    assert.equal(id,ride.id);return ride
  })){assert.equal(more,false);files.push(JSON.stringify(data))}
  assert.equal(files.length,1);
  return files[0]
}
test('self-contained backup preserves normalized values, no transport metadata',async()=>{
  const text=await snapshot();
  assert(!text.includes('do-not-export'));
  const data=readBackup(text),r=data.rides[0];
  assert.deepEqual(r.points,points);
  assert.equal(r.temp,-3);
  assert.equal(r.sport,'Ride');
  assert.equal(data.rides[1].source,'Manual');
  assert.equal(data.rides[1].moving,12);
  assert.deepEqual(r.setup,data.presets[0].setup);
  assert.deepEqual(r.setup.custom,[{name:'Test',value:'yes'}]);
  for(const [k,v] of Object.entries(kit))if(!['owner','custom'].includes(k))assert.equal(r.setup[k],v);
  assert.deepEqual(readBackup(JSON.stringify(data)),data)
});
test('rejects malformed backup or sample before any writes',async()=>{
  const original=await snapshot();
  for(const mutate of [
    d=>d.version=2,d=>d.owner='bad',d=>d.rides[0].id='opaque',d=>d.rides[0].source='Demo',
    d=>d.rides[0].sport='Running',d=>d.rides[0].start='2024-02-31T00:00:00.000Z',
    d=>d.rides[0].points[0][0]=91,d=>d.rides[0].points[0][1]=-181,d=>d.rides[0].points[1][3]=null,
    d=>d.rides[0].points[1][3]=13,d=>d.rides[0].points[0][4]=.5,d=>d.rides[0].points[2][4]=39,
    d=>d.rides[0].points[0][5]=1,d=>d.rides[0].points[0][6]=-1,d=>d.rides[0].points[0][7]=301,
    d=>d.rides[0].points[0].push('bad'),d=>d.rides[0].points=Array(7501).fill(points[0]),
    d=>d.rides[0].moving=14,d=>d.rides[1].setup.stops=10,d=>d.rides[1].setup.custom[0].value={},
    d=>d.presets[0].setup.bikeKg='NaN',d=>d.presets[0].setup.frontPsi=401,d=>d.presets[0].setup.notes='a'.repeat(3001),
    d=>d.presets[0].setup.custom=Array(17).fill({name:'x',value:'y'}),d=>d.presets[0].setup.unexpected=10,
    d=>d.presets[0].name='',d=>d.rides=Array(2001).fill(log)
  ]){
    const d=JSON.parse(original);mutate(d);
    assert.throws(()=>readBackup(JSON.stringify(d)),String(mutate))
  }
  for(const value of ['bad','[]','{}','null',original.slice(0,-1),original.replace('"rides"', '"__proto__":{},"rides"')])assert.throws(()=>readBackup(value))
});
test('GPX encodes the track, timestamps, sensor zeroes and XML metacharacters',()=>{
  const xml=trackGPX(ride);
  assert(!xml.includes('do-not-export')&&!xml.includes('Trail bike'));
  assert(xml.includes('A &lt; B &amp; C 🚲'));
  assert(xml.includes('lon="0.0000001"'));
  assert(xml.includes('<ele>0</ele>'));
  assert(xml.includes('<gpxtpx:cad>0</gpxtpx:cad>'));
  assert(xml.includes('<gpxtpx:hr>84</gpxtpx:hr>'));
  assert(xml.includes('<ride:power>0</ride:power>'));
  assert(xml.includes('<ride:power>145.5</ride:power>'));
  assert(xml.includes('2023-10-10T10:00:12.000Z'));
  assert.equal(xml.match(/<trkpt /g).length,3);
  assert.equal(xml.match(/<ele>/g).length,2);
  assert.throws(()=>trackGPX(log));
  const route={...ride,start:null,elapsed:null,moving:null,timed:0,points:points.map(p=>p.with(3,null))};
  assert(!trackGPX(route).includes('<time>'));
  assert(!trackGPX({...ride,start:null}).includes('<time>'));
  const alt=trackGPX({...ride,points:points.map(p=>p.with(7,290))});
  assert(alt.includes('<ride:cad>290</ride:cad>'))
});
test('CSV quotes untrusted fields and leaves measured numeric values alone',()=>{
  const text=statsCSV([{...summary,title:'=1+2',setup:{...kit,notes:'a",b\n2',custom:[{name:'＠test',value:'+text'}]}}],
    [{...bike,name:'\t-1'}]);
  assert(!text.includes('do-not-export'));
  assert.equal(text.split('\r\n').length,4);
  for(const value of ["'=1+2","'＠test","'+text","' -1",'a"",b 2','-3'])assert(text.includes('"'+value+'"'));
  assert(text.includes('"front_psi"')&&text.includes('"rider_kg"')&&text.includes('"avg_power_w"'))
});
test('stale, missing or aborted reads do not produce a partial backup',async()=>{
  await assert.rejects(backups([summary],[],async()=>({...ride,version:5})).next());
  await assert.rejects(backups([summary],[],async()=>summary).next());
  await assert.rejects(backups([summary],[],async()=>{throw Error('offline')}).next());
  assert((await backups([summary],[],async()=>ride,()=>{},()=>false).next()).done)
});
test('every backup part restores independently',async()=>{
  const parts=[];
  for await(const {data,more} of backups(Array(2001).fill(log),[bike]))parts.push([readBackup(JSON.stringify(data)).rides.length,more]);
  assert.deepEqual(parts,[[2000,true],[1,false]]);
  const onlySetup=await backups([],[bike]).next();
  assert.equal(readBackup(JSON.stringify(onlySetup.value.data)).presets.length,1)
});
test('restore uses insert-only requests, capped by bytes and ride count',async()=>{
  const file=readBackup(await snapshot()),manual=file.rides[1];
  const rows=Array(42).fill(manual);
  const data={rides:rows,presets:[file.presets[0],{name:'BLUE',setup:{}},{name:'Old',setup:{}},{name:'Other',setup:{}}]};
  let requests=0;
  const out=await restore(data,{
    presets:[{name:'old'}],saveBatch:async (list,opts)=>{
      assert.deepEqual(opts,{restore:true});assert(list.length<=20);requests++;
      return list.map((_,i)=>({status:i===0?'duplicate':i===1?'skipped':'added'}))
    },api:async (path,verb,payload)=>{
      assert.equal(path,'bikes');assert.equal(verb,'POST');assert.equal(payload.restore,true);
      return payload.name==='Other'?{status:'duplicate'}:{id:'new'}
    }
  });
  assert.equal(requests,3);
  assert.equal(out.rides,36);assert.equal(out.duplicates,3);assert.equal(out.skipped,3);
  assert.equal(out.presets,1);assert.equal(out.conflicts,3);
  assert.equal(out.left+out.unknown,0);assert.equal(out.interrupted,false);
  const big=normalizeRide({...ride,pointCount:7500,points:Array.from({length:7500},(_,i)=>i===7499?points[2]:points[0])});
  const chunks=[...batches(Array(20).fill(big))];assert(chunks.length>1);
  for(const items of chunks)assert(Buffer.byteLength(JSON.stringify({items,restore:true}))<=1490000)
});
test('unconfirmed, rejected and unattempted records stay separate',async()=>{
  const file=readBackup(await snapshot());
  const data={rides:Array(42).fill(file.rides[1]),presets:file.presets};
  let requests=0;
  const saveBatch=async list=>{if(requests++)throw Error('offline');return list.map(()=>({status:'added'}))};
  const out=await restore(data,{saveBatch});
  assert.equal(out.rides,20);assert.equal(out.unknown,20);assert.equal(out.left,3);assert(out.interrupted);
  const cancelled=await restore(data,{active:()=>false,saveBatch});
  assert.equal(cancelled.left,43);assert.equal(cancelled.unknown,0);assert.equal(requests,2);
  const unexpected=await restore(file,{saveBatch:async()=>[{status:'added'},{}]});
  assert.equal(unexpected.rides,1);assert.equal(unexpected.unknown,1);assert.equal(unexpected.left,1);
  const noResponse=await restore(file,{saveBatch:async()=>[]});
  assert.equal(noResponse.unknown,2);assert.equal(noResponse.left,1)
});
test('every named transfer control is present in the mounted dialog markup',async()=>{
  const {mountTransfer}=await import('../assets/lab/transfer.js');
  const root={};
  const mounted=new Error('captured');
  Object.defineProperty(root,'firstElementChild',{get(){throw mounted}});
  assert.throws(()=>mountTransfer(root,{}),e=>e===mounted);
  for(const [,name] of String(mountTransfer).matchAll(/\bget\('([a-z]+)'\)/g)){
    assert.match(root.innerHTML,new RegExp('data-'+name+'(?=[\\s=>])'),'missing transfer control '+name);
  }
});
