// Summaries and the sparse GPS previews already belong to the local page.
// No full tracks, sensor streams or additional requests are needed here.
const DAY=86400000, MI=1609.344, FT=3.280839895;
const finite=Number.isFinite, positive=x=>finite(x)&&x>0;
const available=x=>finite(x)&&x>=0;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const query=id=>encodeURIComponent(String(id??'')).replaceAll("'",'%27');
const rideLink=id=>'/library?id='+query(id);
const count=(n,noun='ride')=>n.toLocaleString('en-US')+' '+noun+(n===1?'':'s');
const label=x=>typeof x==='string'?x.trim().replace(/\s+/g,' '):'';
const normalized=x=>label(x).toLowerCase();
const fmt=(x,places=0)=>x.toLocaleString('en-US',{minimumFractionDigits:places,maximumFractionDigits:places});
const rideDate=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric'});
const stamp=r=>typeof r?.start==='string'?Date.parse(r.start):NaN;
export const eligible=r=>positive(r?.elapsed)&&finite(stamp(r));

// Represent local calendar dates as integers. DST changes should not move a
// ride into an adjacent reporting week or change the number of days shown.
export function localDay(value){
  const d=new Date(value);
  return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/DAY;
}
function dayText(day,year=false){
  return new Date(day*DAY).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',...(year?{year:'numeric'}:{})});
}
function range(end,days=7,year=false){
  const start=end-days+1;
  return dayText(start,new Date(start*DAY).getUTCFullYear()!==new Date(end*DAY).getUTCFullYear())+' – '+dayText(end,year);
}
export function median(values){
  const a=values.filter(finite).sort((x,y)=>x-y),i=a.length>>1;
  return !a.length?null:a.length%2?a[i]:(a[i-1]+a[i])/2;
}
const metrics={
  distance:{name:'Distance',unit:'mi',factor:1/MI,icon:'M5 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm0-3h11a5 5 0 0 1 0 10H8m0 0 3-3m-3 3 3 3'},
  elapsed:{name:'Elapsed',unit:'hr',factor:1/3600,icon:'M12 21a8 8 0 1 0 0-16 8 8 0 1 0 0 16Zm0-13v5l3 2M9 2h6'},
  gain:{name:'Climbing',unit:'ft',factor:FT,icon:'M2 19 9 6l4 7 3-5 6 11ZM6 12h6'},
  power:{name:'Median power',unit:'W',factor:1,icon:'M14 2 4 14h7l-1 8 10-12h-7Z'}
};
function summary(group){
  const out={count:group.length};
  for(const k of Object.keys(metrics)){
    const a=group.map(r=>r[k]).filter(k==='distance'||k==='elapsed'?positive:available);
    out[k]={n:a.length,value:!a.length?null:k==='power'?median(a):a.reduce((a,x)=>a+x,0)};
  }
  return out;
}
export function buildTrends(rides,{weeks=4,through}={}){
  const width=weeks===12?12:4,days=width*7;
  const timed=rides.filter(eligible).sort((a,b)=>stamp(b)-stamp(a));
  const latest=timed.length?localDay(timed[0].start):null;
  const earliest=timed.length?localDay(timed.at(-1).start):null;
  const end=Number.isInteger(through)?through:latest;
  const bins=Array.from({length:width*2},()=>[]);
  if(end!=null)for(const r of timed){
    const age=end-localDay(r.start);
    if(age>=0&&age<days*2)bins[width*2-1-Math.floor(age/7)].push(r);
  }
  const now=bins.slice(width).reverse().flat(),earlier=bins.slice(0,width).reverse().flat();
  return {timed,excluded:rides.length-timed.length,latest,earliest,end,days,weeks:width,now,earlier,
    current:summary(now),previous:summary(earlier),
    intervals:bins.slice(width).map((group,i)=>({
      end:end==null?null:end-7*(width-1-i),latest:group[0],current:summary(group),previous:summary(bins[i])
    }))};
}
// A delta needs comparable reporting coverage on both sides. Partial totals
// are usable as totals of known values, but can imply a misleading change.
export function change(current,previous,k){
  const a=current[k],b=previous[k];
  if(!a.n||!b.n||a.n!==current.count||b.n!==previous.count)return null;
  return {amount:a.value-b.value,percent:b.value>0?(a.value/b.value-1)*100:null};
}
function stopped(r){
  return available(r.moving)&&r.moving<=r.elapsed?r.elapsed-r.moving:null;
}
const effort=r=>positive(r.setup?.effort)&&r.setup.effort<=10?r.setup.effort:null;
const reading=(r,k)=>k==='effort'?effort(r):k==='stopped'?stopped(r):available(r[k])?r[k]:null;

