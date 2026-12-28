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
// Reusable iron, smoke and brine. One instanced solid pass and one soft
// camera-facing pass service a whole battery, including overlapping volleys.
function effects(parent,name,capacity=2304){
  const T=THREE;
  const solid=new T.InstancedMesh(new T.IcosahedronGeometry(.5,1),new T.MeshBasicMaterial(),capacity);
  const mist=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 vUv;
      varying vec4 tint;
      void main(){
        vUv=uv;
        tint=vec4(instanceColor,instanceMatrix[2].z);
        vec4 center=modelViewMatrix*vec4(instanceMatrix[3].xyz,1.);
        center.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      varying vec2 vUv;
      varying vec4 tint;
      void main(){
        vec2 p=(vUv-.5)*2.;
        float r=dot(p,p);
        float feather=1.-smoothstep(.03,1.,r);
        gl_FragColor=vec4(tint.rgb,feather*feather*tint.a);
        #include <colorspace_fragment>
      }`
  }),Math.max(96,capacity>>2));
  solid.name=name;mist.name=name+' · mist';
  for(const m of [solid,mist]){
    m.frustumCulled=false;m.count=0;m.visible=false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);parent.add(m);
  }
  const ink=new T.Color(),stamp=new T.Object3D(),matrix=new T.Matrix4(),yAxis=new T.Vector3(0,1,0);
  const vec=new T.Vector3(),base=new T.Vector3(),trail=new T.Vector3(),normal=new T.Vector3();
  function begin(){solid.count=mist.count=0;solid.visible=mist.visible=false;}
  function end(){
    for(const m of [solid,mist]){
      m.visible=m.count>0;
      if(m.count){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;}
    }
  }
  function puff(x,y,z,w,h,c,alpha){
    if(alpha<.005||w<.02||h<.02||mist.count>=mist.instanceMatrix.count)return;
    mist.setMatrixAt(mist.count,matrix.makeScale(w,h,alpha).setPosition(x,y,z));
    mist.setColorAt(mist.count++,ink.set(c));
  }
  function oval(x,y,z,w,h,d,c,dx=0,dy=1,dz=0){
    if(solid.count>=solid.instanceMatrix.count||min(w,h,d)<.05)return;
    stamp.position.set(x,y,z);stamp.scale.set(w,h,d);
    stamp.quaternion.setFromUnitVectors(yAxis,vec.set(dx,dy,dz).normalize());
    stamp.updateMatrix();solid.setMatrixAt(solid.count,stamp.matrix);
    solid.setColorAt(solid.count++,ink.set(c));
  }
  function streak(p,q,width,col){
    const l=p.distanceTo(q);
    oval((p.x+q.x)*.5,(p.y+q.y)*.5,(p.z+q.z)*.5,width,l+width*.6,width,col,q.x-p.x,q.y-p.y,q.z-p.z);
  }
  function flash(p,d,t,seed){
    if(t>.94)return;
    const k=max(0,1-t/.205);
    if(k){
      const len=17+105*t;
      oval(p.x+d.x*len*.46,p.y+d.y*len*.46,p.z+d.z*len*.46,14*k,len,14*k,0xffe2a1,d.x,d.y,d.z);
      for(let i=0;i<15;i++){
        const a=i*2.4+seed,rad=k*4.4,reach=(.22+.047*i)*len;
        oval(p.x+d.x*reach+cos(a)*rad,p.y+d.y*reach+sin(a)*rad,p.z+d.z*reach+sin(a*2)*rad,
          3.5*k,12*k,3.5*k,i%2?0xff8025:0xfff598,d.x+.3*cos(a),d.y+.3*sin(a),d.z+.28*sin(a*2));
      }
      puff(p.x,p.y,p.z,80,80,0xff933c,.9*k);
      puff(p.x+d.x*len,p.y+d.y*len,p.z+d.z*len,45,45,0xffd465,.85*k);
    }
    for(let i=0;i<13;i++){
      const a=i*2.4+seed,u=t/(.62+(i%6)*.06);
      if(u>=1)continue;
      const r=(2+u*15),along=(2+u*(21+i%4*6)),size=11+u*36;
      const x=p.x+d.x*along+cos(a)*r,y=p.y+d.y*along+u*u*24+sin(a)*r,z=p.z+d.z*along+sin(1.6*a)*r;
      puff(x,y,z,size,size*1.12,i%3?0xd7d4c5:0x746965,.49*(1-u));
      if(t<.29){
        const l=3+95*t;
        oval(p.x+d.x*l+cos(a)*r*1.6,p.y+d.y*l+sin(a)*r*1.6,p.z+d.z*l+sin(1.6*a)*r*1.6,
          2*(1-u),7*(1-u),2*(1-u),i%3?0xffab38:0xfff4bf,d.x+cos(a)*.55,d.y+sin(a)*.55,d.z+sin(1.6*a)*.55);
      }
    }
  }
  function projectile(ammo,t,seed,at){
    const fire=ammo==='fireball',chain=ammo==='chain';
    const p=base.copy(at(t)),a=t*15+seed;
    function iron(x,y,z,w){
      oval(x,y,z,w,w,w,fire?0xff6223:0x141928);
      oval(x-w*.13,y+w*.34,z+w*.05,w*.74,w*.31,w*.73,fire?0xffdc62:0x536572);
      oval(x-w*.19,y+w*.44,z+w*.06,w*.4,w*.13,w*.4,fire?0xfff3c2:0xaba899);
    }
    if(chain){
      const r=min(10,t*70);
      normal.copy(at(max(0,t-.025))).sub(p);normal.y=0;normal.normalize();
      const dx=r*cos(a)*normal.z,dy=r*sin(a),dz=-r*cos(a)*normal.x;
      for(const k of [-1,1])iron(p.x+k*dx,p.y+k*dy,p.z+k*dz,6.6);
      if(r>.01)oval(p.x,p.y,p.z,1.85,2*r,1.85,0xa9bec6,dx,dy,dz);
    }else iron(p.x,p.y,p.z,fire?9.1:8.3);
    if(fire)puff(p.x,p.y,p.z,32,32,0xff8b1c,.9);
    // Short, fading trail along earlier samples of this same flight.
    trail.copy(p);
    for(let i=1;i<=10;i++){
      const k=i/10,back=t-(fire?.018:.011)*i;
      if(back<0)break;
      const q=at(back),w=(fire?11:3.4)*(1-k*.91);
      if(fire){
        puff(q.x,q.y+5*k,q.z,w*3,w*3,k<.4?0xffbe40:0xe95025,.79*(1-k));
        streak(trail,q,w,k<.4?0xffdc65:k<.75?0xff8028:0xb73d2d);
      }else if(i<=5)streak(trail,q,w*.72,i<3?0xe0cc9c:0xacb5b0);
      else puff(q.x,q.y,q.z,8,8,0xd0dfde,.46*(1-k));
      trail.copy(q);
    }
    if(t<.94){
      p.copy(at(0));normal.copy(at(.002)).sub(p).normalize();
      flash(p,normal,t,seed);
    }
  }
  function splash(x,z,t,seed,surfaceAt,ammo='solid',scale=1){
    if(t<0||t>=1.07)return;
    const u=t/1.07,y=surfaceAt(x,z),fire=ammo==='fireball';
    const ring=(5+44*Math.sqrt(u))*scale,fade=(1-u)**1.25;
    // The broken foam perimeter conforms to the wave triangles individually.
    for(let i=0;i<24;i++){
      const a=seed+2*PI*i/24,c=cos(a),s=sin(a),r=ring*(1+.065*sin(i*7+seed));
      const px=x+c*r,pz=z+s*r,level=surfaceAt(px,pz);
      oval(px,level+1,pz,(3+i%3)*fade*scale,r*.31*(.7+.3*sin(i*3))+1,2*fade*scale,
        i%3?0xe5fffc:0x86d9eb,-s,0,c);
      if(i%3===0)puff(px,level+2,pz,17*scale,9*scale,0xc9f6ef,.55*fade);
    }
    // Primary jet, tilted crown, ballistic droplets and soft vapour.
    for(let i=0;i<34;i++){
      const a=i*2.4+seed,c=cos(a),s=sin(a),lifetime=.54+(i%8)*.065,v=t/lifetime;
      if(v>=1)continue;
      const tight=i<9,r=(3+v*(tight?12:21+9*(i%4)))*scale;
      const h=(tight?47+(i%5)*7:17+i%7*5)*4*v*(1-v)*scale;
      const w=(tight?9:4.3)*(1-v*.88)*scale;
      const col=i%4?0xf0fffe:0x92e4f2;
      const px=x+r*c,pz=z+r*s;
      oval(px,y+2+h,pz,w,w*(tight?2.8:1.8),w,col,c*.45,1-1.55*v,s*.45);
      if(i%2===0)puff(px,y+h*.83,pz,24*scale,33*scale,col,.54*(1-v));
      if(i%3===0&&v<.68){
        const l=h*.8+6;
        oval(x+c*r*.46,y+l*.46,z+s*r*.46,w*1.4,l,w*1.45,0xc2f1f4,c*.29,1,s*.29);
      }
    }
    puff(x,y+6,z,scale*(52+u*44),36*scale,0xddffff,fade);
    if(fire)puff(x,y+u*45,z,78,78,u<.17?0xffb255:0xdfddd3,fade);
  }
  function seaPoint(s,p){
    const a=s.heading*PI/180,n=p.north-s.north,e=p.east-s.east;
    return new T.Vector3(310+n*cos(a)+e*sin(a),p.y,e*cos(a)-n*sin(a));
  }
  function flight(s,q){projectile(q.ammo,q.age,q.id*2.4,t=>seaPoint(s,DeckGuns.point(q,t)));}
  function hitWater(s,p,age,seed,ammo,scale){
    const q=seaPoint(s,p);
    splash(q.x,q.z,age,seed,(x,z)=>DeckWaves.surface(s,x,z),ammo,scale);
  }
  return {begin,end,solid,mist,projectile,flight,splash,hitWater,puff,oval,streak};
}
function create(world,surfaceAt=()=>-72,getState=()=>({heading:0,north:0,east:0})){
  const T=THREE,shots=[];
  const state={fired:0,active:0,lastAmmo:null,lastVolley:0,splashes:0};
  const plume=effects(world.root.parent,'Outgoing broadside',4096),fx=plume.solid;
  const spot=new T.Vector3(),offset=new T.Vector3(),up=new T.Vector3();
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
      const origin=shots.at(-1).start;
      window.DeckAudio?.naval('cannon',{north:origin.x,east:origin.z,y:origin.y});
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
        const hit=s.impact.point;
        window.DeckAudio?.naval('splash',{north:hit.x,east:hit.z,y:hit.y});
        state.active--;state.splashes++;
      }
      s.age=t;
    }
    s.age=end;
  }
  function draw(dt,mode){
    const step=Number.isFinite(dt)&&dt>0?dt:0;
    plume.begin();up.set(0,1,0).applyQuaternion(world.root.quaternion);
    for(let i=shots.length-1;i>=0;i--){
      const s=shots[i];
      if(step)advance(s,step);
      if(s.impact&&s.age-s.impact.at>=1.08){shots.splice(i,1);continue}
      if(+mode>s.deck)continue;
      offset.copy(up).multiplyScalar(world.levels[s.deck].base.position.y+32*s.deck);
      if(!s.impact)plume.projectile(s.ammo,s.age,s.seed,t=>at(s,t).addScaledVector(offset,max(0,1-t*t)));
      else{
        const p=toView(s.impact.point);
        plume.splash(p.x,p.z,s.age-s.impact.at,s.seed,surfaceAt,s.ammo);
      }
    }
    plume.end();
  }
  function reset(){
    shots.length=0;plume.begin();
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
return {create,muzzle,effects};
})();
