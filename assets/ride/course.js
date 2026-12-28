/* Coordinates [decimal degrees N, decimal degrees E, metres above sea level,
   optional elapsed seconds]. Distances and times both start at zero. */
function makeCourse(points){
  const rad=Math.PI/180, MILE=1609.344, feet=3.28084;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), lerp=(a,b,x)=>a+(b-a)*x;
  const hav=([a,b],[c,d])=>12742000*Math.asin(Math.sqrt(Math.sin((a-c)*rad/2)**2+Math.cos(a*rad)*Math.cos(c*rad)*Math.sin((b-d)*rad/2)**2));
  const track=[];
  let total=0;
  for(const [lat,lon,e,t] of points){
    let p=track.at(-1);
    if(p) total+=hav([p.lat,p.lon],[lat,lon]);
    track.push({lat,lon,e,d:total,t});
  }
  const recordedTotal=total;
  // Close the generated scenery scaffold with its 2.28 m staging-area link.
  // The displayed map already includes its own closing point.
  const loop=points===window.ROUTE&&track.length===1379;
  if(loop){
    total+=hav(points.at(-1),points[0]);
    track.push({...track[0],d:total,connector:true})
  }
  function bracket(x,key){
    let i=0,j=track.length-1;
    while(j>i+1){const k=(j+i)>>1;if(track[k][key]>x)j=k;else i=k}
    const a=track[i],b=track[j];
    return [a,b,clamp((x-a[key])/(b[key]-a[key]||1),0,1)];
  }
  function at(x){
    const [a,b,l]=bracket(x,'d');
    return {lat:lerp(a.lat,b.lat,l),lon:lerp(a.lon,b.lon,l),e:lerp(a.e,b.e,l)};
  }
  const hasTime=track.every((p,i)=>Number.isFinite(p.t)&&(!i||p.t>=track[i-1].t))&&track.at(-1).t>0;
  const mapped=loop;
  function advance(x,seconds){
    if(!hasTime)return Math.min(total,x+seconds*(mapped&&window.layout?window.layout.pace(x):6));
    let [a,b,l]=bracket(x,'d');
    let [c,d,r]=bracket(lerp(a.t,b.t,l)+seconds,'t');
    return lerp(c.d,d.d,r);
  }
  // Regular spacing avoids overweighting the denser samples around junctions.
  let heights=[],curves=[];
  // Use bare-earth samples except where a deck or embankment hides the path.
  // This scaffold uses scenery distances independently of the map profile.
  function ground(d){
    const samples=window.CENTER_3DEP;
    if(!mapped||!samples)return at(d).e;
    for(const [a,b] of [[14120,14155],[15585,15630],[17015,17030]]){
      if(d>=a&&d<=b)return lerp(samples[a/5],samples[b/5],(d-a)/(b-a));
    }
    const z=clamp(d/5,0,samples.length-1.00001),i=Math.floor(z);
    return lerp(samples[i],samples[i+1],z-i)
  }
  for(let d=0;d<=total+2;d+=2){
    heights.push(ground(d));
    const a=at(d-28),b=at(d),c=at(d+28);
    const angle=(p,q)=>Math.atan2((q.lon-p.lon)*.83,q.lat-p.lat);
    let turn=angle(b,c)-angle(a,b);
    curves.push((d<28||d>total-28)?0:clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-1,1));
  }
  function smooth(ar,radius){
    const h=ar.map((_,i)=>{
      let v=0,w=0;
      for(let j=-radius;j<=radius;j++){
        const weight=radius+1-Math.abs(j);
        v+=weight*ar[clamp(i+j,0,ar.length-1)];w+=weight;
      }
      return v/w;
    });
    return d=>{let x=clamp(d/2,0,h.length-1.001),i=Math.floor(x);return lerp(h[i],h[i+1],x-i)};
  }
  const filtered=smooth(heights,10), bend=smooth(curves,8);
  const elev=d=>loop&&d>total-15?lerp(filtered(d),filtered(0),clamp((d-total+15)/15,0,1)):filtered(d);
  const grade=d=>{const a=Math.max(0,d-24),b=Math.min(total,d+24);return 100*(elev(b)-elev(a))/(b-a)};
  const stages=[
    [0,'Juanita Cooke Trail','Greenbelt','Start near the North Justice Center. Follow the shaded former railway grade north past Valley View and Richman.',49],
    [1210,'Hiltscher Park','Creekside','The illustrated loop takes the narrow southern trail beyond Richman Knoll. Look for the dry wash to the right under oaks and California pepper trees.',161,1],
    [2543,'Euclid Street','Crossing','Pass the basin, cross Euclid and climb the pale, grooved track to La Mesa and Valley View Drive.',259,1],
    [3717,'Sunny Hills','Railway','Leave Lancer Way. Through the gap beside the school, the old Union Pacific rails lie just left of the dirt line.',345,1],
    [4173,'Parks Road','Climb','Pass between the stone columns into White Park. Ride past the school playing fields on the left and Chaffee Park on the right.',360,1],
    [5058,'Grissom Park','Climb','Beyond Rosecrans, ride the dirt strip between pavement and the drain. The last rise past Camino Rey leads toward Tree Park.',434,1],
    [6100,'Tree Park','Descent','The trail rolls down through West Coyote Hills Tree Park, meeting the path along Rosecrans.',490,1],
    [6769,'Rosecrans Avenue','Streets','Follow the paved roadside path west. The next turn leaves the street near Fire Station 6.',600,1],
    [7946,'Castlewood Trail','Ridgeline','A steep pitch leads to rolling high ground above Fullerton. Watch for prickly pear along the fence.',666,1],
    [8867,'Ridge Tank','Ridgeline','The green tank and white rail mark the approach to the high point. Look right for the rooftops below the ridge.',800,1],
    [9753,'Castlewood Descent','Descent','The trail narrows beside a block wall before it meets Castlewood Drive and the Gilbert Street crossing.',845,1],
    [10329,'Nora Kuttner Trail','Singletrack','Beyond Gilbert, one more punchy climb leads to a long descent toward Euclid.',922,1],
    [11662,'Bud Turner Trail','Parkland','Head north through a green corridor and cross Clarion Drive on the approach to the lake.',1039,1],
    [12465,'Laguna Lake','Lakeside','Ride the southeast shore with the lake and benches on the left and a wooded slope on the right.',1097,1],
    [13064,'Juanita Cooke North','Greenbelt','Take the short link from the lake onto the southbound rail grade. Near the bridge, drop down to ride beside the railroad.',1141,1],
    [14110,'Railway Bridge','Over the rails','Cross on the dirt deck with chain link to the left and a braced steel girder on the right. Drop to the rail bed after the bridge.',1168,1],
    [14382,'Harbor Underpass','Below the road','The rails stay on your left as Harbor Boulevard passes overhead. The golf access road comes next.',1198,1],
    [14640,'Golf Access Road','Access road','Double back on the dirt by the access road and cross toward the golf course.',1231,1],
    [14992,'Fullerton Golf Course','Doubletrack','Follow the twin wheel tracks of Brea Dam Trail beside the fenced fairways on the left.',1272,1],
    [15571,'Bastanchury Tunnels','Underpass','Two corrugated passages run beneath Bastanchury Road. The ride takes the left one.',1297,1],
    [15641,'Lost Trail','Basin','The underpass opens onto the low, sandy trails of the flood basin, with the dam ahead.',1346,1],
    [16484,'Brea Dam','Embankment','A paved climb rises above the dry basin. Cross the crest before descending to Harbor Boulevard.',1390,1],
    [17092,'Harbor Boulevard','Sidewalk','Follow the sidewalk near the palms and cream wall. On this stretch the animation takes the sidewalk seen in the video, with the road on your right.',1461,1],
    [17643,'Courthouse Return','Streets','Roll past the shops and offices to Berkeley Avenue and turn through the North Justice Center lot. Cross the lawn back to the same Juanita Cooke trailhead where the ride began.',1511,1]
  ].map(([d,name,type,desc,s,bike],i)=>({d,name,type,desc,i,video:'https://www.youtube.com/watch?v='+(bike?'VB2DkPo8QCM':'XKRgmVFKono')+'&t='+s+'s',
     credit:bike?'The Bike Sauce':'SoCal MTB Guide',time:Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}));
  function chapter(x){let i=0;while(i+1<stages.length&&stages[i+1].d<=x)i++;return stages[i]}
  return {track,recordedTotal,at,elev,grade,bend,advance,clamp,lerp,stages,chapter,MILE,feet,total,hasTime};
}
window.course=makeCourse(window.ROUTE);
