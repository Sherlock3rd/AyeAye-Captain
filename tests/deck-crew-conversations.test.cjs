const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ctx={};ctx.window=ctx;
for(const key of ['roster','sea-talk','signals','routine','routine-lines','dialogue','talk','rest','social'])
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/deck-'+key+'.js'),'utf8'),ctx,{filename:key});
const {DeckLines:roster,DeckDialogue:dialogue,DeckTalk,DeckSocial,DeckRest}=ctx;
function watch(first,other){
 const talk=DeckTalk.create(roster);
 const crew=roster.map((c,id)=>({id,x:id===first?5:10,deck:0,z:0}));
 const jobs=crew.map(c=>({kind:c.id===first||c.id===other?'patrol':'battle'}));
 const tick=dt=>talk.update(dt,crew,jobs,[],{sea:0},{revision:0},{danger:0},{total:0});
 return {crew,jobs,talk,tick};
}
test('Every pair of actors can complete a coherent exchange and each private line belongs to its intended listener',()=>{
 const unique=new Map();
 for(const {from,to,turns} of dialogue.scenes)for(const [line,answer] of turns){
  assert.ok(line&&answer&&line.length<=24&&answer.length<=24,line);
  assert.ok(!unique.has(line),line);unique.set(line,{from,to,answer});
 }
 for(const a of roster.keys())for(const b of roster.keys()){
  if(a===b)continue;
  const scene=dialogue.conversation(a,b);
  assert.ok(scene.lines.length>=4);
  for(const text of scene.lines){
   const {from,to,answer}=unique.get(text);
   assert.equal(from,a);if(to!=null)assert.equal(to,b);
   assert.equal(scene.answers.get(text),answer);
   assert.ok(dialogue.replies[b].includes(answer));
  }
  assert.equal(scene.lines.length,[...unique.values()].filter(q=>q.from===a&&(q.to==null||q.to===b)).length);
 }
 assert.equal(dialogue.conversation(6,7).answers.get('要不，咱俩还开那条小的？'),'行。你去跟另外十四个说。');
 assert.equal(dialogue.conversation(6,1).answers.has('要不，咱俩还开那条小的？'),false);
});
test('Real idle encounters rotate before repeating and their answers match the opening even after a delay',()=>{
 const {talk,tick}=watch(6,7);
 for(let i=0;i<2000;i++)tick(.1);
 const log=talk.log.slice().reverse();
 for(const a of [6,7]){
  const b=13-a,scene=dialogue.conversation(a,b);
  const open=log.filter(e=>e.kind==='chat'&&e.id===a);
  assert.ok(open.length>=scene.lines.length);
  assert.equal(new Set(open.slice(0,scene.lines.length).map(e=>e.text)).size,scene.lines.length);
  for(const line of open){
   const reply=log[log.indexOf(line)+1];if(!reply)continue;
   assert.equal(reply.kind,'reply');assert.equal(reply.id,b);assert.equal(reply.toId,a);
   assert.equal(reply.text,scene.answers.get(line.text));assert.ok(reply.time-line.time>=2.5);
  }
 }
});
test('Idle answers expire if separated, injured, called away, or interrupted by a cutscene',()=>{
 for(const stop of [s=>s.crew[7].x=210,s=>s.crew[6].deck=1,s=>s.crew[7].portAway=true,s=>s.crew[6].dead=true,s=>s.jobs[7].injured=true,s=>s.jobs[6].kind='fire',s=>s.talk.setScripted(true)]){
  const s=watch(6,7);s.tick(2);assert.equal(s.talk.active.kind,'chat');stop(s);
  for(let n=0;n<55;n++)s.tick(.1);
  assert.ok(!s.talk.log.some(e=>e.kind==='reply'));
 }
});
test('All three rest poses have different approach, seated and return lines for every actor',()=>{
 for(const id of roster.keys())for(const pose of ['rail','net','ram']){
  const spoken=[0,1,2].map(n=>DeckRest.line(id,{pose},n));
  assert.equal(new Set(spoken).size,3);assert.ok(spoken.every(t=>t&&!t.includes('undefined')));
 }
});
test('Four alternating lines stay in order for substitutes and rotate across each type of deck encounter',()=>{
 for(const kind of ['cards','romance','brawl']){
  const crew=roster.map((c,id)=>({id,name:c.name,deck:0})),tasks=crew.map(()=>({})),jobs=new Map(),lines=[];
  const social=DeckSocial.create({sim:{crew},tasks,needs:crew.map(()=>({hunger:0,fatigue:0})),jobs,available:c=>c.id<2,
   assign:(c,k,p,extra)=>{const j={...extra,landing:p};Object.assign(c,p);jobs.set(c.id,j);return j},
   cancel:id=>jobs.delete(id),combat:()=>false,meeting:()=>({phase:'done'}),wound:()=>{},say:(id,text,to)=>lines.push({id,text,to})});
  for(let n=0;n<3;n++){
   assert.ok(social.start(kind));for(let i=0;i<125;i++)social.update(.1);
   assert.equal(lines.length,4*(n+1));social.finish();
  }
  assert.equal(new Set(lines.map(l=>l.text)).size,12);
  lines.forEach((l,i)=>{assert.equal(l.id,i%2);assert.equal(l.to,1-i%2)});
 }
});
