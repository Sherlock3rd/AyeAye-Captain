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
const api={row,ship,find,battery,playerMuzzle,enemyMuzzle};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckGuns=api;
})(typeof window==='undefined'?globalThis:window);
