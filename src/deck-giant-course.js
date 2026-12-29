/* Constant-curvature paths in the plane of the water. Heading is the
 * tangent, measured from the bow towards the starboard beam. A run is
 * described by signed curvature and distance, never by Euler keyframes. */
(function(root){
'use strict';
const {abs,min,max,cos,sin,PI,hypot,atan2,asin,sqrt}=Math;
const wrap=a=>atan2(sin(a),cos(a));
const positive=a=>{const t=wrap(a);return t< -1e-7?t+2*PI:max(0,t);};
const radius=305;
function step(p,d,k=0){
 const angle=p.angle+k*d,h=k*d/2,span=abs(h)<1e-6?d:d*sin(h)/h;
 return {x:p.x+span*cos(p.angle+h),z:p.z+span*sin(p.angle+h),angle,curvature:k};
}
const straight=length=>({length,k:0});
const bend=(dir,r,angle)=>({length:abs(angle)*r,k:dir/r});
function path(from,segments){
 let p=from,length=0;const legs=[];
 for(const leg of segments){
  if(leg.length<1e-6)continue;
  legs.push({...leg,start:length,p});length+=leg.length;
  p=step(p,leg.length,leg.k);
 }
 return {from,to:p,legs,length};
}
function approach(to,segments){
 let p=to;
 for(let i=segments.length-1;i>=0;i--)p=step(p,-segments[i].length,segments[i].k);
 return path(p,segments);
}
// Evaluate by distance, including linear continuation behind either end.
// The lag of each vertebra is derived from the same curve as the head.
function at(route,d){
 if(d<=0)return step(route.from,d);
 for(const l of route.legs)if(d<=l.start+l.length)return step(l.p,d-l.start,l.k);
 return step(route.to,d-route.length);
}
function sample(route,d){
 const p=at(route,d);
 p.distance=d;
 return p;
}
function centre(p,r){
 return {x:p.x-r*sin(p.angle),z:p.z+r*cos(p.angle)};
}
// Try exterior and interior common tangents of the departure/arrival
// circles. This preserves the tangent at both joins even across +/- pi.
function join(from,to,r=radius,score=q=>q.length){
 let best=null,cost=Infinity;
 for(const a of [-1,1])for(const b of [-1,1]){
  const c=centre(from,r*a),f=centre(to,r*b);
  const x=f.x-c.x,z=f.z-c.z,d=hypot(x,z),h=(b-a)*r;
  if(d<abs(h)-1e-6)continue;
  const t=d<1e-6?to.angle:atan2(z,x)-asin(max(-1,min(1,h/d)));
  const line=sqrt(max(0,d*d-h*h));
  const route=path(from,[bend(a,r,positive(a*(t-from.angle))),straight(line),bend(b,r,positive(b*(to.angle-t)))]);
  const value=score(route);
  if(value<cost){cost=value;best=route;}
 }
 return best;
}
// Monotone cubic distance law with specified entry and exit speeds.
// Units of v0 and v1 are world units per second.
function travel(route,t,seconds,v0,v1){
 const u=min(1,max(0,t/seconds)),u2=u*u;
 return sample(route,route.length*u2*(3-2*u)+seconds*u*(1-u)*(v0*(1-u)-v1*u));
}
const api={step,straight,bend,path,approach,at,sample,join,wrap,radius,travel};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckGiantCourse=api;
})(typeof window==='undefined'?globalThis:window);
