/* Relative bearings, clockwise from the bow. The compass points to the
   wind source. A yard is measured from athwartships, positive to starboard. */
(function(root){
'use strict';
const Routes=typeof module!=='undefined'&&module.exports?require('./deck-routes.js'):root.DeckRoutes;
const {sin,cos,abs,min,max,PI,exp,round}=Math, rad=PI/180;
const names=['顶风','右前风','右横风','右后风','顺风','左后风','左横风','左前风'];
const norm=a=>(a%360+360)%360;
const delta=(to,from)=>norm(to-from+180)-180;
const bearingName=a=>names[round(norm(a)/45)%8];
const base=-Math.atan2(.48,.88)/rad;
const step=(v,t,k)=>v+min(k,max(-k,t-v));
const clamp=n=>min(1,max(0,n));
const polar=[0,.28,.86,1,.94];
function polarSpeed(relative){
  const a=abs(delta(relative,0))/45,i=Math.min(3,Math.floor(a));
  return polar[i]+(polar[i+1]-polar[i])*(a-i);
}
function create(){
  const yards=[['main','主桅',286,18],['fore','前桅',429,19],['aft','后桅',163,6]]
    .map(([id,name,x,z])=>({id,name,x,z,deck:0,angle:base,target:base,span:0,unfinished:false}));
  // Keep fixed fittings out of saved wind state, including older checkpoints.
  // Positive rotation brings the starboard yardarm forward. The mizzen
  // braces lead forward, the other two lead aft, so they haul opposite sides.
  for(const y of yards){
    const stations=Object.freeze(Routes.braces.filter(b=>b.id===y.id));
    const lead=Math.sign(stations[0].drumX-y.x);
    Object.defineProperties(y,{
      stations:{value:stations},
      station:{get(){return stations[(y.target-y.angle)*lead>0?1:0]}}
    });
  }
  const state={bearing:225,order:225,world:225,source:225,heading:0,knots:14,trim:1,drive:1,point:1,yards,
    revision:0,veer:0,load:1,leeway:0,weather:0};
  let time=0,off=false,lastTack=-1,lastShift=225;
  function setDirection(n){
    if(!Number.isFinite(n))return;
    state.order=norm(n);
    state.source=norm(n+state.heading);
  }
  function assess(){
    let efficiency=0,available=0;
    for(const y of yards){
      if(y.broken)continue;
      const diff=abs(y.angle-y.target);
      const weight=y.id==='main'?.46:y.id==='fore'?.33:.21;
      available+=weight;efficiency+=Math.pow(max(0,cos(min(90,diff)*rad)),1.6)*weight;
    }
    if(available)efficiency/=available;
    const point=polarSpeed(state.bearing);
    state.point=point;
    state.trim=efficiency;
    state.drive=point*(.16+.84*efficiency)*min(1.1,Math.sqrt(state.knots/14));
    state.load=clamp(.06+point*(.16+.84*efficiency));
    state.leeway=sin(state.bearing*rad)*state.knots/25;
  }
  function update(dt,sea,sinking=false){
    if(!(dt>0))return;
    const s=state,weather=sea.sea;if(sea.environment)s.source=sea.environment.source;
    if(s.weather!==weather){time=0;s.weather=weather}
    time+=dt;
    // Passing squalls turn the wind hard for several seconds. The smaller
    // oscillations affect canvas and heel without continually reassigning crew.
    const front=weather===4?Math.sin(time*.23+.25):0;
    const gust=weather===4?Math.pow(.5+.5*sin(time*.46-.9),2):0;
    s.veer=step(s.veer,weather===4?74*Math.tanh(3*front):0,dt*29);
    // A dial click specifies a relative bearing once. Only the weather
    // changes the world vector, yaw changes its projection immediately.
    s.heading=sea.heading||0;
    s.order=norm(s.source-s.heading);
    const turn=delta(s.source+s.veer,s.world);
    s.world=norm(s.world+step(0,turn,dt*54));
    s.bearing=norm(s.world-s.heading);
    const k=sea.environment?.wind??([14,16.5,24,19,13+20*gust,21][weather]||14);
    const varied=k+sea.roughness*(1.6*sin(sea.time*1.83)+2.4*sin(sea.time*.73));
    s.knots+=(varied-s.knots)*(1-exp(-dt*1.7));
    if(abs(delta(s.bearing,lastShift))>32){lastShift=s.bearing;s.revision++}
    if(abs(delta(s.bearing,0))>8)lastTack=s.bearing>180?-1:1;
    const target=lastTack*min(62,abs(delta(s.bearing,180))*(-base/45));
    // A hoisted yard can only be braced by the crew. A stable target plus
    // hysteresis lets a small gust pass without a new order.
    off=sinking||sea.targetSail===0||sea.sail<.06;
    for(const y of yards){
      y.broken=sea.gear?.[y.id]?.hp===0||(sea.shipMasts&&!sea.shipMasts.includes(y.id));
      if(y.broken){y.unfinished=false;continue}
      if(abs(y.target-target)>.25||abs(turn)<.5)y.target=target;
      const dist=abs(y.angle-y.target);
      if(!y.unfinished&&dist>4){y.unfinished=true;y.span=dist}
      if(y.unfinished){
        y.span=max(y.span,dist);
        if(dist<.08)y.unfinished=false;
      }
    }
    assess();
  }
  function pull(id,dt){
    const yard=yards.find(y=>y.id===id);
    if(off||!yard||!yard.unfinished)return 1;
    const rate=yard.id==='main'?20:26;
    if(dt>0)yard.angle=step(yard.angle,yard.target,dt*rate);
    const d=abs(yard.angle-yard.target);
    if(d<.08){yard.angle=yard.target;yard.unfinished=false}
    assess();
    return yard.unfinished?clamp(1-d/yard.span):1;
  }
  function jobs(){
    return off?[]:yards.filter(y=>y.unfinished&&!y.broken).map(({station:{id,x,z,side,name}})=>
      ({id,x,z,side,deck:0,reason:bearingName(state.bearing)+'，'+name+(side<0?'左舷':'右舷')+'收索'}));
  }
  return {state,setDirection,update,pull,get jobs(){return jobs()}};
}
const api={create,bearingName,base,delta,polarSpeed};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckWind=api;
})(typeof window==='undefined'?globalThis:window);
