// Local cycling file reader. No network requests, storage, identity fields or
// external XML resolution. Neither file names nor archive paths enter rides.
const MB = 1024 ** 2, MAX_INPUT = 1024 * MB, MAX_ENTRY = 32 * MB;
const MAX_ENTRIES = 20000, MAX_POINTS = 150000, MAX_KEEP = 7500;
class Invalid extends Error {}
class Skip extends Error {}
function check(ok, msg = 'Invalid or incomplete activity data.') { if (!ok) throw new Invalid(msg); }
function result(error, file) {
  if (error instanceof Skip) return {skipped: error.message, file};
  return {error: error instanceof Invalid ? error.message : 'Could not decode this activity file.', file};
}
const clean = v => String(v ?? '').replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069<>]/g, ' ')
  .replace(/\s+/g, ' ').trim().slice(0,120);
const label = path => clean(path.split(/[\\/]/).pop()) || 'Activity file';
const num = x => x == null || String(x).trim() === '' || !Number.isFinite(+x) ? null : +x;
const valid = (n, min, max) => n != null && n >= min && n <= max ? n : null;
const round = n => Math.round(n * 1000) / 1000;
const between = (a,b) => round((b-a)/1000);
function classify(v) {
  const kind = String(v ?? '').toLowerCase().replace(/[^a-z0-9]/g,'');
  if (!kind || /^(other|generic|unknown|0|activity|training|workout|multisport|course|route|track)$/.test(kind)) return null;
  if (/^(run|running|walker|walk|hike|swim|indoorrowing|horse|motor|ski|skate|paddle|snow|roller|yoga|trailrun|trailrunning)/.test(kind)) return false;
  return /cycling|bike|bik(e)?ing|bicycle|mtb|ride$|cyclocross|velodrome|velomobile|handcycle|gravel|spinning|^e?bmx$|^road$/.test(kind);
}
function stamp(s, csv=false, utc=false) {
  if (!s) return null;
  let t = s.trim();
  if (!csv) check(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:?\d\d)$/i.test(t),'Invalid GPS timestamp or time zone.');
  const date = /^(\d{4})-(\d\d)-(\d\d)/.exec(t);
  if (date) {
    const d = new Date(Date.UTC(+date[1],date[2]-1,+date[3]));
    check(d.getUTCMonth()===date[2]-1 && d.getUTCDate()===+date[3],'Invalid activity date.');
  }
  if (csv && date) t=t.replace(/^(\d{4}-\d\d-\d\d) /,'$1T');
  if (csv && utc && !/(Z|[+-]\d\d:?\d\d|GMT|UTC)$/i.test(t)) t += date ? 'Z' : ' UTC';
  const ms = Date.parse(t);
  check(Number.isFinite(ms),'Invalid activity date or time.');
  return ms;
}
const sensorRange = {hr:[15,255],power:[0,5000],cadence:[0,300],temp:[-80,80]};
function summary(o) {
  if (o.cycling === false) throw new Skip('Non-cycling activity.');
  const ride = {title:clean(o.title)|| (o.elapsed==null && o.start==null ? 'Cycling route' : 'Bike ride'),
    sport:'Ride', distance:round(o.distance),source:o.source};
  if (o.cycling == null) ride.unclassified=true;
  if (o.start!=null) ride.start=new Date(o.start).toISOString();
  if (o.providerId && /^[\w.:-]{1,80}$/.test(o.providerId)) ride.providerId=o.providerId;
  if (clean(o.bike)) ride.bike=clean(o.bike);
  if (o.elapsed!=null) {
    check(valid(o.elapsed,0.001,366*86400)!=null,'Invalid elapsed time.');
    ride.elapsed=round(o.elapsed);
  }
  check(valid(ride.distance,0,1e8)!=null && (ride.distance>0 || ride.elapsed>0),'Missing ride distance and duration.');
  if (o.moving!=null && o.moving>=0 && o.moving<=(ride.elapsed??366*86400)+1)
    ride.moving=round(Math.min(o.moving,ride.elapsed??Infinity));
  if (valid(o.gain,0,1e6)!=null) ride.gain=round(o.gain);
  for (const [k,[a,b]] of Object.entries(sensorRange)) if(valid(o[k],a,b)!=null) ride[k]=round(o[k]);
  return ride;
}
function hav(a,b) {
  const r=Math.PI/180;
  const x=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2;
  return 12742000*Math.asin(Math.sqrt(Math.min(1,x)));
}
// A segment boundary requires both samples. Losing either one can turn a
// GPS gap into a steep climb in the planner or a straight line on the map.
function simplify(points,keep) {
  if(points.length<=MAX_KEEP) return points;
  const fixed=[0], stops=[], rest=[];
  for(let i=1;i<points.length-1;i++){
    const stop = (points[i][4]===points[i-1][4]) !== (points[i][4]===points[i+1][4]);
    (keep.has(i)||keep.has(i+1)?fixed:stop?stops:rest).push(i);
  }
  fixed.push(points.length-1);
  check(fixed.length<=MAX_KEEP,'Too many separate GPS segments. Split this track into smaller files.');
  const take=(arr,n)=>Array.from({length:n},(_,i)=>arr[Math.round(i*(arr.length-1)/Math.max(1,n-1))]);
  const slots=MAX_KEEP-fixed.length;
  const indices=fixed.concat(take(stops,Math.min(slots,stops.length)),take(rest,Math.max(0,slots-stops.length))).sort((a,b)=>a-b);
  return indices.map(i=>points[i]);
}
function build(o,samples) {
  if(o.cycling===false) throw new Skip('Non-cycling activity.');
  check(samples.length<=MAX_POINTS,'Too many measurements in one activity.');
  const points=[],keep=new Set(),stats={hr:[0,0],power:[0,0],cadence:[0,0],temp:[0,0]};
  let prev, first, last, d=0, moving=0, climb=0, height, haveElev=false, haveTimes=false, missingTimes=false;
  for(const p of samples) {
    if(p.t!=null) {
      check(last==null||p.t>=last,'Track timestamps go backwards.');
      first??=p.t; last=p.t;
    }
    for(const [key,totals] of Object.entries(stats)){
      p[key]=valid(p[key],...sensorRange[key]);
      if(p[key]!=null){totals[0]+=p[key];totals[1]++}
    }
    if(p.lat==null&&p.lon==null) continue; // Indoor and sensor-only records
    check(valid(p.lat,-90,90)!=null&&valid(p.lon,-180,180)!=null,'Invalid GPS coordinates.');
    if(p.t==null) missingTimes=true; else haveTimes=true;
    const split=p.split||!prev;
    if(split){keep.add(points.length);height=null}
    if(prev) {
      const raw=prev.m!=null&&p.m!=null?p.m-prev.m:null;
      if(raw!=null && raw< -2 && !split) throw new Invalid('Recorded distance goes backwards.');
      const step=raw!=null&&raw>=0 ? raw : split ? 0 : hav(prev,p);
      check(step>=0&&Number.isFinite(step),'Invalid GPS distance.');
      d+=step;
      if(p.t!=null&&prev.t!=null){
        const dt=between(prev.t,p.t);
        check(dt>0||step<2,'Duplicate time for distinct GPS locations.');
        if(dt>0 && step/dt>0.5 && !split) moving+=dt;
      }
    }
    p.e=valid(p.e,-600,9500);
    if(p.e!=null){
      haveElev=true;
      if(height==null)height=p.e;
      if(p.e>height){climb+=p.e-height;height=p.e}
      else if(height-p.e>=2)height=p.e;
    }
    const t=p.t==null?null:between(o.start??first,p.t);
    check(t==null||t>=0,'GPS measurements precede the start.');
    points.push([p.lat,p.lon,p.e,t,round(d),p.hr,p.power,p.cadence]);
    prev=p;
  }
  check(!(haveTimes&&missingTimes),'Only some GPS points have timestamps.');
  if(first!=null) {
    o.start??=first;
    const span=between(o.start,last);
    if(span>0)o.elapsed=Math.max(span,o.elapsed??0);
    else check(o.elapsed>0||points.length<2,'GPS points have no elapsed time.');
    if(haveTimes && points.length>1)o.moving??=moving;
  }
  if(haveElev)o.gain??=climb;
  for(const k in stats) if(stats[k][1]) o[k]??=stats[k][0]/stats[k][1];
  o.distance=o.distance>0 ? o.distance : d;
  if(o.source==='GPX')check(d>0,'GPX track has no measurable distance.');
  if(points.length<2 && !o.distance && !o.elapsed) throw new Invalid('No usable track or ride summary.');
  const ride=summary(o);
  if(points.length>=2 && d>0){
    if(ride.distance!==round(d)) for(const p of points) p[4]=round(p[4]*ride.distance/d);
    points.at(-1)[4]=ride.distance;
    ride.points=simplify(points,keep);
  }
  return ride;
}

