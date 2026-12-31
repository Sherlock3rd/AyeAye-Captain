/* Hand-painted catches. Socket at the lip or the lifting eye, +X towards
   the tail. All dimensions below are in pixels before the catch is sized. */
window.DeckCatchArt=(()=>{
'use strict';
const T=THREE,{abs,sin,cos,round,floor,ceil,sqrt,PI,max,min,hypot}=Math;
const sides=[-1,1],cache=new Map(),material=new T.MeshLambertMaterial({vertexColors:true});
const ink='#142331',pearl='#fff5cf',sun='#ffce57',amber='#bb702c',coral='#e57748';
function tint(hex,amount){
 const v=parseInt(hex.slice(1),16);
 const mix=n=>round(n*(1-abs(amount))+(amount>0?255:0)*abs(amount));
 return '#'+[v>>16,v>>8&255,v&255].map(n=>mix(n).toString(16).padStart(2,'0')).join('');
}
function sculpt(d){
 const n=Number(d.id.slice(-2)),a=DeckOfficerShapes.volume(),{put,oval,box,path}=a;
 const shades=[-.64,-.43,-.24,0,.22,.44,.69].map(f=>tint(d.color,f));
 const [dark,deep,shadow,color,light,foam,white]=shades;
 const joints=new Map();
 let socket=[0,0,0];
 function part(name,x=0,y=0,z=0){
  a.use(name);joints.set(name,[x,y,z]);
 }
 const eyes=(x,y,w,r=2)=>{
  for(const s of sides){
   oval(x,y,w*s,r+1,r+1,1.3,pearl);
   oval(x-.45,y+.28,(w+.7)*s,r,r,.9,ink);
   put(x-1,y+1,(w+1.5)*s,'#fffef3');
  }
 };
 const spot=(x,y,z,c)=>{put(x,y,z,c);put(x+1,y,z,c);put(x,y+1,z,c)};
 part('body');
 function fish(){
  // Body length, vertical radius, beam, bill. The same slice painter
  // makes the blunt grouper, disk-shaped pomfret and slender billfish.
  const [L,H,W,B]=[
   [39,7,4,0],[44,8,5,0],[40,8,4,0],[39,12,5,0],[44,13,8,0],
   [32,15,4,0],[49,4,3,14],[49,12,8,0],[49,9,5,18],[28,14,12,0],
   [39,9,5,0],[40,7,4,0],[62,5,4,0],[40,10,5,0],[37,5,8,0],[48,9,6,0]
  ][n-1];
  const eel=n===13,tail=n===4?'#b52534':n===3||n===8?sun:n===11?coral:shadow;
  const bend=x=>eel?round(3*sin(x*.095)):0;
  const form=t=>max(.16,Math.pow(max(0,sin(PI*Math.pow(t,.8))),n===10?.56:n===6?.72:.78)*(1-.16*t)+.065);
  if(B){
   for(let i=0;i<B;i++){
    box(i,0,0,0,i>B*.8?1:0,1,deep);
    put(i,0,0,light);put(i,-1,0,white);
   }
  }
  for(let i=0;i<=L;i++){
   const t=i/L,x=B+i,f=form(t),w=W*f,h=H*f,cy=bend(i);
   for(let y=-ceil(h);y<=ceil(h);y++){
    const edge=round(w*sqrt(max(0,1-(y/h)**2)));
    const lateral=y/h,scale=(i+floor(y*.5))%4===0&&!(y%2);
    let base=lateral>.72?deep:lateral>.28?shadow:lateral<-.68?white:lateral<-.19?foam:color;
    if(i>8&&i<L-3){
     if(n===1&&abs(y+1)<=1)base=white;
     if(n===2&&y>0&&(i+round(1.5*sin(.7*y)))%6<2)base=dark;
     if(n===3&&abs(y+round(1.2*sin(t*5)))<2)base=y===0?pearl:sun;
     if(n===4&&y>0&&i%5===0&&y%3===1)base='#9addf4';
     if(n===5&&sin(i*.86+y*.25)+cos(y*1.18-i*.29)>.92)base=deep;
     if(n===6&&abs(hypot((i-16)*1.3,y-2)-7)<1)base=white;
     if(n===8||n===9)base=y>h*.42?'#1c3958':y>=1?'#386192':y>=-1?'#8fc9db':base;
     if(n===10&&y>=-3&&(i+floor(y/5)*3)%6<2&&(y+5)%5<2)base=dark;
     if(n===11&&y>=-2&&y<0)base=sun;
     if(eel&&(i+round(1.5*sin(y*.75)))%7<3)base=deep;
     if(n===14&&(i+2*y+25)%8<3)base=y>0?'#228595':'#74d2bc';
    }
    for(let k=-edge;k<=edge;k++){
     const c=abs(k)===edge&&scale&&base===color?light:base;
     put(x,y+cy,k,c);
    }
   }
  }
  const eyeX=B+round(L*.18),eyeY=round(H*.18);
  const eyeZ=n===16?17:round(W*form(.18));
  if(n===16){
   oval(eyeX-1,0,0,5,4,18,shadow,3);
   oval(eyeX-1,-2,0,4,2,18,foam,3);
  }
  eyes(eyeX,eyeY,eyeZ,n===7?1.4:n===10?2.6:2);
  for(const s of sides){
   for(let y=-3;y<=3;y++){
    const x=round(L*.28)-round(y*y*.14);
    const f=form(x/L);
    const z=round(W*f*sqrt(max(0,1-(y/(H*f))**2)));
    put(B+x,y,z*s,deep);
    if(y===1||y===2)put(B+x+1,y,z*s,light);
   }
   if(n===11)path([[2,-2,s],[3,-8,s*2],[8,-12,s*3]],.8,amber);
  }
  if(B){
   // The long upper bill projects beyond the bait. Hang the fish from
   // the lower jaw and translate every joint by the same socket offset.
   const jaw=n===9?B-4:1,bite=n===9?B-2:6;
   for(let x=jaw;x<B+5;x++){
    const w=x<B?1:2;
    box(x,-1,0,0,0,w,dark);
    box(x,-2,0,0,0,w,foam);
    if(x>=B-1)box(x,-3,0,0,0,w,white);
   }
   socket=[bite,-2,1];
  }else{
   oval(1,-1,0,1.8,1.4,2.25,foam);box(1,0,0,1,0,2,dark);
   put(0,1,0,light);
  }
  // The sail and the fins carry individual rays and a dark leading edge.
  const start=round(L*(n===16?.36:n===9?.22:.29));
  const span=round(L*(n===9?.61:n===10?.17:.28));
  for(let i=0;i<span;i++){
   const u=i/span,x=start+i,base=round(H*form(x/L))+bend(x);
   const height=n===9?13:n===16?11:n===5?5:7;
   const fin=eel?0:round(height*(n===5?.64+.25*sin(i*3):n===9?.6+.37*sin(u*PI):min(u*4,1-u)));
   for(let y=0;y<=fin;y++){
    put(B+x,base+y,0,i%3===0?tail:y===fin?dark:n===9?'#2672a0':shadow);
    if(y<2&&i<span-1)put(B+x,base+y,1,deep);
   }
  }
  if(n===8||n===9)for(let i=L-15;i<L-2;i+=3)for(const s of sides)
   path([[B+i,s*round(H*form(i/L)),0],[B+i+1,s*(round(H*form(i/L))+2),0]],.89,sun);
  for(const s of sides){
   part(s<0?'finL':'finR',B+round(.29*L),-1,s*round(W*.82));
   const wing=n===12||n===15,span=wing?(n===15?23:19):n===16?11:6;
   for(let i=0;i<=span;i++){
    const u=i/span,r=wing?round((1-u)*(n===15?13:8)):round(3*(1-u));
    for(let j=-r;j<=r;j++){
     const x=round(i*(wing?.83:1.42))+j;
     const y=round(-u*(n===15?2:4)+.5*j);
     const c=n===15&&(i+j+20)%6===0&&j%3===0?white:j===-r?deep:(j+21)%3?color:light;
     put(x,y,i*s,c);
     if(wing)put(x,y-1,i*s,shadow);
    }
   }
  }
  part('tail',B+L-1,bend(L),0);
  if(n===15){
   path([[-1,0,0,2],[12,1,0,1.6],[23,0,0,1],[29,2,0,.5]],1,deep);
  }else{
   const span=n===10?7:eel?10:14;
   for(let i=-2;i<=span;i++){
    const u=max(0,i/span),rise=n===16?14:eel?4:n===10?6:10;
    const r=round(2+(rise-2)*u);
    const cut=n===5||n===10||eel?0:round(max(0,u-.5)*2*r*.87);
    for(let y=-r;y<=r;y++){
     if(abs(y)<cut||n===16&&y<-6||eel&&abs(y)>4*(1-u)+1)continue;
     const c=abs(y)===r?deep:abs(y)===r-1?light:(i+abs(y))%4?tail:shadow;
     put(i,y,0,c);if(i<4)for(const s of sides)put(i,y,s,c);
    }
   }
  }
 }
 if(n<=16)fish();
 else other();
 const pieces=[];
 for(const [key,cells] of a.pieces){
  const pos=joints.get(key).map((v,i)=>v-socket[i]);
  const shape=DeckOfficers.stackGeometry(cells);
  pieces.push({key,pos,shape});
 }
 return pieces;
 function other(){
  // Crustaceans, molluscs, small reef animals and salvage have a
  // suspension point at the top. They never pivot through the hook.
  const loop=(x,y,z)=>{
   for(let i=0;i<32;i++)put(x+2*sin(i*PI/16),y+2*cos(i*PI/16),z,i<16?sun:amber);
  };
  if(n===17||n===18){
   const lobster=n===17;
   oval(0,-10,0,lobster?9:15,8,8,shadow);
   oval(0,-9,1,lobster?8:14,7,8,color);
   for(let x=-8;x<=8;x+=4)spot(x,-8+round(abs(x)*.25),8,foam);
   for(const s of sides){
    oval(4*s,-2,3,2.5,2.7,2.5,deep);oval(4*s,-2,5,1.72,2,1.57,ink);put(4*s,-1,7,pearl);
    for(let i=0;i<4;i++){
     const y=-9-3*i;
     path([[s*(lobster?6:9),y+2,0,2],[s*(lobster?13:18),y+1,0,1.65],
       [s*(lobster?16:21),y-4,1,1],[s*(lobster?14:19),y-6,2,.68]],1.22,shadow);
     put(s*(lobster?13:18),y+1,1,light);
    }
    if(lobster)path([[2*s,-3,1],[8*s,2,0],[18*s,6,0],[25*s,5,0]],.86,light);
   }
   if(lobster){
    for(let i=0;i<6;i++){
     oval(0,-16-3*i,0,9-i,3,7-.7*i,deep);
     oval(0,-17-3*i,1,9-i,3,7-.7*i,color);
    }
    for(let x=-1;x<=1;x++)oval(5*x,-36+abs(x),0,4.8,5,2.5,light);
   }
   for(const s of sides){
    part(s===1?'clawR':'clawL',s*(lobster?7:12),-9,0);
    path([[0,0,0,2],[7*s,-1,1,2.8],[10*s,5,2,2.6]],2.3,deep);
    oval(s*11,7,2,5,6,4,color);
    path([[14*s,8,2,2.4],[15*s,14,1,2],[13*s,17,1,.9]],1.6,light);
    path([[9*s,8,2,2.4],[9*s,12,1,2],[10*s,15,1,1]],1.7,shadow);
    spot(s*11,10,5,foam);
   }
  }else if(n===19||n===20){
   const squid=n===20,h=squid?25:17;
   if(squid){
    for(let i=0;i<h;i++){
     const r=min(8,1+i*.58);
     oval(0,-i,0,r,1.34,r*.75,i<7?light:color);
     if(i>2&&i<16)box(0,-i,0,13-abs(i-9),0,1,shadow);
    }
   }else oval(0,-9,0,11,10,9,color);
   oval(0,-h,0,8,6,7,shadow);
   for(const s of sides){
    oval(4*s,-h+1,6,3,3.4,2.1,white);oval(4*s,-h+1,8,1.6,2.55,1.34,ink);put(4*s,-h+2,9,pearl);
   }
   for(let i=0;i<8;i++){
    const q=i*PI/4,u=sin(q),v=cos(q);
    part('arm'+i,round(4*u),-h-4,round(4*v));
    const len=squid?i%3===0?21:13:14;
    for(let j=0;j<=len;j++){
     const x=round((squid?.31:.81)*u*j+1.6*sin(.52*j+i));
     const z=round((squid?.29:.7)*v*j);
     const y=-j+(!squid&&j>8?round((j-8)**2*.25):0);
     oval(x,y,z,2.16-j*.06,1.5,2.14-j*.055,j%4===0?foam:color);
     if(j%3===1)put(x,y-1,z+1,white);
    }
   }
  }else if(n===21){
   path([[1,-7,0,5],[5,-14,0,4],[2,-20,0,7],[-2,-24,0,5],[4,-28,0,3],
    [7,-34,0,2],[2,-39,0,2],[-5,-37,0,1.7],[-6,-32,0,1.4],[-2,-31,0,.9],[-1,-34,0,.86]],2.3,shadow);
   oval(0,-8,0,7,5,4.5,color);oval(-1,-20,2,5,7,5,light);
   path([[-5,-9,0],[-12,-12,0]],1.9,color);oval(-12,-12,0,1.9,2.1,2.2,deep);
   for(let i=0;i<3;i++)path([[-3+3*i,-6,0],[-5+i*5,i%2?0:-2,0]],1.25,sun);
   for(let j=0;j<5;j++)path([[4,-13-j*2,0],[10+sin(j)*2,-13-j*2,0]],.95,amber);
   eyes(-3,-7,4,1.43);
  }else if(n===22){
   for(let j=0;j<5;j++){
    const q=j*2*PI/5;
    for(let i=0;i<=19;i++){
     const x=round(sin(q)*i),y=round(cos(q)*i-19),r=6.5-.29*i;
     oval(x,y,0,r,r,r*.64,i%3?color:shadow);
     if(i%3===0)put(x,y,round(r*.65),white);
    }
   }
   oval(0,-19,3,4,4,1.8,light);
  }else if(n===23){
   for(let j=-5;j<=5;j++){
    const q=.21*j;
    path([[0,-24,0,1.45],[16*sin(q),-24+16*cos(q),-4,4],
     [24*sin(q),-24+24*cos(q),0,2]],2.8,j%2?light:color);
   }
   oval(0,-17,4,6.4,6.4,6.4,'#d9dced');oval(-1,-16,6,5,5,5,'#fff6db');
   spot(-3,-14,11,'#ffffff');
  }else if(n===24){
   for(let i=0;i<105;i++){
    const q=.112*i,r=i*.112,w=1.8+.048*i;
    oval(round(sin(q)*r),-15+round(cos(q)*r),round(6-.092*i),w,w,w,i%5===0?shadow:i%5===1?foam:color);
   }
   oval(-10,-9,-2,5,9,5,light);oval(-10,-9,2,3.7,6,2,deep);
  }else if(n===25){
   for(let y=-35;y<=0;y++){
    const r=y>-8?3.5:y>-15?min(8,3+.8*(-8-y)):y===-35?7:8;
    for(let x=-floor(r);x<=r;x++)for(let z=-floor(r);z<=floor(r);z++){
     if(hypot(x,z)>r)continue;
     const label=y<=-18&&y>=-28&&z>4;
     put(x,y,z,y>=-2?amber:y===-4||y===-5?sun:label?pearl:
      x===-4&&z>0?foam:z<0?deep:color);
    }
   }
   for(let y=-21;y>=-26;y-=2)box(0,y,8,3,0,0,amber);
  }else if(n===26){
   for(let y=-26;y<=0;y++){
    const r=y>-4?8:6+round(cos(.24*y));
    oval(0,y,0,r,1,r*.81,y>-3?deep:y%6===0?shadow:color,3);
   }
   oval(-6,-24,0,13,6,7,shadow,3);box(-6,-30,0,13,1,7,dark);box(1,-32,0,6,1,7,dark);
   for(let i=0;i<4;i++)path([[-4,-7-i*3,5],[1,-9-i*3,7]],1,light);
   box(0,-18,7,3,2,0,sun);box(0,-18,7,2,1,0,dark);
  }else if(n===27||n===30){
   const treasure=n===30;
   loop(0,-2,0);
   for(let y=-27;y<=-5;y++){
    const w=treasure&&y>-13?max(4,round(sqrt(100-(y+13)**2))):10;
    box(0,y,0,17,0,w,treasure?y%4===0?'#572623':'#963e28':y%5===0?deep:color);
    for(const s of sides)box(s*12,y,0,1,0,w+1,treasure?sun:ink);
   }
   for(const y of [-26,-14,-6])box(0,y,0,18,0,y===-6&&treasure?8:11,treasure?amber:shadow);
   if(!treasure)path([[-12,-25,11],[12,-7,11]],1.52,light);
   box(0,-14,11,3,4,1,sun);box(0,-14,13,0,2,0,ink);put(1,-13,13,ink);
   for(const x of [-12,12])for(const y of [-24,-16,-8])put(x,y,12,pearl);
  }else if(n===28){
   loop(0,-2,0);
   for(let x=-15;x<=15;x++)for(let y=-15;y<=15;y++){
    const r=hypot(x,y);if(r>15)continue;
    const mark=r>10&&abs(sin(12*Math.atan2(y,x)))<.38;
    box(x,y-18,0,0,0,r>12?3:2,r>14?amber:r>12?sun:mark?ink:pearl);
   }
   path([[-7,-23,3],[0,-18,3,2],[7,-13,3]],1.2,deep);
   path([[0,-18,4,2],[7,-13,4]],1.2,'#d9422e');
   oval(0,-18,4,2.2,2.2,1.5,sun);
  }else{
   path([[0,-35,0,4],[2,-17,0,3],[0,-8,1,2],[0,0,0,1.5]],3,shadow);
   for(const s of sides)for(let i=0;i<3;i++){
    const y=-31+9*i,x=s*(15-i*3);
    path([[1,y,0,3],[x,y+4,s*3,2.4],[x+s,y+12,s*3,1.3]],2,color);
    path([[x,y+5,s*3],[x+5*s,y+8,s*3],[x+6*s,y+12,s*3]],1.46,light);
    oval(x+s,y+12,s*3,2,2,2,foam);
   }
  }
 }
}
function create(parent,d){
 if(!cache.has(d.id))cache.set(d.id,sculpt(d));
 const root=StackShip.group(parent),parts={};
 root.name=d.name;root.userData.catchId=d.id;
 for(const {key,pos,shape} of cache.get(d.id)){
  const piece=parts[key]=new T.Mesh(shape,material);
  piece.name=d.name+' · '+key;piece.position.fromArray(pos);root.add(piece);
 }
 function play(time,force=1){
  const wave=sin(time*8.6)*force;
  if(parts.tail)parts.tail.rotation.y=.57*wave;
  if(parts.finL){
   const lift=sin(time*6.4)*.32*force;
   parts.finL.rotation.x=lift;parts.finR.rotation.x=-lift;
  }
  if(parts.clawL){parts.clawL.rotation.z=wave*.2;parts.clawR.rotation.z=-wave*.2}
  if(parts.arm0)for(let i=0;i<8;i++)parts['arm'+i].rotation.z=sin(time*4+i)*.34*force;
 }
 return {root,parts,play};
}
return {create};
})();
