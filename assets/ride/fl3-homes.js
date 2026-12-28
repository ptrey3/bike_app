// Local axes U along the chosen elevation, V outward from that elevation.
// A plot fronting the greenbelt shows a patio. Street fronts have driveways.
function neighborhood({point,beam,quad,rgb}){
  const {abs,min,max,cos,sin,sign}=Math;
  const clamp=(n,a,b)=>min(b,max(n,a));
  const palettes=[
    // plaster, roof, fascia, woodwork, accent masonry
    [0xe4d4b9,0x685848,0xf4ebd8,0x74513e,0xa76f55],
    [0xf1dfc1,0xa6563d,0x633f2b,0x486460,0xb6896a],
    [0xe7e1d6,0x4f5257,0x444743,0xaf7345,0x947e70],
    [0xc1bfac,0x82634d,0xf4eadd,0x445a57,0x975d45],
    [0xe8c59b,0xae6344,0x5f4231,0x69493a,0x996145],
    [0xe4dbca,0x766960,0x544036,0x86573c,0x90776b],
    [0xd5dad2,0x505355,0xf6ede1,0x2f5156,0xa56750],
    [0xe9d1ad,0x785142,0x714a33,0x573831,0xa26f52]
  ];
  return function home(d,x,w,z,yaw=0,height=0,r=Math.random){
    const [X,Y,Z]=point(x,d),co=cos(yaw),si=sin(yaw);
    // Preserve the measured rectangle at every bearing, then dress its inward side.
    const swap=abs(co)>abs(si),mirror=r()>.5?1:-1;
    const ux=mirror*(swap?-si:co),ud=mirror*(swap?co:si);
    const vx=-sign(x||1)*abs(swap?co:si);
    const vd=-vx*ux/ud;
    const a=clamp((swap?z:w)||13,6.6,24)*.5,b=clamp((swap?w:z)||11,5.8,21)*.5;
    const road=(d>2848&&d<3498)||(d>6546&&d<6617)||(d>9860&&d<10329)||(d>17644&&d<17843);
    const roll=r(),style=Math.floor(r()*palettes.length)%palettes.length;
    const [wall,tile,trim,wood,stone]=palettes[style];
    const clay=style===1||style===4,modern=style===2||style===6;
    const high=height>=5.85||(!height&&roll>.84);
    const H=clamp((height||4.1)-(high?3.38:1.06),2.86,3.57);
    const pitch=modern?.16:clay?.307:.238+r()*.07;
    const hip=clay||(!modern&&r()>.47),over=modern?.88:.54+r()*.25;
    const shade=(color,k)=>(Array.isArray(color)?color:rgb(color)).map(v=>v*k);
    const ground=(u,v)=>{
      const distance=d+ud*u+vd*v;
      const lateral=X+ux*u+vx*v-point(0,distance)[0];
      return point(lateral,distance)[1];
    };
    // Take samples directly beneath rigid corners, even on bends where X varies.
    const corners=[ground(-a,b),ground(a,b),ground(-a,-b),ground(a,-b),Y];
    const base=max(Y,corners[0]-.32,corners[1]-.32,max(...corners)-H+.64)+.095;
    const bottom=min(...corners)-base-3.6;
    const P=(u,v,h)=>[X+ux*u+vx*v,base+h,Z-ud*u-vd*v];
    const Q=(color,a,b,c,e)=>quad('box',color,a,b,c,e);
    const face=(u,U,v,l,h,col)=>Q(col,P(u,v,l),P(U,v,l),P(U,v,h),P(u,v,h));
    const flank=(u,v,V,l,h,col)=>Q(col,P(u,v,l),P(u,V,l),P(u,V,h),P(u,v,h));
    const top=(u,U,v,V,y,col)=>Q(col,P(u,v,y),P(U,v,y),P(U,V,y),P(u,V,y));
    const sun=(dx,dd)=>.76-.23*dx+.08*dd;
    const front=sun(vx,vd);
    function walls(u,U,v,V,l,h,col){
      face(u,U,V,l,h,shade(col,front));
      face(u,U,v,l,h,shade(col,sun(-vx,-vd)));
      flank(u,v,V,l,h,shade(col,sun(-ux,-ud)));
      flank(U,v,V,l,h,shade(col,sun(ux,ud)));
    }
    function block(u,U,v,V,l,h,col){
      walls(u,U,v,V,l,h,col);
      top(u,U,v,V,h,shade(col,1.08));
    }
    function roof(u,U,v,V,y,depth,hp,color,detail){
      const A=u-depth,B=U+depth,C=v-depth,D=V+depth;
      const m=(C+D)*.5,run=(D-C)*.5,cut=hp?min((B-A)*.41,run*.96):0;
      const peak=y+clamp(run*pitch,.61,2.23);
      const low=y-.17;
      walls(A,B,C,D,low,y,trim);
      top(A,B,C,D,low,shade(trim,.46));
      for(const i of [-1,1]){
        const e=i>0?D:C;
        const k=.95+.32*i*(-vx+.24*vd);
        const n=detail?(clay?10:5):1;
        // Slightly alternating courses follow the hip taper to the ridge.
        const at=(t,j)=>P(j>0?B-cut*t:A+cut*t,e+(m-e)*t,y+(peak-y)*t);
        for(let j=0;j<n;j++){
          const t=j/n,f=(j+1)/n;
          Q(shade(color,k*(j%2?.91:1.04)),at(t,-1),at(t,1),at(f,1),at(f,-1));
        }
        const end=i<0?A:B, p=P(end-i*cut,m,peak);
        Q(shade(hp?color:wall,hp?.87-.24*i*ux:.66),P(end,C,y),P(end,D,y),p,p);
      }
      top(A+cut,B-cut,m-.069,m+.069,peak+.021,shade(color,1.27));
      return peak;
    }
    walls(-a,a,-b,b,bottom,0,0x948271);
    walls(-a,a,-b,b,0,H,wall);
    // Horizontal shade and low, contrasting brick or stone plinth.
    face(-a,a,b+.017,H-.57,H,shade(wall,front*.65));
    face(-a,a,b+.018,0,.52,shade(stone,front));
    for(const i of [-1,1]){
      const u=i*(a+.012);
      flank(u,-b,b,H-.56,H,shade(wall,.49));
      flank(u,-b,b,0,.49,shade(stone,.76));
      for(let j of [-1,1]){
        const m=j*b*.49,w=min(1.44,b*.31),h=1.02+r()*.19;
        flank(u,m-w,m+w,h,2.32,trim);
        flank(u+i*.019,m-w+.089,m+w-.089,h+.09,2.23,0x3c5258);
        flank(u+i*.039,m-.031,m+.031,h,2.32,trim);
      }
      const l=i*a*.48,t=min(1.75,a*.32);
      face(l-t,l+t,-b-.02,.77,2.4,trim);
      face(l-t+.091,l+t-.091,-b-.043,.85,2.31,0x394c50);
    }
    const ridge=roof(-a,a,-b,b,H,over,hip,tile,abs(x)<47);
    // Glass, reveal, clerestory and sash. The outward offset is fixed in metres.
    function opening(l,h,v,bottom,cap,slider){
      face(l,h,v,bottom,cap,0x423c37);
      face(l+.061,h-.061,v+.024,bottom+.051,cap-.051,trim);
      face(l+.127,h-.127,v+.042,bottom+.116,cap-.11,slider?0x34484b:0x384b52);
      face(l+.128,h-.128,v+.057,cap-.543,cap-.116,0x637c80);
      if(!slider)face(l+.07,h-.07,v+.066,cap-.574,cap-.515,trim);
      const parts=h-l>2.35?3:2;
      for(let k=1;k<parts;k++){
        const m=l+(h-l)*k/parts;
        face(m-.034,m+.034,v+.075,bottom+.075,cap-.07,trim);
      }
      face(l-.05,h+.05,v+.105,bottom-.048,bottom+.029,shade(trim,.76));
    }
    const border=-a+min(5.92,a*.905),project=clamp(.158*b,.65,1.31);
    const row=b+project,entry=border+.845;
    const garage=road&&abs(x)-a*abs(ux)-b*abs(vx)>4.8;
    if(garage){
      // A shallow forward wing, sometimes with its own transverse gable.
      walls(-a+.061,border,b-.12,row,bottom,H-.29,wall);
      const topY=H-.208;
      if(!hip&&!modern){
        const g=(-a+border)*.5,p=P(g,row+.42,topY+.785),back=b-1.98;
        block(-a,border,b-.21,row+.42,H-.295,topY,trim);
        const backPeak=P(g,back,topY+.785);
        Q(shade(tile,.62),P(-a,back,topY),P(border,back,topY),backPeak,backPeak);
        Q(shade(wall,.68),P(-a,row+.42,topY),P(border,row+.42,topY),p,p);
        for(const t of [-a,border]){
          Q(shade(tile,t<0?.8:1.06),P(t,back,topY),P(t,row+.42,topY),p,backPeak);
          Q(trim,P(t,row+.431,topY),P(t,row+.431,topY-.13),P(g,row+.431,topY+.655),P(g,row+.431,topY+.785));
        }
      }else block(-a-.13,border+.19,b-.18,row+.42,H-.295,topY,tile);
      const l=-a+.314,h=border-.223;
      face(l-.09,h+.09,row+.022,0,2.413,shade(trim,.65));
      face(l,h,row+.042,.04,2.317,modern?wood:shade(wall,.77));
      for(let k=1;k<5;k++)face(l,h,row+.06,.45*k,.45*k+.028,shade(wall,.39));
      for(let k=0;k<4;k++)face(l+(h-l)*(k+.10)*.25,l+(h-l)*(k+.90)*.25,row+.082,1.92,2.144,0x415153);
      // Flared apron ends above its local ground samples. Skip steep sites.
      const reach=min(6.9,(abs(x)-a*abs(ux)-row*abs(vx)-(x<0?9.1:3.3))/abs(vx));
      if(reach>.6&&abs(ground((l+h)*.5,row+reach)-base)<1.16){
        const edge=(t,i)=>{const u=t+(t===l?-1:1)*.53*i*i,v=row+reach*i;
          return P(u,v,(ground(u,v)-base)*i+.073)};
        for(let j=0;j<3;j++)Q(shade(0xc6bca8,j===1?.93:1),edge(l,j/3),edge(h,j/3),edge(h,(j+1)/3),edge(l,(j+1)/3));
      }
    }else{
      // Patio side. Large sliders and individual shaded rafter ends face the parks.
      opening(-a+.32,border-.095,b+.05,.169,2.45,true);
      const end=b+1.52;
      top(-a+.02,border+.14,b,end,2.56,shade(wood,.65));
      face(-a+.02,border+.14,end,2.43,2.61,wood);
      for(const u of [-a+.18,border-.031])walls(u-.071,u+.071,end-.19,end-.034,bottom,2.51,wood);
      for(let i=0;i<5;i++){
        const u=-a+.22+(border+a-.35)*i*.25;
        face(u-.06,u+.06,end+.025,2.51,2.69,shade(trim,.96));
      }
    }
    face(entry-.634,entry+.634,b+.093,.023,2.41,shade(wood,.47));
    face(entry-.506,entry+.506,b+.115,.07,2.25,wood);
    face(entry-.30,entry+.30,b+.127,1.24,2.053,0x4d6263);
    face(entry+.32,entry+.397,b+.16,.97,1.086,0xe1b775);
    opening(entry+.83,a-.29,b+.062,modern?.38:.72,2.46,false);
    if(!high){
      block(entry-.71,entry+.71,b+.009,b+.795,-.36,.101,0xb4a998);
      if(garage||modern)block(entry-.78,entry+.82,b-.05,b+1.09,2.49,2.65,wood);
      if(!modern){
        for(let i=0;i<5;i++)face(entry+.87,a-.31,b+.05,.063+i*.096,.082+i*.096,shade(stone,.44));
      }
    }else{
      const l=-a*.7,h=a*.87,v=b*.747;
      const eave=max(ridge+.83,H+2.27);
      walls(l,h,-b*.65,v,H-.35,eave,modern?wall:shade(wall,.89));
      roof(l,h,-b*.65,v,eave,.46,hip,tile,false);
      for(let i=0;i<2;i++){
        const m=l+(h-l)*(.25+.5*i),half=(h-l)*.166;
        face(m-half,m+half,v+.06,eave-1.47,eave-.36,trim);
        face(m-half+.087,m+half-.087,v+.074,eave-1.388,eave-.446,0x415661);
        face(m-.038,m+.038,v+.097,eave-1.446,eave-.379,trim);
      }
      for(let u of [l-.04,h+.04])flank(u,-b*.34,b*.27,eave-1.32,eave-.41,0x40525b);
    }
    if(!modern&&r()>.21){
      const u=a*.88,v=-b*.151,h=ridge+.72;
      block(u-.47,u+.44,v-.47,v+.47,H-.58,h,stone);
      block(u-.55,u+.53,v-.55,v+.55,h,h+.135,0x5a4941);
      for(let k=1;k<=4;k++){
        const y=h-.15*k;
        face(u-.47,u+.44,v+.481,y-.023,y,shade(stone,.46));
        flank(u+.452,v-.47,v+.47,y-.023,y,shade(stone,.52));
      }
    }
  };
}
