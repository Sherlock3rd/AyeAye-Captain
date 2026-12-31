const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../src/deck-port-conversations.js'),'utf8');

test('the lighthouse keeper offers routes, sailing advice and a conversation-only exit in both ports',()=>{
 for(const port of ['a','b']){
  const panel={open:true,removeAttribute(){},close(){this.open=false}};
  const buttons=[],nodes={'port-panel':panel,'port-overview':{after(){}},
   'port-choices':{append(button){button.isConnected=true;buttons.push(button);}}};
  const document={getElementById:id=>nodes[id]??={},createElement:()=>({setAttribute(){}})};
  let text;
  const ctx={document,DeckPortArt:{},DeckTavernView:{create:()=>({reset(){}})},
   DeckDialogueWindow:{mount(root,line){text=line.text;buttons.length=0;}},DeckDemo:{portView:{}}};
  ctx.window=ctx;vm.runInNewContext(source,ctx);
  const ports={state:{docked:port},port:()=>({id:port}),safe:()=>true};
  const shore={state:{residents:[{home:'story',id:104}]},locations:{story:{name:'灯塔'}},canUse:key=>key==='story'};
  const ui=ctx.DeckPortConversations({ports,shore:()=>shore});
  const render=ctx.DeckDemo.portView.render=()=>ui.render('story',true);
  render();
  assert.deepEqual(buttons.map(b=>b.id),['port-choice-routes','port-choice-departure','port-choice-leave']);
  buttons[0].onclick();assert.match(text,/双灯海峡/);
  buttons[1].onclick();assert.match(text,/起锚/);assert.equal(panel.open,true);
  assert.equal(buttons[2].textContent,'离开');buttons[2].onclick();
  assert.equal(panel.open,false);assert.equal(ports.state.docked,port);
 }
});
