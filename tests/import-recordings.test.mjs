import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {importFiles} from '../assets/lab/import.js';
import {mountImport} from '../assets/lab/review.js';
import {statsCSV} from '../assets/lab/transfer.js';

// Exercise the browser reader and both review passes using in-memory fixtures.
class XmlNode {
  constructor([name,attrs,text,nodes]){
    this.localName=name;this.textContent=text;this.getAttribute=k=>attrs[k]??null;
    this.children=nodes.map(child=>new XmlNode(child));
  }
}
global.DOMParser=class {
  parseFromString(input){
    const xml=spawnSync('python3',['-B','-c',[
      'import sys, json, xml.etree.ElementTree as E',
      'def node(e): return [e.tag,e.attrib,e.text or "",list(map(node,e))]',
      'print(json.dumps(node(E.fromstring(sys.stdin.buffer.read()))))'
    ].join('\n')],{input,encoding:'utf8',maxBuffer:8*1024*1024});
    assert.equal(xml.status,0,xml.stderr);
    return {documentElement:new XmlNode(JSON.parse(xml.stdout)),getElementsByTagNameNS:()=>[]};
  }
};
const file=(name,data)=>new File([data],name);
const read=(...files)=>Array.fromAsync(importFiles(files));
const start='2026-01-10T09:00:00.000Z';
const summary=(name,date=start)=>file('activities.csv',
  'Activity Type,Activity Date,Title,Filename,Distance (m),Elapsed Time,Activity Gear\n'+
  'Ride,'+date+',Blue loop,activities/'+name+',500,90,Blue bike');
const positions=[0,1,2].map(i=>'<Trackpoint><Position><LatitudeDegrees>33.'+i+
  '</LatitudeDegrees><LongitudeDegrees>-117</LongitudeDegrees></Position>'+
  '<DistanceMeters>0</DistanceMeters><Cadence>85</Cadence></Trackpoint>').join('');
const activity='<Activity Sport="Biking"><Lap StartTime="'+start+'"><DistanceMeters>500</DistanceMeters>'+
  '<Track>'+positions+'</Track></Lap></Activity>';
const tcx=(body=activity)=>file('test.tcx','<TrainingCenterDatabase><Activities>'+body+'</Activities></TrainingCenterDatabase>');

function fit(type=4){
  const bytes=[],u32=n=>[n&255,(n>>>8)&255,(n>>>16)&255,n>>>24];
  const sc=d=>u32(Math.round(d*2**31/180));
  function define(local,kind,fields){bytes.push(64+local,0,0,kind,0,fields.length,...fields.flat())}
  define(0,0,[[0,1,0]]);bytes.push(0,type);
  define(1,20,[[0,4,133],[1,4,133],[4,1,2],[5,4,134]]);
  for(let i=0;i<3;i++)bytes.push(1,...sc(33+i*.001),...sc(-117),85,...u32(i*25000));
  define(2,18,[[2,4,134],[5,1,0],[7,4,134],[9,4,134]]);
  bytes.push(2,...u32(Date.parse(start)/1000-631065600),2,...u32(0),...u32(50000));
  const b=Buffer.from([12,32,0,0,...u32(bytes.length),...Buffer.from('.FIT'),...bytes,0,0]);
  let crc=0;
  for(const value of b.subarray(0,-2)){
    crc^=value;
    for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xa001:0);
  }
  b.writeUInt16LE(crc,b.length-2);
  return file('test.fit',b);
}

class UI {
  children=[];events={};text='';classList={add(){}};
  constructor(tag){this.tag=tag}
  set textContent(t){this.text=t;this.children=[]}
  get textContent(){return this.text+this.children.map(n=>n.textContent).join(' ')}
  get lastElementChild(){return this.children.at(-1)}
  append(...nodes){this.children.push(...nodes)}
  replaceChildren(...nodes){this.children=nodes}
  addEventListener(k,fn){this.events[k]=fn}
  setAttribute(k,v){this[k]=v}
  focus(){}
  all(tag){return [this,...this.children.flatMap(n=>n.all(tag))].filter(n=>n.tag===tag)}
  change(v){this.value=v;this.checked=v;this.events.change()}
  async button(label){
    for(let i=0;i<250;i++){
      const b=this.all('button').find(b=>b.textContent===label);
      if(b)return b;
      await new Promise(resolve=>setTimeout(resolve,10));
    }
    assert.fail('Missing '+label+' in '+this.textContent);
  }
}
global.document={createElement:tag=>new UI(tag)};
async function review(files,count,results,setup){
  const root=new UI('div'),saved=[];
  mountImport(root,{files,presets:setup?[{name:'Garage A',setup}]:[],
    saveBatch:async items=>{saved.push(...items);return results||items.map(()=>({status:'added',id:'a'}))}});
  const save=await root.button('Save '+count);
  const preview=root.textContent;
  if(setup)root.all('select').find(s=>s.textContent.includes('Garage A')).change('0');
  root.all('input').at(-1).change(true);
  assert.equal(save.disabled,false);save.events.click();
  await root.button(count==='1 ride'?'View ride':'My rides');
  return {preview,saved,summary:root.textContent};
}

