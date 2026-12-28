// One time axis per ride. Player speed affects the clock only. The computer
// always reports underlying metres per second converted to statute mph.
function mph(mps){return (mps*3600/1609.344).toFixed(1)}
function simulatedRide(course,layout){
  const {clamp,total}=course;
  const n=Math.ceil(total),step=total/n;
  const times=new Float64Array(n+1),vel=new Float64Array(n+1);
  // Constant acceleration in each metre. Start and finish at rest without
  // dividing by zero or getting stuck on the first frame.
  for(let i=1;i<=n;i++){
    const d=i*step;
    vel[i]=i===n?0:Math.min(layout.pace(course.toScene(d)),Math.sqrt(2.14*d),Math.sqrt(.44*(total-d)));
    times[i]=times[i-1]+2*step/(vel[i]+vel[i-1])
  }
  // The example specifies the duration of the simulated lap.
  // Scale elapsed seconds and the derivative together to preserve distance.
  const duration=course.estimatedSeconds,scale=duration/times[n];
  for(let i=1;i<=n;i++){times[i]*=scale;vel[i]/=scale}
  times[n]=duration;
  function timeAt(d){
    if(d<=0)return 0;
    if(d>=total)return duration;
    const i=Math.min(n-1,Math.floor(d/step)),x=d-i*step;
    const v=Math.sqrt(Math.max(0,vel[i]**2+(vel[i+1]**2-vel[i]**2)*x/step));
    return x===0?times[i]:times[i]+2*x/(vel[i]+v)
  }
  function atTime(t){
    if(t<=0)return {d:0,mps:0};
    if(t>=duration)return {d:total,mps:0};
    let i=0,j=n;
    while(j>i+1){let k=(i+j)>>1;if(times[k]<=t)i=k;else j=k}
    const dt=t-times[i],mps=course.lerp(vel[i],vel[j],dt/(times[j]-times[i]));
    return {d:clamp(i*step+dt*(vel[i]+mps)*.5,0,total),mps}
  }
  return {atTime,timeAt,duration,kind:'EST'}
}
function recordedRide(activity,course,kind){
  return {atTime:activity.atTime,timeAt:activity.timeAt,duration:activity.duration,kind,activity}
}
