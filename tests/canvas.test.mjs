// Run with node --test tests/canvas.test.mjs from the staging root.
// Real fallback, atmosphere, ghost and course math, with a recording 2D
// context. The independent pixel tests run via tests/render.mjs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';

function mockCanvas(record=false){
  const state={globalAlpha:1},stack=[],commands=[];
  const cache={};
  const context=new Proxy(state,{
    get(target,key){
      if(key in target)return target[key];
      return cache[key]??=(...args)=>{
        for(const value of args)if(typeof value==='number')assert.ok(Number.isFinite(value),key);
        if(record)commands.push([key,key==='stroke'?state.strokeStyle:'',...args.map(a=>typeof a==='object'?'asset':a)]);
        if(key==='save')stack.push({...state});
        if(key==='restore'){assert.ok(stack.length);Object.assign(state,stack.pop())}
        if(key==='drawImage')assert.ok(args[0]);
        if(key==='createLinearGradient'||key==='createRadialGradient')return {addColorStop(t){assert.ok(t>=0&&t<=1)}};
      };
    },
    set(target,key,v){
      if(key==='globalAlpha')assert.ok(v>=0&&v<=1,'alpha out of range');
      target[key]=v;
      return true;
    }
  });
  return {clientWidth:390,clientHeight:844,getContext:()=>context,
    reset(){commands.length=0},commands,balanced(){assert.equal(stack.length,0)}};
}

function make(build){
  const env=vm.createContext({devicePixelRatio:2,document:{createElement:()=>mockCanvas()}});
  env.window=env;
  for(const file of ['route','heights','relief','course','art','vegetation','loop','shared',
      'alignment','pace','guide','suncalc','daylight','fallback','atmosphere','ghost']){
    const path=new URL('../assets/ride/'+file+'.js',import.meta.url);
    vm.runInContext(readFileSync(path,'utf8'),env,{filename:file+'.js'});
  }
  const art=new Proxy({sign(){}},{get:(obj,key)=>obj[key]||{width:3072,height:1120}});
  const simulation=env.simulatedRide(env.course,env.layout);
  const riderCalls=[];
  const paint=env.LoopGhost.draw2D;
  env.LoopGhost.draw2D=(c,ghost,A,B,u,quiet)=>{
    assert.ok(u>=0&&u<=1);assert.ok(A.z>0&&B.z>0);
    riderCalls.push({ghost,A,B,u,alpha:c.globalAlpha,quiet});
    return paint(c,ghost,A,B,u,quiet)
  };
  return {env,simulation,riderCalls,create:canvas=>env.canvasRide(canvas,art,env.layout)}
}

for(const build of ['bundled']){
  const {env,simulation,riderCalls,create}=make(build);
  const {layout,course,sceneCourse,LoopLight,LoopGhost,LoopGuide}=env;
  const tunnelIndex=layout.legs.findIndex(([,kind])=>kind==='tunnel');
  const enter=layout.legs[tunnelIndex][0],exit=layout.legs[tunnelIndex+1][0];
  test(build+' · finite projected coordinates at every chapter, tunnel and hard seek',()=>{
    const canvas=mockCanvas(),ride=create(canvas);
    assert.ok(canvas.width*canvas.height<=1602000);
    const stations=[0,100,enter+.01,enter+8,exit-.9,sceneCourse.total-150,sceneCourse.total*.9,
      sceneCourse.total,sceneCourse.total*.8,0,...course.stages.map(q=>course.toScene(q.d))];
    const goal=LoopGuide.targetPace(simulation,simulation.duration*.9995);
    const recorded={duration:simulation.duration*.9998,atTime:t=>simulation.atTime(t/.9998)};
    const trailing=LoopGuide.targetPace(simulation,simulation.duration*1.01);
    let count=0;
    for(const s of stations){
      const d=course.fromScene(s),elapsed=simulation.timeAt(d);
      for(const weather of ['clear','overcast','rain','fog'])for(const hr of ['12','22']){
        const startMs=LoopLight.parse('2026-12-15T'+hr+':00')-1000*elapsed;
        ride.setConditions({elapsed,speed:16,startMs,weather,mps:simulation.atTime(elapsed).mps,reducedMotion:count%3===1});
        const pace=[goal,recorded,null,trailing][count%4];
        ride.setGhost(LoopGhost.sample(pace,elapsed,d,course,pace===goal?'goal':'ride'));
        assert.ok(Number.isFinite(ride.draw(d)));canvas.balanced();count++
      }
    }
    assert.equal(count,272);
    for(const kind of ['goal','ride'])assert.ok(riderCalls.some(call=>call.ghost.kind===kind));
  });
  test(build+' · seeking, visibility, weather and repeated pause frames',()=>{
    const canvas=mockCanvas(true),ride=create(canvas);
    const d=course.total*.37,t=simulation.timeAt(d),goal=LoopGuide.targetPace(simulation,simulation.duration*.999);
    ride.setLight({altitude:.6,azimuth:.5});
    function draw({elapsed=t,reference=goal,station=d,weather='rain',reducedMotion=false}={}){
      const ghost=LoopGhost.sample(reference,t,station,course,'goal');
      ride.setConditions({weather,elapsed,mps:4.8,windMps:9,reducedMotion});
      ride.setGhost(ghost);
      canvas.reset();riderCalls.length=0;ride.draw(station);canvas.balanced();
      if(!ghost||ghost.gap<=0)assert.equal(riderCalls.length,0);
      else {
        assert.equal(riderCalls.length,1);
        const call=riderCalls[0];
        assert.equal(call.ghost.d,reference.atTime(t).d);
        assert.equal(call.quiet,reducedMotion);
        assert.ok(call.alpha>0&&call.alpha<1);
      }
      return canvas.commands.slice()
    }
    const normal=draw();
    assert.deepEqual(normal,draw());
    draw({reference:null,station:course.total*.93});draw({station:d+20});
    assert.deepEqual(normal,draw());
    assert.notDeepEqual(normal,draw({elapsed:t+.3}));
    assert.notDeepEqual(normal,draw({weather:'clear'}));
    assert.notDeepEqual(normal,draw({reference:null}));
    assert.deepEqual(draw({reducedMotion:true}),draw({elapsed:t+6,reducedMotion:true}));
    const rainfall=cmds=>cmds.filter(([k,style])=>k==='stroke'&&style==='#deefff').length;
    assert.equal(rainfall(normal),2);
    assert.equal(rainfall(draw({station:course.fromScene(enter+11),reference:null})),0);
  });
}
