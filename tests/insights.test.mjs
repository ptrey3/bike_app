// Pure history calculations plus a small view harness. No external fixtures.
import test from 'node:test';
import assert from 'node:assert/strict';
import {localDay,buildTrends,change,median,repeatEfforts,sameEffort,setupGroups,mountInsights} from '../assets/lab/insights.js';

function startDay(offset=0,hour=12){
  return new Date(2026,2,21+offset,hour).toISOString();
}
function ride(offset=0,more={}){
  return {id:'r'+offset,title:'Test ride '+offset,start:startDay(offset),distance:16093.44,
    elapsed:3600,moving:3400,gain:100,power:150,setup:{course:'West trail',effort:6},...more};
}
test('Rolling weeks use local dates across DST and include both ends exactly once',()=>{
  assert.equal(localDay(startDay(1,0))-localDay(startDay(-31,23)),32);
  const days=[-56,-55,-49,-48,-42,-41,-35,-34,-28,-27,-21,-20,-14,-13,-7,-6,0];
  const rows=days.map(i=>ride(i));
  const t=buildTrends(rows);
  assert.equal(t.end,localDay(startDay()));assert.equal(t.now.length,8);assert.equal(t.earlier.length,8);
  assert.deepEqual(t.intervals.map(x=>x.current.count),[2,2,2,2]);
  assert.deepEqual(t.intervals.map(x=>x.previous.count),[2,2,2,2]);
  assert.deepEqual(t.now.map(r=>r.id),['r0','r-6','r-7','r-13','r-14','r-20','r-21','r-27']);
  assert.equal(rows[0].id,'r-56');
});
test('12-week comparison and historical navigation ignore later rides',()=>{
  const t=buildTrends([0,-14,-15,-97,-98,-181,-182].map(i=>ride(i)),{through:localDay(startDay(-14)),weeks:12});
  assert.equal(t.intervals.length,12);assert.equal(t.current.count,3);assert.equal(t.previous.count,2);
  assert.equal(t.intervals.at(-1).current.count,2);assert.equal(t.earliest,localDay(startDay(-182)));
});
test('Exclude undated, invalid, zero-time and route-only entries while preserving indoor times',()=>{
  const rows=[ride(-1,{elapsed:0}),ride(-2,{elapsed:null}),ride(-3,{start:'bad'}),ride(-4,{start:null}),ride(-5,{distance:0})];
  const t=buildTrends(rows);
  assert.equal(t.current.count,1);assert.equal(t.excluded,4);assert.equal(t.current.elapsed.value,3600);
  assert.deepEqual(t.current.distance,{value:null,n:0});
  assert.equal(buildTrends([]).latest,null);
});
test('Median averages middle samples, never missing values or typical setup watts',()=>{
  assert.equal(median([10,20,5000,30,NaN,undefined,null]),25);assert.equal(median([null,Infinity]),null);
  const t=buildTrends([ride(-1,{power:0}),ride(-2,{power:180}),ride(-3,{power:null,setup:{watts:400}}),ride(-4,{power:230})]);
  assert.deepEqual(t.current.power,{value:180,n:3});
});
test('Partial periods have no percentage delta and zero gain is a valid observation',()=>{
  const t=buildTrends([ride(),ride(-1,{power:null,gain:0}),ride(-35,{gain:0}),ride(-30,{gain:0})]);
  assert.equal(change(t.current,t.previous,'power'),null);
  assert.deepEqual(change(t.current,t.previous,'gain'),{amount:100,percent:null});
  assert.deepEqual(change(t.current,t.previous,'elapsed'),{amount:0,percent:0});
  const v=buildTrends([ride(),ride(-30,{elapsed:1800})]);
  assert.deepEqual(change(v.current,v.previous,'elapsed'),{amount:1800,percent:100});
  assert.equal(change(buildTrends([]).current,v.previous,'elapsed'),null);
});
test('Comparable effort requires at least one shared measurement and no disagreement',()=>{
  assert(sameEffort(ride(),ride(-2,{power:165})));
  assert(!sameEffort(ride(),ride(-2,{power:166})));
  assert(!sameEffort(ride(),ride(-2,{setup:{effort:4}})));
  assert(sameEffort(ride(),ride(-2,{power:null,setup:{effort:5}})));
  assert(!sameEffort(ride(),ride(-2,{power:null,setup:{watts:150}})));
  assert(!sameEffort(ride(),ride(-2,{power:0,setup:{}})));
});
test('Name match needs similar distance and ascent and a strictly earlier date',()=>{
  const a=ride(),b=ride(-1,{setup:{course:' WEST   Trail ',effort:6}}),prior=[a,b,ride(1),
    ride(-2,{distance:14000}),ride(-3,{gain:151}),ride(-4,{setup:{course:'East trail'}}),
    ride(-5,{start:a.start}),ride(-6,{gain:null,power:200}),ride(-7,{id:a.id})];
  const v=repeatEfforts(a,prior);
  assert.deepEqual(v.matches.map(x=>x.ride.id),[b.id,'r-6']);assert.equal(v.similar.length,1);
  assert.equal(v.matches[0].basis,'course');assert.equal(repeatEfforts(null,prior).matches.length,0);
});
test('Previews are compared in riding order, rejecting reversals and contradictions despite names',()=>{
  const path=n=>Array.from({length:n},(_,i)=>[33.8+i*.04/(n-1),-117+i*.06/(n-1)]);
  const a=ride(0,{preview:path(50)}),b=ride(-1,{preview:path(32),setup:{}}),
    rev=ride(-2,{preview:path(30).reverse()}),far=ride(-3,{preview:path(50).map(([x,y])=>[x+.2,y])});
  const v=repeatEfforts(a,[a,b,rev,far]);
  assert.equal(v.matches.length,1);assert.equal(v.matches[0].basis,'gps');assert.equal(v.matches[0].ride.id,b.id);
  assert.equal(repeatEfforts(ride(0,{setup:{}}),[ride(-1,{setup:{}})]).matches.length,0);
});
test('Conditions use historical snapshots, count missing labels, merge case variants, and retain counts',()=>{
  const table=setupGroups([ride(-1,{setup:{bike:'  Test  Bike '}}),ride(-2,{setup:{bike:'test bike'}}),
    ride(-3,{setup:{bike:'Rental'}}),ride(-4,{setup:{bike:'  '}}),ride(-5,{setup:null})],'bike');
  assert.equal(table.known,3);assert.equal(table.missing,2);assert.equal(table.groups[0].name,'Test Bike');
  assert.equal(table.groups[0].n,2);assert.equal(table.groups[0].distance,32186.88);
});

