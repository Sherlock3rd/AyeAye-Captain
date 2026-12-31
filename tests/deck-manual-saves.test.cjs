const {test}=require('node:test'),assert=require('node:assert/strict');
const C=require('../src/deck-checkpoint.js'),T=require('../src/deck-title-saves.js');
const M=require('../src/deck-manual-saves.js'),P=require('../src/deck-passage.js'),A=require('../src/deck-adventure.js');
const sample=require('./fixtures/fte-departure.json');
const [one,two,three]=C.MANUAL_KEYS;
function setup(entries=[]){
 const values=new Map(entries),data=structuredClone(sample.data);
 const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const archive=T.create(()=>storage),manual=M.create(()=>storage,archive);
 const game=apply=>C.create({storage,capture:()=>data,apply,archive});
 return {values,data,storage,archive,manual,game,cp:game()};
}
function book(){
 const b={};A.record(b,A.roll(()=>.22),1);return A.cleanBook(b);
}
test('three independent slots leave active berth, history, journal and live state unchanged',()=>{
 const old=JSON.stringify(sample),history='[]';
 const {manual,cp,values,data,archive}=setup([[C.KEY,old],[C.HISTORY_KEY,history],[C.CATCH_KEY,'{}']]);
 assert.deepEqual(manual.list().map(s=>[s.slot,s.empty,s.valid]),[[1,true,false],[2,true,false],[3,true,false]]);
 for(const slot of [1,2,3]){
  data.ports.gold=slot*100;assert.ok(manual.save(slot,'a',cp).ok);
 }
 const saved=values.get(one);
 data.ports.gold=444;assert.ok(manual.save(2,'a',cp).ok);
 assert.equal(values.get(one),saved);
 assert.deepEqual(manual.list().map(s=>s.gold),[100,444,300]);
 assert.equal(values.get(C.KEY),old);assert.equal(values.get(C.HISTORY_KEY),history);
 assert.equal(values.get(C.CATCH_KEY),'{}');assert.equal(data.crew[14].name,sample.data.crew[14].name);
 assert.ok(cp.save('a'));assert.ok(archive.newGame().ok);
 assert.deepEqual(manual.list().map(s=>s.gold),[100,444,300]);
});
test('a manual load becomes the current voyage, including its own collection and the prior berth in history',()=>{
 const old=JSON.stringify(sample),journal=JSON.stringify(book());
 const {manual,cp,archive,values,data,game}=setup([[C.KEY,old],[C.CATCH_KEY,journal]]);
 data.ports.gold=333;
 assert.ok(manual.save(2,'a',cp).ok);assert.ok(manual.load(2).ok);
 assert.equal(values.get(C.KEY),values.get(two));assert.equal(values.get(C.CATCH_KEY),'{}');
 const rows=archive.list();assert.deepEqual(rows.map(r=>r.gold),[333,900]);
 assert.ok(game(d=>assert.equal(d.ports.gold,333)).restore());
 assert.ok(archive.load(rows[1].id).ok);assert.equal(values.get(C.KEY),old);
 assert.equal(values.get(C.CATCH_KEY),journal);assert.ok(game(d=>assert.deepEqual(d.life.collection,book())).restore());
 assert.ok(manual.load(2).ok);values.set(C.CATCH_KEY,journal);
 assert.ok(manual.load(2).ok);
 assert.equal(values.get(C.CATCH_KEY),'{}');
 assert.ok(archive.load(archive.list()[1].id).ok);
 assert.ok(game(d=>assert.deepEqual(d.life.collection,book())).restore());
});
test('manual slots restore the selected captain independently of the active and legacy berths',()=>{
 const {manual,cp,values,data,archive,game}=setup([[one,JSON.stringify(sample)]]);
 data.captainGender='female';
 assert.ok(manual.save(2,'a',cp).ok);
 data.captainGender='male';
 assert.ok(manual.save(3,'a',cp).ok);
 assert.deepEqual(manual.list().map(r=>r.captainGender),['male','female','male']);
 for(const [slot,gender] of [[2,'female'],[1,'male'],[3,'male'],[2,'female']]){
  assert.ok(manual.load(slot).ok);
  assert.equal(archive.list()[0].captainGender,gender);
  assert.ok(game(d=>assert.equal(d.captainGender??'male',gender)).restore());
 }
 assert.equal(values.get(one),JSON.stringify(sample));
});
test('valid legacy save loads, damaged slots and stale overwrite or load attempts preserve originals',()=>{
 const {manual,cp,values,game}=setup([[one,JSON.stringify(sample)],[two,'{'],[three,'null']]);
 assert.deepEqual(manual.list().map(s=>s.valid),[true,false,false]);
 assert.ok(manual.load(1).ok);assert.ok(game(d=>assert.equal(d.ports.gold,900)).restore());
 const changed=structuredClone(sample);changed.data.ports.gold=118;
 values.set(one,JSON.stringify(changed));
 const before=new Map(values);
 for(const slot of [1,2,3,0,4,-1,1.2,'1'])assert.equal(manual.load(slot).ok,false);
 assert.equal(manual.save(1,'a',cp).ok,false);assert.deepEqual(values,before);
 assert.equal(manual.list()[0].gold,118);assert.ok(manual.save(1,'a',cp).ok);
});
test('moving, unanchored, wrong berth and uncommitted tutorial states cannot overwrite a slot',()=>{
 for(const mutate of [d=>d.motion.anchored=false,d=>d.motion.speed=.2,d=>d.motion.vortex=true,
   d=>d.ports.phase='departing',d=>d.fte.stage='landing',d=>d.flood.sinking=true]){
  const {data,cp,manual,values}=setup([[one,JSON.stringify(sample)]]);
  const before=new Map(values);mutate(data);
  assert.equal(manual.save(1,'a',cp).ok,false);assert.equal(manual.save(1,'b',cp).ok,false);
  assert.deepEqual(values,before);
 }
});
test('an outer shipyard or optional islet reloads at the correct anchorage and retains its current leg',()=>{
 const trail=p=>{const e=P.connections.find(q=>q.to===p);return e?[...trail(e.from),p.id]:[p.id];};
 const e=P.crossings[0];
 for(const p of [P.byId('island-13'),e.islands[0]]){
  const {manual,cp,data,game}=setup(),path=trail(p.islet?e.from:p);
  data.fte.stage='done';
  data.passage={...P.initial(),path,stage:path.length-1,visits:{[p.id]:true}};
  if(p.islet)Object.assign(data.passage,{stop:p.id,serial:3,leg:{
   id:e.id,serial:3,to:e.to.id,back:false,locked:true,danger:e.danger,seen:[],spawned:0,
   stores:{food:12,water:14,paidFood:6,paidWater:7,meals:2,step:2,long:true}}});
  Object.assign(data.ports,{docked:null,phase:'sailing'});
  Object.assign(data.motion,{north:p.north,east:p.east,docked:false});
  assert.ok(manual.save(3,p.id,cp).ok,p.name);assert.equal(manual.list()[2].portName,p.name);
  assert.ok(manual.load(3).ok);assert.ok(game(d=>{
   assert.deepEqual(d.passage.path,path);assert.deepEqual(d.passage.leg,data.passage.leg);
  }).restore());
 }
});
test('a berth retires an incomplete cat visit without disturbing a replacement command',()=>{
 const {data,game,manual,cp}=setup();
 for(const id of [12,14]){
  Object.assign(data.crew[id],{petInteraction:true,ordered:true,autonomousOrder:id===14,moving:true,path:[{x:200}]});
  data.rescue.tasks[id].kind=id===14?'pet':'manual';
 }
 assert.ok(manual.save(1,'a',cp).ok);assert.ok(data.crew[14].petInteraction);
 assert.ok(manual.load(1).ok);assert.ok(game(d=>{
  assert.ok(!d.crew[14].petInteraction&&!d.crew[14].ordered);assert.equal(d.rescue.tasks[14].kind,'patrol');
  assert.ok(!d.crew[12].petInteraction&&d.crew[12].ordered);assert.equal(d.rescue.tasks[12].kind,'manual');
 }).restore());
});
test('quota, silent storage failure, corrupt active backup conflict and blocked reads are non-destructive',()=>{
 for(const key of [one,C.KEY,C.CATCH_KEY,C.HISTORY_KEY])for(const silent of [true,false]){
  const {manual,cp,data,storage,values}=setup([[C.KEY,JSON.stringify(sample)],[C.CATCH_KEY,JSON.stringify(book())]]);
  data.ports.gold=450;assert.ok(manual.save(1,'a',cp).ok);data.ports.gold=475;
  const before=new Map(values),put=storage.setItem;
  storage.setItem=(k,v)=>{if(k!==key)return put(k,v);if(!silent)throw Error('quota');};
  const result=key===one?manual.save(1,'a',cp):manual.load(1);
  assert.ok(!result.ok&&result.error);assert.deepEqual(values,before);
 }
 const {manual,storage,values,cp}=setup([[one,JSON.stringify(sample)],[C.KEY,'{bad'],[C.RECOVERY_KEY,'previous']]);
 const before=new Map(values);assert.equal(manual.load(1).ok,false);
 storage.getItem=()=>{throw Error('blocked');};
 assert.ok(manual.list().every(s=>!s.valid&&s.error));assert.equal(manual.save(1,'a',cp).ok,false);
 assert.equal(manual.load(1).ok,false);assert.deepEqual(values,before);
});
test('trial slots and reset are isolated, while sandbox previews cannot even read slots',()=>{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 const src=path.join(__dirname,'../src');
 const {storage,values,data}=setup([[one,JSON.stringify(sample)],['other','ok']]);
 const before=new Map(values);
 function browser(search,preview){
  const window={location:{search},localStorage:storage,DeckSceneLab:{preview}};
  const context=vm.createContext({window,URLSearchParams,
   require:require('node:module').createRequire(path.join(src,'deck-checkpoint.js'))});
  for(const file of ['deck-checkpoint.js','deck-title-saves.js','deck-manual-saves.js']){
   vm.runInContext(fs.readFileSync(path.join(src,file),'utf8'),context,{filename:file});
  }
  return window;
 }
 const {DeckCheckpoint:c,DeckManualSaves:m}=browser('?fte=trial',false);
 const cp=c.create({storage,capture:()=>data});
 assert.ok(m.list().every(s=>s.empty));assert.ok(m.save(1,'a',cp).ok);assert.ok(m.load(1).ok);
 assert.ok(values.has(one+'-fte-trial'));assert.equal(c.resetAccount(storage),'');assert.deepEqual(values,before);
 const lab=browser('?sandbox=1&scene=pvp',true).DeckManualSaves;
 assert.ok(lab.list().every(s=>!s.valid&&s.error));assert.equal(lab.load(1).ok,false);
 assert.equal(lab.save(1,'a',cp).ok,false);assert.deepEqual(values,before);
 assert.equal(C.resetAccount(storage),'');assert.deepEqual([...values],[['other','ok']]);
});
