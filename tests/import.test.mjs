// node --test import.test.mjs. Python 3's ElementTree is used as a test-only DOM adapter.
import test from 'node:test';
import assert from 'node:assert/strict';
import {crc32,deflateRawSync,gzipSync} from 'node:zlib';
import cp from 'node:child_process';
import {importFiles} from '../assets/lab/import.js';
class Element {
  constructor([name, attr,content, children]) {
    this.localName=name; this.attr=attr; this.textContent=content; this.children=children.map(v=>new Element(v));
  }
  getAttribute(k){return this.attr[k]??null}
}
global.DOMParser=class {
  parseFromString(xml,type) {
    assert.equal(type,'application/xml');
    const p=cp.spawnSync('python3',['-B','-c',[
      'import sys, json, xml.etree.ElementTree as E',
      'def get(e): return [e.tag.split("}")[-1],e.attrib,e.text or "",list(map(get,e))]',
      'print(json.dumps(get(E.fromstring(sys.stdin.buffer.read()))))'
    ].join('\n')],{input:xml,maxBuffer:50e6,timeout:8000,encoding:'utf-8'});
    if(p.status !== 0) return {documentElement:null};
    return {documentElement:new Element(JSON.parse(p.stdout)), getElementsByTagNameNS(){return {length:0}}}
  }
};

