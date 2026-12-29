/* The chart shows the player's position, current goal and outlook.
   Traffic, detection radii and combat information stay off the map. */
window.DeckAtlas=function({map,journal,ports,motion}){
 const $=id=>document.getElementById(id),A=DeckPassage,r=journal.passage,canvas=$('chart');
 const world=DeckWorld,wrap=$('map-layout'),buttons=$('passage-choices'),jobs=ports.expeditions;
 const width=1500,height=710,axis=Math.atan2(world.lane(1,0).east,world.lane(1,0).north);
 const at=p=>{const {x,y}=A.project(p);return [89+1322*x/A.length,height/2-y*.0237];};
 const gold='#ffd382',mint='#77f9d8',ink='#092c34',paper='#d9e9cf';
 canvas.width=width*2;canvas.height=height*2;
 let g=canvas.getContext('2d',{alpha:false}),paperLayer=null;
 g.scale(2,2);g.lineJoin=g.lineCap='round';
 function line(points,color,w=1,dash=[],fill){
  g.beginPath();for(const [i,[x,y]] of points.entries())i?g.lineTo(x,y):g.moveTo(x,y);
  if(fill){g.closePath();g.fillStyle=fill;g.fill()}
  if(color){g.setLineDash(dash);g.lineWidth=w;g.strokeStyle=color;g.stroke();g.setLineDash([])}
 }
 function circle(x,y,r,fill,stroke,w=1){
  g.beginPath();g.arc(x,y,r,0,2*Math.PI);
  if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.lineWidth=w;g.strokeStyle=stroke;g.stroke()}
 }
 function label(t,x,y,color,size=17,align='center',weight=600){
  g.font=weight+' '+size+'px "Microsoft YaHei",sans-serif';g.textAlign=align;g.textBaseline='middle';
  g.lineWidth=4;g.strokeStyle='#09272bea';g.strokeText(t,x,y);g.fillStyle=color;g.fillText(t,x,y);
 }
 const glyphs=new Map();
 function landmark(id){
  const dark='#17383b',light='#fff1c9',sun='#f2b555',red='#d66c46',green='#75b572';
  const draw=(d,fill=light,stroke=dark,w=1.9)=>{
   if(!glyphs.has(d))glyphs.set(d,new Path2D(d));
   const p=glyphs.get(d);
   if(fill){g.fillStyle=fill;g.fill(p)}
   if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke(p)}
  };
  const ink=d=>draw(d,null);
  const pine=(x,y,k)=>{
   g.save();g.translate(x,y);g.scale(k,k);
   draw('M0 -17 L-7 -5 H-4 L-10 6 H10 L4 -5 H7 Z','#56a678');ink('M0 6 V11');g.restore();
  };
  const gull=(x,y,k)=>{
   g.save();g.translate(x,y);g.scale(k,k);
   draw('M-12 -3 Q-5 -5 0 0 Q6 -5 12 -3 Q4 -1 0 5 Q-4 -1 -12 -3Z',light,dark,1.45);g.restore();
  };
  const peak=(x,y,k,color)=>{
   g.save();g.translate(x,y);g.scale(k,k);
   draw('M-11 9 L-1 -15 L4 -12 L11 9Z',color);draw('M-1 -14 L1 2 L-9 8Z',light,null);g.restore();
  };
  const palms=()=>{
   draw('M-9 11 Q0 4 -1 -8 L2 -9 Q4 4 -4 12Z',sun);
   draw('M0 -8 Q-7 -18 -14 -10 Q-7 -10 -4 -7 Q-15 -9 -15 3 Q-7 -5 0 -5 Q11 -4 12 3 Q16 -6 5 -8 Q9 -11 16 -10 Q10 -17 2 -11 Q1 -16 -5 -17Z',green);
  };
  if(id==='a'||id==='b'){
   const royal=id==='b';
   if(!royal){g.save();g.translate(-12,-1);g.scale(.75,.75);palms();g.restore()}
   draw('M-10 -3 V11 H12 V-3Z',light);
   draw(royal?'M-10 -3 C-10 -15 9 -15 11 -3Z':'M-13 -3 L0 -13 L15 -3Z',royal?sun:'#529bb5');
   if(royal)ink('M0 -12 V-16 M-6 2 V10 M7 2 V10');
   ink('M-15 11 H15 M-2 11 V5 Q1 0 4 5 V11 M-9 15 H13');
   return;
  }
  switch(id){
   case 'fangs':case 'wreck':case 'crown':
    if(id==='wreck'){
     g.rotate(-.29);
     draw('M-15 2 H14 L8 10 H-7Z','#d78652');ink('M-1 2 V-16 M-8 -12 H6');
     draw('M1 -11 H8 L11 -3 L6 -5 L4 -3 L1 -6Z');break;
    }
    if(id==='crown'){
     draw('M-14 -7 L-8 -4 L-6 0 L0 -10 L6 0 L10 -5 L15 -7 L10 10 H-10Z',sun);
     ink('M-9 6 H9 M0 -1 L-2 2 H2 Z');break;
    }
    peak(-8,2,.95,'#aa8a5c');peak(9,2,1.1,'#b39268');ink('M-9 -6 Q0 1 10 -7');break;
   case 'palms':palms();break;
   case 'green':
    draw('M-15 9 L-7 -3 L-4 -1 L3 -11 L16 9Z',green);ink('M-8 8 L3 -4 L7 2');break;
   case 'firs':
    pine(-9,3,.75);pine(9,3,.7);pine(0,-2,.98);break;
   case 'red-rock':peak(-7,2,1.1,red);peak(8,2,.8,red);break;
   case 'gull':case 'return':
    if(id==='return'){g.save();g.translate(-3,4);g.scale(.78,.78);palms();g.restore()}
    else gull(-6,5,.91);
    gull(6,-9,.78);break;
   case 'bell':
    draw('M-11 6 Q-7 2 -7 -6 Q0 -16 7 -6 Q7 2 11 6Z',sun);
    ink('M-9 3 H9 M0 -10 V-14');circle(0,9,2.5,sun,dark,1.6);break;
   case 'anchor':
    circle(0,-11,3,light,dark,2);draw('M-2 -8 H2 V7 Q8 6 10 1 L6 2 L13 -5 L15 5 L13 3 Q10 11 0 14 Q-10 11 -13 3 L-15 5 L-13 -5 L-6 2 L-10 1 Q-8 6 -2 7Z');
    ink('M-7 -5 H7');break;
   case 'watch':case 'black-tower':
    draw('M-9 11 L-6 -6 H6 L9 11Z',id==='watch'?light:'#39565d');
    if(id==='watch')draw('M-10 -6 L0 -16 L10 -6Z',red);
    else draw('M-8 -6 V-13 H-4 V-10 H-2 V-13 H2 V-10 H4 V-13 H8 V-6Z','#39565d');
    draw('M-2 10 V4 Q0 0 2 4 V10Z',id==='watch'?dark:sun,null);ink('M-13 11 H13');break;
   case 'pipes':
    for(let j=0;j<5;j++){const x=j*5-12;draw('M'+x+' 10 v'+(-11-j*3)+' h5 V10Z',j%2?sun:light)}
    break;
   case 'moon':draw('M8 -14 C-19 -15 -18 15 6 12 Q13 11 14 6 C-4 10 -8 -8 8 -14Z',light);break;
   case 'tails':draw('M0 11 Q-3 3 -12 -2 L-17 -11 Q-5 -11 0 -4 Q5 -11 17 -11 L12 -2 Q3 3 0 11Z','#89d3c1');break;
   case 'shell':draw('M-6 11 L-14 -3 Q-14 -9 -9 -8 Q-7 -14 0 -12 Q8 -14 9 -8 Q14 -9 14 -3 L6 11Z','#f5bba0');ink('M-8 -6 L-3 5 M0 -8 V5 M8 -6 L3 5 M-6 8 H6');break;
   case 'turtle':
    draw('M-6 -6 L-14 -9 L-12 -1 L-7 2 L-10 10 L-3 7 H3 L10 10 L7 2 L12 -1 L14 -9 L6 -6Z',green);
    circle(0,-11,4,green,dark,1.8);circle(0,1,8.5,sun,dark,1.8);ink('M-3 -2 L2 -4 L5 1 L1 5 L-4 3Z');break;
  }
 }
 function relief(){
  // Height samples form depth contours between the island shelves. Cache
  // the engraving once so a course update only costs a small canvas blit.
  const field=document.createElement('canvas');field.width=width;field.height=height;
  const ctx=field.getContext('2d'),data=ctx.createImageData(width,height),pixels=data.data;
  const islands=A.nodes.map(at);
  let seed=531;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const values=new Float32Array(width*height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const X=x+8*Math.sin(y*.057+x*.021)+5*Math.sin(x*.113-y*.071);
   const Y=y+7*Math.cos(x*.061-y*.031)+4*Math.sin(y*.094+x*.046);
   let d=0;
   for(let i=0;i<islands.length;i++){
    const q=islands[i],dx=X-q[0],dy=Y-q[1];
    if(Math.abs(dx)<228&&Math.abs(dy)<170)d+=4900/(4300+.76*dx*dx+1.22*dy*dy);
   }
   const l=d*6.7+.49*Math.sin(x*.018+y*.027)+.74*Math.cos(y*.024-x*.019)+.42*Math.sin(X*.059+Y*.035)+.09*Math.cos(x*.143-y*.136);
   const index=y*width+x;
   values[index]=l;
   const contour=+(y&&x&&(Math.floor(values[index-1])!==Math.floor(l)||Math.floor(values[index-width])!==Math.floor(l)));
   const edge=Math.min(1,Math.min(x,y,width-x,height-y)/48);
   const grain=(rand()-.5)*7+contour*9-(1-edge)*7;
   const lum=Math.min(1,Math.max(0,l*.087));
   pixels[4*index]=8+17*lum+grain;pixels[4*index+1]=35+51*lum+grain;pixels[4*index+2]=43+43*lum+grain;pixels[4*index+3]=255;
  }
  ctx.putImageData(data,0,0);g.drawImage(field,0,0);
  for(let x=30;x<width;x+=90)line([[x,0],[x,height]],'#a2d0bc1b',.9);
  for(let y=40;y<height;y+=90)line([[0,y],[width,y]],'#a2d0bc1b',.9);
  for(let i=0;i<230;i++){
   const x=rand()*width,y=rand()*height;
   line([[x-6,y+1],[x-3,y-1],[x,y+1],[x+3,y-1],[x+6,y+1]],'#b2d5c029',1);
  }
  // Delimit the calm perimeter only. Internal branch dividers are currents.
  g.strokeStyle='#c0c29f70';g.lineWidth=1;g.setLineDash([4,7]);g.strokeRect(30,18,width-60,height-36);g.setLineDash([]);
  for(let x=42;x<width-36;x+=15){
   const l=x%75===42?8:3;
   line([[x,0],[x,l]],'#adbf9d77');line([[x,height],[x,height-l]],'#adbf9d77');
  }
  for(const y of [19,height-18])label('外 缘 无 风 带',width/2,y,'#87a89a',13,'center',400);
  for(const c of A.currents){
   const [x,y]=at(c);g.save();g.translate(x,y);g.scale(1,.76);
   for(let i=0;i<4;i++){
    const path=[];
    for(let j=0;j<=46;j++){
     const t=j/46,k=3+21*t*t,a=3.8*t+i*Math.PI/2;
     path.push([Math.cos(a)*k,Math.sin(a)*k]);
    }
    line(path,'#5caab3a0',1.7);
   }
   g.restore();
  }
  // Orientation and mileage are engraved on the chart itself.
  g.save();g.translate(107,107);g.rotate(-axis);
  circle(0,0,37,null,'#ccbb8b77');circle(0,0,30,null,'#ccbb8b55');
  for(let i=0;i<32;i++){
   g.rotate(Math.PI/16);
   line([[0,32],[0,i%4?36:40]],'#cfbb8b96',1);
  }
  for(let j=0;j<4;j++){
   const k=j===0?45:32;
   line([[4,0],[k,0],[0,6]],'#bdaa80',1,[],'#957f5d');
   line([[0,-6],[k,0],[4,0]],'#cfbb8b',1,[],j?'#b9ac86':'#ffe4a0');
   g.rotate(Math.PI/2);
  }
  circle(0,0,4,ink,'#cdbe92');g.restore();
  label('N',155,77,'#e2cea0',14);
  line([[74,636],[74,642],[224,642],[224,636]],'#ccbf98b0',1.5);
  line([[149,637],[149,642]],'#ccbf98b0',1.5);
  label('0.5 海里',149,624,'#b8bea7',13,'center',500);
 }
 function terrain(){
  if(!paperLayer){
   const screen=g;
   paperLayer=document.createElement('canvas');paperLayer.width=width*2;paperLayer.height=height*2;
   g=paperLayer.getContext('2d',{alpha:false});g.scale(2,2);relief();g=screen;
  }
  g.drawImage(paperLayer,0,0,width,height);
 }
 const wobble=(e,t)=>Math.sin(t*Math.PI*2)*Math.min(e.distance/2100,7);
 function track(e,color,w,visited,open){
  const [x,y]=at(e.from),[u,v]=at(e.to),path=[];
  for(let i=0;i<=28;i++){
   const t=i/28;path.push([x+(u-x)*t,y+(v-y)*t+wobble(e,t)]);
  }
  line(path,'#092a30af',w+2);
  line(path,color,w,visited?[12,6]:open?[10,7]:[6,6]);
 }
 function island(p,available){
  const [x,y]=at(p),home=p===r.current(),passed=r.state.visits[p.id],hover=focus===p;
  const bright=available||home||passed;
  const color=home||passed&&!available?mint:available?gold:'#9bb9b4';
  g.save();g.translate(x,y);
  if(home||available){
   const glow=g.createRadialGradient(0,0,14,0,0,43);
   glow.addColorStop(0,home?'#48e8b963':'#ffc47058');glow.addColorStop(1,'transparent');circle(0,0,43,glow);
  }
  if(!bright)g.globalAlpha=.81;
  const size=home||hover?26:available?23:20;
  circle(0,0,size+3,'#0b2e35',color,available||home?2.3:1.1);
  circle(0,0,size,home?'#327166':available?'#78572e':'#32565a',color+'66',1);
  const factor=(size-1)/20;
  g.scale(factor,factor);landmark(p.feature||p.id);g.restore();
  label(p.name,x,y+size+18,bright?color:'#c0d1c5',home||available?19:16);
 }
 // A short leader keeps four distinct touch targets readable even on
 // the shortest channel. Positions on the course itself stay exact.
 const markers=new Map();
 function layOut(options){
  markers.clear();
  const taken=A.nodes.map(n=>{const [x,y]=at(n);return {x,y,r:options.includes(n)||n===r.current()?63:52};});
  function fits(x,y){
   if(x<38||x>width-38||y<40||y>height-40)return false;
   if(taken.some(q=>Math.hypot(q.x-x,q.y-y)<q.r))return false;
   return !A.nodes.some(n=>{const [a,b]=at(n);return Math.abs(x-a)<61&&Math.abs(y-b-40)<32;});
  }
  for(const p of options){
   if(!p.kind)continue;
   const [a,b]=at(p),edge=A.sourceOf(p.id),[x,y]=at(edge.from),[u,v]=at(edge.to);
   const heading=Math.atan2(v-y,u-x)+Math.PI/2;
   let pos=null;
   for(let d=0;d<=139&&!pos;d+=8)for(let i=0;i<24&&!pos;i++){
    const angle=heading+(i%2)*Math.PI+Math.floor(i/2)*Math.PI/12;
    const q=a+Math.cos(angle)*d,l=b+Math.sin(angle)*d;
    if(fits(q,l))pos=[q,l];
   }
   pos||=[a,b];markers.set(p.id,pos);
   taken.push({x:pos[0],y:pos[1],r:56});
  }
 }
 function symbol(p,open){
  const origin=at(p),[x,y]=markers.get(p.id)||origin,locked=r.required()?.id===p.id;
  const picked=journal.state.target?.id===p.id||focus?.id===p.id;
  const passive=p.kind==='strait',haunted=p.kind==='shoal';
  const color=haunted?'#ffd29a':open||picked?gold:passive?'#91c0c2':'#9ccebf';
  if(p.kind==='hunt'&&!locked)return;
  if(Math.hypot(x-origin[0],y-origin[1])>8){
   line([origin,[x,y]],'#e7c688cf',1.35);circle(...origin,2.5,gold);
  }
  g.save();g.translate(x,y);
  const signed=jobs.active(p.id),size=open||picked?15:haunted?10:passive?7:5;
  if(!open&&!picked)g.globalAlpha=signed?1:passive?.78:.65;
  g.scale(size/12,size/12);
  if(haunted){
   circle(0,0,16,'#441f35',color,1.5);
   circle(0,0,20,null,'#ec8e5099',1);
  }else if(!passive){
   line([[-15,0],[0,-15],[15,0],[0,15],[-15,0]],color,1.6,[],'#0c333d');
  }
  g.strokeStyle=color;g.fillStyle=color;g.lineWidth=1.7;
  const draw=d=>g.stroke(new Path2D(d));
  if(haunted){
   draw('M-8 6L7 11M8 6L-7 11');
   g.fill(new Path2D('M-7 -3C-7 -12 7 -12 7 -3Q7 0 4 1V5H-4V1Q-7 0 -7 -3'));
   for(const x of [-3,3])circle(x,-3,2,'#441f35');
   line([[-1,1],[0,-1],[1,1]],'#441f35',1.1);
  }else if(p.kind==='fish'){
   draw('M-4 0Q1 -8 8 0Q1 8 -4 0L-8 -4V4Z');circle(4,-.7,1,color);
  }else if(p.kind==='strait'){
   for(const i of [-7,7]){
    line([[i-3,8],[i-2,-3],[i+2,-3],[i+3,8]],ink,1,[],color);
    circle(i,-6,2.3,'#f5d183');line([[i-5,10],[i+5,10]],color,1.5);
   }
  }else if(p.kind==='harvest')draw('M-7 -3Q0 -10 7 -3L2 6H-2ZM-3 -3L0 6L3 -3M0 -5V6');
  else if(p.kind==='wreck'){draw('M0 -3V7M-7 1Q0 12 7 1M-4 -1H4');circle(0,-5,2.5,null,color,1.7);}
  else if(p.kind==='ruin')draw('M-7 -4L0 -8L7 -4ZM-5 -2V5M0 -2V5M5 -2V5M-7 6H7');
  else draw('M-6 -6L6 6M-6 6L6 -6');
  g.restore();
  if(signed){
   const ready=jobs.ready(p.id),a=x+size*.83,b=y-size*.85;
   circle(a,b,7,ready?'#216c59':'#9f4122',ready?mint:gold,1.4);
   if(ready)line([[a-3,b],[a-1,b+3],[a+4,b-3]],mint,2);
   else{line([[a,b-4],[a,b+.5]],gold,2);circle(a,b+3,1.2,gold);}
  }
  if(locked||picked||p.id==='fishing'&&open&&optionsCount<=2){
   label(p.name,x,y-30,color,15);
  }
 }
 function ship(){
  const s=motion.state,[x,y]=at(s);
  const moored=A.nodes.find(p=>world.dist(s,p)<1450)||A.sites.find(p=>world.dist(s,p)<750);
  const ox=moored?-20:0,oy=moored?-18:0;
  g.save();g.translate(x+ox,y+oy);circle(0,0,12,'#08272e',mint,1.7);
  g.rotate((s.heading||0)*Math.PI/180-axis);
  line([[9,0],[-7,6],[-4,0],[-7,-6]],mint,1,[],mint);g.restore();
 }
 let signature='',focus=null,lastDraw=-1,warning='',until=0,optionsCount=0;
 const edgeOf=p=>p.kind?A.sourceOf(p.id):r.available().find(e=>e.from===p||e.to===p);
 function choose(p){
  const why=r.restriction(p);
  if(!why&&journal.select(p)){map.close();return;}
  warning=why||ports.state.message||'当前无法出发';until=performance.now()+2300;draw(true);
 }
 function targets(options){
  const key=options.map(p=>p.id+(jobs.active(p.id)?'*':'')).join('/')+'-'+ports.state.phase;
  if(key===signature)return;
  signature=key;buttons.replaceChildren();focus=null;optionsCount=options.length;layOut(options);
  for(const p of options){
   const [x,y]=markers.get(p.id)||at(p),b=document.createElement('button');
   b.dataset.route=p.id;
   const kind=p.kind&&DeckExpeditions.labels[p.kind];
   if(jobs.active(p.id))b.dataset.commission='true';
   b.setAttribute('aria-label',(kind?kind+' · ':'')+p.name+(jobs.active(p.id)?' · 已接委托':''));
   b.style.left=x/width*100+'%';b.style.top=y/height*100+'%';
   b.className=p.kind?'site':'isle';b.onclick=()=>choose(p);
   const hover=()=>{focus=p;draw(true)},leave=()=>{if(focus===p){focus=null;draw(true)}};
   b.onmouseenter=hover;b.onmouseleave=leave;b.onfocus=hover;b.onblur=leave;
   buttons.append(b);
  }
 }
 function info(){
  const s=motion.state,target=journal.state.target;
  const order=jobs.next();
  const p=focus||target||order||r.required()||r.goal()||r.next().find(n=>n.stage>r.state.stage)||r.next()[0]||r.current();
  const selected=focus||target||order||r.required()||r.goal();
  const e=selected?edgeOf(p)||r.active():null,d=world.dist(s,p);
  const f=A.forecast(s,p,s.time);
  const place=r.siteHere(),stage=r.state.stage;
  const local=ports.state.docked?'整备后出航':ports.canDock()?'申请停靠':place?.kind==='fish'&&r.pending()?'下锚钓鱼':stage===8?'群岛航程完成':'选择下一航点';
  const label=focus||target||order||r.required()||r.goal()?(jobs.pending(p.id)?'委托 · ':'')+p.name+' · '+DeckMotion.formatMiles(d):
   (place||r.current()).name+' · '+local;
  const danger=p.kind==='shoal'?' · 骷髅船 × 3':e?' · 危险 '+e.danger+'/8':'';
  $('chart-target').textContent=performance.now()<until?warning:label+((focus||target||order||r.required()||r.goal())?danger:'');
  $('chart-weather').textContent=f.weather+' · '+f.wind+' 节';
 }
 function draw(force=false){
  const now=performance.now();
  if(!force&&now-lastDraw<135)return;
  lastDraw=now;
  const options=r.choices(),open=r.available(),path=r.state.path;
  targets(options);info();terrain();
  for(const e of A.links){
   const visited=path.includes(e.from.id)&&path.includes(e.to.id);
   const live=open.includes(e),active=r.active()===e;
   const color=active?gold:visited?mint:live?'#e4c37b':e.danger>6?'#b59b89a8':'#aac7b7a6';
   track(e,color,active?4.6:visited?4:live?3.4:2.1,visited,live);
  }
  for(const e of A.links)for(const p of e.sites){
   const mark=e.zone&&p.kind==='strait'?e.zone:p;
   symbol(mark,options.includes(mark));
  }
  for(const p of A.nodes)island(p,options.includes(p));
  ship();
 }
 function center(){
  if(!map.open)return;
  const p=journal.state.target||jobs.next()||r.required()||r.goal()||r.current(),s=motion.state;
  const [x,y]=at(A.point(s,p,.6));
  wrap.scrollLeft=x/width*canvas.clientWidth-wrap.clientWidth/2;
  wrap.scrollTop=y/height*canvas.clientHeight-wrap.clientHeight/2;
 }
 function open(){
  until=0;focus=null;signature='';draw(true);center();
  requestAnimationFrame(center);
 }
 window.addEventListener('resize',center);
 map.addEventListener('close',()=>{focus=null;});
 return {draw,open};
};
