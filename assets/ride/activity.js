// Local, single-lap GPX / TCX replay. Keep only elapsed seconds, cumulative
// rider metres and matched course metres. No names, dates or file references.
function readActivity(text, course) {
  const fail = message => { throw new Error(message); };
  const invalid = () => fail('Choose a valid GPX or TCX file with a timestamped GPS track.');
  const mismatch = () => fail('Choose one complete clockwise Fullerton Loop ride starting and ending near the courthouse.');
  const badTime = () => fail('Each GPS point needs a valid timestamp in increasing order, including a time zone.');
  const sizeError = () => fail('Choose a smaller ride file (up to 12 MB and 50,000 points).');
  const rad = Math.PI / 180, R = 6371000;
  const limit = course.recordedTotal ?? course.total;

  // Parse as inert XML only. No DTDs, entities, external instructions or HTML.
  if (typeof text !== 'string' || !text.length) invalid();
  if (text.length > 12 * 1024 * 1024) sizeError();
  if (/\0|<!\s*(?:DOCTYPE|ENTITY)|<\?(?!xml\s)/i.test(text)) invalid();
  let tags = 0;
  for (let i = 0; i < text.length; i++) if (text[i] === '<' && ++tags > 700000) sizeError();
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  const root = doc.documentElement;
  if (!root || doc.getElementsByTagNameNS('*', 'parsererror').length) invalid();

  function* children(parent, name) {
    for (const node of parent.children) if (node.localName === name) yield node;
  }
  function value(node, name) {
    const field = children(node, name).next().value;
    if (!field) return null;
    if (field.children.length) invalid();
    return field.textContent.trim();
  }
  function number(raw) {
    if (raw == null || !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(raw.trim())) invalid();
    const n = Number(raw);
    if (!Number.isFinite(n)) invalid();
    return n;
  }
  function timestamp(raw) {
    const match = /^(\d{4})-(\d\d)-(\d\d)T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i.exec(raw);
    if (!match) badTime();
    const [, year, month, day] = match.map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    const milliseconds = Date.parse(raw);
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 ||
        date.getUTCDate() !== day || !Number.isFinite(milliseconds)) badTime();
    return milliseconds;
  }
  function hav(a, b) {
    const v = Math.sin((a.lat - b.lat) * rad / 2) ** 2 +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((a.lon - b.lon) * rad / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(Math.min(1, v)));
  }

  const points = [];
  let start, meterSteps = 0;
  function add(lat, lon, time, rawMeters, lap) {
    const p = {lat: number(lat), lon: number(lon), s: 0, lap};
    if (Math.abs(p.lat) > 90 || Math.abs(p.lon) > 180) invalid();
    const ms = timestamp(time);
    start ??= ms;
    p.t = (ms - start) / 1000;
    if (rawMeters != null) {
      p.meters = number(rawMeters);
      if (p.meters < 0 || p.meters > 1e7) invalid();
    }
    const prev = points.at(-1);
    if (prev) {
      const dt = p.t - prev.t, gps = hav(prev, p);
      if (dt <= 0) badTime();
      const hasMeters = p.meters != null && prev.meters != null;
      const reset = lap !== prev.lap && p.meters < prev.meters;
      const step = hasMeters && !reset ? p.meters - prev.meters : gps;
      if (step < 0) fail('The recorded distance goes backwards. Try exporting a new ride file.');
      if (gps > 260 || step > 260 || Math.max(gps, step) > 45 * dt + 20)
        fail('This track has a large GPS or timing gap. Choose a continuous lap.');
      if (hasMeters && !reset) meterSteps++;
      p.s = prev.s + step;
    }
    if (points.length >= 50000) sizeError();
    points.push(p);
  }

  let rides = 0, lap = 0;
  const gpx = root.localName === 'gpx';
  if (gpx) {
    for (const track of children(root, 'trk')) {
      if (++rides > 1) mismatch();
      for (const segment of children(track, 'trkseg')) {
        for (const pt of children(segment, 'trkpt'))
          add(pt.getAttribute('lat'), pt.getAttribute('lon'), value(pt, 'time'), null, 0);
      }
    }
  } else if (root.localName === 'TrainingCenterDatabase') {
    for (const activities of children(root, 'Activities')) {
      for (const activity of children(activities, 'Activity')) {
        if (++rides > 1) mismatch();
        for (const segment of children(activity, 'Lap')) {
          lap++;
          for (const track of children(segment, 'Track')) {
            for (const pt of children(track, 'Trackpoint')) {
              const pos = children(pt, 'Position').next().value;
              if (!pos) invalid();
              add(value(pos, 'LatitudeDegrees'), value(pos, 'LongitudeDegrees'),
                  value(pt, 'Time'), value(pt, 'DistanceMeters'), lap);
            }
          }
        }
      }
    }
  } else invalid();

  if(!points.length)invalid();
  return {...matchLoop(points,course,gpx?'GPX':'TCX',meterSteps),start:new Date(start).toISOString()}
}
function libraryPace(ride,course){
  if(!ride.timed||!ride.points?.length)throw Error('A timed GPS track is required.');
  const points=[];
  for(const [lat,lon,,t,s] of ride.points){
    if(t==null||s==null)throw Error('Incomplete recording.');
    const prev=points.at(-1);
    if(prev&&t===prev.t&&prev.s===s)continue;
    if(prev&&(prev.t>=t||s-prev.s>260||s<prev.s||s-prev.s>45*(t-prev.t)+20))throw Error('Gaps in the recorded trace.');
    points.push({lat,lon,t,s})
  }
  if(points[0].t>0)points.unshift({...points[0],t:0});
  if(ride.elapsed>points.at(-1).t)points.push({...points.at(-1),t:ride.elapsed});
  const result=matchLoop(points,course,ride.source,0);
  return {...result,distanceSource:'saved ride',saved:true}
}
function matchLoop(points,course,format,meterSteps){
  const mismatch=()=>{throw Error('Choose one complete clockwise Fullerton Loop ride starting and ending near the courthouse.')};
  const limit=course.recordedTotal??course.total;
  const rad=Math.PI/180,R=6371000;
  function hav(a, b) {
    const v = Math.sin((a.lat - b.lat) * rad / 2) ** 2 +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((a.lon - b.lon) * rad / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(Math.min(1, v)));
  }

  const count = points.length;
  if(!count)mismatch();
  const {s: distance, t: duration} = points.at(-1);
  if (count < 60 || distance < limit * .84 || distance > limit * 1.33 ||
      hav(points[0], course.at(0)) > 120 || hav(points.at(-1), course.at(limit)) > 120)
    mismatch();

  // Index the reference polyline in local east/north metres. For a closed
  // illustration, match the ends to the common staging point. Only the
  // rider’s original times and step distances enter speed calculations.
  const origin = course.at(0), north = R * rad, east = north * Math.cos(origin.lat * rad);
  const xy = p => [(p.lon - origin.lon) * east, (p.lat - origin.lat) * north];
  const bins = new Map(), cell = x => Math.floor(x / 100);
  function indexSegment(a, b) {
    const [x, y] = xy(a), [u, v] = xy(b);
    const dx = u - x, dy = v - y, norm = dx * dx + dy * dy;
    if (!norm) return;
    const segment = {x, y, dx, dy, norm, d: a.d, length: b.d - a.d};
    for (let i = cell(Math.min(x, u) - 75); i <= cell(Math.max(x, u) + 75); i++) {
      for (let j = cell(Math.min(y, v) - 75); j <= cell(Math.max(y, v) + 75); j++) {
        const key = i + ',' + j;
        if (!bins.has(key)) bins.set(key, []);
        bins.get(key).push(segment);
      }
    }
  }
  let a = {...origin, d: 0};
  const line = course.track ?? Array.from({length: Math.ceil(limit / 10)}, (_, i) =>
    ({...course.at(i * 10), d: i * 10}));
  for (const b of line) {
    if (b.d >= limit) break;
    if (b.d > a.d) { indexSegment(a, b); a = b; }
  }
  indexSegment(a, {...course.at(limit), d: limit});

  // Prefer continuous forward travel where nearby trails double back. Bridge
  // short deviations by travelled distance, never by time spent stopped.
  const anchors = [{s: 0, d: 0}];
  let near = 0, close = 0;
  const uncertain=[];
  for (let i = 1; i < count; i++) {
    const p = points[i], prev = anchors.at(-1), gap = p.s - prev.s;
    if (gap > 550) mismatch();
    const step = p.s - points[i - 1].s;
    if (!step) continue;
    const [x, y] = xy(p);
    let best = Infinity, error = Infinity, station = 0;
    for (const seg of bins.get(cell(x) + ',' + cell(y)) ?? []) {
      const ex = x - seg.x, ey = y - seg.y;
      const k = Math.max(0, Math.min(1, (ex * seg.dx + ey * seg.dy) / seg.norm));
      const d = seg.d + k * seg.length, delta = d - prev.d;
      if (delta < -30 || delta > 2.2 * gap + 65 || delta > 550) continue;
      const e = (ex - k * seg.dx) ** 2 + (ey - k * seg.dy) ** 2;
      const score = e + .05 * (delta - gap) ** 2;
      if (score < best) { best = score; error = e; station = d; }
    }
    if(error>40**2||step>110||gap>145||Math.abs(station-prev.d-gap)>80){
      const start=Math.max(0,prev.d-12),end=Math.min(limit,prev.d+gap+35);
      if(uncertain.length && start<=uncertain.at(-1)[1])uncertain.at(-1)[1]=Math.max(end,uncertain.at(-1)[1]);
      else uncertain.push([start,end])
    }
    if (error < 50 ** 2) near += step;
    if (error < 25 ** 2) close += step;
    if (gap >= 8 && error < 75 ** 2 && station > prev.d + 2 &&
        station < limit && p.s < distance) anchors.push({s: p.s, d: station});
  }
  const last = anchors.at(-1);
  if (near < .84 * distance || close < .65 * distance ||
      limit - last.d > Math.min(550, 2.2 * (distance - last.s) + 120)) mismatch();
  anchors.push({s: distance, d: limit});

  // A shortcut can rejoin on another leg close to the first. Compare rolling
  // half-kilometre spans so a chain of plausible projections cannot skip it.
  let back = 0;
  for (const p of anchors) {
    while (anchors[back + 1].d < p.d - 500) back++;
    const earlier = anchors[back];
    if (p.d - earlier.d > 1.6 * (p.s - earlier.s) + 90) mismatch();
  }

  // Spread any correction for a nearby starting spot or a short detour
  // over several samples. Only camera progress changes, never rider speed.
  for (let i = 1; i < anchors.length - 1; i++) {
    const p = anchors[i], prev = anchors[i - 1], gap = p.s - prev.s, left = distance - p.s;
    const lo = Math.max(prev.d + .5 * gap, limit - 1.5 * left);
    const hi = Math.min(prev.d + 1.5 * gap, limit - .5 * left);
    p.d = Math.max(lo, Math.min(hi, p.d));
  }
  let j = 1;
  const samples = points.map(({t, s}) => {
    while (anchors[j].s < s) j++;
    const a = anchors[j - 1], b = anchors[j];
    const d = s === b.s ? b.d : a.d + (b.d - a.d) * (s - a.s) / (b.s - a.s);
    return {t, s, d};
  });
  return {...activityReplay(samples, distance, duration, limit, format, meterSteps),uncertain};
}

