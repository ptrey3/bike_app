// Goal clocks use the same pacing curve as the player. Only the measured
// clock of a complete, independently matched recording can enter a result.
const MI=1609.344, PRESETS=[2999,2700,2400], PAGE=8;
const finite=Number.isFinite,validGoal=n=>Number.isInteger(n)&&n>=600&&n<=86400;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const urlId=r=>encodeURIComponent(r.id);
const median=values=>{
  const a=values.filter(finite).sort((x,y)=>x-y),i=a.length>>1;
  return !a.length?null:a.length%2?a[i]:(a[i-1]+a[i])/2;
};
const clock=x=>{
  const s=Math.round(Math.abs(x));
  return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
};
// Never round a near miss onto the goal or carry 49:59.5 into 50:00.
function lapClock(seconds){
  const whole=Math.floor(seconds),ms=Math.min(999,Math.max(1,Math.round((seconds-whole)*1000)));
  return clock(whole)+(whole===seconds?'':'.'+String(ms).padStart(3,'0').replace(/0+$/,''))
}
const delta=x=>x===0?'Even':(x<0?'−':'+')+(Math.abs(x)<1?'&lt;1s':clock(x));
const date=r=>new Date(r.start).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
const count=n=>n+' lap'+(n===1?'':'s');
const mph=(course,seconds)=>(course.total/MI*3600/seconds).toFixed(2);

export function parseGoal(text){
  const match=/^(\d{1,4}):([0-5]\d)$/.exec(String(text).trim());
  if(!match)return null;
  const seconds=Number(match[1])*60+Number(match[2]);
  return validGoal(seconds)?seconds:null;
}
export function goalPacing(course,simulation,guide,seconds){
  if(!validGoal(seconds))return null;
  const target=guide.targetPace(simulation,seconds);
  const stages=guide.splits(course,target,null);
  return stages.map(s=>({
    name:s.name,seconds:s.seconds,through:s.to>=course.total?seconds:target.timeAt(s.to),
    // Round the clocks at each boundary so the displayed budgets add up.
    budget:Math.round(s.to>=course.total?seconds:target.timeAt(s.to))-Math.round(target.timeAt(s.start))
  }));
}
function metres(a,b){
  return Math.hypot((a[0]-b[0])*111195,(a[1]-b[1])*111195*Math.cos((a[0]+b[0])*Math.PI/360));
}
function nearStart(first,last,course){
  const p=course.at(0),base=[p.lat,p.lon];
  return first&&last&&metres(first,base)<=90&&metres(last,base)<=90&&metres(first,last)<=90;
}
// Metadata is only an inexpensive first filter. A summary never establishes
// that the route, direction, stops or chapter boundaries are reliable.
export function goalCandidate(r,course,{examples=false}={}){
  if(!r?.id||!['GPX','FIT','TCX'].includes(r.source)||!r.timed||!finite(Date.parse(r.start))||
     !finite(r.elapsed)||r.elapsed<=0||!finite(r.distance)||Math.abs(r.distance/course.total-1)>.09||
     (r.pointCount??r.points?.length??0)<60)return false;
  if(examples===true){
    // The standalone demo is isolated. Never mix examples with rider results.
    if(!String(r.title).startsWith('Synthetic demo · Fullerton · '))return false;
  }else if(r.simulated||r.synthetic||r.virtual||r.isSimulation||r.isVirtual||
     /\b(synthetic|simulated|simulation|virtual|demo|sample|zwift|rouvy|trainer)\b/i.test(r.title||''))return false;
  const p=r.preview;
  return !p?.length||nearStart(p[0],p.at(-1),course);
}
export function verifyLap(ride,env,options={}){
  const {course,libraryPace,LoopGuide}=env,points=ride?.points;
  if(!goalCandidate(ride,course,options)||!Array.isArray(points)||points.length<60||
     (ride.pointCount!=null&&ride.pointCount!==points.length))return null;
  try{
    const first=points[0],last=points.at(-1);
    if(!nearStart(first,last,course)||first[4]>1||Math.abs(last[4]-ride.distance)>1||
       first[3]>30||last[3]>ride.elapsed+.01||ride.elapsed-last[3]>30)return null;
    let prev;
    for(const p of points){
      if(![p[0],p[1],p[3],p[4]].every(finite)||p[3]<0||p[4]<0||
        Math.abs(p[0])>90||Math.abs(p[1])>180)return null;
      if(prev){
        // Long stationary intervals are real elapsed time. Motion across
        // a long unobserved interval cannot establish reliable splits.
        const step=p[4]-prev[4],dt=p[3]-prev[3],geo=metres(prev,p);
        if(step>110||geo>145||dt<0||step<0||dt>60&&(step>8||geo>20))return null;
      }
      prev=p;
    }
    const pace=libraryPace(ride,course);
    if(pace.uncertain?.length||Math.abs(pace.duration-ride.elapsed)>.01)return null;
    const sections=LoopGuide.splits(course,pace,null).map(s=>s.seconds);
    if(sections.length!==course.stages.length||sections.some(x=>!finite(x)||x<=0)||
       Math.abs(sections.reduce((a,b)=>a+b,0)-ride.elapsed)>.05)return null;
    const {points:discard,...summary}=ride;
    return {ride:summary,sections};
  }catch{return null}
}
function uniqueLaps(matches){
  const sorted=matches.slice().sort((a,b)=>Date.parse(b.ride.start)-Date.parse(a.ride.start));
  const seen=new Set(),kept=[];
  for(const m of sorted){
    if(seen.has(m.ride.id))continue;
    // The same physical lap may have more than one export. Two complete
    // rides by one cyclist cannot occupy the same time interval.
    const next=kept.at(-1)?.ride;
    if(next&&Date.parse(m.ride.start)+m.ride.elapsed*1000>Date.parse(next.start)+1000)continue;
    seen.add(m.ride.id);
    kept.push(m);
  }
  return kept;
}
export function analyzeLaps(matches,seconds,targets){
  const laps=uniqueLaps(matches),n=laps.length;
  const latest=laps[0]?.ride??null;
  const best=laps.reduce((a,m)=>!a||m.ride.elapsed<a.elapsed?m.ride:a,null);
  const mid=group=>median(group.map(m=>m.ride.elapsed));
  const recent=n>=3?mid(laps.slice(0,3)):null,earlier=n>=6?mid(laps.slice(3,6)):null;
  const shift=earlier==null?null:recent-earlier;
  const trend=shift==null?'insufficient':Math.abs(shift)<3?'flat':shift<0?'improving':'slower';
  const hasGoal=validGoal(seconds);
  const hits=hasGoal?laps.filter(m=>m.ride.elapsed<=seconds).length:0;
  const gap=hasGoal&&best?best.elapsed-seconds:null;
  const stopped=latest&&finite(latest.moving)&&latest.moving>=0&&latest.moving<=latest.elapsed?
    latest.elapsed-latest.moving:null;
  const group=laps.slice(0,5);
  const chapters=(targets||[]).map((s,i)=>{
    const values=group.map(m=>m.sections[i]).filter(finite);
    const typical=median(values);
    const over=values.filter(x=>x-s.seconds>=3).length;
    return {...s,i,typical,over,n:values.length,diff:typical==null?null:typical-s.seconds};
  });
  const focus=hasGoal&&group.length>=3?chapters.filter(c=>c.n===group.length&&c.over/c.n>=.75&&c.diff>=3)
    .sort((a,b)=>b.diff-a.diff)[0]??null:null;
  return {laps,n,latest,best,recent,earlier,shift,trend,hits,gap,stopped,chapters,focus};
}

