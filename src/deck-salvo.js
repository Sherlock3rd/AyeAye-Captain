/* Outgoing broadsides. The ship rolls under a departing shot; the arc and
   water plume belong to the sea, not to the deck or the current camera. */
window.DeckSalvo=(()=>{
'use strict';
const {sin,cos,min,max,PI}=Math;
const rounds={
  solid:   {speed:242,lift:24,flash:0xffbe40},
  fireball:{speed:158,lift:81,flash:0xff551d},
  chain:   {speed:127,lift:112,flash:0xffe888}
};
const gravity=312;
function muzzle(x,side,deck){
  // StackShip.fittings uses a 13-unit carriage setback and a 19-unit
  // barrel. On the gun deck the dark bore sits on the 8th relief layer.
  const beam=StackShip.slice(deck?-16:0).beam(x);
  const p=DeckGuns.playerMuzzle({x,side,deck},beam);
  return new THREE.Vector3(p.x,p.y,p.z);
}
function create(world,surfaceAt=()=>-72,getState=()=>({heading:0,north:0,east:0})){
  const T=THREE,shots=[];
  const state={fired:0,active:0,lastAmmo:null,lastVolley:0,splashes:0};
  // All ammunition shares one draw call. Room for several overlapping
  // two-sided volleys, even when the previous water columns are still up.
  const fx=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),4096);
  fx.name='Outgoing broadside';fx.frustumCulled=false;
  fx.instanceMatrix.setUsage(T.DynamicDrawUsage);
  fx.visible=false;fx.count=0;
  world.root.parent.add(fx);
  const body=new T.Object3D(),ink=new T.Color();
  const spot=new T.Vector3(),offset=new T.Vector3(),up=new T.Vector3();
  let count=0;
  function box(x,y,z,w,h,d,c,a=0,b=0,r=0){
    if(count>=fx.instanceMatrix.count||min(w,h,d)<.06)return;
    body.position.set(x,y,z);body.rotation.set(a,b,r);body.scale.set(w,h,d);
    body.updateMatrix();fx.setMatrixAt(count,body.matrix);
    fx.setColorAt(count++,ink.set(c));
  }
  function toWorld(p,velocity=false){const s=getState(),a=s.heading*PI/180,x=p.x-(velocity?0:310),z=p.z;return new T.Vector3(x*cos(a)-z*sin(a)+(velocity?0:s.north),p.y,x*sin(a)+z*cos(a)+(velocity?0:s.east));}
  function toView(p){const s=getState(),a=s.heading*PI/180,n=p.x-s.north,e=p.z-s.east;return new T.Vector3(310+n*cos(a)+e*sin(a),p.y,e*cos(a)-n*sin(a));}
  function launch(volley){
    if(!Array.isArray(volley))return 0;
    world.root.updateWorldMatrix(true,false);
    let n=0;
    for(const shot of volley){
      if(!shot)continue;
      const {x,side,ammo}=shot;
      if(!Number.isFinite(x)||(side!==1&&side!==-1)||!Object.hasOwn(rounds,ammo))continue;
      const gun=DeckGuns.find(x,side);
      if(!gun||shot.deck!=null&&shot.deck!==gun.deck)continue;
      const {deck}=gun;
      const {speed,lift}=rounds[ammo];
      const start=muzzle(x,side,deck).applyMatrix4(world.root.matrixWorld);
      const velocity=new T.Vector3(0,lift,speed*side).applyQuaternion(world.root.quaternion);
      shots.push({deck,side,ammo,start:toWorld(start),velocity:toWorld(velocity,true),age:0,impact:null,seed:(state.fired+1)*2.4});
      state.fired++;state.active++;state.lastAmmo=ammo;n++;
    }
    if(n)state.lastVolley=n;
    return n;
  }
  function at(s,t){
    spot.copy(s.start).addScaledVector(s.velocity,t);
    spot.y-=gravity*t*t*.5;
    return spot.copy(toView(spot));
  }
  function advance(s,dt){
    const end=s.age+dt;
    // Substeps catch a crossing at low FPS. Interpolate the contact point
    // within that tick so a slow frame cannot bury a splash under a wave.
    while(!s.impact&&s.age<end){
      const t=min(end,s.age+1/60);
      const p=at(s,t);
      if(p.y<=surfaceAt(p.x,p.z)){
        let lo=s.age,hi=t;
        for(let j=0;j<6;j++){
          const mid=(lo+hi)/2,q=at(s,mid);
          if(q.y>surfaceAt(q.x,q.z))lo=mid;else hi=mid;
        }
        s.impact={at:hi,point:toWorld(at(s,hi))};
        state.active--;state.splashes++;
      }
      s.age=t;
    }
    s.age=end;
  }
  function flash(s){
    const {age:t,seed,side,ammo}=s;
    const {x,y,z}=spot.copy(toView(s.start)).add(offset);
    if(t<.24){
      const k=1-t/.24,reach=12+56*t;
      box(x,y,z+side*reach,13*k,13*k,reach*2,0xfff6ce);
      for(let i=0;i<8;i++){
        const a=i*PI/4+seed,r=5+32*t;
        box(x+r*cos(a),y+r*sin(a),z+side*(reach+i%3*5),
          7*k,7*k,(30-4*(i%4))*k,i%2?rounds[ammo].flash:0xff8425,
          -side*.34*sin(a),side*.34*cos(a),a);
      }
    }
    for(let i=0;i<15;i++){
      const a=i*2.4+seed,u=t/(.8+.115*(i%6));
      if(u>=1)continue;
      const r=4+u*20,w=(6+18*u)*(1-u*u);
      const c=u<.14?0x725a4e:i%3?0xb0aeab:0xe1dac6;
      box(x-17*t+r*cos(a),y+27*t+r*sin(a),z+side*(6+u*(16+i%6*7)),
        w,w,w,c,u,a,a+u);
      if(t<.44){
        const d=4+82*t;
        box(x+d*cos(a),y+d*sin(a)-80*t*t,z+side*(11+t*(40+i%5*19)),
          2,2,7*(1-t/.44),i%3?0xffad38:0xfff4be,-side*.5*sin(a),side*.5*cos(a));
      }
    }
  }
  function airborne(s){
    const {age:t,ammo,seed}=s;
    const {x,y,z}=at(s,t).addScaledVector(offset,max(0,1-t*t));
    function iron(dx,dy,w){
      box(x+dx,y+dy,z,w,w,w,0x161823,t*4,seed,t*5);
      box(x+dx,y+dy+.41*w,z,w*.68,w*.42,w*.68,0x657587,0,t*6);
    }
    if(ammo==='chain'){
      // The two weights leave the muzzle together and unfold as they spin.
      const span=min(13,1+84*t),a=seed+12*t,dx=span*cos(a),dy=span*sin(a);
      iron(dx,dy,5.3);iron(-dx,-dy,5.3);
      for(let j=-4;j<=4;j++)
        box(x+dx*j/5,y+dy*j/5,z,span*.23,1.65,1.65,j%2?0x3f424d:0xffdc92,0,0,a);
      return;
    }
    const fire=ammo==='fireball';
    if(fire){
      box(x,y,z,8.3,8.3,8.3,0xff6217,t*4,seed,t*7);
      box(x,y,z,9.4,6,9.4,0xffefa0,t*7,seed,t*5);
    }else iron(0,0,7.1);
    const n=fire?18:9;
    for(let i=1;i<=n;i++){
      const u=i/n,a=t-i*.014;
      if(a<0)break;
      const p=at(s,a).addScaledVector(offset,max(0,1-a*a));
      const w=(fire?8:3)*(1-u*.85);
      const c=fire?(u<.3?0xffffaf:u<.54?0xffac24:u<.8?0xff491b:0x723734):
        (u<.45?0xffda8b:0xd3e2e0);
      box(p.x,p.y+(fire?u*5*sin(seed+i+t*16):0),p.z,w,w,fire?w:3.7,c,0,0,i+t);
    }
  }
  function splash(s){
    const {x,z}=toView(s.impact.point);
    const t=s.age-s.impact.at,y=surfaceAt(x,z);
    const fire=s.ammo==='fireball',chain=s.ammo==='chain';
    const u=t/1.08;
    for(let i=0;i<24;i++){
      const a=i*2.4+s.seed,r=5+u*40;
      const dx=chain?(i%2?10:-10):0;
      const v=t/(.62+.083*(i%6));
      if(v<1){
        const w=(1-v)*(4+i%4),height=4*v*(1-v)*(22+(i%5)*7);
        box(x+dx+cos(a)*24*v,y+height,z+sin(a)*24*v,
          w,w*2.2,w,fire&&v<.23?0xffcb64:i%3?0x94efef:0xfffff2,0,0,-.5*cos(a));
      }
      const b=i*PI/12;
      box(x+cos(b)*r,y+.8,z+sin(b)*r,3*(1-u),2*(1-u),r*.22,0xbef6fa,0,-b);
      if(fire&&i<9){
        const w=11*(1-u*u);
        box(x+cos(a)*r*.5,y+6+u*54,z+sin(a)*r*.5,w,w,w,0xdddcd4,u,a,u+a);
      }
    }
  }
  function draw(dt,mode){
    const step=Number.isFinite(dt)&&dt>0?dt:0;
    count=0;
    up.set(0,1,0).applyQuaternion(world.root.quaternion);
    for(let i=shots.length-1;i>=0;i--){
      const s=shots[i];
      if(step)advance(s,step);
      if(s.impact&&s.age-s.impact.at>=1.08){shots.splice(i,1);continue}
      if(+mode>s.deck)continue;
      // The exploded inspection view lifts decks without changing the arc.
      offset.copy(up).multiplyScalar(world.levels[s.deck].base.position.y+32*s.deck);
      if(!s.impact)airborne(s);else splash(s);
      if(s.age<1.38)flash(s);
    }
    fx.visible=count>0;fx.count=count;
    if(count){fx.instanceMatrix.needsUpdate=true;fx.instanceColor.needsUpdate=true}
  }
  function reset(){
    shots.length=0;fx.count=0;fx.visible=false;
    Object.assign(state,{fired:0,active:0,lastAmmo:null,lastVolley:0,splashes:0});
  }
  // Aimed shots are integrated by the two-ship simulation. Keep the
  // existing range counter without also launching a second training ball.
  function track(volley){
    state.fired+=volley.length;state.active+=volley.length;
    state.lastAmmo=volley[0].ammo;state.lastVolley=volley.length;
  }
  function resolve(hit,cancelled){
    state.active=max(0,state.active-1);
    if(!hit&&!cancelled)state.splashes++;
  }
  return {state,launch,draw,reset,track,resolve,mesh:fx};
}
return {create,muzzle};
})();
