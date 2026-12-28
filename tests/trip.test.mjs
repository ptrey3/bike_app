import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {calendarText,mountTrip,tripTimes} from '../assets/lab/trip.js';

// Exercise the app's bundled SunCalc and daylight scripts with synthetic trips.
const context={};context.window=context;
for(const script of ['suncalc','daylight'])
  runInNewContext(readFileSync('assets/ride/'+script+'.js','utf8'),context);
const L=context.LoopLight;
const scenario=(elapsed,fullerton=true)=>({elapsed,fullerton});
const cases=[scenario(3900),scenario(4600)];
const july='2026-07-10T07:00',winter='2026-01-03T07:00';
test('Pacific departure and UTC finish do not depend on device time zone',()=>{
  const a=tripTimes(july,cases,L),b=tripTimes(winter,cases,L);
  assert.equal(a.start,Date.parse('2026-07-10T14:00:00Z'));
  assert.equal(b.start,Date.parse('2026-01-03T15:00:00Z'));
  assert.equal(a.results[0].finish-a.start,3900000);
  assert.equal(a.results[0].when,'8:05 AM');
  assert(a.light.rise<a.start && a.light.set>a.start);
  assert(a.light.set-a.light.rise>b.light.set-b.light.rise);
});
test('Sunset margins use elapsed seconds without adding stops a second time',()=>{
  const date=july.slice(0,10),local=L.preset('gold',date);
  const t=tripTimes(local,[scenario(600),scenario(4200)],L);
  assert(t.results[0].margin>0&&t.results[1].margin<0);
  assert.equal(t.results[0].margin-t.results[1].margin,60);
  assert.match(t.results[0].note,/before sunset/);assert.match(t.results[1].note,/after sunset/);
  const exact=tripTimes(local,[scenario((t.light.set-t.start)/1000)],L);
  assert.equal(exact.results[0].note,'Near sunset');
});
test('Goal link uses local wall clock, integer seconds and the supported range',()=>{
  const t=tripTimes(july,[scenario(4560.6),scenario(600)],L);
  assert.equal(t.results[0].goal,'/#goal=4561&at=2026-07-10T07%3A00');
  const hash=new URLSearchParams(t.results[1].goal.substring(2));
  assert.equal(hash.get('at'),july);assert.equal(hash.get('goal'),'600');
  assert.equal(tripTimes(july,[scenario(599)],L).results[0].goal,null);
  assert(tripTimes(july,[scenario(86400)],L).results[0].goal);
  assert.equal(tripTimes(july,[scenario(86401)],L).results[0].goal,null);
});
test('Spring time gap, repeated fall time and variable Pacific day lengths',()=>{
  assert.equal(tripTimes('2026-03-08T02:30',cases,L),null);
  const spring=tripTimes('2026-03-08T01:30',[scenario(3600)],L);
  assert.equal(spring.end-spring.begin,23*3600000);
  assert.equal(spring.results[0].when,'3:30 AM');
  const fall=tripTimes('2026-11-01T01:30',[scenario(3600)],L);
  assert.equal(fall.end-fall.begin,25*3600000);assert.equal(fall.repeated,true);
  assert.equal(fall.start,Date.parse('2026-11-01T08:30:00Z'));
  assert.equal(fall.results[0].finish,Date.parse('2026-11-01T09:30:00Z'));
});
test('Overnight returns include date, anchored to departure-day sunset',()=>{
  const t=tripTimes('2026-07-10T23:45',cases,L);
  assert.match(t.results[0].when,/Jul 11.*12:50 AM/);
  assert.equal(t.results[0].margin,Math.round((L.day('2026-07-10').set-t.results[0].finish)/60000));
});
test('Imported courses never request Fullerton sunlight or provide a Fullerton goal',()=>{
  const noSun={...L,day(){throw Error('wrong course')},preset(){throw Error('wrong preset')}};
  const t=tripTimes(july,[scenario(7200,false),scenario(2400,false)],noSun);
  assert.equal(t.light,null);assert.equal(t.results[0].margin,null);assert.equal(t.results[0].goal,null);
  const mixed=tripTimes(july,[scenario(3600,false),scenario(2400)],L);
  assert.equal(mixed.results[0].margin,null);assert.equal(mixed.results[0].note,'');
  assert(mixed.results[1].goal);assert(mixed.results[1].margin>0);
});
test('Invalid forms and unavailable estimates are handled locally',()=>{
  for(const bad of ['','2026-02-30T12:00','2030-04-01T24:30','1999-04-01T08:00','<img>'])assert.equal(tripTimes(bad,cases,L),null);
  const t=tripTimes(july,[scenario(NaN),scenario(-1)],L);
  assert.deepEqual(t.results,[null,null]);
  assert.throws(()=>calendarText(t.start,t.start-5));
});
test('Calendar file uses CRLF, UTC instants, unique UID, valid line lengths and generic title',()=>{
  const base=tripTimes(july,[{...scenario(3900),name:'Private rider',bike:'Secret'}],L);
  const {start,finish}=base.results[0];
  const ics=calendarText(start,finish,Date.parse('2026-01-01T00:00:00Z'));
  assert(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n'));
  assert(ics.includes('DTSTAMP:20260101T000000Z\r\nDTSTART:20260710T140000Z\r\nDTEND:20260710T150500Z'));
  assert(ics.endsWith('SUMMARY:Bike ride\r\nCLASS:PRIVATE\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n'));
  assert.notEqual(ics,calendarText(start,finish,Date.parse('2026-01-01T00:00:00Z')));
  assert(ics.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
  assert(!ics.includes('Secret')&&!ics.includes('rider')&&!ics.includes('Fullerton')&&!ics.includes('URL:'));
});
function view(t,light=L){
  const prior=globalThis.LoopLight;globalThis.LoopLight=light;
  t.after(()=>{globalThis.LoopLight=prior});
  const controls={};
  const buttons=['morning','noon','gold'].map(tripMode=>({dataset:{tripMode},setAttribute(k,v){this[k]=v}}));
  const root={querySelector(q){const key=q.slice(11,-1);return controls[key]??={}},querySelectorAll(){return buttons}};
  return {fields:controls,buttons,update:mountTrip(root)};
}
test('Widget preserves PT departure across scenario changes and updates goals',t=>{
  const {fields,buttons,update}=view(t);
  update(cases);assert.equal(buttons[0]['aria-pressed'],'true');
  fields.date.value='2026-07-10';fields.date.onchange();
  buttons[2].onclick();
  assert.equal(fields.time.value,L.preset('gold',fields.date.value).slice(11));
  assert.match(fields.rows.innerHTML,/after sunset/);
  fields.time.value='08:10';fields.time.oninput();
  update([scenario(3600),scenario(5400,false)]);
  assert.equal(fields.time.value,'08:10');
  assert(fields.rows.innerHTML.includes('/#goal=3600&amp;at=2026-07-10T08%3A10'));
  assert.equal(fields.rows.innerHTML.match(/Ride with goal ↗/g).length,1);
  assert.match(fields.rows.innerHTML,/Imported route/);assert.match(fields.help.textContent,/Stop locations/);
  fields.date.value='2026-03-08';fields.time.value='02:30';fields.time.oninput();
  assert.equal(fields.body.hidden,true);assert(!fields.alert.hidden);assert(!fields.rows.innerHTML);
});
test('Imported-only widget hides presets and retains both calendar options',t=>{
  const {fields,update}=view(t,{...L,day(){throw Error('no sunlight')},preset(){throw Error('no preset')}});
  update([scenario(600,false),scenario(1200,false)]);
  assert(fields.presets.hidden);assert.equal(fields.sky.innerHTML,'');
  assert.equal(fields.rows.innerHTML.match(/data-trip-calendar/g).length,2);
  assert(!fields.rows.innerHTML.includes('sunset'));
});
test('Calendar action uses the chosen scenario and initiates a local .ics download',async t=>{
  const {fields,update}=view(t);
  const prior=globalThis.document;
  const anchor={click(){this.clicked=true},remove(){this.removed=true}};
  globalThis.document={createElement(name){assert.equal(name,'a');return anchor},body:{append(a){assert.equal(a,anchor)}}};
  t.after(()=>{globalThis.document=prior});
  let data;
  t.mock.method(URL,'createObjectURL',blob=>{data=blob;return 'blob:test'});
  t.mock.method(globalThis,'setTimeout',()=>0);
  update([scenario(1500),scenario(3000,false)]);
  fields.date.value='2026-07-10';fields.time.value='07:00';fields.time.onchange();
  fields.rows.onclick({target:{closest:()=>({dataset:{tripCalendar:'1'}})}});
  assert(anchor.clicked&&anchor.removed);assert.equal(anchor.download,'bike-ride.ics');
  assert.match(data.type,/text\/calendar/);assert.match(await data.text(),/DTEND:20260710T145000Z/);
});
