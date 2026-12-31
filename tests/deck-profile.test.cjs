const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const P=require('../src/deck-profile.js');
function fixture(){
 const data=new Map([['ayeaye-crew-names-v1','["船员"]'],['ayeaye-departure-v1','old'],
  ['ayeaye-manual-v1-1','one'],['ayeaye-manual-v1-2','two'],['ayeaye-manual-v1-3','three']]);
 const store={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
 const create=()=>P.create({getStorage:()=>store,random:()=>0});
 return {data,store,create};
}
test('first visit, reroll and cancelled edits never change local records',()=>{
 const {create,data}=fixture(),before=[...data],profile=create(),first=profile.read();
 assert.deepEqual(first,{name:first.name,stored:false,available:true});
 assert.ok(P.validate(first.name).ok);
 assert.notEqual(profile.roll(first.name),first.name);
 assert.deepEqual(profile.read(),first);
 assert.deepEqual([...data],before);
});
test('suggestions remain valid and different even for repeated random samples',()=>{
 for(const sample of [0,0.25,0.5,0.999999,1]){
  const profile=P.create({random:()=>sample});
  let prev=profile.roll();
  for(let i=0;i<12;i++){
   const name=profile.roll(prev);
   assert.notEqual(name,prev);
   assert.ok(P.validate(name).ok);
   prev=name;
  }
 }
});
test('explicit rename survives reload and does not rename actors or change any voyage',()=>{
 const {create,data}=fixture(),before=[...data],a=create(),b=create();
 assert.deepEqual(a.save('  风向·A-07  '),{ok:true,name:'风向·A-07',stored:true,error:''});
 assert.deepEqual(b.read(),{name:'风向·A-07',stored:true,available:true});
 assert.ok(b.save('晴海_８').ok);
 assert.equal(a.read().name,'晴海_８');
 assert.equal(create().read().name,'晴海_８');
 assert.notEqual(a.roll('晴海_８'),'晴海_８');
 assert.deepEqual(JSON.parse(data.get(P.KEY)),{name:'晴海_８'});
 assert.deepEqual([...data].filter(([k])=>k!==P.KEY),before);
});
test('visible graphemes, decomposed accents, CJK and full-width punctuation',()=>{
 for(const name of ['风','潮汐 · 42','遠洋_21!','海，风。','𠀀'.repeat(16),'⛵️'.repeat(16),
                   '👩🏽‍✈️'.repeat(16),'🏳️‍🌈','⚓','e\u0301'.repeat(16),'🇨🇳'.repeat(16)]){
  assert.ok(P.validate(name).ok,name);
 }
 assert.equal(P.validate('　海   e\u0301  ').name,'海 é');
 for(const name of ['船'.repeat(17),'𠀀'.repeat(17),'👩🏽‍✈️'.repeat(17),'🇨🇳'.repeat(17)]){
  assert.ok(!P.validate(name).ok);
 }
});
test('reject blank, overlong and hidden names without overwriting a confirmed name',()=>{
 const {create,data}=fixture(),p=create();
 assert.ok(p.save('白帆').ok);
 const old=data.get(P.KEY);
 for(const bad of [undefined,null,0,false,{},'','  　','海\n','\t海','海\r风','海\u0000风','\uFEFF',
                   '\u200B','海\u200D风','\u200E风','海\u202E风','船\u2066','\u034F','\u3164','\u2800',
                   '\u0300','\uFE0F','\uD83D','\u2028','\u2029','\u00AD','⛵\u200D','海'.repeat(17)]){
  const r=p.save(bad);
  assert.ok(!r.ok&&r.error&&!r.stored,JSON.stringify(bad));
  assert.equal(data.get(P.KEY),old);
 }
});
test('unreadable or corrupted profiles only recover on confirmation',()=>{
 const {create,data}=fixture();
 for(const broken of ['null','{','[]','{}','{"name":12}','{"name":"\\u202E"}']){
  data.set(P.KEY,broken);
  const v=create().read();
  assert.ok(v.available&&!v.stored&&P.validate(v.name).ok);
  assert.equal(data.get(P.KEY),broken);
 }
 assert.ok(create().save('微风').ok);
 assert.equal(create().read().name,'微风');
});
test('blocked, full and silent storage failures never report success',()=>{
 const {store,create}=fixture(),p=create();
 assert.ok(p.save('潮汐').ok);
 store.setItem=()=>{throw Error('full')};
 assert.equal(p.save('海鸥').ok,false);
 assert.equal(p.read().name,'潮汐');
 store.setItem=()=>{};
 assert.equal(p.save('白帆').stored,false);
 assert.equal(p.read().name,'潮汐');
 const refused=P.create({getStorage:()=>{throw Error('denied')}});
 const one=refused.read();
 assert.deepEqual(one,{name:one.name,stored:false,available:false});
 assert.ok(!refused.save('望海').ok);
 assert.deepEqual(one,refused.read());
});
test('browser export, missing Segmenter and restricted storage remain usable offline',()=>{
 const {store}=fixture(),window={localStorage:store};
 const source=fs.readFileSync(require.resolve('../src/deck-profile.js'),'utf8');
 vm.runInNewContext(source,{window,Intl:{}});
 const profile=window.DeckProfile.create();
 assert.equal(profile.read().stored,false);
 assert.ok(profile.save('𠀀'.repeat(16)).ok);
 assert.equal(window.DeckProfile.create().read().name,'𠀀'.repeat(16));
 Object.defineProperty(window,'localStorage',{get(){throw Error('blocked')}});
 assert.equal(profile.read().available,false);
 assert.equal(profile.save('风').stored,false);
});
