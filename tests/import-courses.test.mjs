import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {examples} from './fixtures/create.mjs';
import {importFiles} from '../assets/lab/import.js';
import {mountImport} from '../assets/lab/review.js';
import {normalizeRide} from '../assets/lab/transfer.js';
import {goalCandidate} from '../assets/lab/goals.js';
import {buildTrends} from '../assets/lab/insights.js';

// Like import.test.mjs, use a real XML reader behind the browser DOM subset.
class XmlElement {
  constructor([name,attrs,text,nodes]){
    this.localName=name;this.attrs=attrs;this.textContent=text;
    this.children=nodes.map(n=>new XmlElement(n));
  }
  getAttribute(k){return this.attrs[k]??null}
}
global.DOMParser=class {
  parseFromString(xml){
    const py=spawnSync('python3',['-B','-c',[
      'import sys, json, xml.etree.ElementTree as E',
      'def parse(e): return [e.tag.split("}")[-1],e.attrib,e.text or "",list(map(parse,e))]',
      'print(json.dumps(parse(E.fromstring(sys.stdin.buffer.read()))))'
    ].join('\n')],{input:xml,encoding:'utf8',timeout:8000});
    assert.equal(py.status,0,py.stderr);
    return {documentElement:new XmlElement(JSON.parse(py.stdout)),getElementsByTagNameNS:()=>[]};
  }
};
const file=(name,data)=>new File([data],name);
const read=(...files)=>Array.fromAsync(importFiles(files));
const time=i=>'2026-01-01T10:0'+i+':00Z';
const gps=(kind,i)=>'<'+kind+' lat="33.'+i+'" lon="-117"><ele>'+(70+i*5)+'</ele><time>'+time(i)+
  '</time><extensions><power>256</power></extensions></'+kind+'>';
const route='<rte><name>Lake course</name><type>Ride</type>'+gps('rtept',0)+gps('rtept',1)+'</rte>';
const track='<trk><name>Saturday ride</name><type>Ride</type><trkseg>'+gps('trkpt',0)+gps('trkpt',1)+'</trkseg></trk>';
const gpx=body=>file('loop.gpx','<gpx xmlns="http://www.topografix.com/GPX/1/1">'+body+'</gpx>');

function assertCourse(r){
  assert.ok(r?.points?.length>=2);
  for(const k of ['elapsed','moving','start','hr','cadence','power','temp','providerId','bike','setup'])
    assert.equal(r[k],undefined,k);
  assert.ok(r.points.every(p=>p.length===8&&p[3]===null&&p.slice(5).every(v=>v===null)));
  assert.equal(r.points[0][4],0);assert.equal(r.points.at(-1)[4],r.distance);
  assert.ok(r.distance>0);
  // Course payload must stay portable with the existing private schema.
  const restored=normalizeRide({...r,setup:{}});
  assert.equal(restored.elapsed,null);assert.equal(restored.start,null);
}

test('GPX route clocks are planning data. Untimed tracks also remain courses beside a real ride',async()=>{
  const rows=await read(gpx(route+track+track.replaceAll(/<time>.*?<\/time>/g,'')));
  assert.equal(rows.length,3);
  assertCourse(rows[0].ride);assert.equal(rows[0].ride.gain,5);
  assert.equal(rows[1].ride.elapsed,60);assert.equal(rows[1].ride.power,256);
  assertCourse(rows[2].ride);
  const trend=buildTrends(rows.map(r=>r.ride));
  assert.equal(trend.excluded,2);assert.equal(trend.current.count,1);
  assert.equal(trend.current.distance.value,rows[1].ride.distance);
});
test('An explicit kilometre unit wins over the imperial fallback for CSV',async()=>{
  const csv=file('rides.csv','Activity Type,Title,Distance (kilometers),Time\nRide,Ridge,12,01:00:00');
  const [item]=await Array.fromAsync(importFiles([csv],{units:'mi'}));
  assert.equal(item.ride.distance,12000);
});
test('A CSV filename cannot inject dates, bike data or sensors into a course',async()=>{
  const csv=file('activities.csv','Activity ID,Activity Date,Activity Type,Activity Name,Filename,Distance,Elapsed Time,Activity Gear\n'+
    '100,2026-01-01T10:00:00Z,Ride,Previous effort,activities/loop.gpx.gz,11,2100,Trail bike');
  const rows=await read(gpx(route),csv);
  assert.equal(rows.length,2);assertCourse(rows[0].ride);
  assert.equal(rows[1].ride.source,'CSV');assert.equal(rows[1].ride.bike,'Trail bike');
  assert.equal(rows[1].ride.elapsed,2100);
});
test('TCX course and activity with the same track use different timing and sensor rules',async()=>{
  const points=[0,1].map(i=>'<Trackpoint><Time>'+time(i)+'</Time><Position><LatitudeDegrees>33.'+i+
    '</LatitudeDegrees><LongitudeDegrees>-117</LongitudeDegrees></Position><AltitudeMeters>'+(40+i*7)+
    '</AltitudeMeters><DistanceMeters>0</DistanceMeters><Cadence>90</Cadence></Trackpoint>').join('');
  const lap='<TotalTimeSeconds>60</TotalTimeSeconds><DistanceMeters>2500</DistanceMeters>';
  const activity='<Activities><Activity Sport="Biking"><Lap StartTime="'+time(0)+'">'+lap+
    '<Track>'+points.replaceAll('<DistanceMeters>0</DistanceMeters>','')+'</Track></Lap></Activity></Activities>';
  const plan='<Course><Name>Plan</Name><Lap>'+lap+'</Lap><Track>'+points+'</Track></Course>';
  const rows=await read(file('routes.tcx','<TrainingCenterDatabase>'+activity+'<Courses>'+plan+
    plan.replaceAll(/<Time>.*?<\/Time>/g,'')+'<Course><Name>Only cues</Name><CoursePoint/></Course></Courses></TrainingCenterDatabase>'));
  assert.equal(rows.length,4);assert.equal(rows[0].ride.cadence,90);assert.equal(rows[0].ride.elapsed,60);
  for(const r of rows.slice(1,3)){
    assertCourse(r.ride);assert.equal(r.ride.distance,2500);assert.equal(r.ride.gain,7);assert.ok(r.ride.unclassified);
  }
  assert.match(rows[3].error,/GPS track/);
});
test('FIT course file type takes precedence over a session, even inside gzip',async()=>{
  const fit=Buffer.from(examples()['standalone.fit']);
  // Change only the synthetic file_id type, then refresh the integrity footer.
  assert.equal(fit[22],4);fit[22]=6;
  let crc=0;
  for(const b of fit.subarray(0,-2)){
    crc^=b;
    for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xa001:0);
  }
  fit.writeUInt16LE(crc,fit.length-2);
  const [out]=await read(file('course.fit.gz',gzipSync(fit)));
  assertCourse(out.ride);assert.equal(out.ride.points.length,101);assert.equal(out.ride.distance,1600);
  const [activity]=await read(file('recording.fit',examples()['standalone.fit']));
  const candidate=r=>goalCandidate({...r,id:'test',timed:r.points[0][3]!=null},{total:1600});
  assert.equal(candidate(activity.ride),true);assert.equal(candidate(out.ride),false);
});