// The source declared an activity, even if a recorder omitted its clock.
// Keep that distinction when geometry alone would look like a planned course.
function activity(meta,samples) {
  // An incomplete export may contain placeholder zeroes for every odometer
  // reading. Preserve the available positions even without a session clock.
  if(!meta.elapsed&&!samples.some(p=>p.t!=null||p.m>0))for(const p of samples)p.m=null;
  const ride=build({...meta,title:meta.title||'Bike ride'},samples);
  if(ride.points&&!ride.elapsed)ride.recorded=true;
  return ride;
}
export const plannedTrack=r=>!!r.points&&!r.elapsed&&!r.recorded;

// Route planners can add target times, virtual-partner data or placeholder
// timestamps. A course carries geometry only, even if the file looks timed.
function course({source,title,cycling,distance},samples) {
  const geometry=[];
  let hasDistance=false;
  for(const {lat,lon,e,m,split} of samples){
    if(lat==null&&lon==null)continue;
    geometry.push({lat,lon,e,m,split});
    if(m>0)hasDistance=true;
  }
  check(geometry.length>=2,'Course needs a GPS track with at least two positions.');
  // Some TCX writers fill every DistanceMeters with zero. In that case use
  // GPS steps, just as for files without any odometer field.
  if(!hasDistance)for(const p of geometry)p.m=null;
  const ride=build({source,title,cycling,distance},geometry);
  check(ride.points,'Course has no measurable track.');
  return ride;
}

