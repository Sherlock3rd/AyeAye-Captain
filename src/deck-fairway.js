/* Distances, orders and pins refer to the same surveyed track. The
   parameter used by callers is a fraction of miles sailed along the track. */
(function(root){
'use strict';
const clamp=t=>Math.min(1,Math.max(0,t));
const distance=(a,b)=>Math.hypot(a.north-b.north,a.east-b.east);
function line(a,b,t,side=0){
 const dn=b.north-a.north,de=b.east-a.east,k=side/(Math.hypot(dn,de)||1);
 return {north:a.north+t*dn-k*de,east:a.east+t*de+k*dn};
}
function path(points){
 const edges=[];
 let length=0;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],dn=b.north-a.north,de=b.east-a.east,d=Math.hypot(dn,de);
  if(d<1e-7)continue;
  edges.push({a,b,d,dn,de,start:length});length+=d;
 }
 function at(t,side=0){
  if(!length)return {...points[0]};
  const s=clamp(t)*length;
  let lo=0,hi=edges.length;
  while(hi-lo>1){
   const mid=(lo+hi)>>1;
   if(edges[mid].start>s)hi=mid;else lo=mid;
  }
  const e=edges[lo];
  return line(e.a,e.b,(s-e.start)/e.d,side);
 }
 function nearest(p){
  let sq=Infinity,best=0,side=0;
  for(let i=0;i<edges.length;i++){
   const {a,dn,de,d,start}=edges[i],n=p.north-a.north,e=p.east-a.east;
   const t=clamp((n*dn+e*de)/(d*d)),r=(n-t*dn)**2+(e-t*de)**2;
   if(r<sq){sq=r;best=start+t*d;side=(e*dn-n*de)/d;}
  }
  return {t:length?best/length:0,side,gap:length?Math.sqrt(sq):distance(p,points[0])};
 }
 return {points,length,at,nearest};
}
function chart(a,b,[bow,swing,third=0,skew=0]){
 const pts=[];
 for(let i=0;i<=80;i++){
  const t=i/80,u=(t+skew*.01*t*(1-t))*Math.PI;
  pts.push(line(a,b,t,bow*Math.sin(u)+swing*Math.sin(2*u)+third*Math.sin(3*u)));
 }
 return path(pts);
}
// A stop is a short excursion from the main track. Blend the two end
// offsets when stops are close together, or rejoin the channel in between.
function excursion(track,a,b){
 const start=track.nearest(a),end=track.nearest(b);
 const span=Math.abs(end.t-start.t)*track.length;
 const points=[{north:a.north,east:a.east}];
 const count=Math.ceil(span/320),reach=Math.min(span,4400);
 for(let i=1;i<count;i++){
  const t=i/count;
  const side=start.side*clamp(1-span*t/reach)+end.side*clamp(1-span*(1-t)/reach);
  points.push(track.at(start.t+(end.t-start.t)*t,side));
 }
 points.push({north:b.north,east:b.east});
 return path(points);
}
const api={path,line,chart,excursion};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckFairway=api;
})(typeof window==='undefined'?globalThis:window);
