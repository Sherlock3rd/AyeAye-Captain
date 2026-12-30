/* Floating salvage, fixed channel lights and inter-island current lines.
   Instances are shared by sites of a kind and live in the sailing world. */
window.DeckSitesView=function(scene,motion,journal){
 const T=THREE,A=DeckPassage,W=DeckWorld,palette=new Map(),entries=new Map();
 const group=(parent,x=0,y=0,z=0)=>{const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g};
 const mat=c=>{
  if(!palette.has(c))palette.set(c,new T.MeshLambertMaterial({color:c,flatShading:true}));
  return palette.get(c);
 };
 function mesh(g,geo,c,x,y,z){
  const obj=new T.Mesh(geo,typeof c==='string'?mat(c):c);obj.position.set(x,y,z);g.add(obj);return obj;
 }
 const box=(g,x,y,z,w,h,d,c)=>mesh(g,new T.BoxGeometry(w,h,d),c,x,y,z);
 const barrel=(g,x,y,z,top,base,h,c)=>mesh(g,new T.CylinderGeometry(top,base,h,10),c,x,y,z);
 const oak='#835033',light='#c28a53',deep='#473535',iron='#34494d',rope='#ebcd8c',red='#dc4733',linen='#fff1cb';
 const glow=new T.MeshBasicMaterial({color:'#ffde7a'});
 function spar(g,x,y,z,X,Y,Z,w,c){
  const v=new T.Vector3(X-x,Y-y,Z-z);
  const beam=box(g,(x+X)/2,(y+Y)/2,(z+Z)/2,w,v.length(),w,c);
  beam.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return beam;
 }
 function buoy(g,x,z){
  const b=group(g,x,0,z);b.userData.float=true;
  // A hoop-bound cask and the surveyors' gold star pennant.
  StackShip.batch(b,p=>{
   for(let i=0;i<7;i++){
    const w=24-2*Math.abs(i-3),y=i*4-12,ink=i===1||i===5?iron:i===6?light:oak;
    p(0,0,y,w,w-6,4,ink);p(0,0,y,w-6,w,4,ink);
   }
   p(0,0,14,4,4,52,deep);p(0,0,16,9,9,4,rope);p(0,0,64,6,6,5,'#e9b852');
   for(let j=0;j<15;j++){
    const notch=Math.max(0,j-9),v=j<6?0:j<11?-2:0;
    for(const f of [-1,1])p(2*j+2,v,50+(f>0?notch:-10),2,2,10-notch,j===0||j===14?'#ebb942':j<7?'#bd3730':red);
    if(j<8){const y=8-Math.abs(j-4)*2;p(2*j+2,v,50-y/2,2,3,y,linen);}
   }
   p(10,0,42,2,4,16,'#ffe39c');
  });
 }
 function debris(g,i){
  const x=[-80,-124,104,74,-34,56][i],z=[-33,21,-13,39,49,-51][i];
  const block=group(g,x,1,z);block.rotation.y=i*1.53;block.userData.float=true;
  if(i%3===0){
   barrel(block,0,0,0,9,9,24,light);
   for(const sign of [-1,1])barrel(block,0,sign*7,0,9.5,9.5,2.5,iron);
   block.rotation.z=1.17;
  }else if(i%3===1){
   box(block,0,1,0,20,18,20,light);
   for(const side of [-7,7]){box(block,side,1,0,2,19,21,deep);box(block,0,1,side,21,19.5,2,deep);}
  }else{
   for(let j=-1;j<=1;j++)box(block,0,1,5*j,36-7*j,2,4,j?light:oak);
   box(block,9,2,0,3,1,17,iron);
  }
 }
 function wreck(g,full){
  const h=group(g,9,-4,0);h.rotation.set(.24,-.37,full?-.17:.12);
  if(full){
   for(const sign of [-1,1]){
    for(let i=0;i<5;i++){
     box(h,-31,-9+i*6,sign*(16+i*1.8),101-6*i,5.5,4,i%2?oak:light);
     box(h,24,-8+i*6,sign*(12+i*1.9),48-i*4,5.5,4,oak).rotation.y=sign*.29;
    }
    for(let i=-74;i<20;i+=19)box(h,i,3,sign*19,5,33+(i+80)%11,5,deep).rotation.x=sign*.18;
    box(h,-46,20,sign*24,78,4,6,rope);
   }
   for(let i=-77;i<=23;i+=8)box(h,i,6,0,7,4,43,oak);
   spar(h,-43,-14,0,-27,95,2,7,oak);spar(h,-29,66,-22,-33,66,39,4,light);
   for(let j=0;j<8;j++){
    const l=10+18*(1+Math.sin(j*6.79));
    box(h,-32,65-l/2,8+j*4,1,l,4,linen).rotation.z=.19;
   }
   spar(h,-25,91,1,-74,16,21,1.2,deep);spar(h,-25,91,1,16,17,-21,1.2,deep);
   for(let i=0;i<4;i++)box(h,-69+i*14,24,0,11,15,23,i%2?deep:oak);
  }else{
   for(let i=0;i<7;i++)box(h,6*i-25,3,0,6,6,46,light);
   for(const i of [-14,9])box(h,i,8,0,4,4,50,deep);
   for(const i of [-17,17])barrel(h,13,12,i,7,7,20,iron);
  }
  buoy(g,61,0);
  for(let i=0;i<6;i++)debris(g,i);
 }
 function ruin(g){
  const arch=group(g,-14,0,-15);arch.rotation.y=-.32;
  StackShip.batch(arch,p=>{
   const stone=['#61594e','#817765','#a49976','#bfb58a'],cap='#e3ce96';
   const pier=(x,z,h,w)=>{
    p(x,z,-26,w,28,h+26,stone[0]);
    for(let i=0;i*9<h+16;i++){
     const y=h-9*(i+1);
     p(x,z,y,w+2,30,8,stone[1+i%3]);
     p(x+(i%2?5:-4),z+15,y,8,2,8,stone[1+(i+1)%3]);
     if(i%3===0)p(x,z,y,w+5,35,3,stone[2]);
    }
    p(x,z,h-5,w+8,38,5,stone[3]);p(x,z,h,w+12,40,4,cap);
    p(x,z,h+4,w-2,33,2,'#79914a');
   };
   for(const side of [-1,1])pier(side*39,0,40,23);
   for(let i=0;i<=30;i++){
    const a=Math.PI*i/30,u=Math.cos(a),v=Math.sin(a);
    p(Math.round(39*u),0,37+Math.round(39*v),10,29,14,stone[1+(i>>1)%3]);
    p(Math.round(46*u),0,42+Math.round(46*v),7,35,6,i%4===0?stone[3]:cap);
    p(Math.round(32*u),0,39+Math.round(32*v),6,30,6,stone[1]);
   }
   for(let j=0;j<4;j++)p(0,0,71+6*j,10+j*2,38,6,j===3?cap:stone[2]);
   for(const x of [-39,34,12]){
    const y=x===12?86:46;
    for(let k=-2;k<=2;k++){
     const h=5+Math.abs((x*k+17)%22);
     p(x+k*3,19,y-h+2,3,4,h,k%2?'#527947':'#768a42');
     p(x+k*3,19,y,3,6,4,'#9eb550');
    }
   }
   pier(-98,25,23,26);pier(90,-26,14,33);
   p(-97,25,28,23,22,8,stone[2]);p(-103,22,36,10,19,7,stone[1]);
  });
  buoy(g,73,33);
  for(const i of [0,2,4,5])debris(g,i);
 }
 function lamp(b,side){
   for(let i=0;i<8;i++){
    const a=i*.785,r=37+i%2*15;
    mesh(b,new T.DodecahedronGeometry(20+i%4*5),i%2?'#61747a':'#495d62',r*Math.cos(a),-5,r*Math.sin(a));
   }
   StackShip.batch(b,p=>{
    for(let i=0;i<14;i++){
     const w=i<4?70-7*i:45-i,ink=i%4===0?'#786858':i%2?'#bcab86':'#b29876';
     p(0,0,i*8-10,w,w,8,ink);
     for(const a of [-1,1])p(a*(w/2-3),0,i*8-10,7,w+3,8,'#dbc38f');
     if(i===8||i===9){p(0,0,i*8-10,6,w+2,8,deep);p(0,0,i*8-10,w+2,6,8,deep);}
    }
    p(0,0,102,49,49,5,deep);p(0,0,107,53,53,5,light);
    for(const a of [-1,1])for(const t of [-1,1])p(a*15,t*15,111,5,5,24,deep);
    p(0,0,111,28,28,5,'#8e512d');
    for(let i=0;i<7;i++)p(0,0,134+i*3,46-i*6,46-i*6,3,i%2?'#296859':'#3a8275');
    p(0,0,154,3,3,24,deep);p(12,0,161,24,2,14,side<0?red:'#259b80');p(10,0,161,4,3,14,linen);
   });
   box(b,0,125,0,22,18,22,glow);
   b.light=DeckIslandsView.beacon(b,0,125,0,1050,side<0?0:Math.PI,side);
 }
 function eddy(g){
  const stroke=new T.MeshBasicMaterial({color:'#afe4d7',opacity:.56,transparent:true,depthWrite:false,side:T.DoubleSide});
  for(let i=0;i<5;i++){
   const path=[];
   for(let j=0;j<=60;j++){
    const t=j/60,r=65+700*t,a=4.5*t+i*1.257;
    path.push(new T.Vector3(r*Math.cos(a),1.5,r*Math.sin(a)));
   }
   mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(path),80,4,4,false),stroke,0,0,0);
  }
 }
 function instantiate(kind,index){
  const g=group(scene);g.name='航道 · '+kind;
  if(kind==='light-port'||kind==='light-starboard')lamp(g,kind==='light-port'?-1:1);
  else if(kind==='current')eddy(g);
  else if(kind==='fish'){
   g.leaps=DeckFishLeaps.create(g);
   for(let i=0;i<7;i++){
    const q=group(g,Math.cos(i*3.4)*95,0,Math.sin(i*3.4)*55);q.userData.float=true;
    barrel(q,0,1,0,3,3,8,linen);barrel(q,0,7,0,1,2,9,red);
   }
  }else if(kind==='ruin')ruin(g);
  else wreck(g,kind==='wreck');
  entries.set(kind+index,g);return g;
 }
 function surfacePoint(p,a){
  // Sail past dive landmarks to port. A tall arch or broken mast on
  // starboard would hide both swimmers in the low boarding shot. Use
  // the leg bearing so the props stay fixed while the helmsman turns.
  const dive=A.divable(p),ahead=dive?100:0,side=dive?-236:p.kind==='fish'?206:0;
  const c=Math.cos(a),t=Math.sin(a);
  return {north:p.north+c*ahead-t*side,east:p.east+t*ahead+c*side};
 }
 function landmark(){
  const r=journal.passage,p=r.siteHere(),from=r.current(),to=r.goal();
  if(!A.divable(p)||!to)return null;
  return DeckTactics.local(motion.state,surfacePoint(p,Math.atan2(to.east-from.east,to.north-from.north)));
 }
 function draw(mode){
  const s=motion.state;
  for(const g of entries.values())g.visible=false;
  if(mode!=='ship'||s.fteOcean||s.docked)return;
  const count={};
  function show(p,kind,bearing){
   const n=count[kind]||0;count[kind]=n+1;
   const g=entries.get(kind+n)||instantiate(kind,n),q=DeckTactics.local(s,p);
   g.visible=true;g.position.set(310+q.x,-72,q.z);g.rotation.y=s.heading*Math.PI/180-bearing;
   if(g.light){
    g.userData.collider=p;g.light.draw(s);return;
   }
   if(g.leaps)g.leaps.draw(s);
   if(kind==='current'){g.rotation.y+=s.time*.37;g.scale.set(p.r/765,1,p.r/765);}
   else{
    let i=0;
    for(const m of g.children)if(m.userData.float){
     m.position.y=2+Math.sin(s.time*2.2+i)*3;m.rotation.x=.12*Math.sin(s.time*1.23+i*2);i++;
    }
   }
  }
  const e=journal.passage.active();
  if(e){
   const from=journal.passage.current(),to=journal.passage.goal();
   const a=Math.atan2(to.east-from.east,to.north-from.north);
   for(const p of journal.passage.stops(e)){
    if(p.kind==='hunt'||p.kind==='strait'||W.dist(p,s)>4200)continue;
    show(surfacePoint(p,a),p.kind,a);
   }
  }
  // Foundations are physical even when the captain has cancelled a course
  // or reached a neighbouring channel. Do not turn the lamps on the return.
  for(const p of A.lighthouses)if(W.dist(p,s)<4200)
   show(p,p.side<0?'light-port':'light-starboard',p.bearing);
  for(const c of A.currents)if(W.dist(c,s)<4200)show(c,'current',0);
 }
 // A low, side-on camera needs a visible horizon. Place the distant
 // shoreline behind the real hull so the rigging and jump remain in 3D.
 function skyline(){
  const art=document.createElement('canvas');art.width=1200;art.height=540;
  const b=art.getContext('2d'),{sin,cos,round,abs}=Math;
  function box(x,y,w,h,c){b.fillStyle=c;b.fillRect(round(x),round(y),round(w),round(h));}
  const sky=b.createLinearGradient(0,0,0,540);
  sky.addColorStop(0,'#086db8');sky.addColorStop(.56,'#2ec8eb');sky.addColorStop(.86,'#93efee');sky.addColorStop(1,'#fffbd2');
  box(0,0,1200,540,sky);
  const sun=b.createRadialGradient(773,440,18,773,440,210);
  sun.addColorStop(0,'#fffef4');sun.addColorStop(.24,'#fdffe280');sun.addColorStop(1,'#ffffec00');
  box(0,0,1200,540,sun);
  for(let j=0;j<14;j++){
   const x=(j*353)%1210,y=230+(j*67)%234;
   for(let i=0;i<17;i++){
    const u=x+i*9,v=abs(sin(i*.21))*14+abs(sin(i*.64+j))*13;
    box(u,y-v,12+v,v+2,'#e0fffc50');box(u,y-v,12+v,3,'#f9fff986');
   }
   box(x+38,y+9,55,3,'#fffff7a1');box(x+114,y+10,28,2,'#fffff799');
  }
  // Stepped, misty headlands, low arching palms and falling water.
  for(const side of [0,1]){
   b.save();if(side){b.translate(1200,0);b.scale(-1,1);}
   for(let layer=0;layer<2;layer++){
    const z=layer+side*.75,end=layer?323:501;
    for(let i=0;i<end;i+=6){
     const k=Math.max(0,1-i/end),wave=sin(i*.034+z*4)+.55*cos(i*.071+z);
     const y=round(536-(layer?188:113)*k*(.81+.3*wave)-6*cos(i*.057+z));
     const edge=y-6-abs(sin(i*3+side))*9;
     box(i,y,7,545-y,layer?'#579a95':'#97dacc');
     box(i,y+6,3,534-y,i%18===0?'#265e7844':'#e6f9c31c');
     box(i,y,7,(540-y)*.64,i%30<12?'#d3ead341':'#1d527323');
     box(i,edge,8,y-edge+3,layer?'#51a36c':'#8ad1a3');
     box(i,edge-2,7,5,layer?'#ace179':'#cbf3b4');
     if(layer&&i%66===0){
      const X=i+3,Y=edge-19;
      for(let j=0;j<12;j++)box(X+j*.3,Y+j*2,3,3,'#5b8070');
      for(let f=0;f<7;f++)for(let j=0;j<8;j++){
       const dx=(f-3)*j*.81,dy=(j-4)**2*.46+abs(f-3)*3;
       box(X+dx,Y-13+dy,4,3+j%3,f%2?'#248878':'#68bb76');
      }
     }
     if(layer&&i===150+side*24){
      box(i,y,4,543-y,'#d3fff3');box(i-2,y+8,3,535-y,'#99edecaa');
     }
    }
   }
   b.restore();
  }
  const mist=b.createLinearGradient(0,414,0,540);
  mist.addColorStop(0,'#eefbf600');mist.addColorStop(.97,'#d6fbeb59');mist.addColorStop(1,'#f9ffeddf');
  box(0,414,1200,126,mist);
  for(let i=0;i<8;i++){
   const x=315+i*22,y=413+12*sin(i*1.39),k=3+i%3;
   b.strokeStyle='#285b789c';b.lineWidth=1.6;b.beginPath();b.moveTo(x-k*1.3,y-1);
   b.lineTo(x-2,y);b.lineTo(x,y+2);b.lineTo(x+2,y-1);b.lineTo(x+k,y-3);b.stroke();
  }
  const texture=new T.CanvasTexture(art);texture.colorSpace=T.SRGBColorSpace;
  const plane=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
  plane.name='潜点 · 远岬';plane.renderOrder=-8;scene.add(plane);
  return plane;
 }
 let sky;
 const gaze=new T.Vector3();
 function horizon(session,camera){
  const u=DeckDive.immersion(session);
  // The distant current rings are drawn over the sea for an overhead
  // sailing view. At rail level that transparent layer would cross the sky.
  if(u>.2)for(const [key,g]of entries)if(key.startsWith('current'))g.visible=false;
  if(u<.27||u>.85){if(sky)sky.visible=false;return;}
  // Use the final displayed frustum. When boarding a smaller vessel the
  // camera may still be blending from a much wider previous shot.
  camera.getWorldDirection(gaze);
  if(-gaze.y>.35){if(sky)sky.visible=false;return;}
  sky??=skyline();sky.visible=true;
  const a=Math.atan2(-gaze.x,-gaze.z),sn=Math.sin(a),cs=Math.cos(a);
  const off=(camera.position.x-310)*cs-camera.position.z*sn;
  const width=Math.max(870,(camera.right-camera.left)/camera.zoom*1.08);
  const high=camera.position.y+gaze.y*camera.userData.focusDistance;
  const height=Math.max(330,.45*width,high+90+.56*(camera.top-camera.bottom)/camera.zoom);
  sky.rotation.y=a;sky.position.set(310-392*sn+cs*off,height/2-81,-392*cs-sn*off);
  sky.scale.set(width,height,1);
  const day=motion.state.daylight??1;
  sky.material.color.setRGB(.065+.935*day,.14+.86*day,.3+.7*day);
  sky.material.opacity=Math.min(1,(u-.27)*6,(.85-u)*14,(.35+gaze.y)*8);
 }
 return {draw,entries,horizon,landmark};
};
