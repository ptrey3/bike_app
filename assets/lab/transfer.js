import {garageKey as canonical} from './garage-name.js';
import {isTrackGap} from './track-gaps.js';

// Original, dependency-free export and restore for normalized library records.
// Backup v1 uses metres, kilograms, Celsius, psi, mph winds and minutes stopped.
// Each point is [lat, lon, metres ASL, elapsed seconds, metres, bpm, W, rpm].
const FORMAT='fullerton-loop-library', VERSION=1;
const MAX={bytes:24*1024*1024,points:300000,rides:2000,presets:1000,batch:20,request:1490000};
const setupText=['bike','tires','weather','windDir','surface','traffic','terrain','suspension','course','notes'];
const setupNums={bikeKg:[0,250],weightKg:[1,600],kitKg:[0,200],frontPsi:[0,400],rearPsi:[0,400],
  wind:[0,400],stops:[0,500000],effort:[1,10],temp:[-95,90],crr:[0,.5],watts:[0,5000],
  frontTravel:[0,400],rearTravel:[0,400]};
const kitFields=[...setupText,...Object.keys(setupNums),'custom'];
const rideFields=['title','sport','source','start','distance','elapsed','moving','gain','hr','power','cadence','temp','setup','points','recorded'];
const encoder=new TextEncoder();
const bytes=s=>encoder.encode(s).length;
const strSize=obj=>bytes(JSON.stringify(obj));
const rideSize=r=>strSize(r)+1;
const overhead=strSize({items:[],restore:true});
const check=(ok,message)=>{if(!ok)throw new Error(message)};
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
function keys(x,names,strict=true){
  check(object(x)&&(!strict||Object.keys(x).every(k=>names.includes(k))),'Unexpected field or record type.');
}
function label(s,n){
  check(typeof s==='string'&&s.length<=n&&s.trim()&&!/[\x00-\x08\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(s),'Check names and text lengths.');
  return s.trim()
}
function number(v,lo,hi,required=false){
  if(v==null&&!required)return null;
  check(Number.isFinite(v)&&v>=lo&&v<=hi,'A number is missing or out of range.');
  return v
}
function setup(x,strict){
  keys(x,kitFields,strict);
  const out={};
  for(const k of setupText)if(x[k]!=null&&x[k]!=='')out[k]=label(x[k],k==='notes'?3000:120);
  for(const [k,range] of Object.entries(setupNums))if(x[k]!=null)out[k]=number(x[k],...range);
  if(x.custom!=null){
    check(Array.isArray(x.custom)&&x.custom.length<=16,'Check custom fields.');
    out.custom=x.custom.map(v=>{
      keys(v,['name','value'],strict);
      return {name:label(v.name,48),value:v.value===''?'':label(v.value,200)}
    })
  }
  return out
}
function preset(x,strict){
  keys(x,['name','setup'],strict);
  return {name:label(x.name,120),setup:setup(x.setup,strict)}
}
// Write only the listed fields. Never copy transport IDs, account or file metadata.
export function normalizeRide(r,strict=false){
  keys(r,rideFields,strict);
  check((!strict&&r.sport==null)||r.sport==='Ride','Only library cycling records can be transferred.');
  check(['GPX','TCX','FIT','CSV','Manual'].includes(r.source),'Unknown ride source.');
  const title=label(r.title,120);
  const start=r.start??null;
  if(start!==null){
    check(typeof start==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(start)&&
      Number.isFinite(Date.parse(start))&&new Date(start).toISOString()===start.replace(/(\d\d)Z$/,(s,n)=>start.includes('.')?s:n+'.000Z'),'Check the start date.');
  }
  const distance=number(r.distance,0,1e8,true);
  const elapsed=number(r.elapsed,.001,31622400),moving=number(r.moving,0,elapsed??31622400);
  check(distance>0||elapsed>0,'A ride needs distance or time.');
  const points=r.points;
  check(Array.isArray(points)&&points.length!==1&&points.length<=7500,'Check GPS sample count.');
  if(!strict&&r.pointCount!=null)check(points.length===r.pointCount,'Missing samples. Refresh your library.');
  const timed=points[0]?.[3]!=null;
  let t=0,d=0;
  const trace=points.map(p=>{
    check(Array.isArray(p)&&p.length===8&&(p[3]!=null)===timed,'Invalid GPS sample.');
    t=number(p[3],t,elapsed??31622400,timed);
    d=number(p[4],d,distance+.1,true);
    return [number(p[0],-90,90,true),number(p[1],-180,180,true),number(p[2],-600,9500),t,d,
      number(p[5],15,255),number(p[6],0,5000),number(p[7],0,300)]
  });
  check(!timed||(elapsed>0&&t>trace[0][3]),'Invalid track timing.');
  check(!trace.length||(Math.abs(distance-d)<1&&trace[0][4]<1),'Check track distances.');
  check(start||trace.length||r.source==='CSV','Missing ride date.');
  check(r.recorded==null||r.recorded===false||
    (r.recorded===true&&points.length&&!elapsed&&['TCX','FIT'].includes(r.source)),'Check the recording type.');
  const kit=setup(r.setup,strict);
  if(r.source==='Manual'){
    check(elapsed>0&&(kit.stops??0)*60<=elapsed,'Check elapsed and stopped time.');
    check(kit.stops==null?moving==null:moving!=null&&Math.abs(moving-(elapsed-kit.stops*60))<.001,'Check manual moving time.');
  }
  return {title,sport:'Ride',source:r.source,...(r.recorded?{recorded:true}:{}),start,distance,elapsed,moving,gain:number(r.gain,0,1e6),
    hr:number(r.hr,15,255),power:number(r.power,0,5000),cadence:number(r.cadence,0,300),
    temp:number(r.temp,-80,80),setup:kit,points:trace}
}
function item(kind,index,fn){
  try{return fn()}catch(e){throw Error(kind+' '+(index+1)+' · '+e.message)}
}
function portable(r,strict){
  const ride=normalizeRide(r,strict);
  check(rideSize(ride)+overhead<=MAX.request,'Ride exceeds the restore request size.');
  return ride
}
const envelope=(rides=[],presets=[])=>({format:FORMAT,version:VERSION,rides,presets});
export function readBackup(text){
  check(typeof text==='string'&&bytes(text)<=MAX.bytes,'Choose a JSON backup up to 24 MiB.');
  let source;
  try{source=JSON.parse(text.replace(/^\uFEFF/,''))}catch{throw Error('Choose a complete JSON backup from this library.')}
  keys(source,['format','version','rides','presets']);
  const {format,version,rides,presets}=source;
  check(format===FORMAT&&version===VERSION,'Choose a version 1 Fullerton Loop library backup.');
  check(Array.isArray(rides)&&Array.isArray(presets)&&rides.length<=MAX.rides&&presets.length<=MAX.presets&&
    rides.length+presets.length>0,'Check the number of records in this backup.');
  let samples=0;
  return envelope(rides.map((r,i)=>item('Ride',i,()=>{
    samples+=r?.points?.length||0;
    check(samples<=MAX.points,'Too many GPS samples for a single file.');
    return portable(r,true)
  })),presets.map((p,i)=>item('Setup',i,()=>preset(p,true))))
}
// Each part stands alone and fits the restore limits. Fetch at most one full
// trace at a time. No part is offered for download if any read in it fails.
async function full(r,loadRide){
  const detail=r.pointCount>0?await loadRide(r.id):{...r,points:[]};
  check(detail&&detail.id===r.id&&detail.pointCount===r.pointCount&&detail.version===r.version,
    'A ride changed. Refresh your library before exporting.');
  return detail
}
export async function* backups(rides,presets,loadRide,progress=()=>{},active=()=>true){
  let part=envelope(),size=strSize(part),points=0;
  const reset=()=>{part=envelope();size=strSize(part);points=0};
  check(rides.length+presets.length>0,'Nothing to export.');
  for(let i=0;i<presets.length;i++){
    const p=item('Setup',i,()=>preset(presets[i],false)),add=strSize(p)+1;
    if(part.presets.length>=MAX.presets||size+add>MAX.bytes){
      yield {data:part,more:true};reset()
    }
    part.presets.push(p);size+=add
  }
  for(let i=0;i<rides.length;i++){
    if(!active())return;
    progress(i+1,rides.length);
    const detail=await full(rides[i],loadRide);
    if(!active())return;
    const r=item('Ride',i,()=>portable(detail,false)),add=rideSize(r);
    if(part.rides.length>=MAX.rides||size+add>MAX.bytes||points+r.points.length>MAX.points){
      yield {data:part,more:true};reset()
    }
    size+=add;points+=r.points.length;part.rides.push(r)
  }
  yield {data:part,more:false}
}
export function* batches(rides){
  let batch=[],size=overhead;
  for(const r of rides){
    const add=rideSize(r);
    check(add+overhead<=MAX.request,'Ride exceeds the restore request size.');
    if(batch.length>=MAX.batch||size+add>MAX.request){
      yield batch;batch=[];size=overhead
    }
    batch.push(r);size+=add
  }
  if(batch.length)yield batch
}
// Restore calls insert-only endpoints. Ride matching stays on the server so
// it uses exactly the same criteria as import, even on another device.
export async function restore(data,{api,saveBatch,presets=[],active=()=>true,progress=()=>{}}){
  const names=new Set(presets.map(p=>canonical(p.name)));
  const result={rides:0,presets:0,duplicates:0,conflicts:0,skipped:0,unknown:0,
    left:data.rides.length+data.presets.length,interrupted:false,issues:[]};
  const note=(kind,name)=>{if(result.issues.length<12)result.issues.push(kind+' · '+name)};
  let pending=0;
  try{
    for(const batch of batches(data.rides)){
      if(!active()){result.interrupted=true;return result}
      pending=batch.length;
      const rows=await saveBatch(batch,{restore:true});
      check(Array.isArray(rows)&&rows.length===batch.length,'Incomplete response.');
      for(const [i,row] of rows.entries()){
        if(row?.status==='added')result.rides++;
        else if(row?.status==='duplicate')result.duplicates++;
        else if(row?.status==='skipped'){result.skipped++;note('Skipped ride',batch[i].title)}
        else throw Error('Unconfirmed response.');
        pending--;result.left--
      }
      progress(result)
    }
    for(const p of data.presets){
      if(!active()){result.interrupted=true;return result}
      const key=canonical(p.name);
      let duplicate=names.has(key);
      if(!duplicate){
        pending=1;
        const row=await api('bikes','POST',{name:p.name,setup:p.setup,restore:true});
        duplicate=row?.status==='duplicate';
        check(duplicate||((!row?.status||row.status==='added')&&typeof row?.id==='string'&&row.id),'Unconfirmed setup.');
        names.add(key);
        pending=0
      }
      if(duplicate){result.conflicts++;note('Setup name in use',p.name)}else result.presets++;
      result.left--;progress(result)
    }
  }catch{
    result.interrupted=true;result.unknown=pending;result.left-=pending
  }
  return result
}

// Quote every field and keep untrusted text beginning with spreadsheet
// formula characters literal. Numeric data (e.g. subzero temperatures) stay numeric.
function cell(v){
  let s=String(v??'');
  if(typeof v==='string'){
    if(/^[\t\r\n]/.test(s)||/^[\s\p{Cf}\p{Cc}]*[=+\-@＝＋－＠]/u.test(s))s="'"+s;
    s=s.replace(/[\t\r\n]+/g,' ')
  }
  return '"'+s.replace(/"/g,'""')+'"'
}
const kitTitles={bikeKg:'bike_kg',weightKg:'rider_kg',kitKg:'kit_kg',frontPsi:'front_psi',rearPsi:'rear_psi',
  wind:'wind_mph',windDir:'wind_direction',temp:'setup_temp_c',stops:'stopped_minutes',watts:'typical_power_w',
  frontTravel:'front_travel_mm',rearTravel:'rear_travel_mm',effort:'effort_1_to_10'};
export function statsCSV(rides,presets=[],garageOnly=false){
  const rows=[],kit=kitFields.filter(k=>k!=='custom');
  const stats=['sport','source','start','distance','elapsed','moving','gain','hr','power','cadence','temp','pointCount'];
  const header=garageOnly?['setup_name']:['record','title','sport','source','start_date_utc','distance_m','elapsed_seconds','moving_seconds',
    'gain_m','avg_hr_bpm','avg_power_w','avg_cadence','temperature_c','gps_samples'];
  header.push(...kit.map(k=>kitTitles[k]||k));
  let n=0;
  function row(type,title,r,s){
    const setupData=setup(s,false),custom=setupData.custom||[];
    n=Math.max(n,custom.length);
    const prefix=garageOnly?[title]:[type,title,...stats.map(k=>r[k])];
    rows.push([...prefix,...kit.map(k=>setupData[k]),...custom.flatMap(p=>[p.name,p.value])])
  }
  if(!garageOnly)for(const r of rides){
    const type=(r.pointCount??r.points?.length)>0&&!r.elapsed&&!r.recorded?'Course':'Ride';
    row(type,r.title,{...r,sport:type},r.setup);
  }
  for(const p of presets)row('Setup',p.name,{},p.setup);
  for(let i=1;i<=n;i++)header.push('field_'+i,'value_'+i);
  const line=row=>header.map((_,i)=>cell(row[i])).join(',');
  return '\ufeff'+[header,...rows].map(line).join('\r\n')+'\r\n'
}
const escapeXML=s=>s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/gu,'\ufffd')
  .replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[k]));
