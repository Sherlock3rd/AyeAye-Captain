/* Ship visitors use the sailing clock and the live spar matrices. There is
 * no crew order, inventory transfer, save data or gameplay random draw. */
(function(root){
'use strict';
const {cos,sin,PI,abs,min,max,hypot,atan2}=Math;
const smooth=x=>(x=min(1,max(0,x)),x*x*(3-2*x)),mix=(a,b,k)=>a+(b-a)*k;
const turn=(a,b,k)=>a+atan2(sin(b-a),cos(b-a))*k;
const arrive=2.42,leave=2.6;
const pattern=['play','rest','beg','rest','drop','play','beg','rest','play','beg',
 'rest','beg','play','drop','rest','beg','rest','play','beg','rest'];
const scenes=['play','beg','drop','rest'];
function framing(shot){
 switch(shot){
  case 'play':return [73,78,3.9];
  case 'rest':return [-74,114,3.9];
  case 'beg':return [135,-77,4];
  case 'drop':return [-168,47,2.65];
  case 'all':return [-9,12,1.65];
 }
}
function plan(n,seed,rehearsal){
 const sample=k=>{const v=sin((seed%7919)*.9+n*43.727+k*3.61)*4721.32;return v-Math.floor(v);};
 const demo=rehearsal==='all'||scenes.includes(rehearsal);
 const kind=demo?(rehearsal==='all'?scenes[n%4]:rehearsal):pattern[(n+seed%20)%20];
 return {kind,delay:demo?(n?19:2.4):60+60*sample(1),dwell:demo?11:8+7*sample(2),
  variant:demo?0:Math.floor(6*sample(3)),side:demo||sample(4)<.73?1:-1};
}
function safe(s){
 return s.shipId!=='cutter2'&&(s.daylight??1)>.27&&(s.roughness||0)<.61&&
  max(s.rain||0,s.giantWeather?.rain||0)<.48;
}
function usable(yard,s){
 return yard.intact()&&s.gear?.[yard.id]?.hp!==0&&(!s.shipMasts||s.shipMasts.includes(yard.id));
}
function available(c,actor,task){
 if(!actor?.root.visible||c.id===6||c.id===7||c.deck!==0||c.ashore||c.dead||c.climbing||
  c.moving||c.lookoutDuty||c.aerialReturn||task?.injured)return false;
 const p=actor.root.position;
 return abs(p.y)<1.6&&p.x>147&&p.x<513&&abs(p.z)<46&&
  (!task?.kind||['manual','idle','eat','patrol','free'].includes(task.kind));
}
// Prefer a resting deck hand on the open side. Once picked, never switch
// actors mid-flight, even if the player sends that sailor below.
function hand(crew,sailors,tasks){
 let best,weight=-Infinity;
 for(const c of crew){
  if(!available(c,sailors[c.id],tasks[c.id]))continue;
  const {x,z}=sailors[c.id].root.position;
  // The bow and quarter are open. Amidships the hammocks and the
  // captain's fishing station can conceal the entire interaction.
  const score=z*.7+min(120,abs(x-351))*.15+(tasks[c.id]?.kind==='eat'?18:0);
  if(score>weight){best=c.id;weight=score;}
 }
 return best;
}
function hop(t,i){
 // Three short, offset jumps. Horizontal displacement stops while the
 // feet are planted. The second bird answers after the first lands.
 let step=0,height=0,lift=0;
 for(const [start,delta]of [[1.22,6],[3.28,-5],[5.45,3]]){
  const f=(t-start-i*.38)/.46;
  step+=delta*smooth(f);
  if(f>0&&f<1){height=4*f*(1-f)*(i?6.5:8);lift=sin(f*PI);}
 }
 return {offset:i?23+step:2.8+step,height,lift};
}
function effects(parent){
 const T=root.THREE;
 function piece(shape,name){
  const m=new T.Mesh(shape,new T.MeshBasicMaterial({color:0xe5e3d6,transparent:true,depthWrite:false,side:T.DoubleSide}));
  m.name=name;m.visible=false;m.raycast=()=>{};parent.add(m);return m;
 }
 const drop=piece(new T.SphereGeometry(1,6,5),'Falling gull dropping');
 const stain=piece(new T.CircleGeometry(1,9),'Fading chalk spot');
 const biscuit=piece(new T.CylinderGeometry(1.55,1.66,1.04,8),'Hardtack in the sailor’s hand');
 const colors=[],normals=biscuit.geometry.attributes.normal;
 for(let i=0;i<normals.count;i++){
  const shade=new T.Color(normals.getY(i)>.5?0xffd184:0xb66731);
  colors.push(shade.r,shade.g,shade.b);
 }
 biscuit.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 biscuit.material.vertexColors=true;biscuit.material.color.set(0xffffff);
 biscuit.rotation.z=-.24;
 stain.rotation.x=-PI/2;
 const p=stain.geometry.attributes.position;
 for(let i=1;i<p.count-1;i+=2){p.setX(i,p.getX(i)*.77);p.setY(i,p.getY(i)*.67);}
 function clear(){drop.visible=stain.visible=biscuit.visible=false;}
 function draw(start,age,alpha){
  // Freeze the take-off point and a small backward velocity at release.
  // Hit the raised quarterdeck before the lower deck, not the stairs.
  const aboveRoof=Math.sqrt(2*(start.y-31.33)/315);
  const roof=start.x+start.vx*aboveRoof<140&&abs(start.z)<42;
  const surface=roof?31.33:.33;
  const flight=Math.sqrt(2*(start.y-surface)/315);
  if(age<0||age>=flight+1.87||alpha<.02)return;
  if(age<flight){
   drop.visible=true;drop.position.copy(start);
   drop.position.x+=start.vx*age;drop.position.y-=.5*315*age*age;
   drop.scale.set(1.08,1.14+1.65*age/flight,1.08);
   drop.material.opacity=.94*alpha;
  }else{
   const t=age-flight,k=1+.35*sin(PI*smooth(t/.18));
   stain.visible=true;stain.position.set(start.x+start.vx*flight,surface,start.z);
   stain.scale.set(3.7*k,2.85*k,1);
   stain.material.opacity=.87*alpha*smooth((1.87-t)/1.27);
  }
 }
 return {draw,clear,stain,drop,biscuit};
}
function create(rig,crew,sailors,tasks,options={}){
 const T=root.THREE,group=new T.Group(),yards=rig.userData.yardarms;
 group.name='Visiting seagulls';rig.add(group);group.visible=false;
 const birds=root.DeckSeabirds.visitors(group),fx=effects(group);
 birds.mesh.visible=false;
 const spot=new T.Vector3(),near=new T.Vector3(),dest=new T.Vector3(),screen=new T.Vector3();
 const seed=abs(Math.floor(Number(options.seed)))||0;
 let last=-1,n=0,next=0,pending,visit;
 function schedule(now){
  pending=plan(n++,seed,options.rehearsal);
  next=now+pending.delay;
 }
 function start(s,event){
  const target=event.kind==='beg'?hand(crew,sailors,tasks):undefined;
  const kind=event.kind==='beg'&&target===undefined?'rest':event.kind;
  const order=kind==='drop'?[111,119]:kind==='beg'?[119,137,111]:
   kind==='play'?[170,222,188,145]:[188,170,145,222,137,119];
  const choices=order.map(y=>yards.find(a=>a.height===y&&usable(a,s))).filter(Boolean);
  if(!choices.length)return;
  const yard=choices[event.variant%choices.length];
  return {...event,kind,target,yard,side:kind==='drop'||kind==='beg'?1:event.side,
   time:next,ship:s.shipId,age:0,poses:[]};
 }
 // Visual avoidance is separate from hit testing. The spar itself remains
 // available while avoiding projected labels, talking heads and the captain.
 function opacity(x,y,z,camera,w,h,boxes,radius){
  screen.set(x,y,z).applyMatrix4(rig.matrixWorld).project(camera);
  const px=w*(screen.x+1)*.5,py=h*(1-screen.y)*.5;
  const r=radius*w*camera.zoom/(camera.right-camera.left);
  let alpha=1;
  for(const b of boxes){
   const gap=max(b.x-px,px-b.x-b.width,b.y-py,py-b.y-b.height);
   alpha=min(alpha,smooth((gap-r)/7));
  }
  return alpha;
 }
 function animate(s,i,t,v){
  const {yard,side,kind,dwell}=v,scale=i?.99:1.13;
  const u=t-arrive,play=kind==='play',beg=kind==='beg';
  const jump=play?hop(u,i):{offset:kind==='drop'?(yard.id==='aft'?5.8:16):4.5,height:0,lift:0};
  yard.point(side,jump.offset,spot);yard.point(side,jump.offset+2,near);
  const along=atan2(spot.z-near.z,near.x-spot.x);
  const face=along+(i?PI:0)+(kind==='drop'?-1.03:i?-.16:.16)*side;
  let x=spot.x,y=spot.y+3.45*scale+jump.height,z=spot.z,yaw=face,pitch=0,bank=0;
  const approach=smooth(-u/arrive),land=smooth((u+.12)/.66);
  let fold=land*(1-.63*jump.lift),feet=smooth((u+.89)/.61),lift=1-land+.55*jump.lift;
  const time=u+i*.77,look=sin(time*2.17),peek=smooth((look-.2)/.72);
  const groom=kind==='rest'?smooth((u-2.6)/.6)*smooth((5.45-u)/.63):0;
  let turnHead=land*mix(.46*look+.36*peek,1.95+.2*sin(10*u),groom);
  let nod=land*mix(.16*cos(3.1*time)+.19*peek,-.65+.21*cos(10*u),groom);
  let call=play?.48*smooth((jump.lift-.19)/.65):0;
  let phase=u<0?'approach':jump.height>0?'hop':groom>.1?'preen':'perch';
  let alpha=smooth(t/.54);
  if(u<0){
   // Come round the outside of the canvas, flare, then plant both feet.
   const a=-u/arrive,f=a*a,dx=i?127:-142,dz=side*(i?169:148);
   x+=dx*f;z+=dz*f;y+=60*f+9*sin(a*PI);
   yaw=turn(face,atan2(dz,-dx),smooth(a*2.5));
   pitch=.38*sin(PI*smooth((u+.82)/.82))-.26*approach;
   bank=side*.32*approach;lift=.32+.68*smooth((u+1.34)/.9);
  }
  if(kind==='drop'){
   const tail=smooth((u-2.65)/.53)*smooth((4-u)/.57);
   pitch=-.37*tail;nod+=.4*tail;
   if(tail>.1)phase='tail';
   if(u>=3.28&&!v.release){
    v.release=new T.Vector3(x-4.6*cos(face),y+1.8,z+4.6*sin(face));
    v.release.vx=-13*cos(face);
   }
  }
  if(beg&&u>1.53){
   const id=v.target,actor=sailors[id].root,p=actor.position;
   if(!v.hand){
    // Face the side of the sailor's hand, never the middle of their face.
    const a=actor.rotation.y,dir=sin(a)>=0?1:-1;
    v.hand={x:p.x,z:p.z,dir,angle:a+.72*dir};
   }
   const h=v.hand;
   if(!v.flee&&(!available(crew[id],sailors[id],tasks[id])||hypot(p.x-h.x,p.z-h.z)>9))v.flee=u;
   if(!v.flee){h.x=p.x;h.z=p.z;}
   const reach=smooth((u-1.87)/2.36),flap=smooth((u-1.53)/.59);
   const begTime=u-4.22,ask=smooth(begTime/.6)*(.5+.5*sin(begTime*4.45));
   const r=20.2-5.7*ask;
   dest.set(h.x+sin(h.angle)*r,11+.98*sin(4.45*begTime-.33),h.z+cos(h.angle)*r);
   const path=atan2(z-dest.z,dest.x-x),curve=sin(PI*reach);
   x=mix(x,dest.x,reach);z=mix(z,dest.z,reach)+39*curve;
   y=mix(y,dest.y,reach)+9*curve;
   yaw=turn(turn(yaw,path,smooth((u-1.71)/.73)),atan2(cos(h.angle),-sin(h.angle)),smooth((reach-.63)/.37));
   pitch=-.69*curve+reach*(.08-.21*ask);
   bank=.17*curve;fold*=1-flap;lift=flap;feet=1-flap+.36*reach;
   turnHead*=1-flap;nod=mix(nod,.19-.34*ask,flap);call=.68*ask;
   phase=reach<1?'swoop':'beg';
  }
  const away=u-min(dwell,v.flee??dwell);
  if(away>-.34){
   const open=smooth((away+.34)/.56),a=max(0,away)/leave;
   const dx=i?-186:192,dz=side*(beg?243:156);
   fold*=1-open;lift=max(lift,open);feet*=1-smooth(away/.58);
   x+=a*a*dx;z+=a*dz;y+=a*(beg?39:76)+sin(min(1,a)*PI)*13;
   yaw=turn(yaw,atan2(-dz,dx),smooth((away+.35)/.83));
   pitch=mix(pitch,.38-.22*a,open);bank=side*.36*sin(PI*a);
   alpha*=smooth((1-a)/.31);turnHead*=1-open;nod*=1-open;call*=1-open;
   phase='leave';
  }
  const beat=t*(phase==='beg'?16.8:12.4)+i*2.3;
  const strength=min(1,lift)*(1-fold);
  return {x,y,z,yaw,pitch,bank,phase,fold,alpha,turn:turnHead,nod,call,feet,scale,
   angles:[.17+.92*strength*sin(beat),-.04+1.07*strength*sin(beat-.67)]};
 }
 // A free hand raises a ship's biscuit as the bird approaches. The pose
 // is reset by the normal crew frame. Never change the job or the stores.
 function offer(v,q){
  const id=v.target,m=sailors[id],job=tasks[id];
  if(!v.hand||v.flee||!m.parts||job?.working||job?.kind!=='manual'||q.alpha<.1)return;
  const t=v.age-arrive,amount=smooth((t-3.32)/.94)*smooth((v.dwell-t)/.57)*q.alpha;
  if(amount<.015)return;
  const side=v.hand.dir,arm=side>0?m.parts.armR:m.parts.armL;
  arm.rotation.x=mix(arm.rotation.x,-1.44-.4*q.call,amount);
  const p=root.DeckPoses.hand(m,id,side);
  p.y+=1.06;
  const biscuit=fx.biscuit;
  biscuit.visible=true;
  biscuit.position.copy(rig.worldToLocal(m.root.localToWorld(p)));
  biscuit.material.opacity=amount;
 }
 function draw(s,allowed,camera,w,h,speech,marker){
  const now=s.time;
  if(last<0||now<last){n=0;schedule(now);visit=undefined;}
  last=now;
  const calm=allowed&&rig.visible&&safe(s);
  if(now>=next){
   // Sample on the sailing timeline, even across skipped frames or a
   // fast-forward. Never replay an expired visit after loading a save.
   visit=calm&&now-next<21?start(s,pending):undefined;
   schedule(now-next<19?next:now);
  }
  if(!visit&&!group.visible)return;
  birds.start();fx.clear();
  if(visit){
   const v=visit;
   v.age=now-v.time;
   if(!calm||s.shipId!==v.ship||!usable(v.yard,s)||
    v.age>arrive+min(v.dwell,v.flee??v.dwell)+leave+(v.kind==='play'?.64:0))visit=undefined;
  }
  if(visit){
   const boxes=speech.map(q=>q.box);
   if(marker&&!marker.hidden)boxes.push(marker.getBoundingClientRect());
   const v=visit;
   v.poses.length=0;
   for(let i=0;i<(v.kind==='play'?2:1);i++){
    const age=v.age-.64*i;
    if(age<0)continue;
    const q=animate(s,i,age,v);
    q.alpha*=opacity(q.x,q.y,q.z,camera,w,h,boxes,17-9*q.fold);
    v.poses.push(q);
    birds.put(s,i,q.x,q.y,q.z,q.yaw,q.pitch,q.bank,q.alpha,q.fold,0,q);
    if(v.kind==='beg')offer(v,q);
   }
   if(v.release){
    fx.draw(v.release,v.age-arrive-3.28,v.poses[0].alpha);
    for(const m of [fx.drop,fx.stain])if(m.visible){
     const {x,y,z}=m.position;
     m.material.opacity*=opacity(x,y,z,camera,w,h,boxes,4);
    }
   }
  }
  birds.end(s);
  group.visible=birds.mesh.visible||fx.drop.visible||fx.stain.visible;
 }
 return {draw,group,mesh:birds.mesh,fx,get current(){return visit;},get next(){return next;}};
}
const api={create,plan,hop,safe,usable,available,hand,framing};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckShipGulls=api;
})(typeof window==='undefined'?globalThis:window);
