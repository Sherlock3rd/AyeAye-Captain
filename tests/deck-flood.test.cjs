const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
const Flood=require('../src/deck-flood.js');
const Waves=require('../src/deck-waves.js');
const Motion=require('../src/deck-motion.js');

// Use the actual shell's cross-sections. The starboard/port distance from the
// centreline affects how much of the opening is submerged while rolling.
const context={window:{},THREE:require('../vendor/three.min.js')};
vm.runInNewContext(fs.readFileSync(require.resolve('../src/deck-stack.js'),'utf8'),context);
const {slice}=context.window.StackShip;
const hull=()=>Flood.create((x,y)=>slice(y).beam(x));
const still={pitch:0,roll:0,heave:0};
const meanWater=()=>Waves.mean;
const sum=values=>values.reduce((a,b)=>a+b,0);
const near=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<eps,a+' differs from '+b);
const opening=(h,band,section=2,side=1)=>h.modules.find(m=>
  m.band===band && m.section===section && m.side===side);

test('thirty unique opening positions match the hull on both sides at all three heights',()=>{
  const h=hull();
  assert.equal(h.modules.length,30);
  assert.equal(new Set(h.modules.map(m=>m.id)).size,30);
  for (const m of h.modules) {
    const opposite=opening(h,m.band,m.section,-m.side);
    assert.equal(m.x,[148,226,304,382,460][m.section]);
    assert.equal(m.y,[-16,Waves.waterline+14,Waves.waterline-1][m.band]);
    assert.equal(m.z,m.side*slice(m.y).beam(m.x));
    assert.equal(m.z,-opposite.z);
    assert.ok(m.radius>0 && m.z!==0);
  }
});

test('the flagship floats at the dark plank joint and dry gun ports stay separate from the wet belt',()=>{
 const h=hull(),p=h.pose(still);
 near(Waves.mean-p.heave,-52);
 for(let band=0;band<3;band++){
  const m=opening(h,band);m.grade=2;
  const flow=Flood.sampleOpening(m,still,p,meanWater);
  if(band===2){assert.ok(flow>0&&m.wet<1);continue;}
  const below=opening(h,band+1);
  assert.ok(m.y-m.radius>=below.y+below.radius);
  assert.equal(flow,0);
 }
 near(Waves.mean-h.pose({...still,shipId:'cutter2'}).heave,-64);
});

test('water at the lower lip produces no flow, deeper immersion increases pressure, patches seal it',()=>{
  const m=opening(hull(),2), lip=m.y-m.radius;
  const at=head=>Flood.sampleOpening(m,still,still,()=>lip+head);
  m.grade=2;
  assert.equal(at(-1),0);
  assert.equal(at(0),0);
  assert.equal(m.wet,0);
  assert.equal(m.depth,0);
  const shallow=at(1);
  assert.ok(shallow>0 && m.wet>0 && m.wet<.5);
  const centre=at(m.radius);
  near(m.wet,.5);
  const covered=at(2*m.radius);
  near(m.wet,1);
  const deeper=at(2*m.radius+3);
  assert.ok(shallow<centre && centre<covered && covered<deeper);
  assert.ok(at(1e4)<=.19);
  for(const grade of [0,1]){
    m.grade=grade;
    assert.equal(at(20),0);
    assert.equal(m.wet,1);
  }
  m.grade=2;
  assert.ok(at(20)>0);
  m.patched=true;
  assert.equal(at(20),0);
  assert.equal(m.flow,0);
  assert.equal(m.wet,1);
});

test('roll exposes the opposite side and pitch changes bow/stern immersion in opposite directions',()=>{
  const h=hull();
  const read=(m,roll,pitch)=>{
    m.grade=2;
    return Flood.sampleOpening(m,still,{roll,pitch,heave:0},()=>m.y-m.radius);
  };
  for(const side of [-1,1]){
    const m=opening(h,1,2,side);
    assert.ok(read(m,side*.12,0)>0);
    assert.equal(read(m,-side*.12,0),0);
  }
  assert.ok(read(opening(h,1,0),0,.03)>0);
  assert.equal(read(opening(h,1,4),0,.03),0);
});

