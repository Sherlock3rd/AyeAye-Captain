/* Persistent world coordinates, shared by both lookouts and the renderer.
   Rocks never move with the camera. Only the floating debris drifts. */
(function(root){
'use strict';
const T=root.DeckTactics||(typeof require==='function'&&require('./deck-tactics.js'));
const W=root.DeckWind||(typeof require==='function'&&require('./deck-wind.js'));
const {cos,sin,min,max,abs,hypot,floor,round}=Math,{rad,offset,local,norm,clamp}=T;
const random=n=>{const v=sin(n*143.151+43.12)*17103.148;return v-floor(v)};
const cell=2870;
function create(onSpeak=()=>{}){
  let extra=null,next=0;
  const cache=new Map();
  const state={reefs:[],avoiding:false,avoidingEdge:false,distance:null,hazard:null,side:0,contact:false,
    passed:0,contacts:0,lastContact:null,nearest:Infinity,enemyAvoiding:false,reason:''};
  const fixed=[
    {north:1920,east:26,r:52,id:'shelf'},
    {north:-265,east:232,r:35,id:'spit'},
    {north:610,east:764,r:47,id:'shoal'}
  ];
  function field(p){
    const x=round(p.north/cell),z=round(p.east/cell),key=x+','+z;
    if(cache.has(key))return cache.get(key);
    const list=[];
    for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
      if(i===0&&j===0)continue;
      const seed=i*3951+j*47843;
      const n=(i+random(seed)*.56-.28)*cell,e=(j+random(seed+1)*.6-.3)*cell;
      if(hypot(n-1920,e-26)<1550)continue;
      list.push({north:n,east:e,r:39+random(seed+2)*37,id:i+'/'+j});
    }
    if(cache.size>8)cache.clear();
    cache.set(key,list);return list;
  }
  function reefs(p){
    const world=root.DeckWorld;const list=world?world.obstacles(p):[...fixed,...field(p)];
    if(extra)list.push(extra);
    return list;
  }
  const own={},enemies=new WeakMap(); const enemyFor=p=>{if(!enemies.has(p))enemies.set(p,{});return enemies.get(p)};
  function clear(a){a.rock=null;a.course=null;a.side=0;a.contact=false;a.sweep=false;a.previous=null}
  function reset(){
    clear(own);extra=null;
    Object.assign(state,{avoiding:false,avoidingEdge:false,contact:false,side:0,enemyAvoiding:false,hazard:null,
      distance:null,reason:'',nearest:Infinity,passed:0,contacts:0,lastContact:null});
  }
  function ahead(s){
    clear(own);
    extra={...offset(s,747,16),r:58,id:'exercise'+(++next)};
    state.reefs=reefs(s);
  }
  // Keep the normal lookout priorities and use a contextual readback
  // for the floating works, which are neither reefs nor harbour walls.
  function report(rock,event){
    if(rock.kind!=='float')return onSpeak(7,event);
    const text=event==='reef'?'浮码头在前头，我把船头让开。':
      event==='pastReef'?'过了浮码头，转回原航向。':'蹭上浮码头了！快看看船壳！';
    onSpeak(7,event,text);
  }
  function steer(p,base,w,a,auto,brig=false){
    const rocks=reefs(p);
    if(!brig)state.reefs=rocks;
    const hull=brig?43:60;
    let best=null,dist=Infinity,near=Infinity,sweep=null,inside=Infinity;
    const reference={...p,heading:base};
    // Lead the bow, not just the centre of mass. Hysteresis holds the
    // chosen side until the entire beam has cleared the rock.
    const lead=p.speed*16;
    const sight=(brig?705:793)+lead;
    const watchTower=rock=>!brig&&rock.kind==='lighthouse';
    const turn=W.delta(base,p.heading),length=brig?121:181;
    for(const rock of rocks){
      const q=local(reference,rock),r=rock.r+hull;
      const along=hypot(q.x,q.z);
      near=min(near,along-r);
      // The bow sweeps out a wide arc when a new order arrives beside a
      // shoal. A ray along the final bearing alone misses the inside rock.
      // The current hold can expire below on this very tick. When handing
      // back from an evasive tack, check the same tower before the new
      // course can flip the chosen side and swing our bow into its base.
      // Carry the lookout's speed allowance into both dimensions of
      // the sweep. At full sail the helm takes several seconds to reverse.
      const extraRoom=watchTower(rock)?lead:0;
      if(abs(turn)>21&&along<length+r+205+extraRoom&&along<inside&&
        (rock!==a.rock||watchTower(rock))){
        const now=local(p,rock);
        const angle=W.delta(T.bearing(now.x,now.z),0);
        if(now.x> -length&&abs(now.z)<=length+r+119+extraRoom&&angle*turn>0&&abs(angle)<abs(turn)+39&&
          (abs(angle)<abs(turn)+12||abs(q.z)<r+75)){
          // A ship already swinging around the inside headland can clear it
          // with both ends of the hull. Reversing the wheel here can send the
          // watch out of the channel. Check the outer radius of the turning
          // capsule, then the outgoing ray. Keep the usual margin on both.
          const rate=(p.turnRate||0)*Math.sign(turn);
          const radius=rate>0?max(9,p.speed)*T.knot/(rate*rad):Infinity;
          const arcClear=rate>0&&abs(turn)>45&&
            hypot(now.x,now.z-Math.sign(turn)*radius)>hypot(length,radius)+r+73;
          if(!arcClear||q.x>=0&&abs(q.z)<=r+73){sweep=rock;inside=along}
        }
      }
      if(q.x<0||q.x>sight||abs(q.z)>r+73||q.x>=dist)continue;
      dist=q.x;best=rock;
    }
    if(!brig)state.nearest=near/T.metre;
    if(a.rock&&auto){
      const q=local({ ...p,heading:a.base },a.rock);
      const safe=(a.rock.r+hull+119);
      const sweepWidth=length+safe+(watchTower(a.rock)?lead:0);
      if(a.sweep?q.x< -length-80||abs(q.z)>sweepWidth:q.x< -95||abs(q.z)>safe){
        if(!brig){state.passed++;report(a.rock,'pastReef')}
        a.rock=null;
      }
    }
    if(!auto)a.rock=null;
    if(sweep&&auto&&!a.rock){
      const side=turn>0?-1:1,q=local(p,sweep);
      a.sweep=true;a.rock=sweep;a.base=p.heading;a.resume=base;a.side=side;
      a.course=norm(p.heading+side*clamp((sweep.r+hull+110-abs(q.z))*.23,0,41));
      if(!brig)report(a.rock,'reef');
    }else if(best&&auto&&!a.rock){
      const q=local(reference,best);
      const side=q.z>=0?-1:1;
      const angle=clamp(40-abs(q.z)*.075,27,42);
      const forecast=(w.source??w.world)+(w.veer||0);
      const opposite=W.polarSpeed(forecast-base+side*angle);
      const preferred=W.polarSpeed(forecast-base-side*angle);
      // Do not choose a shortcut that puts the vessel in irons.
      a.side=abs(q.z)<60&&preferred<.35&&opposite>.56?-side:side;
      a.base=base;a.resume=base;a.rock=best;a.sweep=false;
      a.course=norm(base+a.side*angle);
      if(!brig)report(a.rock,'reef');
    }
    if(!brig){
      state.avoiding=!!a.rock;
      state.hazard=a.rock||best;
      state.side=a.rock?a.side:0;
      state.distance=state.hazard?hypot(p.north-state.hazard.north,p.east-state.hazard.east)/T.metre:null;
      const lamp=state.hazard?.kind==='lighthouse',pier=state.hazard?.kind==='float';
      state.reason=state.avoiding?(pier?'绕开浮码头':lamp?'绕开灯塔':'自动绕礁')+' · '+(a.side<0?'左转':'右转'):state.hazard?(pier?'前方有浮码头':lamp?'前方有灯塔':'前方有礁石'):'';
    }else state.enemyAvoiding=!!a.rock;
    // A lee turn around a tower can lead straight into the wind.
    // Hold the chosen side until the sweep clears, even after the bank
    // gives the helm back to the lookout.
    if(brig&&a.rock&&(p.avoidingEdge||a.sweep)){
      const wind=(w.source??w.world)+(w.veer||0);
      if(abs(W.delta(a.course,wind))<45)return norm(wind+55*a.side);
    }
    return a.rock?a.course:base;
  }
  function guide(s,h,w,desired,locked=false){
    const auto=h.owner===7&&!h.engaged&&!locked&&!s.anchored&&s.targetSail>0;
    const previous=own.rock;
    const base=desired??(own.rock?own.resume:h.course);
    const turn=auto?api.boundary?.steer(s,base,w,'helm'):null;
    state.avoidingEdge=turn!=null;
    const heading=steer(s,turn??base,w,own,auto);
    return auto&&(previous||own.rock||state.avoidingEdge||desired!=null)?heading:desired;
  }
  function foe(p,desired,w){
    const turn=api.boundary?.steer(p,desired,w,'enemy');
    p.avoidingEdge=turn!=null;
    if(p.avoidingEdge)p.intent='避开水域边缘';
    return steer(p,turn??desired,w,enemyFor(p),true,true);
  }
  function separate(p,brig=false){
    const a=brig?enemyFor(p):own;
    let collision=false,impact=null;
    const geometry=root.DeckHarborGeometry,previous=a.previous;
    const lightHull=geometry?.lightHull?.(p,brig);
    if(geometry&&previous&&hypot(p.north-previous.north,p.east-previous.east)<1000){
      const turn=W.delta(p.heading,previous.heading),steps=Math.max(1,Math.ceil(hypot(p.north-previous.north,p.east-previous.east)/4),Math.ceil(abs(turn)/2));
      let last=previous;
      for(let i=1;i<=steps;i++){
        const q={north:previous.north+(p.north-previous.north)*i/steps,east:previous.east+(p.east-previous.east)*i/steps,heading:previous.heading+turn*i/steps};
        const hit=geometry.shipHits(q,0,lightHull)[0];
        if(hit?.startsWith('light-')||hit?.startsWith('float-')){
          // Clip a long sweep at first contact. On ordinary physics steps
          // keep the wheel moving and slide around the circular foundation
          // below, rather than locking the ship in its previous heading.
          if(steps>8)Object.assign(p,q);
          break;
        }
        if(hit){
          impact={speed:p.speed,side:1,x:310,rock:hit};Object.assign(p,last,{speed:0});collision=true;
          if(!brig&&!a.contact){state.contacts++;state.lastContact=hit;onSpeak(7,'shoal');}break;
        }last=q;
      }
    }
    for(const rock of reefs(p)){
      const fixedHull=(rock.kind==='lighthouse'||rock.kind==='float')&&!!lightHull;
      const l=fixedHull?lightHull[0]:brig?121:181,hull=fixedHull?lightHull[1]:brig?43:60;
      const q=local(p,rock),rx=q.x-clamp(q.x,-l,l),distance=hypot(rx,q.z);
      const r=hull+rock.r;
      if(distance>=r){
        // The separation sliver must not re-arm damage on a zero-length
        // simulation step while the bow still rests against the stones.
        if(fixedHull&&a.contact&&distance<r+.1)collision=true;
        continue;
      }
      const factor=distance>0?(r+.001)/distance-1:0;
      const step=distance>0?offset(p,-rx*factor,-q.z*factor):offset(p,0,-r-.001);
      if(!brig){
        const n=step.north-p.north,e=step.east-p.east;
        p.waveX+=n*cos(p.windTurn)+e*sin(p.windTurn);
        p.waveZ+=e*cos(p.windTurn)-n*sin(p.windTurn);
      }
      Object.assign(p,step);
      if(!a.contact){
        impact={speed:p.speed,side:q.z<0?-1:1,x:310+clamp(q.x,-l,l),rock:rock.id};
        p.speed*=.37;
        if(!brig){state.contacts++;state.lastContact=rock.id;report(rock,'shoal')}
      }
      collision=true;
    }
    a.contact=collision;
    a.previous={north:p.north,east:p.east,heading:p.heading};
    if(!brig)state.contact=collision;
    return impact;
  }
  const api={state,reset,rebase(){clear(own);state.avoiding=state.avoidingEdge=state.contact=false;state.hazard=null;},ahead,guide,foe,separate,reefs};
  return api;
}
const api={create,random};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckChannel=api;
})(typeof window==='undefined'?globalThis:window);
