/* Stacks are the source of truth. The eight ship counters are an enumerable
   projection for the crew, damage, guns, existing saves and debugging tools. */
(function(root){
'use strict';
const G=root.DeckGoods||(typeof require==='function'&&require('./deck-goods.js'));
const Grid=root.DeckStowage||(typeof require==='function'&&require('./deck-stowage.js'));
const {MAIN,COLS,ROWS,boxes,span,layout,used}=Grid;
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
 for(const bin of Object.values(bins))for(const c of bin)if(c?.id)values[c.id]=(values[c.id]||0)+c.n;
 return values;
}
function slot(bins,addr,map){
 if(typeof addr!=='string'||!/^\w+:\d{1,3}$/.test(addr))return null;
 const [key,num]=addr.split(':'),index=Number(num);
 if(!Object.hasOwn(bins,key)||index>=bins[key].length)return null;
 const start=key==='main'&&map?.[index]?map[index]-1:index;
 return {key,index:start,bin:bins[key],cell:bins[key][start]};
}
// Purchases and finished goods never silently claim a smuggling compartment.
function destinations(id){
 const key=binFor(id);
 return key&&key!=='secret'?[key,'main']:['main'];
}
function load(bins,id,n,keys=destinations(id)){
 const limit=G.get(id).stack;
 for(const key of keys){
  const bin=bins[key];
  for(const cell of bin)if(n&&cell?.id===id){
   const take=Math.min(n,limit-cell.n);cell.n+=take;n-=take;
  }
  if(!n)break;
  if(key==='main'){
   const map=layout(bin);
   if(!map)return false;
   Grid.place(map,{id},Math.ceil(n/limit),(i,c)=>{
    c.n=Math.min(n,limit);bin[i]=c;n-=c.n;
   });
  }else{
   for(let i=0;i<bin.length&&n;i++)if(!bin[i]){
    const take=Math.min(n,limit);
    bin[i]={id,n:take};n-=take;
   }
  }
  if(!n)break;
 }
 return n===0;
}
function remove(bins,id,n,keys=Object.keys(bins).filter(key=>key!=='galley')){
 for(const key of keys){
  const bin=bins[key];
  for(let i=0;i<bin.length&&n;i++){
   const c=bin[i];if(c?.id!==id)continue;
   const take=Math.min(c.n,n);
   n-=take;c.n-=take;if(!c.n)bin[i]=null;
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
 for(const [key,max] of Object.entries(G.capacities)){
  const n=Object.hasOwn(stock,key)?stock[key]:(key==='bait'?10:0);
  if(!Number.isSafeInteger(n)||n<0||n>max)return null;
  restored[key]=n;
 }
 return restored;
}
function initial(stock){
 const bins={main:empty(MAIN)};
 let left=0;
 for(const [box,def] of Object.entries(boxes)){
  bins.main[left]={box};left+=def.w;bins[box]=empty(def.size);
 }
 const hold={bins,jobs:{},basis:{},autoFish:true};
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
// Older layouts have five crates. Add an EMPTY galley without touching
// any goods or rotating existing stacks. On a packed old ship the galley
// stays in the kitchen until the first successful main-hold sort with room.
function migrate(hold){
 hold=migrateSmall(hold);
 const bins=hold?.bins;
 if(!bins||Object.hasOwn(bins,'galley')||!Array.isArray(bins.main))return hold;
 const map=layout(bins.main);
 if(!map||bins.main.some(a=>a?.box==='galley'))return null;
 const main=bins.main.slice();
 const placed=Grid.place(map,{box:'galley'},1,(i,a)=>{main[i]=a;});
 return {...hold,bins:{...bins,main,galley:empty(boxes.galley.size)},...(!placed?{galleyFixed:true}:{})};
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
   if(Object.hasOwn(c,'rot')&&(key!=='main'||c.rot!==true))return false;
   if(c.box){
    if(key!=='main'||!Object.hasOwn(boxes,c.box)||!modules.delete(c.box)||
       Object.keys(c).some(k=>k!=='box'&&k!=='rot'))return false;
   }else if(!G.get(c.id)||!ints(c.n)||c.n>G.get(c.id).stack||!fits(key,c)||
     Object.keys(c).some(k=>!['id','n','rot'].includes(k)))return false;
  }
 }
 const counts=totals(bins);
 return !modules.size&&!!layout(bins.main)&&Object.entries(G.capacities).every(([id,max])=>(counts[id]||0)<=max&&stock?.[id]===(counts[id]||0))&&
  Object.entries(hold.jobs).every(([k,j])=>j&&Object.hasOwn(recipes,j.id)&&recipes[j.id].at===k&&Number.isFinite(j.left)&&j.left>=0&&j.left<=recipes[j.id].minutes*60&&Number.isFinite(j.cost)&&j.cost>=0)&&
  Object.entries(hold.basis).every(([k,v])=>G.get(k)&&Number.isFinite(v)&&v>=0);
}
function create(s){
 const original=s.stock;
 s.hold=initial(original);
 let counts=totals(s.hold.bins),revision=0,reason='',map=layout(s.hold.bins.main);
 const spaces=new Map();
 const count=id=>counts[id]||0,fail=message=>{reason=message;return false;};
 const basis=id=>s.hold.basis[id]||0;
 const location=addr=>slot(s.hold.bins,addr,map)?.cell||null;
 const bin=key=>s.hold.bins[key];
 const reserved=id=>bin('galley').reduce((n,c)=>n+(c?.id===id?c.n:0),0);
 const available=id=>count(id)-reserved(id);
 function commit(bins){
  const occupied=layout(bins.main);
  if(!occupied)return fail('物品不能重叠或超出主仓边缘');
  map=occupied;spaces.clear();s.hold.bins=bins;counts=totals(bins);
  for(const id of Object.keys(s.hold.basis))if(!counts[id])delete s.hold.basis[id];
  revision++;reason='';return true;
 }
 function record(key,n,why){
  s.ledger.unshift({key,n,why,day:s.day,hour:Math.floor(s.seconds/3600)});
  s.ledger.length=Math.min(s.ledger.length,50);
 }
 function room(id){
  if(spaces.has(id))return spaces.get(id);
  const g=G.get(id);if(!g)return 0;
  const max=(G.capacities[id]??Infinity)-count(id);
  let space=0;
  for(const key of destinations(id)){
   for(const c of bin(key)){
    if(c?.id===id)space+=g.stack-c.n;
    else if(!c&&key!=='main')space+=g.stack;
   }
  }
  if(space<max)space+=g.stack*Grid.place(map.slice(),{id},Math.ceil((max-space)/g.stack));
  const n=Math.max(0,Math.min(space,max));spaces.set(id,n);return n;
 }
 const hasRoom=(id,n=1)=>room(id)>=n;
 // A picked sale removes units only from the selected stack. For a manual
 // purchase place the first stack at the chosen cell, then auto-pack any
 // overflow. Never use the hidden compartment as a purchase destination.
 function placeOrder(bins,id,n,placement){
  if(!placement||typeof placement!=='object'||Array.isArray(placement))return fail('请选择有效仓位');
  const {to,from,rot=false}=placement;
  if(n<0){
   const a=slot(bins,from,map);
   if(a?.key==='galley')return fail('食材已留给厨师长，请先从烹饪材料箱取回');
   if(to!==undefined||a?.cell?.id!==id)return fail('所选货堆已经变化，请重新选择');
   if(-n>a.cell.n)return fail('本堆只有 '+a.cell.n+' 件，可切换到整船出售');
   a.cell.n+=n;
   if(!a.cell.n)a.bin[a.index]=null;
   return true;
  }
  if(from!==undefined||typeof to!=='string'||typeof rot!=='boolean'||!n)return fail('请选择有效仓位');
  const item=G.get(id);
  if(Object.hasOwn(boxes,to)){
   if(to==='galley')return fail('请先购入，再到仓库把选定的食材交给厨师长');
   if(item.illegal)return fail('私货需先装入明仓，再到仓库藏入暗格');
   if(!boxes[to].accept(item))return fail(boxes[to].name+'不收这种商品');
   return load(bins,id,n,[to])||fail(boxes[to].name+'装不下这批货');
  }
  const a=slot(bins,to,map);
  if(!a||a.key!=='main')return fail('请选择主仓的空格或对应箱子');
  const stack=a.cell;
  if(stack){
   if(stack.id!==id)return fail('这里已有货物，请另选空格');
   const add=Math.min(n,item.stack-stack.n);
   if(!add)return fail('这一堆已满，请另选空格');
   stack.n+=add;n-=add;
  }else{
   const cell={id,n:Math.min(n,item.stack)};
   if(rot)cell.rot=true;
   const {w,h}=span(cell);
   if(!Grid.canPlace(map,a.index,w,h))return fail('这里放不下 '+w+'×'+h+' 格，请换位置或旋转');
   a.bin[a.index]=cell;n-=cell.n;
  }
  return !n||load(bins,id,n)||fail('余下的货物放不下，请减少件数');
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
   if(count(id)+n>(G.capacities[id]??Infinity))return fail(g.name+'已达储量上限');
   if(placement)return placeOrder(bins,id,n,placement)?bins:false;
   if(n<0&&!remove(bins,id,-n))return fail(g.name+'不足，还缺 '+(-n-available(id))+' 份'+(reserved(id)?'，厨师长留用的食材需先取回':''));
  }
  for(const [id,n] of entries)if(n>0&&!load(bins,id,n))return fail('没有足够的仓格放入'+G.get(id).name);
  return bins;
 }
 // A shop forecast is a disposable trial of the exact same packing
 // operation, including partially filled stacks and crate overflow.
 function forecast(id,n,placement){
  if(!G.get(id)||!Number.isSafeInteger(n)||!n)return null;
  const prev=reason,bins=plan({[id]:n},placement);reason=prev;
  if(!bins)return null;
  const box=binFor(id);
  return {main:bins.main,used:used(bins.main),box:box||null,slots:box?used(bins[box]):0,inside:box?bins[box]:null};
 }
 function exchange(changes,why,prices={},placement){
  const bins=plan(changes,placement);if(!bins)return false;
  for(const [id,n] of Object.entries(changes)){
   if(!n)continue;
   if(n>0)s.hold.basis[id]=(basis(id)*count(id)+(prices[id]||0)*n)/(count(id)+n);
   record(id,n,why);
  }
  return commit(bins);
 }
 // Keep direct numeric assignments in old tutorials and development fixtures
 // working without introducing a second inventory. Restore reindexes the
 // actual serialized layout after the checkpoint hydrator replaces it.
 s.stock={};
 for(const id of Object.keys(G.capacities))Object.defineProperty(s.stock,id,{
  enumerable:true,configurable:true,get:()=>count(id),
  set(n){
   if(n===count(id))return;
   const bins=plan({[id]:n-count(id)});
   if(bins)commit(bins);
  }
 });
 function restore(){
  s.hold=s.hold?migrate(s.hold):initial(s.stock);
  return commit(s.hold.bins);
 }
 function movePlan(from,to,n,turn=false){
  const bins=copy(s.hold.bins),a=slot(bins,from,map),dest=slot(bins,to,map);
  if(!a?.cell||!dest)return fail('请选择目标仓格');
  const c=a.cell,qty=n??c.n??1;
  if(!ints(qty)||qty>(c.n??1))return fail('所选数量已变化');
  if(!fits(dest.key,c))return fail(c.box?'箱子只能放在主仓':boxes[dest.key].name+'不收这种货物');
  const same=a.bin===dest.bin&&a.index===dest.index;
  // A full stack can slide by one square over its own footprint.
  const b=same?slot(bins,to):dest;
  const moved=turn?Grid.turn(c):{...c};
  if(b.key!=='main')delete moved.rot;
  if(same){
   if(qty!==(c.n??1)||b.index===a.index&&(!turn||a.key!=='main'))return fail('请选择另一个仓格');
   a.bin[a.index]=null;b.bin[b.index]=moved;
  }else{
   const d=b.cell;
   if(c.id&&d?.id===c.id){
    if(d.n+qty>G.get(c.id).stack)return fail('目标堆叠剩余空间 '+(G.get(c.id).stack-d.n));
    d.n+=qty;c.n-=qty;if(!c.n)a.bin[a.index]=null;
   }else if(!d&&qty<c.n){
    c.n-=qty;b.bin[b.index]={...moved,n:qty};
   }else{
    if(c.id&&qty!==c.n)return fail('拆堆请选择空格或同类货物');
    if(d&&!fits(a.key,d))return fail('这两格不能交换');
    if(d&&a.key!=='main')delete d.rot;
    a.bin[a.index]=d;b.bin[b.index]=moved;
   }
  }
  if(!layout(bins.main))return fail('需要完整的连续空位，请移开其他货物或旋转后再放');
  return bins;
 }
 function move(from,to,n,turn){
  const bins=movePlan(from,to,n,turn);
  return bins?commit(bins):false;
 }
 function preview(from,to,n,turn){
  const prev=reason,bins=movePlan(from,to,n,turn);reason=prev;
  return !!bins;
 }
 function rotate(addr){return move(addr,addr,undefined,true);}
 function transfer(from,n,dest){
  const bins=copy(s.hold.bins),a=slot(bins,from,map),c=a?.cell;
  if(!c?.id||!ints(n)||n>c.n)return fail('请重新选择货物数量');
  const key=dest??(a.key==='main'?binFor(c.id):'main');
  if(!key)return fail('该物品仅存放在主仓');
  if(typeof key!=='string'||key===a.key||!fits(key,c))return fail('请选择能存放这种货物的其他箱子');
  if(!load(bins,c.id,n,[key]))return fail((key==='main'?'主仓':boxes[key].name)+'空间不足，可减少移入数量');
  c.n-=n;if(!c.n)a.bin[a.index]=null;
  return commit(bins);
 }
 function compact(key='main'){
  const bins=copy(s.hold.bins);
  if(!Object.hasOwn(bins,key))return fail('请选择要整理的箱子');
  const bin=bins[key],stacks=totals({bin});
  if(key==='main'){
   const items=[];
   for(const [id,total] of Object.entries(stacks)){
    const limit=G.get(id).stack;
    for(let n=total;n>0;n-=limit)items.push({id,n:Math.min(n,limit)});
   }
   const cargo=[...bin.filter(c=>c?.box),...items];
   const fitted=s.hold.galleyFixed&&Grid.tidy([...cargo,{box:'galley'}]);
   const packed=fitted||Grid.tidy(cargo);
   if(fitted)delete s.hold.galleyFixed;
   if(!packed)return fail('保留原状，现有货物无法再集中摆放');
   bins.main=packed;
  }else{
   bin.fill(null);
   for(const [id,n] of Object.entries(stacks))if(!load(bins,id,n,[key]))return fail('整理失败');
  }
  return commit(bins);
 }
 function discard(from,n){
  const bins=copy(s.hold.bins),a=slot(bins,from,map),c=a?.cell;
  if(!c?.id||!ints(n)||n>c.n)return fail('请重新选择货物数量');
  c.n-=n;if(!c.n)a.bin[a.index]=null;
  record(c.id,-n,'丢弃');return commit(bins);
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
  for(const c of bin('secret'))if(c)hidden+=c.n;
  for(const c of bin('main'))if(c?.id&&G.get(c.id).illegal)exposed+=c.n;
  const j=s.hold.jobs.workshop;
  if(j?.left===0)exposed+=recipes[j.id].out;
  return {hidden,exposed};
 }
 function confiscate(){
  const seized={},bins=copy(s.hold.bins);
  function seize(id,n){seized[id]=(seized[id]||0)+n;}
  for(const [i,c] of bins.main.entries())if(c?.id&&G.get(c.id).illegal){
   seize(c.id,c.n);bins.main[i]=null;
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
  const batches=Object.entries(rations).reduce((sum,[key,n])=>sum+Math.floor(n/perMeal(key)),0);
  const water=bin('cask').reduce((sum,a)=>sum+(a?.n||0),0);
  const cell=bin('galley').find(a=>a&&rations[a.id]>=perMeal(a.id));
  const id=cell?.id,n=id?perMeal(id):0;
  let error='';
  if(!id)error=used(bin('galley'))?'鲜鱼还差 1 尾':'等待放入食材';
  else if(!water)error='水箱缺淡水';
  else if(!hasRoom('food',2))error='熟食仓位不足';
  meal=Object.freeze({id,n,batches,water,error,ready:!error});
  return meal;
 }
 function finishMeal(chef){
  if(!isChef(chef))return fail('只有在船的厨师长可以掌勺');
  const {id,n,error}=kitchen();
  if(error)return fail(error);
  const bins=copy(s.hold.bins);
  if(!remove(bins,id,n,['galley'])||!remove(bins,'water',1,['cask'])||!load(bins,'food',2))
   return fail('备餐条件已变化，未扣除食材');
  const cost=basis(id)*n+basis('water');
  s.hold.basis.food=(basis('food')*count('food')+cost)/(count('food')+2);
  for(const [key,delta] of [[id,-n],['water',-1],['food',2]])record(key,delta,'厨师长备餐');
  return commit(bins);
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
 return {count,reserved,available,basis,room,hasRoom,location,bin,move,preview,rotate,transfer,discard,compact,exchange,forecast,
  owner:i=>map[i]?map[i]-1:-1,can:(changes,placement)=>!!plan(changes,placement),
  restore,start,advance,collect,risk,confiscate,kitchen,finishMeal,makeBait,use,
  get hold(){return s.hold},get revision(){return revision},get reason(){return reason}};
}
const api={create,initial,legacyStock,migrate,valid,MAIN,COLS,ROWS,boxes,stations,recipes,isChef,perMeal,binFor,used,equipment,span,layout};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckCargo=api;
})(typeof window==='undefined'?globalThis:window);
