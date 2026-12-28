(()=>{
const $=id=>document.getElementById(id);
const {track,total,clamp,at,chapter,stages,MILE,feet,elev,grade}=course;
const paths={
  // Tabler Icons v3.63.0 (MIT) · see TABLER-LICENSE.txt for source and license.
  'menu-2':'<path d="M4 6l16 0 M4 12l16 0 M4 18l16 0"/>',
  'binoculars':'<path d="M4 16a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M14 16a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M16.346 9.17l-.729 -1.261c-.16 -.248 -1.056 -.203 -1.117 .091l-.177 1.38 M19.761 14.813l-2.84 -5.133c-.189 -.31 -.592 -.68 -1.421 -.68c-.828 0 -1.5 .448 -1.5 1v6 M7.654 9.17l.729 -1.261c.16 -.249 1.056 -.203 1.117 .091l.177 1.38 M4.239 14.813l2.84 -5.133c.189 -.31 .592 -.68 1.421 -.68c.828 0 1.5 .448 1.5 1v6 M10 12h4v2h-4l0 -2"/>',
  'route':'<path d="M3 19a2 2 0 1 0 4 0a2 2 0 0 0 -4 0 M19 7a2 2 0 1 0 0 -4a2 2 0 0 0 0 4 M11 19h5.5a3.5 3.5 0 0 0 0 -7h-8a3.5 3.5 0 0 1 0 -7h4.5"/>',
  'chevron-right':'<path d="M9 6l6 6l-6 6"/>',
  'chevron-left':'<path d="M15 6l-6 6l6 6"/>',
  'books':'<path d="M5 5a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -14 M9 5a1 1 0 0 1 1 -1h2a1 1 0 0 1 1 1v14a1 1 0 0 1 -1 1h-2a1 1 0 0 1 -1 -1l0 -14 M5 8h4 M9 16h4 M13.803 4.56l2.184 -.53c.562 -.135 1.133 .19 1.282 .732l3.695 13.418a1.02 1.02 0 0 1 -.634 1.219l-.133 .041l-2.184 .53c-.562 .135 -1.133 -.19 -1.282 -.732l-3.695 -13.418a1.02 1.02 0 0 1 .634 -1.219l.133 -.041 M14 9l4 -1 M16 16l3.923 -.98"/>',
  'chart-line':'<path d="M4 19l16 0 M4 15l4 -6l4 2l4 -5l4 4"/>',
  'bike':'<path d="M2 18a3 3 0 1 0 6 0a3 3 0 0 0 -6 0 M16 18a3 3 0 1 0 6 0a3 3 0 0 0 -6 0 M12 19v-4l-3 -3l5 -4l2 3h3 M13.007 5a2 2 0 1 0 4 0a2 2 0 1 0 -4 0"/>',
  'tools':'<path d="M3 21h4l13 -13a1.5 1.5 0 0 0 -4 -4l-13 13v4 M14.5 5.5l4 4 M12 8l-5 -5l-4 4l5 5 M7 8l-1.5 1.5 M16 12l5 5l-4 4l-5 -5 M16 17l-1.5 1.5"/>',
  'calendar':'<path d="M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12 M16 3v4 M8 3v4 M4 11h16"/>',
  'arrows-diff':'<path d="M11 16h10 M11 16l4 4 M11 16l4 -4 M13 8h-10 M13 8l-4 4 M13 8l-4 -4"/>',
  'list-numbers':'<path d="M11 6h9 M11 12h9 M12 18h8 M4 16a2 2 0 1 1 4 0c0 .591 -.5 1 -1 1.5l-3 2.5h4 M6 10v-6l-2 2"/>',
  'eye':'<path d="M10 12a2 2 0 1 0 4 0a2 2 0 0 0 -4 0 M21 12c-2.4 4 -5.4 6 -9 6c-3.6 0 -6.6 -2 -9 -6c2.4 -4 5.4 -6 9 -6c3.6 0 6.6 2 9 6"/>',
  'arrow-right':'<path d="M5 12l14 0 M13 18l6 -6 M13 6l6 6"/>',
  sky:'<path d="M10 5V2M5 7 3 5M3 11H1m15-5 2-2M6 15a5.5 5.5 0 1 1 9-6"/><path d="M10 21a3.7 3.7 0 1 1 .8-7.3 5 5 0 0 1 9.7 1.7A3 3 0 0 1 19 21Z"/>',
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
  if(id==='play')$('playLabel').textContent=label;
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
  show('map','Course map','<svg id="coursemap" tabindex="0" role="slider" aria-label="Preview a mile on the route" aria-valuemin="0" aria-valuemax="'+miles(total)+'" viewBox="-6 -6 565 446" xmlns="http://www.w3.org/2000/svg">'+storedMap+trace('large',false)+
    labels.map(([txt,x,y])=>'<text x="'+x+'" y="'+y+'" font-family="Inter, sans-serif" font-size="14" font-weight="600" fill="#f5f6ed" stroke="#13201c" stroke-width="4" paint-order="stroke" text-anchor="'+(x>505?'end':'middle')+'">'+txt+'</text>').join('')+
    '<text fill="#fff" font-size="14" x="17" y="27">N</text><path fill="#fff" d="M16 13 22 0 28 13 22 10Z"/></svg><p class="small">Tap the route or use the arrow keys to preview a mile. The loop starts and ends on Juanita Cooke Trail.</p><div id="mapLoc"><span id="mapText"></span><button id="go" class="jump">Go to mile</button></div><p class="small">'+mapCredits+'</p>');
  const map=$('coursemap');
  function position(){
    mark('large',entry);
    $('mapText').textContent=chapter(entry).name+' · '+miles(entry)+' mi';
    map.setAttribute('aria-valuenow',miles(entry));
    map.setAttribute('aria-valuetext',$('mapText').textContent)
  }
  map.onkeydown=e=>{
    if(e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='Enter'){e.preventDefault();jump(entry);return}
    if(e.key==='Home')entry=0;
    else if(e.key==='End')entry=total;
    else if(['ArrowRight','ArrowUp'].includes(e.key))entry=Math.min(total,entry+.05*MILE);
    else if(['ArrowLeft','ArrowDown'].includes(e.key))entry=Math.max(0,entry-.05*MILE);
    else return;
    e.preventDefault();position()
  };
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
  '<h3>Ride guides</h3><p>Open Menu, choose Chapters and select a video icon for the corresponding stretch on YouTube. Times are approximate. At Richman Knoll the route and the film take the narrower left fork. The view shows the dirt shoulder and the golf road crossing. On Harbor the view follows the sidewalk.</p><ul><li>'+link('https://www.youtube.com/watch?v=VB2DkPo8QCM','The Bike Sauce · Complete Trail Guide')+'</li><li>'+link('https://www.youtube.com/watch?v=XKRgmVFKono','SoCal MTB Guide · Fullerton')+'</li><li>'+link('https://www.youtube.com/watch?v=tonhGjW8Lzg','Scott Belanger · Full ride')+'</li></ul>'+
  '<h3>Trail references</h3><p>'+link('https://www.mtbproject.com/trail/3000688/fullerton-loop','MTB Project')+', '+link('https://www.efgh.com/bike/fullertonloop.htm','Philip Erdelsky’s mile cues')+', '+link('https://www.reddit.com/r/mountainbiking/comments/krdyi6/','local riders on Brea Dam')+' and '+link('https://www.reddit.com/r/BikeLA/comments/1mj7sfl/','Hiltscher trail variants')+'.</p>'+
  '<h3>Scene research</h3><p>Trail walks and photos from Fullerton Walks cover '+[
    ['juanita-cooke-trail','Juanita Cooke'],['hiltscher-park-trail','Hiltscher'],['the-three-apollo-1-astronaut-parks-and-park-road-trail','the three astronaut parks'],['248-2','Tree Park'],['castlewood-trail','Castlewood'],['nora-kuttner-trail','Nora Kuttner'],['laguna-lake','Laguna Lake'],['san-juan-park','San Juan Park'],['brea-dam-recreational-area-upstream-of-the-dam','Brea Dam']
   ].map(([slug,name])=>link('https://www.fullertonwalks.com/'+slug+'/',name)).join(' · ')+'.</p><p>The Fullerton Observer documents '+link('https://fullertonobserver.com/2021/07/05/a-potential-trail-along-fullertons-abandoned-union-pacific-tracks/','the old Union Pacific tracks')+' and '+link('https://fullertonobserver.com/2022/12/13/brea-dam-trail/','the tunnels and flood basin')+'.</p>'+
  '<p>The scenery generator places trees and draws the shoreline. Buildings use simplified OpenStreetMap footprints, with details based on '+link('https://www.deweesdesign.com/project/6-fullerton-ca/','Fire Station 6')+', '+link('https://brookhollow.co/portfolio/fullerton-towers/','Fullerton Towers')+' and '+link('https://www.anaheim.net/ImageRepository/Document?documentID=4577','the courthouse')+'. Additional views from '+link('https://www.youtube.com/watch?v=nIjNsP6psoY&t=283s','Pack Of One')+'.</p>'+
  '<p>Water and seating at the Hiltscher junction, the parallel walking path and the equestrian rings are informed by '+link('https://www.fullertonwalks.com/hiltscher-park-trail/','Fullerton Walks')+', '+link('https://www.mtbproject.com/trail/3417468/hiltscher-park-trail','MTB Project')+' and the '+link('https://fullertonobserver.com/2024/05/08/gymkhana-in-fullerton/','Fullerton Observer')+'. People, animals, equipment and exact placements are illustrated.</p>'+
  '<h3>Keyboard controls</h3><p>Space to play or pause, left and right to move 0.05 mi, Home and End to reach either end of the lap, [ and ] for the previous and next chapter, F for full screen, M for sound and Esc to close.</p><p class="small">'+mapCredits+' Graphics use '+link('THREE-LICENSE.txt','Three.js')+' and '+link('TABLER-LICENSE.txt','Tabler Icons')+'. Typefaces are '+link('INTER-LICENSE.txt','Inter')+' and '+link('BARLOW-LICENSE.txt','Barlow Condensed')+'.</p>';
// A menu and its subviews are one dialog session. Capture the playback
// intent once so Back, changing a setting or opening a subview cannot lose it.
const menu=$('rideMenu');
let viaMenu=false,returnControl;
function show(type,title,html=''){
  const first=!panel.open;
  if(first){
    viaMenu=type==='menu';
    preview=playing;
    setPlaying(false);
    closeSpeed()
  }
  const inMenu=type==='menu';
  if(!first&&!inMenu&&!menu.hidden)returnControl=document.activeElement;
  menu.hidden=!inMenu;
  content.hidden=inMenu;
  $('backMenu').hidden=inMenu||!viaMenu;
  panel.className=type;
  $('panelTitle').textContent=title;
  content.innerHTML=html;
  if(first)panel.showModal();
  content.scrollTop=0;
  if(inMenu&&!first&&menu.contains(returnControl))returnControl.focus();
  else $('panelTitle').focus()
}
function openMenu(){show('menu','Ride menu')}
$('menuButton').onclick=openMenu;
$('backMenu').onclick=openMenu;
$('openGuide').onclick=()=>$('guide').click();
function jump(x){
  panel.close();seekTo(x);
}
function openChapters(){
  const html=stages.map(s=>'<div class="chrow '+(s.i===active?'active':'')+'"><button data-chapter="'+s.i+'"><small>'+num(s.i)+'</small><span>'+s.name+'<small>'+miles(s.d)+' mi · '+s.type+'</small></span></button><a aria-label="'+s.name+' on YouTube at '+s.time+'" title="'+s.credit+' · '+s.time+'" href="'+s.video+'" rel="noopener noreferrer" target="_blank"><i>'+icon('video')+'</i></a></div>').join('');
  const previous=elapsed>=pace.duration?active:active-1;
  show('chapter','Chapters','<div class="chapterStep"><button id="prev" '+(previous<0?'disabled':'')+'>'+icon('prev')+' Previous</button><button id="next" '+(elapsed>=pace.duration?'disabled':'')+'>'+(active===stages.length-1?'Finish':'Next')+' '+icon('next')+'</button></div>'+html);
  $('prev').onclick=()=>jump(stages[previous].d);
  $('next').onclick=()=>jump(stages[active+1]?.d??total);
  content.querySelectorAll('[data-chapter]').forEach(b=>b.onclick=()=>jump(stages[Number(b.dataset.chapter)].d));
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
// A delayed library request must not undo a manual import or a chapter jump.
let manualPace=false;
window.useStoredPace=(ride,against)=>{
  if(manualPace)return;
  if(!ride){guide.reference(against);update();repaint();return}
  const a=libraryPace(ride,course);
  pace=recordedRide(a,course,a.format);guide.reference(against,ride);seekTo(d);
  const back=$('rideLibrary');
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
   '<p class="small">One clockwise Fullerton Loop from the courthouse, up to 12 MB. Read only in this tab. No uploads. Local files clear on reload. <a href="/library">My rides</a> saves rides between visits.</p></section>'
}
function openDetails(about=false){
  if(about)return show('info','About the ride',info);
  show('info','Bike computer',computerCard()+
    '<p class="small">The illustrated loop follows OpenStreetMap paths with approximate connections. The elevation profile uses smoothed USGS terrain. Use a current trail map for navigation.</p>');
  bindImport()
}
function bindImport(){
  const picker=$('localRide'),result=$('result'),load=$('loadRide');
  load.onclick=()=>picker.click();
  const apply=next=>{
    manualPace=true;
    pace=next;guide.reference(null,next.activity||null,{manual:true});
    const back=$('rideLibrary');
    back.href='/library';back.querySelector('span').textContent='My rides';back.setAttribute('aria-label','My rides');
    if(location.search)history.replaceState({},'',location.pathname);
    seekTo(d===total?0:d);
    content.innerHTML=computerCard()+
      '<p class="small">Close to continue at this position, or return to the trailhead to ride from the beginning.</p>';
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
panel.onclose=()=>{
  if(panel.open)return;
  if(preview&&!hunt.active()&&elapsed<pace.duration)setPlaying(true);
  preview=false
};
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
  if(hunt.active()){
    hunt.draw(ride);
    dirty=false;
    return
  }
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
    el.querySelector('[aria-pressed=true]').focus();
    for(let b of el.children)b.onclick=()=>{speed=+b.dataset.speed;$('speed').textContent=speed+'×';closeSpeed();$('speed').focus()}
  }
};
function closeSpeed(){
  if($('speeds').contains(document.activeElement))$('speed').focus();
  $('speeds').hidden=true;$('speed').setAttribute('aria-expanded',false)
}
document.addEventListener('focusin',e=>{if(!e.target.closest('#speed,#speeds'))closeSpeed()});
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
  if(document.body.classList.contains('clear'))$('view').focus({preventScroll:true});
  else $('play').focus({preventScroll:true})
}
// Space still controls playback here. Tab reaches the visible buttons,
// where Space and Enter retain the browser's normal activation behavior.
$('view').tabIndex=-1;
$('view').title='Tap to hide or show controls (H)';
$('view').onclick=cockpitView;
$('restoreControls').onclick=cockpitView;
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented||panel.open||hunt.active())return;
  if(e.target.isContentEditable||e.target.matches('textarea,select,input:not(#seek)'))return;
  if(e.code==='Space'&&e.target.matches('button:focus-visible,a:focus-visible')&&e.target!==$('play'))return;
  if(e.repeat&&(e.code==='Space'||['f','m','h'].includes(e.key.toLowerCase()))){e.preventDefault();return}
  if(e.key==='Escape'&&!$('speeds').hidden){closeSpeed();e.preventDefault();return}
  if(e.code==='Space')setPlaying(!playing);
  else if(e.key==='ArrowRight'||e.key==='ArrowLeft')seekTo(d+(e.key==='ArrowRight'?1:-1)*MILE*.05);
  else if(e.key===']')seekTo(stages[active+1]?.d??total);
  else if(e.key==='[')seekTo(stages[elapsed>=pace.duration?active:Math.max(0,active-1)].d);
  else if(e.key==='Home')seekTo(0);
  else if(e.key==='End')seekTo(total);
  else if(e.key==='Escape'){
    if(document.body.classList.contains('clear'))cockpitView();
    else{document.body.classList.remove('focus');syncFull()}
  }
  else if(e.key.toLowerCase()==='h')cockpitView();
  else if(e.key.toLowerCase()==='f')$('expand').click();
  else if(e.key.toLowerCase()==='m')$('sound').click();
  else return;
  e.preventDefault()
});
const initialD=LoopGuide.chapterStart(location.hash,course);
const guide=makeRidePanel({course,simulation,show,jump,update:()=>{update();repaint()}});
const hunt=makeTrailHunt({course,icon,repaint,
  pause(){
    const resume=playing;setPlaying(false);closeSpeed();$('ghostStatus').hidden=true;
    return resume
  },
  restore(resume){
    guide.restoreLight(ride);repaint();
    if(resume&&elapsed<pace.duration)setPlaying(true)
  }
});
syncFull();ride=makeTrail($('view'));seekTo(initialD);draw();$('loading').hidden=true;
window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#chapter='))seekTo(LoopGuide.chapterStart(location.hash,course))});
window.addEventListener('resize',()=>{ride.resize();repaint()});
})();
