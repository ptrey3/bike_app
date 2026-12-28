/* Seeded vegetation and atmospheric layers. All artwork is created locally. */
function randomStream(seed){
  let n=seed|0;
  return ()=>{n=(Math.imul(n,1664525)+1013904223)|0;return (n>>>0)/4294967296};
}
function makeArt(){
  const {sin,cos,PI,sqrt,pow,abs}=Math,TAU=PI*2;
  const art={};let c,r=randomStream(1228);
  function sheet(name,w,h=w){
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;c=canvas.getContext('2d');
    return art[name]=canvas;
  }
  function path(col,...p){
    c.fillStyle=col;c.beginPath();c.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.fill();
  }
  function stroke(col,w,x,y,X,Y){
    c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
  }
  function oval(col,x,y,w,h=w,a=0){
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,a,0,TAU);c.fill()
  }
  const pick=arr=>arr[Math.floor(r()*arr.length)];
  function sky(){
    sheet('sky',3072,1120);
    const g=c.createLinearGradient(0,0,0,818);
    for(let [t,v] of [[0,'#2878a2'],[.43,'#68bbd4'],[.73,'#abdadf'],[.94,'#ffedc7'],[1,'#ffdab4']])g.addColorStop(t,v);
    c.fillStyle=g;c.fillRect(0,0,3072,1120);
    for(let j=0;j<25;j++){
      const x=r()*3072,y=60+600*r(),w=80+r()*290;
      for(let k=0;k<48;k++){
        let a=(r()-.45)*2,ww=w*(.04+r()*.26);
        oval('rgba(255,250,234,'+(.02+r()*.11)+')',x+w*a,y+14*a-30*r()*(1-abs(a)),ww,ww*(.028+r()*.15),-.025)
      }
    }
    let sun=c.createRadialGradient(955,485,0,955,485,481);
    for(let [at,col] of [[0,'#fffce9ff'],[.06,'#fff9dbee'],[.16,'#fff9d59a'],[.6,'#ffecc43a'],[1,'#fff2cc00']])sun.addColorStop(at,col);
    c.fillStyle=sun;c.fillRect(0,0,3072,1120);
    // A hazy inland skyline, with lower foothills and pockets of roofs.
    for(let i=0;i<4;i++){
      let h=633+i*39,p=.0062-i*.00088;
      let colors=['#94a7b9','#8596a7','#788e8e','#778574'];
      const ridge=x=>h+(27-i*4)*sin(x*p+i*7.37)+(13-i)*sin(x*p*1.91+i)+6*sin(x*p*5.78+i*12)+2*sin(.094*x+i)+r()*1.75;
      c.beginPath();c.moveTo(-5,1120);
      for(let x=0;x<=3072;x+=1)c.lineTo(x,ridge(x));
      c.lineTo(3072,1120);c.fillStyle=colors[i];c.fill();
      for(let x=0;x<=3072;x+=1){
        const y=ridge(x);
        if(i<2&&x%5===0)path('#fbe5cb0b',x,y,x+5,y+1,x-45-r()*39,y+80,x-74-r()*20,y+80);
        if(i>1&&r()>.4){
          const w=2+6*r();
          oval(pick(['#657b70','#65776e','#82907d','#728073']),x,y-1,w,w*(.53+r()));
          if(i===3&&sin(x*.034)>.21&&r()<.46){
            const yy=y-2-7*r();
            c.fillStyle=pick(['#c9b7a6','#b5bab9','#e3d3b8']);c.fillRect(x,yy,13,11);
            path('#947568',x-2,yy,x+6,yy-4,x+15,yy);
          }
        }
      }
      let mist=c.createLinearGradient(0,h-45,0,h+75);
      mist.addColorStop(0,'#ffeedb1b');mist.addColorStop(1,'#ffe2c2cf');
      c.fillStyle=mist;c.fillRect(0,h-45,3072,460)
    }
  }
  sky();
  r=randomStream(521);
  function leaves(x,y,a,b,pal){
    oval(pal[0],x,y,a*.8,b*.73);
    for(let n=0;n<122;n++){
      const ang=r()*TAU,t=Math.sqrt(r()),v=sin(ang)*t,u=cos(ang)*t;
      const l=Math.min(3,Math.max(0,Math.floor(1.4-1.5*v-.98*u+r()*1.4-.6)));
      let k=(.063+r()*.17)*a;
      const X=x+a*u,Y=y+b*v;
      oval(pal[l],X,Y,k,k*(.5+r()*.35),r()-.5);
      if(n%3===0){
        for(let j=0;j<6;j++)oval(pal[Math.min(l+(r()>.5?1:0),4)],X+(r()-.55)*k*3,Y+(r()-.6)*k*2,k*.34,k*.14,r()*3);
      }
    }
  }
  const greens=[
    ['#172f2c','#264432','#436036','#789044','#a8b84d'],
    ['#203e34','#365843','#5a783b','#899b46','#c5c858'],
    ['#172f2e','#24413a','#42634c','#6a885b','#9bb068'],
    ['#263e35','#425634','#6a7735','#9c9e44','#d7c665']
  ];
  function tree(id,base,pal,tall){
    sheet(id,1024);let buds=[];
    function limb(x,y,w,len,ang,n){
      const segments=4;
      for(let i=0;i<segments;i++){
        ang=course.clamp(ang+(r()-.49)*(n===5?.14:.56),-1.32,1.32);
        const ux=cos(ang),uy=sin(ang),X=x+uy*len/segments,Y=y-ux*len/segments;
        let W=w*.92;const shade=n>3?"#3d302b":"#493931";
        path(shade,x-ux*w,y-uy*w,x+ux*w,y+uy*w,X+ux*W,Y+uy*W,X-ux*W,Y-uy*W);
        if(i===0)oval(shade,x,y,w*.87,w*.92);
        path(shade,x-ux*w,y-uy*w,x+ux*w,y+uy*w,X+ux*W+uy*3,Y+uy*W-ux*3,X-ux*W+uy*3,Y-uy*W-ux*3);
        path(n>3?'#8d6548':'#78604a',x-ux*w,y-uy*w,x-ux*w*.5,y-uy*w*.5,X-ux*W*.74,Y-uy*W*.74,X-ux*W,Y-uy*W);
        for(let j=0;j<6;j++){
          const k=r()*1.89-.98;
          stroke(k<-.52?'#c8a67685':'#241e2066',w*.048,x+ux*k*w,y+uy*k*w,X+ux*k*W,Y+uy*k*W)
        }
        x=X;y=Y;w=W;
        if(i===2&&n>=3&&n<5&&r()<.6)buds.push([x,y,len*.65])
      }
      if(n>1){
        let f=tall?.74:1;
        limb(x,y,w*.8,len*(n===5?base:.57+r()*.34),ang*.81-(.18+r()*.92)*f,n-1);
        limb(x,y,w*.75,len*(n===5?base:.64+r()*.26),ang*.83+(.25+r()*.87)*f,n-1);
        if(n===5||n===3)limb(x,y,w*.68,len*(n===5?base*1.1:.71),ang*.62+.52*(r()-.5),n-1);
      }else buds.push([x,y,63+r()*51]);
    }
    c.save();c.translate(512,1024);c.scale(.81,.967);c.translate(-512,-1024);
    limb(512,1040,tall?24:41,tall?425:348,(r()-.5)*.3,5);
    buds.sort((a,b)=>a[1]-b[1]);
    for(let [x,y,w] of buds){
      x=Math.max(w+4,Math.min(1020-w,x));y=Math.max(w+28,Math.min(610-w*.75,y));
      leaves(x,y,w,tall?w*.97:w*.69,pal)
    }
    c.restore()
  }
  tree('oak',.72,greens[0],false);tree('oak2',.76,greens[1],false);tree('gum',.51,greens[2],true);
  function palm(){
    sheet('palm',512,1024);
    for(let i=0;i<123;i++){
      let x=247+17*sin(i*.020),y=1024-i*6.77,w=14-i*.049;
      c.fillStyle=pick(['#63503d','#907155','#77644b']);c.fillRect(x-w,y,w*2,8);
      path('#e6bb828a',x-w,y,x-w*.45,y,x-w*.29,y+7,x-w,y+7);
      stroke('#382e2d99',1.7,x-w,y,x+w,y+2)
    }
    for(let i=0;i<46;i++){
      const ang=i*2.399, dx=cos(ang)*(120+r()*92),dy=sin(ang)*(110+60*r()),arc=r()*70+40;
      const color=pick(['#324634','#466331','#5a742f','#8d9338','#254631']);
      if(i<8)path('#69482d',258,201,230+70*r(),315+54*r(),277,207);
      for(let j=0;j<28;j++){
        let t=j/28,x=259+dx*t,y=204+dy*t-arc*4*t*(1-t),s=sin(PI*t)*30+6;
        path(color,x-3,y-4,x+5,y+5,x+dx/20,y+dy/20-arc*(1-2*t)*.24);
        for(let p of [-1,1])path(color,x-4,y,x+dx*.095+p*s*.55,y+s*(1+p*.56)+12*r(),x+5,y-2)
      }
    }
  }
  palm();
  for(let i=0;i<4;i++){
    sheet('shrub'+i,384,256);
    for(let j=0;j<14;j++){
      let x=(r()-.5)*262,t=80+r()*(104-abs(x)*.58);
      stroke('#6a522e',4,192,256,192+x,256-t);
      leaves(192+x,256-t,29+r()*27,27+r()*34,greens[i]);
    }
    for(let j=0;j<352;j++){
      let x=(r()-.5)*310;
      oval(pick(['#a29f4f','#758852','#cbba66','#d6c256','#6c7031']),192+x,256-85-r()*(105-abs(x)*.52),3,1.95,r()*3)
    }
  }
  for(let n=0;n<3;n++){
    sheet('grass'+n,256,192);
    for(let i=0;i<186;i++){
      const x=30+r()*196,u=(x-127)/98,X=x+u*16+r()*58-29,y=187-(24+148*r()**1.5)*(1-.62*abs(u));
      const col=pick(n===1?['#54702c','#839137','#afab47','#b6ad41','#63774b']:['#966529','#bf8034','#d6a340','#eebe56','#fbce69','#ffe9a1']);
      path(col,x-1.3,192,X,y,x+1.36,192);
      if(r()>.84)oval(n===2?'#ffba21':col,X,y,1.15,3+r()*6,.45*u)
    }
  }
  sheet('agave',256);
  for(let n=0;n<50;n++){
    let t=(r()-.5)*2, x=128+t*128,y=(abs(t)*140+16+74*r());
    path(pick(['#284639','#41614a','#698757','#597a60']),115,255,x,y,145,255);
    path('#a7ba7f',114,255,x,y,119,255)
  }
  sheet('cactus',256);
  for(let i=0;i<20;i++){
    let x=128+(r()-.5)*148,y=242-r()*96;
    for(let j=0;j<2;j++){
      oval(pick(['#365442','#567849','#738c51']),x,y,22,42,(x-128)*.005);
      for(let k=0;k<16;k++)oval('#d2c775',x+(r()-.5)*28,y+(r()-.5)*48,1,1.5);
      y-=47;x+=(r()-.5)*40;
    }
    if(i%3===0)oval('#d55732',x,y,5,9,-.5)
  }
  sheet('grain',512);
  const img=c.createImageData(512,512);
  for(let i=0;i<img.data.length;i+=4){
    img.data[i]=r()*255;img.data[i+1]=r()*255;img.data[i+2]=r()*255;img.data[i+3]=255;
  }
  c.putImageData(img,0,0);
  sheet('gravel',1024);
  c.fillStyle='#808080';c.fillRect(0,0,1024,1024);
  for(let i=0;i<30000;i++){
    const x=r()*1024,y=r()*1024,w=r()**5*4+.3;
    oval(pick(['#646464','#525252','#666666','#757575','#929292','#a4a4a4']),x,y,w,w*.57,r()*2);
    if(w>1.55)oval('#ababab',x-1,y-1,w*.68,w*.33)
  }
  // Make a seamless pattern of dappled light with cutouts between leaves.
  sheet('canopy',1024,2048);
  c.fillStyle='white';c.fillRect(0,0,1024,2048);
  for(let j=0;j<42;j++){
    let X=r()*1024,Y=r()*2048;
    for(let i=0;i<72;i++){
      let a=r()*TAU,w=r()*172,x=X+cos(a)*w,y=Y+sin(a)*w*.65;
      for(let k=0;k<10;k++){
        const u=(x+(r()-.5)*67+1024)%1024,v=(y+(r()-.5)*58+2048)%2048;
        oval('#000000a8',u,v,r()*12+1,r()*7+1,r()*3);
      }
    }
  }
  sheet('mesh',128);
  for(let i=-2;i<4;i++)for(let j=-2;j<4;j++){
    stroke('#192c29',3.2,i*64,j*64,i*64+64,j*64+64);
    stroke('#132821',3.2,i*64,j*64,i*64-64,j*64+64)
  }
  art.sign=(name,sub)=>{
    let canvas=sheet('s'+name,768,328);
    c.fillStyle='#513e2e';c.fillRect(0,0,768,328);
    for(let i=0;i<780;i++)stroke(pick(['#291e1833','#ceb78135','#0d1a0e34']),r()*2,0,r()*324,768,r()*330);
    c.fillStyle='#193c32';c.fillRect(10,10,748,308);
    c.strokeStyle='#ffeec5';c.lineWidth=4;c.strokeRect(26,26,716,276);
    c.textAlign='center';c.fillStyle='#fff3cf';
    c.font='800 43px Arial';c.fillText('F U L L E R T O N',384,100,611);
    c.font='900 79px Arial';c.fillText(name.toUpperCase(),384,200,635);
    c.font='bold 35px Arial';c.fillStyle='#e5e991';c.fillText(sub,384,265,615);
    return canvas;
  };
  art.marker=(name)=>{
    const canvas=sheet('marker'+name,768,140);
    c.fillStyle='#104735';c.fillRect(0,0,768,140);
    c.strokeStyle='#f5f2e4';c.lineWidth=5;c.strokeRect(6,6,756,128);
    c.fillStyle='#fffef6';c.textAlign='center';c.font='bold 78px Arial';
    c.fillText(name,384,99,685);return canvas;
  }
  return art;
}
