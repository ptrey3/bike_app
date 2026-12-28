// Scenario elapsed times already include stops. Calendar exports use absolute
// instants, while all controls and return times use the Pacific wall clock.
const minute=60000,hour=60*minute;
const presets=[['morning','Morning'],['noon','Midday'],['gold','Golden hour']];
const datePT=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',month:'short',day:'numeric'});
const utc=ms=>new Date(ms).toISOString().slice(0,19).replace(/[-:]/g,'')+'Z';
const dayAfter=(date,L)=>L.stamp(L.parse(date+'T12:00')+24*hour).slice(0,10);
const clock=(ms,L)=>L.clock(ms).replace(/\s+/g,' ');
function niceMinutes(n){
  const m=Math.abs(n),h=Math.floor(m/60),rest=m%60;
  return h?(h+'h'+(rest?' '+rest+'m':'')):rest+' min';
}
export function calendarText(start,finish,now=Date.now()){
  if(![start,finish,now].every(Number.isFinite)||finish-start<1000)throw new Error('Invalid event time.');
  return [
    'BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Ride Planner//Cycling Calendar 1.0//EN',
    'CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:'+crypto.randomUUID()+'@ride.invalid',
    'DTSTAMP:'+utc(now),'DTSTART:'+utc(start),'DTEND:'+utc(finish),
    'SUMMARY:Bike ride','CLASS:PRIVATE','END:VEVENT','END:VCALENDAR',''
  ].join('\r\n');
}
function download(event){
  const blob=new Blob([calendarText(event.start,event.finish)],{type:'text/calendar;charset=utf-8'});
  const a=document.createElement('a');
  const url=URL.createObjectURL(blob);
  try{
    a.href=url;a.download='bike-ride.ics';
    document.body.append(a);a.click();
  }finally{
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
}
export function tripTimes(local,scenarios,L=globalThis.LoopLight){
  if(!L||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(local))return null;
  const start=L.parse(local);
  if(!Number.isFinite(start))return null;
  const date=local.slice(0,10),sameDay=t=>L.stamp(t).slice(0,10)===date;
  const full=scenarios.some(s=>s?.fullerton===true);
  const light=full?L.day(date):null;
  const results=scenarios.slice(0,2).map(s=>{
    if(!Number.isFinite(s?.elapsed)||s.elapsed<=0||s.elapsed>366*86400)return null;
    const seconds=Math.max(1,Math.round(s.elapsed)),finish=start+seconds*1000;
    const isLoop=s.fullerton===true;
    const margin=isLoop&&light?Math.round((light.set-finish)/minute):null;
    return {
      start,finish,seconds,fullerton:isLoop,margin,
      when:(sameDay(finish)?'':datePT.format(finish)+' · ')+clock(finish,L),
      note:margin==null?'':margin===0?'Near sunset':niceMinutes(margin)+(margin>0?' before':' after')+' sunset',
      goal:isLoop&&seconds>=600&&seconds<=86400?'/#goal='+seconds+'&at='+encodeURIComponent(local)+(s.wind?'&wind='+encodeURIComponent(s.wind):''):null
    };
  });
  // Pacific dates can contain 23 or 25 hours. Never assume midnight + 24 h.
  const begin=L.parse(date+'T00:00'),end=L.parse(dayAfter(date,L)+'T00:00');
  return {start,begin,end:end??begin+24*hour,results,light,repeated:L.stamp(start+hour)===local};
}
const sunIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg>';
const calIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M12 12v6m-3-3 3 3 3-3"/></svg>';
function sky(data,L){
  if(!data.light)return '';
  const {begin,end,start,results,light:{rise,set}}=data;
  const percent=t=>Math.max(0,Math.min(100,(t-begin)/(end-begin)*100));
  const lines=results.map((r,i)=>r?.fullerton?
    '<i class="trip-line trip-'+i+(r.finish>end?' trip-over':'')+'" style="--length:'+(percent(r.finish)-percent(start)).toFixed(4)+'%"></i>':'').join('');
  return '<div class="trip-sky"><div class="trip-light-labels"><span>Sunrise <strong>'+clock(rise,L)+'</strong></span><span>Sunset <strong>'+clock(set,L)+'</strong></span></div>'+
    '<div class="trip-scale" aria-hidden="true" style="--rise:'+percent(rise).toFixed(4)+'%;--set:'+percent(set).toFixed(4)+'%;--start:'+percent(start).toFixed(4)+'%">'+
      '<div class="trip-bar"></div><i class="trip-tick"></i>'+lines+'</div></div>';
}
function output(data){
  return data.results.map((r,i)=>{
    const name=i===0?'A':'B';
    if(!r)return '<div class="trip-return trip-'+i+'"><b>'+name+'</b><span>Estimate unavailable</span></div>';
    const status=r.fullerton?(r.note||'Solar times unavailable'):'Imported route · PT';
    const goal=r.goal?'<a href="'+r.goal.replaceAll('&','&amp;')+'" aria-label="Ride with goal '+name+'">Ride with goal ↗</a>':'';
    return '<div class="trip-return trip-'+i+'"><b>'+name+'</b><div class="trip-when"><strong>'+r.when+'</strong>'+
      '<span'+(r.margin!=null&&r.margin<=0?' class="trip-warn"':'')+'>'+status+'</span></div>'+
      '<div class="trip-actions">'+goal+'<button type="button" data-trip-calendar="'+i+'" aria-label="Download calendar event for '+name+' (.ics)" title="Download .ics">'+calIcon+'Calendar</button></div></div>';
  }).join('');
}
export function mountTrip(root){
  if(!root)return ()=>{};
  const L=globalThis.LoopLight;
  if(!L){
    root.innerHTML='<div class="plan-panel"><p class="plan-hint">Daylight times are unavailable.</p></div>';
    return ()=>{};
  }
  root.innerHTML='<section class="plan-panel trip" aria-label="Departure and return times">'+
    '<div class="trip-head"><h3>'+sunIcon+'<span data-trip-title>Daylight planner</span></h3><span>Pacific time</span></div>'+
    '<div class="trip-fields"><label>Date<input type="date" data-trip-date min="2000-01-01" max="2099-12-31" required></label>'+
      '<label>Start time<input type="time" data-trip-time step="60" required></label></div>'+
    '<div class="trip-presets" data-trip-presets role="group" aria-label="Start time in Fullerton">'+
      presets.map(([value,name])=>'<button type="button" data-trip-mode="'+value+'">'+name+'</button>').join('')+'</div>'+
    '<p class="trip-alert" data-trip-alert role="status" hidden></p><div data-trip-sky></div>'+
    '<div data-trip-body><div class="trip-label">Estimated return · stops included</div>'+
      '<div data-trip-rows aria-live="polite"></div><p class="trip-note" data-trip-help></p></div></section>';
  const $=key=>root.querySelector('[data-trip-'+key+']');
  const date=$('date'),time=$('time'),alert=$('alert'),buttons=Array.from(root.querySelectorAll('[data-trip-mode]'));
  let cases=[],selected='',ready=false,result;
  function hasLoop(){return cases.some(x=>x?.fullerton===true)}
  function validDate(){return /^\d{4}-\d\d-\d\d$/.test(date.value)&&L.parse(date.value+'T12:00')!=null}
  function refresh(){
    const full=hasLoop(),valid=validDate();
    $('title').textContent=full?'Daylight planner':'Ride schedule';
    $('presets').hidden=!full;
    for(const b of buttons){
      b.disabled=!valid;
      b.setAttribute('aria-pressed',String(b.dataset.tripMode===selected));
    }
    result=tripTimes(date.value+'T'+time.value,cases,L);
    $('body').hidden=!result;
    $('sky').innerHTML=result?sky(result,L):'';
    const notes=[];
    if(!result){
      notes.push(!valid?'Choose a date from 2000 through 2099.':time.value?'That local time does not exist. Choose another Pacific time.':'Choose a start time.');
    }else{
      if(result.repeated)notes.push('This time occurs twice. The first occurrence (PDT) is used.');
      if(result.light&&result.start<result.light.rise)notes.push('Start is before sunrise.');
      if(result.light&&result.start>=result.light.set)notes.push('Start is after sunset.');
      if(result.results.some(r=>r?.fullerton&&!r.goal))notes.push('Ride goals support 10 minutes to 24 hours.');
    }
    alert.textContent=notes.join(' ');alert.hidden=!notes.length;
    $('rows').innerHTML=result?output(result):'';
    const text=[];
    if(result?.results.some(r=>r?.goal))text.push('The goal scales the route clock to elapsed time. Stop locations are unknown.');
    if(full)text.push('Sun times estimate daylight in Fullerton.');
    if(cases.some(x=>!x?.fullerton))text.push('Imported routes use Pacific time without daylight estimates.');
    $('help').textContent=text.join(' ');
  }
  function applyPreset(){
    if(selected&&hasLoop()&&validDate())time.value=L.preset(selected,date.value).slice(11);
    refresh();
  }
  date.oninput=date.onchange=applyPreset;
  time.oninput=time.onchange=()=>{selected='';refresh()};
  for(const b of buttons)b.onclick=()=>{selected=b.dataset.tripMode;applyPreset()};
  $('rows').onclick=e=>{
    const button=e.target.closest('[data-trip-calendar]');
    const event=button&&result?.results[Number(button.dataset.tripCalendar)];
    if(!event)return;
    try{download(event)}
    catch{alert.textContent='Unable to download the calendar event in this browser.';alert.hidden=false}
  };
  return function update(scenarios){
    cases=Array.isArray(scenarios)?scenarios.slice(0,2):[];
    if(!ready){
      const now=Date.now(),today=L.stamp(now).slice(0,10);
      selected=hasLoop()?'morning':'';
      const proposed=selected?L.preset(selected,today):today+'T08:00';
      date.value=L.parse(proposed)<now?dayAfter(today,L):today;
      time.value='08:00';
      ready=true;
      applyPreset();
      return;
    }
    if(!hasLoop())selected='';
    refresh();
  };
}
