/* A single, auditable fire-control calculation for both vessels.
   The roll and chosen aim point are immutable once the powder ignites. */
(function(root){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const enemy=[{id:0,name:'柯尔',aim:68},{id:1,name:'塔恩',aim:64},
  {id:2,name:'弯刀',aim:71},{id:3,name:'岩盐',aim:58},
  {id:4,name:'卡罗',aim:63},{id:5,name:'小鸦',aim:67},
  {id:6,name:'长钉',aim:72},{id:7,name:'勒克',aim:55}];
const masts=[{aft:-147,main:-24,fore:119},{main:-41,fore:72}];
const stern=[-219,-159],beam=[53,37],half=[217,159];
const label={aft:'后桅',main:'主桅',fore:'前桅',rudder:'船舵',hull:'船身',miss:'落海'};
const positions=['艉部','艉中','船中','艏中','艏部'];
function source(seed){
  let n=seed>>>0;
  return ()=>{
    n=(n+0x6D2B79F5)>>>0;
    let t=Math.imul(n^n>>>15,n|1);
    t^=t+Math.imul(t^t>>>7,t|61);
    return ((t^t>>>14)>>>0)/4294967296;
  };
}
function chance(skill,distance,limit,roughness=0,rate=0,off=0,ammo,rigging){
  const range=clamp(distance/limit,0,1),swing=clamp(Math.abs(rate)/19,0,1);
  // Read only the target's broken masts. Repair changes the next shot.
  const broken=rigging?Object.keys(masts[0]).filter(id=>rigging[id]?.hp===0).length:0;
  const bonus=(ammo==='fireball' ? .10 : 0)+.08*Math.min(2,broken);
  return clamp(.48+bonus+.0053*clamp(skill,0,100)-.26*range**1.45-.13*roughness-.08*swing-.04*off/42,.18,.97);
}
function aim({ours,ammo,side,crew,distance,limit,roughness,rate,off,random,modules,rigging,playerTarget=!ours}){
  const skill=ours&&root.DeckRoster?root.DeckRoster.stats(crew)[1]:crew.aim;
  const chanceOfHit=chance(skill,distance,limit,roughness,rate,off,ammo,rigging);
  // The gunner and the target may both belong to player-class ships.
  const roll=random(),ship=playerTarget?0:1,b=beam[ship],length=half[ship];
  const pick=n=>Math.floor(random()*n);
  const base={shooter:crew.id,name:crew.name,skill,chance:chanceOfHit,roll};
  if(roll>=chanceOfHit){
    // Short rounds splash on the inward side. A shot which runs long
    // crosses the deck or passes the bow/stern before hitting water.
    const edge=random(),gap=29+random()*50;
    const column=edge<.45?(random()<.5?1:-1)*(length+gap):(random()-.5)*length*1.5;
    const lateral=edge<.45?side*b*.55:(edge<.75?1:-1)*side*(b+gap);
    return {...base,column,lateral,y:-72,band:0,part:'miss',section:null};
  }
  const where=random(),mast=ammo==='chain'?.86:ammo==='fireball'?.24:.14;
  const wheel=ammo==='chain'?.06:ammo==='fireball'?.05:.10;
  if(where<mast){
    const keys=Object.keys(masts[ship]);
    const standing=ammo==='chain'?keys.filter(k=>rigging?.[k]?.hp!==0):keys;
    const choice=standing.length?standing:keys,part=choice[pick(choice.length)];
    const column=masts[ship][part],lateral=playerTarget?-10:0;
    const height=(playerTarget?{aft:166,main:241,fore:195}:{main:160,fore:129})[part];
    return {...base,part,column,lateral,y:33+random()*(height-53),band:0,section:null};
  }
  if(where<mast+wheel){
    return {...base,part:'rudder',column:stern[ship],lateral:side*3,y:-50,band:1,section:0};
  }
  const section=pick(5);
  // Two deck, two middle and one lower aim point per five hull hits.
  const fire=ammo==='fireball';
  // Solid shot on either hull aims high / middle / low in a 1:1:3
  // ratio. Preserve the hit roll, rigging odds and one draw for elevation.
  const band=fire?Math.floor(pick(5)/2):ammo==='solid'?Math.min(2,pick(5)):pick(3);
  const high=fire&&band===0;
  // Roll penetration at launch, independent of the order shots arrive.
  const penetrates=ammo==='solid'||(fire&&!high&&random()<.75);
  const grade=penetrates?2:1;
  const plate=playerTarget?modules.find(m=>m.side===side&&m.band===band&&m.section===section):null;
  const column=(playerTarget?plate.x-310:[-126,-65,0,65,126][section])+(random()-.5)*(playerTarget?40:35);
  const lateral=high?side*b*.55:playerTarget?plate.z:side*35;
  const y=high?(playerTarget?3:-17):(playerTarget?plate.y:[-32,-46,-73][band]);
  return {...base,part:'hull',column,lateral,y,band,section,grade};
}
function lands(q,p){
  const i=q.ours&&!q.playerTarget?1:0;
  if(q.part==='miss')return false;
  if(q.part==='rudder')return Math.abs(p.x-stern[i])<=28&&Math.abs(p.z)<34;
  if(q.part!=='hull'){
    const sweep=q.ammo==='chain'?14:0;
    return Math.abs(p.x-masts[i][q.part])<32+sweep&&Math.abs(p.z-q.aim.lateral)<50+sweep;
  }
  return Math.abs(p.x)<half[i]&&Math.abs(p.z)<beam[i]+15;
}
const api={source,chance,aim,lands,label,positions,enemy};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckGunnery=api;
})(typeof window==='undefined'?globalThis:window);
