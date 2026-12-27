/* Forward-only bounded-curvature harbor pilot. Every sampled hull pose is checked. */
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
function pose(path,distance){if(path.parts){for(const part of path.parts){if(distance<=part.total)return pose(part,distance);distance-=part.total;}return pose(path.parts.at(-1),path.parts.at(-1).total);}let p={...path.start};for(let i=0;i<3;i++){const step=Math.min(Math.max(0,distance),path.lengths[i]);p=advance(p,path.types[i],step,path.radius);distance-=step;}return p;}
function plan(start,end){
 if(Math.hypot(start.north-end.north,start.east-end.east)<.05&&Math.abs(Math.atan2(Math.sin(start.heading*Math.PI/180),Math.cos(start.heading*Math.PI/180)))<.001)return {start:{...start},types:'SSS',lengths:[0,0,0],radius:160,total:0};
 const straight=(start,total)=>({start,types:'SSS',lengths:[total,0,0],radius:160,total});
 const paths=[160,240,340,480].flatMap(r=>candidates(start,end,r));for(const p of paths)p.total=p.lengths.reduce((a,b)=>a+b,0);
 const staging={...end,north:end.north-650};
 for(const prefix of [0,200,400,700]){const first=straight({...start},prefix),from=pose(first,prefix);for(const middle of [160,240,340].flatMap(r=>candidates(from,staging,r))){middle.total=middle.lengths.reduce((a,b)=>a+b,0);paths.push({parts:[first,middle,straight(staging,650)],total:prefix+middle.total+650});}}
 // Wide three-berth quays require the turn to stay on the seaward side.
 for(const prefix of [0,400,800,1800,2500])for(const distance of [2100,2600])for(const radius of [160,240]){
  const sign=end.east>0?-1:1,way={north:end.north-distance,east:end.east+sign*900,heading:180},staging={...end,north:end.north-2100},lead=straight({...start},prefix);
  for(const first of candidates(pose(lead,prefix),way,radius))for(const second of candidates(way,staging,radius)){
   first.total=first.lengths.reduce((a,b)=>a+b,0);second.total=second.lengths.reduce((a,b)=>a+b,0);const last=straight(staging,2100);paths.push({parts:[lead,first,second,last],total:prefix+first.total+second.total+2100});
  }
 }
 paths.sort((a,b)=>a.total-b.total);
 for(const p of paths){let safe=true;for(let d=0;d<=p.total+3;d+=3){if(G.shipHits(pose(p,Math.min(d,p.total)),2).length){safe=false;break;}}if(safe)return p;}return null;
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
const api={plan,depart,pose,candidates};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckBerthing=api;
})(typeof window==='undefined'?globalThis:window);
