const {test}=require('node:test'),assert=require('node:assert/strict'),D=require('../src/deck-hud-data.js');
test('supply forecasts distinguish exhausted, shortage, sufficient and event-driven stocks',()=>{
 const stock={raw:12,food:64,water:96,rum:12,cargo:20,timber:80,ammo:160};
 assert.ok(D.supplies('food',stock).hours>24);assert.equal(D.supplies('cargo',stock).hours,null);
 stock.food=1;assert.equal(D.supplies('food',stock).level,'low');stock.food=0;assert.equal(D.supplies('food',stock).level,'empty');
 stock.water=0;assert.equal(D.supplies('water',stock).remaining,'已耗尽');assert.equal(D.supplies('raw',stock).hours,null);
 stock.ammo=7;assert.equal(D.supplies('ammo',stock).level,'low');assert.equal(D.supplies('ammo',stock).hours,null);
 for(const key of Object.keys(stock))assert.match(D.icon(key),/<svg.*<path/);
});
test('crew welfare reflects hunger fatigue illness and injuries, bounded to 0..100',()=>{
 assert.equal(D.morale({hunger:0,fatigue:0,sick:false},{}),100);
 const low=D.morale({hunger:100,fatigue:100,sick:true},{injured:true});assert.equal(low,5);
});

test('morale includes shore leave and reflects injuries, excluding dismissed and reserve crew',()=>{
 const crew=[{id:0},{id:1,portAway:true},{id:2,ashore:true},{id:3,shipReserve:true}];
 const needs=crew.map(()=>({spirit:0,hunger:0,fatigue:0,sick:false}));
 assert.equal(D.crewMorale(crew,needs,[{},{injured:true}]),88);
 needs[0].hunger=100;needs[1].fatigue=100;
 assert.equal(D.crewMorale(crew,needs,[{},{injured:true}]),63);
 assert.equal(D.crewMorale([],[],[]),0);
});

test('the battle roster counts officers, excludes reserves and follows recovery',()=>{
 const crew=Array.from({length:16},(_,id)=>({id})),needs=[],tasks=[];
 assert.deepEqual(D.crewHealth(crew,needs,tasks),{healthy:16,total:16});
 crew[2].shipReserve=true;crew[4].ashore=true;crew[5].portAway=true;
 tasks[0]={injured:true,transport:'stretcher'};tasks[3]={transport:'stretcher'};
 crew[9].dead=true;crew[1].overboard={};needs[12]={sick:true};
 assert.deepEqual(D.crewHealth(crew,needs,tasks),{healthy:9,total:13});
 delete crew[1].overboard;tasks[0].injured=false;
 assert.deepEqual(D.crewHealth(crew,needs,tasks),{healthy:11,total:13});
});
