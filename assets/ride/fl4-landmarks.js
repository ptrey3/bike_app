/*
 * Two Fullerton landmarks. Load before trail.js. Inside makeTrail, after art exists:
 *   const {fireStation,officeTower}=fullertonLandmarks({point,quad,rgb,art});
 * Then once per center, in the active chunk, use measured data in this order:
 *   if (here(stationD)) fireStation(stationD,stationX,across,along,yaw,11.6);
 *   for(const [d,x,w,z,yaw,h,no] of towers) if(here(d)) officeTower(d,x,w,z,yaw,h,no);
 * Dimensions in metres, yaw radians in the (x,d) plane. Width rotates from +x
 * toward +d. The station apron faces -d at yaw 0. Tower address is optional.
 * The massing, colors, details and default scales are estimates, guided by
 * https://www.deweesdesign.com/project/6-fullerton-ca/
 * https://www.barkerpacific.com/press/ryn6r3enpsakgf5iv19n0rphsnutfu
 * https://www.loopnet.com/Listing/1400-N-Harbor-Blvd-Fullerton-CA/27548718/
 */
function fullertonLandmarks({point,quad,rgb,art}){
  const {cos,sin,min,max,abs,round}=Math;
  const shade=(col,k)=>rgb(col).map(v=>v*k);
  const q=(color,...points)=>quad('box',color,...points);
  // A handful of local type plates, generated once even when revisiting a chunk.
  function plate(text,color,width,points){
    if(!art||typeof document==='undefined')return;
    const tag='landmark-'+text;
    if(!art[tag]){
      const c=art[tag]=document.createElement('canvas');
      c.width=width;c.height=160;
      const ctx=c.getContext('2d');
      ctx.fillStyle=color;ctx.font='bold 134px Arial, sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(text,width*.5,88,width*.97);
    }
    quad(tag,0xffffff,...points);
  }
  function local(d,x,w,z,yaw,H,W,D,T){
    const [X,Y,Z]=point(x,d),c=cos(yaw),s=sin(yaw);
    const U=w/W,V=z/D,K=H/T;
    const P=(u,v,h)=>[X+u*U*c-v*V*s,Y+h*K,Z-u*U*s-v*V*c];
    const end=(u,U,v,h,H)=>[P(u,v,h),P(U,v,h),P(U,v,H),P(u,v,H)];
    const side=(u,v,V,h,H)=>[P(u,v,h),P(u,V,h),P(u,V,H),P(u,v,H)];
    function block(u,U,v,V,h,H,color){
      q(shade(color,.77-.17*s),...end(u,U,v,h,H));
      q(shade(color,.77+.17*s),...end(u,U,V,h,H));
      q(shade(color,.81-.21*c),...side(U,v,V,h,H));
      q(shade(color,.81+.21*c),...side(u,v,V,h,H));
      q(shade(color,1.08),P(u,v,H),P(U,v,H),P(U,V,H),P(u,V,H));
    }
    return {P,end,side,block};
  }

  // 32 by 34 m envelope, low domestic wing beside taller apparatus hall.
  function fireStation(d,x,w=32,z=34,yaw=0,height=11.6){
    const {P,end,side,block}=local(d,x,w,z,yaw,height,32,34,11.6);
    const plaster=0xe6d6b8,trim=0xf3e4c9,metal=0x7e7d73,glass=0x30444c;
    function gable(a,b,v,V,h,peak){
      const m=(a+b)*.5;
      for(const f of [v,V]){
        const top=P(m,f,peak);
        q(0xc8af8a,P(a,f,h),P(b,f,h),top,top);
      }
      for(const l of [a,b]){
        const u=l+(l<m?-.47:.47),k=l<m?1.04:.78;
        const pv=v-.53,pV=V+.53;
        q(shade(metal,k),P(u,pv,h),P(u,pV,h),P(m,pV,peak+.14),P(m,pv,peak+.14));
        q(0x5f392a,...side(u,pv,pV,h-.18,h));
        q(0xc8ad85,P(l,pv,h-.19),P(m,pv,peak-.05),P(m,pv,peak+.14),P(u,pv,h));
        // Raised standing seams run down both sloping metal surfaces.
        const n=max(3,round((V-v)/2.28));
        for(let j=0;j<n;j++){
          const t=v+(V-v)*(j+.5)/n;
          q(shade(metal,k*1.36),P(u,t,h+.028),P(u,t+.073,h+.028),
            P(m,t+.073,peak+.168),P(m,t,peak+.168));
        }
      }
    }
    block(-15.45,1.45,-15.72,14.8,-7,5.83,plaster);
    gable(-15.45,1.45,-15.72,14.8,5.83,7.18);
    // Raised monitor roof with a continuous clerestory.
    block(-10.33,-3.66,-15.75,14.73,6.29,8.2,trim);
    gable(-10.33,-3.66,-15.75,14.73,8.2,8.94);
    for(const u of [-10.37,-3.62]){
      q(glass,...side(u,-15.34,14.34,7.06,8.059));
      q(0x628090,...side(u+.021,-15.34,14.34,7.69,8.059));
      for(let t=-14;t<14;t+=1.76)q(trim,...side(u+.036,t,t+.094,7.06,8.059));
    }
    q(glass,...end(-9.91,-4.08,-15.79,7.4,8.06));
    for(let k=0;k<3;k++){
      const u=-14.87+5.43*k;
      q(0x46332a,...end(u,u+4.74,-15.78,-.04,4.6));
      const door=end(u+.13,u+4.61,-15.82,.01,4.44);
      if(art&&art.garage)quad('garage',0xffffff,...door);
      else{
        q(0x974033,...door);
        q(glass,...end(u+.29,u+4.42,-15.85,2.74,3.53));
      }
      q(0xffefd2,...end(u+1.92,u+2.86,-15.83,4.72,4.87));
    }
    plate('FULLERTON FIRE','#823429',1140,end(-11.12,-2.86,-15.838,4.96,5.82));
    block(.74,15.42,-11.56,16.35,-7,3.95,plaster);
    gable(.74,15.42,-11.56,16.35,3.95,5.38);
    q(0x997156,...side(15.46,-11.56,16.35,-1.1,.74));
    q(0x927e68,...side(15.46,-11.56,16.35,3.27,3.94));
    for(let k=0;k<5;k++){
      const v=-9.46+k*5.24;
      q(trim,...side(15.46,v,v+3.24,1.04,2.99));
      q(glass,...side(15.49,v+.12,v+3.12,1.16,2.87));
      q(0x708791,...side(15.5,v+.12,v+3.12,2.32,2.87));
      q(trim,...side(15.54,v+1.57,v+1.68,1.16,2.87));
    }
    q(glass,...end(7.86,14.5,-11.64,.7,3.08));
    // Rectangular hose-tower silhouette at the entrance, readable from the lane.
    block(1.31,6.36,-16.03,-10.46,-6,11.09,0xe5cfaa);
    block(1.05,6.62,-16.31,-10.14,11,11.4,0x764232);
    block(1.38,6.31,-16,-10.46,11.39,11.6,metal);
    q(glass,...end(2.56,5.14,-16.085,.06,3.02));
    block(1.72,5.98,-16.94,-15.68,3.1,3.38,metal);
    for(let k=0;k<3;k++){
      const u=1.9+1.43*k;
      q(glass,...end(u,u+.92,-16.091,9.54,10.53));
      q(glass,...side(6.42,u-17.38,u-16.47,9.54,10.53));
    }
    plate('6','#8e291e',124,end(2.67,5.03,-16.13,6.25,9.32));
    plate('6','#8e291e',124,side(6.46,-14.46,-12.1,6.25,9.32));
  }
  // The north slab has nine floors, the south seven. Recessed curtain wall behind deep white fins.
  // Nominal footprint 31 x 49 m. Height includes the rooftop service enclosure.
  function officeTower(d,x,w=31,z=49,yaw=0,height=28,address=''){
    const floors=address==="1440"?8:6,extra=(floors-6)*3.48;
    const {P,block}=local(d,x,w,z,yaw,height,w,z,28+extra);
    const a=w*.5,b=z*.5,white=0xf4f2e9,concrete=0xd3cebf;
    block(-a+.64,a-.64,-b+.64,b-.64,-10,.42,concrete);
    block(-a+1.03,a-1.03,-b+1.03,b-1.03,.34,3.97,0x273339);
    block(-a,a,-b,b,3.86,4.35,white);
    block(-a,a,-b,b,25.1+extra,25.82+extra,white);
    block(-a*.46,a*.41,-b*.41,b*.45,25.71+extra,28+extra,0xe1e0d7);
    const c=cos(yaw),s=sin(yaw);
    const main=abs(c)>abs(s)?(x*c<0?1:3):(x*s>0?2:0);
    for(let k=0;k<4;k++){
      const i=k===1||k===2?1:-1,rad=k%2?a:b,L=k%2?b:a;
      // Tangent increases left to right when viewing from outside.
      const p=(u,t,y)=>k%2?P(i*(rad+t),i*u,y):P(-i*u,i*(rad+t),y);
      const pane=(l,r,t,y,h)=>[p(l,t,y),p(r,t,y),p(r,t,h),p(l,t,h)];
      const light=.89-.165*(k%2?i*c:-i*s);
      // Stacked strips behind the white mullions, plus the glass lobby below.
      for(let j=0;j<floors;j++){
        const y=4.28+3.48*j;
        q(shade(0x263640,light*(.74+.12*j)),...pane(-L+.23,L-.23,-.286,y,y+3.48));
        q(shade(0x47606a,light),...pane(-L+.23,L-.23,-.258,y+2.21,y+3.10));
        q(0x1e272b,...pane(-L+.23,L-.23,-.242,y+3.13,y+3.46));
      }
      const count=max(5,min(24,round(2*L/2.15))),step=(2*L-.92)/count;
      for(let j=0;j<=count;j++){
        const u=-L+.46+j*step;
        const l=j===0?-L:u-step*.264,r=j===count?L:u+step*.264;
        q(shade(white,light),...pane(l,r,.014,4.29,25.17+extra));
        q(shade(white,light*.49),p(l,.014,4.29),p(l,-.31,4.29),p(l,-.31,25.17+extra),p(l,.014,25.17+extra));
        q(shade(white,light*.7),p(r,.014,4.29),p(r,-.31,4.29),p(r,-.31,25.17+extra),p(r,.014,25.17+extra));
        if(j%3===0||j===count){
          q(shade(white,light),...pane(l,r,-.06,-1.32,3.92));
          q(shade(white,light*.6),p(l,-.06,-1.32),p(l,-1.05,-1.32),p(l,-1.05,3.92),p(l,-.06,3.92));
        }
      }
      if(k!==main)continue;
      q(0x304854,...pane(-4.35,4.35,-.023,.03,3.37));
      for(let j=-4;j<=4;j+=2)q(0x9eacac,...pane(j-.061,j+.061,.042,.01,3.39));
      q(shade(white,light),...pane(-5.48,5.48,3.36,3.22,3.8));
      q(0xb3ad9f,p(-5.48,3.36,3.24),p(5.48,3.36,3.24),p(5.48,-.22,3.24),p(-5.48,-.22,3.24));
      q(white,p(-5.48,3.36,3.8),p(5.48,3.36,3.8),p(5.48,-.22,3.8),p(-5.48,-.22,3.8));
      for(const v of [-4.9,4.9])q(white,...pane(v-.13,v+.13,3.07,-1.31,3.3));
      if(address)plate(String(address),'#252b2b',422,pane(-.78,.78,3.42,3.23,3.79));
    }
  }
  return {fireStation,officeTower};
}
