import {importFiles,plannedTrack} from './import.js';

// The review retains scalar summaries only. Re-read the same immutable File
// objects after confirmation, retaining at most one outgoing batch of points.
const PAGE=24, MAX_BYTES=1_390_000;
const encoder=new TextEncoder();
const count=(n,s)=>n.toLocaleString()+' '+s+(n===1?'':'s');
const key=r=>JSON.stringify([r.providerId,r.source,r.start,r.distance,r.elapsed,r.title,r.points?.length,r.bike,r.unclassified,r.recorded]);
const totalsLabel=(n,c)=>c?(n>c?count(n-c,'ride')+' + ':'')+count(c,'course'):count(n,'ride');
const shortDate=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric'});
function details(r,course=false) {
  const parts=[r.source,(r.distance/1609.344).toLocaleString(undefined,{maximumFractionDigits:2})+' mi'];
  if(course)return ['Course',...parts,count(r.points.length,'GPS point')].join(' · ');
  if(r.start)parts.push(shortDate.format(new Date(r.start)));
  if(r.elapsed){
    const mins=Math.floor(r.elapsed/60),secs=Math.floor(r.elapsed%60);
    parts.push(mins>=60?Math.floor(mins/60)+'h '+mins%60+'m':mins+'m '+secs+'s');
  }
  if(!r.points)parts.push('Summary only');
  else if(r.recorded)parts.push('Recorded ride · GPS without elapsed time');
  else parts.push(r.points[0][3]==null?'GPS without point times':'GPS');
  if([r.hr,r.power,r.cadence,r.temp].some(x=>x!=null))parts.push('Sensors');
  if(r.bike)parts.push(r.bike);
  return parts.join(' · ');
}
// A GPX track does not say whether the clock came from a ride or a planner.
// Only a planned track or an explicit conversion discards ride metadata.
function asCourse({title,sport,source,distance,gain,points}){
  const track={title,sport,source,distance,points:points.map(([lat,lon,e,,d])=>[lat,lon,e,null,d,null,null,null])};
  if(gain!=null)track.gain=gain;
  return track;
}
// Garage snapshots can also contain notes and custom fields. Only offer
// equipment, weights and planning inputs here. Keep sensor values separate.
const gearFields=['bike','tires','frontPsi','rearPsi','bikeKg','weightKg','kitKg','watts','crr','suspension','frontTravel','rearTravel'];
function equipment(p){
  const setup={};
  for(const k of gearFields)if(p.setup?.[k]!=null&&p.setup[k]!=='')setup[k]=p.setup[k];
  return {name:p.name,setup};
}
function equipmentSummary(s){
  const parts=[s.bike,s.tires,s.suspension];
  for(const [key,label,unit] of [['frontPsi','Front','psi'],['rearPsi','Rear','psi'],['bikeKg','Bike','lb'],
    ['weightKg','Rider','lb'],['kitKg','Kit','lb'],['watts','Typical','W'],['crr','Crr',''],
    ['frontTravel','Front travel','mm'],['rearTravel','Rear travel','mm']]){
    if(s[key]==null)continue;
    const value=unit==='lb'?Math.round(s[key]*2.20462262*10)/10:s[key];
    parts.push((label+' '+value+' '+unit).trim());
  }
  return parts.filter(Boolean).join(' · ');
}
function el(tag,cls,text){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!=null)node.textContent=text;
  return node;
}
function button(text,cls,fn) {
  const b=el('button',cls,text);
  b.type='button';
  b.addEventListener('click',fn);
  return b;
}
function checkbox(text,checked,fn) {
  const label=el('label','im-check'),input=el('input');
  input.type='checkbox';input.checked=checked;
  input.addEventListener('change',()=>fn(input.checked));
  label.append(input,el('span','',text));
  return {label,input};
}
function line(...nodes){const row=el('div','im-row');row.append(...nodes);return row}
function note(text){return el('p','im-note',text)}
function heading(text){const h=el('h3','im-heading',text);h.tabIndex=-1;return h}
function sourceHelp(){
  const panel=el('details','im-help');
  panel.append(el('summary','','How to export your activities'));
  panel.append(note('Choose one or more GPS files, an activities CSV, a Strava archive or a Garmin export ZIP. Compressed .gz files work too.'));
  panel.append(note('GPX routes, untimed tracks and TCX or FIT courses are saved for planning. If your route planner added times to a GPX track, choose “Use as course” during review.'));
  const links=line();
  for(const [label,url] of [
    ['Strava export guide','https://support.strava.com/en-us/articles/15401919-how-do-i-export-my-strava-data'],
    ['Garmin export guide','https://support.garmin.com/en-US/?faq=W1TvTPW8JZ6LfJSfK512Q8']
  ]){
    const a=el('a','',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';links.append(a);
  }
  panel.append(links);
  return panel;
}
function issuesBox(total,shown){
  if(!total)return null;
  const box=el('details','im-help im-problems');
  box.append(el('summary','',count(total,'item')+' to review'));
  const list=el('ul','im-errors');
  for(const msg of shown)list.append(el('li','',msg));
  box.append(list);
  if(shown.length<total)box.append(note('Showing the first '+shown.length+' items.'));
  return box;
}
export function mountImport(root,{saveBatch,done,files,presets=[]}){
  const shell=el('div','imports');
  root.replaceChildren(shell);
  let disposed=false,operation=null,selectedFiles=[],units='km',rows=[],page=0;
  let skipped=0,invalid=0,issues=[],reviewed=0,consented=false;
  const garage=presets.map(equipment).filter(p=>Object.keys(p.setup).length);
  let totals={},lastId=null,lastCourse=false,setupIndex='';
  function active(ctrl){return !disposed&&operation===ctrl&&!ctrl.signal.aborted}
  function begin(){
    operation?.abort();
    operation=new AbortController();
    return operation;
  }
  function show(...nodes){
    if(disposed)return;
    shell.replaceChildren(...nodes.filter(Boolean));
    root.scrollTop=0;
  }
  function unitChoice(recheck){
    const label=el('label','im-units','CSV units if not labelled');
    const select=el('select');
    for(const [v,s] of [['km','Kilometres / metres'],['mi','Miles / feet']]){
      const option=el('option','',s);option.value=v;select.append(option);
    }
    select.value=units;
    select.addEventListener('change',()=>{units=select.value;if(recheck)scan(selectedFiles)});
    label.append(select);
    return label;
  }
  function picker(){
    operation?.abort();
    selectedFiles=[];rows=[];issues=[];
    const drop=el('div','im-drop');
    const input=el('input');
    input.type='file';input.multiple=true;input.hidden=true;input.accept='.gpx,.tcx,.fit,.csv,.zip,.gz';
    input.addEventListener('change',()=>{if(input.files.length)scan(Array.from(input.files))});
    const browse=button('Choose files','primary',()=>input.click());
    drop.append(input,browse,el('strong','','or drop rides and courses here'),note('GPX, TCX, FIT, CSV, ZIP or GZIP'));
    const over=e=>{e.preventDefault();e.stopPropagation();drop.classList.add('im-over')};
    for(const type of ['dragenter','dragover'])drop.addEventListener(type,over);
    drop.addEventListener('dragleave',()=>drop.classList.remove('im-over'));
    drop.addEventListener('drop',e=>{
      e.preventDefault();e.stopPropagation();drop.classList.remove('im-over');
      if(e.dataTransfer?.files.length)scan(Array.from(e.dataTransfer.files));
    });
    show(drop,note('Review your selection before saving. Original files stay on this device.'),unitChoice(false),sourceHelp());
  }
  function progress(label,action,fn){
    const title=heading(label),bar=el('progress','im-progress'),detail=note('Preparing files…');
    bar.setAttribute('aria-label',label);
    detail.setAttribute('role','status');
    const stop=button(action,'secondary',()=>{stop.disabled=true;fn(stop,detail)});
    show(title,bar,detail,line(stop));
    title.focus({preventScroll:true});
    return {bar,detail,stop};
  }
  async function scan(list){
    const ctrl=begin();
    selectedFiles=list;rows=[];page=0;reviewed=0;consented=false;setupIndex='';lastCourse=false;
    skipped=0;invalid=0;issues=[];totals={added:0,upgraded:0,duplicate:0,skipped:0};lastId=null;
    const {detail}=progress('Reading files on this device','Cancel scan',picker);
    let lastUpdate=0;
    try{
      for await(const item of importFiles(list,{units,signal:ctrl.signal})){
        if(!active(ctrl))return;
        if(item.ride){
          const r=item.ride;
          const course=plannedTrack(r),canConvert=!!r.points&&r.source==='GPX'&&!course;
          rows.push({title:r.title,detail:details(r),signature:key(r),unknown:!!r.unclassified,selected:!r.unclassified,
            course,canConvert,courseDetail:course||canConvert?details(r,true):'',hasBike:!!(r.bike||r.setup?.bike)});
        }else{
          if(item.skipped)skipped++;else invalid++;
          if(issues.length<60)issues.push((item.file||'File')+' — '+(item.error||item.skipped));
        }
        if(Date.now()-lastUpdate>90){
          detail.textContent=count(rows.length,'item')+' found · '+(skipped+invalid)+' skipped or unreadable';
          lastUpdate=Date.now();
        }
      }
    }catch{
      if(!active(ctrl))return;
      invalid++;
      issues.push('Could not finish reading these files. Try a smaller batch or extract the archive.');
    }
    if(!active(ctrl))return;
    reviewed=rows.length;
    if(!reviewed){
      show(heading('No rides or courses found'),note('Choose a cycling activity, a GPS course or a CSV containing activity summaries.'),
        issuesBox(invalid+skipped,issues),unitChoice(false),line(button('Choose other files','primary',picker)),sourceHelp());
    }else review();
  }
  function review(){
    if(disposed)return;
    consented=false;
    const pending=rows.filter(r=>!r.saved),unknown=pending.filter(r=>r.unknown).length;
    const title=heading('Review');
    const description=note('Files are still on this device.'+(unknown?' Confirm cycling for unclassified activities.':''));
    const courseNote=note('Courses keep the track and elevation. Times and sensors are left out, so courses stay out of your totals and goals.');
    const selectCycling=button('Select all cycling','secondary',()=>setKnown(true));
    const clear=button('Clear selection','plain',()=>setKnown(false));
    const selected=el('strong','im-count');selected.setAttribute('role','status');
    const list=el('div','im-list'),nav=el('div','im-row im-nav');
    const consent=checkbox('Save my selection to my private library, including GPS points, ride times, sensor readings and bike details when available.',false,yes=>{consented=yes;update()});
    consent.label.classList.add('im-consent');
    const submit=button('Save rides','primary',()=>{if(consented)save()});
    const restart=button('Choose other files','plain',picker);
    const setupBox=el('div','im-setup'),setupLabel=el('label','im-units','Garage setup · optional');
    const select=el('select'),setupNote=note('');
    setupNote.setAttribute('role','status');
    const empty=el('option','','Keep file details only');
    empty.value='';select.append(empty);
    garage.forEach((p,i)=>{
      const option=el('option','',p.name);
      option.value=String(i);select.append(option);
    });
    select.value=setupIndex;
    select.addEventListener('change',()=>{setupIndex=select.value;revoke();update()});
    setupLabel.append(select);setupBox.append(setupLabel,setupNote);
    function update(){
      let n=0,courses=0,selectedCourses=0,eligible=0,allKnown=true;
      for(const r of pending){
        if(r.course)courses++;
        if(r.selected){
          n++;
          if(r.course)selectedCourses++;
          else if(!r.hasBike)eligible++;
        }else if(!r.unknown)allKnown=false;
      }
      title.textContent='Review '+totalsLabel(pending.length,courses);
      courseNote.hidden=!courses;
      setupBox.hidden=!garage.length||!pending.some(r=>!r.course&&!r.hasBike);
      const preset=garage[setupIndex];
      setupNote.textContent=preset?'For '+count(eligible,'selected ride')+' without a bike · '+equipmentSummary(preset.setup)+
        '. GPS updates keep any saved bike and equipment edits. Only missing settings can be added.':
        'Apply one setup to selected rides without a bike. Courses and existing bike details stay unchanged.';
      selected.textContent=n.toLocaleString()+' of '+pending.length.toLocaleString()+' selected';
      selectCycling.disabled=allKnown;clear.disabled=!n;consent.input.disabled=!n;
      submit.textContent=!n&&courses===pending.length?'Save selected courses':'Save '+totalsLabel(n,selectedCourses);
      submit.disabled=!consented||!n;
    }
    function revoke(){consented=false;consent.input.checked=false}
    function setKnown(yes){
      for(const r of pending)if(!yes||!r.unknown)r.selected=yes;
      revoke();renderPage();
    }
    function renderPage(){
      page=Math.max(0,Math.min(page,Math.ceil(pending.length/PAGE)-1));
      list.replaceChildren();
      for(const r of pending.slice(page*PAGE,(page+1)*PAGE)){
        const c=checkbox(r.title,r.selected,value=>{r.selected=value;revoke();update()});
        const item=el('div','im-item');
        item.append(c.label);
        const copy=c.label.lastElementChild;
        const detail=el('small','');
        function refresh(){
          detail.textContent=r.course?r.courseDetail:r.detail;
          detail.className=r.course?'im-course':'';
        }
        refresh();copy.append(detail);
        if(r.unknown)copy.append(el('small','im-unclassified','Unclassified · Check to confirm cycling'));
        if(r.error)copy.append(el('small','im-error',r.error));
        if(r.canConvert){
          const convert=button('','plain im-convert',()=>{
            r.course=!r.course;revoke();refresh();update();
            actionLabel();
          });
          function actionLabel(){
            convert.textContent=r.course?'Keep as ride':'Use as course';
            convert.setAttribute('aria-label',convert.textContent+' — '+r.title);
          }
          actionLabel();
          item.append(convert);
        }
        list.append(item);
      }
      list.scrollTop=0;nav.replaceChildren();
      if(pending.length>PAGE){
        const change=delta=>{page+=delta;renderPage();list.querySelector('input')?.focus()};
        const prev=button('Previous','secondary',()=>change(-1)),next=button('Next','secondary',()=>change(1));
        prev.disabled=page===0;next.disabled=(page+1)*PAGE>=pending.length;
        nav.append(prev,note((page+1)+' / '+Math.ceil(pending.length/PAGE)),next);
      }
      update();
    }
    renderPage();
    const retry=rows.some(r=>r.saved);
    const unitRow=selectedFiles.some(f=>/\.(csv|zip)(\.gz)?$/i.test(f.name))&&!retry?unitChoice(true):null;
    show(title,description,issuesBox(invalid+skipped,issues),unitRow,line(selectCycling,clear),selected,list,nav,courseNote,setupBox,
      consent.label,note('Your original files stay on this device.'),line(submit,restart));
    title.focus({preventScroll:true});
  }
  async function save(){
    const ctrl=begin();
    const wanted=rows.filter(r=>r.selected&&!r.saved);
    if(!wanted.length)return;
    let stopping=false,finished=0,seen=0,networkError=false;
    const ui=progress('Saving your selection','Stop saving',(b,d)=>{
      stopping=true;b.textContent='Stopping…';d.textContent='Finishing any save already in progress…';
    });
    ui.bar.max=wanted.length;
    function paint(){
      ui.bar.value=finished;
      ui.detail.textContent=finished.toLocaleString()+' of '+wanted.length.toLocaleString()+' processed · '+totals.added+' added · '+totals.upgraded+' updated';
    }
    paint();
    for(const r of wanted)r.error=null;
    let batch=[],owners=[],size=2;
    async function flush(){
      if(!batch.length||networkError||stopping||!active(ctrl))return;
      let answers;
      try{
        answers=await saveBatch(batch);
        if(!Array.isArray(answers)||answers.length!==batch.length)throw new Error();
      }catch{
        networkError=true;
        if(active(ctrl))for(const row of owners)row.error='Save could not be confirmed. Retry this ride.';
        return;
      }
      if(!active(ctrl))return;
      answers.forEach((res,i)=>{
        const row=owners[i];
        if(!res||res.error||!Object.hasOwn(totals,res.status)){
          row.error=String(res?.error||'Unable to save this ride.').slice(0,220);
        }else{
          row.saved=true;row.selected=false;
          totals[res.status]++;
          if(res.status==='added'||res.status==='upgraded'){lastId=res.id;lastCourse=row.course}
          if(res.status==='upgraded')row.equipment=res.equipment;
        }
      });
      finished+=batch.length;batch=[];owners=[];size=2;paint();
    }
    try{
      for await(const item of importFiles(selectedFiles,{units,signal:ctrl.signal})){
        if(!active(ctrl))return;
        if(stopping||networkError)break;
        if(!item.ride)continue;
        const row=rows[seen++];
        if(!row||row.signature!==key(item.ride))throw new Error();
        if(!row.selected||row.saved)continue;
        const ride=row.course?asCourse(item.ride):item.ride;
        if(row.unknown)delete ride.unclassified; // explicitly confirmed as cycling
        const preset=garage[setupIndex];
        if(preset&&!row.course&&!row.hasBike){
          ride.setup={...preset.setup,...ride.setup};
          ride.preset=true;
        }
        const bytes=encoder.encode(JSON.stringify(ride)).length;
        if(bytes+2>MAX_BYTES){
          row.error='This ride is too large to save. Try a smaller export.';finished++;paint();continue;
        }
        if(batch.length>=20||size+bytes+1>MAX_BYTES)await flush();
        if(!active(ctrl))return;
        if(stopping||networkError)break;
        size+=bytes+(batch.length?1:0);
        batch.push(ride);owners.push(row);
        if(batch.length===20)await flush();
        if(finished+batch.length===wanted.length)break;
      }
      await flush();
    }catch{if(!active(ctrl))return;networkError=true}
    if(!active(ctrl))return;
    const remaining=wanted.filter(r=>!r.saved);
    const errors=remaining.filter(r=>r.error).map(r=>r.title+' — '+r.error);
    const changed=totals.added+totals.upgraded,one=changed===1&&lastId!=null;
    const summary=el('div','im-summary');
    for(const [name,n] of [['Added',totals.added],['Updated',totals.upgraded],['Duplicates',totals.duplicate],['Skipped',totals.skipped+skipped],['Unreadable',invalid],['Not saved',remaining.length]]){
      if(!n&&name!=='Added')continue;
      const stat=el('p','');stat.append(el('strong','',n.toLocaleString()),el('span','',name));summary.append(stat);
    }
    const retry=button('Review remaining','secondary',()=>{page=0;review()});
    const protectedRides=rows.filter(r=>r.equipment==='partial'||r.equipment==='skipped');
    let equipmentNote;
    if(protectedRides.length){
      const partial=protectedRides.filter(r=>r.equipment==='partial').length;
      const kept=protectedRides.length-partial;
      equipmentNote=el('div','im-setup');
      equipmentNote.append(note([kept&&'Garage setup skipped for '+count(kept,'ride'),
        partial&&'Garage setup partly applied to '+count(partial,'ride')].filter(Boolean).join('. ')+
        '. Your ride updates were saved. Existing bike and equipment settings were kept.'));
      const list=el('details','im-help');
      list.append(el('summary','','Affected rides'));
      for(const row of protectedRides.slice(0,60))list.append(note(row.title+' · '+(row.equipment==='partial'?'Partly applied':'Setup skipped')));
      if(protectedRides.length>60)list.append(note('Showing the first 60 rides.'));
      equipmentNote.append(list);
    }
    const actions=line(button(one?(lastCourse?'View course':'View ride'):'My rides','primary',()=>done(one?lastId:null)));
    if(remaining.length)actions.append(retry);
    else actions.append(button('Import more','secondary',picker));
    const reason=stopping?'Saving stopped':remaining.length?'Some rides need attention':'Import complete';
    show(heading(reason),summary,equipmentNote,networkError?note('Some saves could not be confirmed. Review the remaining rides and try again.'):null,
      remaining.length?note(count(remaining.length,'item')+' still selected for review.'):null,issuesBox(errors.length,errors.slice(0,60)),
      issuesBox(invalid+skipped,issues),actions);
  }
  if(files?.length)scan(Array.from(files));else picker();
  return ()=>{
    disposed=true;operation?.abort();rows=[];issues=[];selectedFiles=[];
    shell.remove();
  };
}
