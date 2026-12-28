// Distances always belong to this illustration. All deltas use unaccelerated clocks.
(function(){
  const clock=s=>{
    const t=Math.round(Math.abs(s));
    return (t>=3600?Math.floor(t/3600)+':':'')+String(Math.floor(t/60)%60).padStart(2,'0')+':'+String(t%60).padStart(2,'0')
  };
  const delta=(s,finish=false)=>s==null?'Gap in GPS':s===0||(!finish&&Math.abs(s)<.5)?'Even':
    (finish&&Math.abs(s)<1?'<1s':clock(s))+(s<0?' ahead':' behind');
  function targetPace(base,duration){
    if(!Number.isFinite(duration)||duration<=0)return null;
    const ratio=duration/base.duration;
    return {duration,ratio,timeAt:d=>base.timeAt(d)*ratio,atTime(t){
      const sample=base.atTime(t/ratio);
      return {...sample,mps:sample.mps/ratio}
    }}
  }
  const valid=(pace,d)=>!(pace.activity||pace).uncertain?.some(([a,b])=>d>=a&&d<=b);
  function gap(actual,target,d,t,total){
    if(!target||!valid(actual,d)||!valid(target,d))return null;
    return d>=total?t-target.duration:t-target.timeAt(d)
  }
  function splits(course,actual,target){
    const end=(pace,d)=>d>=course.total?pace.duration:pace.timeAt(d);
    return course.stages.map((s,i)=>{
      const to=course.stages[i+1]?.d??course.total;
      function duration(p){
        if(!p||(p.activity||p).uncertain?.some(([a,b])=>a<=to&&b>=s.d))return null;
        return end(p,to)-end(p,s.d)
      }
      const seconds=duration(actual),other=duration(target);
      return {i,start:s.d,to,name:s.name,seconds,other,gap:seconds!=null&&other!=null?seconds-other:null}
    })
  }
  // Recalculate the 0.25 mi look-ahead in short distance steps. This is
  // an elevation cue, never a turn instruction or a hazard assessment.
  function look(course,d){
    const next=course.stages[course.chapter(d).i+1],end=Math.min(course.total,d+402.336);
    let gain=0,loss=0,old=course.elev(d);
    const hs=[old];
    for(let i=1;i<=24;i++){
      const h=course.elev(d+(end-d)*i/24);
      hs.push(h);gain+=Math.max(h-old,0);loss+=Math.max(old-h,0);old=h
    }
    const lo=Math.min(...hs),height=Math.max(12,Math.max(...hs)-lo);
    const points=hs.map((x,i)=>(i*3)+','+(24-20*(x-lo)/height).toFixed(1)).join(' ');
    const remain=(next?.d??course.total)-d;
    return {name:next?.name||'Finish',remain,points,up:gain>=loss,feet:Math.round(Math.max(gain,loss)*3.28084),span:end-d}
  }
  function chapterStart(hash,course){
    const i=Number(new URLSearchParams(hash.replace(/^#/,'')).get('chapter'));
    return Number.isInteger(i)&&i>0&&i<=course.stages.length?course.stages[i-1].d:0
  }
  window.LoopGuide={look,chapterStart,targetPace,clock,delta,gap,splits}
})();
