/* A few silver fish break the surface near the anchored floats. All
 * movement is in the fishing ground's local axes, on the sea clock. */
(function(root){
'use strict';
const {sin,cos,PI,atan2,floor,min,max}=Math;
const period=5.85;
const marks=[
 // x, z, takeoff, length, height, flight, bearing, size
 [-124,-22,0,87,38,1.15,-.34,.95],
 [-74,-47,.49,72,31,1.04,-.23,.76],
 [82,42,2.16,98,42,1.22,2.71,1],
 [8,-103,3.99,79,34,1.11,.54,.88]
];
function sample(id,time){
 const [x,z,delay,span,height,flight,heading,size]=marks[id];
 const round=floor((time-delay)/period),age=time-delay-round*period;
 const yaw=heading+(round%2?PI:0)+.12*sin(4.1*round+id),t=age/flight;
 const cx=x+18*sin(round*1.6+id),cz=z+11*cos(round*4+id);
 const arc=height*(1+.083*sin(7*round+id*3));
 const along=(max(0,min(1,t))-.5)*span;
 const dunk=t>1?age-flight:age;
 const jump=t<=1;
 return {x:cx+along*cos(yaw),z:cz-along*sin(yaw),h:jump?4*t*(1-t)*arc:0,yaw,
  startX:cx-.5*span*cos(yaw),startZ:cz+.5*span*sin(yaw),
  endX:cx+.5*span*cos(yaw),endZ:cz-.5*span*sin(yaw),
  angle:atan2(4*arc*(1-2*t),span),beat:sin(age*22+id*3.2)*.54,size,jump,dunk};
}
function create(site){return root.DeckMarine.leaps(site,marks.length,sample);}
const landing=id=>marks[id][2]+marks[id][5];
const api={sample,period,landing,count:marks.length,create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckFishLeaps=api;
})(typeof window==='undefined'?globalThis:window);
