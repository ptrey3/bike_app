// Synthetic clocks and tracks generated on the packaged course. No profile,
// network, activity fixtures or database needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import {parseGoal,goalPacing,goalCandidate,verifyLap,analyzeLaps,mountGoals} from '../assets/lab/goals.js';

const env=createContext({URLSearchParams});
env.window=env;
for(const name of ['route','course','loop','shared','vegetation','alignment','pace','activity','guide']){
  const filename='assets/ride/'+name+'.js';
  runInContext(readFileSync(filename,'utf8'),env,{filename});
}
const {course,LoopGuide:guide,layout,simulatedRide}=env;
const simulation=simulatedRide(course,layout);
const stamp=day=>new Date(Date.UTC(2025,1,day,17)).toISOString();

function recorded({day=1,reverse=false,extent=1,n=900,stop=0}={}){
  const {total}=course,distance=extent*total;
  const points=[];
  for(let i=0;i<=n;i++){
    const d=i/n*distance;
    const {lat,lon}=course.at(reverse?total-d:d);
    const t=i/n*3000+(i>n/2?stop:0);
    points.push([lat,lon,null,t,d,null,null,null]);
    if(stop&&i===n/2)points.push([lat,lon,null,t+stop,d,null,null,null]);
  }
  return {id:'lap-'+day,start:stamp(day),timed:1,source:'GPX',title:'West loop',elapsed:3000+stop,
    moving:3000,setup:{bike:'Trail'},distance,points,pointCount:points.length,
    preview:[points[0].slice(0,2),points.at(-1).slice(0,2)]};
}

test('time entry accepts preset and custom clocks within the API range',()=>{
  for(const [text,expected] of [['49:59',2999],['45:00',2700],['40:00',2400],[' 41:03 ',2463],
    ['10:00',600],['1440:00',86400],['100:10',6010]])assert.equal(parseGoal(text),expected);
  for(const text of ['','9:59','0:00','1440:01','65:72','40:6','1:10:00','44.5','44:00x',null]){
    assert.equal(parseGoal(text),null);
  }
});
test('chapter clocks match the player and the rounded budgets add up',()=>{
  assert.equal(goalPacing(course,simulation,guide,null),null);
  for(const seconds of [2999,2700,2400,2537,86400]){
    const targets=goalPacing(course,simulation,guide,seconds);
    assert.equal(targets.length,course.stages.length);
    assert.equal(targets.reduce((n,x)=>n+x.budget,0),seconds);
    assert.equal(targets.at(-1).through,seconds);
    const target=guide.targetPace(simulation,seconds);
    targets.forEach((s,i)=>assert.ok(Math.abs(s.through-target.timeAt(course.stages[i+1]?.d??course.total))<1e-4));
  }
});
test('match a full clockwise lap, retain setup and stationary time and release the GPS samples',()=>{
  const r=recorded({stop:180});
  for(const source of ['GPX','FIT','TCX']){
    const m=verifyLap({...r,source},env);
    assert.ok(m);
    assert.equal(m.ride.setup.bike,'Trail');
    assert.ok(!('points' in m.ride));
    assert.ok(Math.abs(m.sections.reduce((x,y)=>x+y,0)-3180)<.01);
    assert.equal(analyzeLaps([m],2999).stopped,180);
  }
});
test('reject missing clocks, bad origin, manual, simulated, partial, reversed, off-course and gapped laps',()=>{
  const r=recorded();
  for(const bad of [{timed:0},{start:null},{source:'Manual'},{source:'CSV'},{title:'Virtual lap'},
    {title:'Synthetic sample'},{simulated:1},{distance:9000},{pointCount:12},{preview:[[1,2],[1,2]]}]){
    assert.equal(goalCandidate({...r,...bad},course),false);
  }
  for(const args of [{reverse:true},{extent:.95},{n:100}]){
    assert.equal(verifyLap(recorded(args),env),null);
  }
  const missing=recorded();
  missing.points.splice(120,8);
  missing.pointCount=missing.points.length;
  assert.equal(verifyLap(missing,env),null);
  const away=recorded();
  for(let i=150;i<500;i++)away.points[i][0]+=.0007;
  assert.equal(verifyLap(away,env),null);
  const uncertain=recorded();
  assert.equal(verifyLap(uncertain,{...env,libraryPace:()=>({uncertain:[[14,240]],duration:3000})}),null);
  const gap=recorded();
  for(const p of gap.points.slice(100))p[3]+=180;
  gap.elapsed+=180;
  assert.equal(verifyLap(gap,env),null);
  const invalid=recorded();
  invalid.points[100][3]=null;
  assert.equal(verifyLap(invalid,env),null);
});
test('example laps require isolated opt-in and still undergo full matching',()=>{
  const title='Synthetic demo · Fullerton · Day 1';
  const r={...recorded(),title};
  const opt={examples:true};
  assert.equal(verifyLap(r,env),null);
  assert.equal(verifyLap(r,env,{examples:'true'}),null);
  assert.ok(verifyLap(r,env,opt));
  assert.equal(verifyLap(recorded(),env,opt),null);
  assert.equal(verifyLap({...r,title:'Other synthetic sample'},env,opt),null);
  assert.equal(verifyLap({...recorded({reverse:true}),title},env,opt),null);
});

