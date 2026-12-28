/* Both fleets sample their own water footprint with the player's response model. */
(function(root){
'use strict';
const DeckWaves=root.DeckWaves||(typeof require==='function'&&require('./deck-waves.js'));
function vesselPose(s,ship,previous={},dt=.016){
 const a=(ship.heading-s.heading)*Math.PI/180,b=s.heading*Math.PI/180,n=ship.north-s.north,e=ship.east-s.east,cx=310+n*Math.cos(b)+e*Math.sin(b),cz=e*Math.cos(b)-n*Math.sin(b);
 let sum=0,across=0,along=0;
 for(let j=-2;j<=2;j++){
  const height=z=>DeckWaves.surface(s,cx+j*66*Math.cos(a)-z*Math.sin(a),cz+j*66*Math.sin(a)+z*Math.cos(a))+72;
  const port=height(-35),starboard=height(35);sum+=port+starboard;across+=port-starboard;along+=j*(port+starboard);
 }
 const goal={heave:(7.95+(s.packet||0)*13)*Math.tanh(sum/92),roll:(.139+.056*(s.cross||0))*Math.tanh(across/54),pitch:(.0395+.061*(s.packet||0))*Math.tanh(along/108)},k=1-Math.exp(-Math.max(0,dt)*2.35);
 for(const key of ['heave','roll','pitch'])previous[key]=(previous[key]??goal[key])+(goal[key]-(previous[key]??goal[key]))*k;
 return previous;
}
if(typeof module!=='undefined'&&module.exports)module.exports=vesselPose;else root.DeckVesselPose=vesselPose;
})(typeof window==='undefined'?globalThis:window);
