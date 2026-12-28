import {api} from '/lab/session.js';
const id=new URL(location.href).searchParams.get('ride');
if(id){
  try{
    if(!/^[a-f0-9-]{36}$/.test(id))throw Error();
    const ride=await api('rides/'+id);
    window.useStoredPace(ride);
  }catch{
    const message=document.createElement('div');message.className='pace-warning';
    message.textContent='This ride could not be matched. Showing the estimated pace. ';
    const back=document.createElement('a');back.href='/library';back.textContent='My rides';message.append(back);document.body.append(message)
  }
}
