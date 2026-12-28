// Run from the project root. Generate all rider samples in memory on the
// illustration packaged with this build. No activity fixtures, DOM or network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const ctx=createContext({URLSearchParams});
ctx.window=ctx;
for(const name of ['route','heights','relief','course','loop','shared','vegetation','alignment','pace','activity','guide','ride-panel']){
  const filename='assets/ride/'+name+'.js';
  runInContext(readFileSync(filename,'utf8'),ctx,{filename});
}
const {course,layout,simulatedRide,libraryPace,recordedRide,LoopGuide:guide}=ctx;
const {stages,total}=course;
const estimate=simulatedRide(course,layout);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' should be near '+b);
const sum=(rows,key)=>rows.reduce((s,row)=>s+row[key],0);

// A synthetic 5 m/s clock. The map distance d can differ from wheel distance s.
function point(d,s=d,t=s/5){
  const {lat,lon}=course.at(d);
  return [lat,lon,null,t,s,null,null,null]
}
function trace(step=20){
  const points=[];
  for(let d=0;d<total;d+=step)points.push(point(d));
  points.push(point(total));
  return points
}
function replay(points,elapsed=points.at(-1)[3]){
  const activity=libraryPace({points,elapsed,timed:1,source:'GPX'},course);
  return recordedRide(activity,course,'GPX')
}
function atGate(index,stop){
  // Evenly spaced points on either side guarantee an anchor on the gate.
  const gate=stages[index].d,points=[point(0)];
  function span(a,b,delay){
    const n=Math.floor((b-a)/20);
    for(let j=1;j<=n;j++){
      const d=j===n?b:a+(b-a)*j/n;
      points.push(point(d,d,d/5+delay))
    }
  }
  span(0,gate,0);
  points.push(point(gate,gate,gate/5+stop));
  span(gate,total,stop);
  return replay(points)
}

test('one clockwise lap resolves the common starting and finishing location',()=>{
  const a=course.at(0),b=course.at(total);
  close(a.lat,b.lat);close(a.lon,b.lon);
  const ride=replay(trace());
  assert.equal(ride.activity.uncertain.length,0);
  close(ride.atTime(0).d,0);close(ride.atTime(ride.duration).d,total);
  close(ride.timeAt(total),total/5);close(ride.atTime(ride.duration).mps,0);
  for(const {d} of stages){
    close(ride.timeAt(d),d/5);
    close(ride.atTime(d/5).d,d);
    close(ride.atTime(d/5).mps,5)
  }
  const rows=guide.splits(course,ride,estimate);
  assert.equal(rows.length,stages.length);
  close(sum(rows,'seconds'),ride.duration);
  close(sum(rows,'other'),estimate.duration);
  close(sum(rows,'gap'),ride.duration-estimate.duration)
});

test('rejects reversed, untimed, partial, disconnected and compressed laps',()=>{
  const points=trace();
  assert.throws(()=>replay(points.map(p=>point(total-p[4],p[4]))),/clockwise/);
  assert.throws(()=>libraryPace({points,timed:0},course),/timed/);
  assert.throws(()=>replay(points.slice(80)),/clockwise/);
  assert.throws(()=>replay(trace(310)),/gap/i);
  // The start, end, sample count and overall distance still look plausible.
  // Compress one 600 m stretch to 240 m in small steps, with no large jump.
  const shortcut=points.map(p=>point(p[4],p[4]-.6*Math.min(600,Math.max(0,p[4]-7500))));
  assert.throws(()=>replay(shortcut),/clockwise/)
});

test('sparse GPS withholds splits and live gaps on both sides of a comparison',()=>{
  const sparse=replay(trace(150));
  for(const [actual,target] of [[sparse,estimate],[estimate,sparse]]){
    const rows=guide.splits(course,actual,target);
    assert(rows.every(row=>row.gap===null));
    assert(rows.every(row=>actual===sparse?row.seconds===null&&row.other>0:row.other===null&&row.seconds>0));
    assert.equal(guide.gap(actual,target,500,100,total),null)
  }
  assert.equal(guide.delta(null),'Gap in GPS');
  const gate=stages[5].d;
  const local=replay(trace().filter(p=>Math.abs(p[4]-gate)>70));
  const rows=guide.splits(course,local,estimate);
  assert.equal(rows[4].seconds,null);assert.equal(rows[5].seconds,null);
  assert(rows[3].seconds>0&&rows[6].seconds>0)
});

test('a brief detour preserves rider distance and clock, isolating the missing split',()=>{
  let prior=0,offset=0,travel=0;
  const points=trace().map(p=>{
    const d=p[4],x=95*Math.max(0,1-Math.abs(d-460)/60);
    p[1]+=x/(111195*Math.cos(p[0]*Math.PI/180));
    travel+=Math.hypot(d-prior,x-offset);prior=d;offset=x;
    p[3]=travel/5;p[4]=travel;return p
  });
  const ride=replay(points),rows=guide.splits(course,ride,estimate);
  assert(travel>total);close(ride.activity.distance,travel);
  close(ride.duration,travel/5);close(ride.atTime(95).mps,5);
  assert.equal(guide.gap(ride,estimate,460,95,total),null);
  assert.equal(rows[0].seconds,null);assert.equal(rows[0].gap,null);
  assert(rows.slice(1).every(row=>row.seconds>0&&Number.isFinite(row.gap)));
  close(guide.gap(ride,estimate,total,ride.duration,total),travel/5-estimate.duration)
});

