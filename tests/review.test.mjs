// node --test import.test.mjs. Python 3's ElementTree is used as a test-only DOM adapter.
import test from 'node:test';
import assert from 'node:assert/strict';
import {examples} from './fixtures/create.mjs';
import cp from 'node:child_process';
import {mountImport} from '../assets/lab/review.js';
class Element {
  constructor([name, attr,content, children]) {
    this.localName=name; this.attr=attr; this.textContent=content; this.children=children.map(v=>new Element(v));
  }
  getAttribute(k){return this.attr[k]??null}
}
const domCache=new Map();
global.DOMParser=class {
  parseFromString(xml,type) {
    assert.equal(type,'application/xml');
    if(domCache.has(xml))return domCache.get(xml);
    const parse=()=>cp.spawnSync('python3',['-B','-c',[
      'import sys, json, xml.etree.ElementTree as E',
      'def get(e): return [e.tag.split("}")[-1],e.attrib,e.text or "",list(map(get,e))]',
      'print(json.dumps(get(E.fromstring(sys.stdin.buffer.read()))))'
    ].join('\n')],{input:xml,maxBuffer:50e6,timeout:8000,encoding:'utf-8'});
    let p=parse();
    if(p.error?.code==='ETIMEDOUT')p=parse();
    if(p.status !== 0) return {documentElement:null};
    const doc={documentElement:new Element(JSON.parse(p.stdout)), getElementsByTagNameNS(){return {length:0}}};
    domCache.set(xml,doc);return doc;
  }
};

