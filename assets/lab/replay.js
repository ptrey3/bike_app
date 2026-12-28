// Offline track replay. No requests, data persistence or telemetry.
import {metres,trackSegments} from './track-gaps.js';
const MI=1609.344,FT=3.280839895,RAD=Math.PI/180;
const valid=Number.isFinite,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const wrap=x=>((x+540)%360)-180;
function bracket(x,a,i=0,j=a.length-1){
  if(x<=a[i]||i===j)return [i,0];
  while(j-i>1){const m=(i+j)>>1;if(a[m]<=x)i=m;else j=m}
  return [i,x>=a[j]?1:clamp((x-a[i])/(a[j]-a[i]||1),0,1)];
}
function interpolate(a,b,f){
  if(f<=0)return valid(a)?a:null;
  if(f>=1)return valid(b)?b:null;
  return valid(a)&&valid(b)?lerp(a,b,f):null;
}
// Local equirectangular projection. Unwrap the date line before fitting the route.
export function buildTrace(ride){
  const p=(ride?.points||[]).filter(a=>a&&valid(a[0])&&valid(a[1])&&Math.abs(a[0])<=90&&Math.abs(a[1])<=180);
  const n=p.length;
  if(n<2)throw Error('Two or more GPS positions are needed for replay.');
  const x=new Float64Array(n),y=new Float64Array(n),d=new Float64Array(n),t=new Float64Array(n);
  const sensors=[false,false,false];
  let minX=0,minY=0,maxX=0,maxY=0,low=Infinity,high=-Infinity,last=-1,partial=false;
  let timed=Number(ride.timed)===1&&valid(p[0][3])&&valid(p[n-1][3])&&p[n-1][3]>p[0][3]&&p[0][3]>=0;
  const meters=p.every((a,i)=>valid(a[4])&&(!i||a[4]>=p[i-1][4]))&&p[n-1][4]>p[0][4];
  const sections=meters?trackSegments(p):[{first:0,last:n-1}],section=new Array(n);
  for(const part of sections)section.fill(part,part.first,part.last+1);
  const lat=p.reduce((s,a)=>s+a[0],0)/n,scale=6371000*RAD,lonScale=scale*Math.max(.0001,Math.cos(lat*RAD));
  let haveProfile=false;
  for(let i=0;i<n;i++){
    const a=p[i];
    if(i){
      x[i]=x[i-1]+wrap(a[1]-p[i-1][1])*lonScale;
      y[i]=(p[0][0]-a[0])*scale;
      d[i]=meters?a[4]-p[0][4]:d[i-1]+metres(p[i-1],a);
      minX=Math.min(minX,x[i]);minY=Math.min(minY,y[i]);maxX=Math.max(maxX,x[i]);maxY=Math.max(maxY,y[i]);
    }
    if(valid(a[2])){
      low=Math.min(low,a[2]);high=Math.max(high,a[2]);
      if(i>section[i].first&&valid(p[i-1][2]))haveProfile=true;
    }
    for(let j=0;j<3;j++)if(valid(a[j+5]))sensors[j]=true;
    if(timed&&valid(a[3])){
      if(last>=0&&a[3]<t[last])timed=false;
      t[i]=a[3];
      if(last>=0&&last+1<i){
        partial=true;const size=d[i]-d[last];
        for(let k=last+1;k<i;k++){
          const f=size?(d[k]-d[last])/size:(k-last)/(i-last);
          t[k]=lerp(t[last],t[i],f);
        }
      }
      last=i;
    }
  }
  if(!(d[n-1]>0)||(!maxX&&!maxY&&!minX&&!minY))throw Error('This track has no measurable GPS movement.');
  const axis=timed?t:d;
  const end=timed&&valid(ride.elapsed)?Math.max(t[n-1],ride.elapsed):axis[n-1];
  return {p,n,d,t,x,y,minX,maxX,minY,maxY,low,high,axis,end,timed,partial:partial&&timed,sensors,haveProfile,section,gaps:sections.length-1};
}
function atHeight(m,d,{first,last}){
  if(first===last)return m.p[first][2];
  const [i,f]=bracket(d,m.d,first,last);
  return interpolate(m.p[i][2],m.p[i+1][2],f);
}
export function sampleTrace(m,value){
  const v=clamp(valid(value)?value:0,0,m.end),[i,f]=bracket(v,m.axis),j=i+1;
  // A timed gap advances the clock only. Hold position until the next fix.
  const split=m.section[i]!==m.section[j],gap=split&&f>0&&f<1,position=gap?0:f;
  const d=lerp(m.d[i],m.d[j],position),x=lerp(m.x[i],m.x[j],position),y=lerp(m.y[i],m.y[j],position);
  const a=m.p[i],b=m.p[j],z=gap?null:interpolate(a[2],b[2],f),before=v<m.axis[0],after=v>m.axis[m.n-1];
  const dt=m.t[j]-m.t[i],ds=m.d[j]-m.d[i];
  const observed=m.timed&&!split&&valid(a[3])&&valid(b[3])&&dt>0&&!before&&!after;
  const mph=observed?ds/dt*3600/MI:null;
  const part=m.section[f>=1?j:i];
  const left=Math.max(m.d[part.first],d-25),right=Math.min(m.d[part.last],d+25);
  const lo=atHeight(m,left,part),hi=atHeight(m,right,part);
  const grade=valid(z)&&valid(lo)&&valid(hi)&&right-left>=2?100*(hi-lo)/(right-left):null;
  // Device channels retain actual sample values. Never fill absent readings
  // with zeros, or carry values beyond the recorded part of a timed file.
  const row=f>=1?b:a;
  const channels=[5,6,7].map(k=>!gap&&!before&&!after&&valid(row[k])?row[k]:null);
  return {v,i,f,d,x,y,z,grade,mph,channels,gap,stopped:observed&&ds===0,elapsed:m.timed?v:null};
}
function clock(s){
  const t=Math.floor(s),h=Math.floor(t/3600),m=Math.floor(t/60)%60;
  return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(t%60).padStart(2,'0');
}
const miles=m=>(m/MI).toFixed(m<160.9344?3:2);
const lime='#d1fc46',light='#b5c2be',bg='#101817';
const labelDistance=m=>m>=MI*.1?miles(m)+' mi':Math.round(m*FT)+' ft';
const icons={
 play:'<path d="M7 4.6c0-.8 1-1.3 1.6-.9L21 11.1c.7.4.7 1.4 0 1.8L8.6 20.3c-.6.4-1.6-.1-1.6-.9z"/>',
 pause:'<rect x="5" y="4" width="5" height="16" rx="1"/><rect x="14" y="4" width="5" height="16" rx="1"/>',
 restart:'<path d="M4 6v5h5M4.5 11a7.7 7.7 0 1 1 1.8 6.3" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>'
};
const scaleOf=n=>{
  const v=n*FT<528?FT:1/MI;
  const major=10**Math.floor(Math.log10(n*v));
  const a=major*(n*v>=5*major?5:n*v>=2*major?2:1);
  return {length:a/v,text:Number(a.toPrecision(2))+(v===FT?' ft':' mi')};
};
function line(c,x,y,X,Y,col,width=1){
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=col;c.lineWidth=width;c.stroke()
}
function circle(c,x,y,r,fill){
  c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
}
function configure(canvas,dpr){
  const w=Math.max(1,Math.round(canvas.clientWidth)),h=Math.max(1,Math.round(canvas.clientHeight));
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
  const c=canvas.getContext('2d');
  c.setTransform(dpr,0,0,dpr,0,0);
  return {c,w,h}
}
function drawMap(m,base,overlay,dpr){
  const {c,w,h}=configure(base,dpr),active=configure(overlay,dpr).c;
  const L=24,T=47,bottom=32,zoom=Math.max(.000001,Math.min(Math.max(1,w-2*L)/(m.maxX-m.minX||.001),Math.max(1,h-T-bottom)/(m.maxY-m.minY||.001)));
  const ox=w/2-(m.maxX+m.minX)*zoom/2,oy=(h+T-bottom)/2-(m.maxY+m.minY)*zoom/2;
  const sx=x=>ox+x*zoom,sy=y=>oy+y*zoom;
  const tint=c.createRadialGradient(w*.45,h*.46,0,w*.5,h*.4,Math.max(w,h)*.67);
  tint.addColorStop(0,'#213831');tint.addColorStop(1,'#101b19');
  c.fillStyle=tint;c.fillRect(0,0,w,h);
  const scale=scaleOf(Math.min(88,w*.256)/zoom),step=scale.length*zoom;
  // The reference grid uses the same local metric scale as the trace.
  for(let x=ox%step;x<=w;x+=step)line(c,x,0,x,h,'#91bca013');
  for(let y=oy%step;y<=h;y+=step)line(c,0,y,w,y,'#91bca013');
  c.font='600 12px Inter, sans-serif';c.fillStyle=light;c.textAlign='center';
  c.fillText('N',w-23,22);
  c.beginPath();c.moveTo(w-23,27);c.lineTo(w-17,44);c.lineTo(w-23,41);c.lineTo(w-29,44);c.closePath();
  c.fillStyle=light;c.fill();
  c.fillStyle='#56726b';c.beginPath();c.moveTo(w-23,27);c.lineTo(w-23,41);c.lineTo(w-17,44);c.fill();
  c.textAlign='left';c.fillStyle=light;c.fillText(scale.text,15,h-19);
  line(c,16,h-11,16+step,h-11,light,1.5);
  for(let x of [16,16+step])line(c,x,h-15,x,h-10,light,1.5);
  const nodes=[0];
  // Keep the full telemetry array. Only simplify subpixel trace segments.
  let last=0;
  for(let i=1;i<m.n-1;i++){
    const dx=m.x[i]-m.x[last],dy=m.y[i]-m.y[last];
    if(m.section[i].first===i||m.section[i].last===i||(dx*dx+dy*dy)*zoom*zoom>=.65){nodes.push(i);last=i}
  }
  nodes.push(m.n-1);
  function path(ctx,s){
    ctx.beginPath();ctx.lineCap='round';ctx.lineJoin='round';
    ctx.moveTo(sx(m.x[0]),sy(m.y[0]));
    for(let i=1;i<nodes.length;i++){
      const j=nodes[i];if(s&&j>s.i)break;
      if(m.section[j].first===j)ctx.moveTo(sx(m.x[j]),sy(m.y[j]));
      else ctx.lineTo(sx(m.x[j]),sy(m.y[j]));
    }
    if(s&&m.section[s.i].last!==s.i)ctx.lineTo(sx(s.x),sy(s.y));
  }
  function stroke(ctx,col,size){ctx.strokeStyle=col;ctx.lineWidth=size;ctx.stroke()}
  path(c);stroke(c,'#091410c9',7.5);stroke(c,'#96b1a8',3.3);
  const ax=sx(m.x[0]),ay=sy(m.y[0]),bx=sx(m.x[m.n-1]),by=sy(m.y[m.n-1]);
  function draw(s){
    active.clearRect(0,0,w,h);path(active,s);stroke(active,'#4d620eb3',5.8);stroke(active,lime,3.5);
    circle(active,ax,ay,5.5,bg);circle(active,ax,ay,3.7,light);
    if(Math.hypot(ax-bx,ay-by)>11){
      active.fillStyle=bg;active.fillRect(bx-5,by-5,10,10);active.fillStyle='#fafdf7';
      active.fillRect(bx-4,by-4,8,8);active.fillStyle=bg;active.fillRect(bx-4,by-4,4,4);active.fillRect(bx,by,4,4)
    }
    const x=sx(s.x),y=sy(s.y);
    circle(active,x,y,16,'#d1fc4633');circle(active,x,y,9,'#09160f');circle(active,x,y,7,lime);circle(active,x,y,3.25,'#273517');
  }
  function seek(x,y,current){
    let best=32*32,v=null;
    for(let j=1;j<m.n;j++){
      if(m.section[j].first===j)continue;
      const u=sx(m.x[j-1]),w=sy(m.y[j-1]),dx=sx(m.x[j])-u,dy=sy(m.y[j])-w;
      const den=dx*dx+dy*dy;
      const f=den?clamp(((x-u)*dx+(y-w)*dy)/den,0,1):0;
      const dist=(x-u-f*dx)**2+(y-w-f*dy)**2;
      const candidate=lerp(m.axis[j-1],m.axis[j],f);
      if(dist<best-.01||(Math.abs(dist-best)<.01&&v!==null&&Math.abs(candidate-current)<Math.abs(v-current))){
        best=dist;v=candidate;
      }
    }
    return v
  }
  return {draw,seek}
}
function drawChart(m,base,overlay,dpr){
  const {c,w,h}=configure(base,dpr),active=configure(overlay,dpr).c;
  const X=v=>v/m.end*w,Y=z=>m.high===m.low?h*.5:9+(h-18)*(m.high-z)/(m.high-m.low);
  for(const f of [.25,.50,.75])line(c,w*f,0,w*f,h,'#45615a59');
  for(const f of [0,.5,1])line(c,0,9+f*(h-18),w,9+f*(h-18),'#44605a57');
  if(m.haveProfile){
    const fill=c.createLinearGradient(0,0,0,h);
    fill.addColorStop(0,'#90b3a667');fill.addColorStop(1,'#6085791c');
    let start=-1;
    for(let i=0;i<=m.n;i++){
      const height=i<m.n&&valid(m.p[i][2]);
      if(start>=0&&(!height||m.section[i].first===i)){
        c.lineWidth=1.8;c.strokeStyle='#a1bcb3';c.lineJoin='round';c.stroke();
        c.lineTo(X(m.axis[i-1]),h);c.lineTo(X(m.axis[start]),h);c.closePath();c.fillStyle=fill;c.fill();start=-1;
      }
      if(height){
        if(start<0){start=i;c.beginPath();c.moveTo(X(m.axis[i]),Y(m.p[i][2]))}
        else c.lineTo(X(m.axis[i]),Y(m.p[i][2]));
      }
    }
  }
  // Cache the recolored profile. Each animation frame needs one cropped copy.
  const color=document.createElement('canvas');color.width=base.width;color.height=base.height;
  const ctx=color.getContext('2d');ctx.drawImage(base,0,0);ctx.globalCompositeOperation='source-in';
  ctx.fillStyle=lime;ctx.fillRect(0,0,color.width,color.height);
  return s=>{
    const x=X(s.v),edge=clamp(x,1,Math.max(1,w-1));
    active.clearRect(0,0,w,h);
    if(x>0)active.drawImage(color,0,0,color.width*x/w,color.height,0,0,x,h);
    line(active,0,h-1,w,h-1,'#53736a',2);line(active,0,h-1,x,h-1,lime,2);
    line(active,edge,0,edge,h,'#ecf7cd',1.6);
    if(s.gap)return;
    const y=m.haveProfile&&valid(s.z)?Y(s.z):h-6;
    circle(active,clamp(x,5,w-5),y,5.1,bg);circle(active,clamp(x,5,w-5),y,3.7,lime)
  };
}

