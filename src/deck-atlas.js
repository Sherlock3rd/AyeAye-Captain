/* Fixed sailing chart. The same projection drives hull limits, drawing and picking. */
window.DeckAtlas=function({map,journal,ports,motion,helm,voyage,duel}){
 const $=id=>document.getElementById(id),A=DeckPassage,r=journal.passage,canvas=$('chart');
 const axis=Math.atan2(DeckWorld.ports[1].east,DeckWorld.ports[1].north);
 const width=1000,height=600,scale=width/(A.extent.right-A.extent.left);
 canvas.width=2*width;canvas.height=2*height;
 canvas.setAttribute('aria-label','东行海图。由晨潮港向右航行，经双灯海峡抵达铁湾港。下方按钮可选择本段航标。');
 const g=canvas.getContext('2d'),px=x=>(x-A.extent.left)*scale,py=y=>height/2-y*scale;
 const at=p=>{const {x,y}=A.project(p);return [px(x),py(y)]};
 const panel=document.createElement('section');panel.id='passage';
 panel.innerHTML='<div id="passage-head"><b></b><span></span></div><div id="passage-choices"></div><div id="passage-note" role="status"></div><div id="passage-job"></div><button id="passage-release" hidden>放弃委托</button>';
 $('map-main').append(panel);
 const gold='#ffdc87',mint='#80f2d0',ink='#092b36',paper='#e1e6cf';
 function line(points,color,w=1,dash=[],fill){
  g.beginPath();for(const [i,[x,y]] of points.entries())i?g.lineTo(x,y):g.moveTo(x,y);
  if(fill){g.closePath();g.fillStyle=fill;g.fill()}
  if(color){g.setLineDash(dash);g.lineWidth=w;g.strokeStyle=color;g.stroke();g.setLineDash([])}
 }
 function circle(x,y,r,fill,stroke,w=1){
  g.beginPath();g.arc(x,y,r,0,2*Math.PI);
  if(fill){g.fillStyle=fill;g.fill()}if(stroke){g.lineWidth=w;g.strokeStyle=stroke;g.stroke()}
 }
 function label(t,x,y,color,size=19,align='center'){
  g.font='600 '+size+'px "Microsoft YaHei",sans-serif';g.textAlign=align;g.textBaseline='middle';
  g.lineWidth=5;g.strokeStyle='#0c2833';g.strokeText(t,x,y);g.fillStyle=color;g.fillText(t,x,y);
 }
 function vessel(p,color){
  const [x,y]=at(p),outside=x<0||x>width||y<0||y>height;
  g.save();g.translate(Math.min(width-18,Math.max(18,x)),Math.min(height-18,Math.max(18,y)));
  if(outside)circle(0,0,15,ink,color,1);
  g.rotate(outside?Math.atan2(y-height/2,x-width/2):(p.heading||0)*Math.PI/180-axis);
  line([[17,0],[-12,9],[-7,0],[-12,-9]],ink,2,[],color);g.restore();
 }
 // Keep the island silhouettes in the same orientation as the ship view.
 // Chart symbols are ink drawings of the 3D landmarks, never route buttons.
 const glyphs=new Map();
 const coasts=DeckWorld.islands.map(q=>{
  // Enlarged cartographic symbols keep distant landmarks legible.
  const [x,y]=at(q),radius=q.port?25:15;
  const rim=Array.from({length:60},(_,i)=>{
   const a=i*Math.PI/30,k=DeckWorld.coast(q,a)*radius*(q.port==='b'?-1:1);
   return [k*Math.cos(a-axis),k*Math.sin(a-axis)];
  });
  return {q,x,y,radius,rim};
 });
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
 function drawCoasts(){
  const compact=canvas.clientWidth<650;
  for(const {q,x,y,radius,rim} of coasts){
   g.save();g.translate(x,y);g.lineJoin=g.lineCap='round';
   for(const [f,color,stroke]of [[1.22,'#6dd6b734',null],[1.08,'#5abeaf4a','#84d5c2a0'],[1,'#e2c383','#ffdd9f'],[.78,'#6f9c75',null],[.55,'#497963',null]]){
    g.save();g.scale(f,f);line(rim,stroke,1.2/f,[],color);g.restore();
   }
   const factor=q.port?1:.76;
   g.scale(factor,factor);
   if(!q.port)landmark(q.feature);
   g.restore();
   if(!q.port&&!compact){
    const above=y<300;
    const note=y+(above?-1:1)*(radius+14);
    label(q.name,x,note,'#c6d9c3',15);
   }
  }
 }
 function drawSea(){
  const sea=g.createLinearGradient(0,0,width,0);
  for(const [i,color]of ['#1c696a','#16515e','#103547','#24495a','#203849'].entries())sea.addColorStop(i/4,color);
  g.fillStyle=sea;g.fillRect(0,0,width,height);
  const [sx,sy]=at(DeckWorld.targets.pirate),storm=g.createRadialGradient(sx,sy,0,sx,sy,140);
  storm.addColorStop(0,'#9f7c9788');storm.addColorStop(1,'#725a8000');g.fillStyle=storm;g.fillRect(sx-140,sy-140,280,280);
  const b=r.bounds(),l=px(b.left),h=px(b.right);
  g.fillStyle='#0b1d2b77';g.fillRect(0,0,l,height);g.fillRect(h,0,width-h,height);
  for(let x=0;x<=width;x+=50)line([[x,0],[x,height]],'#b5e5e915');
  for(let y=0;y<=height;y+=50)line([[0,y],[width,y]],'#b5e5e915');
  for(let i=0;i<96;i++){
   const x=(i*317)%1000,y=(i*257)%600;
   line([[x-9,y],[x-4,y+2],[x,y],[x+4,y+2],[x+9,y]],'#a0e0db31',1.4);
  }
  for(const x of [l,h])line([[x,0],[x,height]],'#f4cd7da3',2,[6,6]);
  for(const rock of DeckWorld.reefs){
   const [x,y]=at(rock);
   if(x<0||x>width||y<0||y>height)continue;
   circle(x,y,Math.max(3,rock.r*scale),'#baae84','#8dc2b3');
  }
  for(const side of [1,-1]){
   const y=side>0?0:height;
   const edge=Array.from({length:201},(_,i)=>[i*5,py(side*A.halfWidth(i*5/scale+A.extent.left))]);
   line([[0,y],...edge,[width,y]],null,0,[],'#102935');
   for(let i=1;i<6;i++)line(edge.map(([x,v])=>[x,v-side*(i*10+Math.sin(x*.034+i*.5)*4)]),'#53858a55',1.6);
   line(edge,'#84bdbf',2,[12,5]);
   label('无  风  带',500,y+side*37,'#96babc',20);
  }
  for(const [x,y] of [[sx+87,sy-38],[sx-94,sy+26]]){
   line([[x+4,y-13],[x-6,y+1],[x,y+1],[x-4,y+12],[x+7,y-3],[x+1,y-3]],null,0,[],'#efd48cb3');
  }
  label('01   晨潮群岛',28,36,paper,18,'left');label('02   风暴外海',972,36,paper,18,'right');
  label('航程方向   →',972,565,gold,18,'right');
  const bar=.5*3600*DeckMotion.UNITS_PER_KNOT*scale;line([[29,570],[29,564],[29+bar,564],[29+bar,570]],paper,2);
  label('0.5 海里',38+bar,566,paper,16,'left');
  const {x:nx,y:ny}=A.project({north:1,east:0});
  line([[231,573],[231+nx*36,573-ny*36]],paper,2);label('N',275,547,paper,17);
 }
 // Face fork names into navigable water. The east port's name sits above
 // its anchorage so that it never covers the dome on the island below.
 function captionY(p,y){return y+(p.id==='b'||y>310?-46:46)}
 function drawRoutes(){
  const {stage,path}=r.state;
  for(let i=1;i<A.stages.length;i++)for(const from of A.stages[i-1])for(const to of A.stages[i]){
   const sailed=path[i-1]===from.id&&path[i]===to.id,open=stage===i-1&&from.id===path[stage]&&r.choices().includes(to);
   const color=sailed?mint:open?gold:'#90a7ae99';
   const [x,y]=at(from),[u,v]=at(to);
   line([[x,y],[u,v]],color,sailed||open?3.3:2,sailed?[]:open?[11,6]:[4,7]);
   g.save();g.translate((x+u)/2,(y+v)/2);g.rotate(Math.atan2(v-y,u-x));line([[-6,-6],[2,0],[-6,6]],color,3);g.restore();
  }
  drawCoasts();
  for(const p of A.nodes){
   const [x,y]=at(p),open=r.choices().includes(p),done=path.includes(p.id),color=open?gold:done?mint:'#a3b7bb';
   if(p.r&&['fishing','pirates'].includes(p.id)){g.setLineDash([5,7]);circle(x,y,p.r*scale,color+'12',color+'99',1.6);g.setLineDash([]);}
   if(open)circle(x,y,28,'#f8ce721d',color,1.5);
   if(p.id==='gate')line([[x,y-18],[x+18,y],[x,y+18],[x-18,y]],color,3,[],ink);
   else circle(x,y,17,ink,color,3);
   if(p.islandEast!==undefined){line([[x,y-10],[x,y+9]],color,3);line([[x-10,y+2],[x-6,y+8],[x,y+10],[x+6,y+8],[x+10,y+2]],color,2.5);circle(x,y-7,3,ink,color,2)}
   else if(done)line([[x-8,y],[x-2,y+6],[x+8,y-6]],mint,3);
   else if(p.id==='fishing'){
    line([[x-10,y-5],[x-4,y],[x-10,y+5]],color,2);g.beginPath();g.ellipse(x+2,y,7,4,0,0,Math.PI*2);g.fillStyle=color;g.fill();
    circle(x+5,y-1,1.3,ink);
   }else if(p.id==='pirates'){
    line([[x-6,y+10],[x-6,y-10],[x+8,y-6],[x-6,y]],color,2,[],color);
   }else if(p.id==='trade'){
    line([[x-8,y+5],[x,y-10],[x+1,y+5]],color,1,[],color);line([[x-10,y+8],[x+10,y+8]],color,2);
   }else if(p.id==='wreck'){
    line([[x-9,y+4],[x-5,y-6],[x+5,y-6],[x+9,y+4],[x-9,y+4]],color,2);circle(x,y+8,2,color);
   }else circle(x,y,5,color);
   label(p.name,x,captionY(p,y),open?gold:done?mint:paper,canvas.clientWidth<490?30:23);
  }
  for(const ship of voyage.state.ships)if(ship.status==='patrol'){
   if(ship.guard&&ship.behavior==='waiting'){
    const [x,y]=at(ship),r=ship.alertRadius*scale;
    g.save();g.setLineDash([5,4]);circle(x,y,r,'#f7785226','#ff8c69',2);g.restore();
    label('伏击船 · 警戒圈',x,y-r-21,'#ffbd93',canvas.clientWidth<490?29:22);
   }
   const route=ship.rendezvous?[ship,ship.rendezvous]:ship.route||[];if(route.length)line([...route,route[0]].map(at),'#ffac78',1.8,[5,6]);
   vessel(ship,'#ffaf71');
  }
  for(const d of duel.all)if(d.state.active&&d.state.foe)vessel(d.state.foe,'#ff8777');
  const target=journal.state.target;
  if(target){const [x,y]=at(target);line([at(motion.state),[x,y]],'#fff5c0',2,[4,7]);circle(x,y,23,null,'#fff5c0',2)}
  const [x,y]=at(motion.state);circle(x,y,20,'#113b48',mint,2);vessel(motion.state,mint);
 }
 let signature='',message='',armed=false;
 function choose(p){
  if(ports.state.docked){message='靠港预览 · 召回船员并收锚后才能启航';draw();return;}
  const reason=r.restriction(p);
  if(reason){message=reason;draw();return;}
  if(journal.select(p)){message='';map.close();}
  else {message=ports.state.docked?'请先召回船员并收锚':'无法设定航点，请避开岛礁和泊位作业区';draw();}
 }
 canvas.onclick=e=>{
  const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)*width/rect.width,y=(e.clientY-rect.top)*height/rect.height;
  const n=A.nodes.find(p=>{
   const [u,v]=at(p),half=p.name.length*(canvas.clientWidth<490?15:11.5)+4;
   return Math.hypot(x-u,y-v)<34||Math.abs(x-u)<half&&Math.abs(y-captionY(p,v))<17;
  });
  choose(n||A.world(x/scale+A.extent.left,(height/2-y)/scale));
 };
 $('passage-release').onclick=()=>{if(!armed){armed=true;$('passage-release').textContent='确认放弃本次委托';return;}const target=ports.contracts().find(m=>m.target.id===r.required()?.id)||ports.state.mission;ports.abandon(target?.id);armed=false;message='已放弃该委托，其他委托保留';draw()};
 map.addEventListener('close',()=>{armed=false;message='';$('passage-release').textContent='放弃委托'});
 function draw(){
  g.setTransform(2,0,0,2,0,0);drawSea();drawRoutes();
  const a=motion.state,m=ports.state.mission,options=r.choices(),stage=r.state.stage;
  $('passage-head').firstChild.textContent='第 '+Math.min(stage+1,4)+' / 4 程 · '+A.titles[stage];
  $('passage-head').lastChild.textContent=r.pending()?'委托进行中':stage===4?'航程完成':options.length===2?'选择一条航线':'下一航标';
  const key=ports.state.docked+'-'+options.map(p=>p.id).join()+'-'+r.pending();
  if(key!==signature){
   signature=key;$('passage-choices').replaceChildren();
   for(const p of options){
    const button=document.createElement('button');button.dataset.route=p.id;
    button.innerHTML='<b>'+p.name+' · <em></em></b><span>'+(r.pending()?'返回任务区':p.hint||'终点 · 靠泊后交付委托')+'</span>';
    button.disabled=!!ports.state.docked;button.onclick=()=>choose(p);$('passage-choices').append(button);
   }
  }
  options.forEach((p,i)=>{
   const el=$('passage-choices').children[i].querySelector('em'),distance=DeckMotion.formatMiles(DeckWorld.dist(a,p));
   if(el.textContent!==distance)el.textContent=distance;
  });
  $('passage-note').textContent=message||(ports.state.docked?(stage===4?'航程完成 · '+r.state.path.map(id=>A.nodes.find(p=>p.id===id).name).join(' → '):'靠港预览 · 召回船员并收锚后可选择航线'):r.pending()?(r.required()?.id===DeckWorld.targets.fish.id?'抛锚后到甲板近景钓鱼，收齐 3 尾再出发。':'在锚地迎击黑鳍海盗，击沉或俘获 3 艘。'):(r.state.notice&&!r.state.notice.includes('当地委托')?r.state.notice:'')||'点击金色航标导航，或点亮区水面自由航行。抵达后锁定分支。');
  $('passage-job').textContent=m?window.DeckDemo.portView.missionText(ports.contracts()):'';
  $('passage-release').hidden=!m||!!ports.state.docked;const target=ports.contracts().find(q=>q.target.id===r.required()?.id)||m;if(target&&!armed)$('passage-release').textContent='放弃「'+target.name+'」';
  $('chart-position').textContent='航向 '+Math.round(helm.state.heading)+'° · 航程 '+a.distance.toFixed(2)+' 海里 · '+voyage.state.region.name;
 }
 return {draw};
};
