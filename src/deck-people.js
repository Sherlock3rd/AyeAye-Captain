/* Local +Z is forward. All blocks share the same foot origin so that the
   renderer can pivot complete sleeves at 10 and trousers at 6. */
window.crewModel = function crewModel(id, add) {
  'use strict';
  const ink = '#19172b', boot = '#352337', leather = '#693625';
  const brass = '#ffbe39', sun = '#ffe587', linen = '#fff4d5', red = '#df3532';
  // Coat, shade, trim, hair, hair highlights, face, skin shadow.
  const [coat, dark, trim, hair, lock, skin, cheek] = [
    ['#1ebacd','#124762','#69f6ec','#3e2033','#803939','#ffce95','#e88761'],
    ['#ec742a','#793523','#ffbe49','#703322','#b14a20','#db8656','#b45e37'],
    ['#ffc236','#bd5d15','#ffec95','#ab4424','#f0732b','#ffce92','#ef8866'],
    ['#23b481','#135950','#91ffcb','#362642','#785051','#e99a6a','#ce6e48'],
    ['#e43536','#792637','#ff7842','#322235','#613633','#bf673c','#923725'],
    ['#9760e5','#4a326d','#d29aff','#362346','#794588','#ffd299','#eb9068'],
    ['#173866','#101f40','#ffdc62','#42252d','#71392e','#fac38b','#cc734e'],
    ['#157e88','#153853','#8fe8cf','#c7c5ad','#f7e8c7','#cf875f','#a9503a'],
    ['#189c90','#134351','#7aecdc','#4c3029','#996140','#e59e64','#ae5232'],
    ['#df7036','#873134','#ffe18e','#7c392c','#d77a38','#ffe0ae','#ed8f5b'],
    ['#387fc6','#233465','#89e3ff','#d9ccab','#fff2ce','#be7a55','#9a4536'],
    ['#739235','#2d422e','#ddf579','#413333','#7f4e39','#ffc884','#dc7a55'],
    ['#cc5b75','#77354b','#ffad93','#452333','#92425b','#fbb37b','#cd6251'],
    ['#a44d34','#502623','#ffc070','#898887','#dad4b6','#af7254','#92452a'],
    ['#7052ae','#432869','#d4b1ff','#232237','#423f70','#e7a874','#ac5b4a'],
    ['#c3923f','#5b3426','#ffe398','#37242a','#794736','#d6976c','#933938']
  ][id];
  const box = (x,z,y,w,d,h,c) => add('body',x,z,y,w,d,h,c);
  const broad = [1,4,6,8,10,13].includes(id);
  const chest = broad ? 7 : 6;
  const half = chest/2;
  const cuffs = [brass, leather, linen, linen, ink, brass, brass, linen][id%8];
  const scarf = [red, brass, red, linen, ink, '#54dddf', red, sun][id%8];

  for (const side of [-1,1]) {
    const leg = side<0 ? 'legL' : 'legR', arm = side<0 ? 'armL' : 'armR';
    const hip = side*(broad ? 1.65 : 1.45), x = side*(half+1);
    add(leg,hip,.5,0,2.6,4.2,.7,ink);
    add(leg,hip,.5,.7,2.5,4.05,1.3,boot);
    add(leg,hip,0,2,2.45,3,.65,leather);
    add(leg,hip,0,2.65,2.2,2.7,3.35,'#253253');
    add(arm,x,0,5.1,2,2.35,1.8,skin);
    add(arm,x,0,6.9,2.3,3,.9,cuffs);
    add(arm,x,0,7.8,2.35,3.25,2.7,coat);
    add(arm,x,0,10.5,2,2.85,.55,id===0 ? brass : trim);
  }
  box(0,0,4.7,chest,4.2,1.4,dark);
  box(0,0,6.1,chest,4.5,4.7,coat);
  box(0,2.3,6.1,2,.4,4,linen);
  box(0,0,6,chest+.25,4.8,1,leather);
  box(0,2.5,6,1.7,.5,1,brass);
  box(0,0,10.25,chest+.3,4.95,1.1,scarf);
  box(-1,2.65,9.3,1.4,.8,1.6,scarf);
  box(-half,-.45,5.1,1.5,2.5,2.1,leather);
  box(-half,-.45,6.9,1.6,2.6,.7,brass);

  // A stepped jaw, a wraparound hairline and visible ears read from either beam.
  box(0,0,11.35,5.5,5.8,.8,cheek);
  box(0,0,12.15,8,7,5.65,skin);
  box(0,-2.7,12,8.45,2.55,6.1,hair);
  box(0,-.3,17.8,8.4,8,1.1,hair);
  box(0,-.4,18.9,6.7,6.8,1,lock);
  box(-1.9,3.4,16.5,4.6,1,1.4,hair);
  box(2.85,3.3,17,2.4,1,1.2,lock);
  for (const s of [-1,1]) {
    box(s*4.1,0,14,1,5.5,4,hair);
    box(s*4.15,1.05,12.95,1.2,1.9,1.8,skin);
    box(s*2,3.6,13.75,1.1,.4,1.95,ink);
    box(s*3.05,3.55,13.05,1,.3,.6,cheek);
  }
  box(0,3.75,13.35,1,.75,.65,skin);

  if(id>=8){
    const cap=[leather,trim,linen,leather,coat,ink,trim,dark][id-8];
    const brim=[9,8,11,12,8,12,9,10][id-8];
    box(0,0,17.85,brim,8.7,1.1,cap);
    box(0,-.3,18.95,8,7.6,1.9,cap);
    box(0,-.4,20.85,id%2?5:7,6,1,id%2?lock:dark);
    box(0,3.75,18.35,8,.9,.85,trim);
    if(id===8||id===13){
      box(0,3.55,11,6,1.2,1.55,hair);box(.2,3.7,10,4,1.1,1.25,lock);
      box(0,2.62,5.5,5,.7,4.2,leather);
    }else if(id===9||id===14||id===12){
      for(const s of [-1,1])box(s*3.7,-3.15,9.8,2.7,2.8,6.9,hair);
      box(3.7,-3.15,9.5,3,3,1,trim);
      box(3,3.95,17.75,2,1,2,sun);
    }else{
      box(-2,3.93,14.4,2.9,.86,1.35,dark);
      box(-2,4.4,14.5,1.4,.45,.7,brass);
      for(let i=0;i<4;i++)box(-2.1+i*1.2,2.56,9.6-i,1.4,1,1.4,brass);
    }
    if(id===11||id===13||id===15)box(-4,1,19.7,1.6,1.4,3.6,id===11?linen:red);
  } else if (id===0) {
    // Gilded folded brim and a vermilion feather.
    box(0,-4.4,9.3,4,2.45,6,hair);
    box(0,-4.4,11.3,4.15,2.6,1,red);
    box(0,-.35,18.2,12,9.5,1.1,dark);
    box(0,-.5,19.3,8,7.2,2.2,'#192d50');
    box(0,3.7,18.9,7,2,2.4,'#192d50');
    box(0,3.7,21.3,7,2,.65,brass);
    box(0,4.8,19.2,1.6,.5,1.7,sun);
    for (const s of [-1,1]) {
      box(s*4.65,.05,19.3,2.7,8,.8,brass);
      box(s*2,2.4,7.3,.8,.5,2.3,brass);
    }
    box(-4,0,19.8,1.6,2.2,2.5,red);
    box(-5,-.8,21.7,1.5,2.1,1.4,'#ff6540');
  } else if (id===1) {
    // Smith's apron and raised copper goggles.
    box(0,2.65,5,5.1,.7,5,leather);
    box(0,3.05,6,3,.3,1.9,'#b35828');
    box(0,3.63,12,6,.65,1.4,hair);
    box(0,3.45,11,4,1.2,1.1,lock);
    box(0,-.1,17.5,9.8,8.5,1.7,leather);
    for (const s of [-1,1]) {
      box(s*2.1,4.2,16.95,3.3,1.3,3,brass);
      box(s*2.1,4.93,17.4,2.35,.4,2,'#226182');
      box(s*2.5,5.14,18.45,1,.22,.8,'#9afafa');
    }
  } else if (id===2) {
    box(0,2.7,4.95,5,.7,3.3,linen);
    box(0,2.8,8.25,3.45,.6,1.7,linen);
    for (const s of [-1,1]) {
      box(s*4,-2.85,11.1,2.5,3.5,4.4,lock);
      box(s*4,-2.85,12,2.7,3.6,1,red);
    }
    box(0,-.1,17.7,9.2,8,2,'#eddbbb');
    box(0,-.2,19.7,11.5,9,2.5,linen);
    box(-1,-.4,22.2,6,7,1,'#fffef7');
    box(4,-.5,21.5,2.8,6.8,1.1,'#fffdfa');
  } else if (id===3) {
    box(0,-.15,17.25,9.5,8.5,2.4,linen);
    box(0,4.3,17.95,3.2,.5,.85,red);
    box(0,4.3,17.25,1,.55,2.4,red);
    box(0,-2.95,5.95,5.5,1.6,4.6,linen);
    box(0,-3.85,7.7,3,.4,1,red);
    box(0,-3.87,6.7,1,.4,3,red);
    box(0,-2.9,14.25,4.5,3.5,3,lock);
  } else if (id===4) {
    box(0,-.05,16.75,9.8,8.65,2.1,red);
    box(0,-.1,18.85,8.8,7.8,1.1,'#bc212a');
    box(-3.55,-4.4,15,3,2,3.5,'#8b192b');
    box(-4.6,-5,12.6,2,1.6,3.5,red);
    box(0,3.45,11.65,6.5,1,1.45,hair);
    box(0,3.1,11.1,4.4,1.1,.85,lock);
    box(4.7,1,12.4,.6,1.5,1.5,brass);
    for (let i=0;i<4;i++) box(i*1.4-2,2.8,6.9+i*.8,1.6,.8,1.2,leather);
  } else if (id===7) {
    box(0,0,17.7,10,9,1.5,dark);
    box(0,0,19.2,9,8,2.1,linen);
    box(0,3.9,17.8,8,4,1,dark);
    box(0,4.2,19,1.9,1,2,brass);
    for(const side of [-1,1]){
      box(1.4*side,3.85,11.9,3.25,1.1,1.25,hair);
      box(3.4*side,2.3,11.8,1.1,2.8,2.4,hair);
    }
    box(0,2.8,10.4,4,2,1.3,hair);
  } else if (id===6) {
    // The captain's cape fans out behind the boots. Keep the gold device
    // visible when viewed from behind and the flared brim visible from above.
    const crimson='#a41329', scarlet='#f22b29', white='#fffefa';
    box(0,-2.9,8,9.5,1.6,3.4,crimson);
    box(0,-3.7,5,10.1,1.65,4.9,scarlet);
    box(0,-4.6,2.9,10.8,1.7,3.2,scarlet);
    box(0,-4.65,2.4,10.9,1.8,.7,brass);
    box(0,-4.67,6.2,1,1,4,sun);
    box(0,-4.69,7.7,3.4,1,.9,sun);
    for (const s of [-1,1]) {
      const arm=s<0?'armL':'armR';
      add(arm,4.65*s,0,9.93,3.5,4.2,1.45,brass);
      add(arm,4.65*s,0,11.38,3,3.55,.55,sun);
      add(arm,5.97*s,0,9.1,.8,3.65,1.7,'#db8827');
      box(4.5*s,-4.68,3.2,1.1,1.9,4.1,crimson);
      box(s*1.95,2.4,7.1,.8,.65,3.15,brass);
      box(s*2.6,3.65,15.95,1.9,.65,.6,hair);
      box(s*2.1,3.82,12.5,3,.74,.83,lock);
    }
    box(0,3.1,11.1,4.1,1.2,1.3,hair);
    box(0,2.85,9.9,1.5,1,1.5,sun);
    box(0,0,18.15,13.5,8.8,1.05,ink);
    box(0,.25,19.2,9.2,7,2.7,dark);
    box(0,3.95,18.95,7,2.4,2.4,coat);
    box(0,3.95,21.35,6.5,2.4,.85,brass);
    box(0,5.3,19.1,1.3,.65,2.6,sun);
    box(0,5.32,20.05,3.5,.7,.85,sun);
    box(0,-3.85,19.2,8.2,1.8,1.9,coat);
    box(0,-3.85,21.1,8.2,1.8,.8,brass);
    for (const s of [-1,1]) {
      box(4.3*s,3.3,18.8,2,2.2,1.9,dark);
      box(4.3*s,3.32,20.7,2,2.3,.8,brass);
      box(5.6*s,-.5,19.2,2.9,6.4,2,coat);
      box(5.6*s,-.5,21.2,2.9,6.4,.8,brass);
      box(6.6*s,-1.05,21.9,1.45,4.7,.85,sun);
    }
    box(-3.4,1.75,21.4,2.2,2,1.7,'#dc2934');
    box(-4.55,.1,22.75,2.1,3.25,1.55,white);
    box(-5.5,-2,23.45,2.7,3.4,1.05,white);
    box(-6.2,-4.3,22.85,2.2,2.2,1.1,linen);
  } else {
    box(0,-3.45,9,5.5,2.3,5,hair);
    box(0,-.45,18,10.6,9.45,1.3,dark);
    box(0,-.65,19.3,9,8,1.7,coat);
    box(1,-1.1,21,6.5,5.8,.9,trim);
    box(2.9,4.25,18,1.5,.5,1.7,brass);
    box(0,3.86,14.95,7.5,.35,.5,brass);
    for (const s of [-1,1]) {
      box(s*2,3.9,13.35,2.75,.44,.45,brass);
      box(s*3.35,3.9,13.6,.48,.44,1.6,brass);
    }
    box(1,-3.35,5,2.6,2,4.8,linen);
    box(1,-3.35,7.3,2.8,2.2,1,leather);
  }
};
