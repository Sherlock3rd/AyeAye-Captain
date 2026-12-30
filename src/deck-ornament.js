// Raised relief for the quarter gallery, rigging channels and gilded prow.
// Mounted to the upper fittings batch so section cuts also trim the sculpture.
window.deckOrnament=function deckOrnament(p){
  'use strict';
  const bronze='#a9682f', gold='#dea34b', light='#ffcf75', gleam='#ffe1a0';
  const black='#1a1920', tar='#353035', oak='#70402e';
  const {beam}=StackShip.slice(0);
  for(const side of [-1,1]){
    // Deadeyes on outboard channels. Twin rope holes and pale lanyards
    // leave a readable rhythm even when the ship is viewed at a distance.
    for(const mast of [163,286,429]){
      // Match the main shrouds and stop the channel at the gangway (x=297).
      const edge=beam(mast),main=mast===286,center=main?282:mast,width=main?30:39;
      p(center,side*(edge+3),-.5,width,13,2.5,oak);
      p(center,side*(edge+9),-.5,width,2,2,bronze);
      for(let n=-2;n<=2;n++){
        const x=center+n*(main?6:8),z=side*(edge+6);
        p(x,z,-7,2,2,9,black);
        p(x,side*(edge+3),-8,3,7,2,tar);
        p(x,z,1,5,4,5,black);
        p(x,z,9,5,4,5,black);
        for(const y of [2,10]){
          p(x,z+side*2,y,4,1,3,bronze);
          for(const dx of [-1,1])p(x+dx,z+side*2.7,y+1,1,1,1,tar);
        }
        for(const dx of [-1,1])p(x+dx,z,6,1,1,3,'#d1aa6c');
        p.line([x,z,14],[x,side*48,19],1.6,tar);
      }
    }

    // Stepped gilt cornices and a dark gallery frieze over the stern lights.
    const trim=(x,z,y,w,d,h,c)=>p(x,side*z,y,w,d,h,c);
    // The quarter gallery projects over the rising bulwark. Keep each
    // window outside the rail at that station, including its lower panes.
    for(const x of [89,101,113,125]){
      const z=Math.max(52,beam(x)+3);
      trim(x,z-4,3,12,10,27,black);
      trim(x,z+1,5,12,2,1.5,gold);
      trim(x,z+1,7,11,2,15,bronze);
      trim(x,z+2,8,9,2,13,'#d76c24');
      trim(x,z+3,9,8,2,11,'#ffae3b');
      trim(x,z+3.3,14,8,2,6,'#ffe590');
      trim(x-2,z+3.55,16,2,2,4,'#fff1be');
      trim(x,z+4,8,1.2,2,13,oak);
      trim(x,z+4,14,10,2,1.2,oak);
      trim(x,z+3,6,11,3,1.3,light);
      trim(x,z+1,23,12,3,2,bronze);
      trim(x,z+2,25,12,3,1.5,light);
      trim(x,z-2,27,12,9,2,black);
      trim(x,z-2,29,12,11,1.5,light);
    }
    trim(109,47,31,62,3,6,black);
    for(let j=0;j<5;j++){
      const x=83+j*12;
      const z=Math.max(52,beam(x)+3);
      trim(x,z+1,6,2,5,17,bronze);
      trim(x,z+3,8,1,2,13,light);
      for(const y of [6,21])trim(x,z+3,y,4,3,2,gold);
      // A line of short chevrons picks up the scrollwork above the stern.
      for(let t=-2;t<=2;t++)trim(x+3+t*2,49,34-Math.abs(t),2,2,1.5,t?gold:gleam);
    }
    // Spur knees curling back under the gallery, confined to the stern.
    for(const x of [88,119,139]){
      for(let j=0;j<5;j++){
        const px=x+j;
        trim(px,beam(px)+4-j*.6,3-j*2,3,4,3,bronze);
        trim(px,beam(px)+6-j*.6,4-j*2,2,1,1.5,light);
      }
    }

    // Heraldic sea eagle. Each feather has a stepped tip, an amber underside
    // and a warm highlight; the two fans separate in plan and in profile.
    for(let i=0;i<6;i++){
      const startX=549-i,startZ=4+i*1.6,startY=11+i*2;
      const length=14+i*2;
      for(let j=0;j<length;j+=2){
        const t=j/length;
        const x=startX-j*.95,z=startZ+j*(.54+i*.04),y=startY+t*t*(6+i*2)+t*2;
        trim(x,z,y,3.5,3,3,t>.74?gold:bronze);
        trim(x,z+1,y+2,3,2,1.6,t>.68?gleam:light);
      }
    }
    for(let j=0;j<9;j++){
      const z=5+j;
      trim(550-j,z,13+j,5,4,5,gold);
      trim(551-j,z+1,16+j,3,3,2,light);
    }
    // Keel-side gilt scroll below the bird.
    for(let j=0;j<22;j++){
      const x=514+j*2;
      const z=Math.max(4,beam(x)+1);
      const y=-10+Math.round(.04*j*j);
      trim(x,z,y,3,4,3,bronze);
      trim(x,z+1,y+2,3,3,1.5,light);
    }
  }
  // Bronze-faced timber ram, tapered on both axes at the waterline.
  const ramBase=(window.DeckWaves?.waterline??-52)-5;
  for(let j=0;j<15;j++){
    const x=493+j*6,half=14-j*.83,y=ramBase+j*.12;
    p(x,0,y,7,half*2,half*1.6,tar);
    p(x,0,y+half*1.6,7,half*2+1,2,j<4?oak:gold);
    for(const side of [-1,1]){
      p(x,side*half,y+1,7,2,half*1.25,bronze);
      if(!(j%3))p(x,side*(half+1),y+2+half*.6,2,2,2,gleam);
    }
  }
  // The upper beak encloses the tip of the bowsprit carving.
  p.line([536,0,0],[554,0,16],8,bronze);
  p(552,0,12,12,14,11,gold);
  p(556,0,18,12,13,11,light);
  p(562,0,24,10,8,4,bronze);
  p(565,0,26,9,7,3,light);
  p(569,0,23,3,5,4,gold);
  for(const s of [-1,1]){
    p(558,s*7,25,3,1.5,2,black);
    p(557,s*7,27,6,2,1.6,gleam);
    for(let j=0;j<5;j++){
      p(551-j,s*7,11+j*2,4,2,1.5,light);
      p(550-j*2,s*(7+j*.58),10+j*2,6,1.5,1.3,bronze);
      p(547-j*2,s*(7+j*.58),11+j*2,4,1.6,1.1,gleam);
    }
  }
  // Brass sun at the centre of the taffrail, flanked by curling leaves.
  p(76,0,29,4,86,10,black);
  p(73,0,28,3,91,2,bronze);
  p(73,0,39,3,92,2,light);
  for(const s of [-1,1])for(let j=1;j<=20;j++){
    const z=s*j*2;
    p(73,z,33+Math.round(Math.sin(j*.65)*2.2),2,2,2,gold);
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    p(72,Math.round(Math.cos(a)*6),34+Math.round(Math.sin(a)*6),2,2,2,light);
  }
  p(72,0,31,4,8,8,bronze);
  p(70,0,32,2,6,6,light);
};
