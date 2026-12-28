(()=>{
const $=id=>document.getElementById(id);
const {track,total,clamp,at,chapter,stages,MILE,feet,elev,grade}=course;
const paths={
  list:'<path d="M9 5h12M9 12h12M9 19h12"/><g fill="currentColor" stroke="none"><circle cx="3.5" cy="5" r="1.5"/><circle cx="3.5" cy="12" r="1.5"/><circle cx="3.5" cy="19" r="1.5"/></g>',
  info:'<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5M12 7.6v.2"/>',
  pin:'<path d="M20 10c0 5.3-8 12-8 12S4 15.3 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/>',
  height:'<path d="m1 19 7.5-13 4.1 7.3 3.7-5.9L23 19ZM6.2 10.4l2.5 2 2.2-1.9"/>',
  grade:'<path d="M2 19h20V6L2 19Z"/><circle cx="6" cy="5" r="1"/><circle cx="13" cy="8" r="1"/><path d="M6 11 13 2"/>',
  play:'<path fill="currentColor" d="M6 3.9Q6 2 7.8 3l13 8.1q1.4.9 0 1.8L7.8 21Q6 22 6 20Z" stroke="none"/>',
  pause:'<path d="M8 4v16m8-16v16" stroke-width="5" stroke-linecap="butt"/>',
  replay:'<path d="M4 10a8.5 8.5 0 1 1 1.1 7M4 4v6h6"/>',
  prev:'<path d="M19 5 8 12l11 7Z" fill="currentColor"/><path d="M5 5v14" stroke-width="3"/>',
  next:'<path d="M5 5 16 12 5 19Z" fill="currentColor"/><path d="M19 5v14" stroke-width="3"/>',
  muted:'<path d="M11 4 5 9H2v6h3l6 5zM16 9l6 6m0-6-6 6"/>',
  sound:'<path d="M11 4 5 9H2v6h3l6 5zM15 8q4 4 0 8M18 5q7 7 0 14"/>',
  expand:'<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>',
  shrink:'<path d="M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  video:'<rect x="2" y="5" width="20" height="14" rx="4"/><path d="m10 9 5 3-5 3z" fill="currentColor" stroke="none"/>'
};
function icon(i){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+paths[i]+'</svg>'}
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i));
function setButton(id,i,label,shortcut=''){
  let b=$(id);b.firstElementChild.innerHTML=icon(i);b.setAttribute('aria-label',label);b.title=label+shortcut;
}
const miles=d=>(d/MILE).toFixed(2);
const pc=d=>100*d/total+'%';
const num=i=>String(i+1).padStart(2,'0');
const alt=d=>Math.round(elev(d)*feet);
const pct=d=>{let q=Number(grade(d).toFixed(1));return (q>0?'+':'')+q.toFixed(1)+'%'};
const seek=$('seek'),timeline=seek.parentElement,panel=$('panel'),tip=$('tip'),content=$('panelContent');
let d=0,playing=false,speed=1,active=-1,scrub=false,preview=false,soundOn=false,ride,lastFrame,frame,dirty=false;
const simulation=simulatedRide(course,layout);
let pace=simulation,elapsed=0,velocity=0;
const clockLabel=seconds=>{
  const t=Math.round(seconds);
  return Math.floor(t/3600)+':'+String(Math.floor(t/60)%60).padStart(2,'0')+':'+String(t%60).padStart(2,'0')
};
seek.max=total;$('total').textContent=miles(total)+' mi';
function profile(){
  const values=Array.from({length:1001},(_,i)=>elev(total*i/1000)),min=Math.min(...values),max=Math.max(...values);
  const line='M'+values.map((y,i)=>(i*1.2).toFixed(1)+','+(51-48*(y-min)/(max-min)).toFixed(2)).join(' ');
  $('profile').innerHTML='<defs><linearGradient id="slope" x1="0%" y1="0%" x2="0%" y2="100%"><stop stop-color="#ffffff" stop-opacity=".59"/><stop offset="1" stop-color="#ffffff" stop-opacity=".18"/></linearGradient><clipPath id="reached"><rect id="played" x="0" y="0" width="0" height="60"/></clipPath></defs><path d="'+line+' L1200,60H0Z" fill="url(#slope)"/><path d="'+line+'" stroke="#fffffff0" stroke-width="1.4" vector-effect="non-scaling-stroke" fill="none"/><path d="'+line+' L1200,60H0Z" clip-path="url(#reached)" fill="#d1fc46" fill-opacity=".64"/>';
  document.querySelector('.markers').innerHTML=stages.slice(1).map(s=>'<span style="left:'+pc(s.d)+'"></span>').join('')
}
profile();
function xy(lat,lon){return [(lon+117.975)*9900+16,(33.9122-lat)*11920+10]}
const positions=track.map(p=>xy(p.lat,p.lon));
function line(points){return 'M'+points.map(([x,y])=>x.toFixed(1)+','+y.toFixed(1)).join(' ')}
const routeLine=line(positions);
function trace(id,small){
  let w=small?9:4.8,r=small?12:6;
  return '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="#061615" opacity=".65" stroke-width="'+(w+5)+'" d="'+routeLine+'"/><path stroke="#fafbf3" stroke-width="'+w+'" d="'+routeLine+'"/><path id="'+id+'Line" stroke="#d1fc46" stroke-width="'+(w+1)+'" d="'+routeLine+'" pathLength="1" stroke-dasharray="0 1"/></g><circle id="'+id+'Ghost" r="'+r*1.18+'" fill="#179de6" stroke="white" stroke-width="'+(r*.3)+'" visibility="hidden"/><g id="'+id+'Pin"><circle r="'+(r*2.16)+'" fill="#d1fc46" opacity=".27"/><circle r="'+(r*1.25)+'" fill="#111f1d" stroke="white" stroke-width="'+(r*.29)+'"/><circle r="'+r+'" fill="#d1fc46"/></g>'
}
function mark(id,x){
  const marker=$(id+'Ghost'),ghost=guide.position();
  marker.setAttribute('visibility',ghost?'visible':'hidden');
  if(ghost){
    const other=at(ghost.d),[u,v]=xy(other.lat,other.lon);
    marker.setAttribute('cx',u);marker.setAttribute('cy',v)
  }
  let pos=at(x),[X,Y]=xy(pos.lat,pos.lon);
  $(id+'Pin').setAttribute('transform','translate('+X+' '+Y+')');$(id+'Line').setAttribute('stroke-dasharray',x/total+' 1')
}
$('routeSmall').innerHTML=trace('tiny',true);
function base(){
  function layer(lines,color,width=0){
    const str=lines.map(points=>line(points.map(([lat,lon])=>xy(lat,lon)))+(width?'':'Z')).join('');
    return '<path '+(width?'fill="none" stroke="'+color+'" stroke-width="'+width+'"':'fill="'+color+'"')+' d="'+str+'"/>'
  }
  const {parks,roads,water,streets,streams,rail}=BASEMAP;
  return layer(parks,'#304931')+layer(CONTOURS,'#7ca6a43b',.75)+layer(streets,'#83999337',1)+layer(rail,'#071615',2)+layer(roads,'#65807696',2)+layer(water,'#4588a3')+layer(streams,'#4e8da5',1.25)
}
let storedMap;
function openMap(){
  storedMap??=base();
  let entry=d;
  const labels=[['Laguna Lake',360,26],['Brea Dam',527,267],['Start / finish · Courthouse',521,423],['Hiltscher',340,326],['Coyote Hills',209,110],['Castlewood',83,70]];
  show('map','Course map','<svg id="coursemap" role="img" aria-label="Illustrated route. Select a point to preview its distance." viewBox="-6 -6 565 446" xmlns="http://www.w3.org/2000/svg">'+storedMap+trace('large',false)+
    labels.map(([txt,x,y])=>'<text x="'+x+'" y="'+y+'" font-family="Inter, sans-serif" font-size="14" font-weight="600" fill="#f5f6ed" stroke="#13201c" stroke-width="4" paint-order="stroke" text-anchor="'+(x>505?'end':'middle')+'">'+txt+'</text>').join('')+
    '<text fill="#fff" font-size="14" x="17" y="27">N</text><path fill="#fff" d="M16 13 22 0 28 13 22 10Z"/></svg><p class="small">Choose a point to jump there. This illustration begins and ends on Juanita Cooke Trail.</p><div id="mapLoc"><span id="mapText"></span><button id="go" class="jump">Go to mile</button></div><p class="small">'+mapCredits+'</p>');
  const map=$('coursemap');
  function position(){
    mark('large',entry);$('mapText').textContent=chapter(entry).name+' · '+miles(entry)+' mi';
  }
  function pick(e){
    let p=new DOMPoint(e.clientX,e.clientY).matrixTransform(map.getScreenCTM().inverse()),min=Infinity;
    positions.forEach(([x,y],i)=>{const k=(x-p.x)**2+(y-p.y)**2;if(k<min){min=k;entry=i===0&&entry>total*.5?total:track[i].d}});
    position()
  }
  map.onpointerdown=e=>{map.setPointerCapture(e.pointerId);pick(e)};
  map.onpointermove=e=>{if(map.hasPointerCapture(e.pointerId))pick(e)};
  position();$('go').onclick=()=>jump(entry);
}
const link=(url,text)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+text+'</a>';
const mapCredits='Map data © '+link('https://www.openstreetmap.org/copyright','OpenStreetMap contributors')+' ('+link('https://opendatacommons.org/licenses/odbl/1-0/','ODbL 1.0')+'), via '+link('https://openfreemap.org/','OpenFreeMap')+' and © '+link('https://openmaptiles.org/','OpenMapTiles')+'. Terrain from '+link('https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer','USGS 3DEP')+' and '+link('https://registry.opendata.aws/terrain-tiles/','Mapzen Terrain Tiles')+'.';
const info='<p>Ride 11.05 miles clockwise from the North Justice Center in Fullerton, Orange County, California. Drag the elevation profile to travel along the loop. Tap the route outline to explore the map. Tap the scenery or press H for a clear view of the bike and trail. Tap again to bring back the controls.</p>'+
  '<h3>How the ride was made</h3><p>This illustrated lap connects trails, paths and streets from OpenStreetMap. It follows the southern trail at Hiltscher Park and returns through the courthouse lot. Rounded corners and short connecting paths bring the loop to 17.78 km.</p>'+
  '<p>Elevation comes from USGS 3DEP ground heights sampled along the illustration. The profile smooths small bumps and interpolates across three crossings. Grade averages the rise over 48 m. The trail surface can differ from the ground model.</p>'+
  '<p>The ride pairs 45 points on this map with the scenery, including the lake, golf course, tunnels and dam. Surrounding slopes and distant ridges use regional terrain data.</p>'+
  '<p>The scene is an illustration built around mapped road crossings and landmarks. Turns are softened. The skyline, vegetation, buildings, car positions, signs, trail widths, bike display and chapter boundaries are approximate. Browsers without WebGL 2 show simpler scenery. Use a current trail map for navigation.</p>'+
  '<p>EST simulates a 1:13:30 lap averaging 9.02 mph. The speed varies with slope, bends, crossings and surface. Tap the bike computer to use timing from a local GPX or TCX ride instead. Turn on sound for synthesized wind and tire noise.</p>'+
  '<h3>Ride guides</h3><p>Open Chapters and select a video icon for the corresponding stretch on YouTube. Times are approximate. At Richman Knoll the route and the film take the narrower left fork. The view shows the dirt shoulder and the golf road crossing. On Harbor the view follows the sidewalk.</p><ul><li>'+link('https://www.youtube.com/watch?v=VB2DkPo8QCM','The Bike Sauce · Complete Trail Guide')+'</li><li>'+link('https://www.youtube.com/watch?v=XKRgmVFKono','SoCal MTB Guide · Fullerton')+'</li><li>'+link('https://www.youtube.com/watch?v=tonhGjW8Lzg','Scott Belanger · Full ride')+'</li></ul>'+
  '<h3>Trail references</h3><p>'+link('https://www.mtbproject.com/trail/3000688/fullerton-loop','MTB Project')+', '+link('https://www.efgh.com/bike/fullertonloop.htm','Philip Erdelsky’s mile cues')+', '+link('https://www.reddit.com/r/mountainbiking/comments/krdyi6/','local riders on Brea Dam')+' and '+link('https://www.reddit.com/r/BikeLA/comments/1mj7sfl/','Hiltscher trail variants')+'.</p>'+
  '<h3>Scene research</h3><p>Trail walks and photos from Fullerton Walks cover '+[
    ['juanita-cooke-trail','Juanita Cooke'],['hiltscher-park-trail','Hiltscher'],['the-three-apollo-1-astronaut-parks-and-park-road-trail','the three astronaut parks'],['248-2','Tree Park'],['castlewood-trail','Castlewood'],['nora-kuttner-trail','Nora Kuttner'],['laguna-lake','Laguna Lake'],['san-juan-park','San Juan Park'],['brea-dam-recreational-area-upstream-of-the-dam','Brea Dam']
   ].map(([slug,name])=>link('https://www.fullertonwalks.com/'+slug+'/',name)).join(' · ')+'.</p><p>The Fullerton Observer documents '+link('https://fullertonobserver.com/2021/07/05/a-potential-trail-along-fullertons-abandoned-union-pacific-tracks/','the old Union Pacific tracks')+' and '+link('https://fullertonobserver.com/2022/12/13/brea-dam-trail/','the tunnels and flood basin')+'.</p>'+
  '<p>The scenery generator places trees and draws the shoreline. Buildings use simplified OpenStreetMap footprints, with details based on '+link('https://www.deweesdesign.com/project/6-fullerton-ca/','Fire Station 6')+', '+link('https://brookhollow.co/portfolio/fullerton-towers/','Fullerton Towers')+' and '+link('https://www.anaheim.net/ImageRepository/Document?documentID=4577','the courthouse')+'. Additional views from '+link('https://www.youtube.com/watch?v=nIjNsP6psoY&t=283s','Pack Of One')+'.</p>'+
  '<p>Water and seating at the Hiltscher junction, the parallel walking path and the equestrian rings are informed by '+link('https://www.fullertonwalks.com/hiltscher-park-trail/','Fullerton Walks')+', '+link('https://www.mtbproject.com/trail/3417468/hiltscher-park-trail','MTB Project')+' and the '+link('https://fullertonobserver.com/2024/05/08/gymkhana-in-fullerton/','Fullerton Observer')+'. People, animals, equipment and exact placements are illustrated.</p>'+
  '<h3>Keyboard controls</h3><p>Space to play or pause, left and right to move 0.05 mi, Home and End to reach either end of the lap, F for full screen, M for sound and Esc to close.</p><p class="small">'+mapCredits+' Graphics use '+link('THREE-LICENSE.txt','Three.js')+'. Typefaces are '+link('INTER-LICENSE.txt','Inter')+' and '+link('BARLOW-LICENSE.txt','Barlow Condensed')+'.</p>';
