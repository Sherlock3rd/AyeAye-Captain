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
  // Paint each occupied cell once, then merge identical spans along z
  // and through successive y slices. Repeated bunks reuse the same print.
  const prints=new Map();
  function sprite(name,x,z,y,pitch,w,d,h,paint){
    if(!prints.has(name)){
      const ink=[],cells=new Uint16Array(w*d*h),runs=[],last=new Map();
      const pixel=(i,j,k,c)=>{
        let n=ink.indexOf(c);
        if(n<0)n=ink.push(c)-1;
        cells[i+w*(j+k*d)]=n+1;
      };
      const fill=(i,j,k,a,b,f,c)=>{
        for(let v=k;v<=f;v++)for(let u=j;u<=b;u++)for(let t=i;t<=a;t++)pixel(t,u,v,c);
      };
      paint(pixel,fill);
      for(let k=0;k<h;k++)for(let j=0;j<d;j++)for(let i=0;i<w;){
        const off=i+w*(j+k*d),c=cells[off];
        if(!c){i++;continue}
        let a=1,b=1;
        while(i+a<w&&cells[off+a]===c)a++;
        rows:while(j+b<d){
          for(let n=0;n<a;n++)if(cells[off+w*b+n]!==c)break rows;
          cells.fill(0,off+w*b,off+w*b+a);b++;
        }
        const key=[i,j,a,b,c].join(','),prev=last.get(key);
        if(prev&&prev[2]+prev[5]===k)prev[5]++;
        else{
          const run=[i+(a-w)/2,j+(b-d)/2,k,a,b,1,ink[c-1]];
          runs.push(run);last.set(key,run);
        }
        i+=a;
      }
      prints.set(name,runs);
    }
    for(const [i,j,k,a,b,f,c] of prints.get(name))put(x+i*pitch,z+j*pitch,y+k*pitch,a*pitch,b*pitch,f*pitch,c);
  }
  function bench(x,z,w,d,h) {
    const a=w*2-1,b=d*2-1,f=h*2-1;
    sprite('bench'+w,x,z,0,.5,a+1,b+1,f+1,(p,r)=>{
      for(const i of [2,a-5])for(const j of [2,b-5]){
        r(i,j,0,i+3,j+3,f-4,timber);
        r(i,j,0,i+3,j+3,1,iron);r(i,j,2,i+3,j+3,2,honey);
        r(i+1,j,3,i+2,j+3,f-5,plank);
      }
      r(3,3,f-7,a-3,b-3,f-4,timber);
      for(const i of [5,Math.floor(a/2)+1]){
        const m=i+Math.floor(a/2)-6;
        r(i,2,f-6,m,b-2,f-4,plank);
        r(i,2,f-4,m,b-2,f-4,oak);
        for(const j of [1,b-1])r((i+m>>1)-1,j,f-5,(i+m>>1)+1,j,f-5,brass);
      }
      r(0,0,f-3,a,b,f-2,timber);r(0,0,f-1,a,b,f,honey);
      for(let j=1;j<b;j+=5)r(1,j,f,a-1,Math.min(b-1,j+3),f,j%2?oak:plank);
      for(const i of [1,a-1])for(const j of [1,b-1])p(i,j,f,brass);
    });
  }
  function map(x,z){
    sprite('chart',x,z,9,.5,40,20,3,(p,r)=>{
      r(1,0,0,38,19,0,ivory);
      for(const i of [0,37]){
        r(i,0,0,i+2,19,1,'#edbb77');r(i+1,0,2,i+1,19,2,white);
        for(const j of [2,17])r(i,j,2,i+2,j,2,timber);
      }
      for(let i=0;i<8;i++){
        r(9+i,5+Math.floor(i/2),0,9+i,9+Math.floor(i/2),0,i%3?mint:teal);
        p(12+i*3,15-Math.round(4*Math.sin(i*.85)),0,red);
      }
      r(26,6,0,32,6,0,plank);r(29,2,0,29,9,0,plank);p(29,6,0,red);
    });
  }
  function box(x,z,y,s) {
    sprite('crate'+s,x,z,y,1,s,s,s,(p,r)=>{
      const n=s-1;
      r(0,0,0,n,n,n,plank);
      for(const i of [0,n]){
        r(0,0,i,n,n,i,oak);
        r(i,0,0,i,n,n,timber);r(0,i,0,n,i,0,honey);r(0,i,n,n,i,n,honey);
        for(const j of [0,n]){
          r(i,j,0,i,j,n,oak);p(i,j,1,iron);p(i,j,n-1,iron);
        }
        for(let j=1;j<n;j++){p(j,i,j,oak);p(j,j,n,honey)}
      }
    });
  }
  function cask(x,z,y=0){
    sprite('cask',x,z,y,.5,20,20,21,(p,r)=>{
      for(let k=0;k<=20;k++)for(let i=0;i<20;i++)for(let j=0;j<20;j++){
        const a=i-9.5,b=j-9.5,t=Math.hypot(a,b),hoop=k===4||k===5||k===15||k===16;
        if(t>10-Math.floor(Math.abs(k-10)/4)+(hoop?.5:0))continue;
        const stave=Math.round(8*Math.atan2(a,b)/Math.PI);
        p(i,j,k,k===20?(t>7?timber:i%4?oak:plank):hoop?(i===5?steel:iron):stave%2?oak:plank);
      }
      r(12,9,20,13,10,20,brass);
    });
  }
  function bottle(x,z,y,c) {
    sprite('bottle'+c,x,z,y,.5,6,6,12,(p,r)=>{
      r(0,1,0,5,4,7,c);r(1,0,0,4,5,7,c);r(1,1,8,4,4,8,c);
      r(2,2,9,3,3,11,c);r(2,2,11,3,3,11,brass);
      r(1,5,2,4,5,5,ivory);r(1,0,6,1,0,7,mint);
    });
  }
  function bed(x,z,cover,band,tier) {
    const shared=tier!=null,top=shared?tier*2:12,w=shared?46:54,d=shared?22:24;
    const a=w-1,b=d-1,base=top-7;
    sprite('bed'+cover+top,x,z,base*.5,.5,w,d,shared?12:18,(p,r)=>{
      // Only the top bunk owns the posts spanning the gap.
      r(0,0,0,a,b,2,timber);r(0,0,2,a,b,2,honey);
      r(1,1,3,a-1,b-1,6,'#dcb584');r(2,1,4,a-2,b-1,6,ivory);
      r(4,3,7,13,b-3,8,ivory);r(5,4,9,12,b-4,9,white);
      if(!shared){
        r(0,0,3,2,b,14,plank);r(0,2,15,2,b-2,16,oak);
        r(0,4,17,2,b-4,17,honey);
        for(let j=3;j<b-2;j+=4)r(2,j,7,2,j,13,timber);
      }
      const edge=shared?19:17;
      r(edge,0,3,a-2,b,7,cover);r(edge+1,1,8,a-3,b-1,8,cover);
      for(const i of [edge+2,a-6]){
        r(i,0,3,i,b,8,band);r(i+2,0,3,i+2,b,8,ivory);
      }
      for(let i=edge+6;i<a-7;i+=6)for(const j of [4,b-4]){
        p(i,j,8,band);p(i-1,j+1,8,ivory);p(i+1,j+1,8,ivory);p(i,j+2,8,band);
      }
      if(cover===white){
        r(29,10,8,41,13,8,red);r(34,5,8,36,18,8,red);
      }
      for(const i of [0,a-2])for(const j of [0,b-2]){
        r(i,j,0,i+2,j+2,10,plank);r(i,j,9,i+2,j+2,9,honey);r(i+1,j+1,11,i+1,j+1,11,brass);
      }
    });
    if(base>0)for(const i of [-1,1])for(const j of [-1,1]){
      const from=shared?6:0;
      put(x+i*(w-3)*.25,z+j*(d-3)*.25,from,1.5,1.5,base*.5-from,timber);
    }
  }

  // Living deck. Keep the central lane and stair landings open.
  for(const x of [178,215,381,424])partition(x);
  // Reuse the existing stern deckhouse underneath the raised helm.
  deck=0;
  bed(110,-22,teal,brass);
  // Port-side cabin lining, in the same cutaway batch as the outer wall.
  for(let j=0;j<9;j++)put(111,-38.5,j*3,38,1,2.85,['#80402e','#854833','#713c2d'][j%3]);
  for(const y of [3,20])put(111,-37.8,y,38,.5,.6,honey);
  for(const x of [95,108,124]){
    put(x,-37.3,0,1.8,1,26,timber);
    for(const y of [3,20])put(x,-37.1,y,2,1.1,1,brass);
  }
  light(120,-35,11);
  bench(108,22,25,12,9);map(108,22);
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
  bench(145,-24,28,12,9);map(145,-24);
  // Former lower private room becomes a public chart desk.

  for(const spot of window.DeckRoutine?.spots||[])if(spot.pose==='sleep'&&spot.deck===1)
    bed(spot.x,spot.bedZ,spot.height>10?'#367685':'#24536d',brass,spot.height);
  bed(465,-21.5,white,mint);
  sprite('medicine',438,-27,0,.5,38,28,28,(p,r)=>{
    r(1,1,0,36,26,25,ivory);r(0,0,26,37,27,27,mint);
    r(1,1,0,36,26,2,teal);
    for(const i of [2,20]){
      r(i,26,4,i+15,26,24,'#cea67e');r(i+1,26,5,i+14,26,23,white);
      r(i+6,27,18,i+9,27,19,brass);
    }
    r(11,27,11,26,27,14,red);r(17,27,5,20,27,20,red);
  });
  for(const [i,c] of [green,teal,red].entries())bottle(432+i*6,-27,14,c);


  // Hold. Heavy stores aft, repair tools at the bench, round shot forward.
  deck=2;
  for(const x of [163,174,226,238,288,371,439])
    cask(x,x<180||x>410?-17.5:-23);
  for(const x of [250,262,274])box(x,-23,0,11);
  for(const x of [256,268])box(x,-23,11.5,10);
  light(288,-23,10.5);

  // Galley. Firebox, broad iron pot, handles, ladle and loaves.
  sprite('hearth',320,-27,0,.5,36,32,18,(p,r)=>{
    const brick=['#944039','#ad5039','#bd6240'];
    r(1,1,0,34,30,15,'#562e33');
    for(let k=0;k<16;k+=4)for(let i=1-(k%8?4:0);i<35;i+=8)
      r(Math.max(1,i),1,k,Math.min(34,i+6),30,k+2,brick[(i+7+k)%3]);
    r(7,30,2,28,31,11,shadow);r(10,30,12,25,31,13,shadow);
    for(let i=9;i<27;i++){
      const f=4+Math.round(6*Math.abs(Math.sin(i*1.2)));
      r(i,31,2,i,31,f,ember);r(i,31,2,i,31,f-2,brass);
    }
    r(0,0,16,35,31,17,iron);r(0,31,17,35,31,17,steel);
  });
  sprite('stew',320,-27,9,.25,80,58,55,(p,r)=>{
    const rim='#91a6ac',pan='#43465a',shade='#242037';
    for(let k=0;k<35;k++)for(let j=0;j<58;j++)for(let i=11;i<69;i++){
      const a=i-39.5,b=j-28.5,rho=Math.hypot(a,b),lip=k>=31;
      const radius=lip?29:k>=27?26:Math.min(27,17+Math.floor(Math.sqrt(13*k)));
      if(rho>radius)continue;
      if(rho<24&&k>=32){
        if(k===32)p(i,j,k,rho>22?'#ffad42':'#d95122');
        continue;
      }
      const glint=a<-10&&a>-17;
      p(i,j,k,lip?(k===34?rim:k===31?shade:steel):
        k===25||k===26?honey:k<=3||k===27?shade:glint?(k>11?steel:pan):a>11?iron:pan);
    }
    for(const i of [0,65]){
      for(const j of [19,34])r(i,j,20,i+14,j+4,23,iron);
      r(i?76:0,20,20,i?79:3,37,23,steel);
      r(i?76:0,21,24,i?79:3,36,24,honey);
      for(const j of [19,34])r(i?65:11,j,24,i?68:14,j+3,24,brass);
    }
    for(const [i,j,c] of [[26,32,green],[45,21,ivory],[34,15,ember],[38,37,honey],
      [51,35,green],[32,24,brass],[47,30,ember],[23,21,mint],[34,44,ivory],[52,40,red]]){
      r(i,j,33,i+4,j+2,33,c);r(i+1,j+1,34,i+3,j+3,34,c);
    }
    for(let k=33;k<55;k++){
      const i=51+Math.floor((k-33)*.55);
      r(i,16,k,i+3,19,k,plank);r(i,19,k,i+1,19,k,honey);
    }
  });
  bench(351,-27,36,14,9);
  for(const z of [-30,-24])sprite('bread',341,z,9,.5,20,10,7,(p,r)=>{
    r(1,1,0,18,8,4,'#c36923');r(0,2,1,19,7,3,oak);
    r(2,1,4,17,8,5,honey);r(3,2,6,16,7,6,'#f7b955');
    for(const i of [5,9,13])for(let j=3;j<7;j++)p(i+(j>>1),j,6,ivory);
  });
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
