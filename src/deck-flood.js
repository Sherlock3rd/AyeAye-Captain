/* 5 longitudinal compartments. Module IDs stay constant through view changes.
   The water plane is sampled in unseparated ship space, never from screen Y. */
(function(root){
'use strict';
const waves=root.DeckWaves||(typeof require==='function'?require('./deck-waves.js'):null);
const {min,max,abs,sin,cos,sqrt,exp}=Math;
const clamp=n=>max(0,min(1,n));
const sections=[148,226,304,382,460], heights=[-27,-56,-73], radii=[14,9,6];
function modulesFor(beam){
  const result=[];
  for(const side of [-1,1])for(let band=0;band<3;band++){
    const y=heights[band];
    sections.forEach((x,section)=>result.push({
      id:[side,band,section].join('/'),side,band,section,x,y,z:side*beam(x,y),
      radius:radii[band],grade:0,patched:false,waterY:-72,flow:0,wet:0,depth:0
    }));
  }
  return result;
}
function pose(sea,f){
  const t=f.sink, ease=t*t*(3-2*t);
  return {roll:sea.roll+f.list+f.capsize*min(1,t*3)*.68,
    pitch:sea.pitch+f.trim-.31*sin(t*2.65),
    heave:sea.heave-f.draft-372*ease};
}
// Transform the opening about the same pivot and in the same Euler order as
// world.root. Signed immersion is measured at its actual lower lip, not pivot.
function sampleOpening(m,sea,p,waterAt=waves.surface){
  const cr=cos(p.roll),sr=sin(p.roll),cp=cos(p.pitch),sp=sin(p.pitch);
  const lip=m.y-m.radius, dx=m.x-310,dy=lip+50;
  const lift=sp*dx+cp*dy;
  const x=310+cp*dx-sp*dy,y=-50+p.heave+cr*lift-sr*m.z,z=sr*lift+cr*m.z;
  const head=waterAt(sea,x,z)-y;
  m.waterY=lip+head/max(.35,cp*cr);
  m.depth=max(0,head);
  m.wet=clamp((m.waterY-lip)/(2*m.radius));
  m.flow=0;
  if(m.grade!==2||m.patched||head<=0)return 0;
  // Approximate the wetted area and pressure over the submerged part.
  const area=m.wet*m.wet*(3-2*m.wet);
  m.flow=min(.19,.054*area*sqrt(max(0,head-m.radius*m.wet)));
  return m.flow;
}
function create(beam){
  const modules=modulesFor(beam);
  const water=[0,0,0,0,0], imbalance=[0,0,0,0,0];
  const state={water,imbalance,total:0,rate:0,draft:0,list:0,trim:0,sinking:false,sink:0,sunk:false,
    capsize:0,critical:0,drain};
  function drain(section,amount){
    if(state.sinking||!Number.isFinite(amount)||amount<=0||water[section]==null)return 0;
    const before=water[section],d=min(before,amount*(1+(state.pumpBonus||0)));
    water[section]-=d;
    state.total=water.reduce((v,n)=>v+n,0)/water.length;
    if(before>0)imbalance[section]*=water[section]/before;
    return d;
  }
  // Water already driven through an opening by an impact belongs to
  // that compartment even when the next wave exposes the hole.
  function ingress(section,side,amount){
    if(state.sinking||water[section]==null||!(amount>0)||!Number.isFinite(amount))return 0;
    const admitted=min(1-water[section],amount);
    water[section]+=admitted;imbalance[section]+=admitted*side;
    state.total=water.reduce((v,n)=>v+n,0)/water.length;
    return admitted;
  }
  function reset(){
    water.fill(0);imbalance.fill(0);
    Object.assign(state,{total:0,rate:0,draft:0,list:0,trim:0,sinking:false,sink:0,sunk:false,capsize:0,critical:0});
    for(const m of modules)Object.assign(m,{grade:0,patched:false,flow:0,wet:0,depth:0,waterY:-72});
  }
  function step(dt,sea,waterAt){
    const f=state;
    if(f.sinking){
      f.rate=0;
      for(const m of modules)m.flow=0;
      f.sink=min(1,f.sink+dt/10);
      f.sunk=f.sink>=1;
      return;
    }
    const p=pose(sea,f);
    let rate=0;
    for(const m of modules){
      const flow=sampleOpening(m,sea,p,waterAt);
      rate+=flow;
      if(!flow)continue;
      const i=m.section,amount=min(1-water[i],flow*dt);
      water[i]+=amount;imbalance[i]+=amount*m.side;
    }
    // Transfer only to adjoining bays. Account for every unit transferred,
    // including the side the water came from, to avoid draining by diffusion.
    for(let i=0;i<4;i++){
      let a=i,b=i+1;
      if(water[b]>water[a]){a=i+1;b=i}
      const v=water[a]-water[b];
      if(v<=0)continue;
      const move=min(v/2,dt*v*(.12+.62*clamp((water[a]-.4)/.5)));
      const mass=move*imbalance[a]/water[a];
      water[a]-=move;water[b]+=move;imbalance[a]-=mass;imbalance[b]+=mass;
    }
    let mass=0,heel=0,trim=0;
    for(let i=0;i<5;i++){
      imbalance[i]*=exp(-.13*dt);heel+=imbalance[i];trim+=(i-2)*water[i];mass+=water[i];
    }
    f.total=mass/5;f.rate=rate/5;
    const k=1-exp(-dt*1.8);
    f.draft+=k*(f.total*(41+34*f.total)-f.draft);
    f.list+=k*(.24*Math.tanh(heel*1.65)-f.list);
    f.trim+=k*(-.089*Math.tanh(trim*.72)-f.trim);
    f.critical=f.total>=.64?f.critical+dt:0;
    if(f.critical>=1.2){
      f.sinking=true;f.capsize=f.list<0?-1:1;
    }
  }
  function update(dt,sea,waterAt){
    if(!Number.isFinite(dt)||dt<=0)return;
    const n=Math.ceil(dt*30);
    for(let i=0;i<n&&!state.sunk;i++)step(dt/n,sea,waterAt);
  }
  // Read the final pose after trim, pumping and new patches. This is a
  // non-integrating pass: it drives the spray and HUD, never adds water.
  function syncSurface(sea){
    if(state.sinking)return;
    const p=pose(sea,state);
    state.rate=0;
    for(const m of modules)state.rate+=sampleOpening(m,sea,p)/water.length;
  }
  return {modules,state,update,reset,ingress,syncSurface,pose:sea=>pose(sea,state)};
}
const api={create,sampleOpening,pose,sections,heights,radii};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckFlood=api;
})(typeof window==='undefined'?globalThis:window);
