/* 5 longitudinal compartments. Module IDs stay constant through view changes.
   The water plane is sampled in unseparated ship space, never from screen Y. */
(function(root){
'use strict';
const waves=root.DeckWaves||(typeof require==='function'?require('./deck-waves.js'):null);
const {min,max,abs,sin,cos,sqrt,exp}=Math;
const clamp=n=>max(0,min(1,n));
// Separate the three physical cuts. The top row is centred on the gun
// ports, the middle lip normally stays dry and the bottom row admits water.
const danger=.64,criticalSeconds=1.2;
const sections=[148,226,304,382,460], heights=[-16,waves.waterline+14,waves.waterline-1], radii=[13,9,6];
function modulesFor(beam){
  const result=[];
  for(const side of [-1,1])for(let band=0;band<3;band++){
    const y=heights[band];
    sections.forEach((x,section)=>result.push({
      id:[side,band,section].join('/'),side,band,section,x,y,z:side*beam(x,y),
      radius:radii[band],grade:0,patched:false,waterY:waves.waterline,flow:0,wet:0,depth:0
    }));
  }
  return result;
}
function pose(sea,f){
  const t=f.sink, ease=t*t*(3-2*t);
  if(sea.shipId==='raider'&&f.foundering){
    // Heel and trim first, then settle the entire hull on the seabed.
    const q=f.foundering,heel=1-(1-t)**2;
    const settle=clamp((t-.48)/.52),bed=settle*settle*(3-2*settle);
    return {roll:(sea.roll+q.list)*(1-heel)+f.capsize*.91*heel,
      pitch:(sea.pitch+q.trim)*(1-ease)+q.end*(.05*ease+.35*sin(Math.PI*t)**2),
      heave:(waves.liftFor('raider')+sea.heave-q.draft)*(1-ease)-64*ease-166*bed};
  }
  return {roll:sea.roll+f.list+f.capsize*min(1,t*3)*.68,
    pitch:sea.pitch+f.trim-.31*sin(t*2.65),
    heave:waves.liftFor(sea.shipId)+sea.heave-f.draft-372*ease};
}
// Transform the opening about the same pivot and in the same Euler order as
// world.root. Signed immersion is measured at its actual lower lip, not pivot.
function sampleOpening(m,sea,p,waterAt=waves.surface,fill=0){
  const cr=cos(p.roll),sr=sin(p.roll),cp=cos(p.pitch),sp=sin(p.pitch);
  const scale=sea.shipId==='cutter2'?null:sea.shipScale;
  const sy=scale?.[1]??1,lip=m.y-m.radius,dx=(m.x-310)*(scale?.[0]??1),dy=(lip+50)*sy,dz=m.z*(scale?.[2]??1);
  const lift=sp*dx+cp*dy;
  const x=310+cp*dx-sp*dy,y=-50+p.heave+cr*lift-sr*dz,z=sr*lift+cr*dz;
  const head=waterAt(sea,x,z)-y;
  m.waterY=lip+head/max(.35,cp*cr*sy);
  m.depth=max(0,head);
  m.wet=clamp((m.waterY-lip)/(2*m.radius));
  m.flow=0;
  if(m.grade!==2||m.patched||head<=0)return 0;
  // Approximate the wetted area and pressure over the submerged part.
  const area=m.wet*m.wet*(3-2*m.wet);
  // The bilge below the lowest openings takes the first quarter of a bay.
  // Above it, rising water inside reduces the pressure across the breach.
  const pressure=1-clamp((fill-.25)/.75);
  m.flow=min(.19,.054*area*sqrt(max(0,head-m.radius*m.wet*sy)))*sqrt(pressure);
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
    const admitted=min(1-water[section],amount*(1-(state.bayGuard?.[section]||0)));
    water[section]+=admitted;imbalance[section]+=admitted*side;
    state.total=water.reduce((v,n)=>v+n,0)/water.length;
    return admitted;
  }
  function reset(){
    delete state.foundering;
    water.fill(0);imbalance.fill(0);
    Object.assign(state,{total:0,rate:0,draft:0,list:0,trim:0,sinking:false,sink:0,sunk:false,capsize:0,critical:0});
    for(const m of modules){
      delete m.burned;
      Object.assign(m,{grade:0,patched:false,flow:0,wet:0,depth:0,waterY:waves.waterline});
    }
  }
  function sampleHull(inlets,sea,p,waterAt){
    let rate=0;
    // Sample both sides at the same fill. A swamped rail admits more
    // water than a single cannon hole, only after the ship is lost.
    for(const m of inlets){
      sampleOpening(m,sea,p,waterAt,water[m.section]);
      m.flow=m.rail?2*m.flow:min(.10,m.flow);
      rate+=m.flow;
    }
    // Smoothly limit the combined intake as the next row of holes dips
    // below water. Units are bays/s, divided by five for the ship's rate.
    // Release the limit gradually during the final roll, not in one tick.
    if(rate>0){
      const capacity=.19+.10*state.sink;
      const scale=1/sqrt(1+(rate/capacity)**2);
      rate*=scale;
      // The common multi-hole pressure limit comes first. Reinforcing
      // one bay must not increase another bay's inflow at the same pose.
      for(const m of inlets){
        m.flow*=scale;
        const guard=!m.rail&&state.bayGuard?.[m.section];
        if(guard){rate-=m.flow*guard;m.flow*=1-guard;}
      }
    }
    return rate;
  }
  function step(dt,sea,waterAt){
    const f=state;
    if(f.sinking){
      f.sink=min(1,f.sink+dt/10);
      f.sunk=f.sink>=1;
      if(!f.foundering||f.sunk){
        f.rate=0;
        for(const m of modules)m.flow=0;
        for(const rail of f.foundering?.rails||[])rail.flow=0;
        return;
      }
    }
    const p=pose(sea,f);
    const inlets=f.foundering?modules.concat(f.foundering.rails):modules;
    const rate=sampleHull(inlets,sea,p,waterAt);
    for(const m of inlets){
      const flow=m.flow;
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
    if(f.sinking)return;
    const k=1-exp(-dt*1.8);
    f.draft+=k*(f.total*(41+34*f.total)-f.draft);
    f.list+=k*(.24*Math.tanh(heel*1.65)-f.list);
    f.trim+=k*(-.089*Math.tanh(trim*.72)-f.trim);
    f.critical=f.total>=danger?f.critical+dt:0;
    if(f.critical>=criticalSeconds){
      f.sinking=true;f.capsize=f.list<0?-1:1;
      // The gun deck and raised quarterdeck sit at different heights on
      // the two models. Both admit water through the same immersion test.
      const rails=modules.filter(m=>m.band===0&&m.side===f.capsize).map(m=>({
        x:m.x,y:sea.shipId==='raider'?(m.section===0?14:-9):0,z:m.z,side:m.side,section:m.section,
        radius:5,grade:2,rail:true
      }));
      f.foundering={draft:f.draft,list:f.list,trim:f.trim,end:trim<0?1:-1,rails};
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
    state.rate=sampleHull(modules,sea,p,waves.surface)/water.length;
  }
  return {modules,state,update,reset,ingress,syncSurface,pose:sea=>pose(sea,state)};
}
const api={create,sampleOpening,pose,sections,heights,radii,danger,criticalSeconds};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckFlood=api;
})(typeof window==='undefined'?globalThis:window);
