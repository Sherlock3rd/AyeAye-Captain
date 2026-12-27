const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const Captain=require('../src/deck-roster.js');
const DeckTalk=require('../src/deck-talk.js');
const sandbox=vm.createContext({window:{}});
for(const part of ['a','b']){
  const file=path.join(__dirname,'..','src','deck-lines-'+part+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),sandbox,{filename:file});
}
const DeckLines=sandbox.window.DeckLines;
const categories='patrol chat manual wind trim storm leak patch sealed pump fire rescue injured retreat'.split(' ');

function scene(){
  const talk=DeckTalk.create(DeckLines);
  const crew=Captain.fresh().crew;
  // Keep the six patrol positions beyond conversational range by default.
  for(const c of crew)Object.assign(c,{deck:Math.floor(c.id/2),x:c.id%2?440:150});
  const tasks=crew.map(()=>({kind:'patrol',targetId:null,working:false}));
  const modules=[{id:'starboard',patched:false},{id:'port',patched:false}];
  const sea={sea:0},wind={revision:0};
  const tick=(dt=.1)=>talk.update(dt,crew,tasks,modules,sea,wind);
  const job=(id,kind,working=false,targetId=null)=>Object.assign(tasks[id],{kind,working,targetId});
  return {talk,crew,tasks,modules,sea,wind,tick,job};
}
function spoken(entry,kind,id){
  assert.ok(entry,'expected a '+kind+' report');
  assert.equal(entry.kind,kind);
  assert.equal(entry.id,id);
  assert.equal(entry.name,DeckLines[id].name);
  assert.ok(DeckLines[id].lines[kind].includes(entry.text));
}

test('Both scripts provide the six original identities, fourteen categories and 672 distinct lines',()=>{
  const roster=Captain.fresh().crew;
  assert.equal(roster.length,6);
  assert.equal(DeckLines.length,roster.length);
  assert.deepEqual(Object.keys(DeckTalk.labels).sort(),[...categories].sort());
  const all=new Set();
  for(const c of roster){
    const speaker=DeckLines[c.id];
    assert.equal(speaker.name,c.name);
    assert.equal(speaker.trait,c.trait.split('：')[0]);
    assert.ok(speaker.persona.trim()&&speaker.persona.length<=40);
    assert.deepEqual(Object.keys(speaker.lines).sort(),[...categories].sort());
    for(const category of categories){
      const lines=speaker.lines[category];
      assert.ok(Array.isArray(lines));
      assert.equal(lines.length,8,c.name+' / '+category);
      for(const text of lines){
        assert.equal(typeof text,'string');
        assert.ok(text.trim()&&!/[{}；：;:]/.test(text));
        const normalized=text.replace(/[\s\p{P}]/gu,'');
        assert.ok(!all.has(normalized),'repeated line: '+text);
        all.add(normalized);
      }
    }
  }
  assert.equal(all.size,672);
});

test('An isolated watchkeeper comments on patrol; only a nearby crewmate on the same deck prompts initial chat',()=>{
  for(const [deck,x,kind] of [[0,440,'patrol'],[1,154,'patrol'],[0,154,'chat']]){
    const {crew,talk,tick}=scene();
    Object.assign(crew[1],{deck,x});
    tick(1);assert.equal(talk.active,null);
    tick(1);spoken(talk.active,kind,0);
    assert.equal(talk.log.length,1);
  }
});

test('Every sailor uses their own voice on orders, injuries, retreat and arrival at a work station',()=>{
  for(let id=0;id<6;id++){
    for(const kind of ['manual','injured','retreat','pump','trim','rescue','fire']){
      const {job,talk,tick}=scene();
      const needsArrival=['pump','trim','rescue','fire'].includes(kind);
      job(id,kind,false,'target');tick();
      if(needsArrival){
        assert.equal(talk.log.length,0,'premature work report: '+kind);
        job(id,kind,true,'target');tick();
      }
      spoken(talk.active,kind,id);
      for(let i=0;i<10;i++)tick();
      assert.equal(talk.log.length,1,'unchanged task must not repeat');
    }
  }
});

test('Patch travel, work and actual closure are separate events tied to the original hole',()=>{
  const {modules,job,tick,talk}=scene();
  job(1,'patch',false,modules[0].id);tick();
  spoken(talk.active,'leak',1);
  tick(1.5);
  job(1,'patch',true,modules[0].id);tick();
  spoken(talk.active,'patch',1);
  modules[1].patched=true;
  job(1,'patrol');tick();
  assert.ok(!talk.log.some(e=>e.kind==='sealed'),'interruption is not a successful repair');
  tick(4);
  job(1,'patch',true,modules[0].id);tick();
  tick(2);
  modules[0].patched=true;
  job(1,'patrol');tick();
  spoken(talk.active,'sealed',1);
  tick(2);
  assert.deepEqual(talk.log.map(e=>e.kind).reverse(),['leak','patch','patch','sealed']);
});

