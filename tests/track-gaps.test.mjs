import test from 'node:test';
import assert from 'node:assert/strict';
import {isTrackGap,trackSegments} from '../assets/lab/track-gaps.js';
import {makeProfile,simulate} from '../assets/lab/plan.js';
import {buildTrace,sampleTrace,mountReplay} from '../assets/lab/replay.js';

const points=[
  [33,-117,100,0,0,120],[33.001,-117,100,15,111.195,130],
  [33.1,-117,200,45,111.195,145],[33.101,-117,200,60,222.39,125]
];
const trace={points,timed:1,elapsed:60,gain:0};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' versus '+b);

test('two level GPX segments remain flat with no time or height added for the missing link',()=>{
  const profile=makeProfile(trace);
  const continuous=makeProfile({points:[points[0],[33.002,-117,100,60,222.39]]});
  assert.equal(profile.gaps,1);
  assert.equal(profile.modeledGain,0);
  assert.ok(profile.grades.every(g=>g===0));
  near(simulate(profile).elapsed,simulate(continuous).elapsed);
  near(simulate(profile).distance,222.39);
});

test('different lengths and slopes are weighted within each section, including missing elevation',()=>{
  const up=[[0,0,20,0,0],[0,.001,22.3,4,23]];
  const down=[[0,.01,150,12,23],[0,.011,null,18,55],[0,.02,147,28,123]];
  const p=makeProfile({points:[...up,...down]});
  near(p.modeledGain,2.3);
  assert.ok(p.partial);
  near(p.steps[0],23);
  near(simulate(p).moving,simulate(makeProfile({points:up})).moving+simulate(makeProfile({points:down})).moving);
  const missing=makeProfile({points:[...up,...down.map(a=>[a[0],a[1],null,a[3],a[4]])]});
  assert.ok(missing.partial);
  near(missing.modeledGain,2.3);
  assert.ok(missing.grades.slice(1).every(v=>v===0));
});

test('timed gaps hold position and hide sensor values, speed and grade without creating a recorded stop',()=>{
  const m=buildTrace(trace),s=sampleTrace(m,30);
  assert.equal(m.gaps,1);
  near(s.y,m.y[1]);near(s.d,111.195);
  assert.equal(s.elapsed,30);
  assert.ok(s.gap);assert.equal(s.stopped,false);
  for(const v of [s.z,s.mph,s.grade,...s.channels])assert.equal(v,null);
  const before=sampleTrace(m,14.99),after=sampleTrace(m,45);
  assert.equal(before.grade,0);assert.equal(before.z,100);
  assert.equal(after.grade,0);assert.equal(after.z,200);
  assert.equal(after.channels[0],145);near(after.y,m.y[2]);
});

test('distance preview jumps to the next GPS section without blending grades',()=>{
  const m=buildTrace({points:points.map(([lat,lon,h,,d])=>[lat,lon,h,null,d])});
  const a=sampleTrace(m,111.194),b=sampleTrace(m,111.195);
  assert.equal(a.grade,0);assert.equal(b.grade,0);
  assert.equal(a.z,100);assert.equal(b.z,200);
  assert.equal(b.elapsed,null);assert.equal(b.mph,null);
  near(b.y,m.y[2]);
});

test('ordinary stops and small position jitter stay connected, including around the date line',()=>{
  const stop=points.map(([lat,lon,h,t,d])=>[lat>33.01?lat-.09899:lat,lon,100,t,d]);
  assert.deepEqual(trackSegments(stop),[{first:0,last:3}]);
  assert.equal(isTrackGap([0,179.99999,0,0,0],[0,-179.99999,0,10,0]),false);
  assert.equal(isTrackGap([0,0,0,0,0],[0,1,0,10,1]),false);
  assert.equal(isTrackGap([0,0,0],[0,1,0]),false);
  assert.equal(makeProfile({points:stop}).gaps,0);
  const s=sampleTrace(buildTrace({...trace,points:stop}),30);
  assert.equal(s.stopped,true);assert.equal(s.gap,false);
  assert.equal(s.mph,0);assert.equal(s.grade,0);
});

test('map, replay overlay and elevation chart use separate pen strokes and the gap cannot be selected',t=>{
  // Record canvas draw commands rather than comparing rendered pixels.
  class Element {
    nodes=new Map();strokes=[];clientWidth=440;clientHeight=380;
    querySelector(k){if(!this.nodes.has(k))this.nodes.set(k,new Element());return this.nodes.get(k)}
    setAttribute(){} remove(){} replaceChildren(host){this.host=host}
    getBoundingClientRect(){return {left:0,top:0,width:this.clientWidth}}
    getContext(){
      const strokes=this.strokes;
      return {
        setTransform(){},clearRect(){},fillRect(){},fillText(){},drawImage(){},fill(){},arc(){},closePath(){},
        beginPath(){this.path=[]},
        moveTo(x,y){this.path.push(['M',x,y])},lineTo(x,y){this.path.push(['L',x,y])},
        stroke(){strokes.push([this.strokeStyle,this.path.slice()])},
        createLinearGradient(){return {addColorStop(){}}},createRadialGradient(){return {addColorStop(){}}}
      }
    }
  }
  globalThis.window={addEventListener(){},removeEventListener(){}};
  globalThis.document={createElement:()=>new Element(),addEventListener(){},removeEventListener(){}};
  globalThis.cancelAnimationFrame=()=>{};
  t.after(()=>{delete globalThis.document;delete globalThis.window;delete globalThis.cancelAnimationFrame});
  const root=new Element(),cleanup=mountReplay(root,trace);
  const get=k=>root.host.querySelector('[data-'+k+']');
  const paths=(name,color)=>get(name).strokes.filter(([style])=>style===color).map(([,path])=>path);
  const [base]=paths('background','#96b1a8');
  assert.equal(base.map(p=>p[0]).join(''),'MLML');
  assert.equal(paths('elevation-base','#a1bcb3').length,2);
  get('map').onclick({clientX:(base[1][1]+base[2][1])/2,clientY:(base[1][2]+base[2][2])/2});
  assert.equal(get('seek').value,'0');
  get('seek').value='30';get('seek').oninput();
  assert.equal(get('state').textContent,'GPS gap');
  get('seek').value='58';get('seek').oninput();
  assert.equal(paths('trace','#4d620eb3').at(-1).map(p=>p[0]).join(''),'MLML');
  cleanup();
});
