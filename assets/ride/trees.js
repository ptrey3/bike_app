/* Southern California trail silhouettes. Draw once, then reuse the four atlases.
   Width / height: eucalyptus 2/3, pepper 8/7, cypress 1/4, pine 4/5. */
function localTrees(art,randomStream) {
  const {sin,cos,PI,hypot,sqrt,abs,min,max,floor}=Math;
  let c,r,bark,leaves,W,H;
  const mix=(a,b,t)=>a+(b-a)*t, rand=(a,b)=>mix(a,b,r()), tone=t=>leaves[min(7,max(0,floor(t)))];
  const gum=['#594d42','#837361','#aa9880','#c9b59a','#ebd9ba','#f4e2c2'];
  const rough=['#332e27','#47382d','#654834','#846344','#a48661','#c19969'];
  function begin(name,w,h,seed,wood,colors) {
    const a=document.createElement('canvas');a.width=W=w;a.height=H=h;
    art[name]=a;c=a.getContext('2d');r=randomStream(seed);bark=wood;leaves=colors;
  }
  function fill(col){c.fillStyle=col;c.fill()}
  function slash(x,y,u,v,radius,tip=0) {
    const dx=u-x,dy=v-y,k=1/(hypot(dx,dy)||1),a=dy*k,b=-dx*k;
    c.moveTo(x+a*radius,y+b*radius);c.lineTo(u+a*tip,v+b*tip);
    c.lineTo(u-a*tip,v-b*tip);c.lineTo(x-a*radius,y-b*radius);c.closePath();
  }
  function twig(col,x,y,u,v,ru,rv=.52){
    c.beginPath();slash(x,y,u,v,ru,rv);fill(col)
  }
  // Trunk cross sections, warm uplight, dark edges and longitudinal bark flakes.
  function limb(...nodes){
    const normals=nodes.map((pt,i)=>{
      const [x,y]=nodes[max(0,i-1)],[u,v]=nodes[min(nodes.length-1,i+1)];
      const d=hypot(u-x,v-y)||1;
      return [(y-v)/d,(u-x)/d]
    });
    for(let i=1;i<nodes.length;i++){
      const [x,y,a]=nodes[i-1],[X,Y,b]=nodes[i],dx=X-x,dy=Y-y,h=hypot(dx,dy),nx=-dy/h,ny=dx/h;
      const [ax,ay]=normals[i-1],[bx,by]=normals[i];
      if(a<2.1){twig(bark[0],x,y,X,Y,a,b);continue}
      const band=(p,q,w,z,col)=>{
        const A=mix(a,b,p),B=mix(a,b,q),u=x+p*dx+ax*w*A,v=y+p*dy+ay*w*A;
        c.beginPath();
        c.moveTo(u,v);c.lineTo(x+q*dx+bx*w*B,y+q*dy+by*w*B);
        c.lineTo(x+q*dx+bx*z*B,y+q*dy+by*z*B);c.lineTo(x+p*dx+ax*z*A,y+p*dy+ay*z*A);
        c.closePath();fill(col)
      };
      band(-.01,1.02,-1,1,bark[0]);band(0,1,-.97,.78,bark[1]);band(0,1,-.95,.41,bark[2]);
      band(0,1,-.89,-.12,bark[3]);band(0,1,-.86,-.56,bark[4]);
      for(let j=0;j<a*1.7+3;j++){
        const p=rand(-.02,.94),q=min(1.035,p+rand(.07,.69)),w=rand(-.91,.88),z=w+rand(-.13,.13);
        const s=rand(.018,bark===gum?.18:.088),A=mix(a,b,p),B=mix(a,b,q);
        const x1=x+p*dx+mix(ax,bx,p)*w*A,y1=y+p*dy+mix(ay,by,p)*w*A,x2=x+q*dx+mix(ax,bx,q)*z*B,y2=y+q*dy+mix(ay,by,q)*z*B;
        const w0=s*A,w1=s*B*rand(.05,.95),kx=(x1+x2)*.5+nx*w0*.67,ky=(y1+y2)*.5+ny*w0*.67;
        c.beginPath();slash(x1,y1,kx,ky,w0*.22,w0);slash(kx,ky,x2,y2,w0,w1);
        fill(bark[min(5,max(0,floor(2.4-1.7*w+rand(-2,2))))])
      }
    }
  }
  // Frayed clumps support the individual blades when textures are minified.
  function clump(x,y,a,b,t,skew=0) {
    c.beginPath();
    for(let i=0;i<=24;i++){
      const phi=i*PI/12,rr=rand(.52,1.24),v=b*sin(phi)*rr;
      c.lineTo(x+a*cos(phi)*rr+skew*v,y+v)
    }
    c.closePath();fill(tone(t))
  }
  function hanging(x,y,dx,h,base,pepper){
    const sign=dx>0?1:-1, count=pepper?13:9;
    const len=rand(.83,1.2)*(pepper?14:19);
    twig(tone(base-1),x,y,x+dx,y+h,1.02,.3);
    for(let half=0;half<2;half++){
      c.beginPath();
      for(let i=half;i<count;i+=2){
        let f=(i+rand(0,.76))/count, X=x+dx*f,Y=y+h*f;
        const sx=(i%2?1:-1)*rand(.32,1.0)+sign*(.3-.25*f),l=len*rand(.68,1.34);
        let u=X+l*sx,v=Y+l*(.34+f*.7+rand(-.18,.28));
        const bend=rand(.55,.8),mx=mix(X,u,bend),my=mix(Y,v,.36);
        const w=rand(1.12,2.8);
        c.moveTo(X,Y);c.lineTo(mx+w,my);c.lineTo(u,v);c.lineTo(mx-w,my+1.2);c.closePath()
      }
      fill(tone(base+rand(-1.0,1.2)+half*.45))
    }
  }
  function canopy(x,y,sz,pepper=false) {
    const groups=[],level=rand(1.8,3.5);
    const count=pepper?22:16;
    for(let i=0;i<count;i++){
      const an=i*2.399963+.22*r(),k=sz*sqrt(r())*rand(.61,1.02);
      const u=k*cos(an),v=k*sin(an)*(pepper?.52:.74);
      const X=x+u,Y=y+v,w=sz*rand(.15,.34);
      const t=level-(u*.8+v*2.55)/sz+rand(-.92,.96);
      const x1=x+u*.52+rand(-7,7),y1=y+v*.4-r()*19;
      twig(bark[1],x,y,x1,y1,1.55,1.04);twig(bark[1],x1,y1,X,Y,1.02,.46);
      groups.push([X,Y,w,t]);
    }
    groups.sort((a,b)=>a[3]-b[3]);
    for(let [X,Y,w,t] of groups){
      clump(X,Y+5,w*.87,w*.81,t-1.1);
      for(let j=0;j<6;j++){
        const u=rand(-1,1),v=rand(-.5,.73);
        const a=X+u*w,b=Y+w*v,dx=(u+rand(-.5,.5))*w*.82;
        const h=w*rand(.48,pepper?2.86:1.68);
        if(j<2)clump(a,b,w*.56,w*.55,t-u*.73-v*1.2);
        hanging(a,b,dx,h,t-u*.79-v*1.42+rand(-.69,.69),pepper);
        if((j===0||j===2)&&r()<.58)hanging(a+dx,b+h,dx*.5,h*rand(.61,1.04),t-.75,pepper);
        if(pepper&&j===3&&r()<.25){
          c.beginPath();
          for(let k=0;k<6;k++){
            let ax=a+dx+rand(-6,6),ay=b+h+r()*8;
            c.moveTo(ax+1.74,ay);c.arc(ax,ay,1.74,0,PI*2)
          }
          fill('#ad5938')
        }
      }
    }
  }
  function broad(pepper){
    let buds=[];
    // A distinct, asymmetrically forked scaffold under each canopy.
    function branch(nodes,sites) {
      limb(...nodes);
      const [x,y]=nodes[nodes.length-1];
      for(let [a,b,s] of sites){
        const u=mix(x,a,.56)+rand(-18,18),v=mix(y,b,.46)-r()*23;
        limb([x,y,rand(3,6)],[u,v,2.35],[a,b,.6]);
        let q=rand(-.31,.54),l=rand(-34,34);
        twig(bark[1],u,v,mix(u,a,.44)+l,mix(v,b,.53)-10,1.27);
        buds.push([a,b,s,q]);
      }
    }
    if(!pepper){
      begin('eucalyptus',768,1152,7401,gum,['#183633','#224239','#315442','#43684d','#587b57','#759262','#95ab72','#b5c57e']);
      limb([384,1159,35],[381,1123,25],[373,1022,22],[368,949,20],[375,806,19],[371,750,18],[352,677,16],[358,588,15],[375,526,13],[361,448,11],[348,389,10],[365,307,8],[398,237,6],[402,167,3]);
      branch([[355,675,13],[305,606,11],[278,564,9],[228,532,8],[188,477,5],[153,443,3]],[[108,441,68],[185,393,75],[202,475,72],[136,521,55]]);
      branch([[277,563,7],[267,501,6],[283,432,3]],[[280,398,60],[248,334,72],[299,327,74]]);
      branch([[373,526,11],[414,476,10],[489,438,9],[531,394,7],[546,353,6],[610,308,4]],[[643,276,65],[557,251,71],[589,348,82],[659,353,54]]);
      branch([[491,437,6],[564,433,5],[609,402,3]],[[630,408,62],[590,454,54]]);
      branch([[350,394,8],[301,351,6],[238,282,5],[228,212,3]],[[166,234,63],[220,160,73],[269,202,76],[181,306,75]]);
      branch([[362,319,7],[345,268,5],[322,206,3]],[[321,156,82],[323,229,61]]);
      branch([[390,253,7],[436,226,6],[508,182,4]],[[562,168,75],[513,148,71],[461,227,75],[528,245,56]]);
      branch([[400,190,3],[392,145,2]],[[417,104,68],[387,163,78],[348,121,59]]);
      branch([[357,594,10],[422,534,7],[477,515,5],[503,469,4]],[[513,426,65],[476,509,59],[457,388,71]]);
      branch([[354,680,8],[408,641,6],[446,590,3]],[[444,585,48],[496,546,48]]);
      limb([374,808,8],[331,778,6],[308,751,2.8],[282,752,1]);
      limb([307,752,2.3],[305,722,1],[281,700,.45]);
      limb([369,458,5],[403,416,3],[407,391,.8]);
    }else{
      begin('pepper',1024,896,91122,rough,['#182e27','#233923','#344e2c','#476431','#5a7837','#75913e','#9aab52','#bac75e']);
      limb([512,905,55],[503,845,40],[508,769,32],[525,722,32],[501,660,29],[507,578,24],[486,489,21],[487,410,16],[446,348,10],[453,269,6]);
      branch([[510,689,22],[452,645,19],[404,585,15],[347,563,12],[275,520,9],[218,460,6]],[[133,452,75],[178,387,93],[221,489,92],[256,405,96]]);
      branch([[346,564,10],[298,496,8],[310,408,5]],[[311,380,100],[350,462,83],[288,519,65]]);
      branch([[495,580,17],[407,502,14],[380,431,11],[312,354,8],[248,326,6],[205,274,4]],[[140,305,79],[189,255,79],[230,222,94],[281,263,108]]);
      branch([[482,452,12],[406,361,10],[390,289,8],[342,228,5]],[[303,174,94],[365,207,88],[390,128,86],[415,245,98]]);
      branch([[450,337,9],[468,271,8],[490,175,5]],[[461,150,105],[536,175,103],[510,111,79],[525,280,92]]);
      branch([[498,659,22],[570,595,17],[651,569,13],[727,518,11],[797,485,7],[864,430,4]],[[888,403,76],[838,461,81],[855,345,95],[755,423,98]]);
      branch([[632,581,13],[671,489,11],[675,433,8],[733,346,5]],[[655,390,105],[688,490,84],[708,268,84],[785,280,98]]);
      branch([[492,501,17],[556,401,13],[564,314,10],[608,261,7],[645,187,5]],[[649,153,98],[571,129,72],[670,205,103],[762,207,75]]);
      branch([[508,596,13],[562,551,10],[554,477,6]],[[558,383,93],[490,432,103],[623,303,87],[404,353,92],[466,304,79]]);
    }
    buds.sort((a,b)=>a[1]-b[1]+(a[3]-b[3])*156);
    for(const [x,y,w]of buds)canopy(x,y,w,pepper);
  }
  broad(false);broad(true);
  // Splintered sprays for the two conifers. Taller sprays keep the cypress narrow.
  function spray(x,y,w,h,side,t) {
    const u=x+side*h,v=y-h;
    twig(tone(t-2),x,y,u,v,w*.33,.8);
    for(let j=0;j<3;j++){
      c.beginPath();
      for(let i=0;i<10;i++){
        let f=r()*.94, a=mix(x,u,f),b=mix(y,v,f);
        const width=w*rand(.65,1.18)*(1-f*.58);
        const sign=(j===0?1:j===1?-1:(r()>.5?1:-1));
        slash(a,b,a+sign*width+side*h*.18,b-rand(.13,.52)*h,w*rand(.085,.24));
      }
      fill(tone(t+(j===1?1:0)+rand(-.93,.76)))
    }
  }
  function cypress(){
    begin('cypress',256,1024,29857,rough,['#112823','#18352c','#1c422e','#295233','#39603a','#547341','#7c9149','#9eaa59']);
    limb([128,1027,16],[129,969,12],[122,873,10],[122,715,7],[129,518,5],[127,274,3],[132,117,1]);
    clump(130,804,34,113,1.1);
    for(let j=0;j<6;j++){
      for(let i=0;i<63;i++){
        let f=r(),y=955-868*f,x=127+sin(y*.018)*3;
        const q=(1-f*.72)*min(1,.5+10*f)*min(1,(1-f)*7+.09),s=j<2?(j===0?-1:1)*rand(.68,1):rand(-.85,.85);
        const X=x+s*q*84,Y=y-rand(8,28),t=2.2-s*1.9+f*1.5+rand(-1.49,.8);
        let h=min(Y*.51,rand(32,76)),w=rand(10,22)*(.65+q*.53);
        if(j<2)twig(tone(1),x,y,X,Y,w*.34,w*.23);
        clump(X,Y-h*.25,w*.8,h*.56,t-.93,-s*.17);
        spray(X,Y,w,h,s*.18,t)
      }
    }
    spray(132,109,8,68,-.01,4.1)
  }
  function pine(){
    begin('pine',864,1080,10249,rough,['#102e2b','#1b392f','#254837','#315840','#406b49','#5d8051','#789553','#a4af68']);
    limb([432,1084,41],[427,1035,27],[423,910,25],[424,840,23],[433,738,22],[430,625,19],[447,530,17],[441,414,14],[450,313,9],[435,238,6],[448,144,3]);
    const groups=[];
    function bough(x,y,X,Y,diam,n){
      const s=Math.sign(X-x),m=mix(x,X,.55),v=mix(y,Y,.35)+rand(-18,30);
      limb([x,y,diam],[mix(x,m,.52),mix(y,v,.63)+7,diam*.8],[m,v,diam*.62],[mix(m,X,.75),mix(v,Y,.6),diam*.32],[X,Y,1.4]);
      for(let j=0;j<n;j++){
        const f=rand(.12,1),u=mix(m,X,f),w=mix(v,Y,f<.75?f*.8:.6+(f-.75)*1.6),a=u+s*rand(-40,37),b=w-rand(23,87);
        limb([u,w,3.35],[mix(u,a,.73),mix(w,b,.42),2],[a,b,.78]);
        groups.push([a,b,s,rand(29,72),r()*2.8])
      }
    }
    bough(432,722,176,617,13,8);bough(433,694,736,576,13,8);
    bough(433,640,96,509,14,10);bough(430,607,626,495,11,6);
    bough(439,559,262,437,10,5);bough(445,550,728,421,11,9);
    bough(445,483,186,373,11,7);bough(441,421,594,337,10,8);
    bough(444,397,255,282,10,7);bough(448,315,651,266,8,6);
    bough(447,281,333,224,7,7);bough(438,248,539,175,5,6);
    bough(443,184,392,147,4,5);
    limb([428,803,10],[393,791,6],[365,762,3],[312,752,.82]);
    limb([423,861,6],[456,849,4],[472,830,1.4]);
    const anchors=[[408,551,67],[472,496,58],[505,454,53],[355,377,60],[429,354,74],[501,308,67],[395,255,64],[576,395,49],[271,512,52],[325,478,61],[595,535,56],[523,630,58],[418,601,55],[369,577,49],[319,600,34]];
    for(const [x,y,w] of anchors){
      limb([y>530?432:445,y+57,5],[x,y,1.8]);groups.push([x,y,Math.sign(x-434),w,1.58]);
    }
    groups.sort((a,b)=>a[4]-b[4]);
    for(let [x,y,s,w,t]of groups){
      x=min(W-90,max(90,x));y=max(105,y);
      clump(x,y,w*.92,w*.48,t);
      for(let i=0;i<16;i++){
        const f=rand(-1,1),h=rand(15,44),X=x+w*f*.82,Y=y+(abs(f)-.5)*w*.41+r()*14;
        const l=t+1.7-f*1.32+rand(-1.3,1.2);
        spray(X,Y,rand(8,17),h,f*.53+s*.19,l)
      }
    }
  }
  cypress();pine();
}
