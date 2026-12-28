/* Original, seed-stable California trail vegetation. Each texture is a single
   ground-contact billboard. Plant dimensions below are in metres (incl. roots).
   Run once, after makeArt(), before creating either renderer's materials. */
function newPlants(art,randomStream){
  const {PI,sin,cos,abs,hypot,floor,min,max,sqrt}=Math;
  const manifest={};
  let c,r;
  const rnd=(lo,hi)=>lo+(hi-lo)*r(),pick=a=>a[floor(r()*a.length)],side=()=>r()>.5?1:-1;
  function sheet(key,seed,w,h,low,high,habitat){
    const el=document.createElement('canvas');el.width=w;el.height=h;
    c=el.getContext('2d');r=randomStream(seed);
    art[key]=el;manifest[key]={aspect:w/h,height:[low,high],habitat};
    c.lineCap='round';c.lineJoin='round'
  }
  function grad(x,y,X,Y,...cols){
    const g=c.createLinearGradient(x,y,X,Y);
    cols.forEach((color,i)=>g.addColorStop(i/(cols.length-1),color));return g
  }
  function oval(color,x,y,a,b,angle=0){
    c.beginPath();c.ellipse(x,y,a,b,angle,0,2*PI);c.fillStyle=color;c.fill()
  }
  function stem(col,w,x,y,u,v,X,Y){
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(u,v,X,Y);
    c.lineWidth=w;c.strokeStyle=col;c.stroke()
  }
  function line(col,w,x,y,X,Y){
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=w;c.strokeStyle=col;c.stroke()
  }
  function blade(col,x,y,u,v,X,Y,w,hi){
    const len=hypot(X-x,Y-y)||1,nx=(y-Y)*w/len,ny=(X-x)*w/len;
    c.beginPath();c.moveTo(x-nx*.43,y-ny*.43);
    c.quadraticCurveTo(u-nx*.65,v-ny*.65,X,Y);
    c.quadraticCurveTo(u+nx*.57,v+ny*.57,x+nx*.43,y+ny*.43);
    c.fillStyle=col;c.fill();
    if(hi)stem(hi,min(1.08,w*.17),x-nx*.27,y-ny*.27,u-nx*.48,v-ny*.48,X,Y)
  }
  function leaf(col,x,y,X,Y,w,hi){
    const a=(x+X)*.5+(Y-y)*.08,b=(y+Y)*.5-(X-x)*.08;
    blade(col,x,y,a,b,X,Y,w,hi)
  }
  const straw=['#875226','#a26729','#bf8138','#cf903c','#dca449','#e5b952','#f3c96b','#fce096'];
  const grass=['#253e30','#43532d','#49622f','#617735','#86913d','#8c9e47','#abc35a','#d1c974'];
  const bank=['#213f30','#31513c','#517342','#6f893d','#789135','#a0aa48','#b9b966','#d5c975'];
  function tuft(x,y,h,spread,count,pal,wind,sag){
    for(let i=0;i<count;i++){
      const j=rnd(-1,1),k=abs(j),base=x+rnd(-.21,.21)*spread;
      const tall=rnd(.36,1.08)*(1-.5*k**2),length=h*tall;
      const X=base+j*spread+wind*tall,Y=y-length+rnd(-.12,.06)*h+sag*k*k*length;
      const shade=pick([0,0,1,2,2,3,4]);
      const isDry=pal===straw,highlight=r()>.55?(isDry?'#ffe6a7c0':'#d4d66b9c'):null;
      const col=grad(0,y,0,Y,pal[shade<2?0:1],pal[shade+1],pal[shade+3]);
      blade(col,base,y,base+j*spread*.27,y-length*rnd(.59,.98),X,Y,rnd(2,5.8)*(isDry?.84:1),highlight)
    }
  }
  function stubble(x,y,len,pal,n){
    for(let i=0;i<n;i++){
      let a=rnd(-1,1),u=x+rnd(-.35,.35)*len,Y=y-rnd(.19,.86)*len;
      blade(pick(pal),u,y,u+a*len*.7,Y-14,u+a*len,Y,rnd(1.3,3.1))
    }
  }
  function oat(x,y,h,bend,wild){
    const X=x+bend,Y=y-h,u=x+bend*.15,v=y-h*.73,shade=pick(straw.slice(1,6));
    stem(shade,1.88,x,y,u,v,X,Y);
    const t=rnd(.31,.58),f=1-t,s=side();
    const a=x*f*f+2*t*f*u+t*t*X,b=y*f*f+2*t*f*v+t*t*Y;
    blade(pick(straw),a,b,a+17*s,b-37,a+rnd(22,46)*s,b-rnd(8,42),3.4,'#ffe8a080');
    if(wild){
      const lean=bend>0?1:-1;
      for(let i=0;i<5;i++){
        const z=.76+i*.054,q=1-z;
        const A=x*q*q+2*z*q*u+z*z*X,B=y*q*q+2*z*q*v+z*z*Y;
        const dx=rnd(8,24)*(i%2?1:-1)+7*lean,dy=rnd(-11,2);
        stem('#bd9348',1.15,A,B,A+dx*.41,B-15,A+dx,B+dy);
        const ex=A+dx,ey=B+dy;
        for(let j=0;j<2;j++){
          const toX=ex+lean*rnd(1,9)+j*4,toY=ey+rnd(8,15);
          leaf(pick(straw.slice(3)),ex,ey,toX,toY,3.5,'#ffedb4cb');
          line('#be9458',.72,toX,toY,toX+lean*5,toY+6)
        }
      }
    }else{
      const dx=bend*.21,dy=-rnd(11,24);
      for(let i=0;i<12;i++){
        const f=i/12,s=i%2?1:-1,l=3.4*sin(f*PI);
        const a=X+dx*f,b=Y+dy*f;
        leaf(pick(straw.slice(3)),a,b,a+dx*.36+l*s,b-7,3.4,'#ffe8a6');
        line('#ecca75',.77,a,b,a+dx*.6+l*s*1.8,b-13)
      }
    }
  }
  sheet('dryOats',41917,384,256,.35,.84,'Sunny hills, old rail embankments');
  tuft(243,262,102,77,76,straw,14,.26);
  tuft(116,260,139,74,85,straw,22,.19);
  for(let i=0;i<34;i++){
    const x=pick([96,105,139,171,239,266])+rnd(-20,17);
    oat(x,259,rnd(111,230)*(x>210?.78:1),rnd(-37,58),true)
  }
  tuft(164,263,78,99,72,straw,14,.45);
  stubble(291,261,52,straw,39);
  sheet('strawTuft',4823,384,256,.19,.6,'Dry path edges and low sunlit banks');
  tuft(199,261,162,131,131,straw,-24,.37);
  for(let i=0;i<27;i++){
    let x=rnd(92,285),k=(x-210)/126;
    oat(x,259,rnd(117,202)*(1-.4*k**2),k*46+rnd(-24,16),false)
  }
  tuft(110,261,104,77,74,straw,-16,.4);
  tuft(237,262,96,96,83,straw,-11,.5);
  stubble(173,263,87,straw,57);
  sheet('shadeGrass',80958,384,256,.21,.74,'Under oaks, beside Hiltscher Creek and the golf course');
  tuft(247,264,137,83,84,grass,4,.46);
  tuft(148,265,181,94,91,grass,-16,.4);
  for(let j=0;j<14;j++){
    let x=rnd(90,262),dx=rnd(-74,46),h=rnd(137,222);
    stem('#79923f',2,x,263,x+dx*.14,263-h*.71,x+dx,263-h);
    for(let k=0;k<5;k++){
      let a=x+dx*(1-k*.045),b=263-h+k*4;
      leaf('#c9c878',a,b,a+side()*6+dx*.125,b-11,2.9)
    }
  }
  tuft(92,261,107,63,49,grass,-3,.55);
  tuft(198,263,106,90,64,grass,6,.67);
  stubble(279,265,70,grass,36);

  // Open seed spray and dried, branched trailside weeds.
  sheet('trailWeeds',4771,384,256,.32,.97,'Road margins, scrub, dam');
  tuft(179,261,97,132,88,straw,4,.39);
  function twig(x,y,len,ang,tier){
    const X=x+len*sin(ang),Y=y-len*cos(ang),u=(X+x)/2+rnd(-5,5);
    stem(pick(['#83602f','#996633','#b7793b','#bd8949']),1.55+tier*.55,x,y,u,(Y+y)/2,X,Y);
    if(tier){
      twig(X,Y,len*rnd(.53,.71),ang*.83+rnd(-.28,.25),tier-1);
      twig(X,Y,len*rnd(.39,.61),ang*.78+side()*rnd(.31,.92),tier-1);
      if(tier>1)leaf('#9e843a',X,Y,X+side()*rnd(18,36),Y-13,4.7,'#ddc488');
    }else{
      for(let j=0;j<4;j++){
        let a=X+rnd(-7,7),b=Y-rnd(1,11);
        line('#ad7135',1.15,X,Y,a,b);oval(pick(['#814c29','#e3b35d','#bd7a32']),a,b,2.2,3,ang)
      }
    }
  }
  for(let i=0;i<14;i++){
    let a=sin(i*3.77),x=177+a*37;
    twig(x,262,rnd(46,86),a*.67,3)
  }
  tuft(155,263,60,89,49,straw,13,.43);stubble(239,264,88,straw,51);

  // Woody California buckwheat, with flower heads at different stages.
  sheet('buckwheat',21457,384,256,.54,1.23,'Chaparral margins and Castlewood banks');
  const sage=['#35432b','#4b582d','#5c622c','#70763a','#8c8b48','#a8a162'];
  function sprig(x,y,X,Y,fresh){
    const dx=X-x,dy=Y-y,len=hypot(dx,dy)||1;
    const ux=dx/len,uy=dy/len;
    line(pick(['#624126','#6e4b30','#8a6440','#645c36']),2.5,x,y,X,Y);
    for(let j=0;j<11;j++){
      let t=j*.088,A=x+t*dx,B=y+t*dy;
      for(let k of [-1,1]){
        const f=rnd(4,15)*k,g=rnd(4,15);
        const col=pick(fresh?sage.slice(2):sage.slice(0,4));
        leaf(col,A,B,A+ux*g-uy*f,B+uy*g+ux*f,5.8,r()>.64?'#d5ce88aa':null)
      }
    }
  }
  function spray(x,y,fresh){
    let style=pick(fresh?[['#a6613a','#ce8b63','#ffc799'],['#ac9277','#f2d6ae','#fff2de']]:[['#744225','#974623','#be6b37'],['#865239','#c67c52','#e5a678']]);
    for(let k=0;k<4;k++){
      const X=x+rnd(-19,19),Y=y-rnd(10,42);
      line('#a77a50',1.5,x,y,X,Y);
      const rad=rnd(4.5,8);
      for(let j=0;j<21;j++){
        const a=j*2.4,t=sqrt(r())*rad,dx=sin(a)*t,dy=cos(a)*t*.81;
        oval(style[dy>1?0:r()>.42?1:2],X+dx,Y+dy,rnd(1.1,2.5),rnd(1.2,2.4))
      }
    }
  }
  for(let j=0;j<24;j++){
    const a=sin(j*2.39),x=188+rnd(-35,35),X=183+102*a,Y=259-rnd(63,124)*(1-.3*abs(a));
    stem('#62422a',5.3,x,266,x+9,Y+21,X,Y);
    for(let i=0;i<4;i++){
      const A=X+rnd(-37,37),B=Y-rnd(15,71);
      sprig(X,Y,A,B,i>1);
      if(i===2||r()>.74)spray(A,B,r()>.67)
    }
  }
  for(let j=0;j<19;j++){
    const a=sin(j*2.399);
    sprig(185+52*a,259,190+a*124,210+rnd(-28,18),true)
  }

  function wildFlower(x,y,s,angle,mustard){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);
    if(mustard){
      for(let i=0;i<4;i++){
        c.rotate(PI*.5);
        oval(pick(['#e9a51e','#f9cd28','#ffe756','#fff09b']),0,-4.2,3.5,4.9,rnd(-.25,.25))
      }
      oval('#c58519',0,0,1.85,1.9)
    }else{
      // Broad, fluted flower cups, backed by smaller unopened petals.
      for(let j=0;j<4;j++){
        const a=[-.26,.19,-.58,.48][j]+rnd(-.19,.16),h=rnd(10,19);
        c.save();c.rotate(a);
        const col=grad(0,1,0,-h,j>1?'#95401c':'#c56210',j>1?'#f2780b':'#ffae12',j>1?'#ffae18':'#ffd63e');
        c.beginPath();c.moveTo(0,1);
        c.quadraticCurveTo(-8,-4,-8,-h+2.5);c.quadraticCurveTo(-4,-h-3,0,-h);
        c.quadraticCurveTo(3,-h-2,8,-h+2.2);c.quadraticCurveTo(7,-3,0,1);
        c.fillStyle=col;c.fill();stem('#ffda536e',1,0,0,-4,-h*.52,-5,-h+2);c.restore()
      }
      oval('#829244',0,0,3.4,1.5)
    }
    c.restore()
  }
  function flowers(isMustard){
    const pal=isMustard?grass:['#26462c','#366141','#537550','#658659','#839454','#98ae6a','#b4ba72','#c6c880'];
    tuft(205,265,79,112,53,pal,7,.27);
    for(let j=0;j<(isMustard?12:28);j++){
      const a=sin(j*2.398),x=188+54*a+rnd(-29,27),X=x+a*62+rnd(-22,25),Y=253-rnd(99,214)*(1-.41*abs(a));
      const m=(x+X)/2+rnd(-17,17);
      stem(pick(pal.slice(2,6)),isMustard?3.2:2.33,x,262,m,172,X,Y);
      for(let k=1;k<=6;k++){
        const t=k*.111,u=1-t,P=x*u*u+2*u*t*m+X*t*t,Q=262*u*u+344*u*t+Y*t*t;
        const dx=side()*rnd(15,35),dy=-rnd(10,30);
        if(isMustard){
          leaf(pick(pal),P,Q,P+dx,Q+dy,12,'#a3b23e');
          if(k%2===0){
            const L=P+dx*1.24,V=Q+dy*1.93;
            line('#7e903f',1.65,P,Q,L,V);
            wildFlower(L,V,.71,r()*PI,true)
          }
        }else{
          line(pick(pal),1.7,P,Q,P+dx,Q+dy);
          for(let n=1;n<=5;n++){
            const q=n/6,L=P+q*dx,V=Q+q*dy;
            leaf(pick(pal),L,V,L+dx*.22+8*(n%2?1:-1),V-rnd(7,17),4.7)
          }
        }
      }
      if(isMustard){
        for(let n=0;n<11;n++){
          const A=X+rnd(-11,11),B=Y+rnd(-8,15);
          line('#97a338',1.3,X,Y+9,A,B);
          if(n<8)wildFlower(A,B,rnd(.54,1),r()*PI,true);
          else oval('#c9c939',A,B-7,2.9,4.1)
        }
      }else if(r()>.18)wildFlower(X,Y,rnd(.66,1.28),rnd(-.48,.46),false);
      else oval('#8d9c46',X,Y-7,3.6,9,.12)
    }
    stubble(143,263,82,pal,58);stubble(246,262,72,pal,41)
  }
  sheet('poppies',1308,384,256,.27,.53,'Small groups on dry trail edges');flowers(false);
  sheet('mustard',4296,384,256,.49,1.04,'Occasional tall yellow stands');flowers(true);

  function shore(tails){
    for(let i=0;i<4;i++)tuft(91+i*64,328,rnd(129,210),63,34,bank,11,.2);
    for(let j=0;j<(tails?8:21);j++){
      const x=rnd(70,315),a=rnd(-.25,.18),h=rnd(136,249),X=x+sin(a)*h,Y=326-cos(a)*h;
      const base=grad(x,326,X,Y,'#1d382a','#676c2f','#b0ad57');
      stem(base,3.58,x,326,(x+X)*.5+4,(326+Y)*.5,X,Y);
      if(tails){
        c.save();c.translate(X,Y);c.rotate(a);
        const len=rnd(31,47);
        line('#9d8b51',1.73,0,-len,0,-len-11);
        line(grad(-5,0,5,0,'#744327','#ad6639','#603019','#381e18'),9.6,0,0,0,-len);
        stem('#dbac696e',1.6,-3,0,-4,-18,-2,-len);c.restore()
      }else{
        for(let i=0;i<21;i++){
          let v=i/21,k=rnd(-9,9)*(1-v),u=X+sin(a)*v*49;
          leaf(pick(['#8c7140','#bca56a','#c9bd82','#ede4af']),u,Y-49*v,u+k,Y-49*v-rnd(8,22),3.4)
        }
      }
    }
    for(let j=0;j<86;j++){
      let x=rnd(84,286),x1=x+rnd(-75,85),y=rnd(98,229);
      const col=grad(x,321,x1,y,pick(bank.slice(0,3)),pick(bank.slice(2,6)),pick(bank.slice(3)));
      blade(col,x,328,x+rnd(-24,19),y-rnd(-28,41),x1,y,rnd(4,10),'#d2d06786')
    }
    stubble(177,328,110,bank,59)
  }
  sheet('lakeRushes',29018,384,320,.62,1.38,'Creek bank, low lake fringe');shore(false);
  sheet('cattails',19289,384,320,1.12,1.98,'Sparse groups in shallow lake water');shore(true);
  sheet('pricklyPear',4971,414,360,.81,1.67,'Dry rail cuts and Castlewood Trail');
  function pad(x,y,a,h,w,light,fruit){
    c.save();c.translate(x,y);c.rotate(a);
    const dark=light?'#415e3a':'#254331',mid=light?'#779157':'#426747',lit=light?'#b1b765':'#819357';
    const body=grad(-w,-h*.92,w*.67,-h*.21,lit,mid,mid,dark);
    c.beginPath();c.moveTo(-w*.16,2);
    c.bezierCurveTo(-w*.86,-h*.19,-w*1.18,-h*.65,-w*.71,-h*.85);
    c.bezierCurveTo(-w*.34,-h*1.10,w*.59,-h*1.03,w*.85,-h*.77);
    c.bezierCurveTo(w*1.13,-h*.48,w*.52,-h*.09,w*.17,2);
    c.closePath();c.fillStyle=body;c.fill();
    c.lineWidth=2;c.strokeStyle='#385031';c.stroke();
    c.beginPath();c.moveTo(-w*.59,-h*.23);
    c.bezierCurveTo(-w,-h*.57,-w,-h*.97,-w*.1,-h*.974);
    c.lineWidth=2.1;c.strokeStyle='#e8d987b5';c.stroke();
    for(let j=0;j<67;j++){
      let f=rnd(.12,.88),p=rnd(-.72,.72)*sqrt(1-(f-.5)**2*4);
      oval(r()>.4?'#cdd47a38':'#25483c2f',p*w,-f*h,rnd(.56,2.9),rnd(.65,2.7))
    }
    for(let j=0;j<7;j++){
      const yy=.145+j*.124,wide=.82*sqrt(max(0,1-(yy-.55)**2*4));
      for(let k=-2;k<=2;k++){
        const f=(k+(j%2?.27:-.21))*.4;
        if(abs(f)>wide)continue;
        const u=w*f,v=-h*yy+rnd(-2,2);
        oval('#405333',u,v,2.1,2.3,.12);
        oval('#f1ce7a',u-.5,v-1,1.42,1.4);
        line('#ead8a4',.84,u,v,u+f*8,v-rnd(3,9))
      }
    }
    if(fruit)for(let i=0;i<fruit;i++){
      c.save();c.translate((i-.5)*w*.63,-h*.91);c.rotate((i-.5)*.71);
      const col=grad(-6,0,8,0,'#df9b51','#c64b28','#7e311e');
      oval(col,0,-8,7.1,13.6);oval('#763622',0,-18,5.8,2.47);
      line('#efb979',1.3,-4,-14,-4,-7);c.restore()
    }
    c.restore()
  }
  for(let p of [
    [215,372,.15,143,47,0],[230,255,-.25,109,44,0],[208,164,-.19,119,41,1,2],
    [209,165,.46,91,31,0],[166,371,-.55,122,42,0],[117,293,-.42,111,41,1],
    [84,217,-.68,78,28,0],[80,201,.31,108,35,1,1],
    [263,367,.38,137,53,0],[297,273,.67,116,42,0],[351,209,.08,81,28,1,2],
    [256,278,.03,132,43,1],[255,163,.41,96,38,1],
    [183,371,-.21,139,53,1],[169,256,-.33,104,36,0],[219,372,.63,113,36,1],
    [110,375,-.39,102,33,1],[194,377,.21,99,38,0],[313,373,.59,92,39,1]
  ])pad(...p);
  stubble(143,366,81,straw,33);stubble(280,368,65,sage,17);
  sheet('blueAgave',8401,432,320,.67,1.54,'Sunny hillside and residential plantings');
  function sword(dx,dy,belly,w,front){
    const x=214+rnd(-9,10),y=318+rnd(-4,12);
    const d=hypot(dx,dy),nx=-dy/d,ny=dx/d;
    const endX=x+dx,endY=y+dy;
    const dark=front?'#23473b':'#163b30',color=pick(['#3c6857','#52765b','#496b55','#457566','#5e8366']);
    const base=grad(x,y,endX,endY,dark,color,front?'#98ad85':'#6e916b');
    const light=grad(x,y,endX,endY,'#1c4338','#477568',front?'#d0d7a2':'#94b593');
    const pt=(t,k)=>[x+dx*t+nx*(belly*4*t*(1-t)+k*w*(1-t)*(.35+1.79*t)),y+dy*t+ny*(belly*4*t*(1-t)+k*w*(1-t)*(.35+1.79*t))];
    for(let sign of [-1,1]){
      c.beginPath();c.moveTo(x,y);
      for(let j=0;j<=14;j++)c.lineTo(...pt(j/14,sign));
      for(let j=14;j>=0;j--)c.lineTo(...pt(j/14,-.12));
      c.closePath();c.fillStyle=sign<0?light:base;c.fill();
      c.strokeStyle=sign<0?'#d8d59faa':'#1a443c88';c.lineWidth=1.26;
      c.beginPath();c.moveTo(...pt(0,sign));
      for(let j=1;j<=14;j++)c.lineTo(...pt(j/14,sign));c.stroke();
      for(let t=.26;t<.91;t+=.07){
        const [u,v]=pt(t,sign);
        line('#d6d19f',1.17,u,v,u+sign*nx*3-dx*.013,v+sign*ny*3-dy*.013)
      }
    }
    line('#6e4f2a',1.35,endX,endY,endX+dx*.041,endY+dy*.041)
  }
  for(let i=0;i<16;i++){
    const a=i*2.4;
    sword(174*sin(a),-rnd(155,248)*(1-.46*abs(sin(a))),rnd(-31,23),rnd(22,39),false)
  }
  for(let i=0;i<9;i++){
    const a=i*.307-1.18;
    sword(137*sin(a),-rnd(196,288)*cos(a),rnd(-18,17),rnd(20,37),false)
  }
  for(let i=0;i<13;i++){
    let a=sin(i*2.4);
    sword(a*185,-rnd(64,152)*(1-.68*abs(a)),a>0?-rnd(12,54):rnd(12,54),rnd(28,47),true)
  }
  return manifest
}
