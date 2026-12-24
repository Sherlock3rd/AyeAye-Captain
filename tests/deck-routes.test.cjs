const test = require('node:test');
const assert = require('node:assert/strict');
const Captain = require('../src/deck-roster.js');
const {create,DECKS,STAIRS} = require('../src/deck-routes.js');
const start = () => create(Captain.fresh().crew);
const xy = p => [p.x,p.y];
const xyz = p => [p.x,p.y,p.z];

test('the optional captain is independent, stationary, and never starts a watch', () => {
  const sim = start();
  assert.equal(sim.steer(1,0,.1),'absent');
  assert.equal(sim.takeStair(1),null);
  const c = sim.addCaptain();
  assert.equal(sim.addCaptain(),c);
  assert.equal(sim.crew.length,7);
  assert.equal(sim.crew[6],c);
  assert.deepEqual([c.id,c.name,c.role,c.color],[6,'船长','captain','#ffd46a']);
  sim.update(60);
  assert.deepEqual(xyz(c),[244,198,8]);
  assert.equal(c.moving,false);
  const target = sim.order(6,0,340,12);
  assert.equal(sim.steer(0,0,0),'idle');
  sim.update(30);
  assert.deepEqual(xyz(c),xyz(target));
  assert.equal(c.moving,false);
  sim.release(6);
  sim.update(10);
  assert.deepEqual(xyz(c),xyz(target));
});

test('steering takes over a click immediately, normalizes diagonals and stops without drift', () => {
  const sim = start(), c = sim.addCaptain();
  sim.order(6,2,322);
  assert.equal(sim.steer(1,-1,.25),'moving');
  assert.ok(Math.abs(Math.hypot(c.x-244,c.z-8)-11)<1e-6);
  assert.ok(c.dx>0 && c.dz<0);
  assert.equal(c.path.length,0);
  const stopped = xyz(c);
  sim.update(.25);
  assert.deepEqual(xyz(c),stopped);
  assert.equal(c.moving,true);
  assert.equal(sim.steer(0,0,0),'idle');
  assert.equal(c.moving,false);
  sim.update(15);
  assert.deepEqual(xyz(c),stopped);
});

test('steering collides with furniture, stair openings and the rail even on long frames', () => {
  const sim = create(Captain.fresh().crew,(_,x) => [x>=270 && x<=273 ? -4 : -20,23]);
  const c = sim.addCaptain();
  sim.steer(-1,0,2);
  assert.ok(c.x>215 && c.x<=216);
  assert.equal(c.z,8);
  assert.equal(sim.steer(-1,0,1),'blocked');
  sim.steer(0,-1,1);
  assert.equal(c.z,-20);
  sim.steer(1,0,3);
  assert.ok(c.x>=269 && c.x<270);
  assert.equal(c.z,-20);
  sim.steer(0,1,20/44);
  sim.steer(1,0,12);
  assert.equal(c.x,509);
  assert.equal(sim.steer(1,0,.1),'blocked');
  sim.steer(-1,0,12);
  assert.equal(c.x,110);
  assert.equal(sim.order(6,0,155,26).z,6);
});

test('one stair command takes the nearest flight and respects crew privileges', () => {
  const sim = start(), c = sim.addCaptain();
  assert.equal(sim.takeStair(-1,0),null);
  assert.equal(sim.takeStair(1,1),null);
  assert.equal(sim.order(0,-1,115),null);
  assert.equal(sim.takeStair(0),null);
  assert.equal(sim.takeStair(1,999),null);
  const right = sim.takeStair(1,5);
  assert.equal(right.deck,1);
  assert.ok(sim.crew[5].path.some(p => p.x===418 && p.z===16 && p.deck===1));
  const left = sim.takeStair(1);
  assert.deepEqual(xyz(left),[184,238,0]);
  assert.deepEqual(c.path.map(xyz),[
    [244,198,0],[210,198,0],[210,198,16],[184,238,16],[184,238,0]
  ]);
  sim.update(8);
  assert.deepEqual(xyz(c),xyz(left));
  assert.deepEqual(xyz(sim.crew[5]),xyz(right));
  assert.equal(sim.takeStair(1).deck,2);
  sim.update(8);
  assert.equal(c.deck,2);
  assert.equal(sim.takeStair(1),null);
  assert.equal(sim.takeStair(-1).deck,1);
  sim.update(8);
  assert.equal(c.deck,1);
});