const decimal=n=>n.toFixed(10).replace(/\.?0+$/,'');
// GPX 1.1 schema https://www.topografix.com/GPX/1/1/
// Standard trackpoint extensions plus a small namespaced fallback for power
// and readings outside the integer range used for heart rate and cadence.
export function trackGPX(ride){
  const r=normalizeRide(ride);
  check(r.points.length>=2,'Select one ride with GPS samples.');
  const epoch=r.start?Date.parse(r.start):null;
  const rows=['<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Fullerton Loop" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1" xmlns:ride="urn:fullerton-loop:trackpoint:1">',
    '<trk><name>'+escapeXML(r.title)+'</name><type>Ride</type><trkseg>'];
  for(const [i,point] of r.points.entries()){
    if(i&&isTrackGap(r.points[i-1],point))rows.push('</trkseg><trkseg>');
    const [lat,lon,e,t,,hr,w,cad]=point;
    let line='<trkpt lat="'+decimal(lat)+'" lon="'+decimal(lon===180?-180:lon)+'">';
    if(e!=null)line+='<ele>'+decimal(e)+'</ele>';
    if(epoch!=null&&t!=null)line+='<time>'+new Date(epoch+Math.round(1000*t)).toISOString()+'</time>';
    let typical='',extra='';
    for(const [key,v] of [['hr',hr],['cad',cad],['power',w]])if(v!=null){
      if(key!=='power'&&Number.isInteger(v)&&v<=255)typical+='<gpxtpx:'+key+'>'+v+'</gpxtpx:'+key+'>';
      else extra+='<ride:'+key+'>'+decimal(v)+'</ride:'+key+'>'
    }
    if(typical||extra)line+='<extensions>'+(typical?'<gpxtpx:TrackPointExtension>'+typical+'</gpxtpx:TrackPointExtension>':'')+extra+'</extensions>';
    rows.push(line+'</trkpt>')
  }
  rows.push('</trkseg></trk></gpx>');
  return rows.join('\n')+'\n'
}

