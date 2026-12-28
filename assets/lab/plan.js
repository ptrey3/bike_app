import {mountTrip} from './trip.js';
import {metres,trackSegments} from './track-gaps.js';
// Experimental steady-state cycling scenarios. No targets, activity history or API inputs.
const LB=2.20462262185, MILE=1609.344, MPH=0.44704, FT=3.280839895;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const finite=Number.isFinite;
export const defaults=Object.freeze({
  watts:155,weightKg:170/LB,kitKg:0,bikeKg:32/LB,crr:.019,windMph:0,stops:4,maxMph:20,dragArea:.40
});
const surfaces=[['Pavement',.007],['Firm dirt',.014],['Mixed trail',.019],['Loose dirt',.030]];
const controls=[
  ['watts','Pedaling power','W',20,600,5,1],
  ['weightKg','Rider weight','lb',50,500,1,LB],
  ['bikeKg','Bike weight','lb',5,160,1,LB],
  ['crr','Rolling resistance','Crr',.002,.080,.001,1],
  ['windMph','Headwind','mph',-25,25,1,1],
  ['stops','Time stopped','min',0,120,1,1],
  ['maxMph','Modeled speed cap','mph',4,60,1,1],
  ['dragArea','Aerodynamic drag area','m²',.2,1,.01,1],
  ['kitKg','Gear & water','lb',0,150,1,LB]
];
const number=v=>typeof v==='string'&&v.trim()?Number(v):v;
const restricted=r=>[r?.source,r?.provider,r?.origin,r?.sourceType].some(v=>/^strava$|strava[ _-]?(api|sync|connector)|api[ _-]?strava/i.test(String(v??'').trim()));
export function normalizeSetup(input={}){
  const result={};
  for(const [key,,,lo,hi,,factor] of controls){
    const v=number(input?.[key]);
    result[key]=finite(v)?clamp(v,lo/factor,hi/factor):defaults[key];
  }
  return result;
}
// A distance-uniform grid keeps stationary points and repeated samples out
// of the grade weights. Interpolation and smoothing stay inside one segment.
function profilePart(points,distances,{first,last},spacing){
  const alt=[],ds=[];
  const length=distances[last]-distances[first];
  let missing=0;
  for(let i=first;i<=last;i++){
    const d=distances[i]-distances[first],e=number(points[i][2]);
    if(!finite(e)){missing++;continue}
    if(ds.at(-1)===d)continue;
    ds.push(d);alt.push(e);
  }
  const flat=alt.length<2,n=Math.max(1,Math.ceil(length/spacing)),step=length/n;
  let j=0;
  function height(x){
    if(flat)return 0;
    while(j+1<ds.length&&ds[j+1]<x)j++;
    if(j+1===ds.length)return alt[j];
    return alt[j]+(alt[j+1]-alt[j])*clamp((x-ds[j])/(ds[j+1]-ds[j]),0,1);
  }
  const e=Array.from({length:n+1},(_,i)=>height(i*step));
  const smooth=e.map((h,i)=>i===0||i===n?h:(e[i-1]+2*h+e[i+1])/4);
  const grades=[];
  let climb=0;
  for(let i=1;i<=n;i++){
    const rise=smooth[i]-smooth[i-1];
    grades.push(rise/step);climb+=Math.max(rise,0);
  }
  return {grades,step,climb,flat,missing:missing>0};
}
export function makeProfile(ride){
  if(restricted(ride))throw new Error('Choose a local GPS file or Fullerton Loop.');
  const points=ride?.points;
  if(!Array.isArray(points)||points.length<2)throw new Error('This route needs at least two GPS points.');
  const first=number(points[0]?.[4]);
  const useD=finite(first)&&points.every((p,i)=>finite(number(p?.[4]))&&(!i||p[4]>=Number(points[i-1][4])))&&Number(points.at(-1)[4])>first;
  const distances=new Float64Array(points.length);
  for(let i=0;i<points.length;i++){
    if(!Array.isArray(points[i]))throw new Error('This route has unreadable coordinates.');
    if(useD)distances[i]=Number(points[i][4])-first;
    else if(i)distances[i]=distances[i-1]+metres(points[i-1],points[i]);
    if(!finite(distances[i]))throw new Error('This route has unreadable coordinates.');
  }
  const d=distances.at(-1);
  if(!(d>0))throw new Error('This route has no measurable distance.');
  const sections=useD?trackSegments(points):[{first:0,last:points.length-1}];
  const moving=sections.filter(({first,last})=>distances[last]>distances[first]);
  // Reserve space for rounding each part up to a whole number of samples.
  const spacing=Math.max(30,d/Math.max(1,2201-moving.length));
  const grades=[],steps=[];
  let climb=0,flat=true,missing=false;
  for(const section of moving){
    const part=profilePart(points,distances,section,spacing);
    for(const grade of part.grades){grades.push(grade);steps.push(part.step)}
    climb+=part.climb;flat&&=part.flat;missing||=part.missing||part.flat;
  }
  const reported=number(ride.gain),step=d/grades.length;
  return {distance:d,grades,steps,step,flat,partial:!flat&&missing,gaps:sections.length-1,
    gain:flat?null:finite(reported)&&reported>=0?reported:climb,
    modeledGain:flat?null:climb,grid:step};
}
// Positive wind is headwind. A stronger-than-ground-speed tailwind assists.
// For positive power the demand curve crosses the target only once at v > 0.
function solve(grade,s){
  const normal=(s.bikeKg+s.weightKg+(s.kitKg??0))*9.81/Math.hypot(1,grade);
  const resistance=normal*(grade+s.crr),wind=MPH*s.windMph,p=s.watts*.97;
  let a=0,b=s.maxMph*MPH;
  for(let i=0;i<25;i++){
    const v=(a+b)/2,air=v+wind;
    if(v*(resistance+.5*1.20*s.dragArea*air*Math.abs(air))>p)b=v;
    else a=v;
  }
  return (a+b)/2;
}
export function speedForGrade(grade,setup){
  if(!finite(grade))throw new Error('Missing grade.');
  return solve(grade,normalizeSetup(setup));
}
function run(profile,s){
  let moving=0,capped=0;
  for(let i=0;i<profile.grades.length;i++){
    const v=solve(profile.grades[i],s),length=profile.steps?.[i]??profile.step;
    moving+=length/v;
    if(v>s.maxMph*MPH-.00001)capped+=length;
  }
  const elapsed=moving+s.stops*60;
  return {moving,elapsed,mph:profile.distance/(moving*MPH),elapsedMph:profile.distance/(elapsed*MPH),
    distance:profile.distance,gain:profile.gain,capped:capped/profile.distance};
}
export function simulate(profile,setup){return run(profile,normalizeSetup(setup))}
export function comparePlans(a,b){
  return {elapsed:b.elapsed-a.elapsed,moving:b.moving-a.moving,mph:b.mph-a.mph,
    distance:b.distance-a.distance,gain:finite(b.gain)&&finite(a.gain)?b.gain-a.gain:null};
}
export function uncertainty(profile,setup){
  const s=normalizeSetup(setup);
  const early=run(profile,{...s,watts:s.watts*1.1,crr:s.crr*.8});
  const late=run(profile,{...s,watts:s.watts*.9,crr:s.crr*1.2});
  return {low:early.elapsed,high:late.elapsed};
}
export function sensitivity(profile,setup){
  const s=normalizeSetup(setup),t=run(profile,s).elapsed;
  return [
    ['10 W more power',{watts:s.watts+10}],
    ['10% less rolling drag',{crr:s.crr*.90}],
    ['2 lb lighter bike',{bikeKg:s.bikeKg-2/LB}],
    ['3 mph more headwind',{windMph:s.windMph+3}]
  ].map(([label,patch])=>({label,seconds:run(profile,{...s,...patch}).elapsed-t}));
}
const dur=seconds=>{
  const t=Math.round(Math.abs(seconds)),h=Math.floor(t/3600),m=Math.floor(t/60)%60,s=t%60;
  return [h||null,h?String(m).padStart(2,'0'):m,String(s).padStart(2,'0')].filter(v=>v!==null).join(':');
};
const sign=n=>n<0?'−':n>0?'+':'';
const deltaTime=t=>Math.abs(t)<.5?'0:00':sign(t)+dur(t);
const fmt=(n,d=1)=>n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const delta=(n,d=1)=>sign(Math.round(n*10**d))+fmt(Math.abs(n),d);
const summary=t=>Math.abs(t)<.5?'Same elapsed time':dur(t)+(t<0?' faster':' slower');
const cleanPreset=p=>p&&!restricted(p)&&!restricted(p.setup)&&[p.setup?.bikeKg,p.setup?.weightKg,p.setup?.kitKg,p.setup?.windMph,p.setup?.stops,p.setup?.watts,p.setup?.crr].some(v=>finite(number(v)));
const baseSetup=i=>({...defaults,crr:i ? .014 : .019});
function inputMarkup([key,label,unit,min,max,step]){
  return `<div class="plan-control">
    <label for="pc-${key}">${label}</label>
    <span class="plan-edit"><input id="pc-${key}" type="number" inputmode="${key==='crr'||key==='dragArea'?'decimal':'numeric'}" min="${min}" max="${max}" step="any" data-number="${key}"><span>${unit}</span></span>
    <input type="range" aria-label="${label} in ${unit}" min="${min}" max="${max}" step="${step}" data-range="${key}">
  </div>`;
}
const method=`<details class="plan-method">
  <summary>How the estimates work</summary>
  <p>These scenarios illustrate how equipment and conditions can affect a ride. Individual times will vary. The two starting setups use 155 W, a 170 lb rider, no extra gear, a 32 lb bike, calm air, four minutes stopped and a 20 mph modeling cap. Only rolling resistance changes.</p>
  <p>For each segment we balance steady power against gravity, rolling resistance and air drag. We assume 97% drivetrain efficiency, 1.20 kg/m³ air density and an initial effective drag area of 0.40 m². The wind setting applies along the entire route. Positive values resist motion. Negative values assist it.</p>
  <p>We sample about every 30 m, less often on long routes, and smooth nearby elevations within each GPS section. Climb uses the route’s supplied gain when available. Modeled grades may yield a different total. We add stop time after calculating moving speed. The speed cap is a placeholder for coasting and braking.</p>
  <p>Surface buttons set an illustrative coefficient of rolling resistance (Crr). A lower number means less drag. Tire names and pressures do not determine Crr here. Turns, traction, fatigue, acceleration and weather changes are omitted.</p>
  <p>The time ranges combine 10% higher power with 20% less rolling resistance at one end and 10% lower power with 20% more rolling resistance at the other. They illustrate sensitivity to assumptions, without assigning probabilities.</p>
  <p>Model references include <a href="https://pubmed.ncbi.nlm.nih.gov/28121252/" target="_blank" rel="noopener noreferrer">Martin et al. on road cycling power</a> and <a href="https://www.nasa.gov/aeronautics/aeronautics-stem/bga/drag-equation/" target="_blank" rel="noopener noreferrer">NASA’s drag equation</a>. The trail assumptions are illustrative.</p>
</details>`;
export function mountPlan(root,{rides=[],presets=[],loadRide,fullerton,goal,selectedRideId,selectedPresetId}={}){
  const routes=[fullerton,...rides.filter(r=>r&&!restricted(r)&&r.id!==fullerton?.id)];
  const valid=presets.filter(cleanPreset);
  let main;
  try{main=makeProfile(fullerton)}catch(e){
    root.replaceChildren();const note=document.createElement('p');note.textContent=e.message;root.appendChild(note);return ()=>{}
  }
  let initial={index:0,profile:main};
  const make=i=>({...initial,setup:baseSetup(i),preset:i?-3:-2});
  let a=[make(0),make(1)],active=1,closed=false,lastRequest=0,pending=false;
  const host=document.createElement('section');
  host.className='plan';host.setAttribute('aria-label','Equipment comparison');
  const $=sel=>host.querySelector(sel),all=sel=>[...host.querySelectorAll(sel)];
  host.innerHTML=`<div class="plan-grid">
    <div class="plan-mini" aria-hidden="true"><span data-mini></span><b data-mini-gap></b></div>
    <div class="plan-panel plan-form">
      <div class="plan-tabs" role="group" aria-label="Choose setup to edit">
        <button type="button" data-tab="0"><b>A</b> Baseline</button>
        <button type="button" data-tab="1"><b>B</b> Alternative</button>
      </div>
      <div class="plan-pair"><label class="plan-field">Route<select data-route></select></label>
        <label class="plan-field">Equipment<select data-preset></select></label></div>
      <p class="plan-note" role="status" data-message hidden></p>
      <div class="plan-controls">${[controls[0],controls[1],controls[2],controls[8]].map(inputMarkup).join('')}</div>
      <div class="plan-surface">
        ${inputMarkup(controls[3])}
        <div class="plan-choices" role="group" aria-label="Surface assumptions">${surfaces.map(([name,k])=>`<button type="button" data-surface="${k}" title="Crr ${k.toFixed(3)}">${name}</button>`).join('')}</div>
      </div>
      <div class="plan-controls">${controls.slice(4,6).map(inputMarkup).join('')}</div>
      <p class="plan-hint">Negative wind gives a tailwind. Stop time is the total for this ride.</p>
      <details class="plan-advanced"><summary>Model settings</summary>${inputMarkup(controls[6])}
        <p class="plan-hint">The model assumes braking at this speed on fast sections.</p>
        ${inputMarkup(controls[7])}<p class="plan-hint">A lower effective drag area, or CdA, reduces air resistance.</p></details>
      <div class="plan-actions"><button type="button" data-copy>Copy A to B</button><button type="button" data-reset>Reset both</button></div>
    </div>
    <div class="plan-output">
      <div class="plan-panel">
        <div class="plan-overline">Estimated elapsed time · B compared with A</div>
        <h2 data-head aria-live="polite" aria-atomic="true"></h2>
        <p class="plan-sub" data-why></p><div class="plan-target" data-goal></div>
        <div class="plan-records">${['A','B'].map((n,i)=>`<div class="plan-case plan-case-${i}">
          <div class="plan-mainline"><b>${n}</b><div class="plan-title" data-title="${i}"></div><strong data-time="${i}"></strong></div>
          <div class="plan-case-note" data-detail="${i}"></div>
          <div class="plan-track" aria-hidden="true"><i data-fill="${i}"></i><span data-band="${i}"></span><em data-pin="${i}"></em></div>
          <div class="plan-bandtext" data-interval="${i}"></div></div>`).join('')}
        </div>
        <p class="plan-hint">Shaded ranges vary power by ±10% and rolling resistance by ±20%.</p>
        <div data-stats></div>
        <p class="plan-note" data-quality hidden></p>
        <button type="button" data-match hidden>Match B to A’s effort, wind and stops</button>
      </div>
      <div data-trip id="departure"></div><div class="plan-panel plan-impact">
        <h3>What changes B?</h3>
        <p class="plan-sub">Time change with one adjustment at a time.</p>
        <div data-effects></div>
      </div>
      ${method}
    </div></div>`;
  root.replaceChildren(host);
  const updateTrip=mountTrip($('[data-trip]'));
  const route=$('[data-route]'),preset=$('[data-preset]');
  const title=i=>String(routes[i]?.title|| (i===0?'Fullerton Loop':'Imported GPS route'));
  for(let i=0;i<routes.length;i++)route.add(new Option(title(i),String(i)));
  const options=[['Custom',-1],['Mixed trail sample',-2],['Firm dirt sample',-3],...valid.map((p,i)=>[String(p.name||p.setup?.bike||'Saved setup'),i])];
  for(const [name,i] of options)preset.add(new Option(name,String(i)));
  function selectSurface(){
    for(const el of all('[data-surface]'))el.setAttribute('aria-pressed',String(Math.abs(a[active].setup.crr-Number(el.dataset.surface))<1e-6));
  }
  function track(item,origin){
    const [k,,,lo,hi,,factor]=item,v=a[active].setup[k]*factor;
    const field=$('[data-number="'+k+'"]'),range=$('[data-range="'+k+'"]');
    if(field!==origin)field.value=k==='crr'?v.toFixed(3):k==='dragArea'?v.toFixed(2):String(Math.round(v*10)/10);
    range.value=v;range.style.setProperty('--pc-value',String(100*(v-lo)/(hi-lo))+'%');
    field.setAttribute('aria-label',item[1]+' in '+item[2]);
  }
  function message(text=''){
    $('[data-message]').hidden=!text;$('[data-message]').textContent=text;
  }
  function sync(){
    const s=a[active];host.dataset.active=active;
    for(const tab of all('[data-tab]'))tab.setAttribute('aria-pressed',String(active===Number(tab.dataset.tab)));
    route.value=s.index;preset.value=s.preset;
    for(const item of controls)track(item);
    selectSurface();
    $('[data-copy]').disabled=pending;
    if(!pending)message();
  }
  function render(){
    if(closed)return;
    const [A,B]=a.map(v=>simulate(v.profile,v.setup));
    updateTrip([A,B].map((row,i)=>({elapsed:row.elapsed,fullerton:a[i].index===0,wind:a[i].setup.windMph})));
    const deltaB=comparePlans(A,B),ranges=a.map(v=>uncertainty(v.profile,v.setup));
    const upper=Math.max(...ranges.map(v=>v.high));
    $('[data-head]').textContent=summary(deltaB.elapsed);
    $('[data-mini]').textContent='A '+dur(A.elapsed)+' · B '+dur(B.elapsed);
    $('[data-mini-gap]').textContent='B − A  '+deltaTime(deltaB.elapsed);
    const eligible=[A,B].map((v,i)=>a[i].index===0?(i?'B ':'A ')+deltaTime(v.elapsed-(goal||0)):'').filter(Boolean);
    const hasGoal=Number.isInteger(goal)&&goal>=600&&goal<=86400;
    $('[data-goal]').hidden=!eligible.length;
    $('[data-goal]').innerHTML=hasGoal?'<b>Fullerton goal · '+dur(goal)+'</b><br>'+eligible.join(' &nbsp; · &nbsp; ')+' vs goal, including stops<br><a href="/#personal=1">Ride against my goal ↗</a>':'<a href="/insights">Set a Fullerton time goal ↗</a>';
    const changed=controls.filter(([k])=>Math.abs(a[0].setup[k]-a[1].setup[k])>1e-6);
    $('[data-why]').textContent=a[0].index!==a[1].index?'B compared with A on different routes. Both terrain and setup can affect time.':
      changed.length===0?'Both scenarios use the same route and assumptions.':
      changed.length===1?'Only '+changed[0][1].toLowerCase()+' changes between A and B.':
      'B compared with A on the same route, with '+changed.length+' settings changed.';
    for(const [i,v] of [A,B].entries()){
      const {low,high}=ranges[i];
      const get=key=>$('[data-'+key+'="'+i+'"]');
      const name=title(a[i].index);
      get('title').textContent=name;get('title').title=name;
      get('time').textContent=dur(v.elapsed);
      const s=a[i].setup;
      get('detail').textContent=fmt(s.watts,0)+' W · '+fmt((s.bikeKg+s.weightKg+s.kitKg)*LB)+' lb total · Crr '+s.crr.toFixed(3)+' · '+fmt(s.stops,0)+' min stopped';
      get('interval').textContent='Scenario range '+dur(low)+' – '+dur(high);
      get('fill').style.width=v.elapsed/upper*100+'%';
      get('band').style.left=low/upper*100+'%';get('band').style.width=(high-low)/upper*100+'%';
      get('pin').style.left=v.elapsed/upper*100+'%';
    }
    const rows=[
      ['Moving time',dur(A.moving),dur(B.moving),deltaTime(deltaB.moving)],
      ['Speed (mph)',fmt(A.mph),fmt(B.mph),delta(deltaB.mph)],
      ['Distance (mi)',fmt(A.distance/MILE,2),fmt(B.distance/MILE,2),delta(deltaB.distance/MILE,2)],
      ['Climb (ft)',...[A,B].map(v=>v.gain===null?'—':fmt(v.gain*FT,0)),deltaB.gain===null?'—':delta(deltaB.gain*FT,0)]
    ];
    $('[data-stats]').innerHTML=`<table aria-label="Comparison of moving speed, time and route"><thead><tr><th scope="col">Ride</th><th>A</th><th>B</th><th>B − A</th></tr></thead><tbody>${rows.map(([k,...v])=>`<tr><th scope="row">${k}</th>${v.map(cell=>'<td>'+cell+'</td>').join('')}</tr>`).join('')}</tbody></table>`;
    $('[data-match]').hidden=!changed.some(([k])=>['watts','windMph','stops'].includes(k));
    const warnings=[];
    for(const key of ['flat','partial']){
      const ids=a.map((v,i)=>v.profile[key]?'AB'[i]:'').filter(Boolean);
      if(ids.length)warnings.push(key==='flat'?'Elevation unavailable for '+ids.join(' and ')+'. The model assumes flat terrain.':'Missing elevations in '+ids.join(' and ')+' use nearby heights or flat terrain where needed.');
    }
    const gaps=a.map((v,i)=>v.profile.gaps?'AB'[i]:'').filter(Boolean).join(' and ');
    if(gaps)warnings.push('GPS gaps in '+gaps+'. Only recorded sections count toward distance and riding time.');
    $('[data-quality]').textContent=warnings.join(' ');$('[data-quality]').hidden=warnings.length===0;
    const effects=sensitivity(a[1].profile,a[1].setup),max=Math.max(.1,...effects.map(e=>Math.abs(e.seconds)));
    $('[data-effects]').innerHTML=effects.map(({label,seconds})=>`<div class="plan-row">
      <span>${label}</span><i><em style="width:${49*Math.abs(seconds)/max}%;${seconds>0?'left:50%':'right:50%'}"></em></i>
      <strong>${deltaTime(seconds)}</strong></div>`).join('');
  }
  const reselect=()=>{lastRequest++;pending=false;sync()};
  for(const tab of all('[data-tab]'))tab.onclick=()=>{active=Number(tab.dataset.tab);reselect()};
  function changed(item,origin){
    if(!pending)message();a[active].preset=-1;preset.value=-1;track(item,origin);selectSurface();render()
  }
  for(const item of controls){
    const [k,,,lo,hi,,factor]=item;
    for(const type of ['range','number']){
      const el=$('[data-'+type+'="'+k+'"]');
      el.oninput=()=>{
        if(!finite(el.valueAsNumber)||el.valueAsNumber<lo||el.valueAsNumber>hi)return;
        a[active].setup[k]=el.valueAsNumber/factor;changed(item,el);
      };
      el.onchange=()=>{
        if(finite(el.valueAsNumber)){
          a[active].setup[k]=clamp(el.valueAsNumber,lo,hi)/factor;
          changed(item,null);
        }else track(item);
      }
    }
  }
  for(const el of all('[data-surface]'))el.onclick=()=>{
    a[active].setup.crr=Number(el.dataset.surface);changed(controls[3],null);
  };
  preset.onchange=()=>{
    const index=Number(preset.value),s=a[active];
    if(index===-1){s.preset=-1;return}
    if(index<0)s.setup={...s.setup,...baseSetup(index===-3),windMph:s.setup.windMph,stops:s.setup.stops,maxMph:s.setup.maxMph,dragArea:s.setup.dragArea};
    else{
      const setup=valid[index].setup,next={...s.setup};
      for(const k of ['bikeKg','weightKg','kitKg','watts','crr','windMph','stops'])if(finite(number(setup[k])))next[k]=number(setup[k]);
      s.setup=normalizeSetup(next);
    }
    s.preset=index;sync();render();
    if(index>=0)message('Preset applied. Missing values keep the current settings. Pressure and tire names do not set rolling resistance.');
  };
  route.onchange=async()=>{
    const index=Number(route.value),request=++lastRequest,s=a[active];
    pending=true;$('[data-copy]').disabled=true;message('Loading the route. Current results remain visible.');
    try{
      const record=index===0?fullerton:await loadRide(routes[index].id);
      if(closed||request!==lastRequest)return;
      const profile=index===0?main:makeProfile(record);
      s.index=index;s.profile=profile;pending=false;sync();render();
    }catch{
      if(closed||request!==lastRequest)return;
      pending=false;sync();message('Could not load that route. The previous selection is still active.');
    }
  };
  $('[data-copy]').onclick=()=>{a[1]={...a[0],setup:{...a[0].setup}};active=1;reselect();render();message('B now matches A. Change one setting to compare.')};
  $('[data-reset]').onclick=()=>{a=[make(0),make(1)];active=1;reselect();render()};
  $('[data-match]').onclick=()=>{
    for(const k of ['watts','windMph','stops'])a[1].setup[k]=a[0].setup[k];
    active=1;a[1].preset=-1;reselect();render();message('B now uses A’s power, wind and stop time.');
  };
  sync();render();
  const selectedIndex=valid.findIndex(p=>p.id&&p.id===selectedPresetId);
  if(selectedIndex>=0){
    preset.value=String(selectedIndex);
    preset.onchange();
    if(selectedRideId){a[0].setup={...a[1].setup};a[0].preset=selectedIndex;sync();render()}
  }else if(selectedPresetId)message('This setup has no weight, power or rolling resistance yet. Start with the assumptions below.');
  const start=selectedRideId==null?-1:routes.findIndex(r=>String(r.id)===String(selectedRideId));
  if(start>0){
    const request=++lastRequest;pending=true;$('[data-copy]').disabled=true;
    message('Loading the selected route for A and B.');
    Promise.resolve().then(()=>loadRide(routes[start].id)).then(ride=>{
      if(closed||request!==lastRequest)return;
      initial={index:start,profile:makeProfile(ride)};
      for(const s of a)Object.assign(s,initial);
      pending=false;sync();render();
    }).catch(()=>{
      if(closed||request!==lastRequest)return;
      pending=false;sync();message('Could not open the selected route. Both setups use Fullerton Loop.');
    });
  }
  return ()=>{closed=true;lastRequest++;host.remove()};
}
