// A full turn of the local terrain seen from each 50 m station. The horizon
// follows the rider's bearing and the camera pitch and roll. The panorama
// adds an illustrative layer of distant roofs, eucalypts and marine haze.
function distantTerrain(T,world,sky,art,randomStream,season={}){
  const course=window.sceneCourse;
  const bearings=new Float32Array(120*4),r=randomStream(950443);
  const dem=new T.DataTexture(bearings,120,1,T.RGBAFormat,T.FloatType);
  dem.wrapS=T.RepeatWrapping;dem.minFilter=dem.magFilter=T.NearestFilter;
  const panorama=document.createElement('canvas');panorama.width=4096;panorama.height=256;
  const c=panorama.getContext('2d');
  const pick=a=>a[Math.floor(r()*a.length)];
  for(let i=0;i<3;i++){
    for(let x=-10;x<4106;x+=1+2*r()){
      let w=4+10*r(),y=62+49*i+Math.sin(x*.013+i)*12+14*r();
      c.fillStyle=pick(['#948d6c','#818266','#a9a473','#697464']);
      c.beginPath();c.ellipse(x,y,w,w*(.54+.48*r()),0,0,Math.PI*2);c.fill();
      c.fillRect(x-3,y+2,9,256);
      if(r()<.24){
        c.fillStyle=pick(['#c9bca2','#f5e4c5','#c8c4b5','#b3ac98']);
        c.fillRect(x,y-6,17,9);c.fillStyle=pick(['#a37756','#866750','#898789']);
        c.fillRect(x-1,y-7,19,3)
      }else if(r()<.041){
        const h=19+r()*30;
        c.drawImage(art.fanPalm,x-h*.25,y-h,h*.5,h)
      }
    }
  }
  const city=new T.CanvasTexture(panorama);
  city.flipY=false;city.wrapS=sky.wrapS=T.RepeatWrapping;
  sky.generateMipmaps=false;sky.minFilter=T.LinearFilter;
  sky.colorSpace=city.colorSpace=T.NoColorSpace;
  const uniforms={sunDirection:{value:new T.Vector4(0,1,0,-1)},air:{value:new T.Vector3(.931,.888,.796)},...season,sky:{value:sky},skyline:{value:dem},city:{value:city},direction:{value:0}};
  const mountain=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,vertexShader:`
    varying vec3 ray;
    void main(){
      ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);
      gl_Position=vec4(position.xy,.99999,1.);
    }`,
    fragmentShader:window.LoopAtmosphere.skyUniforms+`
    varying vec3 ray;uniform float direction;
    uniform vec4 sunDirection;
    uniform vec3 air;
    uniform sampler2D sky,skyline,city;
    void main(){
      float lon=(direction+atan(ray.x,-ray.z))/6.283185307;
      float slope=ray.y/max(.01,length(ray.xz));
      float t=lon*120.;
      float ridge=mix(texture2D(skyline,vec2((floor(t)+.5)/120.,.5)).r,
                      texture2D(skyline,vec2((floor(t)+1.5)/120.,.5)).r,fract(t));
      ${window.LoopAtmosphere.sky}
    }`
  }));
  mountain.renderOrder=-500;mountain.frustumCulled=false;
  world.background=null;world.add(mountain);
  return d=>{
    const u=Math.min(364.99999,d<18200?d*.02:364+(d-18200)/(course.total-18200)),i=Math.floor(u);
    for(let k=0;k<120;k++){
      const ray=course.lerp(SKYLINE[i][k],SKYLINE[i+1][k],u-i);
      bearings[k*4]=course.lerp(ray,SKYLINE[0][k],layout.ramp(course.total-18,course.total,d))
    }
    uniforms.direction.value=layout.heading(d);dem.needsUpdate=true
  }
}