// Compare polylines in travel order at equal fractions of preview length.
// This avoids matching a reversed lap or a different route of similar length.
function separation(p,q){
  const north=(p[0]-q[0])*111195,east=(p[1]-q[1])*111195*Math.cos((p[0]+q[0])*Math.PI/360);
  return Math.hypot(north,east);
}
function shape(preview){
  if(!Array.isArray(preview)||preview.length<5||preview.some(p=>!Array.isArray(p)||!finite(p[0])||!finite(p[1])))return null;
  const s=[0];
  for(let i=1;i<preview.length;i++)s.push(s[i-1]+separation(preview[i],preview[i-1]));
  if(s.at(-1)<250)return null;
  let i=1;
  return Array.from({length:17},(_,k)=>{
    const d=k*s.at(-1)/16;
    while(i<s.length-1&&s[i]<d)i++;
    const t=(d-s[i-1])/(s[i]-s[i-1]||1);
    return [0,1].map(j=>preview[i-1][j]+(preview[i][j]-preview[i-1][j])*t);
  });
}
function routeMatcher(reference){
  const course=normalized(reference.setup?.course),a=shape(reference.preview);
  return ride=>{
    if(!positive(reference.distance)||!positive(ride.distance)||Math.abs(ride.distance-reference.distance)>reference.distance*.05+1e-6)return null;
    if(available(reference.gain)&&available(ride.gain)&&Math.abs(ride.gain-reference.gain)>Math.max(50,reference.gain*.2))return null;
    const b=a&&shape(ride.preview);
    if(a&&b){
      const gap=a.map((p,i)=>separation(p,b[i]));
      const limit=Math.max(40,Math.min(200,reference.distance*.012));
      return median(gap)<=limit&&gap.filter(x=>x<=limit*2).length>=15?'gps':null;
    }
    return course&&normalized(ride.setup?.course)===course?'course':null;
  };
}
export function sameEffort(a,b){
  const checks=[];
  if(positive(a.power)&&positive(b.power))checks.push(Math.abs(a.power-b.power)<=a.power*.1+1e-6);
  if(effort(a)!=null&&effort(b)!=null)checks.push(Math.abs(effort(a)-effort(b))<=1);
  return !!checks.length&&checks.every(Boolean);
}
export function repeatEfforts(reference,history){
  if(!eligible(reference))return {matches:[],similar:[]};
  const match=routeMatcher(reference),matches=[];
  for(const ride of history){
    if(!eligible(ride)||stamp(ride)>=stamp(reference)||ride===reference||(ride.id&&ride.id===reference.id))continue;
    const basis=match(ride);
    if(basis)matches.push({ride,basis,similar:sameEffort(reference,ride)});
  }
  matches.sort((a,b)=>stamp(b.ride)-stamp(a.ride));
  return {matches,similar:matches.filter(x=>x.similar)};
}
export function setupGroups(rides,key){
  const groups=new Map();
  let known=0;
  for(const r of rides){
    const name=label(r.setup?.[key]);
    if(!name)continue;
    const id=normalized(name);
    if(!groups.has(id))groups.set(id,{name,n:0,distance:0,measured:0});
    const g=groups.get(id);
    g.n++;known++;
    if(positive(r.distance)){g.distance+=r.distance;g.measured++}
  }
  return {known,missing:rides.length-known,groups:[...groups.values()].sort((a,b)=>b.n-a.n||b.distance-a.distance||a.name.localeCompare(b.name))};
}
function duration(x,seconds=false){
  const t=Math.round(x),h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;
  if(seconds)return (h?h+':':'')+String(m).padStart(h?2:1,'0')+':'+String(s).padStart(2,'0');
  if(!h)return t<60?s+'s':m+'m';
  return h+'h '+m+'m';
}
function quantity(v,k){
  if(v==null)return '—';
  if(k==='elapsed')return duration(v);
  if(k==='distance')return (v>0&&v/MI<.05?'<0.1':fmt(v/MI,1))+' mi';
  if(k==='gain')return fmt(v*FT)+' ft';
  if(k==='power')return fmt(v)+' W';
}
function delta(trend,k){
  const a=trend.current[k],b=trend.previous[k],diff=change(trend.current,trend.previous,k);
  if(!a.n)return 'No readings';
  if(a.n<trend.current.count)return 'From '+a.n+' of '+trend.current.count+' rides';
  if(!trend.previous.count)return 'No earlier rides';
  if(!diff)return b.n?'Partial prior data':'No prior readings';
  if(Math.abs(diff.amount)<.001)return 'No change';
  const sign=diff.amount>0?'+':'−';
  const pct=diff.percent!=null&&Math.abs(diff.percent)>=.5&&Math.abs(diff.percent)<1000?' · '+sign+fmt(Math.abs(diff.percent))+'%':'';
  return sign+quantity(Math.abs(diff.amount),k)+pct;
}
function metricStrip(trend,active){
  return Object.entries(metrics).map(([k,m])=>'<button type="button" data-metric="'+k+'" aria-pressed="'+(active===k)+'">'+
    '<span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+m.icon+'"/></svg>'+m.name+'</span>'+
    '<strong>'+esc(quantity(trend.current[k].value,k))+'</strong><small>'+esc(delta(trend,k))+'</small></button>').join('');
}
function chartDetails(trend,k,i){
  const w=trend.intervals[i];
  const desc=g=>!g.count?'No rides':count(g.count)+' · '+(g[k].n?esc(quantity(g[k].value,k))+(g[k].n<g.count?' (partial)':''):'No readings');
  return '<div><b>'+range(w.end)+'</b><span>'+desc(w.current)+'</span></div>'+
    '<div><b>'+range(w.end-trend.days)+'</b><span>'+desc(w.previous)+'</span></div>'+
    (w.latest?'<a href="'+rideLink(w.latest.id)+'">Open '+(w.current.count===1?'ride':'latest ride')+' ↗</a>':'');
}
function chart(trend,k,selected){
  const m=metrics[k],weeks=trend.intervals;
  const largest=Math.max(...weeks.flatMap(w=>[w.current[k].value,w.previous[k].value]))*m.factor;
  if(!largest)return '<div class="ih-none"><h3>'+(trend.current[k].n?'Zero '+m.name.toLowerCase()+' recorded':'No '+m.name.toLowerCase()+' readings')+'</h3>'+
    '<p>'+(k==='power'?'Import a ride with power samples or an activity summary with average watts. Typical power in a setup is separate.':'Choose another measure or another period to see weekly totals.')+'</p></div>';
  const unit=10**Math.floor(Math.log10(largest/3)),tick=unit*[1,1.5,2,2.5,3,4,5,6,8,10].find(x=>x*unit>=largest/3);
  const axis=Array.from({length:4},(_,i)=>{
    const v=(3-i)*tick;
    return '<div><span>'+Number(v.toPrecision(3)).toLocaleString('en-US',{maximumFractionDigits:4})+'</span></div>';
  }).join('');
  const bar=(g,cls)=>{
    const value=g[k].value;
    return '<i class="'+cls+(value==null?' ih-missing':value===0?' ih-zero':'')+'" style="--height:'+(value*m.factor/(3*tick)*100).toFixed(3)+'%"></i>';
  };
  const columns=weeks.map((w,i)=>{
    const text=g=>!g.count?'no rides':g[k].n?quantity(g[k].value,k):'no readings';
    return '<button type="button" data-week="'+i+'" aria-pressed="'+(i===selected)+'" aria-label="'+esc(range(w.end)+', '+text(w.current)+', previous '+text(w.previous))+'">'+
      '<span class="ih-bars">'+bar(w.previous,'ih-prior')+bar(w.current,'ih-this')+'</span>'+
      '<span class="ih-date">'+dayText(w.end-6)+'</span></button>';
  }).join('');
  return '<div class="ih-legend"><span>'+m.name+' by week · '+m.unit+'</span><span>This period</span><span>Previous</span></div>'+
    '<div class="ih-chart ih-weeks-'+trend.weeks+'"><div class="ih-axis" aria-hidden="true">'+axis+'</div>'+
    '<div class="ih-columns" role="group" aria-label="Select a week">'+columns+'</div></div>'+
    '<div class="ih-details" role="status">'+chartDetails(trend,k,selected)+'</div>';
}
// Earlier efforts use the entire saved history so an infrequent ride can
// still be compared when its predecessor is outside the current date range.
function compareRows(ref,peers){
  const fields=[
    ['elapsed','Elapsed',v=>duration(v,true)],
    ['stopped','Stopped',v=>duration(v,true)],
    ['power','Avg power',v=>fmt(v)+' W'],
    ['effort','Effort',v=>Number(v.toFixed(1))+'/10'],
    ['hr','Avg heart rate',v=>fmt(v)+' bpm']
  ];
  const rows=fields.map(([k,name,render])=>{
    const v=reading(ref,k),prior=peers.map(p=>reading(p.ride,k)).filter(finite),mid=median(prior);
    if(v==null&&mid==null)return '';
    return '<tr><th scope="row">'+name+'</th><td>'+(v==null?'—':render(v))+'</td><td>'+(mid==null?'—':render(mid))+
      (prior.length&&prior.length<peers.length?' <small>('+prior.length+')</small>':'')+'</td></tr>';
  }).join('');
  return '<table><thead><tr><th>Measure</th><th>Selected</th><th>Prior median</th></tr></thead><tbody>'+rows+'</tbody></table>';
}
function repeats(ref,all,group){
  const {matches,similar}=repeatEfforts(ref,all);
  const panel='<a class="ih-open" href="'+rideLink(ref.id)+'">Open ride ↗</a>';
  if(!matches.length){
    const guidance=!ref.setup?.course&&!shape(ref.preview)?'Add a course name to rides on this route, or import their GPS tracks.':'Repeat the route and record your effort or average power for a closer comparison.';
    return '<div class="ih-solo"><h3>No earlier route match</h3><p>'+guidance+'</p>'+panel+'</div>'+
      (all.length>1?'<a class="secondary" href="/compare?id='+query(ref.id)+'">Choose rides to compare</a>':'');
  }
  const useSimilar=similar.length>0&&group!=='all',peers=useSimilar?similar:matches;
  const nearest=peers[0].ride,diff=Math.round(ref.elapsed-median(peers.map(p=>p.ride.elapsed)));
  const basis=peers.filter(p=>p.basis==='gps').length;
  const intro=useSimilar?'at similar effort':'on a similar course';
  const desc=diff===0?'Same elapsed time':duration(Math.abs(diff),true)+(diff>0?' longer':' shorter');
  const filter=similar.length&&similar.length!==matches.length?
    '<div class="ih-toggle ih-repeat-toggle" role="group" aria-label="Effort match">'+
      '<button data-peers="similar" aria-pressed="'+useSimilar+'">Similar effort ('+similar.length+')</button>'+
      '<button data-peers="all" aria-pressed="'+!useSimilar+'">All matches ('+matches.length+')</button></div>':'';
  const note=!useSimilar?'Effort may differ. ':'';
  const evidence=basis===peers.length?'GPS previews':basis?'GPS previews and course names':'Saved course names';
  return filter+'<div class="ih-verdict"><strong>'+desc+'</strong><p>Compared with the median of '+count(peers.length,'earlier ride')+' '+intro+'.</p></div>'+
    compareRows(ref,peers)+'<p class="ih-caption">'+evidence+' suggest a match. '+note+'Stops, weather and traffic can also affect elapsed time.</p>'+
    '<div class="actions"><a class="secondary" href="/compare?id='+query(nearest.id)+'&amp;b='+query(ref.id)+'">Compare with '+rideDate.format(new Date(nearest.start))+'</a>'+panel+'</div>';
}
function conditions(data,k){
  const {known,missing,groups}=setupGroups(data,k);
  const rows=groups.slice(0,4);
  if(groups.length>4)rows.push({name:'Other entries',n:groups.slice(4).reduce((n,g)=>n+g.n,0)});
  if(!known){
    const noun={bike:'bike',surface:'surface',weather:'weather'}[k];
    return '<div class="ih-solo"><h3>No '+noun+' details yet</h3><p>Open a ride and use Edit ride to add your '+noun+' details.</p>'+
      '<a class="ih-open" href="'+rideLink(data[0].id)+'">Open latest ride ↗</a></div>';
  }
  return '<p class="ih-caption">Recorded on '+known+' of '+count(data.length)+(missing?' · '+missing+' missing':'')+'</p>'+
    '<ul class="ih-conditions">'+rows.map(g=>'<li><div><strong>'+esc(g.name)+'</strong><span>'+count(g.n)+
      (g.measured===g.n?' · '+esc(quantity(g.distance,'distance')):'')+'</span></div>'+
      '<div class="ih-track"><i style="width:'+(g.n/data.length*100).toFixed(2)+'%"></i></div></li>').join('')+'</ul>';
}
function nextTest(ref,presets){
  const gps=ref.pointCount>1;
  const link=gps?'/plan?id='+query(ref.id):presets.length?'/plan?preset='+query(presets[0].id):'/plan';
  const txt=positive(ref.power)?
    'Use the same power in both scenarios. Change rolling resistance in one, then check the estimated time difference.':
    'Keep the course and bike fixed. Adjust power in one scenario to see how the estimated time changes.';
  return '<div class="ih-test"><div class="over">Next experiment</div><p>'+txt+'</p><a class="primary" href="'+link+'">'+
    (gps?'Plan this course':presets.length?'Plan with a setup':'Try the planner')+'</a></div>';
}
function filterGroup(name,items,current,attr){
  return '<div class="ih-toggle" role="group" aria-label="'+name+'">'+items.map(([item,text])=>
    '<button type="button" data-'+attr+'="'+item+'" aria-pressed="'+(current===item)+'">'+text+'</button>').join('')+'</div>';
}
function methodology(t){
  return '<details class="ih-method"><summary>How these numbers work</summary><div>'+
    '<p>Weeks are seven local calendar days ending on the dates shown. Only dated rides with elapsed time count. '+(t.excluded?count(t.excluded,'entry').replace('entrys','entries')+' without a date or time left out. ':'')+
    'Gaps mean no recorded value. Zero climbing is valid. A zero distance is treated as missing.</p>'+
    '<p>Distance, elapsed time and ascent are totals. Power is the median of reported ride averages. Typical setup watts are excluded. Changes require data for every ride in both periods. Exported climbing and moving time may be estimates.</p>'+
    '<p>Earlier matches can come from any prior date. Distance must be within 5%. When both ascents are available, the difference must be within 20% or 164 ft, whichever is greater. We check GPS previews in riding order where possible, otherwise we use matching course names. Some variants can look alike.</p>'+
    '<p>Similar effort requires average power within 10% or a perceived effort score within one point out of ten. When both are available, both must agree. Prior medians use available readings for each row. Numbers in parentheses show smaller sample sizes. Stopped time is elapsed minus moving time.</p></div></details>';
}

