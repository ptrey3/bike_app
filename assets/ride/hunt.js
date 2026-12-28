// Family game. Stations are in renderer metres, never GPS metres or lap seconds.
// Each stop has two clues so a second player can take a different turn.
const TrailHunt = (() => {
  const stops = [
    {
      key: 'rails', scene: 3930, name: 'Sunny Hills', patch: 'Rail tracker',
      description: 'Two rails run along the left of a dirt path, opposite a tall fence.',
      clues: [
        ['What rolls on those two steel rails?', ['A tractor', 'A train', 'A canoe'], 1, 'Think of a long line of cars pulled by a locomotive.'],
        ['Which side of the trail are the tracks on?', ['Left', 'Right', 'Overhead'], 0, 'Look opposite the fence, on your left.']
      ],
      fact: 'The short beams under the rails are called ties. They keep the rails the right distance apart.'
    },
    {
      key: 'cactus', scene: 8723, name: 'Castlewood', patch: 'Desert detective',
      description: 'A green plant with broad pads, sharp spines and orange flowers grows on the hillside.',
      clues: [
        ['Which plant stores water in its prickly pads?', ['A palm', 'An oak', 'A cactus'], 2, 'Think of a spiny desert plant that needs very little rain.'],
        ['What helps protect a prickly pear cactus?', ['Spines', 'Feathers', 'A shell'], 0, 'Its prickles are sharp, like tiny needles.']
      ],
      fact: 'Those green pads look like leaves, but they’re actually stems that store water.'
    },
    {
      key: 'lake', scene: 12568, name: 'Laguna Lake', patch: 'Lake lookout',
      description: 'Water stretches along the left bank. Small waves move across the lake.',
      clues: [
        ['Which side of the trail is the lake on?', ['Left', 'Right', 'Both sides'], 0, 'The water is on the side of your left hand.'],
        ['What helps a duck paddle across the lake?', ['Its tail', 'Webbed feet', 'Its beak'], 1, 'Think of the flippers you might wear to swim.']
      ],
      fact: 'A duck spreads its toes to push water back and folds them together on the way forward.'
    },
    {
      key: 'bridge', scene: 14112, name: 'Railway Bridge', patch: 'Bridge scout',
      description: 'The bridge bends to the left, over a pair of railway tracks.',
      clues: [
        ['Which way does this bridge bend?', ['Right', 'Left', 'Straight ahead'], 1, 'Trace the red railing toward the trees on your left.'],
        ['What runs underneath this bridge?', ['A river', 'A ski lift', 'Train tracks'], 2, 'Remember those steel rails from the first stop?']
      ],
      fact: 'Here the bike trail crosses above the railway. You can ride over the tracks without ever touching a rail.'
    },
    {
      key: 'tunnel', scene: 15574, name: 'Bastanchury Road', patch: 'Tunnel explorer',
      description: 'A pair of round openings leads under the road.',
      clues: [
        ['How many tunnels go under the road?', ['One', 'Three', 'Two'], 2, 'They’re twins. Count one opening for each hand.'],
        ['What shape are the tunnel openings?', ['Circles', 'Squares', 'Triangles'], 0, 'Picture the shape of a bicycle wheel.']
      ]
    }
  ];

  // Progress lives only in this page. No rider identifiers, writes or timers.
  function game(){
    let index=0, round=0, earned=false;
    function current(){
      const stop=stops[index];
      const [question,choices,correct,hint]=stop.clues[round];
      const count=index+Number(earned);
      return {stop,question,choices,correct,hint,index,count,earned,complete:count===stops.length};
    }
    function answer(choice){
      if(!earned && choice===current().correct)earned=true;
      return earned
    }
    function next(){
      if(!earned)return;
      index++;
      if(index===stops.length){index=0;round=1-round}
      earned=false
    }
    return {current,answer,next}
  }
  return {game,stops}
})();

function makeTrailHunt({course,icon,pause,restore,repaint}){
  const $=id=>document.getElementById(id);
  const dialog=$('hunt'),clue=$('clue'),game=TrailHunt.game();
  const stops=TrailHunt.stops, total=stops.length;
  let resume=false;
  // Use a calm daylight view even when the underlying ride is a rainy night.
  const startMs=LoopLight.parse('2026-06-01T09:00');
  function draw(ride){
    ride.setLight?.(LoopLight.sun(startMs));
    ride.setGhost?.(null);
    ride.setConditions?.({startMs,elapsed:0,weather:'clear',windMps:0,mps:0,speed:1,reducedMotion:true});
    ride.draw(course.fromScene(game.current().stop.scene))
  }
  function render(){
    const {stop,question,choices,index,count,earned,complete}=game.current();
    const badges=stops.map(({key},i)=>i<count?TrailBadges[key]:'<span>'+(i+1)+'</span>').join('');
    $('patches').innerHTML=badges;
    dialog.classList.toggle('collected',earned);
    dialog.classList.toggle('complete',complete);
    const title=text=>'<h2 id="question" tabindex="-1">'+text+'</h2>';
    const next=label=>'<button class="huntNext" id="huntNext">'+label+icon('arrow-right')+'</button>';
    if(complete){
      clue.innerHTML='<div class="collection" aria-hidden="true">'+badges+'</div>'+
        title('You found all '+total+' patches!')+'<p id="discovery">From the rails to the twin tunnels, you spotted every stop. Pass it on for five different clues.</p>'+
        '<div class="huntActions"><button id="huntDone" class="huntNext">Back to ride</button>'+
        '<button id="huntNext" class="glass">Play again with new clues</button></div>';
      $('huntDone').onclick=()=>dialog.close()
    }else if(earned){
      clue.innerHTML='<div class="earnedPatch">'+TrailBadges[stop.key]+'</div>'+
        '<div class="huntTag">'+count+' of '+total+' patches</div>'+title(stop.patch+'!')+
        '<p id="discovery">'+stop.fact+'</p>'+next('Next stop')
    }else{
      clue.innerHTML='<span id="sceneDescription" hidden>'+stop.description+'</span>'+
        '<div class="huntTag">Stop '+(index+1)+' of '+total+' · '+stop.name+'</div>'+
        title(question)+'<div class="huntAnswers">'+choices.map((choice,i)=>
          '<button data-choice="'+i+'">'+choice+'</button>').join('')+'</div>'+
        '<p id="huntHint" role="status">Take turns spotting clues to collect all five patches.</p>';
      $('question').setAttribute('aria-describedby','sceneDescription');
      for(const button of clue.querySelectorAll('[data-choice]')){
        button.onclick=()=>{
          if(button.getAttribute('aria-disabled')==='true')return;
          if(game.answer(Number(button.dataset.choice)))render();
          else{
            button.setAttribute('aria-disabled','true');
            $('huntHint').textContent='Try again. '+game.current().hint
          }
        }
      }
    }
    if(earned)$('huntNext').onclick=()=>{game.next();render();repaint()};
    if(earned)$('question').setAttribute('aria-describedby','discovery');
    $('question').focus({preventScroll:true});
    clue.scrollTop=0
  }
  $('startHunt').onclick=()=>{
    resume=pause();
    dialog.showModal();
    render();repaint()
  };
  $('leaveHunt').onclick=()=>dialog.close();
  dialog.onclose=()=>{
    if(dialog.open)return;
    $('startHunt').focus({preventScroll:true});
    restore(resume)
  };
  return {active:()=>dialog.open,draw}
}
