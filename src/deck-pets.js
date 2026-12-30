/* Non-combat companions use a reserved deck loop, never crew or damage pools. */
(function(root){
'use strict';
// The two side lanes cross only at open bays, away from masts, stairs and door.
const route=[[195,23],[240,23],[330,23],[390,23],[468,23],[480,8],[468,-23],[390,-23],[330,-23],[240,-23],[195,-23],[183,8]];
function create(){
 const Routes=root.DeckRoutes||(typeof require==='function'&&require('./deck-routes.js'));
 const stops=[[0,195,23],[1,245,8],[2,335,8],[1,390,8],[0,468,23],[0,330,-23]];
 const cats=[{name:'花生',breed:'布偶',x:195,z:23,node:0,wait:2,phase:0},{name:'陈皮',breed:'蓝猫',x:390,z:-23,node:3,wait:4,phase:2}].map(c=>({...c,y:198,deck:0,path:[],direction:1,blocked:0,invincible:true,combatant:false,moving:false,heading:0,state:'休息',cooldown:12,visited:[0]}));
 function plan(c,deck,x,z){c.path=Routes.route(c,{deck,x,z,y:Routes.DECKS[deck].y});}
 function update(dt,{danger=false,crew=[],tasks=[],interact=()=>false,speak=()=>{}}={}){if(!(dt>0))return;for(const [i,c]of cats.entries()){
  c.phase+=dt;c.cooldown-=dt;c.moving=false;
  if(danger&&!c.fleeing){c.fleeing=true;c.partner=null;c.playUntil=0;c.wait=0;c.state='避险';plan(c,1,245+i*80,8);}
  if(!danger)c.fleeing=false;
  if(c.partner!=null){const p=crew.find(p=>p.id===c.partner);if(!p||tasks[p.id]?.kind!=='pet'||danger){c.partner=null;c.path=[];c.wait=1;c.state='让路';}}
  if(c.wait>0){c.wait-=dt;continue;}
  if(!c.path.length){
   if(c.partner!=null){c.state='蹭手';c.playUntil=c.phase+7.2;const partner=crew.find(p=>p.id===c.partner);if(partner)c.heading=Math.atan2(partner.x-c.x,partner.z-c.z);c.wait=7.2;c.partner=null;c.cooldown=35;continue;}
   if(danger){c.state='避险';c.wait=3;continue;}
   const person=c.cooldown<=0&&crew.find(p=>p.id!==6&&p.id!==7&&!p.moving&&!p.lookoutDuty&&!p.aerialReturn&&p.deck===c.deck&&Math.abs(p.y-c.y)<1&&Math.hypot(p.x-c.x,p.z-c.z)<65&&['patrol','deck','clothes','flag'].includes(tasks[p.id]?.kind));
   if(person&&interact(person.id,c)){c.partner=person.id;c.state='靠近船员';plan(c,c.deck,person.x,person.z>0?person.z-11:person.z+11);continue;}
   c.node=(c.node+c.direction+stops.length)%stops.length;const [d,x,z]=stops[c.node];plan(c,d,x,z);c.state='巡游';
  }
  const p=c.path[0];if(!p)continue;const dx=p.x-c.x,dy=p.y-c.y,dz=p.z-c.z,len=Math.hypot(dx,dy,dz),step=Math.min(len,dt*16);
  if(len<.15){Object.assign(c,{x:p.x,y:p.y,z:p.z,deck:p.deck});c.path.shift();if(!c.visited.includes(c.deck))c.visited.push(c.deck);if(!c.path.length)c.wait=1.5;continue;}
  const nx=c.x+dx/len*step,nz=c.z+dz/len*step,ny=c.y+dy/len*step;
  const blocked=crew.some(p=>p.id!==c.partner&&Math.abs((p.y??(198+p.deck*40))-ny)<9&&Math.hypot(p.x-nx,p.z-nz)<7);
  if(blocked){c.blocked+=dt;c.state='让路';if(c.blocked>2){c.direction*=-1;c.path=[];c.wait=1;c.blocked=0;}continue;}
  c.blocked=0;c.x=nx;c.z=nz;c.y=ny;c.deck=Math.max(0,Math.min(2,Math.round((ny-198)/40)));c.heading=Math.atan2(dx,dz);c.moving=true;c.state=dy?'上下梯':c.partner!=null?'靠近船员':danger?'避险':'巡游';
 }}
 return {cats,update};
}
function view(world,model){const T=root.THREE;
 const meshes=model.cats.map((cat,i)=>{
  const g=new T.Group();g.name=cat.name+' · '+cat.breed;g.userData.deckCompanion=true;world.root.add(g);
  const fur=i?'#7d90a5':'#eee6d7',point=i?'#65788e':'#756257';
  const body=new T.Group();g.add(body);
  const box=(parent,x,y,z,w,h,d,color)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshLambertMaterial({color}));m.position.set(x,y,z);parent.add(m);return m;};
  box(body,0,5,0,i?7:8,6,12,fur);box(body,0,8,6,8,7,6,fur);box(body,0,6,9,5,3,1.5,point);
  for(const x of [-2.6,2.6]){box(body,x,12,6,2.5,3.5,3,point);box(body,x,9,9.1,1.5,1.5,.5,i?'#efc869':'#72b9e5');}
  box(body,0,6.8,10,1.3,.9,.8,'#b7797d');
  const legs=[];for(const x of [-2.6,2.6])for(const z of [-3.5,3.5])legs.push(box(g,x,2,z,2.3,4,2.5,point));
  const tail=new T.Group();tail.position.set(0,6,-5);g.add(tail);box(tail,0,2,-4,i?2.3:4,3,9,point);tail.rotation.x=.45;
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=48;const ctx=canvas.getContext('2d');ctx.fillStyle='#f3e8c8';ctx.fillRect(10,4,108,40);ctx.font='bold 28px sans-serif';ctx.textAlign='center';ctx.fillStyle='#102a35';ctx.fillText(cat.name,64,33);
  const label=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(canvas),depthWrite:false}));label.position.y=22;label.scale.set(25,9,1);g.add(label);
  return {g,body,legs,tail,label};
 });
 return {draw(mode){model.cats.forEach((c,i)=>{const m=meshes[i];m.g.visible=mode==='cut'||mode==='section'||mode==='ship'&&c.deck===0||mode===String(c.deck);const deck=world.levels[c.deck].base;const y=-.8*(c.y-198)+(deck.position.y+32*c.deck);m.g.position.set(c.x,y+.8,c.z);m.g.rotation.y=c.heading;m.body.position.y=c.moving?Math.abs(Math.sin(c.phase*10))*.5:0;m.body.scale.y=!c.moving&&c.wait>2?.8:1;m.legs.forEach((l,k)=>l.rotation.x=c.moving?Math.sin(c.phase*10+(k%3?Math.PI:0))*.45:0);if(c.playUntil>c.phase&&!c.fleeing){m.body.rotation.z=Math.sin(c.phase*3)*.12;m.legs[1].rotation.x=-.9-Math.sin(c.phase*5)*.35;m.body.scale.y=1;}else m.body.rotation.z=0;m.tail.rotation.y=Math.sin(c.phase*(c.playUntil>c.phase?5:2))*.3;m.label.visible=mode===String(c.deck);});}};
}
const api={route,create,view};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckPets=api;
})(typeof window==='undefined'?globalThis:window);
