const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../src/deck-checkpoint.js'),S=require('../src/deck-title-saves.js');
const A=require('../src/deck-adventure.js');
const sample=require('./fixtures/fte-departure.json');
function raw(gold){
 const record=structuredClone(sample);
 record.data.ports.gold=gold;
 return JSON.stringify(record);
}
function setup(entries=[]){
 const values=new Map(entries);
 const storage={
  getItem:key=>values.get(key)??null,
  setItem:(key,value)=>values.set(key,value),
  removeItem:key=>values.delete(key)
 };
 const menu=S.create(()=>storage);
 const game=(capture,apply)=>C.create({storage,archive:menu,capture,apply});
 return {values,storage,menu,game};
}
function journal(){
 const book={};
 A.record(book,A.roll(()=>.22),1);
 return JSON.stringify(book);
}
test('a clean profile can start without a fake save or changes to other storage',()=>{
 const {menu,values}=setup([['other','untouched']]);
 assert.deepEqual(menu.status(),{available:false,hasProgress:false,error:''});
 assert.deepEqual(menu.list(),[]);
 assert.equal(menu.load('unknown').ok,false);
 assert.ok(menu.newGame().ok);
 assert.deepEqual([...values],[['other','untouched']]);
});
test('a single existing berth can be continued, archived and restored with its catch journal',()=>{
 const old=raw(723),book=journal();
 const {menu,values,game}=setup([[C.KEY,old],[C.CATCH_KEY,book]]);
 const row=menu.list()[0];
 assert.deepEqual({...row,id:null},{id:null,current:true,port:'a',portName:'晨潮港',
  ship:'nemesis',shipName:'nemesis',captainGender:'male',day:1,gold:723,savedAt:sample.savedAt});
 assert.deepEqual(menu.status(),{available:true,hasProgress:true,error:''});
 assert.ok(menu.load(row.id).ok);
 assert.deepEqual([...values],[[C.KEY,old],[C.CATCH_KEY,book]]);
 assert.ok(menu.newGame().ok);
 assert.equal(values.has(C.KEY),false);
 assert.equal(values.has(C.CATCH_KEY),false);
 assert.equal(game().available,false);
 assert.deepEqual(menu.list(),[{...row,current:false}]);
 assert.ok(menu.load(row.id).ok);
 assert.equal(values.get(C.KEY),old);
 assert.equal(values.get(C.CATCH_KEY),book);
 let restored;
 assert.ok(game(null,data=>{restored=data;}).restore());
 assert.equal(restored.ports.gold,723);
 assert.deepEqual(restored.life.collection,A.cleanBook(JSON.parse(book)));
 assert.equal(menu.list().length,1);
});
test('the captain belongs to a voyage, including after swapping berths and updating a lesson',()=>{
 const old=raw(400),data=structuredClone(sample.data);
 const {menu,values,game}=setup([[C.KEY,old]]);
 data.captainGender='female';
 const cp=game(()=>data);
 assert.ok(cp.save('a'));cp.completeGalley();
 const [now,prior]=menu.list();
 assert.deepEqual([now.captainGender,prior.captainGender],['female','male']);
 assert.ok(menu.load(prior.id).ok);
 assert.equal(values.get(C.KEY),old);
 assert.ok(menu.load(now.id).ok);
 assert.ok(game(null,d=>assert.equal(d.captainGender,'female')).restore());
 for(const value of ['other',null,1,{},['female']]){
  data.captainGender=value;
  values.set(C.KEY,JSON.stringify({...sample,data}));
  assert.equal(menu.list()[0].captainGender,'male');
 }
});
test('departures retain the latest three prior slots and swapping does not duplicate a save',()=>{
 const {menu,game,values}=setup([[C.KEY,raw(100)]]);
 const data=structuredClone(sample.data),cp=game(()=>data);
 for(const gold of [200,300,400,500]){
  data.ports.gold=gold;
  assert.ok(cp.save('a'),cp.error);
 }
 const before=menu.list();
 assert.deepEqual(before.map(s=>s.gold),[500,400,300,200]);
 cp.completeGalley();
 assert.equal(menu.list().length,4);
 assert.ok(menu.load(before[2].id).ok);
 assert.equal(JSON.parse(values.get(C.KEY)).data.ports.gold,300);
 assert.deepEqual(menu.list().map(s=>s.gold),[300,500,400,200]);
 assert.ok(menu.load(menu.list()[1].id).ok);
 assert.equal(JSON.parse(values.get(C.KEY)).data.fte.galleyDone,true);
 assert.deepEqual(menu.list().map(s=>s.gold),[500,300,400,200]);
 assert.ok(menu.newGame().ok);
 assert.deepEqual(menu.list().map(s=>s.gold),[500,300,400]);
 assert.equal(menu.load(before[3].id).ok,false);
});
test('a catch in the next voyage is not retroactively granted at an earlier berth',()=>{
 const {menu,game,values}=setup([[C.KEY,raw(100)]]);
 const data=structuredClone(sample.data),cp=game(()=>data);
 const book=journal();
 data.life.collection=JSON.parse(book);values.set(C.CATCH_KEY,book);
 data.ports.gold=200;assert.ok(cp.save('a'));
 const [now,previous]=menu.list();
 assert.ok(menu.load(previous.id).ok);
 assert.deepEqual(JSON.parse(values.get(C.CATCH_KEY)),{});
 assert.ok(game(null,d=>assert.deepEqual(d.life.collection,{})).restore());
 assert.ok(menu.load(now.id).ok);
 assert.equal(values.get(C.CATCH_KEY),book);
});
test('a damaged current save is kept verbatim, not offered, and cannot overwrite a recovery copy',()=>{
 const {menu,values}=setup([[C.KEY,raw(150)]]);
 assert.ok(menu.newGame().ok);
 values.set(C.KEY,'{broken');
 assert.match(menu.status().error,/无法读取/);
 const history=menu.list();
 assert.deepEqual(history.map(x=>x.gold),[150]);
 assert.equal(values.get(C.KEY),'{broken');
 assert.ok(menu.load(history[0].id).ok);
 const preserved=values.get(C.RECOVERY_KEY);
 assert.equal(JSON.parse(preserved).raw,'{broken');
 assert.equal(values.get(C.KEY),raw(150));
 values.set(C.KEY,'{different');
 assert.equal(menu.newGame().ok,false);
 assert.equal(values.get(C.KEY),'{different');
 assert.equal(values.get(C.RECOVERY_KEY),preserved);
});
test('unavailable or bad history never suppresses the active save, and reset clears only game saves',()=>{
 const {menu,values,storage}=setup([[C.KEY,raw(330)],[C.HISTORY_KEY,'!!'],['other','survives']]);
 assert.deepEqual(menu.list().map(x=>x.gold),[330]);
 assert.ok(menu.status().error);
 assert.ok(menu.newGame().ok);
 assert.equal(JSON.parse(values.get(C.RECOVERY_KEY)).history,'!!');
 assert.ok(menu.load(menu.list()[0].id).ok);
 assert.equal(C.resetAccount(storage),'');
 assert.deepEqual([...values],[['other','survives']]);
});
test('a changed tab cannot redirect an old selection to another checkpoint',()=>{
 const {menu,values}=setup([[C.KEY,raw(200)]]);
 const row=menu.list()[0];
 values.set(C.KEY,raw(201));
 assert.equal(menu.load(row.id).ok,false);
 assert.equal(values.get(C.KEY),raw(201));
});
test('permission, quota and silent failures roll back every key for new game and load',()=>{
 for(const action of ['new','load'])for(const fail of ['throw','ignore'])for(const broken of [C.KEY,C.CATCH_KEY,C.HISTORY_KEY]){
  const {menu,storage,values}=setup([[C.KEY,raw(10)],[C.CATCH_KEY,journal()]]);
  const old=menu.list()[0];
  assert.ok(menu.newGame().ok);
  values.set(C.KEY,raw(20));values.set(C.CATCH_KEY,'{}');
  const before=new Map(values);
  for(const name of ['removeItem','setItem']){
   const original=storage[name];
   storage[name]=(k,v)=>{
    if(k!==broken)return original(k,v);
    if(fail==='throw')throw Error('denied');
   };
  }
  const result=action==='new'?menu.newGame():menu.load(old.id);
  assert.equal(result.ok,false);
  assert.ok(result.error);
  assert.deepEqual(values,before);
 }
});
test('a failed automatic departure preserves the previous berth and does not rotate history',()=>{
 const {menu,storage,values,game}=setup([[C.KEY,raw(10)]]);
 const data=structuredClone(sample.data),cp=game(()=>data);
 const set=storage.setItem;
 storage.setItem=(k,v)=>{if(k!==C.KEY)set(k,v);};
 assert.equal(cp.save('a'),false);
 assert.deepEqual([...values],[[C.KEY,raw(10)]]);
 assert.equal(menu.list()[0].gold,10);
});
test('blocked storage allows a temporary new voyage only',()=>{
 const menu=S.create(()=>{throw Error('denied');});
 assert.deepEqual(menu.list(),[]);
 assert.equal(menu.status().available,false);
 assert.ok(menu.status().error);
 assert.equal(menu.load('anything').ok,false);
 assert.deepEqual(menu.newGame(),{ok:true,error:'',temporary:true});
});

