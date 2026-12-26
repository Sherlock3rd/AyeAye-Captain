const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
function fixture(){const ctx={};ctx.window=ctx;for(const key of ['roster','sea-talk','signals','routine','routine-lines','dialogue','talk'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/deck-'+key+'.js'),'utf8'),ctx);return ctx}
test('Emergency outranks captain commands immediately and keeps one current line per speaker',()=>{
 const c=fixture(),t=c.DeckTalk.create(c.DeckLines),actors=c.DeckLines.map((p,id)=>({id,x:id*100,deck:0})),tasks=actors.map(()=>({kind:'battle'}));
 t.speak(6,'manual');t.speak(3,'critical');t.speak(6,'manual');
 t.update(.1,actors,tasks,[],{sea:0},{revision:0},{health:100},{total:0});
 assert.equal(t.active.kind,'critical');assert.equal(t.visible[0].kind,'critical');
 t.speak(3,'manual');assert.equal(t.visible.find(e=>e.id===3).kind,'critical');
 assert.equal(new Set(t.visible.map(e=>e.id)).size,t.visible.length);
 t.update(12,actors,tasks,[],{sea:0},{revision:0},{health:100},{total:0});assert.equal(t.visible.length,0);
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
