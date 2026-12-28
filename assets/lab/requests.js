// A request is a separate, explicitly shared suggestion. Never pass a ride to the API.
const states = {submitted:'Submitted', reviewing:'Reviewing', planned:'Planned', built:'Built'};
const escape = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
})[c]);
const clean = s => s.replace(/\s+/gu, ' ').trim();
const requestPath = item => 'requests/' + encodeURIComponent(item.id);

// Only a rider-triggered action may supply a public course name. Leave a doubtful
// suggestion blank rather than trying to remove particular parts of a private title.
function suggestion(value) {
  if (typeof value !== 'string' || value.length > 100) return '';
  if (/[@<>\\:\p{Cc}\p{Cf}]|\.[a-z]{2,}\b|(?:^|\s)[/+~]|\d+\.\d+|\d{4}|\d{3}[-.) ]\s*\d{3}/iu.test(value)) return '';
  if (/\b(?:home|work|house|address|private|gps|latitude|longitude|lat|lng|lon)\b|\b\d+\s+[^,]*\b(?:ave|avenue|st|street|rd|road|dr|drive|lane|ln|blvd|way)\b/i.test(value)) return '';
  return clean(value);
}

const formMarkup = '<form class="courseRequestForm" autocomplete="off">' +
  '<div class="rq-help">Suggest a public trail for a future virtual ride. Leave out personal names, addresses, contact details, links and GPS coordinates.</div>' +
  '<label>Public course name<input name="title" placeholder="Carbon Canyon Trail" maxlength="100" required></label>' +
  '<label>City or general area<input name="area" placeholder="Brea, CA" maxlength="100" required></label>' +
  '<label>Short note (optional)<textarea name="note" rows="3" maxlength="400" placeholder="Which landmarks should we include?"></textarea></label>' +
  '<div class="rq-consent"><label><input type="checkbox" name="consent" required>' +
  '<span>I agree to share the course name, area and optional note above with the course reviewer.</span></label>' +
  '<div class="rq-help">Your ride, GPS track and journal stay private. You can withdraw this suggestion in Course requests.</div></div>' +
  '<div class="formError" role="alert" hidden></div>' +
  '<button type="submit" class="primary" disabled>Send request</button></form>';

function showError(element, error) {
  element.textContent = error.message || 'Please try again.';
  element.hidden = false;
}

export function openCourseRequest({api, open, close, notify, title, onSent}) {
  const box = open('Request a course', formMarkup);
  const form = box.querySelector('form');
  const field = key => form.elements.namedItem(key);
  const name = field('title'), area = field('area'), note = field('note'), consent = field('consent');
  const send = form.querySelector('button'), error = form.querySelector('.formError');
  name.value = suggestion(title);
  consent.checked = false;
  let busy = false;
  const ready = () => !busy && consent.checked && !!clean(name.value) && !!clean(area.value);
  form.oninput = event => {
    if (event.target !== consent) consent.checked = false;
    error.hidden = true;
    send.disabled = !ready();
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (!ready()) return;
    const data = {title:clean(name.value), area:clean(area.value), note:clean(note.value), consent:true};
    busy = true;
    error.hidden = true;
    for (const control of form.elements) control.disabled = true;
    try {
      await api('requests', 'POST', data);
    } catch (e) {
      busy = false;
      for (const control of form.elements) control.disabled = false;
      showError(error, e);
      return;
    }
    // A slow response must not close a different dialog opened in the meantime.
    if (!form.isConnected) {
      notify('Course request sent.');
    } else if (onSent) {
      close();
      notify('Course request sent.');
    } else {
      const done = open('Request sent', '<p>Follow the status or withdraw your suggestion in Course requests.</p>' +
        '<div class="actions"><a class="primary" href="/requests">View my requests</a><button class="secondary">Back to ride</button></div>');
      done.querySelector('button').onclick = close;
      done.querySelector('a').focus();
    }
    await onSent?.();
  };
}

const trail = '<svg class="rq-trail" viewBox="0 0 310 150" aria-hidden="true" focusable="false">' +
  '<circle cx="222" cy="48" r="34" fill="#ffd48a"/>' +
  '<path d="M9 112Q37 92 70 92L148 42L185 62L244 29L305 77V117H9Z" fill="#38645c"/>' +
  '<path d="M99 99L159 61L192 80L250 48L305 89V126H99Z" fill="#274942"/>' +
  '<path d="M5 116L50 94Q75 82 136 103T225 99L286 77L307 95V133H5Z" fill="#1c3630"/>' +
  '<path d="M5 129Q73 100 145 121T304 114M11 137Q79 111 147 132T291 128" stroke="#366051" fill="none"/>' +
  '<path d="M32 120C55 89 124 131 142 104S82 98 98 78S159 72 162 58" stroke="#d1fc46" stroke-width="4" stroke-linecap="round" fill="none"/>' +
  '<circle cx="32" cy="120" r="6" fill="#16211f" stroke="#d1fc46" stroke-width="3"/>' +
  '<path d="M162 56S145 39 145 29A17 17 0 0 1 179 29Q179 38 162 56Z" fill="#d1fc46"/>' +
  '<circle cx="162" cy="29" r="7" fill="#16211f"/></svg>';