test('a stair command can reverse the current flight on either side of its halfway point', () => {
  for (const fraction of [.25,.75]) {
    const sim = start(), c = sim.addCaptain();
    sim.takeStair(1);
    sim.update((8+34+16+Math.hypot(26,40)*fraction)/44);
    const before = xyz(c);
    assert.equal(c.climbing,true);
    assert.equal(sim.takeStair(-1).deck,0);
    assert.deepEqual(xyz(c),before);
    assert.deepEqual(xyz(c.path[0]),[210,198,16]);
    sim.update(4);
    assert.equal(c.deck,0);
    assert.equal(c.z,0);
  }
});

test('manual takeover completes just the current flight and walks out of the opening', () => {
  const sim = start(), c = sim.addCaptain();
  sim.order(6,2,163);
  sim.update(1.7);
  assert.equal(c.climbing,true);
  assert.ok(c.y>198 && c.y<238);
  const midway = xyz(c);
  assert.equal(sim.steer(1,0,.02),'stairs');
  assert.deepEqual(xyz(c),midway);
  assert.deepEqual(c.path.map(xyz),[[184,238,16],[184,238,0]]);
  let status = 'stairs';
  for (let i=0; i<100 && status==='stairs'; i++) {
    const [x,y,z] = xyz(c);
    status = sim.steer(1,0,.02);
    sim.update(.02);
    assert.ok(Math.hypot(c.x-x,c.y-y,c.z-z)<=.88+1e-6);
  }
  assert.equal(status,'moving');
  assert.equal(c.deck,1);
  assert.equal(c.y,238);
  assert.ok(c.x>184 && c.z<=3);
});

test('the helm is physically connected without adding an interior layer or public stair', () => {
  const sim = start(), c = sim.addCaptain();
  assert.equal(DECKS.length,3);
  assert.equal(STAIRS.length,4);
  assert.deepEqual(xyz(sim.takeStair(-1)),[116,159.25,0]);
  assert.deepEqual(c.path.map(xyz),[
    [244,198,0],[171,198,0],[171,198,16],[139,159.25,16],[139,159.25,0],[116,159.25,0]
  ]);
  sim.update(10);
  assert.equal(c.deck,-1);
  assert.equal(sim.takeStair(-1),null);
  sim.steer(-1,0,3);
  sim.steer(0,1,3);
  assert.deepEqual(xyz(c),[91,159.25,28]);
  const helm = sim.order(6,-1,160,-32);
  sim.update(10);
  assert.deepEqual(xyz(helm),[138,159.25,-28]);
  assert.deepEqual(xyz(c),xyz(helm));
  const back = sim.takeStair(1);
  assert.equal(back.deck,0);
  sim.update(10);
  assert.deepEqual(xyz(c),xyz(back));
  sim.order(6,-1,110,-14);
  sim.update(10);
  const hold = sim.order(6,2,152,-10);
  assert.deepEqual(c.path.filter(p=>p.z===16).map(xyz),[
    [139,159.25,16],[171,198,16],[210,198,16],[184,238,16],[210,278,16]
  ]);
  sim.update(20);
  assert.deepEqual(xyz(c),xyz(hold));
});

test('the cutaway copies the original six identities without moving the voyage crew', () => {
  const roster = Captain.fresh().crew;
  const saved = structuredClone(roster);
  const sim = create(roster);
  const identities = list => list.map(({id,name,role,color}) => [id,name,role,color]);
  assert.deepEqual(identities(sim.crew),identities(roster));
  assert.equal(sim.crew[0].deck,0);
  assert.equal(sim.crew.filter(c => c.deck === 0).length,2);
  const positions = sim.crew.map(xyz);
  sim.update(0);
  assert.deepEqual(sim.crew.map(xyz),positions);
  sim.update(0.5);
  assert.notEqual(sim.crew[2].z,positions[2][2]);
  assert.deepEqual(roster,saved);
});

