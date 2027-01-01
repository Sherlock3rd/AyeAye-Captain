/* Waterline offsets are measured from the centre of rotation at x=310.
 * Cutter planking, the sea shader, bow spray and tracks share these stations. */
(function(root){
'use strict';
const {abs,max,min,round}=Math;
const stations=[[-108,20],[-94,30],[-68,35],[-34,37],[26,37],[57,34],[76,27],[93,17],[108,4],[112,0]];
function breadth(x){
 for(let i=1;i<stations.length;i++){
  const [a,u]=stations[i-1],[b,v]=stations[i];
  if(x<=b)return u+(v-u)*(x-a)/(b-a);
 }
 return 0;
}
function cutter(y){
 const draft=min(1,max(0,(-y-42)/49)),keel=draft*draft;
 const aft=-106+round(26*keel),bow=111-round(31*keel);
 function beam(x){
  if(x<aft||x>bow)return 0;
  return max(0,min(breadth(x)-21*keel,(bow-x)*.84+1,23+(x-aft)*.61-10*keel));
 }
 return {aft,bow,beam};
}
const raiderBeam=x=>max(1,min(40,(172-x)*.68,30+(x+157)*.23));
function raider(y){
 const d=max(0,(-y-45)/58)**2;
 return {aft:-157+d*45,bow:170-d*31,beam:x=>max(0,raiderBeam(x)-d*23)};
}
// Height from the quay surface to the open deck. Scale larger hulls
// about the same -50 pivot as the renderer. The cutter has its own deck.
function gangwayDrop(shipId){
 const sy=(root.DeckShips||require('./deck-ships.js')).byId(shipId)?.scale[1]??1;
 return (shipId==='cutter2'?46:5+50*(1-sy))-(root.DeckWaves||require('./deck-waves.js')).liftFor(shipId);
}
const profiles=new Map();
function profile(ship,foe=false){
 // A PvP contact has the exact same hull as the observer, regardless of
 // which captain is local. Patrols and the smaller encounter brig do not.
 const type=foe&&ship.kind!=='player'?'raider':ship.shipId||'nemesis';
 const sx=ship.shipScale?.[0]||1,sy=ship.shipScale?.[1]||1,sz=ship.shipScale?.[2]||1;
 const key=type==='raider'||type==='cutter2'?type:type+'-'+sx+'-'+sy+'-'+sz;
 if(profiles.has(key))return profiles.get(key);
 let water;
 const line=(root.DeckWaves||require('./deck-waves.js')).waterlineFor(type);
 if(type==='raider')water=raider(line);
 else if(type==='cutter2')water=cutter(line);
 else{
  const layer=root.StackShip.slice(-50+(line+50)/sy);
  water={aft:(layer.aft-310)*sx,bow:(layer.bow-310)*sx,beam:x=>layer.beam(310+x/sx)*sz};
 }
 const width=water.beam(0),length=water.bow-water.aft;
 const spec={...water,type,width,length,scale:length/356,stern:water.beam(water.aft+4),spacing:max(3.5,length/62)};
 profiles.set(key,spec);return spec;
}
// All layers read actual knots, including while coasting with furled sails.
// Keep headroom above cruise for a fast hull or a following gust.
function wakePower(speed){
 if(!(speed>0))return 0;
 const cruise=root.DeckMotion?.CRUISE??root.DeckTactics?.ownMax??require('./deck-motion.js').CRUISE;
 // Displaced water is subtle at steerage speed. Leave room for the bow
 // to pile up a much heavier crest between cruise and a full-sail run.
 const u=speed/cruise;
 return u<=1?u*(.5+.4*u):.9+.45*(1-Math.exp(-2.85*(u-1)));
}
function wash(ship){
 return wakePower(ship.speed)*(ship.wake??1)*max(0,1-3*(ship.sink||0));
}
const api={profile,cutter,raider,raiderBeam,wakePower,wash,gangwayDrop};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckWaterline=api;
})(typeof window==='undefined'?globalThis:window);
