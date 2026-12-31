const {test}=require('node:test'),assert=require('node:assert/strict');
const G=require('../src/deck-harbor-geometry.js'),W=require('../src/deck-world.js'),P=require('../src/deck-berthing.js'),S=require('../src/deck-shore.js');
test('all harbor buildings have grounded, non-overlapping solid footprints',()=>{
 for(const port of W.ports){const l=G.layout(port.id),island=W.islands.find(i=>i.port===port.id),houses=l.solids.filter(s=>['house','tower'].includes(s.kind));assert.equal(houses.length,4);
  assert.equal(l.locations.yard,undefined);assert.equal(l.nodes.yardInside,undefined);
  assert.ok(!l.solids.some(b=>b.id.startsWith('yard')));
  for(const b of houses){for(const wall of b.colliders.slice(0,5))assert.equal(G.walkable(port.id,wall),false);for(const x of [-1,1])for(const z of [-1,1])assert.ok(W.ground(island,b.x+x*b.w/2,b.z+z*b.d/2)>1.4,b.id+' foundation');for(const q of houses)if(q!==b)assert.ok(Math.abs(q.x-b.x)>=(q.w+b.w)/2+10||Math.abs(q.z-b.z)>=(q.d+b.d)/2+10,b.id+' overlaps '+q.id);}
 }
});
test('all routes retain character clearance on both sides and stay on ground or decks',()=>{
 for(const id of ['a','b']){const l=G.layout(id);for(const [a,b]of l.edges)for(const lane of (a.endsWith('Inside')||b.endsWith('Inside')?[0]:[-6,0,6]))for(let k=0;k<=100;k++){const A=l.nodes[a],B=l.nodes[b],p={x:A.x+(B.x-A.x)*k/100+lane,z:A.z+(B.z-A.z)*k/100};assert.ok(G.walkable(id,p),id+' '+a+' > '+b+' lane '+lane+' '+JSON.stringify(p));}}
});
test('swept character movement cannot tunnel through walls, props or off the shore',()=>{
 for(const id of ['a','b']){const b=G.layout(id).solids.find(s=>s.id==='board'),from={x:b.x+b.w/3,z:b.z+80},to={x:b.x+b.w/3,z:b.z-80},p=G.move(id,from,to);assert.ok(G.walkable(id,p));assert.ok(p.z>=b.z+b.d/2+7);assert.notDeepEqual(p,to);const edge=G.move(id,{x:0,z:100},{x:800,z:100});assert.ok(G.walkable(id,edge));assert.ok(edge.x<330);}
});
test('ten minutes of shore activity and all services remain reachable with solid collisions',()=>{
 for(const id of ['a','b']){const sim={crew:Array.from({length:16},(_,id)=>({id})),order(){}},rescue={state:{tasks:sim.crew.map(()=>({}))}},ports={state:{docked:id},safe:()=>true,leave(){this.state.docked=null}},arrived=[],shore=S.create({sim,rescue,ports,onArrive:id=>arrived.push(id)});
  for(let i=0;i<12000;i++){shore.update(.05);for(const a of [...shore.state.actors,...shore.state.residents])assert.ok(G.walkable(id,a),id+' actor '+a.id+' '+a.node);}
  assert.equal(shore.go('yard'),false);for(const key of ['board','market','crew','story']){shore.go(key);for(let i=0;i<700;i++)shore.update(.05);assert.ok(shore.canUse(key),key);}
  shore.recall();for(let i=0;i<2000&&ports.state.docked;i++)shore.update(.05);assert.equal(ports.state.docked,null);assert.ok(sim.crew.every(c=>!c.portAway));
 }
});
test('the pilot aligns in place, then translates parallel to either quay without a forward loop',()=>{
 for(const port of W.ports)for(const heading of [0,45,90,140,180,230,270,346]){
  const start={north:port.north+300,east:port.east+(port.id==='a'?400:-400),heading};
  const path=P.plan(start,{...port,heading:0});assert.ok(path);
  assert.equal(path.total,500);assert.ok(path.duration<7);
  let previous=start,slides=0;
  for(let t=.01;t<path.duration+.01;t+=.01){
   const next=P.arrival(path,t),step=W.dist(next,previous);
   if(step>0){
    slides++;assert.equal(next.heading,0);assert.ok(step<1.4);
    assert.ok(W.dist(next,port)<W.dist(previous,port));
   }
   assert.deepEqual(G.shipHits(next),[]);previous=next;
  }
  assert.ok(slides>500);assert.equal(W.dist(previous,port),0);assert.equal(previous.heading,0);
 }
});
test('tight turns first move the hull offshore to keep the bow and stern clear of the pier',()=>{
 for(const port of W.ports){
  const start={north:port.north+300,east:port.east,heading:port.id==='a'?90:270};
  const path=P.plan(start,{...port,heading:0});assert.ok(path);assert.ok(path.duration<7);
  const first=P.arrival(path,.5);assert.equal(first.heading,start.heading);
  assert.ok((first.east-start.east)*(port.id==='a'?1:-1)>0);
  for(let t=0;t<path.duration;t+=.01)assert.deepEqual(G.shipHits(P.arrival(path,t)),[]);
  assert.deepEqual(P.arrival(path,path.duration),{north:port.north,east:port.east,heading:0});
 }
});
test('a hull inside the end of the pier can clear its corner before the shift',()=>{
 const start={north:400,east:-300,heading:0},path=P.plan(start,{...W.ports[0],heading:0});
 assert.ok(path);for(let t=0;t<path.duration;t+=.01)assert.deepEqual(G.shipHits(P.arrival(path,t)),[]);
});
test('embedded starts are rejected; quay and land are solid but aligned berth is clear',()=>{
 for(const port of W.ports){assert.deepEqual(G.shipHits({...port,heading:0}),[]);const quay=G.world(port,G.layout(port.id).surfaces.find(s=>s.id==='quay'));assert.ok(G.shipHits({...quay,heading:0}).length);assert.equal(P.plan({...quay,heading:0},{...port,heading:0}),null);assert.ok(G.shipHits({north:port.islandNorth,east:port.islandEast,heading:0}).length);}
});
