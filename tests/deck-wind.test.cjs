const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const THREE=require('../vendor/three.min.js');
const Wind=require('../src/deck-wind.js');
const Motion=require('../src/deck-motion.js');
const Waves=require('../src/deck-waves.js');

const dt=1/30;
const span=values=>Math.max(...values)-Math.min(...values);
const bearingIs=(actual,target)=>assert.ok(Math.abs(Wind.delta(actual,target))<1e-8);
function voyage(sea=0){
  const wind=Wind.create(),motion=Motion.create();
  motion.setSea(sea);
  function tick(crew=true){
    wind.update(dt,motion.state);
    motion.update(dt,1,wind.state);
    if(crew)for(const job of wind.jobs){
      const progress=wind.pull(job.id,dt);
      assert.ok(progress>=0&&progress<=1);
    }
  }
  function run(seconds,crew=true){
    for(let i=0;i<Math.round(seconds/dt);i++)tick(crew);
  }
  return {wind,motion,s:motion.state,w:wind.state,tick,run};
}

test('Headwind stops the hull after coasting; following wind restores speed and distance',()=>{
  const {wind,w,s,run}=voyage();
  const initial=s.speed;
  assert.equal(Wind.bearingName(360),'顶风');
  assert.equal(Wind.bearingName(-180),'顺风');
  wind.setDirection(360);
  run(3);
  bearingIs(w.bearing,0);
  assert.equal(w.drive,0);
  assert.ok(s.speed>0&&s.speed<initial);
  run(12);
  const stopped=s.distance;
  run(1);
  assert.equal(s.speed,0);
  assert.equal(s.distance,stopped);
  wind.setDirection(-180);
  run(18);
  bearingIs(w.bearing,180);
  assert.ok(s.speed>initial*.9&&s.speed<initial);
  assert.ok(s.distance>stopped);
  assert.ok(w.trim>.99);
});

test('Unattended yards stay fixed; pulling slowly braces each yard and restores drive',()=>{
  const {wind,w,s,tick,run}=voyage();
  const start=w.yards.map(y=>y.angle);
  wind.setDirection(90);
  run(8,false);
  bearingIs(w.bearing,90);
  assert.deepEqual(w.yards.map(y=>y.angle),start);
  assert.deepEqual(wind.jobs.map(j=>j.id).sort(),['aft','fore','main']);
  assert.ok(wind.jobs.every(j=>j.deck===0&&Number.isFinite(j.x)&&Number.isFinite(j.z)));
  const slow=s.speed;
  assert.ok(w.trim<.1&&slow<Motion.CRUISE*.174);
  tick();
  for(const [i,y] of w.yards.entries()){
    const step=y.angle-start[i];
    assert.ok(step>0&&step<=26*dt+1e-9);
    assert.ok(y.angle<y.target);
  }
  run(3.5);
  assert.deepEqual(wind.jobs.map(j=>j.id),['main']);
  assert.ok(w.trim>.85&&w.trim<1);
  run(9);
  assert.equal(wind.jobs.length,0);
  assert.ok(w.yards.every(y=>Math.abs(y.angle-y.target)<.1));
  assert.ok(w.trim>.99&&s.speed>slow*4);
});

test('Furled sails suspend work and the ship changes tack through the short arc across zero',()=>{
  const {wind,motion,w,s,run,tick}=voyage();
  motion.setSail(0);
  wind.setDirection(345);
  run(4);
  assert.equal(s.sail,0);
  assert.equal(wind.jobs.length,0);
  const angles=w.yards.map(y=>y.angle);
  for(const y of w.yards)wind.pull(y.id,dt);
  assert.deepEqual(w.yards.map(y=>y.angle),angles);
  motion.setSail(1);
  run(4);
  assert.ok(w.yards.every(y=>y.angle<0));
  assert.ok(w.leeway<0);
  wind.setDirection(15);
  for(let i=0;i<30;i++){
    const prev=w.bearing;
    tick();
    const arc=Wind.delta(w.bearing,prev);
    assert.ok(arc>=0&&arc<=54*dt+1e-9);
    assert.ok(Math.abs(Wind.delta(w.bearing,0))<=15);
  }
  bearingIs(w.bearing,15);
  assert.ok(w.leeway>0);
  assert.ok(w.yards.every(y=>y.target>0&&y.angle<0));
  run(8);
  assert.ok(w.yards.every(y=>y.angle>0));
  assert.equal(wind.jobs.length,0);
});

test('Cross seas add a second transverse wave field and produce alternating heel',()=>{
  const {motion,s,tick,run}=voyage(3);
  assert.equal(Motion.profiles[s.sea],'交叉浪');
  run(3);
  assert.equal(s.cross,1);
  const rolls=[],lateral=[];
  for(let i=0;i<600;i++){
    tick();
    // Subtract the same forward spectrum with only the transverse bands off.
    const plain={...s,cross:0};
    const side=z=>Waves.surface(s,310,z)-Waves.surface(plain,310,z);
    lateral.push(side(42)-side(-42));
    rolls.push(s.roll);
  }
  assert.ok(Math.min(...lateral)<-10&&Math.max(...lateral)>10);
  assert.ok(Math.min(...rolls)<-.08&&Math.max(...rolls)>.08);
  motion.setSea(0);run(4);
  assert.equal(s.cross,0);
  assert.equal(Waves.surface(s,310,42),Waves.surface({...s,cross:0},310,42));
});

