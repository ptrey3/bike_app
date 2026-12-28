// Vehicle axes in metres: u is the passenger side, h is up, v is forward.
function vehicle(x,d,yaw,variant,col,{point,beam,quad,rgb}){
  const [X,Y,Z]=point(x,d), c=Math.cos(yaw), s=Math.sin(yaw);
  const P=([u,h,v])=>[X+c*u+s*v,Y+h,Z+s*u-c*v];
  const q=(paint,a,b,e,f)=>quad('box',paint,P(a),P(b),P(e),P(f));
  const tint=(paint,t)=>rgb(paint).map(k=>k*t);
  const body=t=>tint(col,t), truck=variant===2, suv=variant===1;
  const [W,L,h,H,r,ax,bf,br,tf,tr]=[
    [.886,2.29,.94,1.46,.323,1.39,1.07,-1.76,.37,-.99],
    [.936,2.35,1.075,1.74,.362,1.42,1.05,-2.061,.43,-1.76],
    [.989,2.69,1.17,1.86,.39,1.635,1.21,-.84,.57,-.69]
  ][variant];
  const K=W-.124,F=L-.285,B=W-.045,T=W-.231,base=r-.086;
  const dark=0x202429,black=0x13161a,chrome=0xb9c6c9;
  const face=(z,l,a,u,b,color)=>q(color,[l,a,z],[u,a,z],[u,b,z],[l,b,z]);
  const side=(z,l,a,u,b,color)=>q(color,[z,a,l],[z,a,u],[z,b,u],[z,b,l]);
  // Low contact patch and shaded underbody.
  const horizontal=(w,y,a,b,color)=>q(color,[-w,y,a],[w,y,a],[w,y,b],[-w,y,b]);
  horizontal(W+.055,.017,-L+.04,L-.04,0x41403b);
  horizontal(W,.034,-F,F,0x282827);
  horizontal(W,base,-F,F,black);
  // The glazing shares the rake of its frame. Offsetting by 9 mm avoids z-fighting.
  function glass(a,b,e,f,off,col,sheen,split){
    const pos=(u,v,o)=>a.map((k,i)=>
      ((1-u)*k+u*b[i])*(1-v)+((1-u)*f[i]+u*e[i])*v+o*off[i]);
    const panel=(l,r,u,v,o,paint)=>q(paint,pos(l,u,o),pos(r,u,o),pos(r,v,o),pos(l,v,o));
    q(body(.81),a,b,e,f);
    panel(.022,.977,.018,.958,.006,dark);
    const panes=split?[[.039,split-.022],[split+.022,.958]]:[[.043,.957]];
    for(const [l,r] of panes){
      panel(l,r,.092,.90,.014,col);
      panel(l,r,.70,.90,.02,sheen);
    }
  }
  for(const i of [-1,1]){
    const sun=i*(s*.34-c*.74)>0;
    const shade=sun?.86:.54, A=W*i;
    // Main slab, sill, belt line, door hardware and mirrors.
    side(A,-F,base,F,h-.105,body(shade));
    side(A+i*.006,-F,base,F,base+.086,dark);
    q(body(shade+.34),[A,h-.105,-F],[A,h-.105,F],[i*B,h,F],[i*B,h,-F]);
    side(A+i*.006,-F,h-.155,F,h-.135,body(shade+.29));
    glass([i*B,h,br],[i*B,h,bf],[i*T,H,tf],[i*T,H,tr],[i,0,0],
      sun?0x334d5b:0x23343e,sun?0x5d7c87:0x405967,suv?.58:truck?.432:.495);
    for(const v of [br+.21,(bf+br)*.5+.094]){
      side(A+i*.012,v,h-.221,v+.16,h-.187,shade>.6?chrome:0x899497);
    }
    const m=bf-.29;
    q(dark,[i*B,h+.025,m],[i*(W+.179),h+.102,m],[i*(W+.152),h+.186,m],[i*B,h+.143,m]);
    q(body(.86),[i*B,h+.143,m],[i*(W+.152),h+.186,m],[i*(W+.141),h+.143,m+.142],[i*B,h+.065,m+.142]);
    // Tapered bumpers and side marker lights.
    for(const j of [-1,1]){
      const a=[A,base,F*j], b=[i*K,base,L*j], u=[i*K,h-.106,L*j], v=[A,h-.105,F*j];
      q(body(.57+shade*.26),a,b,u,v);
      q(body(.87),v,u,[i*K,h-.09,L*j],[i*B,h,F*j]);
      q(j>0?0xe99737:0xbf2024,[A+i*.006,h-.214,F*j],[i*K,h-.237,(L+.008)*j],
         [i*K,h-.13,(L+.008)*j],[A+i*.006,h-.144,F*j]);
    }
    // Eight-sided tire silhouettes and metal rims. The upper tread sits inside the fender.
    for(const j of [-1,1]){
      const z=j*ax,R=r/Math.cos(Math.PI/8);
      const ring=(offset,scale)=>Array.from({length:8},(_,k)=>{
        const t=(k+.5)*Math.PI/4;
        return [i*(W+offset),Math.max(0,r+R*scale*Math.cos(t)),z+R*scale*Math.sin(t)];
      });
      const disk=(p,color)=>{for(let k=0;k<3;k++)q(color,p[k],p[k+1],p[6-k],p[7-k])};
      const a=ring(.026,1),b=ring(-.193,1);
      disk(ring(.009,1.115),0x0d1011);
      disk(a,sun?0x242628:0x191b1d);
      for(let k=1;k<=5;k++)q(k===3?black:0x191b1d,a[k],a[k+1],b[k+1],b[k]);
      disk(ring(.036,.615),sun?0xaab3b6:0x7e8c91);
      const metal=ring(.044,.49);
      q(0x38434a,metal[0],metal[2],metal[4],metal[6]);
      side(i*(W+.052),z-.058,r-.058,z+.058,r+.058,chrome);
    }
  }
  // Nose and tail.
  for(const j of [-1,1]){
    const z=L*j,front=j===1, bp=front?bf:br, tp=front?tf:tr;
    face(z,-K,base,K,h-.09,body(front?.78:.63));
    face(z+j*.01,-K,base,K,base+.125,dark);
    face(z+j*.01,-K,base+.125,K,base+.149,chrome);
    if(front){
      q(black,[-K*.69,base+.147,z+.014],[K*.69,base+.147,z+.014],
        [K*.51,h-.136,z+.014],[-K*.51,h-.136,z+.014]);
      face(z+.017,-K*.52,h-.246,K*.52,h-.213,chrome);
    }else face(z-.011,-K*.46,h-.203,K*.46,h-.162,0x82202a);
    face(z+j*.024,-.169,base+.175,.169,base+.322,0xf2eddd);
    for(const i of [-1,1]){
      face(z+j*.02,i*K*.52,h-(truck&&!front?.391:.242),i*K,h-.129,front?0xa7c7d0:0xb61926);
      face(z+j*.03,i*K*.58,h-.186,i*K*.987,h-.147,front?0xfaf5dd:0xff5642);
    }
    q(body(1.07),[-K,h-.09,z],[K,h-.09,z],[B,h,F*j],[-B,h,F*j]);
    if(truck&&!front){
      horizontal(B,h,-F,br,0x22272a);
      for(const i of [-1,1])q(body(1.09),[i*B,h+.013,-F],[i*(B-.072),h+.013,-F],
        [i*(B-.072),h+.013,br],[i*B,h+.013,br]);
    }else horizontal(B,h,F*j,bp,body(1.13));
    glass([-B,h,bp],[B,h,bp],[T,H,tp],[-T,H,tp],[0,.14,j],
      front?0x42606e:0x283e4a,front?0x7895a0:0x4c6873,0);
  }
  horizontal(T,H,tr,tf,body(1.17));
  if(suv){
    for(const i of [-1,1])side(i*(T-.077),tr+.168,H,tf-.175,H+.064,dark);
  }
}
