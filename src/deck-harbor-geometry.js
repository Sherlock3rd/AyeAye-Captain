/* Shared harbor solids and walkable surfaces. Coordinates are town-local. */
(function(root){
'use strict';
const W=root.DeckWorld||(typeof require==='function'&&require('./deck-world.js'));
const names={dock:'登船栈桥',board:'委托所',market:'补给集市',crew:'水手酒馆',yard:'修船工坊',story:'灯塔与传闻'};
const sites={
 a:{dock:[0,830],board:[-128,256],market:[174,205],crew:[-212,-10],yard:[279,36],story:[68,-146]},
 b:{dock:[0,530],board:[-103,228],market:[118,186],crew:[-174,33],yard:[204,9],story:[-31,-129]}
};
function places(id){return Object.fromEntries(Object.entries(sites[id]).map(([k,[x,z]])=>[k,{name:names[k],x,z}]))}
const locations=places('a');
const cache=new Map(),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function layout(id){
 if(cache.has(id))return cache.get(id);
 const port=W.ports.find(p=>p.id===id),shipZ=Math.abs(port.east-port.islandEast),quayZ=shipZ-220;
 const locations=places(id),east=id==='b';
 const nodes={ship:{x:0,z:shipZ},gangway:{x:0,z:shipZ-80},pier:{x:0,z:300},square:{x:0,z:100},...locations,dock:{...locations.dock,z:quayZ}};
 const edges=[['ship','gangway'],['gangway','dock'],['dock','pier'],['pier','promenade']];
 for(const id of ['board','market','crew','story','yard']){nodes[id+'Front']={x:nodes[id].x,z:nodes[id].z+70};edges.push([id==='board'?'boardTurn':id==='yard'?'yardTurn':id==='market'?'promenade':'square',id+'Front'],[id+'Front',id]);}
 nodes.boardTurn={x:0,z:310};edges.push(['pier','boardTurn']);
 nodes.promenade={x:0,z:240};
 nodes.yardBend=east?{x:57,z:28}:{x:91,z:41};
 nodes.yardTurn=east?{x:195,z:66}:{x:258,z:90};
 edges.push(['square','promenade'],['square','yardBend'],['yardBend','yardTurn']);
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
 const rockSites=east?[[-211,-199,58],[-146,-224,65],[85,-232,57],[224,-184,47]]:[[-356,-151,73],[-282,-233,87],[222,-236,57],[324,-165,68]];
 for(const [i,[x,z,r]]of rockSites.entries())add('ridge-'+i,'rock',x,z,r,r*.78,r*1.18,'#887955');
 const trees=east?[[-245,60],[-208,154],[-85,-121],[180,-113],[227,-96],[-92,-59],[248,100],[61,134],[-274,126],[-315,77],[292,103]]:
  [[-295,81],[-248,208],[-104,-179],[132,-144],[-298,-55],[289,168],[312,255],[-303,312],[-157,125],[118,-56],[213,-98],[-75,-53],[95,316],
   [-341,280],[-287,333],[-267,362],[-218,387],[256,360],[283,319],[326,306],[332,-78],[-413,143],[-384,223],[72,316]];
 for(const [i,[x,z]]of trees.entries())add('palm-'+i,'palm',x,z,13,13,65+i%4*9,'#886347');
 for(const [i,x,z]of [[0,-113,quayZ],[1,113,quayZ],[2,-99,385],[3,-130,385]])add('cargo-'+i,'cargo',x,z,24,24,25,'#a58054');
 for(const [i,x,z]of [[0,-55,142],[1,61,104],[2,-191,east?288:282],[3,18,410]])add('lamp-'+i,'lamp',x,z,6,6,58,'#5f513f');
 // Background districts occupy real foundations outside the service lanes.
 const blocks=east?[
  ['bastion',-248,-83,70,70,103],['gallery',-153,-124,100,67,67],
  ['palace',72,-120,96,73,94],['bastion',145,-158,44,44,95],
  ['gallery',230,153,78,61,65],['bastion',-178,211,46,46,71]
 ]:[
  ['village',-361,54,85,67,51],['village',-358,147,79,58,44],
  ['village',-305,235,80,61,53],['village',-257,-142,75,67,67],
  ['village',-111,-128,72,52,50],['village',-169,-198,72,62,47],
  ['village',201,-151,75,59,54],['village',388,84,71,63,41],
  ['village',363,191,77,60,56],['bastion',-350,-62,56,56,91]
 ];
 for(const [i,[kind,x,z,w,d,h]]of blocks.entries())add('district-'+i,kind,x,z,w,d,h);
 add('cargo-crane','crane',198,east?427:496,47,46,80);
 const stalls=east?[[-220,322,60],[-152,326,56],[128,315,62]]:
  [[-238,323,58],[137,353,57],[211,331,54]];
 for(const [i,[x,z,w]]of stalls.entries())add('stall-'+i,'stall',x,z,w,32,37);
 const racks=east?[[-231,372],[104,409],[-77,525]]:[[-610,817],[-309,760],[-172,760],[147,491],[-58,386]];
 for(const [i,[x,z]]of racks.entries())add('cask-'+i,'casks',x,z,24,18,21);
 if(east){
  add('mill-pool','pool',-88,-196,49,39,8);
  add('signal-post','signal',-275,413,58,58,103);
  add('sea-tower','bastion',285,286,60,60,78);
 }else{
  for(const sign of [-1,1])add('flag-post-'+sign,'post',43*sign,354,4.4,4.4,58,'#77452f');
  add('shore-boat','skiff',212,385,73,24,13);
  add('net-house','net',-279,459,79,17,45);
  add('fishers','hut',-373,487,70,54,45);
 }
 const gangwayLength=shipZ-quayZ;
 nodes.gangway.z=quayZ+26;
 const surfaces=[
  {id:'board-apron',x:-82,z:300,w:210,d:84,y:5},
  {id:'pier',x:0,z:(300+quayZ)/2,w:east?62:48,d:quayZ-300,y:5},
  {id:'quay',x:0,z:quayZ,w:330,d:54,y:5},
  {id:'finger',x:-72,z:385,w:160,d:39,y:5},
  {id:'east-jetty',x:103,z:east?427:496,w:180,d:44,y:5},
  {id:'crane-head',x:198,z:east?427:496,w:73,d:88,y:5},
  {id:'gangway',x:0,z:(shipZ+quayZ)/2,w:26,d:gangwayLength,y:5,gangway:true}
 ];
 if(east){
  // Staggered sea walls, a landing below the arcades and the watch post.
  surfaces.push(
   {id:'customs',x:20,z:316,w:388,d:73,y:5},
   {id:'signal-quay',x:-222,z:321,w:130,d:68,y:5},
   {id:'signal-pier',x:-257,z:381,w:78,d:100,y:5},
   {id:'watch-quay',x:249,z:290,w:111,d:78,y:5});
 }else{
  surfaces.push({id:'fleet-quay',x:-260,z:quayZ,w:850,d:54,y:5},
   {id:'dock-plaza',x:-240,z:quayZ-56,w:170,d:58,y:5},
   {id:'gangway--520',x:-520,z:(shipZ+quayZ)/2,w:26,d:gangwayLength,y:5,gangway:true},
   {id:'fishers-wharf',x:-276,z:481,w:130,d:68,y:5},
   {id:'fishers-hut',x:-371,z:484,w:84,d:77,y:5},
   {id:'fishers-pier',x:-314,z:548,w:26,d:100,y:5});
 }
 if(!east){
  const plaza=surfaces.find(s=>s.id==='dock-plaza');
  nodes.dockPlaza={x:plaza.x,z:plaza.z};
  nodes.quayPass={x:plaza.x,z:quayZ+24};
 }
 const value={locations,nodes,edges,solids,surfaces,shipZ,quayZ};cache.set(id,value);return value;
}
// Use the same occupied berths for ships and ramps, including a return to port A.
function berths(port,offset,id,paired){
 if(!port)return [];
 const west=port==='a',x=west&&offset===-520?-520:0;
 const rows=[{port,x,id,active:true}];
 if(west&&paired)rows.push({port,x:x===0?-520:0,id:id==='cutter2'?'nemesis':'cutter2',active:false});
 return rows;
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
// A small cutter can pass closer to a foundation than the flagship.
// Half keel and beam include the overhang of each hull above the water.
const hulls={nemesis:[181,60],brig8:[135,51],cutter2:[75,37],raider:[126,43]};
const lightHull=(p,foe=false)=>foe?hulls.raider:hulls[p.shipId]||hulls.nemesis;
// Capsule against the exact dock rectangles; islands/reefs use their safe envelopes.
function shipHits(p,margin=0,lights=lightHull(p)){
 const a=(p.heading||0)*Math.PI/180,c=Math.cos(a),s=Math.sin(a),hits=[];
 for(const rock of W.obstacles(p)){
  const n=rock.north-p.north,e=rock.east-p.east,limit=rock.r+241+margin;
  if(Math.abs(n)>limit||Math.abs(e)>limit)continue;
  const x=n*c+e*s,z=e*c-n*s,[l,r]=rock.kind==='lighthouse'?lights:hulls.nemesis;
  if(Math.hypot(x-clamp(x,-l,l),z)<rock.r+r+margin)hits.push(rock.id);
 }
 for(const port of W.ports){if(W.dist(p,port)>1600)continue;for(const box of layout(port.id).surfaces.filter(s=>!s.gangway)){
  // Dense longitudinal capsule samples conservatively cover the hull centreline.
  for(let x=-181;x<=181;x+=9.05){const q=local(port,{north:p.north+x*c,east:p.east+x*s});if(rectDistance(q,box)<61+margin){hits.push(port.id+'/'+box.id);break;}}
 }}return hits;
}
const api={locations,layout,berths,local,world,rectDistance,walkable,move,shipHits,lightHull};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckHarborGeometry=api;
})(typeof window==='undefined'?globalThis:window);