function history(...times){
  return times.map((elapsed,i)=>({ride:{id:'r'+i,start:stamp(i+1),elapsed,moving:elapsed-45},sections:[1500,elapsed-1500]}));
}
const targets=[{name:'First',seconds:1500},{name:'Last',seconds:1499}];
test('recent three versus previous three, newest first regardless of input order',()=>{
  const a=analyzeLaps(history(15000,3100,3200,3150,3060,3030,3020).reverse(),2999,targets);
  assert.equal(a.trend,'improving');
  assert.equal(a.latest.elapsed,3020);
  assert.equal(a.earlier,3150);
  assert.equal(a.recent,3030);
  assert.equal(a.shift,-120);
  assert.equal(a.gap,21);
  assert.equal(a.hits,0);
  assert.equal(a.focus.name,'Last');
  assert.equal(a.focus.over,5);
  assert.equal(a.focus.diff,61);
  assert.equal(analyzeLaps(history(3010,3030,3020,3022,3010,3090),2999).trend,'flat');
  assert.equal(analyzeLaps(history(3010,3030,3020,3023,3010,3090),2999).trend,'slower');
});
test('exact elapsed achievement, unknown movement, sparse records, no invented trend or section claim',()=>{
  const none=analyzeLaps([],null);
  assert.equal(none.n,0);
  assert.equal(none.gap,null);
  assert.equal(none.best,null);
  assert.equal(none.trend,'insufficient');
  const few=history(3030,2999.4);
  few[1].ride.moving=null;
  const a=analyzeLaps(few,2999,targets);
  assert.equal(a.hits,0);
  assert.equal(a.recent,null);
  assert.equal(a.focus,null);
  assert.equal(a.stopped,null);
  const b=analyzeLaps(history(3030,3031,2999,2998,3070),2999,targets);
  assert.equal(b.hits,2);
  assert.equal(b.best.elapsed,2998);
  assert.equal(b.gap,-1);
  assert.equal(b.focus,null);
  assert.equal(b.trend,'insufficient');
  assert.equal(b.earlier,null);
  assert.equal(analyzeLaps(history(2999),2999).hits,1);
  assert.equal(analyzeLaps(history(3400,3500,3401),null,targets).focus,null);
});
test('repeat IDs and overlapping activity exports do not increase counts',()=>{
  const a=history(3060,3010,3030);
  const copy=structuredClone(a[0]); copy.ride.id='separate-export';
  copy.ride.start=new Date(Date.parse(copy.ride.start)+6000).toISOString();
  assert.equal(analyzeLaps([...a,copy,...a],2999).n,3);
});