for(const source of ['TCX','FIT'])test(source+' preserves an incomplete activity through review with or without a CSV clock',async()=>{
  const original=source==='TCX'?tcx():fit();
  for(const paired of [false,true]){
    const files=paired?[original,summary(original.name)]:[original];
    const {preview,saved}=await review(files,'1 ride');
    assert.equal(saved.length,1);
    const [r]=saved;
    assert.equal(r.source,source);assert.equal(r.start,start);assert.equal(r.cadence,85);
    assert.equal(r.distance,500);assert.equal(r.points.length,3);
    assert(r.points.every(p=>p[3]===null&&p[7]===85));
    if(paired){
      assert.equal(r.elapsed,90);assert.equal(r.bike,'Blue bike');assert.equal(r.recorded,undefined);
      assert.match(preview,/GPS without point times/);
    }else{
      assert.equal(r.recorded,true);assert.equal(r.elapsed,undefined);
      assert.match(preview,/Recorded ride/);
    }
  }
});
test('real planned FIT stays separate and a mismatched date cannot supply a session clock',async()=>{
  const [course,csv]=await read(fit(6),summary('test.fit'));
  assert(!course.ride.recorded&&!course.ride.start&&!course.ride.cadence);
  assert.equal(csv.ride.source,'CSV');
  const [activity,other]=await read(tcx(),summary('test.tcx','2026-01-11T09:00:00Z'));
  assert.equal(activity.ride.recorded,true);assert.equal(other.ride.source,'CSV');
});
test('skipped entries leave matching metadata available to the next ride or standalone summary',async()=>{
  const run=activity.replace('Biking','Running');
  for(const [input,source] of [[run+activity,'TCX'],[run,'CSV']]){
    const rows=await read(tcx(input),summary('test.tcx'));
    assert.equal(rows.length,2);assert(rows[0].skipped);
    assert.equal(rows[1].ride.source,source);assert.equal(rows[1].ride.bike,'Blue bike');
  }
});
test('spreadsheet course rows cannot come back as undated ride summaries',async()=>{
  const c={title:'Lake',source:'GPX',distance:3000,pointCount:3,setup:{}};
  const text=statsCSV([c,{...c,title:'Incomplete',source:'TCX',recorded:true},{...c,title:'Complete',elapsed:600}]);
  assert.match(text,/"Course","Lake","Course"/);
  assert.match(text,/"Ride","Incomplete","Ride"/);
  const rows=await read(file('stats.csv',text));
  assert.equal(rows.length,3);assert.match(rows[0].skipped,/JSON.*GPX/);
  assert.equal(rows[1].ride.title,'Incomplete');assert.equal(rows[2].ride.elapsed,600);
});
test('the review sends the preset flag only for eligible rides and reports protected equipment',async()=>{
  const csv=file('rides.csv','Activity Type,Title,Distance,Time,Activity Gear\n'+
    'Ride,First,1,60,\nRide,Second,2,120,\nRide,Third,3,180,\nRide,Fourth,4,240,Green bike');
  const statuses=['skipped','partial','applied',undefined].map((equipment,i)=>({id:String(i),status:'upgraded',equipment}));
  const {saved,summary}=await review([csv],'4 rides',statuses,{bike:'Blue bike',frontPsi:30});
  assert.deepEqual(saved.map(r=>r.preset),[true,true,true,undefined]);
  assert.match(summary,/Garage setup skipped for 1 ride/);assert.match(summary,/partly applied to 1 ride/);
  assert.match(summary,/First · Setup skipped/);assert.match(summary,/Second · Partly applied/);
  assert.doesNotMatch(summary,/Third|Fourth/);
});
test('the 7,500-point limit keeps both GPS gap endpoints ahead of frequent stops',async()=>{
  const segment=(offset,n)=>'<trkseg>'+Array.from({length:n},(_,i)=>
    '<trkpt lat="'+offset+'" lon="'+(-117+Math.floor(i/2)*.00002)+'"><ele>'+offset*100+'</ele></trkpt>').join('')+'</trkseg>';
  const [{ride}]=await read(file('gap.gpx','<gpx><trk><type>Ride</type>'+segment(33,4129)+segment(34,4700)+'</trk></gpx>'));
  assert.equal(ride.points.length,7500);assert.equal(ride.gain,0);
  const i=ride.points.findIndex(p=>p[0]===34);
  const a=ride.points[i-1],b=ride.points[i];
  assert.equal(a[1],-117+2064*.00002);assert.equal(b[1],-117);
  assert.equal(a[4],b[4]);
});
