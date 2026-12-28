/* Every item on the main deck is stored once at its top-left cell. A
   transient owner map resolves all occupied squares to that same stack. */
(function(root){
'use strict';
const G=root.DeckGoods||(typeof require==='function'&&require('./deck-goods.js'));
const COLS=40,ROWS=20,MAIN=COLS*ROWS;
// A galley reservation is explicit. Only primary ingredients qualify, so the
// chef can't turn seeds, seasoning, cooked rations or captain's bait into meals.
const ingredients=Object.freeze('raw barley grapes cabbage tomato orange apple potato carrot onion corn rice flour loaf cheese saltfish bacon egg coconut shrimp kelp'.split(' '));
const boxes={
 pantry:{name:'食物箱',w:7,h:5,size:10,accept:g=>g.group==='food',hint:'食材、熟食和船长鱼饵'},
 cask:{name:'水箱',w:5,h:6,size:4,accept:g=>g.id==='water',hint:'只装船用淡水'},
 lumber:{name:'木材箱',w:8,h:4,size:4,accept:g=>g.id==='timber',hint:'只装木材与修复材料'},
 powder:{name:'弹药箱',w:6,h:5,size:4,accept:g=>g.id==='ammo',hint:'只装舰炮炮弹'},
 secret:{name:'违禁品箱',w:5,h:4,size:3,accept:g=>g.illegal,hint:'箱内私货可躲过海关查验'},
 galley:{name:'烹饪材料箱',w:6,h:4,size:5,accept:g=>ingredients.includes(g.id),hint:'厨师长按格位顺序取料，淡水由水箱供应'}
};
function span(c){
 const def=c?.box?boxes[c.box]:G.get(c?.id);
 if(!def)return null;
 return c.rot?{w:def.h,h:def.w}:{w:def.w,h:def.h};
}
function turn(c){
 const v={...c};
 if(v.rot)delete v.rot;else v.rot=true;
 return v;
}
function canPlace(map,i,w,h){
 if(!Number.isInteger(i)||i<0||i%COLS+w>COLS||i+(h-1)*COLS+w>MAIN)return false;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(map[i+y*COLS+x])return false;
 return true;
}
function paint(map,i,w,h){
 for(let y=0;y<h;y++)map.fill(i+1,i+y*COLS,i+y*COLS+w);
}
function layout(bin){
 if(!Array.isArray(bin)||bin.length!==MAIN)return null;
 const map=new Uint16Array(MAIN);
 for(let i=0;i<MAIN;i++){
  if(!bin[i])continue;
  const rect=span(bin[i]);
  if(!rect||!rect.w||!rect.h||!canPlace(map,i,rect.w,rect.h))return null;
  paint(map,i,rect.w,rect.h);
 }
 return map;
}
function used(bin){
 let n=0;
 for(const c of bin)if(c){
  if(bin.length!==MAIN){n++;continue;}
  const {w,h}=span(c);n+=w*h;
 }
 return n;
}
// The quote and the committed order follow the same first-fit search,
// including rotation. Newly filled squares can never free an earlier start.
function place(map,prototype,num,onPlace){
 const {w,h}=span(prototype);
 let count=0;
 for(let i=0;i<MAIN&&count<num;i++){
  if(map[i])continue;
  const rot=!canPlace(map,i,w,h);
  if(rot&&(w===h||!canPlace(map,i,h,w)))continue;
  paint(map,i,rot?h:w,rot?w:h);
  if(onPlace)onPlace(i,rot?turn(prototype):{...prototype});
  count++;
 }
 return count;
}
function tidy(stacks){
 // Use large rectangles first. Try several stable orderings in case a
 // particular aspect ratio strands empty rows at the bottom.
 const shapes=stacks.map((cell,i)=>({cell,i,...span(cell)}));
 for(const score of [p=>p.w*p.h,p=>p.h,p=>p.w,p=>Math.max(p.w,p.h)]){
  const map=new Uint16Array(MAIN),packed=Array(MAIN).fill(null);
  shapes.sort((a,b)=>score(b)-score(a)||a.i-b.i);
  if(shapes.every(({cell})=>place(map,cell,1,(i,c)=>{packed[i]=c;})))return packed;
 }
 return null;
}
const api={COLS,ROWS,MAIN,boxes,span,turn,canPlace,layout,used,place,tidy};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckStowage=api;
})(typeof window==='undefined'?globalThis:window);
