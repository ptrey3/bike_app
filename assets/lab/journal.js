// A track can have a summary clock without individual timestamps.
export const isCourse = ride => ride.pointCount > 0 && !ride.recorded && !(ride.elapsed > 0);
const monthLabel = new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric'});
const dayLabel = new Intl.DateTimeFormat('en-US',{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
const normalize = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');

export function journalIndex(rides) {
  return rides.map(ride => {
    const {custom=[], ...fields} = ride.setup || {};
    const date = ride.start ? new Date(ride.start) : null;
    const month = date ? monthLabel.format(date) : 'Undated';
    const day = date ? dayLabel.format(date) : 'Date unavailable';
    const text = normalize([ride.title, ride.source, month, day, ride.start,
      ...Object.values(fields), ...custom.flatMap(({name,value}) => [name,value])
    ].join(' '));
    return {ride, month, day, text, bike:fields.bike || '', saved:isCourse(ride)};
  });
}

export function selectEntries(index,{saved=false, query='', type='', month='', bike='', sort=''}={}) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  const result = index.filter(item =>
    item.saved === saved && (!month || item.month === month) && (!bike || item.bike === bike) &&
    (type !== 'timed' || item.ride.timed) && (type !== 'summary' || !item.ride.pointCount) &&
    (type !== 'notes' || item.ride.setup?.notes) && words.every(word => item.text.includes(word)));
  // Input is newest first. Keep undated entries together and sort a fresh list.
  if (sort === 'old') result.reverse();
  if (sort === 'long') result.sort((a,b) => b.ride.distance-a.ride.distance);
  if (sort === 'high') result.sort((a,b) => (b.ride.gain ?? -1)-(a.ride.gain ?? -1));
  return result;
}

export function rideTotals(entries) {
  const completed = entries.filter(({ride}) => ride.elapsed > 0);
  const sum = key => completed.reduce((total,{ride}) => total + (ride[key] ?? 0),0);
  return {count:completed.length, distance:sum('distance'), elapsed:sum('elapsed'),
    gain:completed.some(({ride}) => ride.gain != null) ? sum('gain') : null};
}

export function mountJournal(main,{rides,hero,stats,mini,esc,mi,clock,ascent,value,source,actions,FT}) {
  const index = journalIndex(rides);
  const courses = index.filter(item => item.saved).length;
  const view = new URLSearchParams(location.search).get('view');
  const saved = view === 'courses' || (!view && courses > 0 && courses === rides.length);
  const items = index.filter(item => item.saved === saved);
  const tabs = '<div class="journalTabs"><a href="/library?view=rides" '+(!saved?'aria-current="page"':'')+'>Rides <span>'+(rides.length-courses)+'</span></a>'+
    '<a href="/library?view=courses" '+(saved?'aria-current="page"':'')+'>Courses <span>'+courses+'</span></a>'+
    '<a href="/requests">Course requests ↗</a></div>';
  const tools = '<div class="journalTools"><button class="journalLink" data-transfer>Export & restore</button></div>';
  const start = hero('Ride journal',actions) + tabs;
  if (!items.length) {
    main.innerHTML = start + (saved ?
      '<section class="blank"><h2>Scout your next route</h2><p>Import a GPX, FIT or TCX course. Preview the profile, try different setups and ask for a virtual version. Saved courses stay out of your ride totals.</p></section>' :
      '<section class="first"><div><div class="over">Fullerton, California</div><h2>Take a first lap</h2><p>Ride the loop together, then bring in your own routes and memories.</p><a class="primary" href="/">Ride Fullerton</a></div></section>'+
      '<section class="intro"><div><h3>Bring your history</h3><p>Import a Strava or Garmin export, FIT, GPX, TCX or CSV. Review the activities before saving.</p></div>'+
      '<div><h3>Pack the garage</h3><p><a href="/garage">Save a bike and tires</a> to reuse on your rides. Each ride keeps its own copy.</p></div>'+
      '<div><h3>Remember the day</h3><p>Log a ride by hand or edit any entry to add weather, traffic, effort and your own fields.</p></div></section>') + tools;
    return;
  }

  const options = list => [...new Set(list.filter(Boolean))].map(s => '<option value="'+esc(s)+'">'+esc(s)+'</option>').join('');
  const bikes = options(items.map(i => i.bike).sort());
  const filters = '<div class="journalFind"><input id="search" type="search" autocomplete="off" placeholder="Search journal" aria-label="Search names, gear or notes">'+
    '<details><summary>Filters <span id="active"></span></summary><div class="journalFilters">'+
    (saved ? '' : '<label>Month<select id="month"><option value="">Every month</option>'+options(items.map(i => i.month))+'</select></label>'+
    '<label>Show<select id="type"><option value="">All rides</option><option value="timed">GPS replay</option><option value="summary">Summaries</option><option value="notes">With notes</option></select></label>')+
    (bikes ? '<label>Bike<select id="bike"><option value="">All bikes</option>'+bikes+'</select></label>' : '')+
    '<label>Sort by<select id="sort">'+(saved?'<option value="">Last saved</option>':'<option value="">Newest</option><option value="old">Oldest</option>')+
    '<option value="long">Longest</option><option value="high">Most climbing</option></select></label></div></details></div>';
  main.innerHTML = start + (saved ? '<p>Preview a course or try a setup in the planner. These routes don’t count toward ride totals.</p>' :
    '<div class="historySummary"><div id="journalTotals"></div><a class="trailLink" href="/"><span>Fullerton Loop</span>Ride the trail ↗</a></div>') +
    filters + '<div class="journalTools"><span role="status" id="count"></span><button class="journalLink" id="clear" hidden>Clear filters</button>'+
    '<button class="journalLink" data-transfer>Export & restore</button></div><div id="rows"></div><div id="more"></div>';

  const get = id => main.querySelector('#'+id);
  const fields = ['month','type','bike','sort'].map(get).filter(Boolean);
  function row({ride:r,day}) {
    const s = r.setup || {};
    const when = saved ? 'Saved course' : day;
    const context = [s.course, s.bike, s.tires, s.weather, s.effort && 'Effort '+s.effort+'/10'].filter(Boolean).join(' · ');
    const measures = [['Distance',mi(r.distance)+' mi'],['Ascent',ascent(r)]];
    if (!saved) measures.splice(1,0,['Elapsed',clock(r.elapsed)]);
    return '<a class="rideRow" href="/library?id='+encodeURIComponent(r.id)+'">'+mini(r.preview)+
      '<div class="rideTitle"><small>'+esc(when+' · '+source(r))+'</small><strong>'+esc(r.title)+'</strong>'+
      (context ? '<small class="journalGear">'+esc(context)+'</small>' : '')+
      (s.notes ? '<small class="journalNote">'+esc(s.notes)+'</small>' : '')+'</div>'+stats(measures)+'</a>';
  }
  let limit = 40;
  function render() {
    const chosen = fields.filter(field => field.value);
    const query = get('search').value;
    const filters = Object.fromEntries(chosen.map(f => [f.id,f.value]));
    const entries = selectEntries(items,{saved, query, ...filters});
    get('active').textContent = chosen.length || '';
    get('clear').hidden = !chosen.length && !query;
    get('count').textContent = entries.length+' of '+items.length+(saved?' course':' ride')+(items.length===1?'':'s');
    if (!saved) {
      const total = rideTotals(entries);
      get('journalTotals').innerHTML = stats([['Timed rides',total.count],['Distance',mi(total.distance)+' mi'],
        ['Elapsed',clock(total.elapsed)],['Climbing',total.gain == null ? '—' : value(total.gain*FT,'ft')]]);
    }
    let month;
    const group = !saved && (!filters.sort || filters.sort === 'old');
    get('rows').innerHTML = entries.slice(0,limit).map(item => {
      const heading = group && month !== item.month ? '<h2 class="journalMonth">'+esc(item.month)+'</h2>' : '';
      month = item.month;
      return heading+row(item);
    }).join('') || '<p>No matches. Try a different name or clear the filters.</p>';
    get('more').innerHTML = entries.length>limit ? '<button class="secondary" id="loadMore">Show more</button>' : '';
    if (get('loadMore')) get('loadMore').onclick = () => {
      const next = limit;
      limit += 40;
      render();
      get('rows').querySelectorAll('a')[next]?.focus();
    };
  }
  for (const field of [get('search'),...fields]) field.oninput = () => { limit=40; render() };
  get('clear').onclick = () => {
    for (const field of fields) field.selectedIndex=0;
    get('search').value='';
    get('search').focus();
    limit=40;
    render();
  };
  render();
}
