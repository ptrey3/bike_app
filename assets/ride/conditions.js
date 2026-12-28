// All trail conditions and replay controls are local to this tab. A saved
// start is an instant. Keep it even in the repeated autumn clock hour.
function rideConditions({getStart,lights,show,update,course}){
  const $=id=>document.getElementById(id),L=LoopLight;
  const hash=new URLSearchParams(location.hash.slice(1));
  const types={clear:'Clear',overcast:'Cloudy',fog:'Fog',rain:'Rain'};
  const initialStart=getStart(),startWind=Number(hash.get('wind'));
  const initialWind=Number.isFinite(startWind)?Math.min(25,Math.abs(startWind)):0;
  const initialDirection=startWind<0?'tail':initialWind?'head':'west';
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let quiet=motion.matches,saved=null,instant=null,weather='clear',wind=initialWind,direction=initialDirection;
  let lastStamp='',cachedTime;
  motion.addEventListener?.('change',e=>{quiet=e.matches;update()});
  // A wall-clock field alone loses seconds and cannot distinguish both 1 AMs.
  // The guide, sun and scene all read this same start.
  function departure(){
    if(instant!=null)return instant;
    const stamp=getStart();
    if(lastStamp!==stamp){lastStamp=stamp;cachedTime=L.parse(stamp)}
    return cachedTime
  }
  function select(data){
    weather=({Overcast:'overcast',Fog:'fog',Rain:'rain',Snow:'overcast'})[data?.weather]||'clear';
    wind=data?data.wind??(data.weather==='Windy'?14:0):initialWind;
    direction=data?({Headwind:'head',Tailwind:'tail',Crosswind:'cross'})[data.direction]||'west':initialDirection;
    instant=data?.when?data.ms:null;
    lights(data?.when??initialStart)
  }
  function recorded(ride){
    saved=ride?{...LoopRival.conditions(ride,L),ms:Date.parse(ride.start),direction:ride.setup?.windDir}:null;
    select(saved)
  }
  function open(){
    const start=getStart();
    const stamp=saved?.when?L.clock(saved.ms)+' PT':'No logged start';
    const caption=saved?[stamp,saved.weather,saved.wind!=null?saved.wind+' mph':null,saved.surface].filter(Boolean).join(' · '):'';
    show('guidePanel weatherPanel','Time and weather',
      '<div class="lightOptions">'+[['morning','Morning'],['noon','Midday'],['gold','Golden hour']].map(([v,n])=>'<button data-clock="'+v+'">'+n+'</button>').join('')+'</div>'+
      '<label class="launch">Fullerton time<input type="datetime-local" id="skyTime" value="'+start+'" min="2000-01-01T00:00" max="2099-12-31T23:59" required></label>'+
      '<div class="guideTitle"><h3>Conditions</h3><small>Visual preview</small></div>'+
      '<div class="lightOptions skyChoices">'+Object.entries(types).map(([v,n])=>'<button data-sky="'+v+'">'+n+'</button>').join('')+'</div>'+
      '<div class="windRow"><label>Wind · mph<input type="number" id="windValue" value="'+wind+'" min="0" max="200" step="any" inputmode="decimal" required></label>'+
      '<label>Wind direction<select id="direction">'+[['west','From west'],['north','From north'],['south','From south'],['east','From east'],['head','Headwind'],['tail','Tailwind'],['cross','Crosswind']].map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')+'</select></label></div>'+
      '<label class="calm"><input id="quietMode" type="checkbox"> Reduce animation and bar movement</label>'+
      (saved?'<button class="logged" id="useSaved">Use logged conditions</button><p class="small">'+caption+'</p>':'')+
      '<p class="small">Changes affect the scene only. The lap clock stays tied to your chosen pace. Missing weather defaults to clear, with westerly wind if direction is unknown. Snow uses cloud cover. No forecast lookup.</p>'+
      '<button class="jump" id="applyLight">Back to ride</button>');
    const time=$('skyTime'),mph=$('windValue');
    const paint=()=>{
      for(const b of document.querySelectorAll('[data-clock]'))b.setAttribute('aria-pressed',L.preset(b.dataset.clock,getStart().slice(0,10))===getStart());
      for(const b of document.querySelectorAll('[data-sky]'))b.setAttribute('aria-pressed',weather===b.dataset.sky);
      $('direction').value=direction;mph.value=wind;time.value=getStart();time.setCustomValidity('');$('quietMode').checked=quiet
    };
    paint();
    for(const b of document.querySelectorAll('[data-clock]'))b.onclick=()=>{instant=null;lights(L.preset(b.dataset.clock,getStart().slice(0,10)));paint()};
    for(const b of document.querySelectorAll('[data-sky]'))b.onclick=()=>{weather=b.dataset.sky;paint();update()};
    time.onchange=()=>{
      time.setCustomValidity(L.parse(time.value)?'':'Choose a valid Pacific time.');
      if(time.reportValidity()){instant=null;lights(time.value);paint()}
    };
    mph.oninput=()=>{if(mph.validity.valid){wind=Number(mph.value);update()}};
    $('direction').onchange=e=>{direction=e.target.value;update()};
    $('quietMode').onchange=e=>{quiet=e.target.checked;update()};
    if(saved)$('useSaved').onclick=()=>{select(saved);paint()};
    $('applyLight').onclick=()=>{if(time.reportValidity()&&mph.reportValidity())$('panel').close()}
  }
  function scene(ride,elapsed,d,mps,speed){
    const a=course.at(Math.max(0,d-4)),b=course.at(Math.min(course.total,d+4));
    const heading=Math.atan2((b.lon-a.lon)*Math.cos(a.lat*Math.PI/180),b.lat-a.lat)*180/Math.PI;
    const bearing={west:270,north:0,south:180,east:90,head:heading,tail:heading+180,cross:heading+90}[direction];
    const startMs=departure();
    const badge=types[weather];
    if($('skyBadge').textContent!==badge)$('skyBadge').textContent=badge;
    ride.setConditions?.({startMs,elapsed,weather,windMps:wind*.44704,windBearing:(bearing+360)%360,mps,speed,reducedMotion:quiet})
  }
  $('climate').onclick=open;
  return {scene,recorded,departure,custom:()=>{instant=null},quiet:()=>quiet}
}