function show(type,title,html){
  preview=playing;setPlaying(false);closeSpeed();
  panel.className=type;$('panelTitle').textContent=title;content.innerHTML=html;panel.showModal();content.scrollTop=0;
}
function jump(x){
  panel.close();seekTo(x);
}
function openChapters(){
  const html=stages.map(s=>'<div class="chrow '+(s.i===active?'active':'')+'"><button data-chapter="'+s.i+'"><small>'+num(s.i)+'</small><span>'+s.name+'<small>'+miles(s.d)+' mi · '+s.type+'</small></span></button><a aria-label="'+s.name+' on YouTube at '+s.time+'" title="'+s.credit+' · '+s.time+'" href="'+s.video+'" rel="noopener noreferrer" target="_blank"><i>'+icon('video')+'</i></a></div>').join('');
  show('chapter','Chapters',html);
  content.querySelectorAll('button').forEach(b=>b.onclick=()=>jump(stages[Number(b.dataset.chapter)].d));
  content.querySelector('.active').scrollIntoView({block:'center'})
}
$('chapters').onclick=openChapters;
$('current').onclick=()=>{
  const s=chapter(d);
  show('detail',s.name,'<p class="eyebrow">'+miles(s.d)+' mi · '+s.type+'</p><p>'+s.desc+'</p><p>'+link(s.video,'Watch '+s.credit+' at '+s.time+' on YouTube')+'</p><button id="go" class="jump">Start of chapter</button>');
  $('go').onclick=()=>jump(s.d);
  content.insertAdjacentHTML('beforeend','<p class="small"><a href="/#chapter='+(s.i+1)+'" id="bookmark">Open chapter link</a> · <button id="copyLink">Copy link</button></p>');
  $('bookmark').onclick=e=>{e.preventDefault();history.replaceState({},'',location.pathname+location.search+'#chapter='+(s.i+1));jump(s.d)};
  $('copyLink').onclick=async()=>{try{await navigator.clipboard.writeText($('bookmark').href);$('copyLink').textContent='Copied'}catch{$('copyLink').textContent=$('bookmark').href}}

};
window.savedGoal=seconds=>guide.goal(seconds);
window.useStoredPace=(ride,against)=>{
  if(!ride){guide.reference(against);seekTo(initialD);return}
  const a=libraryPace(ride,course);
  pace=recordedRide(a,course,a.format);guide.reference(against,ride);seekTo(initialD);
  const back=document.querySelector('.rideLibrary');
  back.href='/library?id='+encodeURIComponent(ride.id);
  back.querySelector('span').textContent='Ride details';
  back.setAttribute('aria-label','Ride details')
};
function computerCard(){
  const a=pace.activity;
  const description=a?
    ('<h3>'+a.format+' ride · '+miles(a.distance)+' mi · '+clockLabel(a.duration)+'</h3>'+
     '<p>Recorded elapsed time and speed from '+a.distanceSource+' distances between timed points. The view follows matching sections and eases back to the trailhead if the recorded finish is nearby. Stops with repeated samples are included. The timeline keeps the illustrated loop’s distance.</p>'):
    ('<h3>Illustrated loop · Simulated pace</h3><p><b>11.05 mi · About 1,080 ft of climbing · 1:13:30</b></p><p>EST shows a simulated speed that varies with grade, turns, crossings and trail surface. Choose a timestamped activity to replay a rider’s pace.</p>');
  return '<section class="paceBox">'+description+
   '<p>Playback speed changes how fast you watch. The bike shows the simulated or recorded speed at the selected point, even when paused.</p>'+
   '<div class="paceActions"><button id="loadRide" type="button">'+(a?'Replace ride':'Load GPX or TCX')+'</button>'+
    (a?'<button id="resetRide" type="button" class="secondary">Use simulated pace</button>':'')+'</div>'+
   '<input hidden type="file" id="localRide" accept=".gpx,.tcx"><p id="result" role="status"></p>'+
   '<p class="small">One clockwise Fullerton Loop from the courthouse, up to 12 MB. Read only in this tab. No uploads. Local files clear on reload. <a href="/library">My rides</a> saves rides between visits.</p></section><p class="small"><a href="/garage">Garage</a> · <a href="/plan">Plan a ride</a> · <a href="/logout" target="_top">Sign out</a></p>'
}
function openDetails(about=false){
  show('info',about?'About the ride':'Bike computer',computerCard()+(about?info:
    '<p class="small">The illustrated loop follows OpenStreetMap paths with approximate connections. The elevation profile uses smoothed USGS terrain. Use a current trail map for navigation.</p>'));
  bindImport()
}
function bindImport(){
  const picker=$('localRide'),result=$('result'),load=$('loadRide');
  load.onclick=()=>picker.click();
  const apply=next=>{
    pace=next;guide.reference(null,next.activity||null);
    const back=document.querySelector('.rideLibrary');
    back.href='/library';back.querySelector('span').textContent='My rides';back.setAttribute('aria-label','My rides');
    if(location.search)history.replaceState({},'',location.pathname);
    seekTo(d===total?0:d);
    content.innerHTML=computerCard()+( $('panelTitle').textContent==='About the ride'?info:
      '<p class="small">Close to continue at this position, or return to the trailhead to ride from the beginning.</p>');
    const actions=content.querySelector('.paceActions');
    const reset=document.createElement('button');reset.type='button';
    reset.textContent='Ride from start';reset.onclick=()=>{preview=true;jump(0)};
    actions.appendChild(reset);
    bindImport();$('result').textContent=next===simulation?'Simulated pace selected. Local ride cleared.':'Ride loaded in this tab.';
    content.scrollTop=0;reset.focus()
  };
  if($('resetRide'))$('resetRide').onclick=()=>apply(simulation);
  picker.onchange=async()=>{
    const file=picker.files[0];if(!file)return;
    picker.value='';load.disabled=true;result.className='';result.textContent='Matching the course…';
    try{
      if(file.size>12*1024*1024)throw Error('Choose a GPX or TCX file up to 12 MB.');
      const xml=await file.text();
      if(!panel.open||!picker.isConnected)return;
      const activity=readActivity(xml,course);
      apply(recordedRide(activity,course,activity.format))
    }catch(error){
      result.className='error';result.textContent=error.message||'Could not read this ride.';
    }finally{load.disabled=false}
  }
}
$('device').onclick=()=>openDetails();
$('info').onclick=()=>openDetails(true);
$('minimap').onclick=openMap;
$('close').onclick=()=>panel.close();
panel.onclick=e=>{if(e.target===panel){let b=panel.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)panel.close()}};
panel.onclose=()=>{if(preview&&elapsed<pace.duration)setPlaying(true);preview=false};
function update(){
  const s=chapter(d),finished=elapsed>=pace.duration;
  if(s.i!==active||finished!==($('heading').textContent==='Loop complete')){
    active=s.i;
    $('stageLabel').textContent=finished?'11.05 mi · Fullerton, CA':'Chapter '+num(s.i)+' / '+stages.length;
    $('heading').textContent=finished?'Loop complete':s.name;
  }
  $('miles').textContent=miles(d);$('computer').textContent=miles(d);
  document.body.classList.toggle('tunnel',course.toScene(d)>15589&&course.toScene(d)<15622);
  const moving=pace.atTime(elapsed);
  velocity=finished?0:moving.mps;
  const mode=moving.estimated?'EST':pace.kind;
  const reading=mph(velocity);
  $('mph').textContent=reading;
  $('source').textContent=mode;
  $('device').setAttribute('aria-label','Bike computer, '+reading+' MPH, '+(mode==='EST'?'simulated speed':mode+' ride')+'. Choose pace or load a ride');
  $('grade').textContent=pct(d);$('elevation').textContent=alt(d);
  guide.render(d,elapsed,pace,ride);mark('tiny',d);
  seek.value=d;seek.setAttribute('aria-valuetext',miles(d)+' miles, '+s.name);
  timeline.style.setProperty('--p',pc(d));$('played').setAttribute('width',1200*d/total);
}
function draw(){
  guide.scene(ride,velocity,speed);
  let roll=ride.draw(d),bump=layout.vibration(course.toScene(d))*Math.min(1,d/7,(total-d)/7);
  if(soundOn&&playing&&audio&&audio.currentTime-lastMix>.092)volume();
  $('bars').style.transform=guide.quiet()?'none':'translate3d('+(.3*bump*Math.sin(d*.62))+'%,'+(bump*(.65*Math.sin(d*1.38)+.27*Math.sin(d*2.11)))+'%,0) rotate('+(-roll*32+bump*.34*Math.sin(d*.89))+'deg)';
  dirty=false;
}
function tick(t){
  frame=null;
  if(playing&&!scrub&&!document.hidden){
    if(lastFrame!=null){
      elapsed=Math.min(pace.duration,elapsed+Math.min(.14,(t-lastFrame)*.001)*speed);
      d=pace.atTime(elapsed).d;
      update();dirty=true
    }
    lastFrame=t;
    if(elapsed>=pace.duration){setPlaying(false);document.body.classList.remove('clear')};
  }
  if(dirty)draw();
  if(playing&&!scrub&&!document.hidden)request()
}
function request(){if(frame==null)frame=requestAnimationFrame(tick)}
function repaint(){dirty=true;request()}
function setPlaying(value){
  playing=value;document.body.classList.toggle('riding',value);
  if(playing&&elapsed>=pace.duration)seekTo(0);
  lastFrame=null;
  setButton('play',playing?'pause':elapsed>=pace.duration?'replay':'play',playing?'Pause':elapsed>=pace.duration?'Replay':'Play',' (Space)');
  if(playing)request();volume()
}
function seekTo(x){
  let ended=elapsed>=pace.duration;
  d=clamp(x,0,total);elapsed=pace.timeAt(d);lastFrame=null;
  if(elapsed>=pace.duration)setPlaying(false);else if(ended)setPlaying(playing);
  update();repaint()
}
$('play').onclick=()=>setPlaying(!playing);
$('next').onclick=()=>seekTo(stages[active+1]?.d??total);
$('prev').onclick=()=>seekTo(stages[elapsed>=pace.duration?active:Math.max(0,active-1)].d);
function tooltip(e){
  const rect=timeline.getBoundingClientRect(),x=clamp((e.clientX-rect.left)/rect.width,0,1),val=total*x;
  tip.hidden=false;tip.textContent=chapter(val).name+' · '+miles(val)+' mi';tip.style.left=clamp(rect.width*x-tip.offsetWidth*.5,0,rect.width-tip.offsetWidth)+'px'
}
seek.onpointerdown=e=>{
  scrub=true;lastFrame=null;volume();seek.setPointerCapture(e.pointerId);tooltip(e)
};
seek.oninput=()=>{const x=Number(seek.value);seekTo(total-x<.25?total:x)};
seek.onpointermove=tooltip;
seek.onpointerleave=()=>{if(!scrub)tip.hidden=true};
function finishDrag(){scrub=false;tip.hidden=true;volume();lastFrame=null;if(playing)request()}
seek.onlostpointercapture=seek.onpointercancel=seek.onpointerup=finishDrag;
$('speed').onclick=()=>{
  let el=$('speeds');el.hidden=!el.hidden;$('speed').setAttribute('aria-expanded',!el.hidden);
  if(!el.hidden){
    el.innerHTML=[.5,1,2,4,8,16].map(v=>'<button aria-pressed="'+(speed===v)+'" data-speed="'+v+'">'+v+'×</button>').join('');
    for(let b of el.children)b.onclick=()=>{speed=+b.dataset.speed;$('speed').textContent=speed+'×';closeSpeed();$('speed').focus()}
  }
};
function closeSpeed(){$('speeds').hidden=true;$('speed').setAttribute('aria-expanded',false)}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#speed,#speeds'))closeSpeed()});
let audio,gain,tread,lastMix=-1;
function volume(){
  if(!gain)return;
  lastMix=audio.currentTime;
  const v=clamp(velocity,0,16),force=Math.min(1,v)*(.06+.012*v)*(.72+.29*layout.vibration(course.toScene(d)));
  gain.gain.setTargetAtTime(playing&&soundOn&&!scrub&&!document.hidden?force:0,lastMix,.085);
  tread.frequency.setTargetAtTime(520+82*v+546*layout.vibration(course.toScene(d)),lastMix,.19)
}
$('sound').onclick=async()=>{
  if(!audio){
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC){$('sound').hidden=true;return}
    audio=new AC();gain=audio.createGain();gain.gain.value=0;gain.connect(audio.destination);
    const data=audio.createBuffer(1,audio.sampleRate*6,audio.sampleRate);
    const wave=data.getChannelData(0);let dust=0;
    for(let i=0;i<wave.length;i++){
      dust*=.985;if(Math.random()<.0007)dust=Math.random()*.84;
      wave[i]=(Math.random()*2-1)*(.43+dust+.09*Math.sin(i*2*Math.PI/wave.length*7))
    }
    for(let hz of [250,1350]){
      let noise=audio.createBufferSource(),filter=audio.createBiquadFilter();
      noise.buffer=data;noise.loop=true;filter.type=hz===250?'lowpass':'bandpass';filter.frequency.value=hz;
      if(hz>300){filter.Q.value=2;tread=filter}
      noise.connect(filter);filter.connect(gain);noise.start()
    }
  }
  await audio.resume();soundOn=!soundOn;$('sound').setAttribute('aria-pressed',soundOn);
  setButton('sound',soundOn?'sound':'muted',soundOn?'Mute ride sounds':'Enable ride sounds');volume()
};
document.addEventListener('visibilitychange',()=>{lastFrame=null;if(playing)request();volume()});
function full(){return document.fullscreenElement||document.webkitFullscreenElement}
function syncFull(){const on=full()||document.body.classList.contains('focus');let native=document.fullscreenEnabled||document.webkitFullscreenEnabled;
  setButton('expand',on?'shrink':'expand',native?(on?'Exit full screen':'Full screen'):(on?'Show ride details':'Hide ride details'),' (F)')}
