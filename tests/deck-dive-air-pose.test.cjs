const test=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const THREE=require('../vendor/three.min.js'),DeckDive=require('../src/deck-dive.js');
function diveWorld(){
 const ctx=vm.createContext({THREE,DeckDive,DeckDiveCombat:require('../src/deck-dive-combat.js'),
  DeckDiveEnemies:()=>({paint(){}}),
  DeckDiveReef:{underside:scene=>{const g=new THREE.Group();scene.add(g);return g;},build:()=>()=>{}}
 });
 ctx.window=ctx;
 for(const key of ['stack','officer-shapes','props','crew-art','crew-acts','crew-shapes','officers','people','marine','dive-figures','dive-world']){
  const filename=require.resolve('../src/deck-'+key+'.js');
  vm.runInContext(fs.readFileSync(filename,'utf8'),ctx,{filename});
 }
 return ctx.DeckDiveWorld({getRenderTarget:()=>null,getClearColor:c=>c,getClearAlpha:()=>1,
  setClearColor(){},setRenderTarget(){},render(){},autoClear:true});
}
const ship={axes:[[1,0],[0,-1],[0,0]],at:[452,420],x:430,top:0};
const cam={x:0,y:0,scale:1,w:1024,h:640};
const tools=root=>root.getObjectByName('armL').children.filter(part=>part.isGroup&&part.visible);
for(const victim of [0,1])test((victim?'mate':'captain')+' floats face up while the other diver swims to the ladder',()=>{
 const world=diveWorld();
 const divers=[6,5].map((id,i)=>({id,adrift:i===victim,x:i===victim?460:382,y:250,dir:i?-1:1,
  vx:120,vy:-60,pitch:0,dash:.1,gear:{items:['fins','tank']},working:true,hand:'net',swing:.18,swingAngle:0}));
 const s={site:{id:'first-salvage',kind:'harvest'},shipId:'nemesis',phase:'return',emergency:true,
  victimId:divers[victim].id,ascent:5,captain:divers[0],crew:divers[1],nodes:[],layout:[],sharks:[],springs:[],gates:[]};
 function frame(age){
  s.distressAge=s.clockPhase=age;s.clock=age+4;
  world.paint(s,cam,cam.w,cam.h,s.phase==='return'?ship:null,0);
  world.scene.updateMatrixWorld(true);
 }
 frame(0);
 const patient=world.crew[victim].root,helper=world.crew[1-victim].root;
 const head=patient.getObjectByName('head');
 assert.equal(patient.position.x-helper.position.x,78);
 assert.ok(patient.rotation.z>1.1&&helper.rotation.z<-.6);
 assert.ok(head.getWorldPosition(new THREE.Vector3()).x<patient.position.x);
 assert.ok(head.getWorldDirection(new THREE.Vector3()).y>0);
 assert.equal(tools(patient).length+tools(helper).length,0);
 const leg=root=>root.getObjectByName('legL').rotation.x;
 const resting=leg(patient),swimming=leg(helper);
 frame(.18);
 assert.ok(Math.abs(leg(patient)-resting)<.04);
 assert.ok(Math.abs(leg(helper)-swimming)>.55);
 frame(s.ascent);
 assert.equal(patient.position.x,ship.at[0]);
 assert.equal(helper.position.x,ship.at[1]);
 assert.equal(patient.rotation.z,1.54);
 assert.equal(patient.rotation.x,-.31);
 assert.ok(Math.abs(helper.rotation.z)<.001);
 // A later dive reuses the same figures, including any held equipment.
 s.phase='swim';s.emergency=false;
 for(const p of divers)Object.assign(p,{adrift:false,swing:0,dash:0});
 frame(0);
 for(const {root}of world.crew){
  assert.equal(root.rotation.x,0);
  assert.equal(root.getObjectByName('armL').position.x,0);
  assert.equal(root.getObjectByName('legL').position.x,0);
  assert.equal(tools(root).length,1);
 }
});
