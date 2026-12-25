const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ctx={};ctx.window=ctx;
for(const key of ['roster','lines-a','lines-b','voices','watch','signals','routine','routine-lines','dialogue','talk'])
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','src','deck-'+key+'.js'),'utf8'),ctx,{filename:key});
const {DeckLines,DeckTalk,DeckDialogue}=ctx;
const A=require('../src/deck-adventure.js');
function scene(){
  const talk=DeckTalk.create(DeckLines);
  const crew=Array.from(DeckLines,(c,id)=>({id,deck:id<2?0:2,x:id<2?150+id*30:600}));
  const tasks=crew.map((c,i)=>({kind:i<2?'patrol':i===6||i===7?'bridge':'battle',working:false,targetId:null}));
  const tick=(dt=.1)=>talk.update(dt,crew,tasks,[],{sea:0},{revision:0},{health:100,fires:0,breaches:0},{total:0});
  return {talk,crew,tasks,tick};
}
test('Nearby idle crew talk to each other: the line names its listener and the listener answers back',()=>{
  const {talk,tick}=scene();
  for(let i=0;i<120;i++)tick();
  const chat=talk.log.slice().reverse().find(e=>e.kind==='chat');
  assert.ok(chat,'a chat line was spoken');
  assert.ok([0,1].includes(chat.id));
  assert.equal(chat.toId,1-chat.id,'chat is addressed to the nearby sailor');
  const reply=talk.log.find(e=>e.kind==='reply'&&e.time>chat.time);
  assert.ok(reply,'the listener answered');
  assert.equal(reply.id,chat.toId);assert.equal(reply.toId,chat.id);
  assert.equal(reply.to,DeckLines[chat.id].name);
  assert.ok(!reply.text.includes('{to}'));
  assert.ok(DeckDialogue.replies[reply.id].some(t=>t.replace('{to}',DeckLines[chat.id].name)===reply.text));
});
test('A reply never interrupts the line it answers and queued cheers play in order',()=>{
  const {talk,tick}=scene();
  talk.speak(6,'fishing','嘿，劲儿还不小！');
  talk.respond(0,6,'好鱼！','cheer',.1,30);talk.respond(1,6,'船长好手艺！','cheer',.2,30);
  const shown=[];let last=null;
  for(let i=0;i<200;i++){tick();const a=talk.active;if(a&&a.serial!==last){last=a.serial;shown.push(a.text)}}
  assert.deepEqual(shown.slice(0,3),['嘿，劲儿还不小！','好鱼！','船长好手艺！']);
  assert.ok(talk.log.filter(e=>e.kind==='cheer').every(e=>e.to==='船长'));
});
test('Every daily plan and event is raised by a named crew member with their own words and replies',()=>{
  const ids=new Set();
  for(const card of [...A.plans,...A.events]){
    assert.ok(Number.isInteger(card.who)&&card.who>=0&&card.who<16&&card.who!==6&&card.who!==7,card.name);
    assert.match(card.text,/^船长/,card.name+' 由船员当面向船长提出');
    ids.add(card.who);
  }
  for(const e of A.events){assert.ok(e.yesLine&&e.noLine,e.name)}
  assert.ok(ids.size>=8,'proposals come from many different sailors');
});
