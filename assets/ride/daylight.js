// Pacific wall time, independent of the viewer's device zone. SunCalc is local.
(function(){
  const zone='America/Los_Angeles',lat=33.89,lon=-117.95;
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const display=new Intl.DateTimeFormat('en-US',{timeZone:zone,hour:'numeric',minute:'2-digit'});
  const stamp=ms=>{
    const v=Object.fromEntries(parts.formatToParts(new Date(ms)).map(p=>[p.type,p.value]));
    return v.year+'-'+v.month+'-'+v.day+'T'+v.hour+':'+v.minute
  };
  function parse(local){
    if(!/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(local))return null;
    const utc=Date.parse(local+'Z');
    if(!Number.isFinite(utc))return null;
    for(const hours of [7,8]){
      const v=utc+hours*3600000;
      if(stamp(v)===local)return v
    }
    return null
  }
  function day(local=stamp(Date.now()).slice(0,10)){
    const noon=parse(local+'T12:00');
    if(!noon)return null;
    const {sunrise,sunset,solarNoon}=window.SunCalc.getTimes(new Date(noon),lat,lon);
    return {local,rise:+sunrise,set:+sunset,noon:+solarNoon}
  }
  function preset(name,local){
    const e=day(local)||day();
    return stamp(name==='gold'?e.set-49*60000:name==='noon'?e.noon:e.rise+73*60000)
  }
  function forecast(when,seconds){
    const start=typeof when==='number'?new Date(when).getTime():parse(when);
    if(!Number.isFinite(start)||!Number.isFinite(seconds)||seconds<0)return null;
    const e=day(stamp(start).slice(0,10)),finish=start+seconds*1000;
    if(!e)return null;
    const remaining=Math.round((e.set-finish)/60000),dark=start<e.rise;
    return {...e,start,finish,remaining,dark,note:(dark?'Starts before sunrise. ':'')+
      (remaining===0?'Return at sunset':(Math.abs(remaining)>=60?Math.floor(Math.abs(remaining)/60)+'h '+Math.abs(remaining)%60+'m ':Math.abs(remaining)+' min ')+(remaining>0?'before':'after')+' sunset')}
  }
  const sun=ms=>window.SunCalc.getPosition(new Date(ms),lat,lon);
  window.LoopLight={parse,stamp,day,preset,forecast,sun,clock:ms=>display.format(new Date(ms))}
})();
