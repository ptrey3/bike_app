// Test the real course, patch assets and hunt without a browser or rider data.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createContext,runInContext} from 'node:vm';

const env=createContext({});
env.window=env;
for(const name of ['route','course','loop','shared','trail-badges','hunt']){
  const filename='assets/ride/'+name+'.js';
  runInContext(readFileSync(filename,'utf8'),env,{filename});
}
const {game,stops}=runInContext('TrailHunt',env);

test('five original patches correspond to five ordered views on the real course scaffold',()=>{
  const chapters=[3,8,13,15,19];
  assert.deepEqual(Object.keys(env.TrailBadges),Array.from(stops,s=>s.key));
  assert.equal(stops.length,chapters.length);
  for(const [i,stop] of stops.entries()){
    const metres=env.course.fromScene(stop.scene);
    assert.equal(env.course.chapter(metres).i,chapters[i]);
    assert.ok(Math.abs(env.course.toScene(metres)-stop.scene)<1e-6);
    assert.ok(stop.description);
    assert.match(env.TrailBadges[stop.key],/^<svg [^>]*aria-hidden="true"/);
    assert.doesNotMatch(env.TrailBadges[stop.key],/<script|<image|href=|\bid=/);
  }
});

test('no skipped clues, no double awards and no timer or penalty on misses',()=>{
  const hunt=game();
  for(const stop of stops){
    const {correct,count,hint,choices}=hunt.current();
    assert.equal(hunt.current().stop,stop);
    assert.equal(new Set(choices).size,3);
    assert.ok(hint && choices[correct]);
    for(const guess of [-1, (correct+1)%3, (correct+2)%3]){
      assert.equal(hunt.answer(guess),false);
      hunt.next();
      assert.equal(hunt.current().stop,stop);
      assert.equal(hunt.current().count,count)
    }
    assert.ok(hunt.answer(correct));
    hunt.answer(correct);
    assert.equal(hunt.current().count,count+1);
    assert.equal(hunt.current().complete,count+1===stops.length);
    hunt.next()
  }
});

test('the next player gets a fresh set of questions and a new page starts empty',()=>{
  const hunt=game(),first=[];
  for(let round=0;round<2;round++){
    for(const [index,stop] of stops.entries()){
      const s=hunt.current();
      assert.equal(s.index,index);
      assert.equal(s.count,index);
      assert.equal(s.stop,stop);
      if(round)assert.notEqual(s.question,first[index]);
      else first.push(s.question);
      assert.ok(s.choices[s.correct]);
      hunt.answer(s.correct);
      assert.equal(game().current().count,0);
      hunt.next()
    }
  }
  assert.equal(hunt.current().question,first[0])
});

test('hunt pauses the player, draws a daylight scene separately and restores prior play intent',()=>{
  for(const playing of [true,false]){
    const cells={};
    const get=id=>cells[id]??={
      classList:{toggle(){}},showModal(){this.open=true},close(){this.open=false;this.onclose()},
      focus(){},setAttribute(){},querySelectorAll(){return []}
    };
    env.document={getElementById:get};
    env.LoopLight={parse:()=>123,sun:v=>v};
    let resumed,paused=0,paint=0,shown,conditions,ghost;
    const hunt=env.makeTrailHunt({course:env.course,icon:()=>'',repaint(){paint++},
      pause(){paused++;return playing},restore(value){resumed=value}});
    get('startHunt').onclick();
    assert.equal(paused,1);
    assert.equal(paint,1);
    assert.ok(hunt.active());
    hunt.draw({draw:d=>shown=d,setConditions:s=>conditions=s,setGhost:g=>ghost=g});
    assert.equal(shown,env.course.fromScene(stops[0].scene));
    assert.equal(conditions.weather,'clear');
    assert.equal(conditions.reducedMotion,true);
    assert.equal(ghost,null);
    get('leaveHunt').onclick();
    assert.equal(hunt.active(),false);
    assert.equal(resumed,playing)
  }
});
