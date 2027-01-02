const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const DeckDuel=require('../src/deck-duel.js');
const context={window:{},DeckDuel,DeckPvp:{clearance:()=>Infinity},DeckTactics:{metre:1},
  innerHeight:720,innerWidth:1280,THREE:{Vector3:class{}}};
vm.runInNewContext(fs.readFileSync(require.resolve('../src/deck-pvp-calls.js'),'utf8'),context);
function call(ammo,range,off=0){
  const state={elapsed:1},side={
    duel:{state:{range,off,side:-1,silent:false}},motion:{state:{}},
    orders:{state:{ammo,rush:{left:0}}},damage:{state:{fires:0,breaches:0}},
    crew:[{deck:0}],rescue:{state:{tasks:[{}]}},flood:{}
  };
  const tick=context.window.DeckPvpCalls({seats:[side],state,weather:{since:0,rain:0}});
  const actors=[{root:{visible:true},parts:{body:{localToWorld:p=>p}}}];
  tick(actors); // Opening sighting precedes the first range report.
  state.elapsed=9;
  return tick(actors)[0].text;
}
test('range reports respect the selected shot and distinguish a bad angle',()=>{
  assert.match(call('solid',103),/左舷/);
  for(const [ammo,{range}] of Object.entries(DeckDuel.guns)){
    assert.match(call(ammo,range),/左舷/);
    assert.match(call(ammo,range+.1),/射程外/);
    assert.match(call(ammo,range,DeckDuel.arc+1),/炮口转/);
  }
});
