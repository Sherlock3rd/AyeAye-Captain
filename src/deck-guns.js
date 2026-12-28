/* Each half-battery has two weapons on each of the two armed decks.
   Coordinates reference the centreline, with the bow towards positive X.
   Player X is measured in the deck model; the brig's origin is amidships. */
(function(root){
'use strict';
const positions=[
  {post:0,deck:0,x:248,enemy:-55,crew:0},
  {post:1,deck:0,x:340,enemy:55,crew:4},
  {post:2,deck:1,x:226,enemy:-82,crew:1},
  {post:3,deck:1,x:382,enemy:82,crew:3}
];
const ship=Object.freeze(positions.flatMap(p=>[-1,1].map(side=>Object.freeze({
  ...p,side,key:[p.deck,p.x,side].join('/'),z:side*(p.deck?14:24)
}))));
const row=(deck,side)=>ship.filter(g=>g.deck===deck&&g.side===side);
const find=(x,side)=>ship.find(g=>g.x===x&&g.side===side);
const battery=side=>ship.filter(g=>side==='both'||g.side===(side==='port'?-1:1));
function playerMuzzle(g,beam){
  return {x:g.x,y:g.deck?-16.5:9.5,z:g.side*(beam+(g.deck?8:6.5))};
}
function enemyMuzzle(g){
  return {x:g.enemy,y:g.deck?-41.5:-8.5,z:g.side*(g.deck?52:51)};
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
const api={row,ship,find,battery,playerMuzzle,enemyMuzzle,point,surface,waterContact};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckGuns=api;
})(typeof window==='undefined'?globalThis:window);
