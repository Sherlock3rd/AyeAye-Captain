const {test}=require('node:test'),assert=require('node:assert/strict'),{battle}=require('./support/deck-battle.cjs');
function openBilge(b){for(const p of b.modules.filter(p=>p.band===2))b.damage.hit(p.side,p);assert.equal(b.damage.state.danger,2);}
test('Severe breaches, damaged rig and all wounded do not end a battle',()=>{const b=battle('practice');openBilge(b);b.systems.parts.main.hp=0;b.rescue.state.tasks.forEach(t=>t.injured=true);b.duel.update(.1);assert.equal(b.d.result,null);b.flood.sinking=true;b.duel.update(.1);assert.equal(b.d.result,null);b.flood.sunk=true;b.duel.update(.1);assert.equal(b.d.result,'wreck');});
test('all dead includes captain and helmsman, and a single survivor preserves capability',()=>{const b=battle('practice');b.sim.crew.forEach(c=>c.dead=true);b.sim.crew[6].dead=false;b.duel.update(.1);assert.equal(b.d.result,null);b.sim.crew[6].dead=true;b.duel.update(.1);assert.equal(b.d.result,'overrun');assert.equal(b.duel.start(),false);});
test('Severe breaches permit an encounter until actual sinking',()=>{const b=battle(null);openBilge(b);assert.equal(b.duel.start('practice'),true);b.flood.sunk=true;assert.equal(b.duel.start(),false);});
test('enemy flooding starts visible sinking before defeat',()=>{
 const b=battle('practice'),f=b.d.foe;
 for(let i=0;i<5;i++)f.hull.flooding.ingress(i,1,.95);
 for(let i=0;i<18;i++)b.duel.update(.1);
 assert.equal(b.d.result,null);assert.equal(f.flood.sinking,true);assert.ok(f.flood.sink>0);
 for(let i=0;i<110;i++)b.duel.update(.1);
 assert.equal(b.d.result,'sunk');assert.equal(f.flood.sunk,true);
});
test('enemy personnel defeat requires every crew member to be dead',()=>{const b=battle('practice');b.d.foe.crew.forEach(c=>{c.dead=true;c.hp=0});b.d.foe.crew[7].dead=false;b.d.foe.crew[7].hp=1;b.duel.update(.1);assert.equal(b.d.result,null);b.d.foe.crew[7].dead=true;b.duel.update(.1);assert.equal(b.d.result,'captured');assert.equal(b.d.foe.flood.total,0);});
test('captain manual movement must use the front doorway',()=>{const {sim}=battle(null);const c=sim.crew[6];Object.assign(c,{deck:0,x:130,y:198,z:-15,path:[],moving:false});sim.steer(1,0,.5);assert.ok(c.x<136);sim.steer(0,1,15/44);sim.steer(1,0,.5);assert.ok(c.x>142);});
