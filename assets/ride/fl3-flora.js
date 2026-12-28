/* Hand-shaped crowns and seed-stable textures. Four stand-alone canvases.
   Root contact is always the bottom centre. No dependency on other atlases. */
function canopyArt(art,randomStream){
  const {sin,cos,PI,hypot,floor,max,min,abs,sqrt}=Math;
  let c,r,palette,wood,W,H;
  const rnd=(a,b)=>a+(b-a)*r(),pick=a=>a[floor(r()*a.length)];
  const col=(a,k)=>a[max(0,min(a.length-1,floor(k)))],green=k=>col(palette,k);
  const fill=t=>{c.fillStyle=t;c.fill()};
  function begin(name,w,h,seed,leaves,bark){
    const a=art[name]=document.createElement('canvas');a.width=W=w;a.height=H=h;
    c=a.getContext('2d');c.lineJoin='round';c.lineCap='round';
    r=randomStream(seed);palette=leaves;wood=bark
  }
  function dot(color,x,y,a,b=a,t=0){
    c.beginPath();c.ellipse(x,y,a,b,t,0,PI*2);fill(color)
  }
  function twig(color,w,x,y,u,v,X,Y){
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(u,v,X,Y);
    c.lineWidth=w;c.strokeStyle=color;c.stroke()
  }
  // Continuous tapered spline, with shared edge tangents. Longitudinal
  // lowlights, sunlit facets and scales all stay in the same local frame.
  function limb(...nodes){
    const last=nodes.length-1,spine=[];
    for(let i=0;i<last;i++){
      const A=nodes[max(0,i-1)],B=nodes[i],C=nodes[i+1],D=nodes[min(last,i+2)];
      const n=max(6,floor(hypot(B[0]-C[0],B[1]-C[1])/5));
      for(let j=0;j<n;j++){
        const t=j/n;
        spine.push(B.map((b,k)=>{
          const a=A[k],z=C[k],d=D[k];
          return b+.5*t*(z-a+t*(2*a-5*b+4*z-d+t*(3*b-a-3*z+d)))
        }))
      }
    }
    spine.push(nodes[last]);
    const m=spine.length-1;
    const along=spine.map(([x,y,w],i)=>{
      const [u,v]=spine[max(0,i-1)],[a,b]=spine[min(m,i+1)];
      const width=w/(hypot(a-u,b-v)||1);
      // Ease independent side branches into the parent instead of a butt joint.
      const f=width*(nodes[0][1]>H||nodes[0][2]<6?1:.15+.85*min(1,i/3.3));
      return q=>[x+(v-b)*q*f,y+(a-u)*q*f]
    });
    const band=(lo,hi,t)=>{
      c.beginPath();
      for(let i=0;i<=m;i++)c.lineTo(...along[i](lo));
      for(let i=m;i>=0;i--)c.lineTo(...along[i](hi));
      c.closePath();fill(wood[t])
    };
    band(-1,1,0);band(-.98,.86,1);band(-.97,.57,2);band(-.93,.16,3);band(-.87,-.42,4);
    if(nodes[0][2]<3.7)return;
    for(let j=0;j<m*2.4;j++){
      const a=floor(r()*m),b=min(m,a+1+floor(r()*8)),mid=floor((a+b)*.5);
      const q=rnd(-.88,.89),s=rnd(.028,.21),v=rnd(-.12,.12);
      c.beginPath();c.moveTo(...along[a](q));c.lineTo(...along[mid](q-s));
      c.lineTo(...along[b](q+v-s*.5));c.lineTo(...along[b](q+v+s*.34));
      c.lineTo(...along[mid](q+s*.8));c.closePath();fill(col(wood,2.77-q*2+rnd(-1.56,1.64)))
    }
  }
  const grey=['#2e2924','#4b3d35','#695140','#876b4c','#ab8a60','#c09f79'];
  const plane=['#514035','#71614f','#a08465','#baa487','#d4c7a6','#f0e1be'];
  // Each fan is built from an arcing petiole and pleated, split leaf segments.
  function fanPalm(){
    begin('fanPalm',512,1152,64213,['#102c24','#1b3b28','#305034','#415f37','#5e793c','#839548','#acb555','#d5cb76'],grey);
    limb([256,1182,55],[256,1120,39],[255,959,35],[257,814,32],[265,646,29],[266,517,28],[258,356,26],[250,244,25]);
    for(let j=0;j<105;j++){
      const y=1148-j*7.53,w=(y-340)*.014+25,x=262+5*cos((y-601)*.0061);
      twig('#362b256b',rnd(.6,2.2),x-w*.88,y-2,x+2,y+8,x+w*.87,y+rnd(-7,4));
      twig('#dac69870',rnd(.78,2.33),x-w*.97,y-4,x-w*.63,y,x+rnd(-11,6),y+.3)
    }
    for(let layer=0;layer<5;layer++){
      const top=411-layer*43;
      for(let j=0;j<32;j++){
        const angle=j*2.4,x=254+sin(angle)*53,y=top+rnd(-27,21);
        const X=x+sin(angle)*rnd(0,22),Y=y+rnd(92,199),shade=2.1-sin(angle)*1.07+rnd(-1.07,1.13);
        const u=x+sin(angle)*29;
        c.beginPath();c.moveTo(255+(x-255)*.53,y-32);
        c.quadraticCurveTo(u-9,y+22,X-5,Y);c.lineTo(X,Y-31);c.lineTo(X+6,Y+8);
        c.quadraticCurveTo(u+15,y+24,255+(x-255)*.5,y-32);fill(col(grey,shade));
        for(let k=0;k<5;k++){
          let off=rnd(-9,9);
          twig(col(grey,shade+rnd(-1.4,1.73)),rnd(1,3),x+off*.6,y,u+off,y+19,X+off,Y+rnd(-42,17))
        }
      }
    }
    for(let i=0;i<55;i++){
      const a=i*2.39996+1.37,front=i/55;
      const rad=rnd(85,121)*(1-.62*front**3);
      const x=251+sin(a)*rad,y=237-cos(a)*rad;
      const orientation=a+sin(a)*.29+(a%6.28>3.14?-1:1)*front*.25;
      const k=2.92+cos(a)*1.11-sin(a)*.76+rnd(-1.1,1.68);
      const L=rnd(72,111),fanWidth=rnd(.59,1.32);
      twig(green(k-1),6,253,255,x*.52+122,y*.44+111,x,y);
      twig(green(k+1),1.55,251,255,x*.52+123,y*.44+111,x-2,y);
      const phase=r()*6;
      for(let j=0;j<33;j++){
        const f=j/16-1,theta=orientation+f*fanWidth;
        const h=L*(1-.25*f*f)*rnd(.75,1.11),dx=sin(theta)*h,dy=-cos(theta)*h;
        const sag=(.17+front*.34-cos(a)*.12)*h+rnd(0,12);
        const w=fanWidth/21;
        const X=x+dx,Y=y+dy+sag;
        c.beginPath();c.moveTo(x,y);c.lineTo(x+dx*.67+dy*w,y+dy*.67-dx*w+4);
        c.quadraticCurveTo(x+dx*.91+dy*w*.47,y+dy+4,X,Y);
        c.quadraticCurveTo(x+dx*.91-dy*w*.7,y+dy+1,x+dx*.64-dy*w,y+dy*.64+dx*w+5);
        c.closePath();fill(green(k+(j%2?1:-.7)+sin(j*.43+phase)*.88+rnd(-.52,.62)));
        if(j%3===0)twig(green(k+2),.96,x,y,x+dx*.59,y+dy*.43,x+dx*.81,y+dy*.81+5)
      }
    }
  }
  // Dense central leaf shadows survive minification. Branchlets, outer leaves
  // and thin sprays break up the edges at the scale of close passes.
  function cluster(x,y,w,h,k,kind){
    const willow=kind===2,citrus=kind===1,angle=r()*6;
    const picks=[];
    for(let i=0;i<23;i++){
      const a=i*2.39996+angle,q=sqrt(r()),u=q*sin(a),v=q*cos(a);
      const X=x+u*w,Y=y+v*h,t=k-u*1.3-v*2.4+rnd(-1.2,1.2);
      twig(wood[1],rnd(1.21,2.64),x,y,x+u*w*.51,y+v*h*.49-8,X,Y);
      picks.push([X,Y,t,rnd(14,28),a])
    }
    picks.sort((a,b)=>a[2]-b[2]);
    for(const [X,Y,t,size,p] of picks){
      c.beginPath();
      for(let i=0;i<18;i++){
        const theta=p+i*PI/9,len=size*rnd(.55,1.22)*(willow?.76:1);
        c.lineTo(X+sin(theta)*len,Y+cos(theta)*len*(willow?.9:.71))
      }
      c.closePath();fill(green(t-1.1));
      if(willow){
        for(let i=0;i<4;i++){
          const dx=rnd(-38,37)+sin(p)*9,dy=rnd(28,89),v=t+rnd(-1.3,1.08);
          const qx=X+cos(p+i*2.4)*15,qy=Y+sin(p+i*2.4)*16;
          twig(green(v-1.8),1.2,X,Y,qx+dx*.79,qy+dy*.24,qx+dx,qy+dy);
          for(let j=0;j<2;j++){
            c.beginPath();
            for(let l=j;l<18;l+=2){
              const f=l/18,U=qx+dx*(1.58*f-.58*f*f),V=qy+dy*(.48*f+.52*f*f);
              const a=rnd(5,21)*(l%2?1:-1)+dx*.33,b=rnd(14,28),wide=rnd(2.3,4);
              c.moveTo(U,V);c.quadraticCurveTo(U+a*.7-wide,V+b*.31,U+a,V+b);
              c.quadraticCurveTo(U+a*.7+wide,V+b*.55,U,V)
            }
            fill(green(v+(j?.85:-.33)))
          }
        }
        continue
      }
      for(let j=0;j<4;j++){
        c.beginPath();
        for(let i=0;i<10;i++){
          const a=rnd(0,6.28),z=sqrt(r()),u=sin(a)*z,v=cos(a)*z;
          const A=X+u*size*1.27,B=Y+v*size*.94;
          const ang=a+rnd(-1.6,1.6),dx=sin(ang)*rnd(7,14),dy=cos(ang)*rnd(5,11);
          if(citrus){
            c.moveTo(A-dx,B-dy);
            c.quadraticCurveTo(A+dy*.93,B-dx*.93,A+dx,B+dy);
            c.quadraticCurveTo(A-dy*.94,B+dx*.94,A-dx,B-dy)
          }else{
            c.moveTo(A-dx,B-dy);
            for(let l=0;l<=8;l++){
              const theta=ang+PI*.2*(l-4),f=l%2?.48:1;
              c.lineTo(A+sin(theta)*10*f,B+cos(theta)*8*f)
            }
            c.closePath()
          }
        }
        fill(green(t+rnd(-1.21,1.19)+j*.27))
      }
      if(citrus&&r()<.082){
        const R=rnd(6.4,10.5);
        dot('#894418',X,Y+2,R);dot(t<2?'#b85c19':'#ee861b',X-1,Y,R*.92);
        dot('#ffbb3c',X-R*.4,Y-R*.38,R*.44,R*.32,-.57);
        dot('#45612b',X,Y-R,3.2,2)
      }
    }
  }
  function tree(kind){
    const syc=kind===0,citrus=kind===1,willow=kind===2;
    let heads=[];
    function b(nodes,...sites){
      limb(...nodes);
      const [x,y]=nodes.at(-1);
      for(const [X,Y,w,h] of sites){
        let a=(x+X)*.5+rnd(-22,22),v=(y+Y)*.5+rnd(-21,13);
        limb([x,y,rnd(2.6,5.1)],[a,v,2.46],[X,Y,.97]);
        heads.push([X,Y,w,h,rnd(1.88,3.7)+.7*(1-Y/H)-X/W*.55])
      }
    }
    if(syc){
      begin('sycamore',1280,1024,90672,['#142f28','#203b29','#35522f','#496636','#5c803b','#819643','#9faa51','#c3c866','#e5d680'],plane);
      limb([640,1057,98],[642,997,67],[653,914,49],[639,797,43],[607,733,37],[582,649,32],[589,588,29],[572,490,25],[584,382,21],[556,289,16],[504,236,10],[471,184,6]);
      b([[610,738,32],[534,684,28],[435,632,23],[384,585,17],[292,561,13],[224,498,8],[192,461,5]],[124,477,76,55],[183,402,77,59],[209,524,78,59],[278,473,64,57]);
      b([[435,634,18],[425,552,13],[396,490,11],[327,453,8],[285,399,5]],[243,344,88,68],[325,382,74,64],[380,445,74,55],[337,519,53,39]);
      b([[589,589,23],[511,536,17],[485,473,14],[437,415,11],[410,303,8],[335,252,5]],[246,279,80,56],[319,243,88,61],[350,196,62,52],[397,298,68,57]);
      b([[574,486,19],[534,383,14],[453,333,7]],[433,304,63,70],[474,357,64,47],[477,236,75,60]);
      b([[510,239,8],[458,178,5]],[419,155,68,56],[510,139,88,56],[557,207,76,60]);
      b([[579,371,17],[626,300,13],[632,248,10],[612,159,6]],[594,127,68,66],[674,154,85,62],[640,229,81,63]);
      b([[631,246,9],[691,214,7],[759,147,5]],[760,120,69,54],[835,159,72,61],[764,207,80,61]);
      b([[647,814,32],[702,715,29],[733,649,24],[817,571,19],[873,489,16],[890,432,11],[976,352,8],[1073,332,6]],[1136,327,78,55],[1068,268,90,68],[1057,398,98,71],[985,354,69,56]);
      b([[813,576,16],[910,546,14],[1008,523,9],[1064,484,6]],[1143,452,79,60],[1066,509,70,48],[998,460,67,54],[949,500,61,53]);
      b([[874,487,14],[853,415,12],[872,355,8],[917,260,6]],[943,236,81,61],[890,301,73,59],[858,228,70,61]);
      b([[703,711,19],[707,603,16],[682,526,12],[714,436,9],[796,377,5]],[802,355,72,68],[775,441,79,58],[858,429,60,37]);
      b([[680,521,12],[644,440,9],[641,374,5]],[608,360,64,56],[677,311,85,63],[708,386,70,58]);
      b([[572,504,11],[521,464,7]],[543,445,46,36],[486,489,48,38]);
      b([[700,708,14],[786,682,10],[849,618,7],[910,600,5]],[945,567,55,43],[901,630,59,38]);
      limb([383,585,9],[335,601,6],[264,598,2],[211,581,.6]);
      limb([587,589,8],[631,561,6],[647,522,3],[638,493,.9]);
      limb([645,842,12],[701,813,7],[733,769,2]);
    }else if(citrus){
      begin('citrus',864,768,7265,['#102723','#163b2b','#21482b','#2e5a27','#44712c','#638940','#89a451','#b2bf6c','#ccd787'],grey);
      limb([432,784,48],[436,719,32],[440,632,26],[425,569,22],[446,494,18],[433,377,10],[403,249,5]);
      b([[433,595,17],[337,545,13],[263,525,9],[197,479,6]],[142,514,70,64],[166,429,83,71],[238,491,76,61],[240,560,76,63]);
      b([[339,548,12],[316,441,8],[222,360,5]],[154,344,84,69],[248,357,98,77],[243,267,94,80],[147,262,52,54]);
      b([[440,497,14],[384,412,12],[314,330,8],[302,214,4]],[228,200,67,66],[298,161,75,78],[331,256,80,81],[335,337,74,71]);
      b([[422,352,10],[439,245,9],[430,147,6]],[414,123,88,66],[503,150,75,60],[436,222,90,79]);
      b([[433,610,18],[501,554,15],[627,532,12],[696,469,7]],[720,468,77,58],[622,528,95,70],[718,385,76,78],[665,408,94,70]);
      b([[504,550,11],[613,378,8],[636,289,6]],[712,301,76,52],[655,242,71,79],[590,275,95,74],[622,349,79,64]);
      b([[449,486,13],[522,399,10],[530,230,5]],[558,190,83,66],[509,310,94,79],[416,316,83,70]);
      b([[440,554,10],[474,447,6]],[408,434,94,83],[520,407,89,79],[315,462,85,74],[394,510,72,65],[542,508,67,66]);
    }else{
      begin('arroyoWillow',896,896,4903,['#183431','#223f32','#355c43','#477454','#678b57','#819f6c','#9cb474','#bac987','#d3d597'],grey);
      b([[447,915,41],[447,799,27],[481,717,22],[504,630,18],[486,506,13],[519,419,9],[562,297,6],[555,200,4]],[511,153,68,71],[563,207,79,65],[594,125,63,61]);
      b([[444,912,26],[373,792,21],[317,736,15],[260,630,10],[200,577,6]],[147,565,65,56],[222,517,78,53],[263,603,64,40]);
      b([[375,793,15],[374,695,11],[407,606,8],[388,512,6]],[374,516,76,61],[386,444,63,55],[322,520,64,64]);
      b([[320,741,15],[316,624,11],[273,529,9],[203,428,6]],[142,431,72,54],[169,347,70,69],[222,392,65,63]);
      b([[270,521,10],[305,417,7],[269,286,5]],[218,269,57,60],[307,269,66,77],[285,350,68,53]);
      b([[449,810,13],[417,684,11],[438,545,8],[392,386,6],[408,257,4]],[367,221,67,64],[434,268,69,64],[417,171,64,71],[435,384,75,69]);
      b([[499,628,12],[568,543,10],[662,444,7],[661,327,4]],[659,306,75,61],[632,217,64,62],[726,313,68,54],[604,411,71,65]);
      b([[451,912,28],[497,827,19],[568,762,15],[598,694,11],[677,614,8],[731,481,5]],[749,475,67,69],[686,502,68,57],[707,406,63,58]);
      b([[597,703,10],[640,594,7],[624,496,4]],[610,516,69,56],[566,571,59,54],[664,597,64,57]);
      b([[510,468,9],[488,390,5]],[543,360,65,68],[494,414,55,52]);
    }
    heads.sort((a,b)=>a[1]-b[1]+(a[4]-b[4])*135);
    for(let a of heads)cluster(...a,kind)
  }
  fanPalm();tree(0);tree(1);tree(2)
}
