// Synthetic laps only. Node runs the same module used by the goals panel.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyzePatterns,comparable,mountPatterns,pacificHour} from '../assets/lab/patterns.js';

let serial=0;
function lap(elapsed,setup={},params={}){
  return {id:'lap-'+(++serial),title:'Example '+serial,start:'2026-07-04T14:30:00Z',
    elapsed,moving:elapsed-20,setup:{bike:'First',tires:'Trail',frontPsi:21,rearPsi:24,effort:6,
      bikeKg:12,weightKg:68,kitKg:1,traffic:'Light',surface:'Hardpack',weather:'Sunny',...setup},...params}
}
const group=(times,setup,params)=>times.map(t=>lap(t,setup,params));

test('Fullerton time uses Pacific DST and ignores ambiguous or missing starts',()=>{
  for(const bad of [null,'','2026-05-01','2026-02-30T12:00:00Z','2026-05-01T07:00:00','2026-05-01T24:00:00Z',123]){
    assert.equal(pacificHour(bad),null)
  }
  assert.equal(pacificHour('2026-01-03T15:00Z'),7);
  assert.equal(pacificHour('2026-07-03T15:00Z'),8);
  assert.equal(pacificHour('2026-07-03T09:00:00-06:00'),8);
  assert.equal(pacificHour('2026-03-08T09:59:59Z'),1);
  assert.equal(pacificHour('2026-03-08T10:00:00Z'),3);
  assert.equal(pacificHour('2026-11-01T08:30:00.000Z'),1);
  assert.equal(pacificHour('2026-11-01T09:30:00.000Z'),1);
  assert.equal(pacificHour('2026-07-03T07:00Z'),0);
  const laps=['2026-07-03T15:59Z','2026-07-03T16:00Z','2026-07-03',null].map(start=>lap(4000,{}, {start}));
  const {models}=analyzePatterns(laps);
  assert.equal(models.time.missing,2);
  assert.deepEqual(models.time.sparse.map(g=>g.label),['6–9 AM','9 AM–noon'])
});

test('fastest lap and lowest supported median remain separate, even with an outlier',()=>{
  const a=group([3900,3600,3700,3800],{bike:'First'});
  const b=group([3100,4300,4500],{bike:'Second'});
  const sample=[...a,...b,lap(2999,{bike:'One-off'})];
  const before=structuredClone(sample);
  const report=analyzePatterns(sample,3800),model=report.models.bike;
  assert.equal(report.fastest.elapsed,2999);
  assert.equal(model.leaders.length,1);
  const best=model.leaders[0];
  assert.equal(best.label,'First');assert.equal(best.n,4);
  assert.equal(best.median,3750);assert.equal(best.q1,3675);assert.equal(best.q3,3825);
  assert.equal(best.goalGap,-50);assert.equal(best.hits,3);
  assert.equal(model.groups[1].median,4300);assert.equal(model.sparse.length,1);
  assert.equal(report.equipment.key,'kit');
  assert.deepEqual(sample,before)
});

test('one repeat group or two singleton groups cannot establish a winner',()=>{
  const laps=group([3100,3200,3300]).concat(group([2000,2200],{bike:'Other'}));
  const model=analyzePatterns(laps).models.bike;
  assert.equal(model.leaders.length,0);assert.equal(model.groups.length,1);
  assert.equal(model.groups[0].goalGap,null);assert.equal(model.groups[0].hits,null);
  assert.equal(comparable(model),null);
  assert.equal(analyzePatterns([lap(3600),lap(3400,{bike:'B'})]).models.bike.leaders.length,0);
  assert.equal(analyzePatterns([{elapsed:0},{elapsed:null},{elapsed:Infinity}]).fastest,null);
  const tied=analyzePatterns([...laps,lap(3200,{bike:'Other'}),lap(3400,{bike:'Other'}),lap(3500,{bike:'Other'})]);
  assert.equal(tied.models.bike.leaders.length,2)
});

test('bike, tire, pressure and weight comparisons use distinct complete snapshots',()=>{
  const rows=group([4200,4100,4000],{bike:'  Vélo   A ',tires:'TRAIL'});
  rows[0].setup.bike='VE\u0301LO A';
  const varied=group([3500,3550,3600],{bike:'Vélo A',frontPsi:22,bikeKg:15,kitKg:6});
  const one=lap(3950,{bike:'Vélo A',tires:'Trail',frontPsi:null,kitKg:null});
  const {models}=analyzePatterns([...rows,...varied,one]);
  assert.equal(models.bike.groups.length,1);assert.equal(models.setup.groups.length,1);
  assert.equal(models.pressure.groups.length,2);assert.equal(models.pressure.missing,1);
  assert.equal(models.pressure.leaders[0].label,'22 / 24 psi');
  assert.equal(models.kit.leaders[0].n,3);
  assert.equal(models.bikeMass.groups.length,2);assert.equal(models.totalMass.missing,1);
  assert.equal(models.riderMass.groups.length,1);assert.equal(models.power.known,0);
  const unknown=analyzePatterns([lap(4000,{bike:'Unknown',tires:'',watts:225},{moving:null})]);
  assert.equal(unknown.models.bike.known,0);assert.equal(unknown.models.stops.known,0);
  assert.equal(unknown.models.power.known,0)
});

test('differing efforts cannot become an effort match via a conflicting power record',()=>{
  const a=group([3600,3700,3550],{effort:9},{power:175});
  const b=group([4350,4300,4200],{effort:5,bike:'Second'},{power:180});
  const full=analyzePatterns([...a,...b]);
  assert.equal(full.models.bike.leaders.length,1);
  assert.equal(comparable(full.models.bike),null);
  const byPower=analyzePatterns([...a,...b].map(r=>({...r,setup:{...r.setup,effort:null}})));
  assert.deepEqual(comparable(byPower.models.bike).fixed,['power','tires','time'])
});