function paceProfile(course,target){
  const steps=100,hs=Array.from({length:steps+1},(_,i)=>course.elev(course.total*i/steps));
  const lo=Math.min(...hs),span=Math.max(1,Math.max(...hs)-lo);
  const path=hs.map((v,i)=>i*4+','+(59-53*(v-lo)/span).toFixed(1)).join(' ');
  const markers=[.25,.5,.75].map(x=>'<line x1="'+x*400+'" x2="'+x*400+'" y1="3" y2="64"/>').join('');
  const checks=[.25,.5,.75,1].map(x=>{
    return '<span><small>'+(x===1?'Finish':Math.round(x*100)+'%')+'</small>'+clock(target.timeAt(x*course.total))+'</span>';
  }).join('');
  return '<div class="fg-pace"><strong>Target checkpoints</strong><svg aria-hidden="true" viewBox="0 0 400 65" preserveAspectRatio="none">'+
    '<polygon points="0,65 '+path+' 400,65"/>'+markers+'<polyline points="'+path+'"/></svg><div>'+checks+'</div></div>';
}
function table(state,preview){
  return '<table><thead><tr><th>Chapter</th><th>Target</th><th>By end</th>'+(state.n?'<th>Median</th><th>Gap</th>':'')+'</tr></thead><tbody>'+
    state.chapters.map(c=>'<tr'+(c===state.focus?' class="fg-hot"':'')+'><th scope="row">'+esc(c.name)+'</th><td>'+clock(c.budget)+'</td><td>'+clock(c.through)+'</td>'+
      (state.n?'<td>'+clock(c.typical)+'</td><td>'+delta(c.diff)+'</td>':'')+'</tr>').join('')+'</tbody></table>'+
    '<p class="fg-muted">'+(preview?'Preview only. ':'')+'Targets scale the player’s estimated route pace. They include the full time budget without predicting where you stop.'+
    (state.n?' Each median uses the latest '+count(Math.min(5,state.n))+'. Positive gaps mean more time than budgeted.':'')+'</p>';
}
function metric(name,value,caption){
  return '<div><dt>'+name+'</dt><dd>'+value+'</dd><small>'+caption+'</small></div>';
}
function performance(s,saved){
  const {latest,best,recent,earlier,gap,trend,shift,hits,stopped,n}=s;
  const verdict=!saved?'Best checked lap':hits?'Goal achieved · '+hits+' of '+n:'Best gap to goal';
  const message=!saved?lapClock(best.elapsed):gap===0?'On target':(Math.abs(gap)<1?'&lt;1 sec':clock(gap))+(gap>0?' to go':' inside')+(best.elapsed<3000&&best.elapsed>2999&&best.elapsed-gap===2999?' · Under 50:00':'');
  const text=trend==='insufficient'?(6-n)+' more '+(n===5?'lap':'laps')+' for a trend':
    (trend==='flat'?'Steady':clock(shift)+(shift<0?' faster':' slower'))+' · prior three '+lapClock(earlier);
  return '<div class="fg-result"><div class="fg-caption">'+verdict+'</div><strong>'+message+'</strong></div>'+
    '<dl class="fg-scores">'+metric('Latest',lapClock(latest.elapsed),date(latest)+(saved?' · '+delta(latest.elapsed-(best.elapsed-gap))+' vs goal':''))+
    metric('Best checked',lapClock(best.elapsed),date(best))+
    metric('Last 3 median',recent==null?'—':lapClock(recent),text)+'</dl>'+
    (stopped!=null?'<p class="fg-muted">Latest lap · '+clock(latest.moving)+' moving + '+clock(stopped)+' stopped. Moving time may be estimated.</p>':'')+
    '<div class="fg-links">'+(saved?'<a href="/?ride='+urlId(latest)+'#personal=1">Replay vs goal ↗</a>':'')+
    '<a href="/?against='+urlId(latest)+'">Race latest'+(latest.id===best.id?' · best':'')+' ↗</a>'+
    (latest.id!==best.id?'<a href="/?against='+urlId(best)+'">Race best ↗</a>':'')+'</div>';
}
function suggestion(s,saved){
  if(!saved)return '';
  const f=s.focus;
  if(f)return '<strong>'+esc(f.name)+'</strong> took at least 3 seconds over budget in '+f.over+' of the last '+count(f.n)+
    ' (median '+clock(f.diff)+' over). Review stops and conditions here before changing your pace. <a href="/?ride='+urlId(s.latest)+'#personal=1&amp;chapter='+(f.i+1)+'">Review chapter ↗</a>';
  if(s.hits)return 'You have met this target. Compare a repeat lap under similar conditions to check consistency.';
  if(s.stopped>0&&s.latest.moving<=saved)return 'Your latest moving time was within target. Check where delays occurred and leave time for safe crossings.';
  if(s.n<3)return 'With three complete laps, you can see which chapters repeatedly run over budget.';
  return 'No chapter ran consistently over budget. Compare the latest two rides for differences in stops, effort or conditions.';
}

