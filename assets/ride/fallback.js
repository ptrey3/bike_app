/* Canvas fallback. Perspective strips are attached to metre marks along the same
   course as the WebGL scene. Repeated surface textures are painted locally. */
function canvasRide(canvas,art,{centre,level,width,biome}) {
  // Keep the foreground transparent until the last pass. The lamp only
  // illuminates terrain and nearby objects, never the sky behind them.
  const c=canvas.getContext('2d',{alpha:true});
  let opts={},sun=null,ghost=null,weather,air;
  const {min,max,floor,ceil,sin,cos,abs,PI}=Math;
  const {clamp,stages,total}=window.sceneCourse;
  const labels=stages.map(s=>s.name==='Bastanchury Tunnels'?'':s.name.replace(/ (Trail|Boulevard)$/,''));
  const signs=new Map();
  for(const s of stages)if(labels[s.i])signs.set(s.d+7,[labels[s.i],s.i===0?'TRAIL    •    '+(course.total/course.MILE).toFixed(2)+' MI LOOP':s.type.toUpperCase()]);

  for(const [label,sub] of signs.values())if(!art['s'+label])art.sign(label,sub);
  const viz={
    green:['#ac9e48',.39],creek:['#6a813d',.51],hills:['#d4a44d',.08],
    rail:['#bb9454',.19],lake:['#b7a54d',.17],golf:['#759839',.14],
    dam:['#c49e62',.05],road:['#9b9e50',.12],tunnel:['#1c1d1c',0]
  };
  const surfaces={},rows=new Map();
  function surface(kind){
    if(surfaces[kind])return surfaces[kind];
    const el=document.createElement('canvas');el.width=512;el.height=1024;
    const a=el.getContext('2d'),r=randomStream(99042);
    const [field,shade]=viz[kind],paved=kind==='road'||kind==='dam',tube=kind==='tunnel';
    const lake=kind==='lake',creek=kind==='creek',golf=kind==='golf';
    a.fillStyle=field;a.fillRect(0,0,512,1024);
    if(tube||paved){
      a.fillStyle=tube?'#252527':'#777475';a.fillRect(0,0,tube?512:362,1024);
      if(paved&&kind!=='dam'){
        a.fillStyle='#f6edde';a.fillRect(337,0,4,1024);
        a.fillStyle='#e6b554';
        for(let y=0;y<1024;y+=256)a.fillRect(111,y,4,145);
      }
    }else{
      const colors=a.createLinearGradient(124,0,388,0);
      const palette=[field,'#ac7e46','#d29e61','#ecc18a','#d7a46a',golf?'#aa864a':'#d5a069','#d7a46a','#eabf86','#d2a060','#aa7a42',field];
      palette.forEach((v,i)=>colors.addColorStop(i/10,v));
      a.fillStyle=colors;a.fillRect(124,0,264,1024);
      for(let j=0;j<3200;j++){
        let x=r()*512,y=r()*1024;
        if(abs(x-256)>100-(r()-.5)*42){
          a.fillStyle=r()>.6?'#65562c4d':'#f6b95459';
          a.fillRect(x,y,2+r()*6,1+r()*4);
        }else{
          a.fillStyle=r()>.47?'#76462732':'#fff0b936';
          a.fillRect(x,y,.5+r()*2,.7+r()*2);
        }
      }
      if(golf){a.fillStyle='#6d973b';a.fillRect(0,0,106,1024)}
    }
    a.globalCompositeOperation='overlay';a.globalAlpha=.74;
    a.drawImage(art.gravel,0,0,512,1024);
    a.globalCompositeOperation='multiply';a.globalAlpha=shade*.54;
    a.drawImage(art.canopy,0,0,512,1024);
    a.globalCompositeOperation='source-over';a.globalAlpha=1;
    if(lake){
      const wet=a.createLinearGradient(0,0,90,0);
      wet.addColorStop(0,lake?'#69acbc':'#40716f');wet.addColorStop(1,'#396968');
      a.fillStyle=wet;a.fillRect(0,0,90,1024);
      for(let k=0;k<340;k++){
        a.fillStyle=r()>.7?'#f1f4d875':'#a9d8ce42';a.fillRect(81*r(),1024*r(),2+r()*9,.7+r()*1.3)
      }
    }
    return surfaces[kind]=el;
  }
  function world(t){
    if(t>=total){
      const local=floor(t-total+.5);
      return {...world(local),t,station:local}
    }
    if(rows.has(t))return rows.get(t);
    const b=biome(t),items=[],r=randomStream(Math.imul(275011,t+51)^0x22c5fb23),w=width(t);
    const add=(name,x,h,aspect=1)=>items.push([art[name],x,h,h*aspect]);
    const tree=(x,h)=>{let a=r();add(a<.2?'gum':a<.6?'oak2':'oak',x,h,a<.2?.72:1.21)};
    if((t<15585||t>15627)&&(t<14389||t>14437)&&(t<14123||t>14152)){
      for(const side of [-1,1]){
        const left=side<0,wet=left&&(b==='lake'||b==='creek'),quiet=left&&(wet||b==='golf'||b==='rail'),road=b==='road',bare=b==='hills'||b==='dam';
        if(!road&&(!wet||t%3===0)){
          for(let j=0;j<3;j++)add('grass'+(bare?(r()<.7?2:0):floor(r()*3)),side*(w+.05+r()**2*(wet?.59:2.25)),.18+r()*.61,2);
        }
        if(left&&b==='lake'){
          if(t%4===0)add('lakeRushes',-3.48,.83,1.16);
          continue
        }
        if(quiet||b==='dam'){
          const shore=b==='creek'?8:b==='lake'?42:25;
          if(t%4===0)tree(side*(shore+14*r()),7+r()*14);
          if(t%27===0)add('palm',side*(shore+6),16,.5);
          continue;
        }
        if(!road&&r()<(bare?.34:.78))add('shrub'+floor(r()*4),side*(2.65+r()*6),.85+1.57*r(),1.57);
        if(bare&&r()<.14)add(r()<.5?'agave':'cactus',side*(2.9+r()*2),1.26,.94);
        if(t>12||t<0){
          if(r()<(bare?.024:road?.073:b==='creek'?.26:.171))tree(side*((road?(left?8:4):3.1)+r()*7),8+9*r());
          if(r()<(bare?.06:.21))tree(side*(16+r()*25),11+r()*9);
          if(r()<(road?.143:bare?.009:.039))add('palm',side*(8+r()*12),13+r()*10,.49);
        }
      }
      if(t===4)tree(-3.42,11.9);
      if(t===7)tree(5.6,12.6);
      if(t===5)add('agave',-2.96,1.43,1.3);
      if(t===16||t===19||t===24)add('palm',t===24?6:-5.6,16,.49);
    }
    const row={b,t,w,x:centre(t),y:level(t),items};
    rows.set(t,row);return row;
  }
  let W,H,F,ratio,viewX,viewY,eyeX,eyeY,distance;
  function resize(){
    const w=max(1,canvas.clientWidth),h=max(1,canvas.clientHeight);
    const res=min(window.devicePixelRatio||1,1.65,Math.sqrt(1600000/(w*h)));
    W=canvas.width=Math.round(w*res);H=canvas.height=Math.round(h*res);
    ratio=W/H;F=H*.5/Math.tan((ratio<.84?81:ratio<1.15?73:63)*PI/360);
  }
  function project(row){
    let z=max(.43,row.t-distance-layout.offset(row.t,1)),s=F/z;
    return {x:viewX+(row.x+layout.offset(row.t)-eyeX)*s,y:viewY+(eyeY-row.y)*s,s,z,w:row.w};
  }
  function rect(color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function quad(col,x,y,X,Y,x1,y1,x2,y2){
    c.fillStyle=col;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineTo(x1,y1);c.lineTo(x2,y2);c.fill();
  }
  function span(col,A,B,x,y,w,h){
    quad(col,A.x+x*A.s,A.y-y*A.s,B.x+x*B.s,B.y-y*B.s,B.x+(x+w)*B.s,B.y-(y+h)*B.s,A.x+(x+w)*A.s,A.y-(y+h)*A.s)
  }
  // Approximate crown shadows using the same seeded tree rows as the
  // painter. Collect their intersections before painting the ground strips
  // so nearby leaves and the comparison rider are never painted over.
  const shadeRows=Array.from({length:42},()=>[]);
  function shadows(start){
    for(const list of shadeRows)list.length=0;
    if(weather.direct<.05)return;
    const length=1/Math.tan(max(.16,weather.alt));
    const dx=-sin(weather.angle),dz=-cos(weather.angle);
    for(let t=max(0,start-26);t<=start+67;t++){
      for(const [,x,h,w] of world(t).items){
        if(h<5)continue;
        const gap=min(18,h*.69*length),r=min(6,w*.23);
        const X=x+dx*gap,Z=t-start+dz*gap;
        if(abs(X)>r+6)continue;
        for(let k=max(0,ceil(Z-r-.5));k<shadeRows.length&&k<Z+r-.5;k++){
          const radius=Math.sqrt(max(0,r*r-(k+.5-Z)**2));
          shadeRows[k].push([X,radius])
        }
      }
    }
  }
  function stripe(A,B,row){
    const dy=A.y-B.y;
    if(dy<=0||B.y>H*1.11||A.y<-H*.11)return;
    const kind=row.b;
    rect(kind==='lake'?'#68aebb':viz[kind][0],-W*.2,B.y-.75,W*1.4,dy+1.5);
    if(kind==='lake'){
      rect(viz.lake[0],min(A.x,B.x),B.y-.75,W,dy+1.5);
      if(row.t%2===0)rect('#ffffff45',A.x-(4+2*(1+sin(row.t*3)))*A.s,A.y,.56*A.s,1.1);
    }
    if(kind==='road'||kind==='dam')span('#767271',A,B,-6.6,0,5,0);
    if(kind==='creek')span('#887452',A,B,-5.7,0,3.9,0);
    const tex=surface(kind),n=clamp(ceil(dy/3.4),1,245);
    const unit=32,start=1024-((row.t%32+32)%32+1)*unit;
    for(let i=0;i<n;i++){
      const v=(i+.5)/n,y=B.y+i*dy/n;if(y>H*1.11)break;
      const half=(A.s*A.w*v+B.s*B.w*(1-v))*2.56;
      const x=B.x+(A.x-B.x)*v;
      const k0=i/n,k1=(i+1)/n;
      const a=k0*A.s/(k0*A.s+(1-k0)*B.s),b=k1*A.s/(k1*A.s+(1-k1)*B.s);
      c.drawImage(tex,0,start+unit*a,512,(b-a)*unit,x-half,y-.64,2*half,dy/n+1.25);
    }
    const shadow=shadeRows[row.t-floor(distance)];
    if(shadow?.length&&kind!=='tunnel'&&dy>.25){
      c.globalAlpha=.17*weather.direct*(1-clamp((A.z-25)/15,0,1));
      for(const [x,r] of shadow)span('#1e2941',A,B,x-r,0,2*r,0);
      c.globalAlpha=1
    }
    if(weather.wet>0&&kind!=='tunnel'){
      // Stable depressions on the trail catch a sliver of sky. Stretch
      // towards the viewer in the beam and break the reflection with rain.
      if(A.z<29&&dy>1&&cos(row.t*.47)>-.32){
        const q=sin(row.t*3.477),k=cos(row.t*.827),w=row.w*(.08+.13*(1+q));
        const X=(A.x+B.x)*.5+k*row.w*.6*B.s,Y=(A.y+B.y)*.5;
        c.globalAlpha=weather.wet*(.11+.12*(1-q)+.1*weather.beam);
        c.fillStyle='#cce5ee';c.beginPath();
        for(let j=0;j<18;j++){
          const a=j*PI/9,b=.85+.18*sin(j*7.3+row.t)+.1*sin(j*2.7);
          c.lineTo(X+w*B.s*b*cos(a),Y+dy*(.1+.05*k)*b*sin(a))
        }
        c.fill();
        for(let j=0;j<3;j++){
          const ripple=sin(weather.clock*8+row.t+2.4*j);
          rect('#effbff',X+(ripple-.5)*w*B.s*.55,Y+dy*.09*(j-1),w*B.s*(.34+.19*ripple),min(1.2,dy*.07))
        }
      }
      c.globalAlpha=1
    }
    const haze=zFog((A.z+B.z)*.5);
    if(haze>.002){c.globalAlpha=haze;rect(air,-W*.2,B.y-.75,W*1.4,dy+1.5);c.globalAlpha=1}
  }
  function fence(A,B,x,t,metal){
    const H=metal?1.76:1.02,v=metal?.046:.125;
    if(metal){
      span('#243d3b2c',A,B,x,0,0,H);
      for(let j=0;j<5;j++)span('#25382d5c',A,B,x,j*.35,0,.015);
    }else span('#876548',A,B,x,.34,0,.119);
    span(metal?'#506260':'#74523b',A,B,x,H-.15,0,v);
    span(metal?'#9eac96':'#c89662',A,B,x,H-.15+v,0,v*.21);
    if(t%3===0){
      const x0=A.x+(x-v*.66)*A.s;
      rect(metal?'#3c514b':'#684330',x0,A.y-H*A.s,1.33*v*A.s,H*A.s);
      rect(metal?'#899894':'#ab8053',x0,A.y-H*A.s,.4*v*A.s,H*A.s)
    }
  }
  function tube(A,B,t){
    const x=A.x,y=A.y-1.54*A.s,s=A.s,R=2.21*s;
    if(t===15591){
      c.beginPath();c.rect(x-35*s,y-4.3*s,70*s,6.8*s);
      c.moveTo(x+R,y);c.arc(x,y,R,0,2*PI);c.fillStyle='#978d73';c.fill('evenodd');
      rect('#d8bd90',x-35*s,y-4.4*s,70*s,.44*s);
      rect('#514c45',x-35*s,y-5.21*s,70*s,.094*s);
      for(let j=-13;j<14;j++)rect('#514c45',x+j*2*s,y-5.21*s,.07*s,.86*s);
      c.fillStyle='#171a1b';c.beginPath();c.arc(x+4.93*s,y,R,0,PI*2);c.fill();
      c.strokeStyle='#695e50';c.lineWidth=.17*s;c.stroke();
      c.strokeStyle='#454441';
      for(let j=1;j<6;j++){c.beginPath();c.lineWidth=.026*s;c.arc(x+4.93*s,y,R*(1-j*.035),0,PI*2);c.stroke()}
    }
    const rim=clamp(min(t-15591,15620-t),0,9);
    const tone=90-7*rim;
    c.beginPath();
    c.arc(x,y,R*1.025,0,PI*2);
    c.moveTo(B.x+B.s*2.19,B.y-1.54*B.s);
    c.arc(B.x,B.y-1.54*B.s,2.19*B.s,0,PI*2);
    c.fillStyle='rgb('+tone+','+(tone+2)+','+(tone+1)+')';c.fill('evenodd');
    c.lineWidth=max(.95,.049*s);c.strokeStyle='#1b1c1c';c.stroke();
    c.lineWidth=max(1,.022*s);c.strokeStyle='#dbd5bb57';
    c.beginPath();c.arc(x,y,R*.975,PI*.9,PI*1.83);c.stroke();
  }
  function details(A,B,row){
    const {b,items}=row,{s,x,y,z}=A,t=row.station??row.t;
    if(b==='road'&&t%16===0&&!(t>=17068&&t<17643||t>=6769&&t<7947)){
      for(let k of [-13,10]){
        let u=x+k*s;rect('#e6c498',u-4*s,y-3.84*s,8*s,3.84*s);
        quad('#af6143',u-4.48*s,y-3.7*s,u-2.85*s,y-5.2*s,u+2.85*s,y-5.2*s,u+4.48*s,y-3.7*s);
        for(let j of [-3,1])rect('#455d60',u+j*s,y-2.74*s,1.73*s,1.33*s)
      }
    }
    if(t>=5058&&t<5734){
      span('#77756d',A,B,.55,.015,1.92,0);span('#b8ac91',A,B,-2.27,.015,.78,0);
      span('#dfceb2',A,B,-1.49,.015,.58,0)
    }
    if(t>=17089&&t<17643||t>=6783&&t<7947){
      const right=t>17000;
      span('#6d6c69',A,B,right?1.8:-22,.03,20.2,0);
      span('#e9deb8',A,B,right?2.4:-2.52,.05,.12,0);
      span('#cabcaa',A,B,-1.08,.035,2.16,0);
      if(right)fence(A,B,-2.47,t,true)
    }
    if(t>=14124&&t<14149){
      fence(A,B,-1.9,t,true);span('#7d4a36',A,B,1.9,0,.14,1.32);span('#583928',A,B,1.87,1.31,.25,.14)
    }
    if(t>=14398&&t<=14430){
      rect('#847869',x-22*s,y-7.67*s,44*s,1.52*s);
      if(t%8===0)for(let k of [-10,5])rect('#b2a48b',x+k*s,y-6.38*s,1.3*s,6.38*s)
    }
    if(b==='rail'){
      rect('#76513d',x-5.67*s,y-.12*s,2.11*s,.12*s);
      for(let k of [-4,-5.31])span('#574b40',A,B,k,.14,.11,0);
    }
    if(b==='golf'&&t%53===0){
      rect('#fff4d6',x-9*s,y-2.3*s,.047*s,2.3*s);rect('#e84424',x-9*s,y-2.3*s,.85*s,.43*s)
    }
    if(b==='lake'&&t%53<2){
      for(let v of [.43,.69,.86])span('#945430',A,B,-2.45,v,0,.135);
      rect('#344840',x-2.5*s,y-.93*s,.055*s,.93*s);
    }
    for(let i=items.length-1;i>=0;i--){
      const [img,X,h,w]=items[i],left=x+(X-w*.5)*s,sz=w*s;
      if(left>W*1.15||left+sz<-W*.15||y-(h-.12)*s>H*1.14||sz<2)continue;
      if(!weather.reducedMotion&&z<32&&weather.wind>0){
        // Shear above each root, keeping the contact point stationary.
        const gust=.67+.33*sin(t*.69+weather.clock*2.1+X);
        const lean=clamp(weather.cross,-12,12)*gust*(h<1?.012:.003);
        c.save();c.transform(1,0,-lean,1,lean*y,0);
        c.drawImage(img,left,y-(h-.048)*s,sz,h*s);c.restore()
      }else c.drawImage(img,left,y-(h-.048)*s,sz,h*s)
    }
    if((b==='green'&&(t<1210||t>13064&&t<14122))||b==='dam'||(b==='creek'&&t%117<24))fence(A,B,-2.41,t,false);
    if(b==='dam')fence(A,B,2.7,t,false);
    if(b==='golf'&&t<15569)fence(A,B,-2.6,t,true);
    if(t>=8050&&t<9650)fence(A,B,2.63,t,true);
    if(signs.has(t)){
      const name=signs.get(t)[0],u=x+(ratio<.9?2.25:2.77)*s;
      for(let j of [-.667,.667])rect('#795238',u+(j-.058)*s,y-2.07*s,.116*s,2.07*s);
      c.drawImage(art['s'+name],u-.91*s,y-2.07*s,1.82*s,.78*s)
    }
  }
  const rgb=a=>'rgb('+a.map(v=>Math.round(255*clamp(v,0,1))).join(',')+')';
  const fract=x=>x-floor(x);
  const zFog=z=>1-Math.exp(-((z*weather.density)**2));
  // Feather the painted ridge so it blends with changing sky colors.
  const ridge=document.createElement('canvas');
  ridge.width=1536;ridge.height=256;
  {
    const a=ridge.getContext('2d'),g=a.createLinearGradient(0,0,0,64);
    a.drawImage(art.sky,0,608,art.sky.width,512,0,0,1536,256);
    g.addColorStop(0,'#0000');g.addColorStop(1,'#000');
    a.globalCompositeOperation='destination-in';a.fillStyle=g;a.fillRect(0,0,1536,256)
  }
  // A small seamless layer of sunlit wisps with darker undersides. Texture
  // generation is seeded and independent of the local vegetation stream.
  const clouds=document.createElement('canvas');
  clouds.width=1024;clouds.height=256;
  {
    const a=clouds.getContext('2d'),r=randomStream(3017);
    for(let i=0;i<92;i++){
      const x=r()*1024,y=22+r()*215,u=34+77*r(),v=12+23*r();
      for(const shift of [-1024,0,1024])for(let k=0;k<2;k++){
        a.save();a.translate(shift+x,y-k*v*.6);a.scale(u,v);
        const g=a.createRadialGradient(0,0,0,0,0,1);
        g.addColorStop(0,k?'#fffdf5b8':'#44526570');
        g.addColorStop(1,k?'#fffdf500':'#44526500');
        a.fillStyle=g;a.fillRect(-1,-1,2,2);a.restore()
      }
    }
  }
  function sky(heading){
    // Composite in reverse painter order behind the terrain.
    const {alt,angle,day,low,cloud,fog,clock,wind,windDir,zenith}=weather;
    c.save();c.globalCompositeOperation='destination-over';
    const spanW=max(W*1.6,2.72*H),spanH=spanW*art.sky.height/art.sky.width;
    c.globalAlpha=day*(1-.67*cloud)*(1-fog)*.82;
    // Use only the ridge strip of the illustration, excluding the fixed sun.
    c.drawImage(ridge,W*.5-spanW*(.5+.065*sin(heading)),viewY-.143*spanH,spanW,.457*spanH);
    const cw=max(1.5*W,2*H),x=fract(heading/PI-clock*wind*sin(windDir)*.00013)*cw;
    c.globalAlpha=(.12+cloud*.45)*(.025+.975*day)*(1-.86*fog);
    for(let j=-1;j<2;j++)c.drawImage(clouds,j*cw-x,viewY-H*.7,cw,H*.68);
    if(cos(angle)>.1&&alt>-.09&&alt<1.41){
      const sx=viewX+F*Math.tan(angle),sy=viewY-F*Math.tan(alt)/cos(angle),r=F*(.31+.42*low);
      if(sx+r>0&&sx-r<W&&sy+r>0){
        c.globalAlpha=(1-cloud)*(1-fog)*clamp((alt+.09)/.1,0,1);
        const g=c.createRadialGradient(sx,sy,0,sx,sy,r);
        g.addColorStop(0,'#fffef0');g.addColorStop(.026,'#fff8cf');g.addColorStop(.06,'#ffddaaba');
        g.addColorStop(.4,low>.5?'#ffad6359':'#fffade48');g.addColorStop(1,'#ffd29900');
        rect(g,sx-r,sy-r,2*r,2*r)
      }
    }
    if(day<.65&&cloud<.8){
      const stars=randomStream(851);
      c.globalAlpha=(.65-day)*(1-cloud);
      for(let i=0;i<110;i++){
        const x=fract(stars()-heading/(2*PI))*W*1.5-W*.25;
        rect('#dfecff',x,viewY-(.09+stars()*.62)*H,1+stars()*.7,1)
      }
    }
    c.globalAlpha=1;
    const grad=c.createLinearGradient(0,viewY-H*.62,0,viewY);
    grad.addColorStop(0,rgb(zenith));grad.addColorStop(1,air);
    rect(grad,-W*.26,-H*.35,W*1.52,H*1.7);c.restore()
  }
  function illuminate(d){
    const {beam,day,cloud,tint}=weather;
    // Darken wetted soil and plants together, avoiding overlapping
    // semi-transparent coats at the boundaries of the projected rows.
    const strength=clamp((1-day)*.83+cloud*.16+.19*weather.wet*day,0,.87);
    c.save();c.globalCompositeOperation='source-atop';
    if(beam>.001){
      // Aim down the next eight metres of the same projected trail, with
      // broad peripheral spill and a stronger, shorter elliptical hot spot.
      const a=project(world(floor(d)+8)),b=project(world(floor(d)+9)),u=fract(d);
      const x=.32*W+.36*(a.x+(b.x-a.x)*u),y=a.y+(b.y-a.y)*u;
      c.translate(x,y);c.scale(1,.62);
      const r=F*.72,g=c.createRadialGradient(0,0,0,0,0,r);
      for(const [at,fall] of [[0,0],[.16,.05],[.42,.48],[.72,.84],[1,1]]){
        const k=strength*(1-beam*(1-fall)*(1-.17*weather.wet));
        g.addColorStop(at,'rgba(7,18,37,'+k+')')
      }
      rect(g,-W*2,-H*4,W*4,H*8)
    }else if(strength>.002){
      c.globalAlpha=strength;rect('#112139',-W*.26,-H*.35,W*1.52,H*1.7)
    }
    c.restore();
    const warm=tint[0]-tint[2];
    if(abs(warm)>.025){
      c.save();c.globalCompositeOperation='source-atop';c.globalAlpha=min(.21,abs(warm)*.47)*day;
      rect(warm>0?'#fb933f':'#72aff0',-W*.26,-H*.35,W*1.52,H*1.7);c.restore()
    }
  }
  function rain(){
    if(!weather.rain)return;
    const {rain,clock,cross,mps,reducedMotion,speed}=weather;
    const r=randomStream(402),count=min(360,ceil(W*H/4200)+90);
    const slant=clamp(cross*.088,-.78,.78);
    c.save();c.strokeStyle='#deefff';
    // Batch the two depth bands. High playback rates reduce the strobing of
    // nearby streaks. The same elapsed time always yields identical drops.
    for(let j=0;j<2;j++){
      c.lineWidth=max(.72,H*(.0008+j*.00065));
      c.globalAlpha=rain*(.28+j*.18)*(reducedMotion?.38:1/Math.sqrt(max(1,speed*.45)));
      c.beginPath();
      for(let i=0;i<count/(j?3:1);i++){
        const v=.46+r()*.56+j*.77;
        // Turning changes wind relative to the rider. Apply drift only
        // over the lifetime of this drop, even hours into the ride.
        const phase=fract(r()+clock*v),y=(phase*1.3-.15)*H;
        const x=(fract(r()+phase*slant*H/W)*1.3-.15)*W;
        const h=H*.017*v;
        c.moveTo(x,y);c.lineTo(x+h*(slant+(x-W*.5)/F*min(1,mps*.064)),y+h)
      }
      c.stroke()
    }
    c.restore()
  }
  function draw(d){
    distance=d;layout.curve(d);
    const heading=layout.heading(d);
    weather=window.LoopAtmosphere.frame(opts,sun,heading,biome(d)==='tunnel');
    air=rgb(weather.air);
    c.clearRect(0,0,W,H);
    const dir=(centre(d+8)-centre(d-3)+layout.offset(d+8))/11;
    const pitch=.87*(level(d+10)-level(d-3))/13-(ratio<.78?.12:.087);
    const roll=layout.steer(d);
    const bump=layout.vibration(d)*min(1,d/7,(total-d)/7);
    eyeX=centre(d)+bump*(.043*sin(1.39*d)+.038*cos(.56*d));eyeY=level(d)+1.53+bump*(.017*sin(.991*d)+.01*sin(2.02*d));
    viewX=W*.5-dir*F;viewY=H*.5+pitch*F;
    c.save();c.translate(W/2,H/2);c.rotate(-roll-.003*sin(d*.97));c.translate(-W/2,-H/2);
    const start=floor(d),end=start+118;
    if(rows.size>155)for(const t of rows.keys())if(t<start-26||t>end+1)rows.delete(t);
    shadows(start);
    let B=project(world(end+1)),rider;
    if(ghost&&ghost.sceneD>d&&ghost.sceneD<=end){
      const t=floor(ghost.sceneD);
      // Locate the torso and both wheel positions at the measured distance.
      // Paint only once the nearer wheel has ground underneath it. Stations
      // foreshorten slightly on bends, the same as the rest of the trail.
      rider={at:floor(ghost.sceneD-.67),A:project(world(t)),B:project(world(t+1)),u:ghost.sceneD-t}
    }
    rect(air,-W*.2,B.y,W*1.4,H);
    for(let t=end;t>=start;t--){
      const row=world(t),A=project(row);
      if(t>=15591&&t<15621&&t+1>d)tube(A,B,t);
      stripe(A,B,row);
      if(t>d+.39&&(t<15591||t>=15621)){
        const visibility=1-zFog(A.z);
        if(visibility>.005){c.globalAlpha=visibility;details(A,B,row);c.globalAlpha=1}
      }
      if(rider&&rider.at===t){
        const z=rider.A.z+(rider.B.z-rider.A.z)*rider.u;
        c.save();c.globalAlpha=1-zFog(z);
        window.LoopGhost.draw2D(c,ghost,rider.A,rider.B,rider.u,weather.reducedMotion);
        c.restore()
      }
      B=A;
    }
    illuminate(d);sky(heading);rain();c.restore();return roll;
  }
  resize();return {draw:d=>draw(window.course.toScene(d)),resize,
    setLight(v){sun=v},setConditions(v){opts=v||{}},setGhost(v){ghost=v}}
}
