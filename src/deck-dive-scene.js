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
  const p=s.captain,scale=max(w/(D.width-8),h/(D.height-8),min(w>h?h/687:h/800,w/515));
  const cw=w/scale,ch=h/scale;
  Object.assign(camera,{scale,w:cw,h:ch,x:clamp(p.x-cw*.46,0,D.width-cw),y:clamp(p.y-ch*.46,0,D.height-ch)});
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
 function overlay(s){
  const t=s.clock,k=max(2,round(camera.scale*2.2)),c=s.captain,b=s.crew;
  const inView=p=>px(p)>=23&&px(p)<=w-23&&py(p)>Math.max(64,54*camera.scale+12)&&py(p)<h-30;
  if(c.way)for(let i=0;i<4;i++)box(px(c.way)+8*cos(i*1.57),py(c.way)+8*sin(i*1.57),3,3,linen);
  for(const q of s.nodes){
   if(q.taken||px(q)<-45||px(q)>w+45||py(q)>h+75)continue;
   const x=px(q),y=py(q)-(31+2*sin(3.5*t+q.id))*camera.scale;
   const targeted=c.job===q.id||b.job===q.id;
   if(c.working&&c.job===q.id||b.working&&b.job===q.id)continue;
   if(q.marked&&inView(q))label('委托',x,y-(q.work>0?38:18),'#ffda84',12);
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
  for(const p of [b,c]){
   if(p===b&&hypot(px(c)-px(b),py(c)-py(b))<68&&!p.working)continue;
   if(px(p)<-5||px(p)>w+5)continue;
   const title=p.working?'采集中':p===c?'船长':p.name;
   const y=py(p)-max(40,54*camera.scale);
   const X=clamp(px(p),34,w-34);
   label(title,X,y,p===c?gold:linen,w<600?11:13);
   if(p.working){
    const item=s.nodes.find(q=>q.id===p.job);
    if(item){box(X-31,y+11,62,6,tar);box(X-30,y+12,60*item.work,4,gold);}
   }
  }
  // Keep a nearby find in the water. When a diver is outside the camera
  // or a message would sit behind a gauge, stack it under the pack.
  if(s.effects.length){
   const size=w<600?13:16,step=size+15;
   const short=w<=700||h<=530,top=short?143:166,bottom=h-(short?106:130);
   let row=0;
   for(const e of s.effects){
    const x=px(e),y=py(e)-max(60,75*camera.scale),color=e.who===c.id?gold:linen;
    if(y>top&&y<bottom&&x>90&&x<w-90){
     label(e.text,x,y,color,size,false);
    }else{
     const text=(e.who===c.id?'船长':b.name)+'  '+e.text;
     g.font='bold '+size+'px "Microsoft YaHei",sans-serif';
     const right=clamp(w*.024,14,36)+8;
     label(text,w-right-g.measureText(text).width/2,top+step*row++,color,size);
    }
   }
  }
  const target=s.nodes.find(q=>q.id===c.job&&!q.taken)||s.nodes.find(q=>q.marked&&!q.taken);
  let edge=null;
  for(const a of [target,b]){
   if(!a||inView(a))continue;
   const buddy=a===b,x=clamp(px(a),37,w-37),low=h<500?85:106;
   let y=clamp(py(a),low,h-110);
   if(edge&&abs(edge.x-x)<65&&abs(edge.y-y)<34)y=edge.y+(edge.y+34<h-110?34:-34);
   edge={x,y};
   const angle=Math.atan2(py(a)-py(c),px(a)-px(c));
   label(buddy?b.name:a.marked?'委托':'采集',x,y,buddy?linen:gold,11);
   g.save();g.translate(x+23*cos(angle),y+17*sin(angle));g.rotate(angle);
   for(let i=0;i<5;i++)box(i*2,2*i-9,2,18-i*4,gold);g.restore();
  }
  if(s.urgent>0||s.critical){
   g.globalAlpha=max(s.urgent,.16+sin(t*6)*.075);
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
  let water=0;
  if(trans&&ship){
   water=mix(mix(h+22,ship.y,smooth((u-.15)/.225)),0,smooth((u-.54)/.32));
   if(s.phase==='return')water=mix(water,h+22,smooth(1-(s.ascent-s.clockPhase)/.39));
  }
  world??=DeckDiveWorld(renderer);world.paint(s,camera,w,h,ship,water);
  dots(s,water);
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
 const worldAt=(x,y)=>({x:x/camera.scale+camera.x,y:y/camera.scale+camera.y});
 return {draw,camera,worldAt,get world(){return world;}};
};
