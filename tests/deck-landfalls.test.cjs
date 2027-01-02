const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const ctx={};ctx.window=ctx;
for(const id of ['fairway','world','roster','sea-talk','signals','adventure','routine','routine-lines','dialogue','landfalls','talk']){
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/deck-'+id+'.js'),'utf8'),ctx,{filename:id});
}
const {DeckLandfalls,DeckTalk,DeckWorld,DeckLines,DeckSignals}=ctx;
const islands=DeckWorld.islands.filter(i=>!i.port&&!i.gateway&&!i.islet);
const passage=require('../src/deck-passage.js');
// Approach from the water in the navigable belt. Coming from a fixed compass
// direction can put the ship on the wrong side of another island.
function abeam(i){
  const {x,y}=DeckWorld.project(i);
  for(let j=0;j<24;j++){
    const angle=(j%2?1:-1)*Math.ceil(j/2)*Math.PI/12;
    const px=x+(i.r+315)*Math.sin(angle),py=y-Math.sign(y)*(i.r+315)*Math.cos(angle);
    if(px<=passage.extent.left||px>=passage.extent.right||py>=passage.extent.top-10||py<=passage.extent.bottom+10)continue;
    const sea={speed:6,sea:0,...DeckWorld.lane(px,py)};
    if(DeckWorld.obstacles().every(q=>DeckWorld.dist(sea,q)>q.r+270))return sea;
  }
  assert.fail('No navigable lookout position near '+i.name);
}
const key=i=>'coast-'+i.feature;

test('Sixteen crew can each draw the full set of their own 18 landmark conversations',()=>{
  assert.equal(islands.length,18);assert.equal(DeckWorld.landmarks.length,18);
  assert.equal(DeckLines.length,16);
  const all=new Set();
  for(const [id,c] of DeckLines.entries()){
    const talk=DeckTalk.create(DeckLines);
    for(const island of DeckWorld.landmarks){
      const topic=key(island),lines=DeckTalk.catalogue(c,id)[topic];
      assert.equal(DeckSignals.labels[topic],'望见'+island.name);
      assert.ok(lines.length>=2);
      const heard=new Set();
      for(const line of lines){
        assert.ok(line.length<=24&&!/[{}|]/.test(line),line);
        assert.ok(!all.has(line),line);
        all.add(line);
        talk.speak(id,topic);
        heard.add(talk.log[0].text);
      }
      assert.deepEqual(heard,new Set(lines));
    }
  }
  assert.equal(all.size,1320);
  // One landmark can have a common name, but the whole watch shouldn't
  // describe it by tacking different greetings onto the same sentence.
  const endings=new Map();
  for(const line of all){
    if(line.length<10)continue;
    const end=line.slice(-10);
    endings.set(end,(endings.get(end)||0)+1);
  }
  for(const [end,count] of endings)assert.ok(count<8,end+' repeated '+count+' times');
});
test('Traced shores only report the adjacent landmark once per passage and rearm out at sea',()=>{
  for(const island of islands){
    const land=DeckLandfalls.create(),sea=abeam(island);
    assert.equal(land.sighting(1,sea),key(island),island.name);
    assert.equal(land.sighting(92,sea),undefined);
    assert.equal(land.sighting(96,{...sea,...DeckWorld.lane(5000,12800)}),undefined);
    assert.equal(land.sighting(98,sea),key(island));
  }
  const land=DeckLandfalls.create();
  assert.equal(land.sighting(1,abeam(islands[0])),key(islands[0]));
  assert.equal(land.sighting(10,abeam(islands[1])),undefined);
  assert.equal(land.sighting(44,abeam(islands[0])),key(islands[0]));
  assert.equal(land.sighting(98,{sea:0,speed:5}),undefined);
  for(const port of DeckWorld.ports)assert.equal(land.sighting(120,{...port,sea:0,speed:5}),undefined);
});
function watch(opts={}){
  const talk=DeckTalk.create(DeckLines);
  const crew=DeckLines.map((c,id)=>({id,x:id*33,z:0,deck:0,ashore:id!==0,...(id===0?opts.person:null)}));
  const tasks=crew.map(()=>({kind:opts.duty||'patrol'}));
  if(opts.scripted)talk.setScripted(true);
  if(opts.order)talk.speak(6,'manual');
  const island=opts.island||islands[0],sea={...abeam(island),...opts.sea};
  talk.update(opts.order?2:6,crew,tasks,[],sea,{revision:0},{danger:opts.danger||0},{total:0},opts.quiet??true);
  return talk;
}
test('Recognition takes an idle upper-deck slot and yields to gameplay and danger reports',()=>{
  for(const island of islands){
    const talk=watch({island});
    assert.equal(talk.active.kind,key(island));assert.equal(talk.active.id,0);
    assert.equal(talk.log.length,1);
  }
  assert.equal(watch({danger:2}).active.kind,'critical');
  assert.equal(watch({duty:'bridge'}).active.kind,key(islands[0]));
  assert.equal(watch({duty:'lookout',person:{lookoutDuty:true}}).active.kind,key(islands[0]));
  for(const opts of [{quiet:false},{danger:1},{scripted:true},{order:true},
      ...['fteActive','fteOcean','docked','anchored','harborHold'].map(k=>({sea:{[k]:true}})),
      {sea:{speed:0}},{person:{portAway:true}},{person:{deck:2}},{person:{dead:true}},
      {duty:'lookout',person:{lookoutDuty:true,moving:true}},{duty:'patch'}]){
    const talk=watch(opts);
    assert.ok(!talk.log.some(e=>e.kind.startsWith('coast-')),JSON.stringify(opts));
  }
});
