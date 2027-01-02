/* The boarding party uses the same 0.35-unit pixel pitch, exposed-face
   mesher and lighting as the flagship. Kit is attached to a hand socket,
   independent of the order in which the sculpt was painted. */
window.crewModel=(id,add)=>DeckOfficers.blocks(id,add);
window.DeckPerson=(()=>{
 'use strict';
 const T=THREE,unit=.35,cache=new Map();
 const velvet=new T.MeshLambertMaterial({vertexColors:true});
 const iron='#222133',red='#b83432',wine='#6e2131',gold='#efb657',linen='#f1d59d';
 const ivory='#ffe8b7',ochre='#bb8854',tar='#2b2026',teal='#24515a';
 const suits=[wine,'#82422c',iron,linen,teal,'#654134',red,'#8e502d'];
 const accents=[red,linen,red,'#c53a30','#cf8837',teal,linen,'#ce4324'];
 const skin=['#cf8155','#b86441','#d09162','#f3b782','#c27849','#e89967','#af613f','#da8654'];
 const locks=['#402330','#51251f','#bdaf94','#af5528','#2a1c25','#63372d','#2b1d27','#7e3820'];
 const both=[-1,1];
 function sculpt(id,bones){
  const m=DeckOfficerShapes.sculpt(),{use,at,loft,line,put,box,front,stud,ink}=m;
  const trim=accents[id],coat=suits[id],hair=locks[id],face=bones?ivory:skin[id];
  const w=[9,8,9,7,8,8,7,9][id],wide=w===9;
  const hands={},sleeve=bones?ivory:coat;
  for(const s of both){
   const x=s*4;
   use(s<0?'legL':'legR');
   loft([[0,3,5,x,1.5],[2,3,5,x,1.5],[4,2.5,3,x,.4],[8,3,3,x,0],
     [10,2,2.6,x,0],[16,3,3.5,x,0],[18,3,3,x,0]],3.4,
    (x,y,z,u,v,fr)=>y===0?ink:y<8?fr?'#77432e':tar:y===8?ochre:
     bones?null:fr&&u<.3?'#524055':'#323144');
   if(bones){
    line([[x,8,0],[x,12,1],[x,18,0]],ivory,1.6);at(x,12,1,2,2,2,ochre);
   }else put(x+s*2,6,3,gold);
   const arm=s<0?'armL':'armR',u=s*(w+3);
   use(arm);
   hands[arm]=[u*unit,17*unit-10,0];
   if(bones){
    line([[u,17,0],[u,23,-1],[u,29,0]],ivory,1.6);
    at(u,23,-1,2.25,2,2,ochre);at(u,29,0,2.6,2.5,3,ivory);
   }else{
    loft([[19,2.4,2.8,u,0],[23,3,3,u,0],[26,3.4,3.7,u,0],[29,3.2,3.6,u,0],
     [32,2,2.5,u-s,0]],2.6,(_,y,z,a,b,f)=>y<22?face:y===22?gold:y===23?trim:f||a*s>.3?coat:tar);
    line([[u+s*3,25,1],[u+s*3,28,1]],trim,.8);
   }
   at(u,17,0,2.7,2.7,3,face,2.8);
   at(u-2*s,18,2,1.3,1.4,1.45,bones?ochre:'#965138');
   for(let j=0;j<3;j++)put(u+s*(j-1),17,3,bones?ochre:'#ae6140');
  }
  use('body');
  if(bones){
   line([[0,16,0],[0,32,0]],ochre,2.4);
   for(const s of both){
    for(let y=21;y<30;y+=3)line([[0,y,4],[s*(w-3),y,4],[s*(w-1),y+1,0],
      [s*(w-3),y+1,-4],[0,y+1,-4]],ivory,.9);
    line([[0,29,0],[s*10,29,0]],ivory,1.7);
   }
   line([[0,23,4],[0,29,4]],ivory,1);
   if(id===0||id===2||id===7){
    line([[-7,18,5],[3,27,6],[8,30,3]],tar,1.4);
    stud(2,26,7,1.7,true);
   }
   at(0,17,0,7,3,5,ochre,3);
  }else{
   loft([[14,7,6],[18,w-1,5.5],[24,w,6.5],[29,w+.5,6.2],[32,w-1,5],[34,4,4]],3,
    (x,y,z,u,v,fr,be)=>fr&&Math.abs(x)<3?linen:Math.abs(u)>.8||be?tar:coat);
   for(const s of both){
    line([[s*5,31,5],[s*3,26,7],[s*3,20,6]],trim,1);
    for(let j=0;j<3;j++)put(4*s,21+j*3,7,gold);
   }
   if(id!==3&&id!==6){
    line([[-7,18,5],[-2,22,7],[6,31,5]],'#663722',1.6);
    for(let j=0;j<3;j++)put(-1+j*2,23+j*2,8,gold);
   }
  }
  at(0,18,0,w+.2,1.8,6.7,tar,4);
  box(0,18,7,2,1,.5,gold);put(0,18,8,ink);
  at(0,32,0,8.4,2.6,6.8,trim,3);
  line([[-4,32,-5],[-7,29,-8],[-9,25,-7]],trim,1.55);
  line([[-6,31,4],[0,30,7],[5,31,5]],bones?ochre:wine,1);
  use('head');
  const radius=wide?10:9;
  loft([[33,5,5],[35,7,7],[39,radius,8],[44,radius,8.6],[49,8,7],[52,5,5]],2.7,
   (x,y,z,u,v,fr,be)=>bones?be||y<36?ochre:ivory:
    y>=48||z< -2||Math.abs(u)>.86&&y>40?hair:face);
  if(bones){
   for(const s of both){
    at(5*s,42,7,3.2,3.3,2,ink,2.5);
    put(5*s,42,9,'#86f8cc');put(5*s,41,9,'#39a898');
    at(s*6,38,6,2.6,1.3,1.7,ochre);
   }
   line([[-5,35,7],[5,35,7]],ink,1);
   for(let x=-4;x<=4;x+=2)line([[x,34,8],[x,36,8]],ivory,.82);
   at(0,38,8,1.4,1.9,1,ink);
  }else{
   for(const s of both){
    at(s*radius,39,.5,1.7,2.6,2,face);
    const u=s*4;
    line([[u,40,8],[u,42,8]],ink,1.1);put(u,42,9,ivory);
    line([[u-2*s,43,9],[u+2*s,44,8]],hair,1);
    line([[s*8,46,4],[s*9,42,3],[s*9,39,2]],hair,1.6);
    if(id===4||id===6)line([[s*7,43,-6],[s*9,37,-7],[s*6,30,-7]],hair,2);
   }
   at(0,39,8,1.7,1.4,1.4,'#aa563a');
   line([[-2,36,8],[2,36,8]],tar,.8);
   if(wide||id===5){
    line([[-7,38,6],[-4,35,7],[0,33,7],[4,35,7],[7,38,6]],hair,2.5);
    line([[-5,37,8],[0,38,9],[5,37,8]],hair,1.45);
    for(let u=-3;u<=3;u+=3)put(u,34,9,id===2?ivory:ochre);
   }
   if(id===0||id===4){
    line([[-8,44,6],[-4,41,9],[0,44,9],[6,47,8]],tar,1);
    at(-4,41,9,2.6,2.6,1.25,ink);front(-4,42,gold);
   }
   line([[radius,38,1],[radius+1,36,1],[radius,35,2],[radius-1,36,2]],gold,.91);
  }
  // Separate silhouettes for the gun captain, veteran, loaders and hands.
  at(0,48,0,radius+.65,3.2,9,trim,3.3);
  at(0,50,0,radius,3.7,8.5,id%2?trim:wine,3);
  if(id===0||id===2){
   at(0,51,0,10,4.9,9,iron,3.1);
   for(let x=-15;x<=15;x++){
    const y=48+Math.round(Math.abs(x)*.35),r=Math.round(10-(x/6)**2);
    box(x,y,0,0,1,r,iron);
    line([[x,y,r],[x,y+2,r-1]],gold,.85);
    put(x,y+1,-r,ochre);
   }
   line([[-7,50,8],[0,55,9],[7,50,8]],gold,1);
   stud(0,51,10,1.9,true);
   if(!id)line([[-9,51,-4,1],[-12,56,-6,2.2],[-15,59,-8,.6]],red);
  }else{
   line([[7,48,-6],[11,46,-8],[13,43,-8]],trim,2);
   line([[8,48,-6],[10,43,-7],[9,37,-8]],wine,1.4);
   if(id===1||id===7){
    for(const s of both){
     at(4*s,48,8,3.6,3.6,2,ochre);at(s*4,48,9,2.6,2.6,2,teal);
     put(s*4-1,49,11,'#bcedd8');
    }
   }else for(let x=-7;x<=7;x++)front(x,47,id===6?gold:linen);
  }
  const geometry={};
  for(const [key,cells] of m.pieces){
   const pivot=key==='head'?12.25:key.startsWith('arm')?10:key.startsWith('leg')?6:0;
   geometry[key]=DeckOfficers.stackGeometry(cells).scale(unit,unit,unit).translate(0,-pivot,0);
  }
  return {geometry,hands,sleeve};
 }
 function party(root,slot,bones){
  const id=slot%suits.length;
  const key=(bones?'skeleton':'raider')+id;
  if(!cache.has(key))cache.set(key,sculpt(id,bones));
  const {geometry,hands,sleeve}=cache.get(key),parts={};
  for(const k of ['body','head','legL','legR','armL','armR']){
   const joint=parts[k]=StackShip.group(k==='head'?parts.body:root);
   joint.name=k;
   joint.position.y=k==='head'?12.25:hands[k]?10:k==='body'?0:6;
   if(hands[k])Object.assign(joint.userData,{palm:new T.Vector3(...hands[k]),sleeve});
   const mesh=new T.Mesh(geometry[k],velvet);
   mesh.name=key+' · '+k;mesh.userData.sharedStack=true;
   joint.add(mesh);
  }
  return {parts};
 }
 function person(parent,id,model=crewModel){
  const root=StackShip.group(parent);
  let rig;
  if(model===crewModel)rig=DeckOfficers.rig(root,id);
  else if(model===person.raider||model===person.skeleton)rig=model(root,id);
  else{
   const parts={},vox={};
   model(id,(part,...args)=>(vox[part]??=[]).push(args));
   for(const [key,cubes]of Object.entries(vox)){
    const pivot=key.startsWith('arm')?10:key.startsWith('leg')?6:0,g=parts[key]=StackShip.group(root);
    g.position.y=pivot;
    StackShip.batch(g,p=>cubes.forEach(([x,z,y,...dims])=>p(x,z,y-pivot,...dims)));
   }
   rig={parts};
  }
  return {root,...rig,shadow:DeckPersonShadow.create(root,rig.parts)};
 }
 person.raider=(root,id)=>party(root,id,false);
 person.skeleton=(root,id)=>party(root,id,true);
 return person;
})();