test('A passing squall shifts wind in both directions, produces gusts and then clears',()=>{
  const {motion,s,w,tick,run}=voyage(4);
  assert.equal(Motion.profiles[s.sea],'阵飑');
  const angles=[],knots=[],rain=[];
  for(let i=0;i<900;i++){
    tick();
    angles.push(Wind.delta(w.bearing,w.order));
    knots.push(w.knots);rain.push(s.rain);
  }
  assert.ok(Math.min(...angles)<-50&&Math.max(...angles)>50);
  assert.ok(span(knots)>14&&span(rain)>.6);
  assert.ok(w.revision>=4);
  assert.equal(w.order,225);
  motion.setSea(0);run(8);
  assert.equal(s.rain,0);
  assert.equal(w.veer,0);
  bearingIs(w.bearing,w.order);
  assert.ok(Math.abs(w.knots-14)<.02);
});

test('Giant crests arrive in separate travelling packets with calm gaps',()=>{
  const {motion,s,tick,run}=voyage(5);
  assert.equal(Motion.profiles[s.sea],'巨浪');
  const passages=[[],[]],last=[0,0],peaks=[],pitch=[];
  for(let i=0;i<1080;i++){
    tick();
    // Compare against identical phase, roughness and vessel speed.
    const plain={...s,packet:0};
    for(const [station,x] of [390,310].entries()){
      const crest=Waves.surface(s,x,0)-Waves.surface(plain,x,0);
      if(crest>30&&last[station]<=30)passages[station].push(s.time);
      last[station]=crest;
      if(station===1)peaks.push(crest);
    }
    pitch.push(s.pitch);
  }
  assert.equal(passages[1].length,3);
  for(const [i,time] of passages[1].entries()){
    const lag=time-passages[0][i];
    assert.ok(lag>.5&&lag<1.2);
    if(i)assert.ok(time-passages[1][i-1]>10);
  }
  assert.ok(Math.max(...peaks)>38&&Math.min(...peaks)<-8);
  assert.ok(peaks.filter(h=>Math.abs(h)<1).length>peaks.length*.5);
  assert.ok(span(pitch)>.1);
  motion.setSea(0);run(3);
  assert.equal(s.packet,0);
});

function makeShip(){
  const env=vm.createContext({THREE});
  env.window=env;
  for(const file of ['deck-routes','deck-guns','deck-interior','deck-rig','deck-stairs','deck-ornament','deck-stack']){
    const name=path.join(__dirname,'..','src',file+'.js');
    vm.runInContext(fs.readFileSync(name,'utf8'),env,{filename:name});
  }
  return env.StackShip.create(new THREE.Scene());
}
function center(mesh,index){
  const matrix=new THREE.Matrix4();
  mesh.getMatrixAt(index,matrix);
  return new THREE.Vector3().setFromMatrixPosition(matrix).applyMatrix4(mesh.matrixWorld);
}

test('All three real THREE yard pivots carry their square sails, spars and moving brace ends together',()=>{
  const world=makeShip(),{wind,w,s,tick,run}=voyage();
  const update=()=>{world.trim(s);world.root.updateMatrixWorld(true)};
  const points=world.rig.children.find(m=>m.isLineSegments).geometry.getAttribute('position');
  const point=i=>new THREE.Vector3().fromBufferAttribute(points,i);
  const vertical=new THREE.Vector3(0,1,0);
  tick(false);update();
  const checks=[];
  const yards=[];world.rig.traverse(m=>{if(m.name.startsWith('Yards '))yards.push(m)});assert.equal(yards.length,3);
  for(const y of w.yards){
    const pivot=world.rig.getObjectByName('Yards '+y.x);
    assert.ok(pivot);
    const stock=pivot.children[0],origin=pivot.getWorldPosition(new THREE.Vector3());
    assert.ok(origin.distanceTo(new THREE.Vector3(y.x,0,-10))<1e-6);
    const cloths=stock.children.filter(m=>m.material.isShaderMaterial);
    const spars=stock.children.filter(m=>m.material.isMeshLambertMaterial);
    assert.equal(cloths.length,spars.length);
    assert.ok(cloths.length>=2);
    for(const [i,cloth] of cloths.entries()){
      const bar=spars[i],tip=()=>center(bar,bar.count-1),corner=()=>center(cloth,0);
      const a=tip(),b=corner(),angle=y.angle;
      const anchor=cloth.material.uniforms.anchor.value;
      assert.equal(anchor.x,y.x);
      // Locate the actual rope ending at this positive-Z yard tip. The
      // solid cap is centred slightly above its attachment point.
      let rope=-1;
      for(let n=0;n<points.count;n+=2){
        const v=point(n);
        if(Math.hypot(a.x-v.x,a.z-v.z)<.001&&Math.abs(v.y-a.y)<2){rope=n;break}
      }
      assert.ok(rope>=0,'missing brace on '+y.name+' at '+anchor.y);
      const moving=point(rope),fixed=point(rope+1);
      checks.push(()=>{
        const radians=(y.angle-angle)*Math.PI/180;
        const rotated=p=>p.clone().sub(origin).applyAxisAngle(vertical,radians).add(origin);
        assert.ok(Math.abs(pivot.rotation.y-radians)<1e-6);
        assert.ok(tip().distanceTo(rotated(a))<.001);
        assert.ok(corner().distanceTo(rotated(b))<.001);
        assert.ok(point(rope).distanceTo(rotated(moving))<.001);
        assert.ok(point(rope+1).distanceTo(fixed)<.001);
        assert.equal(cloth.material.uniforms.load.value,w.load);
      });
    }
  }
  assert.equal(checks.length,7);
  wind.setDirection(90);
  run(5,false);update();checks.forEach(check=>check());
  assert.ok(w.yards.every(y=>y.angle===Wind.base));
  run(1);update();checks.forEach(check=>check());
  assert.ok(w.yards.every(y=>y.angle>Wind.base&&y.angle<y.target));
  run(5);update();checks.forEach(check=>check());
  assert.ok(w.yards.every(y=>y.angle>0&&Math.abs(y.angle-y.target)<.1));
});
