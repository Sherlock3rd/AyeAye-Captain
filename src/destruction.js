/* Deterministic structural graph. Rendering and transient debris are separate. */
(function(root){
'use strict';
const stations=[[-17,3.6],[-14,4.8],[-9,5.65],[-2,5.8],[6,5.1],[12,3.3],[16,1.2],[18,0]];
const masts=[{x:9,section:4},{x:-1,section:3},{x:-11,section:1}];
const defs=[];
for(let i=0;i<7;i++){
 const x=(stations[i][0]+stations[i+1][0])/2,w=(stations[i][1]+stations[i+1][1])/2;
 for(const side of [-1,1])defs.push({id:`h${i}_${side}`,kind:'hull',section:i,x,y:1.5,z:side*w,max:24});
 defs.push({id:`d${i}`,kind:'deck',section:i,x,y:3.2,z:0,max:55});
}
masts.forEach((m,i)=>defs.push({id:`m${i}`,kind:'mast',section:m.section,x:m.x,y:9,z:0,max:32}));
const fresh=()=>({version:1,revision:0,parts:Object.fromEntries(defs.map(p=>[p.id,{hp:p.max,detached:false}]))});
function sectionAt(x){if(x<=stations[0][0])return 0;if(x>=stations[7][0])return 6;return stations.findIndex((p,i)=>i<7&&x>=p[0]&&x<stations[i+1][0]);}
function settle(s){
 for(const p of defs)if(s.parts[p.id].hp<=0)s.parts[p.id].detached=true;
 for(let i=0;i<7;i++)if(s.parts[`h${i}_-1`].detached&&s.parts[`h${i}_1`].detached)s.parts[`d${i}`].hp=0;
 for(const p of defs)if(s.parts[p.id].hp<=0)s.parts[p.id].detached=true;
 const connected=new Set(),queue=s.parts.d3.detached?[]:[3];
 while(queue.length){const i=queue.pop();if(connected.has(i)||i<0||i>6||s.parts[`d${i}`].detached)continue;connected.add(i);queue.push(i-1,i+1);}
 for(const p of defs)if(!connected.has(p.section)){s.parts[p.id].hp=0;s.parts[p.id].detached=true;}
 return s;
}
function hit(s,id,energy){
 const target=s.parts[id];if(!target||!Number.isFinite(energy)||energy<=0||target.detached)return [];
 const before=new Set(defs.filter(p=>s.parts[p.id].detached).map(p=>p.id));
 target.hp=Math.max(0,target.hp-energy);settle(s);s.revision++;
 return defs.filter(p=>s.parts[p.id].detached&&!before.has(p.id)).map(p=>p.id);
}
function validate(s){
 if(!s||s.version!==1||!Number.isInteger(s.revision)||s.revision<0||s.revision>1e9||!s.parts||Object.keys(s.parts).length!==defs.length)throw Error('存档结构数据无效');
 for(const p of defs){const v=s.parts[p.id];if(!v||!Number.isFinite(v.hp)||v.hp<0||v.hp>p.max||typeof v.detached!=='boolean'||v.detached!== (v.hp===0))throw Error('存档部件数据无效');}
 const copy=JSON.parse(JSON.stringify(s));settle(copy);if(JSON.stringify(copy)!==JSON.stringify(s))throw Error('存档支撑关系无效');
 return s;
}
function stats(s){return{broken:defs.filter(p=>s.parts[p.id].detached).length,masts:masts.filter((_,i)=>s.parts[`m${i}`].detached).length,breaches:defs.filter(p=>p.kind==='hull'&&s.parts[p.id].detached).length};}
// Fixed-step gravity, drag, water contact and bounded buoyancy for detached bodies.
// Bounding spheres approximate inter-body contacts; this is not a full rigid-body engine.
function integrate(b,dt,time){
 b.age+=dt;const water=Math.sin(b.x*.2+time*.9)*.35+Math.sin(b.z*.28+time*1.2)*.2;
 const depth=water+b.radius*.25-b.y,wet=depth>0;
 b.vy+=(-9.81+(wet?Math.min(28,depth*22)-b.vy*5:0))*dt;
 const drag=Math.exp(-(wet?1.4:.06)*dt);b.vx*=drag;b.vz*=drag;
 b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;
 b.rx+=b.wx*dt;b.ry+=b.wy*dt;b.rz+=b.wz*dt;
 if(wet){const damping=Math.exp(-2*dt);b.wx*=damping;b.wy*=damping;b.wz*=damping;}
 const impact=wet&&!b.wet&&b.vy<-2;b.wet=wet;return impact;
}
function collide(a,b){
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,dist=Math.hypot(dx,dy,dz),r=a.radius+b.radius;
 if(dist>=r||dist<1e-7)return;const nx=dx/dist,ny=dy/dist,nz=dz/dist,overlap=(r-dist)*.5;
 a.x-=nx*overlap;a.y-=ny*overlap;a.z-=nz*overlap;b.x+=nx*overlap;b.y+=ny*overlap;b.z+=nz*overlap;
 const closing=(b.vx-a.vx)*nx+(b.vy-a.vy)*ny+(b.vz-a.vz)*nz;if(closing>=0)return;
 const impulse=-closing*.6;
 a.vx-=nx*impulse;a.vy-=ny*impulse;a.vz-=nz*impulse;b.vx+=nx*impulse;b.vy+=ny*impulse;b.vz+=nz*impulse;
}
const API={stations,masts,defs,fresh,sectionAt,hit,validate,stats,integrate,collide};
if(typeof module!=='undefined'&&module.exports)module.exports=API;root.ShipDestruction=API;
})(typeof window!=='undefined'?window:globalThis);
