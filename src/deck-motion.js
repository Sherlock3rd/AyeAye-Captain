/* Local waterline coordinates are measured from x=310, z=0.
   Velocity is in knots and distance in nautical miles. */
(function(root) {
  'use strict';
  const waves=root.DeckWaves||(typeof require==='function'?require('./deck-waves.js'):null);
  const {min, max, sin, cos, exp, PI} = Math;
  const profiles=['平静','涌浪','风暴','交叉浪','阵飑','巨浪'];
  const CRUISE = 16, UNITS_PER_KNOT = 5.4;
  const nauticalMiles=units=>units/(UNITS_PER_KNOT*3600);
  const formatMiles=units=>{
    const nm=nauticalMiles(units);
    return (nm>0&&nm<.0005?'<0.001':nm.toFixed(nm<.1?3:2))+' 海里';
  };
  const seaFactor=roughness=>1-.18*roughness**1.5;
  const move = (v,target,step) => v+max(-step,min(step,target-v));

  function create() {
    const state = {
      time:0, seaTimeOffset:0, sail:1, targetSail:1, sea:0, roughness:0,
      speed:CRUISE, distance:0, travel:0, anchored:false, heading:0, north:0, east:0,
      waveX:0,waveZ:0,
      roll:0, pitch:0, heave:0, phase:[0,1.75,3.7],
      cross:0, packet:0, packetTime:0, rain:0, squall:0, weatherTime:0, windTurn:0
    };
    function setSail(value) {
      if(value===0 || value===.5 || value===1) state.targetSail=value;
    }
    function setAnchor(value){state.anchored=!!value}
    function setSea(value) {
      if(Number.isInteger(value)&&profiles[value]&&state.sea!==value){
        state.sea=value;state.weatherTime=0;
        if(value===5&&state.packet<.01)state.packetTime=0;
      }
    }
    function step(dt,damage,runSpeed) {
      const s=state;
      s.time+=dt;
      s.sail=move(s.sail,s.targetSail,dt*.58);
      s.weatherTime+=dt;
      s.squall=move(s.squall,s.sea===4?Math.pow(.5+.5*sin(s.weatherTime*.46-.9),2):0,dt*.68);
      s.rain=move(s.rain,s.environment?.rain??(s.sea===4?.25+.75*s.squall:s.sea===2?.22:0),dt*.25);
      s.cross=move(s.cross,s.environment?.cross??(s.sea===3?1:0),dt*(s.environment?.25:.47));
      s.packet=move(s.packet,s.sea===5?1:0,dt*.72);
      const r=s.roughness=move(s.roughness,s.environment?.roughness??[0,.5,1,.67,.45+.55*s.squall,.73][s.sea],dt*.25);
      if(s.wind&&!s.arenaSea){
        // Long swells rotate slowly with the prevailing wind. Keep phase
        // continuous across north as the wind veers through the bow.
        const diff=((s.wind.world??s.wind.bearing)-225)*PI/180-s.windTurn;
        s.windTurn+=move(0,Math.atan2(sin(diff),cos(diff)),.105*dt);
      }

      // Hull inertia slows both sail orders and the resistance of head seas.
      const target=s.anchored?0:s.harborHold?(s.pilotSpeed||0):CRUISE*(s.shipSpeed||1)*(1+(s.speedBonus||0))*Math.pow(s.sail,.78)*damage*seaFactor(r)*(s.wind?.drive??1);
      const old=s.speed;
      const tau=s.anchored?.46:old>target?1.32:2.15;
      // The fish encounter has a short, commanded run. Its speed must
      // advance the hull, wave phase, distance and wake together.
      s.speed=Number.isFinite(runSpeed)&&!s.anchored&&!s.harborHold?
        max(0,runSpeed):target+(old-target)*exp(-dt/tau);
      if(target===0 && s.speed<.015) s.speed=0;
      const leg=dt*(old+s.speed)*.5;
      if(!s.harborHold)s.distance+=leg/3600;
      const drift=s.harborHold?0:leg*UNITS_PER_KNOT;
      s.travel+=drift;
      const heading=s.heading*PI/180;
      s.north+=drift*cos(heading);
      s.east+=drift*sin(heading);
      // Integrate the advance along the swell axes. Rotating the complete
      // trip distance at once would cause wave phase jumps after long trips.
      s.waveX+=drift*cos(heading-s.windTurn);
      s.waveZ+=drift*sin(heading-s.windTurn);

      // With no way on, the boat still slips sideways with the swell at a
      // fishing ground. Integrate in world space, including the wave phase.
      if(s.fishDrift&&!s.harborHold&&!s.anchored&&s.speed<.7){
        const dir=s.windTurn+1.18+.17*sin(s.time*.48);
        const slip=dt*UNITS_PER_KNOT*(.65+.45*r+.18*sin(s.time*.81));
        s.north+=slip*cos(dir);s.east+=slip*sin(dir);
        s.waveX+=slip*cos(dir-s.windTurn);s.waveZ+=slip*sin(dir-s.windTurn);
        s.distance+=nauticalMiles(slip);s.travel+=slip;
      }
      floatHull(dt);
    }
    function floatHull(dt){
      const s=state;
      if(s.packet>0)s.packetTime+=dt;
      // Ten water samples drive the hull. Short chop can overtop an opening
      // without forcing the entire vessel to assume that instantaneous angle.
      const spectrum=waves.params(s).data;
      for(let i=0;i<3;i++)s.phase[i]=spectrum[4*i+2];
      const cutter=s.shipId==='cutter2',brig=s.shipId==='brig8';
      const dx=cutter?44:brig?62:83,dz=cutter?25:brig?35:42;
      let sum=0,across=0,along=0;
      for(let j=-2;j<=2;j++){
        const port=waves.sample(s,j*dx,-dz),starboard=waves.sample(s,j*dx,dz);
        sum+=port+starboard;across+=port-starboard;along+=j*(port+starboard);
      }
      const heave=((cutter?12.8:7.95)+s.packet*13)*Math.tanh(sum/(cutter?130:92));
      const roll=((cutter?.192:.139)+.056*s.cross)*Math.tanh(across/54)-(s.wind?.leeway||0)*.023*s.sail;
      const pitch=((cutter?.076:brig?.051:.0395)+.061*s.packet)*Math.tanh(along/108);
      const response=1-exp(-dt*(cutter?3.45:2.35));
      s.heave+=(heave-s.heave)*response;
      s.roll+=(roll-s.roll)*response;
      s.pitch+=(pitch-s.pitch)*response;
    }
    // During boarding only the sea and the moored hull move. Keep the extra
    // phase when sailing resumes so the crew never see a previous wave again.
    function updateSea(dt){
      if(!Number.isFinite(dt)||dt<=0)return;
      const n=Math.ceil(dt*60);
      for(let i=0;i<n;i++){
        state.seaTimeOffset+=dt/n;
        floatHull(dt/n);
      }
    }
    function update(dt,damageSpeedFactor=1,wind,runSpeed) {
      if(!Number.isFinite(dt) || dt<=0) return state;
      if(wind)state.wind=wind;
      const damage=Number.isFinite(damageSpeedFactor)?max(0,min(1,damageSpeedFactor)):1;
      const n=Math.ceil(dt*60);
      for(let i=0;i<n;i++) step(dt/n,damage,runSpeed);
      // Leave the impact wave at the collision point as the hull moves.
      const p=state.ramPulse;
      if(p){
        p.age=state.time-p.start;
        if(p.age>2.6||p.age<0)delete state.ramPulse;
        else{
          const h=state.heading*PI/180,dn=p.north-state.north,de=p.east-state.east;
          p.x=dn*cos(h)+de*sin(h);p.z=de*cos(h)-dn*sin(h);
        }
      }
      return state;
    }
    return {state,setSea,setSail,setAnchor,update,updateSea};
  }
  const api={create,profiles,CRUISE,UNITS_PER_KNOT,nauticalMiles,formatMiles,seaFactor};
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  else root.DeckMotion=api;
})(typeof window!=='undefined'?window:globalThis);