test('rising bilge water reduces intake while the hull stays at the same immersion',()=>{
  const h=hull(),m=opening(h,2),p=h.pose(still);
  m.grade=2;
  const rate=fill=>Flood.sampleOpening(m,still,p,meanWater,fill);
  const empty=rate(0);
  assert.ok(empty>0);
  near(rate(.25),empty);
  assert.ok(rate(.5)<empty&&rate(.5)>rate(.9));
  assert.equal(rate(1),0);
  near(rate(0),empty);
});

test('two alternating Kraken strikes leave time to respond before the third wave',()=>{
  const h=hull();
  for(const [side,section] of [[1,1],[-1,3]]){
    opening(h,0,0,-side).grade=2;
    opening(h,2,section,side).grade=2;
    h.ingress(section,side,.52);
    h.update(5,still,meanWater);
  }
  assert.ok(h.state.total>.4);
  assert.equal(h.state.sinking,false);
  h.update(12,still,meanWater);
  assert.equal(h.state.sinking,true,'unattended breaches still sink the ship');
});

test('water transfers between adjacent bays without loss and the bilge pump removes only available water',()=>{
  const h=hull(), s=h.state;
  const m=opening(h,2,0);
  m.grade=2;
  h.update(1/30,still,meanWater);
  near(sum(s.water),m.flow/30);
  near(s.rate,m.flow/5);
  h.update(2,still,meanWater);
  assert.ok(s.list>0 && s.trim>0 && s.draft>0);
  const initial=sum(s.water), inBow=s.water[4], inNeighbour=s.water[1];
  m.patched=true;
  h.update(6,still,meanWater);
  assert.equal(s.rate,0);
  near(sum(s.water),initial);
  near(s.total,initial/5);
  assert.ok(s.water[1]>inNeighbour && s.water[4]>inBow);
  for(const bad of [-1,0,NaN,Infinity])assert.equal(s.drain(0,bad),0);
  assert.equal(s.drain(8,1),0);
  const removed=s.water[0];
  near(s.drain(0,1),removed);
  assert.equal(s.water[0],0);
  h.update(.5,still,meanWater);
  near(sum(s.water),initial-removed);
  assert.ok(s.water.every(n=>n>=0 && n<=1));
});

test('a brief critical load is recoverable, prolonged flooding capsizes, and reset preserves references',()=>{
  const h=hull(), s=h.state, storage=s.water;
  const m=opening(h,1);
  m.grade=2;m.patched=true;
  s.water.fill(.7);
  h.update(1,still,meanWater);
  assert.ok(s.critical>0 && !s.sinking);
  s.drain(0,.6);
  h.update(.1,still,meanWater);
  assert.equal(s.critical,0);
  s.water.fill(.7);
  h.update(1.4,still,meanWater);
  assert.ok(s.sinking && !s.sunk);
  assert.equal(s.drain(3,.15),0);
  h.update(4,still,meanWater);
  const pose=h.pose(still);
  assert.ok(s.sink>0 && s.sink<1 && Math.abs(pose.roll)>.5);
  h.update(7,still,meanWater);
  assert.ok(s.sunk && h.pose(still).heave<pose.heave);
  assert.equal(s.sink,1);
  h.reset();
  assert.equal(h.state,s);
  assert.equal(s.water,storage);
  assert.equal(opening(h,1),m);
  assert.deepEqual(storage,[0,0,0,0,0]);
  assert.deepEqual(h.pose(still),{...still,heave:Waves.hullLift});
  assert.ok(!s.sinking && !s.sunk && !s.critical && !s.sink);
  assert.ok(h.modules.every(m=>!m.patched && !m.grade && !m.flow && !m.wet && !m.depth));
});

test('surface readings match the actual crest mesh at vertices and on either side of its diagonal',()=>{
  const motion=Motion.create();
  motion.setSea(2);
  const sea=motion.update(7);
  const x=Waves.xs,z=Waves.zs,i=92,j=67;
  const height=(a,b)=>Waves.mean+Waves.sample(sea,x[a],z[b]);
  const value=(u,v)=>Waves.surface(sea,310+x[i]+u*(x[i+1]-x[i]),z[j]+v*(z[j+1]-z[j]));
  const a=height(i,j), b=height(i+1,j), c=height(i,j+1), d=height(i+1,j+1);
  near(value(0,0),a);
  near(value(1,1),d);
  near(value(.5,.5),(b+c)/2);
  near(value(.25,.25),.5*a+.25*(b+c));
  near(value(.75,.75),.5*d+.25*(b+c));
});

