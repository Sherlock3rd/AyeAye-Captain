/* The ocean keeps its own mix in battle. Bow contact samples the same
   triangle field as spray. Gusts, rain and distant breakers can overlap. */
(function(root){
 'use strict';
 const {abs,min,max,sin,cos,PI,hypot}=Math;
 const clamp=x=>min(1,max(0,x));
 const smooth=x=>(x=clamp(x),x*x*(3-2*x));
 const indoor=new Set(['tavern','market','commission','workshop','lighthouse']);
 const air=new Set(['wind','gale','rain']);
 const deckSounds=new Set(['wheelStop','wheelCenter','wheelTick','wheelCreak','ropeFree',
  'belay','fill','billow','snap','anchor','haulLock','bootA','bootB','bootC','bootD']);
 const rad=PI/180;
 function mix(d,scene,surface){
  const s=d.sailing,wind=s.wind||d.wind||{},t=s.time+(s.seaTimeOffset||0);
  const rain=clamp((s.rain||0)+(1-(s.rain||0))*(s.giantWeather?.rain||0));
  const energy=clamp(s.roughness+(1-s.roughness)*(s.giantWeather?.swell||0));
  const squall=s.squall||0,cross=s.cross||0;
  const dock=!!d.ports.state.docked,inside=indoor.has(scene);
  const dive=d.dive?.state;
  const immersion=dive?root.DeckDive.immersion(dive):0;
  const depth=d.flood?.sunk?1:max(immersion,smooth(((d.flood?.sink||0)-.1)/.7));
  const distance=inside?.13:scene==='story'?.26:scene==='chart'?.46:d.mode&&d.mode!=='ship'?.55:1;
  const open=distance*(1-depth),shelter=1-.67*(s.environment?.shelter||0);
  const speed=dock?0:min(1.25,max(0,s.speed)/16);
  const knots=wind.knots??s.environment?.wind??14;
  const gust=clamp((knots-15)/16+.41*squall+.15*energy);
  const breeze=clamp(knots/23)*shelter;
  // Camera right, also valid in scripted shots that override the orbit.
  const view=d.camera?.matrixWorld.elements,yaw=d.pose?.yaw||0,bearing=(wind.bearing??225)*rad;
  const bow=view?.[0]??cos(yaw),starboard=view?.[2]??-sin(yaw);
  const pan=cos(bearing)*bow+sin(bearing)*starboard;
  const [head,port,right]=surface?.pressure||[0,0,0];
  const surge=clamp((head+5)/32);
  // A cross sea strikes alternate shoulders. The travelling packet
  // approaches from forward, crosses amidships, then recedes astern.
  const slap=cross*(clamp(.5+(right-port)/25)-.5);
  const front=surface?.front||0;
  const breaker=surface&&!dock?(s.packet||0)*smooth(1-abs(front)/(surface.bow+165)):0;
  const along=breaker*(2*clamp(.5+front/(2*(surface?.bow||1)))-1);
  const roll=clamp(.5+3.4*(s.roll||0))-.5;
  const pitch=1+.09*sin(t*.81+.75*sin(t*.36));
  const vortex=s.vortex?.amount||0;
  const pressure=clamp((s.giantWake?.strength||0)*.45+vortex);
  const helm=d.steering,angle=abs(helm?.rudder??s.helmRudder??0);
  const wash=dock||s.anchored||s.harborHold||s.gear?.rudder?.hp===0?0:speed*clamp(angle/35);
  const levels={
   lap:open*(dock?.36:.31-.18*speed)*(1-.59*energy),
   wake:open*(.43*speed**.8+.2*pressure+.085*wash)*(.93+.16*surge),
   swell:open*(dock?.035:min(.9,(.064+.4*energy+.14*cross+.18*pressure)*pitch+.31*breaker)),
   foam:open*(.14*speed**1.6+.13*energy*surge+.078*cross+.12*abs(slap)+.16*pressure+.15*breaker),
   wind:open*breeze*(dock?.085:.18+.13*(s.sail||0)+.18*gust),
   gale:open*(dock?0:.27*gust**1.4+.09*energy**3),
   rain:open*.67*rain**.76,
   deep:depth*.6
  };
  return {levels,energy,rain,open,depth,speed,gust,pan,bow,starboard,roll,
   cutoff:inside?1200:scene==='chart'?3100:d.mode&&d.mode!=='ship'?2350:15600-10500*depth,
   rates:{lap:.98+.045*sin(.38*t),wake:.78+.26*speed,foam:.91+.16*speed,wind:.85+.26*gust,
    gale:.89+.18*gust,swell:.85+.19*energy-.07*breaker,rain:.98+.035*gust},
   pans:{wind:.5*pan,gale:.42*pan,rain:.12*pan,wake:-.24*bow-.14*wash*Math.sign(helm?.rudder??s.helmRudder??0)*starboard,
    foam:.36*bow+.72*slap*starboard,swell:roll*starboard+.56*along*bow}};
 }
 // Positive pressure is the rise above the local still-water mark, after
 // subtracting the motion of the bow or the two shoulders of the hull.
 function contact(s,hull){
  const waves=root.DeckWaves;
  const x=hull.bow*.88,z=hull.width*.95;
  const height=(a,b)=>waves.surface(s,310+a,b)-waves.mean-(s.heave||0)-
   a*sin(s.pitch||0)+b*sin(s.roll||0);
  return [height(x,0),height(0,-z),height(0,z)];
 }
 function snapshot(d){
  const s=d.sailing,now=s.time+(s.seaTimeOffset||0),hull=root.DeckWaterline.profile(s);
  const o=d.orders||{},helm=d.steering,wind=s.wind||d.wind;
  const yards=(wind?.yards||[]).filter(y=>!y.broken);
  return {now,anchor:o.anchor,anchored:s.anchored,paid:o.anchorProgress||0,
   sail:s.sail,target:s.targetSail,order:o.sail,haul:o.sailProgress||0,
   yards:Object.fromEntries(yards.map(y=>[y.id,y.angle])),
   rig:!wind?.yards||yards.length>0,
   rudder:helm?.rudder??s.helmRudder??0,
   wheel:!s.anchored&&!s.harborHold&&(helm?helm.owner:s.helmOwner)!=null&&s.gear?.rudder?.hp!==0,
   dock:!!d.ports.state.docked,stage:d.fte?.state.stage,fish:d.fishing?.phase,ship:s.shipId,
   front:root.DeckWaves.params(s).front[0],pressure:contact(s,hull),bow:hull.bow,squall:s.squall||0};
 }
 // Follow the moving gear, not key repeats, orders in the queue, wind
 // targets or the slower rotation of the entire hull after helm release.
 function rigging(play){
  let arc=0,excursion=0,creakAt=0,turnedAt=-1,direction=0;
  const targets={sail0:0,sail50:.5,sail100:1};
  return function(d,m,cur,prev){
   const s=d.sailing,wind=s.wind||d.wind||{},now=cur.now;
   const dt=prev?now-prev.now:0;
   const motion=m.motion={};
   const {bow,starboard,open,speed}=m;
   const run=(name,level,pan,rate)=>{motion[name]={level:level*open,pan,rate}};
   if(!prev||cur.dock||d.flood?.sinking||d.flood?.sunk||!cur.wheel||!prev.wheel){
    arc=excursion=direction=0;creakAt=now;turnedAt=now-1;
   }
   if(!prev||d.flood?.sinking||d.flood?.sunk||!(dt>0))return;
   // Automatic berthing can moor the ship on the same tick the anchor
   // lands. Loading an already moored ship has no preceding chain run.
   if(cur.dock){
    if(!prev.dock&&prev.anchor==='anchor'&&cur.anchored)play('anchor',.52,.49*bow);
    return;
   }
   const delta=cur.rudder-prev.rudder,turn=abs(delta);
   const hard=abs(cur.rudder)>=34.99&&abs(prev.rudder)<34.99;
   const center=prev.rudder*cur.rudder<=0&&prev.rudder!==0;
   if(cur.wheel&&prev.wheel&&(turn>.04&&turn/dt>2||hard||center&&excursion>=5)){
    const side=Math.sign(delta),manual=d.steering?.engaged;
    const effort=clamp(turn/dt/68),grip=manual?1:.68;
    const pan=-.42*bow-.12*starboard;
    if(side!==direction||now-turnedAt>.22)arc=0;
    arc+=turn;excursion=max(excursion,abs(prev.rudder),abs(cur.rudder));
    if(manual||arc>1.5||hard||center&&excursion>=5){
     run('wheel',grip*(.31+.35*effort+.09*speed),pan,.71+.31*effort+.045*side);
     if(hard)play('wheelStop',.56*grip,pan,.94+.05*side);
     else if(center&&excursion>=5)play('wheelCenter',.44*grip,pan,1.04+.06*side);
     else if(arc>=15)play('wheelTick',.31*grip,pan,.94+.14*Math.random());
     if(!hard&&!center&&arc>=4&&now>=creakAt&&effort>.45){
      play('wheelCreak',grip*(.09+.064*speed),pan,.73+.17*Math.random());
      creakAt=now+1.6;
     }
    }
    if(hard||center||arc>=15)arc=0;
    if(center)excursion=abs(cur.rudder);
    direction=side;turnedAt=now;
   }
   // The pawl releases immediately. On recovery a crew can spend several
   // seconds walking to the bars, or leave them halfway through the haul.
   if(cur.anchor==='anchor'){
    if(prev.anchor!=='anchor')play('ropeFree',.39,.22*bow,.79);
    if(cur.paid>prev.paid||prev.anchor!=='anchor')
     run('chain',.46+.2*cur.paid,.39*bow,.86+.56*Math.sqrt(cur.paid));
   }else if(cur.anchor==='weigh'&&cur.paid>(prev.anchor==='anchor'?1-prev.paid:prev.paid)+.00001){
    const crew=clamp((d.orders.anchorCrew||1)/4);
    run('capstan',.39+.14*crew,.14*bow,.7+.41*crew);
    run('chain',.17+.12*crew,.43*bow,.58+.31*crew);
   }
   if(cur.anchored&&!prev.anchored||prev.anchor==='anchor'&&!cur.anchor&&cur.anchored)
    play('anchor',.65,.49*bow);
   if(!cur.anchored&&!cur.anchor&&(prev.anchored||prev.anchor==='weigh'))
    play('haulLock',.49,.34*bow,.96);
   if(!cur.rig||!prev.rig||prev.dock)return;
   const load=clamp((wind.load??1)*(wind.knots??14)/18);
   const span=cur.sail-prev.sail,canvas=clamp(abs(span)/dt/.58);
   const order=targets[cur.order];
   const pulling=order!=null&&order!==cur.target&&cur.haul>(prev.order===cur.order?prev.haul:0);
   const work=d.rescue?.tasks?.find(t=>t.kind==='sail'&&t.working);
   const line=work&&Number.isFinite(work.x+work.z)?((work.x-310)*bow+work.z*starboard)/360:-.09*bow;
   if(pulling){
    if(prev.order!==cur.order||!prev.haul)play('ropeFree',.33,line,order>cur.target?1.09:.91);
    run('halyard',.36+.12*load,line,order>cur.target?.92:1.13);
   }
   if(canvas>.01){
    if(!pulling)run('halyard',.23*canvas,line,span>0?1.07:.86);
    run('luff',canvas*(.29+.22*load),.29*m.pan,.89+.26*load);
    if(span<0)run('reef',.24*canvas,.08*bow,1.15-.28*cur.sail);
    if(abs(cur.sail-cur.target)<.0001){
     if(span>0&&load>.12){
      const full=cur.target>.75;
      play(full?'billow':'fill',(.42+.31*load)*(full?1:.86),.34*m.pan,.92+.18*load);
      if(full&&load>.38)play('snap',.21+.24*load,.19*bow,.9+.18*load);
     }else play('belay',.41,line,.91+.17*cur.target);
    }
   }
   // One weighted source for the moving braces, even when three yards
   // turn together. A change of desired wind bearing alone is silent.
   let sum=0,position=0;
   for(const y of wind.yards||[]){
    if(y.broken||prev.yards[y.id]==null)continue;
    const degrees=abs(y.angle-prev.yards[y.id]);
    if(degrees<.01||degrees>dt*55+.1)continue;
    const weight=clamp(degrees/dt/22);
    sum+=weight;
    position+=weight*(((y.x??310)-310)*bow/350+(y.station?.side||0)*starboard*.18);
   }
   if(sum>0&&cur.sail>.05)run('brace',(.12+.055*sum)*(.75+.35*load),position/sum,.85+.18*min(1,sum));
  };
 }
 // Detect crossings rather than scheduling an effect when a weather
 // preset is selected. No stale cues are replayed on load or on resume.
 function director(play){
  let last,nextThunder=0,storm=false,nextKnock=0,nextWood=0;
  const rig=rigging(play);
  let vessels=new Map();
  function update(d,scene){
   const s=d.sailing,cur=snapshot(d),t=cur.now;
   const mixState=mix(d,scene,cur);
   const {energy,rain,open,pan,bow,speed}=mixState;
   const skip=!last||t<last.now||t-last.now>2||last.ship!==cur.ship||open<.2;
   rig(d,mixState,cur,skip?null:last);
   const next=new Map();
   function ship(hull,gear,flood,phase,position){
    const broken=['aft','main','fore'].filter(k=>gear?.[k]?.hp===0);
    const prev=vessels.get(hull),sink=flood?.sink||0;
    next.set(hull,{broken,phase,sink});
    if(!prev||skip)return;
    if(broken.some(k=>!prev.broken.includes(k)))play('mast',.83,position);
    if(phase==='grapple'&&phase!==prev.phase)play('grapple',.63,position);
    if(sink>0&&!prev.sink)play('strain',.7,position);
    if(sink>=.28&&prev.sink<.28)play('plunge',.87,position);
   }
   ship(s,d.fittings,d.flood);
   for(const q of d.fleet||[])if(q.active&&q.foe){
    const f=q.foe;ship(f,f.gear,f.flood,q.phase,f);
   }
   vessels=next;
   if(skip){
    storm=false;nextThunder=t+2;nextKnock=t+.2;nextWood=t+3;
   }else{
    if(cur.fish!==last.fish){
     if(cur.fish==='waiting'||cur.fish==='fight')play('plop',.54,.24);
     if(cur.fish==='landed')play('splash',.45,.27,1.07);
    }
    const onset=cur.stage==='weather'&&last.stage!==cur.stage;
    if(onset||cur.squall>.68&&last.squall<=.68)play('canvas',.42,.58*pan,1.19);
    const intense=energy>.74&&(rain>.15||s.sea===2)||cur.squall>.74&&rain>.34;
    if(intense&&!storm)nextThunder=max(nextThunder,t+1.4);
    if(intense&&t>=nextThunder){
     play('thunder',.46+.22*rain,.47*pan,.83+.22*Math.random());
     nextThunder=t+19+19*Math.random();
    }
    storm=intense;
    const crest=cur.bow*.94;
    if(s.packet>.45&&last.front>crest&&cur.front<=crest){
     play('plunge',.94,.52*bow,1.04);
     play('strain',.46,-.19*bow,.89);
     nextKnock=t+3;nextWood=t+5;
    }
    if(t>=nextKnock&&energy>.24){
     const threshold=8+6*energy;
     const side=cur.pressure.findIndex((h,i)=>h>threshold&&last.pressure[i]<=threshold);
     if(side>=0){
      const p=side?(side===1?-1:1)*mixState.starboard:bow;
      play('slam',.19+.24*energy+.14*speed,.66*p,.83+Math.random()*.34);
      nextKnock=t+2.35+Math.random()*1.65;
     }
    }
    if(t>=nextWood&&!d.ports.state.docked&&(abs(s.roll)>.065||abs(s.pitch)>.023||speed>.6)){
     play(abs(s.roll)>.12?'strain':'groan',.1+.17*energy,-.35*bow,.83+Math.random()*.36);
     nextWood=t+8+Math.random()*9;
    }
   }
   last=cur;
   return mixState;
  }
  return {update,reset(){last=null;vessels.clear();}};
 }
 function create(ctx,sea,weather,assets,state,deck){
  const {cues}=assets,tracks=new Map(),shots=new Set(),lastPlayed=new Map();
  const stats=state.ocean={beds:false,events:false,levels:{},motion:{},counts:{},voices:0,loops:0};
  const machines=Object.keys(cues.motion);
  function compressor(bus){
   const node=ctx.createDynamicsCompressor();
   node.threshold.value=-10;node.ratio.value=3;node.knee.value=5;
   node.attack.value=.005;node.release.value=.28;
   node.connect(bus);
   return node;
  }
  const effects=compressor(sea),work=compressor(deck);
  const water=ctx.createBiquadFilter(),wind=ctx.createBiquadFilter();
  for(const node of [water,wind]){
   node.type='lowpass';node.frequency.value=15600;node.Q.value=.55;
  }
  water.connect(sea);wind.connect(weather);
  const data={};
  let lastUpdate=-1,lastRudder,live=false,workUntil=0;
  for(const key of ['beds','events']){
   fetch(assets[key]).then(r=>{
    if(!r.ok)throw Error(key);
    return r.arrayBuffer();
   }).then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{
    const sheet=key==='events'?{...cues.events,...cues.motion}:cues.beds;
    if(Object.values(sheet).some(([start,duration])=>start+duration>buffer.duration))throw Error(key);
    data[key]=buffer;stats[key]=true;
   }).catch(()=>state.errors.push('sea-'+key));
  }
  const targets=new WeakMap();
  function aim(param,value,tau){
   const prev=targets.get(param);
   if(prev!==undefined&&abs(prev-value)<.0001)return;
   targets.set(param,value);
   param.setTargetAtTime(value,ctx.currentTime,tau);
  }
  function layer(key,level,pan,rate,moving=false){
   let track=tracks.get(key);
   if(!track){
    const buffer=moving?data.events:data.beds;
    if(level<.001||!buffer)return;
    const source=ctx.createBufferSource(),gain=ctx.createGain(),stereo=ctx.createStereoPanner();
    const [start,duration]=moving?cues.motion[key]:cues.beds[key];
    source.buffer=buffer;source.loop=true;
    source.loopStart=start;source.loopEnd=start+duration;
    source.playbackRate.value=rate;stereo.pan.value=pan;gain.gain.value=0;
    source.connect(gain).connect(stereo).connect(moving?work:air.has(key)?wind:water);
    source.onended=()=>{source.disconnect();gain.disconnect();stereo.disconnect();};
    // Start at an independent phase. No synchronized restart on weather changes.
    source.start(ctx.currentTime,start+Math.random()*duration);
    tracks.set(key,track={source,gain,stereo,last:ctx.currentTime});
   }
   if(level>=.001)track.last=ctx.currentTime;
   // A stalled haul or held wheel falls silent in a fraction of a second.
   // Keep its phase briefly so rapid reversals don't stack or restart loops.
   aim(track.gain.gain,level,moving?.026:.21);
   if(ctx.currentTime-track.last>(moving?.28:2.5)){
    track.source.stop(ctx.currentTime+.12);tracks.delete(key);return;
   }
   if(level<.001)return;
   aim(track.stereo.pan,pan,moving?.065:.19);
   aim(track.source.playbackRate,rate,moving?.045:.41);
  }
  function play(key,level=.5,point=0,rate=1){
   const now=ctx.currentTime,clip=cues.events[key],d=root.DeckDemo;
   if(!data.events||!clip||!state.enabled||root.document.hidden||d?.paused||d?.dive?.state.paused)return false;
   const small=key==='splash'||key==='plop'||key==='reentry'||key.startsWith('boot')||key==='wheelTick';
   const interval=key==='reentry'?.92:key==='wheelTick'?.16:small?.41:.24;
   if(now-(lastPlayed.get(key)??-10)<interval||shots.size>=(small?6:10))return false;
   let pan=0;
   if(typeof point==='number')pan=point;
   else if(d?.camera&&point){
    const p=Number.isFinite(point.north)?root.DeckTactics.local(d.sailing,point):point;
    const x=p.x,z=p.z;
    if(!Number.isFinite(x+z))return false;
    const range=hypot(x,z);
    level*=1/(1+Math.max(0,range-230)/(small?290:800));
    if(level<.035)return false;
    const screen=new root.THREE.Vector3(310+x,point.y??-50,z).project(d.camera);
    pan=screen.x*.86;
   }
   const [offset,length]=clip,src=ctx.createBufferSource(),gain=ctx.createGain(),stereo=ctx.createStereoPanner();
   src.buffer=data.events;src.playbackRate.value=rate;
   stereo.pan.value=Math.max(-.85,Math.min(.85,pan));gain.gain.value=level;
   const onDeck=deckSounds.has(key);
   if(onDeck&&!small)workUntil=max(workUntil,now+min(.9,length/rate));
   src.connect(gain).connect(stereo).connect(onDeck?work:effects);
   shots.add(src);lastPlayed.set(key,now);
   stats.voices=shots.size;stats.last=key;stats.lastPan=stereo.pan.value;
   stats.counts[key]=(stats.counts[key]||0)+1;state.effects++;
   src.onended=()=>{
    shots.delete(src);stats.voices=shots.size;
    src.disconnect();stereo.disconnect();gain.disconnect();
   };
   src.start(now,offset,length);
   return true;
  }
  const watcher=director(play);
  function update(d,scene){
   const now=ctx.currentTime;
   // The rudder can touch a stop for a single video frame before reversal.
   const rudder=d.steering?.rudder??d.sailing.helmRudder;
   if(live&&now-lastUpdate<.04&&rudder===lastRudder)return;
   live=true;lastUpdate=now;lastRudder=rudder;
   const m=watcher.update(d,scene);
   stats.levels=m.levels;stats.pans=m.pans;stats.cutoff=m.cutoff;stats.motion=m.motion;
   for(const [key,level] of Object.entries(m.levels))layer(key,level,m.pans[key]||0,m.rates[key]||1);
   for(const key of machines){
    const gear=m.motion[key];
    if(gear||tracks.has(key))layer(key,gear?.level||0,gear?.pan||0,gear?.rate||1,true);
   }
   stats.loops=tracks.size;
   aim(water.frequency,m.cutoff,.16);aim(wind.frequency,m.cutoff,.16);
   const music=d.music?.state.phase==='playing';
   const duck=state.speaking?.32:music?.74:1;
   const focus=scene==='battle'?.76:1;
   // Leave room for near-field foley even under a spoken order. A small
   // dip in the surf follows sustained work, never each individual step.
   const busy=now<workUntil||m.motion.wheel||m.motion.halyard||m.motion.chain;
   const ambience=duck*focus*(busy?.81:1);
   stats.duck=duck;
   aim(deck.gain,state.speaking?.58:music?.86:1,state.speaking?.035:.14);
   aim(sea.gain,ambience,duck<.5?.035:busy?.075:.27);
   aim(weather.gain,ambience,duck<.5?.035:busy?.075:.27);
  }
  function silence(){
   for(const source of shots)source.stop();
   shots.clear();stats.voices=0;
   if(!live)return;
   live=false;workUntil=0;watcher.reset();
   aim(sea.gain,0,.015);aim(weather.gain,0,.015);aim(deck.gain,0,.015);
   for(const {source,gain} of tracks.values()){
    aim(gain.gain,0,.015);
    source.stop(ctx.currentTime+.1);
   }
   tracks.clear();lastPlayed.clear();
   stats.loops=0;stats.levels={};stats.motion={};
  }
  return {update,play,silence};
 }
 const api={mix,director,create};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else root.DeckSoundscape=api;
})(typeof window==='undefined'?globalThis:window);
