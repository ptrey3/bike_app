// Fullerton Loop • classic script, uses the player's pinned SunCalc / Three r160.
// All weather and motion derive from the selected instant, never from real time.
(function(){
  'use strict';
  const {PI,cos,sin,min,max}=Math, rad=PI/180;
  const clamp=(x,a=0,b=1)=>max(a,min(b,x));
  const finite=(x,fallback)=>Number.isFinite(x)?x:fallback;
  function smooth(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
  const mix=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u);
  const preset={
    clear:   [0,  0,0, 0,   2.2],
    overcast:[.96,0,0, .06, 4.6],
    fog:     [.91,0,.35,1, 1.3],
    rain:    [1,  1,1, .24, 6.4]
  };
  // All bearings internal to the scene are clockwise from north in radians.
  // windBearing is meteorological, FROM a bearing in degrees. Wind is m/s.
  function frame(input,manual,heading=0,tunnel=false){
    const o=input||{}, elapsed=max(0,finite(o.elapsed,0));
    const instant=finite(o.startMs,NaN)+1000*elapsed;
    const sun=Number.isFinite(instant)&&window.LoopLight?.sun ? window.LoopLight.sun(instant) : manual;
    const alt=clamp(finite(sun?.altitude,1),-PI/2,PI/2);
    const bearing=finite(sun?.azimuth,-.95)+PI, angle=bearing-heading;
    const key=typeof o.weather==='string' ? o.weather.toLowerCase() : '';
    const p=Object.hasOwn(preset,key)?preset[key]:preset.clear;
    const cloud=clamp(finite(o.cloud,p[0])), rain=clamp(finite(o.rain,p[1]));
    const wet=clamp(finite(o.wet,max(p[2],rain))),fog=clamp(finite(o.fog,p[3]));
    const speed=clamp(finite(o.speed,1),.1,16), mps=clamp(finite(o.mps,0),0,40);
    const reducedMotion=!!o.reducedMotion;
    const clock=reducedMotion?0:elapsed;
    const wind=clamp(finite(o.windMps,p[4]),0,32), windDir=finite(o.windBearing,245)*rad+PI;
    const cross=wind*sin(windDir-heading), along=wind*cos(windDir-heading);
    const day=smooth(-.167,.115,alt), low=1-smooth(.03,.63,alt);
    const dusk=smooth(-.2,-.025,alt)*(1-smooth(.035,.37,alt));
    const direct=smooth(-.015,.09,alt)*(1-cloud)**2*(1-fog);
    const cover=clamp(Number(tunnel)||0);
    const beam=max(cover*.84,1-smooth(-.11,.062,alt),fog*.25);
    const density=.0102+.0018*low+.0045*cloud+.006*rain+.046*fog;
    // Horizon and zenith are in display RGB. Sunset aerosol glow is strongest
    // in the direction of the sun; the rest of the sky retains cooler light.
    let air=mix([.105,.157,.238],[.923,.891,.811],day);
    air=mix(air,[.955,.596,.373],dusk*.73);
    const grey=mix([.115,.166,.228],[.824,.847,.86],day).map(c=>c*(1-.20*rain));
    air=mix(air,grey,cloud);
    let zenith=mix([.018,.039,.102],[.157,.504,.72],day);
    zenith=mix(zenith,[.174,.286,.507],low*.73*day);
    zenith=mix(zenith,mix([.039,.066,.121],[.458,.535,.615],day).map(c=>c*(1-.36*rain)),cloud);
    zenith=mix(zenith,air,fog*.72);
    const warm=smooth(-.5,.6,-sin(bearing));
    const warmTint=mix([1.01,.933,.86],[1.16,.87,.669],warm);
    let tint=mix([1.011,1,.996],warmTint,low);
    tint=mix(tint,[.811,.863,.915],cloud).map(c=>c*(1-.16*rain));
    tint=mix([.132,.206,.328],tint,day);
    return {alt,bearing,angle,day,low,dusk,air,zenith,tint,direct,cloud,rain:rain*(1-cover),wet,
      fog,density,wind,windDir,cross,along,clock,beam,reducedMotion,speed,mps};
  }

  // Small, repeatable tile for high and low cloud decks. Built once, no I/O.
  function clouds(T){
    let seed=2954;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const size=128, out=new Uint8Array(size*size);
    for(let n=4;n<=64;n*=2){
      const v=Float32Array.from({length:n*n},rand);
      const at=(x,y)=>v[(y%n)*n+x%n];
      for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        const u=x*n/size,k=y*n/size,i=u|0,j=k|0,a=smooth(0,1,u-i),b=smooth(0,1,k-j);
        const value=(1-b)*((1-a)*at(i,j)+a*at(i+1,j))+b*((1-a)*at(i,j+1)+a*at(i+1,j+1));
        out[y*size+x]+=Math.floor(116*Math.pow(4/n,.82)*value);
      }
    }
    const t=new T.DataTexture(out,size,size,T.RedFormat);
    t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;
    t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;
    return t
  }
  // A handlebar light, 48 cm below the eye. Compute in view metres after
  // distortion of the course. A soft spill illuminates nearby roots and
  // branches and a narrower hotspot picks out the line farther ahead.
  const lamp=`
    uniform float headlamp;
    varying vec3 lampView;
    float lampPower(){
      if(headlamp<=0.)return 0.;
      vec3 v=lampView+vec3(0.,.48,.34);
      float z=max(.03,-v.z);
      vec2 q=vec2(v.x,v.y+.052*z);
      vec2 core=q/(vec2(.33,.25)+z*vec2(.235,.153));
      vec2 spill=q/(vec2(.67,.35)+z*vec2(.49,.41));
      float flood=.42*exp(-dot(spill,spill));
      float hotspot=1.24*exp(-dot(core,core));
      float cutoff=1.-smoothstep(.055,.22,q.y/z);
      return headlamp*(flood+hotspot)*(.24+.76*cutoff)/(1.+.0049*dot(v,v));
    }
  `;
  // MeshBasicMaterial is linear before its output conversion. The existing
  // custom terrain and skyline shaders use display RGB instead.
  function shadeMesh(shader,foliage){
    let sway='';
    if(foliage){
      sway=`
        // Keep the cached sun map independent of the frame that created it.
        if(projectionMatrix[2][3]!=0.){
          float gust=sin(position.z*.79+position.x*.41+breeze.x);
          transformed.x+=uv.y*uv.y*(breeze.y+breeze.z*gust);
        }
      `;
      shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',
        '#include <color_vertex>\n vColor.rgb*=mix(vec3(.59,.64,.7),vec3(1.16,1.1,1.),smoothstep(0.,.63,uv.y));');
    }
    shader.vertexShader='varying vec3 lampView; uniform vec3 breeze;\n'+shader.vertexShader
      .replace('#include <project_vertex>',sway+'\n#include <project_vertex>\n lampView=mvPosition.xyz;');
    shader.fragmentShader=lamp+'\nuniform vec3 lighting;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'outgoingLight*=lighting+vec3(.94,.99,1.)*lampPower();\n#include <opaque_fragment>');
  }

  // Shared by both terrain revisions. Position/texcoords and the shadow
  // lookup stay in the original unbent strip. Light and mist use bent metres.
  const terrain=`
        vec3 norm=normalize(cross(dFdx(pos),dFdy(pos)));if(norm.y<0.)norm*=-1.;
        float occ=texture2D(canopy,vec2((p.x+.32*p.y)*.055,p.y*.044)).r;
        float shadow=(1.-occ)*cover*.52;
        if(conditions.z>.01)shadow=max(shadow,shadeAt(pos));
        float shelter=0.;
        if(inside(14395.,14433.,d)>.5)shelter=.68;
        if(inside(15576.,15591.,d)>.5)shelter=smoothstep(15577.,15591.,d)*.92;
        shadow=max(shadow*conditions.z,shelter);
        float diffuse=mix(.954,.84+.135*sunDirection.w+.196*dot(norm,sunDirection.xyz),conditions.z);
        vec3 light=sqrt(lighting)*diffuse*mix(vec3(1.),vec3(.504,.541,.66),shadow);
        float lamp=lampPower();
        light=sqrt(light*light+lamp*vec3(.93,.99,1.));
        float damp=conditions.y*(1.-step(10.5,mat));
        vec3 sheen=vec3(0.);
        if(damp>.001){
          // Saturated loam darkens even where there is no standing water.
          // Shallow pockets follow the world-space tire grooves. Reflections
          // brighten at grazing angles, with a small, broken headlamp glint.
          float hard=max(inside(1.5,2.5,mat),max(inside(3.5,6.5,mat),step(9.5,mat)));
          float puddle=smoothstep(.009,.148,n*.6+n2*.55+noise.r*.192+.085*bare+detail*.08+.064*hard);
          float film=damp*(1.-.91*grass)*(1.-smoothstep(12.,39.,dist));
          float grazing=pow(1.-clamp(abs(lampView.y)/max(1.,dist),0.,1.),3.);
          float reflection=film*(.15+.85*puddle)*(.18+.74*grazing);
          ground*=1.-damp*(.118+.16*(1.-grass))-.27*puddle*film;
          float ripples=.81+.16*sin(p.y*27.+windPhase+noise.g*17.+n*13.)+.78*detail;
          sheen=reflection*ripples*(air*.71+vec3(.36,.395,.43)*lamp);
        }
        ground=ground*light+sheen;
        float mist=conditions.x*dist;
        float fog=1.-exp(-mist*mist);
        gl_FragColor=vec4(mix(ground,air,fog),1.);
  `;

  // View ray and the measured terrain silhouette are supplied by horizon.js.
  const skyUniforms=`
    uniform vec3 zenith,lighting;
    uniform vec4 skyLight; // daylight, cloud cover, sunset strength, fog
    uniform vec2 drift;
    uniform sampler2D vapour;
    float starSeed(vec2 p){
      vec3 q=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
      q+=dot(q,q.yzx+19.19);
      return fract((q.x+q.y)*q.z);
    }
  `;
  const sky=`
      float day=skyLight.x, cover=skyLight.y, dusk=skyLight.z, fog=skyLight.w;
      float altitude=clamp(slope,0.,1.);
      float lightCos=dot(normalize(ray),sunDirection.xyz);
      float disc=max(0.,lightCos), clear=1.-cover;
      float horizonGlow=pow(disc,5.)*dusk*clear;
      float sunUp=smoothstep(-.028,.016,sunDirection.y);
      vec3 haze=air+vec3(.197,.083,.042)*horizonGlow;
      vec3 col=mix(haze,zenith,1.-exp(-3.27*altitude));
      // Project clouds on a horizontal plane in compass coordinates. Wind
      // drift is fixed in that space, even when the camera rounds a bend.
      float bearing=lon*6.283185307;
      vec2 radial=vec2(sin(bearing),cos(bearing));
      vec2 plane=radial*.119/max(.059,altitude+.04);
      float high=texture2D(vapour,plane*.8-drift*.53).r;
      float deck=texture2D(vapour,plane*1.5-drift).r;
      float tuft=texture2D(vapour,plane*5.7-drift*3.8).r;
      float cloud=high*.25+deck*.56+tuft*.19;
      float mask=smoothstep(.542-.32*cover,.723-.147*cover,cloud);
      float cloudHeight=smoothstep(.003,.24,altitude);
      vec3 overcast=mix(air,zenith,.56+cloudHeight*.29);
      vec3 cloudColor=mix(vec3(.996,.984,.932)*day+zenith*.17,
        overcast*(1.35-.704*cloud),cover);
      cloudColor+=vec3(.281,.096,.028)*horizonGlow;
      col=mix(col,cloudColor,mask*cloudHeight*(1.-.8*fog));
      if(day<.5 && clear>.1){
        vec2 cell=vec2(lon*1200.,atan(slope)*191.);
        vec2 center=fract(cell)-.5;
        float rnd=starSeed(vec2(mod(floor(cell.x),1200.),floor(cell.y)));
        float star=step(.982,rnd)*(1.-smoothstep(.03,.24,length(center)));
        col+=vec3(.68,.808,.98)*star*(1.-2.*day)*clear*(1.-mask)*cloudHeight;
      }
      vec3 amber=mix(vec3(.98,.96,.794),vec3(1.,.648,.29),sunDirection.w);
      float through=sunUp*(1.-.98*cover)*(1.-.84*mask);
      col+=amber*(.323*pow(disc,18.)+.488*pow(disc,349.))*through;
      col=mix(col,vec3(1.,.993,.887),smoothstep(.999903,.999974,disc)*through);
      float rise=ridge-slope;
      vec4 roofs=texture2D(city,vec2(lon*2.,clamp(.13+rise*7.6,.003,.996)));
      vec3 hills=mix(vec3(.6,.659,.651),vec3(.682,.652,.543),clamp(rise*9.,0.,1.));
      float density=clamp(.23+1.8*ridge,.22,.58);
      float clarity=(1.-.93*fog)*(1.-.37*cover);
      // The city texture ends below the ridge. Blend it out before the
      // last texel, especially on steep descents into a nearby hollow.
      roofs.a*=1.-smoothstep(.075,.113,rise);
      vec3 hill=mix(air,hills*sqrt(lighting),clarity*.64);
      hill=mix(hill,air,smoothstep(.088,.24,rise));
      col=mix(col,hill,smoothstep(-.002,.002,rise));
      col=mix(col,mix(air,roofs.rgb*sqrt(lighting),clarity*(density+.22)),roofs.a*smoothstep(-.027,.023,rise));
      gl_FragColor=vec4(col,1.);
  `;

  // One transparent, depth-tested draw. Each streak is a falling segment
  // at a real depth. Camera movement contributes to its apparent velocity.
  function rainField(T,world,small){
    const count=small?460:990, seeds=new Float32Array(count*6);
    let state=517;
    const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<seeds.length;i+=6){
      seeds[i]=seeds[i+3]=random();seeds[i+1]=seeds[i+4]=random();
      seeds[i+2]=seeds[i+5]=random();
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(seeds,3));
    const u={fall:{value:new T.Vector4()},stream:{value:0}};
    const mat=new T.ShaderMaterial({
      uniforms:u,transparent:true,depthTest:true,depthWrite:false,
      vertexShader:`
        uniform vec4 fall; uniform float stream;
        varying float alpha;
        void main(){
          float end=mod(float(gl_VertexID),2.);
          float base=1.3+15.8*position.z;
          float height=2.36*base/projectionMatrix[1][1];
          float speed=7.2+position.z*1.54;
          // Age wraps only at the ends of a fall. A turn only redirects
          // a short streak, never hours of accumulated lateral drift.
          float age=fract(position.y+fall.x*speed/height)-.5;
          vec3 velocity=mat3(viewMatrix)*vec3(fall.y,-speed,fall.z);
          vec3 p=vec3((position.x-.5)*2.34*base/projectionMatrix[0][0],0.,-base);
          float dt=age*height/speed;
          p+=velocity*vec3(dt,dt,clamp(dt,-.38,.38));
          p+=velocity*(end-.5)*min(.019,base*.0047);
          float z=-p.z;
          float close=1.-smoothstep(2.,14.,z);
          alpha=(.15+.21*close+.07*position.y)*fall.w*(.34+.66*end);
          alpha*=smoothstep(1.2,2.,z)*(1.-smoothstep(15.,17.2,z));
          alpha*=(1.-stream*.55)*(1.-smoothstep(.38,.50,abs(age)));
          gl_Position=projectionMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        varying float alpha;
        void main(){gl_FragColor=vec4(.806,.911,.987,alpha);}
      `
    });
    const drops=new T.LineSegments(geo,mat);
    drops.frustumCulled=false;drops.renderOrder=90;drops.visible=false;world.add(drops);
    return {update(f){
      drops.visible=f.rain>.002;
      if(!drops.visible)return;
      const slow=f.reducedMotion, a=f.clock;
      // Pressure on temporal sampling at high playback rates: reduce contrast.
      u.fall.value.set(a,f.cross*.48,f.mps-f.along*.45,f.rain);
      u.stream.value=slow?1:smooth(2,14,f.speed);
    },dispose(){world.remove(drops);geo.dispose();mat.dispose()}}
  }

  function create({T,world,canvas}){
    let options, manual;
    const vapour=clouds(T),rain=rainField(T,world,canvas.clientWidth<700);
    const uniform=value=>({value});
    const u={
      sunDirection:uniform(new T.Vector4()),air:uniform(new T.Vector3()),lighting:uniform(new T.Vector3()),
      zenith:uniform(new T.Vector3()),skyLight:uniform(new T.Vector4()),drift:uniform(new T.Vector2()),
      vapour:uniform(vapour),breeze:uniform(new T.Vector3()),headlamp:uniform(0),
      conditions:uniform(new T.Vector3()),windPhase:uniform(0)
    };
    function update(d,heading,tunnel){
      const f=frame(options,manual,heading,tunnel);
      const {alt,angle,clock,cross,wind,windDir,tint}=f;
      u.sunDirection.value.set(cos(alt)*sin(angle),sin(alt),-cos(alt)*cos(angle),f.low);
      u.air.value.set(...f.air);u.zenith.value.set(...f.zenith);
      u.lighting.value.set(tint[0]**2,tint[1]**2,tint[2]**2);
      u.skyLight.value.set(f.day,f.cloud,f.dusk,f.fog);
      u.conditions.value.set(f.density,f.wet,f.direct);
      u.headlamp.value=f.beam;
      const drift=wind*clock*.00013;
      u.drift.value.set(drift*sin(windDir),drift*cos(windDir));
      const phase=clock*(1.24+.047*wind);
      const bend=clamp(wind*.015,0,.18);
      u.breeze.value.set(phase,clamp(cross*.012,-.19,.19)*(1+.22*sin(phase*.71)),f.reducedMotion?0:bend);
      u.windPhase.value=clock*3.04;
      world.fog.color.setRGB(...f.air,T.SRGBColorSpace);world.fog.density=f.density;
      rain.update(f);
      return f
    }
    return {uniforms:u,update,setConditions(value){options=value},setLight(value){manual=value},
      dispose(){rain.dispose();vapour.dispose()}}
  }
  window.LoopAtmosphere={frame,create,lamp,shadeMesh,terrain,skyUniforms,sky};
})();
