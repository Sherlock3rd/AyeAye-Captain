const {test}=require('node:test'),assert=require('node:assert/strict');
const Life=require('../src/deck-life.js'),Physics=require('../src/deck-physics.js'),Systems=require('../src/deck-systems.js');
test('24 hour rollover and six-hour rations use game time without negative stocks',()=>{
 const l=Life.create();l.update(720,16);assert.equal(l.state.day,2);assert.equal(l.hour,8);assert.equal(l.state.stock.food,16);assert.equal(l.state.stock.water,24);
 l.update(720*30,16);assert.equal(l.state.stock.food,0);assert.equal(l.state.stock.water,0);
 assert.equal(l.change('cargo',-999,'test'),false);assert.equal(l.state.stock.cargo,20);
});
test('fishing requires stop, timing success is single credit, cooking pays both inputs',()=>{
 const l=Life.create({random:()=>0});assert.equal(l.cast(false),false);assert.equal(l.cast(true),true);l.update(4);assert.equal(l.reel(),true);assert.equal(l.reel(),false);for(let i=0;i<500&&!l.state.fish.done;i++){l.setReeling(l.state.fish.tension<.65);l.update(.05)}assert.equal(l.state.fish.phase,'landed');assert.equal(l.state.stock.raw,14);
 const chef={role:'cook'};assert.equal(l.cargo.finishMeal(chef),false);
 assert.ok(l.cargo.transfer('pantry:1',14,'galley'));
 assert.equal(l.cargo.finishMeal(chef),true);assert.equal(l.state.stock.raw,12);assert.equal(l.state.stock.water,39);assert.equal(l.state.stock.food,34);
 l.state.stock.water=0;assert.equal(l.cargo.finishMeal(chef),false);assert.equal(l.state.stock.raw,12);
 l.cast(true);l.update(10);assert.equal(l.reel(),false);
});
test('rigid mast falls over time, hits its support and is winched upright continuously',()=>{
 const p=Physics.create();Physics.step(p,0,0,1/60);assert.ok(p.angle>0&&p.angle<.1);
 for(let i=0;i<300;i++)Physics.step(p,0,0,1/60);assert.ok(p.angle>1.3);assert.ok(p.impacts>0);
 const before=p.angle;Physics.step(p,0,.5,1/60);assert.ok(Math.abs(p.angle-before)<.1);
 for(let i=0;i<600;i++)Physics.step(p,i<300?0:100,Math.min(1,i/300),1/60);
 assert.equal(p.angle,0);assert.equal(p.fallen,false);
});
test('repair waits for materials and charges once across interrupted work',()=>{
 const l=Life.create();l.state.stock.timber=1;const sys=Systems.create(false,()=>{},l.change);sys.damage('main',100);sys.work('main',20);assert.equal(sys.parts.main.hp,0);assert.equal(l.state.stock.timber,1);
 l.change('timber',3,'supply');sys.work('main',2);assert.equal(l.state.stock.timber,2);sys.work('main',20);assert.equal(sys.parts.main.hp,100);assert.equal(l.state.stock.timber,2);
});
test('enemy selector moves to stations, interrupts attack for fire and repairs only after arrival',()=>{
 const E=require('../src/deck-enemy-crew.js'),crew=E.create(),sys=Systems.create(true),f={gear:sys.parts,fire:0,reload:10},d={side:-1,phase:'sailing'};
 const start=crew.map(c=>[c.x,c.z]);E.update(crew,f,d,1,sys);assert.notDeepEqual(crew.map(c=>[c.x,c.z]),start);
 sys.damage('main',100);E.update(crew,f,d,1,sys);assert.equal(sys.parts.main.hp,0);assert.equal(sys.parts.main.work,0);
 for(let i=0;i<600;i++)E.update(crew,f,d,.1,sys);assert.equal(sys.parts.main.hp,100);
 f.hull=require('../src/deck-enemy-hull.js').create(f,{});f.hull.ignite(1,2);f.hull.ignite(-1,2);for(let i=0;i<200;i++)E.update(crew,f,d,.1,sys);assert.equal(f.fire,0);
 const frozen=JSON.stringify(crew);E.update(crew,f,d,0,sys);assert.equal(JSON.stringify(crew),frozen);
});
