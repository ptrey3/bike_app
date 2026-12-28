// This module receives verified, deduplicated Fullerton laps from the goal scan.
// All observations are ride snapshots. Never backfill from today's garage.
const MIN=3,LB=2.20462262185;
const names={setup:'Bike + tires',bike:'Bike',tires:'Tires',pressure:'Front / rear pressure',kit:'Bike + tires + pressure',
  time:'Start window',bikeMass:'Bike weight',riderMass:'Rider weight',totalMass:'Total weight',
  surface:'Surface',weather:'Weather',temperature:'Temperature',traffic:'Traffic',windDir:'Wind direction',
  effort:'Perceived effort',power:'Recorded power',stops:'Stopped time'};
const windows=['Midnight–3 AM','3–6 AM','6–9 AM','9 AM–noon','Noon–3 PM','3–6 PM','6–9 PM','9 PM–midnight'];
const zone='America/Los_Angeles';
const hour=new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'2-digit',hourCycle:'h23'});
const day=new Intl.DateTimeFormat('en-US',{timeZone:zone,month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'});
const numeric=Number.isFinite;
const valid=(n,a,b)=>numeric(n)&&n>=a&&n<=b;
const clean=s=>typeof s==='string'?s.normalize('NFC').trim().replace(/\s+/g,' '):'';
const id=s=>s.toLowerCase();
const text=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const count=n=>n+' lap'+(n===1?'':'s');
export function pacificHour(s){
  if(typeof s!=='string'||!/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d\d:?\d\d)$/i.test(s))return null;
  const ms=Date.parse(s),date=s.slice(0,10);
  if(!numeric(ms)||new Date(date+'T00:00:00Z').toISOString().slice(0,10)!==date)return null;
  return Number(hour.format(ms))
}
function observation(ride){
  const h=pacificHour(ride.start),s=ride.setup||{},fields={};
  function set(key,label,value=id(label)){if(label)fields[key]={label,value}}
  function band(key,value,size,units){
    const base=Math.floor(value/size)*size;
    set(key,base+'–'+(base+size)+' '+units,String(base))
  }
  for(const k of ['bike','tires','surface','traffic','weather','windDir']){
    const label=clean(s[k]);
    if(label&&!/^(?:unknown|none recorded|n\/?a|not recorded|[-—])$/i.test(label))set(k,label)
  }
  function join(key,parts){
    if(parts.every(p=>fields[p]))set(key,parts.map(p=>fields[p].label).join(' · '),JSON.stringify(parts.map(p=>fields[p].value)))
  }
  if(h!==null)set('time',windows[Math.floor(h/3)],String(Math.floor(h/3)));
  if(valid(s.frontPsi,.01,400)&&valid(s.rearPsi,.01,400))set('pressure',s.frontPsi+' / '+s.rearPsi+' psi');
  join('setup',['bike','tires']);join('kit',['setup','pressure']);
  const bike=valid(s.bikeKg,.01,250),rider=valid(s.weightKg,1,600);
  if(bike)band('bikeMass',s.bikeKg*LB,2,'lb');
  if(rider)band('riderMass',s.weightKg*LB,5,'lb');
  if(bike&&rider&&valid(s.kitKg,0,200))band('totalMass',(s.bikeKg+s.weightKg+s.kitKg)*LB,5,'lb');
  const temp=s.temp??ride.temp;
  if(valid(temp,-95,90))band('temperature',temp*1.8+32,10,'°F');
  if(valid(s.effort,1,10))set('effort',s.effort+'/10');
  if(valid(ride.power,.01,5000))band('power',ride.power,25,'W');
  const stopped=valid(ride.moving,0,ride.elapsed)?ride.elapsed-ride.moving:null;
  if(stopped!=null)set('stops',stopped<60?'Under 1 min':stopped<300?'1–5 min':'5 min or more');
  return {ride,fields,elapsed:ride.elapsed,stopped,local:h===null?null:day.format(Date.parse(ride.start))}
}
function quantile(sorted,q){
  const pos=q*(sorted.length-1),i=Math.floor(pos);
  return sorted[i]+(sorted[Math.ceil(pos)]-sorted[i])*(pos-i)
}
const median=values=>values.length?quantile(values.sort((a,b)=>a-b),.5):null;
function groupStats(rows,seconds){
  const sorted=rows.map(r=>r.elapsed).sort((a,b)=>a-b),mid=quantile(sorted,.5);
  return {rows,n:rows.length,median:mid,q1:quantile(sorted,.25),q3:quantile(sorted,.75),
    goalGap:seconds==null?null:mid-seconds,hits:seconds==null?null:sorted.filter(n=>n<=seconds).length}
}
function compare(rows,key,seconds){
  const data=new Map();
  let known=0;
  for(const row of rows){
    const f=row.fields[key];if(!f)continue;
    if(!data.has(f.value))data.set(f.value,{...f,rows:[]});
    data.get(f.value).rows.push(row);known++
  }
  const all=Array.from(data.values(),g=>({...g,...groupStats(g.rows,seconds)}));
  const groups=all.filter(g=>g.n>=MIN).sort((a,b)=>a.median-b.median||b.n-a.n||a.label.localeCompare(b.label));
  const sparse=all.filter(g=>g.n<MIN).sort((a,b)=>b.n-a.n||a.label.localeCompare(b.label));
  const leaders=groups.length<2?[]:groups.filter(g=>g.median===groups[0].median);
  return {key,groups,sparse,leaders,known,missing:rows.length-known,rows}
}
export function analyzePatterns(laps=[],seconds=null,filters={}){
  const goal=Number.isInteger(seconds)&&valid(seconds,600,86400)?seconds:null;
  const all=laps.filter(r=>numeric(r?.elapsed)&&r.elapsed>0).map(observation);
  const rows=all.filter(row=>Object.entries(filters).every(([key,value])=>value==null||row.fields[key]?.value===value));
  const models=Object.fromEntries(Object.keys(names).map(k=>[k,compare(rows,k,goal)]));
  const fastest=rows.reduce((best,r)=>!best||r.elapsed<best.elapsed?r:best,null);
  const gear=['kit','setup','bike','tires','pressure'].map(k=>models[k]);
  const equipment=gear.find(m=>m.leaders.length)||gear.find(m=>m.groups.length)||gear.find(m=>m.known)||gear[1];
  return {all,rows,goal,models,equipment,fastest}
}
// Pick by recorded controls and support, never by the size or direction of a
// time difference. This produces a descriptive subset, not a causal effect.
export function comparable(model,goal=null){
  if(!model.leaders.length)return null;
  const key=model.key;
  const equipment={bike:'tires',tires:'bike',pressure:'setup',setup:null,kit:null};
  const lock=Object.hasOwn(equipment,key)?equipment[key]:'setup';
  const controls=[lock,key==='time'?null:'time'].filter(Boolean);
  const exertion=key==='effort'||key==='power';
  const context=controls.length===2?[controls,[controls[0]],[controls[1]],[]]:[controls,[]];
  for(const extra of context){
    // Prefer an exact effort rating. Power bands are a fallback only for
    // rides without an effort rating. Keep measured power distinct from kit watts.
    for(const effort of exertion?[null]:['effort','power']){
      const fixed=[effort,...extra].filter(Boolean);
      if(!fixed.length)continue;
      const cells=new Map();
      for(const row of model.rows){
        if(!row.fields[key]||fixed.some(k=>!row.fields[k])||(effort==='power'&&row.fields.effort))continue;
        const token=JSON.stringify(fixed.map(k=>row.fields[k].value));
        if(!cells.has(token))cells.set(token,[]);
        cells.get(token).push(row)
      }
      let best=null;
      for(const cell of cells.values()){
        if(cell.length<2*MIN)continue;
        // Equal effort ratings can accompany very different power readings.
        // If recorded power disagrees, compare within each power band only.
        const powerBands=new Set(cell.map(r=>r.fields.power?.value).filter(Boolean));
        const subsets=new Map();
        if(effort==='effort'&&powerBands.size>1){
          for(const row of cell){
            const band=row.fields.power?.value??null;
            if(!subsets.has(band))subsets.set(band,[]);
            subsets.get(band).push(row)
          }
        }else subsets.set(null,cell);
        for(const [band,rows] of subsets){
          if(rows.length<2*MIN)continue;
          const sub=compare(rows,key,goal);
          if(!sub.leaders.length)continue;
          const sizes=sub.groups.map(g=>g.n).sort((a,b)=>b-a);
          const support=sizes[1],n=sizes.reduce((a,b)=>a+b,0);
          if(!best||support>best.support||(support===best.support&&n>best.n)){
            const held=band?[...fixed,'power']:fixed;
            best={model:sub,support,n,fixed:held,labels:held.map(k=>names[k]+' · '+rows[0].fields[k].label)}
          }
        }
      }
      if(best)return best
    }
  }
  return null
}

function clock(seconds){
  const n=Math.round(seconds),h=Math.floor(n/3600),two=x=>String(x).padStart(2,'0');
  return (h?h+':':'')+two(Math.floor(n/60)%60)+':'+two(n%60)
}
// Never round a near miss onto the goal or carry 49:59.5 into 50:00.
function lapClock(seconds){
  const whole=Math.floor(seconds),ms=Math.min(999,Math.max(1,Math.round((seconds-whole)*1000)));
  return clock(whole)+(whole===seconds?'':'.'+String(ms).padStart(3,'0').replace(/0+$/,''))
}
function gap(value){
  return value===0?'At goal':(Math.abs(value)<1?'&lt;1s':clock(Math.abs(value)))+(value<0?' under goal':' over goal')
}
function goalNote(g){
  return g.goalGap==null?'':gap(g.goalGap)+' · '+g.hits+'/'+g.n+' met goal'
}
function link(r){
  return '/library?'+text(new URLSearchParams({id:r.ride.id}).toString())
}
const title=r=>text(clean(r.ride.title)||'View lap');
const field=(r,key)=>r.fields[key]?.label;
const join=parts=>parts.filter(Boolean).join(' · ');
function detailsFor(r){
  return text(join([r.local?r.local+' PT':null,field(r,'bike'),field(r,'tires'),field(r,'pressure'),field(r,'effort')?'Effort '+field(r,'effort'):null,
    field(r,'traffic')?field(r,'traffic')+' traffic':null,field(r,'weather'),r.stopped==null?null:clock(r.stopped)+' stopped']))
}
function context(g,key,brief=false){
  const facts=[];
  const common=(name,suffix='')=>{
    if(name===key)return;
    const freq=new Map();
    let high=null;
    for(const r of g.rows){
      const f=r.fields[name];if(!f)continue;
      const n=(freq.get(f.value)||0)+1;freq.set(f.value,n);
      if(!high||n>high.n)high={n,label:f.label}
    }
    if(high&&high.n>g.n/2)facts.push(high.label+suffix+' ('+high.n+'/'+g.n+')')
  };
  function typical(label,values,format){
    const v=values.filter(numeric);
    if(v.length)facts.push(label+format(median(v))+(v.length<g.n?' ('+v.length+'/'+g.n+')':''))
  }
  if(!brief){
    if(['time','traffic','weather','pressure','surface'].includes(key))common('setup');
    if(key!=='time')common('time');
    common('surface')
  }
  common('weather');common('traffic',' traffic');
  typical('Effort ',g.rows.map(r=>r.ride.setup?.effort),n=>Number(n.toFixed(1))+'/10');
  if(!brief)typical('Power ',g.rows.map(r=>r.ride.power),n=>Math.round(n)+' W');
  typical('Stopped ',g.rows.map(r=>r.stopped),clock);
  return text(join(brief?facts.slice(0,2):facts))
}
const spread=g=>'Middle 50% '+clock(g.q1)+'–'+clock(g.q3);
function single(fastest,goal){
  const r=fastest;
  return '<a class="lp-card lp-lap" href="'+link(r)+'"><span>Fastest single lap</span><b>'+lapClock(r.elapsed)+'</b><strong>'+title(r)+'</strong>'+
    '<small>'+detailsFor(r)+'</small>'+(goal?'<em>'+gap(r.elapsed-goal)+'</em>':'')+'</a>'
}
function summary(model){
  const {key,leaders,groups,sparse,known}=model;
  const first=leaders[0];
  let body;
  if(first){
    const ties=leaders.length>1;
    const evidence=ties?leaders.map(g=>text(g.label)+' ('+g.n+')').join(' · '):text(first.label);
    body='<b>'+lapClock(first.median)+'</b><strong>'+evidence+'</strong>'+
      (ties?'<small>Tied medians · '+leaders.length+' groups</small>':
        '<small>'+count(first.n)+' · '+spread(first)+'</small><small>'+context(first,key,true)+'</small>')+
      (first.goalGap==null?'':'<em>'+(ties?gap(first.goalGap):goalNote(first))+'</em>')
  }else{
    const lone=groups[0]||sparse[0];
    body=lone?'<strong>'+text(lone.label)+'</strong><small>'+count(lone.n)+' here. '+(groups.length?'A second group needs three laps.':'Each group needs three laps.')+'</small>':
      '<strong>No '+(key==='time'?'start times':'equipment')+' logged</strong><small>'+(key==='time'?'Use GPS rides with a start time.':'Add your bike and tires to past rides.')+'</small>'
  }
  return '<button type="button" class="lp-card" data-inspect="'+key+'"><span>'+(first?'Lowest median · ':'')+names[key]+(key==='time'?' PT':'')+'</span>'+body+
    '<span class="lp-action">'+(known?'See '+count(known):'How to compare')+'</span></button>'
}
function experiment(report,key){
  const model=report.models[key],m=report.models;
  if(!m.bike.known||!m.tires.known)return 'Add the bike and tires to your last few rides. Record effort, traffic and weather so you can compare similar laps.';
  if(!m.effort.known&&!m.power.known)return 'Record effort out of ten on your next three laps with the same setup. Keep the start window similar and log stops.';
  if(key==='time')return 'Alternate between two start windows on the same bike and tires. Collect three laps in each at similar effort. Note traffic and stops.';
  if(['pressure','kit','tires'].includes(key))return 'Compare two familiar setups on the same bike, alternating between them for three laps each. Keep the start window and effort similar. Log both tire pressures.';
  if(key==='bike')return 'Alternate between two bikes for three laps each. Keep your tires, start window and effort similar, then compare elapsed time and stops.';
  if(!model.leaders.length)return 'Repeat the same loop three times with each of two setups. Alternate the order and aim for similar effort, start times and trail conditions.';
  return 'Try the same setup and start window on three more laps. Record effort, trail conditions and stops to see whether this pattern repeats.'
}
function lapLinks(g,goal){
  return '<div class="lp-links">'+g.rows.map(r=>'<a href="'+link(r)+'"><span><strong>'+title(r)+'</strong><small>'+detailsFor(r)+'</small></span>'+
    '<span>'+lapClock(r.elapsed)+(goal?'<small>'+gap(r.elapsed-goal)+'</small>':'')+'</span></a>').join('')+'</div>'
}
function groupsTable(model,goal){
  const {groups,key,sparse,missing}=model;
  const min=groups.reduce((a,g)=>Math.min(a,g.q1),Infinity),max=groups.reduce((a,g)=>Math.max(a,g.q3),-Infinity);
  const width=Math.max(60,max-min),zero=Math.max(0,(min+max-width)/2);
  const pct=n=>((n-zero)/width*100).toFixed(3)+'%';
  let html='';
  if(groups.length>1){
    html+='<div class="lp-scale"><span>'+clock(Math.max(0,zero))+'</span><small>Middle 50% · dot marks median</small><span>'+clock(zero+width)+'</span></div>'
  }
  for(const g of groups){
    const notes=context(g,key);
    html+='<details class="lp-group"><summary><span>'+text(g.label)+'<small>'+count(g.n)+' · '+spread(g)+'</small></span>'+
      '<span class="lp-mid">'+lapClock(g.median)+'<small>'+goalNote(g)+'</small></span>'+
      (groups.length>1?'<span class="lp-track" aria-hidden="true"><i style="left:'+pct(g.q1)+';right:'+(100-parseFloat(pct(g.q3)))+'%"></i><b style="left:'+pct(g.median)+'"></b></span>':'')+
      (notes?'<small class="lp-context">'+notes+'</small>':'')+'</summary>'+lapLinks(g,goal)+'</details>'
  }
  if(sparse.length){
    html+='<details class="lp-other"><summary>'+count(sparse.reduce((a,g)=>a+g.n,0))+' in groups below three</summary>'+
      sparse.map(g=>'<div class="lp-sparse"><strong>'+text(g.label)+' · '+count(g.n)+'</strong>'+lapLinks(g,goal)+'</div>').join('')+'</details>'
  }
  if(missing)html+='<details class="lp-other"><summary>'+count(missing)+' missing this field</summary>'+lapLinks({rows:model.rows.filter(r=>!r.fields[key])},goal)+'</details>';
  return html
}
function finding(model){
  if(!model.leaders.length)return 'A comparison needs two groups of at least three laps each.';
  const [a,b]=model.groups;
  if(model.leaders.length>1)return 'The lowest medians are exactly equal.';
  const overlap=a.q3>=b.q1?' Their middle ranges overlap.':'';
  const difference=b.median-a.median;
  return text(a.label)+' has a '+(difference<1?'&lt;1s':clock(difference))+' lower median than '+text(b.label)+'.'+overlap
}
function explorer(report,key,useMatched){
  const full=report.models[key],match=comparable(full,report.goal);
  const model=useMatched&&match?match.model:full;
  const keyOptions=Object.entries(names).map(([k,label])=>'<option value="'+k+'"'+(k===key?' selected':'')+'>'+label+' · '+report.models[k].known+'</option>').join('');
  const method=match?'<label class="lp-lock"><input type="checkbox" data-match '+(model!==full?'checked':'')+'><span>Compare similar laps<small>'+text(match.labels.join(' · '))+'</small></span></label>':
    full.leaders.length?'<small>No subset with shared '+(['power','effort'].includes(key)?'equipment or start window':'effort or power')+' has three laps in each of two groups.</small>':'';
  return '<div class="lp-tools"><label>Compare by<select data-variable>'+keyOptions+'</select></label>'+method+'</div>'+
    '<div class="lp-finding">'+finding(model)+'</div>'+
    (caveat(model)?'<div class="lp-caution">'+caveat(model)+'</div>':'')+
    (match&&model===full?'<div class="lp-caution">'+count(match.n)+' share '+text(match.labels.join(' · '))+'. '+finding(match.model)+'</div>':'')+
    (model!==full?'<div class="lp-caution">'+count(match.n)+' in repeated groups share the selected conditions. Other factors can differ.</div>':'')+
    groupsTable(model,report.goal)+
    '<div class="lp-test"><strong>Try next</strong><span>'+experiment(report,key)+'</span></div>'
}

function caveat(model){
  if(model.groups.length<2)return '';
  const [a,b]=model.groups;
  function common(g,k){
    const values=new Map();
    for(const row of g.rows){
      const f=row.fields[k];if(!f)continue;
      const n=(values.get(f.value)||0)+1;values.set(f.value,n);
      if(n>g.n/2)return f.value
    }
  }
  const changed=[];
  for(const [key,label] of [['effort','effort'],['power','power'],['time','start window'],['traffic','traffic'],['surface','surface'],['weather','weather'],['stops','stopped time'],['bike','bike'],['tires','tires'],['pressure','pressure']]){
    if(key===model.key||(['setup','kit'].includes(model.key)&&['bike','tires'].includes(key))||
       model.key==='kit'&&key==='pressure')continue;
    const x=common(a,key),y=common(b,key);
    if(x&&y&&x!==y)changed.push(label)
  }
  return changed.length?'The two lowest groups also differ in typical '+changed.join(', ')+'.':''
}
function matchedNote(model,goal){
  const subset=comparable(model,goal);
  if(!subset||subset.n===model.known||subset.model.leaders.length!==1)return '';
  const leader=subset.model.leaders[0],changed=!model.leaders.some(g=>g.value===leader.value);
  const shared=subset.labels.map(text).join(' · ');
  return '<p class="lp-match-note"><strong>'+(changed?'The order changes':'Similar laps')+'</strong> · '+shared+
    '<small>Across '+count(subset.n)+', '+text(leader.label)+' has the lowest '+names[model.key].toLowerCase()+
    ' median at '+lapClock(leader.median)+' ('+count(leader.n)+').</small></p>'
}
function overview(report){
  const {rows,goal,fastest,equipment,models}=report;
  if(!rows.length)return '<p>No laps match these filters. Clear one to widen the comparison.</p>';
  const available=Object.values(models).filter(m=>m.leaders.length&&m!==equipment&&m!==models.time);
  const extra=available.slice(0,4).map(m=>'<button type="button" data-inspect="'+m.key+'"><span>'+names[m.key]+'</span><strong>'+
    (m.leaders.length===1?text(m.leaders[0].label):'Tied')+'</strong><small>'+lapClock(m.leaders[0].median)+(m.leaders.length===1?' · '+count(m.leaders[0].n):'')+'</small></button>').join('');
  const caveats=[equipment,models.time].filter(m=>caveat(m));
  const alert=caveats.length?caveat(caveats[0]).replace('The two lowest groups','The two lowest groups for '+names[caveats[0].key].toLowerCase())+' ':'';
  const closer=matchedNote(equipment,goal)||matchedNote(models.time,goal);
  return '<div class="lp-grid">'+single(fastest,goal)+summary(equipment)+summary(models.time)+'</div>'+
    (extra?'<div class="lp-sub">Other lowest medians</div><div class="lp-strip">'+extra+'</div>':'')+
    closer+
    '<p class="lp-note">'+alert+'Elapsed times include stops. These are separate comparisons. Fitness, effort, traffic and trail conditions can change the results.</p>'+
    '<details class="lp-explore"><summary>Compare equipment, starts and conditions</summary><div data-explorer></div></details>'
}
const how='<details class="lp-method"><summary>How to read the patterns</summary>'+
  '<p>Only complete laps checked above are included. Each comparison uses laps with that field recorded. A lowest median needs at least three laps in each of two groups. A single fastest ride can come from any group. Groups share the lead only when their unrounded medians are equal.</p>'+
  '<p>The middle 50% runs from the 25th to 75th percentiles, interpolated between laps. Goal gaps compare median elapsed time with your saved goal. The fraction counts individual laps at or under that goal, including older rides.</p>'+
  '<p>Start windows use full timestamps converted to Fullerton time, including daylight saving. Windows last three hours. The end belongs to the next window. Pressure pairs are front then rear. Total weight requires rider, bike and gear. Temperature uses the saved setup first, then recorded temperature. Each band excludes its upper endpoint.</p>'+
  '<p>Similar laps share the displayed fields. We look for the same effort rating with shared gear or start windows. If recorded power varies across 25 W bands we separate those bands. Laps without effort scores can also match on power. When comparing effort or power we hold equipment or start window in common. Among equally detailed matches we favor the largest second group, then the most laps.</p>'+
  '<p>Conditions on a row appear when reported on more than half the laps. Numeric context shows medians of available readings. Stopped time comes from elapsed minus moving time and may be estimated. Missing factors and small samples limit what you can conclude.</p></details>';

export function mountPatterns(node,{laps=[],seconds=null}={}){
  let report=analyzePatterns(laps,seconds);
  if(!report.all.length){node.replaceChildren();return}
  const options=new Map(),filters={};
  let key,matched=false;
  const choice=(k,label)=>{
    const values=new Map();
    for(const row of report.all){const f=row.fields[k];if(f)values.set(f.value,f.label)}
    if(!values.size)return '';
    const entries=Array.from(values).sort(([a],[b])=>['time','effort'].includes(k)?parseFloat(a)-parseFloat(b):a.localeCompare(b));
    options.set(k,entries);
    return '<label>'+label+'<select data-filter="'+k+'"><option value="">All</option>'+entries.map(([,v],i)=>'<option value="'+i+'">'+text(v)+'</option>').join('')+'</select></label>'
  };
  const controls=choice('bike','Bike')+choice('tires','Tires')+choice('time','Start · PT')+choice('effort','Effort')+choice('surface','Surface');
  node.innerHTML='<section class="lapPatterns" aria-label="Fullerton lap patterns"><div class="lp-top"><h2>Lap patterns</h2><span role="status" data-count></span></div>'+
    (controls?'<details class="lp-filters"><summary>Filter laps</summary><div>'+controls+'<button type="button" data-clear>Clear filters</button></div></details>':'')+
    '<div data-report></div>'+how+'</section>';
  const root=node.firstElementChild,find=selector=>root.querySelector(selector);
  function refresh(){
    const area=find('[data-explorer]');
    if(area)area.innerHTML=explorer(report,key,matched)
  }
  function render(){
    const defaultModel=report.equipment.leaders.length?report.equipment:
      Object.values(report.models).find(m=>m.leaders.length)||[report.equipment,report.models.time].find(m=>m.known)||report.models.setup;
    key=defaultModel.key;matched=false;
    find('[data-count]').textContent=count(report.rows.length)+(Object.keys(filters).length?' of '+report.all.length+' · Filtered':' checked · Elapsed time');
    const wasOpen=find('.lp-explore')?.open;
    find('[data-report]').innerHTML=overview(report);
    const panel=find('.lp-explore');
    if(panel){
      panel.ontoggle=()=>{if(panel.open&&!panel.querySelector('[data-variable]'))refresh()};
      if(wasOpen){panel.open=true;refresh()}
    }
  }
  function change(e){
    const t=e.target;
    if(t.hasAttribute('data-filter')){
      const k=t.dataset.filter;
      if(t.value==='')delete filters[k];else filters[k]=options.get(k)[Number(t.value)][0];
      report=analyzePatterns(laps,seconds,filters);render()
    }else if(t.hasAttribute('data-variable')){
      key=t.value;matched=false;refresh();find('[data-variable]').focus({preventScroll:true})
    }else if(t.hasAttribute('data-match')){
      matched=t.checked;refresh();find('[data-match]').focus({preventScroll:true})
    }
  }
  function click(e){
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-clear')){
      for(const select of root.querySelectorAll('[data-filter]'))select.value='';
      for(const k of Object.keys(filters))delete filters[k];
      report=analyzePatterns(laps,seconds);render()
    }else if(b.hasAttribute('data-inspect')){
      key=b.dataset.inspect;matched=false;
      const panel=find('.lp-explore');panel.open=true;refresh();
      find('[data-variable]').focus({preventScroll:true});
      panel.scrollIntoView({block:'start'})
    }
  }
  render();root.addEventListener('click',click);root.addEventListener('change',change);
  return ()=>{root.removeEventListener('click',click);root.removeEventListener('change',change)}
}
