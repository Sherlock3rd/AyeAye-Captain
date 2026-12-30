/* Only the interaction labels are overlaid. Everything below the surface
 * uses the ship renderer and its own orthographic side camera. */
window.DeckDiveScene=function(canvas,renderer){
 'use strict';
 const D=DeckDive,{sin,cos,round,max,min,abs,hypot}=Math;
 const clamp=(n,a,b)=>max(a,min(b,n)),mix=(a,b,t)=>a+(b-a)*t;
 const smooth=n=>{n=clamp(n,0,1);return n*n*(3-2*n);};
 const g=canvas.getContext('2d'),camera={x:0,y:0,scale:1,w:0,h:0};
 let w=0,h=0,ratio=1,world;
 const gold='#ffda84',linen='#fff1cc',tar='#191b21';
 const px=q=>(q.x-camera.x)*camera.scale,py=q=>(q.y-camera.y)*camera.scale;
 function box(x,y,W,H,c){g.fillStyle=c;g.fillRect(round(x),round(y),round(W),round(H));}
 function label(t,x,y,c,size=13,plate=true){
  g.font='bold '+size+'px "Microsoft YaHei",sans-serif';g.textBaseline='middle';g.textAlign='center';
  if(plate){
   const length=round(g.measureText(t).width)+14;
   box(x-length/2,y-size*.5-4,length,size+8,'#201c1edc');
   box(x-length/2+2,y+size*.5+3,length-4,1,'#c7934c');
  }else{
   g.lineWidth=3;g.strokeStyle='#17232a';g.strokeText(t,round(x),round(y));
  }
  g.fillStyle=c;g.fillText(t,round(x),round(y));
 }
 function project(s){
  Object.assign(camera,D.seaView(s,w,h));
 }
 function dots(s,water){
  const t=s.clock,k=max(1,round(camera.scale*1.75));
  for(let i=0;i<145;i++){
   const x=((i*1739+sin(t*.63+i)*19-camera.x*.56)*camera.scale%w+w)%w;
   const y=(((i*7817-camera.y*.72-11*t)*camera.scale%h)+h)%h+water;
   if(y>water+2&&y<h)box(x,y,i%4===0?2*k:k,k,i%3?'#cbeaaa3a':'#eeefcc63');
  }
  if(water>0)return;
  for(const [j,p]of [s.captain,s.crew].entries()){
   if(p.adrift)continue;
   const amount=p.dash>0?23:7;
   for(let i=0;i<amount;i++){
    const u=(i/amount+t*.81+j*.3)%1;
    const x=px(p)+(p.dir*11+sin(i*47+u*8)*11-p.vx*u*.24)*camera.scale;
    const y=py(p)-(16+u*82)*camera.scale;
    const n=k*(i%3+1);
    g.globalAlpha=.8*(1-u);
    box(x,y,n,n,'#8ad6cd69');box(x,y,n*.73,k,'#e5f8ed');box(x,y,k,n*.76,'#c9ebe5');
   }
   g.globalAlpha=1;
  }
 }
 // Draw the last escaping breath at the actual rig, including when the
 // camera has started to hand the patient to the deck rescue sling.
 const still=window.matchMedia?.('(prefers-reduced-motion: reduce)');
 function distress(s,water){
  const slot=s.captain.adrift?0:1,p=slot?s.crew:s.captain,age=s.distressAge;
  const rig=world.crew[slot].root,z=camera.scale,x=(rig.position.x-camera.x)*z;
  const y=water+(-rig.position.y-camera.y)*z,fade=1-D.surfacing(s,0);
  if(fade<=0||x<0||x>w||y>h)return;
  g.save();
  const radius=max(w,h)*.65;
  const edge=g.createRadialGradient(w*.5,h*.46,radius*.24,w*.5,h*.46,radius);
  edge.addColorStop(0,'rgba(117,12,21,0)');edge.addColorStop(1,'rgba(175,29,23,.65)');
  g.globalAlpha=fade*(still?.matches ? .63 : age<.42 ? 1-.5*age/.42 : .44+.15*cos((age-.42)*4));
  g.fillStyle=edge;g.fillRect(0,0,w,h);
  const size=clamp(z,.7,1.65),n=max(1,round(size*1.6));
  for(let i=0;i<25;i++){
   const t=age*(.69+.13*(i%4))+i*.016;
   if(t>=1)continue;
   const bx=x+size*(-26+sin(i*43+t*6)*(8+30*t)),by=y-size*(6+168*t);
   if(by<water+3)continue;
   const r=(i%4+2)*n;
   g.globalAlpha=fade*(1-t*t);
   box(bx,by,r,r,'#71ccc577');box(bx,by,r,n,'#f3ffff');box(bx,by,n,r,'#c1f4ed');
  }
  g.globalAlpha=fade;
  if(y>water+60*size&&y<h-18){
   const text=p.name+' · 氧气耗尽',half=7*text.length+12;
   const tx=clamp(x,half,w-half),ty=max(water+19,y-59*size);
   label(text,tx,ty,'#ffbe93',13);
   box(tx-4,ty+12,9,2,'#ffd59c');box(tx-2,ty+14,5,2,'#ffd59c');box(tx,ty+16,1,2,'#ffd59c');
  }
  g.restore();
 }
 function ecology(s){
  const t=s.clock,z=camera.scale;
  for(const jet of D.streams){
   const x=px(jet),y=py(jet),dir=Math.sign(jet.vy);
   if(x<-120||x>w+120||y<-240||y>h+240)continue;
   for(let i=0;i<34;i++){
    const progress=((i*43+t*110)%jet.span)/jet.span;
    const u=x+(64*sin(i*17.56)+7*sin(t*2+i))*z,v=y+dir*z*(progress-.5)*jet.span;
    g.globalAlpha=.65*sin(progress*Math.PI);
    box(u,v,2*z,(7+i%11)*z,'#80d1da');
    if(i%5===0)for(let j=1;j<4;j++)box(u+z*(1-2*j),v-dir*j*2*z+z*6,4*j*z,2*z,'#c8f5ea');
   }
   g.globalAlpha=1;
   if(x>60&&x<w-60&&y>110&&y<h-110)label(dir>0?'↓ 下沉流':'↑ 上升流',x,y,'#a6dedb',11);
  }
  for(const v of s.springs){
   const x=px(v),y=py(v);
   if(v.spent||x<-60||x>w+60||y<-90||y>h+135)continue;
   for(let j=0;j<14;j++){
    const u=(j/14+t*.62)%1,k=z*(4+2*(j%3));
    const a=x+z*(22*sin(32*j)+10*sin(u*11+j)),b=y+z*(22-135*u);
    g.globalAlpha=1-u;box(a-k,b-k,k*2,k*2,'#7af3ce80');
    box(a-k,b-k,k*2,2,'#b1ffee');box(a-k,b-k,2,k*2,'#f4fff6');
    box(a-k,b+k,k*2,2,'#75eccf');box(a+k,b-k,2,k*2,'#ffc');
   }
   g.globalAlpha=1;
   if(x>40&&x<w-40&&y>114&&y<h-96)label('补氧 +14',x,y-33*z,'#90ffdc',12);
  }
 }
 function chart(s){
  // A side section of the whole dive. The outline is the actual viewport.
  const small=w<700||h<530,W=small?60:104,H=W*1.18;
  const x=w-W-(small?13:32),y=small?63:104;
  const beside=s.puzzle&&w>=480&&(h<=530||w>680);
  if(y+H>=h-105||beside&&y+H+5>h/2-(h<=530?85:141))return;
  const point=q=>[x+W*q.x/D.width,y+H*q.y/s.limit];
  box(x-3,y-3,W+6,H+6,'#091d27a6');
  for(let i=0;i<D.bands.length;i++){
   const a=D.bands[i].start*D.fathom,b=D.bands[i+1]?.start*D.fathom||s.limit;
   box(x,y+H*a/s.limit,W,H*(b-a)/s.limit,['#146870bb','#164356cc','#1b244acc','#2c2854cc','#111c35dd'][i]);
   box(x,y+H*a/s.limit,W,1,'#8abebd8a');
  }
  for(let k=0;k<W;k+=2){
   const floor=D.seabed(k*D.width/W,s.site)/s.limit;
   box(x+k,y+H*floor,2,H*(1-floor),'#836e53bb');
  }
  for(const q of D.targets(s)){
   if(q.taken||!q.seen)continue;
   const [a,b]=point(q),locked=!D.usable(s.captain,q)&&!D.usable(s.crew,q);
   const r=q.marked?2.6:small?1:1.6;
   box(a-r,b-r,r*2,r*2,q.marked?'#fff0a4':locked?'#907f93':'#efba6d');
  }
  for(const q of s.springs){
   if(q.spent||hypot(q.x-s.captain.x,q.y-s.captain.y)>810)continue;
   const [a,b]=point(q);
   box(a-3,b-1,6,2,'#76ffd9');box(a-1,b-3,2,6,'#76ffd9');
  }
  const [left,top]=point(camera);
  g.lineWidth=1;g.strokeStyle='#c0e6d699';
  g.strokeRect(left,top,W*camera.w/D.width,H*camera.h/s.limit);
  for(const p of [s.crew,s.captain]){
   const [a,b]=point(p);
   box(a-3,b-3,7,7,'#182231');box(a-2,b-2,5,5,p===s.captain?'#fff5d1':'#65ddd9');
  }
 }
 function overlay(s){
  const t=s.clock,k=max(2,round(camera.scale*2.2)),c=s.captain,b=s.crew;
  const inView=p=>px(p)>=23&&px(p)<=w-23&&py(p)>Math.max(64,54*camera.scale+12)&&py(p)<h-30;
  const points=D.targets(s);
  ecology(s);
  if(s.site.kind==='wreck')for(const [room,center] of Object.entries(D.centers)){
   const x=px(center),y=py(center)-313*camera.scale;
   if(y<90||y>h-90||x<-200||x>w+200)continue;
   const marked=points.some(q=>q.room===room&&(q.marked||s.site.prize)&&!q.taken);
   label((marked?'◆ ':'')+D.rooms[room][0],clamp(x,63,w-63),y,marked?gold:'#c2f6ea',w>600?16:13);
  }
  for(const q of points){
   if(q.taken||px(q)<-45||px(q)>w+45||py(q)>h+75||py(q)<-90||s.puzzle?.gate===q)continue;
   const x=px(q),y=py(q)-((q.fixture?78:q.gate?54:31)+2*sin(3.5*t+q.id))*camera.scale;
   const dispatched=s.buddy?.target===q.id;
   const targeted=c.job===q.id||b.job===q.id;
   if(dispatched&&inView(q)){
    g.save();g.strokeStyle='#60f9e1';g.lineWidth=2;
    g.beginPath();g.arc(px(q),py(q),Math.max(21,Math.min(46,37*camera.scale)),0,Math.PI*2);g.stroke();g.restore();
   }
   if(c.working&&c.job===q.id||b.working&&b.job===q.id)continue;
   if((q.fixture||q.gate)&&inView(q)){
    const mx=clamp(x,57,w-57),my=y-(q.work>0?38:22);
    label((s.site.prize?'◆ ':q.marked?'委托 · ':'')+(q.fixture||q.name),mx,my,(q.marked||s.site.prize)?gold:linen,13);
   }else if(q.tool&&inView(q)){
    const owned=D.usable(c,q)||D.usable(b,q),tool=DeckDiveGear.get(q.tool);
    const name={knife:'巨蚌',pick:'硬矿',net:'活虾群'}[tool.id];
    const mx=clamp(x,53,w-53),my=y-(q.work>0?38:21);
    label(owned?(q.marked?'委托 · ':'')+name:'需'+tool.name,mx,my,owned?gold:'#efaea2',12);
   }else if(q.marked&&inView(q))label('委托',x,y-(q.work>0?38:18),gold,12);
   // A small gilt notch, like the chart's active course, marks salvage.
   for(let i=-3;i<=3;i++){
    const u=x+i*k,v=y-abs(i)*k;
    box(u-1,v-1,k+2,k*2+2,tar);box(u,v,k,k*2,targeted?'#fff4be':'#f1ae43');
   }
   if(sin(t*4.2+q.id*8)>.48){
    const u=x+15*camera.scale,v=y+13*camera.scale;
    box(u-2*k,v,5*k,k,'#ffed9f');box(u,v-2*k,k,5*k,'#fff4bb');
   }
   if(q.work>0){
    const length=min(68,max(42,55*camera.scale));
    box(x-length/2-2,y-21,length+4,9,tar);box(x-length/2,y-19,length*q.work,5,gold);
   }
  }
  for(const m of s.sharks){
   if(m.mode!=='warn')continue;
   const dx=m.vx*camera.scale,dy=m.vy*camera.scale;
   for(let i=0;i<32;i++){
    const a=i/32*.9;
    box(px(m)+dx*a,py(m)+dy*a,6,4,i%2?'#ffceb0':'#e23727');
   }
   label('!',px(m),py(m)-59*camera.scale,'#ffb187',20);
  }
  const nameplates=[];
  for(const p of [b,c]){
   if(p===b&&hypot(px(c)-px(b),py(c)-py(b))<68&&!p.working)continue;
   if(px(p)<-5||px(p)>w+5)continue;
   const item=p.working&&points.find(q=>q.id===p.job);
   const title=item?(item.gate?'查看石刻':item.fixture?'搜寻'+item.fixture:'搜寻中'):p===c?'船长':s.buddy?.guarding?p.name+' · 护卫':p.name;
   const y=py(p)-max(40,54*camera.scale);
   const X=clamp(px(p),item?55:34,w-(item?55:34));
   label(title,X,y,p===c?gold:linen,w<600?11:13);
   nameplates.push({x:X,y});
   if(p.working){
    if(item){box(X-31,y+11,62,6,tar);box(X-30,y+12,60*item.work,4,gold);}
   }
  }
  // Keep a nearby find in the water. When a diver is outside the camera
  // or a message would sit behind a gauge, stack it under the pack.
  if(s.effects.length){
   const size=w<600?13:16,step=size+15;
   const short=w<=700||h<530,top=short?153:166,bottom=h-(short?106:130);
   const inset=short?75:121;
   let row=0;
   for(const e of s.effects){
    const x=px(e),color=e.kind==='damage'?'#ff9078':e.kind==='strike'?'#b0fff0':e.who===c.id?gold:linen;
    let y=py(e)-max(60,75*camera.scale);
    // Move rewards clear of nameplates and simultaneous finds.
    for(const q of nameplates.filter(q=>abs(q.x-x)<102).sort((a,b)=>b.y-a.y)){
     if(abs(q.y-y)<step)y=q.y-step;
    }
    if(y>top&&y<bottom&&x>90&&x<w-90-(y<244?inset:0)){
     label(e.text,x,y,color,size,false);nameplates.push({x,y});
    }else{
     const text=e.kind?e.text:(e.who===c.id?'船长':b.name)+'  '+e.text;
     g.font='bold '+size+'px "Microsoft YaHei",sans-serif';
     const right=clamp(w*.024,14,36)+8+inset;
     const u=w-right-g.measureText(text).width/2,v=top+step*row++;
     label(text,u,v,color,size);nameplates.push({x:u,y:v});
    }
   }
  }
  // Only the companion has an off-screen bearing. The map records
  // discoveries without providing navigation to any interactable.
  if(!inView(b)&&hypot(b.x-c.x,b.y-c.y)>180&&!s.puzzle){
   const x=clamp(px(b),45,w-45),y=clamp(py(b),min(h*.5,144),h-110);
   const angle=Math.atan2(py(b)-py(c),px(b)-px(c));
   label(b.name,x,y,linen,11);
   g.save();g.translate(x+23*cos(angle),y+17*sin(angle));g.rotate(angle);
   for(let i=0;i<5;i++)box(i*2,2*i-9,2,18-i*4,linen);g.restore();
  }
  chart(s);
  if(s.urgent>0){
   g.globalAlpha=s.urgent;
   for(let i=0;i<5;i++){g.lineWidth=8;g.strokeStyle='#c23e26';g.strokeRect(i*5,i*5,w-i*10,h-i*10);g.globalAlpha*=.55;}
   g.globalAlpha=1;
  }
 }
 function draw(s,ship){
  const ww=window.innerWidth,hh=window.innerHeight;
  if(ww!==w||hh!==h||!w){
   w=ww;h=hh;ratio=min(window.devicePixelRatio||1,1.65);
   canvas.width=round(w*ratio);canvas.height=round(h*ratio);
  }
  g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,w,h);
  if(s.phase==='enter'&&!ship)return;
  project(s);
  const u=D.immersion(s),trans=s.phase==='enter'||s.phase==='return';
  // The mask may fade, but must never drag the keel away from the hull.
  const water=trans&&ship?max(0,ship.y):0;
  camera.ship=ship||null;
  world??=DeckDiveWorld(renderer);world.paint(s,camera,w,h,ship,water);
  dots(s,water);
  if(s.emergency&&s.phase==='return')distress(s,water);
  if(!trans)overlay(s);
  else if(ship)for(const [i,cx] of ship.at.entries()){
   const age=s.phase==='return'?(s.clockPhase-s.ascent+(i ? .57 : .45))/.51:(u-D.entryTime(i))/.15;
   if(age<=0||age>1)continue;
   for(let j=0;j<23;j++){
    const vx=sin(j*96.4)*52,vy=25+30*abs(sin(j*19.5));
    box(cx+vx*age,(s.phase==='return'?ship.y:water)-vy*age*(1-age)*3,2+j%4,2+j%3,'#def4ee');
   }
  }
 }
 return {draw,camera,get world(){return world;}};
};
