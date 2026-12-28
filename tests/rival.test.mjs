import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

// Keep the rider mesh and renderer out of these tests. Capture exactly what
// the adapter passes to the scene sampler, using real replay and goal clocks.
function fixture(){
  const ctx=createContext({});
  ctx.window=ctx;
  for(const name of ['activity','pace','guide','daylight','rival']){
    const filename='assets/ride/'+name+'.js';
    runInContext(readFileSync(filename,'utf8'),ctx,{filename})
  }
  const course={total:100,toScene:d=>d*.93};
  const track=ctx.activityReplay([
    {t:0,d:0,s:0},{t:10,d:50,s:40},{t:15,d:50,s:40},{t:25,d:100,s:80}
  ],80,25,100,'GPX',0);
  const target=ctx.recordedRide(track,course,'GPX');
  const args={course,target,pace:{kind:'EST'},d:25,t:8};
  ctx.LoopGhost={sample:(ref,t)=>ref.atTime(t)};
  return {ctx,args,...ctx.LoopRival}
}

test('forwards ride seconds and mapped metres, preserving the sampler result even behind or finished',()=>{
  const {ctx,args,frame}=fixture();
  const sample=Object.freeze({d:10,sceneD:9.3,gap:-15,mps:4,finished:false});
  ctx.LoopGhost.sample=(...a)=>{
    assert.deepEqual(a,[args.target,args.t,args.d,args.course,'ride']);
    return sample
  };
  assert.equal(frame(args),sample);
  const end={d:100,sceneD:93,gap:75,mps:0,finished:true};
  ctx.LoopGhost.sample=()=>end;
  assert.equal(frame({...args,t:45}),end);
  ctx.LoopGhost.sample=()=>null;
  assert.equal(frame(args),null);
  delete ctx.LoopGhost;
  assert.equal(frame(args),null)
});

test('recorded stops, rewinds and goal scaling preserve wheel speed and position',()=>{
  const {ctx,args,frame}=fixture();
  const check=(t,d,mps,target=args.target)=>{
    const got=frame({...args,target,t});
    assert.equal(got.d,d);assert.equal(got.mps,mps)
  };
  check(5,25,4);check(10,50,0);check(14,50,0);check(15,50,4);
  check(30,100,0);check(14,50,0);check(5,25,4);
  const goal=ctx.LoopGuide.targetPace(args.target,12.5);
  ctx.LoopGhost.sample=(ref,t,d,course,kind)=>{
    assert.equal(kind,'goal');
    return ref.atTime(t)
  };
  check(2.5,25,8,goal);check(6,50,0,goal);check(10,75,8,goal);
  check(5,25,4,{...args.target,kind:'EST'})
});

test('uncertainty on either track at the comparison point or at the reference rider hides the ghost',()=>{
  const {args,frame}=fixture();
  // Active rider at 25 m. Reference at 40 m. Endpoints are inclusive.
  const gap=(a,b)=>({uncertain:[[a,b]]});
  for(const [a,b] of [[20,25],[25,30]]){
    assert.equal(frame({...args,pace:gap(a,b)}),null);
    assert.equal(frame({...args,pace:{activity:gap(a,b)}}),null);
    assert.equal(frame({...args,target:{...args.target,activity:gap(a,b)}}),null)
  }
  const target={...args.target,activity:gap(39,41)};
  assert.equal(frame({...args,target}),null);
  assert.equal(frame({...args,target,t:9}).d,45);
  assert.equal(frame({...args,target,t:7}).d,35)
});

test('missing comparisons and invalid positions never reach the sampler',()=>{
  const {ctx,args,frame}=fixture();
  ctx.LoopGhost.sample=()=>assert.fail('sampled an invalid comparison');
  assert.equal(frame(),null);
  for(const bad of [{target:null},{pace:null},{target:{}},{course:null},{t:-1},{t:Infinity},{d:NaN},{d:-1},{d:101}]){
    assert.equal(frame({...args,...bad}),null)
  }
});

test('Pacific launch minute follows the saved instant through calendar changes and the DST boundaries',()=>{
  const {ctx,conditions}=fixture();
  for(const [start,local] of [
    ['2025-01-01T02:31:59.999Z','2024-12-31T18:31'],
    ['2024-02-29T17:29:00Z','2024-02-29T09:29'],
    ['2025-07-16T12:05:00+02:00','2025-07-16T03:05'],
    ['2025-03-09T09:59:12Z','2025-03-09T01:59'],
    ['2025-03-09T10:00:00Z','2025-03-09T03:00'],
    ['2025-11-02T09:00:00Z','2025-11-02T01:00']
  ])assert.equal(conditions({start},ctx.LoopLight).when,local);
  for(const start of [null,0,'','2025-02-29T08:00Z','2025-04-31T15:00Z','2025-05-31','2025-06-12T10:30',
    '2025-01-01T24:00:00Z','1999-04-12T12:00Z','2100-01-01T12:00Z'])
    assert.equal(conditions({start}).when,null)
});

test('only saved weather, surface and mph choices reach the preview, independently of a missing date',()=>{
  const {conditions}=fixture();
  const empty={when:null,weather:null,wind:null,surface:null};
  assert.deepEqual({...conditions()},empty);
  for(const wind of [null,-1,201,Infinity,NaN,'12',false]){
    const setup={weather:'<img>',surface:'Something else',notes:'private',wind};
    assert.deepEqual({...conditions({setup})},empty)
  }
  for(const weather of ['Sunny','Overcast','Rain','Windy','Fog','Snow'])
    for(const surface of ['Hardpack','Loose dirt','Paved','Mixed','Gravel','Muddy','Sand'])
      for(const wind of [0,7.5,200]){
        const setup=Object.freeze({weather,surface,wind,notes:'private'});
        assert.deepEqual({...conditions({setup})},{when:null,weather,surface,wind})
      }
});
