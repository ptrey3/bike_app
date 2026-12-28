// Drive the player and ride guide together. Deliver the same saved.js callbacks
// in a controlled order, without files, network, animation timers or a renderer.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';

function player(hash='',search=''){
  const cells=new Map(),events={};
  function get(id){
    if(!cells.has(id))cells.set(id,{
      id,style:{setProperty(){}},firstElementChild:{},attrs:{},classes:new Set(),
      classList:{
        toggle(k,on=!get(id).classes.has(k)){if(on)get(id).classes.add(k);else get(id).classes.delete(k)},
        contains:k=>get(id).classes.has(k)
      },
      setAttribute(k,v){this.attrs[k]=String(v)},querySelector:get,contains(){return false},
      appendChild(){},showModal(){this.open=true},close(){this.open=false;this.onclose?.()},
      focus(){
        if(id==='view'&&this.tabIndex==null)return;
        document.activeElement=this
      },
      matches:q=>q.includes('button:focus-visible')&&document.activeElement===get(id)&&
        ['play','restoreControls','device','menuButton'].includes(id),
      click(){this.onclick?.()}
    });
    return cells.get(id)
  }
  const document={getElementById:get,querySelector:get,querySelectorAll:()=>[],body:get('body'),
    activeElement:get('body'),createElement:get,addEventListener:(name,fn)=>events[name]=fn};
  get('seek').parentElement=get('timeline');get('speeds').hidden=true;
  const stages=[{i:0,d:0,name:'Start'},{i:1,d:5000,name:'Middle'}];
  const course={total:10000,MILE:1609.344,feet:3.28,stages,chapter:d=>stages[+(d>=5000)],
    track:[],at:()=>({lat:33,lon:-117}),clamp:(x,lo,hi)=>Math.min(hi,Math.max(lo,x)),
    elev:d=>100+d/100,grade:()=>1,toScene:d=>d};
  const pace=duration=>({duration,format:'GPX',distance:course.total,timeAt:d=>duration*d/course.total,
    atTime:t=>({d:course.total*t/duration,mps:course.total/duration})});
  const ctx=createContext({document,location:{hash,search,pathname:'/'},history:{replaceState(){}},
    URLSearchParams,course,layout:{vibration:()=>0},makeTrail:()=>({draw:()=>0}),
    makeTrailHunt:()=>({active:()=>false}),simulatedRide:()=>pace(3600),
    libraryPace:r=>pace(r.elapsed),readActivity:()=>pace(3150),recordedRide:a=>a,mph:()=>0,
    LoopLight:{parse:()=>1,preset:()=>'',sun(){},forecast:()=>({}),clock:()=>''},
    requestAnimationFrame:()=>1,addEventListener(){},setTimeout(){},clearTimeout(){}});
  ctx.window=ctx;
  for(const name of ['guide','ride-panel','player']){
    const filename='assets/ride/'+name+'.js';
    runInContext(readFileSync(filename,'utf8'),ctx,{filename});
  }
  const guide=()=>get('guide').click();
  function goal(minutes){
    guide();get('goalMinutes').value=String(minutes);
    get('targetForm').onsubmit({preventDefault(){}})
  }
  function key(key){
    const target=document.activeElement;
    const e={key,code:key===' '?'Space':key,target,preventDefault(){this.defaultPrevented=true}};
    events.keydown(e);
    if(!e.defaultPrevented&&key===' '&&target.matches('button:focus-visible'))target.click();
    return !!e.defaultPrevented
  }
  return {get,guide,goal,key,document,pace,saved:ctx.savedGoal,load:ctx.useStoredPace}
}

test('a delayed personal goal remains available without replacing a newer session goal',()=>{
  const {get,goal,saved,guide}=player('#personal=1&chapter=2');
  goal(45);saved(2400);
  assert.equal(get('rideGap').textContent,'07:30 behind');
  guide();
  assert.match(get('guideTimes').innerHTML,/Time goal/);
  assert.equal(get('usePersonal').textContent,'My goal · 40:00');
  get('usePersonal').click();
  assert.equal(get('rideGap').textContent,'10:00 behind');
});

test('clearing the session goal or hiding its ghost survives both late callbacks',()=>{
  for(const clear of [true,false]){
    const {get,goal,saved,load,guide}=player('#personal=1&chapter=2','?ride=test');
    goal(45);
    if(clear){guide();get('clearGoal').click()}else get('ghost').click();
    load({id:'test',elapsed:3000},null);saved(2400);
    assert.equal(get('rideClock').textContent,'25:00');
    assert.equal(get('ghost').attrs['aria-pressed'],'false');assert.ok(get('pacer').hidden);
    assert.equal(get('rideGap').textContent,clear?'05:00 ahead':'02:30 behind');
    guide();assert.equal(get('usePersonal').textContent,'My goal · 40:00')
  }
});

test('a late comparison supplies the GPS option without replacing the chosen target',()=>{
  const {get,goal,load,pace,guide}=player('#chapter=2','?ride=test&against=other');
  goal(45);load({id:'test',elapsed:3000},pace(2880));
  assert.equal(get('rideGap').textContent,'02:30 behind');
  guide();assert.equal(get('raceGPS').hidden,false);get('raceGPS').click();
  assert.equal(get('rideGap').textContent,'01:00 behind')
});