const collect = async (entries,options={})=>Array.fromAsync(importFiles(entries.map(([name,bytes])=>new File([bytes],name)),options));
const single = async (name,b,opts)=>{const a=await collect([[name,b]],opts);assert.equal(a.length,1);assert.ok(a[0].ride,JSON.stringify(a[0]).slice(0,250));return a[0].ride};
const epoch=Date.UTC(2026,0,3,9);
const time=s=>new Date(epoch+s*1000).toISOString();
const gp=(i,t=i)=>'<trkpt lat="33.8" lon="'+(-117+i*.00004)+'"><ele>'+(100+i)+'</ele><time>'+time(t)+'</time><extensions><gps:hr>140</gps:hr><gps:cad>90</gps:cad><gps:atemp>24</gps:atemp><power>192</power></extensions></trkpt>';
const pts=[gp(0),gp(1),gp(1,6),gp(2,7)].join('');
const track='<trk><name>Local route</name><type>Ride</type><trkseg>'+pts+'</trkseg></trk>';
const gpx='<gpx xmlns:gps="urn:example"><metadata><name>Fake Rider</name></metadata>'+track+'</gpx>';
const route='<rte><name>Plan</name><rtept lat="33" lon="-117"/><rtept lat="33.02" lon="-117"/></rte>';
const tcpts=[0,1,6,7].map((t,i)=>'<Trackpoint><Time>'+time(t)+'</Time><Position><LatitudeDegrees>33.8</LatitudeDegrees><LongitudeDegrees>'+(-117+[0,1,1,2][i]*.00004)+'</LongitudeDegrees></Position><DistanceMeters>'+[0,4,4,8][i]+'</DistanceMeters><AltitudeMeters>'+i+'</AltitudeMeters><HeartRateBpm><Value>142</Value></HeartRateBpm><Cadence>95</Cadence><Extensions><TPX><Watts>220</Watts></TPX></Extensions></Trackpoint>').join('');
const tcx='<TrainingCenterDatabase><Activities><Activity Sport="Biking"><Lap StartTime="'+time(0)+'"><TotalTimeSeconds>2</TotalTimeSeconds><DistanceMeters>8</DistanceMeters><Track>'+tcpts+'</Track></Lap></Activity></Activities></TrainingCenterDatabase>';
const csv='Activity ID,Activity Date,Activity Name,Activity Type,Elapsed Time,Distance,Activity Gear,Filename,Elapsed Time,Moving Time,Distance,Elevation Gain,Average Heart Rate,Average Watts,Average Cadence,Average Temperature,Activity Description\r\n'+
'123,"Jan 3, 2026, 9:00:00 AM","Test, Ride",Ride,7,0.01,"Test bike",activities/123.gpx.gz,7,2,7.392,2,140,192,90,24,private\r\n';
const gcsv='Activity Type,Date,Title,Distance,Time,Avg HR,Total Ascent,Avg Bike Cadence,Avg Power,Moving Time,Elapsed Time\nCycling,2026-01-03 09:00:00,Gravel,10,01:00:00,140,"1,500",88,180,00:57:18,01:05:00\n';
function zip(entries,method=8){
  let at=0,local=[],directory=[];
  for(const [name,bytes] of entries){
    const b=Buffer.from(bytes),z=method===8?deflateRawSync(b):b,n=Buffer.from(name);
    const head=Buffer.alloc(30),meta=Buffer.alloc(46);
    head.writeUInt32LE(0x04034b50);head.writeUInt16LE(20,4);head.writeUInt16LE(method,8);
    head.writeUInt32LE(crc32(b),14);head.writeUInt32LE(z.length,18);head.writeUInt32LE(b.length,22);head.writeUInt16LE(n.length,26);
    meta.writeUInt32LE(0x02014b50);head.copy(meta,6,4,30);meta.writeUInt32LE(at,42);
    local.push(head,n,z);directory.push(meta,n);at+=30+n.length+z.length;
  }
  const tail=Buffer.alloc(22),central=Buffer.concat(directory);
  tail.writeUInt32LE(0x06054b50);tail.writeUInt16LE(entries.length,8);tail.writeUInt16LE(entries.length,10);
  tail.writeUInt32LE(central.length,12);tail.writeUInt32LE(at,16);
  return Buffer.concat([...local,central,tail]);
}
function fit(sport=2,be=false){
  const x=[],u16=n=>be?[n>>>8,n&255]:[n&255,n>>>8],u32=n=>be?[...u16(n>>>16),...u16(n&65535)]:[...u16(n&65535),...u16(n>>>16)];
  function def(i,id,fields){x.push(64+i,0,+be,...u16(id),fields.length,...fields.flat())}
  const ts=epoch/1000-631065600,sc=n=>u32(Math.round(n*2**31/180));
  def(0,0,[[0,1,0]]);x.push(0,4);
  def(1,20,[[253,4,134],[0,4,133],[1,4,133],[2,2,132],[3,1,2],[4,1,2],[5,4,134],[7,2,132],[13,1,1]]);
  for(const [t,m] of [[0,0],[1,4],[6,4],[7,8]]){
    x.push(...(t===0?[1,...u32(ts)]:[128+32+((ts+t)&31)]),...sc(33.8),...sc(-117+m*.00001),...u16(3000+m),145,88,...u32(m*100),...u16(210),23);
  }
  def(2,18,[[253,4,134],[2,4,134],[5,1,0],[7,4,134],[8,4,134],[9,4,134],[22,2,132],[57,1,1]]);
  x.push(2,...u32(ts+7),...u32(ts),sport,...u32(7000),...u32(2000),...u32(800),...u16(2),24);
  const b=Buffer.alloc(12+x.length+2);b[0]=12;b[1]=32;b.writeUInt32LE(x.length,4);b.write('.FIT',8);b.set(x,12);
  let crc=0;
  for(let i=0;i<b.length-2;i++){crc^=b[i];for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xa001:0)}
  b.writeUInt16LE(crc,b.length-2);return b;
}
test('GPX strips metadata, reads sensors and stops',async()=>{
 const r=await single('unknown-person.gpx',gpx);
 assert.equal(r.elapsed,7);assert.equal(r.moving,2);assert.equal(r.start,time(0));assert.equal(r.temp,24);assert.equal(r.gain,2);
 assert.deepEqual(r.points[1].slice(5),[140,192,90]);assert.equal(r.points[1][4],r.points[2][4]);assert(!JSON.stringify(r).includes('Fake Rider'));
});
test('GPX route plan and multiple tracks, noncycling skipped',async()=>{
 const a=await collect([['t.gpx',gpx.replace('</gpx>',track.replace('Ride','Run')+route+'</gpx>')]]);
 assert.equal(a.length,3);assert(a[1].skipped);assert(a[2].ride.unclassified);assert.equal(a[2].ride.points[0][3],null);assert(!a[2].ride.start);
});
test('Segments omit GPS jumps',async()=>{
 const r=await single('t.gpx',gpx.replace('</trkseg>','</trkseg><trkseg>'+gp(10000,10)+gp(10001,11)+'</trkseg>'));
 assert.equal(r.points[4][4],r.points[3][4]);assert(r.distance<20);
});
test('TCX sensors, odometer and longer actual elapsed time',async()=>{
 const r=await single('t.tcx',tcx);assert.equal(r.elapsed,7);assert.equal(r.moving,2);assert.equal(r.distance,8);
 assert.deepEqual(r.points[2].slice(3),[6,4,142,220,95]);
});
test('FIT LE and BE with compressed timestamps, session and sensors',async()=>{
 for(const be of [true,false]){
 const r=await single('t.fit',fit(2,be));assert.equal(r.distance,8);assert.equal(r.elapsed,7);assert.equal(r.moving,2);assert.equal(r.temp,24);
 assert.equal(r.start,time(0));assert.deepEqual(r.points[2].slice(3),[6,4,145,210,88]);assert.equal(r.points[0][2],100);
 }
});
test('FIT CRC mismatch, bad header, noncycling session',async()=>{
 const b=fit();b[23]^=1;
 const a=await collect([['x.fit',b],['y.fit','bad'],['f.fit',fit(1)]]);
 assert(a[0].error&&a[1].error&&a[2].skipped);
});
test('Strava CSV raw metres, gear, dates, duplicate column headers and privacy',async()=>{
 const r=await single('activities.csv',csv);assert.equal(r.distance,7.392);assert.equal(r.start,time(0));
 assert.equal(r.title,'Test, Ride');assert.equal(r.providerId,'123');assert.equal(r.bike,'Test bike');assert(!r.points);assert(!JSON.stringify(r).includes('private'));
});
test('Garmin summary CSV in imperial units',async()=>{
 const r=await single('Activities.csv',gcsv,{units:'mi'});assert.equal(r.distance,16093.44);
 assert.equal(r.elapsed,3900);assert.equal(r.moving,3438);assert.equal(r.gain,457.2);assert.equal(r.cadence,88);
});
test('Strava bulk ZIP: merge original .gpx.gz and activities.csv, ignore metadata',async()=>{
 const r=await single('archive.zip',zip([['activities/123.gpx.gz',gzipSync(gpx)],['activities.csv',csv],['profile.json','private']]));
 assert.equal(r.source,'GPX');assert.equal(r.providerId,'123');assert.equal(r.points.length,4);assert.equal(r.title,'Test, Ride');
});
test('Nested Garmin ZIP and gzip FIT in stored ZIP',async()=>{
 const r=await single('archive.zip',zip([['DI_CONNECT/UploadedFiles_1.zip',zip([['1.fit.gz',gzipSync(fit())]],0)]]));assert.equal(r.source,'FIT');
});
test('Skip duplicate noncycling originals, preserve summary if original corrupt',async()=>{
 let a=await collect([['activities.csv',csv.replace(',Ride,',',Run,')],['123.gpx.gz',gzipSync(gpx)]]);
 assert.equal(a.length,1);assert(a[0].skipped);
 a=await collect([['activities.csv',csv],['123.gpx.gz','bad']]);assert.equal(a.length,2);assert(a[0].error);assert.equal(a[1].ride.source,'CSV');
});
test('Archive paths, oversized contents, bad CRC, nested depth and malformed data',async()=>{
 let z=zip([['p.fit',fit()]],0);z[36]^=1;
 let nested=zip([['t.fit',fit()]]);for(let i=0;i<3;i++)nested=zip([['nested.zip',nested]]);
 const a=await collect([['paths.zip',zip([['../foo.gpx',gpx],['/foo.gpx',gpx]])],['crc.zip',z],['depth.zip',nested],
 ['big.fit.gz',gzipSync(Buffer.alloc(2e6))],['xxe.gpx','<!DOCTYPE x>'+gpx],['bad.gpx','<gpx>']]);
 assert.equal(a.length,7);assert(a.every(x=>x.error));
});
test('Large track simplified to 7500 points with exact totals and a long stop',async()=>{
 const p=Array.from({length:8100},(_,i)=>gp(i,i+(i>1599?60:0)));p.splice(1600,0,gp(1599,1659));
 const r=await single('test.gpx',gpx.replace(pts,p.join('')));
 assert.equal(r.points.length,7500);assert.equal(r.elapsed,8159);assert.equal(r.points.at(-1)[4],r.distance);
 assert(r.points.some(x=>x[3]===1599));assert(r.points.some(x=>x[3]===1659));
});
test('Abort signal stops an import',async()=>{
 const c=new AbortController();c.abort();await assert.rejects(collect([['t.gpx',gpx]],{signal:c.signal}),{name:'AbortError'});
});
test('Older Strava numeric GPX classifications and missing labels',async()=>{
 const rows=await collect(['1','2','9','17','18',''].map((s,i)=>[i+'.gpx',gpx.replace('<type>Ride','<type>'+s)]));
 assert(rows[0].ride&&!rows[0].ride.unclassified&&rows[1].skipped&&rows[2].skipped&&rows[3].ride&&rows[4].ride&&rows[5].ride.unclassified);
});
test('Unrelated equipment and profile CSV files in ZIP do not enter rides',async()=>{
 const r=await single('bulk.zip',zip([['bikes.csv','Name,Date,Distance\nprivate,2026-01-03,20'],['profile.csv','other,private'],['activities/1.fit',fit()]]));assert.equal(r.source,'FIT');
});
test('Mixed rows with semicolon separator, decimal comma and multiline title',async()=>{
 const a=await collect([['test.csv','Activity Type;Title;Distance (km);Elapsed Time;Avg HR (bpm)\nRun;Morning;10;4000;140\nRide;"Some\nroad";12,34;1:15:30;130']]);
 assert.equal(a.length,2);assert(a[0].skipped);assert.equal(a[1].ride.distance,12340);assert.equal(a[1].ride.elapsed,4530);assert.equal(a[1].ride.hr,130);
});
test('Unusable coordinates, times and invalid routes produce isolated errors',async()=>{
 const a=await collect([['date.gpx',gpx.replace('2026-01-03','2026-02-31')],['coord.gpx',gpx.replace('33.8','95')],['same.gpx',gpx.replace(pts,gp(1)+gp(1,2))],['good.gpx',gpx]]);
 assert(a.slice(0,3).every(o=>o.error));assert(a.at(-1).ride);
});
test('Multiple TCX activities and indoor summary',async()=>{
 const indoor='<Activity Sport="Biking"><Lap StartTime="'+time(0)+'"><TotalTimeSeconds>2400</TotalTimeSeconds><DistanceMeters>18000</DistanceMeters></Lap></Activity>';
 const a=await collect([['data.tcx',tcx.replace('</Activities>',indoor+indoor.replace('Biking','Running')+'</Activities>')]]);
 assert.equal(a.length,3);assert.equal(a[1].ride.elapsed,2400);assert(!a[1].ride.points);assert(a[2].skipped);
});