test('identical effort ratings cannot conceal conflicting measured power bands',()=>{
  const a=group([3600,3700,3550],{effort:6},{power:250});
  const b=group([4350,4300,4200],{effort:6,bike:'Second'},{power:155});
  assert.equal(comparable(analyzePatterns([...a,...b]).models.bike),null);
  const c=group([4100,4200,4150],{effort:6},{power:162});
  const match=comparable(analyzePatterns([...a,...b,...c]).models.bike);
  assert.equal(match.n,6);assert(match.fixed.includes('power'));
  assert(match.model.rows.every(r=>r.ride.power<175))
});

test('a matched subset can reverse the overall order and filters recalculate goal gaps',()=>{
  const a=group([3000,3100,3200,3300],{effort:9});
  const b=group([4500,4600,4700],{effort:6});
  const c=group([4000,4100,4200],{effort:6,bike:'Second'});
  const laps=[...a,...b,...c],all=analyzePatterns(laps,4200);
  assert.equal(all.models.bike.leaders[0].label,'First');
  const subset=comparable(all.models.bike,4200);
  assert.equal(subset.n,6);assert.deepEqual(subset.fixed,['effort','tires','time']);
  assert.equal(subset.model.leaders[0].label,'Second');
  assert.equal(subset.model.leaders[0].goalGap,-100);
  const narrow=analyzePatterns(laps,4200,{effort:'6/10'});
  assert.equal(narrow.rows.length,6);assert.equal(narrow.fastest.elapsed,4000);
  assert.equal(narrow.models.bike.leaders[0].label,'Second')
});

test('window comparison selects common gear and effort by repeat count, not time advantage',()=>{
  const late={start:'2026-07-04T19:30:00Z'};
  const laps=[...group([3000,3001,3002]),...group([5500,5501,5502],{},late),
    ...group([4100,4200,4300,4400],{bike:'B'}),...group([4050,4150,4250,4350],{bike:'B'},late)];
  const report=analyzePatterns(laps);
  const result=comparable(report.models.time);
  assert.equal(result.n,8);assert.equal(result.support,4);
  assert.deepEqual(result.fixed,['effort','setup']);
  assert.equal(result.model.leaders[0].label,'Noon–3 PM');
  assert(result.model.rows.every(row=>row.ride.setup.bike==='B'))
});

test('the panel escapes free text and builds local ride links from encoded IDs',()=>{
  const payload='</option><img src=x onerror="bad()">',id='" onfocus="bad()';
  const rows=group([3300,3400,3500],{bike:payload},{title:payload,id});
  const cells={'[data-count]':{},'[data-report]':{},'[data-explorer]':{},'.lp-explore':{open:false}};
  const node={firstElementChild:{querySelector:s=>cells[s],addEventListener(){},removeEventListener(){}}};
  const dispose=mountPatterns(node,{laps:rows,seconds:3500});
  const panel=cells['.lp-explore'];panel.open=true;panel.querySelector=()=>null;panel.ontoggle();
  const html=node.innerHTML+cells['[data-report]'].innerHTML+cells['[data-explorer]'].innerHTML;
  assert(!html.includes('<img'));assert(html.includes('&lt;img'));
  assert(html.includes('/library?id=%22+onfocus%3D%22bad%28%29'));
  assert(html.includes('Middle 50%'));assert(html.includes('met goal'));
  dispose()
});

test('fractional goal gaps and displayed elapsed times agree with the exact hit count',()=>{
  for(const [seconds,time,label,hits,display] of [
    [2700,2700.4,'&lt;1s over goal',0,'45:00.4'],[2700,2699.9,'&lt;1s under goal',3,'44:59.9'],
    [2700,2700,'At goal',3,'45:00'],[2999,2999.5,'&lt;1s over goal',0,'49:59.5']
  ]){
    const rows=group([time,time,time]);
    const cells={'[data-count]':{},'[data-report]':{},'[data-explorer]':{},'.lp-explore':{open:false}};
    const node={firstElementChild:{querySelector:s=>cells[s],addEventListener(){},removeEventListener(){}}};
    const dispose=mountPatterns(node,{laps:rows,seconds});
    const panel=cells['.lp-explore'];panel.open=true;panel.querySelector=()=>null;panel.ontoggle();
    const html=cells['[data-report]'].innerHTML+cells['[data-explorer]'].innerHTML;
    assert.ok(html.includes(display));assert.ok(html.includes(label));assert.ok(html.includes(hits+'/3 met goal'));
    assert.equal(html.includes('At goal'),time===seconds);
    dispose()
  }
});

test('only exact medians tie, including times within one second',()=>{
  const bikes=b=>analyzePatterns([...group([3450,3600.1,3760],{bike:'Blue'}),
    ...group([3500,b,3800],{bike:'Gold'})]).models.bike;
  assert.deepEqual(bikes(3600.4).leaders.map(g=>g.label),['Blue']);
  assert.deepEqual(bikes(3600.1).leaders.map(g=>g.label).sort(),['Blue','Gold']);
  const cells={'[data-count]':{},'[data-report]':{},'[data-explorer]':{},'.lp-explore':{open:false}};
  const node={firstElementChild:{querySelector:s=>cells[s],addEventListener(){},removeEventListener(){}}};
  const dispose=mountPatterns(node,{laps:group([3450,3600.1,3760])});
  assert.match(node.innerHTML,/unrounded medians are equal/);
  dispose()
});
