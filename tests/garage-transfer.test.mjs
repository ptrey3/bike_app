import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveObjectURL} from 'node:buffer';
import {mountTransfer,readBackup} from '../assets/lab/transfer.js';

// Synthetic records. No disk, network or real downloads.
const ride={title:'Private ride',sport:'Ride',source:'CSV',distance:24,setup:{},points:[]};
const red={name:'Red',setup:{bike:'Trail',rearPsi:24}};
const blue={name:'Blue',setup:{bike:'Gravel',custom:[{name:'Bell',value:'Yes'}]}};
const backup=presets=>({format:'fullerton-loop-library',version:1,rides:[ride],presets});

class Control{
  constructor(tag){this.tag=tag}
  children=[];classList={toggle(){}};parentElement={};
  append(...items){this.children.push(...items)}
  replaceChildren(){this.children=[]}
  setAttribute(key,value){this[key]=value}
  removeAttribute(key){delete this[key]}
  click(){}
  focus(){}
  querySelectorAll(tag){
    return [...(this.tag===tag?[this]:[]),...this.children.flatMap(x=>x.querySelectorAll?.(tag)??[])]
  }
  querySelector(key){
    if(key==='input:checked')return this.querySelectorAll('input').find(x=>x.checked);
    throw Error('Unexpected selector '+key)
  }
}

function garage(t,presets=[]){
  const elements={},tabs=[],exports=[],writes=[];
  const root={
    set innerHTML(html){
      this.html=html;
      for(const [,key,value] of html.matchAll(/ data-(\w+)(?:="(\w+)")?/g)){
        const node=elements[value||key]=new Control();
        node.dataset={[key]:value};
        if(key==='tab')tabs.push(node);
        if(key==='export')exports.push(node);
      }
    },
    firstElementChild:{
      querySelectorAll:key=>key==='[data-tab]'?tabs:exports,
      querySelector:key=>elements[key.match(/"(.*?)"/)?.[1]??key.slice(6,-1)]??null
    }
  };
  global.document={createElement:tag=>new Control(tag)};
  const cleanup=mountTransfer(root,{garageOnly:true,presets,rides:[{...ride,id:'a',pointCount:9}],selectedRideId:'a',
    loadRide:()=>{throw Error('Unexpected ride read')},
    saveBatch:async(...args)=>{writes.push(['rides',...args]);return []},
    api:async(...args)=>{writes.push(args);return {id:'new'}}
  });
  t.after(()=>{cleanup();delete global.document});
  const upload=async data=>{
    if(elements.in.hidden)tabs.find(button=>button.dataset.tab==='in').onclick();
    elements.input.files=[new File([JSON.stringify(data)],'mixed.json')];
    await elements.input.onchange();
    return elements.records.querySelectorAll('input')
  };
  return {html:root.html,ui:elements,writes,upload}
}
function check(input,checked){input.checked=checked;input.onchange()}

test('Garage downloads omit ride records, timestamps and GPS options',async t=>{
  const {html,ui,writes}=garage(t,[red,blue]);
  assert.match(html,/Garage setups only/);
  assert.doesNotMatch(html,/GPX|data-which|Entire library/);
  await ui.json.onclick();
  assert.match(ui.file.download,/^garage-backup-.*\.json$/);
  const data=readBackup(await resolveObjectURL(ui.file.href).text());
  assert.deepEqual(data.rides,[]);
  assert.deepEqual(data.presets,[red,blue]);
  await ui.csv.onclick();
  const csv=await resolveObjectURL(ui.file.href).text();
  assert.match(csv,/"setup_name"/);
  assert.match(csv,/"Blue"/);
  assert.match(csv,/"Bell","Yes"/);
  assert.doesNotMatch(csv,/Private ride|gps_samples|start_date_utc/);
  assert.deepEqual(writes,[])
});

test('A mixed backup restores only individually confirmed Garage setups',async t=>{
  const {upload,ui,writes}=garage(t);
  assert.equal(ui.json.disabled,true);
  const [all,first,second]=await upload(backup([red,blue]));
  assert.equal(first.name,'presets');
  assert.equal(second.name,'presets');
  check(ui.consent,true);
  check(all,false);
  assert.equal(ui.consent.checked,false);
  check(ui.consent,true);
  assert.equal(ui.restore.disabled,true);
  check(second,true);
  assert.equal(all.indeterminate,true);
  await ui.restore.onclick();
  assert.deepEqual(writes,[]);
  check(ui.consent,true);
  await ui.restore.onclick();
  assert.deepEqual(writes,[['bikes','POST',{...blue,restore:true}]]);
  assert.equal(ui.results.textContent,'1 setup added')
});

test('A rides-only backup clears the previous selection and cannot write',async t=>{
  const {upload,ui,writes}=garage(t);
  await upload(backup([red]));
  check(ui.consent,true);
  assert.equal(ui.restore.disabled,false);
  const options=await upload(backup([]));
  assert.equal(options.length,0);
  assert.match(ui.state.textContent,/No Garage setups/);
  assert.equal(ui.review.hidden,true);
  assert.equal(ui.restore.disabled,true);
  await ui.restore.onclick();
  assert.deepEqual(writes,[])
});

test('Existing names block writes until explicitly renamed or unchecked',async t=>{
  const {upload,ui,writes}=garage(t,[red]);
  const [entry,rename]=await upload(backup([{...red,name:'RED'}]));
  check(ui.consent,true);
  await ui.restore.onclick();
  assert.deepEqual(writes,[]);
  assert.equal(ui.restore.disabled,true);
  assert.equal(ui.conflict.hidden,false);
  check(entry,false);assert.equal(ui.conflict.hidden,true);
  check(entry,true);rename.value='Red · fall';rename.oninput();
  assert.equal(ui.consent.checked,false);
  check(ui.consent,true);await ui.restore.onclick();
  assert.deepEqual(writes,[['bikes','POST',{name:'Red · fall',setup:red.setup,restore:true}]])
});

test('legacy duplicate names can be reviewed and both bikes restored with different pressures',async t=>{
  const {upload,ui,writes}=garage(t);
  const rows=[{name:'Race kit',setup:{frontPsi:18}},{name:'RACE   KIT',setup:{frontPsi:24}}];
  const fields=await upload(backup(rows));
  const [first,second]=fields.filter(e=>e.type==='text');
  assert.equal(second['aria-invalid'],'true');
  check(ui.consent,true);assert(ui.restore.disabled);
  first.value='';first.oninput();assert.equal(first['aria-invalid'],'true');
  first.value='Race 18';first.oninput();second.value='Race 24';second.oninput();
  assert.equal(ui.conflict.hidden,true);assert.equal(ui.consent.checked,false);
  check(ui.consent,true);await ui.restore.onclick();
  assert.deepEqual(writes.map(([, ,p])=>[p.name,p.setup.frontPsi]),[['Race 18',18],['Race 24',24]]);
});