export function mountReplay(root,ride){
  const host=document.createElement('section');
  host.className='traceReplay';host.setAttribute('aria-label','GPS replay');
  let m;
  try{m=buildTrace(ride)}catch{
    host.textContent='Replay needs a track with at least two distinct GPS positions.';
    root.replaceChildren(host);return ()=>host.remove()
  }
  const fmt=v=>m.timed?clock(v):labelDistance(v);
  const $=name=>host.querySelector('[data-'+name+']');
  const stats=[...(m.timed?[['speed','Speed','mph']]:[]),['elevation','Elevation','ft'],['grade','Grade','%'],
    ...[['hr','Heart rate','bpm'],['power','Power','W'],['cadence','Cadence','rpm']].filter((_,i)=>m.sensors[i])];
  const rates=m.timed?[1,2,5,10,20,40,80]:[.5,1,2,4,8];
  const cover=[m.timed?(m.partial?'Gaps in timestamps are interpolated. Speed is hidden through gaps.':''):'No usable timing. Preview advances by distance without an estimated pace.',
    m.gaps?'GPS sections are shown separately. Missing links have no recorded distance.':''].filter(Boolean).join(' ');
  const metrics=stats.map(([key,name,unit])=>`<div><dt>${name}</dt><dd><span data-${key}></span> <small>${unit}</small></dd></div>`).join('');
  const routeName=m.timed?'Elapsed time':'Distance';
  host.innerHTML=`<div class="tr-map" data-map title="Select a point on the trace to jump there">
    <canvas data-background aria-hidden="true"></canvas>
    <canvas data-trace role="img" aria-label="North-up GPS track. Lime shows the completed portion."></canvas>
    <div class="tr-coordinate"><strong data-d></strong><span data-total> / ${miles(m.d[m.n-1])} mi</span></div>
    <div class="tr-status" data-state></div>
  </div>
  <div class="tr-body">
    <div class="tr-controls">
      <button type="button" data-toggle><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"></svg><span></span></button>
      <div class="tr-clock"><span data-clock></span><span data-end> / ${fmt(m.end)}</span></div>
      <select data-rate aria-label="Playback speed">${rates.map(k=>`<option value="${k}">${k}×</option>`).join('')}</select>
    </div>
    <div class="tr-chart">
      <div class="tr-label"><strong>${m.haveProfile?'Elevation':routeName}</strong><span>${m.haveProfile?
      (Math.round(m.low*FT)===Math.round(m.high*FT)?Math.round(m.low*FT)+' ft':Math.round(m.low*FT)+' – '+Math.round(m.high*FT)+' ft'):'Elevation unavailable'}</span></div>
      <div class="tr-plot" data-plot>
        <canvas data-elevation-base aria-hidden="true"></canvas>
        <canvas data-elevation-active aria-hidden="true"></canvas>
        <input type="range" data-seek min="0" max="${m.end}" step="any" value="0" aria-label="Scrub by ${routeName.toLowerCase()}">
      </div>
      <div class="tr-axis"><span>${fmt(0)}</span><span>${fmt(m.end*.5)}</span><span>${fmt(m.end)}</span></div>
    </div>
    <dl class="tr-metrics" data-count="${stats.length}">${metrics}</dl>
    ${cover?`<p class="tr-note">${cover}</p>`:''}
  </div>`;
  root.replaceChildren(host);
  const toggle=$('toggle'),icon=toggle.querySelector('svg'),caption=toggle.querySelector('span');
  const rate=$('rate'),seek=$('seek'),mapBox=$('map'),plot=$('plot');
  const fields=Object.fromEntries(stats.map(([key])=>[key,$(key)]));
  const marker=$('d'),state=$('state'),clockLabel=$('clock');
  const put=(el,value)=>{if(el&&el.textContent!==value)el.textContent=value};
  let map,chart,value=0,playing=false,frame=0,last=null,destroyed=false,drag=null,resume=false,oldButton='';
  let speed=m.timed?(m.end>=3600?20:m.end>=360?10:1):1;
  rate.value=String(speed);
  const display=(key,n,digits=0,plus=false)=>put(fields[key],!valid(n)?'—':(plus&&n>=.05?'+':'')+(Math.abs(n)<.5*10**-digits?0:n).toFixed(digits));
  function paint(){
    if(destroyed||!map)return;
    const s=sampleTrace(m,value),finished=value>=m.end;
    const button=playing?'pause':finished?'restart':'play';
    if(oldButton!==button){
      const word=playing?'Pause':finished?'Replay':value>0?'Resume':'Play';
      icon.innerHTML=icons[button];put(caption,word);toggle.setAttribute('aria-label',word+' route');oldButton=button;
    }else if(button==='play'){
      put(caption,value>0?'Resume':'Play');toggle.setAttribute('aria-label',value>0?'Resume route':'Play route')
    }
    put(marker,miles(s.d));put(clockLabel,fmt(value));
    put(state,finished?'Finished':s.gap?'GPS gap':drag!==null?'Scrubbing':!m.timed?(playing?'Distance preview':'Preview'):!playing?'Paused':s.stopped?'Recorded stop':'Playing');
    display('speed',s.mph,1);display('elevation',valid(s.z)?s.z*FT:null);
    display('grade',s.grade,1,true);
    ['hr','power','cadence'].forEach((key,i)=>display(key,s.channels[i]));
    seek.value=String(value);
    seek.setAttribute('aria-valuetext',m.timed?clock(value)+' elapsed, '+labelDistance(s.d):labelDistance(s.d));
    map.draw(s);chart(s)
  }
  function repaint(){
    if(destroyed)return;
    const dpr=clamp(window.devicePixelRatio||1,1,2);
    map=drawMap(m,$('background'),$('trace'),dpr);chart=drawChart(m,$('elevation-base'),$('elevation-active'),dpr);paint()
  }
  function tick(now){
    if(!playing||destroyed)return;
    const dt=last===null?0:Math.max(0,now-last)/1000;last=now;
    // Distance preview has a fixed screen duration, never a recorded velocity.
    value=Math.min(m.end,value+dt*speed*(m.timed?1:m.end/90));
    if(value>=m.end){playing=false;last=null;frame=0}
    paint();if(playing)frame=requestAnimationFrame(tick)
  }
  function start(){
    if(playing||destroyed)return;
    if(value>=m.end)value=0;
    playing=true;last=null;paint();frame=requestAnimationFrame(tick)
  }
  function stop(){
    playing=false;last=null;cancelAnimationFrame(frame);frame=0;paint()
  }
  function jump(v){
    if(!valid(v))return;
    value=clamp(v,0,m.end);last=null;
    if(value===m.end)stop();else paint()
  }
  toggle.onclick=()=>playing?stop():start();
  rate.onchange=()=>{speed=Number(rate.value);last=null};
  mapBox.onclick=event=>{
    const b=mapBox.getBoundingClientRect(),v=map.seek(event.clientX-b.left,event.clientY-b.top,value);
    if(v!==null)jump(v)
  };
  function scrub(event){
    const b=plot.getBoundingClientRect();
    if(b.width)jump(m.end*clamp((event.clientX-b.left)/b.width,0,1))
  }
  seek.onpointerdown=event=>{
    if(drag!==null||event.button!==0)return;
    event.preventDefault();seek.focus({preventScroll:true});
    drag=event.pointerId;resume=playing;stop();seek.setPointerCapture(drag);scrub(event)
  };
  seek.onpointermove=event=>{if(drag===event.pointerId)scrub(event)};
  function finishDrag(event){
    if(event.pointerId!==drag)return;
    if(event.type==='pointerup')scrub(event);
    drag=null;
    if(resume&&value<m.end)start();else paint();
    resume=false
  }
  seek.onpointerup=seek.onpointercancel=seek.onlostpointercapture=finishDrag;
  seek.oninput=()=>{if(drag===null)jump(Number(seek.value))};
  seek.onkeydown=event=>{
    const k=event.key,step=m.timed?(event.shiftKey?15:1):m.end*(event.shiftKey?.05:.01);
    const actions={ArrowLeft:value-step,ArrowDown:value-step,ArrowRight:value+step,ArrowUp:value+step,
      PageUp:value+m.end*.1,PageDown:value-m.end*.1,Home:0,End:m.end};
    if(k===' '){event.preventDefault();if(!event.repeat)toggle.click()}
    else if(Object.hasOwn(actions,k)){event.preventDefault();jump(actions[k])}
  };
  const onHidden=()=>{last=null};
  document.addEventListener('visibilitychange',onHidden);
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(repaint):null;
  if(observer){observer.observe(mapBox);observer.observe(plot)}
  else window.addEventListener('resize',repaint);
  repaint();
  return ()=>{
    destroyed=true;playing=false;cancelAnimationFrame(frame);observer?.disconnect();
    document.removeEventListener('visibilitychange',onHidden);window.removeEventListener('resize',repaint);
    host.remove()
  }
}
