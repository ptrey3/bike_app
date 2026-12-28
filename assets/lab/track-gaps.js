// When a new GPS segment starts, the odometer does not advance across the
// missing link. Ignore small position errors while stopped at the same spot.
export function isTrackGap(a,b){
  return Number.isFinite(a?.[4]) && a[4]===b?.[4] && metres(a,b)>=10;
}

// Inclusive endpoints allow either side of a break to retain its own height.
export function trackSegments(points){
  const segments=[];
  let first=0;
  for(let i=1;i<points.length;i++){
    if(!isTrackGap(points[i-1],points[i]))continue;
    segments.push({first,last:i-1});first=i;
  }
  if(points.length)segments.push({first,last:points.length-1});
  return segments;
}

export function metres(a,b){
  if(!a||!b||![a[0],a[1],b[0],b[1]].every(Number.isFinite))return NaN;
  const k=Math.PI/180;
  const h=Math.sin((a[0]-b[0])*k/2)**2+
    Math.cos(a[0]*k)*Math.cos(b[0]*k)*Math.sin((a[1]-b[1])*k/2)**2;
  return 12742000*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
}
