// Exercise both time controls and the scene with the same synthetic lap.
// No browser, rider files, account or network access.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

function fixture(hash=''){
  const cells=new Map();
  function get(id){
    if(!cells.has(id))cells.set(id,{
      style:{},classList:{toggle(){}},setAttribute(){},
      setCustomValidity(message){this.message=message},
      reportValidity(){return !this.message},close(){this.closed=true}
    });
    return cells.get(id)
  }
  const morning={dataset:{clock:'morning'},setAttribute(){}};
  const document={getElementById:get,querySelectorAll:q=>q==='[data-clock]'?[morning]:[]};
  const ctx=createContext({URLSearchParams,document,location:{hash,search:''},matchMedia:()=>({matches:false})});
  ctx.window=ctx;
  for(const name of ['suncalc','daylight','guide','rival','conditions','ride-panel']){
    const filename='assets/ride/'+name+'.js';
    runInContext(readFileSync(filename,'utf8'),ctx,{filename})
  }
  const course={total:15000,MILE:1609.344,chapter:()=>({i:0}),stages:[{d:0,name:'Loop'}],
    at:d=>({lat:33+d/111195,lon:-117}),elev:()=>0};
  const simulation={duration:3000,timeAt:d=>d/5};
  const panel=ctx.makeRidePanel({course,simulation,show(){},update(){}});
  function view(t=0){
    let options,sun;
    const ride={setConditions:v=>{options=v},setLight:v=>{sun=v}};
    panel.render(t*5,t,simulation,ride);
    panel.scene(ride,5,16);
    get('guide').onclick();
    return {...options,sun,current:get('localTime').textContent,note:get('lightNote').textContent}
  }
  return {get,view,morning,light:ctx.LoopLight,load:record=>panel.reference(null,record)}
}

test('guide, sun and scene share the exact instant across both Pacific clock changes',()=>{
  const {load,view,light}=fixture();
  for(const [start,current,finish] of [
    ['2026-11-01T01:15:50.250-07:00','1:00 AM','1:05 AM'],
    ['2026-11-01T09:15:50.250Z','2:00 AM','2:05 AM'],
    ['2026-03-08T01:15:50.250-08:00','3:00 AM','3:05 AM']
  ]){
    load({start});
    const ms=Date.parse(start),s=view(2650);
    assert.equal(s.startMs,ms);
    assert.equal(s.sun.altitude,light.sun(ms+44*60000).altitude);
    assert.equal(s.current,current+' PT');
    assert.ok(s.note.startsWith('Return '+finish+' ·'),s.note);
    assert.equal(view(0).startMs,ms)
  }
  load({start:'2026-03-08T01:59:34.123-08:00'});
  assert.equal(view(25).current,'1:59 AM PT');
  assert.equal(view(26).current,'3:00 AM PT');
  assert.equal(light.forecast('2026-03-08T02:30',3000),null);
  assert.equal(light.forecast('2026-11-01T01:15',3000).start,Date.parse('2026-11-01T08:15:00Z'))
});

test('manual edits use wall time and restoring logged conditions recovers the second 1 AM',()=>{
  const {get,load,view,light}=fixture();
  const start='2026-11-01T01:15:50.250-08:00';
  load({start});
  view();
  const date=get('guideStart');
  date.value='2026-11-01T01:20';date.onchange();
  assert.equal(view().startMs,Date.parse('2026-11-01T01:20:00-07:00'));
  get('climate').onclick();
  const time=get('skyTime');
  time.value='2026-11-01T05:20';time.onchange();
  assert.equal(view().startMs,light.parse('2026-11-01T05:20'));
  get('climate').onclick();get('useSaved').onclick();
  assert.equal(view().startMs,Date.parse(start))
});

test('missing starts and a return to simulation cannot inherit another ride’s time or rain',()=>{
  for(const hash of ['','#at=2026-05-10T08:45&wind=-7']){
    const {load,view}=fixture(hash);
    const initial=view();
    for(const start of [undefined,'2026-10-12','2026-02-30T08:45:00Z','invalid']){
      load({start:'2026-11-01T09:15:50Z',setup:{weather:'Rain',wind:20}});
      assert.equal(view().weather,'rain');
      load({start,setup:{weather:'Fog'}});
      const missing=view();
      assert.equal(missing.startMs,initial.startMs);
      assert.equal(missing.weather,'fog');
      load(null);
      const reset=view();
      for(const key of ['startMs','weather','windMps','windBearing'])assert.equal(reset[key],initial[key])
    }
  }
});

test('a valid preset or logged time clears an invalid spring clock entry',()=>{
  for(const restore of [false,true]){
    const {load,get,morning}=fixture();
    load({start:'2026-03-08T09:45:00Z'});
    get('climate').onclick();
    const time=get('skyTime');
    time.value='2026-03-08T02:30';time.onchange();
    assert.equal(time.reportValidity(),false);
    get('applyLight').onclick();assert.ok(!get('panel').closed);
    (restore?get('useSaved'):morning).onclick();
    assert.equal(time.reportValidity(),true);
    get('applyLight').onclick();assert.ok(get('panel').closed)
  }
});
