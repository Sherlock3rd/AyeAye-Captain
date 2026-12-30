const {test}=require('node:test'),assert=require('node:assert/strict'),S=require('../src/deck-shore.js');
function fixture(){let arrived=[];const sim={crew:Array.from({length:16},(_,id)=>({id})),order(){}},rescue={state:{tasks:Array.from({length:16},()=>({}))}},ports={state:{docked:'a'},safe:()=>true,leave(){if(sim.crew.some(c=>c.portAway))return false;this.state.docked=null;return true}},shore=S.create({sim,rescue,ports,onArrive:id=>arrived.push(id)});const tick=n=>{for(let t=0;t<n;t+=.05)shore.update(.05)};return{sim,rescue,ports,shore,tick,arrived};}
test('every service has a connected route; crew returns before berth release',()=>{for(const id of Object.keys(S.locations))assert.ok(S.route('ship',id).length);const f=fixture();f.tick(20);assert.ok(f.sim.crew.filter(c=>c.portAway).length>5);assert.ok([1,3,4].every(id=>!f.sim.crew[id].portAway));f.shore.recall();assert.equal(f.ports.state.docked,'a');f.tick(65);assert.equal(f.ports.state.docked,null);assert.ok(f.sim.crew.every(c=>!c.portAway));});
test('arrival gates service, repeat location reopens, rerouting and dismissal do not strand recall',()=>{const f=fixture();f.tick(1);f.shore.go('market');assert.equal(f.shore.canUse('market'),false);f.tick(1);f.shore.go('crew');f.tick(20);assert.deepEqual(f.arrived,['crew']);assert.ok(f.shore.canUse('crew'));f.shore.go('crew');assert.equal(f.arrived.length,2);f.sim.crew[8].ashore=true;f.shore.recall();f.tick(65);assert.equal(f.ports.state.docked,null);});
test('injury remains aboard, guards do not interrupt active emergency work',()=>{const f=fixture();f.rescue.state.tasks[2].injured=true;Object.assign(f.rescue.state.tasks[1],{working:true,kind:'pump',action:'紧急排水'});f.tick(20);assert.equal(f.sim.crew[2].portAway,false);assert.equal(f.shore.state.actors[1].action,'紧急排水');});

function atTavern(...ids){
 const f=fixture(),{shore,sim}=f;
 shore.update(0,true);
 const host=shore.state.residents.find(a=>a.home==='crew');
 for(const id of ids){
  sim.crew[id].portAway=true;
  Object.assign(shore.state.actors[id],{node:host.node,x:host.x+10,z:host.z});
 }
 return {...f,host,state:shore.state};
}
test('shore conversation uses reading time for both lines and a silent interval at fast speed',()=>{
 const {shore,state,host}=atTavern(0);
 state.socialWait=0;shore.update(0);
 const first=state.speech;
 assert.equal(first.id,0);assert.equal(first.until-first.start,3.5);
 const read=t=>shore.update(t*4,false,t);
 read(3.49);assert.equal(state.speech,first);
 read(.02);assert.equal(state.speech,null);
 read(1);assert.equal(state.speech,null);
 read(.2);const answer=state.speech;
 assert.equal(answer.id,host.id);assert.equal(answer.text,state.conversations[0].lines[1]);
 assert.ok(answer.start-first.until>=1&&answer.serial!==first.serial);
 read(3.49);assert.equal(state.speech,answer);
 read(.02);assert.equal(state.speech,null);assert.equal(state.conversations.length,0);
});
test('uncovering the speaker late leaves a full line, without restarting it on every frame',()=>{
 const {shore,state,host}=atTavern(0);
 state.socialWait=0;shore.update(0);shore.update(3.3);
 shore.shown();const first=state.speech;
 assert.equal(first.start,3.3);assert.ok(shore.busy);
 shore.update(3.3);shore.shown();assert.equal(state.speech.start,3.3);
 shore.update(.21);assert.equal(state.speech,null);assert.ok(shore.busy);
 shore.update(1);assert.equal(state.speech,null);
 shore.update(.2);assert.equal(state.speech.id,host.id);
});
test('recall cancels the queued conversation, accelerates immediately and skips unavailable respondents',()=>{
 const {shore,state,sim}=atTavern(0,2,5,6);
 state.socialWait=0;shore.update(0);const first=state.speech;
 shore.recall();shore.recall();
 assert.equal(state.urgent,true);assert.equal(state.conversations.length,0);
 assert.equal(state.speech,first);assert.equal(state.actors[2].kind,'return');
 shore.update(3.51);assert.equal(state.speech,null);
 shore.update(1);assert.equal(state.speech,null);
 shore.update(.2);const captain=state.speech;
 assert.ok(captain.recall&&captain.urgent);assert.equal(captain.id,6);
 sim.crew[0].ashore=true;
 shore.update(3.49);assert.equal(state.speech,captain);
 shore.update(.02);assert.equal(state.speech,null);
 shore.update(1.2);assert.equal(state.speech.id,2);
 assert.ok(state.speech.start-captain.until>=1);
});
test('second call cannot overwrite a visible command, and boarding never waits for dialogue',()=>{
 const {shore,ports}=fixture();shore.update(0,true);
 shore.recall();const first=shore.state.speech;shore.recall();
 assert.equal(first.id,6);assert.equal(shore.state.speech,first);
 shore.update(0);assert.equal(ports.state.docked,null);assert.equal(shore.state.speech,null);
 assert.deepEqual(shore.state.recallSpeech,[]);
});
