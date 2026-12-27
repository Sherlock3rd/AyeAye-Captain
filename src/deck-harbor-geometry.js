/* Shared harbor solids and walkable surfaces. Coordinates are town-local. */
(function(root){
'use strict';
const W=root.DeckWorld||(typeof require==='function'&&require('./deck-world.js'));
const locations={dock:{name:'登船栈桥',x:0,z:530},board:{name:'委托所',x:-100,z:240},market:{name:'补给集市',x:145,z:170},crew:{name:'水手酒馆',x:-150,z:-30},yard:{name:'修船工坊',x:235,z:40},story:{name:'灯塔与传闻',x:100,z:-140}};
const cache=new Map(),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function layout(id){
 if(cache.has(id))return cache.get(id);
 const port=W.ports.find(p=>p.id===id),shipZ=Math.abs(port.east-port.islandEast),quayZ=shipZ-220;
 const nodes={ship:{x:0,z:shipZ},gangway:{x:0,z:shipZ-80},pier:{x:0,z:300},square:{x:0,z:100},...locations,dock:{...locations.dock,z:quayZ}};
 const edges=[['ship','gangway'],['gangway','dock'],['dock','pier'],['pier','promenade']];
 for(const id of ['board','market','crew','story','yard']){nodes[id+'Front']={x:nodes[id].x,z:nodes[id].z+70};edges.push([id==='board'?'boardTurn':id==='yard'?'yardTurn':id==='market'?'promenade':'square',id+'Front'],[id+'Front',id]);}
 nodes.boardTurn={x:0,z:310};edges.push(['pier','boardTurn']);
 nodes.promenade={x:0,z:240};nodes.yardBend={x:60,z:30};nodes.yardTurn={x:210,z:80};edges.push(['square','promenade'],['square','yardBend'],['yardBend','yardTurn']);
 const solids=[],add=(id,kind,x,z,w,d,h,color)=>solids.push({id,kind,x,z,w,d,h,color});
 for(const [id,q]of Object.entries(locations))if(id!=='dock')add(id,id==='story'?'tower':'house',q.x,q.z-44,id==='crew'?106:id==='yard'?112:id==='story'?60:82,id==='story'?60:70,id==='story'?154:id==='crew'?105:85);
 for(const b of solids.filter(s=>['house','tower'].includes(s.kind))){
  nodes[b.id+'Inside']={x:b.x,z:b.z+19};edges.push([b.id,b.id+'Inside']);
  b.colliders=[{x:b.x,z:b.z-33,w:b.w,d:4},{x:b.x-b.w/2+2,z:b.z,w:4,d:70},{x:b.x+b.w/2-2,z:b.z,w:4,d:70},...[-1,1].map(side=>({x:b.x+side*(b.w/4+6),z:b.z+33,w:b.w/2-12,d:4}))];
  const furniture=b.id==='crew'?[[-22,0,26,17],[22,5,26,17],[18,-23,50,12],[-26,-26,25,9],[33,21,20,17]]:b.id==='board'?[[0,-2,44,16],[-25,-25,25,9],[-22,13,12,12]]:b.id==='story'?[[0,-5,26,16]]:b.id==='market'?[[0,-4,52,18],[-24,-25,25,9],[20,-25,25,9],[-24,20,18,15],[24,20,18,15]]:[[10,-3,63,20],[-32,-26,25,9],[-44,0,9,52],[38,20,13,12]];
  b.colliders.push(...furniture.map(([x,z,w,d])=>({x:b.x+x,z:b.z+z,w,d})));
 }
 for(const b of [...solids].filter(s=>s.kind==='house'))for(const sign of [-1,1])add(b.id+'-post-'+sign,'post',b.x+sign*b.w/2,locations[b.id].z+12,3,3,34,'#70583f');
 // Rocks, trees and cargo deliberately leave the service paths and foundations clear.
 for(let i=0;i<7;i++)add('ridge-'+i,'rock',-180+i*60,-270,42,34,32+i%3*6,'#7f8a77');
 for(const [i,x,z]of [[0,-250,50],[1,-240,190],[2,-70,-200],[3,210,-150],[4,-270,-80]])add('palm-'+i,'palm',x,z,12,12,65,'#886347');
 for(const [i,x,z]of [[0,-100,quayZ],[1,100,quayZ],[2,-190,385],[3,-225,385]])add('cargo-'+i,'cargo',x,z,24,24,25,'#a58054');
 for(const [i,x,z]of [[0,-55,120],[1,55,80],[2,-150,240],[3,18,410]])add('lamp-'+i,'lamp',x,z,6,6,58,'#5f513f');
 const gangwayLength=shipZ-quayZ;
 nodes.gangway.z=quayZ+26;
 const surfaces=[{id:'board-apron',x:-65,z:300,w:180,d:84,y:5},{id:'pier',x:0,z:(300+quayZ)/2,w:44,d:quayZ-300,y:5}, {id:'quay',x:0,z:quayZ,w:330,d:54,y:5},{id:'finger',x:-72,z:385,w:145,d:30,y:5},{id:'gangway',x:0,z:(shipZ+quayZ)/2,w:26,d:gangwayLength,y:5,gangway:true}];
 if(id==='a'){surfaces.push({id:'fleet-quay',x:-650,z:quayZ,w:1000,d:54,y:5});surfaces.push(...[-520,-1040].map(x=>({id:'gangway-'+x,x,z:(shipZ+quayZ)/2,w:26,d:gangwayLength,y:5,gangway:true})));}
 const value={nodes,edges,solids,surfaces,shipZ,quayZ};cache.set(id,value);return value;
}
function local(port,p){const sign=port.id==='b'?-1:1;return {x:(p.north-port.islandNorth)*sign,z:(p.east-port.islandEast)*sign};}
function world(port,p){const sign=port.id==='b'?-1:1;return {north:port.islandNorth+p.x*sign,east:port.islandEast+p.z*sign};}
function rectDistance(p,r){return Math.hypot(Math.max(0,Math.abs(p.x-r.x)-r.w/2),Math.max(0,Math.abs(p.z-r.z)-r.d/2));}
function walkable(id,p,radius=7){
 const l=layout(id),island=W.islands.find(i=>i.port===id);
 const supported=W.ground(island,p.x,p.z)>=1.49||l.surfaces.some(s=>Math.abs(p.x-s.x)<=s.w/2-radius&&Math.abs(p.z-s.z)<=s.d/2+radius);
 return supported&&!l.solids.some(s=>(s.colliders||[s]).some(box=>rectDistance(p,box)<radius));
}
function move(id,from,to,radius=7){
 const d=Math.hypot(to.x-from.x,to.z-from.z),n=Math.max(1,Math.ceil(d/3));let p={x:from.x,z:from.z};
 for(let k=1;k<=n;k++){const next={x:from.x+(to.x-from.x)*k/n,z:from.z+(to.z-from.z)*k/n};if(!walkable(id,next,radius))break;p=next;}return p;
}
// Capsule against the exact dock rectangles; islands/reefs use their safe envelopes.
function shipHits(p,margin=0){
 const a=(p.heading||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),hits=[];
 for(const rock of W.obstacles()){
  const n=rock.north-p.north,e=rock.east-p.east,x=n*c+e*s,z=e*c-n*s;
  if(Math.hypot(x-clamp(x,-181,181),z)<rock.r+60+margin)hits.push(rock.id);
 }
 for(const port of W.ports){if(W.dist(p,port)>1600)continue;for(const box of layout(port.id).surfaces.filter(s=>!s.gangway)){
  // Dense longitudinal capsule samples conservatively cover the hull centreline.
  for(let x=-181;x<=181;x+=9.05){const q=local(port,{north:p.north+x*c,east:p.east+x*s});if(rectDistance(q,box)<61+margin){hits.push(port.id+'/'+box.id);break;}}
 }}return hits;
}
const api={locations,layout,local,world,rectDistance,walkable,move,shipHits};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckHarborGeometry=api;
})(typeof window==='undefined'?globalThis:window);
