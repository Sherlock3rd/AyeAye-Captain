/* Persistent world-space foam, reprojected once into the current ship view. */
window.DeckWake=function(scene){
 const T=THREE,max=13*2*100*6,positions=new Float32Array(max*3),colors=new Float32Array(max*4),geometry=new T.BufferGeometry(),tracks=new Map();
 geometry.setAttribute('position',new T.BufferAttribute(positions,3));geometry.setAttribute('color',new T.BufferAttribute(colors,4));
 const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.82,depthWrite:false,depthTest:true}));mesh.name='All-vessel bow wash and trailing foam';mesh.renderOrder=1;mesh.frustumCulled=false;scene.add(mesh);
 function draw(s,inspect){mesh.visible=!inspect;let count=0;const ships=[{...s,id:'player',own:true},...(s.trafficWakes||[])],seen=new Set(),now=s.time;
  for(const [index,ship]of ships.slice(0,13).entries()){
   const id=ship.id??'traffic-'+index;seen.add(id);let history=tracks.get(id);if(!history)tracks.set(id,history=[]);
   const small=ship.own&&s.shipId==='cutter2',stern=small?101:ship.own?166*(s.shipScale?.[0]||1):157,width=small?30:ship.own?43*(s.shipScale?.[2]||1):38,a=ship.heading*Math.PI/180;
   const p={north:ship.north-stern*Math.cos(a),east:ship.east-stern*Math.sin(a),heading:a,time:now,width,speed:Math.min(1,(ship.speed||0)/7)};
   let last=history.at(-1);if(last&&(now<last.time||Math.hypot(p.north-last.north,p.east-last.east)>1200)){history.length=0;last=null;}
   if(ship.speed>.3&&(!last||Math.hypot(p.north-last.north,p.east-last.east)>5))history.push(p);
   while(history.length&&(now-history[0].time>12||history.length>100))history.shift();
   const point=(q,side,edge)=>{const age=Math.max(0,now-q.time),spread=side*(q.width+age*(5+q.speed*5))+edge*(2+q.speed*2),n=q.north-Math.sin(q.heading)*spread-s.north,e=q.east+Math.cos(q.heading)*spread-s.east,b=s.heading*Math.PI/180,X=310+n*Math.cos(b)+e*Math.sin(b),Z=e*Math.cos(b)-n*Math.sin(b);return [X,DeckWaves.surface(s,X,Z)+2.8,Z];};
   for(let i=1;i<history.length;i++)for(const side of [-1,1]){const p=history[i-1],q=history[i],fade=Math.max(0,1-(now-p.time)/12),A=point(p,side,-1),B=point(q,side,-1),C=point(q,side,1),D=point(p,side,1);for(const v of [A,B,C,A,C,D]){positions.set(v,count*3);colors.set([.56,.86,.9,fade],count*4);count++;}}
  }
  for(const id of tracks.keys())if(!seen.has(id))tracks.delete(id);
  geometry.setDrawRange(0,count);geometry.attributes.position.needsUpdate=true;geometry.attributes.color.needsUpdate=true;
 }
 return {mesh,draw,tracks};
};
