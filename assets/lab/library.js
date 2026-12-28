import {mountGoals} from './goals.js';
import {mountInsights} from './insights.js';
import {mountTransfer} from './transfer.js';
import {api} from './session.js';
import {mountPlan} from './plan.js';
import {mountReplay} from './replay.js';
import {mountImport} from './review.js';
import {edit,setupRows} from './setup.js';
const $=id=>document.getElementById(id),main=$('main'),modal=$('modal'),content=$('content');
const route=location.pathname,params=new URLSearchParams(location.search),selected=params.get('id');
const esc=s=>String(s??'').replace(/[&"'<>]/g,c=>({'&':'&amp;',"'":'&#39;','"':'&quot;','<':'&lt;','>':'&gt;'}[c]));
const MI=1609.344,FT=3.28084;
const mi=d=>(d/MI).toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:2});
const clock=s=>{
 if(s==null)return '—';s=Math.round(s);
 const n=x=>String(x).padStart(2,'0');
 return Math.floor(s/3600)+':'+n(Math.floor(s/60)%60)+':'+n(s%60)
}
const date=r=>r.start?new Date(r.start).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'Saved course';
const rideName=r=>esc(r.title)+' · '+date(r);
const value=(n,unit)=>n==null?'—':Math.round(n).toLocaleString('en-US')+' '+unit;
const ascent=r=>value(r.gain!=null?r.gain*FT:null,'ft'), mph=r=>r.moving>0?r.distance/MI*3600/r.moving:null;
const pace=r=>mph(r)==null?'—':mph(r).toFixed(1)+' mph',source=r=>r.pointCount?r.timed?r.source+' · GPS':r.source+' · Route':r.source+' · Summary';
const plus='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 4v16M4 12h16"/></svg>';
const upload='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 4v12M7 9l5-5 5 5M3 14v4q0 2 2 2h14q2 0 2-2v-4"/></svg>';
const actions='<button class="secondary" data-add>'+plus+'Log ride</button><button class="primary" data-import>'+upload+'Import rides</button>';
const stats=a=>'<dl class="stats">'+a.map(([n,v])=>'<div><dt>'+esc(n)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>';
const hero=(title,buttons='',over='')=>'<div class="sectionTitle"><div>'+(over?'<div class="over">'+esc(over)+'</div>':'')+'<h1>'+esc(title)+'</h1></div><div class="actions">'+buttons+'</div></div>';
let cleanDialog,toast,rides=[],presets=[],email='';
function notify(text){$('notice').textContent=text;$('notice').hidden=false;clearTimeout(toast);toast=setTimeout(()=>$('notice').hidden=true,4500)}
function open(title,html=''){
  cleanDialog?.();cleanDialog=null;
  $('modalTitle').textContent=title;content.innerHTML=html;
  if(!modal.open)modal.showModal();content.scrollTop=0;return content
}
function close(){modal.close()}
modal.onclose=()=>{cleanDialog?.();cleanDialog=null;content.replaceChildren()};
$('close').onclick=close;
modal.onclick=e=>{if(e.target===modal){
 const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()
}};
const see=id=>location.assign(id?'/library?id='+encodeURIComponent(id):'/library');
const details=id=>api('rides/'+encodeURIComponent(id));
const saveBatch=async (items,{restore=false}={})=>(await api('rides','POST',{items,restore})).result;
function transfer(id){
 const el=open('Export & restore');
 cleanDialog=mountTransfer(el,{rides,presets,loadRide:details,api,saveBatch,selectedRideId:id,done:()=>location.reload()})
}
async function list(key){
 const data=[];let page;
 do{page=await api(key+'?offset='+data.length);data.push(...page.items)}while(page.more);
 return data
}
function confirmation(x,bike){
 open(bike?'Delete setup?':'Delete ride?','<p>Remove <b>'+esc(bike?x.name:x.title)+'</b> from your library? '+(bike?'Previously saved ride snapshots stay the same.':'Its GPS samples, notes and personal settings will also be deleted.')+'</p><div class="actions"><button class="danger" id="deleteYes">Delete permanently</button><button class="secondary" id="cancel">Cancel</button></div>');
 $('cancel').onclick=close;$('cancel').focus();$('deleteYes').onclick=async()=>{
   $('deleteYes').disabled=true;
   try{await api((bike?'bikes/':'rides/')+x.id+'?version='+x.version,'DELETE');location.assign(bike?'/garage':'/library')}
   catch(e){notify(e.message);close()}
 }
}
function editor(r,bike=false,snapshot=null){
 const d=open(bike?r?'Edit setup':'New setup':r?'Ride setup & conditions':'Log a ride');
 edit(d,{r,bike,snapshot,presets,esc,api,saveBatch,done:id=>bike?location.assign('/garage'):see(id),remove:()=>confirmation(r,bike)})
}
function importer(files){
 const d=open('Import rides');
 cleanDialog=mountImport(d,{files,saveBatch,done:see})
}
$('me').onclick=()=>{
 open('My account','<p class="accountName">'+esc(email)+'</p><p>Your rides and setups belong to this signed-in account. Only your selected ride details and GPS samples are saved. Account exports and original files stay on this device.</p><p>Delete a ride or setup from its edit screen. Sign out when using a shared device.</p><a class="primary" target="_top" href="/logout">Sign out</a>')
};
document.querySelector('nav a[href="'+route+'"]')?.setAttribute('aria-current','page');
document.addEventListener('click',e=>{
 const t=e.target.closest('button');if(!t)return;
 if(t.hasAttribute('data-transfer'))transfer(t.dataset.transfer||null);
 if(t.hasAttribute('data-import'))importer();
 if(t.hasAttribute('data-add'))editor();
 if(t.hasAttribute('data-bike'))editor(null,true);
});
function mini(points){
 if(!points.length)return '<div class="thumb emptyIcon"><svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.6"><circle cx="10" cy="26" r="7"/><circle cx="30" cy="26" r="7"/><path d="M10 26l7-11h9l-6 11H10m20 0-6-16h-4m-4 3 4 13M12 12h6"/></svg></div>';
 const ys=points.map(p=>-p[0]),xs=points.map(p=>p[1]*Math.cos(points[0][0]*Math.PI/180)),mid=a=>(Math.max(...a)+Math.min(...a))*.5;
 const x=mid(xs),y=mid(ys),scale=Math.min(70/(Math.max(...xs)-Math.min(...xs)||.00001),46/(Math.max(...ys)-Math.min(...ys)||.00001));
 const d=points.map((p,i)=>[(44+(xs[i]-x)*scale).toFixed(1),(31+(ys[i]-y)*scale).toFixed(1)].join(','));
 return '<svg class="thumb" viewBox="0 0 88 62" aria-hidden="true"><path d="M'+d.join(' ')+'" fill="none" stroke="#d1fc46" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="'+d[0].split(',')[0]+'" cy="'+d[0].split(',')[1]+'" r="2.7" fill="white"/></svg>'
}
function history(){
 const completed=rides.filter(x=>x.elapsed>0),sum=k=>completed.reduce((n,r)=>n+(r[k]||0),0);
 main.innerHTML=hero('My rides',actions+'<button class="secondary" data-transfer>Export & restore</button>')+(!rides.length?
 '<section class="first"><div><div class="over">FULLERTON, CA</div><h2>Take the first lap</h2><p>Explore 11.05 miles of the Fullerton Loop. Add your own rides to keep a personal record of times, equipment and conditions.</p><a class="primary" href="/">Ride Fullerton</a></div></section><section class="intro"><div><h3>Bring your rides</h3><p>Choose a Strava or Garmin export, a FIT, GPX or TCX file, or a CSV summary. Review the rides before saving.</p><button class="secondary" data-import>Choose files</button></div><div><h3>Set up the bike</h3><p>Save tires, pressures and weight once. Each ride remembers the settings you used that day.</p><a class="secondary" href="/garage">Open garage</a></div><div><h3>Plan a lap</h3><p>Compare two setups on the same course and see how power, rolling resistance and wind affect your time.</p><a class="secondary" href="/plan">Try the planner</a></div></section>':
 '<div class="historySummary">'+stats([['Timed rides',completed.length],['Distance',mi(sum('distance'))+' mi'],['Elapsed',clock(sum('elapsed'))],['Climbing',completed.some(r=>r.gain!=null)?value(sum('gain')*FT,'ft'):'—']])+'<a class="trailLink" href="/"><span>Fullerton Loop</span>Ride the trail</a></div>'+
 '<div class="filters"><input id="search" type="search" placeholder="Search rides, bikes or notes" aria-label="Search rides, bikes or notes"><select aria-label="Type" id="type"><option value="">All activities</option><option value="timed">GPS replay</option><option value="summary">Summaries</option><option value="route">Saved courses</option></select><select aria-label="Sort rides" id="sort"><option>Newest</option><option>Oldest</option><option>Longest</option><option>Most climbing</option></select></div><p class="muted small" id="count"></p><div id="rows"></div><div id="more"></div>');
 if(!rides.length)return;
 $('count').insertAdjacentHTML('beforebegin','<a class="history-insights" href="/insights">See trends & repeat efforts ↗</a>');
 let limit=40;
 function update(){
  const q=$('search').value.toLowerCase().trim(),type=$('type').value;
  const data=rides.filter(r=>(!type||(type==='timed'?r.timed:type==='route'?r.pointCount&&!r.timed:!r.pointCount))&&
    (!q||[r.title,r.source,date(r),r.start,...Object.values(r.setup)].join(' ').toLowerCase().includes(q)));
  if($('sort').selectedIndex===1)data.reverse();
  if($('sort').selectedIndex===2)data.sort((a,b)=>b.distance-a.distance);
  if($('sort').selectedIndex===3)data.sort((a,b)=>(b.gain||0)-(a.gain||0));
  $('count').textContent=data.length+' '+(data.length===1?'entry':'entries')+' · '+(q?'Search results':'Private library');
  $('rows').innerHTML=data.slice(0,limit).map(r=>'<a class="rideRow" href="/library?id='+r.id+'">'+mini(r.preview)+'<div class="rideTitle"><strong>'+esc(r.title)+'</strong><small>'+date(r)+' · '+source(r)+'</small></div><span class="bikeName">'+esc(r.setup.bike||'')+'</span>'+stats([['Distance',mi(r.distance)+' mi'],['Elapsed',clock(r.elapsed)],['Ascent',ascent(r)]])+'</a>').join('')||'<p>No matching rides. Try another name or type.</p>';
  $('more').innerHTML=data.length>limit?'<button class="secondary" id="loadMore">Show more rides</button>':'';
  if($('loadMore'))$('loadMore').onclick=()=>{limit+=40;update()}
 }
 for(const id of ['search','type','sort'])$(id).oninput=()=>{limit=40;update()};
 update()
}
function garage(){
 main.innerHTML=hero('Garage','<button class="primary" data-bike>'+plus+'New setup</button>')+'<p class="sub">Save the combinations you ride. Editing a preset keeps earlier rides intact.</p>'+
 (presets.length?'<div class="bikeGrid">'+presets.map((p,i)=>'<section class="card"><div class="over">SETUP '+String(i+1).padStart(2,'0')+'</div><h2>'+esc(p.name)+'</h2>'+setupRows(p.setup,esc)+'<div class="actions"><button class="secondary" data-edit="'+i+'">Edit setup</button><a class="secondary" href="/plan?preset='+p.id+'">Try in planner</a></div></section>').join('')+'</div>':
 '<section class="blank"><h2>What are you riding?</h2><p>Start with your bike and tires. Add pressures, rider weight or your usual power when you have them.</p><button class="primary" data-bike>Save a setup</button></section>');
 main.querySelectorAll('[data-edit]').forEach(button=>button.onclick=()=>editor(presets[+button.dataset.edit],true))
}
async function plan(){
 main.innerHTML=hero('Plan a ride','<a class="secondary" href="#departure">Departure & calendar ↓</a>')+'<p class="sub">Compare two scenarios on Fullerton or a course saved from a GPS file. Set a start time to check daylight or download a calendar event.</p><div id="scenarios"></div>';
 const fullerton={id:'fullerton',title:'Fullerton Loop',distance:course.total,gain:329,points:LOOP.profile.map(([d,e])=>[0,0,e,null,d])};
 const options=rides.filter(r=>r.pointCount>1),list=presets.slice(),match=rides.find(r=>r.id===selected);
 if(match){
   const s=match.setup||{},windMph=s.windDir==='Headwind'?s.wind:s.windDir==='Tailwind'&&s.wind!=null?-s.wind:s.windDir==='Calm'?0:null;
   const stops=s.stops??(match.elapsed!=null&&match.moving!=null?Math.max(0,match.elapsed-match.moving)/60:null);
   list.unshift({id:match.id,name:'From '+match.title,setup:{...s,watts:s.watts||match.power,windMph,stops}})
 }
 const goal=await api('goal').catch(()=>null);
 mountPlan($('scenarios'),{fullerton,goal:goal?.seconds,rides:options,presets:list,loadRide:details,selectedRideId:selected,selectedPresetId:params.get('preset')||match?.id})
}
async function detail(){
 const r=await details(selected);
 let matched=false;
 if(r.timed){try{libraryPace(r,course);matched=true}catch{}}
 const metrics=[['Distance',mi(r.distance)+' mi'],['Elapsed',clock(r.elapsed)],['Moving',clock(r.moving)],['Avg moving',pace(r)],['Ascent',ascent(r)]];
 const sensors=[['Avg heart rate',r.hr,'bpm'],['Avg power',r.power,'W'],['Avg cadence',r.cadence,'rpm'],['Temperature',r.temp!=null?32+r.temp*1.8:null,'°F']].filter(a=>a[1]!=null);
 const config=setupRows(r.setup,esc);
 main.innerHTML='<a class="crumb" href="/library">All rides</a>'+hero(r.title,'<button class="primary" id="edit">Edit ride</button>',date(r)+' · '+source(r))+
 '<section class="card summary">'+stats(metrics)+'</section><div class="detailGrid"><div>'+
 (matched?'<a class="fullerton" href="/?ride='+r.id+'"><span>Matched to Fullerton Loop</span><strong>Ride with this pace</strong></a><a class="secondary" href="/?against='+r.id+'">Use as ghost rider ↗</a>':'')+
 (r.pointCount?'<div id="replay"></div>':'<section class="card"><h3>Ride summary</h3><p>This entry has no GPS trace. Import the matching original activity to add a replay.</p></section>')+
 (sensors.length?'<section class="card"><h3>Sensors</h3>'+stats(sensors.map(([k,v,u])=>[k,value(v,u)]))+'</section>':'')+
 '<div class="actions">'+(r.elapsed?'<a class="secondary" href="/compare?id='+r.id+'">Compare rides</a>':'')+(r.pointCount?'<a class="secondary" href="/plan?id='+r.id+'">Plan this course</a>':'')+'</div>'+
 '<p class="muted small">'+(r.pointCount?(r.timed?'Playback uses recorded timing. ':'Untimed course preview. ')+(matched?'The 3D illustration follows the Fullerton trail. ':'The trace shows this course independently of the Fullerton illustration. '):'')+'Moving time and ascent may be estimated when absent from the export.</p></div>'+
 '<aside class="card"><h3>Setup & conditions</h3>'+(config||'<p>Record your equipment, effort and trail conditions for this ride.</p>')+'<div class="actions"><button class="secondary" id="adjust">'+(config?'Edit setup':'Add details')+'</button>'+(r.setup.bike?'<button class="secondary" id="remember">Save as preset</button>':'')+'</div></aside></div>';
 main.querySelector('.sectionTitle .actions').insertAdjacentHTML('beforeend','<button type="button" class="secondary" data-transfer="'+r.id+'">Export</button>');
 if(r.pointCount)mountReplay($('replay'),r);
 main.querySelector('aside').insertAdjacentHTML('beforeend','<p><a class="secondary" href="/insights?id='+r.id+'">Explore similar rides ↗</a></p>');
 if(matched){
   const current=libraryPace(r,course);
   const items=LoopGuide.splits(course,current,null);
   const fmt=x=>x==null?'—':LoopGuide.clock(x);
   const links=items.map(x=>'<a href="/?ride='+r.id+'#chapter='+(x.i+1)+'"><span>'+String(x.i+1).padStart(2,'0')+'</span><strong>'+esc(x.name)+'</strong><span>'+fmt(x.seconds)+'</span></a>');
   main.querySelector('aside').insertAdjacentHTML('beforeend','<details class="lapSplits"><summary>Fullerton splits · 24 chapters</summary><p class="small muted">Elapsed time includes stops. Gaps indicate an uncertain match. Select a chapter to replay.</p>'+links.join('')+'</details>')
 }
 $('adjust').onclick=$('edit').onclick=()=>editor(r);
 if($('remember'))$('remember').onclick=()=>editor(null,true,r.setup)
}
function comparison(){
 const data=rides.filter(r=>r.elapsed>0);
 main.innerHTML=hero('Compare rides',data.length<2?actions:'')+'<p class="sub">Choose similar routes and efforts. Differences can reflect weather, traffic, stops and fitness as well as equipment.</p>';
 if(data.length<2){main.insertAdjacentHTML('beforeend','<div class="blank"><h2>Two timed rides needed</h2><p>Import activities or log the distance and elapsed time for two rides.</p></div>');return}
 const options=data.map(r=>'<option value="'+r.id+'">'+rideName(r)+'</option>').join('');
 main.insertAdjacentHTML('beforeend','<div class="chooser"><label>Ride A<select id="a">'+options+'</select></label><label>Ride B<select id="b">'+options+'</select></label></div><section id="compareResult" class="card"></section>');
 const find=k=>data.find(r=>r.id===$(k).value);
 $('a').value=data.find(r=>r.id===selected)?.id||data[0].id;
 const similarity=(a,b)=>{
  const base=Math.abs(b.distance-a.distance)/Math.max(1,a.distance)+Math.abs((b.gain||0)-(a.gain||0))/Math.max(50,a.gain||0)*.1;
  if(a.setup.course&&a.setup.course.toLowerCase()===b.setup.course?.toLowerCase())return base-1;
  if(!a.preview.length||!b.preview.length)return base+.25;
  return base+a.preview.reduce((s,p)=>s+Math.min(.15,Math.min(...b.preview.map(q=>Math.hypot((q[0]-p[0])*111000,(q[1]-p[1])*93000)))/5000),0)/a.preview.length
 };
 function suggest(key,other){
   const x=find(key),choices=data.filter(r=>r.id!==x.id).map(r=>[r.id,similarity(x,r)]);
   choices.sort((a,b)=>a[1]-b[1]);$(other).value=choices[0][0]
 }
 suggest('a','b');
 if(data.some(x=>x.id===params.get('b')&&x.id!==$('a').value))$('b').value=params.get('b');
 let request=0;
 async function splits(a,b){
   const rev=++request;
   if(!a.timed||!b.timed)return;
   try{
     const [x,y]=await Promise.all([details(a.id),details(b.id)]);
     if(rev!==request)return;
     const list=LoopGuide.splits(course,libraryPace(y,course),libraryPace(x,course));
     const valid=list.filter(r=>r.gap!=null);
     if(!valid.length)return;
     const fastest=valid.reduce((m,r)=>r.gap<m.gap?r:m);
     const url='/?ride='+b.id+'&against='+a.id;
     const max=Math.max(1,...valid.map(r=>Math.abs(r.gap)));
     const bars=list.map(r=>{
       const pct=r.gap==null?0:Math.abs(r.gap)/max*47;
       const status=r.gap==null?'uncertain GPS':LoopGuide.delta(r.gap);
       return '<a aria-label="'+esc('Replay '+r.name+', B '+status)+'" title="'+esc(r.name+' · '+status)+'" href="'+url+'#chapter='+(r.i+1)+'"><i style="height:'+Math.max(2,pct)+'%;'+(r.gap<=0?'bottom':'top')+':50%;background:'+(r.gap==null?'#848984':r.gap<=0?'#cdf753':'#fbb77e')+'"></i></a>'
     }).join('');
     $('compareResult').insertAdjacentHTML('afterbegin','<section class="chapterCompare"><div><h3>Fullerton · '+valid.length+' matched splits</h3><p>'+ (fastest.gap<-.5?'B gained the most at '+esc(fastest.name)+' · '+LoopGuide.clock(fastest.gap):'See how the gap changes along the lap.')+'</p></div><a href="'+url+'" class="primary">Ride B against A</a><div class="splitChart"><div>Time gained by B <span>↑ Faster &nbsp; ↓ Slower</span></div><div class="timeBars">'+bars+'</div><div class="splitLegend">Chapter 1<span>24</span></div></div><details class="lapSplits"><summary>Compare chapter times</summary><p>Elapsed seconds include stops. Unreliable sections are excluded.</p>'+valid.map(r=>'<a href="'+url+'#chapter='+(r.i+1)+'"><strong>'+esc(r.name)+'</strong><span>'+LoopGuide.clock(r.other)+' → '+LoopGuide.clock(r.seconds)+'</span><em>'+LoopGuide.delta(r.gap)+'</em></a>').join('')+'</details></section>')
   }catch{/* Independent routes keep their overall comparison only. */}
 }
 function paint(){
   const a=find('a'),b=find('b'),gap=b.elapsed-a.elapsed;
   splits(a,b);
   const row=(label,x,y,u='')=>'<tr><th scope="row">'+esc(label)+'</th><td>'+esc(x==null||x===''?'—':x+u)+'</td><td>'+esc(y==null||y===''?'—':y+u)+'</td></tr>';
   $('compareResult').innerHTML='<div class="over">ELAPSED TIME · B VS A</div><h2>'+(gap?clock(Math.abs(gap))+(gap>0?' longer':' shorter'):'Same elapsed time')+'</h2><p class="muted">'+(similarity(a,b)>.16?'Course match is uncertain. Compare the routes before drawing conclusions.':'Similar course estimates. Conditions may still differ.')+'</p><table><thead><tr><th>Measure</th><th>A</th><th>B</th></tr></thead><tbody>'+
    row('Distance',mi(a.distance),mi(b.distance),' mi')+row('Elapsed',clock(a.elapsed),clock(b.elapsed))+row('Moving',clock(a.moving),clock(b.moving))+row('Stopped',...([a,b].map(r=>r.moving==null?null:clock(r.elapsed-r.moving))))+row('Moving speed',pace(a),pace(b))+row('Ascent',ascent(a),ascent(b))+
    [['hr','Heart rate',' bpm'],['power','Avg power',' W'],['cadence','Cadence',' rpm']].map(([k,n,u])=>a[k]!=null||b[k]!=null?row(n,a[k],b[k],u):'').join('')+
    setupRows(a.setup,esc,b.setup)+'</tbody></table><p class="small muted">A blank value indicates missing data. The first pairing favors similar distances, climbing and route locations. These results describe the two rides and cannot isolate the effect of a tire or setup.</p><a class="secondary" href="/plan'+(b.pointCount?'?id='+b.id:'')+'">Plan a ride</a>'
 }
 for(const id of ['a','b'])$(id).onchange=()=>{if($('a').value===$('b').value)suggest(id,id==='a'?'b':'a');paint()};paint()
}
async function init(){
 const me=await api('me');email=me.email;$('me').textContent=email.slice(0,1).toUpperCase();
 [rides,presets]=await Promise.all([route==='/garage'?[]:list('rides'),list('bikes')]);
 if(route==='/insights'){
   main.innerHTML='<div id="goals"></div><div id="historyInsights"></div>';
   mountInsights($('historyInsights'),{rides,presets,selectedRideId:selected,loadRide:details});
   await mountGoals($('goals'),{rides,loadRide:details,api,examples:!!document.querySelector('meta[name="examples-local"]')})
 }else if(route==='/garage')garage();else if(route==='/plan')await plan();else if(route==='/compare')comparison();else if(selected)await detail();else history()
}
init().catch(e=>{main.innerHTML='<h1>Unable to open this page</h1><p>'+esc(e.message)+'</p><a href="/library" class="primary">My rides</a>'});
