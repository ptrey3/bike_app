// Public geometry verification with Node 18+, without network requests.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const folder=resolve(process.argv[2]||dirname(fileURLToPath(import.meta.url)));
function load(file,key){
  const txt=readFileSync(resolve(folder,file),'utf8');
  const i=txt.indexOf('window.'+key+' = ');
  assert(i>=0);
  const payload=txt.slice(txt.indexOf('=',i)+1).trim();
  return JSON.parse(payload.replace(/;$/,''));
}
const route=load('route.js','ROUTE'), loop=load('loop.js','LOOP');
assert.deepEqual(Object.keys(loop).sort(),['distance','line','profile','seconds','stations']);
assert.equal(route.length,1379);
assert.equal(loop.line.length,3001);
assert.equal(loop.distance,17780.5);
assert.equal(loop.seconds,4410);
assert.deepEqual(loop.line[0],loop.line.at(-1));
assert.deepEqual(route[0].slice(0,2),loop.line[0]);
const rad=Math.PI/180;
function metres([a,b],[c,d]){
  return 12742000*Math.asin(Math.sqrt(Math.sin((c-a)*rad/2)**2+
     Math.cos(a*rad)*Math.cos(c*rad)*Math.sin((d-b)*rad/2)**2));
}
function length(pts,dim){
  let m=0;
  for(const [i,p] of pts.entries()){
    assert.equal(p.length,dim);assert(p.every(Number.isFinite));
    assert(p[0]>33.875&&p[0]<33.915&&p[1]>-117.98&&p[1]<-117.915);
    if(i){const s=metres(pts[i-1],p);assert(s>0&&s<25);m+=s}
  }
  return m;
}
const scene=length([...route,route[0]],3),map=length(loop.line,2);
assert(Math.abs(scene-18231.66)<.08);assert(Math.abs(map-loop.distance)<.08);
assert(Math.abs(metres(route.at(-1),route[0])-2.28)<.05);
assert.deepEqual(loop.stations[0],[0,0]);
assert.deepEqual(loop.stations.at(-1),[18231.66,loop.distance]);
assert.equal(loop.profile[0][0],0);assert.equal(loop.profile.at(-1)[0],loop.distance);
assert.equal(loop.profile[0][1],loop.profile.at(-1)[1]);
for(const [i,p] of loop.stations.entries()){
  assert.equal(p.length,2);assert(p.every(Number.isFinite));
  if(i)assert(p[0]>loop.stations[i-1][0]&&p[1]>loop.stations[i-1][1])
}
for(const [i,p] of loop.profile.entries()){
  assert.equal(p.length,2);assert(p.every(Number.isFinite));
  assert(p[1]>0&&p[1]<250);
  if(i)assert(p[0]>loop.profile[i-1][0])
}
console.log('Public terrain example verified.',{sceneMetres:scene,mapMetres:map,seconds:loop.seconds,stations:loop.stations.length,heights:loop.profile.length});