test('a practice ghost chosen before a saved goal arrives stays on the practice clock',()=>{
  const {get,guide,saved}=player('#personal=1&chapter=2');
  get('ghost').click();saved(2400);
  assert.equal(get('rideGap').textContent,'00:15 behind');
  guide();assert.match(get('guideTimes').innerHTML,/Practice/);get('toggleRival').click();
  assert.equal(get('ghost').attrs['aria-pressed'],'false')
});

test('an open guide updates the target, splits and ghost action when a personal link finishes loading',()=>{
  const {get,guide,saved}=player('#personal=1&chapter=2');
  guide();
  assert.equal(get('toggleRival').textContent,'Show ghost');
  assert.equal(get('usePersonal').hidden,true);
  saved(2400);
  assert.equal(get('usePersonal').hidden,false);
  assert.equal(get('usePersonal').textContent,'My goal · 40:00');
  assert.equal(get('goalMinutes').defaultValue,'40');
  assert.equal(get('clearGoal').hidden,false);
  assert.match(get('guideTimes').innerHTML,/My goal.*10:00 behind/);
  assert.equal(get('splitTitle').textContent,'vs My goal');
  assert.match(get('guideSplit0').innerHTML,/\+10:00/);
  assert.equal(get('toggleRival').textContent,'Hide ghost');
  assert.equal(get('ghost').attrs['aria-pressed'],'true');
  get('toggleRival').click();
  assert.equal(get('ghost').attrs['aria-pressed'],'false');
  assert.equal(get('rideGap').textContent,'10:00 behind')
});

test('late GPS and personal options preserve the open guide, editing focus, scroll and drafts',()=>{
  const {get,guide,document,load,pace,saved}=player('#personal=1&chapter=2','?ride=test&against=other');
  guide();
  const field=get('goalMinutes'),content=get('panelContent');
  Object.defineProperty(content,'innerHTML',{set(){assert.fail('must not rebuild an open guide')}});
  field.value='54.5';field.focus();content.scrollTop=145;
  get('guideStart').value='2026-12-03T06:00';
  load({id:'test',elapsed:3000},pace(2880));
  assert.match(get('guideTimes').innerHTML,/GPS pace.*GPS ghost/);
  assert.equal(get('raceGPS').hidden,false);
  saved(2400);
  assert.match(get('guideTimes').innerHTML,/GPS pace.*My goal/);
  assert.equal(document.activeElement,field);
  assert.equal(content.scrollTop,145);
  assert.equal(field.value,'54.5');
  assert.equal(get('guideStart').value,'2026-12-03T06:00');
  get('targetForm').onsubmit({preventDefault(){}});
  assert.equal(get('rideGap').textContent,'02:15 ahead')
});

test('a saved goal offered while viewing a session does not replace that session',()=>{
  const {get,guide,goal,saved}=player('#personal=1&chapter=2');
  goal(45);guide();saved(2400);
  assert.equal(get('goalMinutes').defaultValue,'45');
  assert.match(get('guideTimes').innerHTML,/Time goal.*07:30 behind/);
  assert.equal(get('usePersonal').hidden,false);
  get('usePersonal').click();
  assert.equal(get('rideGap').textContent,'10:00 behind')
});

test('a manual file replaces the link while its delayed ride and personal goal are pending',async()=>{
  const {get,load,saved,guide}=player('#personal=1&chapter=2','?ride=test');
  get('device').click();
  const input=get('localRide');
  input.isConnected=true;input.files=[{size:6,text:async()=>'<gpx/>'}];
  await input.onchange();get('panel').close();
  load({id:'test',elapsed:3000},null);saved(2400);
  assert.equal(get('rideClock').textContent,'26:15');
  assert.equal(get('rideLibrary').href,'/library');
  assert.equal(get('ghost').attrs['aria-pressed'],'false');
  guide();assert.equal(get('usePersonal').textContent,'My goal · 40:00')
});

test('untouched personal, comparison and ordinary links keep their defaults',()=>{
  const personal=player('#personal=1&chapter=2','?ride=test');
  personal.load({id:'test',elapsed:3000},null);personal.saved(2400);
  assert.equal(personal.get('rideGap').textContent,'05:00 behind');
  assert.equal(personal.get('ghost').attrs['aria-pressed'],'true');
  const comparison=player('#chapter=2','?against=other');
  comparison.load(null,comparison.pace(3000));comparison.saved(2400);
  assert.equal(comparison.get('rideGap').textContent,'05:00 behind');
  assert.equal(comparison.get('ghost').attrs['aria-pressed'],'true');
  const ordinary=player();ordinary.saved(2400);
  assert.equal(ordinary.get('ghost').attrs['aria-pressed'],'false');
  ordinary.guide();assert.equal(ordinary.get('usePersonal').textContent,'My goal · 40:00');
  const planner=player('#goal=2700&chapter=2');planner.saved(2400);
  assert.equal(planner.get('rideGap').textContent,'07:30 behind')
});

test('Space pauses and resumes in the hidden cockpit, with native activation on a focused button',()=>{
  const {get,key,document}=player();
  key(' ');assert.equal(get('playLabel').textContent,'Pause');
  key('h');assert.equal(document.activeElement.id,'view');
  assert.equal(get('view').tabIndex,-1);
  assert.ok(key(' '));assert.equal(get('playLabel').textContent,'Play');
  assert.ok(document.body.classList.contains('clear'));
  key(' ');assert.equal(get('playLabel').textContent,'Pause');
  get('restoreControls').focus();assert.equal(key(' '),false);
  assert.equal(document.body.classList.contains('clear'),false);
  assert.equal(document.activeElement.id,'play');assert.equal(get('playLabel').textContent,'Pause')
});
