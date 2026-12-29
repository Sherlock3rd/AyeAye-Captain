const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../src/deck-dive-combat.js');
function setup(id='ruin-0'){
 const diver=(id,x,y)=>({id,x,y,dir:1,pitch:0,dash:0,hurt:0,job:null});
 const captain=diver(6,452,245),crew=diver(5,360,200);
 const s={phase:'swim',area:'sea',site:{id},clock:0,sharks:[],captain,crew,effects:[],o2:55};
 const hits=[],events=[],event=k=>events.push(k),status=()=>{};
 C.init(s,()=>4300);
 const e=s.skeletons[0];
 function run(seconds){
  for(let i=0;i<Math.round(seconds*60);i++){
   s.clock+=1/60;
   C.tick(s,1/60,event,status,(p,n,vx,vy,source)=>{
    p.hurt=2;hits.push({id:p.id,n,vx,vy,source});
   });
  }
 }
 function face(distance=80){captain.x=e.x-distance;captain.y=e.y;}
 return {s,e,captain,crew,events,hits,face,run,attack:()=>C.attack(s,event,status)};
}
test('Guards cover shallow and deep water without camping the drop or puzzle marks',()=>{
 for(let i=0;i<29;i++){
  const {s,run,hits}=setup('ruin-'+i);
  assert.ok(s.skeletons.some(e=>e.y<800)&&s.skeletons.some(e=>e.y>3600));
  for(const e of s.skeletons){
   for(const [x,y] of [[452,245],[1000,940],[440,2080],[1570,3410]]){
    assert.ok(Math.hypot(e.x-x,e.y-y)>350,s.site.id+' '+x+','+y);
   }
  }
  run(6);assert.equal(hits.length,0);
 }
});
test('A close cut interrupts a wind-up, respects recovery and scatters the guard on the second hit',()=>{
 const {e,s,face,captain,events,hits,attack,run}=setup();
 face(66);run(.1);assert.equal(e.mode,'warn');
 assert.ok(attack());assert.equal(e.hp,1);assert.equal(e.mode,'stun');assert.equal(e.target,null);
 assert.equal(captain.attackCooldown,C.cooldown);assert.equal(captain.swing,C.swingTime);
 assert.equal(attack(),false);run(C.cooldown+.04);assert.ok(attack());run(3);
 assert.equal(e.hp,0);assert.equal(e.mode,'dead');assert.equal(hits.length,0);
 assert.equal(s.effects[1].kind,'strike');assert.equal(events.filter(k=>k==='clash').length,2);
});
test('Empty swings, frontal arcs, pause and ascent respect combat boundaries while a seal remains usable',()=>{
 const {s,e,face,captain,run,attack}=setup();
 face(C.reach+1);assert.ok(attack());assert.equal(e.hp,2);assert.equal(s.effects.length,0);
 s.paused=true;run(2);assert.equal(captain.attackCooldown,C.cooldown);s.paused=false;run(.7);
 face(40);const behind=s.skeletons[1];behind.x=captain.x-60;behind.y=captain.y;
 s.puzzle={step:1};s.phase='return';assert.equal(attack(),false);
 s.phase='swim';assert.ok(attack());assert.equal(behind.hp,2);assert.equal(e.hp,1);assert.equal(s.puzzle.step,1);
});
test('A parry can stop a lunging shark at the jaw but cannot affect a distant one',()=>{
 const {s,captain:c,attack}=setup();
 const shark=d=>({x:c.x+d,y:c.y,mode:'strike',dir:-1,size:1,angle:0,vx:-425,vy:0,target:{x:c.x,y:c.y}});
 s.sharks=[shark(C.reach+52),shark(C.reach+95)];
 assert.ok(attack());assert.equal(s.sharks[0].mode,'withdraw');assert.equal(s.sharks[0].target,null);
 assert.equal(s.sharks[1].mode,'strike');
});
test('A guard chases before warning and damages just one nearby diver through the session callback',()=>{
 const {s,e,crew,run,hits}=setup();
 crew.x=e.x-230;crew.y=e.y;run(.5);assert.equal(e.mode,'chase');assert.equal(hits.length,0);
 run(1);assert.equal(e.mode,'warn');assert.equal(hits.length,0);
 run(1);assert.equal(e.mode,'withdraw');assert.equal(hits.length,1);assert.equal(hits[0].source,'骷髅');
 assert.equal(hits[0].id,crew.id);assert.equal(hits[0].n,5);assert.ok(hits[0].vx<0);
 assert.equal(s.o2,55,'Damage is settled only by the caller');
});
test('A committed swing misses a sidestep, a dash or a retreat beyond the cutlass tip',()=>{
 for(const dodge of [p=>p.y+=110,p=>p.dash=.25,p=>p.x-=80]){
  const {e,face,captain,run,hits}=setup();
  face();run(.8);assert.equal(e.mode,'warn');
  const locked={...e.target};dodge(captain);run(.05);assert.deepEqual(e.target,locked);
  run(.3);assert.equal(hits.length,0);assert.equal(e.mode,'withdraw');
 }
});

test('a raised sword takes priority over a closer patrol behind the diver',()=>{
 const {e,s,captain,face,run,attack}=setup();
 face(84);run(.1);assert.equal(e.mode,'warn');
 const shark={x:captain.x-72,y:captain.y,dir:1,size:1,mode:'patrol',angle:0};
 s.sharks=[shark];assert.ok(attack());assert.equal(e.hp,1);assert.equal(shark.mode,'patrol');
});
