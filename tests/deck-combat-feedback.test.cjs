const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function fixture(){
 const ctx={};ctx.window=ctx;
 for(const name of ['roster','sea-talk','signals','routine','routine-lines','dialogue','talk','fleet'])
  vm.runInNewContext(fs.readFileSync(require.resolve('../src/deck-'+name+'.js'),'utf8'),ctx);
 return ctx;
}
function group(n=1){
 const ctx=fixture(),clears=[],orders=[],flood={sinking:false,sunk:false};
 const motion={state:{time:20,north:7,east:4,heading:95,targetSail:.5}};
 ctx.DeckDuel={create:()=>({state:{active:true,foe:{flood:{},hull:{wreck:()=>({north:8,east:10})}}},
  update(){},fireMuskets(){},locked:()=>false,standDown(){},start(){return true}})};
 ctx.DeckTactics={relative:()=>({}),separate:()=>false};
 const fleet=ctx.DeckFleet.create({motion,flood,
  orders:{state:{battle:true},connect(){},cancelQueue(){},issue(key,opts){orders.push([key,opts.afterBattle])}},
  onClear:won=>clears.push({won,count:fleet.history.length,active:fleet.state.active})});
 fleet.state.worldId='first';
 for(let i=1;i<n;i++)fleet.encounterAt({id:'extra-'+i,name:'Other',heading:0,east:40+i,north:55});
 function end(i,result){fleet.all[i].state.result=result;fleet.update(.05)}
 return {fleet,clears,orders,flood,motion,end};
}
test('The last opponent releases the helm once, after all wrecks and captures enter history',()=>{
 const {fleet,clears,orders,motion,end}=group(3);
 end(0,'sunk');assert.equal(fleet.active,1);assert.equal(fleet.history[0].wreck.east,10);
 end(2,'captured');assert.deepEqual(clears,[]);assert.deepEqual(orders,[]);
 end(1,'sunk');fleet.update(.1);motion.state.time+=12;fleet.update(.1);
 assert.deepEqual(clears,[{won:true,count:3,active:false}]);
 assert.deepEqual(orders,[['standDown',true]]);assert.equal(fleet.state.result,null);
 assert.equal(motion.state.north,7);assert.equal(motion.state.heading,95);assert.equal(motion.state.targetSail,.5);
 assert.deepEqual(Array.from(fleet.history,h=>h.result),['sunk','captured','sunk']);
});
test('Capture celebrates once. Breaking contact resumes sailing quietly. Defeat cannot celebrate.',()=>{
 for(const result of ['captured','escape','lost','overrun','wreck']){
  const {fleet,clears,end}=group();end(0,result);
  assert.equal(fleet.history[0].result,result);
  if(['overrun','wreck'].includes(result)){
   assert.equal(fleet.state.result,result);assert.deepEqual(clears,[]);
  }else{
   assert.equal(fleet.state.active,false);
   assert.deepEqual(clears,[{won:result==='captured',count:1,active:false}]);
  }
 }
 const mixed=group(2);mixed.end(1,'escape');mixed.end(0,'sunk');
 assert.equal(mixed.clears[0].won,false);
 const mutual=group();mutual.flood.sinking=true;mutual.end(0,'sunk');
 assert.deepEqual(mutual.clears,[]);assert.deepEqual(mutual.orders,[]);
});
test('The chorus uses each living shipmate once without consuming the talk queue or displacing urgent rescue calls',()=>{
 const {DeckTalk,DeckLines}=fixture(),talk=DeckTalk.create(DeckLines);
 const crew=DeckLines.map((_,id)=>({id,deck:0,x:10*id})),tasks=crew.map(()=>({kind:'battle'}));
 crew[1].dead=true;crew[2].ashore=true;crew[3].portAway=true;
 const tick=t=>talk.update(t,crew,tasks,[],{sea:0},{revision:0},{danger:0},{total:0},false);
 talk.speak(5,'patrol');talk.speak(4,'critical');assert.ok(talk.celebrate(crew));tick(.1);
 assert.ok(!talk.visible.some(e=>e.kind==='patrol'));
 assert.ok(talk.visible.some(e=>e.id===6&&e.kind==='victory'));assert.equal(talk.visible[0].kind,'critical');
 assert.ok(talk.cheerAge(0)>0);
 for(let i=0;i<30;i++)tick(.1);
 const lines=talk.log.filter(e=>e.kind==='victory');
 assert.equal(lines.length,crew.length-3);assert.ok(!lines.some(e=>[1,2,3].includes(e.id)));
 assert.equal(new Set(lines.map(e=>e.text)).size,lines.length);
 assert.equal(new Set(lines.map(e=>e.id)).size,lines.length);
 assert.ok(lines[0].time-lines.at(-1).time>=2);
 tick(4);assert.equal(talk.cheerAge(0),-1);assert.ok(talk.visible.every(e=>e.kind!=='victory'));
 talk.celebrate(crew);tick(.2);talk.stopCheer();tick(5);
 assert.equal(talk.log.filter(e=>e.kind==='victory').length,lines.length+2);
 assert.ok(!talk.celebrate([]));
});
