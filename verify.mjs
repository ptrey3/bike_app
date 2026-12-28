import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext, Script } from 'node:vm';
import assert from 'node:assert/strict';
const ctx={};ctx.window=ctx;
const html=readFileSync('./worker/ride.html','utf8');
for (const [,file] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
  if(file.startsWith('/'))continue;assert(existsSync('assets/ride/'+file)||existsSync('public/ride/'+file),file+' is missing');
  if(file.endsWith('.js'))new Script(readFileSync('assets/ride/'+file,'utf8'),{filename:file});
}
for(let file of ['route','relief','heights','basemap','course','loop','shared','contours','vegetation','alignment','pace','activity'])runInNewContext(readFileSync('assets/ride/'+file+'.js','utf8'),ctx);
const {total,at,chapter,stages,track,hasTime,elev,grade,bend,MILE,advance}=ctx.course;
const sceneLength=ctx.sceneCourse.total;
assert.equal(track.length,3001);
assert.equal(ctx.LOOP.profile.length,1780);
assert.equal(ctx.LOOP.stations.length,45);
assert.deepEqual(ctx.LOOP.line.at(-1),ctx.LOOP.line[0]);
assert.equal(ctx.LOOP.profile.at(-1)[0],total);
assert.equal(ctx.LOOP.profile[0][1],ctx.LOOP.profile.at(-1)[1]);
for(const [i,[s,d]] of ctx.LOOP.stations.entries()){
  assert(Number.isFinite(s)&&Number.isFinite(d));
  if(i)assert(s>ctx.LOOP.stations[i-1][0]&&d>ctx.LOOP.stations[i-1][1]);
  assert(Math.abs(ctx.course.toScene(d)-s)<1e-6);
  assert(Math.abs(ctx.course.fromScene(s)-d)<1e-6);
}
assert.equal(ctx.PLANTING.length,778);
for(const [s,x,h,k] of ctx.PLANTING){
  assert(s>=0&&s<=sceneLength&&Math.abs(x)>=4&&h>=5&&h<=20&&Number.isInteger(k)&&k>=0&&k<=9);
}
assert.equal(ctx.BANKS[0].length,125);
assert.equal(ctx.BANKS[1].length,228);
assert(ctx.BANKS.every(row=>row.every(x=>Number.isFinite(x)&&x>2)));
assert.equal(ctx.sceneCourse.track.length,1380);
assert(Math.abs(ctx.makeCourse(ctx.LOOP.line.map(([x,y])=>[x,y,0])).total-total)<.1);
assert.equal(ctx.ROUTE.length,1379);
assert(ctx.sceneCourse.track.at(-1).connector);
assert(Math.abs(ctx.sceneCourse.recordedTotal-18229.38)<.01);
assert(Math.abs(sceneLength-18231.66)<.01);
assert.deepEqual(at(total),at(0));assert.equal(grade(total),grade(0));
assert.equal(stages.length,24);
assert.equal(hasTime,false);
assert.equal((total/MILE).toFixed(2),'11.05');
assert.equal(ctx.RELIEF.length,Math.ceil(ctx.sceneCourse.recordedTotal/5)+1);
assert(ctx.RELIEF.every(s=>s.length===14&&s.every(Number.isFinite)));
for(let i=1;i<track.length;i++)assert(track[i].d>track[i-1].d);
for(let s of stages){
  assert.equal(chapter(s.d).i,s.i);if(s.i>0)assert.equal(chapter(s.d-.1).i,s.i-1);
  assert.equal(new URL(s.video).hostname,'www.youtube.com');
}
const layout=ctx.layout;
assert.equal(ctx.CENTER_3DEP.length,ctx.RELIEF.length);
// Check the elevation profile at the lake, flood basin and creek descent.
assert(elev(stages[13].d)>95&&elev(stages[20].d)<75);
assert(grade(stages[1].d)<-6);
let gain=0;
for(let i=0;i<total;i++)gain+=Math.max(0,elev(Math.min(total,i+1))-elev(i));
assert.equal(10*Math.round(gain*ctx.course.feet/10),1080);
assert(layout.pace(1211)<layout.pace(970));
assert(layout.heading(1230)-layout.heading(1192)<-2);
const sim=ctx.simulatedRide(ctx.course,layout);
assert.equal(ctx.mph(4.4704),'10.0');assert.equal(ctx.mph(0),'0.0');assert.equal(ctx.mph(8.9408),'20.0');
assert.equal(sim.atTime(0).mps,0);assert.equal(sim.atTime(sim.duration).mps,0);
assert.equal(sim.atTime(sim.duration).d,total);
assert.equal(sim.duration,4410);
assert.equal(ctx.mph(total/sim.duration),'9.0');
assert.equal((total/1609.344*3600/4410).toFixed(2),'9.02');
assert.equal(total,17780.5);
assert.equal(ctx.mph(sim.atTime(sim.timeAt(ctx.course.stages[13].d)).mps),'11.2');
for(let k of ['centre','level','heading','steer','vibration']){
  const delta=layout[k](0)-layout[k](sceneLength);
  assert(Math.abs(k==='heading'?Math.sin(delta):delta)<1e-8)
}
for(let mult of [.5,1,2,4,8,16]){
  const t=sim.timeAt(6100),p=sim.atTime(t/mult*mult);
  assert(Math.abs(p.d-6100)<1e-5);assert.equal(ctx.mph(p.mps),ctx.mph(sim.atTime(t).mps))
}
console.log('Time and speed round trip across every metre including rest, 10.0 and 20.0 MPH, six playback multipliers, closure and heading.');
let secs=0;
for(let i=0;i<total;i++){
  const rate=layout.pace(ctx.course.toScene(i));
  assert(rate>1.5&&rate<9.5);
  const t=sim.timeAt(i),p=sim.atTime(t);
  assert(Math.abs(p.d-i)<1e-6&&p.mps>=0&&Number.isFinite(p.mps));
  if(i>0)assert(t>secs);
  secs=t;
  assert(Math.abs(ctx.course.fromScene(ctx.course.toScene(i))-i)<1e-6);
  if(i>2&&i<total-2&&i%9===0)assert(Math.abs((sim.atTime(t+.0001).d-sim.atTime(t-.0001).d)/.0002-p.mps)<.001);
}
for(let i=0;i<sceneLength;i+=5){
  {
    layout.curve(i);assert(Math.abs(layout.offset(i))<.001);
    for(let j=0;j<150;j+=5)assert(Math.abs(layout.offset(i+j+5,1)-layout.offset(i+j,1))<4.5);
  }
}
console.log('Simulated lap at 1x', Math.round(sim.duration),'seconds');
assert.equal(layout.crossings.length,25);
for(let [d] of layout.crossings)assert(layout.info(d).cross<0);
for(let [d,b] of [[3210,'valley'],[3740,'schoolRail'],[5310,'grissom'],[8900,'tank'],[12343,'clarion'],[14134,'steel'],[14414,'coronado'],[14647,'access'],[15121,'golf'],[15598,'tunnel'],[16611,'dam'],[17259,'harbor'],[18111,'finish']])assert.equal(layout.info(d).b,b);
for(let s=0;s<sceneLength;s++){
  assert([layout.centre(s),layout.level(s),layout.width(s)].every(Number.isFinite));
  assert(layout.width(s)>.4);
}
for(let i=0;i<total;i++){
  const {lat,lon,e}=at(i);
  assert([lat,lon,e,grade(i),elev(i),bend(i)].every(Number.isFinite));
  assert(lat>33.875&&lat<33.915&&lon> -117.98&&lon< -117.915);
}
for(const [sceneMetres,name] of [[15598,'Bastanchury Tunnels'],[12600,'Laguna Lake'],[16611,'Brea Dam']]){
  assert.equal(chapter(ctx.course.fromScene(sceneMetres)).name,name);
}
assert.equal(sim.atTime(sim.duration+1).d,total);
const ref=ctx.makeCourse([[33,-117,40,0],[33.001,-117,43,8],[33.002,-117,42,24]]);
assert.equal(ref.hasTime,true);assert(Math.abs(ref.advance(0,16)/ref.total-.75)<.0001);
console.log('Verified assets, paths, 3,001 illustrated route points, 1,379 generated scenery stations, '+Math.round(total)+' metres, slopes, chapter boundaries, full profile, completion, optional timing.');