class NodeMock {
  children=[];events={};className='';_text='';disabled=false;
  classList={add:c=>{this.className+=' '+c},remove:c=>{this.className=this.className.replace(c,'')}};
  constructor(tag){this.tagName=tag}
  get textContent(){return this._text+this.children.map(c=>c.textContent).join(' ')}
  set textContent(v){this._text=String(v);this.children=[]}
  get lastElementChild(){return this.children.at(-1)}
  append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n)}}
  remove(){this.parent?.children.splice(this.parent.children.indexOf(this),1)}
  replaceChildren(...nodes){this.children=[];this.append(...nodes)}
  addEventListener(tag,fn){this.events[tag]=fn}
  setAttribute(k,v){this[k]=v}
  click(){if(!this.disabled)return this.events.click?.({})}
  toggle(){if(!this.disabled){this.checked=!this.checked;this.events.change?.({})}}
  focus(){}
  querySelector(tag){return this.all(tag)[0]}
  all(tag){return [this,...this.children.flatMap(n=>n.all(tag))].filter(n=>!tag||n.tagName===tag)}
  btn(text){return this.all('button').find(b=>b.textContent===text)}
}
global.document={createElement:t=>new NodeMock(t)};
const root=()=>new NodeMock('div');
const files=Object.entries(examples()).map(([name,data])=>new File([data],name));
const wait=async pred=>{for(let i=0;i<180;i++){if(pred())return;await new Promise(r=>setTimeout(r,20))}throw new Error('UI timed out')};
const csv=(n,kind='Ride')=>new File(['Activity Type,Title,Distance,Time\n'+Array.from({length:n},(_,i)=>kind+',Ride '+(i+1)+',12.5,00:59:00').join('\n')],'Activities.csv');
const save=n=>({id:n,status:'added'});
test('Fixture review stays private until explicit consent, then routes to My rides',async()=>{
 const box=root(),saved=[],seen=[];
 const close=mountImport(box,{files,saveBatch:async list=>{saved.push(...list);return list.map((r,i)=>save(i+40))},done:id=>seen.push(id)});
 await wait(()=>box.btn('Save 4 rides'));
 assert(!saved.length);assert(box.btn('Save 4 rides').disabled);
 assert.equal(box.all('input').length,5);assert(box.textContent.includes('2 items to review'));
 box.all('input').at(-1).toggle();assert(!box.btn('Save 4 rides').disabled);
 await box.btn('Save 4 rides').click();
 await wait(()=>box.btn('My rides'));
 assert.equal(saved.length,4);assert.deepEqual(saved.map(r=>r.source),['CSV','GPX','FIT','FIT']);
 box.btn('My rides').click();assert.deepEqual(seen,[null]);close();assert.equal(box.children.length,0);
});
test('Unknown sport requires confirmation, new selections revoke consent',async()=>{
 const box=root(),got=[];
 const close=mountImport(box,{files:[csv(1),csv(1,'Other')],saveBatch:async rows=>{got.push(...rows);return rows.map(()=>save(2))},done:()=>{}});
 await wait(()=>box.btn('Save 1 ride'));
 const [known,unknown,consent]=box.all('input');
 assert(known.checked&&!unknown.checked);consent.toggle();unknown.toggle();
 assert(box.btn('Save 2 rides').disabled);assert(!consent.checked);
 box.btn('Clear selection').click();assert(box.btn('Save 0 rides').disabled);
 box.btn('Select all cycling').click();assert(box.btn('Save 1 ride').disabled);
 box.all('input').at(-1).toggle();box.btn('Save 1 ride').click();await wait(()=>box.btn('View ride'));
 assert.equal(got.length,1);close();
});
test('Pagination, max 20 records, recoverable network failure and no automatic retry',async()=>{
 const box=root(),sizes=[];let fail=true;
 const close=mountImport(box,{files:[csv(45)],saveBatch:async a=>{sizes.push(a.length);if(sizes.length===2&&fail)throw Error('failed');return a.map(()=>save(1))},done:()=>{}});
 await wait(()=>box.btn('Save 45 rides'));assert.equal(box.all('input').length,25);box.btn('Next').click();assert(box.textContent.includes('Ride 45'));
 box.all('input').at(-1).toggle();box.btn('Save 45 rides').click();await wait(()=>box.btn('Review remaining'));
 assert.deepEqual(sizes,[20,20]);fail=false;box.btn('Review remaining').click();assert(box.btn('Save 25 rides'));
 box.all('input').at(-1).toggle();box.btn('Save 25 rides').click();await wait(()=>box.btn('My rides'));
 assert.deepEqual(sizes,[20,20,20,5]);close();
});
test('Chooser uses picker, drop and cleanup without saving',async()=>{
 const box=root();let called=false;
 const close=mountImport(box,{saveBatch:async()=>{called=true},done:()=>{}});
 assert(box.btn('Choose files'));const drop=box.all('div').find(n=>n.className==='im-drop');
 drop.events.drop({preventDefault(){},stopPropagation(){},dataTransfer:{files}});
 close();await new Promise(r=>setTimeout(r,100));assert(!box.children.length&&!called);
});
test('Single saved ride opens its id; server errors remain escaped text',async()=>{
 const box=root(),seen=[];
 const close=mountImport(box,{files:[csv(2)],saveBatch:async()=>[save('r1'),{status:'skipped',error:'<img src=x>'}],done:id=>seen.push(id)});
 await wait(()=>box.btn('Save 2 rides'));box.all('input').at(-1).toggle();box.btn('Save 2 rides').click();
 await wait(()=>box.btn('View ride'));assert(box.btn('Review remaining'));assert(box.textContent.includes('<img src=x>'));assert(!box.all('img').length);
 box.btn('View ride').click();assert.deepEqual(seen,['r1']);close();
});
test('Large GPS payloads split by UTF-8 bytes below 1.4 MB',async()=>{
 const box=root(),sizes=[];
 const pts=Array.from({length:7500},(_,i)=>'<trkpt lat="33.123456789" lon="'+(-117.123456789+i*.00004).toFixed(9)+'"><ele>104.7492</ele><time>'+new Date(Date.UTC(2026,0,1)+i*1000).toISOString()+'</time></trkpt>').join('');
 const files=Array.from({length:4},(_,i)=>new File(['<gpx><trk><name>🚴🏼 '+i+'</name><type>Ride</type><trkseg>'+pts+'</trkseg></trk></gpx>'],i+'.gpx'));
 const close=mountImport(box,{files,saveBatch:async rows=>{
    sizes.push(Buffer.byteLength(JSON.stringify(rows),'utf8'));
    return rows.map(()=>save(1));
 },done:()=>{}});
 await wait(()=>box.btn('Save 4 rides'));box.all('input').at(-1).toggle();box.btn('Save 4 rides').click();
 await wait(()=>box.btn('My rides'));assert(sizes.every(n=>n<=1400000)&&sizes.length>1);close();
});
test('Closing during a save stops subsequent batches',async()=>{
 const box=root();let finish,calls=0;
 const close=mountImport(box,{files:[csv(60)],saveBatch:list=>new Promise(ok=>{calls++;finish=()=>ok(list.map(()=>save(1)))}),done:()=>{}});
 await wait(()=>box.btn('Save 60 rides'));box.all('input').at(-1).toggle();box.btn('Save 60 rides').click();
 await wait(()=>finish);close();finish();await new Promise(r=>setTimeout(r,80));assert.equal(calls,1);assert(!box.children.length);
});
