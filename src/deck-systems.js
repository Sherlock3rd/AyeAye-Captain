/* Timber and steering damage, shared by the player and the brig.
   Work is stored on the broken part, so a relief carpenter can finish it. */
(function(root){
'use strict';
const info={
  aft:{name:'后桅',deck:0,x:163,z:4,weight:.21},
  main:{name:'主桅',deck:0,x:286,z:5,weight:.46},
  fore:{name:'前桅',deck:0,x:429,z:5,weight:.33},
  rudder:{name:'船舵',deck:1,x:123,z:5,weight:0}
};
function create(brig=false,speak=()=>{},pay=()=>true){
  const parts={};
  const names=brig?['main','fore','rudder']:Object.keys(info);
  for(const id of names){
    const meta=info[id];
    parts[id]={id,...meta,weight:brig?({main:.58,fore:.42,rudder:0})[id]:meta.weight};
  }
  const list=Object.values(parts);
  let repaired=0;
  function reset(){
    repaired=0;
    for(const p of list)Object.assign(p,{hp:100,work:0,progress:0,delay:0,paid:false});
  }
  reset();
  function damage(id,amount,forced=false){
    const p=parts[id];
    if(!p||!(amount>0&&Number.isFinite(amount)))return false;
    if(!forced&&id!=='rudder'&&ship.mastGuard>0)amount*=1-ship.mastGuard;
    p.hp=Math.max(0,p.hp-amount);
    p.delay=8;p.work=p.progress=0;p.paid=false;
    speak(7,id==='rudder'?'helmHit':'mastHit');
    return true;
  }
  function work(id,dt,skilled=false){
    const p=parts[id];
    if(!p||p.hp>=100)return 1;
    if(!(dt>0&&Number.isFinite(dt)))return p.progress;
    if(!p.paid){if(!pay('timber',-2,p.name+'维修'))return p.progress;p.paid=true}
    p.work+=dt*(skilled?1.38:1);
    const total=(id==='rudder'?7.5:10.5)*(.45+.55*(1-p.hp/100));
    p.progress=Math.min(1,p.work/total);
    if(p.progress===1){
      p.hp=100;repaired++;
      speak(7,id==='rudder'?'helmUp':'mastUp');
    }
    return p.progress;
  }
  function jobs(){
    return list.filter(p=>p.hp<100).sort((a,b)=>
      (b.id==='rudder')-(a.id==='rudder')||a.hp-b.hp||b.weight-a.weight)
      .map(p=>({deck:p.deck,x:p.x,z:p.z,id:p.id,part:p,kind:'refit',
        reason:p.name+(p.hp?'受损':'损毁')+' · '+(p.id==='rudder'?'接回舵链':'更换桅材')}));
  }
  function repairBrig(dt){
    // One repair team aboard the opponent. Fire and grappling interrupt it.
    for(const p of list)p.delay=Math.max(0,p.delay-dt);
    const job=jobs().find(j=>!j.part.delay);
    if(job)work(job.id,dt*.65);
  }
  const ship={parts,damage,work,reset,jobs,repairBrig,get repaired(){return repaired},
    get drive(){return list.reduce((v,p)=>v+p.weight*p.hp,0)/100},
    get steer(){return parts.rudder.hp/100}};
  return ship;
}
const api={create,info};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckSystems=api;
})(typeof window==='undefined'?globalThis:window);
