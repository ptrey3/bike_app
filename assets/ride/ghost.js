// Fullerton Loop · comparison rider. All coordinates are metres. No animation
// timers here: both wheels and the crank advance by replayed distance.
(function () {
  'use strict';
  const {PI, sin, cos, hypot, max, min, abs, sqrt} = Math;
  const clamp = (x,a,b) => max(a,min(b,x));
  function fade(a,b,x) {
    const t=clamp((x-a)/(b-a),0,1);
    return t*t*(3-2*t);
  }

  function sample(pace,elapsed,d,course,kind='ride') {
    if (!pace || typeof pace.atTime!=='function' || !Number.isFinite(pace.duration) ||
        pace.duration<=0 || !Number.isFinite(elapsed) || elapsed<0 ||
        !Number.isFinite(d) || !course || d<0 || d>course.total+1e-5 || typeof course.toScene!=='function') return null;
    const finished=elapsed>=pace.duration;
    const point=pace.atTime(min(elapsed,pace.duration));
    if (!point || point.gap || point.uncertain || !Number.isFinite(point.d) ||
        point.d<0 || point.d>course.total+1e-5) return null;
    const station=min(course.total,point.d);
    // Check both locations. In a GPS hole there may be a time reading but
    // there is no defensible on-trail position or same-station delta.
    const holes=pace.activity?.uncertain || pace.uncertain;
    if (holes?.some(([a,b])=>(station>=a && station<=b) || (d>=a && d<=b))) return null;
    const sceneD=course.toScene(station);
    if (!Number.isFinite(sceneD)) return null;
    return {d:station,sceneD,gap:station-d,finished,kind:kind==='goal'?'goal':'ride',
      mps:!finished && Number.isFinite(point.mps) ? max(0,point.mps) : 0};
  }

  const wheelR=.367, halfBase=.58, crankY=.323, crankZ=.14;
  const hipY=1.056, hipZ=.3, thigh=.433, shin=.429;
  const cadence=(g,quiet)=>quiet ? .84 : 2*PI*g.d/5.25;
  // Stay inside the trail's width. A narrow lateral line at close range
  // also keeps a near pass readable in portrait. Never alter progress.
  const lane=(gap,w)=>-min(max(0,w-.39),.3+.15*fade(1.7,4.5,gap));
  const visibility=(g,z)=>g && g.gap>0 ? fade(.9,2.45,z)*(1-fade(58,94,z)) : 0;
  // Sagittal two-link solve. The foot stays on its pedal through the entire
  // stroke. A stopped/replayed position gives exactly the same knee angle.
  function leg(angle) {
    const py=crankY+.17*cos(angle), pz=crankZ-.17*sin(angle);
    const ay=py+.102, az=pz+.079;
    const dy=ay-hipY, dz=az-hipZ, len=hypot(dy,dz);
    const u=(len*len+thigh*thigh-shin*shin)/(2*len);
    const h=sqrt(max(0,thigh*thigh-u*u));
    const ky=hipY+(u*dy-h*dz)/len, kz=hipZ+(u*dz+h*dy)/len;
    return {py,pz,ky,kz,ay,az};
  }

  // All pieces share one indexed mesh, with a second depth-only draw to
  // composite the translucent silhouette once even where joints overlap.
  const navy=[0x102254,0x341839], mid=[0x075c9c,0xa73e35], teal=[0x2af5ed,0xffc34e],
    light=[0xcaffff,0xfff6cf], dark=[0x0c1637,0x251730], blue=[0x158ac0,0xe36f23],
    coral=[0xff386b,0xff386b];
  const RIG=12;
  function geometry(T) {
    const pos=[],norm=[],rgb=[],goal=[],joint=[],index=[];
    const V=(...p)=>new T.Vector3(...p), axis=V(0,1,0);
    const channels=h=>[(h>>16)/255,((h>>8)&255)/255,(h&255)/255];
    function part(geo,tint,bone=0) {
      const {position,normal}=geo.attributes, base=pos.length/3;
      pos.push(...position.array); norm.push(...normal.array);
      const a=channels(tint[0]),b=channels(tint[1]);
      for(let i=0;i<position.count;i++) { rgb.push(...a);goal.push(...b);joint.push(bone); }
      for(const i of geo.index.array) index.push(i+base);
      geo.dispose();
    }
    function oval(p,r,color,bone=0,angle=0) {
      part(new T.SphereGeometry(1,12,8).scale(...r).rotateX(angle).translate(...p),color,bone);
    }
    function rod(a,b,r,color,bone=0,r2=r) {
      const from=V(...a),to=V(...b),dir=to.clone().sub(from);
      const g=new T.CylinderGeometry(r2,r,dir.length(),8);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(axis,dir.normalize()));
      part(g.translate(...from.lerp(to,.5).toArray()),color,bone);
    }

    // Hardtail frame, rear triangle, forks, flat bar, grips and saddle.
    const bb=[0,crankY,crankZ], seat=[0,.972,.337], head=[0,.862,-.39];
    rod(bb,head,.034,teal);rod(bb,seat,.024,navy);
    rod([0,.765,.274],head,.024,blue);
    rod([0,.716,-.453],[0,.989,-.369],.034,navy);
    rod([0,.986,-.369],[0,1.01,-.491],.019,navy);
    rod([-.364,1.01,-.491],[.364,1.01,-.491],.016,teal);
    oval(seat,[.091,.033,.14],dark);
    rod([-.055,.892,.354],[.055,.892,.354],.018,coral);
    for (const side of [-1,1]) {
      const p=[.073*side,wheelR,halfBase];
      rod(p,bb,.016,teal);rod(p,[0,.745,.277],.016,light);
      rod([.061*side,wheelR,-halfBase],[.061*side,.781,-.431],.021,blue);
      rod([.061*side,.525,-.523],[.061*side,.727,-.454],.023,light);
      rod([side*.249,1.01,-.491],[side*.373,1.01,-.491],.023,dark);
    }
    // Drive-side single chainring and rear cassette.
    part(new T.TorusGeometry(.077,.009,5,20).rotateY(PI/2).translate(.057,crankY,crankZ),navy);
    rod([.043,wheelR,halfBase],[.068,wheelR,halfBase],.058,mid,0,.034);
    for(const sign of [-1,1])rod([.056,crankY+sign*.077,crankZ],[.056,wheelR+sign*.048,halfBase],.005,navy);
    for (const wheel of [1,2]) {
      const ring=(radius,tube,color)=>part(
        new T.TorusGeometry(radius,tube,7,36).rotateY(PI/2),color,wheel);
      ring(wheelR-.032,.032,dark); ring(wheelR-.061,.011,teal);
      rod([-.079,0,0],[.079,0,0],.026,light,wheel);
      for(let i=0;i<12;i++) {
        const t=i*PI/6;
        rod([i%2?.029:-.029,0,0],[0,.307*cos(t),.307*sin(t)],.0032,blue,wheel);
      }
      for(const k of [1,-1])rod([0,.22*k,0],[0,.292*k,0],.013,light,wheel);
    }
    // Sculpted bibs, inclined jersey, reflective stripe, shoulders, collar,
    // vented helmet and a pair of bent arms tucked over the bars.
    oval([0,1.047,.283],[.159,.114,.137],navy);
    // Elliptical cross sections normal to the spine. The two folded bands
    // wrap all the way around the jersey without floating above the fabric.
    const rings=[
      // position, half width, depth, fold, panel above this ring
      [-.038,.112,.094,0,navy],[.045,.161,.137,0,navy],
      [.099,.163,.139,0,mid],[.136,.159,.139,0,blue],
      [.215,.158,.134,0,blue],[.319,.185,.145,.061,light],
      [.351,.191,.148,.061,mid],[.376,.197,.148,.061,teal],
      [.420,.207,.142,.061,teal],[.48,.224,.131,0,teal],
      [.524,.21,.114,0,teal],[.574,.101,.089,0,navy],[.593,.07,.068,0,navy]
    ];
    const segments=20;
    for(let j=1;j<rings.length;j++) {
      const p=[],indices=[],normal=[];
      for(const [u,w,h,fold] of [rings[j-1],rings[j]]) {
        for(let i=0;i<segments;i++) {
          const a=2*PI*i/segments, x=sin(a), z=cos(a);
          p.push(w*x,u-fold*max(0,1-abs(x)*1.17)*max(0,z),h*z);
          normal.push(...V(x/w,0,z/h).normalize().toArray());
        }
      }
      for(let i=0;i<segments;i++) {
        const k=(i+1)%segments;
        indices.push(i,k,k+segments,i,k+segments,i+segments);
      }
      const panel=new T.BufferGeometry();
      panel.setAttribute('position',new T.Float32BufferAttribute(p,3));
      panel.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
      panel.setIndex(indices);
      part(panel.rotateX(-1.027).translate(0,1.061,.296),rings[j-1][4],3);
    }
    rod([0,1.331,-.146],[0,1.429,-.261],.076,navy,3);
    oval([0,1.444,-.315],[.104,.14,.123],mid,3,-.21);
    oval([0,1.516,-.317],[.135,.106,.168],navy,3,-.17);
    oval([0,1.551,-.31],[.142,.105,.181],light,3,-.13);
    oval([0,1.533,-.438],[.141,.018,.108],teal,3,.12);
    for(const x of [-.08,0,.08])oval([x,1.594,-.30],[.021,.069,.15],mid,3,-.1);
    rod([-.061,1.492,-.178],[.061,1.492,-.178],.014,coral,3);
    for(const sign of [-1,1]) {
      const arm=[sign*.176,1.325,-.133],elbow=[sign*.325,1.156,-.205];
      const hand=[sign*.311,1.013,-.485];
      oval(arm,[.086,.085,.099],teal,3);
      rod(arm,[sign*.274,1.215,-.18],.081,teal,3,.064);
      rod([sign*.268,1.22,-.178],elbow,.065,navy,3,.055);
      oval(elbow,[.053,.06,.056],blue,3);
      rod(elbow,hand,.055,blue,3,.034);
      oval(hand,[.052,.047,.063],navy);
      const k=sign<0?4:8;
      rod([0,0,0],[0,.329,0],.093,navy,k,.072);
      rod([0,.313,0],[0,.35,0],.074,teal,k,.072);
      rod([0,.348,0],[0,thigh,0],.069,mid,k,.059);
      oval([0,thigh,0],[.062,.065,.061],mid,k);
      rod([0,0,0],[0,.127,0],.054,blue,k+1,.061);
      rod([0,.125,0],[0,.278,0],.061,blue,k+1,.039);
      rod([0,.274,0],[0,shin,0],.047,light,k+1,.036);
      rod([0,.298,0],[0,.319,0],.047,teal,k+1);
      oval([0,.052,.012],[.061,.054,.133],navy,k+2);
      oval([0,.027,.012],[.063,.026,.138],teal,k+2);
      oval([0,.064,.111],[.056,.044,.04],light,k+2);
      rod([-.067,0,0],[.067,0,0],.018,dark,k+2);
      rod([0,0,0],[0,.17,0],.016,teal,k+3);
    }
    const g=new T.BufferGeometry();
    for(const [name,arr] of Object.entries({position:pos,normal:norm,rideTint:rgb,goalTint:goal,joint}))
      g.setAttribute(name,new T.Float32BufferAttribute(arr,name==='joint'?1:3));
    g.setIndex(index);g.boundingSphere=new T.Sphere(V(0,.84,0),1.43);
    return g;
  }

  function create({T,world,layout,centre,level,width,course}) {
    const root=new T.Group(), rig=Array.from({length:RIG},()=>new T.Matrix4());
    root.name='Comparison cyclist';root.visible=false;world.add(root);
    const uniforms={pose:{value:rig},goal:{value:0},alpha:{value:0}};
    const vertexShader=`
      attribute vec3 rideTint,goalTint;
      attribute float joint;
      uniform mat4 pose[12];
      uniform float goal;
      varying vec3 tint,norm;
      void main(){
        mat4 bone=pose[int(joint)];
        norm=normalMatrix*mat3(bone)*normal;
        tint=mix(rideTint,goalTint,goal);
        gl_Position=projectionMatrix*modelViewMatrix*bone*vec4(position,1.);
      }`;
    const bike=geometry(T);
    const pass=(depth,fragmentShader)=>{
      const mat=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
        transparent:true,depthWrite:depth,colorWrite:!depth,depthTest:true});
      const obj=new T.Mesh(bike,mat);
      obj.renderOrder=depth?11:12;root.add(obj);return obj;
    };
    const mask=pass(true,'void main(){gl_FragColor=vec4(0.);}');
    const rider=pass(false,`
      varying vec3 tint,norm;uniform float alpha;
      void main(){
        vec3 n=normalize(norm);
        float rim=pow(1.-clamp(n.z,0.,1.),2.);
        float lit=.84+.23*dot(n,normalize(vec3(-.44,.82,.43)));
        gl_FragColor=vec4(tint*lit+vec3(.52,.79,.88)*rim,alpha*(.76+.21*rim));
      }`);
    const shadow=new T.Mesh(new T.PlaneGeometry(.73,2.04).rotateX(-PI/2),
      new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
        vertexShader:`varying vec2 p;void main(){p=(uv-.5)*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec2 p;uniform float alpha;
        void main(){vec2 q=vec2(p.x*2.2,(abs(p.y)-.57)*4.);
          gl_FragColor=vec4(.035,.07,.12,alpha*(1.-smoothstep(.77,1.,max(abs(p.x),abs(p.y))))*(.26*exp(-dot(p,p)*2.7)+.29*exp(-dot(q,q)*2.)));}`}));
    shadow.position.y=.016;shadow.renderOrder=10;root.add(shadow);
    function pose(g,quiet) {
      const a=cadence(g,quiet), wheel=quiet ? 0 : -g.d/wheelR;
      rig[1].makeRotationX(wheel).setPosition(0,wheelR,halfBase);
      rig[2].makeRotationX(wheel).setPosition(0,wheelR,-halfBase);
      rig[3].makeTranslation(quiet ? 0 : .012*sin(a),quiet ? 0 : .006*cos(2*a),0);
      for(const side of [-1,1]) {
        const k=side<0?4:8, x=.111*side, theta=a+(side>0?PI:0);
        const {ky,kz,ay,az,py,pz}=leg(theta);
        rig[k].makeRotationX(Math.atan2(kz-hipZ,ky-hipY)).setPosition(x,hipY,hipZ);
        rig[k+1].makeRotationX(Math.atan2(az-kz,ay-ky)).setPosition(x,ky,kz);
        rig[k+2].makeTranslation(x,py,pz);
        rig[k+3].makeRotationX(-theta).setPosition(.065*side,crankY,crankZ);
      }
    }
    const ahead=new T.Vector3(),back=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3();
    const basis=new T.Matrix4(),vertical=new T.Vector3(0,1,0);
    const point=(t,v)=>v.set(centre(t)+layout.offset(t),level(t),-t+layout.offset(t,1));
    function update(g,sceneD,quiet=false) {
      root.visible=false;
      if (!g || !(g.gap>0) || !Number.isFinite(g.d)) return false;
      const t=g.sceneD ?? course.toScene(g.d);
      if (!(t>sceneD && t<sceneD+114)) return false;
      // Same deformed strip as the terrain shader, sampled AFTER layout.curve.
      // Use the local wheelbase for the tangent, accounting for station scale.
      point(t,root.position);
      const z=-sceneD-root.position.z;
      const fog=world.fog?.density||0;
      const opacity=visibility(g,z)*Math.exp(-.68*(fog*z)**2);
      if (opacity<.025) return false;
      const span=clamp(2*halfBase/point(t+1,ahead).distanceTo(point(t-1,back)),.22,1.4);
      point(t+span,ahead);point(t-span,back);
      const row=Math.floor(t), u=t-row;
      root.position.x+=lane(g.gap,(1-u)*width(row)+u*width(row+1));
      root.position.y=(ahead.y+back.y)*.5+.005;
      back.sub(ahead).normalize();
      right.crossVectors(vertical,back).normalize();up.crossVectors(back,right);
      basis.makeBasis(right,up,back);root.quaternion.setFromRotationMatrix(basis);
      const bend=layout.heading(t+2)-layout.heading(t-2);
      const lean=quiet ? 0 : clamp(bend*g.mps*g.mps/39.24,-.19,.19);
      root.rotateZ(-lean);shadow.rotation.z=lean;
      uniforms.alpha.value=opacity;uniforms.goal.value=g.kind==='goal'?1:0;
      pose(g,quiet);root.visible=true;return true;
    }
    function dispose() {
      world.remove(root);bike.dispose();shadow.geometry.dispose();
      for(const obj of [rider,mask,shadow]) obj.material.dispose();
    }
    return {update,dispose};
  }

  // Called once in the Canvas strip loop, interleaved with terrain and
  // roadside objects. Interpolate in view space before dividing by depth.
  function draw2D(c,g,A,B,u,quiet=false) {
    if(!g || !A || !B || !(u>=0 && u<=1)) return false;
    const z=A.z+u*(B.z-A.z), alpha=visibility(g,z);
    if(!(alpha>.025))return false;
    const v=u*B.z/z,s=A.s*A.z/z;
    const x=A.x+(B.x-A.x)*v,y=A.y+(B.y-A.y)*v;
    const dx=(B.x-A.x)*A.z*B.z/(z*z),dy=(B.y-A.y)*A.z*B.z/(z*z),dz=B.z-A.z;
    const offset=lane(g.gap,A.w+(B.w-A.w)*u),a=cadence(g,quiet);
    const point=([X,Y,Z])=>{
      const k=z/max(.3,z-Z*dz);
      return [x+((X+offset)*s-Z*dx)*k,y-(Y*s+Z*dy)*k];
    };
    const [ink,middle,bright,white]=g.kind==='goal'?
      ['#341839','#a73e35','#ffc34e','#fff6cf']:['#102254','#075c9c','#2af5ed','#caffff'];
    c.save();c.globalAlpha*=.81*alpha;c.lineCap='round';c.lineJoin='round';
    function line(col,w,...points){
      c.beginPath();c.moveTo(...point(points[0]));
      for(let i=1;i<points.length;i++)c.lineTo(...point(points[i]));
      c.strokeStyle=col;c.lineWidth=max(.65,w*s);c.stroke();
    }
    function oval(col,p,rx,ry){
      c.beginPath();c.ellipse(...point(p),rx*s,ry*s,0,0,2*PI);c.fillStyle=col;c.fill();
    }
    oval('#0c182d69',[0,0,0],.29,.081);
    for(const Z of [-halfBase,halfBase]) {
      const loop=[];
      for(let i=0;i<=20;i++) loop.push([0,wheelR*(1+cos(i*PI/10)),Z+wheelR*sin(i*PI/10)]);
      line(ink,.066,...loop);line(bright,.013,...loop);
    }
    const crank=[0,crankY,crankZ],bar=[0,1.01,-.491],seat=[0,.972,.337];
    line(bright,.044,[0,wheelR,-halfBase],bar,crank,seat,[0,wheelR,halfBase],crank);
    line(ink,.036,[-.366,1.01,-.491],[.366,1.01,-.491]);
    for(const side of [-1,1]) {
      const X=.111*side,{py,pz,ky,kz,ay,az}=leg(a+(side>0?PI:0));
      const knee=[X,ky,kz],foot=[X,py+.044,pz],hand=[side*.318,1.01,-.491];
      line(ink,.036,crank,foot);line(middle,.094,knee,[X,ay,az]);
      line(ink,.148,[X,hipY,hipZ],knee);
      line(white,.072,[X,ay,az],foot);oval(bright,foot,.067,.049);
      line(middle,.099,hand,[side*.328,1.15,-.22],[side*.165,1.325,-.13]);
      oval(ink,hand,.053,.05);
    }
    oval(ink,[0,1.055,.29],.177,.118);
    line(middle,.331,[0,1.112,.212],[0,1.318,-.117]);
    line(bright,.159,[-.171,1.323,-.132],[.171,1.323,-.132]);
    line(white,.032,[-.12,1.31,.04],[0,1.241,.137],[.12,1.31,.04]);
    oval(ink,[0,1.453,-.313],.113,.111);
    oval(white,[0,1.547,-.313],.143,.098);
    for(const X of [-.071,0,.071]) oval(middle,[X,1.563,-.307],.016,.058);
    oval('#ff386b',[0,.894,.341],.052,.021);
    c.restore();return true;
  }
  window.LoopGhost={sample,create,draw2D};
})();
