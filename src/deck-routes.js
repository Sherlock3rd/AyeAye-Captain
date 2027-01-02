/* Ship-local positions: x along the keel, y down through the decks, z athwartships. */
(function (root) {
'use strict';
const DECKS = [
  {y:198, min:91, max:509, halfWidth:29, name:'露天甲板'},
  {y:238, min:116, max:490, halfWidth:26, name:'生活甲板'},
  {y:278, min:144, max:455, halfWidth:22, name:'底舱'}
].map(d => ({...d, minZ:-d.halfWidth, maxZ:d.halfWidth}));
// The raised helm is shared by the captain and helmsman. Keep the three interior
// levels and the four public stairs unchanged for the existing ship renderer.
DECKS[-1] = {y:159.25, min:91, max:138, halfWidth:28, minZ:-28, maxZ:28, name:'舵楼'};
const STAIRS = [
  [{x:210,y:198}, {x:184,y:238}],
  [{x:392,y:198}, {x:418,y:238}],
  [{x:184,y:238}, {x:210,y:278}],
  [{x:418,y:238}, {x:392,y:278}]
].map(pair => pair.map(p => ({...p, z:16})));
const stairEnds = STAIRS.map(pair => pair.map(p =>
  ({...p,deck:DECKS.findIndex(d => d.y === p.y)})));
const distance = (a,b) => Math.hypot(a.x-b.x, a.y-b.y, a.z-b.z);
const point = (deck,x,z=0) => ({x, y:DECKS[deck].y, z, deck});
stairEnds.push([point(-1,139,16),point(0,171,16)]);
const flightAt = c => stairEnds.find(([a,b]) =>
  distance(a,c) + distance(c,b) <= distance(a,b) + 1e-6);
const GAP = 16;
const WALK = 44;
// Forward half of the main deck, clear of the mainmast (286), gangway
// (310) and hatch (392). Bars, crew berths, picker and drum share this origin.
const anchorCenter=Object.freeze({x:352,z:0});
function aroundCapstan(at,steps){
  const result=[];
  for(const to of steps){
    const x=anchorCenter.x,r=9;
    if(at.deck===0&&to.deck===0&&at.y===198&&to.y===198){
      if(at.z===to.z&&Math.abs(at.z)<r&&Math.min(at.x,to.x)<x+r&&Math.max(at.x,to.x)>x-r){
        const dir=Math.sign(to.x-at.x),enter=x-dir*20,leave=x+dir*20;
        result.push(point(0,enter,at.z),point(0,enter,-22),point(0,leave,-22),point(0,leave,to.z));
      }else if(at.x===to.x&&Math.abs(at.x-x)<r&&Math.min(at.z,to.z)<r&&Math.max(at.z,to.z)>-r){
        const side=at.x<x?x-20:x+20;
        result.push(point(0,side,at.z),point(0,side,to.z));
      }
    }
    result.push(to);at=to;
  }
  return result;
}

// Each lead has a fixed drum near the rail and an inboard working position.
// +Z is starboard. Both sides stay clear of the companionways and mast steps.
const braces=Object.freeze([['aft','后桅',229],['main','主桅',266],['fore','前桅',362]]
  .flatMap(([id,name,x])=>[-1,1].map(side=>Object.freeze({
    id,name,deck:0,side,x,z:side*24,drumX:x,drumZ:side*38
  }))));

// The approach, ladder and landing share ship coordinates. Climb on the
// aft side, clear of the turning yards, then step onto the platform.
function lookout(x,height){
  const rungs=Math.round(height/4.5),ladderX=x-16;
  const rail=4.6;
  // Flare the top of the ladder so a hat can pass between the uprights.
  // The grips lean aft as they widen, keeping them within arm's reach.
  const flare=y=>Math.max(0,Math.min(1,(y-height+8)/8));
  const railAt=y=>rail+4.15*flare(y);
  const railX=y=>ladderX-2.1*flare(y);
  return Object.freeze({x,height,z:-10,ladderX,footX:ladderX-6.2,rail,railAt,railX,rungs,pitch:height/rungs});
}
const lookouts=Object.freeze({main:lookout(286,241),fore:lookout(429,195)});

// Recess between the outer helm stair stringer (z=24) and the shrouds.
// A pianist walks past the stool, turns sideways and sits back. The same
// waypoints in reverse keep an interrupted trip out of the stool and steps.
const piano=Object.freeze({deck:0,x:162,z:34.1});
const landing=176.7,sideLane=33.13,stand=161.5;
const pianoLanding=p=>p.deck===0&&p.x===landing&&p.z>0&&p.z<sideLane;
const byPiano=p=>p.deck===0&&p.z>=sideLane-1e-6&&p.x<=landing+.01&&p.x>=stand-.01;
function pianoSeat(p){
  if(!byPiano(p)||p.z<piano.z-1e-6)return 0;
  const t=Math.max(0,Math.min(1,(p.x-stand)/(piano.x-stand)));
  return t*t*(3-2*t);
}
// The bench runs athwartships. Park it outboard while passing alongside,
// then bring it under the player's hips during the final half-step.
function pianoSlide(p){
  if(!byPiano(p))return 0;
  const f=Math.min(1,(landing-p.x)/5,1-pianoSeat(p));
  return f*f*(3-2*f);
}
function pianoExit(p){
  const steps=[];
  if(p.z>sideLane){
    if(p.x>stand)steps.push(point(0,stand,piano.z));
    steps.push(point(0,stand,sideLane));
  }
  if(p.x<landing)steps.push(point(0,landing,sideLane));
  steps.push(point(0,landing));
  return steps;
}
// Move along x only on the central aisle. Repeated orders on a stair approach
// may continue straight to the landing instead of turning back to the aisle.
function acrossDeck(at,to,capstan=false) {
  if(byPiano(at)){
    const back=pianoExit(at);
    return [...back,...acrossDeck(back.at(-1),to,capstan)];
  }
  if(byPiano(to)){
    const path=pianoExit(to).reverse();
    return [...acrossDeck(at,path[0],capstan),...path.slice(1),to];
  }
  const inside=p=>privateRoom(p.deck,p.x,p.z);
  if(inside(at)&&!inside(to))return [point(0,134,0),point(0,145,0),...acrossDeck(point(0,145,0),to,capstan)];
  if(!inside(at)&&inside(to))return [...acrossDeck(at,point(0,145,0),capstan),point(0,134,0),to];
  if (at.x === to.x) return at.z === to.z ? [] : capstan?aroundCapstan(at,[to]):[to];
  const steps = [];
  const near=p=>capstan&&p.deck===0&&Math.abs(p.x-anchorCenter.x)<12;
  const startX=near(at)?anchorCenter.x+(to.x<anchorCenter.x?-20:20):at.x;
  const endX=near(to)?anchorCenter.x+(at.x<anchorCenter.x?-20:20):to.x;
  if(startX!==at.x)steps.push(point(at.deck,startX,at.z));
  if(at.z)steps.push(point(at.deck,startX));
  if(to.z||endX!==to.x)steps.push(point(to.deck,endX));
  if(endX!==to.x)steps.push(point(to.deck,endX,to.z));
  steps.push(to);
  return capstan?aroundCapstan(at,steps):steps;
}

// A new order partway up a ladder can continue or reverse on the same steps.
function route(from, destination,capstan=false) {
  let best = Infinity, result = [];
  function visit(at, path) {
    if (at.deck === destination.deck) {
      const candidate = [...path,...acrossDeck(at,destination,capstan)];
      let cost = 0, prev = from;
      for (const p of candidate) {
        cost += distance(prev,p);
        prev = p;
      }
      if (cost < best - 1e-6 || (Math.abs(cost-best) < 1e-6 && candidate.length < result.length)) {
        best = cost;
        result = candidate;
      }
      return;
    }
    const down = at.deck < destination.deck;
    for (const [top,bottom] of stairEnds) {
      const [enter,exit] = down ? [top,bottom] : [bottom,top];
      if (enter.deck !== at.deck) continue;
      visit(exit,[...path,...acrossDeck(at,enter,capstan),exit]);
    }
  }
  if (from.y === DECKS[from.deck].y) {
    visit(from,[]);
  } else {
    for (const end of flightAt(from)) visit(end,[end]);
  }
  return result;
}

// Patrol endpoints are [x,z], with a staggered initial wait in seconds.
const watches = [
  {deck:0, home:[148,0],   away:[184,18],  wait:0},
  {deck:2, home:[255,-14], away:[298,14],  wait:0.8},
  {deck:1, home:[262,16],  away:[220,-16], wait:0},
  {deck:1, home:[445,-16], away:[395,15],  wait:2.2},
  {deck:2, home:[356,14],  away:[405,-14], wait:1.4},
  {deck:0, home:[460,0],   away:[412,-18], wait:0.4},
  null,null,
  {deck:2,home:[209,-5],away:[166,11],wait:1.3},
  {deck:0,home:[306,-21],away:[178,-12],wait:2.7},
  {deck:0,home:[344,23],away:[359,-22],wait:1.8},
  {deck:0,home:[489,11],away:[430,20],wait:3.1},
  {deck:2,home:[398,6],away:[320,6],wait:.7},
  {deck:0,home:[225,-18],away:[336,7],wait:2.2},
  {deck:1,home:[334,11],away:[284,-10],wait:.3},
  {deck:1,home:[160,6],away:[238,6],wait:1.7}
];
const privateRoom=(deck,x,z)=>deck===0&&x<140;
function create(roster, clearance,{capstan=false,stations={}}={}) {
  let captain = null, helmsman = null, steered = false;
  // Optional bounds already account for a person's radius and include z=0.
  function reachable(deck,x,z) {
    const d = DECKS[deck];
    if(capstan&&deck===0&&Math.abs(x-anchorCenter.x)<9&&Math.abs(z)<13)z=(z>0?1:-1)*13;
    // The cabin front wall has a single centerline doorway.
    if(deck===0&&x>=136&&x<=142)return point(deck,x,Math.max(-5,Math.min(5,z)));
    const [lo,hi] = clearance?.(deck,x) ?? [d.minZ,d.maxZ];
    // Keep the two deck openings clear. Only explicit stair segments enter.
    const opening = deck < 2 && ((x>=179 && x<=215) || (x>=387 && x<=423));
    const helmSteps = captain && deck === 0 && x>=140 && x<=171;
    const limit = opening ? 3 : helmSteps ? 6 : d.maxZ;
    return point(deck,x,Math.max(d.minZ,lo,Math.min(limit,hi,z)));
  }
  function watchkeeper({id,name,role,color,aim,trait,persona}) {
    const {deck,home,away} = watches[id];
    const dir = Math.sign(away[0]-home[0]);
    return {id,name,role,color,aim,trait,persona,...reachable(deck,...home), dir, dx:dir, dz:0,
      moving:false, climbing:false, ordered:false, path:[]};
  }
  const crew=roster.map(watchkeeper);
  const duty = new Map(crew.map(c => [c,{wait:watches[c.id].wait, away:false}]));
  function enlist(watch){
    for(const person of watch){
      if(crew[person.id])continue;
      if(person.id!==crew.length||!watches[person.id])throw Error('船员编号须与值班表一致');
      const c=watchkeeper(person);
      crew.push(c);duty.set(c,{wait:watches[c.id].wait,away:false});
    }
  }

  function addCaptain() {
    if (captain) return captain;
    captain = {id:6, name:'船长', role:'captain', color:'#ffd46a',
      ...reachable(0,244,8), dir:1, dx:1, dz:0, moving:false, climbing:false,
      ordered:true, path:[]};
    crew.push(captain);
    return captain;
  }

  function addHelmsman(x=118,z=-22) {
    if (helmsman) return helmsman;
    if (!captain) addCaptain();
    helmsman = {id:7,name:'吉布斯',role:'helmsman',color:'#88deda',...point(-1,x,z),
      dir:1,dx:1,dz:0,moving:false,climbing:false,ordered:true,path:[]};
    crew.push(helmsman);
    return helmsman;
  }

  // Reserve resting positions, allowing people to pass each other in transit.
  function destination(c,deck,x,z) {
    if(c.id!==6&&privateRoom(deck,x,z))return null;
    const {min,max} = DECKS[deck];
    x = Math.min(max, Math.max(min,x));
    // The two watchkeepers exchange the same spot via the helm controller.
    const taken = crew.filter(p => !p.dead && !p.ashore && !p.overboard && p !== c && !(deck===-1 && p===helmsman)).map(p => p.path.at(-1) || p)
      .filter(p => p.deck === deck);
    const target = reachable(deck,x,z);
    const free = p => (c.id===6||!privateRoom(p.deck,p.x,p.z)) && taken.every(other => distance(p,other) >= GAP-1e-6);
    if (free(target)) return target;
    const alternatives = [min,max,...taken.flatMap(p => [p.x-GAP,p.x+GAP])]
      .filter(n => n >= min && n <= max)
      .map(n => reachable(deck,n,z)).filter(free);
    alternatives.sort((a,b) => distance(a,target) - distance(b,target));
    return alternatives[0];
  }

  function facing(c) {
    const next = c.path[0];
    c.moving = !!next;
    c.climbing = !!next && next.y !== c.y;
    if (next) {
      c.dx = Math.sign(next.x-c.x);
      c.dz = Math.sign(next.z-c.z);
      if (c.dx) c.dir = c.dx;
    }
  }

  function send(c,deck,x,z) {
    const target = destination(c,deck,x,z);
    if(!target)return null;
    c.path = route(c,target,capstan);
    facing(c);
    return target;
  }

  // Only the helm watch may move the mate. Ordinary orders and the
  // emergency dispatcher cannot reassign him in the middle of a handover.
  function postMate(deck,x,z){
    const p=reachable(deck,x,z);
    helmsman.path=route(helmsman,p,capstan);
    facing(helmsman);
    return p;
  }

  function order(id,deck,x,z=0,options={}) {
    const c = crew.find(p => p.id === id);
    if (!c || c.dead || c===helmsman || c.overboard || !Number.isInteger(deck) || !DECKS[deck] || (deck < 0 && c !== captain) ||
        !Number.isFinite(x) || !Number.isFinite(z)) return null;
    // The wall instruments stand just outside the normal mast exclusion.
    // Keep the ordinary aisle and cabin rules for every other destination.
    if(c.recital||options.recital){
      const station=stations[c.recital];
      if(!station||!options.recital||!options.autonomous||station.deck!==deck||station.x!==x||station.z!==z)return null;
      const target=point(deck,x,z);
      c.ordered=true;c.autonomousOrder=true;
      c.path=route(c,target,capstan);facing(c);return target;
    }
    if(c.id!==6&&privateRoom(deck,x,z))return null;
    if (c === captain) {steered = false;if(!options.autonomous)c.inputSerial=(c.inputSerial||0)+1;}
    c.ordered = true;c.autonomousOrder=!!options.autonomous;
    // The cutter helm and rail share one open deck. Going via the flagship's
    // cabin and stairs would take the captain back through the wheel.
    if(options.cutterRail&&c===captain&&deck===0&&c.deck===-1){
      // Only the flagship has a ladder opening at x=210. The cutter
      // renderer applies the actual hull clearance at the rail.
      const target=point(deck,x,z);
      c.deck=deck;c.y=target.y;
      c.path=[point(deck,135,0),point(deck,179,6),target];
      facing(c);return target;
    }
    if(options.berth){const target=reachable(deck,x,z);c.path=route(c,target,capstan);facing(c);return target;}
    return send(c,deck,x,z);
  }

  // On a flight, up/down refer to its two ends even after the deck label
  // switches halfway. From the floor, choose the nearest usable entrance.
  function takeStair(delta,id=6) {
    const c = crew.find(p => p.id === id);
    if (!c || c===helmsman || (delta !== 1 && delta !== -1)) return null;
    if(c===captain)c.inputSerial=(c.inputSerial||0)+1;
    const between = c.y !== DECKS[c.deck].y;
    const down = delta === 1, entry = down ? 0 : 1;
    let flight;
    if (between) flight = flightAt(c);
    else {
      const next = c.deck + delta;
      if (!DECKS[next] || (next < 0 && c !== captain)) return null;
      const entrances = stairEnds.filter(pair => pair[entry].deck === c.deck);
      entrances.sort((a,b) => Math.abs(a[entry].x-c.x) - Math.abs(b[entry].x-c.x));
      flight = entrances[0];
    }
    const exit = flight[1-entry];
    const target = destination(c,exit.deck,exit.deck === -1 ? 116 : exit.x,0);
    const approach = between ? [] : acrossDeck(c,flight[entry],capstan);
    c.path = [...approach,exit,...acrossDeck(exit,target,capstan)];
    c.ordered = true;c.autonomousOrder=false;
    if (c === captain) steered = false;
    facing(c);
    return target;
  }

  // A landing may be outside normal walking bounds. Walk out of the opening
  // before returning control instead of snapping to the closest floor.
  function finishFlight() {
    const c = captain, d = DECKS[c.deck];
    const between = c.y !== d.y;
    if (!between && c.x>=d.min && c.x<=d.max && reachable(c.deck,c.x,c.z).z === c.z)
      return null;
    const end = between ? c.path[0] : c, floor = DECKS[end.deck];
    const safe = point(end.deck, Math.max(floor.min,Math.min(floor.max,end.x)));
    c.path = [...(between ? [end] : []),...acrossDeck(end,safe,capstan)];
    facing(c);
    return safe;
  }

  // Steering is integrated here, once per input frame. The simulation tick
  // handles only queued paths. Zero input leaves a click-to-move path intact.
  function steer(dx,dz,dt) {
    const c = captain;
    if (!c || c.ashore) return 'absent';
    const norm = Math.hypot(dx,dz);
    if (!Number.isFinite(norm) || !norm || !Number.isFinite(dt) || dt<=0) {
      if (!c.path.length) c.moving = false;
      steered = false;
      return 'idle';
    }
    c.inputSerial=(c.inputSerial||0)+1;
    if (finishFlight()) return 'stairs';
    c.path = [];
    c.climbing = false;
    steered = true;
    const d = DECKS[c.deck], x0 = c.x, z0 = c.z;
    // Resolve the two axes in small steps so a long frame cannot tunnel
    // through narrow stair openings, and diagonal input slides along a wall.
    const pace=sim.roomPace,limit=d.max-d.min+d.maxZ-d.minZ;
    const travel=Math.min(WALK*dt*(sim.rush?.pace??1),limit),steps=pace?limit:Math.ceil(travel);
    const fixed=travel/(steps*Math.max(1,norm));
    let left=travel;
    for(let i=0;i<steps;i++){
      const gain=pace?pace(c.deck,c.x+Math.sign(dx)*1e-8):1;
      const stride=Math.min(1,gain*left);
      const scale=pace?stride/Math.max(1,norm):fixed;
      const x=Math.max(d.min,Math.min(d.max,c.x+dx*scale));
      if(reachable(c.deck,x,c.z).z===c.z)c.x=x;
      c.z=reachable(c.deck,c.x,c.z+dz*scale).z;
      if(pace){
        left-=stride/gain;
        if(left<=1e-9)break;
      }
    }
    const length = Math.hypot(c.x-x0,c.z-z0);
    c.moving = length > 1e-8;
    if (!c.moving) return 'blocked';
    c.dx = (c.x-x0)/length;
    c.dz = (c.z-z0)/length;
    if (c.dx) c.dir = Math.sign(c.dx);
    return 'moving';
  }

  function release(id) {
    const c = crew.find(p => p.id === id);
    if (!c || c.dead || c===helmsman || c.overboard || c.aerialReturn) return;
    if (c === captain) {
      steered = false;
      const exit = finishFlight();
      if (exit) return exit;
      c.path = [];
      facing(c);
      return point(c.deck,c.x,c.z);
    }
    c.ordered = false;c.autonomousOrder=false;
    duty.set(c,{wait:1,away:false});
    const {deck,home} = watches[id];
    return send(c,deck,...home);
  }

  function update(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    for (const c of crew) {
      if(c.dead||c.ashore||c.overboard||c.aerialReturn){c.moving=false;continue;}
      if(c===helmsman&&!c.path.length)continue; // Short steps at the wheel belong to DeckHelm.
      if (c === captain && !c.path.length) {
        if (!steered) c.moving = false;
        steered = false;
        continue;
      }
      const watch = duty.get(c);
      let left = dt;
      while (left > 0) {
        if (!c.moving) {
          if (c.ordered) break;
          if (watch.wait > left) { watch.wait -= left; break; }
          left -= watch.wait;
          watch.wait = 1.6 + 0.35*c.id;
          watch.away = !watch.away;
          const {deck,home,away} = watches[c.id];
          send(c,deck,...(watch.away ? away : home));
          if (!c.moving) continue;
        }
        let to=c.path[0],speed=c.ordered?WALK:26;
        if(c.deck===0&&c.x===landing&&to.x===landing&&c.z!==to.z)speed=21;
        if(byPiano(c)&&byPiano(to)){
          if(c.z>sideLane&&to.z>sideLane)speed=.95;
          else if(c.z!==to.z)speed=2.75;
          else speed=16;
        }
        const pace=sim.roomPace;
        if(pace){
          if(c.y!==to.y){
            // Both halves of the flight belong to the stairwell, even
            // as the displayed deck changes at the midpoint.
            speed*=Math.min(c.y,to.y)<DECKS[0].y?pace(-1,139):pace(1,c.x);
          }else{
            // Split at the next doorway without changing a queued order.
            // A long frame can cross several differently fitted rooms.
            let end=to.x;
            for(const x of pace.cuts?.[c.deck]||[]){
              if(c.x<x&&x<end||c.x>x&&x>end)end=x;
            }
            speed*=pace(c.deck,(c.x+end)/2);
            if(end!==to.x)to={...to,x:end,z:c.z+(to.z-c.z)*(end-c.x)/(to.x-c.x)};
          }
        }
        speed*=sim.rush?.pace??1;
        const span = distance(c,to);
        if (span <= speed * left + 1e-8) {
          left -= span / speed;
          c.x = to.x; c.y = to.y; c.z = to.z; c.deck = to.deck;
          if(to===c.path[0]){c.path.shift();facing(c);}
        } else {
          const fraction = speed * left / span;
          c.x += (to.x-c.x)*fraction;
          c.y += (to.y-c.y)*fraction;
          c.z += (to.z-c.z)*fraction;
          if (Math.abs(c.y-to.y) < Math.abs(c.y-DECKS[c.deck].y)) c.deck = to.deck;
          break;
        }
      }
    }
  }
  const sim={crew,byPiano,pianoLanding,order,release,update,addCaptain,addHelmsman,postMate,enlist,steer,takeStair};
  return sim;
}
const api = {create,DECKS,STAIRS,privateRoom,route,anchorCenter,braces,lookouts,piano,byPiano,pianoLanding,pianoSeat,pianoSlide};
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.DeckRoutes = api;
})(typeof window !== 'undefined' ? window : globalThis);
