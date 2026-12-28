// Node built-ins only. Loads the renderer and the player's pinned
// Three build and course assets, never an activity or a browser profile.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const build='bundled';
const runtime=vm.createContext({});
runtime.window=runtime;
for(const file of ['route','heights','relief','course','vegetation','three.min','loop',
                    'shared','alignment','pace','guide','ghost']) {
  const path=new URL('../assets/ride/'+file+'.js',import.meta.url);
  vm.runInContext(readFileSync(path,'utf8'),runtime,{filename:file+'.js'});
}
const {LoopGhost:G,LoopGuide,THREE:T,layout,course,sceneCourse}=runtime;
const near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<=tol,a+' ≈ '+b);
const flat={total:100,toScene:d=>d*1.25};
const pace={
  duration:15,
  atTime(t) {
    assert.ok(t>=0 && t<=this.duration);
    if(t<4)return {d:t*10,mps:10};
    if(t<9)return {d:40,mps:0};
    return {d:40+10*(t-9),mps:10};
  }
};

test('sample uses the comparison clock through a stop, two passes, a seek and replay',()=>{
  const delta=t=>G.sample(pace,t,t*6,flat);
  assert.equal(delta(0).gap,0);
  assert.equal(delta(4).gap,16);
  const a=delta(6);
  assert.equal(a.d,40);
  assert.equal(a.sceneD,50);
  assert.equal(a.mps,0);
  assert.equal(delta(8).gap,-8);
  assert.equal(delta(12.5).gap,0);
  assert.equal(delta(14).gap,6);
  assert.deepEqual(delta(6),a);
  const end=delta(16);
  assert.equal(end.d,100);
  assert.equal(end.finished,true);
  assert.equal(end.mps,0);
  assert.equal(delta(0).d,0);
  // Speed multipliers change how often elapsed samples are taken, never
  // where the rider is at a given elapsed second.
  for(const speed of [1,2,4,8,16])assert.deepEqual(delta(6/speed*speed),a);
});

test('fast goal uses the same elapsed seconds, independently of the rider',()=>{
  const target=LoopGuide.targetPace(pace,12);
  const sample=t=>G.sample(target,t,7.5*t,flat,'goal');
  assert.equal(sample(2).kind,'goal');
  assert.equal(sample(2).gap,10);
  near(sample(2).mps,12.5);
  assert.equal(sample(6).gap,-5);
  near(sample(10).gap,0);
  assert.ok(sample(11).gap>0);
  assert.equal(sample(12).finished,true);
  assert.equal(sample(12).d,100);
});

test('off, missing, invalid or unlocated samples and both forms of GPS gaps',()=>{
  for (const other of [null,{}, {duration:0,atTime:()=>({d:1})},
    ...[null,{}, {d:NaN},{d:-2},{d:180},{d:40,gap:true},{d:7,uncertain:true}]
      .map(point=>({duration:30,atTime:()=>point}))]) {
    assert.equal(G.sample(other,5,20,flat),null);
  }
  for(const bad of [-1,NaN,Infinity])assert.equal(G.sample(pace,bad,20,flat),null);
  assert.equal(G.sample(pace,5,NaN,flat),null);
  for(const uncertain of [[[10,20]],[[39,42]],[[40,40]]]) {
    assert.equal(G.sample({...pace,uncertain},5,20,flat),null);
    assert.equal(G.sample({...pace,activity:{uncertain}},5,20,flat),null);
  }
  assert.equal(G.sample({...pace,uncertain:[[45,70]]},5,20,flat).d,40);
});

function setup() {
  const world=new T.Scene();
  world.fog=new T.FogExp2(0xe5d4b6,.0105);
  const ghost=G.create({world,T,layout,...layout,course}),root=world.children[0];
  const mask=root.children.find(c=>!c.material.colorWrite);
  const rider=root.children.find(c=>c!==mask && c.geometry===mask.geometry);
  const rig=rider.material.uniforms.pose.value;
  return {world,root,mask,rider,ghost,rig};
}
const synth=runtime.simulatedRide(course,layout);
function frame(ghost,sceneD,gap,quiet=false) {
  const d=course.fromScene(sceneD);
  const g=G.sample(synth,synth.timeAt(d+gap),d,course);
  layout.curve(sceneD);
  const visible=ghost.update(g,sceneD,quiet);
  return {visible,g};
}

