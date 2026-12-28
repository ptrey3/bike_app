// Produce a synthetic timed lap on the open sample. No activity data needed.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {sampleLaps} from './sample-laps.mjs';
const text=readFileSync(new URL('../assets/ride/loop.js', import.meta.url),'utf8');
const loop=JSON.parse(text.split('window.LOOP = ')[1].replace(/;\s*$/,''));
const {line,profile}=loop;
const r=Math.PI/180;
let metres=0,index=0,elapsed=0;
const segment=line.map(([lat,lon],i)=>{
  if(i){
    const [a,b]=line[i-1];
    const step=6371000*r*Math.hypot(lat-a,(lon-b)*Math.cos((a+lat)*r/2));
    elapsed+=step/(4.35+Math.sin(i*.024))+([604,2540].includes(i)?35:0);
    metres+=step;
    while(index+1<profile.length && profile[index+1][0]<=metres)index++
  }
  const date=new Date(Date.UTC(2026,0,1,16)+Math.round(elapsed*1000)).toISOString();
  return '<trkpt lat="'+lat+'" lon="'+lon+'"><ele>'+profile[index][1]+'</ele><time>'+date+'</time></trkpt>'
}).join('\n');
const dir=new URL('../.local/',import.meta.url);
mkdirSync(dir,{recursive:true,mode:0o700});
writeFileSync(new URL('sample.gpx',dir),'<?xml version="1.0" encoding="UTF-8"?>\n<gpx creator="Synthetic Fullerton demo" version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>Illustration © OpenStreetMap contributors, ODbL 1.0</name></metadata><trk><name>Fullerton · synthetic pace</name><type>cycling</type><trkseg>\n'+segment+'\n</trkseg></trk></gpx>');
console.log('Created .local/sample.gpx for the local demo. See course-data/PUBLIC-DATA.md for attribution.');
import {examples} from '../tests/fixtures/create.mjs';
for(const [name,content] of Object.entries(examples()))writeFileSync(new URL(name,dir),content);
console.log('Generated two synthetic ZIPs and one individual FIT in .local/.');

// Only create a file. The rider chooses whether to restore it locally.
const laps=sampleLaps(loop);
writeFileSync(new URL('fullerton-synthetic-laps.json',dir),JSON.stringify(laps));
console.log('Optional synthetic example · .local/fullerton-synthetic-laps.json · '+laps.rides.length+' invented laps.');
console.log('Use an empty local Rider B profile only. Keep these examples separate from real rides and hosted accounts.');
console.log('My rides → Export & restore → Restore. Review the selection, then confirm. Nothing is imported automatically.');
console.log('In Insights, try a 45:00 goal and check older laps to compare all setups.');
