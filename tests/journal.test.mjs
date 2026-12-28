import test from 'node:test';
import assert from 'node:assert/strict';
import {isCourse,journalIndex,rideTotals,selectEntries} from '../assets/lab/journal.js';

const effort = {title:'Sunset session',source:'GPX',elapsed:3585,distance:14700,gain:328,
  start:'2026-03-15T22:10:00Z',pointCount:150,timed:1,
  setup:{bike:'Hardtail',tires:'2.4 trail',notes:'Saw a hawk.',weather:'Rain',
    custom:[{name:'Ride fuel',value:'Café & banana'}]}};
const course = {title:'Saved canyon',source:'TCX',distance:4500,gain:70,pointCount:18,timed:0};
const summary = {title:'Sunrise',source:'CSV',elapsed:2601,distance:16000,
  start:'2026-02-04T15:00:00Z',pointCount:0,setup:{bike:'Gravel'}};
const entries = journalIndex([effort,summary,course]);

test('courses and incomplete summaries cannot inflate effort totals',()=>{
  assert.equal(isCourse(course),true);
  assert.equal(isCourse({...course,elapsed:2010}),false);
  assert.equal(isCourse({...summary,elapsed:null}),false);
  assert.deepEqual(rideTotals([...entries,{ride:{distance:10000}}]),{count:2,distance:30700,gain:328,elapsed:6186});
  assert.equal(rideTotals([{ride:summary}]).gain,null);
  assert.equal(rideTotals([{ride:{...summary,gain:0}}]).gain,0);
  assert.deepEqual(selectEntries(entries,{saved:true}).map(e=>e.ride),[course]);
});
test('search combines independent words, accents, gear, observations and custom keys and values',()=>{
  const query = 'hardtail RAIN hawk trail café banana fuel';
  assert.deepEqual(selectEntries(entries,{query}).map(e=>e.ride),[effort]);
  assert.equal(selectEntries(entries,{query:'cafe'}).length,1);
  assert.equal(selectEntries(entries,{query:'object Object'}).length,0);
  assert.equal(selectEntries(entries,{query:'canyon'}).length,0);
  assert.equal(selectEntries(entries,{query:'canyon',saved:true}).length,1);
});
test('month, setup, GPS, notes, summaries and sort narrow the same list without mutating it',()=>{
  for(const filters of [{month:'March 2026'}, {type:'timed'}, {type:'notes'}, {bike:'Hardtail'}])
    assert.deepEqual(selectEntries(entries,filters).map(e=>e.ride),[effort]);
  assert.equal(selectEntries(entries,{type:'timed',bike:'Gravel'}).length,0);
  assert.deepEqual(selectEntries(entries,{type:'summary'}).map(e=>e.ride),[summary]);
  assert.equal(selectEntries(entries,{sort:'long'})[0].ride,summary);
  assert.equal(selectEntries(entries,{sort:'old'})[0].ride,summary);
  assert.equal(selectEntries(entries,{sort:'high'})[0].ride,effort);
  assert.deepEqual(entries.map(e=>e.ride),[effort,summary,course]);
});
test('month boundaries follow the viewer’s clock and undated entries stay visible',()=>{
  const date = new Date(2026,0,1,0,10);
  const [local, undated] = journalIndex([{...effort,start:date.toISOString()},{...summary,start:null}]);
  assert.equal(local.month,'January 2026');
  assert.equal(undated.month,'Undated');
  assert.equal(undated.day,'Date unavailable');
  assert.equal(undated.saved,false);
});