// XML: read named elements only. No link, creator, description or device data.
function* kids(n,key){if(n)for(const x of n.children)if(x.localName===key)yield x}
const child=(n,key)=>kids(n,key).next().value;
function val(n,key){const x=child(n,key);return x&&!x.children.length?x.textContent.trim():null}
function sensors(node) {
  const out={},ext=child(node,'Extensions')??child(node,'extensions');
  if(!ext)return out;
  const stack=[ext];
  for(let i=0;i<stack.length;i++){
    check(i<200,'Too many extensions in a single measurement.');
    for(const e of stack[i].children){
      if(e.children.length){stack.push(e);continue}
      const k=e.localName.toLowerCase(),v=num(e.textContent);
      if(k==='hr'||k==='heartrate')out.hr=v;
      if(k==='watts'||k==='power')out.power=v;
      if(k==='cad'||k==='cadence')out.cadence=v;
      if(k==='atemp'||k==='temperature'||k==='temp')out.temp=v;
    }
  }
  return out;
}
function gpx(node) {
  const kind=val(node,'type');
  // Earlier Strava GPX files use activity codes different from FIT sports.
  const cycling=/^\d+$/.test(kind)&&+kind!==0
    ? ([1,17,18,19,51].includes(+kind)?true:(+kind<=31||[52,53,54].includes(+kind))?false:null)
    : classify(kind);
  if(cycling===false)throw new Skip('Non-cycling activity.');
  const route=node.localName==='rte',samples=[];
  for(const seg of route?[node]:kids(node,'trkseg')){
    let split=true;
    for(const p of kids(seg,route?'rtept':'trkpt')){
      const lat=num(p.getAttribute('lat')),lon=num(p.getAttribute('lon'));
      check(lat!=null&&lon!=null,'Missing GPS coordinates.');
      check(samples.length<MAX_POINTS,'Too many GPX measurements.');
      const point={lat,lon,e:num(val(p,'ele')),split};
      if(!route)Object.assign(point,{t:stamp(val(p,'time'))},sensors(p));
      samples.push(point);
      split=false;
    }
  }
  check(samples.length>=2,'GPX track needs at least two points.');
  const meta={source:'GPX',title:val(node,'name'),cycling};
  if(route||!samples.some(p=>p.t!=null))return course(meta,samples);
  return build(meta,samples);
}
function tcx(node) {
  const cycling=classify(node.getAttribute('Sport'));
  if(cycling===false)throw new Skip('Non-cycling activity.');
  const planned=node.localName==='Course',samples=[];
  let total=0,clock=0,start=null;
  for(const lap of planned?[node]:kids(node,'Lap')){
    if(!planned){
      total+=num(val(lap,'DistanceMeters'))??0;
      clock+=num(val(lap,'TotalTimeSeconds'))??0;
      start??=stamp(lap.getAttribute('StartTime'));
    }
    for(const track of kids(lap,'Track')){
      let split=true;
      for(const p of kids(track,'Trackpoint')){
        const pos=child(p,'Position');
        const lat=num(val(pos,'LatitudeDegrees')),lon=num(val(pos,'LongitudeDegrees'));
        if(pos)check(lat!=null&&lon!=null,'Missing TCX coordinates.');
        check(samples.length<MAX_POINTS,'Too many TCX measurements.');
        const point={lat,lon,m:num(val(p,'DistanceMeters')),e:num(val(p,'AltitudeMeters')),split};
        if(!planned)Object.assign(point,{t:stamp(val(p,'Time')),hr:num(val(child(p,'HeartRateBpm'),'Value')),
          cadence:num(val(p,'Cadence'))},sensors(p));
        samples.push(point);
        if(pos)split=false;
      }
    }
  }
  const meta={source:'TCX',title:val(node,'Name'),cycling};
  if(planned){
    const distances=Array.from(kids(node,'Lap'),lap=>num(val(lap,'DistanceMeters')));
    if(distances.length&&distances.every(d=>d>0))meta.distance=distances.reduce((a,b)=>a+b,0);
    return course(meta,samples);
  }
  return activity({...meta,start,distance:total,elapsed:clock||null},samples);
}
function* xml(text,file) {
  check(!/\0|<!\s*(?:DOCTYPE|ENTITY)|<\?(?!xml\s)/i.test(text),'External XML declarations are not supported.');
  let tags=0;
  for(let i=0;i<text.length;i++)if(text[i]==='<'&&++tags>850000)throw new Invalid('XML activity too large.');
  const doc=new DOMParser().parseFromString(text,'application/xml'),root=doc.documentElement;
  check(root&&!doc.getElementsByTagNameNS('*','parsererror').length,'Invalid GPX or TCX XML.');
  const isGPX=root.localName==='gpx',nodes=[];
  if(isGPX)for(const e of root.children){if(['trk','rte'].includes(e.localName))nodes.push(e)}
  else if(root.localName==='TrainingCenterDatabase') {
    for(const [parent,key] of [['Activities','Activity'],['Courses','Course']])
      for(const group of kids(root,parent))for(const e of kids(group,key))nodes.push(e);
  }
  check(nodes.length>0 && nodes.length<=1000,'No supported tracks, or too many routes in one file.');
  for(const node of nodes){
    try{yield {ride:isGPX?gpx(node):tcx(node)}}
    catch(e){yield result(e,file)}
  }
}