// Exercise the controls and asynchronous paging without a borrowed DOM or
// server session. The real browser supplies the elements and handles focus.
function panel(t,options){
  const original=globalThis.window;
  globalThis.window=env;
  const fields=Object.create(null);
  const root={
    querySelectorAll(){return []},
    querySelector(selector){
      const key=selector.match(/^\[data-fg-(.+)\]$/)?.[1];
      return fields[key]??={querySelectorAll(){return []},setAttribute(){},focus(){},innerHTML:''};
    }
  };
  const dispose=mountGoals(root,options);
  t.after(()=>{dispose();if(original==null)delete globalThis.window;else globalThis.window=original});
  return fields;
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('an empty library previews 49:59, validates edits, saves and confirms removal via the rider API',async t=>{
  let value=null,offline=false;
  const calls=[];
  const f=panel(t,{api:async(path,method='GET',body)=>{
    if(offline)throw Error('offline');
    calls.push({path,method,body});
    if(method==='PUT')value=body.seconds;
    if(method==='DELETE')value=null;
    return {seconds:value};
  }});
  await settle();
  assert.match(f.editor.innerHTML,/49:59/);
  assert.match(f.readings.innerHTML,/Target checkpoints/);
  assert.match(f.hint.textContent,/mph average/);
  assert.equal(f.advice.innerHTML,'');
  const submit=async input=>{
    f.time.value=input;f.time.oninput();f.form.onsubmit({preventDefault(){}});await settle();
  };
  await submit('8:45');
  assert.equal(calls.length,1);
  await submit('49:59');
  assert.equal(value,2999);
  assert.match(f.editor.innerHTML,/href="\/#personal=1"/);
  f.edit.onclick();
  offline=true;
  await submit('45:00');
  assert.equal(value,2999);
  assert.equal(f.fields.disabled,false);
  assert.match(f.message.textContent,/not confirmed/);
  offline=false;
  await submit('44:15');
  assert.equal(value,2655);
  f.edit.onclick();
  f.delete.onclick();
  assert.equal(value,2655);
  assert.equal(f.confirm.hidden,false);
  f.clear.onclick();
  await settle();
  assert.equal(value,null);
  assert.deepEqual(calls.map(c=>c.method),['GET','PUT','PUT','DELETE']);
  assert.ok(calls.every(c=>c.path==='goal'));
});
test('the first eight newest candidates are checked, unreadable rides can be retried and older laps are opt-in',async t=>{
  const laps=Array.from({length:10},(_,i)=>recorded({day:i+1}));
  const rides=laps.map(({points,...summary})=>summary);
  rides.push({...rides[0],source:'Manual',id:'excluded'});
  const loaded=[];
  const f=panel(t,{rides,api:async()=>({seconds:2999}),loadRide:async id=>{
    loaded.push(id);
    if(loaded.length===1)throw Error('unavailable');
    return laps.find(x=>x.id===id);
  }});
  await settle();
  assert.equal(loaded.length,8);
  assert.equal(loaded[0],'lap-10');
  assert.match(f.count.textContent,/7 laps matched · 8 of 10 possible laps checked · 1 unreadable/);
  f.retry.onclick();await settle();
  assert.equal(loaded.length,9);
  assert.match(f.count.textContent,/8 laps matched · 8 of 10/);
  assert.match(f.readings.innerHTML,/\/\?ride=lap-10#personal=1/);
  assert.match(f.readings.innerHTML,/\/\?against=lap-10/);
  f.older.onclick();await settle();
  assert.equal(loaded.length,11);
  assert.match(f.count.textContent,/10 laps matched · 10 of 10/);
  assert.equal(f.more.innerHTML,'');
});

test('raw finish times determine hits even inside the last second',()=>{
  for(const [time,goal,n] of [[2700.4,2700,0],[2700,2700,1],[2699.999,2700,1],[2999.5,2999,0]]){
    const result=analyzeLaps(history(time),goal,targets);
    assert.equal(result.hits,n);
    assert.equal(result.gap,time-goal)
  }
});
