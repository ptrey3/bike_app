const LB=2.20462262185,FT=3.28084;
const basics=[
 ['bike','Bike'],['tires','Tires'],['frontPsi','Front pressure','psi',0,400],['rearPsi','Rear pressure','psi',0,400],
 ['bikeKg','Bike weight','lb',1,550,LB],['weightKg','Rider weight','lb',5,1200,LB],['kitKg','Gear & water','lb',0,400,LB],
 ['watts','Typical power','W',0,5000],['crr','Rolling resistance','Crr',.002,.08],['suspension','Suspension'],
 ['frontTravel','Front travel','mm',0,400],['rearTravel','Rear travel','mm',0,400]
];
const conditions=[
 ['course','Course'],['terrain','Terrain'],['surface','Surface',['Hardpack','Loose dirt','Paved','Mixed','Gravel','Muddy','Sand']],
 ['weather','Weather',['Sunny','Overcast','Fog','Rain','Windy','Snow']],
 ['temp','Temperature','°F',-100,190,1.8,32],['wind','Wind speed','mph',0,200],
 ['windDir','Wind direction',['Headwind','Tailwind','Crosswind','Variable','Calm']],
 ['traffic','Traffic',['Clear','Light','Moderate','Heavy']],['stops','Stopped','min',0,10000],
 ['effort','Perceived effort','1–10',1,10]
];
const fields=[...basics,...conditions];
const show=(f,v)=>v==null?'':typeof f[2]==='string'?String(+(v*(f[5]??1)+(f[6]??0)).toFixed(f[0]==='crr'?4:2)):v;
export function setupRows(setup,esc,other){
 function pairs(x){
   const rows=new Map();
   for(let f of fields){
    const v=show(f,x[f[0]]);if(v!=='')rows.set(f[1],v+(typeof f[2]==='string'?' '+f[2]:''))
   }
   for(const c of x.custom||[])rows.set('• '+c.name,c.value);
   if(x.notes)rows.set('Notes',x.notes);
   return rows
 }
 const a=pairs(setup),b=pairs(other||{});
 if(other)return [...new Set([...a.keys(),...b.keys()])].map(k=>'<tr><th scope="row">'+esc(k)+'</th><td>'+esc(a.get(k)||'—')+'</td><td>'+esc(b.get(k)||'—')+'</td></tr>').join('');
 return a.size?'<dl class="facts">'+[...a].map(([n,v])=>'<div><dt>'+esc(n)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>':''
}
// Keep the live form as the rider's draft. Only undo values written by the
// last preset. A subsequent input event gives that field back to the rider.
function connectPresets({form,get,group,add,presets,esc}){
 const select=get('preset'),preview=form.querySelector('#presetPreview');
 const applied=new Map(),inserted=new Set(),edited=new WeakSet(),conflicts=new Map();
 const nameKey=name=>name.trim().replace(/\s+/g,' ').normalize('NFC').toLowerCase();
 let omitted=[];
 function write(field,value){
   applied.set(field,field.value);
   field.value=value
 }
 function offer(field,label,value,unit=''){
   if(field.value===value)return;
   if(!field.value&&!edited.has(field)){write(field,value);return}
   const old=field.value?field.value+unit:'Blank';
   conflicts.set(field,{value,text:label+' · '+old+' → '+value+unit})
 }
 function review(){
   preview.hidden=!conflicts.size&&!omitted.length;
   preview.innerHTML=(conflicts.size?
     '<strong>Kept your entries</strong><ul>'+[...conflicts.values()].map(c=>'<li>'+esc(c.text)+'</li>').join('')+
     '</ul><button type="button" class="secondary">Use setup values instead</button>':'')+
     (omitted.length?'<div>16 custom fields maximum. Left out '+esc(omitted.join(', '))+'.</div>':'');
   if(conflicts.size)preview.querySelector('button').onclick=()=>{
     for(const [field,{value}] of conflicts)write(field,value);
     conflicts.clear();review();select.focus()
   }
 }
 function keep(field){
   edited.add(field);applied.delete(field);
   if(conflicts.delete(field))review()
 }
 function keepRow(row){
   inserted.delete(row);
   for(const field of row.querySelectorAll('input'))keep(field)
 }
 form.addEventListener('input',e=>{
   const row=e.target.closest('.customRow');
   if(row)keepRow(row);else keep(e.target)
 });
 select.onchange=()=>{
   for(const [field,before] of applied)field.value=before;
   for(const row of inserted)row.remove();
   form.querySelector('#addField').disabled=group.children.length>=16;
   applied.clear();inserted.clear();conflicts.clear();omitted=[];
   const item=presets[select.value]?.setup;
   if(item){
     get('bike').closest('details').open=true;
     for(const f of basics){
       const v=show(f,item[f[0]]);
       if(v!=='')offer(get(f[0]),f[1],v,typeof f[2]==='string'?' '+f[2]:'')
     }
     const existing=new Map();
     for(const row of group.children){
       const [name,value]=row.querySelectorAll('input');
       existing.set(nameKey(name.value),value)
     }
     const custom=new Map((item.custom||[]).map(c=>[nameKey(c.name),c]));
     for(const [key,c] of custom){
       if(existing.has(key))offer(existing.get(key),c.name,c.value);
       else{
         const row=add(c);
         if(row)inserted.add(row);else omitted.push(c.name)
       }
     }
     if(custom.size)group.closest('details').open=true
   }
   review()
 };
 return keepRow
}
export function edit(root,{r,bike,rides=[],saved=false,snapshot,presets,esc,api,saveBatch,done,remove}){
 const s=r?.setup||snapshot||{},manual=!r&&!bike;
 const suggestions=new Set(['Fork rebound','Shock pressure (psi)','Tire insert','Chain lube']);
 if(!bike)for(const key of ['Sleep (hours)','Fuel (g carbs)','Water (oz)','Trail conditions','Group size','Recovery'])suggestions.add(key);
 for(const entry of [...presets,...rides]){
   for(const c of entry.setup?.custom||[])suggestions.add(c.name);
   if(suggestions.size>=100)break
 }
 const field=([k,label,type,min,max])=>{
   const v=show(fields.find(f=>f[0]===k),s[k]);
   const a='<label>'+label+(typeof type==='string'?' ('+type+')':'');
   return a+(Array.isArray(type)?'<select name="'+k+'"><option value="">Choose</option>'+type.map(x=>'<option'+(x===v?' selected':'')+'>'+x+'</option>').join('')+'</select>':
   '<input name="'+k+'" value="'+esc(v)+'" '+(type?'type="number" inputmode="'+(min<0?'text':'decimal')+'" min="'+min+'" max="'+max+'" step="any"':'maxlength="120"')+'>')+'</label>'
 };
 const date=new Date(),today=new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,16);
 root.innerHTML='<form id="setupForm"><label>'+(bike?'Setup name':saved?'Course name':'Ride name')+'<input name="title" maxlength="120" required value="'+esc(bike?r?.name||s.bike:r?.title)+'" placeholder="'+(bike?'Weekend trail setup':'Morning loop')+'"></label>'+
 (manual?'<div class="pair"><label>Start · local time<input type="datetime-local" name="start" required value="'+today+'"></label><label>Distance (mi)<input type="number" step="any" min="0" max="5000" name="miles" required></label><label>Elapsed (min)<input type="number" step="any" min=".01" max="525600" name="elapsed" required></label><label>Climbing (ft)<input type="number" step="any" min="0" name="gain"></label></div>':'')+
 (!bike&&presets.length?'<label>Load setup<select name="preset"><option value="">No setup selected</option>'+presets.map((p,i)=>'<option value="'+i+'">'+esc(p.name)+'</option>').join('')+'</select></label><div id="presetPreview" class="small" role="status" hidden></div>':'')+
 '<details '+(bike?'open':'')+'><summary>Bike & equipment</summary><div class="pair">'+basics.map(field).join('')+'</div><p class="small muted">All setup fields are optional. Enter rolling resistance only if you have an estimate. Tire pressure alone does not determine it.</p></details>'+
 (bike?'':'<details '+(s.surface||s.weather?'open':'')+'><summary>Conditions & effort</summary><div class="pair">'+conditions.map(field).join('')+'</div></details>')+
 '<label>Notes<textarea name="notes" placeholder="'+(bike?'What makes this setup different?':saved?'Key turns, surfaces or places to stop':'How did the ride feel? What would you change?')+'" rows="3" maxlength="3000">'+esc(s.notes)+'</textarea></label>'+
 '<details '+(s.custom?.length?'open':'')+'><summary>Custom fields</summary><p class="small muted">Track up to 16 extra variables. Choose a previous label or type your own.</p><datalist id="customLabels">'+[...suggestions].map(x=>'<option value="'+esc(x)+'"></option>').join('')+'</datalist><div id="custom"></div><button type="button" class="secondary" id="addField">Add field</button></details>'+
 '<div role="alert" class="formError"></div><div class="formEnd"><button class="primary" type="submit">'+(bike?'Save setup':manual?'Save ride':'Save changes')+'</button>'+(r?'<button type="button" class="textDanger" id="remove">Delete '+(bike?'setup':saved?'course':'ride')+'</button>':'')+'</div></form>';
 const form=root.querySelector('form'),get=k=>form.elements.namedItem(k),group=root.querySelector('#custom'),err=form.querySelector('.formError');
 const forgetRow=get('preset')?connectPresets({form,get,group,add,presets,esc}):null;
 function add(c={}){
   if(group.children.length>=16)return;
   const row=document.createElement('div');row.className='customRow';
   row.innerHTML='<label>Field<input list="customLabels" required maxlength="48" placeholder="Fork setting" value="'+esc(c.name)+'"></label><label>Value<input required maxlength="200" placeholder="4 clicks" value="'+esc(c.value)+'"></label><button type="button" aria-label="Remove field">×</button>';
   row.lastElementChild.onclick=()=>{forgetRow?.(row);row.remove();root.querySelector('#addField').disabled=false};group.append(row);
   root.querySelector('#addField').disabled=group.children.length>=16;
   if(!c.name)row.querySelector('input').focus()
   return row
 }
 for(const c of s.custom||[])add(c);
 root.querySelector('#addField').onclick=()=>add();
 if(r)root.querySelector('#remove').onclick=remove;
 form.addEventListener('invalid',e=>{const section=e.target.closest('details');if(section)section.open=true},true);
 form.onsubmit=async e=>{
   e.preventDefault();const submit=form.querySelector('[type=submit]');submit.disabled=true;err.textContent='';
   try{
     const title=get('title').value.trim();if(!title)throw Error('Give this entry a name.');
     const setup={},preset=presets[get('preset')?.value]?.setup;
     for(const f of (bike?basics:fields)){
       const k=f[0],v=get(k).value.trim();
       if(!v)continue;
       // Avoid rounding saved SI values through the display units on each edit.
       if(typeof f[2]!=='string')setup[k]=v;
       else if(v===show(f,s[k]))setup[k]=s[k];
       else if(v===show(f,preset?.[k]))setup[k]=preset[k];
       else setup[k]=(Number(v)-(f[6]??0))/(f[5]??1)
     }
     const notes=get('notes').value.trim();if(notes)setup.notes=notes;
     if(group.children.length)setup.custom=[...group.children].map(row=>{const [n,v]=row.querySelectorAll('input');return {name:n.value.trim(),value:v.value.trim()}});
     if(manual){
       const elapsed=Number(get('elapsed').value)*60;
       if(setup.stops*60>elapsed)throw Error('Time stopped cannot exceed elapsed time.');
       const [result]=await saveBatch([{title,setup,source:'Manual',sport:'Ride',distance:Number(get('miles').value)*1609.344,start:new Date(get('start').value).toISOString(),elapsed,moving:setup.stops!=null?elapsed-setup.stops*60:null,gain:get('gain').value?Number(get('gain').value)/FT:null}]);
       if(result.status==='duplicate')throw Error('A matching ride is already in your library.');
       if(result.error)throw Error(result.error);
       done(result.id)
     }else{
       const result=await api((bike?'bikes':'rides')+(r?'/'+r.id:''),r?'PATCH':'POST',{[bike?'name':'title']:title,setup,version:r?.version});
       done(result.id)
     }
   }catch(ex){err.textContent=ex.message;submit.disabled=false}
 }
}