test('routes use the closest connected stairs, including a shared landing', () => {
  const sim = start(), c = sim.crew[0];
  const dest = sim.order(0,2,158);
  assert.deepEqual(c.path.map(xyz),[
    [210,198,0],[210,198,16],[184,238,16],[210,278,16],[210,278,0],[158,278,0]
  ]);
  sim.order(5,2,449);
  assert.deepEqual(sim.crew[5].path.map(xyz),[
    [392,198,0],[392,198,16],[418,238,16],[392,278,16],[392,278,0],[449,278,0]
  ]);
  sim.update(20);
  assert.deepEqual(xy(c),xy(dest));
  assert.equal(c.deck,2);
  assert.equal(c.moving,false);
  assert.equal(c.ordered,true);
  sim.update(20);
  assert.deepEqual(xy(c),xy(dest));
});

test('reversing on a staircase keeps the feet on the same line at the same speed', () => {
  const sim = start(), c = sim.crew[0];
  sim.order(0,2,150);
  sim.update((210-c.x + 16 + Math.hypot(26,40)/2)/44);
  assert.equal(c.climbing,true);
  assert.ok(Math.abs(c.x-197)<1e-6 && Math.abs(c.y-218)<1e-6);
  const midway = xyz(c);
  sim.order(0,0,120,-12);
  assert.deepEqual(xyz(c),midway);
  assert.deepEqual(xyz(c.path[0]),[210,198,16]);
  assert.deepEqual(xyz(c.path[1]),[210,198,0]);
  assert.equal(c.dir,1);
  sim.update(.1);
  assert.ok(Math.abs(Math.hypot(c.x-midway[0],c.y-midway[1])-4.4)<1e-6);
  sim.update(10);
  assert.deepEqual(xyz(c),[120,198,-12]);
  assert.equal(c.climbing,false);
});

test('six simultaneous orders near the hull clamp to reachable, separate stops', () => {
  const sim = start();
  const dests = sim.crew.map(c => sim.order(c.id,2,9999));
  sim.update(20);
  for (const c of sim.crew) {
    assert.deepEqual(xy(c),xy(dests[c.id]));
    assert.ok(c.x>=DECKS[2].min && c.x<=DECKS[2].max);
    for (const other of sim.crew) if (c !== other) assert.ok(Math.abs(other.x-c.x)>=16);
  }
  assert.equal(sim.order(0,-1,199),null);
  assert.equal(sim.order(0,1,NaN),null);
  assert.equal(sim.order(0,1,155,Infinity),null);
  const c = sim.crew[0];
  sim.release(c.id);
  assert.equal(c.ordered,false);
  assert.equal(c.moving,true);
  sim.update(30);
  assert.equal(c.deck,0);
  assert.equal(c.y,DECKS[0].y);
});

test('working areas connect perpendicularly to the aisle across all decks', () => {
  const sim = start(), c = sim.crew[0];
  sim.order(0,0,148,999);
  assert.deepEqual(c.path.map(xyz),[[148,198,29]]);
  assert.deepEqual([c.dx,c.dz],[0,1]);
  sim.update(.5);
  assert.deepEqual(xyz(c),[148,198,22]);
  const dest = sim.order(0,2,162,-999);
  assert.deepEqual(c.path.map(xyz),[
    [148,198,0],[210,198,0],[210,198,16],[184,238,16],
    [210,278,16],[210,278,0],[162,278,0],[162,278,-22]
  ]);
  assert.deepEqual([c.dx,c.dz],[0,-1]);
  sim.update(15);
  assert.deepEqual(xyz(c),xyz(dest));
  assert.deepEqual(sim.order(0,1,150,100),{x:150,y:238,z:26,deck:1});
});

