// Illustrated planting and shore offsets for the example scenery.
// Inputs are authored scene distances, independent of the current map line.
(function(){
  let state=71053;
  const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const mix=(lo,hi)=>lo+(hi-lo)*random();
  const plants=[];
  const grove=[0,0,1,2,3,6,9],parks=[0,1,2,3,4,5,9],street=[1,3,4,5,5,7,8],scrub=[1,2,3,9];
  // Station bounds, typical spacing, minimum and maximum setback, types, side.
  for(const [from,to,gap,a,b,palette,side] of [
    [32,1160,14,5,16,parks],[1240,1590,9,5,14,grove,1],
    [1640,2510,7,4,11,grove,-1],[1650,2490,17,13,19,grove,1],
    [2620,2825,19,5,12,scrub],[2870,3480,22,12,20,street],
    [3760,4110,19,5,13,parks,1],[4195,4890,14,5,17,parks],
    [5100,5850,36,8,21,scrub],[6080,6510,11,4,13,parks],
    [6800,7860,21,6,13,street,1],[8090,8610,53,11,25,scrub],
    [9240,9810,48,9,26,scrub],[9920,10240,25,11,20,street],
    [10360,10610,24,7,15,scrub],[11200,11400,17,7,14,parks],
    [11690,12310,14,5,18,parks,1],[12420,12965,13,5,13,grove,1],
    [13090,14080,15,6,18,parks],[14190,14350,33,9,16,parks,1],
    [14470,14610,28,8,17,parks,1],[14990,15500,22,7,19,parks,1],
    [15760,16300,36,10,27,grove],[16900,17030,26,8,16,street],
    [17110,17625,23,7,15,street,-1],[17670,17995,21,14,25,street]
  ]){
    for(let d=from+random()*gap;d<to;d+=gap*mix(.65,1.45)){
      const k=palette[Math.floor(random()*palette.length)],x=(side||(random()>.5?-1:1))*mix(a,b);
      const h=k===5?mix(13,20):k===6?mix(5,10):k===1?mix(11,19):mix(7,15);
      plants.push([Math.round(d),Math.round(x*10)/10,Math.round(h*10)/10,k]);
    }
  }
  // Cross-trail offsets in metres, sampled every 5 scene metres. Keep the
  // south creek path and the lakeshore clear of the edge of the rendered trail.
  window.PLANTING=plants.sort((a,b)=>a[0]-b[0]);
  window.BANKS=[
    Array.from({length:125},(_,i)=>5.7+.93*Math.sin(i*.15)+.46*Math.cos(i*.54)+.77*Math.cos(i*.071)),
    Array.from({length:228},(_,i)=>6.4+1.35*Math.cos(i*.133)+.75*Math.sin(i*.29))
  ];
})();
