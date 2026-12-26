const {test}=require('node:test'),assert=require('node:assert/strict');
const G=require('../src/deck-harbor-geometry.js'),W=require('../src/deck-world.js'),P=require('../src/deck-berthing.js'),S=require('../src/deck-shore.js');
test('all harbor buildings have grounded, non-overlapping solid footprints',()=>{
 for(const port of W.ports){const l=G.layout(port.id),island=W.islands.find(i=>i.port===port.id),houses=l.solids.filter(s=>['house','tower'].includes(s.kind));assert.equal(houses.length,5);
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
  for(const key of ['board','market','crew','yard','story']){shore.go(key);for(let i=0;i<700;i++)shore.update(.05);assert.ok(shore.canUse(key),key);}
  shore.recall();for(let i=0;i<2000&&ports.state.docked;i++)shore.update(.05);assert.equal(ports.state.docked,null);assert.ok(sim.crew.every(c=>!c.portAway));
 }
});
test('berthing from four headings in each port has positive forward motion and swept hull clearance',()=>{
 for(const port of W.ports)for(const heading of [0,90,180,270]){
  const path=P.plan({north:port.north+300,east:port.east,heading},{...port,heading:0});assert.ok(path,port.id+' '+heading);let previous=P.pose(path,0);
  for(let s=1;s<path.total+1;s++){const next=P.pose(path,Math.min(s,path.total)),angle=previous.heading*Math.PI/180;assert.ok((next.north-previous.north)*Math.cos(angle)+(next.east-previous.east)*Math.sin(angle)>=-1e-7);assert.deepEqual(G.shipHits(next),[]);previous=next;}
  assert.ok(Math.hypot(previous.north-port.north,previous.east-port.east)<1e-6);assert.ok(Math.min(previous.heading,360-previous.heading)<1e-6);
 }
});
test('embedded starts are rejected; quay and land are solid but aligned berth is clear',()=>{
 for(const port of W.ports){assert.deepEqual(G.shipHits({...port,heading:0}),[]);const quay=G.world(port,G.layout(port.id).surfaces.find(s=>s.id==='quay'));assert.ok(G.shipHits({...quay,heading:0}).length);assert.equal(P.plan({...quay,heading:0},{...port,heading:0}),null);assert.ok(G.shipHits({north:port.islandNorth,east:port.islandEast,heading:0}).length);}
});
