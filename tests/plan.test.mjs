import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults,normalizeSetup,speedForGrade,makeProfile,simulate,comparePlans,sensitivity,uncertainty,mountPlan} from '../assets/lab/plan.js';
const flat=(d=10000,g=0)=>({title:'Test route',id:'test',source:'GPX',points:[[0,0,100,0,0],[0,.1,100+g*d,100,d]]});
const near=(a,b,eps=1e-5)=>assert.ok(Math.abs(a-b)<eps,String(a)+' differs from '+String(b));
const base=makeProfile(flat());
test('steady speed balances power on flats, gradients and wind',()=>{
 for(const grade of [-.018,0,.015,.10])for(const windMph of [-7,0,9]){
   const s={...defaults,windMph,maxMph:55};
   const v=speedForGrade(grade,s),u=v+windMph*.44704;
   const work=v*((s.bikeKg+s.weightKg)*9.81*(s.crr+grade)/Math.hypot(1,grade)+.5*1.2*.40*u*Math.abs(u));
   near(work,.97*s.watts,.0004);
 }
});
test('more power and less rolling resistance shorten an otherwise equal flat ride',()=>{
 const a=simulate(base,defaults);
 assert.ok(simulate(base,{watts:170}).moving<a.moving);
 assert.ok(simulate(base,{crr:.014}).moving<a.moving);
 assert.ok(simulate(base,{windMph:2}).moving>a.moving);
 assert.ok(simulate(base,{windMph:-20}).moving<a.moving);
 assert.ok(simulate(base,{bikeKg:22}).moving>a.moving);
});
test('route gain is independent of bike selection and stops affect elapsed time only',()=>{
 const hill=makeProfile(flat(2000,.05));
 const a=simulate(hill,{stops:0}),b=simulate(hill,{stops:6});
 near(a.gain,100);near(b.elapsed-a.elapsed,360);near(b.moving,a.moving);
 assert.equal(comparePlans(a,b).gain,0);near(comparePlans(a,b).mph,0);
 assert.ok(simulate(hill,{}).mph<simulate(base,{}).mph);
 assert.ok(b.elapsedMph<b.mph);
});
test('signed differences, rolling sensitivity and uncertainty',()=>{
 const a=simulate(base,{}),b=simulate(base,{watts:180}),delta=comparePlans(a,b);
 assert.ok(delta.elapsed<0&&delta.mph>0);assert.equal(delta.distance,0);assert.equal(delta.gain,0);
 const other=comparePlans(a,simulate(makeProfile(flat(4200,.12)),{}));
 near(other.distance,-5800);near(other.gain,504);
 const q=uncertainty(base,{});assert.ok(q.low<a.elapsed&&q.high>a.elapsed);
 assert.deepEqual(sensitivity(base,{}).map(x=>Math.sign(x.seconds)),[-1,-1,-1,1]);
});
test('missing heights never create fake gain and are interpolated where possible',()=>{
 const blank=makeProfile({points:[[0,0,null,null,0],[0,.01,null,null,1500]]});
 assert.equal(blank.gain,null);assert.equal(blank.flat,true);assert.ok(blank.grades.every(g=>g===0));
 const p=makeProfile({points:[[1,1,51,0,500],[1,1,90,4,500],[1,2,null,6,550],[1,3,61,9,600]]});
 assert.ok(p.partial);near(p.gain,10);assert.ok(p.grades.every(g=>Math.abs(g-.1)<1e-7));
 assert.equal(comparePlans(simulate(blank,{}),simulate(p,{})).gain,null);
});
test('haversine fallback and supplied elevation remain distinct from modeled grade',()=>{
 const p=makeProfile({points:[[0,0,4],[0,.01,5]],gain:10});
 near(p.distance,1111.94926645);near(p.gain,10);near(p.modeledGain,1);
});
test('bad data, unsupported API records and degenerate routes are refused',()=>{
 for(const ride of [null,{points:[]},{points:[[2,3],[2,3]]},{points:[[2,null],[2,3]]},{...flat(),source:'strava_api'},{...flat(),provider:'Strava'}]){
   assert.throws(()=>makeProfile(ride));
 }
 assert.ok(makeProfile({...flat(),source:'GPX upload'}));
});
test('input constraints, steep descents and a large synthetic route stay finite',()=>{
 const s=normalizeSetup({watts:NaN,windMph:-30,stops:-2,weightKg:'73'});
 assert.equal(s.watts,155);assert.equal(s.windMph,-25);assert.equal(s.stops,0);assert.equal(s.weightKg,73);
 const descent=simulate(makeProfile(flat(1500,-.28)),{maxMph:16});near(descent.mph,16);near(descent.capped,1);
 const p=makeProfile({points:Array.from({length:100001},(_,i)=>[10,12+i*.00001,100+Math.cos(i*.005)*20,null,i])});
 assert.ok(p.grades.length<=2200);assert.ok(Number.isFinite(simulate(p,s).elapsed));
});
test('timing, tire labels and pressure cannot influence the grade model',()=>{
 const m=flat(),p=makeProfile(m);m.points[1][3]=50000;
 assert.deepEqual(simulate(p,{}),simulate(makeProfile(m),{tires:'test',frontPsi:11,rearPsi:52}));
});
test('synthetic DOM wiring supports history entry, manual edits, presets, reset and clean removal',async()=>{
 class Mock {
   constructor(data={}){this.dataset=data;this.style={setProperty(){}};this.options=[];this.nodes={}}
   setAttribute(k,v){this[k]=v}
   add(v){this.options.push(v)}
   replaceChildren(h){this.host=h}
   remove(){this.removed=true}
   querySelector(s){
     if(!this.nodes[s]){assert.ok(this.innerHTML.includes(s.slice(1,-1)),s);this.nodes[s]=new Mock()}
     return this.nodes[s];
   }
   querySelectorAll(s){
     const k=s.slice(6,-1),re=new RegExp('data-'+k+'="([^"]+)"','g');
     return [...this.innerHTML.matchAll(re)].map(([key,v])=>(this.nodes['['+key+']']??=new Mock({[k]:v})));
   }
   get valueAsNumber(){return Number(this.value)}
 }
 globalThis.document={createElement:()=>new Mock()};globalThis.Option=class{constructor(title,value){this.text=title;this.value=value}};
 try{
   const root=new Mock(),expected='<img src=x>Uploaded',other={...flat(1600,.015),id:'import',title:expected};
   const cleanup=mountPlan(root,{rides:[other,{...flat(),id:'api',source:'strava_api'}],loadRide:async id=>id==='import'?other:null,
    selectedRideId:'import',fullerton:flat(),presets:[{name:'Local bike',setup:{bikeKg:12,watts:165,crr:.018}}]});
   const $=k=>root.host.querySelector('[data-'+k+']');
   await new Promise(done=>setImmediate(done));
   assert.equal($('route').options.length,2);assert.equal($('title="0"').textContent,expected);assert.equal($('title="1"').textContent,expected);
   $('preset').value=0;$('preset').onchange();assert.equal($('number="watts"').value,165+'');
   $('number="watts"').value=200;$('number="watts"').oninput();assert.equal($('match').hidden,false);
   $('match').onclick();assert.equal($('match').hidden,true);
   $('copy').onclick();assert.equal($('head').textContent,'Same elapsed time');
   $('route').value=0;await $('route').onchange();assert.equal($('title="1"').textContent,'Test route');
   $('reset').onclick();assert.equal($('title="1"').textContent,expected);
   $('surface="0.03"').onclick();assert.match($('head').textContent,/slower/);
   cleanup();assert.ok(root.host.removed);
 }finally{delete globalThis.document;delete globalThis.Option}
});
test('independent constant-grade checks for a synthetic 1 km test course',()=>{
 for(const [grade,kg,expected] of [[0,90,157.51],[.05,90,404.03],[.05,92,412.38],[-.05,90,111.11]]){
   const scenario={bikeKg:kg-75,weightKg:75,watts:150,crr:.015,windMph:0,stops:0,dragArea:.40,maxMph:9/.44704};
   const out=simulate(makeProfile(flat(1000,grade)),scenario);
   near(out.elapsed,expected,.00501);
 }
});
test('total mass accounts once for rider, bike and cargo, at fixed power and wind',()=>{
 const settings={weightKg:70,kitKg:5,bikeKg:15,watts:150,crr:.015,dragArea:.4,maxMph:9/.44704,windMph:0,stops:0};
 for(const [g,secs] of [[0,157.51],[.05,404.03],[-.05,111.11]]){
   const course=makeProfile(flat(1000,g)),a=simulate(course,settings);
   near(a.moving,secs,.02);
   near(a.moving,simulate(course,{...settings,weightKg:75,kitKg:0}).moving);
   near(a.moving,simulate(course,{...settings,bikeKg:20,kitKg:0}).moving);
   if(g===.05)near(simulate(course,{...settings,kitKg:7}).moving,412.38,.02)
 }
});
