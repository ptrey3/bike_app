function makeTrail(canvas){
  const course=window.sceneCourse;
  const art=makeArt(), {elev,clamp,lerp,bend,total,stages}=course;
  newPlants(art,randomStream);localTrees(art,randomStream);canopyArt(art,randomStream);surfaces(art);
  const {abs,sin,cos,floor,max,min,pow,PI}=Math;
  const {centre,level,width,biome,info,legs,crossings,section,ramp,oneOf}=window.layout;
  // A rippled silhouette of the far bank and species-specific foliage.
  const detail=(name,w,h)=>{let c=document.createElement('canvas');c.width=w;c.height=h;art[name]=c;return c.getContext('2d')};
  const addr=detail('address',512,224);
  addr.fillStyle='#2b2b29';addr.font='bold 178px Arial';addr.fillText('1275',14,177,480);
  const rng=randomStream(9593);
  const jac=detail('jacaranda',640,570);
  jac.drawImage(art.pepper,0,0,640,570);
  jac.globalCompositeOperation='source-atop';
  for(let i=0;i<1960;i++){
    jac.beginPath();jac.fillStyle=['#665d9e8c','#9984d5a3','#b69fe5ac','#665cac8c'][i%4];
    jac.ellipse(rng()*640,rng()*327,1+6*rng(),1+rng()*4,rng()*4,0,PI*2);jac.fill()
  }
  const bough=detail('bough',520,320);
  for(let i=0;i<16;i++)bough.drawImage(art.pepper,0,0,art.pepper.width,art.pepper.height*.58,rng()*466-64,16+rng()*92,190,110+rng()*70);
  const shore=detail('shore',1536,384);
  for(let i=0;i<57;i++){
    let w=75+225*rng();
    shore.drawImage(art[['sycamore','pine','pepper','eucalyptus'][i%4]],rng()*1536-w/2,384-w*.89,w,w)
  }
  // Tile actual tread impressions on the hardpack. Bright lips on the
  // sunward side let shallow knobby prints read without raising the mesh.
  {
    const c=detail('tread',512,512),rnd=randomStream(403);
    c.fillStyle='#808080';c.fillRect(0,0,512,512);
    for(let i=0;i<40;i++)for(let k of [-1,1]){
      const y=6.4+i*12.8;
      if(rnd()<.17)continue;
      for(let j=0;j<2;j++){
        const x=256+k*(4+j*8.7);
        c.save();c.translate(x,y+j*3.5);c.rotate(k*(j?-.24:.31));
        c.fillStyle='#c5c5c5';c.fillRect(-3,-2.3,6,5.1);
        c.fillStyle=j?'#363636':'#282828';c.fillRect(-2.3,-1.6,6,4.46);c.restore()
      }
    }
    for(let j=0;j<2850;j++){
      const x=rnd()*512,y=rnd()*512,w=.63+rnd()**4*5.3;
      c.fillStyle='#34343477';c.fillRect(x,y,w*1.61,w);
      c.fillStyle='#f3f3f3a0';c.fillRect(x-.42,y-.33,w*1.15,w*.62)
    }
    const wall=detail('pour',512,512);
    wall.fillStyle='#a49b8a';wall.fillRect(0,0,512,512);
    for(let i=0;i<10300;i++){
      wall.fillStyle=['#e6d8c94c','#423d3529','#45423b12'][i%3];
      wall.fillRect(rnd()*512,rnd()*512,.32+rnd()*4,.55+rnd()**12*69)
    }
    for(let k=0;k<4;k++){
      wall.fillStyle='#3a342961';wall.fillRect(0,128*k,512,2);
      wall.fillStyle='#cbbfb6bd';wall.fillRect(0,128*k+2,512,1);
      for(let j=0;j<5;j++){
        const x=j*102+41;
        wall.fillStyle='#39382d77';wall.fillRect(x,128*k+24,4,4);
        wall.fillStyle='#40332412';wall.fillRect(x,128*k+28,3,rnd()*34)
      }
    }
    const dam=detail('damLetters',768,128);
    dam.font='900 118px Arial';dam.textAlign='center';dam.fillStyle='#522c22';dam.fillText('BREA DAM',386,108,746);
    dam.fillStyle='#b22c1c';dam.fillText('BREA DAM',384,105,746)
  }
  // Small naturalized flower patches and the planted trail junction.
  for(let [name,colors] of [['goldBloom',['#f8c346','#e18e1a','#ffe699']],['coralBloom',['#c13737','#e1513a','#fe9c7c']]]){
    const c=detail(name,256,256),r=randomStream(name==='goldBloom'?782:1346);
    function leaf(x,y,w,h,a,col){
      c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,a,0,2*PI);c.fill()
    }
    for(let i=0;i<58;i++){
      const x=13+r()*230,y=16+r()*155+abs(x-128)*.43,u=88+80*r();
      c.beginPath();c.moveTo(u,263);c.quadraticCurveTo(.66*x+.34*u,207,x,y);c.strokeStyle='#556037';c.lineWidth=2;c.stroke();
      for(let j=0;j<11;j++){
        const a=r(),s=j%2?1:-1;
        leaf(lerp(u,x,a)+s*6,lerp(254,y,a),6+r()*14,1.6+r()*3,-s*(.46+r()*.88),['#506332','#8d9346','#374f2b','#a6aa59'][j%4])
      }
      for(let j=0;j<6;j++){
        const t=j*PI/3;
        leaf(x+cos(t)*5,y+sin(t)*4,3.7+r()*2,2.7+r(),t,colors[floor(3*r())])
      }
      leaf(x,y,3.1,2.6,0,'#af661e')
    }
  }
  const bags=detail('dogBags',192,208);
  bags.fillStyle='#f0eed8';bags.fillRect(0,0,192,208);
  bags.fillStyle='#22573b';bags.fillRect(6,6,180,196);
  bags.fillStyle='#fffae3';bags.font='bold 31px Arial';bags.textAlign='center';bags.fillText('DOG WASTE',96,157,165);
  bags.font='bold 29px Arial';bags.fillText('BAGS',96,189);
  for(let [x,y,w,h] of [[97,94,43,24],[48,66,13,20],[78,46,13,20],[116,46,13,20],[148,66,13,20]]){
    bags.beginPath();bags.ellipse(x,y,w,h,0,0,2*PI);bags.fill()
  }
  // Three distinct silhouettes break up the low brush. The silvery stems
  // and pale spent flowers are based on the coastal sage scrub of the hills.
  for(let kind=0;kind<3;kind++){
    const g=detail('shrub'+(4+kind),384,256),r=randomStream(9237+137*kind);
    const palette=[
      ['#373f28','#535e42','#787d50','#979b6d','#aab187','#b8c386'],
      ['#463b29','#6a5b2e','#7e783f','#989039','#b5a857','#c9b879'],
      ['#192f22','#2c4a34','#455c38','#61824e','#89995c','#a9ab65']
    ][kind];
    const ellipse=(x,y,w,h,a,c)=>{g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,a,0,2*PI);g.fill()};
    const stem=(x,y,X,Y,w,c)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke()};
    for(let j=0;j<116;j++){
      const a=(r()-.5)*2,u=165+a*31+r()*43,v=251-r()*16,dx=a*(119+18*r()),dy=-(.18+.82*r())*(206-86*abs(a));
      const elbow=[u+dx*.58+r()*12,v+dy*.31],X=u+dx,Y=v+dy;
      stem(u,260,...elbow,1+r()*4.3,palette[0]);stem(...elbow,X,Y,1.15,palette[2]);
      for(let n=0;n<27;n++){
        const t=r(),x=lerp(elbow[0],X,t),y=lerp(elbow[1],Y,t);
        const k=(n%2?1:-1),tx=x+k*(3+r()*14),ty=y-r()*14;
        const shade=min(5,max(0,floor(1.3+2.5*t-1.3*a+r()*2-1)));
        ellipse(tx,ty,2+kind*.53+1.1*r(),3+r()*(kind===0?12:8),k*.83+.34*(r()-.5),palette[shade]);
      }
      if(kind===1||r()<.12){
        const h=Y-9-23*r();
        stem(X,Y,X+a*7,h,1.35,kind===1?'#ae8e46':'#939064');
        for(let f=0;f<9;f++)ellipse(X+a*7+9*(r()-.5),h+8*(r()-.5),2+r(),1+2*r(),a,[kind===1?'#c88444':'#bacea5','#f3e0bd','#b49c72'][f%3])
      }
    }
    for(let j=0;j<107;j++){
      const x=192+135*(r()-.5);
      stem(x,260,x+(x-192)*.37,245-55*r(),1.6+r(),palette[j%4])
    }
  }
  const walk=detail('walkLight',168,168);
  walk.fillStyle='#1f2526';walk.fillRect(0,0,168,168);
  walk.strokeStyle='#fff5cd';walk.lineWidth=14;walk.lineCap='round';
  walk.beginPath();walk.arc(94,32,10,0,2*PI);walk.stroke();
  for(const [x,y,u,v] of [[87,58,77,91],[84,59,112,86],[84,58,61,65],[61,65,46,88],[77,91,107,124],[107,124,107,142],[77,91,47,140]]){
    walk.beginPath();walk.moveTo(x,y);walk.lineTo(u,v);walk.stroke()
  }
  const bridge=d=>max(section(d,14125,14149,9),section(d,12198,12208,5),section(d,17021,17029,6));
  const tube=d=>section(d,15568,15632,18);
  // Smooth only along each lateral transect. Distant samples move furthest
  // when the reference heading changes, and receive a wider filter.
  const sides=[6,12,20,35,60,90,140];
  const banks=RELIEF.map((row,i)=>row.map((v,k)=>{
    const r=[1,1,2,3,5,7,11][k%7];let value=0;
    for(let j=-r;j<=r;j++)value+=RELIEF[clamp(i+j,0,RELIEF.length-1)][k]*(r+1-abs(j));
    return value/((r+1)*(r+1))
  }));
  // The rider takes the narrow south option. The wider companion path
  // peeks through on the far bank. Its offsets and heights are illustrative.
  const northPath=d=>5.7+1.1*sin(.055*d)+5.5+.91*sin(.028*d)+.74*sin(.081*d);
  function land(d,x){
    const {b,w,cross,water,dry,surface,bank,grass}=info(d);
    const u=abs(x),v=max(0,u-w),y=level(d);
    if(!v)return y;
    const i=clamp(d*.2,0,banks.length-1.001),a=floor(i);
    let j=0;
    while(u>sides[j]&&j<6)j++;
    const k=(x>0?7:0)+j;
    const h1=j?lerp(banks[a][k-1],banks[a+1][k-1],i-a):0,h2=lerp(banks[a][k],banks[a+1][k],i-a);
    const start=j?sides[j-1]:w;
    let slope=lerp(h1,h2,clamp((u-start)/(sides[j]-start),0,1));
    let rough=.082*sin(.26*x+.19*d)+.14*cos(.32*x-.07*d)+.26*cos(.14*x+.1*d)+.09*sin(d*.45-x*.3);
    let h=.055*ramp(0,.84,v)+(slope+rough*min(1,v*.19))*ramp(0,1.4,v);
    if(b==='horse'||b==='castle'||b==='crest'||b==='nora'||b==='down'||b==='descent'||b==='cut'||b==='channel')
      h+=ramp(0,2,v)*(x<0?1:-1)*(.32+.21*sin(.106*d)+.17*sin(.26*d))*ramp(12,5,u);
    if(x<0&&d>=12992&&d<=13015)h*=ramp(15,26,u);
    else if(x<0&&water)h=lerp(h,-.67*ramp(w,water,u)+.033*sin(d*.52),1-ramp(56,74,u));
    if(dry&&(b==='south'?x>0:x<0))h=lerp(h,min(h*.54,0)-1.11*ramp(.16,dry-w,v),ramp(dry+7,dry+1,u));
    if(x<0&&surface==='rail')h=lerp(h,.035*sin(x*.7)-.08+.23*ramp(2,4,u),1-ramp(7.5,11,u));
    if(b==='golf'&&x<0)h=lerp(h,-2.04*ramp(2.55,7.3,u)+.24*sin(.21*x+d*.08)*ramp(3,11,u),1-ramp(33,55,u));
    if(b==='golf'&&x>0)h=max(h,1.42*ramp(0,3.6,v)*ramp(14,6,v));
    if(d>15542&&d<15591&&x>0)h=lerp(h,.55*ramp(1.21,2.46,x)*ramp(3.92,2.58,x),ramp(15542,15576,d)*ramp(10,7,x));
    if(b==='arena')h*=.6;
    if(d>1484&&d<1609&&x>0)h+=1.11*ramp(.1,2.9,v)*sin(.0251*(d-1484));
    if(b==='reeds'&&x>0&&d<15735)h=lerp(h,-.67,ramp(1.69,3.16,x)*ramp(10,6,x)*section(d,15630,15725,8));
    if(b==='soccer'&&x<0)h*=.15;
    if(b==='court'&&x<0)h+=1.49*ramp(0,4,v);
    if(b==='arena'&&x<0){
      h=lerp(h,-.86+.035*sin(.15*d),ramp(1.63,6,u)*ramp(35,25,u)*section(d,11986,12156,8))
    }
    if(b==='south'&&x>0){
      const k=section(d,1640,2512,14),px=northPath(d);
      h=lerp(h,.21+.18*sin(.028*d),k*ramp(px-4.15,px-1.78,x)*ramp(px+6,px+2.2,x));
      // Shallow, stony low point, with the line on the creek side.
      h=lerp(h,-.16*ramp(.2,1.8,v)-.36*ramp(1.5,3.6,v),section(d,1914,1934,18)*ramp(px-2,px-4,x))
    }
    if(x<0&&d>12839&&d<12854)h=lerp(h,-.05*ramp(w,3.4,u),section(d,12844,12848,5)*ramp(7,4.7,u));
    if(d>1193&&d<1217&&x>0)h*=1-section(d,1198,1212,5)*ramp(8,5,x);
    if(d>2142&&d<2158&&x<0)h*=1-section(d,2146,2154,4)*ramp(5,3,u);
    if(b==='grissom'&&x<0)h=lerp(-.42*max(0,1-abs(x+1.66)/.93)+.02*sin(x*.4),h,ramp(3,6,u));
    if(x<0&&(b==='channel'||b==='crest'&&d<9272))h=lerp(h,.041,ramp(1,1.32,u)*ramp(2.99,2.22,u));
    if(b==='grissom'&&x>0)h=lerp(.036*(x-w),h,ramp(3,7,u));
    if(surface==='lot')h*=ramp(20,34,v);
    if(b==='court'&&x>0)h=lerp(h,clamp(h,-2.18,.4),ramp(15,24,u));
    if(surface==='walk'){
      const road=info(d).arterial===1?x<0:x>0;
      h*=road?ramp(22,38,u):ramp(3,11,u)
    }
    if(surface==='street')h*=x>0?ramp(5,15,u):ramp(11,19,u);
    if(b==='service'||b==='floodwall'||b==='station'&&x<0)h*=ramp(4,16,u);
    if(b==='access'&&x<0)h*=ramp(14,22,u);
    if(d>15552&&d<15591&&x<0)h*=ramp(8,15,u);
    if(b==='coronado')h=lerp(h,0,section(d,14384,14448,17)*(1-ramp(11,17,u)));
    h=lerp(h,0,tube(d)*(1-ramp(7,13,v)));
    const lip=d>=14117&&d<=14158?max(0,u-2.03):v;
    h=lerp(h,-min(5,lip*1.4),bridge(d)*ramp(24,9,v));
    const z=y+h*max(ramp(-.3,6,cross),ramp(18,31,u));
    return d>18210?lerp(z,land(0,x),ramp(18210,total,d)):z
  }
  let T=window.THREE,gl;
  try{if(T)gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'})}catch{}
  if(!gl||!T)return canvasRide(canvas,art,{centre,level,width,biome});
  const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true,alpha:false});
  const camera=new T.PerspectiveCamera(66,1,.09,270),world=new T.Scene();
  world.fog=new T.FogExp2(0xe5d4b6,.0105);
  const texture=(s,repeat=false)=>{
    const t=new T.CanvasTexture(art[s]);t.colorSpace=T.SRGBColorSpace;
    if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
    t.anisotropy=repeat?Math.min(4,renderer.capabilities.getMaxAnisotropy()):1;
    return t
  };
  const atmosphere=window.LoopAtmosphere.create({T,world,canvas});
  const season=atmosphere.uniforms;
  const skyline=distantTerrain(T,world,texture('sky'),art,randomStream,season);
  let ghost=null,comparison=null;
  function setGhost(value){comparison=value}
  // Share exactly the same metre transformation across road, vegetation,
  // buildings and bike sight line. The overhead depth map stays in strip space.
  const bends=new T.DataTexture(layout.path,256,1,T.RGBAFormat,T.FloatType);
  bends.minFilter=bends.magFilter=T.NearestFilter;bends.generateMipmaps=false;
  const warp={...season,bends:{value:bends},firstMetre:{value:0},travel:{value:0}};
  const vertex=`
    uniform sampler2D bends;
    uniform float firstMetre,travel;uniform vec3 lighting;
    vec3 riderSpace(vec3 p){
      if(projectionMatrix[2][3]==0.)return p;
      float t=clamp(-p.z-firstMetre,0.,254.99);
      vec2 uv=vec2((floor(t)+.5)/256.,.5);
      vec2 q=mix(texture2D(bends,uv).rg,texture2D(bends,uv+vec2(1./256.,0.)).rg,fract(t));
      return p+vec3(q.x,0.,q.y);
    }
  `;
  function curved(material,foliage=false){
    if(foliage)material.customProgramCacheKey=()=>'leaves-wind';
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,warp);
      window.LoopAtmosphere.shadeMesh(shader,foliage);
      shader.vertexShader=vertex+shader.vertexShader.replace('#include <begin_vertex>','vec3 transformed=riderSpace(position+modelMatrix[3].xyz)-modelMatrix[3].xyz;')
    };
    return material
  }
  const mats={};
  function spriteMat(name){
    if(mats[name])return mats[name];
    const t=texture(name,oneOf(name,'mesh net wood block rust garage office courtWindows pour'));
    return mats[name]=curved(new T.MeshBasicMaterial({map:t,side:T.DoubleSide,alphaTest:.43,alphaToCoverage:true,vertexColors:true}),
      name.startsWith('shrub')||oneOf(name,'shadeGrass dryOats pricklyPear mustard trailWeeds strawTuft cattails buckwheat goldBloom coralBloom vine bough oak oak2 gum eucalyptus pepper arroyoWillow cypress sycamore jacaranda palm pine fanPalm lakeRushes')) ;
  }
  const solid=curved(new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}));
  // A local sun-depth pass is re-used for a run of metres. It casts shadows
  // from the actual scene meshes, including railings, branches and structures.
  const shadowSize=canvas.clientWidth<700?1024:1536;
  const lightCam=new T.OrthographicCamera(-31,31,32,-32,.4,165);
  const shadeTarget=new T.WebGLRenderTarget(shadowSize,shadowSize);
  shadeTarget.depthTexture=new T.DepthTexture(shadowSize,shadowSize);
  const lightMatrix=new T.Matrix4();
  let lastLight='';
  const uniforms={...warp,lap:{value:total},sunDepth:{value:shadeTarget.depthTexture},sunMatrix:{value:lightMatrix},texel:{value:1/shadowSize}};
  for(let tag of ['grain','canopy','gravel','litter','shore','tread']){
    const t=texture(tag,true);t.colorSpace=T.NoColorSpace;
    uniforms[tag]={value:t}
  }
  function bake(d,light){
    // Fixed spatial and solar bins keep a seek to the same instant reproducible.
    // The map remains in strip coordinates. Skip shadow refresh under diffuse sky.
    if(light.direct<=.01&&lastLight)return;
    const bin=floor(d/8)*8+4,alt=max(.30,Math.round(light.alt*200)/200);
    const a=Math.round(light.bearing*200)/200-layout.heading(bin);
    const key=bin+'/'+alt+'/'+a;
    if(key===lastLight)return;
    lastLight=key;
    const t=bin+18,h=level(t),x=centre(t);
    lightCam.position.set(x+84*cos(alt)*sin(a),h+84*sin(alt),-t-84*cos(alt)*cos(a));
    lightCam.lookAt(x,h,-t);
    lightCam.updateMatrixWorld();lightCam.layers.set(1);
    lightMatrix.multiplyMatrices(lightCam.projectionMatrix,lightCam.matrixWorldInverse);
    world.background=null;
    renderer.setRenderTarget(shadeTarget);renderer.render(world,lightCam);renderer.setRenderTarget(null);
  }
  const floorMat=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,vertexShader:vertex+`
      attribute vec4 trail;attribute vec4 zone;attribute vec4 surface;
      flat varying float code; varying vec4 t;varying vec4 z;varying vec4 s;varying vec3 pos,lampView;
      void main(){
        code=trail.w;t=trail;z=zone;s=surface;pos=position+modelMatrix[3].xyz;
        lampView=(viewMatrix*vec4(riderSpace(pos),1.)).xyz;
        gl_Position=projectionMatrix*vec4(lampView,1.);
      }
    `,fragmentShader:window.LoopAtmosphere.lamp+`
      flat varying float code; varying vec4 t;varying vec4 z;varying vec4 s;varying vec3 pos;
      uniform vec3 air,lighting,conditions;uniform vec4 sunDirection;uniform float windPhase;
      uniform float lap,travel;uniform mat4 sunMatrix;uniform sampler2D sunDepth,grain,canopy,gravel,litter,shore,tread;uniform float texel;
      float inside(float a,float b,float x){return step(a,x)*(1.-step(b,x));}
      float stripe(float x,float w){float a=max(.008,fwidth(x)*.64);return 1.-smoothstep(w-a,w+a,abs(x));}
      float shadeAt(vec3 v){
        vec3 u=(sunMatrix*vec4(v,1.)).xyz*.5+.5;
        float amount=0.;
        for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
          float depth=texture2D(sunDepth,u.xy+vec2(float(i),float(j))*texel*.84).x;
          amount+=step(depth+.00065,u.z);
        }
        return amount/9.*(1.-smoothstep(.34,.48,max(abs(u.x-.5),abs(u.y-.5))));
      }
      void main(){
        float dist=length(lampView),d=-pos.z;
        if(d>=lap)d-=lap;
        vec2 p=vec2(pos.x,-d);
        float x=t.x,w=t.y,cover=t.z,mat=code;
        float water=z.x,wash=z.y,golf=z.z,crossD=z.w;
        float grassland=s.x,artery=s.y,lot=s.z,basin=s.w;
        float ax=abs(x);
        vec3 noise=texture2D(grain,p*.17).rgb-.5;
        float n=texture2D(grain,p*.006).g-.5,stone=texture2D(gravel,p*.097).g-.5;
        float n2=texture2D(grain,p*.0012).b-.5,n3=texture2D(grain,p*.00043).r-.5;
        float detail=texture2D(gravel,p*.38).r-.5;
        vec4 leaves=texture2D(litter,p*.141);
        float shoulder=.113*sin(d*.55+1.6*x)+.065*sin(1.41*d+5.49*x);
        float edge=ax-w+n*.34+n2*.46+noise.b*.23+shoulder;
        float grass=smoothstep(-.22,.27,edge);
        float wheel=abs(abs(x+n2*.15+n*.024+.05*sin(d*.41))-w*.5);
        float bare=1.-smoothstep(.06,.31,wheel);
        float groove=1.-smoothstep(.014,.088,abs(x-.27*sin(.22*d)-n2*.39-.11*sin(.75*d)));
        float thin=inside(.5,1.5,mat);
        vec3 dirt=mix(vec3(.673,.42,.233),vec3(.99,.836,.607),.51+n2*.47+n3*.46+n*.21);
        dirt+=bare*.067+stone*(.74+.48*grass)+noise.r*.105+detail*.34;
        dirt*=1.-.105*smoothstep(.45,1.83,ax);
        dirt*=1.-groove*thin*(.25+n2*.28);
        if(mat==1.)dirt+=.078-.17*stripe(x+.42+.091*sin(.43*d),.038);
        if(inside(1510.,2536.,d)>.5&&x<0.)dirt+=.044;
        if(inside(9749.,9860.,d)+inside(10968.,11260.,d)+inside(6184.,6368.,d)>.5)dirt*=1.+.118*sin(8.7*d+4.*n+3.*n2+2.*x)*(.62+n2);
        if(mat==9.)dirt+=.073+stone*.48;
        if(mat==0.||mat==1.||mat==3.||mat==7.||mat==9.){
          float dryland=inside(7948.,9860.,d)+inside(10332.,11446.,d);
          float skid=x+.115*sin(.276*d)+.087*sin(.527*d)+n2*.19;
          float lane=skid-(mat==7.?.72:.154);
          float close=1.-smoothstep(5.,18.,dist);
          float printA=texture2D(tread,vec2(.5+.47*clamp(lane,-1.,1.),d*.46)).r-.502;
          float printB=texture2D(tread,vec2(.5+.47*clamp(skid+.34+.11*sin(.54*d),-1.,1.),d*.393)).r-.502;
          dirt*=1.+close*(.68*printA+.36*printB)*clamp(.83+.46*n2+.52*n,.26,1.);
          dirt*=1.-.24*smoothstep(-.29,.07,edge)+.081*smoothstep(-.7,-.49,edge);
          dirt*=mix(vec3(1.),vec3(1.04,.974,.873),dryland);
          float scatter=smoothstep(-.8,.04,edge);
          dirt+=smoothstep(.05,.29,stone+detail*.46+n*.05)*(.11-.35*scatter);
        }
        if(mat==7.)dirt=mix(dirt*.72,dirt*1.16,(1.-smoothstep(.085,.32,wheel+n*.19)));
        vec3 lawn=mix(vec3(.44,.567,.213),vec3(.192,.365,.123),.46+n2*.48+n3*.5)+n*.11+noise.g*.07;
        float green=clamp(.21+.25*n2+n3*.76+n*.24+noise.b*.28+cover*.45,0.,1.);
        vec3 field=mix(vec3(.965,.72,.314),vec3(.319,.385,.122),green);
        field+=n*.107+stone*.76+noise.r*.137;
        field=mix(field,lawn,grassland);
        field=mix(field,vec3(.528,.351,.205)+stone*.73+n2*.14+noise.r*.11,cover*.72*(1.-.76*grassland));
        if(inside(12992.,13015.,d)>.5&&x< -3.4)field=mix(vec3(.334,.345,.354)+noise.r*.084,vec3(.94,.91,.84),stripe(mod(d,3.)-1.5,.047)*inside(-11.,-5.,x));
        if(inside(4200.,4561.,d)>.5&&x< -10.)field=mix(field,vec3(.36,.37,.372)+noise.r*.05,inside(-20.,-12.,x));
        if(inside(4561.,4596.,d)>.5&&x<0.)field=mix(field,dirt*.94,stripe(x+1.14*(d-4561.),.78));
        if(inside(6374.,6544.,d)>.5&&x>0.)field=mix(field,dirt*.94,stripe(x-3.93-.92*sin(d*.15),.54));
        if(wash!=0.&&x*wash<0.){
          bool south=wash<0.;
          float bankX=south?-x:x;wash=abs(wash);
          field=mix(field,vec3(.525,.423,.304)+stone*1.65+noise.g*.25+n*.13,stripe(bankX+wash,2.09+n2));
          float along=bankX+wash+5.7+1.1*sin(.055*d);
          if(south){
            float channel=bankX+wash;
            field=mix(field,vec3(.46,.385,.29)+stone*1.1+n*.11+detail*.33,
              1.-smoothstep(.6,2.2,abs(channel+.21*sin(.53*d)+n2)));
            vec3 footway=vec3(.864,.711,.526)+.47*stone+n*.138+noise.r*.096;
            footway-=.06*stripe(abs(along)-.71+.24*n,.13);
            field=mix(field,footway,1.-smoothstep(1.32,1.63,abs(along)+n*.31+noise.b*.19));
          }else field=mix(field,dirt*.91,stripe(along,.48+n*.28));
        }
        if(inside(1625.,2515.,d)>.5){
          float wear=x-.105*sin(.25*d)-.031*sin(.99*d)-.054*n;
          float track=1.-smoothstep(.034,.44,abs(wear));
          dirt=mix(dirt,vec3(.737,.574,.403)+.57*stone+.082*noise.g+.16*detail+n*.16,track*.76);
          dirt*=1.-.086*stripe(abs(wear+.02*sin(12.*d))-.028,.016);
          float dryDip=1.-smoothstep(9.,23.,abs(d-1924.));
          dirt=mix(dirt,vec3(.61,.497,.359)+1.47*stone+n*.22+detail*.47,dryDip*(.82-.35*track));
        }
        if(inside(11981.,12162.,d)>.5&&x< -5.) {
          float sand=inside(-18.2,-6.18,x)*inside(11982.,12159.,d);
          float ring=length(vec2((x+12.25)/4.3,(mod(d-11982.,59.)-29.5)/24.));
          vec3 loam=vec3(.809,.622,.431)+stone*.66+n*.13+noise.r*.072;
          loam-=.093*stripe(ring-1.+.05*n,.083)+.062*stripe(ring-.88+.05*n,.036);
          field=mix(field,loam,sand);
        }
        if(inside(1199.,1213.,d)>.5&&x>1.&&x<6.8){
          field=mix(field,dirt*.92,1.-smoothstep(5.1,6.8,x));
        }
        if(basin>0.)field=mix(field,dirt*.9,basin*stripe(x-3.1*sin(d*.066),.53+n*.16));
        if(water>0.&&x<0.&&d>12411.&&d<12994.){
          float wav=texture2D(grain,vec2(p.x*.006+travel*.00037,p.y*.036+travel*.00049)).r;
          float ripple=texture2D(grain,vec2(.21*p.x+travel*.0027,.026*p.y)).r;
          vec3 lake=mix(vec3(.127,.329,.297),vec3(.412,.686,.766),smoothstep(water,28.,-x));
          float dx=-x-water;
          vec4 reflected=texture2D(shore,vec2(.011*d+.008*wav+.002*detail,clamp(.009*dx+.08*wav+.037*detail,.002,.92)));
          lake=mix(lake,vec3(.05,.21,.19)+reflected.rgb*.29,reflected.a*.72);
          lake+=.21*(wav-.44)+.157*(ripple-.45);
          float glint=smoothstep(.72,.9,ripple*.64+wav*.36);
          lake+=vec3(.76,.73,.59)*glint;
          lake=mix(lake,vec3(.548,.699,.693),.37*smoothstep(2.,21.,dx));
          lake+=.089*(1.-smoothstep(0.,.24,abs(dx-.25+.14*n2)));
          lake=mix(lake,vec3(.074,.203,.169),.28*(1.-smoothstep(0.,3.,dx)));
          lake*=1.-.37*smoothstep(34.,55.,-x+5.*n2+7.*n3);
          field=mix(field,lake,smoothstep(water-.18,water+.08,-x+n2*.4)*smoothstep(12411.,12424.,d)*(1.-smoothstep(12980.,12994.,d))*(1.-smoothstep(54.,61.,-x+3.*n3)));
        }
        vec3 ground=mix(dirt,field,grass);
        if(mat==0.||mat==1.||mat==9.||mat==3.){
          float density=cover*(.23+smoothstep(.31,1.34,ax/w)*1.35)+.08;
          ground=mix(ground,leaves.rgb,leaves.a*clamp(density*1.47,0.,1.));
        }
        vec3 asphalt=vec3(.316,.327,.333)+noise.r*.058+stone*.42+n2*.074+n*.022;
        vec3 cement=vec3(.777,.73,.63)+stone*.18+n2*.039+noise.b*.043;
        float seam=.22*stripe(mod(d+1.5,3.)-1.5,.014);
        vec3 white=vec3(.96,.94,.823),gold=vec3(.98,.7,.146);
        if(inside(4668.,4941.,d)>.5&&x< -4.){
          if(x< -50.&&d<4793.){
            float edge=stripe(abs(x+64.)-10.,.053)+stripe(mod(d,31.)-1.,.062);
            ground=mix(asphalt,white,min(1.,edge));
          }else if(d>4711.){
          float line1=inside(-48.,-8.,x)*stripe(mod(d-4748.,92.)-46.,.064);
          float line2=inside(4748.,4932.,d)*max(stripe(x+8.,.079),stripe(x+48.,.079));
          float circle=stripe(length(vec2(x+28.,mod(d-4748.,92.)-46.))-8.,.079);
          ground=mix(lawn,vec3(.932,.921,.842),.87*max(max(line1,line2),circle));}
        }
        if(inside(1484.,1609.,d)>.5)ground=mix(ground,dirt*.93,stripe(x-1.55-3.8*sin(.0251*(d-1484.)),.48+.21*n));
        if(inside(12701.,12972.,d)>.5&&x< -1.64&&x> -4.24)ground=mix(ground,dirt*.92,.87);
        if(mat==3.)ground=mix(ground,vec3(.505,.453,.405)+stone*1.72+noise.r*.286+n*.15,inside(-6.78,-2.76,x));
        if(inside(9978.,10329.,d)>.5&&x< -10.)ground*=.77;
        if(inside(3015.,3270.,d)>.5&&x>11.&&x<16.)ground=asphalt*1.23;
        if(inside(17415.,17643.,d)>.5&&x< -4.3){
          ground=mix(asphalt*1.22,white,stripe(mod(d,2.92)-1.46,.041)*inside(-15.,-9.,x));
        }
        if(inside(7947.,8010.,d)>.5&&x< -7.2)ground=cement*.91;
        if(mat==4.){
          ground=mix(ground,asphalt*1.24,inside(.54,2.44,x));
          ground=mix(ground,cement*(.71+.22*abs(x+1.63)-seam),inside(-2.45,-.82,x));
        }
        if(mat==2.){
          ground=mix(ground,lawn,inside(-12.2,7.,x));
          ground=mix(ground,cement*(1.-seam),max(inside(-10.5,-9.,x),inside(2.9,4.4,x)));
          if(inside(2848.,3495.,d)+inside(9861.,10328.,d)>.5){
            float apron=stripe(mod(d+(x<0.?5.:0.),18.)-10.2,2.35);
            ground=mix(ground,cement*(.95-seam),apron*inside(-18.,14.,x));
            ground=mix(ground,lawn,.6*smoothstep(4.,10.,ax));
          }
          ground=mix(ground,asphalt,inside(-8.64,2.46,x));
          ground*=1.-.055*stripe(abs(x+3.09)-1.78,.49);
          ground+=.081*(1.-smoothstep(.01,.147,abs(n*1.61+n2*.29+2.3*n3+.15)))*stripe(abs(x+2.97)-2.3,2.9);
          if(inside(3495.,3718.,d)+inside(14638.,14771.,d)>.5)ground=mix(ground,gold,stripe(abs(x+3.2)-.106,.05));
        }
        if(mat==5.){
          float u=artery>1.5?-x:x;
          ground=mix(ground,asphalt,inside(-22.,-2.,u));
          ground=mix(ground,cement*(1.-seam),inside(-1.11,1.11,u));
          ground=mix(ground,cement,inside(-2.2,-1.94,u));
          ground=mix(ground,dirt*.86,inside(1.11,2.04,u));
          ground=mix(ground,white,stripe(u+2.6,.072));
          ground=mix(ground,white,step(6.,mod(d,10.))*max(stripe(u+6.2,.056),stripe(u+15.7,.056)));
          ground=mix(ground,gold,stripe(abs(u+11.55)-.13,.067));
        }
        // A diagonal across the last row of spaces reaches the verge.
        // The worn strip through the lawn feeds the same greenbelt on replay.
        if(lot>1.5){
          ground=mix(ground,asphalt*1.12,step(ax,32.));
          float line=inside(3.5,9.,ax)*stripe(mod(d,3.)-1.5,.042);
          if(d>18166.)line=inside(5.,14.,ax)*stripe(mod(d*.71+x*.69,3.)-1.5,.05);
          ground=mix(ground,white,line*(1.-smoothstep(18203.,18209.,d)));
        }
        if(d>18207.){
          float spread=mix(1.04,2.08,smoothstep(18221.,lap,d));
          vec3 link=mix(dirt,lawn,smoothstep(-.26,.28,ax-spread+n2*.29+n*.32));
          ground=mix(ground,link,smoothstep(18208.,18211.,d));
        }
        if(lot>.5&&lot<1.5&&d<330.){
          if(x>2.14&&x<19.9)ground=lawn;
          if(x>=19.9&&x<93.)ground=mix(asphalt*1.1,white,inside(21.,26.6,x)*stripe(mod(d,3.)-1.5,.042));
        }
        if(inside(15541.,15590.,d)>.5){
          float fork=4.96*smoothstep(15545.,15580.,d);
          ground=mix(ground,dirt*.84,stripe(x-fork,1.48));
        }
        if(inside(14640.,14770.,d)>.5){
          float lane=x+7.77-5.7*smoothstep(14748.,14769.,d);
          float road=mix(1.,0.,smoothstep(4.36,4.52,abs(lane)));
          vec3 drive=asphalt*1.24;
          if(x< -2.6)ground=lawn;
          ground=mix(ground,drive,road);
          if(x>1.1&&x<2.9)ground=mix(ground,dirt,.42);
        }
        if(mat==7.&&x< -2.53){
          ground=lawn*vec3(.96,1.12,.84)+.075*step(4.,mod(x+.54*d,8.));
          float greenway=length(vec2((x+14.)*.149,(mod(d,159.)<79.?mod(d,159.):mod(d,159.)-159.)*.104));
          ground=mix(ground,vec3(.49,.668,.25)+n*.072+noise.r*.023,1.-smoothstep(.9,1.,greenway));
          ground=mix(ground,cement*.89,stripe(x+7.6+1.3*sin(.048*d),.9));
          if(length(vec2((x+12.)*.64,(d-15198.)*.97))<6.4+n2)ground=vec3(.941,.847,.647)+noise.b*.057;
        }
        if(mat==8.&&ax<1.84)ground=dirt*.89;
        if(mat==10.&&ax<2.19){
          float pavement=1.-smoothstep(1.88,2.08,ax+n*.18+noise.r*.089);
          vec3 seal=asphalt*(1.22+.081*n2+.068*sin(.68*d));
          float yaw=x-.36*sin(d*.071);
          seal*=1.-.073*stripe(abs(yaw)-1.17,.197);
          float crack=abs(mod(d+x*.13+n*.22+n2*.7,11.7)-5.85);
          seal*=1.-.23*stripe(crack,.022+.018*noise.g);
          ground=mix(ground,seal,pavement);
        }
        if(mat==10.&&ax>=1.88&&d<16730.){
          float apron=max(1.-smoothstep(5.,12.,ax),x>0.?.9:.09);
          ground=mix(ground,vec3(.538,.513,.482)+n2*.19+n*.21+noise.r*.16+stone*1.88,apron*smoothstep(1.88,2.08,ax+n*.18+noise.r*.089));
        }
        if(mat==11.){
          float mouth=1.-smoothstep(.0,7.,min(d-15590.,15622.-d));
          ground=mix(asphalt,cement,.66*step(x,-1.25))*(.23+.14*noise.b+.19*n2+.89*mouth);
          ground+=vec3(.086,.105,.098)*stripe(x-.81+.16*n,.29+noise.g*.22)*(.54+mouth);
        }
        if(inside(15623.,15732.,d)>.5&&x>1.8){
          float creek=x-4.35-.57*sin(d*.15)-.23*sin(d*.45)+.18*n;
          vec3 flow=vec3(.168,.258,.197)+.116*noise.g+.09*sin(41.*creek+8.*n-.81*travel);
          ground=mix(ground,flow,1.-smoothstep(.49,.67,abs(creek)+.15*n2));
        }
        if(crossD<0.){
          float main=inside(3485.,3507.,d)+inside(3609.,3627.,d)+inside(9906.,9926.,d)+inside(17634.,17652.,d)+inside(2554.,2582.,d)+inside(5030.,5060.,d)+inside(11434.,11460.,d)+inside(7357.,7389.,d)+inside(17053.,17083.,d)+inside(6105.,6117.,d)+inside(1609.,1617.,d);
          vec3 crossing=asphalt;
          crossing=mix(crossing,gold,stripe(crossD+3.96,.05)*step(3.,ax)*(1.-main));
          if(main>.5){
            float worn=.75+.084*noise.r+.11*n;
            float lane=max(stripe(ax-1.66,.084),step(.66,mod(d,1.24))*step(ax,1.56));
            float hold=stripe(ax-3.54,.149)*step(-5.,crossD);
            float reflectors=stripe(crossD+7.1,.077)*step(3.7,ax)*step(4.,mod(x,7.));
            crossing=mix(crossing,white,worn*max(lane,max(hold,reflectors)));
          }
          ground=mix(ground,crossing,1.-smoothstep(22.,32.,ax));
        }
        if(crossD>=.0&&crossD<2.16&&ax<1.41){
          float lip=inside(2552.,2584.,d)+inside(3483.,3509.,d)+inside(5030.,5060.,d)+inside(7358.,7388.,d)+inside(9903.,9929.,d)+inside(11431.,11463.,d)+inside(17052.,17084.,d);
          if(lip>.5){
            ground=mix(ground,cement*.92,(1.-smoothstep(1.7,2.16,crossD)));
            vec2 dotGrid=fract(vec2(x,crossD)/.065)-.5;
            float studs=(1.-smoothstep(.112,.216,length(dotGrid)))*(1.-smoothstep(3.,7.,dist));
            vec3 rampPaint=vec3(.892,.631,.142)+.069*noise.g+.091*n+studs*.138;
            ground=mix(ground,rampPaint,inside(.085,.79,crossD)*step(ax,1.17));
          }
        }
        if((mat==2.||mat==5.)&&crossD>1.8){
          float u=mat==2.?2.45-x:((artery>1.5?-x:x)+2.)*-1.;
          float rain=abs(mod(d+4.,38.)-19.);
          float block=inside(.0,.44,u)*step(rain,.57);
          vec3 grate=mix(vec3(.143,.135,.107),vec3(.298,.284,.251),stripe(mod(d,.085)-.042,.019));
          ground=mix(ground,grate,block);
          ground*=1.-.2*stripe(u-.44+.017*n,.016)-.12*stripe(u-.017,.08);
          if(mat==2.&&x> -8.6&&x<2.39){
            float crack=mod(d+.37*x+2.5*n2+.23*n,23.)-9.;
            ground*=1.-.23*stripe(crack,.026+.015*noise.r);
            float cap=length(vec2(x+.64,mod(d,67.)-24.));
            ground=mix(ground,vec3(.218,.213,.189)+noise.g*.028,.9*step(cap,.327));
            ground+=.09*stripe(cap-.281,.016);
          }
        }
        ${window.LoopAtmosphere.terrain}
      }
    `
  });
  function terrain(d0,L){
    const ps=[],ts=[],zs=[],ss=[],idx=[];
    let steps=[-110,-90,-70,-61,-55,-46,-36,-28,-20,-16,-13,-10,-8,-6.8,-6,-5,-4,-3,-2.5,-2,-1.67,-1.4,-1,-.72,0,.72,1,1.4,1.7,2,2.5,3,4,5,6,8,10,13,16,20,28,36,46,61,78,90,110],n=steps.length;
    for(let k=0;k<=Math.ceil(L);k++){
      let d=d0+min(k,L);
      let q=info(d),{w,b,shade,mat,dry,water,cross,grass,arterial}=q;
      const row=[water,b==='south'?-dry:dry,b==='golf'?1:0,cross],params=[grass,arterial,b==='court'?1:mat===6?2:0,b==='flats'||b==='copse'?1:0];
      for(let x of steps){
        let i=ps.length/3;ps.push(centre(d)+x,land(d,x),-d);
        ts.push(x,w,shade,mat);zs.push(...row);ss.push(...params);
        if(d<d0+L&&x<110)idx.push(i,i+n,i+1,i+n,i+n+1,i+1);
      }
    }
    return mesh(floorMat,ps,idx,{trail:[ts,4],zone:[zs,4],surface:[ss,4]})
  }
  function mesh(material,pos,indices,attrs){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setIndex(indices);
    for(let [k,[arr,size]] of Object.entries(attrs))geo.setAttribute(k,new T.Float32BufferAttribute(arr,size));
    return new T.Mesh(geo,material);
  }
  let batch;
  const palette={};
  function rgb(col){
    if(!palette[col]){let t=new T.Color(col);palette[col]=[t.r,t.g,t.b]}
    return palette[col]
  }
  function quad(type,color,a,b,c,d,u=1,v=1){
    let q=batch[type]??={p:[],color:[],index:[],uv:[]},i=q.p.length/3;
    q.p.push(...a,...b,...c,...d);
    q.index.push(i,i+1,i+2,i+2,i+3,i);
    let cc=typeof color==='number'?rgb(color):color;
    for(let k=0;k<4;k++)q.color.push(...cc);
    if(type!=='box')q.uv.push(0,0,u,0,u,v,0,v);
  }
  function point(x,d,y=0){return [centre(d)+x,land(d,x)+y,-d]}
  function sprite(name,x,d,w,h,shade=1,slant=0,lift=-.05){
    if(name.startsWith('shrub')&&d>24&&abs(d-15590)>34){
      const shift=sin(4.283*d+6.044*x),high=sin(.43*d+2.274*x);
      if(shift>-.36){
        name=high>.39?'shrub4':high<-.47&&d>5500?'shrub5':'shrub6';
        h*=name==='shrub6'?.96:.82;
        if(shift>.65)w=-w;
      }else name='shrub0';
    }
    const [X,Y,Z]=point(x,d,lift),a=w*.5;
    if(lift<0&&name.startsWith('shrub')){h*=1.11;}
    if(lift<0&&h<3.8&&(name.startsWith('shrub')||oneOf(name,'shadeGrass dryOats mustard strawTuft cattails trailWeeds buckwheat goldBloom coralBloom pricklyPear'))){
      const bury=min(.27,max(.0,Y-min(land(d-slant,x-a*.64),land(d+slant,x+a*.64))));
      return quad(name,[shade,shade,shade],[X-a,Y-bury,Z+slant],[X+a,Y-bury,Z-slant],[X+a,Y+h,Z-slant],[X-a,Y+h,Z+slant])
    }
    quad(name,[shade,shade,shade],[X-a,Y,Z+slant],[X+a,Y,Z-slant],[X+a,Y+h,Z-slant],[X-a,Y+h,Z+slant]);
  }
  // Extruded beams between two points. Different face colors keep sunlight consistent.
  function beam(a,b,w,h,col){
    let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],len=Math.hypot(x,z);
    let ux=len?-z/len:1,uz=len?x/len:0;
    let dx=0,dy=len?1:0,dz=len?0:1;
    w*=.5;h*=.5;
    let ring=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,t])=>[p[0]+s*ux*w+t*dx*h,p[1]+t*dy*h,p[2]+s*uz*w+t*dz*h]);
    let A=ring(a),B=ring(b),color=rgb(col),f=t=>color.map(k=>k*t);
    for(let i=0;i<4;i++){let j=(i+1)%4;quad('box',f([.38,.62,1.17,.82][i]),A[i],A[j],B[j],B[i])}
    quad('box',f(.76),...A);quad('box',f(1.04),...B);
  }
  function post(x,d,h,w,col,y=0){beam(point(x,d,y-.12),point(x,d,y+h),w,w,col)}
  function vertical(tag,x,d,bottom,w,h,skew=0){
    let [X,Y,Z]=point(x,d,bottom),u=w/2;
    quad(tag,0xffffff,[X-u,Y,Z+skew],[X+u,Y,Z-skew],[X+u,Y+h,Z-skew],[X-u,Y+h,Z+skew])
  }
  function wall(tag,x,a,b,h,u=1,y=0,v=1){
    quad(tag,0xffffff,point(x,a,y-.08),point(x,b,y-.08),point(x,b,y+h),point(x,a,y+h),u,v)
  }
  function box(x,d,w,h,z,color,y=0){
    let [X,Y,Z]=point(x,d,y+h*.5);
    beam([X-w*.5,Y,Z],[X+w*.5,Y,Z],z,h,color)
  }
  function bar(x,d,x2,d2,y,y2,w,h,color){beam(point(x,d,y),point(x2,d2,y2),w,h,color)}
  function long(x,d,y,w,h,color,l=3){bar(x,d,x,d+l,y,y,w,h,color)}
  function board(x,d,label,type='trail',h=1.33,w=2.22){
    let H=w*.191;
    if(type==='road')post(x,d,h+.1,.063,0x7a867c);
    else for(let side of [-1,1])post(x+.32*w*side,d,h+H,.134,0x795237);
    vertical(art.board(label,type),x,d-.14,h,w,H)
  }
  function fence(x,d,style='wood',l=3){
    let isNet=style==='net',metal=style==='mesh'||isNet,H=isNet?6.25:metal?2.04:style==='horse'?1.36:1.02;
    let col=({white:0xf4eadd,horse:0xfff2da,mesh:0x66736d,wood:0x815a3b,black:0x32382f,net:0x795334,green:0x305947})[style];
    let w=isNet?.21:metal?.053:.143;
    if(!isNet||d%9===0)post(x,d,H+.096,w,col);
    if(metal){
      wall(style,x,d,d+l,H,isNet?4:6,0,isNet?8:4);
      long(x,d,H,.048,.052,col,l);
      if(isNet)long(x,d,.43,.12,.18,0x776246,l)
    }else{
      for(let a of style==='horse'?[.31,.78,1.25]:[.39,.91])long(x,d,a,w*.71,w*.84,col,l);
      if(style==='black')for(let k=0;k<12;k++)post(x,d+k*.25,.92,.032,col)
    }
  }
  function curb(x,d,red=false){
    long(x,d,.072,.213,.163,red?0xb54c38:0xd0c3ae)
  }
  function gate(d,gap=1.07,col=0xe9e8dc){
    for(let s of [-1,1]){
      const x=s*gap;
      post(x,d,1.09,.116,col);post(x*2.6,d,1.09,.116,col);
      bar(x,d,x*2.6,d,1.04,1.04,.104,.104,col);bar(x,d,x*2.6,d,.22,1.04,.07,.08,col);
      post(x,d,.13,.132,0xffbf25,.76)
    }
  }
  function bench(d,x=-2.9){
    const s=x<0?-1:1;
    let [X,Y,Z]=point(x,d,.45),p=(u,h,v)=>[X+u*s,Y+h,Z+v];
    for(let v of [-.7,.7]){
      beam(p(0,-1,v),p(0,0,v),.088,.11,0x2f3a30);
      beam(p(-.23,-.04,v),p(.27,-.04,v),.085,.09,0x28473a);
      beam(p(-.21,-.05,v),p(-.32,.48,v),.059,.11,0x354438)
    }
    for(let i=0;i<4;i++){
      beam(p(i*.139-.18,.03,-.94),p(i*.139-.18,.03,.94),.123,.065,0x38553f);
      beam(p(-.246-i*.022,.19+i*.086,-.94),p(-.246-i*.022,.19+i*.086,.94),.072,.074,0x3c6951)
    }
  }
  function kiosk(d,x){
    for(let s of [-.88,.88])post(x+s,d,2.16,.15,0x6e442c);
    box(x,d,1.96,1.22,.13,0x583c26,.83);box(x,d-.085,1.73,1,.07,0xbea27b,.94);
    for(let i=0;i<4;i++)box(x-.63+i*.42,d-.13,.36,i===2?.63:.52,.04,[0xebe3c9,0x96b5a2,0xd4d0aa,0xfff6e3][i],1.18);
    for(let s of [-1,1])bar(x-1.21,d+s*.2,x+1.21,d+s*.2,2.18,2.18,.63,.12,0x594532)
  }
  function tree(x,d,h,k,shade=1,census=false){
    const ratio=({oak:1.12,oak2:1.09,gum:.66,eucalyptus:.6667,pine:.8,cypress:.25,pepper:1.143,palm:.5,fanPalm:.444,sycamore:1.25,citrus:1.125,arroyoWillow:1,jacaranda:1.142})[k];
    const u=abs(x);
    if(u<6.4&&k!=='citrus'&&k!=='cypress')h=max(h,7.92+1.34*max(0,level(d)-land(d,x)));
    let w=min(ratio*h,2.06*u+(h>=9.5?6.1:-1.6));
    // Low willow fronds reach almost to the ground. Keep the entire skirt
    // outside the rider's eye line, even when the creek bends inward.
    if(k==='arroyoWillow'){
      w=min(w,2*max(.36,u-.82));
      h=min(h,1.33*w)
    }
    let foot=land(d,x),base=min(foot,land(d,x-.067*w),land(d,x+.067*w));
    const sink=foot-base+h*.048;
    sprite(k,x,d,(sin(d*236.78)<0?-1:1)*w,h+sink*.51,shade*(.94+.089*cos(d*2.4)),sin(d*1.6)*.82,-sink)
  }
  function hedge(x,d,h=1.25){
    long(x,d,h*.32,.81,h*.79,0x41572d);
    for(let i=0;i<3;i++)sprite('shrub'+(i%2),x,d+i,2.12,h+.37,1,.43,-.15);
  }
  function cabinet(x,d){
    box(x,d,.95,1.35,.7,0x727f6a);
    box(x,d-.36,.79,1.05,.044,0x869685,.15);
    box(x,d-.395,.06,.21,.023,0x272f2a,.51);
    for(let i=0;i<5;i++)box(x,d-.40,.56,.017,.024,0x39453d,.21+i*.058)
  }
  function litterBin(x,d){
    post(x,d,1.01,.63,0x2e584a);box(x,d,.72,.14,.72,0x163832,.97);
    box(x,d-.32,.34,.11,.03,0x15241c,.8)
  }
  function drain(x,d){
    // Seat each cast segment directly on the same one-metre terrain grid.
    for(let t=d;t<d+3;t++){
      for(let k of [-1,1]){
        const edge=x+k*.54;
        const p=(xx,tt,dy)=>point(xx,tt,dy);
        quad('box',k===1?0xbcb29e:0x948c7e,p(x,t,.061),p(x,t+1,.061),p(edge,t+1,.161),p(edge,t,.161));
        quad('box',0x615b50,p(edge,t,-.28),p(edge,t+1,-.28),p(edge,t+1,.15),p(edge,t,.15));
        long(edge,t,.164,.129,.137,0xc6bba5,1);
        if(t===d)bar(x,t,edge,t,.063,.166,.016,.01,0x60584c)
      }
      long(x,t,.063,.064,.027,0x736d61,1)
    }
  }
  function hydrant(x,d){
    const P=(dx,dy,dz)=>point(x+dx,d+dz,dy),amber=0xeca92e;
    limb([[P(0,-.159,0),.183],[P(0,.099,0),.18],[P(0,.17,0),.121],[P(0,.631,0),.125],[P(0,.739,0),.094],[P(0,.78,0),.039]],amber,9,0xe9ac39);
    for(let s of [-1,1]){
      limb([[P(0,.47,0),.072],[P(s*.199,.47,0),.09]],0xde9321,7,0xf0bd49);
      beam(P(s*.202,.439,0),P(s*.202,.509,0),.061,.075,0x705334)
    }
    for(let y of [.123,.598])limb([[P(0,y,0),.151],[P(0,y+.046,0),.151]],0xf5bc41,9,0xde952e);
    limb([[P(0,.34,0),.092],[P(0,.34,-.19),.098]],0xcf8829,8,0xeba025);
    box(x,d-.213,.052,.055,.048,0x694534,.311)
  }
  function powerBox(d,x,side){
      cabinet(x,d);
      for(let i=0;i<3;i++){
        const xx=x+side*(1.13+i*.61),a=d+.125*sin(i);
        sprite(i%2?'blueAgave':'shrub4',xx,a,1.28,1.16,.97,.19)
      }
  }
  function signal(d,w){
    let lead=d-w-1.22,far=d+w+1.13;
    for(let z of [lead-.46,far+.46]){
      for(let side of [-1,1]){
        const x=side*2.26;
        bar(x,z,side*6.1,z,.028,.04,1.2,.077,0xb8b3a9);
        bar(side*1.29,z,x,z,.016,.054,1.3,.074,0xc6bca8);
      }
    }
    if(d===2568||d===5045||d===11447||d===17068){
      powerBox(lead-1.59,3.29,1);
      hydrant(-2.74,far+.21)
    }
    for(let s of [-1,1]){
      let x=s*2.38,z=s===1?lead:far;
      post(x,z,5.56,.158,0x687371);
      post(x,z,.27,.403,0x77746d);
      post(x,z,.52,.264,0x737772);
      for(let a of [-1,1])box(x+a*.164,z-.16,.031,.069,.046,0x454741,.251);
      box(x,z-.103,.599,.623,.281,0x2e3531,1.58);
      vertical('walkLight',x,z-.251,1.61,.54,.54);
      box(x,z-.214,.641,.059,.39,0x202a25,2.184);
      box(x,z-.184,.244,.274,.028,0xf2ebdc,.637);
      for(let j=0;j<3;j++)box(x,z-.203,.174,.014,.016,0x565d56,.688+j*.046);
      bar(x,z,x+s*6.1,z,5.43,5.29,.119,.135,0x88908a);
      box(x+s*4.98,z-.068,.669,1.43,.194,0x292f2c,4.087);
      vertical('signal',x+s*4.98,z-.188,4.23,.54,1.24);
      for(let j=0;j<3;j++)box(x+s*4.98,z-.272,.504,.04,.24,0x33362f,4.558+j*.382);
      bar(x,z,x+s*2.52,z,4.84,5.38,.068,.077,0x7d857c);
      vertical('signal',x,z-.13,2.3,.46,1.06);
      box(x,z-.113,.22,.34,.134,0xeeb329,1.02);
      box(x,z-.202,.095,.095,.076,0x47473c,1.18);
      if(d===2568){
        vertical(art.board('Hiltscher Trail','road'),x+3.04*s,z-.19,4.63,3.08,.64)
      }
    }
    for(let j=0;j<4;j++)for(let s of [-1,1])bar(s*(3+4*j),lead+1,s*(7+4*j),lead+1,.1,.1,.25,.21,0xb9513e)
  }
  function streetLight(x,d,dir){
    post(x,d,7.77,.124,0x737677);
    bar(x,d,x+dir*.99,d,7.33,8.09,.082,.09,0x848684);
    bar(x+dir*.99,d,x+dir*2.86,d,8.09,8.10,.089,.108,0x939490);
    box(x+dir*2.9,d,1.12,.18,.56,0xb4b5af,8.02)
  }
  function car(x,d,yaw,k,col){vehicle(x,d,yaw,k,col,{point,beam,quad,rgb})}
  const paints=[0x314354,0xeff2ef,0xb6b6ae,0x74777b,0x993c32,0xeae6d7,0x283036,0x586256];
  function parking(x,d,r,side=1){
    if(r()>.24)car(x,d,-side*PI/2,floor(r()*3),paints[floor(r()*paints.length)]);
    long(x-2.36*side,d-.87,.068,.18,.13,0xc5b79e,1.68)
  }
  function building(x,d,kind){
    const courthouse=kind==='court',fire=kind==='fire',store=kind==='store';
    const name=fire?'FIRE STATION 6':courthouse?'1275':store?'MARKET':kind==='school'?'SUNNY HILLS':'OFFICES';
    const h=courthouse?11.87:fire?5.1:store?5.8:6.66,W=courthouse?26:fire?13:17,Z=courthouse?32:13,s=Math.sign(x);
    const [X,Y,Z0]=point(x,d,0),P=(u,v,z)=>[X+u,Y+v,Z0+z];
    const face=(tag,a,b,y,t,z,u=1,v=1)=>quad(tag,0xffffff,P(a,y,z),P(b,y,z),P(b,t,z),P(a,t,z),u,v);
    const beamAt=(a,b,y,w,k,col,offset=0)=>beam(P(a,y,offset),P(b,y,offset),w,k,col);
    beamAt(-W/2,W/2,h*.5-1,Z,h+2,fire?0xd8c599:0xd4bf9d);
    beamAt(-W/2-.37,W/2+.37,h+.17,Z+.66,.43,fire?0x953721:0xe6d9bc);
    if(courthouse||fire){
      face(fire?'garage':'courtWindows',-W/2+.5,W/2-.5,.08,h-1.4,Z/2+.07,fire?3:2);
      for(let i=0;i<=(fire?3:12);i++){
        const a=-W/2+.47+i*(W-.94)/(fire?3:12);
        beam(P(a,-.6,Z/2+.33),P(a,h-1.26,Z/2+.33),.37,.85,0xead9b7)
      }
      if(courthouse){
        const k=-s*(W*.5+.07);
        quad('courtWindows',0xffffff,P(k,.93,-Z/2),P(k,.93,Z/2),P(k,h-1.35,Z/2),P(k,h-1.35,-Z/2),2,1);
        for(let i=0;i<=14;i++)beam(P(k,-1,-Z/2+i*Z/14),P(k,h-1.32,-Z/2+i*Z/14),.84,.48,0xe0d0af);
        beamAt(-9,9,3.75,7,.52,0xccba9c,Z/2+3.4);
        for(let a of [-7.8,7.8])beam(P(a,-2,Z/2+5.5),P(a,3.68,Z/2+5.5),.73,.81,0xb4ad96);
        beamAt(-W/2-.57,-W/2+7.37,h-2.21,1.81,4.97,0xcec3ad,Z/2+.61);
        face('address',-W/2+.35,-W/2+6.39,h-3.56,h-.98,Z/2+1.55);
        beamAt(-8,8,h-2.5,18,6,0xc0b599,-Z/2-9);
        for(let i of [-1,1]){
          let u=-s*(W/2+2.1)+i*1.4;
          beam(P(u,-.5,11),P(u,12,11),.079,.079,0xbfbeb7);
          quad('box',i<0?0xb64b39:0xfff5dc,P(u,11,11),P(u+1.83,10.75,11.52),P(u+1.98,11.73,11.7),P(u,12,11))
        }
      }
    }else {
      for(let j=0;j<2;j++){
        face('office',-W/2,W/2,j*2.81,(j+1)*2.81,Z/2+.067);
        const u=-s*(W*.5+.08);
        quad('office',0xffffff,P(u,j*2.81,-Z/2),P(u,j*2.81,Z/2),P(u,j*2.81+2.81,Z/2),P(u,j*2.81+2.81,-Z/2))
      }
    }
    const sw=courthouse?3.7:6.2;
    if(courthouse)return;
    face(art.board(name,'stone'),-sw/2,sw/2,h-1.16,h-.09,Z/2+.08);
  }
  function tank(){
    let [X,Y,Z]=point(31,8900,-1.5),n=40;
    function pt(i,y,r=15.9){return [X+r*cos(i*2*PI/n),Y+y,Z+r*sin(i*2*PI/n)]}
    for(let i=0;i<n;i++){
      let a=.7-.36*cos(i*2*PI/n);
      quad('box',[a*.57,a*.697,a*.48],pt(i,-6),pt(i+1,-6),pt(i+1,10.5),pt(i,10.5));
      quad('box',0xc7c8b4,pt(i,10.5),pt(i+1,10.5),[X,Y+11.52,Z],[X,Y+11.52,Z]);
      for(let y of [3.9,7.27,10.45])beam(pt(i,y,16),pt(i+1,y,16),.119,.114,0x879985);
      beam(pt(i,10.5),pt(i,11.51),.05,.052,0x60796a);
      beam(pt(i,11.51),pt(i+1,11.51),.065,.073,0x7b8a7e)
    }
    box(12.4,8885,4.2,3.5,5.4,0x9b6147,-.4);box(12.4,8885,4.8,.22,5.8,0xbca992,3.1);
    box(11.87,8882.25,1.32,2.59,.18,0x52645a);cabinet(9.5,8884)
  }
  function harborBridge(r){
    const d=14414,[X,Y,Z]=point(0,d,0);
    for(let i of [-14,-5,5,14]){
      for(let x of [-10.1,4.8,13.7]){
        box(x,d+i,1.34,7.08,1.54,0x98876f,-.56);
        box(x,d+i,1.41,1.45,1.61,0x726452,-.38);
        for(let k=1;k<=4;k++)box(x,d+i,1.39,.03,1.58,0x847663,.12+k*1.25);
        for(let j=0;j<5;j++)sprite('strawTuft',x-1+r()*2,d+i-1,.78,.41,.68,.2);box(x,d+i,2.52,.88,2.46,0xb19c82,5.48)
      }
      beam([-33,Y+6.56,Z+i],[32,Y+6.56,Z+i],1.55,.93,0x736859)
    }
    for(let k=-14;k<=14;k+=2)beam([-35,Y+7.12,Z+k],[36,Y+7.12,Z+k],1.39,.79,0x776954);
    beam([-33,Y+7.93,Z],[35,Y+7.93,Z],32.3,1.22,0xc3b8a1);
    for(let v of [-16,16]){
      beam([-30,Y+8.76,Z+v],[30,Y+8.76,Z+v],.58,.82,0xb4a793);
      for(let j=-18;j<19;j++)beam([j,Y+9,Z+v],[j,Y+10.16,Z+v],.06,.06,0x6b6a62);
      beam([-22,Y+10.13,Z+v],[22,Y+10.13,Z+v],.09,.088,0x464744)
    }
    for(let x of [-13,8])long(x,d-16,2.57,1.84,8,0x8b7d6c,32)
  }
  function tower(){
    // The historic Brea Dam outlet house sits on the reservoir side.
    const d=16640,[X,Y,Z]=point(0,d,.086),P=(u,y,z=0)=>[X+u,Y+y,Z+z];
    function span(x1,x2,y,z,w,h,c){beam(P(x1,y,z),P(x2,y,z),w,h,c)}
    span(10.64,16.16,.24,0,7.23,13.69,0x99938b);
    span(10.39,16.41,7.15,0,7.72,.33,0xe4dfcf);
    span(10.44,16.36,6.83,0,7.64,.129,0x675c4f);
    span(10.29,16.65,7.43,0,7.91,.137,0xd5d0c3);
    function face(tag,corner,along,x,x2,y,y2,u,v,col=0xffffff){
      const p=(a,b)=>along?P(corner,b,a):P(a,b,corner);
      quad(tag,col,p(x,y),p(x2,y),p(x2,y2),p(x,y2),u,v)
    }
    face('pour',3.64,false,10.65,16.15,-5.9,6.87,1.06,2.5,0xf1eee9);
    face('pour',10.624,true,-3.61,3.61,-5.9,6.87,1.3,2.5,0xd3d5d6);
    for(let s of [-1,1]){
      const z=3.51*s;
      span(10.49,10.76,.26,z,.27,13.37,0xb3ab9d);
      span(10.526,10.568,1.64,.474*s,.925,2.73,0x143e5d);
      span(10.42,10.615,1.64,1.01*s,.134,2.74,0x514f4b);
      for(let h of [.53,1.63,2.72])span(10.47,10.53,h,.9*s,.106,.085,0xb2b5a6);
      for(let k=0;k<6;k++)span(10.41,10.48,.63+k*.092,.437*s,.53,.053,0x162e3c);
      for(let k=0;k<3;k++)span(12.23,14.63,1.12+k*.127,3.672,.129,.085,0x5e615d)
    }
    span(10.32,10.646,3.14,0,2.38,.213,0xb9b4a8);
    span(10.42,10.51,1.56,0,.067,2.61,0x1e2428);
    span(10.383,10.49,1.52,.16,.08,.21,0xc6c7b8);
    face('damLetters',10.444,true,-2.52,2.52,4.14,5.04,1,1);
    span(2.31,10.796,.091,0,2.41,.411,0xc3bcab);
    for(let s of [-1,1]){
      const z=1.13*s;
      span(2.29,10.71,.366,z,.19,.19,0xa19988);
      for(let k=0;k<6;k++){
        const x=2.57+k*1.57;
        beam(P(x,.258,z),P(x,1.372,z),.061,.062,0x787976)
      }
      for(let y of [.77,1.347])span(2.54,10.67,y,z,.073,.073,0x787a74);
      beam(P(3.17,.28,z),P(3.17,2.26,z),.079,.08,0x61665c);
      beam(P(3.17,.38,z),P(3.17,2.243,0),.045,.05,0x81847e)
    }
    for(let h of [.36,2.216])beam(P(3.17,h,-1.12),P(3.17,h,1.12),.066,.074,0x5a5d5b);
    face('mesh',3.174,true,-1.115,1.115,.33,2.225,4,4);
    span(3.113,3.145,1.41,0,.461,.36,0xb34932);
    span(3.095,3.13,1.41,0,.326,.065,0xe5d8b6);
    for(let i=0;i<3;i++)span(19+i*5.6,22+i*5.6,-5.34,0,4.83,10.74,0x99938c);
  }
  function smallBridge(d,b){
    if(b==='steel'){
      fence(-1.89,d,'mesh');wall('rust',1.91,d,d+3,1.26);
      long(1.92,d,1.32,.32,.122,0x643925);
      long(1.84,d,1.408,.29,.052,0xad7652);
      long(1.81,d,.146,.28,.227,0x552e20);
      for(let j of [0,1.5]){
        const t=d+j;
        post(1.76,t,1.32,.143,0x4b2d20);
        bar(1.53,t,1.81,t+.65,.114,1.293,.142,.144,0x743926);
        bar(1.81,t+.65,1.53,t+1.5,1.293,.114,.11,.124,0x5b3425);
        box(1.7,t+.65,.15,.235,.31,0x643723,1.052);
        for(let dz of [.57,.727])box(1.617,t+dz,.047,.063,.063,0xb68057,1.142)
      }
      long(-1.83,d,.18,.26,.34,0x744332);
      for(let t of [d,d+1.5]){
        box(-1.83,t,.27,.24,.28,0x625446,.21);
        box(-1.83,t,.136,.081,.17,0x947859,.433)
      }
    }else for(let s of [-1,1]){
      let x=s*(b==='bud'?1.33:2.1);
      post(x,d,1.11,.112,0x4c4840);long(x,d,.56,.105,.095,0x6b5f53);
      long(x,d,1.14,.13,.135,0x554f43);
      bar(x,d,x,d+3,.09,1.07,.092,.11,0x564d46)
    }
  }
  // Tapered sections share each ring at a fork or bend. The first ring's
  // orientation is transported down the limb to avoid twisted bark.
  function limb(nodes,col,n=7,end=0){
    const unit=p=>{const m=Math.hypot(...p)||1;return p.map(v=>v/m)};
    const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    const shade=rgb(col);
    let prev,axis;
    for(let k=0;k<nodes.length;k++){
      const [p,r]=nodes[k],a=nodes[max(0,k-1)][0],b=nodes[min(nodes.length-1,k+1)][0];
      const t=unit(b.map((v,j)=>v-a[j]));
      if(!axis)axis=abs(t[2])<.87?[0,0,1]:[1,0,0];
      const normal=unit(cross(t,axis));
      axis=cross(normal,t);
      const ring=[];
      for(let i=0;i<n;i++){
        const phi=i*PI*2/n;
        ring.push(p.map((v,j)=>v+r*(cos(phi)*axis[j]+sin(phi)*normal[j])))
      }
      for(let i=0;i<n;i++){
        const j=(i+1)%n,f=(i+.5)*PI*2/n;
        if(prev){
          const light=.78+.29*(normal[1]*sin(f)+axis[1]*cos(f))-.19*(normal[0]*sin(f)+axis[0]*cos(f))+.087*sin(i*9);
          quad('box',shade.map(v=>v*light),prev[i],prev[j],ring[j],ring[i])
        }
        if(end&&(k===0||k===nodes.length-1))quad('box',end,ring[i],ring[j],p,p)
      }
      prev=ring
    }
  }
  function logSeat(x,d){
    const [X,Y,Z]=point(x,d),p=(u,v,w)=>[X+u,Y+v,Z-w];
    for(let t of [-.68,.68])limb([[p(0,-.33,t),.164],[p(0,.31,t),.153]],0x674b37,8);
    limb([[p(0,.303,-1.07),.19],[p(.013,.308,.22),.197],[p(0,.325,1.12),.18]],0x725338,11,0xbc9063);
    beam(p(0,.454,-1.08),p(0,.477,1.12),.35,.079,0xb88856);
    for(let u of [-.142,-.062,.038,.115])beam(p(u,.495,-1.06),p(u,.518,1.11),.007,.005,0x714321);
    for(let i=0;i<10;i++){
      const a=i*PI*.2,b=a+PI*.2;
      beam(p(.103*cos(a),.303+.086*sin(a),-1.077),p(.103*cos(b),.303+.086*sin(b),-1.077),.013,.011,0x795039)
    }
  }
  function rootedTree(d,s,r){
    const x=(d<1609?3.37:d<2525?2.9:2.54)*s;
    tree(x,d,13.2,'sycamore');
    const p=(u,h,z)=>[centre(d)+s*u,level(d)+h,-d-z],u=abs(x),base=point(x,d);
    const trunk=0x82654b;
    limb([[point(x,d,-.54),.46],[base,.39],[p(u-.13,.96,.08),.282],[p(u+.061,2.14,.06),.249],[p(u+.36,3.55,-.09),.16],[p(u-.28,5.69,-.3),.056]],trunk,10);
    const h=3.04+r()*.76;
    limb([[p(u,1.74,.08),.205],[p(u-.53,h-.45,.21),.201],[p(u-1.37,h,.37),.145],[p(.25,h+.34,.83),.114],[p(-.84,h+.62,.92),.071],[p(-2.7,h+1.38,1.07),.023]],0x674f38);
    limb([[p(u-1.37,h,.37),.124],[p(u-1.91,h+.79,-.39),.087],[p(.18,h+1.84,-1.36),.032]],0x6f5439,6);
    limb([[p(.28,h+.33,.83),.09],[p(-.34,h+1,1.67),.063],[p(-.83,h+1.68,2.55),.017]],0x695038,6);
    for(let i=0;i<4;i++){
      const z=(i-1.5)*1.44+.28*r(),to=i===1&&d>6000?.08:.76+.86*r();
      const a=(t,y,rad)=>[point(s*(lerp(u,to,t)+.118*sin(t*10+i)),d+t*z,y),rad];
      limb([[point(x,d,.37),.182],a(.23,.079,.123),a(.54,.027,.085),a(.7,.009,.069),a(.91,.011,.051),a(1,-.047,.02)],0x705038,6);
      limb([a(.54,.022,.057),[point(s*(to+.17),d+z*.69+.28,.007),.035],[point(s*to,d+z*.72+.49,-.024),.019]],0x62452e,5)
    }
    for(let j=0;j<15;j++){
      const xx=(u+.32-j*.42)*s,y=h-.42+r()*.86+.064*j,t=d+.61+(r()-.5)*3.3;
      sprite('bough',xx,t,2.34+r(),1.55+r()*.77,.59+.38*r(),.64*r(),y+level(d)-land(t,xx))
    }
  }
  function garden(){
    const r=randomStream(48953);
    board(-2.8,1212,'Hiltscher Park');
    logSeat(2.93,1201.5);
    // A low fountain and separate water dish beside the log seat.
    const x=2.57,d=1203.43;
    post(x,d,.83,.185,0x456350);
    box(x,d,.437,.134,.36,0x35604c,.77);
    box(x,d,.414,.037,.34,0xb0b5ad,.899);
    box(x-.158,d,.064,.116,.086,0xa3aba2,.93);
    box(x,d-.19,.079,.049,.036,0xbec7ba,.814);
    limb([[point(x-.12,d-.43,.006),.14],[point(x-.12,d-.43,.134),.196]],0x9da69d,12,0x557583);
    for(let k=0;k<3;k++){
      const x=3.72+k*.39,d=1205.1+2.41*k;
      box(x,d,1.45,.4,2.32,0x775036,-.067);
      box(x,d,1.36,.019,2.28,0x453626,.33);
      for(let side of [-1,1]){
        long(x+side*.72,d-1.19,.36,.12,.074,0xbd9366,2.38);
        bar(x-.77,d+side*1.15,x+.77,d+side*1.15,.36,.36,.1,.071,0xa8815e);
        for(let a of [-1,1])post(x+side*.69,d+a*1.11,.476,.106,0x93653f)
      }
      for(let j=0;j<15;j++){
        const t=d-1.07+2.14*r(),u=x-.66+1.25*r();
        sprite(j%4===0?'blueAgave':j%4===1?'shadeGrass':k===2?'goldBloom':'coralBloom',u,t,.64+.62*r(),.52+r()*.72,.97,r()-.5,.32)
      }
    }
    for(let i=0;i<6;i++){
      const x=2.58+i*.16,d=1204.55+i*1.23,h=.28+.26*r();
      limb([[point(x,d,.003),.164],[point(x,d,h),.256]],0xad5538,9,0x594332);
      limb([[point(x,d,h-.081),.275],[point(x,d,h),.275]],0xc76e43,9);
      sprite(i%2?'goldBloom':'blueAgave',x,d,.84,.78,1,.24,h-.04)
    }
    for(let i=0;i<12;i++){
      const a=i*PI/12,t=(i+1)*PI/12;
      bar(5.26+1.43*cos(a),1211.37,5.26+1.43*cos(t),1211.37,1.54+1.34*sin(a),1.54+1.34*sin(t),.088,.071,0x365342);
      sprite('coralBloom',5.26+1.43*cos(t),1211.31,.67,.55,.85,.12,1.33+1.34*sin(t))
    }
    for(let x of [3.83,6.69])post(x,1211.37,1.67,.12,0x4d5944);
    for(let i=0;i<4;i++)fence(6.67,1200+i*3,'wood')
  }
  // Waterbird shapes are assembled from softly tapered cross sections.
  // One rigid mesh per family drifts across the shallows. Their positions
  // follow distance, so pausing and reversing always leave the same wake.
  const flocks=[];
  function shoreLife(d){
    if(d<12318||d>13008){
      for(const {birds} of flocks)birds.visible=false;
      return
    }
    if(!flocks.length)for(const [station,count,goose] of [[12492,4,false],[12582,3,true],[12704,4,false],[12821,3,true],[12874,3,false],[12935,4,false]]){
      batch={};
      const q=randomStream(station*189);
      for(let j=0;j<count;j++){
        const t=station+1.02*j,x=-info(t).water-2.21-q()*2;
        const [X,Y,Z]=point(x,t,.013),a=goose?1.42:j===0?1.18:.89;
        const P=(dx,h,l=0)=>[X+a*dx,Y+a*h,Z+a*l];
        const shape=(c,...v)=>limb(v.map(([u,h,w,r])=>[P(u,h,w),r*a]),c,7,c);
        const male=!goose&&j%2===0;
        shape(0x795437,[-.32,.113,0,.033],[-.167,.087,0,.114],[.122,.12,0,.126],[.195,.143,0,.073]);
        shape(male?0xb3b1a1:0x99795c,[-.32,.15,0,.018],[-.137,.15,0,.09],[.057,.135,0,.101]);
        if(goose){
          shape(0x26271f,[.118,.15,0,.067],[.155,.272,0,.044],[.111,.434,0,.041],[.15,.469,0,.055],[.199,.467,0,.049],[.272,.445,0,.019]);
          shape(0xefe9d7,[.149,.45,-.046,.022],[.143,.45,.049,.024]);
        }else{
          shape(male?0xf3f1d9:0x6c4d30,[.155,.163,0,.061],[.151,.222,0,.054]);
          shape(male?0x134d42:0x795236,[.154,.22,0,.055],[.163,.274,0,.075],[.217,.268,0,.046]);
          shape(0xe5a22e,[.2,.247,0,.037],[.29,.24,0,.019])
        }
        for(let k of [-1,1]){
          const y=goose?.48:.288;
          shape(0x121712,[.18,y,k*.049,.011],[.18,y,k*.068,.009]);
          for(let n=0;n<2;n++){
            const u=n*.25;
            quad('box',n?0x82a8a0:0xb4cec4,P(.23-u,.012,.056*k),P(-.14-u,.015,.192*k),P(-.153-u,.014,.206*k),P(.251-u,.014,.071*k));
            quad('box',0x95b8b3,P(-.144-u,.014,.194*k),P(-.938-u,.012,.34*k),P(-.78-u,.011,.344*k),P(-.152-u,.012,.214*k))
          }
        }
      }
      const b=batch.box;batch=null;
      const birds=mesh(solid,b.p,b.index,{color:[b.color,3]});
      birds.frustumCulled=false;world.add(birds);
      flocks.push({birds,station})
    }
    for(const {birds,station} of flocks){
      const dist=d-station;
      birds.visible=dist> -98&&dist<12;
      if(birds.visible)birds.position.set(clamp((dist+12)*.065,-4,1.27),.014+.011*sin(d*.77),0)
    }
  }
  // Rest stops. Frame lengths and both contact points are in metres.
  function parkedBike(x,d,paint,yaw){
    const c=cos(yaw),s=sin(yaw),k=x<0?-1:1;
    const [X,,Z]=point(x,d);
    const a=land(d-.595*s,x-.595*c),b=land(d+.595*s,x+.595*c);
    const P=(u,h,w=0)=>[X+c*u-s*w+k*h*.091,lerp(a,b,.5+u/1.19)+h,Z-s*u-c*w];
    const tire=0x222320,frame=paint,black=0x2d3333,alloy=0xbdbbae;
    function tube(a,b,r,col){beam(P(...a),P(...b),r,r,col)}
    function wheel(u){
      const N=24,ring=(j,r,w=0)=>P(u+r*cos(j*2*PI/N),.364+r*sin(j*2*PI/N),w);
      for(let i=0;i<N;i++){
        const j=i+1;
        quad('box',i%3?0x272722:0x33302b,ring(i,.365,-.038),ring(j,.365,-.038),ring(j,.365,.038),ring(i,.365,.038));
        for(let side of [-1,1]){
          const w=.033*side;
          quad('box',tire,ring(i,.365,w),ring(j,.365,w),ring(j,.286,w),ring(i,.286,w));
          quad('box',0xbc8a57,ring(i,.334,1.06*w),ring(j,.334,1.06*w),ring(j,.318,1.06*w),ring(i,.318,1.06*w))
        }
        if(i%2===0)beam(ring(i,.291),ring(i+5,.033),.006,.005,0x6c6f69);
        quad('box',alloy,ring(i,.091,.049),ring(j,.091,.049),ring(j,.065,.049),ring(i,.065,.049));
      }
      tube([u,.364,-.081],[u,.364,.081],.052,0x292e2c)
    }
    wheel(-.595);wheel(.595);
    const crank=[-.157,.316],saddle=[-.288,.81],head=[.386,.84];
    for(let side of [-1,1]){
      const z=side*.065;
      tube([-.595,.364,z],crank,.026,frame);
      tube([-.595,.364,z],[-.27,.735,.58*z],.023,frame);
      tube([.595,.364,z],[.486,.622,z],.053,black);
      tube([.486,.622,z],[.421,.763,z],.032,alloy);
      tube([.421,.763,z],head,.03,black)
    }
    tube(saddle,crank,.05,frame);tube([-.258,.72],head,.044,frame);
    tube(crank,[.412,.77],.077,frame);tube([.412,.77],[.343,.937],.057,black);
    tube([.343,.937],[.428,.962],.032,black);
    tube([.429,.962,-.36],[.429,.962,.36],.026,black);
    for(let side of [-1,1]){
      tube([.429,.962,.247*side],[.425,.962,.384*side],.037,tire);
      tube([.415,.956,.211*side],[.504,.901,.265*side],.015,alloy)
    }
    tube([-.287,.803],[-.322,.957],.033,black);
    tube([-.432,.972],[-.215,.94],.069,tire);
    tube([-.357,.949],[-.245,.93],.044,black);
    tube([-.595,.356,.074],[-.136,.25,.085],.012,black);
    tube([-.595,.397,.074],[-.142,.394,.085],.012,black);
    for(let j=0;j<10;j++){
      const p=t=>[-.157+.078*cos(t*.6283),.316+.078*sin(t*.6283),.08];
      tube(p(j),p(j+1),.021,0x59554b)
    }
    tube([-.284,.197,.096],[-.042,.43,.091],.023,black);
    tube([-.284,.197,.096],[-.288,.197,.219],.029,black);
    tube([-.093,.437],[-.107,.605],.079,0xe2e1d7);
    tube([-.106,.595],[-.107,.647],.05,0xf37e25)
  }
  function shoreAngler(d){
    const x=-info(d).water+1.25;
    const [X,Y,Z]=point(x,d),P=(u,h,v=0)=>[X+u,Y+h,Z+v];
    const pole=(a,b,w,c)=>beam(a,b,w,w,c);
    const section=(c,...path)=>limb(path,c,7,c);
    const shorts=0x36404a,skin=0x995b3b;
    // Camp stool and tackle box. Face the lake, clear of the running line.
    for(let s of [-1,1]){
      pole(P(-.24,-.14,.21*s),P(.16,.43,.21*s),.027,0x354755);
      pole(P(.24,-.14,.21*s),P(-.18,.43,.21*s),.027,0x354755);
      pole(P(-.21,.42,.22*s),P(.2,.42,.22*s),.076,0x274c60);
      section(shorts,[P(.07,.57,.094*s),.104],[P(-.397,.473,.091*s),.084],[P(-.39,.402,.093*s),.07]);
      section(skin,[P(-.39,.4,.093*s),.065],[P(-.47,.073,.099*s),.041]);
      section(0x2d3030,[P(-.45,.079,.1*s),.066],[P(-.625,.06,.1*s),.056]);
      section(0x27596b,[P(-.119,.945,.163*s),.095],[P(-.218,.755,.22*s),.067]);
      section(skin,[P(-.214,.75,.224*s),.062],[P(-.461,.787,.046*s),.049])
    }
    section(0x337e91,[P(.018,.498),.149],[P(.003,.62),.16],[P(-.107,.915),.184],[P(-.132,1.03),.114]);
    section(skin,[P(-.125,.991),.069],[P(-.154,1.099),.085],[P(-.156,1.196),.111],[P(-.155,1.243),.085]);
    section(0xd79950,[P(-.163,1.19),.135],[P(-.151,1.246),.117],[P(-.146,1.292),.04]);
    pole(P(-.263,1.195,-.091),P(-.263,1.195,.091),.131,0xa74d26);
    const tip=P(-3.58,2.51,-.54);
    pole(P(-.218,.666,.069),P(-.724,.932,-.051),.039,0x453429);
    pole(P(-.724,.932,-.051),P(-2.28,1.92,-.31),.023,0x30362b);
    pole(P(-2.28,1.92,-.31),tip,.017,0x35372f);
    pole(tip,P(-6.66,-.15,-.93),.006,0xa9bbad);
    box(x+.118,d-.63,.4,.26,.28,0x2e5348);
    box(x+.118,d-.63,.414,.065,.294,0xccc2a4,.249);
    section(0xe6dbc4,[P(.3,-.08,.59),.131],[P(.3,.32,.59),.175]);
    section(0xb8602f,[P(.3,.17,.59),.168],[P(.3,.23,.59),.174])
  }
  function cart(d){
    const x=-7.6-1.3*sin(.048*d);
    const [X,Y,Z]=point(x,d),P=(a,y,z)=>[X+a,Y+y,Z+z];
    const span=(y,z,w,h,l,c)=>beam(P(-w*.5,y,z),P(w*.5,y,z),l,h,c);
    span(.31,0,1.19,.18,2.17,0x293a30);
    span(.51,.77,1.22,.37,.65,0xe8e4cb);
    span(.68,.67,1.2,.112,.79,0x34624d);
    span(.64,-.66,1.18,.55,.62,0x315442);
    span(.84,-.29,1.17,.15,.48,0xcbb892);
    span(1.11,-.534,1.16,.35,.12,0xe0cea7);
    span(1.84,-.08,1.36,.078,2.1,0xe9dfc1);
    span(1.89,-.11,1.28,.044,1.99,0xd9cda7);
    span(.464,1.126,1.23,.085,.13,0x333733);
    for(let s of [-1,1]){
      const side=s*.537;
      beam(P(side,.591,.84),P(side,1.84,.61),.045,.047,0x383a31);
      beam(P(side,.61,-.74),P(side,1.85,-.79),.046,.049,0x30342e);
      beam(P(s*.34,.603,1.11),P(s*.53,.603,1.11),.067,.129,0xffedbb);
      for(let z of [-.78,.753]){
        limb([[P(.43*s,.212,z),.216],[P(.64*s,.212,z),.216]],0x272928,10,0x282627);
        limb([[P(.64*s,.212,z),.105],[P(.653*s,.212,z),.105]],0xc1c0ae,7,0x9e9e94)
      }
      // Bags are strapped to the rear rack.
      limb([[P(.253*s,.398,-1.02),.156],[P(.25*s,1.19,-1.129),.18]],s>0?0x345468:0x974833,8,0x292b26);
      for(let j=0;j<4;j++){
        const u=.25*s+.074*j-.1;
        beam(P(u,1.08,-1.06),P(u+.07*s,1.48+.09*sin(j*8),-1.22),.014,.014,0xb0b0a6);
        beam(P(u+.07*s,1.48+.09*sin(j*8),-1.22),P(u+.07*s,1.47+.09*sin(j*8),-1.31),.055,.041,0x373733)
      }
    }
    beam(P(.289,.712,.697),P(.289,1.033,.323),.049,.047,0x1e2922);
    for(let i=0;i<10;i++){
      const p=j=>P(.289+.178*cos(.2*PI*j),1.033+.1*sin(.2*PI*j),.323-.099*sin(.2*PI*j));
      beam(p(i),p(i+1),.023,.031,0x252c21)
    }
  }
  function rings(here){
    // The ring dimensions and event arrangement are an impression.
    for(let d of [11982,12041,12100,12159])if(here(d)){
      for(let i=0;i<4;i++){
        const x=-17.9+i*2.84;
        post(x,d,1.48,.145,0xf1ebdf);
        for(let h of [.31,.78,1.25])bar(x,d,x+2.84,d,h,h,.094,.13,0xece6d3)
      }
    }
    for(let d of [11995,12049,12122])if(here(d)){
      for(let i=0;i<3;i++){
        const x=i===1?-14.18:-9.67,t=d+i*11;
        limb([[point(x,t),.32],[point(x,t,.88),.32]],0x9c3d26,12,0x663827);
        for(let y of [.11,.66])limb([[point(x,t,y),.33],[point(x,t,y+.107),.33]],0xf9d8a8,12);
        post(-15.96,t,1.63,.059,0xf6eddb);
        quad('box',i%2?0x2b7291:0xbc4a35,point(-15.96,t,1.63),point(-15.96,t,1.34),point(-15.42,t+.1,1.49),point(-15.42,t+.1,1.49))
      }
    }
    for(let d of [12009,12084])if(here(d)){
      const peak=point(-20.9,d,5.55);
      for(let i=0;i<6;i++){
        const x=-18.98-i*.72,y=.41+i*.37;
        long(x,d-6.33,y,.55,.126,0xc7c8bd,12.66);
        long(x,d-6.33,y-.12,.11,.184,0x707974,12.66);
        for(let dz of [-6.23,-2,2,6.23])post(x,d+dz,y,.07,0x6f7973)
      }
      for(let s of [-1,1]){
        const x=-20.9+2.91*s,t=d+6.68*s;
        for(let a of [-1,1])post(x,d+6.68*a,3.76,.13,0x284e44);
        for(let [u,v] of [[point(x,d-6.68,3.83),point(x,d+6.68,3.83)],[point(-17.99,t,3.83),point(-23.81,t,3.83)]]){
          quad('box',s<0?0x275543:0x427d66,u,v,peak,peak);
          beam(u,v,.147,.37,0x356654)
        }
      }
    }
    if(here(11991))board(-4.64,11991,'Fullerton Recreation Riders','trail',1.54,3.56);
    for(let d of [11991,12043,12102])if(here(d))for(let i=0;i<5;i++){
      const x=-4.16-i*.27;
      sprite(i%2?'goldBloom':'buckwheat',x,d+.61*i,1.33,.64+.14*i,.95,.22)
    }
  }
  function special(d0,L,r){
    const here=d=>d>=d0&&d<d0+L;
    for(let [d,name,w] of crossings)if(here(d)){
      if(d===14769)continue;
      if(w>7)signal(d,w);
      else if(w>4)vertical('stopSign',2.52,d-w-1.16,1.54,.625,.625);
      board(2.52,d-w-1,name,'road',w>7?3.87:2.34,2.34)
    }
    if(here(0)){
      board(3.68,11.5,'Juanita Cooke','trail',1.27,2.52);
      board(3.68,11.5,'Greenbelt','trail',.83,2.14);litterBin(4.1,15.4);
      tree(-3.9,3.32,15.9,'eucalyptus');tree(5.4,8,11.4,'pepper');tree(-4.97,21,17,'palm');
      sprite('blueAgave',3.89,10,1.32,.92);
    }
    if(here(77))building(112,77,'court');
    if(here(18210)){
      for(let side of [-1,1]){
        const x=side*2.19;
        post(x,18210.1,1.03,.156,0x79604a);
        bar(x,18210.25,side*15,18210.25,.055,.049,.21,.17,0xb84a39);
        for(let i=0;i<3;i++){
          tree(side*(6.13+i*6),18214+i*2,12+4*r(),i===1?'fanPalm':'pepper');
          sprite('blueAgave',side*(3.64+i*2),18214+i*1.4,1.05,.86)
        }
      }
    }
    if(here(12433)){gate(12433,.99,0x234f35);fence(2.91,12433,'mesh')}
    if(here(373))gate(373,1.04);
    for(let [d,x] of [[2919,2.81],[3204,2.91],[3539,2.87],[7006,-1.58],[7633,-1.61],[10025,2.87],[11496,-1.67],[17482,1.61]])if(here(d))hydrant(x,d);
    if(here(338)){
      kiosk(338,-3.1);parkedBike(-2.53,337.7,0x05b992,.96);
      box(-3.1,336,.77,.78,.53,0xb7a487);
      box(-3.1,335.72,.57,.41,.044,0x54452e,.26)
    }
    for(let d of [4694,4738,4782])if(here(d)){
      box(-84,d,16,6.1,38,0xded2ab,-1.5);box(-84,d,17,.46,39,0xab4930,4.57);
      for(let j=-16;j<18;j+=3)box(-75.85,d+j,.31,1.44,2.38,0x435061,1.7);
    }
    if(here(1207))garden();
    if(here(2150)){
      logSeat(-1.93,2150.34);
      post(-1.77,2148.3,1.71,.089,0x355b45);
      box(-1.77,2148.3,.347,.42,.185,0x285241,.78);
      box(-1.77,2148.2,.211,.054,.05,0x182824,.861);
      box(-1.77,2148.18,.142,.092,.045,0x72965c,.805);
      vertical('dogBags',-1.77,2148.18,1.28,.48,.52);
      sprite('shadeGrass',-1.98,2147.63,1.05,.54)
    }
    if(d0<12163&&d0+L>11979)rings(here);
    if(d0>7750&&d0<11400)for(let d of [8077,8238,8601,8829,8991,9244,9532,9721,10409,10653,11160])if(here(d)){
      const f=randomStream(d*363);
      for(let j=0;j<44;j++){
        const D=d+f()*14,x=(d%2?1:-1)*(width(D)+.38+pow(f(),2)*2.44),h=.26+.46*f();
        sprite('goldBloom',x,D,h*(1.15+f()),h,.68+.48*f(),f()-.5,-.05)
      }
    }
    if(here(3760))building(21,3760,'school');
    if(here(4200)){
      for(let i of [-1,1])for(let k of [0,4]){
        box(i*2.05,4200+k,.67,2.67,.71,0xc9af83);
        box(i*2.05,4200+k,.82,.21,.84,0xe2ceac,2.63);
        box(i*2.05,4200+k,.32,.43,.36,0x6c442e,2.85);
      }
      for(let i of [-2,2])long(i,4199,3.17,.27,.31,0x63402b,6);
      for(let i=0;i<10;i++)bar(-2.8,4199+i*.64,2.8,4199+i*.64,3.38,3.38,.17,.18,0x553926);
      gate(4197,.97,0x68432b);board(3.76,4198,'White Park')
    }
    for(let d of [4747,4841,4932])if(here(d)){
      for(let x of [-20,-13])post(x,d,2.49,.108,0xf3f4e7);
      bar(-20,d,-13,d,2.5,2.5,.101,.123,0xf6f4eb);
      quad('net',0xffffff,point(-20,d),point(-13,d),point(-13,d,2.5),point(-20,d,2.5),10,3)
    }
    if(here(6123)){board(-3.47,6123,'Tree Park');bench(6127,-3.2);bench(6132,-3.83);bench(6139,-3.51)}
    if(here(7972)){fireStation(7975,-54,43,38,-.08,11.6);gate(7956,1.22,0x734932);cabinet(-4.8,7977)}
    if(here(7982)){
      board(-2.42,7982,'Castlewood Trail','trail',1.16,2.18);
      litterBin(2.044,7981.51)
    }
    if(here(8900))tank();
    if(here(10344)){
      board(-2.37,10347,'Nora Kuttner');kiosk(10347,3.1);
      for(let x of [-1.4,1.43])post(x,10344,1.11,.182,0x92988b);
      bar(-4,10344,-1.44,10344,.75,.75,.19,.28,0xbabeb6);
      box(-1.57,10344,.55,.85,.12,0xffbd25,.66);
      for(let k=0;k<3;k++)bar(-1.83,10343.88,-1.33,10343.88,.7+.25*k,.96+.25*k,.081,.13,0x131c18)
    }
    if(here(11691))gate(11691,.89,0x89623c);
    if(here(12568))shoreAngler(12568);
    if(here(12846)){
      bench(12846,-4.02);parkedBike(-3.02,12846,0xe25527,-.88);
      const P=(u,h,z)=>point(-4.02+u,12846+z,h);
      limb([[P(0,.528,.56),.133],[P(0,.707,.56),.171],[P(-.026,.796,.56),.104]],0x9b5036,7,0x522f21);
      box(-4.02,12846.73,.214,.158,.042,0xb2764f,.55);
      box(-4.02,12846.14,.078,.216,.078,0xe0e5cf,.51);
      sprite('shadeGrass',-4.64,12846.7,1.21,.69,.82)
    }
    if(here(12451))board(2.66,12451,'Laguna Lake','trail',1.27,2.53);
    for(let d of [15072,15211,15406])if(here(d))cart(d);
    if(here(13005)){gate(13004,1.12,0x30533d);kiosk(13006,3.03)}
    if(here(13054)){board(3.5,13054,'Bud Turner Trail','trail',1.14);board(3.5,13054,'Juanita Cooke','trail',1.65)}
    if(here(14414))harborBridge(r);
    if(here(14648)){vertical('warning',2.58,14648,1.56,.91,.91);post(2.58,14648.12,1.96,.072,0x83887e)}
    if(here(15591)){
      tunnel();
      // The road embankment wraps around both corrugated portals.
      for(let side of [-1,1]){
        let x=side<0?-2.46:7.41;
        for(let j=0;j<11;j++){
          let k=x+side*(j*1.86+.93),a=15590.5-1.10*j;
          box(k,a,2.07,7.39,2.3,j%2?0x8a775e:0x85705b,-1.84);
          box(k,a,2.16,.29,2.36,0xb7a786,5.44);
          for(let v=0;v<3;v++)sprite('shrub'+v,k+.56*v,a-1.63,2.6,1.82+r()*2,.86,-.4,-.34);
          for(let f=0;f<3;f++)sprite('vine',k+f*.57,a-1.57,2.17,2.05+r()*1.25,.84,.02,2.76+r()*.63);
          sprite('shrub3',k,a-1.41,3.7,2.31+r()*1.64,.83,.24,4.4)
        }
      }
      for(let i=-8;i<15;i++){
        let y=(i< -1||i>6?4.33:5.61)+.47*sin(1.39*i);
        for(let j=0;j<3;j++){
          let px=i+r();
          sprite('shrub'+j,px,15589-.75*r(),2.1,1.6+1.76*r(),.72,-.24,y-.65*r());
          if(i< -1||i>5||r()<.62)sprite('vine',px,15588-.11*r(),1.4+r()*.73,1.9+r()*.93,.81,-.22,y-.74+r()*.92)
        }
      }
      for(let k of [-1.96,7.27]){
        sprite('vine',k,15588.2,1.8,2.88,.9,-.24,3.11)
      }
    }
    if(here(16640))tower();
    if(here(16727))gate(16727,.95,0x965539);
    if(here(17521))officeTower(17521,-65,35,55,.02,35,'1440');
    if(here(17629))officeTower(17629,-57,36,69,-.04,28,'1400');
    if(here(17942)){building(27.6,17942,'court');building(-25.6,17975,'store')}
    if(here(18066))building(27,18066,'court');

    for(let [d,x] of [[8854,2.67],[9226,3.47],[10669,3.56],[12476,-3.46],[12609,-3.76],[12722,-3.77],[12905,-3.69]])if(here(d))bench(d,x)
  }
  const {fireStation,officeTower}=fullertonLandmarks({point,quad,rgb,art});
  const home=neighborhood({point,beam,quad,rgb});
  const treeTypes=['sycamore','eucalyptus','oak2','pepper','pine','fanPalm','arroyoWillow','cypress','jacaranda','oak'];
  const indexByBlock=items=>{
    let index=new Map();
    items.forEach((v,i)=>{
      const k=floor(v[0]/48);
      if(!index.has(k))index.set(k,[]);
      index.get(k).push(i)
    });
    return index
  };
  const treeMap=indexByBlock(PLANTING),plots=indexByBlock(FOOTPRINTS);
  function mapped(id){
    const r=randomStream(8384+id);
    for(let i of plots.get(id)||[]){
      const [d,x,w,z,yaw,h]=FOOTPRINTS[i],q=info(d),use=FOOTPRINT_KIND[i];
      const edge=abs(x)-.5*(w*abs(cos(yaw))+z*abs(sin(yaw)));
      if(d===17522&&x< -60)continue;
      if(d>1195&&d<1270&&x>0)continue;
      if(edge<q.w+1.35||q.surface==='walk'&&edge<23&&Math.sign(x)===(q.arterial===2?1:-1))continue;
      if(q.surface==='street'&&edge<(x<0?10.5:4.56))continue;
      if(q.surface==='rail'&&x<0&&edge<7.4||q.b==='tank'&&x>0&&x<54||q.b==='court'&&x>0||q.b==='finish'||q.water&&x<0)continue;
      if(use==='H'||use==='R'||use==='U'&&w<22){
        home(d,x,w,z,yaw,h,r)
      }else if(!(abs(d-3760)<20||abs(d-17942)<45)){
        const H=clamp(h,4,15),W=min(w,39),D=min(z,42);
        const [X,Y,Z]=point(x,d),s=-Math.sign(x);
        box(x,d,W,H+5,D,0xc8bc9d,-5);box(x,d,W+.6,.34,D+.6,0xede0cd,H);
        for(let j=0;j+2.7<=H;j+=3){
          let u=X+s*(W/2+.037);
          quad('office',0xffffff,[u,Y+j,Z-D/2],[u,Y+j,Z+D/2],[u,Y+j+2.74,Z+D/2],[u,Y+j+2.74,Z-D/2],max(1,D/14),1);
          let a=Z+D/2+.05;
          quad('office',0xffffff,[X-W/2,Y+j,a],[X+W/2,Y+j,a],[X+W/2,Y+j+2.74,a],[X-W/2,Y+j+2.74,a],max(1,W/14),1);
        }
        box(x,d,W*.32,1.3,2.9,0x958f83,H+.16)
      }
    }
    for(let i of treeMap.get(id)||[]){
      const [d,x,h,k]=PLANTING[i],q=info(d),u=abs(x);
      if(q.cross<1.1||u<q.w+1.42||q.surface==='lot'||q.b==='tank'&&x>1.2||q.b==='station'&&x<0||d>14110&&d<14170)continue;
      if(q.surface==='street'&&u<(x<0?11:4.94))continue;
      if(q.surface==='walk'&&u<23&&Math.sign(x)===(q.arterial===2?1:-1))continue;
      if(q.surface==='rail'&&x<0&&u<7.1||q.b==='court'&&x>5||q.dry&&(q.b==='south'?x>0:x<0)&&abs(u-q.dry)<2.3)continue;
      if(d>1192&&d<1215&&x>0&&x<7||d>2130&&d<2172&&x>0&&x<14||d>2140&&d<2158&&x<0&&x>-5)continue;
      if(q.b==='south'&&abs(x-northPath(d))<2.06)continue;
      if(x<0&&u<7.55&&(d>331&&d<342||d>12827&&d<12851))continue;
      if(q.b==='soccer'&&x<0||q.b==='arena'&&x<0||q.b==='grissom'&&u<3.2)continue;
      let kind=treeTypes[k];
      if(k===1&&r()<.47)kind='gum';
      if(k===2&&r()<.4)kind='oak';
      const height=max(h,kind==='fanPalm'?11:kind==='jacaranda'?6:4.3);
      tree(x,d,height,kind,.74+r()*.46,true)
    }
  }
  function local(d0,L,r){
    const here=d=>d>=d0&&d<d0+L;
    // Set back from the road and fill gaps where the public canopy and
    // parcel layer end at park edges, fences and private gardens.
    for(let d=d0;d<d0+L;d+=3){
      const {b,cross,surface,arterial}=info(d);
      if(cross<1.43)continue;
      if(b==='valley'||b==='castleDr'){
        let s=b==='valley'?1:-1;
        if(b==='castleDr'){
          for(let j=0;j<4;j++)sprite('shrub'+j,-12-r()*8,d+j*.76,3+r(),1.48+r()*2,.77,.22);
          if(d%12===0)tree(-17-r()*7,d,10+r()*7,'eucalyptus');
          if(d%6===0)sprite('pricklyPear',-13-r()*2,d,2.22,1.96);
          if(d%18===0)tree(13+r()*3,d,8+r()*5,'pepper');
          if(d%57<42)wall('block',10.18,d,d+3,1.33);
          if(d%9===0)hedge(7.36,d,1.62)
        }else{
          if(d>3015&&d<3270){
            wall(d%102<59?'wood':'block',10.95,d,d+3,1.84);
            if(d%30===0)home(d,24.7,13.5,14.1,.025,4.26+r()*2.03,r)
          }
          if(d%18===0)tree(11+r()*4,d,11+r()*4,'oak2');
          if(d%24===0)tree(9+r()*3,d,11+r()*8,'pine');
          if(d%18<9)hedge(7.77,d,1.46);
          if(d%27===0)tree(19+r()*7,d,16,'eucalyptus')
        }
        if(d%6===0)for(let j=0;j<4;j++)sprite('shrub'+j,s*(22+r()*24),d+j*1.53,5.2+r()*3,2.1+r()*3,.92,.21);
      }
      if(surface==='street'||surface==='walk'||surface==='lot'||b==='court'||b==='soccer'||b==='grissom'){
        for(let side of [-1,1]){
          if(d%9===0)tree(side*(38+31*r()),d+r()*4,11+r()*9,['pine','gum','pepper','sycamore','oak2'][Math.floor(r()*5)]);
          if(d%6===0)sprite('shrub'+Math.floor(r()*4),side*(27+13*r()),d,6+r()*4,2.69+r()*2.6,.88,.25)
        }
      }
      if(b==='harbor'||b==='shops'){
        if(d%12===0)tree(25.2+2*r(),d,12+r()*4,'pepper');
        if(d%15<12)hedge(24.3,d,1.73);
        if(b==='harbor'&&d%18===0)tree(-10-r()*11,d,12+r()*8,'gum')
      }
      if(b==='station'){
        if(d>7987&&d%12===0)tree(-14-r()*5,d,9+r()*3,'fanPalm');
        if(d<7995)wall('block',-19,d,d+3,1.3);
        for(let k=0;k<3;k++)sprite('dryOats',-2.3+r()*.65,d+k*.89,.8,.67)
      }
      if(b==='access'){
        if(d%9===0)tree(-19-r()*19,d,11+6*r(),'sycamore');
        if(d%12===0)tree(-30-r()*18,d,14+5*r(),'pine');
        if(d%3===0)hedge(-14.3,d,1.1)
      }
      if(b==='dam'||b==='crest'||b==='vista'||b==='nora'||b==='station'||b==='horse'||b==='spill'){
        for(let j=0;j<5;j++){
          let s=r()<.5?-1:1,x=s*(10+r()*45);
          if(x<0&&b==='station')continue;
          if(b==='dam'&&x>0)continue;
          let q=1.1+r()*1.93;
          sprite('shrub'+Math.floor(r()*4),x,d+3*r(),q*1.84,q,.73+.28*r(),r()-.5,-.27*q)
        }
      }
    }
    if(here(1613)){
      gate(1620,1.09);post(2.67,1604,2.05,.095,0x777875);
      vertical('warning',2.67,1603.86,1.72,.98,.98);
    }
    if(here(1209)){
      for(let i=0;i<6;i++){
        tree(7+r()*5,1222+i*6,11+5*r(),i%2?'pepper':'oak2');
        tree(18+r()*8,1210+i*8,13+r()*6,i%2?'pine':'eucalyptus')
      }
      tree(3.9,1215.33,14.6,'sycamore');tree(-3.4,1221,13.5,'pepper');
      for(let k=0;k<10;k++)sprite('shrub'+k%4,3.1+r()*3,1214+k*1.6,3.95,2.17+r(),.69,-.15);
    }
    for(let d of [1214,1248,1393,1516,1575,1761,1864,1983,2030,2262,2319,6136,6169,6217,6244,6281,6323,6364,6416]){
      if(here(d))rootedTree(d,d%2===1?1:-1,randomStream(733*d))
    }
    if(here(4830)){
      for(let k=0;k<5;k++){
        const d=4784+k*4.4;
        for(let x of [-6,-5.26,-4.52]){
          long(x,d,.61+(-x-4.52)*.71,.58,.082,0xb6b5ab,4.26);
          for(let dz of [0,2.1])post(x,d+dz,.61+(-x-4.52)*.71,.079,0x657476)
        }
      }
    }
    if(here(14136)){
      for(let x=-21;x<=21;x+=.69){
        let X=centre(14136)+x,Y=level(14136)-4.64;
        beam([X,Y,-14134.7],[X,Y,-14137.3],.24,.14,0x64523e);
      }
      for(let j of [-.73,.73])beam([-21,level(14136)-4.47,-14136+j],[21,level(14136)-4.47,-14136+j],.14,.17,0x674934)
    }
    if(here(16790)){
      for(let j=0;j<8;j++)fence(2.23,16790+3*j,'mesh')
    }
    if(here(7972)){
      for(let x of [-7.5,-4.08])box(x,7957,.76,1.24,.82,0xaa7763);
      box(-5.79,7957,3.95,.63,.42,0xa75333,.46);
      vertical(art.board('FIRE STATION 6','stone'),-5.79,7956.7,.53,3.41,.54)
    }
  }
  function flag(d){
    let x=-13.1;
    post(x,d,2.22,.044,0xfff4d6);
    const [X,Y,Z]=point(x,d,2.18);
    quad('box',0xf63329,[X,Y,Z],[X+.88,Y-.18,Z+.15],[X+.8,Y-.42,Z+.1],[X,Y-.39,Z])
  }
  function train(d){
    for(let x of [-4,-5.4]){
      long(x,d,.155,.124,.175,0x6c4230);
      long(x,d,.26,.104,.048,0x998475)
    }
    const tie=[0x514332,0x644c37,0x49372d,0x614b37];
    for(let i=0;i<4;i++){
      const t=d+.75*i+.032*sin(d*7+i*2);
      beam(point(-3.46,t,.068),point(-5.94,t+.033*sin(t*12),.068),.269,.161,tie[floor(t*17)%4]);
      for(let x of [-3.89,-5.29])box(x,t,.114,.079,.159,0x342a25,.126)
    }
  }
  function wire(d,x,height){
    post(x,d,height,.18,0x846049);post(x,d+30,height,.18,0x846049);
    let A=point(x,d,height),B=point(x,d+30,height);
    beam([A[0]-1.34,A[1]-.28,A[2]],[A[0]+1.34,A[1]-.28,A[2]],.13,.135,0x564636);
    for(let i=0;i<8;i++)for(let v of [-1.12,.95]){
      let p=t=>[lerp(A[0],B[0],t)+v,lerp(A[1],B[1],t)-.65*sin(PI*t),lerp(A[2],B[2],t)];
      beam(p(i/8),p((i+1)/8),.025,.025,0x433c38)
    }
  }
  function tunnel(){
    const d0=15591,d1=15621,y0=level(d0);
    for(let d of [d0,d1]){
      let y=level(d);
      beam([-39,y+5.03,-d],[39,y+5.03,-d],1.75,2.36,0xa49a81);
      beam([-39,y+6.23,-d],[39,y+6.23,-d],.67,.64,0xe6d2ae);
      for(let [x,u] of [[-42,-2.26],[2.26,2.65],[7.22,42]])beam([x,y+1.24,-d],[u,y+1.24,-d],1,6.2,0x9c917b);
      for(let i=-24;i<=24;i+=2)beam([i,y+6.45,-d],[i,y+7.33,-d],.08,.1,0x514d40);
      beam([-24,y+7.23,-d],[24,y+7.23,-d],.08,.1,0x403d37);
    }
    if(!art['markerBastanchury Rd'])art.marker('Bastanchury Rd');
    quad('markerBastanchury Rd',0xffffff,[.08,y0+4.58,-d0+1],[4.88,y0+4.58,-d0+1],[4.88,y0+5.46,-d0+1],[.08,y0+5.46,-d0+1]);
    beam([-36,y0+5.64,-15606],[36,y0+5.64,-15606],30,1.4,0xb19e83);
    for(let x of [0,4.96]){
      const n=44;
      for(let i=0;i<n;i++){
        let a=i*2*PI/n,b=(i+1)*2*PI/n;
        function p(ang,d,R=2.235){return [x+R*cos(ang),level(d)+1.54+R*sin(ang),-d]}
        let base=.35+.34*(sin(a)+1);
        const runoff=sin(a)<-.18?.57:1, seam=i%11===0?.77:1;
        for(let d=d0;d<d1;d+=.25){
          const mottling=.93+.11*sin(i*1.6+sin(d*2.1))+.091*cos(i*13.751+d*7.67);
          let light=(.022+.255*expFall(d-d0)+.45*expFall(d1-d))*base*mottling*runoff*seam;
          const color=l=>[l*(1.36+.23*sin(i*1.5+d*.45)),l*.77,l*(.484+.12*cos(i*1.41))];
          quad('box',color(light),p(a,d),p(b,d),p(b,d+.169,2.205),p(a,d+.169,2.205));
          quad('box',color(light*.31),p(a,d+.169,2.205),p(b,d+.169,2.205),p(b,d+.25),p(a,d+.25))
        }
        for(let d of [d0,d1]){
          let D=d===d0?d-.61:d+.61;
          quad('box',0x383631,p(a,D,2.19),p(b,D,2.19),p(b,d),p(a,d));
          quad('box',0x915230,p(a,D,2.18),p(b,D,2.18),p(b,D,2.32),p(a,D,2.32));
          const pin=p(a,D-.026,2.25);
          beam(pin,[pin[0],pin[1]+.047,pin[2]],.057,.051,0xcda678);
          if(i%2===0)for(let offset of [2.5,6,11]){
            const P=p(a,d===d0?d+offset:d-offset,2.183);
            beam(P,[P[0],P[1],P[2]-.076],.058,.049,0x594330)
          }
          const rim=t=>{let v=p(t,D+.09,3.6);v[0]=clamp(v[0],x-2.48,x+2.48);return v};
          quad('box',0x9a8f77,p(a,D+.09,2.32),p(b,D+.09,2.32),rim(b),rim(a))
        }
      }
    }
    function expFall(v){return Math.exp(-v*.61)}
  }
  const L=48,chunks=new Map(),blocks=Math.ceil(total/L);
  function makeChunk(key){
    // Render the actual opening chunks ahead of the returning rider. Reuse
    // their seeds, positions, material coordinates and shadows at both ends.
    const id=key%blocks, d0=id*L, length=min(L,total-d0);
    let group=new T.Group(),r=randomStream((id+22)*70331);
    if(key>=blocks)group.position.z=-total;
    batch={};group.add(terrain(d0,length));special(d0,length,r);mapped(id);local(d0,length,randomStream(12+id*53));
    const pick=a=>a[floor(r()*a.length)];
    const shadeTrees=['eucalyptus','pepper','gum','oak','sycamore','oak2','pine'];
    const streets=['fanPalm','pine','cypress','pepper','eucalyptus','jacaranda'];
    const auto=(x,d,angle=0)=>car(x,d,angle,floor(r()*3),pick(paints));
    function shrub(x,d,h){
      sprite('shrub'+floor(r()*4),x,d,h*(1.26+r()*.62),h,.65+.64*r(),r()-.5,-.13*h)
    }
    function plant(x,d,kind,h){
      if(kind==='cattails'&&h>1.34)x=Math.sign(x)*max(abs(x),.715*h+.48);
      sprite(kind,x,d,h*(kind==='pricklyPear'?1.16:1.43),h,.76+.48*r(),.88*r()-.44,-.069)
    }
    function rock(x,d,w){
      const [X,Y,Z]=point(x,d,-.07);
      const t=2.14*sin(x*16.47+d*11.539),height=w*(.34+.12*sin(d+x));
      const top=[X+w*.14*cos(t),Y+height,Z+w*.11*sin(t)];
      function vertex(j,k){
        let a=t+j*PI/3,g=w*(.7+.26*sin(a*3.5+t)),dx=g*cos(a),dz=g*sin(a)*.77;
        return [X+dx*(k?.63:1),k?Y+height*(.54+.36*cos(a*2.2+t)):min(Y-.16,land(d-dz,x+dx)-.14),Z+dz*(k?.63:1)]
      }
      const gray=d>16483&&d<16726;
      for(let j=0;j<6;j++){
        const next=(j+1)%6;
        const k=.8+.23*sin(j+t);
        const color=rgb(gray?0x837e79:0x90836c).map(q=>q*k);
        quad('box',color,vertex(j,0),vertex(next,0),vertex(next,1),vertex(j,1));
        quad('box',color.map(q=>q*1.54),vertex(j,1),vertex(next,1),top,top)
      }
    }
    for(let d=d0;d<d0+length;d+=3){
      const {b,w,shade,surface,cross,dry,water,grass,arterial}=info(d);
      const zone=list=>oneOf(b,list);
      const woods=zone('court juanita garden south wash cut tree grove bud lake upper copse');
      const ridge=zone('station horse castle tank crest down nora vista descent');
      if(b==='steel'||(d>=12198&&d<=12207)||(d>=17022&&d<=17028)){
        smallBridge(d,b);continue
      }
      if(d>=15558&&d<15624){
        if(d<15585){
          for(let j=0;j<4;j++){
            plant(-2.63-r()*2.68,d+j*.73,'dryOats',.37+r()*.52);
            plant(7.5+r()*2,d+j*.63,'mustard',.58+r()*.37)
          }
        }
        if(d===15588){

          for(let x of [-3.76,8.26])for(let j=0;j<13;j++)shrub(x+1.47*r()-.7,d-r()*3,2+2*r())
        }
        continue
      }
      if(cross<1.65){
        if(cross< -5&&d%9===0)auto(13,d,PI/2);
        continue
      }
      if(d>18165){
        if(d<18205&&d%6===0)for(let side of [-1,1]){
          if(r()>.29)auto(side*(7.6+2*r()),d,side*PI*.28);
        }
        if(d>=18210)for(let side of [-1,1]){
          if(d%6===0)shrub(side*(3.26+r()),d,.67+r()*.45);
          for(let j=0;j<4;j++)plant(side*(1.7+r()*1.8),d+r()*2.2,'shadeGrass',.27+r()*.34)
        }
        continue
      }
      if(surface==='lot'||b==='court'){
        const lot=b!=='court';
        for(let s of lot?[-1,1]:[1]){
          if((d%39)>6&&r()>.16)parking(s*(lot?6:23.25),d,r,s);
          if(d%39===3){
            tree(s*(lot?6:4.78),d,10+6*r(),pick(streets));
            if(lot||d>15)shrub(s*(lot?6:4.56),d+1.23,1.28);
          }
          if(d%54===0)streetLight(s*(lot?9.3:26.8),d,-s);
          if(!lot){
            curb(19.92,d,true);
            if(d%6===0&&r()<.9)parking(34,d,r,-1);
            if(d%33===0)tree(12.7+r()*4,d,12+r()*6,pick(streets))
          }
          if(d%9===0)tree(s*(17+r()*7),d,12+6*r(),pick(streets))
        }
        if(lot)continue
      }
      if(surface==='walk'){
        const s=arterial===2?-1:1;
        curb(-2*s,d,d%138<18);curb(-22*s,d);
        if(d%45===0)streetLight(-1.68*s,d,-s);
        if(d%12===0&&cross>6&&r()<.73){
          const lane=pick([4.41,8.6,13.7,18.7]);auto(-s*lane,d,lane>11.5?PI:0)
        }
        if(d%9===0)tree(-s*(23.7+r()*5),d,11+r()*8,pick(streets));
        if((b==='rose'||b==='roseWall'||b==='euclid')&&d%72<28&&cross>2){
          const g=randomStream(d*2798);
          for(let j=0;j<5;j++){
            const u=1.71+g()*.38,h=.27+g()*.44;
            sprite(j===1?'blueAgave':g()>.61?'goldBloom':'shrub4',u,d+j*.6,h*1.41,h,.91,.13,-.02)
          }
        }
        if(b==='harbor'){
          long(-2.51,d,.3,.39,.78,0xdfc7a6);fence(-2.51,d,'black');
          for(let j=0;j<4;j++)long(-2.51,d,.82+.22*j,.089,.068,0x2e3534);
          if(d%15===0&&r()>.14)tree(-3.83-r(),d,12+6*r(),r()<.61?'palm':'fanPalm');
          if(d%21===0&&d%45)tree(1.58,d,11+4*r(),'eucalyptus');
          if(r()<.67)plant(-1.92,d,'blueAgave',.86+r()*.42);
          if(d%6===0)shrub(-5,d,1.87)
        }else if(b==='shops'){
          if(d%72===0&&d<17510)building(-28,d,'office');
          if(d%24>6)hedge(-2.37,d,.9);
          if(d%12===0){tree(-3.38,d,8+7*r(),pick(streets));auto(-6.8,d,PI*.5)}
        }else{
          if(b==='roseWall'||b==='euclid'){
            wall('block',3.55,d,d+3,1.93,1.5);
            long(3.55,d,1.97,.29,.136,0xd7c5a7);
            if(d%27<15)hedge(3,d,1.22);
          }
          if(d%15===0&&r()<.61)tree(2.42+r()*.42,d,11+9*r(),pick(['eucalyptus','gum','pepper']));
          if(d%18===0)tree(8+17*r(),d,11+7*r(),pick(shadeTrees));
          if(r()<.52)plant(2.34,d,'strawTuft',.5)
        }
        continue
      }
      if(surface==='street'){
        const commercial=zone('berkeley brea'),school=zone('school lancer');
        curb(2.51,d,school||commercial);curb(-8.74,d,school);
        if(d%42===0)streetLight(2.77,d,-1);
        if(d%18===0&&r()<.51&&cross>5)auto(-7.44,d,PI);
        if(b==='castleDr')fence(-10.75,d,'mesh');

        if(d%69===0&&cross>9&&b==='valley'){
          for(let j=0;j<5;j++){
            const x=2.92+.17*sin(j*1.92),t=d-.89+j*.34;
            sprite(j%2?'goldBloom':'shrub6',x,t,.66,.47+.11*sin(j*3.68),.91,.18)
          }
        }
        if(d%30===0&&b==='valley')wire(d,-11.4,8.5);
        for(let s of [-1,1]){
          const x=s===1?5.5:-11.65;
          if(b==='castleDr'&&s<0){shrub(x,d,1.55);continue}
          if(d%18===0)tree(x+r()*s*1.75,d,7+r()*7,pick(streets));
          if(commercial||school){
            if(d%27>6)hedge(x,d,.96);
            if(school)fence(x+s*1.15,d,'mesh');
            if(school&&d%60===0)building(x+s*25,d,'school');
            if(d%9===0)auto(x+s*5.2,d,-s*PI/2)
          }else {
            if(d%18<9){
              if(r()>.4)hedge(x,d,.82);else plant(x,d,'blueAgave',1.14);
              if(d%18===3){post(x,d,.89,.09,0x795036);box(x,d,.43,.23,.26,0x475859,.86)}
            }else if(d%18===9&&r()<.48)auto(x+s*2.06,d+1,-s*PI/2)
          }
        }
        continue
      }
      if(dry&&b==='south'){
        for(let i=0;i<8;i++)rock(dry+r()*3.86-1.93,d+r()*2.78,.13+r()*.47);
        if(d%9===0)tree(northPath(d)+2.84+r()*4,d,10+r()*9,pick(['eucalyptus','pepper','oak']));
        if(d%15===0&&abs(d-2151)>22)tree(northPath(d)-2.3,d,8+5*r(),'sycamore');
        if(abs(d-2151)>20){
        if(d%12===0)tree(dry+1.16,d,8+r()*7,'arroyoWillow');
        for(let j=0;j<3;j++)plant(w+.24+r(),d+j*.87,'shadeGrass',.49+r()*.34);
        }else for(let j=0;j<3;j++)plant(w+.49+r(),d+j*.87,'shadeGrass',.18+r()*.19);
        if(abs(d-1924)<18)for(let j=0;j<11;j++){
          const side=j%5>0?1:-1;
          rock(side*(.48+r()*2.1),d+j*.262,.13+.24*r())
        }
        if(d>1619&&d<1729)fence(2.44,d,'wood')
      }else if(dry){
        for(let i=0;i<9;i++)rock(-dry+r()*4.8-2.4,d+r()*2.65,.16+r()*.58);
        if(d%9===0)tree(-dry-7-r()*5,d,12+r()*7,pick(['pepper','sycamore','eucalyptus']));
        if(d%15===0)plant(-dry+2,d,'lakeRushes',1.12);
        if(d%21===0)tree(-dry-.96,d,5+r()*3,'arroyoWillow');
        if(d>1619&&d<1729)fence(-3.2,d,'wood')
      }
      if(b==='basin'&&d<2553)parking(7,d,r);
      if(zone('court juanita garden upper')){
        if(b==='upper'&&d%30===0||b==='juanita'&&d%30===0)wire(d,b==='upper'?-4.6:5.77,9.31);
        for(let s of b==='court'?[-1]:[-1,1]){
          if(s>0&&d>=1194&&d<=1212)continue;
          let x=s*(b==='court'?6.8:8.4);
          wall(d%120<66?'wood':'block',x,d,d+3,1.83,2);
          if(d%6===0&&r()<.5)tree(x+s*2,d,12+r()*9,pick(['palm','cypress','pepper']));
          if(d%39<15)hedge(x-s,d,1.57);
          if(r()<.16)plant(s*3.52,d,'blueAgave',1.2);
          if(b==='juanita'&&d%24===0)tree(6.3*s,d,3.5+r()*2,'citrus')
        }
      }
      if(surface==='rail'){
        train(d);
        if(b==='schoolRail'){
          fence(2.67,d,'mesh');
          if(d%9===0)tree(3.42,d,9+7*r(),'cypress');
          if(d%30===0&&d<3860)auto(7,d,PI/2);
          if(d>3860&&d<4090){
            fence(8.31,d,'horse');
            if(d%6===0)for(let x of [11,17,23])tree(x,d,3.81+1.6*r(),'citrus');
            if(d===3972){box(15,d,14,4.76,17,0xa25032,-.95);box(15,d,15,.36,18,0x564b46,3.83);
              for(let x of [9.5,12,14.5,17,19.5])box(x,d-8.57,.172,3.84,.22,0xeee3ca)}
          }
        }
        if(abs(d-14414)<25)continue;
        if(d%30===0&&abs(d-14402)>43)wire(d,-7.03,8.4);
        if(b==='coronado'&&d%15===0)tree(5+2*r(),d,12+7*r(),'palm')
      }
      if(b==='white'&&d<4300)for(let x of [-2.17,2.24])fence(x,d);
      if(zone('soccer chaffee'))fence(-2.12,d,'mesh');
      if(b==='grissom')drain(-1.66,d);
      if(b==='channel'){drain(-1.61,d);fence(2.76,d,'wood')}
      if(b==='tree'&&d<6290)fence(1.91,d,'mesh');
      if(zone('horse castle station')){
        fence(-2.55,d,'mesh');
        if(d<8430)long(2.22,d,.73,.37,1.67,0xebe2ca);
        else fence(1.82,d,'wood')
      }
      if(b==='tank'){
        fence(2.8,d,'white');fence(6.5,d,'mesh')
      }
      if(b==='crest'){fence(1.73,d);if(d<9270)drain(-1.67,d)}
      if(b==='down')wall('block',-1.92,d,d+3,1.87);
      if(zone('crest vista spill flats')&&d%6===0){
        let s=r()<.5?-1:1;
        for(let j=0;j<4;j++)tree(s*(29+r()*34),d+r()*12,9+r()*6,pick(streets),.86);
      }
      if(zone('nora descent')){
        if(d>10356&&d<10653)fence(-2.26,d,'mesh');
        if(d>10437&&d<10665)wall('block',4.7,d,d+3,1.79);
        if(d<10560||d>11145)fence(2.03,d,'mesh');
        else tree(2.72,d,7.2+3*r(),'cypress')
      }
      if(b==='arena'){
        for(let x of [-6.54,-17.9])fence(x,d,'horse');
        if(d%39===0)tree(-27,d,14,'pepper')
      }
      if(water&&d>=12993&&d<13014){
        curb(-3.36,d);if(d%6===0)parking(-7.76,d,r,-1);
      }
      if(water&&d<12993&&d>12411){
        if(d>12679&&d<12970)long(-1.59+.17*sin(.047*d),d,.067,.22,.17,0xb8b198);
        const open=abs(d-12566)<7||abs(d-12844)<7||abs(d-12577)<7||abs(d-12817)<6;
        if(!open&&sin(d*.106)>.07)for(let k=0;k<5;k++)if(r()<.68)plant(-water+.27+r()*.57,d+r()*2,pick(['lakeRushes','cattails']),.55+r()*.67);
        if(d>12439&&d<12966){
          const stones=randomStream(d*881);
          for(let k=0;k<7;k++){
            const t=d+.43*k;
            rock(-info(t).water+.038+stones()*.51,t,.34+stones()*.42);
          }
        }
        if(d%6===0)tree(-62-11*r(),d,14+7*r(),pick(shadeTrees));
        if(!open&&d%57===0&&water>6)tree(-water+1.7,d,12.4,'pepper');
        if(d>12681&&d<12785&&d%9===0)tree(-water+1.6,d,6.7,'arroyoWillow');
        if(d<12522)wall('block',3.48,d,d+3,.71);
        if(d>12900&&d%30===0){wire(d,5.76,9.4);tree(4.21,d,16,'fanPalm')}
        if(d>12960)curb(2.97,d,true);
        if(d===12747||d===12588){
          for(let j of [-.78,.78])long(-4.71+j,d,.48,.4,.1,0x246253,2.14);
          long(-4.71,d,.79,.98,.1,0x2e624a,2.14);
          for(let j of [.27,1.87])for(let k of [-1,1])bar(-4.71+k*.24,d+j,-4.71+k*.68,d+j,.78,.03,.11,.11,0x34554a)
        }
      }
      if(b==='access'){
        if(d%15===0)tree(-13.5,d,14+r()*6,'fanPalm');
        if(d%9===0)tree(5.1+r()*4,d,11+r()*5,pick(shadeTrees));
        if(d%6===0)shrub(3.22,d,1.24);
        if(d<14741)curb(-3.32,d);
        for(let j=0;j<6;j++)plant(1.35+r()*2.8,d+3*r(),'dryOats',.25+r()*.46);
        continue
      }
      if(b==='floodwall')long(2.47,d,.43,.48,1.1,0xab9d88);
      if(b==='golf'){
        if(d<15555){
          fence(-2.58,d,'net');
          if(d%9===0){
            post(-2.59,d,6.51,.241,0x805636);
            post(-2.59,d,.59,.277,0x514336);
            for(let h of [.56,3.17,6.22])post(-2.59,d,.051,.256,0x424541,h)
          }
        }
        if(d%159===0)flag(d);
        if(d>15250&&d<15372&&d%15===0)tree(-4.21,d,5+r()*2,'arroyoWillow');
        if(d%9===0)tree(-21-r()*12,d,10+9*r(),pick(['palm','pine','pepper']));
        if(d%24===0)tree(6.25+r()*8,d,13,'eucalyptus')
      }
      if(b==='reeds'&&d<15732){
        const wet=randomStream(d*713);
        for(let k=0;k<9;k++){
          const t=d+.33*k,x=4.35+.57*sin(t*.15)+.23*sin(t*.45);
          rock(x+(k%2?1:-1)*(.72+.52*wet()),t,.32+wet()*.62)
        }
      }
      if(b==='dam'){
        for(let k of [-1,1]){
          if(!(k===1&&abs(d-16639)<4.2))for(let j=0;j<17;j++)rock(k*(2.22+4.8*r()),d+2.98*r(),.18+.64*r());
          if(d%6===0)for(let j=0;j<3;j++)tree(k*(33+24*r()),d+r()*6,7+r()*9,pick(shadeTrees));
          if(d%12===0)plant(k*3.39,d,'dryOats',.85)
        }
        if(d<16545||d>16690)fence(-2.33,d,'mesh');
        if(d%12===0)rock(3+r()*2,d,.62);
        continue
      }
      if(b==='service'){if(d%12===0)tree(4.26,d,14,'eucalyptus');continue}
      for(let side of [-1,1]){
        if(side<0&&d>=330&&d<=339)continue;
        if(side>0&&d>=1194&&d<=1212||side<0&&d>=2142&&d<=2154)continue;
        if((dry&&side===(b==='south'?1:-1))||(side<0&&(water||zone('golf soccer arena station')))||(side>0&&b==='court'))continue;
        let off=side<0&&surface==='rail'?7.05:b==='grissom'?2.49:w+.14;
        let edge=side<0&&zone('channel crest grissom')?2.54:off;
        let exposed=zone('flats vista crest nora spill climb');
        let density=exposed?.008:b==='white'?.16:shade*(d<14132?.32:.59);
        if(d>7960&&d<9210)density*=.18;
        if(d>6408&&d<6540)density*=.11;
        if(r()<density){
          let near=off+1.63+r()*(woods?2.7:5.5);
          tree(side*near,d+1.34,9+r()*10,pick(shadeTrees),.79+.43*r());
        }
        if(r()<density+(d<14132?.078:.16))tree(side*(off+8.1+r()*15),d,10+10*r(),pick(shadeTrees),.69+r()*.4);
        if(d%15===0&&!exposed)tree(side*(off+24+24*r()),d,12+12*r(),pick(shadeTrees),.87);
        let open=grass&&!woods;
        if(b==='tree'&&d%12===0)tree(side*2.74,d+2.16,13+2*r(),pick(['oak','pepper']));
        if(b==='white'&&side<0&&d%57<36)continue;
        for(let j=0;j<(open?2:6);j++){
          let x=side*(edge+r()*(j<2?.94:3.9)),t=d+2.94*r();
          let kind=woods?pick(['shadeGrass','trailWeeds','strawTuft']):pick(['mustard','dryOats','dryOats','strawTuft','buckwheat']);
          if(b==='reeds')kind='cattails';
          let h=kind==='cattails'?1.1+1.03*r():(.25+.67*r())*(j<2?.61:1);
          plant(x,t,kind,h);
        }
        if(!open){
          let q=woods?2:3;
          for(let j=0;j<q;j++){
            let x=(edge+1.16+r()*(j?11:2.91))*side;
            if(r()<.78)shrub(x,d+r()*2.9,.76+1.59*r());
            if(r()<.22)plant(x,d+1,ridge?'pricklyPear':woods?'blueAgave':'mustard',.89+r()*.81)
          }
          if(r()<.45)rock(side*(edge+.35+.92*r()),d,.17+.44*r())
        }
        if(ridge||b==='flats')for(let j=0;j<9;j++){
          const x=(edge+r()*6.7)*side;
          plant(x,d+3*r(),r()<.08?'poppies':'dryOats',.42+.57*r())
        }
      }
    }
    for(let [type,q] of Object.entries(batch)){
      let attrs={color:[q.color,3]};if(q.uv.length)attrs.uv=[q.uv,2];
      let item=mesh(type==='box'?solid:spriteMat(type),q.p,q.index,attrs);
      if(!oneOf(type,'net mesh strawTuft shadeGrass dryOats mustard trailWeeds lakeRushes cattails poppies'))item.layers.enable(1);
      group.add(item)
    }
    batch=null;world.add(group);chunks.set(key,group);
  }
  // One walker with a leashed retriever on the opposite bank. Pose and
  // gait follow the playback distance, including when scrubbing backwards.
  // Only this small mesh is dynamic. Its attributes are reused on every draw.
  let walker;
  function passingPair(d){
    if(d<2020||d>2171){if(walker)walker.visible=false;return}
    const t=2158-(d-2142)*.222,x=northPath(t)+.21;
    const phase=(d-2142)*1.046,swing=sin(phase),bounce=.026*cos(2*phase);
    const [X,Y,Z]=point(x,t,.019);
    const P=(a,y,z=0)=>[X+a,Y+y,Z+z];
    batch={};
    const tube=(col,...path)=>limb(path,col,7,col),shirt=0xca5836,blue=0x25374a,skin=0xb8774c;
    tube(shirt,[P(0,.79+bounce),.14],[P(0,1.05+bounce,.022),.151],[P(0,1.31+bounce,.053),.183],[P(0,1.42+bounce,.058),.11]);
    tube(skin,[P(0,1.38+bounce,.05),.065],[P(0,1.49+bounce,.072),.071],[P(0,1.56+bounce,.082),.104],[P(0,1.66+bounce,.078),.088]);
    tube(0xeed6a3,[P(0,1.615+bounce,.072),.129],[P(0,1.684+bounce,.072),.104],[P(0,1.717+bounce,.072),.059]);
    beam(P(-.098,1.62+bounce,.19),P(.098,1.62+bounce,.19),.142,.024,0xeed6a3);
    beam(P(-.093,1.58+bounce,.163),P(.093,1.58+bounce,.163),.036,.037,0x282620);
    let hand;
    for(let side of [-1,1]){
      const a=side*swing,lift=.116*max(0,side*cos(phase)),f=.091*side;
      tube(blue,[P(f,.882+bounce),.096],[P(f,.489+lift*.26,.108+.135*a),.079],[P(f,.089+lift,.279*a),.049]);
      tube(0xede3ce,[P(f,.083+lift,.279*a-.042),.063],[P(f,.06+lift,.279*a+.142),.054]);
      const elbow=P(.227*side,1.083+bounce,.056-.145*a);
      const end=side<0?P(-.29,.947+bounce,.306-.048*a):P(.237,.91+bounce,.161-.217*a);
      tube(shirt,[P(.14*side,1.337+bounce,.042),.077],[elbow,.059]);
      tube(skin,[elbow,.05],[end,.041]);
      if(side<0)hand=end
    }
    const q=t-1.03-.125*swing,[A,B,C]=point(northPath(q)-.65,q,.016);
    const D=(a,y,z)=>[A+a,B+y,C+z],fur=0xb87836,gait=phase*1.37,wag=.148*sin(gait*1.63);
    tube(fur,[D(0,.425,-.37),.083],[D(0,.434,-.21),.145],[D(0,.45,.173),.151],[D(0,.565,.27),.121]);
    tube(0xc58743,[D(0,.534,.228),.126],[D(0,.671,.34),.132],[D(0,.679,.417),.109],[D(0,.64,.542),.064]);
    tube(0x2f2520,[D(0,.659,.526),.049],[D(0,.669,.591),.032]);
    tube(0x236a79,[D(0,.521,.235),.133],[D(0,.588,.275),.138]);
    tube(fur,[D(0,.451,-.283),.049],[D(wag*.6,.574,-.492),.055],[D(wag,.686,-.677),.036],[D(wag,.82,-.698),.011]);
    for(let side of [-1,1]){
      tube(0x975323,[D(side*.093,.719,.359),.067],[D(side*.131,.593,.339),.035]);
      for(let leg of [-1,1]){
        const a=leg*side*sin(gait),lift=.083*max(0,side*leg*cos(gait));
        tube(fur,[D(.085*side,.441,.229*leg),.063],[D(.085*side,.252,.215*leg+.071*a),.042],[D(.083*side,.043+lift,.237*leg+.129*a),.031],[D(.083*side,.034+lift,.237*leg+.129*a+.064),.03])
      }
    }
    const collar=D(0,.67,.228),mid=collar.map((v,i)=>(v+hand[i])*.5-(i===1?.114:0));
    tube(0x263724,[hand,.012],[mid,.012],[collar,.012]);
    const qv=batch.box;batch=null;
    if(!walker){
      walker=mesh(solid,qv.p,qv.index,{color:[qv.color,3]});
      walker.frustumCulled=false;walker.layers.enable(1);world.add(walker)
    }else{
      const attrs=walker.geometry.attributes;
      attrs.position.array.set(qv.p);attrs.position.needsUpdate=true;
      attrs.color.array.set(qv.color);attrs.color.needsUpdate=true;
      walker.visible=true
    }
  }
  let ratio=1;
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    ratio=w/h;
    renderer.setPixelRatio(min(window.devicePixelRatio||1,2,Math.sqrt(2450000/(w*h))));
    renderer.setSize(w,h,false);
    camera.aspect=ratio;camera.fov=ratio<.84?85:ratio<1.15?73:63;
    camera.updateProjectionMatrix();
  }
  resize();
  function draw(d){
    const block=floor(d/L),n=block>=blocks-4?4:3;
    for(let [i,g] of chunks){
      if(i<block-1||i>block+n){
        world.remove(g);for(let child of g.children)child.geometry.dispose();
        chunks.delete(i)
      }
    }
    for(let i=max(0,block-1);i<=block+n;i++)if(!chunks.has(i))makeChunk(i);
    if(block*L<=15622&&(block+1)*L>15591&&!chunks.has(floor(15591/L)))makeChunk(floor(15591/L));
    warp.travel.value=d;warp.firstMetre.value=layout.curve(d);bends.needsUpdate=true;
    const bump=layout.vibration(d)*min(1,d/7,(total-d)/7);
    // A small steering arc through the hardpack varies the tire line on
    // long rail grades. The surveyed path, camera station and speed stay put.
    const floatLine=t=>{
      const active=max(section(t,46,306,19),section(t,398,836,24),section(t,893,1157,23),
        section(t,1738,2514,21),section(t,6194,6416,22),section(t,12478,12972,21),
        section(t,13117,14061,29),section(t,15012,15531,21));
      return active*(.137*sin(.185*t+.64*sin(.067*t))+.067*cos(t*.273)+.052*sin(t*.068))
    };
    const weave=floatLine(d);
    const wobble=(.015*sin(d*1.39)+.019*cos(.56*d))*bump+weave;
    const x=centre(d)+wobble,y=level(d)+1.53+bump*(.016*sin(.991*d)+.009*sin(d*2.02));
    let dir=(centre(d+11)-centre(d-4))/15+layout.offset(d+8)*.095;
    dir+=(floatLine(d+9)-weave)/11;
    dir-=.21*section(d,7948,7961,22)+.124*section(d,17440,17540,35);
    dir+=.32*section(d,15566,15573,13);
    if(ratio<.78){
      dir+=.073*max(section(d,0,3,7),ramp(total-7,total,d))+.162*section(d,8840,8889,24);
      dir-=.151*section(d,12439,12964,26)+.094*section(d,1687,2495,31)
    }
    const slope=(level(d+10)-level(d-3))/13,tilt=slope*.87-(ratio<.78?.12:.087);
    camera.position.set(x,y,-d);
    camera.lookAt(x+12*dir,y+tilt*12,-d-12);
    const roll=layout.steer(d)+clamp((centre(d+9)+centre(d-9)-2*centre(d))*.016,-.024,.024);
    camera.rotateZ(-roll-.002*bump*sin(d*.97)-weave*.027);
    const light=atmosphere.update(d,layout.heading(d),biome(d)==='tunnel');
    passingPair(d);shoreLife(d);skyline(d);
    bake(d,light);
    if(comparison&&!ghost)ghost=window.LoopGhost.create({T,world,layout,centre,level,width,course:window.course});
    ghost?.update(comparison,d,light.reducedMotion);
    renderer.render(world,camera);
    return roll;
  }
  return {draw:d=>draw(window.course.toScene(d)),resize,setLight:atmosphere.setLight,
    setConditions:atmosphere.setConditions,setGhost};
}