// Build every section against the bundled Three.js geometry code. Keep canvas
// painting and GPU checks separate, in the actual browser.
const testing={console,devicePixelRatio:1};testing.window=testing;testing.self=testing;
for(let f of ['three.min','course','loop','shared','vegetation','fl3-buildings','fl3-homes','alignment','vehicle','art','skyline','horizon','fl4-landmarks','atmosphere','ghost','trail']){
  if(f==='course'){testing.ROUTE=ctx.ROUTE;testing.RELIEF=ctx.RELIEF;testing.CENTER_3DEP=ctx.CENTER_3DEP}
  runInNewContext(readFileSync('assets/ride/'+f+'.js','utf8'),testing);
}
assert.equal(testing.SKYLINE.length,366);
assert(testing.SKYLINE.every(a=>a.length===120&&a.every(Number.isFinite)));
const T=testing.THREE;
let visited=new Set(),draws=0,openingGeometry;
T.WebGLRenderer=class {
  capabilities={getMaxAnisotropy:()=>1};
  setPixelRatio(){} setSize(){} setRenderTarget(){}
  render(world,camera){
    if(!camera.isPerspectiveCamera)return;
    if(Math.abs(camera.position.z)<.01){
      // The finish previews shifted copies of opening groups. Replay must
      // evict every shifted copy and put the unshifted road back in view.
      const groups=world.children.filter(g=>g.isGroup&&g.children.length);
      assert(groups.length>=4 && groups.every(g=>g.position.z===0),'shifted preview groups survived replay');
      const signature=groups.map(g=>g.children.map(c=>c.geometry.attributes.position.count).join(',')).sort();
      if(openingGeometry)assert.deepEqual(signature,openingGeometry,'opening scene changed after replay');
      else openingGeometry=signature;
    }
    for(let group of world.children)for(let obj of group.children){
      let geo=obj.geometry;
      if(visited.has(geo.id))continue;
      visited.add(geo.id);
      for(let attribute of Object.values(geo.attributes)){
        assert.equal(attribute.count,geo.attributes.position.count);
        const a=attribute.array;
        for(let j=0;j<a.length;j++)if(!Number.isFinite(a[j]))throw Error('Bad vertex near '+(-camera.position.z));
      }
      draws+=geo.index.count/3;
    }
  }
};
testing.makeArt=()=>({board:k=>'board'+k,marker:()=>{}});
testing.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})};
testing.canopyArt=art=>{art.pepper={width:600,height:500}};
testing.newPlants=testing.surfaces=testing.localTrees=()=>{};
const scene=testing.makeTrail({clientWidth:1080,clientHeight:630,getContext:()=>({})});
for(let i=0;i<total;i+=24)assert(Number.isFinite(scene.draw(i)));
for(let i of [total,ctx.course.fromScene(15598),13861,0,1970,8900,14398,16231,total-6,total,0])assert(Number.isFinite(scene.draw(i)));
console.log('Constructed all 48 m sections, including hard seeks, and checked '+Math.round(draws).toLocaleString()+' generated triangles.');