export function mountGoals(root,{rides=[],loadRide,api,examples=false}={}){
  const env=window,{course,LoopGuide:guide,layout,simulatedRide}=env;
  const $=key=>root.querySelector('[data-fg-'+key+']');
  const timeline=simulatedRide(course,layout);
  const candidates=rides.filter(r=>goalCandidate(r,course,{examples})).sort((a,b)=>Date.parse(b.start)-Date.parse(a.start));
  const results=[],failed=[];
  let checked=0,loading=false,disposed=false,editing=false,busy=false,loaded=false;
  let saved=null,draft=PRESETS[0],mountPatterns,clearPatterns;
  root.innerHTML='<section class="fg-panel" aria-label="Fullerton lap goal"><div class="fg-grid">'+
    '<div class="fg-goal"><div class="fg-caption">'+(examples===true?'Synthetic demo · ':'')+'Fullerton Loop · '+(course.total/MI).toFixed(2)+' mi</div>'+
    '<div data-fg-editor></div><div data-fg-message role="status"></div></div>'+
    '<div class="fg-progress"><div data-fg-readings></div><div data-fg-advice></div></div></div>'+
    '<details class="fg-details"><summary data-fg-summary>Chapter targets</summary><div data-fg-splits></div></details>'+
    '<div class="fg-foot"><span data-fg-count role="status"></span><div data-fg-more></div></div>'+
    '<details class="fg-details fg-method"><summary>Which laps count?</summary><p>Only dated, timed GPX, TCX or FIT laps matching the complete clockwise loop from the courthouse count. We screen for similar distance, start and finish, then check direction and all chapter times. We exclude uncertain sections, incomplete tracks and overlapping duplicates. '+
    (examples===true?'This isolated example uses only generated demonstration laps.':'We exclude recordings marked as simulated. GPS matching cannot verify the rider or detect every generated file.')+'</p>'+
    '<p>Elapsed time includes stops. Best and goal hits cover the checked laps, even those before you saved this goal. Trends compare the latest three with the previous three. A difference under three seconds is called steady. Chapter focus requires at least three laps and an overrun of three seconds or more on at least 75% of the last five available laps.</p></details></section>'+
    '<div data-fg-patterns></div>';
  function patterns(){
    if(!mountPatterns||disposed||!loaded||loading)return;
    if(typeof clearPatterns==='function')clearPatterns();
    $('patterns').replaceChildren();
    const laps=uniqueLaps(results).map(m=>m.ride);
    clearPatterns=mountPatterns($('patterns'),{laps,seconds:saved});
  }
  if(typeof document!=='undefined')import('./patterns.js').then(mod=>{mountPatterns=mod.mountPatterns;patterns()}).catch(()=>{});
  function say(text,err=false){
    $('message').textContent=text;
    $('message').className=err?'fg-error':'fg-muted';
  }
  function controls(){
    const box=$('editor');
    if(!loaded){
      box.innerHTML='<h2>Lap goal</h2><p class="fg-muted">Opening your goal…</p>';
      return;
    }
    if(!editing&&saved){
      box.innerHTML='<div class="fg-target"><h2>'+clock(saved)+'</h2><button type="button" data-fg-edit>Edit goal</button></div>'+
        '<p class="fg-speed">'+mph(course,saved)+' mph average, including stops</p>'+
        '<div class="fg-actions"><a class="primary" href="/#personal=1">Race goal ↗</a><button type="button" class="secondary" data-import>Import rides</button></div>';
      $('edit').onclick=()=>{editing=true;draft=saved;say('');controls();paint();$('time').focus()};
      return;
    }
    box.innerHTML='<h2>'+(saved?'Edit lap goal':'Set a lap goal')+'</h2>'+
      '<form data-fg-form novalidate><fieldset data-fg-fields><div class="fg-pills" role="group" aria-label="Lap time presets">'+
      PRESETS.map((s,i)=>'<button type="button" data-fg-preset="'+s+'">'+(i?clock(s):'Break 50')+'</button>').join('')+
      '</div><div class="fg-input"><label>Goal time (mm:ss)<input type="text" data-fg-time inputmode="text" placeholder="49:59" maxlength="7" value="'+clock(draft)+'" autocomplete="off" aria-label="Goal time in minutes and seconds"></label>'+
      '<button type="submit" class="primary">Save goal</button></div><p data-fg-hint class="fg-muted"></p>'+
      (saved?'<div class="fg-links"><button type="button" data-fg-cancel>Cancel</button><button type="button" data-fg-delete>Delete goal</button></div>'+
       '<div class="fg-confirm" data-fg-confirm hidden><p>Remove the saved goal? Your rides will stay.</p><button type="button" data-fg-keep>Keep goal</button><button type="button" data-fg-clear>Delete goal</button></div>':'')+
      '</fieldset></form>';
    const input=$('time');
    input.oninput=()=>{draft=parseGoal(input.value);say('');paint()};
    for(const b of box.querySelectorAll('[data-fg-preset]'))b.onclick=()=>{
      input.value=clock(+b.dataset.fgPreset);input.oninput();
    };
    $('form').onsubmit=e=>{
      e.preventDefault();
      draft=parseGoal(input.value);
      if(!draft){paint();input.focus();return}
      persist(draft);
    };
    if(saved){
      $('cancel').onclick=()=>{draft=saved;editing=false;say('');controls();paint();$('edit').focus()};
      $('delete').onclick=()=>{$('confirm').hidden=false;$('keep').focus()};
      $('keep').onclick=()=>{$('confirm').hidden=true;$('delete').focus()};
      $('clear').onclick=()=>persist(null);
    }
  }
  async function persist(value){
    if(busy||disposed)return;
    busy=true;$('fields').disabled=true;say(value?'Saving…':'Removing…');
    try{
      const answer=value?await api('goal','PUT',{seconds:value}):await api('goal','DELETE');
      if(disposed)return;
      if(answer?.seconds!==value)throw Error();
      saved=value;draft=value??PRESETS[0];editing=!value;
      controls();paint();patterns();
      say(value?'Goal saved.':'Goal deleted.');
      (value?$('edit'):$('time')).focus({preventScroll:true});
    }catch{
      if(!disposed){say('Save not confirmed. Reopen Insights to check, or try again.',true);if($('fields'))$('fields').disabled=false}
    }finally{busy=false}
  }
  function counts(){
    const n=uniqueLaps(results).length,remaining=candidates.length-checked;
    $('count').textContent=count(n)+' matched · '+checked+' of '+candidates.length+' possible '+(candidates.length===1?'lap':'laps')+' checked'+
      (failed.length?' · '+failed.length+' unreadable':'')+(loading?' · Checking…':'');
    const more=$('more');
    more.innerHTML=loading?'':(remaining?'<button type="button" data-fg-older>Check '+Math.min(remaining,PAGE)+' older</button>':'')+
       (failed.length?'<button type="button" data-fg-retry>Retry unreadable</button>':'');
    if($('older'))$('older').onclick=()=>scan();
    if($('retry'))$('retry').onclick=()=>scan(true);
  }
  function paint(){
    if(disposed||!loaded)return;
    const seconds=editing?draft:saved;
    const targets=goalPacing(course,timeline,guide,seconds);
    const preview=editing||!saved;
    const state=analyzeLaps(results,preview?null:saved,targets);
    if($('hint')){
      $('time').setAttribute('aria-invalid',String(!seconds));
      $('hint').textContent=seconds?mph(course,seconds)+' mph average, including stops. '+(seconds===2999?'Break 50 targets 49:59 or faster.':''):'Use mm:ss from 10:00 to 1440:00.';
      $('hint').className=seconds?'fg-muted':'fg-error';
      for(const b of root.querySelectorAll('[data-fg-preset]'))b.setAttribute('aria-pressed',String(Number(b.dataset.fgPreset)===seconds));
    }
    const target=seconds?guide.targetPace(timeline,seconds):null;
    const model=target?paceProfile(course,target):'';
    const eg=seconds?'With two minutes stopped, the moving average would need to be '+mph(course,seconds-120)+' mph.':'';
    $('readings').innerHTML=state.n?performance(state,!preview):
      (loading?'<p class="fg-muted">Checking clockwise laps…</p>':model+
      '<p class="fg-muted">'+eg+' Import a complete clockwise GPS lap to see your recorded times here.</p>'+
      (preview?'<div class="fg-links"><button type="button" data-import>Import rides ↗</button></div>':''));
    $('advice').innerHTML=state.n?suggestion(state,preview?null:saved):'';
    $('summary').textContent=(preview?'Preview':'Goal')+' · '+course.stages.length+' chapter splits';
    $('splits').innerHTML=targets?((state.n?model:'')+table(state,preview)):'Enter a valid lap time to preview splits.';
  }
  async function scan(retry=false){
    if(loading||disposed)return;
    loading=true;counts();paint();
    const batch=retry?failed.splice(0,PAGE):candidates.slice(checked,checked+PAGE);
    for(const summary of batch){
      if(disposed)return;
      try{
        const ride=await loadRide(summary.id);
        if(disposed)return;
        if(ride?.id!==summary.id||summary.version!=null&&summary.version!==ride.version)throw Error();
        const m=verifyLap(ride,env,{examples});
        if(m)results.push(m);
      }catch{failed.push(summary)}
      if(!retry)checked++;
      counts();
    }
    loading=false;counts();paint();patterns();
  }
  async function read(){
    controls();say('');
    try{
      const result=await api('goal');
      if(disposed)return;
      if(result?.seconds!==null&&!validGoal(result?.seconds))throw Error();
      saved=result.seconds;draft=saved??2999;loaded=true;editing=!saved;
    }catch{
      if(disposed)return;
      $('editor').innerHTML='<h2>Lap goal</h2><button class="secondary" type="button" data-fg-reload>Retry</button>';
      say('Could not load your goal.',true);$('reload').onclick=read;return;
    }
    controls();scan();
  }
  read();
  return ()=>{disposed=true;if(typeof clearPatterns==='function')clearPatterns()};
}
