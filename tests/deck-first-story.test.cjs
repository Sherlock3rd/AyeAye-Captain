'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const story=require('../src/deck-first-story.js'),A=require('../src/deck-adventure.js');
test('both meeting scripts address the captain and use the hold name for fresh fish',()=>{
 for(const card of [...A.plans,...A.plans.map(story.policy),...A.events,...A.events.map(story.proposal)]){
  assert.match(card.text,/^船长，/);
  assert.doesNotMatch(card.text,/船还没出港|鲜食/);
 }
 const stores=A.plans.find(p=>p.id==='stores');
 assert.equal(stores.effect,A.effects(stores.changes).replaceAll('-','−'));
 assert.match(story.policy(stores).text,/四尾鲜鱼/);
});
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
 for(const [key,terms] of Object.entries({sail:['全帆'],battle:['避战'],tavern:['水手酒馆'],giftCG2:['船籍'],dive:['{整备}','氧气'],worldCG1:['银鳞渔场','三尾鲜鱼','铁湾港'],invite:['鱼饵','船长钓鱼'],course:['双灯海峡','铁湾港','委托所']})){
  for(const t of terms)assert.ok(story.text[key].includes(t),key+' '+t);
 }
});
test('the invitation is spoken on deck and answered by the friends at the quay',()=>{
 const t=story.text;
 assert.match(t.introGreeting,/十四封信/);
 assert.match(t.introInvite,/当面问你.*海的那头/);
 assert.match(t.chat0,/回信.*没收到/);
 assert.match(t.chat2,/接另一半/);
 assert.match(t.crewCG2,/一个都没少.*出海/);
 assert.equal(t.crewCG3,'是的，船长！');
 assert.match(t.transferCG0,/碗/);
 assert.equal(t.nemesisCG1,'十六只。');
 assert.match(t.worldCG2,/银鳞浅滩.*旧箱子.*下去/);
 assert.doesNotMatch(Object.values(t).join(' '),/第二次日落|红鱼帆船|父亲的信|小杰克|小吉布斯|CG/);
});

test('the first voyage script contains the in-game lines, including the meeting branches',()=>{
 const guide=require('node:fs').readFileSync(require.resolve('../docs/fte-design-v052.md'),'utf8');
 for(const [key,line] of Object.entries(story.text)){
  assert.ok(guide.includes(line.replace('{整备}','下锚整备')),key+' missing from the script');
 }
});

test('no uninterrupted story sequence takes over five taps, including artwork and port choices',()=>{
 const {text,scenes}=story;
 for(const [key,actors] of Object.entries(scenes)){
  assert.equal(Object.keys(text).filter(k=>k.startsWith(key)).length,actors.length);
  actors.forEach(([id],i)=>{assert.ok(Number.isInteger(id));assert.ok(text[key+i]?.trim(),key+i);});
 }
 for(const [name,count] of Object.entries({
  escape:scenes.escapeCG.length+1,tavern:scenes.giftCG.length+2,
  transfer:scenes.transferCG.length+scenes.nemesisCG.length+1,
  reunion:scenes.crewCG.length+1,board:scenes.worldCG.length+2
 }))assert.ok(count<=5,name+' took '+count+' clicks');
});

test('first voyage addresses match the current portrait roster and the kitchen is run by the cook',()=>{
 const roster=require('../src/deck-roster.js');
 const sim=require('../src/deck-routes.js').create(roster.fresh().crew);
 sim.addHelmsman();
 const crew=[...sim.crew,...roster.reserve()];
 for(const [key,id] of Object.entries({giftCG0:2,crewCG1:8,transferCG0:7,introInvite:7,inviteBack:2})){
  assert.ok(story.text[key].includes(crew[id].name),key+' should mention '+crew[id].name);
 }
 assert.equal(story.scenes.crewCG[1][0],2);
 assert.match(story.text.crewCG1,/厨子.*灶/);
 assert.doesNotMatch(Object.values(story.text).join(' '),/洛汐|阿砾|米娅|闻舟|铁鸥|砚青|榛果|白浪|苏荻|铜铃|贺岩|栀子/);
});
