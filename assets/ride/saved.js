import {api} from '/lab/session.js';
const params=new URL(location.href).searchParams,id=params.get('ride'),other=params.get('against');
const valid=x=>/^[a-f0-9-]{36}$/.test(x);
const personal=new URLSearchParams(location.hash.slice(1)).get('personal')==='1';
function warning(text){
  const el=document.createElement('div');el.className='pace-warning';el.textContent=text+' ';
  const back=document.createElement('a');back.href='/library';back.textContent='My rides';el.append(back);
  const close=document.createElement('button');close.textContent='Dismiss';close.onclick=()=>el.remove();
  el.append(' ',close);document.body.append(el)
}
async function load(){
  const goal=api('goal').catch(()=>null);
  if(id||other){
    try{
      if(id&&!valid(id))throw Error();
      const ride=id?await api('rides/'+id):null;
      let reference=null;
      if(other&&other!==id){
        try{
          if(!valid(other))throw Error();
          reference=libraryPace(await api('rides/'+other),course)
        }catch{warning('The comparison lap could not be matched. Using the route estimate.')}
      }
      if(ride||reference)window.useStoredPace(ride,reference)
    }catch{warning('This ride could not be matched. Showing estimated pace.')}
  }
  const seconds=(await goal)?.seconds;
  if(seconds)window.savedGoal(seconds);
  else if(personal)warning('No saved goal is available. Set one in Insights.')
}
load()