// Execute the same browser globals as the offline build, with one origin
// shared by a normal game, an FTE trial, and a throwaway lab frame.
function browser(storage,search,preview){
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 const src=path.join(__dirname,'../src');
 const window={location:{search},localStorage:storage,DeckSceneLab:{preview}};
 const context=vm.createContext({window,URLSearchParams,
  require:require('node:module').createRequire(path.join(src,'deck-checkpoint.js'))});
 for(const file of ['deck-checkpoint.js','deck-title-saves.js']){
  vm.runInContext(fs.readFileSync(path.join(src,file),'utf8'),context,{filename:file});
 }
 return window;
}
test('FTE trials rotate and clear only trial records and preserve the ordinary voyage',()=>{
 const normal=[[C.KEY,raw(300)],[C.CATCH_KEY,journal()],[C.HISTORY_KEY,'[]']];
 const {storage,values}=setup(normal);
 const {DeckTitleSaves:menu,DeckCheckpoint:cp}=browser(storage,'?fte=trial&seed=35',false);
 assert.equal(menu.list().length,0);
 const data=structuredClone(sample.data);
 const game=cp.create({storage,capture:()=>data});
 assert.ok(game.save('a'),game.error);
 data.ports.gold=260;
 assert.ok(game.save('a'),game.error);
 assert.equal(menu.list()[0].gold,260);
 assert.equal(menu.list()[1].gold,900);
 assert.ok(values.has(C.HISTORY_KEY+'-fte-trial'));
 assert.equal(cp.resetAccount(storage),'');
 assert.deepEqual([...values],normal);
});
test('direct sandbox and arena previews cannot expose or replace the active voyage',()=>{
 for(const scene of ['fish','pvp','route']){
  const normal=[[C.KEY,raw(310)],[C.CATCH_KEY,journal()]];
  const {storage,values}=setup(normal);
  const {DeckTitleSaves:menu}=browser(storage,'?sandbox=1&scene='+scene,true);
  assert.equal(menu.list().length,0);
  assert.equal(menu.status().available,false);
  assert.equal(menu.newGame().temporary,true);
  assert.equal(menu.load('save-1').ok,false);
  assert.deepEqual([...values],normal);
 }
});
