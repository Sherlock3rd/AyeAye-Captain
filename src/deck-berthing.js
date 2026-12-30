/* Parallel berthing and bow-first departure, checked against the same harbor solids. */
(function(root){
'use strict';
const G=root.DeckHarborGeometry||(typeof require==='function'&&require('./deck-harbor-geometry.js'));
const tau=Math.PI*2,mod=a=>(a%tau+tau)%tau;
function candidates(start,end,r){
 const dx=end.north-start.north,dy=end.east-start.east,d=Math.hypot(dx,dy)/r,theta=Math.atan2(dy,dx),a=mod(start.heading*Math.PI/180-theta),b=mod(end.heading*Math.PI/180-theta),sa=Math.sin(a),sb=Math.sin(b),ca=Math.cos(a),cb=Math.cos(b),cab=Math.cos(a-b),out=[];
 function add(types,t,p,q){if([t,p,q].every(Number.isFinite))out.push({types,lengths:[mod(t)*r,p*r,mod(q)*r],radius:r,start:{...start}});}
 let p2=2+d*d-2*cab+2*d*(sa-sb),v=Math.atan2(cb-ca,d+sa-sb);if(p2>=0)add('LSL',-a+v,Math.sqrt(p2),b-v);
 p2=2+d*d-2*cab+2*d*(sb-sa);v=Math.atan2(ca-cb,d-sa+sb);if(p2>=0)add('RSR',a-v,Math.sqrt(p2),-b+v);
 p2=-2+d*d+2*cab+2*d*(sa+sb);if(p2>=0){const p=Math.sqrt(p2);v=Math.atan2(-ca-cb,d+sa+sb)-Math.atan2(-2,p);add('LSR',-a+v,p,-b+v);}
 p2=d*d-2+2*cab-2*d*(sa+sb);if(p2>=0){const p=Math.sqrt(p2);v=Math.atan2(ca+cb,d-sa-sb)-Math.atan2(2,p);add('RSL',a-v,p,b-v);}
 return out;
}
function advance(p,type,length,r){const a=p.heading*Math.PI/180,k=type==='L'?1:type==='R'?-1:0,b=a+k*length/r;return {north:p.north+(k?(Math.sin(b)-Math.sin(a))*r/k:Math.cos(a)*length),east:p.east+(k?(Math.cos(a)-Math.cos(b))*r/k:Math.sin(a)*length),heading:mod(b)*180/Math.PI};}
function pose(path,distance){let p={...path.start};for(let i=0;i<3;i++){const step=Math.min(Math.max(0,distance),path.lengths[i]);p=advance(p,path.types[i],step,path.radius);distance-=step;}return p;}
// Check the swept hull, including turns in place. One degree sweeps the bow
// about three world units. The held ship never sails a loop around the quay.
function interpolate(leg,t){
 const {from,to,turn}=leg;
 if(t>=1)return {...to};
 return {north:from.north+(to.north-from.north)*t,east:from.east+(to.east-from.east)*t,heading:(from.heading+turn*t+360)%360};
}
function plan(start,end){
 const goal={north:end.north,east:end.east,heading:end.heading};
 if(G.shipHits(start).length||G.shipHits(goal).length)return null;
 function route(pivot){
  const aligned={...pivot,heading:goal.heading},legs=[];
  let from=start,total=0,duration=0;
  for(const to of [pivot,aligned,goal]){
   const distance=Math.hypot(to.north-from.north,to.east-from.east),turn=(to.heading-from.heading+540)%360-180;
   if(!distance&&!turn)continue;
   const seconds=distance ? .6+distance*.0096 : .2+Math.abs(turn)/150;
   const leg={from,to,turn,seconds},steps=Math.ceil(Math.max(distance/3,Math.abs(turn)));
   for(let i=1;i<=steps;i++)if(G.shipHits(interpolate(leg,i/steps)).length)return null;
   legs.push(leg);duration+=seconds;total+=distance;from=to;
  }
  return {legs,duration,total,goal};
 }
 // If the bow or stern would clip the pier during the pivot, slide just
 // offshore at the incoming heading before turning parallel to the quay.
 const direct=route(start);
 if(direct)return direct;
 const offshore=end.islandEast>end.east?-1:1;
 const clear={...start,east:end.east+offshore*100};
 // A vessel just inside the end of the pier must also clear its corner.
 return route(clear)||route({...clear,north:start.north+(start.north<end.north?-280:280)});
}
function arrival(path,elapsed){
 if(elapsed>=path.duration)return {...path.goal};
 for(const leg of path.legs){
  if(elapsed<leg.seconds){
   const t=elapsed/leg.seconds;
   return interpolate(leg,t*t*(3-2*t));
  }
  elapsed-=leg.seconds;
 }
 return {...path.goal};
}
function depart(start,port,target){
 // Stay under pilot control through the turn, until the entire hull is seaward
 // of every quay. The endpoint faces the selected voyage, never back at a berth.
 const side=port.id==='a'?1:-1,paths=[];
 for(const offset of [550,750,950]){
  const end={north:port.north+300,east:port.east+side*offset};
  end.heading=target?mod(Math.atan2(target.east-end.east,target.north-end.north))*180/Math.PI:0;
  for(const r of [160,240,340])for(const p of candidates(start,end,r)){p.total=p.lengths.reduce((a,b)=>a+b,0);paths.push(p);}
 }
 paths.sort((a,b)=>a.total-b.total);
 for(const p of paths){let safe=true;for(let d=0;d<=p.total+3;d+=3)if(G.shipHits(pose(p,Math.min(d,p.total)),8).length){safe=false;break;}if(safe)return p;}
 return null;
}
const api={plan,arrival,depart,pose,candidates};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckBerthing=api;
})(typeof window==='undefined'?globalThis:window);