test(build+' course · chapters, hills, corners and finish use the same scene strip as the player',()=>{
  const {root,ghost}=setup();
  const stations=course.stages.map(s=>course.toScene(s.d));
  for(let i=0;i<sceneCourse.total-10;i+=23.5)stations.push(i);
  assert.ok(stations.length>500);
  for(const station of stations) {
    const {visible,g}=frame(ghost,station,5);
    assert.equal(visible,true,'station '+station);
    const t=g.sceneD;
    const p=d=>new T.Vector3(layout.centre(d)+layout.offset(d),layout.level(d),-d+layout.offset(d,1));
    const middle=p(t), forward=p(t+1).sub(p(t-1)).normalize();
    near(root.position.z,middle.z,1e-6);
    const u=t-Math.floor(t);
    assert.ok(Math.abs(root.position.x-middle.x)<=layout.width(t)*(1-u)+layout.width(t+1)*u-.38);
    near(root.position.y,middle.y,.045);
    const direction=new T.Vector3(0,0,-1).applyQuaternion(root.quaternion);
    assert.ok(direction.dot(forward)>.992);
  }
  const last=course.toScene(course.total-4);
  layout.curve(last);
  const finished=G.sample(synth,synth.duration+40,course.total-4,course);
  assert.equal(ghost.update(finished,last),true);
  assert.equal(ghost.update({...finished,gap:0},sceneCourse.total),false);
  ghost.dispose();
});

test('depth occlusion, fog, frustum culling, disposal and out-of-view comparisons',()=>{
  const {root,ghost,mask,rider,world}=setup();
  assert.equal(mask.material.depthWrite,true);
  assert.equal(rider.material.depthTest,true);
  assert.equal(rider.material.depthWrite,false);
  assert.equal(rider.material.transparent,true);
  assert.ok(mask.renderOrder<rider.renderOrder);
  assert.ok(rider.frustumCulled);
  assert.equal(root.children.length,3);
  assert.equal(frame(ghost,1050,-2).visible,false);
  assert.equal(frame(ghost,1050,.2).visible,false);
  assert.equal(frame(ghost,1050,4).visible,true);
  assert.equal(frame(ghost,1050,135).visible,false);
  assert.equal(frame(ghost,1050,65).visible,true);
  assert.ok(rider.material.uniforms.alpha.value<1);
  world.fog.density=.06;
  assert.equal(frame(ghost,1050,65).visible,false);
  assert.equal(frame(ghost,1050,7).visible,true);
  assert.equal(ghost.update(null,1050),false);
  assert.equal(root.visible,false);
  let count=0;
  rider.geometry.addEventListener('dispose',()=>count++);
  ghost.dispose();
  assert.equal(count,1);
  assert.equal(world.children.length,0);
});

test('ankles, knees, pedal joints and wheels animate deterministically and freeze at stops',()=>{
  const {ghost,rig}=setup();
  const snapshot=()=>rig.map(m=>m.toArray());
  const station=4321;
  const {g}=frame(ghost,station,5);
  const start=snapshot();
  for(let i=0;i<=72;i++){
    const {g:now,visible}=frame(ghost,station,5+i*5.25/72);
    assert.ok(visible);
    for (const k of [4,8]) {
      const point=(m,y)=>new T.Vector3(0,y,0).applyMatrix4(rig[m]);
      const knee=point(k,.433), shin=point(k+1,0);
      near(knee.distanceTo(shin),0);
      const ankle=point(k+1,.429),foot=point(k+2,0);
      near(ankle.y,foot.y+.102);near(ankle.z,foot.z+.079);
      const pedal=point(k+3,.17);
      near(pedal.y,foot.y);near(pedal.z,foot.z);
    }
    if(i===12) {
      for(const k of [1,2,4,5,6,7])assert.notDeepEqual(snapshot()[k],start[k]);
      const stopped={...now,mps:0};
      ghost.update(stopped,station);const hold=snapshot();
      ghost.update(stopped,station);assert.deepEqual(snapshot(),hold);
    }
  }
  ghost.update(g,station);
  assert.deepEqual(snapshot(),start);
  frame(ghost,station,5,true);const quiet=snapshot();
  frame(ghost,station,7,true);assert.deepEqual(snapshot(),quiet);
  ghost.dispose();
});

