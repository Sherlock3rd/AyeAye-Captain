/* Every item in a compartment is stored once at its top-left cell. A
   transient owner map resolves all occupied squares to that same object. */
(function(root){
'use strict';
const G=root.DeckGoods||(typeof require==='function'&&require('./deck-goods.js'));
const COLS=25,ROWS=16,MAIN=COLS*ROWS;
// The chest's footprint is independent from the slots inside it.
const crate=Object.freeze({w:4,h:2});
// A galley reservation is explicit. Only primary ingredients qualify, so the
// chef can't turn seeds, seasoning, cooked rations or captain's bait into meals.
const ingredients=Object.freeze('raw barley grapes cabbage tomato orange apple potato carrot onion corn rice flour loaf cheese saltfish bacon egg coconut shrimp kelp'.split(' '));
const boxes={
 pantry:{name:'食物箱',w:7,h:5,accept:g=>g.group==='food',hint:'食材、熟食和船长鱼饵'},
 cask:{name:'水箱',w:5,h:6,accept:g=>g.id==='water',hint:'只装船用淡水'},
 lumber:{name:'木材箱',w:8,h:4,accept:g=>g.id==='timber',hint:'只装木材与修复材料'},
 powder:{name:'弹药箱',w:6,h:5,accept:g=>g.id==='ammo',hint:'只装舰炮炮弹'},
 secret:{name:'违禁品箱',w:5,h:4,accept:g=>g.illegal,hint:'箱内私货可躲过海关查验'},
 galley:{name:'烹饪材料箱',w:6,h:4,accept:g=>ingredients.includes(g.id),hint:'厨师长按格位顺序取料，淡水由水箱供应'}
};
for(const box of Object.values(boxes)){
 Object.assign(box,{outer:crate,size:box.w*box.h,tag:'special',stack:1});
 Object.freeze(box);
}
const main={w:COLS,h:ROWS,size:MAIN};
const grid=(key='main')=>key==='main'?main:boxes[key];
function span(c){
 const def=c?.box?boxes[c.box]?.outer:G.get(c?.id);
 if(!def)return null;
 return c.rot?{w:def.h,h:def.w}:{w:def.w,h:def.h};
}
function turn(c){
 const v={...c};
 if(v.rot)delete v.rot;else v.rot=true;
 return v;
}
function canPlace(map,i,w,h,cols=COLS){
 if(!Number.isInteger(i)||i<0||i%cols+w>cols||i+(h-1)*cols+w>map.length)return false;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(map[i+y*cols+x])return false;
 return true;
}
function paint(map,i,w,h,cols){
 for(let y=0;y<h;y++)map.fill(i+1,i+y*cols,i+y*cols+w);
}
function footprintMap(bin,dims,measure=span){
 if(!dims||!Array.isArray(bin)||bin.length!==dims.size)return null;
 const map=new Uint16Array(bin.length);
 for(let i=0;i<bin.length;i++){
  if(!bin[i])continue;
  const rect=measure(bin[i]);
  if(!rect||!rect.w||!rect.h||!canPlace(map,i,rect.w,rect.h,dims.w))return null;
  paint(map,i,rect.w,rect.h,dims.w);
 }
 return map;
}
function layout(bin,key='main'){return footprintMap(bin,grid(key));}
function used(bin){
 let n=0;
 for(const c of bin)if(c){
  const {w,h}=span(c);n+=w*h;
 }
 return n;
}
// The quote and the committed order follow the same first-fit search,
// including rotation. Newly filled squares can never free an earlier start.
function place(map,prototype,num,onPlace,cols=COLS){
 const {w,h}=span(prototype);
 let count=0;
 for(let i=0;i<map.length&&count<num;i++){
  if(map[i])continue;
  const rot=!canPlace(map,i,w,h,cols);
  if(rot&&(w===h||!canPlace(map,i,h,w,cols)))continue;
  paint(map,i,rot?h:w,rot?w:h,cols);
  if(onPlace)onPlace(i,rot?turn(prototype):{...prototype});
  count++;
 }
 return count;
}
function tidy(stacks,key='main'){
 // Use large rectangles first. Try several stable orderings in case a
 // particular aspect ratio strands empty rows at the bottom.
 const shapes=stacks.map((cell,i)=>({cell,i,...span(cell)})),dims=grid(key);
 for(const score of [p=>p.w*p.h,p=>p.h,p=>p.w,p=>Math.max(p.w,p.h)]){
  const map=new Uint16Array(dims.size),packed=Array(dims.size).fill(null);
  shapes.sort((a,b)=>score(b)-score(a)||a.i-b.i);
  if(shapes.every(({cell})=>place(map,cell,1,(i,c)=>{packed[i]=c;},dims.w)))return packed;
 }
 return null;
}
const api={COLS,ROWS,MAIN,boxes,grid,span,turn,canPlace,footprintMap,layout,used,place,tidy};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckStowage=api;
})(typeof window==='undefined'?globalThis:window);
