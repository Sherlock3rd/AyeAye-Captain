/* Waterline offsets are measured from the centre of rotation at x=310.
 * Cutter planking, the sea shader, bow spray and tracks share these stations. */
(function(root){
'use strict';
const {abs,max,min,round}=Math;
const stations=[[-108,20],[-94,30],[-68,35],[-34,37],[26,37],[57,34],[76,27],[93,17],[108,4],[112,0]];
function breadth(x){
 for(let i=1;i<stations.length;i++){
  const [a,u]=stations[i-1],[b,v]=stations[i];
  if(x<=b)return u+(v-u)*(x-a)/(b-a);
 }
 return 0;
}
function cutter(y){
 const draft=min(1,max(0,(-y-42)/49)),keel=draft*draft;
 const aft=-106+round(26*keel),bow=111-round(31*keel);
 function beam(x){
  if(x<aft||x>bow)return 0;
  return max(0,min(breadth(x)-21*keel,(bow-x)*.84+1,23+(x-aft)*.61-10*keel));
 }
 return {aft,bow,beam};
}
const raiderBeam=x=>max(1,min(40,(172-x)*.68,30+(x+157)*.23));
function raider(y){
 const d=max(0,(-y-45)/58)**2;
 return {aft:-157+d*45,bow:170-d*31,beam:x=>max(0,raiderBeam(x)-d*23)};
}
// Height from the quay surface to the open deck. Scale larger hulls
// about the same -50 pivot as the renderer. The cutter has its own deck.
function gangwayDrop(shipId){
 const sy=(root.DeckShips||require('./deck-ships.js')).byId(shipId)?.scale[1]??1;
 return (shipId==='cutter2'?46:5+50*(1-sy))-(root.DeckWaves||require('./deck-waves.js')).liftFor(shipId);
}
const profiles=new Map();
function profile(ship,foe=false){
 // A PvP contact has the exact same hull as the observer, regardless of
 // which captain is local. Patrols and the smaller encounter brig do not.
 const type=foe&&ship.kind!=='player'?'raider':ship.shipId||'nemesis';
 const sx=ship.shipScale?.[0]||1,sy=ship.shipScale?.[1]||1,sz=ship.shipScale?.[2]||1;
 const key=type==='raider'||type==='cutter2'?type:type+'-'+sx+'-'+sy+'-'+sz;
 if(profiles.has(key))return profiles.get(key);
 let water;
 const line=(root.DeckWaves||require('./deck-waves.js')).waterlineFor(type);
 if(type==='raider')water=raider(line);
 else if(type==='cutter2')water=cutter(line);
 else{
  const layer=root.StackShip.slice(-50+(line+50)/sy);
  water={aft:(layer.aft-310)*sx,bow:(layer.bow-310)*sx,beam:x=>layer.beam(310+x/sx)*sz};
 }
 const width=water.beam(0),length=water.bow-water.aft;
 const spec={...water,type,width,length,scale:length/356,stern:water.beam(water.aft+4),spacing:max(3.5,length/62)};
 profiles.set(key,spec);return spec;
}
// All layers read actual knots, including while coasting with furled sails.
// Keep headroom above cruise for a fast hull or a following gust.
function wakePower(speed){
 if(!(speed>0))return 0;
 const cruise=root.DeckMotion?.CRUISE??root.DeckTactics?.ownMax??require('./deck-motion.js').CRUISE;
 // Displaced water is subtle at steerage speed. Leave room for the bow
 // to pile up a much heavier crest between cruise and a full-sail run.
 const u=speed/cruise;
 return u<=1?u*(.5+.4*u):.9+.45*(1-Math.exp(-2.85*(u-1)));
}
function wash(ship){
 return wakePower(ship.speed)*(ship.wake??1)*max(0,1-3*(ship.sink||0));
}
// The still-water station is too narrow when a crest climbs the flared
// bow. Sample every course up to the deck, in *unscaled* model space.
// Horizontally the three hulls share a midships origin, x = 0.
function cutaway(){
 const T=root.THREE,capacity=13,width=512,rows=52;
 const shapes=[y=>root.StackShip.slice(y),cutter,raider],decks=[0,-42,-18];
 const data=new Uint8Array(width*rows*shapes.length);
 shapes.forEach((shape,i)=>{
  for(let j=0;j<rows;j++){
   const layer=shape(min(decks[i],-2*j));
   for(let k=0;k<width;k++){
    const x=k-width/2+(i===0?310:0);
    if(x>=layer.aft&&x<=layer.bow)data[(i*rows+j)*width+k]=round(4*layer.beam(x));
   }
  }
 });
 const atlas=new T.DataTexture(data,width,rows*shapes.length,T.RedFormat);
 atlas.needsUpdate=true;
 const uniforms={
  hullCount:{value:0},hullWidths:{value:atlas},
  deckEnds:{value:shapes.map((shape,i)=>{
   const {aft,bow}=shape(decks[i]),origin=i===0?310:0;
   return new T.Vector2(aft-origin,bow-origin);
  })},
  hullFrames:{value:Array.from({length:capacity},()=>new T.Matrix4())},
  hullBounds:{value:Array.from({length:capacity},()=>new T.Vector4())}
 };
 const shift=new T.Matrix4().makeTranslation(-310,0,0);
 function begin(){uniforms.hullCount.value=0;}
 function add(node,type){
  const i=uniforms.hullCount.value;
  if(!node||!node.visible||i>=capacity)return;
  const row=type==='raider'?2:type==='cutter2'?1:0;
  node.updateWorldMatrix(true,false);
  const frame=uniforms.hullFrames.value[i].copy(node.matrixWorld).invert();
  if(row!==2)frame.premultiply(shift);
  const e=node.matrixWorld.elements,mid=row===2?0:310;
  uniforms.hullBounds.value[i].set(e[12]+mid*e[0],e[14]+mid*e[2],row,decks[row]);
  uniforms.hullCount.value++;
 }
 // Interpolate world coordinates first. Discarding vertices alone lets a
 // large triangle bridge the ship and can open cracks outside the planks.
 const shader=`
  uniform int hullCount;
  uniform sampler2D hullWidths;
  uniform mat4 hullFrames[${capacity}];
  uniform vec4 hullBounds[${capacity}];
  float halfBeam(vec3 p,float row){
   float course=clamp(floor(.5-p.y*.5),0.,${rows-1}.);
   vec2 uv=vec2(floor(p.x+.5)+256.5,row*${rows}.+course+.5);
   return texture2D(hullWidths,uv/vec2(512.,${rows*shapes.length}.)).r*63.75;
  }
  bool inHull(vec3 w,float margin){
   for(int i=0;i<${capacity};i++){
    if(i>=hullCount)break;
    vec4 b=hullBounds[i];
    vec2 d=w.xz-b.xy;
    if(dot(d,d)>74000.)continue;
    vec3 p=(hullFrames[i]*vec4(w,1.)).xyz;
    if(abs(p.x)>242.||abs(p.z)>65.||p.y< -96.)continue;
    float r=halfBeam(p,b.z);
    // Below the rail, keep the wet intersection inside the thickness
    // of the planks. A rising crest must cover no part of the deck,
    // even the last tapered course where the beam is only one pixel.
    float edge=margin<0.?mix(margin,.75,smoothstep(b.w-5.,b.w-1.,p.y)):margin;
    if(r>0.&&abs(p.z)<r+edge)return true;
   }
   return false;
  }`;
 return {uniforms,shader,begin,add,capacity};
}
const api={profile,cutter,raider,raiderBeam,wakePower,wash,gangwayDrop,cutaway};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckWaterline=api;
})(typeof window==='undefined'?globalThis:window);