test('Canvas strip renderer respects projected depth, painter alpha, off and reduced motion',()=>{
  const paths=[];
  const ctx={globalAlpha:.62,save(){this.saved=this.globalAlpha},restore(){this.globalAlpha=this.saved},
    beginPath(){},moveTo(...p){paths.push(p)},lineTo(...p){paths.push(p)},ellipse(...p){paths.push(p)},
    stroke(){assert.ok(this.globalAlpha<=.62)},fill(){assert.ok(this.globalAlpha<=.62)}};
  const render=(g,q=false)=>G.draw2D(ctx,g,{x:650,y:471,s:100,z:5,w:2},{x:691,y:452,s:500/6,z:6,w:2},.3,q);
  assert.equal(render(null),false);
  assert.equal(render(G.sample(pace,7,42,flat)),false);
  const g=G.sample(pace,4,34,flat);
  assert.equal(render(g),true);
  assert.ok(paths.length>60 && paths.flat().every(Number.isFinite));
  assert.equal(ctx.globalAlpha,.62);
  const first=paths.splice(0);
  render({...g,d:g.d+1});
  assert.notDeepEqual(paths,first);
  paths.length=0;render(g,true);const quiet=paths.splice(0);
  render({...g,d:g.d+1},true);assert.deepEqual(paths,quiet);
});

// Use the actual player's camera, orientation and projection with no GPU.
// Inspect the torso, wheel contact and frame depth on the two phone crops
// that put the rider closest to the left edge, on both course geometries.
test('portrait and desktop camera projection at exact 2–5 m gaps',()=>{
  runtime.self=runtime;
  runtime.devicePixelRatio=1;
  for(const file of ['fl3-buildings','fl3-homes','vehicle','art','skyline','horizon','fl4-landmarks','atmosphere','trail']){
    const path=new URL('../assets/ride/'+file+'.js',import.meta.url);
    vm.runInContext(readFileSync(path,'utf8'),runtime,{filename:file+'.js'});
  }
  runtime.makeArt=()=>({board:k=>'board'+k,marker:()=>{}});
  runtime.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})};
  runtime.canopyArt=art=>{art.pepper={width:600,height:500}};
  runtime.newPlants=runtime.surfaces=runtime.localTrees=()=>{};
  const original=T.WebGLRenderer;
  let captured;
  T.WebGLRenderer=class {
    capabilities={getMaxAnisotropy:()=>1};
    setPixelRatio(){} setSize(){} setRenderTarget(){}
    render(world,camera){
      if(!camera.isPerspectiveCamera)return;
      const root=world.getObjectByName('Comparison cyclist');
      assert.ok(root.visible);
      root.updateMatrixWorld(true);camera.updateMatrixWorld(true);
      const project=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(root.matrixWorld).project(camera);
      captured={body:project(0,1.25,0),head:project(0,1.55,-.31),tyre:project(0,0,.58)};
    }
  };
  try {
    const screen={clientWidth:390,clientHeight:844,getContext:()=>({})};
    const trail=runtime.makeTrail(screen);
    for(const [width,height] of [[390,844],[1280,720]]){
      screen.clientWidth=width;screen.clientHeight=height;
      trail.resize();
      for(const sceneD of [8407,16864]){
        const d=course.fromScene(sceneD), time=synth.timeAt(d);
        for(const gap of [2,2.5,3,5]) {
          const ratio=time/synth.timeAt(d+gap);
          const g=G.sample(LoopGuide.targetPace(synth,synth.duration*ratio),time,d,course,'goal');
          near(g.gap,gap);
          captured=undefined;
          trail.setGhost(g);trail.draw(d);
          for(const p of [captured.head,captured.body]){
            assert.ok(Math.abs(p.x)<1 && Math.abs(p.y)<1 && p.z<1,
              'Projected position '+p.toArray()+' at '+sceneD+', '+gap+' m, '+width+' px');
          }
          if(gap>=5)assert.ok(Math.abs(captured.tyre.x)<1 && Math.abs(captured.tyre.y)<1);
        }
      }
    }
  } finally {T.WebGLRenderer=original;}
});
