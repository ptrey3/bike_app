const view=document.querySelector('meta[name="viewer"]').content;
let leaving=false;
function lock(){
  if(leaving)return;
  leaving=true;
  document.body.replaceChildren();
  location.replace('/')
}
export async function api(path,method='GET',body){
  const res=await fetch('/api/'+path,{method,credentials:'same-origin',cache:'no-store',headers:{'X-Rider-View':view,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
  if(res.status===401||res.status===403){lock();throw Error('Sign in again.')}
  if(!res.headers.get('Content-Type')?.includes('application/json'))throw Error('Your session has changed. Reload to sign in.');
  const value=await res.json();
  if(!res.ok)throw Error(value.error||'Could not open your library.');
  return value
}
let retry;
async function resume(){
  if(leaving||document.hidden)return;
  try{
    await api('me');
    if(leaving||document.hidden)return;
    retry?.remove();retry=null;
    document.documentElement.style.visibility=''
  }catch{
    if(leaving||document.hidden||retry)return;
    retry=document.createElement('dialog');
    retry.style.cssText='visibility:visible;max-width:90vw;padding:24px;font:16px sans-serif;background:#16201d;color:white;border-radius:14px';
    retry.textContent='Could not verify your session. ';
    const button=document.createElement('button');button.textContent='Retry';button.onclick=resume;
    button.style.cssText='padding:12px;color:#111;background:#dbf95d;border-radius:20px';
    retry.append(button);document.body.append(retry);retry.oncancel=e=>e.preventDefault();retry.showModal()
  }
}
window.addEventListener('online',()=>{if(retry)resume()});
window.addEventListener('pageshow',e=>{if(e.persisted)resume()});
window.addEventListener('pagehide',()=>{document.documentElement.style.visibility='hidden'});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)document.documentElement.style.visibility='hidden';else resume()
});