function row(item, review) {
  const day = new Date(item.created).toLocaleDateString('en-US', {month:'short', day:'numeric', year:'numeric'});
  const state = Object.hasOwn(states, item.status) ? item.status : 'submitted';
  const name = escape(item.title);
  const controls = review
    ? '<form class="rq-review"><select aria-label="Status for '+name+'">' +
      Object.entries(states).map(([key, label]) => '<option value="'+key+'"'+(key === state ? ' selected' : '')+'>'+label+'</option>').join('') +
      '</select><button class="secondary" type="submit" disabled>Update</button></form>'
    : '<div class="rq-actions"><span class="rq-status" data-stage="'+state+'">'+states[state]+'</span>' +
      '<button type="button" class="rq-withdraw" aria-label="Withdraw request for '+name+'">Withdraw</button></div>';
  return '<li><div class="rq-details"><h3>'+name+'</h3><div class="rq-meta">'+escape(item.area)+' · '+day+'</div>' +
    (item.note ? '<p>'+escape(item.note)+'</p>' : '')+'</div>'+controls+'</li>';
}

function withdraw(item, {api, open, close, notify}, reload) {
  const box = open('Withdraw request?', '<p>Remove <strong>'+escape(item.title)+'</strong> from your requests and the review queue? Your saved rides will stay in your library.</p>' +
    '<div class="formError" role="alert" hidden></div><div class="actions"><button class="secondary">Cancel</button><button class="danger">Withdraw request</button></div>');
  const cancel = box.querySelector('.secondary'), confirm = box.querySelector('.danger');
  cancel.onclick = close;
  cancel.focus();
  confirm.onclick = async () => {
    if (confirm.disabled) return;
    confirm.disabled = true;
    try {
      await api(requestPath(item), 'DELETE');
    } catch (e) {
      confirm.disabled = false;
      if (confirm.isConnected) showError(box.querySelector('.formError'), e);
      return;
    }
    if (confirm.isConnected) close();
    notify('Request withdrawn.');
    await reload();
  };
}

function reviewRow(form, item, {api, notify}, reload) {
  const select = form.querySelector('select'), save = form.querySelector('button');
  select.onchange = () => {save.disabled = select.value === item.status};
  form.onsubmit = async event => {
    event.preventDefault();
    if (save.disabled || !Object.hasOwn(states, select.value)) return;
    select.disabled = save.disabled = true;
    try {
      await api(requestPath(item), 'PATCH', {status:select.value});
    } catch (e) {
      select.disabled = save.disabled = false;
      notify(e.message);
      // The rider may have withdrawn the request while the queue was open.
      await reload();
      return;
    }
    notify('Status updated.');
    await reload();
  };
}

export async function mountRequests(main, tools) {
  const {api} = tools;
  let reviewing = false, data, revision = 0;
  async function reload() {
    const ticket = ++revision;
    try {
      const fresh = await api('requests');
      if (ticket !== revision) return;
      data = fresh;
    } catch (e) {
      if (ticket !== revision) return;
      main.innerHTML = '<section class="courseRequests"><h1>Course requests</h1><p role="alert">'+escape(e.message)+'</p><button class="secondary">Try again</button></section>';
      main.querySelector('button').onclick = reload;
      return;
    }
    render();
  }

  function render() {
    if (!data.admin) reviewing = false;
    const entries = reviewing ? data.queue : data.items;
    const paused = !data.enabled;
    const limit = data.items.length >= 20;
    const newButton = paused ? '' : '<button type="button" class="primary" data-request-course'+(limit ? ' disabled' : '')+'>' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M12 4v16"/></svg>Request a course</button>';
    const switcher = data.admin ? '<div class="rq-switch" role="group" aria-label="Request lists">' +
      '<button aria-pressed="'+!reviewing+'">My requests</button>' +
      '<button aria-pressed="'+reviewing+'">Review queue <span>'+data.queue.length+'</span></button></div>' : '';
    const pausedText = '<p class="rq-help" role="status">New requests are paused. A course reviewer hasn’t been set up. You can still withdraw earlier requests.</p>';
    const empty = paused ? '<div class="rq-empty">'+pausedText+trail+'</div>' : reviewing ? '<div class="rq-empty"><h3>Review queue is empty</h3><p>New course suggestions will appear here.</p></div>' :
      '<div class="rq-empty"><div><h2>Where should we ride next?</h2>' +
      '<p>Suggest a public trail for a virtual ride. Only you and the course reviewer can see your request.</p>'+newButton+'</div>'+trail+'</div>';
    const hint = reviewing ? 'Update a course’s status to let the rider know where it stands.' :
      'Only you and the course reviewer can see these requests. Withdraw one to remove it from both lists.';
    main.innerHTML = '<section class="courseRequests"><div class="sectionTitle"><h1>Course requests</h1>'+
      (!reviewing && entries.length ? newButton : '')+'</div>'+switcher+
      (!paused && !reviewing && limit ? '<p class="rq-limit">You have 20 requests. Withdraw one to suggest another course.</p>' : '')+
      (entries.length ? (paused ? pausedText : '<p class="rq-help">'+hint+'</p>')+'<ul>'+entries.map(item => row(item, reviewing)).join('')+'</ul>' : empty)+'</section>';

    const add = main.querySelector('[data-request-course]');
    if (add && !paused && !limit) add.onclick = () => openCourseRequest({api, open:tools.open, close:tools.close, notify:tools.notify, onSent:() => {
      reviewing = false;
      return reload();
    }});
    main.querySelectorAll('.rq-switch button').forEach((button, index) => {
      button.onclick = async () => {
        reviewing = index === 1;
        await reload();
        main.querySelector('.rq-switch [aria-pressed="true"]')?.focus();
      };
    });
    if (reviewing) {
      main.querySelectorAll('.rq-review').forEach((form, i) => reviewRow(form, entries[i], tools, reload));
    } else {
      main.querySelectorAll('.rq-withdraw').forEach((button, i) => {
        button.onclick = () => withdraw(entries[i], tools, reload);
      });
    }
  }
  await reload();
}
