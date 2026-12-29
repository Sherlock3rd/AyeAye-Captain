'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const story=require('../src/deck-first-story.js'),A=require('../src/deck-adventure.js');
test('first crossing keeps plan and event identities, costs, effects and original later dialogue',()=>{
 const base=JSON.stringify([A.plans,A.events]);
 for(const p of A.plans){
  const card=story.policy(p);
  assert.notEqual(card.text,p.text);
  assert.deepEqual({...card,text:p.text},p);
 }
 for(const e of A.events){
  const card=story.proposal(e);
  for(const k of ['text','yesLine','noLine'])assert.ok(card[k]?.trim(),e.id+' '+k);
  assert.deepEqual({...card,text:e.text,yesLine:e.yesLine,noLine:e.noLine},e);
 }
 assert.equal(JSON.stringify([A.plans,A.events]),base);
});
test('salvage comments only celebrate a stored item and distinguish who actually gathered',()=>{
 const show=(a,b,ok,fail)=>story.recovery({captain:{found:a},crew:{found:b},report:{stored:Array(ok),missed:Array(fail)}});
 assert.equal(show(0,0,0,0),story.text.empty);
 assert.equal(show(0,1,0,1),story.text.full);
 assert.equal(show(0,1,1,0),story.text.buddy);
 assert.equal(show(3,0,2,1),story.text.solo);
 assert.equal(show(1,2,2,1),story.text.duo);
 assert.equal(story.recovery({emergency:true}),story.text.lost);
});
test('catch credit follows the mission ledger and the next mandatory destination',()=>{
 for(const [captainCaught,key] of [[0,'crewFish'],[1,'bothFish'],[2,'bothFish'],[3,'ownFish']]){
  const m={captainCaught,crewCaught:3-captainCaught};
  assert.equal(story.haul(m,false),story.text[key]+story.text.course);
  assert.equal(story.haul(m,true),story.text[key]+story.text.hunt);
 }
});
test('only the first completed fishing job is greeted in Iron Bay',()=>{
 const m={id:'fish',firstSalvage:true};
 const ports={contracts:()=>[m],state:{docked:'a'},ready:()=>true};
 assert.equal(story.landing(ports),false);
 ports.state.docked='b';assert.equal(story.landing(ports),true);
 ports.ready=()=>false;assert.equal(story.landing(ports),false);
 ports.ready=()=>true;m.firstSalvage=false;assert.equal(story.landing(ports),false);
 ports.contracts=()=>[];assert.equal(story.landing(ports),false);
});
test('mandatory tutorial actions and the changeable dive button survive the script edit',()=>{
 for(const [key,terms] of Object.entries({sail:['满帆'],battle:['避战'],tavern:['水手酒馆'],giftCG2:['船籍'],dive:['{整备}','氧气'],worldCG2:['银鳞渔场','三尾鲜鱼','铁湾港'],invite:['鱼饵','船长钓鱼'],course:['双灯海峡','铁湾港','委托所']})){
  for(const t of terms)assert.ok(story.text[key].includes(t),key+' '+t);
 }
});
