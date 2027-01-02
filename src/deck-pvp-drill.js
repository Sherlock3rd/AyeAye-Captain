/* Short looping demonstrations. The transparent atlas is rendered from the
   arena's blue, red and dismasted red rigs. Coordinates are in chart units. */
window.DeckPvpDrill=(()=>{
'use strict';
const {cos,sin,PI,max,min,round}=Math,tau=2*PI;
const clamp=x=>max(0,min(1,x));
function ease(x){x=clamp(x);return x*x*(3-2*x)}
function create(canvas,art){
 const c=canvas.getContext('2d',{alpha:false});
 const sea=document.createElement('canvas');
 let scale=1;
 function line(x,y,X,Y,color,width=2){
   c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=color;c.lineWidth=width;c.stroke();
 }
 function dot(x,y,r,color){
   c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
 }
 function halo(x,y,r,color){
   const g=c.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,color);g.addColorStop(1,'transparent');dot(x,y,r,g);
 }
 function label(x,y,text,ink='#ffe5a0'){
   c.save();c.translate(x,y);c.font='bold 21px system-ui,sans-serif';
   c.textBaseline='middle';c.textAlign='center';
   const w=Math.ceil(c.measureText(text).width/2)+17;
   c.beginPath();c.roundRect(-w,-20,2*w,40,6);
   c.fillStyle='#031d29e8';c.fill();c.strokeStyle=ink;c.lineWidth=1.4;c.stroke();
   c.fillStyle=ink;c.fillText(text,0,0);c.restore();
 }
 function ocean(){
   const px=min(devicePixelRatio||1,2);
   const w=max(1,round(canvas.clientWidth*px)),h=max(1,round(canvas.clientHeight*px));
   if(sea.width!==w||sea.height!==h){
     canvas.width=sea.width=w;canvas.height=sea.height=h;
     scale=min(w/640,h/410);
     const g=sea.getContext('2d'),water=g.createRadialGradient(w*.52,h*.5,0,w*.52,h*.5,max(w,h)*.74);
     water.addColorStop(0,'#208b92');water.addColorStop(.55,'#106275');water.addColorStop(1,'#05293e');
     g.fillStyle=water;g.fillRect(0,0,w,h);
     g.setTransform(scale,0,0,scale,w/2,h/2);
     g.strokeStyle='#a6e6dc1e';g.lineWidth=1.3;
     for(let i=-12;i<=12;i++){
       g.beginPath();g.moveTo(56*i,-640);g.lineTo(56*i,640);
       g.moveTo(-960,56*i);g.lineTo(960,56*i);g.stroke();
     }
     // Compass rose engraved into the chart behind the action.
     g.translate(-225,-119);g.strokeStyle='#ccf8d744';
     for(const r of [26,57,63]){
       g.beginPath();g.arc(0,0,r,0,tau);g.stroke();
     }
     for(let i=0;i<32;i++){
       const a=i*tau/32;
       if(i%4===0){
         g.beginPath();g.moveTo(0,-(i%8?42:79));g.lineTo(10,0);g.lineTo(0,0);
         g.fillStyle='#dafae742';g.fill();g.lineTo(-10,0);g.closePath();g.stroke();
       }
       g.beginPath();g.moveTo(0,-57);g.lineTo(0,-(i%2?60:64));g.stroke();
       g.rotate(tau/32);
     }
   }
   c.setTransform(1,0,0,1,0,0);c.drawImage(sea,0,0);
   c.setTransform(scale,0,0,scale,canvas.width/2-320*scale,canvas.height/2-205*scale);
   c.lineCap='round';
 }
 function ripples(t){
   for(let i=0;i<135;i++){
     const x=i*281%903-127+sin(t*tau+i)*6,y=i*137%510-50+cos(t*tau+i)*2;
     const span=5+i%16;
     c.strokeStyle=i%4?'#baf5e927':'#bde9da51';c.lineWidth=1+i%3*.42;
     c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+span*.4,y-5,x+span,y-1);c.stroke();
   }
 }
 function sector(x,y,t){
   const a=-PI/2-.09,b=DeckDuel.arc*PI/180,r=310;
   const g=c.createRadialGradient(x,y,42,x,y,r);
   g.addColorStop(0,'#e6b64382');g.addColorStop(1,'#fee07324');
   c.beginPath();c.moveTo(x,y);c.arc(x,y,r,a-b,a+b);c.closePath();
   c.fillStyle=g;c.fill();
   c.strokeStyle='#f9d273';c.lineWidth=2;c.stroke();
   c.save();c.setLineDash([8,7]);c.lineDashOffset=-t*90;
   c.beginPath();c.arc(x,y,r-8,a-b,a+b);c.strokeStyle='#fff2bdac';c.stroke();c.restore();
 }
 function ship(type,x,y,width,t,speed=1,tilt=0){
   const dir=type?-1:1;
   c.save();c.translate(x,y);c.scale(width/400,width/400);
   c.rotate(tilt+sin(t*tau+dir)*.014);
   // Ripples stay on the waterline while the rig rises and rolls.
   c.save();c.rotate(-.145);c.scale(dir,1);
   c.beginPath();c.ellipse(-3,-2,172,38,0,0,tau);c.fillStyle='#001e3380';c.fill();
   for(const side of [-1,1]){
     const length=95+86*speed;
     for(let i=0;i<29;i++){
       const f=(i/29+t*3)%1;
       const x=-124-length*f;
       const y=side*(18+f*38+sin(i*29)*11);
       c.globalAlpha=(1-f)*.72;
       line(x,y,x-6-17*f*speed,y+side*6,'#d7fffa',1.6+5*(1-f));
     }
     c.globalAlpha=.9;
     for(let i=0;i<36;i++){
       const f=(i/36+t*2)%1,x=165-f*297;
       const y=side*(6+26*sin(f*2.7)+sin(i*37)*3);
       line(x,y,x-4-i%8,y+side*(4-f*6),'#cbffffab',i%4+1);
     }
   }
   c.restore();
   c.translate(0,sin(t*tau*2+dir)*2);
   if(art.complete&&art.naturalWidth){
     const h=art.naturalHeight/3;
     c.drawImage(art,0,type*h,art.naturalWidth,h,-200,-186,400,240);
   }else{
     c.fillStyle=type?'#e5714c':'#4eacf1';c.beginPath();
     c.ellipse(0,-10,142,39,-.145,0,tau);c.fill();
     c.fillStyle='#edd7a5';c.fillRect(-65,-108,127,61);
   }
   c.restore();
 }
 function burst(x,y,f,heat=false){
   if(f<=0||f>=1)return;
   c.save();c.translate(x,y);
   c.globalAlpha=1-f;
   halo(0,0,76,'#ffb33dee');
   for(let i=0;i<17;i++){
     const a=i*2.4,r=(25+i%6*12)*Math.sqrt(f),dy=f*f*28;
     line(cos(a)*r*.67,sin(a)*r*.67+dy,cos(a)*r,sin(a)*r+dy,
       i%2?'#fff7c3':'#ffae3c',5-i%3);
   }
   for(let i=0;i<7;i++){
     dot(sin(i*19)*f*48,-f*(39+i*7),6+f*12,i%2?'#403d36a6':'#fff1dbb0');
   }
   dot(0,0,22*(1-f),heat?'#ff9326':'#fff2bc');
   c.restore();
 }
 function fire(x,y,t,k){
   if(k<=0)return;
   c.save();c.translate(x,y);c.scale(k,k);
   halo(0,-15,60,'#ff772ae6');
   for(let i=0;i<8;i++){
     const u=(t*4+i/8)%1;
     c.globalAlpha=(1-u)*.76;
     dot(sin(31*i+u)*10+19*u,-22-u*69,7+11*u,'#49362f');
   }
   c.globalAlpha=1;
   for(let i=-1;i<=1;i++){
     const base=i*12,h=(i?32:48)+sin(t*tau*11+2*i)*9,bend=sin(t*tau*7+i)*9+5;
     for(const [scale,tint] of [[1,'#ec4c19'],[.73,'#ff9f1f'],[.41,'#ffed94']]){
       c.save();c.translate(base,0);c.scale(scale,scale);
       c.beginPath();c.moveTo(-11,0);c.bezierCurveTo(-21,-h*.46,5,-h*.53,bend,-h);
       c.bezierCurveTo(bend+11,-h*.46,17,-h*.41,11,0);
       c.quadraticCurveTo(0,7,-11,0);c.fillStyle=tint;c.fill();c.restore();
     }
     const u=(t*6+i/3+1)%1;
     line(base+u*14,-36-32*u,base+u*14+1,-40-32*u,'#ffd157',2);
   }
   c.restore();
 }
 function volley(id,x,y,X,Y,t){
   const chained=id==='chain',hot=id==='fireball';
   const focusX=X-7,focusY=Y-(chained?91:hot?35:0);
   if(t<.49){
     c.save();c.setLineDash([5,9]);c.lineDashOffset=-t*84;
     line(x,y-42,focusX,focusY,'#ffecadbf',2.8);c.restore();
   }
   for(let i=-1;i<=1;i++){
     const u=(t-.32-(i+1)*.037)*5.6;
     const start=x+i*54,end=focusX+i*(chained?7:30),top=y-35-i*8;
     const land=focusY-i*4;
     burst(start,top,u*1.2);
     if(u>0&&u<1){
       const X=start+u*(end-start),Y=top+u*(land-top)-sin(PI*u)*44;
       line(X,Y,X-(end-start)*.07,Y+(top-land)*.08,hot?'#ffbd47':'#ffefc9',5);
       if(chained){
         const dx=cos(t*72)*10,dy=sin(t*72)*10;
         line(X-dx,Y-dy,X+dx,Y+dy,'#ffeda5',3);
         dot(X-dx,Y-dy,6,'#142633');dot(X+dx,Y+dy,6,'#142633');
       }else{
         if(hot)halo(X,Y,21,'#ff6e17');
         dot(X,Y,9,'#fff3b6');dot(X,Y,7,hot?'#ff651c':'#192126');
       }
     }
     if(u>=1)burst(end,land,(u-1)*.89,hot);
   }
 }
 function breach(x,y,t,k){
   if(!k)return;
   c.save();c.translate(x,y);c.scale(k,k);
   dot(0,0,16,'#ffc574');dot(0,0,13,'#201816');
   for(let i=0;i<14;i++){
     const f=(t*5+i/14)%1;
     dot(sin(i*36)*f*31,-sin(PI*f)*9+f*f*33,3+f*2,i%2?'#d5fffe':'#72d8e9');
   }
   c.restore();
 }
 function combat(id,t){
   const f=ease(t*2.9),x=183+82*f+24*t,X=461-101*f-23*t;
   const y=352,Y=146;
   const hit=ease((t-.51)*10);
   if(id==='manual'||id==='auto')sector(x,y,t);
   ship(id==='chain'&&hit>.28?2:1,X,Y,286,t);
   ship(0,x,y,355,t);
   volley(id,x,y,X,Y,t);
   if(id==='chain'&&hit){
     c.save();c.translate(X-13,Y-53);c.rotate(hit*1.52);
     c.globalAlpha=1-ease((t-.66)*7);
     line(0,0,0,-86,'#a96d32',7);line(-28,-60,31,-52,'#e9b566',5);
     c.fillStyle='#bd3d27';c.fillRect(-26,-56,54,39);c.restore();
   }else if(id==='fireball'){
     fire(X-38,Y-28,t,hit);fire(X+9,Y-35,t,ease((t-.6)*7));fire(X+51,Y-40,t,ease((t-.67)*8));
   }else if(id==='solid'){
     breach(X-14,Y,t,hit);breach(X+39,Y-8,t,ease((t-.6)*7));
   }
   const call=id==='manual'?'按下开火':id==='auto'?'自动齐射':DeckOrders.labels[id];
   if(t<.32)label(510,265,id==='auto'?'自动选舷':id==='manual'?'等待口令':DeckOrders.labels[id]);
   else if(t<.55)label(510,265,call);
   else label(510,265,{solid:'船舱进水',fireball:'火势蔓延',chain:'断桅减速',manual:'听令齐射',auto:'自动齐射'}[id]);
   if(t<.32)return id==='auto'?'转舵，让敌舰进入射界':id==='manual'?'已装填，等待开火指令':'装填'+DeckOrders.labels[id];
   if(t<.55)return id==='manual'?'点「开火」，侧舷齐射':'侧舷齐射';
   return {solid:'打穿水线，迫使对手堵漏',fireball:'火焰沿甲板扩散',chain:'断桅后，敌舰更容易被击中',manual:'开火后，等待下次口令',auto:'自动装填，准备下一轮齐射'}[id];
 }
 function repair(t){
   const x=291+t*42,y=292;
   const fixed=ease((t-.29)*3),flood=ease((t-.37)*2.16);
   ship(0,x,y,513,t);
   for(let i=0;i<3;i++){
     const X=x+89*(i-1),Y=y+13-14*i;
     const k=ease((t-.26-i*.105)*8);
     breach(X,Y,t,1-k);
     if(k>0){
       c.save();c.translate(X,Y);c.rotate(-.145);c.scale(k,k);
       c.fillStyle='#573521';c.fillRect(-26,-15,52,30);
       for(const j of [-7,6]){
         line(-21,j,21,j,'#eac78a',11);
         dot(-18,j,2,'#79533b');dot(18,j,2,'#79533b');
       }
       c.restore();
     }
     if(fixed>0){
       const u=(t*3+i/3)%1;
       c.save();c.globalAlpha=(1-u)*fixed;
       const H=Y-32-u*56;
       halo(X,H,38,'#68ffb3');line(X-10,H,X+10,H,'#90ffd1',7);line(X,H-10,X,H+10,'#90ffd1',7);c.restore();
     }
   }
   const level=.79-flood*.65;
   c.fillStyle='#032638';c.beginPath();c.roundRect(136,346,368,20,10);c.fill();
   c.fillStyle=level>.6?'#f08251':'#77ebcb';c.beginPath();c.roundRect(141,351,358*level,10,5);c.fill();
   label(512,85,t<.29?'多处漏水':flood<.88?'加速抢修':'积水消退',t<.29?'#ffb48e':'#9bf1d2');
   return t<.29?'船板破损，进水上涨':flood<.9?'全员提速，堵漏、舀水':'进水回落，留意技能冷却';
 }
 function sprint(t){
   const f=ease((t-.15)*1.31),k=ease((t-.21)*6),x=212+212*f,y=298-44*f;
   for(let i=0;i<34;i++){
     const u=(t*4+i/34)%1;
     const X=x+191-790*u,Y=80+i*41%273+u*114;
     c.save();c.globalAlpha=k*sin(PI*u)*.7;
     line(X,Y,X-25-(i%7)*12,Y+(i%7)*2+4,'#abfafa',1+i%3);c.restore();
   }
   halo(x,y-33,224,'#76e6db91');ship(0,x,y,455,t,1+1.3*k);
   if(k){
     c.save();c.translate(x+12,y);c.rotate(-.145);c.scale(k,k);
     c.beginPath();c.moveTo(0,-37);c.lineTo(33,-23);c.quadraticCurveTo(36,17,0,36);
     c.quadraticCurveTo(-36,17,-33,-23);c.closePath();
     c.fillStyle='#124353';c.fill();c.lineWidth=4;c.strokeStyle='#ffe6a2';c.stroke();
     c.beginPath();c.moveTo(0,-29);c.lineTo(24,-18);c.quadraticCurveTo(26,10,0,26);
     c.fillStyle='#f9cd71';c.fill();c.restore();
   }
   label(155,360,k?'船体防御提升':'对准航向');
   return k?'满帆加速，短时加强船体防御':'选好航向，准备加速';
 }
 function withdraw(t){
   const f=ease((t-.22)*1.68),x=269+208*f,X=325-167*f;
   const dist=round(24+48*f),safe=dist>DeckOrders.musketRange;
   const speed=ease((t-.2)*5);
   ship(1,X,151,275,t);
   c.save();c.setLineDash([7,9]);line(x,314,X,163,safe?'#8effd6':'#ffaa86',3);c.restore();
   ship(0,x,335,302,t,1+speed);
   label(491,71,'健康  8 / 16','#ffbf93');
   label((X+x)/2-66,215,dist+' 米',safe?'#9ff3cc':'#ffb490');
   if(t>.67)label(135,326,'救治伤员','#9ff3cc');
   return safe?'已离开火枪射程，仍要避开炮火':'伤员增多，转舵脱离近战';
 }
 function draw(id,t){
   ocean();ripples(t);
   if(id==='rush')return repair(t);
   if(id==='fullSpeed')return sprint(t);
   if(id==='withdraw')return withdraw(t);
   return combat(id,t);
 }
 return {draw,duration:4900};
}
return {create};
})();
