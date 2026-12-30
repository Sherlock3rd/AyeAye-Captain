/* Live longitudinal section. World x and continuous foot height are shared
   with DeckRoutes, so climbing is visible before a crew member changes deck. */
(function (root) {
'use strict';
const W=450, H=164, SCALE=2;
const X=x=>Math.round(15+(x-80)*.88);
const Y=y=>Math.round(68+(y-198)*.95);
const navy='#081d2d', metal='#a56c39', gold='#efc77a', mint='#71d5b7';
const waterEdges=[110,187,265,343,421,499].map(X);
const deckY=k=>59+k*38;
const taskInk={rescue:'#78ffc1',pump:'#57daff',patch:'#ffca61',fire:'#ff9550'};
const rooms=root.DeckRefit.rooms.map(({deck,a,b,key,name,center=(a+b)/2})=>{
  const top=[0,33,70,108][deck+1],bottom=[32,69,107,146][deck+1];
  return {deck,top,bottom,a,b,left:X(a),right:X(b),cx:X(center),name:key==='berths'?name+' · 20铺':name};
});
const between=(x,r)=>x>=r.a && x<r.b;

function create(canvas,onSelect,onView) {
  // Cache lettering and carved hull trim. Only the moving symbols and the
  // hover feedback need repainting while all compartments have steady status.
  const plate=canvas.ownerDocument.createElement('canvas');
  canvas.width=plate.width=W*SCALE;
  canvas.height=plate.height=H*SCALE;
  const face=canvas.getContext('2d'), base=plate.getContext('2d');
  for(const g of [base,face]){
    g.scale(SCALE,SCALE);
    g.imageSmoothingEnabled=false;
    g.textBaseline='middle';g.textAlign='center';
  }
  const rect=(g,x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  const bar=(x,y,w,h,c)=>rect(base,x,y,w,h,c);
  function label(x,y,text,c,size=13) {
    base.font='bold '+size+'px "Microsoft YaHei UI","Microsoft YaHei",sans-serif';
    base.fillStyle=navy;base.fillText(text,x,y+1);
    base.fillStyle=c;base.fillText(text,x,y);
  }
  function flame(g,x,y,flicker=0){
    const box=(a,b,w,h,c)=>rect(g,x+a,y+b,w,h,c);
    box(-4,-2,9,7,'#e34129');box(-2,-6-flicker,4,8+flicker,'#f86525');
    box(2,-4,2,6,'#ff8527');box(-3,0,6,5,'#ffad39');
    box(-1,-2+flicker,3,6-flicker,'#fff4a0');
  }
  function crack(g,x,y) {
    rect(g,x-5,y-5,10,10,navy);rect(g,x-6,y-3,12,6,navy);
    for(const [a,b,w] of [[1,-6,3],[-1,-4,4],[-3,-2,4],[-2,0,5],[0,2,3],[-2,4,3]])
      rect(g,x+a,y+b,w,2,'#ffb54d');
  }
  function patch(g,x,y) {
    rect(g,x-7,y-6,14,12,navy);
    for(const dy of [-4,1]){
      rect(g,x-5,y+dy,10,4,mint);rect(g,x-5,y+dy,10,1,'#c8ffe0');
      for(const dx of [-4,3])rect(g,x+dx,y+dy+1,1.5,1.5,'#165e53');
    }
  }
  function injured(g,x,y){
    rect(g,x-6,y-6,12,12,navy);
    rect(g,x-5,y-5,10,10,'#fff8da');
    rect(g,x-1.5,y-4,3,8,'#d92f37');rect(g,x-4,y-1.5,8,3,'#d92f37');
  }
  function progress(g,x,y,value,ink) {
    rect(g,x-8,y-2,16,5,navy);rect(g,x-7,y-1,14,3,'#455462');
    rect(g,x-7,y-1,Math.round(14*value),3,ink);
  }
  function ladder(a,b) {
    const dy=Y(b.y)-Y(a.y), count=10;
    for(let i=0;i<count;i++){
      const x=X(a.x+(b.x-a.x)*(i+.5)/count), y=Y(a.y)+Math.round(i*dy/count);
      bar(x-5,y,10,4,'#684334');bar(x-5,y,10,1,'#c78e50');
    }
  }
  const bays=rooms.map(r=>({...r,status:'正常'}));
  function paintPlate(holes,fires){
    const bg=base.createLinearGradient(0,0,0,H);
    bg.addColorStop(0,'#0b2336');bg.addColorStop(1,'#143d4c');
    bar(0,0,W,H,bg);
    for(let x=9;x<W;x+=24)bar(x,0,1,H,'#40768b22');
    for(let y=8;y<H;y+=24)bar(0,y,W,1,'#40768b22');
    for(let i=0;i<3;i++){
      for(let x=-i*7;x<W;x+=29){
        bar(x,127+i*14,18,2,'#367b87');bar(x+17,125+i*14,5,2,'#4a9a9d');
      }
    }
    // Stepped bow and keel. The body narrows by one plank at each band.
    for(const [x,end,y,h] of [[12,427,60,10],[17,420,70,8],[22,410,78,10],
      [26,401,88,11],[32,393,99,10],[39,385,109,9],[47,377,118,10],
      [56,367,128,9],[67,356,137,10],[82,339,147,5],[105,317,152,4]]){
      bar(x,y,end-x,h,metal);bar(x+2,y,end-x-4,h,'#493130');
      bar(x+5,y,end-x-10,h,'#2c4850');
    }
    for(const r of bays){
      const burning=fires.some(f=>(f.deck??0)===r.deck && between(f.x,r));
      const present=holes.filter(m=>m.deck===r.deck && between(m.x,r));
      const broken=present.some(m=>!m.patched);
      r.status=burning?'着火':broken?'破损':present.length?'已封堵':'正常';
      const c=burning?'#702d2b':broken?'#63402b':present.length?'#114944':r.deck===1?'#173643':'#162f3e';
      if(r.deck>0 || burning)bar(r.left,r.top,r.right-r.left,r.bottom-r.top,c);
      if(r.deck>0){
        bar(r.left,r.top,3,r.bottom-r.top,'#805635');
        bar(r.left,r.top,1,r.bottom-r.top,'#c49958');
      }
      if(burning||broken)bar(r.left,r.top,r.right-r.left,2,burning?'#ff6740':'#ffba4e');
    }
    // Masts, furled canvas, stern gallery, rail, bowsprit and brass caps.
    for(const [x,y] of [[88,6],[196,-3],[322,27]]){
      bar(x-2,y,5,68-y,'#774733');bar(x-1,y,2,68-y,'#c68547');
      bar(x-22,y+4,45,3,metal);bar(x-20,y+4,41,1,gold);
      bar(x-17,y+7,34,4,'#edc87b');bar(x-14,y+11,28,2,'#b4834c');
      for(let j=-12;j<=12;j+=12)bar(x+j,y+7,2,5,'#76533a');
    }
    bar(10,27,4,37,metal);bar(12,28,55,3,gold);
    bar(13,33,51,31,'#183545');
    for(let x=17;x<60;x+=11){
      bar(x,41,9,15,'#b2773b');bar(x+1,42,7,13,'#ffc76d');
      bar(x+4,42,1,13,metal);bar(x+1,48,7,1,metal);
    }
    for(let x=69;x<404;x+=15)bar(x,57,2,10,'#8e714b');
    bar(66,57,343,2,'#957448');
    for(let i=0;i<12;i++)bar(395+i*4,62-i*2,6,4,i===11?gold:metal);
    // Lantern, chart rolls, casks and the dispensary's medicine chest.
    bar(401,47,7,11,metal);bar(402,49,5,6,'#ffd56e');bar(400,46,9,2,gold);
    for(let i=0;i<5;i++)bar(42+i*3,94+i%3,2,11-i%3,i%2?'#847255':'#467e7d');
    bar(41,103,17,3,metal);
    for(const x of [77,89]){
      bar(x,131,10,13,'#90613b');bar(x,130,10,2,'#d49c59');
      for(const y of [133,141])bar(x-1,y,12,2,'#84928c');
    }
    bar(363,95,14,11,'#afbfaf');bar(362,94,16,2,'#72bfab');
    bar(366,99,8,2,'#bf4135');bar(369,96,2,8,'#bf4135');
    for(const [x,y,w] of [[10,31,60],[13,68,412],[28,106,364],[73,144,278]]){
      bar(x,y,w,4,'#5a392b');bar(x,y,w,1,gold);bar(x+2,y+1,w-4,1,metal);
    }
    ladder({x:139,y:159.25},{x:171,y:198});
    for(const [a,b] of root.DeckRoutes.STAIRS)ladder(a,b);
    for(const r of bays){
      if(r.name.endsWith('梯间'))continue;
      const c=r.status==='着火'?'#ffe4aa':r.status==='破损'?'#ffca7b':'#f6e5ba';
      label(r.cx,r.top+11,r.name,c);
    }
    // Fixed legend, independent of the number of active emergencies.
    bar(144,2,300,24,'#081d2df2');
    for(const [i,text] of ['破损','封堵','着火','重伤','救援'].entries()){
      const x=157+60*i;
      if(i===0)crack(base,x,14);
      if(i===1)patch(base,x,14);
      if(i===2)flame(base,x,14);
      if(i===3)injured(base,x,14);
      if(i===4)progress(base,x,14,.7,mint);
      label(x+23,14,text,'#dceeea',13);
    }
    for(const r of bays){
      if(r.deck>0 && !r.name.endsWith('梯间') && r.status==='正常')
        bar(r.cx-4,r.top+20,8,2,mint);
    }
  }

  // Same vertical split as deck-flood-fx.js. Preserve the room names above
  // the waterline. The five lower gauges show total section capacity.
  function drawWater(water,time){
    if(!water?.some(v=>v>.0005))return;
    face.font='bold 12px "Microsoft YaHei UI",sans-serif';
    rect(face,2,148,446,16,navy);
    face.fillStyle='#9aeafa';face.fillText('积水',21,156);
    for(let i=0;i<5;i++){
      const x=waterEdges[i],end=waterEdges[i+1],volume=water[i];
      for(const k of [1,2]){
        const q=k===2?volume/.55:(volume-.55)/.45;
        if(q<=.0005)continue;
        const a=Math.max(x,X(k===2?135:98)),b=Math.min(end,X(k===2?475:511));
        const floor=k===2?144:106;
        const y=floor-Math.max(1,Math.round(Math.min(1,q)*17));
        rect(face,a+1,y,b-a-2,floor-y,'#1289d7ae');
        rect(face,a+1,y,b-a-2,1.5,'#54d7ff');
        const ripple=Math.round((time*11+i*9)%19);
        for(let j=a+2+ripple;j<b-6;j+=19)rect(face,j,y-1,6,2,'#b8f8ff');
      }
      rect(face,x+1,149,end-x-3,14,'#183e52');
      const w=Math.round((end-x-3)*volume);
      if(w>0){
        rect(face,x+1,149,w,14,'#125584');
        rect(face,x+1,161,w,2,volume>=.82?'#ffd262':'#69e1ff');
      }
      face.fillStyle=volume>=.82?'#ffe496':volume>.001?'#dcf9ff':'#809fa7';
      face.fillText(Math.round(volume*100)+'%',(x+end)/2,155.5);
    }
  }

  function person(p,selected,t,task){
    const {x,y,c}=p, captain=c.id===6, color=c.color;
    const box=(a,b,w,h,ink)=>rect(face,x+a,y+b,w,h,ink);
    const stride=c.moving?Math.round(Math.sin(t*12+c.id)):0;
    if(captain||c.id===7){
      // The tiny watch display keeps the 16px footprint and selection
      // bracket. Read by hat or silver hair even with the panel folded.
      const hair=captain?'#32202a':'#aca39a',coat=captain?'#72412b':'#273349';
      box(-5,-13,10,11,navy);box(-6,-7,12,5,navy);
      box(-5,-12,10,6,hair);box(-4,-12,8,5,'#f4a66d');
      box(c.dir<0?-3:1,-10,2,1,navy);
      box(-5,-6,10,4,coat);box(-1,-6,2,3,'#ffeab7');
      box(-4,-3,8,1,'#c83c28');box(1,-3,1,1,'#ffe086');
      for(const s of [-1,1]){
        box(s<0?-4+stride:1-stride,-2,3,2,'#9f6744');
        box(s<0?-6:4,-6,2,3,captain?'#a02b2b':'#f8dfb0');
      }
      if(captain){
        box(-6,-14,12,3,coat);box(-3,-16,7,3,coat);
        box(4,-16,2,4,coat);box(-6,-12,7,1,'#d79155');
        box(3,-14,2,2,'#ffcf63');box(-3,-8,6,1,hair);
      }else{
        box(-5,-14,10,2,hair);box(-3,-15,6,2,'#eee2c7');
        box(-4,-9,8,2,'#e5d3b8');box(-3,-7,6,1,hair);
        box(-2,-9,4,1,'#8a492e');box(3,-4,2,2,'#f1bc51');
      }
    }else{
      box(-5,-13,10,12,navy);box(-6,-7,12,5,navy);
      box(-4,-12,8,6,'#ffce91');box(c.dir<0?-3:1,-10,2,2,navy);
      box(-4,-7,8,5,color);box(-5,-6,10,3,color);
      box(-1,-7,2,3,'#fff3bb');
      box(-4+stride,-2,3,2,'#e6cf9c');box(1-stride,-2,3,2,'#e6cf9c');
      box(-5,-14,10,3,color);box(-3,-15,6,1,color);
    }
    if(task?.injured)injured(face,x,y-8);
    if(task?.working || (task?.injured && task.progress>0)){
      progress(face,x,y+1,task.progress,taskInk[task.kind]||mint);
    }
    if(selected){
      for(const s of [-1,1]){
        box(s<0?-9:5,-17,4,2,'#fff9c4');box(s<0?-9:7,-17,2,5,'#fff9c4');
        box(s<0?-9:5,-1,4,2,'#fff9c4');box(s<0?-9:7,-4,2,5,'#fff9c4');
      }
    }
  }

  let people=[], hovered=null, lastKey='';
  function draw(crew,selected,damageState,time=0,flood,modules,tasks=[]){
    const holes=modules?modules.filter(m=>m.grade>0).map(m=>({
      x:m.x,deck:m.band===0?1:2,patched:m.patched,wet:m.flow>0
    })):(damageState?.cutSides||[]).flat().map(x=>({x,deck:1}));
    const fires=damageState?.firePoints||[];
    const key=holes.map(h=>[h.x,h.deck,+!!h.patched].join('/')).join(',')+'|'+
      fires.map(f=>[f.x,f.deck].join('/')).join(',');
    if(key!==lastKey){paintPlate(holes,fires);lastKey=key}
    face.drawImage(plate,0,0,W,H);
    drawWater(flood?.water??flood?.state?.water,time);
    if(hovered)rect(face,hovered.left,hovered.top,hovered.right-hovered.left,
      hovered.bottom-hovered.top,'#f6d59320');
    // Keep overlapping deck projections separately selectable when two
    // people stand across the beam. Anchor the selected person's projection.
    people=[];
    const order=[...crew].sort((a,b)=>Number(b.id===selected)-Number(a.id===selected));
    for(const c of order){
      const x=X(c.x), y=Y(c.y)-1;
      if(!Number.isFinite(x+y))continue;
      const free=n=>n>=10 && n<=W-10 && !people.some(p=>Math.abs(p.y-y)<13 && Math.abs(p.x-n)<14);
      let offset=0;
      while(!free(x+offset) && Math.abs(offset)<W)offset=offset<=0?14-offset:-offset;
      people.push({c,x:x+offset,y});
    }
    // Keep symbols legible beside a rescuer standing at the same station.
    // Two hits on opposite sides may be projected to the same x and deck.
    const symbols=new Map(),used=people.map(({x,y})=>({x,y:y-7}));
    function mark(k,x,type,wet=false){
      const id=k+'-'+x+'-'+type;
      if(symbols.has(id)){
        if(wet)symbols.get(id).wet=true;
        return;
      }
      const y=deckY(k),cx=X(x);
      const room=bays.find(r=>r.deck===k&&between(x,r));
      const left=room?room.left+6:9,right=room?room.right-6:W-9;
      let px=cx;
      for(const n of [0,14,-14,28,-28,42,-42,56,-56]){
        const test=Math.min(right,Math.max(left,cx+n));
        if(!used.some(p=>Math.abs(p.y-y)<13&&Math.abs(p.x-test)<13)){px=test;break}
      }
      const item={x:px,y,wet,type};
      symbols.set(id,item);used.push(item);
    }
    for(const f of fires)mark(f.deck??0,f.x,'fire');
    for(const h of holes)mark(h.deck,h.x,h.patched?'patch':'crack',h.wet);
    for(const {x,y,type,wet} of symbols.values()){
      if(type==='fire')flame(face,x,y,Math.round(Math.sin(time*8+x)*2));
      else if(type==='patch')patch(face,x,y);
      else {
        crack(face,x,y);
        if(wet){
          rect(face,x+2,y+2,3,4,'#99f7ff');
          rect(face,x+4,y+4+Math.floor(time*10)%3,3,3,'#4bcfff');
        }
      }
    }
    for(let i=people.length-1;i>=0;i--){
      const p=people[i];person(p,p.c.id===selected,time,tasks[p.c.id]);
    }
  }

  function hit(e){
    const b=canvas.getBoundingClientRect();
    const x=(e.clientX-b.left)*W/b.width,y=(e.clientY-b.top)*H/b.height;
    let person=null,best=12;
    for(const p of people){
      const distance=Math.hypot(p.x-x,p.y-7-y);
      if(distance<best){best=distance;person=p.c}
    }
    const room=bays.find(r=>x>=r.left && x<r.right && y>=r.top && y<=r.bottom);
    return {person,room};
  }
  canvas.addEventListener('click',e=>{
    const {person,room}=hit(e);
    if(person)onSelect(person.id);
    else if(room)onView(String(Math.max(0,room.deck)));
  });
  canvas.addEventListener('pointermove',e=>{
    const {person,room}=hit(e);
    hovered=person?null:room;
    canvas.style.cursor=person||room?'pointer':'';
    if(person){canvas.title=person.name;return}
    const occupants=room?people.map(p=>p.c).filter(c=>c.deck===room.deck&&between(c.x,room)):[];
    canvas.title=room?[room.name,room.status,occupants.length?occupants.map(c=>c.name).join('、'):'无人'].join(' · '):'';
  });
  canvas.addEventListener('pointerleave',()=>{hovered=null});
  function roomStyle(name){
    const r=rooms.find(r=>r.name===name);
    return {left:r.left*100/W+'%',top:r.top*100/H+'%',width:(r.right-r.left)*100/W+'%',height:(r.bottom-r.top)*100/H+'%'};
  }
  return {draw,roomStyle};
}
root.DeckMonitor={create};
})(window);
