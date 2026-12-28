// The OpenStreetMap illustration controls the map, profile and simulated
// clock. The renderer uses a separate generated scaffold. Pairs of distances
// match junctions on the two lines, with linear interpolation between them.
function registerRoute(reference,data){
  const {clamp,lerp}=reference;
  function lookup(points,x,key=0){
    let i=0,j=points.length-1;
    while(i+1<j){
      let k=(i+j)>>1;
      if(points[k][key]<=x)i=k;else j=k
    }
    const a=points[i],b=points[j],u=clamp((x-a[key])/(b[key]-a[key]),0,1);
    return lerp(a[1-key],b[1-key],u)
  }
  const total=data.distance,fromScene=x=>lookup(data.stations,x),toScene=x=>lookup(data.stations,x,1);
  const height=x=>lookup(data.profile,x);
  // Average the displayed profile locally to soften small steps on the chart.
  const samples=Array.from({length:Math.ceil(total)+1},(_,i)=>{
    let sum=0;
    for(let k=-8;k<=8;k++)sum+=(9-Math.abs(k))*height(clamp(i+k*1.6,0,total));
    return sum/81
  });
  function elev(d){
    const x=clamp(d,0,total),i=Math.floor(x);
    const h=lerp(samples[i],samples[i+1],x-i);
    return lerp(h,samples[0],clamp((x-total+15)/15,0,1))
  }
  function grade(d){
    const a=d<24?d-24+total:d-24,b=d+24>total?d+24-total:d+24;
    return 100*(elev(b)-elev(a))/48
  }
  const model=makeCourse(data.line.map(([lat,lon])=>[lat,lon,0]));
  // Compensate only for decimal rounding in the derived coordinates.
  for(const p of model.track){p.d*=total/model.total;p.e=elev(p.d)}
  model.track.at(-1).d=total;
  const stages=reference.stages.map(s=>({...s,d:fromScene(s.d)}));
  function chapter(d){let i=0;while(i+1<stages.length&&stages[i+1].d<=d+1e-7)i++;return stages[i]}
  const next={...model,stages,chapter,total,recordedTotal:total,elev,grade,toScene,fromScene,estimatedSeconds:data.seconds};
  const scene={...reference,at:d=>next.at(fromScene(d)),elev:d=>elev(fromScene(d)),grade:d=>grade(fromScene(d)),fromScene};
  return {scene,next}
}
{
  const {scene,next}=registerRoute(window.course,window.LOOP);
  window.sceneCourse=scene;
  window.course=next;
}
