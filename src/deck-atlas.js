/* The chart shows the player's position, current goal and outlook.
   Traffic, detection radii and combat information stay off the map. */
window.DeckAtlas=function({map,journal,ports,motion}){
 const $=id=>document.getElementById(id),A=DeckPassage,r=journal.passage,canvas=$('chart');
 const world=DeckWorld,wrap=$('map-layout'),buttons=$('passage-choices'),jobs=ports.expeditions;
 // Map units stay independent of the visible canvas and its pixel density.
 const width=3750,height=1080,axis=Math.atan2(world.lane(1,0).east,world.lane(1,0).north);
 const sx=(width-230)/A.length,sy=(height/2-140)/A.extent.top;
 const chart=({x,y})=>[115+x*sx,height/2-y*sy];
 const position=p=>chart(A.project(p));
 const courses=new Map(A.links.map(e=>[e,e.track.points.map(position)]));
 const islets=world.islets;
 const basins=A.crossings.map(e=>{
  // Project each actual vertex. Keep the inlets and headlands exactly
  // where the ship encounters them, including the two shore approaches.
  const rim=e.sea.polygon.map(chart),points=[...rim,position(e.from),position(e.to)];
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const rx=(Math.max(...xs)-Math.min(...xs))/2,ry=(Math.max(...ys)-Math.min(...ys))/2;
  const x=Math.min(...xs)+rx,y=Math.min(...ys)+ry,bounds={x,y,rx,ry};
  const coast=rim.map(([a,b])=>[a-x,b-y]);
  coast.push(coast[0]);
  return {e,x,y,rx,ry,coast,bounds,twilight:e.sea.id==='twilight'};
 });
 // The overview spreads out the branching channels for legibility. Keep
 // both seas broad, blending into that projection at either approach.
 // In detail, including all water orders, the transform is the identity.
 function depth(x){
  if(!view.overview)return 1;
  const basin=basins.find(b=>Math.abs(x-b.x)<b.rx+66);
  if(!basin)return 1;
  const inset=Math.max(0,Math.abs(x-basin.x)-basin.rx)/66;
  const scale=Math.min(1,Math.max(.96,Math.min(1.26,.26/view.scale))/view.stretch);
  return scale+(1-scale)*inset*inset*(3-2*inset);
 }
 const project=([x,y])=>[x,height/2+(y-height/2)*depth(x)];
 const inspect=([x,y])=>[x,height/2+(y-height/2)/depth(x)];
 const at=p=>project(position(p));
 const waterPosition=([x,y])=>world.lane((x-115)/sx,(height/2-y)/sy);
 const angle=(heading,x=0)=>Math.atan2(sy*view.stretch*depth(x)*Math.sin(heading-axis),sx*Math.cos(heading-axis));
 const hazards=basins.flatMap(({e})=>e.sea.hazards||[]);
 const encounter=p=>hazards.find(q=>world.dist(q,p)<=q.r);
 const seen=q=>r.state.leg?.seen?.includes(q.id);
 const finalLeg=A.links.filter(e=>e.finalStretch).sort((a,b)=>a.from.stage-b.from.stage)[0];
 canvas.setAttribute('aria-label','选择相连的岛屿、渔场或已接委托的地点。开放海域内可自由选择小岛停靠，或点按海面设定航向。红色骷髅圈内可能遭遇骷髅船。');
 const halfMile=DeckMotion.UNITS_PER_KNOT*1800*sx,ruler=74+halfMile/2;
 const gold='#ffd382',mint='#77f9d8',ink='#092c34',paper='#d9e9cf';
 // Only active, unfinished leads are plotted. Older salvage never
 // creates a historical pin. Progress is measured against the commission.
 const finds=new Map();
 const chest='M-8 -2 L-9 -7 Q-9 -9 -7 -9 H6 Q8 -9 8 -7 L9 -2 H6 L5 -6 H-6 L-5 -2 Z M-9 0 H-2 V3 H2 V0 H9 L8 7 H-8 Z';
 const legend=document.createElement('aside');
 legend.id='chart-key';legend.hidden=true;
 legend.innerHTML='<span><svg viewBox="-12 -12 24 24"><circle r="9"/><path d="M0 -9A9 9 0 0 1 0 9"/></svg>打捞进度</span>';
 $('chart-outlook').before(legend);
 function readFinds(){
  finds.clear();
  for(const q of jobs.assignments()){
   if(!A.divable(q.site)||!r.charted(q.site))continue;
   const found=jobs.progress(q.id),total=q.need;
   if(found)finds.set(q.id,{found,total,label:'已打捞 '+found+'/'+total});
  }
  legend.toggleAttribute('hidden',finds.size===0);
 }
 let g=canvas.getContext('2d',{alpha:false}),paperLayer=null,originX=0,originY=0;
 // The full sheet still owns scrolling and all the hit targets. In detail,
 // keep the ink on a viewport-sized canvas, never a stretched world bitmap.
 function viewport(){
  const full=view.overview,sx=view.scale,sy=sx*view.stretch;
  const w=full?width*sx:wrap.clientWidth,h=full?height*sy:wrap.clientHeight;
  if(!(w>0&&h>0))return false;
  const ratio=DeckSettings.ratio('chart',w,h);
  const cols=Math.max(1,Math.floor(w*ratio)),rows=Math.max(1,Math.floor(h*ratio));
  const cssW=full?'100%':w+'px',cssH=full?'100%':h+'px';
  if(canvas.style.width!==cssW)canvas.style.width=cssW;
  if(canvas.style.height!==cssH)canvas.style.height=cssH;
  if(canvas.width!==cols)canvas.width=cols;
  if(canvas.height!==rows)canvas.height=rows;
  originX=full?0:wrap.scrollLeft;originY=full?0:wrap.scrollTop;
  const dx=cols/w,dy=rows/h;
  g.setTransform(dx*sx,0,0,dy*sy,-originX*dx,-originY*dy);
  g.lineJoin=g.lineCap='round';
  return true;
 }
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
 function upright(x,y,turn=true){
  g.save();g.translate(x,y);g.scale(1,1/view.stretch);
  if(turn&&view.turned)g.rotate(Math.PI/2);
 }
 const glyphs=new Map();
 function landmark(id){
  if(DeckIcons.landmark(g,id))return;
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
   case 'whitesail':
    draw('M-13 5 H14 L8 12 H-8Z',sun);draw('M0 4 V-15 L-12 3Z');
    draw('M3 -10 L12 3 H3Z','#a2e1dc');break;
   case 'dawntide':case 'dusk':
    circle(0,-3,9,id==='dusk'?'#ff9771':sun,dark,1.8);
    draw('M-15 2 Q-11 -2 -6 2 Q-2 6 3 2 Q8 -2 15 2 L12 10 H-12Z',id==='dusk'?'#a599cb':'#72d2c6');
    ink('M-7 7 Q-3 10 2 7 Q6 5 9 7');break;
   case 'channel':case 'confluence':
    for(const sign of [-1,1]){
     g.save();g.scale(sign,1);draw('M4 8 L6 -7 H11 L14 8Z',light);draw('M4 -6 L9 -13 L14 -6Z',id==='channel'?red:sun);g.restore();
    }
    ink('M-13 11 H13');break;
   case 'fourwinds':
    for(let i=0;i<4;i++){g.rotate(Math.PI/2);draw('M-5 0 L0 -15 L5 0Z',i%2?light:sun)}
    circle(0,0,4,sun,dark,1.8);break;
   case 'cloudgate':case 'stormgate':
    draw('M-11 3 C-18 1 -14 -8 -8 -7 C-7 -15 7 -15 7 -7 C15 -9 18 2 11 3Z',id==='cloudgate'?light:'#b4a4d7');
    if(id==='stormgate')draw('M-1 0 L-7 8 H-1 L-2 15 L8 4 H3 L6 0Z',sun);
    else {peak(-6,5,.56,green);peak(8,6,.5,green)}
    break;
  }
 }
 function relief(){
  // Height samples form depth contours between the island shelves. Cache
  // the engraving once so a course update only costs a small canvas blit.
  const data=g.createImageData(width,height),pixels=data.data;
  const islands=A.nodes.map(position);
  const banks=Array.from({length:height},(_,y)=>islands.filter(q=>Math.abs(y-q[1])<184));
  let seed=531;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const values=new Float32Array(width*height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const X=x+8*Math.sin(y*.057+x*.021)+5*Math.sin(x*.113-y*.071);
   const Y=y+7*Math.cos(x*.061-y*.031)+4*Math.sin(y*.094+x*.046);
   let d=0;
   for(let i=0;i<banks[y].length;i++){
    const q=banks[y][i],dx=X-q[0],dy=Y-q[1];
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
  g.putImageData(data,0,0);
  for(let x=30;x<width;x+=90)line([[x,0],[x,height]],'#a2d0bc1b',.9);
  for(let y=40;y<height;y+=90)line([[0,y],[width,y]],'#a2d0bc1b',.9);
  for(let i=0;i<680;i++){
   const x=rand()*width,y=rand()*height;
   line([[x-6,y+1],[x-3,y-1],[x,y+1],[x+3,y-1],[x+6,y+1]],'#b2d5c029',1);
  }
  if(finalLeg){
   const x=at(finalLeg.from)[0],wash=g.createLinearGradient(x,0,width,0);
   wash.addColorStop(0,'#99353600');wash.addColorStop(.56,'#ad483441');wash.addColorStop(1,'#991e2d21');
   g.fillStyle=wash;g.fillRect(x,18,width-x-30,height-36);
  }
  // Delimit the calm perimeter only. Internal branch dividers are currents.
  g.strokeStyle='#c0c29f70';g.lineWidth=1;g.setLineDash([4,7]);g.strokeRect(30,18,width-60,height-36);g.setLineDash([]);
  for(let x=42;x<width-36;x+=15){
   const l=x%75===42?8:3;
   line([[x,0],[x,l]],'#adbf9d77');line([[x,height],[x,height-l]],'#adbf9d77');
  }
 }
 // These marks carry navigation information, so render them at the same
 // density as the island names, symbols and routes.
 function shoalsAndCurrents(){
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
  // Dark teeth and a line of surf mark real rocks on the inside of bends.
  for(const q of world.shoals){
   const [x,y]=at(q);
   g.save();g.translate(x,y);
   line([[-12,4],[-7,-3],[-3,0],[1,-7],[6,0],[9,-2],[12,4]],'#9d9272',1.3,[],'#122b32');
   line([[-13,6],[-7,5],[-3,7],[3,4],[9,6],[13,5]],'#8ebbb6',1.4);
   line([[-6,10],[2,9],[7,10]],'#659a9c',1.2);g.restore();
  }
 }
 function compass(){
  const a=angle(0),zoom=view.overview?Math.min(1.8,.92/view.scale):1;
  upright(107,107,false);g.scale(zoom,zoom);g.rotate(a);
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
  circle(0,0,4,ink,'#cdbe92');
  g.translate(56,0);g.rotate((view.turned?Math.PI/2:0)-a);
  label('N',0,0,'#e2cea0',14);g.restore();
  const y=height-68;
  line([[74,y-6],[74,y],[74+halfMile,y],[74+halfMile,y-6]],'#ccbf98b0',1.5);
  line([[ruler,y-5],[ruler,y]],'#ccbf98b0',1.5);
 }
 // A hazard is a region of sailable water, not a route button. Trace
 // the same radius as the encounter using the two axes of the chart.
 function dangerWater(q,x,y){
  const [u,v]=chart(q),rx=q.r*sx,ry=q.r*sy;
  const stroke=Math.max(1.1,Math.min(4,1.35/view.scale));
  g.save();g.translate(u-x,v-y);
  if(seen(q))g.globalAlpha=.46;
  const wash=g.createRadialGradient(0,0,0,0,0,Math.max(rx,ry));
  wash.addColorStop(0,'#7b1837bc');wash.addColorStop(.7,'#a72e42a6');wash.addColorStop(1,'#eb69469c');
  g.beginPath();g.ellipse(0,0,rx,ry,0,0,Math.PI*2);
  g.fillStyle=wash;g.fill();g.strokeStyle='#ffaf79';g.lineWidth=stroke;
  g.setLineDash([4*stroke,2.6*stroke]);g.stroke();g.setLineDash([]);g.clip();
  for(let a=-2*rx;a<rx+ry;a+=10*stroke){
   line([[a-ry,ry],[a+ry,-ry]],'#ffb67838',stroke);
  }
  g.restore();
 }
 function skull(color){
  g.strokeStyle=g.fillStyle=color;g.lineWidth=1.7;
  g.stroke(new Path2D('M-8 6L7 11M8 6L-7 11'));
  g.fill(new Path2D('M-7 -3C-7 -12 7 -12 7 -3Q7 0 4 1V5H-4V1Q-7 0 -7 -3'));
  for(const x of [-3,3])circle(x,-3,2,'#441f35');
  line([[-1,1],[0,-1],[1,1]],'#441f35',1.1);
 }
 function dangerMark(q){
  const [x,y]=project(chart(q));
  const k=Math.min(2.5,Math.max(.77,.8/view.scale),q.r*sx/14);
  const name=!view.overview&&view.scale>=1&&view.visible(x,y+25*k/view.stretch,31*k,9*k);
  upright(x,y);g.scale(k,k);
  if(seen(q))g.globalAlpha=.62;
  circle(0,0,14,'#441f35','#ffb37d',1.6);skull('#ffdeaa');
  if(name)label(seen(q)?'本程已遭遇':q.name,0,25,'#ffcd9d',14);
  g.restore();
  return {x,y,w:(name?38:16)*k,h:(name?34:16)*k/view.stretch};
 }
 function seaRelief({e,x,y,rx,ry,coast,twilight}){
  // Draw the water wash and the faint soundings underneath all tracks.
  // The actual boundary remains visible, with no line between the shores.
  const rim=twilight?'#c3b7f4':'#6be4da';
  g.save();g.translate(...project([x,y]));g.scale(1,depth(x));
  const wash=g.createLinearGradient(-rx,-ry,rx,ry);
  wash.addColorStop(0,twilight?'#8986c77a':'#039cb981');
  wash.addColorStop(.53,twilight?'#6759af5f':'#0e77ac5b');
  wash.addColorStop(1,twilight?'#cc89ac8a':'#48c4b580');
  line(coast,rim+'9c',2,[],wash);g.clip();
  for(const p of e.islands){
   const [u,v]=position(p);
   const shoal=g.createRadialGradient(u-x,v-y,10,u-x,v-y,98);
   shoal.addColorStop(0,rim+'33');shoal.addColorStop(1,rim+'00');
   circle(u-x,v-y,98,shoal);
  }
  for(const width of [100,64,37,18,6])line(coast,rim+'0d',width);
  for(const inset of [.95,.89,.80]){
   const tide=coast.map(([u,v],i)=>{
    const d=inset+(1-inset)*.22*Math.sin(i*6*Math.PI/(coast.length-1)+inset*20);
    return [u*d,v*d];
   });
   line(tide,rim+(inset>.9?'50':'27'),1.2);
  }
  const crests=twilight?[[-.56,-.3],[.42,-.65],[-.34,.56]]:[[.43,-.57],[-.58,.28],[.19,.73]];
  for(const [dx,dy] of crests){
   g.save();g.translate(dx*rx,dy*ry);
   for(let j=0;j<3;j++){
    const l=j===1?3:2;
    g.beginPath();g.moveTo(-9*l,9*j);
    for(let i=-l;i<l;i++)g.quadraticCurveTo(9*i+4.5,9*j+(i%2?6:-6),9*(i+1),9*j);
    g.strokeStyle=rim+'72';g.lineWidth=1.6;g.stroke();
   }
   g.restore();
  }
  if(!view.overview)for(const q of e.sea.hazards||[])dangerWater(q,x,y);
  g.restore();
 }
 function seaLabel({e,x,y,rx,ry,twilight},live,pins){
  // Keep the legend upright when the overview rotates. Allow room for
  // signed surveys and for a bearing selected anywhere on the water.
  const k=view.overview?Math.min(2.4,Math.max(1.2,.68/view.scale)):Math.min(1.42,Math.max(.65,1/view.scale));
  const marks=[...markers.values(),...e.islands.map(at),...pins.filter(t=>A.sourceOf(t.id)===e).map(at),at(motion.state)];
  for(const q of e.sea.hazards||[])marks.push(project(chart(q)));
  if(journal.state.target)marks.push(at(journal.state.target));
  y=project([x,y])[1];ry*=depth(x);
  const subtitle=view.scale>.5;
  const places=[-.58,.58,-.33,.33,0,-.79,.79].flatMap(t=>[0,-.24,.24].map(s=>[x+s*rx,y+t*ry]));
  const clear=(w,h)=>places.find(([u,v])=>marks.every(([a,b])=>Math.abs(a-u)>(view.turned?h:w)*k||Math.abs(b-v)*view.stretch>(view.turned?w:h)*k));
  const full=clear(100,subtitle?56:36),place=full||clear(57,28);
  const w=(full?86:40)*k,h=(full&&subtitle?36:16)*k;
  if(!place||!view.visible(...place,w,h))return;
  upright(...place);
  g.scale(k,k);
  const color=twilight?'#d7c4fc':'#94e7eb';
  if(full)for(const side of [-1,1]){
   line([[side*57,0],[side*79,0]],color+'99',1.4);
   line([[side*74,0],[side*79,-4],[side*84,0],[side*79,4]],null,0,[],color);
  }
  label(e.sea.name,0,0,live?'#fff1c1':color,26);
  if(full&&subtitle)label('开放海域',0,26,color,15,'center',500);
  g.restore();
  return {x:place[0],y:place[1],w,h:h/view.stretch};
 }
 function bearingTarget(target){
  const [x,y]=at(target),k=pinScale();
  upright(x,y);g.scale(k,k);
  circle(0,0,12,'#112b3acf',gold,2);circle(0,0,3.5,gold);
  for(let i=0;i<4;i++){line([[0,8],[0,18]],gold,2);g.rotate(Math.PI/2)}
  g.restore();
 }
 function terrain(){
  if(!paperLayer){
   const screen=g;
   paperLayer=document.createElement('canvas');paperLayer.width=width;paperLayer.height=height;
   g=paperLayer.getContext('2d',{alpha:false});relief();g=screen;
  }
  g.drawImage(paperLayer,0,0);
  shoalsAndCurrents();
  for(const sea of basins)seaRelief(sea);
  compass();
  if(finalLeg){
   const [x]=at(finalLeg.from);
   upright((x+width-115)/2,height*.23);
   const k=view.overview?Math.min(2.2,.78/view.scale):Math.min(1.6,1/view.scale);
   g.scale(k,k);
   line([[-58,9],[-49,-9],[-40,9],[-58,9]],'#f5a487',1.7,[],'#381c23');
   line([[-49,-3],[-49,2]],'#ffc5a0',2);circle(-49,5,1,'#ffc5a0');
   label('危险航段',10,0,'#ffb294',19);g.restore();
  }
  if(!view.turned){
   for(const y of [19,height-18]){
    upright(width/2,y);label('外 缘 无 风 带',0,0,'#87a89a',view.overview?20:13,'center',400);g.restore();
   }
  }
  upright(ruler,height-(view.turned?103:86));label('0.5 海里',0,0,'#b8bea7',view.overview?21:13,'center',500);g.restore();
 }
 function track(e,color,w,visited,open,leading){
  const path=view.overview?courses.get(e).map(project):courses.get(e);
  if(view.overview)w=Math.max(w,(open||visited?1.85:1.04)/view.scale);
  if(leading)line(path,'#ffc7693a',w+8);
  line(path,'#092a30af',w+2);
  const dash=visited?[12,6]:open?[10,7]:[6,6];
  line(path,color,w,view.overview?dash.map(n=>n*Math.max(1,.67/view.scale)):dash);
  if(leading){
   const dir=e.to===r.current()?-1:1,i=Math.round((path.length-1)*(dir===1?.62:.38));
   const [a,b]=path[i],[m,n]=path[i+dir];
   g.save();g.translate(a,b);g.rotate(Math.atan2(n-b,m-a));
   line([[-4,-6],[5,0],[-4,6]],ink,6);line([[-4,-6],[5,0],[-4,6]],'#ffde91',3);
   g.restore();
  }
 }
 const pinScale=()=>view.overview?Math.min(1.24,Math.max(1,.8/view.scale)):Math.min(1,Math.sqrt(1.14/view.scale));
 function islandMetrics(p,available){
  const home=p===r.current(),k=pinScale(),size=home||focus===p?26:available?23:20;
  const font=Math.max(home||available?19:16,Math.min(38,11/(view.scale*k)));
  const split=p.name.indexOf('-'),lines=split<0?[p.name]:[p.name.slice(0,split+1),p.name.slice(split+1)];
  const w=Math.max(...lines.map(line=>line.length))*font*.5;
  const dx=view.turned?0:Math.min(0,(width-15-at(p)[0])/k-w);
  const offset=lines.length>1&&!view.turned&&(view.scale<.4||view.stretch<.9)?
   -(125*view.stretch/k+font*1.16):size+8+font*.56;
  return {size,k,font,lines,dx,w,offset};
 }
 function island(p,available){
  const [x,y]=at(p),home=p===r.current(),passed=r.state.visits[p.id];
  const bright=available||home||passed;
  const color=home||passed&&!available?mint:available?gold:'#9bb9b4';
  upright(x,y);
  const {k,size,font,offset,lines,dx,w}=islandMetrics(p,available);g.scale(k,k);
  if(home||available){
   const glow=g.createRadialGradient(0,0,14,0,0,43);
   glow.addColorStop(0,home?'#48e8b963':'#ffc47058');glow.addColorStop(1,'transparent');circle(0,0,43,glow);
  }
  if(!bright)g.globalAlpha=.81;
  circle(0,0,size+3,'#0b2e35',color,available||home?2.3:1.1);
  circle(0,0,size,home?'#327166':available?'#78572e':'#32565a',color+'66',1);
  const factor=(size-1)/20;
  g.save();g.scale(factor,factor);landmark(p.feature||p.id);g.restore();
  if(view.visible(x+dx*k,y+(offset+(lines.length-1)*font*.58)*k/view.stretch,w*k,font*k*.58*lines.length)){
   if(offset<0)line([[0,-size-5],[dx,offset+1.85*font]],color+'be',1.5);
   lines.forEach((name,i)=>label(name,dx,offset+i*font*1.16,bright?color:'#c0d1c5',font));
  }
  g.restore();
 }
 // Small islands belong to the sea, never to a chain of connected ports.
 // Their shore stamps are distinct from the round main-island seals and
 // from the diamonds used by fisheries and expeditions.
 function islet(p,available,selected){
  const [x,y]=markers.get(p.id)||at(p),here=r.state.stop===p.id,seen=r.state.visits[p.id];
  const color=here?mint:selected?gold:seen?mint:available?'#ffdc94':'#98c5bb';
  const k=view.overview?Math.min(1.5,.46/view.scale):Math.min(2.25,Math.max(.82,.78/view.scale));
  upright(x,y);g.scale(k,k);
  if(!available&&!here&&!seen)g.globalAlpha=.78;
  if(selected||here)circle(0,0,19,'#103137c0',color,1.9);
  line([[-15,5],[-12,0],[-5,-3],[7,-4],[14,2],[12,6],[5,9],[-9,8],[-15,5]],'#0d303a',2,[],color);
  line([[-11,4],[-6,-5],[-1,-7],[3,-4],[7,-6],[11,4]],'#254133',1.1,[],'#6bb18b');
  g.save();g.translate(0,-4);g.scale(.65,.65);
  landmark(({whale:'tails',star:'fourwinds',thunder:'stormgate'})[p.feature]||p.market);g.restore();
  line([[-11,11],[-4,12],[3,11],[9,11]],'#98e3dc',1.3);
  if(seen){
   circle(11,-9,5.7,ink,mint,1.2);line([[8,-9],[10,-7],[14,-11]],mint,1.8);
  }
  g.restore();
  return {p,x,y,w:k*18,h:k*17/view.stretch,color};
 }
 function innerIslands(options,pins,legends,highlight){
  const stamps=islets.map(p=>islet(p,options.includes(p),p.id===highlight));
  if(view.overview)return;
  const font=Math.min(36,Math.max(14,11/view.scale)),h=font*.63/view.stretch;
  const taken=[...stamps,...legends,...pins.map(p=>{
   const [x,y]=markers.get(p.id)||at(p),size=markers.has(p.id)?Math.max(22,16/view.scale):10;
   return {x,y,w:size,h:size/view.stretch};
  }),...A.nodes.map(p=>{
   const [x,y]=at(p);return {x,y:y+12,w:34,h:55};
  })];
  for(const p of [motion.state,journal.state.target])if(p){
   const [x,y]=at(p);taken.push({x,y,w:19,h:19});
  }
  // At low zoom give the selected name first choice of clear water.
  for(const s of stamps.sort((a,b)=>Number(b.p.id===highlight)-Number(a.p.id===highlight))){
   const w=s.p.name.length*font*.5+3,dy=s.h+h+4,dx=s.w+w+4;
   for(const [u,v] of [[0,dy],[0,-dy],[dx,0],[-dx,0]]){
    const x=s.x+u,y=s.y+v;
    if(!view.visible(x,y,w,h*view.stretch))continue;
    if(taken.some(t=>Math.abs(t.x-x)<t.w+w&&Math.abs(t.y-y)<t.h+h))continue;
    upright(x,y);label(s.p.name,0,0,s.color,font);g.restore();
    taken.push({x,y,w,h});break;
   }
  }
  return taken;
 }
 // Keep the chart pin and touch target together. Where a symbol must
 // move for clearance, lead it back to the exact sailing position.
 const markers=new Map();
 function layOut(options){
  markers.clear();
  const islands=A.nodes.map(n=>{
   const [x,y]=at(n),available=options.includes(n);
   if(!view.overview)return {x,y,r:available||n===r.current()?Math.max(34,25/view.floor):24,lx:x,ly:y+40,w:30,h:6};
   // In a tall overview the sheet turns, but the names stay horizontal.
   // Lay out the survey seals against those names in sheet coordinates.
   const {k,size,font,offset,lines,dx,w}=islandMetrics(n,available),radius=(size+4)*k;
   const h=font*k*.55*lines.length,d=(offset+(lines.length-1)*font*.58)*k;
   return view.turned?{x,y,r:radius,lx:x-d,ly:y,w:h,h:w*k/view.stretch}:
    {x,y,r:radius,lx:x+dx*k,ly:y+d/view.stretch,w:w*k,h:h/view.stretch};
  });
  const pins=world.shoals.map(q=>[...at(q),11]),history=A.sites.filter(p=>finds.has(p.id)&&!options.includes(p));
  // At a dive stop retain the actual ship position and move its seal clear
  // of both the ship and any unpaid commission badge.
  if(finds.has(r.siteHere()?.id))pins.push([...at(motion.state),24]);
  if(journal.state.target?.id==='sea-point')pins.push([...at(journal.state.target),19]);
  for(const q of hazards)pins.push([...project(chart(q)),Math.min(q.r*sx,Math.max(22,14/view.floor))]);
  // Reserve room for neighbouring pins. Start close to the islands,
  // where branching routes and labels leave the least room.
  function nearIsland(p){
   const e=A.sourceOf(p.id);
   return Math.min(world.dist(p,e.from),world.dist(p,e.to));
  }
  const live=options.filter(p=>p.kind).sort((a,b)=>Number(!!b.islet)-Number(!!a.islet)||nearIsland(a)-nearIsland(b));
  for(const p of islets)if(!options.includes(p))pins.push([...at(p),23]);
  const pending=live.map(at);
  // Use the local tangent and the neighbouring bends, including the
  // return route. A chord could put the marker on the wrong bank.
  const tracks=r.available().filter(e=>e.track).map(e=>{
   const pts=courses.get(e).filter((_,i)=>i%4===0);
   const spans=pts.slice(1).map(([h,k],i)=>{
    const [x,y]=pts[i],dx=h-x,dy=k-y;
    return {x,y,dx,dy,sq:dx*dx+dy*dy};
   });
   return {e,gap(h,k){
    let sq=Infinity;
    for(const {x,y,dx,dy,sq:l} of spans){
     const t=Math.max(0,Math.min(1,((h-x)*dx+(k-y)*dy)/l));
     sq=Math.min(sq,(h-x-t*dx)**2+(k-y-t*dy)**2);
    }
    return Math.sqrt(sq);
   }};
  });
  for(const p of [...live,...history]){
   pending.shift();
   const [a,b]=at(p),edge=A.sourceOf(p.id),track=edge.track,t=track?.nearest(p).t;
   const [x,y]=track?at(track.at(t)):[a,b],[u,v]=track?at(track.at(t+.01)):[a+1,b];
   const small=!options.includes(p),rad=small?14:view.overview?27:Math.max(27,21/view.floor);
   const L=Math.hypot(u-x,v-y)||1,tx=(u-x)/L,ty=(v-y)/L;
   const side=Math.sign(tx*(b-y)-ty*(a-x))||1;
   let pos=[a,b],best=Infinity;
   for(let d=0;d<Math.max(140,rad*5)&&d<best;d+=5)for(let i=0;i<(d?24:1);i++){
    const angle=i*Math.PI/12,h=a+d*Math.cos(angle),k=b+d*Math.sin(angle);
    if(h<38||h>width-38||k<40||k>height-40)continue;
    if(!track&&d&&world.seaRadius(edge.sea,waterPosition(inspect([h,k])))>.97)continue;
    if(islands.some(t=>Math.hypot(h-t.x,k-t.y)<t.r+rad||
     Math.abs(h-t.lx)<t.w+rad&&Math.abs(k-t.ly)<t.h+rad))continue;
    if(pins.some(([m,n,r])=>Math.hypot(h-m,k-n)<rad+r))continue;
    // Survey sites on open water have no channel or bank to favour.
    const across=(k-y)*tx-(h-x)*ty;
    let score=d;
    if(track)score+=.55*Math.abs((h-a)*tx+(k-b)*ty)+
     2.4*Math.max(0,rad+(small?0:5)-side*across);
    if(!p.islet)for(const [m,n] of pending)score+=.7*Math.max(0,Math.max(48,rad*2)-Math.hypot(h-m,k-n));
    if(track&&!small)for(const t of tracks)if(t.e!==edge)score+=Math.max(0,Math.abs(across)+5-t.gap(h,k));
    if(score<best){pos=[h,k];best=score;}
   }
   markers.set(p.id,pos);pins.push([...pos,rad]);
  }
 }
 function symbol(p,open,highlight,taken){
  const origin=at(p),[x,y]=markers.get(p.id)||origin,locked=r.required()?.id===p.id;
  const picked=journal.state.target?.id===p.id||focus?.id===p.id;
  const progress=finds.get(p.id),passive=p.kind==='strait',haunted=p.kind==='shoal';
  const color=haunted?'#ffd29a':progress?.full?mint:open||picked?gold:passive?'#91c0c2':'#9ccebf';
  if(p.kind==='hunt'&&!locked)return;
  if(view.overview&&view.scale<.67&&!open&&!picked&&!haunted&&!progress&&!jobs.active(p.id)){
   if(!passive)circle(x,y,2.3,'#9ccebf8c');
   return;
  }
  if(Math.hypot(x-origin[0],y-origin[1])>19){
   line([origin,[x,y]],color+'ad',1.35,[3,3]);circle(...origin,2.2,color);
  }
  upright(x,y);
  const signed=jobs.active(p.id)||p===A.firstDive,here=r.state.stop===p.id;
  const symbolScale=!view.overview&&(open||picked)&&view.scale<.65?Math.min(1.65,.65/view.scale):Math.min(1,pinScale());
  const size=(open||picked?15:haunted?10:progress?(here?12:8.5):passive?7:5)*symbolScale;
  if(!open&&!picked&&!signed&&!here)g.globalAlpha=passive?.78:.65;
  g.scale(size/12,size/12);
  if(haunted){
   circle(0,0,16,'#441f35',color,1.5);
   circle(0,0,20,null,'#ec8e5099',1);
  }else if(progress){
   circle(0,0,14,ink,progress.full?mint:'#577b74',1.2);
   if(!progress.full){
    g.beginPath();g.arc(0,0,14,-Math.PI/2,Math.PI*(2*progress.found/progress.total-.5));
    g.lineWidth=2.7;g.strokeStyle=mint;g.stroke();
   }
  }else if(!passive){
   line([[-15,0],[0,-15],[15,0],[0,15],[-15,0]],color,1.6,[],'#0c333d');
  }
  g.strokeStyle=color;g.fillStyle=color;g.lineWidth=1.7;
  const draw=d=>g.stroke(new Path2D(d));
  if(haunted)skull(color);
  else if(progress?.full){
   circle(0,0,12,mint);
   if(!glyphs.has(chest))glyphs.set(chest,new Path2D(chest));
   g.fillStyle=ink;g.fill(glyphs.get(chest));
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
   upright(x,y);
   const ready=jobs.ready(p.id),a=size*.83,b=-size*.85;
   circle(a,b,7,ready?'#216c59':'#9f4122',ready?mint:gold,1.4);
   if(ready)line([[a-3,b],[a-1,b+3],[a+4,b-3]],mint,2);
   else{line([[a,b-4],[a,b+.5]],gold,2);circle(a,b+3,1.2,gold);}
   g.restore();
  }
  if(!view.overview&&(highlight===p.id||!highlight&&p.id==='fishing'&&open&&optionsCount<=2)){
   // Put the selected name on the open side. Avoid drawing the text
   // over the fairway or over another selectable survey marker.
   const route=A.sourceOf(p.id),k=symbolScale,font=Math.max(15*k,Math.min(29,12/view.scale));
   const w=(p.name.length*font+6)/2,h=font*.65/view.stretch,offset=22*k/view.stretch+h;
   const dx=w+21*k,dy=!route.track||y<at(route.track.at(route.track.nearest(p).t))[1]?-offset:offset;
   const gaps=[[0,dy],[0,-dy],[-dx,0],[dx,0]];
   for(const [u,v] of gaps){
    if(taken.some(t=>(t.x!==x||t.y!==y)&&Math.abs(x+u-t.x)<w+t.w&&Math.abs(y+v-t.y)<h+t.h))continue;
    if(courses.get(route)?.some(([m,n])=>Math.abs(x+u-m)<w&&Math.abs(y+v-n)<h+5))continue;
    upright(x+u,y+v);label(p.name,0,0,color,font);g.restore();break;
   }
  }
 }
 function ship(pins){
  const s=motion.state,[x,y]=at(s);
  const moored=!finds.has(r.siteHere()?.id)&&(A.nodes.some(p=>world.dist(s,p)<1450)||islets.some(p=>world.dist(s,p)<850)||pins.some(p=>world.dist(s,p)<750));
  const k=pinScale(),ox=moored?-20*k:0,oy=moored?-18*k:0;
  upright(x+ox,y+oy/view.stretch,false);g.scale(k,k);circle(0,0,12,'#08272e',mint,1.7);
  g.rotate(angle((s.heading||0)*Math.PI/180,x));
  line([[9,0],[-7,6],[-4,0],[-7,-6]],mint,1,[],mint);g.restore();
 }
 let signature='',focus=null,lastDraw=-1,warning='',until=0,optionsCount=0;
 function edgeOf(p){
  if(!p)return;
  if(p.id==='sea-point'||p.id===r.current().id&&r.active()?.sea)return r.active();
  return A.sourceOf(p.id)||r.available().find(e=>e.from.id===p.id||e.to.id===p.id);
 }
 const destination=()=>journal.state.target||r.required()||jobs.next()||(r.active()?.sea?null:r.goal());
 const other=e=>e.from===r.current()?e.to:e.from;
 function frame(){
  targets(r.choices());
  const open=r.available(),p=destination(),ship=at(motion.state);
  const route=edgeOf(p)||r.active(),choice=route?[route]:open;
  const sea=basins.find(q=>choice.includes(q.e))?.bounds;
  const goal=p||r.next().find(n=>n.stage>r.state.stage)||r.next()[0]||r.current();
  const pos=t=>markers.get(t.id)||at(t);
  if(sea)return {ship,goal:pos(goal),sea};
  const points=[at(r.current()),pos(goal),...choice.map(e=>at(other(e)))];
  for(const e of choice)points.push(...courses.get(e).filter((_,i)=>i%5===0));
  for(const t of r.choices())if(t.kind&&choice.includes(edgeOf(t)))points.push(pos(t));
  // The two-line title below the destination also needs to fit when
  // looking down the last approach on a short landscape screen.
  const caption=[];
  const end=choice.find(e=>e.to.stage===A.stages.length-1)?.to;
  if(end){
   const [x,y]=at(end);
   caption.push([x+60,y+60]);
  }
  return {ship,goal:pos(goal),points,caption,adjacent:open.map(e=>at(other(e)))};
 }
 const view=DeckAtlasView({map,wrap,buttons,width,height,frame,inspect,water:pos=>{
  const point=waterPosition(pos),p=r.waterTarget(point);
  if(p)return choose(p);
  const basin=A.crossings.find(e=>world.seaRadius(e.sea,point)<=1);
  if(basin)warn(r.available().includes(basin)?'请在远离岸礁和海流边界的水面选点':'先抵达'+basin.from.name+'或'+basin.to.name+'，再进入'+basin.sea.name);
 },redraw:()=>{
  if(view.overview)focus=null;
  draw(true);
 }});
 function warn(message){warning=message;until=performance.now()+2300;draw(true)}
 function choose(p){
  const why=r.restriction(p);
  if(!why&&journal.select(p)){map.close();return;}
  warn(why||ports.state.message||'当前无法出发');
 }
 function targets(options){
  const layout=view.overview?'all/'+view.turned+'/'+view.scale+'/'+view.stretch+'/':'leg/'+view.floor+'/';
  const stamp=layout+options.map(p=>p.id+(jobs.ready(p.id)?'+':jobs.active(p.id)?'*':'')).join('/')+'-'+ports.state.phase+'-'+r.state.stop+
   Array.from(finds,([id,q])=>id+'='+q.found).join('/');
  if(stamp===signature)return;
  signature=stamp;buttons.replaceChildren();focus=null;optionsCount=options.length;layOut(options);
  for(const p of options){
   const [x,y]=markers.get(p.id)||at(p),b=document.createElement('button');
   b.dataset.route=p.id;
   const kind=p.islet?'海岛停靠':p===A.firstDive?'下潜打捞':p.kind&&DeckExpeditions.labels[p.kind];
   const assigned=p===A.firstDive||jobs.active(p.id);
   if(assigned)b.dataset.commission='true';
   const progress=finds.get(p.id);
   if(progress)b.dataset.exploration=progress.full?'complete':'partial';
   const supplies=DeckRefitSupplies.hint(p);
   b.setAttribute('aria-label',(kind?kind+' · ':'')+p.name+(p.islet&&r.state.visits[p.id]?' · 已到访':'')+(progress?' · '+progress.label:'')+
    (p.shipyard?' · 船厂':'')+(supplies?' · 落锚获得'+supplies:'')+
    (jobs.ready(p.id)?' · 委托可交付':assigned?' · 已接委托':''));
   b.style.left=x/width*100+'%';b.style.top=y/height*100+'%';
   b.className=p.islet?'site islet':p.kind?'site':'isle';b.onclick=()=>choose(p);
   const hover=()=>{if(!view.overview&&!view.moving&&focus!==p){focus=p;draw(true)}},leave=()=>{if(focus===p){focus=null;draw(true)}};
   // Reopening a zoomed chart can place a different pin under a stationary
   // cursor. Only deliberate movement should replace the chosen heading.
   b.onpointermove=e=>{if(e.pointerType==='mouse'&&!e.buttons)hover()};
   b.onpointerleave=leave;b.onfocus=hover;b.onblur=leave;
   buttons.append(b);
  }
 }
 function info(){
  const s=motion.state,target=journal.state.target;
  const selected=focus||destination();
  const p=selected||r.next().find(n=>n.stage>r.state.stage)||r.next()[0]||r.current();
  const e=selected?edgeOf(p)||r.active():null,d=r.remaining(p);
  const f=A.forecast(s,p,s.time,r.itinerary(p)?.route);
  const here=r.siteHere(),place=here&&(here.islet||r.charted(here))?here:null,stage=r.state.stage;
  const open=r.available(),lead=e||(open.length===1?open[0]:null),sea=open.find(e=>e.sea)?.sea;
  const local=ports.state.docked?'整备后出航':ports.canDock()?'申请停靠':place?.kind==='fish'&&r.pending()?'下锚钓鱼':
   stage===A.stages.length-1?'群岛航程完成':sea?'未指定航向':open.some(t=>t.finalStretch)?'前方危险航段':'选择下一航点';
  const label=selected?(p.islet?(r.state.visits[p.id]?'已到访 · ':'海岛停靠 · '):p===A.firstDive?'下潜打捞 · ':jobs.pending(p.id)?'委托 · ':'')+p.name+' · '+DeckMotion.formatMiles(d):
   (place||r.active()?.sea||r.current()).name+' · '+local;
  const progress=finds.get(p.id),localFinds=!focus&&!target&&finds.get(place?.id);
  const risk=p.id==='sea-point'&&encounter(p);
  const danger=p.kind==='shoal'?' · 骷髅船 × 3':risk?seen(risk)?' · 本程已遭遇骷髅船':' · 可能遭遇骷髅船':
   e?(e.finalStretch?' · 危险航段 ':' · 危险 ')+e.danger+'/8':'';
  const summary=localFinds?place.name+' · '+localFinds.label+(selected?' → '+p.name:''):
   label+(progress?' · '+progress.label:'')+danger;
  const supplies=localFinds&&!selected?'':DeckRefitSupplies.hint(p);
  const delivery=supplies?' · '+(selected?'':p.stage>stage?'东行':'返航')+'落锚获得'+supplies:'';
  $('chart-target').textContent=performance.now()<until?warning:summary+(selected&&p.shipyard?' · 船厂':'')+delivery;
  $('chart-weather').textContent=f.weather+' · '+f.wind+' 节';
  $('chart-leg').textContent=view.overview?A.nodes.length+islets.length+' 座岛 · '+A.links.length+' 条航道 · '+basins.length+' 片海域':
   sea&&(!lead||lead.sea)?sea.name+' · 到访 '+sea.islands.filter(p=>r.state.visits[p.id]).length+'/'+sea.islands.length:
    r.current().name+(lead?' → '+other(lead).name:' · '+open.length+' 条航道');
  if(!view.overview){
   const hint=$('chart-hint');
   if(sea?.hazards?.length){
    const wide=wrap.clientWidth>=760;
    const text=wide?'点海面定向 · 点岛停靠':wrap.clientWidth<350?'点海面':'点海面定向';
    const caution=sea.hazards.every(seen)?'本程已遭遇':wide?'红圈内可能遭遇骷髅船':'骷髅船出没';
    if(hint.textContent!==text+' · '+caution){
     const watch=document.createElement('span');watch.textContent=caution;
     hint.replaceChildren(text+' · ',watch);
    }
   }else hint.textContent=sea?'点海面定向 · 点岛停靠':matchMedia('(pointer:fine)').matches?'拖动查看 · 滚轮缩放':'拖动查看 · 双指缩放';
   $('chart-locate').title=sea?'回到当前海域':'回到当前航段';
  }
  return lead;
 }
 function draw(force=false){
  const now=performance.now();
  if(!force&&now-lastDraw<135)return;
  if(!map.open||!viewport())return;
  lastDraw=now;
  const options=r.choices(),open=r.available(),path=r.state.path;
  readFinds();targets(options);const lead=info();terrain();
  for(const e of A.links){
   const visited=path.includes(e.from.id)&&path.includes(e.to.id);
   const live=open.includes(e),active=lead===e;
   const color=active?gold:visited?mint:e.finalStretch?'#f59c79':live?'#e4c37b':e.danger>6?'#b59b89a8':'#aac7b7a6';
   track(e,color,active?4.6:visited?4:live?3.4:2.1,visited,live,active);
  }
  const pins=A.connections.flatMap(e=>r.stops(e).filter(r.charted).map(p=>e.zone&&p.kind==='strait'?e.zone:p));
  const legends=basins.map(sea=>seaLabel(sea,open.includes(sea.e),pins)).filter(Boolean);
  for(const q of hazards)legends.push(dangerMark(q));
  const highlight=(focus||destination())?.id;
  const taken=innerIslands(options,pins,legends,highlight);
  for(const p of pins)if(!markers.has(p.id))symbol(p,false,highlight,taken);
  for(const p of pins)if(markers.has(p.id))symbol(p,options.includes(p),highlight,taken);
  for(const p of A.nodes)island(p,options.includes(p));
  if(journal.state.target?.id==='sea-point')bearingTarget(journal.state.target);
  ship(pins);
 }
 function open(){
  until=0;focus=null;signature='';
  readFinds();view.open();draw(true);
 }
 // Panning and keyboard focus can move the sheet without changing zoom.
 // Browser scroll events are coalesced before paint. Skip scrolls that
 // were already painted synchronously by a zoom, rotation or recenter.
 wrap.addEventListener('scroll',()=>{
  if(map.open&&!view.overview&&(wrap.scrollLeft!==originX||wrap.scrollTop!==originY))draw(true);
 },{passive:true});
 map.addEventListener('close',()=>{focus=null;});
 return {draw,open};
};
