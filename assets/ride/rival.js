// Shared by the pace marker and the rider in the scene. All distances here
// are on the mapped course. LoopGhost owns projection into the illustration.
(function(){
  const uncertain=(pace,d)=>(pace.activity??pace).uncertain?.some(([a,b])=>a<=d&&d<=b);

  function frame({target,pace,d,t,course}={}){
    if(!pace||!course||!window.LoopGhost?.sample||typeof target?.atTime!=='function'||
       !Number.isFinite(t)||t<0||!Number.isFinite(d)||d<0||d>course.total)return null;
    // The time comparison at the current marker needs a reliable match on
    // both tracks. The reference can also be in a gap at its own position.
    if(uncertain(pace,d)||uncertain(target,d))return null;
    const kind=target.kind==='EST'||target.ratio!=null?'goal':'ride';
    // targetPace already scales its clock and speed. Pass elapsed seconds
    // through unchanged, including stationary intervals and paused seeks.
    const sample=window.LoopGhost.sample(target,t,d,course,kind);
    return sample&&!uncertain(target,sample.d)?sample:null
  }

  // Saved starts are instants. A date alone or a device-local wall time
  // cannot reliably place the sun in Fullerton.
  function localStart(start,light){
    if(typeof start!=='string'||!light?.stamp||!light.parse)return null;
    const match=/^(\d{4}-\d\d-\d\d)T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(start);
    if(!match)return null;
    const ms=Date.parse(start);
    // Date.parse can normalize e.g. February 30 to a day in March.
    if(!Number.isFinite(ms)||new Date(match[1]+'T00:00:00Z').toISOString().slice(0,10)!==match[1])return null;
    const local=light.stamp(ms);
    return Number.isFinite(light.parse(local))?local:null
  }

  // Mirror the options and mph range in the ride setup editor. These
  // optional display hints never modify the recorded track or its timing.
  const weatherOptions=['Sunny','Overcast','Fog','Rain','Windy','Snow'];
  const surfaces=['Hardpack','Loose dirt','Paved','Mixed','Gravel','Muddy','Sand'];
  function conditions(ride,light=window.LoopLight){
    const {weather,wind,surface}=ride?.setup??{};
    return {
      when:localStart(ride?.start,light),
      weather:weatherOptions.includes(weather)?weather:null,
      wind:Number.isFinite(wind)&&wind>=0&&wind<=200?wind:null,
      surface:surfaces.includes(surface)?surface:null
    }
  }

  window.LoopRival={frame,conditions}
})();
