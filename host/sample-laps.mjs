// Optional synthetic data for an empty local Rider B profile only. This module
// produces a portable backup in memory. It does not open a library or seed it.
// Source geometry and attribution are documented in course-data/PUBLIC-DATA.md.
const note='Synthetic local demo only. Times, equipment, conditions and sensors are invented. '+
  'Illustrated map © OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright). Elevation from USGS 3DEP.';
const bikes=[
  {bike:'Alloy hardtail',bikeKg:12.6},
  {bike:'Trail full suspension',bikeKg:14.9},
  {bike:'Loaner race bike',bikeKg:10.8}
];
const tires=[
  {tires:'Fast tread 2.25',frontPsi:23,rearPsi:25},
  {tires:'Knobby 2.4',frontPsi:20,rearPsi:22},
  {tires:'Race tread 2.2',frontPsi:24,rearPsi:26}
];

// Three repeats of every bike × tire × Pacific start window at the same
// perceived effort. The newest eight already show two groups and a one-off.
const trials=['000','111','011','100','110','001','010','101',
  '100','101','010','011','110','101','011','100','010',
  '222','000','111','110','111','001','000','001'];
const round=x=>Math.round(x*1000)/1000;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));

function sampleRoute({line,profile,distance,stations}){
  const rad=Math.PI/180;
  let length=0;
  const metres=line.map(([lat,lon],i)=>{
    if(i){
      const [a,b]=line[i-1];
      length+=6371000*rad*Math.hypot(lat-a,(lon-b)*Math.cos((a+lat)*rad/2))
    }
    return length
  });
  // About 24 m between samples. Keep actual forward distance through bends
  // even when a chord between two stored points is shorter.
  const path=[];
  let j=0,gain=0;
  for(let i=0;i<line.length;i++){
    if(i%4&&i!==line.length-1)continue;
    const [lat,lon]=line[i],d=round(metres[i]*distance/length);
    while(j+2<profile.length&&profile[j+1][0]<d)j++;
    const [a,p]=profile[j],[b,q]=profile[j+1],height=round(p+(q-p)*(d-a)/(b-a));
    const prev=path.at(-1),step=prev?d-prev.d:0,climb=prev?height-prev.height:0;
    gain+=Math.max(0,climb);
    path.push({lat,lon,d,height,step,grade:step?clamp(climb/step,-.11,.11):0})
  }
  // Choose the preceding sample near the Rosecrans and Gilbert crossings.
  const stops=[5045,9916].map(scene=>{
    const [,d]=stations.find(([s])=>s===scene);
    return path.findLastIndex(p=>p.d<d)
  });
  return {path,gain:Math.round(gain),distance,stops}
}

function lap({path,gain,distance,stops},trial,index){
  const [bike,tire,window]=[...trial].map(Number),loaner=bike===2;
  const pm=window===1,number=String(index+1).padStart(2,'0');
  // All dates fall in Pacific daylight time. One mid-day loaner effort is
  // deliberately faster than any repeated setup. It cannot set a group median.
  const start=new Date(Date.UTC(2026,3,4+Math.floor(index*3.5),[14,23,19][window],index*13%47)).toISOString();
  const elapsed=loaner?2588:2830+91*bike+52*tire+66*window-Math.round(7.2*index)+Math.round(7*Math.sin(index*5));
  const waits=loaner?[9,11]:[24+index%7+(pm?18:0),16+index%9+(pm?12:0)];
  const stopped=waits[0]+waits[1],moving=elapsed-stopped;
  const setup={...bikes[bike],...tires[tire],weightKg:73,kitKg:1.8,course:'Fullerton Loop',
    effort:loaner?9:7,stops:stopped/60,surface:'Mixed',traffic:pm?'Moderate':'Light',
    weather:loaner?'Sunny':pm?'Sunny':index%3?'Overcast':'Fog',temp:loaner?24:(pm?26:16)+index%4,
    wind:(pm?8:2)+index%5,windDir:pm?'Crosswind':'Variable',notes:note};
  const weights=path.map(({step,grade,d},i)=>{
    const brake=Math.min(...stops.map(s=>Math.abs(s-i)));
    const speed=7.3-32*grade+.4*Math.sin(d/220+index)-Math.max(0,2-brake)*1.5;
    return step/clamp(speed,2.8,11)
  });
  const scale=moving/weights.reduce((a,b)=>a+b,0);
  const points=[];
  let t=0,pulse=0,watts=0,rpm=0;
  for(const [i,{d,height,grade,lat,lon}] of path.entries()){
    const dt=weights[i]*scale;
    t+=dt;
    // Small, smooth GPS drift, zero at the shared start and finish. Heart
    // rate creeps up within a lap while power responds to the grade.
    const drift=Math.min(1,d/100,(distance-d)/100)*.000011;
    const y=+(lat+drift*Math.sin(d/91+index)).toFixed(7);
    const x=+(lon+drift*Math.cos(d/122-index)).toFixed(7);
    const hr=Math.round((loaner?158:143)+11*d/distance+55*grade+3*Math.sin(d/340));
    const power=Math.round((loaner?248:212)+590*grade+16*Math.sin(i/11+index));
    const cadence=Math.round(84-66*grade+5*Math.sin(i/6));
    pulse+=hr*dt;watts+=power*dt;rpm+=cadence*dt;
    points.push([y,x,height,round(t),d,hr,power,cadence]);
    const wait=waits[stops.indexOf(i)];
    if(wait){
      t+=wait;pulse+=(hr-6)*wait;
      points.push([y,x,height,round(t),d,hr-6,0,0])
    }
  }
  return {
    title:'Synthetic demo · Fullerton · '+number+(loaner?' · One-off loaner':' · '+(pm?'Afternoon':'Morning')),
    sport:'Ride',source:'GPX',start,distance,elapsed,moving,gain,hr:Math.round(pulse/elapsed),
    power:Math.round(watts/elapsed),cadence:Math.round(rpm/elapsed),temp:setup.temp,setup,points
  }
}

export function sampleLaps(loop){
  const route=sampleRoute(loop);
  return {format:'fullerton-loop-library',version:1,rides:trials.map((trial,i)=>lap(route,trial,i)),presets:[]}
}
