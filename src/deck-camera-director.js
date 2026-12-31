/* One final camera commit; transitions start from the last displayed pose. */
window.DeckCameraDirector=function(camera){
 const T=THREE,fields=['left','right','top','bottom','zoom','near','far'];
 let last=null,key=null,blend=null,held=false;
 const capture=()=>{const distance=camera.userData.focusDistance||1700;return {position:camera.position.clone(),quaternion:camera.quaternion.clone(),focus:camera.position.clone().add(new T.Vector3(0,0,-distance).applyQuaternion(camera.quaternion)),distance,...Object.fromEntries(fields.map(k=>[k,camera[k]]))};};
 function apply(p){camera.position.copy(p.position);camera.quaternion.copy(p.quaternion);for(const k of fields)camera[k]=p[k];camera.userData.focusDistance=p.distance;camera.updateProjectionMatrix();camera.updateMatrixWorld();}
 function commit(next,dt,{modal=false,harbor=false,landing=false,scripted=false,progress=null,establish=false}={}){
  const goal=capture();
  // A shot with its own easing and waterline constraints owns the camera.
  // Do not interpolate a second time from the previous dialog's held pose.
  if(scripted){last=goal;key=next;blend=null;held=false;return;}
  if(last&&next!==key)blend={from:last,time:0,duration:landing?.24:harbor||String(key).startsWith('harbor')?1.6:.65};
  key=next;
  if(modal&&last){
   // Preserve the frozen pose across screen rotation, but use the resized
   // orthographic frame. Stretching the old frustum distorts the ship.
   const aspect=p=>(p.right-p.left)/(p.top-p.bottom);
   if(Math.abs(aspect(goal)-aspect(last))>.0001){
    const {left,right,top,bottom,far}=goal;
    last={...last,left,right,top,bottom,far};
   }
   apply(last);held=true;return;
  }
  if(held){held=false;if(last)blend={from:last,time:0,duration:establish?1.6:.35};}
  if(blend){
   const b=blend;b.time+=Math.max(0,Math.min(.1,dt));const t=Math.min(1,progress??b.time/b.duration),k=t*t*t*(10+t*(-15+6*t));
   const q=b.from.quaternion.clone().slerp(goal.quaternion,k),focus=b.from.focus.clone().lerp(goal.focus,k),distance=b.from.distance+(goal.distance-b.from.distance)*k;
   const p={quaternion:q,focus,distance,position:focus.clone().add(new T.Vector3(0,0,distance).applyQuaternion(q))};
   for(const f of fields)p[f]=b.from[f]+(goal[f]-b.from[f])*k;
   apply(p);if(t>=1)blend=null;
  }else apply(goal);
  last=capture();
 }
 return {commit,get transitioning(){return !!blend},get owner(){return key}};
};
