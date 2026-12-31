const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),THREE=require('../vendor/three.min.js');
const ctx=vm.createContext({THREE});ctx.window=ctx;
for(const name of ['routes','guns','stairs','stack','rig','ornament','interior','person-shadow','officer-shapes','crew-art','crew-acts','crew-shapes','officers','people','poses','tools','wind']){
 const file=require.resolve('../src/deck-'+name+'.js');
 vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
}
test('Mizzen brace lands on the port drum and every hauler clears the rotating bar',()=>{
 const w=ctx.StackShip.create(new THREE.Group()),wind=ctx.DeckWind.create().state;
 const station=wind.yards.find(y=>y.id==='aft').station;
 const {x,z}=station,people=Array.from({length:16},(_,id)=>ctx.DeckPerson(w.root,id));
 const tools=ctx.DeckTools.create(w,people),drum=w.root.getObjectByName('Brace drum aft');
 const pos=w.rig.children.find(o=>o.isLineSegments).geometry.getAttribute('position');
 const ends=[];
 for(let i=1;i<pos.count;i+=2)if(pos.getX(i)===drum.position.x&&pos.getZ(i)===drum.position.z&&pos.getY(i)===7)ends.push(i);
 assert.equal(ends.length,1);
 assert.ok(pos.getZ(ends[0]-1)<-10);
 assert.ok(drum.position.z+5<-17&&drum.position.x-5>157);
 const crew=people.map(()=>({x,z,moving:false})),tasks=people.map(()=>({}));
 for(const [id,m] of people.entries()){
  if(id===6||id===7)continue;
  for(let n=0;n<=22;n++){
   const t=n/22;
   m.root.position.set(x,0,z);ctx.DeckPoses.reset(m);m.officer.display(t,false);
   tasks[id]={kind:'sail',working:true,yardId:'aft',progress:t};
   tools.draw(t,crew,tasks,[],wind,'ship');m.officer.finish();
   const grip=m.root.children.find(c=>c.isInstancedMesh&&c.count===5&&c.visible);
   assert.ok(grip);
   m.root.updateMatrixWorld(true);
   const bar=new THREE.Box3().setFromObject(grip);
   assert.ok(bar.min.x>drum.position.x+4.5,JSON.stringify([id,n,bar.min.x]));
   for(const side of [-1,1]){
    const palm=m.root.localToWorld(m.officer.hand(side).clone());
    assert.ok(palm.x>drum.position.x+6&&bar.distanceToPoint(palm)<.02,JSON.stringify([id,n,palm,bar]));
   }
  }
  tasks[id]={};
 }
});
