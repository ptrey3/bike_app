// Shared transport boundary. Only a host adapter supplies a verified rider.
// The authenticated handler is never the public Worker entry point.
import {fetchRide} from '../worker/server.js';
import {pages,loginFiles} from '../build/pages.js';
const headers={
  'Cache-Control':'private, no-store, max-age=0',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'X-Frame-Options':'DENY'
};
export function respond(body,status=200,extra={}){
  return new Response(body,{status,headers:{...headers,'Content-Type':'text/plain; charset=utf-8',...extra}});
}
export function redirect(path,extra={}){
  return respond(null,303,{Location:path,...extra});
}
export async function dispatch(request,env,rider,courseAdmin=false){
  const path=new URL(request.url).pathname;
  const asset=loginFiles[path];
  if(asset&&['GET','HEAD'].includes(request.method)){
    const bytes=request.method==='HEAD'?null:Uint8Array.from(atob(asset[1]),x=>x.charCodeAt(0));
    return respond(bytes,200,{'Content-Type':asset[0]});
  }
  // Preserve the original origin checks and viewer binding while dropping
  // every caller-supplied credential, internal identity and forwarding header.
  const clean=new Headers();
  for(const name of ['Origin','Sec-Fetch-Site','Content-Type','Content-Length','X-Rider-View']){
    if(request.headers.has(name))clean.set(name,request.headers.get(name));
  }
  if(rider){
    clean.set('x-internal-rider-id',rider.id);
    clean.set('x-internal-rider-email',rider.email);
  }
  const result=await fetchRide(new Request(request,{headers:clean}),{DB:env.DB},pages,courseAdmin===true);
  const out=new Headers(result.headers);
  for(const [name,value] of Object.entries(headers))out.set(name,value);
  if(path.endsWith('.svg')&&result.headers.get('Content-Type')?.startsWith('text/plain')&&result.ok)
    out.set('Content-Type','image/svg+xml');
  return new Response(request.method==='HEAD'?null:result.body,{status:result.status,headers:out});
}