export function mountInsights(root,{rides=[],presets=[],selectedRideId}={}){
  const timed=rides.filter(eligible);
  const initial=timed.find(r=>r.id===selectedRideId);
  if(selectedRideId&&!initial){
    const entry=rides.find(r=>r.id===selectedRideId);
    const reason=entry?'This entry needs a valid start date and elapsed time for ride comparisons.':'This ride is no longer in your journal.';
    root.innerHTML='<div class="insights"><h1>Insights</h1><section class="blank"><h2>Comparison unavailable</h2><p>'+reason+'</p>'+
      '<div class="actions"><a class="primary" href="'+(entry?rideLink(entry.id):'/library')+'">'+(entry?'View entry':'Open journal')+'</a>'+
      '<a class="secondary" href="/insights">All insights</a></div></section></div>';
    return ()=>{}
  }
  let through=initial?localDay(initial.start):undefined,weeks=4,metric=timed.some(r=>positive(r.distance))?'distance':'elapsed';
  let focus=initial?.id,setupKey='bike',peers='similar',trend,weekIndex=weeks-1;
  let disposed=false;
  const find=s=>root.querySelector(s);
  const add='<div class="actions"><button class="primary" data-import>Import rides</button><button class="secondary" data-add>Log ride</button></div>';
  const controls=()=>{
    const older=trend.earliest<trend.end-trend.days+1,newer=trend.end<trend.latest;
    const arrow=(dir,disabled)=>'<button type="button" data-shift="'+dir+'" aria-label="'+(dir>0?'Next':'Previous')+' period"'+(disabled?' disabled':'')+
      '><svg viewBox="0 0 20 20" aria-hidden="true"><path d="'+(dir>0?'m7 4 6 6-6 6':'m13 4-6 6 6 6')+'"/></svg></button>';
    return '<div class="ih-controls">'+filterGroup('Period length',[[4,'4 weeks'],[12,'12 weeks']],weeks,'weeks')+
      '<div class="ih-step">'+arrow(-1,!older)+arrow(1,!newer)+'</div></div>';
  };
  function drawChart(){
    find('.ih-metrics').innerHTML=metricStrip(trend,metric);
    find('.ih-plot').innerHTML=chart(trend,metric,weekIndex);
  }
  function inspect(i){
    if(i===weekIndex||!trend.intervals[i]||!find('.ih-details'))return;
    weekIndex=i;
    for(const x of root.querySelectorAll('[data-week]'))x.setAttribute('aria-pressed',String(+x.dataset.week===i));
    find('.ih-details').innerHTML=chartDetails(trend,metric,i);
  }
  function refRide(){return trend.now.find(r=>r.id===focus)||trend.now[0]}
  function drawRepeat(){
    const ref=refRide();
    find('.ih-match').innerHTML=repeats(ref,trend.timed,peers);
    find('.ih-next').innerHTML=nextTest(ref,presets);
  }
  function drawGroups(){
    find('.ih-fields').innerHTML=filterGroup('Setup or conditions',[['bike','Bike'],['surface','Surface'],['weather','Weather']],setupKey,'field');
    find('.ih-groups').innerHTML=conditions(trend.now,setupKey);
  }
  function render(){
    trend=buildTrends(rides,{weeks,through});
    if(!timed.length){
      root.innerHTML='<div class="insights"><div class="sectionTitle"><h1>Insights</h1></div><section class="first"><div><div class="over">Ride history</div>'+
        '<h2>Start your history</h2><p>'+(rides.length?'Saved courses and undated entries stay in My rides. Add a dated ride with elapsed time to start a trend.':
          'Import your first cycling file or log a dated ride with elapsed time. Add another lap on the same course to compare efforts.')+'</p>'+add+'<p><a class="secondary" href="/plan">Plan a Fullerton lap</a></p></div></section></div>';
      return;
    }
    through=trend.end;weekIndex=weeks-1;
    const latest=through===trend.latest,rows=trend.now;
    if(!rows.some(r=>r.id===focus))focus=rows[0]?.id;
    const head='<div class="sectionTitle"><h1>Insights</h1>'+controls()+'</div>'+
      '<div class="ih-period" role="status"><strong>'+range(through,trend.days,true)+'</strong><span>'+count(rows.length)+'</span>'+
      (latest?'<span>Through latest ride</span>':'<button type="button" data-latest>Jump to latest</button>')+'</div>';
    if(!rows.length){
      root.innerHTML='<div class="insights">'+head+'<section class="blank"><h2>No rides in this period</h2>'+
        '<p>Move to an earlier period or return to your latest ride.</p><button class="primary" data-latest>Show latest rides</button></section></div>';
      return;
    }
    const opts=rows.map((r,i)=>'<option value="'+i+'"'+(r.id===focus?' selected':'')+'>'+esc(r.title)+' · '+rideDate.format(new Date(r.start))+'</option>').join('');
    root.innerHTML='<div class="insights">'+head+
      '<section class="card ih-main" aria-label="Weekly trends"><div class="ih-metrics" role="group" aria-label="Chart measure"></div>'+
      '<div class="ih-overview">Compared with '+range(through-trend.days,trend.days,true)+' · '+count(trend.previous.count)+'</div>'+
      '<div class="ih-plot"></div></section>'+
      '<div class="ih-bottom"><section class="card ih-repeat"><h2>Repeat efforts</h2><label>Selected ride<select data-reference>'+opts+'</select></label><div class="ih-match"></div></section>'+
      '<section class="card ih-setup"><h2>Setup & conditions</h2><div class="ih-fields"></div><div class="ih-groups"></div><div class="ih-next"></div></section></div>'+
      methodology(trend)+'</div>';
    drawChart();drawRepeat();drawGroups();
  }
  function follow(selector){find(selector)?.focus({preventScroll:true})}
  function activate(event){
    const b=event.target.closest('button');
    if(disposed||!b||!root.contains(b))return;
    const d=b.dataset;
    if('weeks' in d){weeks=+d.weeks;render();follow('[data-weeks="'+weeks+'"]')}
    else if('shift' in d||'latest' in d){
      through='latest' in d?trend.latest:Math.min(trend.latest,through+trend.days*Number(d.shift));
      render();follow('[data-weeks="'+weeks+'"]');
    }else if('week' in d)inspect(+d.week);
    else if('metric' in d){metric=d.metric;drawChart();follow('[data-metric="'+metric+'"]')}
    else if('field' in d){setupKey=d.field;drawGroups();follow('[data-field="'+setupKey+'"]')}
    else if('peers' in d){peers=d.peers;drawRepeat();follow('[data-peers="'+peers+'"]')}
  }
  function choose(event){
    if(event.target.matches('[data-reference]')){
      focus=trend.now[+event.target.value]?.id;
      peers='similar';drawRepeat();
    }
  }
  function preview(event){
    const bar=event.target.closest('[data-week]');
    if(bar)inspect(+bar.dataset.week);
  }
  function navigate(event){
    if(!event.target.matches('[data-week]')||!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();
    const i=+event.target.dataset.week+(event.key==='ArrowRight'?1:-1);
    follow('[data-week="'+i+'"]');
  }
  const handlers={click:activate,change:choose,focusin:preview,pointerover:preview,keydown:navigate};
  for(const [type,fn] of Object.entries(handlers))root.addEventListener(type,fn);
  render();
  return ()=>{disposed=true;for(const [type,fn] of Object.entries(handlers))root.removeEventListener(type,fn)};
}
