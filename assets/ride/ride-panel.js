function makeRidePanel({course,simulation,show,jump,update}){
  const $=id=>document.getElementById(id),{total,MILE}=course;
  const {look,clock,delta,targetPace,gap,splits}=LoopGuide;
  const L=LoopLight,hash=new URLSearchParams(location.hash.slice(1));
  const goal=Number(hash.get('goal'));
  let requested=goal>=600&&goal<=86400?goal:0;
  let start=L.parse(hash.get('at')||'')?hash.get('at'):L.preset('morning');
  let baseline,target,label='',last=-1,minute=-1,entry;
  let savedSeconds=0,personal=false,ghostOn=!!requested,ghostFrame=null,practice=false;
  let hintTimer;
  const ref=actual=>{
    if(requested){label=personal?'My goal':practice?'Practice':'Time goal';return targetPace(simulation,requested)}
    if(baseline){label=hash.has('personal')||!new URLSearchParams(location.search).get('ride')?'GPS ghost':'Ride A';return baseline}
    if(actual!==simulation){label='Route estimate';return simulation}
    label='';return null
  };
  const distance=d=>d<154?Math.round(d*3.28084)+' ft':(d/MILE).toFixed(2)+' mi';
  const lights=local=>{start=local;minute=-1;update()};
  const climate=window.rideConditions?.({getStart:()=>start,lights,show,update,course});
  const departure=()=>climate?.departure()??L.parse(start);
  function enable(on){
    ghostOn=on;
    $('ghost').setAttribute('aria-pressed',String(on));
    $('ghost').title=on?'Hide ghost rider':'Show ghost rider'
  }
  function choose(seconds,mine=false,trial=false){
    requested=seconds;personal=mine;practice=trial;target=ref(entry.pace);
    enable(!!target);update()
  }
  function setGoal(seconds){
    savedSeconds=seconds;
    if(hash.get('personal')==='1')choose(seconds,true)
  }
  function announce(text){
    $('ghostStatus').textContent=text;$('ghostStatus').hidden=false;
    clearTimeout(hintTimer);hintTimer=setTimeout(()=>{$('ghostStatus').hidden=true},4300)
  }
  enable(ghostOn);
  $('ghost').onclick=()=>{
    if(!target){
      // A temporary practice partner stays within sight for the opening stretch.
      if(savedSeconds)choose(savedSeconds,true);
      else choose(simulation.duration-30,false,true)
    }else{enable(!ghostOn);update()}
    if($('panel').open&&$('panel').classList.contains('menu'))$('panel').close();
    announce(ghostOn?label+' · '+clock(target.duration)+(baseline===target?' · recorded':' · modeled')+' · Open Ride guide to change':'Ghost hidden. Split times stay available.')
  };
  function render(d,t,pace,ride){
    const finished=t>=pace.duration,bin=Math.floor(d/8),stage=course.chapter(d);
    if(!entry||entry.pace!==pace)target=ref(pace);
    if(last!==bin||!entry||stage.i!==entry.stage||entry.finished!==finished){
      const a=look(course,d);
      $('hillLine').setAttribute('points',a.points);
      $('hillShape').setAttribute('d','M0 28L'+a.points+'L72 28Z');
      const nextName=$('nextName');
      if(nextName){
        nextName.textContent=finished?'Lap recap':a.name;
        $('toNext').textContent=finished?'':distance(a.remain)
      }else $('cue').textContent=finished?'Lap recap':a.name+' · '+distance(a.remain);
      $('cueInfo').textContent=finished?'Review all splits':(a.up?'↗ ':'↘ ')+a.feet+' ft '+(a.up?'up':'down')+' in '+distance(a.span);
      last=bin
    }
    if(minute!==Math.floor(t/60)&&ride){
      minute=Math.floor(t/60);
      restoreLight(ride)
    }
    const diff=gap(pace,target,d,t,total);
    $('guide').hidden=!target&&!finished&&t===0;
    $('rideClock').textContent=clock(t);
    $('rideGap').textContent=target?delta(diff,finished):'Ride guide';
    $('rideGap').classList.toggle('behind',diff>.5);
    ghostFrame=ghostOn&&target&&window.LoopRival?LoopRival.frame({pace,target,t,d,course}):null;
    const meters=ghostFrame?.gap;
    const text=!ghostOn?'Off':meters==null?'GPS gap':ghostFrame.finished?'Finished':Math.abs(meters)<1?'Even':(meters>0?'↑ ':'↓ ')+distance(Math.abs(meters));
    if($('ghostBadge').textContent!==text){
      $('ghostBadge').textContent=text;
      $('liveGap').textContent=ghostOn?'Ghost · '+text:'';
      $('ghost').title=ghostOn?'Hide '+label+' ghost · '+text:'Show ghost rider'
    }
    $('pacer').hidden=!target||diff==null||!ghostOn||!!(window.LoopRival&&!ghostFrame);
    if(!$('pacer').hidden)$('pacer').style.left=100*(ghostFrame?.d??target.atTime(t).d)/total+'%';
    entry={d,t,pace,stage:stage.i,finished}
  }
  function reference(other,record){
    requested=0;personal=practice=false;baseline=other;entry=null;last=-1;minute=-1;
    enable(!!other);climate?.recorded(record)
  }
  function openGuide(){
    const {d,t,pace,finished}=entry;
    const result=splits(course,pace,target);
    const valid=result.filter(r=>r.gap!=null);
    const win=valid.filter(r=>r.gap<-.5).sort((a,b)=>a.gap-b.gap)[0];
    const loss=valid.filter(r=>r.gap>.5).sort((a,b)=>b.gap-a.gap)[0];
    const q=new URLSearchParams(location.search),a=q.get('against'),b=q.get('ride');
    const back=baseline&&[a,b].every(id=>/^[a-f0-9-]{36}$/.test(id))?'<a href="/compare?id='+a+'&amp;b='+b+'">Back to comparison</a>':'';
    show('guidePanel',finished?'Lap recap':'Ride guide',
      '<section class="timeCard"><div><small>'+(pace===simulation?'Simulation':'GPS pace')+'</small><b>'+clock(t)+'</b></div><div><small>Remaining</small><b>'+clock(Math.max(0,pace.duration-t))+'</b></div><div><small>'+(label||'Finish')+'</small><b>'+(target?delta(gap(pace,target,d,t,total),finished):clock(pace.duration))+'</b></div></section>'+
      (back?'<div class="guideLinks">'+back+'</div>':'')+
      '<div class="paceChoices">'+
      (savedSeconds?'<button id="usePersonal">My goal · '+clock(savedSeconds)+'</button>':'')+
      '<a href="/insights">'+(savedSeconds?'Track my goal':'Set a lasting goal')+'</a>'+
      (baseline?'<button id="raceGPS">Use GPS lap</button>':'<a href="/compare">Compare laps</a>')+
      '<button id="toggleRival">'+(ghostOn?'Hide':'Show')+' ghost</button></div>'+
      '<p class="small">'+(ghostOn&&target?(baseline===target?'Recorded GPS':'Modeled')+' ghost · '+clock(target.duration)+'. ↑ ahead, ↓ behind. The rider is only visible close ahead. Track the blue marker on the map and timeline.':'Turn on the ghost to follow your reference, saved goal or a modeled practice lap.')+'</p>'+
      '<details class="guideFold"><summary>Trail light <small id="localTime"></small></summary>'+
      '<div class="lightOptions">'+[['morning','Morning'],['noon','Midday'],['gold','Golden hour']].map(([mode,name])=>'<button data-sun="'+mode+'">'+name+'</button>').join('')+'</div>'+
      '<label class="launch">Start in Fullerton<input type="datetime-local" id="guideStart" min="2000-01-01T00:00" max="2099-12-31T23:59" value="'+start+'"></label><p class="small" id="lightNote"></p></details>'+
      '<div class="guideTitle"><h3>Try a time goal</h3><small>This session</small></div>'+
      '<form id="targetForm"><label>Lap in minutes<input id="goalMinutes" type="number" inputmode="decimal" step="any" required min="10" max="1440" value="'+Number(((requested||pace.duration)/60).toFixed(2))+'"></label><button type="submit">Set goal</button>'+(requested?'<button type="button" id="clearGoal">Clear</button>':'')+'</form>'+
      '<p class="small">The blue marker follows '+(baseline&&target===baseline?'your comparison lap':requested?'the estimated route pace scaled to your '+clock(requested)+' elapsed goal, including any planned stops':target?'the route estimate':'the estimated grade and surface pace once you set a goal')+'. Gaps compare elapsed time at the same distance.</p>'+
      '<details class="guideFold"'+(finished?' open':'')+'><summary>Chapter splits <small>'+(label?'vs '+label:'Estimates')+'</small></summary>'+
      (win||loss?'<p class="small">'+[win&&'Biggest gain at '+win.name+' ('+delta(win.gap)+')',loss&&'Most time lost at '+loss.name+' ('+delta(loss.gap)+')'].filter(Boolean).join('. ')+'.</p>':'')+
      '<div class="splitList">'+result.map(r=>'<button data-to="'+r.i+'"'+(r.i===entry.stage?' aria-current="step"':'')+'><span>'+String(r.i+1).padStart(2,'0')+'</span><strong>'+r.name+'</strong><span>'+(r.seconds==null?'—':clock(r.seconds))+'</span>'+(target?'<em class="'+(r.gap>0?'behind':'')+'">'+(r.gap==null?'—':r.gap===0?'Even':(r.gap<0?'−':'+')+clock(r.gap))+'</em>':'')+'</button>').join('')+'</div>'+
      '<p class="small">Splits include stops. Missing values indicate an uncertain GPS match.</p></details><p class="small">Sun times use local calculations by <a href="https://github.com/mourner/suncalc/tree/v1.9.0" target="_blank" rel="noopener noreferrer">SunCalc</a>. Lighting is illustrative and stays visible after dusk.</p>');
    $('toggleRival').onclick=()=>{$('ghost').click();$('panel').close()};
    if($('usePersonal'))$('usePersonal').onclick=()=>{choose(savedSeconds,true);$('panel').close()};
    if($('raceGPS'))$('raceGPS').onclick=()=>{choose(0);$('panel').close()};
    const date=$('guideStart');
    const display=()=>{
      const f=L.forecast(departure(),pace.duration);
      $('localTime').textContent=L.clock(f.start+t*1000)+' PT';
      $('lightNote').style.color=(f.dark||f.remaining<=0)?'#ffbf86':'';
      $('lightNote').textContent='Return '+L.clock(f.finish)+' · Sunset '+L.clock(f.set)+' · '+f.note;
      for(const button of document.querySelectorAll('[data-sun]'))button.setAttribute('aria-pressed',L.preset(button.dataset.sun,start.slice(0,10))===start)
    };
    display();
    for(const button of document.querySelectorAll('[data-sun]'))button.onclick=()=>{
      climate?.custom();date.value=L.preset(button.dataset.sun,start.slice(0,10));lights(date.value);display()
    };
    date.onchange=()=>{if(!L.parse(date.value)){$('lightNote').textContent='Choose a valid local start.';return}climate?.custom();lights(date.value);display()};
    $('targetForm').onsubmit=e=>{e.preventDefault();choose(Number($('goalMinutes').value)*60);$('panel').close()};
    if($('clearGoal'))$('clearGoal').onclick=()=>{choose(0);$('panel').close()};
    for(const b of document.querySelectorAll('[data-to]'))b.onclick=()=>jump(result[+b.dataset.to].start)
  }
  $('guide').onclick=openGuide;
  function scene(ride,velocity,speed){
    climate?.scene(ride,entry.t,entry.d,velocity,speed);
    ride.setGhost?.(ghostFrame)
  }
  function restoreLight(ride){
    ride.setLight?.(L.sun(departure()+minute*60000))
  }
  return {render,reference,goal:setGoal,scene,restoreLight,position:()=>ghostFrame,quiet:()=>climate?.quiet()||false}
}
