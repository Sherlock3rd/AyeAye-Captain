/* Combat brigs have a hollow belt between the keel and the weather deck.
   Only a change of planking rebuilds it. Spray uses the live flow at each
   lip, never an elapsed-time approximation of how damaged the ship is. */
window.DeckRaiderDamage=(()=>{
'use strict';
const T=THREE,{abs,min,max,sin,cos,sqrt,PI}=Math;
const {batch}=StackShip,beam=DeckWaterline.raiderBeam;
const half=(x,y)=>beam(x)-23*(max(0,-y-45)/58)**2;
const timber=['#ffcc80','#c77439','#864127','#f5a750'];
// Two-unit courses, like Nemesis. Only adjacent intact pixels with the
// same breadth and paint are coalesced. A tear splits its own side only.
function courses(p,low,high,solid,paint,holes=[]){
 const opening=(x,y,side)=>holes.find(m=>{
  if(m.side!==side)return false;
  const dx=x-(m.x-310),dy=y-m.y,w=19+3*sin(y*2.4+m.x);
  return (dx/w)**2+(dy/(m.band===2?9:12))**2<1;
 });
 for(let y=low;y<high;y+=2){
  const line=DeckWaterline.raider(y+1),start=Math.ceil(line.aft/2)*2,end=Math.floor(line.bow/2)*2;
  const row=paint(y);
  for(const side of solid?[0]:[-1,1]){
   let run=start,last=0,cap=false,ink;
   function flush(stop){
    if(!last)return;
    const depth=cap?last:6;
    p((run+stop)*.5,side*(last-depth*.5),y,stop-run,side?depth:2*last,2,ink);
   }
   for(let u=start;u<end;u+=2){
    const x=u+1,port=y>=-48&&y< -36&&abs(abs(x)-82)<9;
    const edge=Math.round(line.beam(x)*2)*.5-(port?7:0);
    const seal=solid||u===start||u+2===end||edge<=7;
    const gap=holes.length&&opening(x,y+1,side);
    const split=!gap&&holes.length&&(opening(x-2,y+1,side)||opening(x+2,y+1,side)||
      opening(x,y-1,side)||opening(x,y+3,side));
    const j=abs(x+3*y)%4;
    const tone=split?(split.burned?'#261e1c':timber[j]):row;
    const z=gap?0:edge;
    if(z!==last||seal!==cap||tone!==ink){
     flush(u);run=u;last=z;cap=seal;ink=tone;
    }
    if(split&&j!==1)p(x,side*(edge+1),y+.2,2.1,3+j,1.65,split.burned?'#5b3425':timber[(j+2)%4]);
   }
   flush(end);
  }
 }
 return opening;
}
function belt(boat,modules,revision,paint){
  if(boat.source===modules&&boat.revision===revision)return;
  boat.source=modules;boat.revision=revision;
  if(boat.shell){
    boat.body.remove(boat.shell);
    boat.shell.dispose(); // batch geometry and material are shared with the fleet
  }
  const damaged=modules.filter(m=>m.grade);
  const holes=damaged.filter(m=>m.grade===2&&!m.patched);
  let opening;
  boat.shell=batch(boat.body,p=>{
    // The central partition and transverse frames darken the interior.
    p(0,0,-80,292,3,60,'#100f18');
    for(const x of [-97,-32,32,97])p(x,0,-77,4,58,56,'#261921');
    opening=courses(p,-80,-20,false,paint,holes);
    boat.ribs?.(p,opening);
    for(const m of damaged){
      const x=m.x-310,side=m.side;
      if(m.patched){
        for(let j=-2;j<=2;j++){
          const y=m.y+j*4;
          for(let i=-2;i<=2;i++){
            const u=x+i*8,z=half(u,y);
            if(z<4)continue;
            p(u,side*(z+2),y-2,8.2,5,3.8,j%2?'#d08c4c':'#98562e');
            if(abs(i)===1&&j%2===0)p(u,side*(z+5),y-1,2,2,2,'#302232');
          }
        }
      }else if(m.grade===1){
        for(let j=-2;j<=2;j++){
          const u=x+j*4,y=m.y+j*1.35;
          p(u,side*(half(u,y)+1),y,6,3,3,j%2?'#41202a':'#d48a50');
        }
      }
    }
  });
  boat.shell.name='Brig planking';
  // Cut through the exterior gold strakes and narrow vertical braces,
  // but never move a gun's bore or its launch transform.
  const hidden=new T.Matrix4().makeScale(.001,.001,.001);
  for(let i=0;i<boat.originals.length;i++){
    const mat=boat.originals[i],e=mat.elements,x=e[12],y=e[13],z=e[14];
    if(y>=-20||y< -67||abs(z)<23||e[10]>4||e[0]>6.2)continue;
    boat.hull.setMatrixAt(i,opening(x,y,Math.sign(z))?hidden:mat);
  }
  boat.hull.instanceMatrix.needsUpdate=true;
}

const mouth=new T.Vector3(),across=new T.Vector3(),along=new T.Vector3(),start=new T.Vector3(),end=new T.Vector3();
const colors=[0x1788ab,0x30cee3,0x96f6f3,0xe8ffff];
function flood(boat,f,s,box,bar){
  const matrix=boat.body.matrixWorld,t=s.time;
  const axis=along.set(1,0,0).transformDirection(matrix);
  const yaw=Math.atan2(-axis.z,axis.x);
  // Individual surfaces inside the five bays, visible through open planks.
  // Keep the water horizontal while the hull heels.
  for(let i=0;i<5;i++){
    const fill=f.flood.water[i];
    if(fill<.002)continue;
    const x=(i-2)*63;
    const height=-80+58*fill;
    mouth.set(x,height,0).applyMatrix4(matrix);
    const width=half(x,height)-8;
    for(let j=-2;j<=2;j++){
      const u=x+j*10;
      const span=min(width,half(u+5,height)-8,half(u-5,height)-8);
      start.set(u,height,0).applyMatrix4(matrix);
      const y=mouth.y+.8*sin(t*3+j+i);
      box(start.x,y,start.z,10,2,2*span,colors[j%2?0:1],0,yaw);
    }
  }
  // At the sea surface draw converging eddies, not a fountain from
  // a dry hole. The inward jet ends inside the struck compartment.
  function inlet(m,rail){
    if(!(m.flow>0))return;
    const x=m.x-310,k=sqrt(min(1,m.flow/.19)),side=m.side;
    const z=m.z,level=min(m.y+m.radius,m.waterY)-m.wet*m.radius;
    mouth.set(x,level,z).applyMatrix4(matrix);
    across.set(0,0,side).transformDirection(matrix);
    const water=DeckWaves.surface(s,mouth.x,mouth.z);
    const depth=max(0,water-mouth.y);
    if(depth>64&&!rail)return;
    const force=k*(1-min(.78,depth/76));
    const phase=x*.3+side*.5;
    for(let j=0;j<4;j++){
      const u=(t*2.4+j*.25+phase%1+1)%1;
      const a=start.copy(mouth).addScaledVector(across,2-u*23*k);
      a.y-=u*u*11;
      end.copy(a).addScaledVector(across,-7*k);end.y-=4*u;
      bar(a,end,12*k*(1-u*.4),5*k,colors[j%3]);
    }
    const reach=rail?35:48;
    for(let j=0;j<26;j++){
      const u=(t*(.83+.45*k)+j*.618+phase%1+1)%1,spread=sin(j*32.7+phase);
      const outward=(rail?-9:1)+(1-u)*(reach+spread*6);
      const long=spread*(10+(1-u)*24);
      const a=mouth.x+axis.x*long+across.x*outward,b=mouth.z+axis.z*long+across.z*outward;
      const crest=sin(PI*u),w=force*crest;
      const y=water+1.6+force*crest*(rail?9:5)*(j%3===0?1:.3);
      box(a,y,b,(4+j%4*2)*w,1.3+2*w,(6+j%5*3)*w,colors[j%4],0,yaw+spread*.4);
    }
    for(let j=0;j<10;j++){
      const u=(t*1.65+j*.73+phase%1+1)%1;
      const a=mouth.x+axis.x*sin(j*33)*14+across.x*9*u;
      const b=mouth.z+axis.z*sin(j*33)*14+across.z*9*u;
      const w=force*(1-u);
      box(a,water+2+u*(1-u)*(62+9*(j%4))*force,b,5*w,9*w,5*w,colors[2+j%2],j,yaw,u);
    }
  }
  for(const m of f.modules)if(!m.patched&&m.grade===2)inlet(m,false);
  if(f.flood.foundering)for(const m of f.flood.foundering.rails)inlet(m,true);
  // A line of breaking water follows the rail as it goes under. Sample
  // the elevation of each moving point rather than attaching foam to deck.
  if(f.flood.total<.12)return;
  for(const side of [-1,1])for(let j=0;j<27;j++){
    const x=j*12-150,z=side*beam(x);
    mouth.set(x,x< -95?10:-16,z).applyMatrix4(matrix);
    const sea=DeckWaves.surface(s,mouth.x,mouth.z),h=mouth.y-sea;
    if(h>13||h< -46)continue;
    const k=min(1,(13-h)/17,(46+h)/28);
    for(let i=0;i<4;i++){
      const phase=t*3+j*7+i*3.7;
      box(mouth.x+cos(phase)*9,sea+2+sin(phase)*1.6,mouth.z+sin(phase)*11,
        (9+4*cos(phase))*k,2.5*k,(3+i)*k,colors[i],0,yaw+.2*sin(phase));
    }
  }
}
// Both sides project onto one longitudinal section. An opening on the
// far side or below a wave must still be readable from the fleet camera.
function section(canvas,f,t){
  canvas.hidden=!f.flood.total&&!f.modules.some(m=>m.grade);
  if(canvas.hidden)return;
  const c=canvas.getContext('2d');
  c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,224,52);
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  const hull=new Path2D('M4 9H37L44 14H183L191 10H221L206 33Q198 44 181 46H40Q19 45 11 30Z');
  rect(7,5,26,5,'#a55738');
  for(let i=0;i<4;i++)rect(9+i*6,6,4,2,'#ffdf8b');
  for(const x of [84,153]){
    rect(x,3,3,12,'#e6ad65');rect(x-6,6,15,2,'#986545');
    rect(x-5,8,12,4,f.kind==='skeleton'?'#886589':'#bd4737');rect(x,8,2,4,'#f5bd91');
  }
  c.save();c.clip(hull);rect(0,8,224,40,'#281b24');
  for(let j=0;j<6;j++)rect(0,16+j*5,224,1,'#503239');
  const bays=[6,47,90,133,176,222];
  const level=i=>46-32*f.flood.water[i];
  for(let i=0;i<5;i++){
    const a=bays[i],b=bays[i+1],fill=f.flood.water[i];
    if(fill>0){
      for(let x=a;x<b;x+=2){
        const y=min(43,level(i)+sin(t*3+x*.24+i)*1.2);
        rect(x,y,2,47-y,'#09759b');rect(x,y,2,4,'#21b6cb');rect(x,y,2,1.4,'#96f4f6');
      }
    }
    rect(a-1,14,2,32,'#d69c5c');
  }
  c.restore();c.strokeStyle='#f1bb72';c.lineWidth=1.6;c.stroke(hull);
  for(const m of f.modules){
    if(!m.grade)continue;
    const x=112+(m.x-310)*.635,y=[20,28,36][m.band]+(m.side>0?1:-1);
    if(m.patched||m.grade===1){
      c.save();c.translate(x,y);c.rotate(-.45);
      rect(-6,-2,12,4,m.patched?'#f8cd88':'#bb6d39');
      if(m.patched)for(const dx of [-4,3])rect(dx,-1,1.5,2,'#402331');
      c.restore();continue;
    }
    const wet=m.flow>0;
    c.fillStyle=wet?'#ff784b':'#f2b060';c.beginPath();
    for(let j=0;j<12;j++){
      const a=j*PI/6,r=j%2?4:6.5;
      c.lineTo(x+r*cos(a),y+r*sin(a)*.85);
    }
    c.closePath();c.fill();
    rect(x-3,y-2.5,6,5,'#140f18');
    if(wet){
      const dx=m.side*10,drop=max(4,level(m.section)-y);
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx,y-4,x+dx,Math.min(45,y+drop));
      c.lineWidth=1.5+min(2,m.flow*12);c.strokeStyle='#47e9ff';c.stroke();
      const u=(t*2+m.section*.31)%1;
      rect(x+dx*u*(2-u)-1,y-8*u*(1-u)+u*u*drop-1,2.5,2.5,'#f0ffff');
    }
  }
}
return {belt,courses,flood,section};
})();
