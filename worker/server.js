import {garageKey} from '../assets/lab/garage-name.js';
import {isTrackGap} from '../assets/lab/track-gaps.js';

// Only the verified adapter can supply an internal identity.
// Never accept an owner from the URL, a cookie, a posted object or an email.
const base = {
  'Cache-Control':'private, no-store, max-age=0',
  'Vary':'Cookie, x-internal-rider-id',
  'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff',
  'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self'",
  'Permissions-Policy':'geolocation=(), camera=(), microphone=()'
};
function reply(value,code=200,type='application/json'){
  return new Response(type==='application/json'?JSON.stringify(value):value,{status:code,headers:{...base,'Content-Type':type+'; charset=utf-8'}})
}
export async function fetchRide(req, env, pages, review={}){
  const url=new URL(req.url), path=url.pathname, api=path.startsWith('/api/');
  const user=req.headers.get('x-internal-rider-id'),email=req.headers.get('x-internal-rider-email');
  const signed=!!user?.trim() && !!email?.trim() && !user.includes(',') && !email.includes(',');
  const target=path.replace(/\/$/,'');
  const section=['/library','/garage','/compare','/plan','/insights','/journal','/requests'].includes(target);
  if(section && path!==target)return new Response(null,{status:302,headers:{...base,Location:target+url.search}});
  const gate=section?pages.login.replace('return_to=%2F','return_to='+encodeURIComponent(target)):pages.login;
  if(!signed)return api?reply({error:'Sign in required.'},401):reply(gate,200,'text/html');
  if(!api&&req.method!=='GET'&&req.method!=='HEAD')return reply({error:'Use GET.'},405);
  const asset=pages.assets['../assets'+path];
  if(typeof asset==='string')return reply(asset,200,path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':path.endsWith('.svg')?'image/svg+xml':'text/plain');
  const viewer=await digest(user);
  if(!api){
    const page=path==='/'?pages.ride:section?pages.library:null;
    return page?reply(page.replace('__VIEWER__',viewer),200,'text/html'):reply('Page not found.',404,'text/plain')
  }
  try{
    if(req.headers.get('X-Rider-View')!==viewer || (req.headers.has('Origin') && req.headers.get('Origin')!==url.origin) || req.headers.get('Sec-Fetch-Site')==='cross-site')return reply({error:'Please reopen your ride library.'},403);
    if(req.method!=='GET'&&req.headers.get('Origin')!==url.origin)return reply({error:'Reload to continue.'},403);
    if(path==='/api/me'&&req.method==='GET')return reply({email,requestsEnabled:review.enabled===true});
    if(path==='/api/goal')return await goalAPI(env.DB,user,req);
    if(path==='/api/requests'||path.startsWith('/api/requests/'))
      return await requestsAPI(env.DB,user,req,path,review);
    return await libraryAPI(env.DB, user, req, url)
  }catch(error){
    if(error instanceof Invalid)return reply({error:error.message},error.code);
    return reply({error:'Your library could not be updated. Try again.'},500)
  }
}
async function digest(s){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('')}
class Invalid extends Error{constructor(message,code=400){super(message);this.code=code}}
function check(ok,message){if(!ok)throw new Invalid(message)}
function str(v,n=120,required=false){
  check(v==null||typeof v==='string','Expected text.');
  const s=(v||'').replace(/[\x00-\x08\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ').trim();
  check((!required||s)&&s.length<=n,'Check required names and field lengths.');
  return s
}
function num(v,lo,hi,required=false){
  if(!required&&v==null)return null;
  check(Number.isFinite(v)&&v>=lo&&v<=hi,'One of the numbers is out of range.');
  return v
}
function object(v){return v&&typeof v==='object'&&!Array.isArray(v)}
const setupNum={bikeKg:[0,250],weightKg:[1,600],kitKg:[0,200],frontPsi:[0,400],rearPsi:[0,400],wind:[0,400],stops:[0,500000],effort:[1,10],temp:[-95,90],crr:[0,.5],watts:[0,5000],frontTravel:[0,400],rearTravel:[0,400]};
function setup(o={}){
  check(object(o),'Check your setup.');
  const out={};
  for(let k of ['bike','tires','weather','windDir','surface','traffic','terrain','suspension','course','notes']){
    const value=str(o[k],k==='notes'?3000:120);if(value)out[k]=value
  }
  for(const [k,[a,b]] of Object.entries(setupNum))if(o[k]!=null)out[k]=num(o[k],a,b);
  if(o.custom!=null){
    check(Array.isArray(o.custom)&&o.custom.length<=16,'Use up to 16 custom fields.');
    out.custom=o.custom.map(c=>{check(object(c),'Check custom fields.');return {name:str(c.name,48,true),value:str(c.value,200)}})
  }
  return out
}
function validate(v){
  check(object(v)&&v.sport==='Ride','Only cycling rides can be saved.');
  const source=str(v.source,10,true);
  check(['Manual','GPX','TCX','FIT','CSV'].includes(source),'Unsupported source.');
  const title=str(v.title,120,true);
  let start=null;
  if(v.start){
    check(typeof v.start==='string'&&/^\d{4}-\d\d-\d\dT/.test(v.start)&&Number.isFinite(Date.parse(v.start)),'Check the date of this ride.');
    start=new Date(v.start).toISOString()
  }
  const distance=num(v.distance,0,1e8,true),elapsed=num(v.elapsed,.001,31622400),moving=num(v.moving,0,elapsed??31622400);
  check(distance>0||elapsed>0,'Enter a distance or a duration.');
  const points=v.points??[];
  check(Array.isArray(points)&&points.length<=7500&&points.length!==1,'Expected a summary or a trace of up to 7,500 points.');
  const timed=points[0]?.[3]!=null;
  let d=0,t=0;
  const trace=points.map(p=>{
    check(Array.isArray(p)&&p.length>=5&&p.length<=8&&(p[3]!=null)===timed,'Invalid GPS track.');
    t=num(p[3],t,elapsed??31622400,timed);d=num(p[4],d,distance+.1,true);
    return [num(p[0],-90,90,true),num(p[1],-180,180,true),num(p[2],-600,9500),t,d,num(p[5],15,255),num(p[6],0,5000),num(p[7],0,300)]
  });
  check(!timed||elapsed>0&&t>trace[0][3],'Check ride timing.');
  check(!trace.length||Math.abs(distance-d)<1&&trace[0][4]<1,'Check track distance.');
  check(start||trace.length||source==='CSV','Enter a ride date.');
  const recorded=v.recorded===true&&trace.length>0&&!elapsed&&['TCX','FIT'].includes(source)?1:0;
  const preview=previewPoints(trace);
  const config=setup(v.setup);
  if(source==='Manual')check(elapsed>0 && (config.stops??0)*60<=elapsed,'Check elapsed and stopped time.');
  if(!config.bike&&v.bike)config.bike=str(v.bike);
  return {title,start,distance,elapsed,recorded,moving:source==='Manual'?(config.stops!=null?elapsed-config.stops*60:null):moving,gain:num(v.gain,0,1e6),source,hr:num(v.hr,15,255),power:num(v.power,0,5000),cadence:num(v.cadence,0,300),temp:num(v.temp,-80,80),pointCount:trace.length,timed:timed?1:0,preview:JSON.stringify(preview),setup:JSON.stringify(config),points:JSON.stringify(trace)}
}
// Keep the thumbnail bounded. A move marker survives even when an entire
// short segment falls between sampled points.
function previewPoints(trace){
  const step=Math.max(1,Math.ceil(trace.length/55)),preview=[];
  let move=false;
  for(let i=0;i<trace.length;i++){
    if(i&&isTrackGap(trace[i-1],trace[i]))move=true;
    if(i%step&&i!==trace.length-1)continue;
    const p=trace[i],sample=[+p[0].toFixed(5),+p[1].toFixed(5)];
    if(move)sample.push(1);
    preview.push(sample);move=false
  }
  return preview
}
async function body(req,max=1500000){
  check(req.headers.get('Content-Type')?.split(';')[0].toLowerCase()==='application/json','Only JSON is accepted.');
  if(!req.body||Number(req.headers.get('Content-Length'))>max)throw new Invalid('Choose a smaller selection.',413);
  const reader=req.body.getReader(),decoder=new TextDecoder();
  let data='',size=0;
  while(true){
    const {done,value}=await reader.read();if(done)break;
    if((size+=value.length)>max){await reader.cancel();throw new Invalid('Choose a smaller selection.',413)}
    data+=decoder.decode(value,{stream:true})
  }
  try{const x=JSON.parse(data+decoder.decode());if(object(x))return x}catch{}
  throw new Invalid('Invalid request.')
}
async function goalAPI(db,owner,req){
  if(req.method==='GET'){
    const row=await db.prepare('SELECT seconds FROM rider_goals WHERE owner=?').bind(owner).first();
    return reply({seconds:row?.seconds??null})
  }
  if(req.method==='DELETE'){
    await db.prepare('DELETE FROM rider_goals WHERE owner=?').bind(owner).run();
    return reply({seconds:null})
  }
  if(req.method!=='PUT')throw new Invalid('Unsupported action.',405);
  const {seconds}=await body(req);
  check(Number.isInteger(seconds)&&seconds>=600&&seconds<=86400,'Enter whole seconds between 600 and 86,400.');
  await db.prepare('INSERT INTO rider_goals(owner,seconds) VALUES (?,?) ON CONFLICT(owner) DO UPDATE SET seconds=excluded.seconds')
    .bind(owner,seconds).run();
  return reply({seconds})
}
// Only these fields can cross the owner boundary. The opaque request ID
// identifies a suggestion, never a rider, ride, journal entry or equipment.
const requestFields='id,title,area,note,created,status';
function suggestionText(value,limit,required=true){
  check(typeof value==='string'&&!/[\p{Cs}]/u.test(value),'Enter plain text for each field.');
  const text=str(value.normalize('NFC').replace(/\p{Cf}/gu,''),limit,required).replace(/\s+/g,' ');
  // Guard against common accidental pastes. Free text is not anonymized.
  const link=/@|:\/\/|\b(?:www\.|mailto:|geo:)|(?:^|\s)(?:[a-z0-9-]+\.)+[a-z]{2,}\b/i;
  const coordinates=/\d{1,3}\.\d+\s*°?\s*[NS]?\s*[,;/\s]\s*[-+]?\d{1,3}\.\d+/i;
  check(!link.test(text)&&!coordinates.test(text),'Leave out contact details, links and exact coordinates.');
  return text
}
async function requestsAPI(db,owner,req,path,review){
  const enabled=review.enabled===true,admin=enabled&&review.admin===true;
  const match=path.match(/^\/api\/requests(?:\/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}))?$/);
  if(!match)throw new Invalid('Request not found.',404);
  const id=match[1],method=req.method;
  const found=row=>{if(!row)throw new Invalid('Request not found.',404);return row};
  const select='SELECT '+requestFields+' FROM course_requests',sort=' ORDER BY created DESC,id';
  if(method==='GET'){
    if(id)return reply(found(await db.prepare(select+' WHERE owner=? AND id=?').bind(owner,id).first()));
    const {results:items}=await db.prepare(select+' WHERE owner=?'+sort).bind(owner).all();
    const queue=admin?(await db.prepare(select+sort).bind().all()).results:[];
    return reply({admin,enabled,items,queue})
  }
  if(id&&method==='DELETE'){
    const result=await db.prepare('DELETE FROM course_requests WHERE owner=? AND id=?').bind(owner,id).run();
    found(result.meta.changes);
    return reply({deleted:true})
  }
  if(id&&method==='PATCH'){
    if(!admin)throw new Invalid('Request not found.',404);
    const data=await body(req,8192);
    check(Object.keys(data).length===1&&['submitted','reviewing','planned','built'].includes(data.status),'Choose a review status.');
    return reply(found(await db.prepare('UPDATE course_requests SET status=? WHERE id=? RETURNING '+requestFields)
      .bind(data.status,id).first()))
  }
  if(id||method!=='POST')throw new Invalid('Unsupported action.',405);
  if(!enabled)throw new Invalid('New requests are paused until a course reviewer is configured.',503);
  const data=await body(req,8192);
  check(Object.keys(data).every(k=>['title','area','note','consent'].includes(k)),'Send only the course name, general area, note and consent.');
  check(data.consent===true,'Confirm that you want to share this request with the course manager.');
  const title=suggestionText(data.title,100),area=suggestionText(data.area,100),note=suggestionText(data.note===undefined?'':data.note,400,false);
  const fingerprint=await digest(JSON.stringify([title,area].map(s=>s.normalize('NFKC').toLowerCase())));
  // Check the cap and reserve the owner-specific duplicate key in one write.
  const inserted=await db.prepare('INSERT INTO course_requests(id,owner,fingerprint,title,area,note,created) '+
    'SELECT ?,?,?,?,?,?,? WHERE (SELECT count(*) FROM course_requests WHERE owner=?)<20 '+
    'ON CONFLICT(owner,fingerprint) DO NOTHING RETURNING '+requestFields)
    .bind(crypto.randomUUID(),owner,fingerprint,title,area,note,Date.now(),owner).first();
  if(inserted)return reply(inserted,201);
  const duplicate=await db.prepare('SELECT 1 FROM course_requests WHERE owner=? AND fingerprint=?').bind(owner,fingerprint).first();
  if(duplicate)throw new Invalid('You already requested this course in this area.',409);
  throw new Invalid('You can keep up to 20 requests. Delete one before adding another.',429)
}
const summary='id,title,start,distance,elapsed,moving,gain,source,hr,power,cadence,temp,pointCount,timed,recorded,preview,setup,version';
function unpack(r){
  if(!r)throw new Invalid('Record not found.',404);
  if('recorded' in r)r.recorded=!!r.recorded;
  for(let k of ['preview','points','setup'])if(r[k]!=null)r[k]=JSON.parse(r[k]);
  return r
}
// The unique index protects new writes, including concurrent saves. Old rows
// have no key until edited and may already contain equivalent names.
async function legacyNameTaken(stmt,target,id){
  const limit=250;
  let after='';
  while(true){
    const {results}=await stmt('SELECT id,name FROM bikes WHERE owner=? AND nameKey IS NULL AND id>? ORDER BY id LIMIT ?',after,limit).all();
    if(results.some(row=>row.id!==id&&garageKey(row.name)===target))return true;
    if(results.length<limit)return false;
    after=results.at(-1).id
  }
}
async function saveBike(db,owner,stmt,id,x,name,config){
  const normalized=garageKey(name);
  const conflict=()=>{
    if(!id&&x.restore===true)return reply({status:'duplicate'});
    throw new Invalid('A setup already has this name. Choose a different name.',409)
  };
  if(await legacyNameTaken(stmt,normalized,id))return conflict();
  if(!id){
    const key=crypto.randomUUID();
    const inserted=await stmt('INSERT INTO bikes(owner,id,name,nameKey,setup) VALUES (?,?,?,?,?) ON CONFLICT(owner,nameKey) DO NOTHING',
      key,name,normalized,config).run();
    return inserted.meta.changes?reply({id:key},201):conflict()
  }
  const version=num(x.version,1,1e10,true);
  const row=await db.prepare('UPDATE OR IGNORE bikes SET name=?,nameKey=?,setup=?,version=version+1 WHERE owner=? AND id=? AND version=? RETURNING id,version')
    .bind(name,normalized,config,owner,id,version).first();
  if(row)return reply(row);
  if(await stmt('SELECT id FROM bikes WHERE owner=? AND id=? AND version=?',id,version).first())return conflict();
  throw new Invalid('Record missing or changed. Refresh before editing.',409)
}
async function libraryAPI(db,owner,req,url){
  const m=url.pathname.match(/^\/api\/(rides|bikes)(?:\/([a-f\d-]{36}))?$/);
  if(!m)throw new Invalid('Not found.',404);
  const [,table,id]=m, bike=table==='bikes',method=req.method;
  const stmt=(sql,...p)=>db.prepare(sql).bind(owner,...p);
  const select=bike?'id,name,setup,version':summary+(id?',points':'');
  if(method==='GET'){
    if(id)return reply(unpack(await stmt('SELECT '+select+' FROM '+table+' WHERE owner=? AND id=?',id).first()));
    const offset=Number(url.searchParams.get('offset')||0);
    check(Number.isSafeInteger(offset)&&offset>=0,'Invalid position.');
    const {results}=await stmt('SELECT '+select+' FROM '+table+' WHERE owner=? ORDER BY '+(bike?'name COLLATE NOCASE,id':'start DESC,created DESC,id')+' LIMIT 151 OFFSET ?',offset).all();
    return reply({items:results.slice(0,150).map(unpack),more:results.length>150})
  }
  if(id&&method==='DELETE'){
    const version=Number(url.searchParams.get('version'));
    const r=await stmt('DELETE FROM '+table+' WHERE owner=? AND id=? AND version=?',id,version).run();
    if(!r.meta.changes)throw new Invalid('Record missing or changed. Refresh before deleting.',404);
    return reply({deleted:true})
  }
  if(!(id?method==='PATCH':method==='POST'))throw new Invalid('Unsupported action.',405);
  const x=await body(req);
  if(id||bike){
    const name=str(bike?x.name:x.title,120,true),config=JSON.stringify(setup(x.setup));
    if(bike)return saveBike(db,owner,stmt,id,x,name,config);
    const version=num(x.version,1,1e10,true);
    let moving='',values=[];
    const prev=await stmt('SELECT source,elapsed FROM rides WHERE owner=? AND id=? AND version=?',id,version).first();
    if(prev?.source==='Manual'){
      const stops=JSON.parse(config).stops;
      check((stops??0)*60<=prev.elapsed,'Time stopped cannot exceed elapsed time.');
      moving='moving=?, ';values=[stops==null?null:prev.elapsed-stops*60]
    }
    const row=await db.prepare('UPDATE rides SET title=?, setup=?, '+moving+'version=version+1 WHERE owner=? AND id=? AND version=? RETURNING id,version').bind(name,config,...values,owner,id,version).first();
    if(!row)throw new Invalid('Record missing or changed. Refresh before editing.',409);
    return reply(row)
  }
  check(Array.isArray(x.items)&&x.items.length>0&&x.items.length<=20,'Save up to 20 rides at a time.');
  const result=[];
  for(const item of x.items){
    try{result.push(await insertRide(db,owner,validate(item),x.restore===true,item.preset===true))}
    catch(e){if(e instanceof Invalid)result.push({status:'skipped',error:e.message});else throw e}
  }
  return reply({result},201)
}
// Never replace a rider's own snapshot or mix equipment from different bikes.
// A Garage import only supplies missing equipment. Conditions and notes stay put.
const equipmentFields=['bike','tires','frontPsi','rearPsi','bikeKg','weightKg','kitKg','watts','crr','suspension','frontTravel','rearTravel'];
function fillEquipment(previous,incoming){
  const saved=JSON.parse(previous),values=JSON.parse(incoming);
  const fields=equipmentFields.filter(k=>values[k]!=null);
  let added=0;
  if(!saved.bike)for(const key of fields){
    if(saved[key]!=null)continue;
    saved[key]=values[key];added++
  }
  return {setup:JSON.stringify(saved),equipment:!added?'skipped':added===fields.length?'applied':'partial'}
}
async function insertRide(db,owner,r,restore=false,preset=false){
  // A timed activity normally shares a start across exports. Allow nearby
  // starts only when both distance and duration agree within a tight band.
  // Preview move markers are for drawing only. Keep the coordinate-only
  // fingerprint so reimporting a pre-migration course still finds the original.
  const identity=r.start
    ? [r.start,Math.round(r.distance/25),Math.round((r.elapsed||0)/15)]
    : [Math.round(r.distance),JSON.stringify(JSON.parse(r.preview).map(([lat,lon])=>[lat,lon])),
       r.elapsed,r.recorded?'recorded':r.pointCount?null:r.title];
  const fingerprint=await digest(JSON.stringify(identity));
  const query=r.start?'(fingerprint=? OR (start BETWEEN ? AND ? AND ABS(distance-?)<=? AND (elapsed IS NULL OR ? IS NULL OR ABS(elapsed-?)<=?)))':'fingerprint=?';
  const iso=offset=>new Date(Date.parse(r.start)+offset).toISOString();
  const params=r.start?[fingerprint,iso(-60000),iso(60000),r.distance,Math.max(30,r.distance*.035),r.elapsed,r.elapsed,Math.max(45,r.elapsed*.04)]:[fingerprint];
  let existing=await db.prepare('SELECT id,pointCount,timed,recorded,setup,version FROM rides WHERE owner=? AND '+query+' ORDER BY timed DESC,pointCount DESC LIMIT 1').bind(owner,...params).first();
  if(existing){
    if(restore)return {id:existing.id,status:'duplicate'};
    const addTrack=(!existing.pointCount&&r.pointCount)||(r.timed&&!existing.timed);
    const addClock=existing.recorded&&r.elapsed!=null;
    if(addTrack||addClock){
      const {setup,equipment}=fillEquipment(existing.setup,r.setup);
      // A later summary can supply a clock without replacing the saved track
      // or rescaling its distance. Never invent per-point times.
      const track=addTrack?'points=?,pointCount=?,preview=?,timed=?,source=?,distance=?,':'';
      const values=addTrack?[r.points,r.pointCount,r.preview,r.timed,r.source,r.distance]:[];
      const updated=await db.prepare('UPDATE rides SET '+track+
        'recorded=CASE WHEN COALESCE(?,elapsed) IS NULL THEN ? ELSE 0 END,setup=?,elapsed=COALESCE(?,elapsed),moving=COALESCE(?,moving),'+
        'gain=COALESCE(?,gain),hr=COALESCE(?,hr),power=COALESCE(?,power),cadence=COALESCE(?,cadence),temp=COALESCE(?,temp),'+
        'version=version+1 WHERE owner=? AND id=? AND version=?')
        .bind(...values,r.elapsed,r.recorded,setup,r.elapsed,r.moving,r.gain,r.hr,r.power,r.cadence,r.temp,owner,existing.id,existing.version).run();
      if(updated.meta.changes)return {id:existing.id,status:'upgraded',...(preset?{equipment}:{})};
      return {status:'skipped',error:'This ride changed during import. Review it and retry.'}
    }
    return {id:existing.id,status:'duplicate'}
  }
  const key=crypto.randomUUID();
  const values={owner,id:key,fingerprint,...r,created:Date.now()};
  const sql='INSERT OR IGNORE INTO rides('+Object.keys(values).join(',')+') SELECT '+Object.keys(values).map(()=>'?').join(',')+' WHERE NOT EXISTS (SELECT 1 FROM rides WHERE owner=? AND '+query+')';
  const inserted=await db.prepare(sql).bind(...Object.values(values),owner,...params).run();
  return inserted.meta.changes?{id:key,status:'added'}:{status:'duplicate'}
}
