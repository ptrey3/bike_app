/* Distances are metres along the generated scenery scaffold. The map takes
   the southern Hiltscher trail. Crossings, widths and sight lines are
   approximate. See the ride notes for sources. */
function trailLayout(course){
  const {elev,bend,clamp,lerp,total,at}=course,{sin,cos,abs,min,max,floor}=Math;
  const ramp=(a,b,x)=>{let t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
  const section=(d,a,b,f=10)=>ramp(a-f,a,d)*ramp(b+f,b,d);
  // start, landscape, half-width, tree cover, surface. Streets and multi-use
  // paths get separate materials so the rider stays on the correct side.
  const legs=[
    [0,'court',2.08,.52,'dirt'],[321,'juanita',2.24,.88,'dirt'],[1198,'garden',1.84,.79,'dirt'],
    [1226,'wash',1.68,.88,'dirt'],[1608,'south',.97,.95,'dirt'],[2300,'south',1.05,.77,'dirt'],
    [2526,'basin',1.81,.34,'dirt'],[2591,'cut',1.29,.59,'rut'],[2847,'valley',1.84,.24,'street'],
    [3496,'school',1.42,.18,'street'],[3618,'lancer',1.6,.2,'street'],[3717,'schoolRail',1.36,.29,'rail'],
    [4125,'parks',1.42,.16,'street'],[4186,'white',1.55,.71,'dirt'],[4711,'soccer',1.27,.58,'dirt'],
    [4941,'chaffee',1.29,.44,'dirt'],[5058,'grissom',.56,.45,'path'],[5734,'channel',.77,.37,'rut'],
    [5878,'channel',.85,.28,'rut'],[6111,'tree',1.21,.98,'rut'],[6410,'grove',1.47,.82,'dirt'],
    [6545,'connector',1.43,.25,'street'],[6618,'grove',1.15,.52,'dirt'],
    [6769,'rose',1.04,.4,'walk'],[7373,'roseWall',.94,.32,'walk'],[7947,'station',1.4,.21,'rut'],
    [8060,'horse',1.15,.24,'rut'],[8445,'castle',.98,.19,'rut'],[8740,'tank',1.05,.08,'rut'],
    [8974,'crest',.9,.13,'rut'],[9760,'down',1.18,.24,'rut'],[9861,'castleDr',1.59,.23,'street'],
    [10329,'nora',.96,.34,'rut'],[10665,'vista',.77,.09,'rut'],[10968,'descent',.95,.47,'rut'],
    [11447,'euclid',1.12,.17,'walk'],[11665,'bud',1.29,.54,'dirt'],[11978,'arena',1.48,.47,'dirt'],
    [12164,'bud',1.24,.56,'dirt'],[12332,'clarion',2,.21,'lot'],[12396,'lake',1.65,.49,'dirt'],
    [13014,'junction',1.43,.39,'dirt'],[13064,'upper',1.97,.83,'dirt'],[14123,'steel',1.73,.23,'deck'],
    [14152,'drop',1,.53,'rut'],[14180,'coronado',1.23,.46,'rail'],[14640,'access',1.04,.26,'dirt'],
    [14770,'floodwall',1.2,.26,'dirt'],[14980,'golf',1.57,.26,'twin'],[15590,'tunnel',1.33,0,'tunnel'],
    [15622,'reeds',1.16,.66,'dirt'],[15735,'flats',1.14,.19,'sand'],[15972,'copse',1.05,.68,'sand'],
    [16100,'flats',1.03,.21,'sand'],[16300,'reeds',.9,.53,'rut'],[16375,'climb',.87,.25,'rut'],
    [16485,'dam',1.94,.04,'dam'],[16725,'spill',1,.17,'rut'],[16863,'service',1.84,.45,'dam'],
    [17068,'harbor',1.03,.16,'walk'],[17415,'shops',1.13,.11,'walk'],[17643,'brea',1.5,.17,'street'],
    [17843,'berkeley',1.76,.17,'street'],[18025,'finish',2.55,.07,'lot'],[18210,'link',1.12,.19,'dirt'],[18226,'court',2.08,.52,'dirt']
  ];
  const crossings=[
    [327,'Valley View Dr',5],[868,'Richman Ave',4.7],[1613,'Richman Knoll',3.5],[2568,'Euclid St',12],
    [2861,'Valley View Dr',4],[3271,'Carhart Ave',4],[3496,'Bastanchury Rd',10],[3618,'Lancer Way',8],
    [4125,'Parks Rd',5],[4186,'Peacock Ln',3.6],[5045,'Rosecrans Ave',11],[5734,'Camino Rey',4.5],
    [6111,'Parks Rd',5.4],[6587,'Coyote Hills Dr',4.8],[7373,'Gilbert St',10],[7796,'Sunny Ridge Dr',5.2],
    [9916,'Gilbert St',9],[10329,'Parks Rd',5],[11447,'Euclid St',11.5],[11651,'Laguna Rd',6],
    [12369,'Clarion Dr',4.2],
    [14769,'Golf Access',4.4],[17068,'Harbor Blvd',12],[17643,'Brea Blvd',8],[17842,'Valley View Dr',5.5]
  ];
  const oneOf=(b,list)=>list.split(' ').includes(b);
  const code={dirt:0,rut:1,street:2,rail:3,path:4,walk:5,lot:6,twin:7,deck:8,sand:9,dam:10,tunnel:11};
  function shore(n,d,a){
    let z=BANKS[n],t=clamp((d-a)*.2,0,z.length-1.001),i=floor(t);
    return lerp(z[i],z[i+1],t-i)
  }
  let spec=[],turn=[],X=[],height=[];
  const n=Math.ceil(total)+280;
  for(let d=0,i=0;d<n;d++){
    if(i+1<legs.length&&legs[i+1][0]<=d)i++;
    const [start,b,w,shade,surface]=legs[i],old=legs[max(0,i-1)];
    const q=ramp(-1,6,d-start),smooth=oneOf(surface,'walk lot street path deck tunnel dam');
    const width=lerp(old[2],w,q)+(smooth?0:(.076*sin(.15*d)+.106*sin(.057*d+1)+.051*sin(.47*d+.5)));
    const bank=oneOf(b,'south cut grove tree horse descent copse');
    let cross=18;
    for(let j=0;j<crossings.length;j++){const edge=crossings[j];cross=min(cross,abs(edge[0]-d)-edge[2])}
    const water=b==='lake'?shore(0,d,12400):0;
    const dry=b==='south'?5.5+.91*sin(.028*d)+.74*sin(.081*d):b==='wash'||b==='cut'?d<1400?6+.94*sin(.081*d):d>2526?8.2:shore(1,d,1400):0;
    const grass=oneOf(b,'white chaffee soccer grissom tree grove rose arena')?1:0;
    let arterial=oneOf(b,'harbor shops')?2:oneOf(b,'rose roseWall euclid school')?1:0;
    spec.push({b,w:width,shade:lerp(old[3],shade,q),surface,mat:code[surface],cross,water,dry,grass,arterial,bank,smooth});
    let weight=oneOf(b,'upper juanita court schoolRail coronado steel')?.41+.58*max(section(d,1182,1240,16),section(d,13042,13089,13),section(d,14625,14644,24)):1;
    let noise=sin(.096*d+.1)*.54+sin(.057*d+2.5)*.86+.16*sin(.215*d+3.2);
    let raw=weight*((smooth?.05:surface==='rut'?.71:.38)*noise);
    turn.push(raw);
    let bump=(smooth?.08:surface==='rut'?1.25:.58);
    height.push(elev(d)+bump*(.063*sin(.31*d)+.045*sin(.55*d)+.087*cos(.154*d)));
  }
  for(let i=0;i<n;i++){
    let sx=0;
    for(let k=-8;k<=8;k++)sx+=turn[clamp(i+k,0,n-1)]*(9-abs(k));
    const mask=max(section(i,15562,15636,28),section(i,14118,14147,22),section(i,14390,14440,18));
    X[i]=sx/81*(1-mask)
  }
  const sample=(list,d)=>{const z=clamp(d,0,n-1.001),i=floor(z);return lerp(list[i],list[i+1],z-i)};
  const wrap=d=>d>=total?d-total:d<0?d+total:d;
  const info=d=>spec[clamp(floor(wrap(d)),0,n-1)],width=d=>info(d).w;
  function closed(list,d){
    const x=wrap(d);
    return lerp(sample(list,x),list[0],ramp(total-15,total,x))
  }
  const centre=d=>closed(X,d),level=d=>closed(height,d);
  // Track bearing sampled every metre. Unwrap before averaging so a change
  // from 359° to 1° stays smooth. Distances behind the rider remain stable.
  const headings=[],yaw=[],speeds=[],speed=[],jounce=[];
  for(let d=0;d<n;d++){
    const t=min(d,total-1),a=at(t-10),b=at(t+10);
    let theta=Math.atan2((b.lon-a.lon)*cos(a.lat*Math.PI/180),b.lat-a.lat);
    if(d)theta+=2*Math.PI*Math.round((headings[d-1]-theta)/(2*Math.PI));
    headings.push(theta)
  }
  const averaged=(arr,i,r)=>{
    let sum=0;
    for(let j=-r;j<=r;j++)sum+=arr[clamp(i+j,0,n-1)]*(r+1-abs(j));
    return sum/((r+1)*(r+1))
  };
  for(let i=0;i<n;i++)yaw.push(averaged(headings,i,8));
  // The smoothed map bend into Bastanchury overlaps the concrete pipe.
  // Ease into the tunnel axis before the mouth and hold it through the exit.
  for(let i=15564;i<=15635;i++){
    yaw[i]=lerp(yaw[i],headings[15612],section(i,15590,15623,24))
  }
  // The last lot diagonal meets the trail at a right turn. Aim into the
  // shared opening before reaching it. Continue the same sightline past 0.
  const revolutions=2*Math.PI*Math.round((sample(yaw,total-19)-yaw[0])/(2*Math.PI));
  function heading(d){
    const x=wrap(d),last=lerp(sample(yaw,x),yaw[0]+revolutions,ramp(total-18,total-1,x));
    return last+(d>=total?revolutions:d<0?-revolutions:0)
  }
  const steer=d=>clamp((heading(d+10)-heading(d-6))*.127,-.111,.111);
  for(let d=0;d<n;d++){
    const {surface,cross}=info(d),g=course.grade(min(d,total));
    const rate={street:6.9,lot:4.2,walk:5,dam:6.4,tunnel:3.6,deck:4.1,rut:4.97,twin:5.55,sand:4.64}[surface]||5.97;
    const brake=abs(heading(d+16)-heading(d-7));
    speeds[d]=min(clamp(rate-g*(g>0?.32:.24),2.25,9.42),9.6/(1+1.94*brake),2.31+7.28*ramp(1,20,cross));
    jounce[d]=oneOf(surface,'walk street lot dam')?.19:surface==='rut'?1:surface==='sand'?.47:.68
  }
  const bounce=[];
  for(let d=0;d<n;d++){speed[d]=averaged(speeds,d,11);bounce[d]=averaged(jounce,d,6)}
  const pace=d=>sample(speed,d),vibration=d=>closed(bounce,d);
  // Integrate changes in heading in the rider's frame. Compress tight bends
  // to keep the forward strip single-valued, including at switchbacks.
  const path=new Float32Array(256*4);
  const lengths=Array.from({length:n},(_,i)=>{
    const a=max(0,i-14),b=min(total,i+14);
    return a>=b?1:(course.fromScene(b)-course.fromScene(a))/(b-a)
  });
  let start=0;
  function curve(d){
    start=floor(d)-8;
    const direction=heading(d);
    let x=0,z=0;
    for(let i=0;i<256;i++){
      const yaw=clamp(.89*(heading(start+i-.5)-direction),-1.19,1.19);
      const ds=lengths[floor(wrap(start+i))]||1;
      x+=ds*sin(yaw);z+=1-ds*(.17+.83*cos(yaw));
      path[i*4]=x;path[i*4+1]=z
    }
    const fx=offset(d),fz=offset(d,1);
    for(let i=0;i<256;i++){path[i*4]-=fx;path[i*4+1]-=fz}
    return start
  }
  function offset(d,k=0){
    const t=clamp(d-start,0,254.999),i=floor(t);
    return lerp(path[i*4+k],path[i*4+4+k],t-i)
  }
  function biome(d){
    const {b,surface,dry}=info(d);
    if(b==='lake'||b==='tunnel'||b==='dam'||b==='golf')return b;
    if(dry)return 'creek';
    if(oneOf(surface,'street walk lot'))return 'road';
    if(surface==='rail')return 'rail';
    if(oneOf(b,'horse castle crest nora tank down vista flats spill climb descent station'))return 'hills';
    return 'green'
  }
  return {path,curve,offset,pace,vibration,heading,steer,centre,width,level,biome,info,legs,crossings,section,ramp,oneOf};
}

window.layout=trailLayout(window.sceneCourse);
