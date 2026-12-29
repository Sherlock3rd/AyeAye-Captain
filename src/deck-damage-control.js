/* One damage-control plan per hull. The two deck layouts supply reachable
   work stations, available hands and an inventory, not different rates. */
(function(root){
'use strict';
const open=m=>m.grade===2&&!m.patched;
const wettest=f=>f.water.indexOf(Math.max(...f.water));
const pumpRates=[.04,.026];
function effort(c,axis,dt){
  const roster=root.DeckRoster||(typeof require==='function'&&require('./deck-roster.js'));
  return dt*(roster?.factor(c,axis)||1);
}
function create(){
  const repairs=new Map();
  let assisting=false;
  function plan(modules,flood,timber,retained,blocked=()=>false){
    const actions=[],holes=modules.filter(open);
    for(const m of repairs.keys())if(!holes.includes(m))repairs.delete(m);
    if(flood.sinking||flood.sunk){assisting=false;return actions;}
    const jobs=[];
    for(const m of holes){
      if(!repairs.has(m))repairs.set(m,{progress:0,wet:false});
      const r=repairs.get(m);
      if(m.flow>0)r.wet=true;
      if(blocked(m))continue;
      const urgent=r.wet||m.band===2;
      const priority=(urgent?100:0)+(retained(m)?20:0)+r.progress*5+
        flood.water[m.section]+m.flow;
      jobs.push({kind:'patch',module:m,priority,urgent});
    }
    const selection=jobs.sort((a,b)=>b.priority-a.priority).slice(0,Math.min(2,Math.max(0,timber)));
    const urgent=selection.filter(j=>j.urgent);
    const total=flood.water.reduce((sum,n)=>sum+n,0)/flood.water.length;
    // Prioritise one active leak. With a second hand, start pumping while
    // the carpenter works. Firefighting outranks dry planks and pump two.
    if(urgent.length)actions.push(urgent.shift());
    if(Math.max(...flood.water)>.0005||jobs.some(j=>j.urgent))actions.push({kind:'pump',slot:0});
    actions.push(...urgent,{kind:'fires'},...selection.filter(j=>!j.urgent));
    // A second hand stays until the bilge is nearly clear. Waves crossing
    // the 8% mark should not make a worker turn back on the stairs.
    assisting=total>(assisting ? .02 : .08);
    if(assisting)actions.push({kind:'pump',slot:1});
    return actions;
  }
  function patch(m,c,dt,pay,seal){
    const r=repairs.get(m);
    if(!r||!open(m))return 0;
    // Progress belongs to the opening. A relief hand continues the wedge.
    r.progress=Math.min(1,r.progress+effort(c,0,dt)/5);
    if(r.progress<1)return r.progress;
    if(!pay('timber',-1,'船板封堵'))return null;
    seal(m);
    repairs.delete(m);
    return 1;
  }
  return {plan,patch,progress:m=>repairs.get(m)?.progress||0,reset(){repairs.clear();assisting=false;}};
}
function pump(flood,slot,c,dt){
  if(flood.sinking||flood.sunk)return 0;
  return flood.drain(wettest(flood),pumpRates[slot]*effort(c,5,dt));
}
function refits(jobs,timber){
  // The crew walk is the approach time. Already paid work can resume
  // without reserving two more pieces when a carpenter is interrupted.
  return jobs.filter(j=>j.part.paid||timber>=2).slice(0,2);
}
const api={create,open,pump,wettest,effort,refits,fireSeconds:4};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.DeckDamageControl=api;
})(typeof window==='undefined'?globalThis:window);
