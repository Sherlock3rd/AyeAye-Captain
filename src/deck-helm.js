/* Bearings are clockwise from north. The wheel and hull have separate inertia. */
(function(root){
'use strict';
const {abs,exp,min,max,hypot}=Math;
const norm=a=>(a%360+360)%360,delta=(a,b)=>norm(a-b+180)-180;
const wheel={x:118,z:-22,deck:-1};
function create(sim,say=()=>{}){
  const captain=sim.addCaptain(),mate=sim.addHelmsman(wheel.x,wheel.z);
  const bridgeY=mate.y;
  const s={engaged:false,approaching:false,owner:7,rudder:0,rate:0,heading:0,course:0};
  let locked=false,returning=false,coast=false,post=null;
  const distance=()=>captain.deck===-1&&!captain.climbing?hypot(captain.x-wheel.x,captain.z-wheel.z):Infinity;
  // A fresh battle can start with the captain already on watch. Later
  // exchanges still walk both officers through the normal handover.
  function startAtWheel(){
    post=null;
    Object.assign(mate,{...wheel,x:96,y:bridgeY,path:[],climbing:false,moving:false,dx:1,dz:0,dir:1});
    Object.assign(captain,{...wheel,y:mate.y,path:[],ordered:true,climbing:false,moving:false,dx:1,dz:0,dir:1});
    locked=returning=coast=false;
    Object.assign(s,{engaged:true,approaching:false,owner:6});
  }
  function guard(side){
    if(!s.engaged||s.owner!==6||mate.ashore||mate.dead||mate.shipReserve||mate.portAway)side=0;
    if(side){
      // At the rail just forward of the aft hatch, clear of the powder bay.
      if(!post||post.z*side<=0)post=sim.postMate(0,216,side*24);
    }else if(post){
      post=null;
      sim.postMate(-1,s.engaged?96:wheel.x,wheel.z);
    }
    return post;
  }
  function approach(){
    if(s.engaged||s.approaching)return false;
    locked=false;
    const goal=sim.order(captain.id,-1,wheel.x,wheel.z);
    s.approaching=goal?.x===wheel.x&&goal.z===wheel.z;
    return s.approaching;
  }
  function release(walkAway=true){
    if(!s.engaged&&!s.approaching)return;
    if(s.engaged){returning=coast=true;s.owner=null}
    locked=true;
    if(s.approaching)sim.release(captain.id);
    if(walkAway&&s.engaged)sim.order(captain.id,-1,118,0);
    s.engaged=s.approaching=false;
    guard(0);
  }
  function exchange(dt,sea){
    if(locked&&distance()>11)locked=false;
    if(s.engaged&&(distance()>.001||captain.moving))release(false);
    if(s.approaching&&captain.path.length){
      const goal=captain.path.at(-1);
      if(goal.deck!==-1||goal.x!==wheel.x||goal.z!==wheel.z)s.approaching=false;
    }
    if(!locked&&!s.engaged&&!s.approaching&&distance()<=10&&!captain.path.length)approach();
    // Finish the real stair flight before resuming the short wheel steps.
    if(post||mate.path?.length){
      if(!s.engaged)s.owner=null;
      return;
    }
    const clearingRail=sea.fteOcean&&sea.fteStage==='rail'&&captain.x<wheel.x+36;
    const yieldWheel=clearingRail||s.engaged||distance()<=10||s.approaching&&distance()<26;
    // Step aft along the same planks. No teleport when the watch changes.
    const gap=(yieldWheel?96:wheel.x)-mate.x;
    mate.moving=abs(gap)>.001;
    if(mate.moving){
      mate.dx=mate.dir=Math.sign(gap);
      const step=dt*49*(sim.rush?.pace??1)*(sim.roomPace?.(-1,mate.x)??1);
      mate.x+=max(-step,min(step,gap));
    }else mate.dx=mate.dir=1;
    if(s.approaching&&distance()<.001&&!captain.moving&&mate.x<=103){
      s.approaching=false;s.engaged=true;s.owner=6;
      captain.dx=1;captain.dz=0;captain.dir=1;
      say(6,'takeover');
    }
    if(!s.engaged){
      s.owner=mate.x===wheel.x?7:null;
      if(s.owner===7&&returning){returning=false;say(7,'helm')}
    }
  }
  // Tactical bearings are instructions for the watch. A captain at the
  // wheel keeps control, including the approach and handover animations.
  function update(dt,input,sea,sinking=false,bearing=null){
    if(!(dt>0&&Number.isFinite(dt)))return 0;
    if(sea.docked){s.engaged=s.approaching=false;s.owner=null;s.rudder=s.rate=0;mate.moving=false;return 0;}
    if(sea.harborHold){s.rudder=s.rate=0;s.heading=sea.heading;s.course=sea.heading;return 0;}
    if(sinking){
      if(s.engaged||s.approaching)release(false);
      s.owner=null;s.rudder=s.rate=0;s.course=s.heading;
      return 0;
    }
    exchange(dt,sea);
    if(s.owner===7&&Number.isFinite(bearing)){
      coast=false;
      s.course=norm(bearing);
    }
    const n=Math.ceil(dt*60),h=dt/n;
    let arc=0;
    for(let i=0;i<n;i++){
      // Let the ship finish its turn before setting a new automatic course.
      if(coast&&abs(s.rate)<.08&&abs(s.rudder)<.1){s.course=s.heading;coast=false}
      const error=delta(s.course,s.heading);
      const auto=s.owner===7&&!coast&&abs(error)>.05?error*.065-s.rate*.045:0;
      const order=sea.anchored?0:s.engaged?input||0:auto;
      const rudder=(sea.gear?.rudder.hp??100)/100;
      const target=max(-1,min(1,order))*35*rudder;
      const response=68*(root.DeckRoster?.factor(s.owner===6?captain:mate,4)||1);s.rudder+=max(-response*h,min(response*h,target-s.rudder));
      // A small amount of steering under raised sails frees a ship in irons.
      const way=sea.anchored?0:min(1,max(.28*sea.sail,sea.speed/7.2));
      const rate=rudder===0?0:way*19*s.rudder/35,old=s.rate;
      s.rate=rate+(old-rate)*exp(-h/(sea.anchored?.24:.94));
      if(!rate&&abs(s.rate)<.025)s.rate=0;
      const a=h*(s.rate+old)*.5;
      arc+=a;s.heading=norm(s.heading+a);
      if(s.engaged||coast)s.course=s.heading;
    }
    return arc;
  }
  return {state:s,startAtWheel,approach,release,update,guard};
}
const api={create,wheel};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckHelm=api;
})(typeof window==='undefined'?globalThis:window);
