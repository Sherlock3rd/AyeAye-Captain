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
    for(let j=0;j<4;j++)put(x,gunBay?-21:-25,j*4,2,gunBay?18:26,4,j%2?plank:oak);
    put(x,gunBay?-21:-25,16,3,gunBay?17:22,1,honey);
    for(const z of [gunBay?-30:-37,-12]){
      put(x,z,0,4,3,16,timber);
      put(x,z,16,4,3,1,brass);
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
  for(const x of [178,215,300,381,424])partition(x);
  // Chart table, chair, parchment with islands and a small brass compass.
  bench(148,-22,28,12,9);
  bench(127,-22,8,8,6);
  put(123,-22,0,1,8,14,timber);
  put(123,-22,14,2,8,1,honey);
  put(127,-22,6,7,7,1,red);
  put(147,-22,9,16,9,0.5,ivory);
  for(const x of [139,155])put(x,-22,9.5,2,10,1.5,brass);
  put(144,-23,9.5,5,3,0.5,teal);
  put(146,-21,9.5,3,2,0.5,teal);
  put(151,-20,9.5,2,2,0.5,red);
  put(159,-20,9,4,4,1,brass);
  put(159,-20,10,2,2,1,iron);
  light(136,-25,9);
  // Bookcase on the far wall.
  put(159,-34,0,23,3,16,timber);
  for(const y of [2,9]){
    for(let i=0;i<6;i++)
      put(151+i*3,-31,y,2.5,3,4+i%3,[teal,red,plank,green][i%4]);
    put(159,-32,y-1,23,7,1,oak);
  }
  put(159,-32,16,23,7,1,honey);

  bed(233,-24,teal,mint);
  bed(277,-27,'#376195','#91c5e0');
  box(255,-28,0,10);
  light(255,-28,10.5);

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

  // Infirmary. Mark the bed and medicine chest from above and in profile.
  bed(465,-21.5,white,mint);
  put(469,-21.5,7,7,2,0.5,red);
  put(469,-21.5,7.5,2,7,0.5,red);
  put(438,-27,0,18,13,13,ivory);
  put(438,-27,13,19,14,1,mint);
  put(438,-20.25,6,9,0.5,3,red);
  put(438,-19.75,3,3,0.5,9,red);
  for(const [i,c] of [green,teal,red].entries())bottle(432+i*6,-27,14,c);
  for(const x of [242,343])box(x,30,0,7);
  bench(277,30,9,8,6);
  bench(365,30,9,8,6);

  // Hold. Heavy stores aft, repair tools at the bench, round shot forward.
  deck=2;
  for(const x of [163,174,226,238,288,371,439])
    cask(x,x<180||x>410?-17.5:-23);
  for(const x of [250,262,274])box(x,-23,0,11);
  for(const x of [256,268])box(x,-23,11.5,10);
  light(288,-23,10.5);

  bench(337,-23,48,13,9);
  put(333,-30,9,43,2,13,timber);
  put(333,-30,22,44,2,1,honey);
  for(const x of [317,326,335]){
    put(x,-28,12,1.5,2,7,oak);
    put(x,-28,19,6,2,2,steel);
  }
  // Anvil and clamp.
  put(348,-23,9,11,6,2,iron);
  put(348,-23,11,6,5,4,iron);
  put(347,-23,15,14,6,2,steel);
  put(341,-23,16,3,4,1,steel);
  put(319,-19,9,7,4,2,iron);
  for(const x of [316,322])put(x,-19,11,1,4,3,steel);
  light(358,-24,9);
  for(const x of [425,430])for(const z of [-20,-15])put(x,z,0,4.5,4.5,4.5,iron);
  put(427.5,-17.5,4.5,4.5,4.5,4.5,steel);
  for(const x of [227,236,286,354,376])box(x,26.5,0,8);
};
