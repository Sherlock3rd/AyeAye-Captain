/* Physical items are the source of truth. The eight ship counters are an enumerable
   projection for the crew, damage, guns, existing saves and debugging tools. */
(function(root){
'use strict';
const G=root.DeckGoods||(typeof require==='function'&&require('./deck-goods.js'));
const Grid=root.DeckStowage||(typeof require==='function'&&require('./deck-stowage.js'));
const {MAIN,COLS,ROWS,boxes,span,layout,used}=Grid;
const GRID_VERSION=4;
const stations={
 garden:{name:'菜圃',hint:'用淡水浇灌，收获食材'},
 brewer:{name:'酿酒桶',hint:'将谷物和果实酿成酒水'},
 workshop:{name:'秘制作坊',hint:'制作禁运货，完工即有被查风险'}
};
const recipes={
 cabbage:{at:'garden',input:{seeds:1,water:3},out:6,minutes:60},
 tomato:{at:'garden',input:{seeds:1,water:4},out:5,minutes:75},
 mint:{at:'garden',input:{seeds:1,water:2},out:3,minutes:40},
 ale:{at:'brewer',input:{barley:3,water:2},out:4,minutes:90},
 wine:{at:'brewer',input:{grapes:3,water:1},out:3,minutes:120},
 cider:{at:'brewer',input:{apple:3,water:1},out:4,minutes:75},
 cooler:{at:'brewer',input:{mint:1,orange:2,water:1},out:3,minutes:45},
 flag:{at:'workshop',input:{canvas:2,dye:1},out:2,minutes:90},
 scroll:{at:'workshop',input:{paper:2,dye:1,pearl:1},out:2,minutes:120}
};
const isChef=person=>!!person&&!person.ashore&&!person.portAway&&
 (root.DeckRoster?.profession?.(person)||person.profession||person.role)==='cook';
const perMeal=id=>id==='raw'?2:1;
const starters={seeds:3,barley:6,grapes:3,canvas:2,dye:1};
const ints=n=>Number.isSafeInteger(n)&&n>0;
const empty=n=>Array(n).fill(null);
const equipment=c=>c?.box;
const {units}=G;
const capacity=id=>G.get(id).capacity||1;
const item=(id,n,rot)=>({id,...(G.get(id).capacity?{value:n}:{}),...(rot?{rot:true}:{})});
function binFor(id){
 const g=G.get(id);
 return g&&Object.keys(boxes).find(k=>k!=='galley'&&boxes[k].accept(g));
}
function fits(key,c){
 return key==='main'||!!(c?.id&&Object.hasOwn(boxes,key)&&boxes[key].accept(G.get(c.id)));
}
function copy(bins){
 return Object.fromEntries(Object.entries(bins).map(([k,bin])=>[k,bin.map(c=>c&&{...c})]));
}
function totals(bins){
 const values={};
 for(const bin of Object.values(bins))for(const c of bin)if(c?.id)values[c.id]=(values[c.id]||0)+units(c);
 return values;
}
// Sorting can consolidate the contents of identical supplies. All other
// objects remain distinct, even when they share an ID and orientation.
function regroup(bin){
 const items=[],open=new Map();
 for(const cell of bin){
  if(!cell)continue;
  const c={...cell},limit=G.get(c.id)?.capacity;
  if(limit){
   const target=open.get(c.id);
   if(target){
    const add=Math.min(limit-target.value,c.value);
    target.value+=add;c.value-=add;
    if(target.value===limit)open.delete(c.id);
   }
   if(!c.value)continue;
   if(c.value<limit)open.set(c.id,c);
  }
  items.push(c);
 }
 return items;
}
function mapsOf(bins){
 const result={};
 for(const [key,bin] of Object.entries(bins)){
  const map=layout(bin,key);if(!map)return null;
  result[key]=map;
 }
 return result;
}
function slot(bins,addr,maps){
 if(typeof addr!=='string'||!/^\w+:\d{1,3}$/.test(addr))return null;
 const [key,num]=addr.split(':'),index=Number(num);
 if(!Object.hasOwn(bins,key)||index>=bins[key].length)return null;
 const map=maps?.[key],start=map?.[index]?map[index]-1:index;
 return {key,index:start,bin:bins[key],cell:bins[key][start]};
}
// Purchases and finished goods never silently claim a smuggling compartment.
function destinations(id){
 const key=binFor(id);
 return key&&key!=='secret'?[key,'main']:['main'];
}
// Loose resources from production, replenishment and old saves can top
// up a container. Moving and buying use a separate, whole-item path.
function load(bins,id,n,keys=destinations(id)){
 const limit=capacity(id);
 for(const key of keys){
  const bin=bins[key];
  if(limit>1)for(const cell of bin)if(n&&cell?.id===id){
   const take=Math.min(n,limit-cell.value);cell.value+=take;n-=take;
  }
  if(!n)break;
  const map=layout(bin,key);
  if(!map)return false;
  Grid.place(map,{id},Math.ceil(n/limit),(i,c)=>{
   const take=Math.min(n,limit);
   bin[i]=item(id,take,c.rot);n-=take;
  },Grid.grid(key).w);
  if(!n)break;
 }
 return n===0;
}
function placeWhole(bins,c,keys){
 for(const key of keys){
  const bin=bins[key],map=layout(bin,key);
  let address;
  if(map&&Grid.place(map,c,1,(i,placed)=>{
   bin[i]=placed;address={to:key+':'+i,rot:!!placed.rot};
  },Grid.grid(key).w))return address;
 }
 return false;
}
function remove(bins,id,n,keys=Object.keys(bins).filter(key=>key!=='galley')){
 for(const key of keys){
  const bin=bins[key];
  for(let i=0;i<bin.length&&n;i++){
   const c=bin[i];if(c?.id!==id)continue;
   const amount=units(c);
   if(n>=amount){n-=amount;bin[i]=null;}
   else{c.value-=n;n=0;}
  }
  if(!n)break;
 }
 return n===0;
}
// Sparse numeric checkpoints predate the grid. Keep every stock accessor
// alive on hydration, and reject invalid totals before attempting to pack.
function legacyStock(stock){
 if(!stock||typeof stock!=='object'||Array.isArray(stock))return null;
 const restored={};
 for(const key of G.supplies){
  const n=Object.hasOwn(stock,key)?stock[key]:(key==='bait'?10:0);
  if(!Number.isSafeInteger(n)||n<0)return null;
  restored[key]=n;
 }
 // A sparse legacy save has no layout, so check real packing here.
 try{initial(restored);}catch{return null;}
 return restored;
}
function initial(stock){
 const bins={main:empty(MAIN)};
 let left=0;
 for(const [box,def] of Object.entries(boxes)){
  bins.main[left]={box};left+=def.outer.w;bins[box]=empty(def.size);
 }
 const hold={gridVersion:GRID_VERSION,bins,jobs:{},basis:{},autoFish:true};
 for(const [id,n] of Object.entries({bait:10,...stock,...starters})){
  if(G.get(id)&&ints(n)&&!load(bins,id,n))throw Error('Invalid starting cargo');
 }
 return hold;
}
// Carry the earlier single-slot layout forward without issuing any more
// starter cargo. The three production queues are independent of placement.
function migrateSmall(hold){
 if(hold?.bins?.main?.length!==24||!Array.isArray(hold.bins.main))return hold;
 const stationsSeen=new Set(),cells=[];
 for(const c of hold.bins.main){
  if(c===null)continue;
  if(c?.station&&Object.keys(c).length===1&&Object.hasOwn(stations,c.station))stationsSeen.add(c.station);
  else if(c&&(G.get(c.id)||Object.hasOwn(boxes,c.box)))cells.push(c);
  else return null;
 }
 if(stationsSeen.size!==3)return null;
 const main=Grid.tidy(cells);
 return main?{...hold,bins:{...hold.bins,main}}:null;
}
// Validate the saved board with its own dimensions BEFORE changing addresses.
// Version 2/3 used the same rectangles except for goods that became single
// items. The pre-grid release also shipped bigger stacks of provisions.
const legacyShapes=new Map();
for(const [w,h,ids] of [
 [1,1,'bait seeds pearlBlack pearl ruby jade ring token seal'],
 [1,2,'water rum vial needle comb candle'],
 [2,1,'raw food ammo cargo barley grapes soap bandage salt bark'],
 [2,2,'dye pepper herb mint saltfish honey salve ink dice watch mask cotton nails'],
 [2,3,'lavender ginger plum mead sake cream tonic syrup perfume goblet scroll lantern'],
 [2,4,'wine cider sparkling rose brandy lampOil'],
 [3,1,'timber'],
 [3,2,'cheese loaf carrot shrimp cinnamon onion corn kelp paper brush'],
 [4,2,'splint tools chart silk'],
 [3,4,'rice flour lamp bucket idol violin porcelain eggBlue'],
 [4,3,'pot flag boots kit crown egg coconut bedding canvas bell'],
 [5,3,'ivory tapestry']
])for(const id of ids.split(' '))legacyShapes.set(id,{w,h});
const oldStores={bait:[2,2],seeds:[2,2],rum:[2,4],raw:[3,2],grapes:[3,2],water:[3,4],
 food:[4,3],ammo:[4,3],cargo:[5,4],barley:[3,3],timber:[6,3]};
function oldSpan(c,slots){
 if(!c||!(c.box?Object.hasOwn(boxes,c.box):G.get(c.id)))return null;
 const old=slots&&Object.hasOwn(oldStores,c.id)&&oldStores[c.id];
 const {w,h}=c.box?boxes[c.box]:old?{w:old[0],h:old[1]}:legacyShapes.get(c.id)||{w:3,h:3};
 return c.rot?{w:h,h:w}:{w,h};
}
function migrate(hold,onOverflow){
 if(!hold||hold.gridVersion===GRID_VERSION)return hold;
 const v3=hold.gridVersion===3,v2=hold.gridVersion===2,slots=hold.gridVersion===undefined;
 if(!v3&&!v2&&!slots)return null;
 const small=slots&&hold.bins?.main?.length===24;
 if(small)hold=migrateSmall(hold);
 const old=hold?.bins;
 if(!old||!Array.isArray(old.main))return null;
 const addGalley=slots&&!Object.hasOwn(old,'galley');
 const expected=['main',...Object.keys(boxes).filter(key=>key!=='galley'||!addGalley)];
 if(expected.length!==Object.keys(old).length||!expected.every(key=>Array.isArray(old[key])))return null;
 const sizes={pantry:10,cask:4,lumber:4,powder:4,secret:3,galley:5};
 const original={w:40,h:20,size:800};
 const measure=c=>oldSpan(c,slots);
 const bins={main:empty(MAIN)},expanded={main:[]},pending=[];
 for(const [key,box] of Object.entries(boxes)){
  bins[key]=empty(box.size);expanded[key]=[];
 }
 const modules=new Set(Object.keys(boxes));
 if(addGalley||hold.galleyFixed===true)modules.delete('galley');
 for(const key of expected){
  const bin=old[key],main=key==='main',dims=Grid.grid(key);
  if(main){
   if(!(small?layout(bin):Grid.footprintMap(bin,original,measure)))return null;
  }else if(slots?bin.length!==sizes[key]:!Grid.footprintMap(bin,dims,measure))return null;
  for(const [i,cell] of bin.entries()){
   if(cell===null)continue;
   if(!cell||typeof cell!=='object'||Array.isArray(cell)||
      Object.hasOwn(cell,'rot')&&(!(main||!slots)||cell.rot!==true))return null;
   let n=1,limit=1;
   if(cell.box){
    if(!main||!modules.delete(cell.box)||Object.keys(cell).some(k=>k!=='box'&&k!=='rot'))return null;
   }else{
    const g=G.get(cell.id);
    if(!g||!fits(key,cell)||Object.keys(cell).some(k=>k!=='id'&&k!=='rot'&&k!==(v3?'value':'n')))return null;
    limit=capacity(g.id);
    if(v3){
     if(g.capacity?!ints(cell.value)||cell.value>limit:Object.hasOwn(cell,'value'))return null;
     n=units(cell);
    }else{
     const {w,h}=measure(cell),max=['cargo','seeds','barley','grapes'].includes(g.id)?16:
      w*h<=2?64:w*h<=6?16:1;
     if(!ints(cell.n)||cell.n>(v2?max:g.stockBase))return null;
     n=cell.n;
    }
   }
   const col=main&&!small?i%original.w:i%dims.w;
   const row=Math.floor(i/(main&&!small?original.w:dims.w)),at=row*dims.w+col;
   for(let left=n;left>0;left-=limit){
    const a=cell.box?{...cell}:item(cell.id,Math.min(left,limit),cell.rot);
    expanded[key].push(a);
    // Preserve existing coordinates where space allows. An out-of-range
    // column must never wrap onto a different row in a narrower hold.
    const {w,h}=span(a);
    if(left===n&&(main||!slots)&&col<dims.w&&Grid.canPlace(layout(bins[key],key),at,w,h,dims.w))
     bins[key][at]={...a};
    else pending.push([a,key]);
   }
  }
 }
 if(modules.size)return null;
 let packed=bins;
 for(const [a,key] of pending){
  const keys=key==='main'||key==='galley'||key==='secret'?[key]:[key,'main'];
  const ok=slots&&!a.box?load(bins,a.id,units(a),keys):placeWhole(bins,a,keys);
  if(!ok){
   packed=repackLegacy(expanded,slots);
   if(!packed){onOverflow?.();return null;}
   break;
  }
 }
 // Five-crate saves gain a galley only AFTER all existing goods fit.
 const fixed=addGalley&&!placeWhole(packed,{box:'galley'},['main']);
 return {...hold,gridVersion:GRID_VERSION,bins:packed,...(fixed?{galleyFixed:true}:{})};
}
function repackLegacy(old,slots){
 const main=old.main.slice(),bins={};
 for(const key of Object.keys(boxes)){
  const items=slots?regroup(old[key]):old[key].slice();
  const packed=Grid.tidy(items,key);
  if(packed){bins[key]=packed;continue;}
  // Never expose hidden goods or release reserved kitchen supplies.
  if(key==='galley'||key==='secret')return null;
  const box=boxes[key],map=new Uint16Array(box.size);
  const area=c=>G.get(c.id).w*G.get(c.id).h;
  bins[key]=empty(box.size);
  for(const item of items.sort((a,b)=>area(b)-area(a))){
   if(!Grid.place(map,item,1,(i,c)=>{bins[key][i]=c;},box.w))main.push(item);
  }
 }
 const packed=Grid.tidy(slots?regroup(main):main);
 return packed?{main:packed,...bins}:null;
}
function valid(hold,stock){
 hold=migrate(hold);
 if(!hold||!hold.bins||!hold.jobs||!hold.basis||typeof hold.autoFish!=='boolean'||
    [hold.bins,hold.jobs,hold.basis].some(o=>typeof o!=='object'||Array.isArray(o)))return false;
 const bins=hold.bins,modules=new Set(Object.keys(boxes));
 if(Object.keys(bins).length!==1+Object.keys(boxes).length)return false;
 if(hold.galleyFixed===true)modules.delete('galley');
 else if(Object.hasOwn(hold,'galleyFixed'))return false;
 for(const key of ['main',...Object.keys(boxes)]){
  const bin=bins[key];
  if(!Array.isArray(bin)||bin.length!==(key==='main'?MAIN:boxes[key].size))return false;
  for(const c of bin){
   if(c===null)continue;
   if(!c||typeof c!=='object'||Array.isArray(c))return false;
   if(Object.hasOwn(c,'rot')&&c.rot!==true)return false;
   if(c.box){
    if(key!=='main'||!Object.hasOwn(boxes,c.box)||!modules.delete(c.box)||
       Object.keys(c).some(k=>k!=='box'&&k!=='rot'))return false;
   }else{
    const g=G.get(c.id);
    if(!g||!fits(key,c)||Object.keys(c).some(k=>!['id','value','rot'].includes(k)))return false;
    if(g.capacity?!ints(c.value)||c.value>g.capacity:Object.hasOwn(c,'value'))return false;
   }
  }
 }
 const counts=totals(bins);
 return !modules.size&&!!mapsOf(bins)&&G.supplies.every(id=>stock?.[id]===(counts[id]||0))&&
  Object.entries(hold.jobs).every(([k,j])=>j&&Object.hasOwn(recipes,j.id)&&recipes[j.id].at===k&&Number.isFinite(j.left)&&j.left>=0&&j.left<=recipes[j.id].minutes*60&&Number.isFinite(j.cost)&&j.cost>=0)&&
  Object.entries(hold.basis).every(([k,v])=>G.get(k)&&Number.isFinite(v)&&v>=0);
}
function create(s,{provisionGalley=false}={}){
 const original=s.stock;
 s.hold=initial(original);
 // New voyages only. Leave the first two rows for the captain's next order.
 if(provisionGalley){
  const start=boxes.galley.w*2;
  ['potato','corn','saltfish'].forEach((id,i)=>{s.hold.bins.galley[start+2*i]=item(id,1);});
 }
 let counts=totals(s.hold.bins),revision=0,reason='',maps=mapsOf(s.hold.bins);
 const spaces=new Map();
 const count=id=>counts[id]||0,fail=message=>{reason=message;return false;};
 const basis=id=>s.hold.basis[id]||0;
 const location=addr=>slot(s.hold.bins,addr,maps)?.cell||null;
 const bin=key=>s.hold.bins[key];
 const reserved=id=>bin('galley').reduce((n,c)=>n+(c?.id===id?units(c):0),0);
 const available=id=>count(id)-reserved(id);
 function commit(bins,occupied=mapsOf(bins)){
  if(!occupied)return fail('物品不能重叠或超出仓格边缘');
  maps=occupied;spaces.clear();s.hold.bins=bins;counts=totals(bins);
  for(const id of Object.keys(s.hold.basis))if(!counts[id])delete s.hold.basis[id];
  revision++;reason='';return true;
 }
 function record(key,n,why){
  s.ledger.unshift({key,n,why,day:s.day,hour:Math.floor(s.seconds/3600)});
  s.ledger.length=Math.min(s.ledger.length,50);
 }
 function room(id,order){
  const projection=order?.bins;
  if(!projection&&spaces.has(id))return spaces.get(id);
  const g=G.get(id);if(!g)return 0;
  const limit=capacity(id);
  let space=0;
  for(const key of destinations(id)){
   const cells=projection?projection[key]:bin(key);
   if(g.capacity)for(const c of cells)if(c?.id===id)space+=limit-c.value;
   const occupied=projection?layout(cells,key):maps[key].slice();
   space+=limit*Grid.place(occupied,{id},cells.length,null,Grid.grid(key).w);
  }
  if(!projection)spaces.set(id,space);
  return space;
 }
 const hasRoom=(id,n=1)=>room(id)>=n;
 // A counter item may take a free rectangle or fit into a single supply.
 // Unused portions in two different containers cannot be added together here.
 function fitsOffer(id,n,order){
  const g=G.get(id);
  if(!g||!ints(n)||n>capacity(id))return false;
  if(!g.capacity)return hasRoomForSingle(id,order);
  return destinations(id).some(key=>{
   const cells=order?.bins?.[key]||bin(key);
   return cells.some(c=>c?.id===id&&c.value+n<=g.capacity);
  })||hasRoomForSingle(id,order);
 }
 function hasRoomForSingle(id,order){
  return destinations(id).some(key=>{
   const map=order?.bins?layout(order.bins[key],key):maps[key].slice();
   return !!Grid.place(map,{id},1,null,Grid.grid(key).w);
  });
 }
 // A cart line always moves one whole object. Nothing spills into a
 // second cell behind the player's back, even on a partially full target.
 function placeOrder(bins,id,n,placement){
  if(!placement||typeof placement!=='object'||Array.isArray(placement))return fail('请选择有效仓位');
  const {to,from,rot=false}=placement;
  if(n<0){
   const a=slot(bins,from,maps);
   if(a?.key==='galley')return fail('食材已留给厨师长，请先从烹饪材料箱取回');
   if(to!==undefined||a?.cell?.id!==id)return fail('所选物品已经变化，请重新选择');
   if(-n!==units(a.cell))return fail('只能整件出售，请重新选择');
   a.bin[a.index]=null;
   return true;
  }
  if(from!==undefined||typeof to!=='string'||typeof rot!=='boolean'||!n)return fail('请选择有效仓位');
  const g=G.get(id),key=to.split(':')[0];
  if(n>capacity(id))return fail('每次只能放一件商品');
  const cell=item(id,n,rot);
  if(Object.hasOwn(boxes,key)){
   if(key==='galley')return fail('请先购入，再到仓库把选定的食材交给厨师长');
   if(g.illegal)return fail('私货需先装入明仓，再到仓库藏入暗格');
   if(!boxes[key].accept(g))return fail(boxes[key].name+'不收这种商品');
   if(key===to)return placeWhole(bins,cell,[key])||fail(boxes[key].name+'装不下这件货物');
  }
  const a=slot(bins,to);
  if(!a)return fail('请选择主仓的空格或对应箱子');
  const map=layout(a.bin,key);
  if(map[a.index]){
   const target=a.bin[map[a.index]-1];
   if(target.id!==id||!g.capacity)return fail('这里已有物品，请另选空格');
   if(target.value+n>g.capacity)return fail('这件补给装不下全部余量，请放到空格后再合并');
   target.value+=n;
  }else{
   const {w,h}=span(cell);
   if(!Grid.canPlace(map,a.index,w,h,Grid.grid(key).w))return fail('这里放不下 '+w+'×'+h+' 格，请换位置或旋转');
   a.bin[a.index]=cell;
  }
  return true;
 }
 // Trial packing makes multi-item actions all-or-nothing. Remove ingredients
 // first so a final unit of input can free the slot used by the output.
 function plan(changes,placement){
  reason='';
  const bins=copy(s.hold.bins),entries=Object.entries(changes);
  if(placement&&entries.length!==1)return fail('一次只能为一种商品指定仓位');
  for(const [id,n] of entries){
   const g=G.get(id);
   if(!g||!Number.isSafeInteger(n))return fail('物品或数量无效');
   if(placement)return placeOrder(bins,id,n,placement)?bins:false;
   if(n<0&&!remove(bins,id,-n))return fail(g.name+'不足，还缺 '+(-n-available(id))+' 份'+(reserved(id)?'，厨师长留用的食材需先取回':''));
  }
  for(const [id,n] of entries)if(n>0&&!load(bins,id,n))return fail('没有足够的连续仓格放入'+G.get(id).name);
  return bins;
 }
 // A shop forecast is a disposable trial of the exact same packing
 // operation, including the contents of partially filled supplies.
 function forecast(id,n,placement){
  if(!G.get(id)||!Number.isSafeInteger(n)||!n)return null;
  const prev=reason,bins=plan({[id]:n},placement);reason=prev;
  if(!bins)return null;
  const box=binFor(id);
  return {main:bins.main,used:used(bins.main),box:box||null,slots:box?used(bins[box]):0,inside:box?bins[box]:null};
 }
 // Place lines sequentially on a private copy. A later line sees every
 // earlier footprint and can see pending items as occupied.
 function packOrder(lines,base=s.hold.bins){
  reason='';
  if(!Array.isArray(lines)||!lines.length)return fail('先放入要买的商品');
  const bins=copy(base),changes={},placements=[];
  for(const line of lines){
   const {id,n,placement}=line||{},g=G.get(id);
   if(!g||!ints(n))return fail('物品或数量无效');
   changes[id]=(changes[id]||0)+n;
   if(n>capacity(id))return fail('每次只能放一件商品');
   if(placement!=null){
    const placed=placeOrder(bins,id,n,placement);
    if(!placed)return false;
    placements.push(placed===true?{...placement}:placed);
   }else{
    const placed=placeWhole(bins,item(id,n),destinations(id));
    if(!placed)return fail('没有足够的连续仓格放入'+g.name);
    placements.push(placed);
   }
  }
  return {bins,changes,placements,used:used(bins.main)};
 }
 // A sale identifies the source object, not a quantity taken from the
 // first matching stock. Two addresses in one footprint can never sell twice.
 function packSale(lines,base=s.hold.bins){
  reason='';
  if(!Array.isArray(lines)||!lines.length)return fail('请先把船货放上柜台');
  const bins=copy(base),changes={};
  for(const line of lines){
   const {id,n,from,sourceRot}=line||{};
   if(!G.get(id)||!ints(n))return fail('待售物品无效');
   const a=slot(bins,from,maps);
   if(!a||a.key+':'+a.index!==from||!!a.cell?.rot!==sourceRot)return fail('待售物品的位置或朝向已变');
   if(!placeOrder(bins,id,-n,{from}))return false;
   changes[id]=(changes[id]||0)-n;
  }
  return {bins,changes,used:used(bins.main)};
 }
 // Both sides leave their original inventories only after a complete table
 // can be packed. An incoming piece may use a berth freed by the same deal.
 function tradeTable(outgoing,incoming,why,prices={}){
  if(!outgoing.length&&!incoming.length)return fail('交易桌没有可成交的货物');
  const sold=outgoing.length?packSale(outgoing):{bins:s.hold.bins,changes:{}};
  if(!sold)return false;
  const bought=incoming.length?packOrder(incoming,sold.bins):{bins:sold.bins,changes:{}};
  if(!bought)return false;
  const occupied=mapsOf(bought.bins);
  if(!occupied)return fail('物品不能重叠或超出仓格边缘');
  // Retain the cost of unsold contents, including same-good exchanges.
  for(const [id,n] of Object.entries(bought.changes)){
   const kept=count(id)+(sold.changes[id]||0);
   s.hold.basis[id]=(basis(id)*kept+(prices[id]||0)*n)/(kept+n);
  }
  for(const changes of [sold.changes,bought.changes]){
   for(const [id,n] of Object.entries(changes))record(id,n,why+(n>0?'购入':'售出'));
  }
  return commit(bought.bins,occupied);
 }
 function dispatch(lines,why){
  const trial=packSale(lines);
  return !!trial&&apply(trial.bins,trial.changes,why,{});
 }
 function apply(bins,changes,why,prices){
  if(!bins)return false;
  const occupied=mapsOf(bins);
  if(!occupied)return fail('物品不能重叠或超出仓格边缘');
  for(const [id,n] of Object.entries(changes)){
   if(!n)continue;
   if(n>0)s.hold.basis[id]=(basis(id)*count(id)+(prices[id]||0)*n)/(count(id)+n);
   record(id,n,why);
  }
  return commit(bins,occupied);
 }
 function receive(lines,why,prices={}){
  const plan=packOrder(lines);
  return !!plan&&apply(plan.bins,plan.changes,why,prices);
 }
 // Unseal exactly the selected object. All prizes must fit after freeing
 // that chest and one key. No intermediate inventory is ever committed.
 function openTreasure(addr,purse){
  const bins=copy(s.hold.bins),src=slot(bins,addr,maps),g=G.get(src?.cell?.id);
  if(!g?.coins&&!g?.prizes)return fail('请先选中要开启的宝物');
  src.bin[src.index]=null;
  const changes={[g.id]:-1},why='开启'+g.name;
  if(g.coins){
   if(!Number.isSafeInteger(purse?.gold)||!Number.isSafeInteger(purse.gold+g.coins))return fail('金币余额异常，未开启宝匣');
   if(!apply(bins,changes,why+'，获得 '+g.coins+' 金币',{}))return false;
   purse.gold+=g.coins;
   return {coins:g.coins};
  }
  if(!remove(bins,'chestKey',1))return fail('缺少宝箱钥匙，可向部分商会或黑市客人购买');
  const plan=packOrder(g.prizes.map(id=>({id,n:1})),bins);
  if(!plan)return fail('连续仓格不足，宝箱和钥匙均已保留');
  const cost=basis(g.id)+basis('chestKey'),total=g.prizes.reduce((v,id)=>v+G.get(id).base,0);
  const prices=Object.fromEntries(g.prizes.map(id=>[id,cost*G.get(id).base/total]));
  if(!apply(plan.bins,{...changes,chestKey:-1,...plan.changes},why,prices))return false;
  return {items:g.prizes,placements:plan.placements};
 }
 function exchange(changes,why,prices={},placement){
  return apply(plan(changes,placement),changes,why,prices);
 }
 // Keep direct numeric assignments in old tutorials and development fixtures
 // working without introducing a second inventory. Restore reindexes the
 // actual serialized layout after the checkpoint hydrator replaces it.
 s.stock={};
 for(const id of G.supplies)Object.defineProperty(s.stock,id,{
  enumerable:true,configurable:true,get:()=>count(id),
  set(n){
   if(n===count(id))return;
   const bins=plan({[id]:n-count(id)});
   if(bins)commit(bins);
  }
 });
 function restore(){
  const restored=s.hold?migrate(s.hold):initial(s.stock);
  if(!restored)return fail('旧货舱无法按当前格子完整装入，原存档已保留');
  s.hold=restored;
  return commit(s.hold.bins);
 }
 function movePlan(from,to,n,turn=false,pending){
  const bins=copy(s.hold.bins),a=slot(bins,from,maps),dest=slot(bins,to,maps);
  if(!a?.cell||!dest)return fail('请选择目标仓格');
  const c=a.cell;
  if(n!==undefined&&n!==(c.box?1:units(c)))return fail('物品只能整件移动');
  if(!fits(dest.key,c))return fail(c.box?'箱子只能放在主仓':boxes[dest.key].name+'不收这种货物');
  const same=a.bin===dest.bin&&a.index===dest.index;
  // A multi-cell object can slide by one square over its own footprint.
  const b=same?slot(bins,to):dest,d=b.cell;
  const moved=turn?Grid.turn(c):{...c};
  if(same){
   if(b.index===a.index&&!turn)return fail('请选择另一个仓格');
   a.bin[a.index]=null;b.bin[b.index]=moved;
  }else if(c.value&&d?.id===c.id){
   const add=Math.min(c.value,capacity(c.id)-d.value);
   if(!add)return fail('目标已满，请选择另一件同类补给');
   d.value+=add;c.value-=add;
   if(!c.value)a.bin[a.index]=null;
  }else{
   if(d&&!fits(a.key,d))return fail('这两格不能交换');
   a.bin[a.index]=d;b.bin[b.index]=moved;
  }
  if(!layout(a.bin,a.key)||a.bin!==b.bin&&!layout(b.bin,b.key))return fail('需要完整的连续空位，请移开其他货物或旋转后再放');
  if(pending?.length&&!packOrder(pending,bins))return fail('该位置已留给待购物品，请另选空格');
  return bins;
 }
 function move(from,to,n,turn,pending){
  const bins=movePlan(from,to,n,turn,pending);
  return bins?commit(bins):false;
 }
 function preview(from,to,n,turn,pending){
  const prev=reason,bins=movePlan(from,to,n,turn,pending);reason=prev;
  return !!bins;
 }
 function rotate(addr){return move(addr,addr,undefined,true);}
 function transferPlan(from,n,dest,pending){
  const bins=copy(s.hold.bins),a=slot(bins,from,maps),c=a?.cell;
  if(!c?.id||n!==undefined&&n!==units(c))return fail('物品只能整件移动');
  const key=dest??(a.key==='main'?binFor(c.id):'main');
  if(!key)return fail('该物品仅存放在主仓');
  if(typeof key!=='string'||key===a.key||!fits(key,c))return fail('请选择能存放这种货物的其他箱子');
  if(!placeWhole(bins,c,[key])){
   const index=c.value?bins[key].findIndex(d=>d?.id===c.id&&d.value<capacity(c.id)):-1;
   if(index!==-1)return movePlan(from,key+':'+index,undefined,false,pending);
   return fail((key==='main'?'主仓':boxes[key].name)+'没有足够的连续空格');
  }
  a.bin[a.index]=null;
  if(pending?.length&&!packOrder(pending,bins))return fail('该位置已留给待购物品，请另选空格');
  return bins;
 }
 function transfer(from,n,dest,pending){
  const bins=transferPlan(from,n,dest,pending);
  return bins?commit(bins):false;
 }
 function previewTransfer(from,dest,pending){
  const prev=reason,bins=transferPlan(from,undefined,dest,pending);reason=prev;
  return !!bins;
 }
 function previewCompact(key='main'){
  const bins=copy(s.hold.bins);
  if(!Object.hasOwn(bins,key))return fail('请选择要整理的箱子');
  const cargo=regroup(bins[key]);
  const fitted=key==='main'&&s.hold.galleyFixed&&Grid.tidy([...cargo,{box:'galley'}]);
  const packed=fitted||Grid.tidy(cargo,key);
  // Preview shares the final packing plan without moving the galley.
  if(!packed)return fail('保留原状，现有货物无法再集中摆放');
  bins[key]=packed;
  return {bins,fitted:!!fitted};
 }
 function compact(key='main'){
  const plan=previewCompact(key);if(!plan)return false;
  const {bins,fitted}=plan;
  if(fitted)delete s.hold.galleyFixed;
  return commit(bins);
 }
 function discard(from,n){
  const bins=copy(s.hold.bins),a=slot(bins,from,maps),c=a?.cell;
  if(!c?.id||n!==undefined&&n!==units(c))return fail('只能丢弃整件物品');
  a.bin[a.index]=null;
  record(c.id,-units(c),'丢弃');return commit(bins);
 }
 function start(id){
  if(!Object.hasOwn(recipes,id))return fail('请选择配方');
  const r=recipes[id];
  if(s.hold.jobs[r.at])return fail('该工位正在使用，请先收货');
  const cost=Object.entries(r.input).reduce((v,[k,n])=>v+n*basis(k),0);
  const inputs=Object.fromEntries(Object.entries(r.input).map(([k,n])=>[k,-n]));
  if(!exchange(inputs,stations[r.at].name+'开工'))return false;
  s.hold.jobs[r.at]={id,left:r.minutes*60,cost};
  return true;
 }
 function advance(seconds){
  if(!(seconds>0&&Number.isFinite(seconds)))return;
  for(const job of Object.values(s.hold.jobs))if(job.left>0){
   job.left=Math.max(0,job.left-seconds);
   if(job.left<.00001){job.left=0;revision++;}
  }
 }
 function collect(key){
  const j=s.hold.jobs[key],r=j&&recipes[j.id];
  if(!r||j.left>0)return fail('尚未完工');
  if(!exchange({[j.id]:r.out},stations[key].name+'收货',{[j.id]:j.cost/r.out}))return false;
  delete s.hold.jobs[key];return true;
 }
 function risk(){
  let hidden=0,exposed=0;
  for(const c of bin('secret'))if(c)hidden+=units(c);
  for(const c of bin('main'))if(c?.id&&G.get(c.id).illegal)exposed+=units(c);
  const j=s.hold.jobs.workshop;
  if(j?.left===0)exposed+=recipes[j.id].out;
  return {hidden,exposed};
 }
 function confiscate(){
  const seized={},bins=copy(s.hold.bins);
  function seize(id,n){seized[id]=(seized[id]||0)+n;}
  for(const [i,c] of bins.main.entries())if(c?.id&&G.get(c.id).illegal){
   seize(c.id,units(c));bins.main[i]=null;
  }
  const j=s.hold.jobs.workshop;
  if(j?.left===0){seize(j.id,recipes[j.id].out);delete s.hold.jobs.workshop;}
  for(const [id,n] of Object.entries(seized))record(id,-n,'海关查收');
  commit(bins);return seized;
 }
 function convert(input,id,n,why){
  const cost=Object.entries(input).reduce((total,[key,qty])=>total+basis(key)*qty,0);
  const changes=Object.fromEntries(Object.entries(input).map(([key,qty])=>[key,-qty]));
  return exchange({...changes,[id]:n},why,{[id]:cost/n});
 }
 // Check once per inventory revision. The routine calls this on every
 // simulation tick while the chef walks to the stove. A transfer, shortage,
 // or full pantry cancels the job without charging any ingredient.
 let assessed=-1,meal;
 function kitchen(){
  if(assessed===revision)return meal;
  assessed=revision;
  const rations=totals({galley:bin('galley')});
  let batches=0,total=0;
  for(const [key,q] of Object.entries(rations)){
   const pots=Math.floor(q/perMeal(key));
   batches+=pots;total+=pots*perMeal(key)*G.get(key).foodValue;
  }
  const water=bin('cask').reduce((sum,a)=>sum+units(a),0);
  const cell=bin('galley').find(a=>a&&rations[a.id]>=perMeal(a.id));
  const id=cell?.id,n=id?perMeal(id):0,output=id?n*G.get(id).foodValue:0;
  let error='';
  if(!id)error=used(bin('galley'))?'鲜鱼还差 1 尾':'等待放入食材';
  else if(!water)error='水箱缺淡水';
  else if(!hasRoom('food',output))error='熟食仓位不足';
  meal=Object.freeze({id,n,batches,total,output,water,error,ready:!error});
  return meal;
 }
 function finishMeal(chef){
  if(!isChef(chef))return fail('只有在船的厨师长可以掌勺');
  const {id,n,output,error}=kitchen();
  if(error)return fail(error);
  const bins=copy(s.hold.bins);
  if(!remove(bins,id,n,['galley'])||!remove(bins,'water',1,['cask'])||!load(bins,'food',output))
   return fail('备餐条件已变化，未扣除食材');
  const cost=basis(id)*n+basis('water');
  const ok=apply(bins,{[id]:-n,water:-1,food:output},'厨师长备餐',{food:cost/output});
  // Only an actual cooked batch can empty the chef's usable supply.
  // Moving goods, running out of water or failing to store a meal cannot.
  if(ok&&!kitchen().batches)cargo.onLastMeal?.();
  return ok;
 }
 function makeBait(){
  const ingredient=available('raw')?'raw':'food';
  if(!available(ingredient))return fail('制饵需要 1 份未留给厨师长的鲜鱼或熟食');
  return convert({[ingredient]:1},'bait',4,'船长制饵');
 }
 function use(id,needs){
  if(id==='soap'){
   if(s.clean>=100)return fail('甲板已经洗净');
   if(!exchange({soap:-1},'刷洗甲板'))return false;
   s.clean=Math.min(100,s.clean+15);return true;
  }
  if(id==='tonic'||id==='kit'){
   const patients=needs?.filter(n=>n.sick).slice(0,id==='kit'?3:1);
   if(!patients?.length)return fail('目前没有生病的船员');
   if(!exchange({[id]:-1},'船医巡诊'))return false;
   for(const n of patients){n.sick=false;n.immune=12;}
   return true;
  }
  return fail('该商品不能直接使用');
 }
 const cargo={count,reserved,available,basis,room,hasRoom,fitsOffer,location,bin,move,preview,rotate,transfer,previewTransfer,discard,compact,previewCompact,exchange,forecast,packOrder,receive,tradeTable,packSale,dispatch,
  owner:(i,key='main')=>(maps[key]?.[i]||0)-1,can:(changes,placement)=>!!plan(changes,placement),
  restore,start,advance,collect,risk,confiscate,kitchen,finishMeal,makeBait,use,openTreasure,
  get hold(){return s.hold},get revision(){return revision},get reason(){return reason}};
 return cargo;
}
const api={create,initial,legacyStock,migrate,valid,GRID_VERSION,MAIN,COLS,ROWS,boxes,stations,recipes,isChef,perMeal,binFor,used,equipment,span,layout};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckCargo=api;
})(typeof window==='undefined'?globalThis:window);