class UI {
  children=[];events={};classList={add(){}};text='';
  constructor(tag){this.tag=tag}
  set textContent(t){this.text=t;this.children=[]}
  get textContent(){return this.text+this.children.map(n=>n.textContent).join(' ')}
  get lastElementChild(){return this.children.at(-1)}
  append(...nodes){this.children.push(...nodes)}
  replaceChildren(...nodes){this.children=nodes}
  addEventListener(k,fn){this.events[k]=fn}
  setAttribute(k,v){this[k]=v}
  focus(){}
  click(){if(!this.disabled)this.events.click()}
  change(v){this.value=v;this.checked=v;this.events.change()}
  all(tag){return [this,...this.children.flatMap(n=>n.all(tag))].filter(n=>n.tag===tag)}
  button(label){return this.all('button').find(n=>n.textContent===label)}
  async ready(label){
    for(let i=0;i<300;i++){
      if(this.button(label))return;
      await new Promise(resolve=>setTimeout(resolve,15));
    }
    assert.fail('Missing '+label+' in '+this.textContent);
  }
}
global.document={createElement:tag=>new UI(tag)};
test('Garage defaults need consent, preserve imported bikes, skip courses and omit private preset notes',async()=>{
  const root=new UI('div'),saved=[];
  const presets=[{name:'Weekend',setup:{bike:'Bike B',tires:'Trail',frontPsi:21,watts:181,kitKg:0,notes:'private',
    weather:'Rain',custom:[{name:'private',value:'private'}]}}];
  const csv=file('rides.csv','Activity Type,Title,Distance,Time,Activity Gear,Average Watts\n'+
    'Ride,Imported,11,01:00:00,Bike A,160\nRide,Unassigned,10,00:40:00,,155\nRide,Leave out,11,00:30:00,,150');
  mountImport(root,{presets,files:[csv,gpx(route+track)],saveBatch:async rows=>{
    saved.push(...rows);return rows.map((_,id)=>({id,status:'added'}));
  }});
  await root.ready('Save 4 rides + 1 course');
  const inputs=root.all('input'),consent=inputs.at(-1);
  inputs[2].change(false);consent.change(true);
  const garage=root.all('select').find(s=>s.textContent.includes('Weekend'));
  assert.equal(garage.value,'');garage.change('0');
  assert.ok(!consent.checked&&root.button('Save 3 rides + 1 course').disabled);
  assert.equal(saved.length,0);assert.match(root.textContent,/2 selected rides without a bike/);
  consent.change(true);root.button('Use as course').click();
  assert.ok(root.button('Save 2 rides + 2 courses').disabled&&!consent.checked);
  assert.match(root.textContent,/1 selected ride without a bike/);
  assert.ok(!root.textContent.includes('Rain'));
  consent.change(true);root.button('Save 2 rides + 2 courses').click();
  await root.ready('My rides');
  assert.equal(saved.length,4);assert.equal(saved[0].bike,'Bike A');assert.equal(saved[0].setup,undefined);
  assert.deepEqual(saved[1].setup,{bike:'Bike B',tires:'Trail',frontPsi:21,watts:181,kitKg:0});
  assert.equal(saved[1].power,155);assertCourse(saved[2]);assertCourse(saved[3]);
});
test('Generic course requires positive confirmation and offers a course detail link after save',async()=>{
  const root=new UI('div'),saved=[];
  mountImport(root,{files:[gpx(route.replace('Ride','Route'))],saveBatch:async list=>{
    saved.push(...list);return [{id:'c1',status:'added'}];
  }});
  await root.ready('Select all cycling');root.button('Select all cycling').click();
  const [plan,consent]=root.all('input');
  assert.ok(!plan.checked&&consent.disabled);plan.change(true);
  assert.ok(root.button('Save 1 course').disabled);consent.change(true);
  root.button('Save 1 course').click();await root.ready('View course');
  assertCourse(saved[0]);assert.equal(saved[0].unclassified,undefined);
});
