/* Shared contact points for rest geometry, animation, camera and dismounts. */
(function(root){
'use strict';
const clamp=v=>Math.max(0,Math.min(1,v)),ease=v=>{v=clamp(v);return v*v*(3-2*v)};
function target(j){
 if(j.pose==='rail'){
  const x=j.x,side=Math.sign(j.z),beam=root.StackShip?root.StackShip.slice(0).beam(x):42;
  const h=8+Math.max(0,Math.round((159-x)/7),Math.round((x-440)/6));
  return {x,z:side*(beam-2),height:h+1.5-6,yaw:side>0?0:Math.PI};
 }
 if(j.pose==='net')return {x:j.x+8,z:Math.sign(j.z)*31,height:36.25,yaw:0};
 if(j.pose==='ram')return {x:550,z:0,height:26.1,yaw:Math.PI/2};
 return null;
}
function sample(j){
 const to=target(j);if(!to)return null;
 const elapsed=j.elapsed||0,f=ease(elapsed<3?elapsed/3:elapsed>15?(18-elapsed)/3:1);
 const from=j.landing||j;
 return {x:from.x+(to.x-from.x)*f,z:from.z+(to.z-from.z)*f,height:to.height*f,yaw:to.yaw,f,climbing:elapsed<3||elapsed>15,phase:elapsed<3?'攀爬就位':elapsed>15?'爬回甲板':'休息'};
}
function line(id,j,phase){
 const aside=['换更前我还认得北星。','钉子响了就叫我。','鱼汤开锅可别忘了喊！','真有人喊疼，我马上下来。','谁掉水里，我可不捞第二遍。','风从绳眼里吹，像有人在哼。','弟兄们，换更时喊我。','舵轮还得有人看着。','先试试木头吃不吃得住力。','这根结是我打的，稳着呢！','炮响一声我就醒。','这儿也看得见海平线。','钥匙都在，少一把也不成。','我数完人再闭眼。','海鸥，给我挪个地方！','水线没变，能歇一会。'];
 const spot={rail:'借舷栏坐半刻，',net:'爬上这张绳网歇歇，',ram:'船首风够劲，我爬过去，'};
 return phase===0?spot[j.pose]+aside[id]:phase===1?aside[id]:'脚下留条道，我这就爬回来。';
}
const api={target,sample,line};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckRest=api;
})(typeof window==='undefined'?globalThis:window);