// Keep the XML tree and raw positions outside the replay closure.
function activityReplay(samples, distance, duration, limit, format, meterSteps) {
  const count = samples.length;
  function bracket(x, key) {
    let lo = 0, hi = count - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (samples[mid][key] < x-(key==='d'?1e-6:0) || (key === 't' && samples[mid].t === x)) lo = mid;
      else hi = mid;
    }
    return [samples[lo], samples[hi]];
  }
  function atTime(t) {
    if (t >= duration) return {d: limit, mps: 0};
    t = t > 0 ? t : 0;
    const [a, b] = bracket(t, 't'), dt = b.t - a.t;
    return {d: a.d + (b.d - a.d) * (t - a.t) / dt, mps: (b.s - a.s) / dt};
  }
  // Lower bound gives the first arrival at a stationary interval.
  function timeAt(d) {
    if (!(d > 0)) return 0;
    if (d >= limit) return duration;
    const [a, b] = bracket(Math.min(d, limit), 'd');
    return d >= b.d-1e-6 ? b.t : a.t + (b.t - a.t) * (d - a.d) / (b.d - a.d);
  }
  const distanceSource = !meterSteps ? 'GPS' : meterSteps === count - 1 ? 'TCX' : 'TCX + GPS';
  return {duration, distance, count, format, distanceSource, atTime, timeAt};
}
