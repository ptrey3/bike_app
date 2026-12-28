// Exercise the generated example entirely in memory, using the public route.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {sampleLaps} from '../host/sample-laps.mjs';
import {readBackup,restore,backups} from '../assets/lab/transfer.js';
import {goalCandidate,verifyLap,analyzeLaps,goalPacing} from '../assets/lab/goals.js';
import {analyzePatterns,comparable} from '../assets/lab/patterns.js';

const env=createContext({URLSearchParams});
env.window=env;
for(const name of ['route','heights','relief','course','loop','shared','vegetation','alignment','pace','activity','guide']){
  const filename='assets/ride/'+name+'.js';
  runInContext(readFileSync(filename,'utf8'),env,{filename})
}
const {course,LOOP,layout,simulatedRide,LoopGuide}=env;
const json=JSON.stringify(sampleLaps(LOOP)),data=readBackup(json);
const laps=data.rides.map((r,i)=>({...r,id:'example-'+i,timed:true,pointCount:r.points.length,version:1}));

test('the optional backup is deterministic, labeled and round-trips without account metadata',async()=>{
  assert.equal(JSON.stringify(sampleLaps(LOOP)),json);
  assert.deepEqual(data,JSON.parse(json));
  assert.equal(data.rides.length,25);
  assert.deepEqual(data.presets,[]);
  for(const r of data.rides){
    assert.match(r.title,/^Synthetic demo · Fullerton · /);
    assert.match(r.setup.notes,/OpenStreetMap contributors, ODbL/);
    assert.match(r.setup.notes,/Synthetic local demo only/);
  }
  const saved=[];
  const result=await restore(data,{saveBatch:async(rows,options)=>{
    assert.equal(options.restore,true);
    saved.push(...rows);return rows.map(()=>({status:'added'}))
  }});
  assert.equal(result.rides,25);assert.equal(result.left,0);assert.deepEqual(saved,data.rides);
  const parts=await Array.fromAsync(backups(laps,[],async id=>laps.find(r=>r.id===id)));
  assert.deepEqual(parts.map(p=>p.data),[data])
});

test('small simulated GPS drift preserves a full clockwise trace, stationary time and reliable splits',()=>{
  const matches=laps.map(r=>{
    assert.equal(goalCandidate(r,course),false);
    assert.equal(verifyLap(r,env),null);
    const match=verifyLap(r,env,{examples:true});
    assert.ok(match,r.title);
    assert.equal(match.sections.length,course.stages.length);
    const stops=r.points.filter((p,i)=>i>0&&p[4]===r.points[i-1][4]);
    assert.equal(stops.length,2);
    assert.equal(Math.round(r.setup.stops*60),r.elapsed-r.moving);
    assert.equal(r.points.at(-1)[3],r.elapsed);
    assert.equal(r.points.at(-1)[4],course.total);
    assert.equal(r.points.at(-1)[5]>r.points[0][5],true);
    return match
  });
  const target=2700,plan=goalPacing(course,simulatedRide(course,layout),LoopGuide,target);
  for(const count of [8,25]){
    const status=analyzeLaps(matches.slice(-count),target,plan);
    assert.equal(status.n,count);
    assert.equal(status.trend,'improving');
    assert.ok(status.hits>0&&status.hits<status.n);
    assert.ok(status.focus);
    assert.match(status.best.title,/One-off loaner/)
  }
});

test('two bikes, tire choices and Pacific windows have three trials per combination, with a separate fastest lap',()=>{
  const report=analyzePatterns(laps,2700);
  const counts=new Map();
  for(const {fields} of report.rows){
    const key=fields.kit.label+' '+fields.time.label;
    counts.set(key,(counts.get(key)||0)+1)
  }
  assert.deepEqual([...counts.values()].sort(),[1,3,3,3,3,3,3,3,3]);
  for(const key of ['bike','tires','time']){
    const model=report.models[key];
    assert.deepEqual(model.groups.map(g=>g.n),[12,12]);
    assert.equal(model.leaders.length,1);
    assert.equal(model.sparse[0].rows[0],report.fastest);
    const subset=comparable(model,2700);
    assert.ok(subset.n>=6);
    assert.ok(subset.fixed.includes('effort'));
    assert.equal(analyzePatterns(laps.slice(-8),2700).models[key].leaders.length,1)
  }
});
