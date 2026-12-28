import test from 'node:test';
import assert from 'node:assert/strict';
import {mountRequests, openCourseRequest} from '../assets/lab/requests.js';

const event = {preventDefault() {}};
const control = () => ({value:'', isConnected:true, focus() {}});
const record = {id:'12345', title:'Carbon Canyon', area:'Brea, CA', note:'', status:'submitted', created:1782500000000};

function requestBox() {
  const title = control(), area = control(), note = control(), consent = control(), send = control(), error = {};
  const form = {
    isConnected:true,
    elements:Object.assign([title, area, note, consent, send], {namedItem:key => ({title,area,note,consent})[key]}),
    querySelector:key => key === 'button' ? send : error
  };
  const box = {querySelector:key => key === 'form' ? form : control()};
  const open = (heading, markup) => Object.assign(box, {heading, markup});
  const agree = () => {consent.checked = true; form.oninput({target:consent})};
  return {box, open, form, title, area, note, consent, send, error, agree};
}

test('The ride action shares only reviewed fields, after consent, and sends once', async () => {
  const ui = requestBox(), calls = [];
  openCourseRequest({title:' Carbon   Canyon ', rideId:'secret', note:'private journal', open:ui.open,
    api:async (...args) => calls.push(args)});
  assert.equal(ui.title.value, 'Carbon Canyon');
  assert.equal(ui.area.value, '');
  assert.equal(ui.note.value, '');
  assert.equal(ui.consent.checked, false);
  assert.match(ui.box.markup, /the course reviewer/);
  assert.doesNotMatch(ui.box.markup, /secret|private journal|rideId/);
  ui.area.value = 'Brea, CA';
  await ui.form.onsubmit(event);
  assert.deepEqual(calls, []);
  ui.agree();
  assert.equal(ui.send.disabled, false);
  ui.note.value = '  Include the\nredwoods.  ';
  ui.form.oninput({target:ui.note});
  assert.equal(ui.send.disabled, true);
  assert.equal(ui.consent.checked, false);
  ui.agree();
  await Promise.all([ui.form.onsubmit(event), ui.form.onsubmit(event)]);
  assert.deepEqual(calls, [['requests','POST',{title:'Carbon Canyon', area:'Brea, CA', note:'Include the redwoods.', consent:true}]]);
  assert.match(ui.box.markup, /href="\/requests"/);
});

test('Private-looking course names never prefill the dialog', () => {
  for (const value of [undefined, '12 Palm Drive', 'ride.fit.gz', 'Home loop', 'https://example.com',
    'person@example.com', '33.875, -117.947', '<img src=x>', 'A'.repeat(101), {title:'secret'}]) {
    const ui = requestBox();
    openCourseRequest({title:value, open:ui.open});
    assert.equal(ui.title.value, '');
  }
});

test('A refused submission keeps the draft editable and renders the error as text', async () => {
  const ui = requestBox();
  openCourseRequest({title:record.title, open:ui.open, api:async () => {throw Error('Already requested.')}});
  ui.area.value = record.area;
  ui.agree();
  await ui.form.onsubmit(event);
  assert.equal(ui.error.textContent, 'Already requested.');
  assert.equal(ui.error.hidden, false);
  assert.equal(ui.title.value, record.title);
  assert.equal(ui.area.disabled, false);
});

function library() {
  const withdraw = control(), confirm = control(), switches = [control(),control()];
  const select = control(), save = control();
  const review = {querySelector:key => key === 'select' ? select : save};
  const main = {
    querySelector:control,
    querySelectorAll:key => ({
      '.rq-switch button':switches, '.rq-withdraw':[withdraw], '.rq-review':[review]
    })[key] ?? []
  };
  const open = () => ({querySelector:key => key === '.danger' ? confirm : control()});
  return {main, withdraw, confirm, switches, review, select, save, open};
}

test('Only the owner list renders for a rider and withdrawal requires confirmation', async () => {
  const ui = library(), calls = [];
  const data = {admin:false, enabled:true, items:[{...record, title:'<svg>', area:'"Area"', note:'<script>secret</script>'}], queue:[{...record,title:'Other trail'}]};
  const api = async (...args) => {
    calls.push(args);
    if (args[1] === 'DELETE') data.items = [];
    return data;
  };
  await mountRequests(ui.main, {api,open:ui.open,close(){},notify(){}});
  assert.doesNotMatch(ui.main.innerHTML, /Review queue|Other trail|<script>|<svg>/);
  assert.match(ui.main.innerHTML, /&lt;svg&gt;|&quot;Area&quot;/);
  assert.match(ui.main.innerHTML, /Submitted/);
  ui.withdraw.onclick();
  assert.deepEqual(calls, [['requests']]);
  await ui.confirm.onclick();
  assert.deepEqual(calls.slice(1), [['requests/12345','DELETE'],['requests']]);
  assert.doesNotMatch(ui.main.innerHTML, /secret/);
});

test('The manager can submit only a status change from the review queue', async () => {
  const ui = library(), writes = [];
  const api = async (...args) => {
    if (args.length > 1) writes.push(args);
    return {admin:true, enabled:true, items:[], queue:[{...record, status:writes.length ? 'planned' : 'submitted'}]};
  };
  await mountRequests(ui.main, {api,notify(){}});
  assert.match(ui.main.innerHTML, /Review queue/);
  assert.doesNotMatch(ui.main.innerHTML, /Carbon Canyon/);
  await ui.switches[1].onclick();
  assert.match(ui.main.innerHTML, /Carbon Canyon/);
  assert.doesNotMatch(ui.main.innerHTML, /Withdraw/);
  ui.select.value = 'planned';
  ui.select.onchange();
  assert.deepEqual(writes, []);
  await ui.review.onsubmit(event);
  assert.deepEqual(writes, [['requests/12345', 'PATCH', {status:'planned'}]]);
  assert.match(ui.main.innerHTML, /value="planned" selected/);
});

test('A withdrawn suggestion disappears when the reviewer attempts a stale update', async () => {
  const ui = library(), messages = [];
  let available = true;
  const api = async (path, method) => {
    if (method === 'PATCH') throw Error('Request not found.');
    return {admin:true, enabled:true, items:[], queue:available ? [record] : []};
  };
  await mountRequests(ui.main, {api, notify:msg => messages.push(msg)});
  await ui.switches[1].onclick();
  assert.match(ui.main.innerHTML, /Carbon Canyon/);
  available = false;
  ui.select.value = 'reviewing';
  ui.select.onchange();
  await ui.review.onsubmit(event);
  assert.deepEqual(messages, ['Request not found.']);
  assert.doesNotMatch(ui.main.innerHTML, /Carbon Canyon/);
  assert.match(ui.main.innerHTML, /Review queue is empty/);
});

test('paused reviews hide submission without blocking withdrawal or status',async()=>{
  const ui=library(),data={enabled:false,admin:false,items:[record],queue:[]};
  await mountRequests(ui.main,{api:async()=>data,open:ui.open,close(){},notify(){}});
  assert.match(ui.main.innerHTML,/New requests are paused/);
  assert.match(ui.main.innerHTML,/Withdraw request/);
  assert.doesNotMatch(ui.main.innerHTML,/data-request-course/);
  data.items=[];
  await mountRequests(ui.main,{api:async()=>data,open:ui.open,close(){},notify(){}});
  assert.match(ui.main.innerHTML,/New requests are paused/);
  assert.doesNotMatch(ui.main.innerHTML,/data-request-course/);
});
