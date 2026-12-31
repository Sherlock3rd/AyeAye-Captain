const test=require('node:test'),assert=require('node:assert/strict');
const {match}=require('./support/pvp.cjs');
const P=require('../src/deck-pvp.js'),T=require('../src/deck-tactics.js');
const G=require('../src/deck-gunnery.js'),D=require('../src/deck-duel.js');
const W=require('../src/deck-waves.js'),Fire=require('../src/deck-fire.js');
const {battle}=require('./support/deck-battle.cjs');

test('a shared seed chooses the initial wind, sky and swell and blends fronts at two-minute intervals',()=>{
 const directions=new Set(),skies=new Set(),waves=new Set();
 for(let seed=1;seed<=60;seed++){
   const a=P.weather(seed),b=P.weather(seed);
   directions.add(Math.floor(a.state.source/45));skies.add(a.state.name);waves.add(a.state.waves);
   for(let n=0;n<5;n++){
     const first={...a.state},at=first.next;
     assert.ok(at-first.since>=108&&at-first.since<=132);
     assert.equal(a.advance(at-.01).name,first.name);
     const turn=a.advance(at);
     assert.notEqual(turn.name,first.name);
     for(const key of ['roughness','source','cross','rain','light','wind'])assert.ok(Math.abs(turn[key]-first[key])<1e-9,key);
     const mid=a.advance(at+9).roughness,last=a.advance(at+18);
     assert.notEqual(last.source,first.source);assert.notEqual(last.waves,first.waves);
     assert.ok(Math.abs(mid-(first.roughness+last.roughness)/2)<1e-9);
     assert.deepEqual(last,b.advance(at+18),'a slow frame does not change the forecast');
   }
 }
 assert.deepEqual([directions.size,skies.size,waves.size],[8,4,3]);
});

test('the two helms use a common world swell on opposite headings and after corrections against rock',()=>{
 const seed=91017,matchA=match(41,{index:0,seed}),matchB=match(777,{index:1,seed});
 assert.deepEqual(matchA.weather,matchB.weather);
 const [a,b]=matchA.seats.map(s=>s.motion.state);
 const before={...matchA.weather};
 matchA.update(130,null);
 assert.deepEqual(matchA.weather,before,'waiting for the second captain pauses the sea');
 assert.equal(a.environment,b.environment);
 function crest(s,p){
   const {x,z}=T.local(s,p),{data}=W.params(s),values=[];
   for(let j=0;j<data.length;j+=4)values.push(Math.sin(x*data[j]+z*data[j+1]+data[j+2]));
   return values;
 }
 for(const angle of [0,47,129,227,356]){
   Object.assign(a,T.offset({...P.arena,heading:angle},P.arena.radius+100,0));
   Object.assign(b,T.offset({...P.arena,heading:angle},P.arena.radius-550,120));
   P.constrain(a);
   P.seaPosition(a);P.seaPosition(b);
   const first=crest(a,b),second=crest(b,b);
   assert.ok(first.every((v,j)=>Math.abs(v-second[j])<.00004));
 }
 const phase=W.params(a).data[2];
 a.east+=10;P.seaPosition(a);
 assert.notEqual(W.params(a).data[2],phase,'a correction with no clock tick refreshes the rendered surface');
});

test('both ships experience the same changing weather through two live fronts without moving the wave origin',()=>{
 const pair=match(123,{index:1,seed:151});
 const input={oursKeys:[],theirKeys:[],ours:0,theirs:0};
 const [a,b]=pair.seats.map(s=>s.motion.state);
 const first=pair.weather.next,turn=a.windTurn;
 a.anchored=b.anchored=true;
 for(let frame=0;frame<30*286;frame++){
   pair.update(1/30,input);
   if(frame%30===0){
     assert.equal(a.wind.world,b.wind.world);assert.equal(a.wind.knots,b.wind.knots);
     assert.equal(a.roughness,b.roughness);assert.equal(a.rain,b.rain);
     assert.equal(a.windTurn,turn);assert.equal(b.windTurn,turn);
     assert.ok(Math.abs(a.roughness-pair.weather.roughness)<.001);
   }
 }
 assert.ok(pair.weather.since>=first+108&&pair.weather.since<=first+132);
 assert.equal(pair.state.result,null);
});

test('hot shot accelerates only the struck dry section and chain sweeps live rigging',()=>{
 assert.equal(D.guns.fireball.range,98);assert.equal(D.guns.chain.range,97);
 const fires=[{age:0,side:-1,deck:0,section:3},{age:0,side:1,deck:0,section:2}];
 const spread=[],holes=[],tick=t=>Fire.advance(fires,t,{water:[0,0,0,0,0]},(s,k,i)=>spread.push([s,k,i]),(s,k,i)=>holes.push([s,k,i]));
 Fire.heat(fires,-1,0,3);tick(1.9);assert.equal(spread.length,0);
 tick(.1);assert.deepEqual(spread,[[-1,1,3]]);assert.equal(holes.length,0);
 tick(6);assert.deepEqual(holes,[[-1,0,3]]);assert.equal(spread.length,2);assert.equal(fires[0].age,8);
 const rolls=[0,.83,.01,.4];
 const aim=G.aim({ours:true,ammo:'chain',crew:{id:0,aim:95},distance:70,side:-1,limit:97,
   random:()=>rolls.shift(),rigging:{main:{hp:0},fore:{hp:90}}});
 assert.equal(aim.part,'fore');
 const q={ours:true,part:aim.part,ammo:'chain',aim},p={x:aim.column+42,z:aim.lateral};
 assert.ok(G.lands(q,p));assert.equal(G.lands({...q,ammo:'solid'},p),false);
 assert.equal(G.lands(q,{...p,x:p.x+12}),false);
});

test('fire mode changes are immediate during loading, preserve partial jobs, and never create a second volley',()=>{
 const b=battle('practice',1/30),{d,issue,o,orders,until}=b;
 assert.ok(issue('engage'));assert.ok(issue('silent'));assert.equal(d.silent,true);
 assert.ok(until(()=>o.loaded===4));assert.equal(d.fired,0);
 assert.ok(issue('chain'));assert.equal(orders.progress(-1,'chain'),0);
 assert.ok(issue('autoFire'));assert.equal(d.auto,true);
 assert.ok(issue('silent'));assert.equal(d.auto,false);
 assert.ok(until(()=>orders.progress(-1,'chain')>.05&&orders.progress(-1,'chain')<1));
 const progress=orders.progress(-1);
 assert.ok(issue('autoFire'));assert.ok(issue('silent'));
 assert.equal(orders.progress(-1),progress);
 assert.ok(until(()=>orders.progress(-1)===1));
 assert.equal(d.fired,0);assert.ok(issue('volley'));assert.equal(d.fired,4);
 assert.equal(orders.progress(-1),0);assert.equal(issue('volley'),false);
 assert.ok(d.shots.every(q=>q.ammo==='chain'&&q.age===0));
});
