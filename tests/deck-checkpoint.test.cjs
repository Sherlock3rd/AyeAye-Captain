const {test}=require('node:test'),assert=require('node:assert/strict'),C=require('../src/deck-checkpoint.js');
function fixture(){return {ports:{docked:'a',phase:'moored',gold:100},ships:{current:'nemesis'},crew:Array.from({length:16},(_,id)=>({id})),motion:{north:0,east:0,anchored:true},flood:{sinking:false,water:[0,0,0,0,0]},modules:Array.from({length:30},(_,id)=>({id})),life:{stock:{food:10}},journal:{},passage:{stage:0,path:['a']},voyage:{ships:[]},fte:{stage:'depart'},rescue:{tasks:[]},systems:{},wind:{},steering:{},routine:{},damage:{fires:[],health:100},fleetHistory:[]};}
test('checkpoint retains last successful departure on failed write and snapshots independently',()=>{
 const data=fixture(),items=new Map(),storage={getItem:k=>items.get(k),setItem:(k,v)=>items.set(k,v)};let restored;
 const c=C.create({storage,capture:()=>data,apply:d=>restored=d});assert.equal(c.save('a'),true);data.ports.gold=0;
 storage.setItem=()=>{throw Error('quota')};assert.equal(c.save('a'),false);assert.equal(c.restore(),true);assert.equal(restored.ports.gold,100);
 const second=C.create({storage,capture:()=>data,apply:d=>restored=d});assert.equal(second.restore(),true);assert.equal(restored.ports.gold,100);
});
test('invalid or incompatible checkpoints are not applied',()=>{
 const good={version:1,port:'a',data:fixture()};assert.equal(C.valid(good),true);
 for(const mutate of [s=>s.version=2,s=>delete s.data.damage,s=>s.data.fte.stage='escape',s=>s.data.passage.stage=22,s=>s.data.life.stock.food=Infinity]){const s=structuredClone(good);mutate(s);assert.equal(C.valid(s),false);}
 for(const raw of ['{',JSON.stringify({...good,version:2})]){const c=C.create({storage:{getItem:()=>raw},capture:fixture,apply:()=>assert.fail('must not restore')});assert.equal(c.restore(),false);assert.ok(c.error);}
});
test('hydrate preserves captured arrays, objects and functions while removing voyage-only state',()=>{
 const stock={food:10},crew=[{id:0,hp:10}],fn=()=>1,target={stock,crew,fn,seaOnly:true};
 C.hydrate(target,{stock:{food:20},crew:[{id:0,hp:30}]});assert.equal(target.stock,stock);assert.equal(target.crew,crew);assert.equal(target.fn,fn);assert.equal(crew[0].hp,30);assert.ok(!('seaOnly'in target));
});
