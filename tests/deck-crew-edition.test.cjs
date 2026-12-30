const test=require('node:test'),assert=require('node:assert/strict');
const roster=require('../src/deck-roster.js'),checkpoint=require('../src/deck-checkpoint.js');
const original=require('./fixtures/fte-departure.json');
const newNames=['松鸡','马星','老黄','莉莉','肯特',null,null,null,'毛子','孙哥','然宝','全才','橘子','布鲁斯','四心'];
const profiles=[...roster.fresh().crew,null,null,...roster.reserve()];
test('restoring pre-portrait voyages only updates the twelve built-in identities',()=>{
 const before=JSON.stringify(original),store=new Map([[checkpoint.KEY,before]]);
 let data;
 const save=checkpoint.create({storage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},apply:d=>data=d,capture:()=>data});
 assert.ok(save.restore(),save.error);
 assert.equal(store.get(checkpoint.KEY),before);
 const removeDetails=({name,trait,persona,...rest})=>rest;
 for (const [id,c] of data.crew.entries()){
  const prev=original.data.crew[id];
  if(!newNames[id])assert.deepEqual(c,prev);
  else{
   assert.equal(c.name,newNames[id]);
   assert.equal(c.trait,profiles[id].trait);
   assert.equal(c.persona,profiles[id].persona);
   assert.equal(roster.title(c),roster.title(prev));
   assert.deepEqual(roster.stats(c),roster.stats(prev));
   assert.deepEqual(removeDetails(c),removeDetails(prev));
  }
 }
 const once=structuredClone(data.crew);
 assert.ok(save.save(original.port),save.error);
 assert.ok(save.restore());
 assert.deepEqual(data.crew,once);
 const custom=structuredClone(original.data.crew);
 custom[3].name='我的船医';
 roster.refreshCast(custom);
 assert.equal(custom[3].name,'我的船医');
});
test('catalogue names match the crew and white surf remains a coastal description',()=>{
 const {crew,total}=require('../build-crew.cjs');
 assert.equal(total,16000);
 for(const [id,name]of newNames.entries()){
  if(!name)continue;
  assert.equal(crew[id].name,name);
  assert.equal(crew[id].trait,profiles[id].trait);
  assert.equal(crew[id].persona,profiles[id].persona);
 }
 const text=JSON.stringify(crew);
 assert.ok(!/洛汐|阿砾|米娅|闻舟|铁鸥|榛果|砚青|苏荻|铜铃|贺岩|栀子|串然宝|(?<!串)白浪/.test(text));
 assert.match(text,/燕尾尖上挂了串白浪/);
});
