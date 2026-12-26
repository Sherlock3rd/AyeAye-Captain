/* Non-combat companions use a reserved deck loop, never crew or damage pools. */
(function(root){
'use strict';
// The two side lanes cross only at open bays, away from masts, stairs and door.
const route=[[195,23],[240,23],[330,23],[390,23],[468,23],[480,8],[468,-23],[390,-23],[330,-23],[240,-23],[195,-23],[183,8]];
function create(){
 const cats=[{name:'花生',breed:'布偶',x:195,z:23,node:1,wait:2,phase:0},{name:'陈皮',breed:'蓝猫',x:390,z:-23,node:8,wait:4,phase:2}].map(c=>({...c,direction:1,blocked:0,invincible:true,combatant:false,moving:false,heading:0}));
 function update(dt,{danger=false,crew=[]}={}){if(!(dt>0))return;for(const [i,c]of cats.entries()){
  c.phase+=dt;c.moving=false;if(c.wait>0){c.wait-=dt;continue;}
  const [x,z]=route[c.node],dx=x-c.x,dz=z-c.z,len=Math.hypot(dx,dz),step=Math.min(len,dt*(danger?19:12));
  if(len<.2){c.node=(c.node+c.direction+route.length)%route.length;c.wait=danger?.4:2+(c.node+i)%4;continue;}
  const nx=c.x+dx/len*step,nz=c.z+dz/len*step;
  const blocked=crew.some(p=>p.deck===0&&Math.hypot(p.x-nx,p.z-nz)<9);
  if(blocked){c.blocked+=dt;if(c.blocked>2){c.node=(c.node-c.direction+route.length)%route.length;c.direction*=-1;c.blocked=0;}continue;}c.blocked=0;
  c.x=nx;c.z=nz;c.heading=Math.atan2(dx,dz);c.moving=true;
 }}
 return {cats,update};
}
function view(world,model){const T=root.THREE;
 const meshes=model.cats.map((cat,i)=>{
  const g=new T.Group();g.name=cat.name+' · '+cat.breed;world.levels[0].base.add(g);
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
 return {draw(mode){model.cats.forEach((c,i)=>{const m=meshes[i];m.g.visible=['ship','0','cut','section'].includes(mode);m.g.position.set(c.x,.8,c.z);m.g.rotation.y=c.heading;m.body.position.y=c.moving?Math.abs(Math.sin(c.phase*10))*.5:0;m.body.scale.y=!c.moving&&c.wait>2?.8:1;m.legs.forEach((l,k)=>l.rotation.x=c.moving?Math.sin(c.phase*10+(k%3?Math.PI:0))*.45:0);m.tail.rotation.y=Math.sin(c.phase*2)*.3;m.label.visible=mode==='0';});}};
}
const api={route,create,view};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckPets=api;
})(typeof window==='undefined'?globalThis:window);
