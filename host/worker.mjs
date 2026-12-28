import {accessConfig,verifier} from './access.mjs';
import {dispatch,redirect,respond} from './dispatch.mjs';

export function createWorker(fetchKeys){
  const verify=verifier(fetchKeys);
  return {
    async fetch(request,env){
      const config=accessConfig(env);
      if(!config||typeof env.DB?.prepare!=='function')return respond('Authentication or database unavailable.',503);
      const url=new URL(request.url);
      if(url.protocol!=='https:'||url.host!==config.host)return respond('Unknown host.',403);
      let rider;
      try{rider=await verify(request.headers.get('Cf-Access-Jwt-Assertion'),config)}
      catch{return respond('Sign in through Cloudflare Access.',401)}
      if(url.pathname==='/login')return redirect('/');
      if(url.pathname==='/logout')return redirect('/cdn-cgi/access/logout');
      return dispatch(request,env,rider);
    }
  };
}
export default createWorker((url,options)=>fetch(url,options));
