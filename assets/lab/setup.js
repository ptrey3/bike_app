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
 (!bike&&presets.length?'<label>Load setup<select name="preset"><option value="">Choose a saved setup</option>'+presets.map((p,i)=>'<option value="'+i+'">'+esc(p.name)+'</option>').join('')+'</select></label>':'')+
 '<details '+(bike?'open':'')+'><summary>Bike & equipment</summary><div class="pair">'+basics.map(field).join('')+'</div><p class="small muted">All setup fields are optional. Enter rolling resistance only if you have an estimate. Tire pressure alone does not determine it.</p></details>'+
 (bike?'':'<details '+(s.surface||s.weather?'open':'')+'><summary>Conditions & effort</summary><div class="pair">'+conditions.map(field).join('')+'</div></details>')+
 '<label>Notes<textarea name="notes" placeholder="'+(bike?'What makes this setup different?':saved?'Key turns, surfaces or places to stop':'How did the ride feel? What would you change?')+'" rows="3" maxlength="3000">'+esc(s.notes)+'</textarea></label>'+
 '<details '+(s.custom?.length?'open':'')+'><summary>Custom fields</summary><p class="small muted">Track up to 16 extra variables. Choose a previous label or type your own.</p><datalist id="customLabels">'+[...suggestions].map(x=>'<option value="'+esc(x)+'"></option>').join('')+'</datalist><div id="custom"></div><button type="button" class="secondary" id="addField">Add field</button></details>'+
 '<div role="alert" class="formError"></div><div class="formEnd"><button class="primary" type="submit">'+(bike?'Save setup':manual?'Save ride':'Save changes')+'</button>'+(r?'<button type="button" class="textDanger" id="remove">Delete '+(bike?'setup':saved?'course':'ride')+'</button>':'')+'</div></form>';
 const form=root.querySelector('form'),get=k=>form.elements.namedItem(k),group=root.querySelector('#custom'),err=form.querySelector('.formError');
 function add(c={}){
   if(group.children.length>=16)return;
   const row=document.createElement('div');row.className='customRow';
   row.innerHTML='<label>Field<input list="customLabels" required maxlength="48" placeholder="Fork setting" value="'+esc(c.name)+'"></label><label>Value<input required maxlength="200" placeholder="4 clicks" value="'+esc(c.value)+'"></label><button type="button" aria-label="Remove field">×</button>';
   row.lastElementChild.onclick=()=>{row.remove();root.querySelector('#addField').disabled=false};group.append(row);
   root.querySelector('#addField').disabled=group.children.length>=16;
   if(!c.name)row.querySelector('input').focus()
 }
 for(const c of s.custom||[])add(c);
 root.querySelector('#addField').onclick=()=>add();
 if(r)root.querySelector('#remove').onclick=remove;
 if(get('preset'))get('preset').onchange=e=>{
   const preset=presets[e.target.value];if(!preset)return;
   const item=preset.setup;
   for(const f of basics)get(f[0]).value=show(f,item[f[0]]);
   const used=new Set([...group.children].map(row=>row.querySelector('input').value));
   for(const c of item.custom||[])if(!used.has(c.name))add(c);
   if(group.children.length)group.closest('details').open=true
 };
 form.addEventListener('invalid',e=>{const section=e.target.closest('details');if(section)section.open=true},true);
 form.onsubmit=async e=>{
   e.preventDefault();const submit=form.querySelector('[type=submit]');submit.disabled=true;err.textContent='';
   try{
     const title=get('title').value.trim();if(!title)throw Error('Give this entry a name.');
     const setup={};
     for(const f of (bike?basics:fields)){
       const v=get(f[0]).value.trim();
       if(v)setup[f[0]]=typeof f[2]==='string'?(Number(v)-(f[6]??0))/(f[5]??1):v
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