const count=(n,word)=>n.toLocaleString('en-US')+' '+word+(n===1?'':'s');
const counts=(r,p)=>[r&&count(r,'ride'),p&&count(p,'setup')].filter(Boolean).join(' · ')||'No records';
const fileTypes={json:'application/json',csv:'text/csv',gpx:'application/gpx+xml'};
export function mountTransfer(root,{rides=[],presets=[],loadRide,api,saveBatch,selectedRideId,done,garageOnly=false}){
  // Scope both directions here, even if the caller has loaded a full library.
  if(garageOnly)rides=[];
  root.innerHTML=`<div class="transfer">
    <div class="tx-tabs" role="group" aria-label="Transfer mode">
      <button type="button" aria-pressed="true" data-tab="out">Download</button>
      <button type="button" aria-pressed="false" data-tab="in">Restore</button>
    </div>
    <section data-view="out">
      <div class="tx-options">
        ${garageOnly?`<strong>Garage setups only · ${count(presets.length,'setup')}</strong>`:'<label>Include<select data-which></select></label>'}
        <div class="tx-list">
          ${garageOnly?`
          <button type="button" data-export="json"><span>JSON</span><strong>Download Garage backup<small>Save your setups and notes to restore later.</small></strong></button>
          <button type="button" data-export="csv"><span>CSV</span><strong>Download setup spreadsheet<small>Equipment, settings and notes for viewing.</small></strong></button>`:`
          <button type="button" data-export="json"><span>JSON</span><strong>Download backup<small>Rides, GPS, sensors, notes and setups</small></strong></button>
          <button type="button" data-export="csv"><span>CSV</span><strong>Download spreadsheet<small>Statistics, equipment and notes. No GPS.</small></strong></button>
          <button type="button" data-export="gpx"><span>GPX</span><strong>Download track<small data-hint></small></strong></button>`}
        </div>
        <div class="tx-note">These files are unencrypted. ${garageOnly?'Setups may contain personal notes.':'Locations, dates, health readings and personal notes can identify you.'} Store downloads privately.</div>
      </div>
      <div class="tx-ready" data-ready hidden>
        <a class="secondary" data-file>Save file</a>
        <button type="button" class="primary" data-next hidden>Download next part</button>
      </div>
    </section>
    <section data-view="in" hidden>
      <div class="tx-pick">
        <strong>${garageOnly?'Restore Garage setups':'Restore a JSON backup'}</strong>
        <div class="tx-note">${garageOnly?'Choose a Garage or library JSON backup up to 24 MiB. Select the setups to add. Rides stay untouched.':'Choose a library backup up to 24 MiB. Review it on this device before saving. Restore each part separately.'}</div>
        <input type="file" data-input accept="application/json,.json" aria-label="Choose a JSON backup" hidden>
        <button type="button" class="secondary" data-pick>Choose backup</button>
      </div>
      <div class="tx-review" data-review hidden>
        <div data-name></div>
        <div class="tx-records" data-records></div>
        <div class="tx-note">Existing records stay unchanged.${garageOnly?'':' Matching rides are skipped.'}</div>
        <div class="tx-warning" data-conflict role="status" hidden>Choose a different name for each highlighted setup or uncheck it to skip.</div>
        <label class="tx-check"><input type="checkbox" data-consent>${garageOnly?'Add the selected setups to my Garage':'Save these records to my library'}</label>
        <button type="button" class="primary" data-restore disabled>${garageOnly?'Restore selected setups':'Restore selected records'}</button>
      </div>
      <div class="tx-result" data-result hidden>
        <strong data-title tabindex="-1"></strong>
        <div data-results></div>
        <div class="tx-note" data-explain></div>
        <div data-issues></div>
        <button type="button" class="primary" data-done>${garageOnly?'Refresh Garage':'Refresh library'}</button>
      </div>
    </section>
    <div data-state role="status" aria-live="polite"></div>
    <button type="button" class="secondary" data-stop hidden>Stop after this request</button>
  </div>`;
  const box=root.firstElementChild,get=k=>box.querySelector('[data-'+k+']');
  const view=id=>box.querySelector('[data-view="'+id+'"]');
  const which=get('which'),upload=get('input'),consent=get('consent'),submit=get('restore');
  const tabs=[...box.querySelectorAll('[data-tab]')];
  let setupChecks=[],renames=[];
  let live=true,busy=false,stop=false,backup=null,iterator=null,fileUrl=null,part=0,finished=false;
  const active=()=>live&&!stop;
  const say=(msg,error=false)=>{
    if(!live)return;
    get('state').textContent=msg;get('state').classList.toggle('tx-error',error)
  };
  const selected=()=>garageOnly||which.value==='garage'?[[],presets]:which.value==='all'?[rides,presets]:[[rides[+which.value]],[]];
  function option(key,text){
    const item=document.createElement('option');item.value=key;item.textContent=text;which.append(item)
  }
  if(!garageOnly){
    if(rides.length||presets.length)option('all','Entire library · '+counts(rides.length,presets.length));
    if(presets.length&&rides.length)option('garage','Garage · '+count(presets.length,'setup'));
    rides.forEach((r,i)=>option(String(i),(r.start?r.start.slice(0,10)+' · ':'')+r.title+(r.pointCount?' · GPS':'')));
    if(!which.length)option('all','Your library is empty');
    const index=rides.findIndex(r=>r.id===selectedRideId);
    if(index>=0)which.value=String(index);
    which.onchange=()=>{clear();update()};
  }
  function update(){
    const [rs,ps]=selected(),gps=rs.length===1&&ps.length===0&&rs[0].pointCount>1;
    if(!garageOnly){
      which.disabled=busy||which.length===1;
      get('hint').textContent=gps?'One GPS track with available times and sensors':'Select one ride with GPS samples above';
    }
    for(const b of box.querySelectorAll('[data-export]'))b.disabled=busy||(!rs.length&&!ps.length)||(b.dataset.export==='gpx'&&!gps);
    for(const b of tabs)b.disabled=busy||finished;
    get('pick').disabled=busy;consent.disabled=busy;
    for(const c of get('records').querySelectorAll('input'))c.disabled=busy;
    const conflicts=checkNames();
    get('conflict').hidden=!conflicts;
    submit.disabled=busy||conflicts||!consent.checked||!get('records').querySelector('input:checked');
    get('stop').hidden=!busy;get('stop').disabled=stop
  }
  function release(){
    if(fileUrl)URL.revokeObjectURL(fileUrl);
    fileUrl=null;get('file').removeAttribute('href');get('ready').hidden=true
  }
  function clear(){
    release();iterator?.return();iterator=null;backup=null;part=0;setupChecks=[];renames=[];
    get('review').hidden=true;get('records').replaceChildren();consent.checked=false;upload.value='';say('')
  }
  function mode(key){
    clear();
    for(const b of tabs)b.setAttribute('aria-pressed',String(b.dataset.tab===key));
    view('out').hidden=key!=='out';view('in').hidden=key!=='in';update()
  }
  for(const b of tabs)b.onclick=()=>mode(b.dataset.tab);
  async function run(fn){
    if(busy||!live)return;
    busy=true;stop=false;say('');update();
    try{
      await fn();
      if(stop&&!finished)say('Stopped. No new file was prepared.')
    }catch(e){
      if(!live)return;
      clear();say(e.message||'Could not complete the transfer. Please try again.',true)
    }finally{
      busy=false;if(live)update()
    }
  }
  get('stop').onclick=()=>{stop=true;get('stop').disabled=true;say('Stopping after the current request…')};
  function offer(ext,text,summary,more=false){
    const blob=new Blob([text],{type:fileTypes[ext]+';charset=utf-8'});
    const tag=garageOnly?(ext==='json'?'garage-backup':'garage-setups'):(ext==='json'?'ride-backup':ext==='csv'?'ride-stats':'ride-track');
    const a=get('file');
    const suffix=more||part>1?'-part-'+part:'';
    a.download=tag+'-'+new Date().toISOString().slice(0,10)+suffix+'.'+ext;
    a.href=fileUrl=URL.createObjectURL(blob);
    a.textContent='Save '+ext.toUpperCase()+(suffix?' part '+part:'')+' again';
    get('ready').hidden=false;get('next').hidden=!more;
    say(summary+' · '+(blob.size<1048576?Math.ceil(blob.size/1024)+' KiB':(blob.size/1048576).toFixed(1)+' MiB')+
      (more?'. Save this file, then download the next part.':'. Check your downloads.'));
    a.click()
  }
  function request(ext,next=false){
    return run(async()=>{
      if(next)release();else clear();
      const [rs,ps]=selected();say('Preparing your file…');
      if(ext==='csv')return offer('csv',statsCSV(rs,ps,garageOnly),counts(rs.length,ps.length));
      if(ext==='gpx'){
        const ride=await full(rs[0],loadRide);
        if(active())offer('gpx',trackGPX(ride),count(ride.points.length,'sample')+
          (!ride.start||!ride.timed?' · No absolute timestamps':''));
        return
      }
      if(!next)iterator=backups(rs,ps,loadRide,(i,n)=>say('Reading ride '+i+' of '+n+'…'),active);
      const {value}=await iterator.next();
      if(!active()||!value)return;
      part++;
      const {data,more}=value;
      offer('json',JSON.stringify(data),counts(data.rides.length,data.presets.length),more)
    })
  }
  for(const b of box.querySelectorAll('[data-export]'))b.onclick=()=>request(b.dataset.export);
  get('next').onclick=()=>request('json',true);
  get('pick').onclick=()=>{upload.value='';upload.click()};
  function choice(name,summary,detail,onBuild){
    const wrap=document.createElement('div'),label=document.createElement('label'),input=document.createElement('input');
    label.className='tx-check';input.type='checkbox';input.name=name;input.checked=true;
    input.onchange=()=>{consent.checked=false;update()};
    label.append(input,summary);
    wrap.append(label);
    if(detail){
      const preview=document.createElement('small');
      preview.textContent=detail;wrap.append(preview)
    }
    onBuild?.(wrap);
    get('records').append(wrap);
    return input
  }
  function group(name,rows,summary){
    if(!rows.length)return;
    choice(name,summary,rows.slice(0,3).map(r=>r.title||r.name).join(' · ')+(rows.length>3?' …':''))
  }
  function restoredName(i){
    return renames[i]?renames[i].value.trim():backup.presets[i].name
  }
  function checkNames(){
    if(!backup||!renames.length)return false;
    const seen=new Set(presets.map(p=>canonical(p.name)));
    // Reserve fixed names before editable ones, regardless of their file order.
    setupChecks.forEach((c,i)=>{if(c.checked&&!renames[i])seen.add(canonical(restoredName(i)))});
    let invalid=false;
    renames.forEach((field,i)=>{
      const key=canonical(restoredName(i)),chosen=setupChecks[i].checked;
      const conflict=chosen&&(!key||seen.has(key));
      field.disabled=busy||!chosen;
      field.setAttribute('aria-invalid',String(conflict));
      if(chosen)seen.add(key);
      if(conflict)invalid=true;
    });
    return invalid
  }
  function garageChoices(rows){
    if(!rows.length)return;
    const seen=new Set(presets.map(p=>canonical(p.name))),conflicts=new Set();
    for(const p of rows){
      const key=canonical(p.name);
      if(seen.has(key))conflicts.add(key);
      seen.add(key)
    }
    if(!garageOnly&&!conflicts.size)return group('presets',rows,count(rows.length,'garage setup'));
    const all=rows.length>1?choice('allSetups','Select all '+count(rows.length,'setup')):null;
    setupChecks=rows.map(({name,setup},i)=>{
      const info=[setup.bike!==name&&setup.bike,setup.tires,
        setup.frontPsi!=null&&'Front '+setup.frontPsi+' psi',setup.rearPsi!=null&&'Rear '+setup.rearPsi+' psi'].filter(Boolean);
      return choice('presets',name,info.join(' · '),wrap=>{
        if(!conflicts.has(canonical(name)))return;
        const label=document.createElement('label'),field=document.createElement('input');
        label.className='tx-rename';field.type='text';field.maxLength=120;field.value=name;
        field.oninput=()=>{consent.checked=false;update()};
        label.append('Setup '+(i+1)+' · Name for restore',field);wrap.append(label);
        renames[i]=field
      })
    });
    if(!all)return;
    all.onchange=()=>{
      for(const c of setupChecks)c.checked=all.checked;
      consent.checked=false;update()
    };
    for(const c of setupChecks)c.onchange=()=>{
      all.checked=setupChecks.every(x=>x.checked);
      all.indeterminate=!all.checked&&setupChecks.some(x=>x.checked);
      consent.checked=false;update()
    }
  }
  upload.onchange=()=>run(async()=>{
    const f=upload.files[0];if(!f)return;
    clear();check(f.size>0&&f.size<=MAX.bytes,'Choose a nonempty JSON backup up to 24 MiB.');
    say('Checking records on this device…');
    const buf=await f.arrayBuffer();if(!active())return;
    let text;
    try{text=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch{throw Error('Choose a UTF-8 JSON backup.')}
    backup=readBackup(text);
    get('name').textContent=f.name;
    if(garageOnly){
      check(backup.presets.length,'No Garage setups in this backup. Choose a backup that includes setups.');
      // Drop all ride data before review. Only the validated setups are selectable.
      backup=envelope([],backup.presets);
      garageChoices(backup.presets);
    }else{
      const {rides:rs,presets:ps}=backup,n=rs.reduce((sum,r)=>sum+r.points.length,0);
      group('rides',rs,count(rs.length,'ride')+(n?' · '+count(n,'GPS sample'):''));
      garageChoices(ps);
    }
    get('review').hidden=false;say('Backup checked. Nothing has been saved.')
  });
  consent.onchange=update;
  submit.onclick=()=>{
    if(!backup||!consent.checked||submit.disabled||busy)return;
    const include=key=>get('records').querySelector('[name="'+key+'"]')?.checked?backup[key]:[];
    if(checkNames())return;
    const selectedSetups=setupChecks.length?backup.presets.flatMap((p,i)=>
      setupChecks[i].checked?[{...p,name:restoredName(i)}]:[]):include('presets');
    const data=envelope(garageOnly?[]:include('rides'),selectedSetups);
    const n=data.rides.length+data.presets.length;
    if(!n)return;
    return run(async()=>{
      get('pick').parentElement.hidden=get('review').hidden=true;
      const progress=r=>say('Checked '+(n-r.left)+' of '+n+(garageOnly?' setups.':' records.')+' Keep this window open.');
      progress({left:n});
      const result=await restore(data,{api,saveBatch:garageOnly?undefined:saveBatch,presets,active,progress});
      if(!live)return;
      finished=true;backup=null;say('');
      const {rides:r,presets:p,duplicates,skipped,conflicts,left,unknown,issues,interrupted}=result;
      get('title').textContent=interrupted?'Restore interrupted':skipped?'Restore finished with skipped rides':'Restore finished';
      get('results').textContent=[!garageOnly&&count(r,'ride')+' added',count(p,'setup')+' added',
        duplicates&&count(duplicates,'matching ride')+' skipped',conflicts&&count(conflicts,'setup name')+' in use',
        skipped&&count(skipped,'ride')+' rejected',unknown&&unknown+' unconfirmed',left&&left+' unprocessed'].filter(Boolean).join(' · ');
      get('issues').textContent=issues.join('\n')+(issues.length<conflicts+skipped?'\nMore skipped records…':'');
      get('explain').textContent=garageOnly
        ?(interrupted?'Earlier additions are kept. Refresh your Garage before retrying. Matching names will be skipped.':'Existing setups were left in place. Refresh to see your Garage.')
        :(interrupted?'Earlier additions are kept. Refresh the library to check unconfirmed records. Restore this file again to finish. Matches will be skipped.':'Existing records were left in place. Refresh to see the current library.');
      get('result').hidden=false;get('title').focus()
    })
  };
  get('done').onclick=()=>done?.();
  mode(!rides.length&&!presets.length?'in':'out');
  return ()=>{live=false;stop=true;release();iterator?.return();iterator=null;backup=null}
}
