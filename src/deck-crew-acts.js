/* Repeating watch gestures, timed in seconds. Each forearm, hand and its
   held object share a pivot. Reset all animated channels from the clock
   so changing jobs, a hidden deck or pausing cannot leave a half pose. */
window.DeckCrewActs=(()=>{
'use strict';
const {sin,cos,PI,min,max}=Math,T=THREE;
const smooth=x=>{const u=min(1,max(0,x));return u*u*(3-2*u)};
const ease=(x,a,b)=>smooth((x-a)/(b-a));
const windowed=(x,a,b,c,d)=>ease(x,a,b)*(1-ease(x,c,d));
const duration=id=>id===6?3.45:id===7?3.67:id===12?4.15:id===4?5.4:id===14?5.6:4.8;

const point=(coords)=>new T.Vector3().fromArray(coords);
// The two bones stay at their sculpted lengths. Pick the elbow on the
// intersection circle nearest its rest position, keeping it outside the
// chest. All targets here are in the character's local .35-unit grid.
function reach(parts,kit,joints,side,target){
 const arm=parts['arm'+side],fore=kit['fore'+side];
 const {shoulder,elbow,palm}=joints[side];
 const base=point(shoulder),upper=point(elbow).sub(base),lower=point(palm).sub(point(elbow));
 const axis=target.clone().sub(base),a=upper.length(),b=lower.length();
 const d=max(Math.abs(a-b)+1e-5,min(a+b-1e-5,axis.length()));
 axis.normalize();
 const along=(d*d+a*a-b*b)/(2*d);
 const bend=upper.clone().addScaledVector(axis,-upper.dot(axis)).normalize();
 const after=bend.multiplyScalar(Math.sqrt(max(0,a*a-along*along))).addScaledVector(axis,along);
 arm.quaternion.setFromUnitVectors(upper.normalize(),after.clone().normalize());
 fore.position.copy(base).add(after).multiplyScalar(.35);
 const delta=axis.multiplyScalar(d).sub(after);
 fore.quaternion.setFromUnitVectors(lower.normalize(),delta.normalize());
}
function turnPages(kit,t){
 // Each strip starts at the end of its neighbour. A slight curl lets the
 // fingertips lift the free corner before the binding starts to turn.
 const p=ease(t,1.33,3.26);
 let x=0,y=22.96+.76*sin(PI*p);
 for(let n=0;n<5;n++){
  const page=kit['leaf'+n],phase=p+.074*(n-2)*sin(PI*p);
  const theta=.218+(PI-.436)*phase;
  page.position.set(.35*x,.35*y,0);page.rotation.z=theta;
  x+=2*cos(theta);y+=2*sin(theta);
 }
 return new T.Vector3(x+1.41,y+.97,10.96);
}
function animate(id,p,kit,t,joints){
 const u=t%duration(id),rise=(a,b,c,d)=>windowed(u,a,b,c,d);
 const cycle=2*PI*u/duration(id);
 const beat=sin(cycle*2);
 const R=kit.foreR.rotation,head=p.head.rotation;
 const track=(key,side)=>{kit[key].quaternion.copy(kit[side].quaternion)};
 const guide=(side,aim)=>reach(p,kit,joints,side,aim);
 const grip=(tool,side,offset)=>{
  const aim=point(joints[side].palm).add(offset);
  tool.position.copy(aim).multiplyScalar(.35);guide(side,aim);
 };
 kit.foreL.rotation.set(0,0,0);R.set(0,0,0);
 const nod=id===0?.12:id===4?.12:id===8?.01:id===2||id===10?-.11:0;
 const yaw=id===10?.24:id===11?.17:id===8?.14:id===9?-.17:0;
 const lean=id===1||id===9?.058:id===2?-.046:id===10?-.12:0;
 head.set(nod+.024*beat,yaw+.053*sin(cycle),lean+.019*beat);
 p.body.rotation.z=lean*.28+.012*beat;
 switch(id){
  case 0:{
   // A glance over the edge, a shiver, then back to the compass.
   const down=rise(.32,1.22,1.77,2.43),focus=rise(2.13,2.94,3.77,4.62);
   const shake=down*sin(t*32);
   head.x+=.44*down+.17*focus;head.y+=-.37*down+.22*focus;
   head.z+=.044*shake;p.body.rotation.z+=.024*shake;
   R.x=.33*down-.95*focus+.033*shake;R.y=-.17*focus;R.z=.19*focus;
   track('tools','foreR');break;
  }
  case 1:{
   const lift=rise(.26,1.24,2.63,3.91),tilt=rise(.94,1.93,2.51,3.39);
   grip(kit.tools,'L',new T.Vector3(-1.8*tilt,3.21*lift,1.74*lift));
   kit.tools.rotation.set(.52*lift+.24*tilt,.16*tilt,.21*tilt);
   R.x=-.24*lift;head.y-=.42*lift;head.x+=.1*tilt;
   head.z+=.088*lift;break;
  }
  case 2:{
   const scoop=rise(.05,.38,.44,.88),sip=rise(.43,1.78,2.47,3.61);
   const drink=rise(1.76,2.1,2.33,2.75),nod=rise(3.13,3.5,3.62,4.19);
   grip(kit.tools,'R',new T.Vector3(-6.81*sip,-3.86+5.98*sip-1.95*scoop,2.71+1.13*sip));
   kit.tools.rotation.set(.23*drink,.04*sip,-.12*scoop);
   kit.foreL.rotation.set(0,-.09*sin(cycle*2),.1*cos(cycle*2));
   head.y+=.17*sip;head.x+=.23*sip+.19*nod;head.z-=.05*drink;break;
  }
  case 3:{
   const shake=rise(.2,.53,1.35,1.7)*sin(15*u),inspect=rise(1.48,2.56,3.74,4.56);
   const light=rise(2.54,2.97,3.32,3.76);
   grip(kit.tools,'R',new T.Vector3(-1.49*inspect,6.56*inspect+1.75*shake,3.12*inspect));
   kit.tools.rotation.set(.28*shake-.07*inspect,-.51*light,.36*shake-.14*inspect);
   head.y+=.46*inspect;head.x+=.23-.3*inspect;head.z-=.14*light;break;
  }
  case 4:{
   const turn=rise(.83,1.33,2.38,3.29),sweep=rise(1.4,2.08,2.35,3.26);
   const corner=turnPages(kit,u);
   // Carry the corner up and across the spine. Release it on the left,
   // then follow its fall with the eyes while returning to the margin.
   corner.x=max(-1.6,corner.x);
   const aim=point(joints.R.palm).lerp(corner,turn);
   aim.y+=1.64*rise(2.39,2.71,2.76,3.26);
   guide('R',aim);
   head.x+=.16-.16*turn;head.y+=.144*sin(cycle*3)*(1-turn)-.25*sweep;
   break;
  }
  case 5:{
   // Write two short lines. The nib follows the incline of the journal,
   // lifts off to change lines, then rises as she checks the horizon.
   const ink=rise(.08,.53,2.86,3.28),look=rise(3.04,3.52,4.04,4.66);
   const line=ease(u,1.52,1.85),stroke=sin(20*u);
   const across=ease(u,.45,1.5)-line+ease(u,1.88,2.87);
   const x=(-2.65+5.71*across+.18*cos(u*24))*ink;
   const y=(.81-2*line+stroke*.45+.19*x)*ink;
   const lift=(1-ink)*2.5+1.44*sin(PI*line);
   const offset=new T.Vector3(x,y+lift,.38*(.19*x-y)+lift*.55-.67*ink);
   const origin=point(joints.L.elbow).add(offset);
   kit.quill.position.copy(origin).multiplyScalar(.35);
   guide('L',point(joints.L.palm).add(offset));
   head.x+=.34*ink-.17*look;head.y+=.46*look+x*.042;
   break;
  }
  case 8:{
   // Re-seat the timber on the shoulder; lift the hand plane to check its sole.
   const brace=rise(.24,.79,.9,1.46),plane=rise(1.51,2.53,3.28,4.52);
   p.body.rotation.z-=.056*brace;
   kit.tools.position.y=.42*brace;guide('R',point(joints.R.palm).add(new T.Vector3(0,1.2*brace,0)));
   grip(kit.plane,'L',new T.Vector3(1.9*plane,8.35*plane,2.71*plane));
   kit.plane.rotation.set(-.77*plane,.36*plane,.45*rise(2.22,2.86,3.16,3.86));
   head.x+=.38*plane;head.y-=.47*plane;head.z-=.035*brace;
   break;
  }
  case 9:{
   const haul=rise(.46,1.28,1.86,2.9),turn=rise(1.7,2.64,3.82,4.61);
   const settle=rise(1.24,1.93,2.8,3.87);
   grip(kit.tools,'L',new T.Vector3(-2.84*haul,5.64*haul,1.96*haul-.73*settle));
   kit.tools.rotation.set(-.093*settle,-.078*haul,.17*haul-.11*settle);
   R.x=-.29*haul;R.z=.043*settle;
   head.y+=.57*turn;head.x-=.11*turn;p.body.rotation.z+=.049*haul;
   break;
  }
  case 10:{
   const mirror=rise(.28,1.11,3.67,4.56),comb=rise(1.07,1.62,2.11,2.62)+.73*rise(2.45,2.9,3.09,3.65);
   const up=rise(.68,1.48,3.41,4.31);
   const aim=point(joints.L.palm);
   aim.x+=-3.06*(1-up)+2.89*comb;aim.y+=-13*(1-up)+2.9*comb;
   aim.z+=3.42*(1-up)+2.58*comb;
   guide('L',aim);
   R.x=.72*(1-mirror);R.y=-.26*mirror;R.z=.13*mirror;
   track('tools','foreR');head.y+=.2*mirror;head.z+=.16*comb;head.x-=.087*mirror;
   break;
  }
  case 11:{
   const peer=rise(.33,1.29,3.51,4.51),sweep=sin((u-1.27)*2.47)*peer;
   head.x+=.18*(1-peer)-.044*peer;head.y+=.19*sweep;
   p.body.rotation.y=.25*sweep;
   const eye=new T.Vector3(4.81,45.94,11.74);
   const raised=eye.clone().sub(new T.Vector3(0,35,0)).applyQuaternion(p.head.quaternion);
   raised.y+=35;
   const at=new T.Vector3(8.7,32.46,10.61).lerp(raised,peer);
   kit.tools.position.copy(at).multiplyScalar(.35);
   kit.tools.rotation.set(.73,-.38,0);kit.tools.quaternion.slerp(p.head.quaternion,peer);
   guide('R',point(joints.R.palm).sub(eye).applyQuaternion(kit.tools.quaternion).add(at));break;
  }
  case 13:{
   // Roll the coil and feed the loose end through the lower loop.
   const pull=rise(.4,1.64,2.21,3.64),wrap=rise(1.82,2.73,3.11,4.34);
   R.x=-.19*wrap;R.z=.19*pull;track('tools','foreR');
   const aim=point(joints.L.palm);
   aim.x+=-5.65*pull+7.22*wrap;aim.y+=4.85*pull+6.32*wrap;aim.z+=3.02*wrap;
   guide('L',aim);
   const eye=point(joints.R.elbow),end=new T.Vector3(1.84,13.62,15.83);
   end.sub(eye).applyQuaternion(kit.tools.quaternion).add(eye);
   const sag=4.05+(1-pull)*1.27;
   let from=aim;
   for(let i=0;i<7;i++){
    const f=(i+1)/7,link=kit['cord'+i],to=aim.clone().lerp(end,f);
    to.y-=sag*sin(PI*f);to.z+=1.8*sin(PI*f);
    link.position.copy(from).multiplyScalar(.35);
    link.scale.x=from.distanceTo(to)/3+.08;
    link.quaternion.setFromUnitVectors(new T.Vector3(1,0,0),to.clone().sub(from).normalize());
    from=to;
   }
   head.x+=.31*pull+.14*wrap;head.y-=.24*pull;break;
  }
  case 15:{
   // Raise the long gun for inspection. Follow its barrel with the eyes.
   const check=rise(.38,1.66,3.17,4.44);
   const pivot=new T.Vector3(0,24.69,10.88);
   const at=pivot.clone();at.y+=4.43*check;at.z+=1.65*check;
   kit.rifle.rotation.set(.09*check,.073*check,-.17*check);
   kit.rifle.position.copy(at).multiplyScalar(.35);
   for(const side of ['L','R']){
    const aim=point(joints[side].palm).sub(pivot).applyQuaternion(kit.rifle.quaternion).add(at);
    guide(side,aim);
   }
   head.x+=.25*check;head.y+=.32*sin((t-1.3)*2.3)*check;break;
  }
 }
 // The upper arms are siblings of the chest in the original rig.
 // Their lower halves live in chest space, so share the same lean.
 for(const arm of [p.armL,p.armR])arm.quaternion.premultiply(p.body.quaternion);
}
return {duration,animate,reach};
})();
