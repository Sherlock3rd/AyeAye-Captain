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
const seats={
 rail:['我去舷边坐会儿。','这段栏杆还空着吧？','借个地方，我也吹吹风。','我把腿伸出去歇会儿。'],
 net:['我上网兜里躺会儿。','帮我扶一下绳网，谢谢。','那张网空了？归我啦。','我想去绳网上晃晃。'],
 ram:['船头那块儿让我坐会儿。','我去前头吹会儿风。','这次我坐最前边。','往船头去，清静一会儿。']
};
const settled=['在这儿能看好远啊。','嗯，没响。总算修好了。','手上这股葱味儿洗不掉了。','我就坐会儿。有事照样叫我。','这儿我占了。旁边……也能坐。','闭上眼，海浪就近了一点。','谁刚喊船长了？……哦，听岔了。','离了舵，船倒开得挺直。','这儿的尺寸，好像是照我量的。','再晃两下，我就睡着了。','能听见自己耳朵里嗡嗡的。','这儿看海，空出来好大一块天。','钥匙在呢。好，歇会儿。','这回真不数人了。','哎，给我留半边嘛，小鸟。','不盯着什么看，还真不习惯。'];
const leaving=['换班的来了，我下去了。','好了，去找我那把锤子。','糟了，我的锅！','腿麻了，等我一小会儿。','行了，给你腾地儿。','再听一个浪……好啦。','我下来啦。刚才说到哪儿了？','走了，去瞧瞧船长。','记下来了，回头修修这儿。','让让！我可要落地了。','等船稳一下。好，走。','轮到我上去了吧？','钥匙没掉。都在。','好，下一位。','走啦，小家伙，待会儿见！','眼睛歇好了，该我了。'];
function line(id,j,phase){
 if(phase===0)return seats[j.pose][id%4];
 return phase===1?settled[id]:leaving[id];
}
const api={target,sample,line};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckRest=api;
})(typeof window==='undefined'?globalThis:window);
