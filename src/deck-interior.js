// Each solid is a run of identical horizontal sprite slices.
// Dimensions and heights are local to a deck, with +Z on the near side.
window.deckFurnish = function deckFurnish(add) {
  'use strict';
  const timber='#6c3528', plank='#ab5933', oak='#d88040', honey='#efa94c',
    brass='#ffd275', iron='#35344a', steel='#74758a', shadow='#262437',
    ivory='#fff0c6', white='#ffffee', teal='#2b8991', mint='#93e2cf',
    red='#d73a38', ember='#ff6b28', green='#63a456';
  let deck=1;
  const put=(x,z,y,w,d,h,color)=>add(deck,x,z,y,w,d,h,color);

  // Offset the ribs and trim from their backing panels to avoid coplanar faces.
  function light(x,z,y) {
    put(x,z,y,4,4,1,iron);
    put(x,z,y+1,3,3,4,'#ffed80');
    put(x,z,y+5,4,4,1,honey);
    put(x,z,y+6,2,2,1,timber);
  }
  function partition(x) {
    const gunBay=x===381||x===215;
    // Leave the aft side of the forward gun accessible above the sill.
    // The frame still closes the same room, below the rammer's path.
    for(let j=0;j<4;j++){
      const cut=x===381&&j>=2;
      put(x,cut?-17:gunBay?-21:-25,j*4,2,cut?10:gunBay?18:26,4,j%2?plank:oak);
    }
    put(x,x===381?-17:gunBay?-21:-25,16,3,x===381?10:gunBay?17:22,1,honey);
    for(const z of [gunBay?-30:-37,-12]){
      const h=x===381&&z===-30?8:16;
      put(x,z,0,4,3,h,timber);
      put(x,z,h,4,3,1,brass);
    }
    light(x,-12,17);
    put(x,gunBay?22:24,0,2,gunBay?16:22,5,plank);
    put(x,gunBay?22:24,5,3,gunBay?15:17,1,honey);
    for(const z of [14,gunBay?30:34]){
      put(x,z,0,4,3,6,timber);
      put(x,z,6,4,3,1,brass);
    }
  }
  function bench(x,z,w,d,h) {
    for(const i of [-1,1])for(const j of [-1,1])
      put(x+i*(w/2-2),z+j*(d/2-2),0,2,2,h-2,timber);
    put(x,z,h-2,w,d,1,plank);
    put(x,z,h-1,w,d,1,honey);
  }
  function box(x,z,y,s) {
    put(x,z,y+1,s-1,s-1,s-2,plank);
    for(const i of [-1,1]){
      put(x+i*(s/2-1),z,y+1,1.5,s,s-2,oak);
      put(x,z,y+(i===1?s-1:0),s,s,1,honey);
    }
    put(x,z,y+s,s-1,1,0.5,timber);
    for(let j=0;j<s-3;j++)
      put(x+j-(s-4)/2,z+s/2-0.25,y+1+j,1,0.5,1,oak);
  }
  function cask(x,z,y=0) {
    // Stepped octagonal section, iron hoops and a light staved lid.
    function ring(base,w,h,c) {
      put(x,z,base,w,w-4,h,c);
      for(const i of [-1,1])put(x,z+(w/2-1)*i,base,w-4,2,h,c);
    }
    ring(y,8,2,plank);
    ring(y+2,10,1,iron);
    ring(y+3,9,5,oak);
    ring(y+8,10,1,iron);
    ring(y+9,8,1,honey);
    put(x,z,y+10,1,7,0.5,plank);
  }
  function bottle(x,z,y,c) {
    put(x,z,y,3,3,4,c);
    put(x,z,y+4,1.5,1.5,1.5,c);
    put(x,z,y+5.5,1.5,1.5,0.5,brass);
    put(x,z+1.5,y+1,2,0.25,2,ivory);
  }
  function bed(x,z,cover,band) {
    bench(x,z,27,12,4);
    put(x-13,z,4,1.5,12,6,timber);
    put(x-13,z,10,1.5,12,1,honey);
    put(x,z,4,25,11,2,ivory);
    put(x-9,z,6,5,9,2,white);
    put(x+4,z,6,17,12,1,cover);
    put(x+4,z+5.75,4,17,0.5,2,cover);
    for(const offset of [-2,9]){
      put(x+offset,z,7,2,12,0.5,band);
      put(x+offset,z+6.1,4,2,0.3,3,band);
    }
  }

  // Living deck. Keep the central lane and stair landings open.
  for(const x of [178,215,381,424])partition(x);
  // Reuse the existing stern deckhouse underneath the raised helm.
  deck=0;
  bed(110,-22,teal,brass);
  bench(108,22,25,12,9);put(108,22,9,20,10,1,ivory);
  put(91,0,0,6,22,17,timber);put(95,0,16,3,20,1,honey);
  // Solid stern bulkhead behind the slats. Keep both faces in the same
  // wall batches as the doorway so cutting into the cabin hides the trim.
  for(const side of [-1,1]){
    const board=(z,y,d,h,x,w,c)=>put(x,side*z,y,w,d,h,c);
    board(26,0,34,27,139,2.32,'#3f2422');
    const strakes=['#975533','#84432d','#ac5e32','#995030'];
    for(let row=0;row<8;row++){
      const y=.15+row*3.32;
      board(26,y,33.96,3.17,139,2.68,strakes[(row+(side>0?2:0))%4]);
      // Short lengths of exposed grain catch light under the roof.
      board(17+(row*11)%20,y+.45+(row%2),5+row%5,.31,140.39,.10,'#bf7341');
    }
    for(const z of [12.45,33.66,41.26]){
      board(z,0,1.72,26.95,139,3.6,timber);
      board(z-.49,.08,.36,26.78,140.92,.24,oak);
      for(const y of [2.3,21.45])board(z,y,2.03,1.22,139,4,iron);
    }
    for(const y of [3,21,25.5]){
      board(26.88,y,31.5,.61,139,4.55,'#633421');
      board(26.88,y+.61,31.5,.42,139,4.98,y===25.5?brass:honey);
    }
    // A dark rebate behind the hinge keeps the leaf free to swing.
    board(9.39,0,2.96,23.65,138.37,1.52,'#482823');
    board(10.42,0,2.14,23.6,140.04,3.14,'#552b1e');
    board(10.47,.3,1.43,22.72,141.75,.44,'#b56933');
    board(9.84,.3,.32,22.72,142.07,.2,honey);
    for(const y of [.17,20.6]){
      board(10.48,y,2.26,2,140.08,4.34,shadow);
      board(10.48,y+1.37,2.38,.59,140.08,4.58,honey);
      board(10.48,y+.33,.72,.7,142.34,.28,brass);
    }
  }
  // Gilded lintel and stepped brass compass above the centre line.
  put(139.6,0,23.32,4.25,22.6,3.68,'#442626');
  put(139.65,0,23.5,4.75,22.92,.55,honey);
  put(139.65,0,26.12,4.8,23.45,.85,brass);
  put(142,0,24.06,.36,21.32,1.99,shadow);
  for(const side of [-1,1]){
    put(142.32,side*6.4,24.84,.29,6.32,.4,honey);
    put(142.55,side*2.32,24.58,.52,1.3,.9,brass);
  }
  for(const [width,base,height,c] of [[3.72,23.56,3.1,shadow],[2.3,23.34,3.78,shadow],
    [2.73,24.61,.89,honey],[1.48,24.04,2.12,honey],[.7,23.42,3.36,brass]])
    put(c===shadow?142.34:142.75,0,base,c===shadow ? .46 : .42,width,height,c);
  put(143.12,0,24.71,.34,.72,.7,ivory);
  deck=1;
  bench(145,-24,28,12,9);put(145,-24,9,23,10,1,ivory);
  // Former lower private room becomes a public chart desk.

  // Shared bunk fixtures are built from DeckRoutine.spots.
  // Infirmary. Mark the bed and medicine chest from above and in profile.
  bed(465,-21.5,white,mint);
  put(469,-21.5,7,7,2,0.5,red);
  put(469,-21.5,7.5,2,7,0.5,red);
  put(438,-27,0,18,13,13,ivory);
  put(438,-27,13,19,14,1,mint);
  put(438,-20.25,6,9,0.5,3,red);
  put(438,-19.75,3,3,0.5,9,red);
  for(const [i,c] of [green,teal,red].entries())bottle(432+i*6,-27,14,c);


  // Hold. Heavy stores aft, repair tools at the bench, round shot forward.
  deck=2;
  for(const x of [163,174,226,238,288,371,439])
    cask(x,x<180||x>410?-17.5:-23);
  for(const x of [250,262,274])box(x,-23,0,11);
  for(const x of [256,268])box(x,-23,11.5,10);
  light(288,-23,10.5);

  // Galley. Firebox, broad iron pot, handles, ladle and loaves.
  put(320,-27,0,17,15,8,'#99463a');
  put(320,-19.25,1,11,0.5,6,shadow);
  for(let i=-1;i<=1;i++)put(320+i*3,-18.75,1,3,0.5,i===0?5:3,ember);
  put(320,-18.25,1,4,0.5,3,brass);
  put(320,-27,8,18,16,1,steel);
  put(320,-27,9,10,9,2,shadow);
  put(320,-27,11,13,11,5,iron);
  put(320,-27,16,14,12,1,steel);
  put(320,-27,17,12,10,0.5,'#db6531');
  for(const x of [312,328])put(x,-27,14,3,4,1,iron);
  put(324,-29,17.5,1,1,5,brass);
  put(317,-26,17.5,2,2,0.5,green);
  bench(351,-27,36,14,9);
  for(const z of [-30,-24]){
    put(341,z,9,10,5,2,'#c36923');
    put(341,z,11,8,4,1.5,'#f7b955');
    for(const x of [339,342])put(x,z,12.5,1,3,0.5,ivory);
  }
  for(const [x,z,c] of [[352,-28,red],[355,-24,green],[351,-23,ember]]){
    put(x,z,9,4,4,3,c);
    put(x,z,12,1,1,1,green);
  }
  bottle(361,-30,9,teal);
  bottle(366,-30,9,green);

  for(const x of [425,430])for(const z of [-20,-15])put(x,z,0,4.5,4.5,4.5,iron);
  put(427.5,-17.5,4.5,4.5,4.5,4.5,steel);
  for(const x of [227,236,286,354,376])box(x,26.5,0,8);
};