test('sea states amplify physical surface excursions and the wave front varies across both axes',()=>{
  function measure(level){
    const m=Motion.create();
    m.setSea(level);
    m.update(8);
    let low=Infinity, high=-Infinity, power=0, twist=0;
    for(let i=0;i<600;i++){
      const sea=m.update(.1);
      const h=(x,z)=>Waves.surface(sea,x,z)-Waves.mean;
      const heights=[h(148,-42),h(148,42),h(460,-42),h(460,42)];
      low=Math.min(low,...heights);high=Math.max(high,...heights);
      for(const y of heights)power+=y*y;
      // A rigid rocking plane or parallel, repeated strips have no twist.
      const [aftL,aftR,bowL,bowR]=heights;
      twist+=((bowL-bowR)-(aftL-aftR))**2;
    }
    const rms=Math.sqrt(power/2400);
    assert.ok(low<0 && high>0 && Math.sqrt(twist/600)>rms*.5);
    return {range:high-low,rms};
  }
  const [calm,swell,storm]=[0,1,2].map(measure);
  assert.ok(calm.range<6 && swell.range>12 && storm.range>32);
  for (const key of ['range','rms']) {
    assert.ok(swell[key]>calm[key]*3);
    assert.ok(storm[key]>swell[key]*1.5);
  }
});

test('a damaged wave-line opening admits water intermittently as crests pass its lower lip',()=>{
  const sample=level=>{
    const h=hull(),m=Motion.create(), p=opening(h,1);
    m.setSea(level);
    m.update(8);
    p.grade=2;
    let wet=0, transitions=0, partial=0, last=false;
    for(let i=0;i<600;i++){
      const sea=m.update(.1);
      const pouring=Flood.sampleOpening(p,sea,h.pose(sea))>0;
      assert.equal(pouring,p.waterY>p.y-p.radius);
      if(pouring)wet++;
      if(pouring && p.waterY<p.y)partial++;
      if(i && pouring!==last)transitions++;
      last=pouring;
    }
    return {wet,transitions,partial};
  };
  const [calm,swell,storm]=[0,1,2].map(sample);
  assert.equal(calm.wet,0);
  assert.ok(swell.wet>0 && swell.wet<storm.wet && storm.wet<600);
  assert.ok(swell.transitions>=4 && storm.transitions>=4);
  assert.ok(swell.partial>0 && storm.partial>0);
});

test('the far sea retains a long swell but filters fast waves and avoids jumps at the storm front wrap',()=>{
 const s={roughness:1,cross:.8,packet:1,heading:0,windTurn:0};
 const series=(x,z)=>Array.from({length:1200},(_,i)=>{
  s.time=s.packetTime=i/30;s.travel=s.time*40;return Waves.sample(s,x,z);
 });
 const rms=v=>Math.hypot(...v)/Math.sqrt(v.length);
 const acceleration=v=>rms(v.slice(2).map((n,i)=>n-2*v[i+1]+v[i]));
 const near=series(0,0),far=series(0,1600);
 assert.ok(rms(far)>1&&rms(far)<rms(near)*.36);
 assert.ok(acceleration(far)<acceleration(near)*.24);
 for(const side of [-1,1]){
  const h=[-.00001,.00001].map(dt=>{s.time=s.packetTime=1200/98+dt;return Waves.sample(s,600*side,0);});
  assert.ok(Math.abs(h[1]-h[0])<.01);
 }
});

test('a brig samples its scaled opening in sea coordinates and converts immersion back to its hull frame',()=>{
 const h=hull(),m=opening(h,2,1,1),sea={...still,shipId:'brig8',shipScale:[.76,.9,.85]},p=h.pose(sea);
 const water=(_,x,z)=>{near(x,310+(m.x-310)*.76);near(z,m.z*.85);return Waves.mean;};
 Flood.sampleOpening(m,sea,p,water);
 near(m.waterY,-50+(Waves.waterline+50)/.9);
 near(m.wet,(m.waterY-(m.y-m.radius))/(2*m.radius));
});
