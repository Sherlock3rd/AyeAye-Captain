const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
function fixture(){const ctx={};ctx.window=ctx;for(const key of ['roster','sea-talk','signals','routine','routine-lines','dialogue','talk'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/deck-'+key+'.js'),'utf8'),ctx);return ctx}
function deck(){
 const c=fixture(),talk=c.DeckTalk.create(c.DeckLines);
 const crew=c.DeckLines.map((p,id)=>({id,deck:0})),tasks=crew.map(()=>({kind:'battle'}));
 const tick=(dt,rate=1)=>talk.update(dt*rate,crew,tasks,[],{sea:0},{revision:0},{danger:0},{total:0},false,dt);
 return {talk,crew,tick};
}
test('a drawn line gets its full reading time and a quiet second even at four times speed',()=>{
 const {talk:t,tick}=deck();
 t.speak(6,'manual','第一句');tick(1.8); // Initially out of view
 t.shown([6]);tick(.4,4);
 t.speak(6,'manual','第二句');t.speak(6,'critical','当心！');t.speak(6,'manual','日常报告');
 t.speak(2,'manual','另一位船员');
 assert.equal(t.log.length,5);
 tick(2.9,4);assert.equal(t.visible.length,1);assert.equal(t.visible[0].text,'第一句');
 tick(.21,4);assert.equal(t.visible.length,0);
 tick(.99,4);assert.equal(t.visible.length,0);
 tick(.22,4);assert.equal(t.visible[0].text,'当心！');
 t.shown([6]);assert.equal(t.visible.length,1);
 tick(3.05);assert.equal(t.visible[0].text,'当心！');
 t.cancel();tick(8);assert.equal(t.visible.length,0);
});
test('task changes do not erase a spoken line, but leaving the ship removes its bubble',()=>{
 const {talk:t,crew,tick}=deck();
 t.speak(3,'fire','正在灭火！');t.shown([3]);
 tick(2);assert.equal(t.visible[0].kind,'fire');
 t.speak(3,'fire','正在灭火！');tick(1.55);tick(1.1);assert.equal(t.visible.length,0);
 t.speak(3,'manual','收到');t.shown([3]);crew[3].portAway=true;tick(.1);
 assert.equal(t.visible.length,0);
});
test('superseded repeats cannot revive a stale line or displace a waiting alarm',()=>{
 const {talk:t,tick}=deck();
 t.speak(6,'manual','原航向');t.shown([6]);
 t.speak(6,'manual','转舵');t.speak(6,'manual','原航向');
 tick(3.51);tick(1.21);
 assert.equal(t.visible.length,0);
 t.speak(6,'manual','原航向');t.shown([6]);
 t.speak(6,'critical','危险');t.speak(6,'manual','原航向');
 tick(3.51);tick(1.21);
 assert.equal(t.visible[0].text,'危险');
});
test('a paired response waits through the pause even when its speaker is different',()=>{
 const {talk:t,tick}=deck();
 t.speak(6,'chat','准备好了吗？',7);t.shown([6]);
 t.respond(7,6,'当然！','reply',.1);
 for(let i=0;i<34;i++){tick(.1);assert.equal(t.visible[0].text,'准备好了吗？')}
 assert.ok(t.log.some(e=>e.text==='当然！'));
 for(let i=0;i<15;i++)tick(.1);
 assert.equal(t.visible[0].text,'当然！');
});
test('Emergency outranks captain commands immediately and keeps one current line per speaker',()=>{
 const c=fixture(),t=c.DeckTalk.create(c.DeckLines),actors=c.DeckLines.map((p,id)=>({id,x:id*100,deck:0})),tasks=actors.map(()=>({kind:'battle'}));
 t.speak(6,'manual');t.speak(3,'critical');t.speak(6,'manual');
 t.update(.1,actors,tasks,[],{sea:0},{revision:0},{danger:0},{total:0});
 assert.equal(t.active.kind,'critical');assert.equal(t.visible[0].kind,'critical');
 t.speak(3,'manual');assert.equal(t.visible.find(e=>e.id===3).kind,'critical');
 assert.equal(new Set(t.visible.map(e=>e.id)).size,t.visible.length);
 t.update(12,actors,tasks,[],{sea:0},{revision:0},{danger:0},{total:0});assert.equal(t.visible.length,0);
 t.speak(6,'manual');t.cancel();assert.equal(t.visible.length,0);
});
test('All sixteen voices have six authored situations, alternating without repeated adjacent lines',()=>{
 const c=fixture(),talk=c.DeckTalk.create(c.DeckLines),all=new Set();
 for(const person of c.DeckLines)for(const [kind,lines] of Object.entries(person.stageLines)){
  assert.equal(lines.length,2);assert.equal(Object.keys(person.stageLines).length,6);
  for(const line of lines){assert.ok(!all.has(line));all.add(line);assert.ok(!/[{}~|]/.test(line));}
  let previous='';for(let n=0;n<8;n++){talk.speak(c.DeckLines.indexOf(person),kind);const text=talk.log[0].text;assert.ok(lines.includes(text));assert.notEqual(text,previous);previous=text;}
 }assert.equal(all.size,192);
});
