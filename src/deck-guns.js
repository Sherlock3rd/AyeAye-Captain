/* Each half-battery has two weapons on each of the two armed decks.
   Coordinates reference the centreline, with the bow towards positive X.
   Player X is measured in the deck model; the brig's origin is amidships. */
(function(root){
'use strict';
const positions=[
  {post:0,deck:0,x:248,enemy:-55,gunner:1,crew:0},
  {post:1,deck:0,x:340,enemy:55,gunner:3,crew:4},
  {post:2,deck:1,x:226,enemy:-82,gunner:0,crew:1},
  {post:3,deck:1,x:382,enemy:82,gunner:2,crew:3}
];
const ship=Object.freeze(positions.flatMap(p=>[-1,1].map(side=>Object.freeze({
  ...p,side,key:[p.deck,p.x,side].join('/'),z:side*(p.deck?14:24)
}))));
const row=(deck,side)=>ship.filter(g=>g.deck===deck&&g.side===side);
const find=(x,side)=>ship.find(g=>g.x===x&&g.side===side);
const battery=side=>ship.filter(g=>side==='both'||g.side===(side==='port'?-1:1));
// Stand aft of the forward bulkhead on the living deck. Measure the
// loading stroke to the inboard face, never to the exterior muzzle.
const playerPost=g=>({deck:g.deck,x:g.x===382?372:g.x,z:g.deck&&g.side<0?-11:g.z,gun:true});
function playerBreech(g,beam){
  return {x:g.x,y:g.deck?16:10,z:g.side*(beam-(g.deck?25.5:22))};
}
function playerMuzzle(g,beam){
  return {x:g.x,y:g.deck?-16.5:9.5,z:g.side*(beam+(g.deck?8:6.5))};
}
function enemyMuzzle(g){
  return {x:g.enemy,y:g.deck?-41.5:-8.5,z:g.side*(g.deck?52:51)};
}
// Ship-local coordinates. The carriage ends 29.5 units inboard of the
// muzzle. Stand another 5.5 units behind it, facing along the barrel.
const enemyGun=(id,side)=>ship.find(g=>g.gunner===id&&g.side===side);
function enemyStation(g,tip=enemyMuzzle(g),axis={x:0,z:g.side}){
  const r=35/Math.hypot(axis.x,axis.z);
  return {gunKey:g.key,deck:g.deck,x:tip.x-r*axis.x,z:tip.z-r*axis.z,heading:Math.atan2(axis.x,axis.z)};
}
function enemyReady(g,p,seat=enemyStation(g)){
  return !!p&&p.id===g.gunner&&p.node==='attack'&&!p.dead&&!p.injured&&p.hp>0&&!p.moving&&
    p.gunKey===g.key&&p.deck===g.deck&&Math.hypot(p.x-seat.x,p.z-seat.z)<=1&&
    Math.cos(p.heading-seat.heading)>.99;
}
// The simulation and effects sample exactly the same ocean-space parabola.
// A shot which sailed over its intended target keeps falling past t = 1.
function point(q,age){
  const u=age/q.duration;
  return {north:q.start.north+(q.end.north-q.start.north)*u,
    east:q.start.east+(q.end.east-q.start.east)*u,
    y:q.y0+(q.y-q.y0)*u+4*u*(1-u)*q.lift};
}
function surface(s,p){
  if(!root.DeckWaves)return -72;
  const a=s.heading*Math.PI/180,n=p.north-s.north,e=p.east-s.east;
  return root.DeckWaves.surface(s,310+n*Math.cos(a)+e*Math.sin(a),e*Math.cos(a)-n*Math.sin(a));
}
function waterContact(q,s,from,to){
  const apex=q.duration*(.5+(q.y-q.y0)/(8*q.lift));
  let low=Math.max(from,apex,0);
  // Never extend an impact decal to the nominal end of an overshooting shot.
  while(low<to){
    let high=Math.min(to,low+1/60);
    const end=point(q,high);
    if(end.y<=surface(s,end)){
      for(let k=0;k<10;k++){
        const mid=(low+high)*.5,p=point(q,mid);
        if(p.y>surface(s,p))low=mid;else high=mid;
      }
      const p=point(q,high);
      return {...p,at:high,y:surface(s,p)};
    }
    low=high;
  }
}
const api={row,ship,find,battery,playerPost,playerBreech,playerMuzzle,enemyMuzzle,enemyGun,enemyStation,enemyReady,point,surface,waterContact};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckGuns=api;
})(typeof window==='undefined'?globalThis:window);
