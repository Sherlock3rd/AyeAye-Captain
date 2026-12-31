/* Non-combat companions use a reserved deck loop, never crew or damage pools. */
(function(root){
'use strict';
// The two side lanes cross only at open bays, away from masts, stairs and door.
const route=[[225,23],[240,23],[330,23],[390,23],[468,23],[480,8],[468,-23],[390,-23],[330,-23],[240,-23],[195,-23],[183,8]];
function create(){
 const Routes=root.DeckRoutes||(typeof require==='function'&&require('./deck-routes.js'));
 const stops=[[0,225,23],[1,245,8],[2,335,8],[1,378,8],[0,468,23],[0,330,-23]];
 const cats=[{name:'花生',breed:'布偶',x:225,z:23,node:0,wait:2,phase:0},{name:'陈皮',breed:'蓝猫',x:390,z:-23,node:3,wait:4,phase:2}].map((c,i)=>({
  ...c,y:198,deck:0,path:[],direction:1,blocked:0,invincible:true,combatant:false,
  moving:false,heading:0,state:'休息',cooldown:12,visited:[0],
  nap:null,nextNap:22+i*8,nextSeek:0,naps:0
 }));
 const kinds=['curl','side','prone','cover','belly'];
 const names={curl:'蜷睡',side:'侧睡',prone:'趴睡',cover:'掩面',belly:'露肚'};
 const nearby=(c,person,r)=>person.deck===c.deck&&Math.hypot(person.x-c.x,person.z-c.z)<r;
 // Rest outside the centre aisle, gun crews, lamps, stairs and brace
 // stations. The original short walking stops may carry through traffic.
 const beds=[
  [0,246,12],[0,246,-12],[0,277,17],[0,324,-16],[0,389,-18],[0,459,14],[0,463,-18],
  [1,245,12],[1,297,14],[1,365,13],[2,278,11],[2,335,11]
 ]
  .map(([deck,x,z])=>({deck,x,z}));
 function vacant(b,i,crew){
  const other=cats[1-i];
  return !nearby(b,other,13)&&!nearby(b,other.path.at(-1)||other,13)&&
   !crew.some(p=>nearby(b,p,10)||nearby(b,p.path?.at(-1)||p,10));
 }
 function settle(c,i,crew){
  if(c.phase<c.nextNap||c.playUntil>c.phase||c.blocked>0||c.y!==Routes.DECKS[c.deck].y)return false;
  const {deck,x,z}=c;
  if(!beds.some(b=>b.deck===deck&&b.x===x&&b.z===z)||!vacant(c,i,crew)){
   // Make at most one short detour per 18 seconds. Take the regular route
   // and recheck occupancy on arrival, never lie down at a blocked waypoint.
   if(c.phase<c.nextSeek)return false;
   let best=null,dist=47;
   for(const b of beds)if(b.deck===deck){
    const d=Math.abs(x-b.x)+(x===b.x?Math.abs(z-b.z):Math.abs(z)+Math.abs(b.z));
    if(d<dist&&d>0&&vacant(b,i,crew)){best=b;dist=d}
   }
   if(!best)return false;
   c.nextSeek=c.phase+18;
   plan(c,deck,best.x,best.z);c.state='巡游';return true;
  }
  const n=c.naps++,kind=kinds[(n+3*i)%kinds.length];
  const duration=17+((n*3+i*2)%6);
  c.nap={kind,age:0,duration,from:c.heading,yaw:(z>0?1:-1)*(i?1:-1)*Math.PI/2};
  c.state='坐下';return true;
 }
 function turn(a,b,u){
  const v=Math.min(1,Math.max(0,u));
  return a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*v*v*(3-2*v);
 }
 function rest(c,i,dt,crew){
  const n=c.nap;
  // The model clock, rather than render frames, drives the nap. Keep the
  // body stationary until the feet are back on the planks.
  // If disturbed while settling, retrace the movement already made.
  // Never speed through a full roll just to get back to standing.
  if(!n.rising&&crew.some(p=>nearby(c,p,9))){
   n.rising=n.age<n.duration*.5?-1:1;
   n.interrupted=n.age<5.2;
  }
  n.age+=dt*(n.rising?3*n.rising:1);
  const left=n.duration-n.age;
  c.heading=turn(n.from,n.yaw,n.age/.76);
  if(left<.66)c.heading=turn(n.yaw,c.z>0?Math.PI:0,1-left/.66);
  if(left<=0||n.age<=0){
   if(n.interrupted)c.naps--;
   c.nap=null;c.nextNap=c.phase+(n.interrupted?12:41+(c.naps*7+i*5)%18);
   c.state='休息';c.wait=.35;
   return;
  }
  c.state=n.rising||left<2.8?'起身':n.age<1?'坐下':n.age<2.1?'趴下':
   n.kind==='cover'&&n.age>n.duration*.61?'侧睡':names[n.kind];
 }
 function plan(c,deck,x,z){c.path=Routes.route(c,{deck,x,z,y:Routes.DECKS[deck].y},true);}
 // An occupied berth may move the sailor when the pet job is assigned.
 // Approach their reserved position, keeping the cat clear of deck holes.
 function approach(c,person){
  const {x,z}=person.path?.at(-1)||person;
  const hatch=c.deck<2&&Routes.STAIRS.some(([a,b])=>a.y===c.y&&x>=Math.min(a.x,b.x)-6&&x<=Math.max(a.x,b.x)+6);
  const mast=c.deck===0&&[163,286,429].some(n=>Math.abs(n-x)<13);
  const drum=Routes.anchorCenter.x;
  if(c.deck===0&&Math.abs(x-drum)<13&&Math.abs(z)<21)
   return plan(c,c.deck,x+(x<drum?-11:11),z);
  if(mast&&hatch)return plan(c,c.deck,x+11,z);
  let side=z>0?-1:1;
  if(hatch&&z>=-6)side=-1;
  if(mast&&z<11)side=1;
  plan(c,c.deck,x,z+side*11);
 }
 function update(dt,{danger=false,crew=[],tasks=[],interact=()=>false,speak=()=>{}}={}){if(!(dt>0))return;for(const [i,c]of cats.entries()){
  c.phase+=dt;c.cooldown-=dt;c.moving=false;
  if(c.nap){
   if(!danger&&!c.path.length&&c.partner==null){rest(c,i,dt,crew);continue}
   c.nap=null;c.nextNap=c.phase+35;
  }
  if(danger&&!c.fleeing){c.fleeing=true;c.partner=null;c.playUntil=0;c.wait=0;c.state='避险';plan(c,1,245+i*80,8);}
  if(!danger)c.fleeing=false;
  if(c.partner!=null){const p=crew.find(p=>p.id===c.partner);if(!p||tasks[p.id]?.kind!=='pet'||danger){c.partner=null;c.path=[];c.wait=1;c.state='让路';}}
  if(c.wait>0){c.wait-=dt;continue;}
  if(!c.path.length){
   if(c.partner!=null){
    const partner=crew.find(p=>p.id===c.partner);
    // Clearing a blocked path is not the same as having arrived at the hand.
    if(partner.moving||partner.deck!==c.deck||Math.hypot(partner.x-c.x,partner.z-c.z)>12){
     approach(c,partner);c.wait=.25;continue;
    }
    c.state='蹭手';c.playUntil=c.phase+7.2;
    c.heading=Math.atan2(partner.x-c.x,partner.z-c.z);c.wait=7.2;c.partner=null;c.cooldown=35;continue;
   }
   if(danger){c.state='避险';c.wait=3;continue;}
   // Offer a greeting at this stop before taking a detour to a bed.
   // A declined greeting leaves the normal sleep schedule untouched.
   const gap=p=>Math.hypot(p.x-c.x,p.z-c.z);
   const person=c.cooldown<=0&&crew.filter(p=>p.id!==6&&p.id!==7&&!p.moving&&!p.lookoutDuty&&!p.aerialReturn&&p.deck===c.deck&&Math.abs(p.y-c.y)<1&&gap(p)<65&&['patrol','deck','clothes','flag'].includes(tasks[p.id]?.kind))
    .sort((a,b)=>gap(a)-gap(b))[0];
   if(person&&interact(person.id,c)){c.partner=person.id;c.state='靠近船员';approach(c,person);continue;}
   if(settle(c,i,crew))continue;
   c.node=(c.node+c.direction+stops.length)%stops.length;const [d,x,z]=stops[c.node];plan(c,d,x,z);c.state='巡游';
  }
  const p=c.path[0];if(!p)continue;const dx=p.x-c.x,dy=p.y-c.y,dz=p.z-c.z,len=Math.hypot(dx,dy,dz),step=Math.min(len,dt*16);
  if(len<.15){Object.assign(c,{x:p.x,y:p.y,z:p.z,deck:p.deck});c.path.shift();if(!c.visited.includes(c.deck))c.visited.push(c.deck);if(!c.path.length&&c.partner==null)c.wait=1.5;continue;}
  const nx=c.x+dx/len*step,nz=c.z+dz/len*step,ny=c.y+dy/len*step;
  const blocked=crew.some(p=>p.id!==c.partner&&Math.abs((p.y??(198+p.deck*40))-ny)<9&&Math.hypot(p.x-nx,p.z-nz)<7);
  if(blocked){c.blocked+=dt;c.state='让路';if(c.blocked>2){c.direction*=-1;c.path=[];c.wait=1;c.blocked=0;}continue;}
  c.blocked=0;c.x=nx;c.z=nz;c.y=ny;c.deck=Math.max(0,Math.min(2,Math.round((ny-198)/40)));c.heading=Math.atan2(dx,dz);c.moving=true;c.state=dy?'上下梯':c.partner!=null?'靠近船员':danger?'避险':'巡游';
 }}
 return {cats,update};
}
function view(world,model){
 const T=root.THREE,art=root.DeckPetArt;
 const meshes=model.cats.map(cat=>{
  const g=new T.Group();g.name=cat.name+' · '+cat.breed;g.userData.deckCompanion=true;world.root.add(g);
  const rig=art.rig(g,cat.breed);
  const canvas=document.createElement('canvas');canvas.width=144;canvas.height=56;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#112b36';ctx.fillRect(9,2,126,52);
  ctx.fillStyle='#e2b76c';ctx.fillRect(11,4,122,48);
  ctx.fillStyle='#f6ebce';ctx.fillRect(14,6,116,44);
  ctx.font='bold 36px sans-serif';ctx.textAlign='center';ctx.fillStyle='#102a35';ctx.fillText(cat.name,72,40);
  const label=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),depthWrite:false}));
  label.position.y=11;label.scale.set(14.4,5.6,1);g.add(label);
  return {g,rig,label};
 });
 return {draw(mode){
  model.cats.forEach((c,i)=>{
   const {g,rig,label}=meshes[i];
   const solo=mode===String(c.deck);
   const rubbing=c.playUntil>c.phase||c.partner!=null&&!c.path.length;
   label.visible=solo&&!rubbing;
   const sleep=c.nap?Math.min(1,Math.max(0,(Math.min(c.nap.age,c.nap.duration-c.nap.age)-.9)/1.7)):0;
   label.position.y=11-2.8*sleep;
   g.visible=mode==='cut'||mode==='section'||mode==='ship'&&c.deck===0||solo;
   const level=(c.y-198)/40,k=Math.floor(level),fraction=level-k;
   const y=world.levels[k].base.position.y;
   const gap=fraction?y-world.levels[k+1].base.position.y:0;
   g.position.set(c.x,y-gap*fraction,c.z);g.rotation.y=c.heading;
   // Interpolate the actual floor when the cutaway spreads apart. As
   // with sailors, stretching a staircase must not stretch the animal.
   const flight=fraction&&c.path[0]?DeckOfficers.flight({y:c.y,path:c.path,climbing:true},gap-32):null;
   art.pose(rig,c,flight);
  });
 }};
}
const api={route,create,view};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckPets=api;
})(typeof window==='undefined'?globalThis:window);
