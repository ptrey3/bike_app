// This module takes no inputs. All values and dates below are fictitious.
// It returns in-memory activity bundles for the file picker and local tests.
import {crc32,deflateRawSync,gzipSync} from 'node:zlib';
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

function trainer(day,sport=2){
  const x=[],u16=n=>[n&255,n>>>8],u32=n=>[...u16(n&65535),...u16(n>>>16)];
  const sc=n=>u32(Math.round(n*2**31/180));
  const start=Date.UTC(2026,0,day,9)/1000-631065600;
  function define(i,id,fields){x.push(64+i,0,0,...u16(id),fields.length,...fields.flat())}
  define(0,0,[[0,1,0]]);x.push(0,4);
  define(1,20,[[253,4,134],[0,4,133],[1,4,133],[2,2,132],[3,1,2],[4,1,2],[5,4,134],[7,2,132],[13,1,1]]);
  const metres=400+day*200;
  for(let i=0;i<=100;i++){
    const lat=33.8+Math.sin(i*.05)*.001,lon=-117+metres*i/9200000;
    x.push(1,...u32(start+4*i),...sc(lat),...sc(lon),...u16(3000+i),145,88,...u32(metres*i),...u16(210),23)
  }
  define(2,18,[[253,4,134],[2,4,134],[5,1,0],[7,4,134],[8,4,134],[9,4,134],[22,2,132],[57,1,1]]);
  x.push(2,...u32(start+400),...u32(start),sport,...u32(400000),...u32(400000),...u32(metres*100),...u16(20),24);
  const b=Buffer.alloc(12+x.length+2);b[0]=12;b[1]=32;b.writeUInt32LE(x.length,4);b.write('.FIT',8);b.set(x,12);
  let crc=0;
  for(let i=0;i<b.length-2;i++){crc^=b[i];for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xa001:0)}
  b.writeUInt16LE(crc,b.length-2);return b
}

export function examples(){
  const csv=['Activity ID,Activity Date,Activity Name,Activity Type,Elapsed Time,Distance,Activity Gear,Filename,Elapsed Time,Moving Time,Distance,Average Watts',
    '100,2026-01-05T09:00:00Z,Indoor sample,Ride,1800,12.4,Demo trainer,,1800,1790,12400,202',
    '101,2026-01-03T09:00:00Z,Test switchback,Ride,300,1.2,Demo bike,activities/101.gpx.gz,300,270,1200,186',
    '102,2026-01-04T09:00:00Z,Skipped jog,Run,900,2,,,900,880,2000,'].join('\n');
  const points=Array.from({length:101},(_,i)=>{
    const t=new Date(Date.UTC(2026,0,3,9,0,i*3)).toISOString();
    return '<trkpt lat="'+(33.8+i*.0001)+'" lon="'+(-117+.001*Math.cos(i*.1))+'"><ele>'+(10+i*.4)+'</ele><time>'+t+'</time></trkpt>'
  });
  const gpx='<gpx><trk><name>Test switchback</name><type>Ride</type><trkseg>'+points.join('')+'</trkseg></trk></gpx>';
  return {
    'strava-mixed.zip':zip([['activities.csv',csv],['activities/101.gpx.gz',gzipSync(gpx)]]),
    'standalone.fit':trainer(6),
    'garmin-nested.zip':zip([['DI_CONNECT/UploadedFiles_1.zip',zip([['demo.fit.gz',gzipSync(trainer(7))],['skip.fit',trainer(8,1)]])]])
  }
}