test('Concurrent reports stay in the log but only one urgent bubble preempts routine chatter',()=>{
  const {tick,talk,job}=scene();
  tick(2);spoken(talk.active,'patrol',0);
  job(0,'manual');job(2,'fire',true);job(4,'injured');job(1,'patch',true,'port');
  tick();
  assert.equal(talk.log.length,5);
  spoken(talk.active,'patch',1);
  spoken(talk.log.find(e=>e.kind==='injured'),'injured',4);
  spoken(talk.log.find(e=>e.kind==='manual'),'manual',0);
  spoken(talk.log.find(e=>e.kind==='fire'),'fire',2);
  const history=talk.log.slice();
  talk.cancel();
  assert.equal(talk.active,null);
  assert.deepEqual(talk.log,history);
  for(const id of [0,1,2,4])job(id,'patrol');
  tick();
  assert.equal(talk.active,null,'repair/reset must clear waiting bubbles');
});

test('Each shuffled bag exhausts eight entries and does not repeat across refill boundaries',()=>{
  const {tick,talk,job}=scene();
  const originals=DeckLines[3].lines.rescue.slice(),seen=[];
  for(let i=0;i<96;i++){
    job(3,'rescue',true,i);tick(.1);
    const entry=talk.log[0];
    spoken(entry,'rescue',3);
    assert.notEqual(entry.text,seen.at(-1));
    seen.push(entry.text);
    if(seen.length%8===0)assert.equal(new Set(seen.slice(-8)).size,8);
  }
  assert.deepEqual(DeckLines[3].lines.rescue,originals);
  assert.equal(talk.log.length,90);
  assert.ok(talk.log.every((e,i,a)=>!i||e.serial===a[i-1].serial-1));
});

test('Paused simulation neither ages bubbles nor consumes task or wind changes',()=>{
  const {tick,talk,job,wind}=scene();
  job(3,'manual');tick();
  const before=structuredClone({log:talk.log,active:talk.active});
  job(3,'injured');wind.revision++;
  for(let i=0;i<500;i++)tick(0);
  assert.deepEqual({log:talk.log,active:talk.active},before);
  tick(.1);
  spoken(talk.log.find(e=>e.kind==='injured'),'injured',3);
  assert.equal(talk.log.filter(e=>e.kind==='wind').length,1);
  assert.ok(talk.log.every(e=>e.time<=.2));
});

test('Continuous wind revisions are throttled and assigned to the sailor heading for the braces',()=>{
  const {tick,talk,job,wind}=scene();
  job(5,'trim',false,'main');
  for(let i=0;i<240;i++){
    wind.revision++;
    tick(.1);
  }
  const notices=talk.log.filter(e=>e.kind==='wind').reverse();
  assert.equal(notices.length,5);
  for(const [i,entry] of notices.entries()){
    spoken(entry,'wind',5);
    if(i)assert.ok(entry.time-notices[i-1].time>=5);
  }
  assert.ok(!talk.log.some(e=>e.kind==='trim'));
  job(5,'trim',true,'main');tick();
  spoken(talk.log[0],'trim',5);
  tick(8);
  assert.equal(talk.log.filter(e=>e.kind==='wind').length,5);
});

test('Storm reports are tied to sea conditions and do not fire every simulation step',()=>{
  const {tick,talk,sea}=scene();
  sea.sea=4;tick();
  spoken(talk.active,'storm',0);
  for(let i=0;i<200;i++)tick();
  assert.equal(talk.log.filter(e=>e.kind==='storm').length,1);
  tick(2);
  assert.equal(talk.log.filter(e=>e.kind==='storm').length,2);
  sea.sea=0;tick(24);
  assert.equal(talk.log.filter(e=>e.kind==='storm').length,2);
});

test('Scripted tutorial blocks idle replies while retaining explicit teaching and restoring sandbox chatter',()=>{
 const library=[0,1].map(id=>({name:'crew'+id,lines:{patrol:['patrol'],chat:['chat'],reply:['random reply']}}));
 const talk=DeckTalk.create(library),crew=[0,1].map(id=>({id,deck:0,x:150+id,z:0})),tasks=crew.map(()=>({kind:'patrol'}));
 const tick=()=>talk.update(.1,crew,tasks,[],{sea:0},{revision:0});
 talk.setScripted(true);talk.respond(1,0);for(let i=0;i<300;i++)tick();assert.equal(talk.log.length,0);
 talk.speak(0,'chat','teaching');talk.respond(1,0,'acknowledged');for(let i=0;i<100;i++)tick();assert.deepEqual(talk.log.map(e=>e.text).sort(),['acknowledged','teaching']);
 talk.setScripted(false);for(let i=0;i<150;i++)tick();assert.ok(talk.log.some(e=>e.text==='random reply'));
});
