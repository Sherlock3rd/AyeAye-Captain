const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Names=require('../src/deck-crew-names.js'),CP=require('../src/deck-checkpoint.js');
const roster=require('../src/deck-roster.js'),departure=require('./fixtures/fte-departure.json');
function storage(){
 const values=new Map();
 return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)};
}
function crew(){return [...roster.fresh().crew,{id:6,name:'船长'},{id:7,name:'吉布斯'},...roster.reserve()]}
function library(){return crew().map(c=>({name:c.name}))}
test('gallery names persist across new crews, without replacing actor identities or authored dialogue',()=>{
 const localStorage=storage(),ctx={localStorage};ctx.window=ctx;
 for(const key of ['roster','sea-talk','signals','routine','routine-lines','dialogue','talk','crew-names'])
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/deck-'+key+'.js'),'utf8'),ctx,{filename:key});
 const names=ctx.DeckCrewNames,actors=crew(),before=structuredClone(actors);
 const talk=ctx.DeckTalk.create(ctx.DeckLines);
 assert.equal(names.original(6),'杰克');
 assert.equal(names.label('keeper','守灯人'),'守灯人');
 names.bind(actors);
 assert.deepEqual(actors,before);
 assert.ok(names.set(6,'  海风  ').ok);
 assert.ok(names.set(7,'银鸥').ok);
 assert.equal(actors[6].name,'海风');
 assert.equal(names.name(7),'银鸥');
 assert.equal(names.original(7),'吉布斯');
 assert.deepEqual(structuredClone(names.snapshot(actors)),before);
 talk.setScripted(true);
 talk.speak(6,'passage','吉布斯，交给你。',7);
 const line=talk.log[0];
 assert.equal(line.id,6);assert.equal(line.name,'海风');
 assert.equal(line.toId,7);assert.equal(line.to,'银鸥');
 assert.equal(line.text,'吉布斯，交给你。');
 const next=Names.create(library(),localStorage),fresh=crew();
 next.bind(fresh);
 assert.equal(next.name(6),'海风');assert.equal(fresh[7].name,'银鸥');
 assert.ok(next.set(6,'').ok);assert.equal(fresh[6].name,'船长');assert.equal(next.name(6),'杰克');
 assert.ok(next.set(7,'吉布斯').ok);assert.equal(fresh[7].name,'吉布斯');
 assert.deepEqual(fresh,before);
 assert.equal(Names.create(library(),localStorage).name(7),'吉布斯');
});
test('old departure names remain in the save, including a custom name that coincides with a local alias',()=>{
 const store=storage(),old=structuredClone(departure),actors=crew(),doctor=actors[3];
 old.data.crew[3].name='我的船医';
 old.data.crew[4].name='江浪';
 store.setItem(CP.KEY,JSON.stringify(old));
 const names=Names.create(library(),store);
 names.bind(actors);
 for(const [id,value]of [[0,'天际'],[3,'小白'],[4,'江浪']])assert.ok(names.set(id,value).ok);
 let data;
 const checkpoint=CP.create({storage:store,
  apply:d=>{data=d;CP.hydrate(actors,d.crew);names.bind(actors)},
  capture:()=>({...data,crew:names.snapshot(actors)})});
 assert.ok(checkpoint.restore(),checkpoint.error);
 assert.equal(actors[3],doctor);assert.equal(doctor.name,'小白');
 assert.equal(actors[0].name,'天际');
 assert.equal(store.getItem(CP.KEY),JSON.stringify(old));
 assert.ok(checkpoint.save(old.port),checkpoint.error);
 const saved=JSON.parse(store.getItem(CP.KEY)).data.crew;
 assert.equal(saved[0].name,'松鸡');
 assert.equal(saved[3].name,'我的船医');assert.equal(saved[4].name,'江浪');
 assert.ok(checkpoint.restore(),checkpoint.error);
 for(const id of [0,3,4])assert.ok(names.set(id,'').ok);
 assert.deepEqual(actors,saved);
});
test('reject markup, controls, overlong or duplicate names, including canonical names and full-width variants',()=>{
 const store=storage(),names=Names.create(library(),store);
 assert.ok(names.set(2,'Ｍａｘ').ok);assert.equal(names.name(2),'Max');
 assert.ok(names.set(3,'旧港·安-2').ok);
 assert.ok(names.set(8,'一二三四五六七八').ok);
 const raw=store.getItem(Names.KEY);
 for(const bad of ['MAX','老黄','杰克','船长','吉布斯','<a>','"x"','a&b','＜i＞','a\nb','a\u202Eb','\u200B','   ','-','一二三四五六七八九',null,5]){
  const result=names.set(1,bad);assert.equal(result.ok,false);assert.ok(result.error);
 }
 for(const id of [-1,16,1.5,'2','constructor',null])assert.equal(names.set(id,'错位').ok,false);
 assert.equal(store.getItem(Names.KEY),raw);
});
test('corrupt settings, multiple tabs and denied or full storage never create a false success',()=>{
 const store=storage();
 store.setItem(Names.KEY,'[invalid');
 const a=Names.create(library(),store),b=Names.create(library(),store);
 assert.equal(a.name(0),'松鸡');
 assert.ok(a.set(0,'北风').ok);assert.ok(b.set(1,'南风').ok);
 assert.equal(b.name(0),'北风');
 store.setItem(Names.KEY,JSON.stringify(['<b>','南风','南风','船长']));
 const c=Names.create(library(),store);
 assert.equal(c.name(0),'松鸡');assert.equal(c.name(1),'南风');assert.equal(c.name(2),'老黄');assert.equal(c.name(3),'莉莉');
 const fail=()=>{throw Error('storage unavailable')};
 for(const broken of [{getItem:fail},{getItem:()=>null,setItem:fail},{getItem:()=>null,setItem(){}}]){
  const names=Names.create(library(),broken);
  assert.equal(names.set(0,'北风').ok,false);assert.equal(names.name(0),'松鸡');
 }
});
