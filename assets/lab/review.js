import {importFiles} from './import.js';

// The review retains scalar summaries only. Re-read the same immutable File
// objects after confirmation, retaining at most one outgoing batch of points.
const PAGE=24, MAX_BYTES=1_390_000;
const encoder=new TextEncoder();
const count=(n,s)=>n.toLocaleString()+' '+s+(n===1?'':'s');
const key=r=>JSON.stringify([r.providerId,r.source,r.start,r.distance,r.elapsed,r.title,r.points?.length]);
const shortDate=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric'});
function details(r) {
  const parts=[r.source,(r.distance/1609.344).toLocaleString(undefined,{maximumFractionDigits:2})+' mi'];
  if(r.start)parts.push(shortDate.format(new Date(r.start)));
  if(r.elapsed){
    const mins=Math.floor(r.elapsed/60),secs=Math.floor(r.elapsed%60);
    parts.push(mins>=60?Math.floor(mins/60)+'h '+mins%60+'m':mins+'m '+secs+'s');
  }
  if(!r.points)parts.push('Summary only');
  else if(!r.elapsed)parts.push('Untimed route');
  if(r.bike)parts.push(r.bike);
  return parts.join(' · ');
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
  panel.append(note('Select GPX, TCX, FIT or an activities CSV. You can also choose a ZIP archive or .gz files directly. An untimed GPX becomes a route.'));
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
export function mountImport(root,{saveBatch,done,files}){
  const shell=el('div','imports');
  root.replaceChildren(shell);
  let disposed=false,operation=null,selectedFiles=[],units='km',rows=[],page=0;
  let skipped=0,invalid=0,issues=[],reviewed=0,consented=false;
  let totals={},lastId=null;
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
    drop.append(input,browse,el('strong','','or drop ride files here'),note('GPX, TCX, FIT, CSV, ZIP or GZIP'));
    const over=e=>{e.preventDefault();e.stopPropagation();drop.classList.add('im-over')};
    for(const type of ['dragenter','dragover'])drop.addEventListener(type,over);
    drop.addEventListener('dragleave',()=>drop.classList.remove('im-over'));
    drop.addEventListener('drop',e=>{
      e.preventDefault();e.stopPropagation();drop.classList.remove('im-over');
      if(e.dataTransfer?.files.length)scan(Array.from(e.dataTransfer.files));
    });
    show(drop,note('Review rides on this device before saving. Original files stay on your device.'),unitChoice(false),sourceHelp());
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
    selectedFiles=list;rows=[];page=0;reviewed=0;consented=false;
    skipped=0;invalid=0;issues=[];totals={added:0,upgraded:0,duplicate:0,skipped:0};lastId=null;
    const {detail}=progress('Reading files on this device','Cancel scan',picker);
    let lastUpdate=0;
    try{
      for await(const item of importFiles(list,{units,signal:ctrl.signal})){
        if(!active(ctrl))return;
        if(item.ride){
          const r=item.ride;
          rows.push({title:r.title,detail:details(r),signature:key(r),unknown:!!r.unclassified,selected:!r.unclassified});
        }else{
          if(item.skipped)skipped++;else invalid++;
          if(issues.length<60)issues.push((item.file||'File')+' — '+(item.error||item.skipped));
        }
        if(Date.now()-lastUpdate>90){
          detail.textContent=count(rows.length,'ride')+' found · '+(skipped+invalid)+' skipped or unreadable';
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
      show(heading('No rides found'),note('Choose a cycling activity file or a CSV containing activity summaries.'),
        issuesBox(invalid+skipped,issues),unitChoice(false),line(button('Choose other files','primary',picker)),sourceHelp());
    }else review();
  }
  function review(){
    if(disposed)return;
    consented=false;
    const pending=rows.filter(r=>!r.saved),unknown=pending.filter(r=>r.unknown).length;
    const title=heading('Review '+count(pending.length,'ride'));
    const description=note('Files are still on this device.'+(unknown?' Confirm cycling for unclassified activities.':''));
    const selectCycling=button('Select all cycling','secondary',()=>setKnown(true));
    const clear=button('Clear selection','plain',()=>setKnown(false));
    const selected=el('strong','im-count');selected.setAttribute('role','status');
    const list=el('div','im-list'),nav=el('div','im-row im-nav');
    const consent=checkbox('Save the selected rides to this rider library, including GPS points, timestamps, sensor readings and bike details when available.',false,yes=>{consented=yes;update()});
    consent.label.classList.add('im-consent');
    const submit=button('Save rides','primary',()=>{if(consented)save()});
    const restart=button('Choose other files','plain',picker);
    function update(){
      let n=0,allKnown=true;
      for(const r of pending){if(r.selected)n++;else if(!r.unknown)allKnown=false}
      selected.textContent=n.toLocaleString()+' of '+pending.length.toLocaleString()+' selected';
      selectCycling.disabled=allKnown;clear.disabled=!n;consent.input.disabled=!n;
      submit.textContent='Save '+count(n,'ride');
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
        c.label.classList.add('im-item');
        const copy=c.label.lastElementChild;
        copy.append(el('small','',r.detail));
        if(r.unknown)copy.append(el('small','im-unclassified','Unclassified · Check to confirm cycling'));
        if(r.error)copy.append(el('small','im-error',r.error));
        list.append(c.label);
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
    show(title,description,issuesBox(invalid+skipped,issues),unitRow,line(selectCycling,clear),selected,list,nav,
      consent.label,note('Only processed ride data is saved. Your original files stay on this device.'),line(submit,restart));
    title.focus({preventScroll:true});
  }
  async function save(){
    const ctrl=begin();
    const wanted=rows.filter(r=>r.selected&&!r.saved);
    if(!wanted.length)return;
    let stopping=false,finished=0,seen=0,networkError=false;
    const ui=progress('Saving selected rides','Stop saving',(b,d)=>{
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
          if(res.status==='added'||res.status==='upgraded')lastId=res.id;
        }
      });
      finished+=batch.length;batch=[];owners=[];size=2;paint();
    }
    try{
      for await(const item of importFiles(selectedFiles,{units,signal:ctrl.signal})){
        if(!active(ctrl))return;
        if(stopping||networkError)break;
        if(!item.ride)continue;
        const row=rows[seen++],ride=item.ride;
        if(!row||row.signature!==key(ride))throw new Error();
        if(!row.selected||row.saved)continue;
        if(row.unknown)delete ride.unclassified; // explicitly confirmed as cycling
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
    const actions=line(button(one?'View ride':'My rides','primary',()=>done(one?lastId:null)));
    if(remaining.length)actions.append(retry);
    else actions.append(button('Import more','secondary',picker));
    const reason=stopping?'Saving stopped':remaining.length?'Some rides need attention':'Import complete';
    show(heading(reason),summary,networkError?note('Some saves could not be confirmed. Review the remaining rides and try again.'):null,
      remaining.length?note(count(remaining.length,'ride')+' still selected for review.'):null,issuesBox(errors.length,errors.slice(0,60)),
      issuesBox(invalid+skipped,issues),actions);
  }
  if(files?.length)scan(Array.from(files));else picker();
  return ()=>{
    disposed=true;operation?.abort();rows=[];issues=[];selectedFiles=[];
    shell.remove();
  };
}
