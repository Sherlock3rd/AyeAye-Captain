/* Rehearsal initial conditions only. A real encounter must go through its
   flood solver, group resolution and history before anything can be claimed. */
window.DeckSalvageDemo=function(d,voyage,fleet,leg,drill){
 'use strict';
 if(!DeckSceneLab.preview||DeckSceneLab.scenario!=='salvage')return;
 const s=d.sailing,tight=drill==='tight',bones=drill==='bones',sailing=drill==='sailing';
 const after=drill==='after'||drill==='treasure'||tight||bones||sailing;
 const cruise=()=>Object.assign(s,{sail:.5,targetSail:.5,speed:5,anchored:false});
 d.fte.state.encounterDone=true;
 leg.giantSeen=true;
 d.voyage.skeletonWait=10000;
 d.voyage.serial=tight?24:23;
 const anchor=after&&!bones;
 Object.assign(s,{speed:0,sail:0,targetSail:0,anchored:anchor});
 // These isolated links start in the last phase of a monster fight.
 // Only the regular final shot / ram and onEnd callbacks can create loot.
 if(drill==='kraken'||drill==='giant'){
  if(drill==='kraken'){
   leg.kraken=leg.krakenSeen=true;
   d.kraken.start({count:4});
   const k=d.kraken.state;
   for(let i=1;i<k.arms.length;i++)Object.assign(k.arms[i],{hp:0,sunkAt:0});
   k.alive=1;k.arms[0].hp=1;
   d.advance(DeckKraken.warning+DeckKraken.rising+.05);d.kraken.target(0);
   d.advance(DeckKraken.retreat+.79);
  }else{
   d.giant.start({side:-1});d.giant.state.wins=DeckGiant.required;
   d.advance(DeckGiant.timing.stalk+.1);d.advance(d.giant.left()+.15);
   if(!d.giant.ram())return;
   d.advance(DeckGiant.timing.charge+DeckGiant.timing.impact+DeckGiant.timing.sink+.1);
  }
  if(d.salvage.list().length)cruise();
  d.advance(.25);return;
 }
 if(tight){
  const bin=d.cargo.bin('main');
  for(let i=0;i<bin.length;i++){
   const hole=[10,12,14].includes(Math.floor(i/25))&&i%25%2||i>=398;
   if(!hole&&d.cargo.owner(i)<0)bin[i]={id:'seeds'};
  }
  d.cargo.restore();
 }
 if(bones){
  // Use the actual three-hull shoal, including their staggered breaches.
  const z=DeckPassage.zone;
  Object.assign(s,{north:z.north,east:z.east});
  voyage.reserve(leg,z);voyage.watch(.01,leg,z);
  d.advance(12);
 }else{
  const near=sailing?[365,-298]:[89,-213],far=sailing?[562,430]:[610,198];
  const spawns=tight?[['断刃号',near]]:drill==='duel'?[['赤隼号',[85,-507]]]:[['赤隼号',near],['断刃号',far]];
  for(const [name,[x,z]] of spawns){
   const ship=voyage.ambush(leg,DeckTactics.offset(s,x,z),s);
   if(!ship)continue;
   Object.assign(ship,{name,heading:s.heading,speed:0,warned:true,warnedAt:0});
   if(fleet.encounterAt(ship))ship.status='engaged';
  }
 }
 d.voyage.region=DeckWorld.environment(s.north,s.east,s.time).region;
 for(const q of d.fleet){
  if(!q.active)continue;
  const f=q.foe;
  f.planks=0;
  if(drill==='duel'){
   f.hull.hit(1,2,2,2);f.hull.hit(1,2,3,2);continue;
  }
  f.speed=0;
  for(let i=0;i<5;i++){
   f.hull.hit(1,2,i,2);
   f.hull.flooding.ingress(i,1,.54);
  }
  f.hull.hit(1,1,3,2);
 }
 d.advance(drill==='duel'?.12:after?19:9.6);
 if(sailing)cruise();
};
