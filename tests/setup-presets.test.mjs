import test from 'node:test';
import assert from 'node:assert/strict';
import {edit} from '../assets/lab/setup.js';

const presets=[
  {name:'A',setup:{bike:'MTB',tires:'Trail',frontPsi:24,weightKg:78.119,watts:160,custom:[
    {name:'Rebound',value:'3 clicks'},{name:'Insert',value:'Foam'}]}},
  {name:'B',setup:{bike:'Gravel',tires:'Path',frontPsi:32,custom:[{name:'Rebound',value:'9 clicks'}]}},
  {name:'Tires only',setup:{tires:'Grippy'}}
];
const esc=x=>String(x??'').replaceAll('<','&lt;');

// A minimal form adapter exercises the real change, input and save handlers.
function editor(t,ride,list=presets){
  const fields={},nodes={},details={},events={};
  const control=(value='',row=null)=>({value,focus(){},closest:q=>q==='details'?details:row});
  const group={children:[],closest:()=>({}),append(row){this.children.push(row)}};
  class Row {
    lastElementChild={};
    set innerHTML(html){this.inputs=[...html.matchAll(/value="([^"]*)"/g)].map(m=>control(m[1],this))}
    querySelectorAll(){return this.inputs}
    querySelector(){return this.inputs[0]}
    remove(){group.children=group.children.filter(row=>row!==this)}
  }
  globalThis.document={createElement:()=>new Row()};
  t.after(()=>{delete globalThis.document});
  const preview={querySelector:()=>nodes.override},get=k=>fields[k]??null;
  const find=q=>nodes[q]??={};
  const form={querySelector:find,elements:{namedItem:get},addEventListener(k,fn){events[k]=fn}};
  Object.assign(nodes,{form,'#custom':group,'#presetPreview':preview,override:{}});
  const root={querySelector:find,set innerHTML(html){
    for(const [,tag,name,attrs] of html.matchAll(/<(input|textarea|select)[^>]*? name="(\w+)"([^>]*)>/g)){
      const value=tag==='textarea'?html.match(/<textarea[^>]*>(.*?)<\/textarea>/)?.[1]:attrs.match(/value="([^"]*)"/)?.[1];
      fields[name]=control(value);
    }
  }};
  let saved;
  edit(root,{r:ride,presets:list,esc,bike:false,done(){},
    saveBatch:async ([r])=>{saved={...r,id:'test',version:1};return [{id:'test',status:'added'}]},
    api:async (url,method,body)=>{
      assert.equal(url,'rides/test');assert.equal(method,'PATCH');
      saved={...ride,...body};return {id:ride.id}
    }});
  if(!ride){get('title').value='Evening';get('elapsed').value='45';get('miles').value='8'}
  return {details,preview,group,get,override:()=>nodes.override.onclick(),
    select(index){get('preset').value=String(index);get('preset').onchange()},
    input(field,value){field.value=value;events.input({target:field})},
    async save(){
      await form.onsubmit({preventDefault(){}});
      assert.equal(find('.formError').textContent,'');return saved
    }};
}

test('A → B removes A-only values, replaces shared custom fields and saves a clean B snapshot',async t=>{
  const ui=editor(t);
  ui.select(0);assert.equal(ui.details.open,true);
  assert.equal(ui.group.children[0].inputs[1].value,'3 clicks');
  ui.select(1);assert.equal(ui.preview.hidden,true);
  assert.equal(ui.group.children.length,1);
  assert.equal(ui.group.children[0].inputs[1].value,'9 clicks');
  assert.equal(ui.get('watts').value,'');assert.equal(ui.get('weightKg').value,'');
  const saved=await ui.save();
  assert.deepEqual(saved.setup,presets[1].setup);
  assert.deepEqual((await editor(t,saved).save()).setup,presets[1].setup);
});

test('partial presets preserve saved equipment, exact SI values, notes and custom fields',async t=>{
  const setup={bike:'Trail',weightKg:80,watts:155,frontPsi:23,notes:'Keep',custom:[{name:'Ride fuel',value:'Apple'}]};
  const ui=editor(t,{id:'test',title:'Morning',setup,version:1});
  ui.select(2);
  assert.deepEqual((await ui.save()).setup,{...setup,tires:'Grippy'});
  ui.select('');
  assert.deepEqual((await ui.save()).setup,setup);
});

test('manual edits survive switching and clearing, including modified custom rows and intentional blanks',async t=>{
  const ui=editor(t);
  ui.input(ui.get('watts'),'170');
  ui.select(0);
  ui.input(ui.get('frontPsi'),'');
  ui.input(ui.group.children[0].inputs[1],'5 clicks');
  ui.select(1);
  assert.equal(ui.get('bike').value,'Gravel');
  assert.equal(ui.get('frontPsi').value,'');
  assert.match(ui.preview.innerHTML,/5 clicks → 9 clicks/);
  assert.match(ui.preview.innerHTML,/Blank → 32 psi/);
  ui.select('');
  assert.equal(ui.preview.hidden,true);
  assert.deepEqual((await ui.save()).setup,{watts:170,custom:[{name:'Rebound',value:'5 clicks'}]});
});

test('conflict preview is reversible and cannot overwrite an entry edited after preview',async t=>{
  const setup={bike:'Road',custom:[{name:'rebound',value:'Manual'}]};
  const ui=editor(t,{id:'test',title:'Test',setup,version:1});
  ui.select(0);
  assert.match(ui.preview.innerHTML,/Road → MTB/);
  assert.match(ui.preview.innerHTML,/Manual → 3 clicks/);
  assert.equal(ui.get('bike').value,'Road');
  ui.input(ui.get('bike'),'Road II');
  assert.doesNotMatch(ui.preview.innerHTML,/Road → MTB/);
  ui.override();
  assert.equal(ui.get('bike').value,'Road II');
  assert.equal(ui.group.children[0].inputs[1].value,'3 clicks');
  assert.equal((await ui.save()).setup.weightKg,78.119);
  ui.select('');
  assert.deepEqual((await ui.save()).setup,{...setup,bike:'Road II'});
});

test('custom field limit never evicts rider values and omitted labels are escaped',async t=>{
  const custom=Array.from({length:16},(_,i)=>({name:'Custom '+i,value:'kept'}));
  const ui=editor(t,{id:'test',title:'Morning',setup:{custom},version:1},
    [{name:'Limit',setup:{custom:[{name:'<tag>',value:'unsafe'}]}}]);
  ui.select(0);
  assert.match(ui.preview.innerHTML,/16 custom fields/);
  assert.match(ui.preview.innerHTML,/&lt;tag>/);
  assert.deepEqual((await ui.save()).setup.custom,custom);
});