$('expand').onclick=async()=>{
  const el=$('ride');
  if(full())await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
  else{
    const launch=el.requestFullscreen||el.webkitRequestFullscreen;
    try{if(!(document.fullscreenEnabled||document.webkitFullscreenEnabled)||!launch)throw Error();await launch.call(el)}
    catch{document.body.classList.toggle('focus')}
  }
  syncFull()
};
document.addEventListener('fullscreenchange',syncFull);document.addEventListener('webkitfullscreenchange',syncFull);
function cockpitView(){
  document.body.classList.toggle('clear');closeSpeed();
  if(document.body.classList.contains('clear'))document.activeElement?.blur()
}
$('view').title='Tap to hide or show controls (H)';
$('view').onclick=cockpitView;
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||panel.open)return;
  if(e.code==='Space'&&e.target.matches('button:focus-visible')&&e.target!==$('play'))return;
  if(e.code==='Space')setPlaying(!playing);
  else if(e.key==='ArrowRight'||e.key==='ArrowLeft')seekTo(d+(e.key==='ArrowRight'?1:-1)*MILE*.05);
  else if(e.key==='Home')seekTo(0);
  else if(e.key==='End')seekTo(total);
  else if(e.key==='Escape'){closeSpeed();document.body.classList.remove('focus','clear');syncFull()}
  else if(e.key.toLowerCase()==='h')cockpitView();
  else if(e.key.toLowerCase()==='f')$('expand').click();
  else if(e.key.toLowerCase()==='m')$('sound').click();
  else return;
  e.preventDefault()
});
const initialD=LoopGuide.chapterStart(location.hash,course);
const guide=makeRidePanel({course,simulation,show,jump,update:()=>{update();repaint()}});
syncFull();ride=makeTrail($('view'));seekTo(initialD);draw();$('loading').hidden=true;
window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#chapter='))seekTo(LoopGuide.chapterStart(location.hash,course))});
window.addEventListener('resize',()=>{ride.resize();repaint()});
})();
