const {test}=require('node:test'),assert=require('node:assert/strict');
const G=require('../src/deck-harbor-geometry.js'),P=require('../src/deck-berthing.js'),W=require('../src/deck-world.js'),Passage=require('../src/deck-passage.js');
test('all three initial berths and destination harbor depart bow-first through a clear turning basin',()=>{
 for(const port of W.ports)for(const offset of port.id==='a'?[0,-520,-1040]:[0])for(const heading of [0,180])for(const target of Passage.stages[1]){
  const start={north:port.north+offset,east:port.east,heading},path=P.depart(start,port,target);
  assert.ok(path,JSON.stringify(start));let previous=start;
  for(let d=1;d<path.total+1;d++){
   const next=P.pose(path,Math.min(d,path.total)),a=previous.heading*Math.PI/180;
   assert.ok((next.north-previous.north)*Math.cos(a)+(next.east-previous.east)*Math.sin(a)>=-1e-7);
   assert.deepEqual(G.shipHits(next,8),[]);previous=next;
  }
  assert.ok(Math.abs(previous.east-port.east)>=550-1e-6,'whole hull outside quay before releasing pilot');
  if(port.id==='a')assert.ok(W.project(previous).x>Passage.extent.left,'pilot must hand over inside chart boundary');
 }
});
test('blocked departure refuses to teleport a hull out of land',()=>{
 const p=W.ports[0];assert.equal(P.depart({north:p.islandNorth,east:p.islandEast,heading:0},p,Passage.stages[1][0]),null);
});
