/* Local material and sign textures. All text is drawn in the scene, and
   functions cache by name so scrubbing never regenerates an existing texture. */
function surfaces(art){
  let r=randomStream(173981),c;
  const pick=a=>a[Math.floor(r()*a.length)];
  function canvas(k,w,h){
    let a=art[k]=document.createElement('canvas');a.width=w;a.height=h;c=a.getContext('2d');return a
  }
  const rect=(col,x,y,w,h)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  const line=(col,w,x,y,a,b)=>{c.beginPath();c.strokeStyle=col;c.lineWidth=w;c.moveTo(x,y);c.lineTo(a,b);c.stroke()};
  function grit(n,w,h){
    for(let i=0;i<n;i++)rect(pick(['#36190521','#fff2d323','#230d0028']),w*r(),h*r(),1+2*r(),1+r()*2)
  }
  canvas('vine',240,384);
  for(let i=0;i<100;i++){
    let x=19+r()*202,stop=87+r()*(276-Math.abs(120-x)*1.44);
    const tip=16+r()*42+Math.abs(x-120)*.66;
    for(let y=tip;y<stop;y+=7){
      let xx=x+(r()-.5)*7;
      line('#52462b',2,x,y,xx,y+8);
      c.beginPath();c.ellipse(xx,y,4+3*r(),5+6*r(),r()*2-1,0,Math.PI*2);
      c.fillStyle=pick(['#56662c','#465722','#3e581e','#737a31','#8d852e']);c.fill();
      x=xx
    }
  }
  canvas('litter',1024,1024);
  for(let i=0;i<3420;i++){
    let x=r()*1024,y=r()*1024,a=r()*Math.PI*2,h=2+r()**3*20;
    c.save();c.translate(x,y);c.rotate(a);
    if(i%6===0)line('#5b351ea8',1.5,0,0,h*1.7,h*.24);
    else{
      c.fillStyle=pick(['#e6b168','#b37c3e','#775739','#5c412c','#daa550','#b46025','#f1d18d']);
      c.beginPath();c.moveTo(-h*.5,0);c.quadraticCurveTo(h*.13,-h*.4,h*.58,h*.2);c.quadraticCurveTo(h*.05,h*.14,-h*.5,0);
      c.shadowColor='#40280fbb';c.shadowOffsetX=1;c.shadowOffsetY=1;c.fill();
      if(h>9)line('#ffdc966a',.8,-h*.4,0,h*.45,h*.11)
    }
    c.restore()
  }
  canvas('wood',512,256);
  for(let i=0;i<8;i++){
    let x=i*64;
    rect(pick(['#885c40','#84614d','#916b4d','#744e39','#ac886a']),x,0,64,256);
    rect('#3c2c23',x,0,3,256);rect('#d7b389',x+3,0,2,256);
    for(let k=0;k<43;k++){
      let y=r()*256,X=x+5+r()*57;
      line(pick(['#391a0f42','#ffd8ab38']),.4+r()*2,X,y,X+r()*3,y+87*r())
    }
    for(let y of [23,214])rect('#413b32',x+31,y,4,4)
  }
  canvas('block',512,256);rect('#98816a',0,0,512,256);
  for(let j=0;j<4;j++)for(let i=-1;i<4;i++){
    let x=128*i+64*(j%2),y=64*j;
    rect(pick(['#d9c6a8','#bca987','#d5bea0','#d1bb98']),x+2,y+3,126,61);
    rect('#ffebc7',x+2,y+4,125,2)
  }
  grit(16000,512,256);
  canvas('net',128,128);
  for(let i=0;i<4;i++){
    line('#1a302b',2.55,0,i*32+1,128,i*32+1);line('#192c23',2.55,i*32+1,0,i*32+1,128)
  }
  canvas('rust',512,256);rect('#805342',0,0,512,256);
  for(let i=0;i<48;i++)rect('#41160924',r()*512,r()*256,3+r()*5,r()*158);
  for(let i=0;i<4;i++){
    rect('#542e1d',i*128,0,5,256);rect('#c99564',i*128+5,0,2,256);
    for(let j=0;j<8;j++){
      rect('#4e3429',i*128+8,j*32,7,7);rect('#ccac7c',i*128+8,j*32,6,2)
    }
  }
  grit(9000,512,256);
  canvas('garage',512,262);
  rect('#803c2b',0,0,512,262);
  for(let i=0;i<12;i++)rect('#d89369',0,21*i+3,512,2);
  for(let j=0;j<5;j++){rect('#efe1bc',11+99*j,43,91,45);rect('#273d40',15+99*j,47,83,37)}
  grit(4800,512,262);
  canvas('office',512,256);
  rect('#dfc29f',0,0,512,256);
  rect('#f4d5ad',0,0,512,16);rect('#82513a',0,16,512,18);rect('#83684d',0,34,512,11);
  for(let i=0;i<6;i++){
    let x=11+i*82;rect('#fff2d6',x,54,79,177);rect('#223a42',x+4,58,71,168);
    rect('#7495a3',x+5,65,69,53);rect('#537580',x+5,117,69,44);rect('#9bb5b9',x+7,66,2,146);
    rect('#677373',x+4,100,71,4);rect('#879faa',x+4,184,71,4)
  }
  grit(4600,512,256);
  canvas('courtWindows',512,512);
  for(let i=0;i<6;i++){
    let x=i*85;rect('#675b50',x,0,85,512);
    rect('#223139',x+8,0,61,512);rect('#516575',x+15,0,52,129);rect('#455968',x+15,133,52,111);
    rect('#394855',x+15,249,52,122);rect('#a08269',x+70,0,8,512);rect('#e6ccb3',x+78,0,9,512)
  }
  grit(6500,512,512);
  canvas('signal',128,322);rect('#182221',0,0,128,322);rect('#0b1212',4,2,120,319);
  for(let i=0;i<3;i++){
    const y=58+i*103;
    c.fillStyle='#333937';c.beginPath();c.arc(64,y-3,49,0,Math.PI*2);c.fill();
    c.fillStyle=['#722d23','#5a4224','#62e28a'][i];c.beginPath();c.arc(64,y,36,0,Math.PI*2);c.fill();
    rect('#03040582',24,y-30,80,14)
  }
  canvas('warning',256,256);c.translate(128,128);c.rotate(Math.PI*.25);rect('#f8ba28',-90,-90,180,180);c.strokeStyle='#202420';c.lineWidth=5;c.strokeRect(-84,-84,168,168);c.rotate(-Math.PI*.25);
  c.fillStyle='#202420';c.beginPath();c.arc(0,-61,13,0,Math.PI*2);c.fill();
  for(const [x,y,z,t] of [[0,-41,-7,9],[-7,9,-36,58],[-7,9,36,58],[0,-37,-39,-11],[0,-37,31,-17]])line('#202420',16,x,y,z,t);
  canvas('stopSign',256,256);
  c.beginPath();for(let k=0;k<8;k++)c.lineTo(128+124*Math.cos(k*Math.PI/4+Math.PI/8),128+124*Math.sin(k*Math.PI/4+Math.PI/8));
  c.fillStyle='#b52c24';c.fill();c.strokeStyle='white';c.lineWidth=9;c.closePath();c.stroke();
  c.font='bold 72px Arial';c.fillStyle='#fff';c.textAlign='center';c.fillText('STOP',128,154,199);
  art.board=(name,type='trail')=>{
    const id='board-'+type+'-'+name;
    if(art[id])return id;
    canvas(id,768,148);
    const wood=type==='trail',light=type==='stone';
    rect(wood?'#64432c':light?'#d2c7b4':'#174b39',0,0,768,148);
    if(wood)for(let i=0;i<270;i++){
      const x=768*r(),y=148*r();
      line(r()>.5?'#e7ad6724':'#150a032b',r()*3,x,y,x+460*r(),y+r()*5)
    }
    if(!wood&&!light){c.lineWidth=5;c.strokeStyle='#fff8da';c.strokeRect(7,7,754,134)}
    c.fillStyle=light?'#942a24':'#fff2cf';c.font='bold 91px Arial';c.textAlign='center';c.fillText(wood?name.toUpperCase():name,384,107,693);
    grit(5000,768,148);
    return id;
  }
}
