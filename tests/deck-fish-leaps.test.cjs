const test=require('node:test'),assert=require('node:assert/strict');
const F=require('../src/deck-fish-leaps.js');

test('only a few silver fish surface and there are quiet stretches between leaps',()=>{
 assert.equal(F.count,4);
 for(const cycle of [0,1,4,81,353]){
  let quiet=0,pairs=0,most=0;
  const seen=new Set();
  for(let frame=0;frame<480;frame++){
   const now=(cycle+frame/480)*F.period;
   let n=0;
   for(let i=0;i<F.count;i++){
    const q=F.sample(i,now);
    if(q.jump){n++;seen.add(i);}
    assert.ok(q.h>=0&&q.h<46);
    assert.ok(Math.abs(q.x)<198&&Math.abs(q.z)<161);
   }
   most=Math.max(most,n);
   if(!n)quiet++;
   if(n===2)pairs++;
  }
  assert.equal(most,2);assert.equal(seen.size,4);
  assert.ok(quiet>120&&quiet<230);
  assert.ok(pairs>0&&pairs<70);
 }
});

test('leaps follow a single arc with forward motion, a tail beat and a splash on landing',()=>{
 for(let id=0;id<F.count;id++){
  const frames=Array.from({length:Math.floor(F.period*200)},(_,n)=>F.sample(id,n/200));
  const first=frames.findIndex(q=>q.jump),last=frames.findLastIndex(q=>q.jump);
  const start=frames[first],peak=frames[Math.round((first+last)/2)],end=frames[last];
  assert.equal(start.jump,true);
  assert.ok(start.angle>.65&&end.angle<-.65);
  assert.ok(Math.abs(peak.angle)<.04&&peak.h>25);
  assert.ok(Math.hypot(start.x-start.startX,start.z-start.startZ)<1);
  assert.ok(Math.hypot(end.x-end.endX,end.z-end.endZ)<1);
  assert.ok(frames[last+1].dunk<.006&&!frames[last+1].jump);
  assert.ok(frames.slice(first,last).some(q=>q.beat>.5));
  assert.ok(frames.slice(first,last).some(q=>q.beat<-.5));
  for(let n=first;n<last;n++){
   const a=frames[n],b=frames[n+1];
   assert.ok((b.x-a.x)*Math.cos(a.yaw)-(b.z-a.z)*Math.sin(a.yaw)>0);
   assert.ok(a.jump);
  }
  // A paused sea clock must also freeze fish, foam and orientation.
  assert.deepEqual(F.sample(id,first/200),start);
  assert.ok(Math.cos(F.sample(id,first/200+F.period).yaw-start.yaw)<-.95);
 }
});
