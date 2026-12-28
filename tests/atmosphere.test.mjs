// Real local SunCalc and Three builds. Synthetic timestamps and replay data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const scope=vm.createContext({});
scope.window=scope;
for(const asset of ['three.min','suncalc','daylight','atmosphere',
                    'ghost','rival','conditions','guide']){
  const path=new URL('../assets/ride/'+asset+'.js',import.meta.url);
  vm.runInContext(readFileSync(path,'utf8'),scope,{filename:asset+'.js'});
}
const {LoopAtmosphere:A,LoopLight:L,LoopRival:R,THREE:T}=scope;
const close=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);
const startMs=L.parse('2026-09-14T18:15');
const manual={azimuth:.37,altitude:.42};
const midnight={startMs:L.parse('2026-05-01T00:00')};

test('daylight fallback, manual sun, exact Pacific departure and elapsed seconds',()=>{
  const neutral=A.frame();
  assert.ok(neutral.day===1&&neutral.direct===1&&neutral.beam===0);
  assert.equal(A.frame({},manual).alt,.42);
  for(const elapsed of [0,23.37,300,2400,3600,6000,6*3600]){
    const sun=L.sun(startMs+elapsed*1000), heading=3.29;
    for(const speed of [.5,1,2,4,8,16]){
      const f=A.frame({startMs,elapsed,speed},manual,heading);
      close(f.alt,sun.altitude);close(f.angle,sun.azimuth+Math.PI-heading);
      close(f.clock,elapsed)
    }
  }
  assert.ok(A.frame({startMs}).alt>0);
  assert.ok(A.frame({startMs,elapsed:6000}).beam>.99);
  assert.ok(A.frame(midnight).day===0);
  assert.ok(A.frame({startMs:L.parse('2026-07-01T12:00')}).alt>A.frame({startMs:L.parse('2026-12-01T12:00')}).alt);
  assert.ok(!L.parse('2026-03-08T02:30'));
  const winter=L.parse('2026-03-08T01:59');
  assert.equal(L.stamp(winter+120000),'2026-03-08T03:01')
});

test('twilight changes smoothly and a seek back across it recovers the same light',()=>{
  let previous=A.frame({startMs});
  for(let elapsed=1;elapsed<8100;elapsed+=5){
    const next=A.frame({startMs,elapsed});
    for(const k of ['day','beam','low','dusk','direct'])assert.ok(Math.abs(next[k]-previous[k])<.009,k);
    for(const k of ['air','zenith','tint'])next[k].forEach((v,i)=>close(v,previous[k][i],.009));
    previous=next
  }
  assert.deepEqual(A.frame({startMs,elapsed:0}),A.frame({startMs}));
});

test('weather, bounded wind, shelter, reduced animation and optional numeric overrides',()=>{
  const [clear,grey,fog,rain]=['clear','overcast','fog','rain'].map(weather=>A.frame({weather}));
  assert.ok(clear.density<grey.density&&grey.density<rain.density&&rain.density<fog.density);
  assert.ok(clear.direct>grey.direct&&fog.direct<.01&&rain.direct<.01);
  assert.equal(rain.rain,1);assert.equal(rain.wet,1);
  assert.equal(A.frame({weather:'rain'},null,0,true).rain,0);
  assert.ok(A.frame({},null,0,true).beam>.7);
  close(A.frame({windBearing:270,windMps:6},null,0).cross,6);
  close(A.frame({windBearing:270,windMps:6},null,Math.PI).cross,-6);
  close(A.frame({windBearing:0,windMps:6},null,0).along,-6);
  const limited=A.frame({windMps:5000,elapsed:60,reducedMotion:true,speed:100,wet:99,rain:.3});
  assert.equal(limited.wind,32);assert.equal(limited.clock,0);assert.equal(limited.speed,16);
  assert.equal(limited.wet,1);assert.equal(limited.rain,.3);
  assert.deepEqual(clear,A.frame({weather:'constructor',elapsed:NaN,windMps:Infinity}));
});

test('single GPU rain draw, immutable particle buffer and deterministic uniforms on stops/seek',()=>{
  for(const clientWidth of [390,1280]){
    const world=new T.Scene();world.fog=new T.FogExp2();
    const a=A.create({T,world,canvas:{clientWidth}}),u=a.uniforms;
    const drops=world.children[0],seeds=drops.geometry.attributes.position.array;
    assert.equal(world.children.length,1);assert.equal(drops.visible,false);
    assert.equal(seeds.length,(clientWidth<700?460:990)*6);
    const opts={startMs,elapsed:81.2,weather:'rain',mps:0,windMps:9,speed:16};
    function capture(elapsed,reducedMotion=false,tunnel=false){
      a.setConditions({...opts,elapsed,reducedMotion});
      const f=a.update(270,1.17,tunnel);
      close(world.fog.density,f.density);
      assert.ok(drops.geometry.attributes.position.array===seeds);
      return {rain:drops.material.uniforms.fall.value.toArray(),drift:u.drift.value.toArray(),
        breeze:u.breeze.value.toArray(),lamp:u.headlamp.value,air:u.air.value.toArray()};
    }
    const initial=capture(81.2);
    assert.ok(drops.visible);assert.ok(drops.material.depthTest&&!drops.material.depthWrite);
    assert.notDeepEqual(initial.rain,capture(81.6).rain);
    capture(4400);assert.deepEqual(initial,capture(81.2));
    const steady=capture(81,true);
    for(const k of ['rain','drift','breeze'])assert.deepEqual(steady[k],capture(86,true)[k]);
    capture(80,false,true);assert.equal(drops.visible,false);
    a.setConditions(null);a.setLight(manual);
    const state=a.update(270,0,false);close(state.alt,manual.altitude);
    assert.equal(drops.visible,false);a.dispose();assert.equal(world.children.length,0)
  }
});

test('integration with the controls and timing adapter uses logged instant and mph exactly once',()=>{
  const el={climate:{},skyBadge:{}};
  scope.document={getElementById:id=>el[id]};
  scope.location={hash:''};scope.URLSearchParams=URLSearchParams;
  scope.matchMedia=()=>({matches:true});
  const course={total:100,toScene:d=>d*1.35,at:d=>({lat:33+d*.0001,lon:-117})};
  let start='2026-01-01T10:00',options;
  const climate=scope.rideConditions({course,getStart:()=>start,lights:s=>{start=s},update:()=>{}});
  const logged='2026-11-01T01:30:34.123-08:00';
  climate.recorded({start:logged,setup:{wind:20,windDir:'Headwind',weather:'Rain'}});
  climate.scene({setConditions:v=>{options=v}},33,11,4,16);
  assert.equal(options.startMs,Date.parse(logged));
  assert.equal(options.weather,'rain');assert.equal(options.reducedMotion,true);
  close(options.windMps,8.9408);close(options.windBearing,0);
  close(A.frame(options).alt,L.sun(Date.parse(logged)+33000).altitude);
  const pace={duration:2460,atTime:t=>({d:t/24.6,mps:1/24.6})};
  const target=scope.LoopGuide.targetPace(pace,2400);
  const g=R.frame({target,pace,d:50,t:1230,course});
  close(g.d,51.25);close(g.sceneD,g.d*1.35);close(g.gap,1.25);assert.equal(g.kind,'goal');
  assert.equal(R.frame({target,pace:{...pace,uncertain:[[49,51]]},d:50,t:1230,course}),null);
});
