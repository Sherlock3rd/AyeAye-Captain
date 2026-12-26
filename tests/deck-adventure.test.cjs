const {test}=require('node:test'),assert=require('node:assert/strict'),A=require('../src/deck-adventure.js'),Life=require('../src/deck-life.js'),Hud=require('../src/deck-hud-data.js');
test('30 unique complete events pay atomically; no negative resources or repeated partial cost',()=>{
 assert.equal(A.events.length,30);assert.equal(new Set(A.events.map(v=>v.id)).size,30);
 for(const e of A.events){const l=Life.create(),needs=[{spirit:0,hunger:20,fatigue:20}];assert.ok(e.text&&e.name&&e.art);for(const k of Object.keys(l.state.stock))l.state.stock[k]=Math.floor(Life.capacities[k]/2);const stock={...l.state.stock};assert.equal(A.apply(l,needs,e.yes,e.name),true);for(const [k,n] of Object.entries(e.yes)){if(k!=='morale')assert.equal(l.state.stock[k],stock[k]+n)}
  for(const k of Object.keys(l.state.stock))l.state.stock[k]=0;const before=JSON.stringify(l.state.stock);if(Object.values(e.yes).some(v=>v<0)&&Object.entries(e.yes).some(([k,v])=>k!=='morale'&&v<0)){assert.equal(A.apply(l,needs,e.yes,e.name),false);assert.equal(JSON.stringify(l.state.stock),before)}assert.equal(A.apply(l,needs,e.no,e.name),true);
 }
});
test('30 species roll valid sizes, keep separate weight/size records and reject invalid storage',()=>{
 assert.equal(A.species.length,30);assert.equal(new Set(A.species.map(v=>v.id)).size,30);const book={};
 A.species.forEach((d,i)=>{let n=0;const c=A.roll(()=>n++?0.5:(i+.2)/30);assert.equal(c.id,d.id);assert.ok(c.kg>=d.minKg&&c.kg<=d.maxKg);assert.ok(c.cm>=d.minCm&&c.cm<=d.maxCm);assert.equal(A.record(book,c,1).first,true);A.record(book,{...c,kg:d.maxKg,cm:d.minCm},2);A.record(book,{...c,kg:d.minKg,cm:d.maxCm},3);const r=book[d.id];assert.equal(r.count,3);assert.equal(r.maxKg,d.maxKg);assert.equal(r.maxCm,d.maxCm);assert.equal(r.records.length,3)});
 assert.equal(Object.keys(A.cleanBook(JSON.parse(JSON.stringify(book)))).length,30);assert.deepEqual(A.cleanBook({'catch-01':{count:1,maxKg:999}}),{});
});
test('catch credit happens only after successful tension play and only once',()=>{
 const l=Life.create({random:()=>0});l.state.scale=0;assert.equal(l.cast(false),false);assert.equal(l.cast(true),true);l.update(4);assert.equal(l.reel(),true);assert.equal(l.state.stock.raw,12);assert.equal(l.reel(),false);
 for(let i=0;i<500&&!l.state.fish.done;i++){l.setReeling(l.state.fish.tension<.65);l.update(.05)}
 assert.equal(l.state.fish.phase,'landed');assert.equal(l.state.stock.raw,14);assert.equal(l.state.collection['catch-01'].count,1);l.update(100);l.reel();assert.equal(l.state.stock.raw,14);assert.equal(l.state.collection['catch-01'].count,1);
});
test('premature hook, missed bite, overtension and slack fail without inventory or collection credit',()=>{
 for(const mode of ['early','late','tight','slack']){const l=Life.create();l.state.scale=0;l.cast(true);if(mode==='early')l.reel();else if(mode==='late')l.update(6);else{l.update(4);l.reel();l.setReeling(mode==='tight');for(let i=0;i<200&&!l.state.fish.done;i++)l.update(.1)}assert.equal(l.state.fish.phase,'escaped',mode);assert.equal(Object.keys(l.state.collection).length,0);assert.equal(l.state.stock.raw,12)}
});
test('event morale reaches crew overview and stays bounded',()=>{const n={hunger:50,fatigue:30,spirit:0};const before=Hud.morale(n,{});A.apply(Life.create(),[n],{morale:6},'test');assert.equal(Hud.morale(n,{}),before+6);A.apply(Life.create(),[n],{morale:1000},'test');assert.equal(n.spirit,40);assert.ok(Hud.morale(n,{})<=100)});