// FIT binary messages. Read only cycling session summaries, activity records,
// timestamps and course titles. Skip unknown/developer fields by their length.
const fitTypes = [
  ['getUint8',1,255],['getInt8',1,127],['getUint8',1,255],
  ['getInt16',2,32767],['getUint16',2,65535],['getInt32',4,2147483647],
  ['getUint32',4,4294967295],null,['getFloat32',4],['getFloat64',8],
  ['getUint8',1,0],['getUint16',2,0],['getUint32',4,0]
];
const fitDate = v=>v>=0x10000000?(v+631065600)*1000:null;
const scaled = (v,s)=>v==null?null:v/s;
function* fit(bytes,file) {
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const h=bytes[0];
  check(bytes.length>=14&&h>=12&&h<=64&&String.fromCharCode(...bytes.subarray(8,12))==='.FIT','Invalid FIT header.');
  const end=h+view.getUint32(4,true);
  check(end+2===bytes.length,'Incomplete or concatenated FIT data.');
  let crc=0;
  for(const b of bytes){
    crc^=b;
    for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xa001:0);
  }
  check(crc===0,'FIT file failed its integrity check.');
  const defs=[],sessions=[],samples=[];
  let pos=h,prevTime,sport,title,fileType,courseMessage=false,n=0;
  while(pos<end) {
    check(++n<500000,'Too many FIT messages.');
    const head=bytes[pos++],compressed=!!(head&128);
    const local=compressed?(head>>5)&3:head&15;
    if(!compressed&&(head&64)){
      check(pos+5<=end,'Truncated FIT definition.');
      pos++;
      const little=bytes[pos++]===0,kind=view.getUint16(pos,little);
      pos+=2;
      const fields=[],count=bytes[pos++];
      check(pos+count*3<=end);
      for(let i=0;i<count;i++)fields.push([bytes[pos++],bytes[pos++],bytes[pos++]&31]);
      let extra=0;
      if(head&32){
        const developer=bytes[pos++];
        check(pos+developer*3<=end);
        for(let i=0;i<developer;i++,pos+=3)extra+=bytes[pos+1];
      }
      defs[local]={kind,little,fields,extra};
      continue;
    }
    check(defs[local],'FIT record is missing its field definition.');
    const {kind,little,fields,extra}=defs[local],v=Object.create(null);
    if(compressed){
      check(prevTime!=null,'Missing FIT timestamp base.');
      v[253]=prevTime+(((head&31)-(prevTime&31)+32)&31);
    }
    for(const [id,size,type] of fields) {
      if(compressed&&id===253)continue;
      check(pos+size<=end,'Truncated FIT record.');
      const info=fitTypes[type];
      if(info&&size===info[1]){
        const x=view[info[0]](pos,little);
        if(Number.isFinite(x)&&x!==info[2])v[id]=x;
      }else if(kind===31&&id===5&&type===7){
        title=new TextDecoder().decode(bytes.subarray(pos,pos+size)).split('\0')[0];
      }
      pos+=size;
    }
    pos+=extra;
    check(pos<=end);
    prevTime=v[253]??prevTime;
    if(kind===0&&v[0]!=null){
      if(![4,6].includes(v[0]))throw new Skip('FIT file is not an activity or course.');
      fileType=v[0];
    }
    if(kind===12)sport=v[0];
    if(kind===31){courseMessage=true;sport=v[4]??sport}
    if(kind===18){
      check(sessions.length<500,'Too many FIT sessions.');
      sessions.push({sport:v[5],start:fitDate(v[2]),endTime:fitDate(v[253]),
        elapsed:scaled(v[7],1000)||null,moving:scaled(v[59]??v[8],1000),distance:scaled(v[9],100),
        hr:v[16],cadence:v[18],power:v[20],gain:v[22],temp:v[57]});
    }
    if(kind===20){
      check(samples.length<MAX_POINTS,'Too many FIT measurements.');
      const h=v[78]??v[2];
      samples.push({lat:scaled(v[0],2**31/180),lon:scaled(v[1],2**31/180),
        e:h==null?null:h/5-500,t:fitDate(v[253]),m:scaled(v[5],100),
        hr:v[3],cadence:v[4],power:v[7],temp:v[13]});
    }
  }
  const cyclingSport=type=>type==null||type===0?null:[2,21].includes(type);
  if(fileType===6||(!fileType&&courseMessage)){
    const cycling=cyclingSport(sport??sessions[0]?.sport);
    if(cycling===false)throw new Skip('Non-cycling activity.');
    yield {ride:course({source:'FIT',title,cycling},samples)};
    return;
  }
  if(!sessions.length)sessions.push({});
  sessions.sort((a,b)=>(a.start??0)-(b.start??0));
  let i=0;
  for(let j=0;j<sessions.length;j++){
    const s=sessions[j],type=s.sport??sport;
    const cycling=cyclingSport(type);
    const next=sessions[j+1]?.start;
    const lower=s.start??-Infinity,upper=s.endTime??(s.elapsed!=null&&s.start!=null?s.start+s.elapsed*1000:Infinity);
    let pts=samples;
    if(sessions.length>1){
      while(i<samples.length&&samples[i].t<lower)i++;
      const begin=i;
      while(i<samples.length&&samples[i].t<=upper&&(next==null||samples[i].t<next))i++;
      pts=samples.slice(begin,i);
    }
    try{yield {ride:activity({...s,cycling,title,source:'FIT'},pts)}}
    catch(err){yield result(err,file)}
  }
}