test('furniture clearance limits spawning, orders, adjacent stops and return to duty', () => {
  const bounds = (deck,x) => x < 260 ? [-3,6] : [-9,12];
  const sim = create(Captain.fresh().crew,bounds);
  assert.equal(sim.crew[1].z,-3);
  assert.equal(sim.crew[2].z,12);
  const dest = sim.order(0,0,259,23);
  assert.equal(dest.z,6);
  const next = sim.order(1,0,259,23);
  assert.ok(Math.hypot(dest.x-next.x,dest.z-next.z)>=16);
  assert.equal(next.z,bounds(0,next.x)[1]);
  sim.update(15);
  const home = sim.release(1);
  assert.deepEqual(xyz(home),[255,278,-3]);
  for (let i=0; i<400; i++) {
    sim.update(.1);
    for (const c of sim.crew) {
      const [lo,hi] = bounds(c.deck,c.x);
      if (c.climbing) assert.equal(c.z,16);
      else {
        const approach = STAIRS.flat().some(p => p.x===c.x && p.y===c.y) && c.moving && c.dz!==0;
        assert.ok(c.z>=lo && c.z<=(approach ? 16 : hi));
        if (c.z && c.moving) assert.equal(c.dx,0);
      }
    }
  }
});

test('the same x position can host two stations across the beam', () => {
  const sim = start();
  assert.deepEqual(xyz(sim.order(0,1,315,-20)),[315,238,-20]);
  assert.deepEqual(xyz(sim.order(1,1,315,20)),[315,238,20]);
  sim.update(20);
  assert.deepEqual(xyz(sim.crew[0]),[315,238,-20]);
  assert.deepEqual(xyz(sim.crew[1]),[315,238,20]);
});

test('stair openings leave the main aisle clear and only cap stops on the open side', () => {
  const sim = start(), c = sim.crew[0];
  for (const deck of [0,1]) {
    for (const x of [179,184,210,215,387,392,418,423]) {
      assert.equal(sim.order(0,deck,x,21).z,3);
      assert.equal(sim.order(0,deck,x,-21).z,-21);
    }
    for (const x of [178,216,386,424]) assert.equal(sim.order(0,deck,x,21).z,21);
  }
  assert.equal(sim.order(0,2,210,21).z,21);
  sim.order(0,0,432);
  assert.deepEqual(c.path.map(xyz),[[432,198,0]]);
  sim.release(0);
  sim.update(3);
  assert.deepEqual(xyz(c),[184,198,3]);
});

test('reissuing orders on stair approaches and shared landings does not double back', () => {
  const sim = start(), c = sim.crew[0];
  sim.order(0,2,155);
  sim.update((210-c.x + 8)/44);
  assert.deepEqual(xy(c),[210,198]);
  assert.ok(Math.abs(c.z-8)<1e-6);
  sim.order(0,2,160);
  assert.deepEqual(xyz(c.path[0]),[210,198,16]);
  sim.update((8 + Math.hypot(26,40))/44);
  assert.deepEqual(xyz(c),[184,238,16]);
  sim.order(0,2,168);
  assert.deepEqual(xyz(c.path[0]),[210,278,16]);
  sim.update((Math.hypot(26,40)+8)/44);
  assert.deepEqual(xy(c),[210,278]);
  assert.ok(Math.abs(c.z-8)<1e-6);
  sim.order(0,0,150);
  assert.deepEqual(c.path.map(xyz),[
    [210,278,16],[184,238,16],[210,198,16],[210,198,0],[150,198,0]
  ]);
});

test('repeated retargeting and release never leave the deck or stair geometry', () => {
  const sim = start();
  const onStairs = c => c.z===16 && STAIRS.some(([a,b]) => c.y>=a.y && c.y<=b.y &&
    Math.abs(c.x-a.x-(b.x-a.x)*(c.y-a.y)/(b.y-a.y))<1e-6);
  for (let i=0; i<600; i++) {
    if (i%7===0) sim.order(i%6,(i+Math.floor(i/42))%3,125+(17*i)%375,(29*i)%61-30);
    if (i%31===0) sim.release((i+2)%6);
    const prev = sim.crew.map(xyz);
    sim.update(.11);
    for (const c of sim.crew) {
      const d = DECKS[c.deck];
      if (c.moving && !c.climbing && c.dx) assert.equal(c.z,0);
      assert.ok((c.y===d.y && c.x>=d.min && c.x<=d.max && Math.abs(c.z)<=d.halfWidth) || onStairs(c));
      const [x,y,z] = prev[c.id];
      assert.ok(Math.hypot(c.x-x,c.y-y,c.z-z)<=44*.11+1e-6);
    }
  }
});