test('a gate pause starts at first arrival, even after projection rounding',()=>{
  const i=5,d=stages[i].d,arrival=d/5;
  const paused=atGate(i,45),clean=replay(trace());
  close(paused.timeAt(d),arrival);
  close(paused.atTime(arrival+20).d,d);
  close(paused.atTime(arrival+20).mps,0);
  close(guide.gap(paused,clean,d,arrival+20,total),20);
  const rows=guide.splits(course,paused,clean);
  close(rows[i-1].gap,0);close(rows[i].gap,45);
  close(sum(rows,'seconds'),paused.duration);
  close(sum(rows,'gap'),45)
});

test('leading and trailing holds count toward elapsed time and only their own splits',()=>{
  const start=17,end=60,arrival=total/5+start;
  const points=trace().map(p=>point(p[4],p[4],p[3]+start));
  const ride=replay(points,arrival+end),base=replay(trace());
  close(ride.atTime(8).d,0);close(ride.atTime(8).mps,0);
  close(ride.atTime(arrival+10).d,total);close(ride.atTime(arrival+10).mps,0);
  close(guide.gap(ride,base,total,arrival+10,total),start+10);
  close(guide.gap(ride,base,total,ride.duration,total),start+end);
  const rows=guide.splits(course,ride,base);
  close(rows[0].gap,start);close(rows.at(-1).gap,end);
  close(sum(rows,'seconds'),ride.duration);
  close(sum(rows,'gap'),start+end)
});

test('estimated pace and time goal share a distance axis and distinct elapsed clocks',()=>{
  assert.equal(estimate.kind,'EST');assert.equal(estimate.duration,course.estimatedSeconds);
  for(const invalid of [0,-1,NaN,Infinity])assert.equal(guide.targetPace(estimate,invalid),null);
  const goal=guide.targetPace(estimate,3600);
  for(const {d} of stages){
    const t=estimate.timeAt(d);
    close(estimate.atTime(t).d,d);
    close(goal.timeAt(d),t*3600/estimate.duration);
    close(goal.atTime(goal.timeAt(d)).d,d);
    close(guide.gap(estimate,goal,d,t,total),t-goal.timeAt(d))
  }
  close(goal.atTime(3700).d,total);
  close(sum(guide.splits(course,estimate,goal),'gap'),estimate.duration-3600);
  assert.equal(guide.delta(-65),'01:05 ahead');assert.equal(guide.delta(62),'01:02 behind');
  assert.equal(guide.delta(.2),'Even');assert.equal(guide.clock(3661),'1:01:01');
  assert.equal(guide.gap(estimate,null,0,0,total),null)
});

test('chapter links and the quarter-mile profile stop at the finish',()=>{
  for(const [i,s] of stages.entries()){
    close(guide.chapterStart('#chapter='+(i+1),course),s.d);
    const cue=guide.look(course,s.d);
    assert.equal(cue.name,stages[i+1]?.name||'Finish');
    close(cue.remain,(stages[i+1]?.d??total)-s.d);
    close(cue.span,Math.min(total-s.d,402.336));
    assert(cue.points.split(' ').every(pair=>pair.split(',').map(Number).every(Number.isFinite)))
  }
  for(const hash of ['','#chapter=0','#chapter=-1','#chapter=2.5','#chapter=999'])close(guide.chapterStart(hash,course),0);
  const end=guide.look(course,total);
  close(end.span,0);close(end.feet,0);close(end.remain,0)
});

test('the guide marker follows goal time, hides on missing data and waits for the recap',()=>{
  // Only the handful of display operations used by render() need stubs.
  const cells=Object.create(null);
  const get=id=>cells[id]??={style:{},setAttribute(){},classList:{toggle(){}}};
  ctx.document={getElementById:get};ctx.location={hash:'#goal=3600'};
  ctx.LoopLight={parse:()=>0,preset:()=>''};
  const panel=ctx.makeRidePanel({course,simulation:estimate});
  const t=1800;
  panel.render(estimate.atTime(t).d,t,estimate);
  assert.equal(get('pacer').hidden,false);
  close(parseFloat(get('pacer').style.left),100*estimate.atTime(estimate.duration/2).d/total);
  assert.equal(get('rideClock').textContent,'30:00');
  panel.reference(replay(trace(150)));
  panel.render(500,100,estimate);
  assert.equal(get('pacer').hidden,true);
  assert.equal(get('rideGap').textContent,'Gap in GPS');
  const base=replay(trace()),ride=replay(trace(),base.duration+60);
  panel.reference(base);
  panel.render(total,base.duration+10,ride);
  assert.notEqual(get('nextName').textContent,'Lap recap');
  assert.equal(get('rideGap').textContent,'00:10 behind');
  panel.render(total,ride.duration,ride);
  assert.equal(get('nextName').textContent,'Lap recap');
  assert.equal(get('rideGap').textContent,'01:00 behind')
});

test('the finish records small positive and negative gaps without a false tie',()=>{
  assert.equal(guide.delta(.4,true),'<1s behind');
  assert.equal(guide.delta(-.001,true),'<1s ahead');
  assert.equal(guide.delta(0,true),'Even');
});