// Quoted CSV with multiline fields. Strava exports both display and raw
// columns under identical names. Garmin summaries use display units.
function* rows(text){
  const first=text.split(/\r?\n/,1)[0];
  const sep=[',',';','\t'].sort((a,b)=>first.split(b).length-first.split(a).length)[0];
  let row=[],field='',quote=false;
  for(let i=0;i<=text.length;i++){
    const c=text[i]??'\n';
    if(c==='"'){
      if(quote&&text[i+1]==='"'){field+='"';i++}
      else quote=!quote;
    }else if(!quote&&(c===sep||c==='\n'||c==='\r')){
      row.push(field.trim()); field='';
      check(row.length<=512,'CSV has too many columns.');
      if(c!==sep){
        if(row.some(Boolean))yield row;
        row=[];
      }
    }else field+=c;
    check(field.length<=65536,'CSV field too long.');
  }
  check(!quote,'Unclosed quotation in CSV.');
}
const normalize=x=>x.toLowerCase().replace(/[^a-z0-9]/g,'');
function metric(x){
  if(!x)return null;
  let s=x.trim().replace(/\s|%|°|(?:mi|km|ft|m|bpm|rpm|watts|w|c|f)$/gi,'');
  if(s.includes(',')&&!s.includes('.')&&!/^\d{1,3}(,\d{3})+$/.test(s))s=s.replace(',','.');
  return num(s.replaceAll(',',''));
}
function duration(x){
  if(!x)return null;
  if(!x.includes(':'))return metric(x);
  const a=x.split(':').map(num);
  if(a.length>3||a.some(v=>v==null||v<0)||a.slice(1).some(v=>v>=60))return null;
  return a.reduce((n,v)=>60*n+v,0);
}
function* csv(text,file,options){
  const it=rows(text),header=it.next().value?.map(normalize);
  if(!header||!header.some(c=>/^distance/.test(c))||
    !header.some(c=>/^(record|recordtype|activitydate|activitytype|sport|sporttype|elapsedtime|elapsedseconds|duration|starttime|startdate|movingtime|date|time)$/.test(c)))
      throw new Skip('CSV is not an activity summary.');
  const strava=header.includes('activitydate')||header.includes('activityid');
  const imperial=options.units==='mi'||options.units==='imperial';
  let index=0;
  for(const row of it) {
    check(++index<=MAX_ENTRIES,'Too many activity summaries.');
    const field=(...names)=>{for(const key of names){const v=row[header.indexOf(key)];if(v)return v}return ''};
    const raw=key=>header.indexOf(key)!==header.lastIndexOf(key)?row[header.lastIndexOf(key)]:'';
    const path=field('filename','file','filepath');
    try {
      const record=field('record','recordtype'),sport=field('activitytype','sporttype','sport','type');
      // Non-activity spreadsheet rows must not suppress an accompanying GPS file.
      if([record,sport].some(v=>/^(course|route)$/i.test(v))){
        yield {skipped:'A CSV course row has no GPS track. Restore a JSON backup or import a GPX file.',file:file+' · '+(index+1)};
        continue;
      }
      if(/^setup$/i.test(record)){
        yield {skipped:'Restore Garage setups from a JSON backup.',file:file+' · '+(index+1)};
        continue;
      }
      const cycling=classify(sport);
      if(cycling===false)throw new Skip('Non-cycling activity.');
      const s=field('distance','distancekm','distancemi','distancemiles','distancekilometers','distancekilometres');
      const m=metric(raw('distance')||field('distancem','distancemeters','distancemetres'));
      const miles=header.includes('distancemi')||header.includes('distancemiles')||/mi$/i.test(s)||
        (imperial&&!header.some(k=>/^distance(km|kilometers|kilometres)$/.test(k))&&!/km$/i.test(s));
      const distance=m??(metric(s)==null?null:metric(s)*(miles?1609.344:1000));
      check(distance!=null,'Invalid CSV distance.');
      const ts=field('activitydate','startdate','starttime','date','start','startdateutc');
      const start=stamp(ts,true,strava||header.includes('startdateutc'));
      const elapsed=duration(raw('elapsedtime')||field('elapsedtime','elapsedseconds','elapsed','time','duration'));
      const moving=duration(field('movingtime','movingseconds','moving'));
      let gain=metric(field('elevationgain','totalascent','ascent','totalascentft','elevationgainft','gain','gainm','elevationgainm'));
      if(gain!=null&&(header.includes('totalascentft')||header.includes('elevationgainft')||(!strava&&imperial&&!header.includes('gainm')&&!header.includes('elevationgainm'))))gain*=.3048;
      let temp=metric(field('averagetemperature','avgtemperature','avgtemp','temperature','temperaturec','temperaturef'));
      if(temp!=null&&(header.includes('temperaturef')||(!strava&&imperial&&!header.includes('temperaturec'))))temp=(temp-32)*5/9;
      const ride=summary({title:field('activityname','title','name'),cycling,source:'CSV',start,distance,elapsed,moving,gain,temp,
        providerId:field('activityid','id'),bike:field('activitygear','gear','bike','equipment'),
        hr:metric(field('averageheartrate','avgheartrate','avghr','avgheartratebpm','avghrbpm','hr')),
        power:metric(field('averagewatts','averagepower','avgpower','avgwatts','power','avgpowerw')),
        cadence:metric(field('averagecadence','avgcadence','avgbikecadence','avgcyclingcadence','cadence'))});
      yield {ride,path};
    } catch(e){yield {...result(e,file+' · '+(index+1)),path}}
  }
  check(index>0,'No CSV activity rows.');
}

