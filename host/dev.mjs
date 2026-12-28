// Local demo only. This module is absent from the production Worker graph.
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,randomUUID} from 'node:crypto';
import {readFileSync,readdirSync,mkdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {dispatch,redirect,respond} from './dispatch.mjs';

const migrations=new URL('../drizzle/',import.meta.url);
const profiles=['A','B'];
const chooser='<!doctype html><html lang="en"><head><meta charset="utf-8">'+
  '<meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<title>Local demo · Fullerton Loop</title><link rel="stylesheet" href="/login.css">'+
  '<style>button{font:inherit;font-weight:700;color:#101916;background:#d1fc46;padding:.8rem 1.3rem;border:0;border-radius:2rem;margin:1.2rem .5rem 0 0;cursor:pointer}h1{white-space:normal}form{margin-bottom:1rem}</style></head>'+
  '<body><main><header><img src="/ride/mark.svg" alt=""> FULLERTON LOOP</header><section>'+
  '<p>LOCAL DEMO</p><h1>Choose a rider</h1><div>Anyone using this computer can open either demo library. Use only synthetic activities.</div>'+
  '<form method="post" action="/login">'+profiles.map(id=>'<button name="profile" value="'+id+'">Rider '+id+'</button>').join('')+
  '</form><small>Rider A reviews course requests. Saved locally in SQLite. No cloud sign-in.</small></section></main></body></html>';

function setup(db){
  db.exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS demo_migrations (name TEXT PRIMARY KEY)');
  const applied=db.prepare('SELECT 1 FROM demo_migrations WHERE name=?');
  for(const f of readdirSync(migrations).filter(n=>/^\d+_[\w-]+\.sql$/.test(n)).sort()){
    if(applied.get(f))continue;
    db.exec('BEGIN IMMEDIATE');
    try{
      db.exec(readFileSync(new URL(f,migrations),'utf8').replaceAll('--> statement-breakpoint',''));
      db.prepare('INSERT INTO demo_migrations VALUES (?)').run(f);
      db.exec('COMMIT');
    }catch(e){db.exec('ROLLBACK');throw e}
  }
  db.exec('CREATE TABLE IF NOT EXISTS demo_riders (profile TEXT PRIMARY KEY, subject TEXT UNIQUE NOT NULL)');
  const riders=new Map();
  for(const profile of profiles){
    db.prepare('INSERT OR IGNORE INTO demo_riders VALUES (?,?)').run(profile,randomUUID());
    const {subject}=db.prepare('SELECT subject FROM demo_riders WHERE profile=?').get(profile);
    riders.set(profile,{id:'local:'+subject,email:'demo-'+profile.toLowerCase()+'@example.invalid'});
  }
  // D1 subset used by the authenticated handler.
  const DB={prepare(sql){
    const q=db.prepare(sql);
    return {bind(...values){return {
      first:()=>q.get(...values)??null,
      all:()=>({results:q.all(...values)}),
      run:()=>({meta:q.run(...values)})
    }}};
  }};
  return {DB,riders};
}

export async function startLocal({port=0,database=':memory:'}={}){
  if(!Number.isSafeInteger(port)||port<0||port>65535)throw Error('Use a valid port.');
  const sqlite=new DatabaseSync(database);
  const {DB,riders}=setup(sqlite),sessions=new Map();
  let origin;
  const ttl=12*3600;
  const cookie=(token,seconds)=>'loop_demo='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+seconds;
  async function handle(req){
    if(req.headers.host!==new URL(origin).host||!/^\/(?!\/)/.test(req.url)||req.url.includes('\\'))
      return respond('Loopback host required.',403);
    const url=new URL(req.url,origin),method=req.method;
    // A terminal or README link can be a cross-site top-level navigation.
    // Always return the public gate for this first GET. Never read a session.
    if(url.origin===origin && method==='GET' && url.pathname==='/' &&
       ['cross-site','same-site'].includes(req.headers['sec-fetch-site'])){
      return dispatch(new Request(origin+'/'),{DB},null);
    }
    if(url.origin!==origin||req.headers.origin&&req.headers.origin!==origin||
      ['cross-site','same-site'].includes(req.headers['sec-fetch-site']))return respond('Local requests only.',403);
    if(!['GET','HEAD'].includes(method)&&req.headers.origin!==origin)return respond('Same origin required.',403);
    const token=req.headers.cookie?.match(/(?:^|;\s*)loop_demo=([a-f0-9]{64})(?:;|$)/)?.[1];
    const now=Date.now();
    for(const [key,session] of sessions)if(session.until<=now)sessions.delete(key);
    const rider=sessions.get(token)?.rider;
    if(url.pathname==='/logout'){
      sessions.delete(token);
      return redirect('/',{'Set-Cookie':cookie('',0)});
    }
    if(url.pathname==='/login'&&method==='GET')return respond(chooser,200,{
      'Content-Type':'text/html; charset=utf-8',
      // A same-origin POST form needs its browser Origin header preserved.
      'Referrer-Policy':'same-origin',
      'Content-Security-Policy':"default-src 'self'; script-src 'none'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
    });
    const chunks=[];
    if(!['GET','HEAD'].includes(method)){
      const max=url.pathname==='/login'?128:/^\/api\/requests(?:\/|$)/.test(url.pathname)?8192:1500000;
      let size=0;
      if(Number(req.headers['content-length'])>max)return respond('Request too large.',413);
      for await(const chunk of req.iterator({destroyOnReturn:false})){
        size+=chunk.length;
        if(size>max){req.resume();return respond('Request too large.',413)}
        chunks.push(chunk);
      }
    }
    if(url.pathname==='/login'){
      if(method!=='POST'||req.headers['content-type']?.split(';')[0]!=='application/x-www-form-urlencoded')
        return respond('Use the rider chooser.',405);
      const profile=new URLSearchParams(Buffer.concat(chunks).toString()).get('profile');
      if(!riders.has(profile))return respond('Unknown demo rider.',400);
      sessions.delete(token);
      while(sessions.size>=100)sessions.delete(sessions.keys().next().value);
      const key=randomBytes(32).toString('hex');
      sessions.set(key,{rider:riders.get(profile),until:now+ttl*1000});
      return redirect('/',{'Set-Cookie':cookie(key,ttl)});
    }
    const headers=new Headers();
    for(const [k,v] of Object.entries(req.headers))if(typeof v==='string')headers.set(k,v);
    const result=await dispatch(new Request(url,{method,headers,body:chunks.length?Buffer.concat(chunks):undefined}),{DB},rider,{enabled:true,admin:rider===riders.get('A')});
    if(rider===riders.get('B')&&url.pathname==='/insights'&&method==='GET'&&result.ok){
      const page=await result.text();
      return new Response(page.replace('<head>','<head><meta name="examples-local" content="synthetic">'),{headers:result.headers});
    }
    return result;
  }
  const server=createServer(async(req,res)=>{
    try{
      const response=await handle(req);
      const bytes=Buffer.from(await response.arrayBuffer());
      res.writeHead(response.status,Object.fromEntries(response.headers));
      res.end(req.method==='HEAD'?undefined:bytes);
    }catch{
      res.writeHead(500,{'Cache-Control':'no-store'});
      res.end('Local request failed.');
    }
  });
  server.on('close',()=>{sessions.clear();sqlite.close()});
  await new Promise((resolve,reject)=>{
    server.once('error',reject);
    server.listen(port,'127.0.0.1',resolve);
  });
  origin='http://127.0.0.1:'+server.address().port;
  return {server,origin,close:()=>new Promise((resolve,reject)=>{
    server.close(e=>e?reject(e):resolve());server.closeAllConnections();
  })};
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const dir=new URL('../.local/',import.meta.url);
  mkdirSync(dir,{recursive:true,mode:0o700});
  const {origin}=await startLocal({port:Number(process.env.PORT??4173),database:fileURLToPath(new URL('demo.sqlite',dir))});
  console.log('Local demo only. Use synthetic data. Open '+origin);
}