function mount(rides,extra={}){
  const listeners={},nodes=new Map();
  const root={
    innerHTML:'',querySelector(key){
      if(!nodes.has(key))nodes.set(key,{innerHTML:'',focus(){},setAttribute(){}});
      return nodes.get(key);
    },
    querySelectorAll(){return []},addEventListener(type,fn){listeners[type]=fn},removeEventListener(type){delete listeners[type]},
    contains:()=>true
  };
  const cleanup=mountInsights(root,{rides,...extra,loadRide(){throw Error('Unexpected request')}});
  return {root,listeners,cleanup,part:key=>root.querySelector('.ih-'+key).innerHTML,
    click:dataset=>listeners.click({target:{closest:()=>({dataset})}}),
    select:value=>listeners.change({target:{value,matches:s=>s==='[data-reference]'}})};
}
test('Empty and undated states link to the library import and log actions',()=>{
  const a=mount([]);assert.match(a.root.innerHTML,/data-import/);assert.match(a.root.innerHTML,/data-add/);
  a.cleanup();assert.equal(Object.keys(a.listeners).length,0);
  assert.match(mount([ride(0,{start:null})]).root.innerHTML,/undated entries/);
});
test('Unavailable, undated and incomplete direct links never substitute another rider effort',()=>{
  for(const [id,fields] of [['missing',null],['undated',{start:null}],['no-time',{elapsed:null}],['course',{elapsed:null,start:null,pointCount:3}]]){
    const entries=[ride(0,{title:'Other ride'})];
    if(fields)entries.push(ride(-1,{id,...fields}));
    const app=mount(entries,{selectedRideId:id});
    assert.match(app.root.innerHTML,fields?/valid start date and elapsed time/:/no longer in your journal/);
    assert.doesNotMatch(app.root.innerHTML,/Other ride|data-reference/);
    app.cleanup();
  }
});
test('Single ride without measured power stays useful',()=>{
  const a=mount([ride(0,{power:null,setup:{},pointCount:81})]);
  assert.match(a.part('match'),/No earlier route match/);
  assert.match(a.part('next'),/\/plan\?id=r0/);
  assert.match(a.part('metrics'),/No earlier rides/);
  a.click({metric:'power'});assert.match(a.part('plot'),/No median power readings/);
});
test('Date scope, weekly inspection, metric controls, setup and direct comparison links',()=>{
  const a=mount([ride(),ride(-2),ride(-15,{power:250}),ride(-42),ride(-130)]);
  assert.equal(a.part('plot').match(/data-week=/g).length,4);
  a.click({metric:'elapsed'});assert.match(a.part('plot'),/Elapsed by week/);
  a.click({week:'1'});assert.match(a.part('details'),/r-15/);
  a.click({weeks:'12'});assert.equal(a.part('plot').match(/data-week=/g).length,12);
  assert.match(a.part('match'),/\/compare\?id=r-2&amp;b=r0/);
  a.select('1');assert.match(a.part('match'),/\/compare\?id=r-42&amp;b=r-2/);
  a.click({peers:'all'});assert.match(a.part('match'),/\/compare\?id=r-15&amp;b=r-2/);
  a.click({field:'surface'});assert.match(a.part('groups'),/No surface details/);
  a.click({shift:'-1'});assert.match(a.root.innerHTML,/Jump to latest/);
  a.click({latest:''});assert.match(a.root.innerHTML,/Through latest ride/);
});
test('Escapes untrusted labels and encodes IDs in scoped navigation',()=>{
  const payload='"><img src=x onerror=alert(1)>';
  const r=ride(-1,{title:payload,id:payload,setup:{bike:payload},pointCount:24});
  const app=mount([r,ride(0)],{selectedRideId:payload});
  for(const markup of [app.root.innerHTML,app.part('next'),app.part('groups'),app.part('match')])assert(!markup.includes('<img'));
  assert.match(app.part('groups'),/&lt;img/);assert.match(app.part('next'),/%3Cimg/);
});