// Seek directly to the ZIP directory. Read and release one member at a
// time, including Garmin's nested ZIPs. No extraction to a filesystem.
const textDecoder=new TextDecoder('utf-8',{fatal:true});
const viewOf=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const read=async(blob,a=0,b=blob.size)=>new Uint8Array(await blob.slice(a,b).arrayBuffer());
const crcTable=Uint32Array.from({length:256},(_,i)=>{
  for(let j=0;j<8;j++)i=(i>>>1)^((i&1)?0xedb88320:0);
  return i>>>0;
});
function crc32(b){let c=-1;for(const x of b)c=(c>>>8)^crcTable[(c^x)&255];return (~c)>>>0}
async function inflate(blob,format,max,ctx){
  check(typeof DecompressionStream==='function','This browser cannot unpack compressed data. Choose an extracted file.');
  let stream;
  try{stream=blob.stream().pipeThrough(new DecompressionStream(format))}
  catch{throw new Invalid('Please extract this archive before importing in this browser.')}
  const reader=stream.getReader(),chunks=[];
  let length=0;
  try {
    for(;;){
      ctx.signal?.throwIfAborted();
      const {done,value}=await reader.read();
      if(done)break;
      length+=value.length;
      ctx.expanded+=value.length;
      check(length<=max&&ctx.expanded<=MAX_INPUT,'Archive exceeds safe expansion limits.');
      chunks.push(value);
    }
  } finally {await reader.cancel().catch(()=>{})}
  const out=new Uint8Array(length);
  let i=0;for(const c of chunks){out.set(c,i);i+=c.length}
  return out;
}
const ext=path=>path.toLowerCase().replace(/\.gz$/,'').split('.').pop();
const supported=path=>/\.(gpx|tcx|fit|csv|zip)(\.gz)?$/i.test(path);
const keyFor=path=>path.toLowerCase().replace(/\.gz$/,'').split('/').pop();
async function directory(blob,ctx){
  const offset=Math.max(0,blob.size-65557),end=await read(blob,offset),tail=viewOf(end);
  let p=end.length-22;
  for(;p>=0;p--)if(tail.getUint32(p,true)===0x06054b50&&p+22+tail.getUint16(p+20,true)===end.length)break;
  check(p>=0,'Incomplete ZIP directory.');
  const count=tail.getUint16(p+10,true),size=tail.getUint32(p+12,true),start=tail.getUint32(p+16,true);
  ctx.entries+=count;
  check(tail.getUint32(p+4,true)===0&&tail.getUint16(p+8,true)===count&&ctx.entries<=MAX_ENTRIES&&
    size<=16*MB&&start+size<=offset+p,'Unsupported ZIP64, multipart or oversized ZIP archive.');
  const bytes=await read(blob,start,start+size),v=viewOf(bytes),entries=[],paths=new Set();
  let i=0;
  for(let j=0;j<count;j++){
    check(i+46<=size&&v.getUint32(i,true)===0x02014b50,'Malformed ZIP entry.');
    const flags=v.getUint16(i+8,true),method=v.getUint16(i+10,true),crc=v.getUint32(i+16,true),
      packed=v.getUint32(i+20,true),len=v.getUint32(i+24,true),n=v.getUint16(i+28,true),
      at=v.getUint32(i+42,true),next=i+46+n+v.getUint16(i+30,true)+v.getUint16(i+32,true);
    check(next<=size&&n>0&&n<=1024,'Invalid ZIP filename or directory length.');
    const path=new TextDecoder().decode(bytes.subarray(i+46,i+46+n)),file=label(path);
    i=next;
    if(!supported(path)||path.includes('__MACOSX/')||file.startsWith('._'))continue;
    if(ext(path)==='csv'&&/^(shoes?|bikes?|gear|profile|athlete|followers?|comments?|clubs?|routes?|segments?|photos?)\.csv(\.gz)?$/i.test(file))continue;
    if(/(^\/|[\\:\x00-\x1f]|(^|\/)\.\.?\/)/.test(path)||path.split('/').length>32||paths.has(path)) {
      entries.push({file,error:'Unsafe or duplicate ZIP path.'});continue;
    }
    paths.add(path);
    entries.push({path,file,async open(){
      check(!(flags&1)&&[0,8].includes(method),'Encrypted or unsupported ZIP compression.');
      const max=ext(path)==='zip'?128*MB:MAX_ENTRY;
      check(at+30<=start&&packed<=max&&len<=max&&len<=packed*300+MB,'ZIP member too large.');
      const meta=viewOf(await read(blob,at,at+30));
      check(meta.getUint32(0,true)===0x04034b50&&meta.getUint16(8,true)===method&&
        meta.getUint16(26,true)===n,'Invalid ZIP header.');
      const data=at+30+n+meta.getUint16(28,true);
      check(data+packed<=start&&new TextDecoder().decode(await read(blob,at+30,at+30+n))===path,'Invalid ZIP path or length.');
      const member=blob.slice(data,data+packed);
      let b;
      if(method===8)b=await inflate(member,'deflate-raw',len,ctx);
      else{ctx.expanded+=len;check(ctx.expanded<=MAX_INPUT&&len===packed,'Invalid ZIP length.');b=await read(member)}
      check(b.length===len&&crc32(b)===crc,'ZIP entry failed its integrity check.');
      return new Blob([b]);
    }});
  }
  return entries;
}
async function content(blob,path,ctx){
  check(blob.size<=MAX_ENTRY,'Activity file is larger than 32 MB.');
  if(/\.gz$/i.test(path))return inflate(blob,'gzip',Math.min(MAX_ENTRY,blob.size*300+MB),ctx);
  return read(blob);
}
function compatible(original,metadata){
  if(plannedTrack(original))return false;
  // Do not spend a file's single CSV summary on a different session.
  if(original.start&&metadata.start)
    return Math.abs(Date.parse(original.start)-Date.parse(metadata.start))<=60000;
  return Math.abs(original.distance-metadata.distance)<=Math.max(50,original.distance*.1);
}
function merge(original,metadata){
  const r={...metadata,...original};
  const fields=original.recorded?['title','bike','providerId']:['title','bike','providerId','moving','gain','hr','cadence','power','temp'];
  for(const k of fields)
    if(metadata[k]!=null)r[k]=metadata[k];
  if(r.elapsed)delete r.recorded;
  if(!metadata.unclassified||!original.unclassified)delete r.unclassified;
  if(r.moving>r.elapsed)delete r.moving;
  return r;
}
async function* group(entries,ctx,depth){
  const matched=new Map(),pending=new Set();
  const originals=new Map();
  for(const {path} of entries)if(path&&ext(path)!=='csv'){
    const key=keyFor(path);
    originals.set(key,(originals.get(key)??0)+1);
  }
  entries.sort((a,b)=>Number(!!b.path&&ext(b.path)==='csv')-Number(!!a.path&&ext(a.path)==='csv'));
  if(!entries.length)yield {skipped:'No supported activity files.',file:'Archive'};
  for(const entry of entries){
    const {path,file}=entry;
    if(entry.error){yield {file,error:entry.error};continue}
    try{
      ctx.signal?.throwIfAborted();
      if(!supported(path))throw new Skip('Unsupported file type.');
      const type=ext(path),key=keyFor(path);
      if(type==='zip'){
        check(depth<3,'ZIP nesting exceeds three levels.');
        const zip=await entry.open();
        yield* group(await directory(zip,ctx),ctx,depth+1);
        continue;
      }
      if(matched.get(key)?.skipped)continue;
      const bytes=await content(await entry.open(),path,ctx);
      if(type==='csv'){
        for(const item of csv(textDecoder.decode(bytes),file,ctx)){
          const {path:name='',...out}=item,k=keyFor(name);
          if(k&&originals.get(k)===1&&!matched.has(k)&&!out.error) {
            matched.set(k,out);
            if(out.ride){pending.add(out);continue}
          }
          yield out;
        }
      }else{
        const records=type==='fit'?fit(bytes,file):xml(textDecoder.decode(bytes),file);
        const metadata=matched.get(key);
        for(const out of records){
          if(out.ride&&metadata?.ride&&pending.has(metadata)&&compatible(out.ride,metadata.ride)){
            pending.delete(metadata);matched.delete(key);
            out.ride=merge(out.ride,metadata.ride);
          }
          yield out;
        }
      }
    }catch(e){
      ctx.signal?.throwIfAborted();
      yield result(e,file);
    }
  }
  yield* pending;
}

/**
 * Async iterable of {ride}, {skipped, file} or {error, file}. Values in SI
 * units. Set options.units='mi' for unlabelled imperial CSV data. An optional
 * AbortSignal stops file processing. Callers should render text as textContent.
 */
export async function* importFiles(files,options={}){
  const ctx={units:options.units,signal:options.signal,entries:0,expanded:0};
  const entries=[];
  let sum=0;
  for(const blob of files){
    const path=String(blob.name||''),file=label(path);
    sum+=blob.size;
    if(entries.length>=MAX_ENTRIES||sum>MAX_INPUT){
      yield {error:'Choose up to 20,000 files and 1 GB at a time.',file};return;
    }
    entries.push({file,path,open:async()=>blob});
  }
  let count=0,last=Date.now();
  for await(const out of group(entries,ctx,0)){
    ctx.signal?.throwIfAborted();
    if(++count>MAX_ENTRIES){yield {error:'Too many activities in one import.',file:'Archive'};return}
    yield out;
    if(Date.now()-last>40){await new Promise(resolve=>setTimeout(resolve,0));last=Date.now()}
  }
}
