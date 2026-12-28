import {accessConfig,verifier,AccessKeysUnavailable} from './access.mjs';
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
      catch(error){
        if(error instanceof AccessKeysUnavailable)
          return respond('Sign-in temporarily unavailable. Retry in a few seconds.',503,{'Retry-After':'5'});
        return respond('Sign in through Cloudflare Access.',401);
      }
      if(url.pathname==='/login')return redirect('/');
      if(url.pathname==='/logout')return redirect('/cdn-cgi/access/logout');
      // Only the signed Access claim and a single server-side setting count.
      const reviewer=typeof env.COURSE_ADMIN_EMAIL==='string'?env.COURSE_ADMIN_EMAIL.trim().toLowerCase():'';
      const enabled=reviewer.length<=254&&/^[^@,;\s<>]+@[^@,;\s<>]+\.[^@,;\s<>.]+$/.test(reviewer);
      return dispatch(request,env,rider,{enabled,admin:enabled&&reviewer===rider.email.toLowerCase()});
    }
  };
}
export default createWorker((url,options)=>fetch(url,options));
