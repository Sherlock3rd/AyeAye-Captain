// A travelling irregular wave field. Both the rendered mesh and the damage
// simulation use the same spectrum, nonlinear crest shape and triangle grid.
(function(root){
'use strict';
const {sin,cos,PI,max,min,abs,sqrt,fround}=Math;
const mean=-72;
// Still-water marks in hull coordinates. On the flagship the sea meets
// the dark joint above the lowest gilt strake. The cutter's deck is at
// -42 and the raider's lower gun ports extend to -48, so each needs its
// own freeboard. Never move the ocean relative to the islands.
function waterlineFor(id){return id==='cutter2'?-64:id==='raider'?-62:-52}
function liftFor(id){return mean-waterlineFor(id)}
const waterline=waterlineFor('nemesis'),hullLift=liftFor('nemesis');
const smooth=t=>(t=min(1,max(0,t)),t*t*(3-2*t));
// Filter the short, fast bands first, before the stretched grid becomes
// too sparse to represent them. The same weights go to the vertex shader.
function filter(x,z){
 const d=Math.hypot(x,z);
 if(d<=204)return near;
 return [1-.81*smooth((d-270)/1300),1-.98*smooth((d-245)/520),
  1-smooth((d-204)/235),1-smooth((d-205)/505)];
}
const near=Object.freeze([1,1,1,1]);
// Wavelength, propagation angle, amplitude, phase, extra storm energy.
const bands=[
  [583,  18,.45, .18, .77],[368,-31,.37,1.94,.9],[269, 58,.30,3.42,1.10],
  [191, -8,.27,5.61,1.06],[143,-67,.20, .97,1.16],[110,38,.17,4.14,1.12],
  [82,  -24,.12,2.01,1.22],[66,109,.10, .55,1.29],[48, 17,.066,4.84,1.42],
  [37, -47,.044,3.22,1.6],[29, 74,.03,5.88,1.7],
  [328,-88,.63,4.11,1.12],[224,-107,.42,1.2,1.14],[145,-78,.29,2,1.22],[81,-124,.13,3.5,1.2]
].map(([len,angle,a,p,r])=>{
  const k=2*PI/len,rad=angle*PI/180;
  return {x:fround(k*cos(rad)),z:fround(k*sin(rad)),omega:sqrt(46*k),a,p,r};
});
function stretch(v,span){return fround(v*span+1320*v**5+9000*v**17)}
// Keep the original waterline samples. At low angles a single outer quad
// used to span a whole swell, making its interpolated crest run backwards.
// Split only those outer intervals, on the common CPU / GPU grid.
function axis(n,span){
 const a=[stretch(-1,span)];
 for(let i=1;i<=n;i++){
  const lo=a[a.length-1],hi=stretch(2*i/n-1,span);
  const step=max(74,abs(hi+lo)*.0125);
  const parts=abs(hi+lo)<8300?Math.ceil((hi-lo)/step):1;
  for(let k=1;k<parts;k++)a.push(fround(lo+(hi-lo)*k/parts));
  a.push(hi);
 }
 return a;
}
const xs=axis(160,442),zs=axis(144,323),width=xs.length-1,depth=zs.length-1;
// Opposite rims of the arena can be over 22,000 units apart. Far wakes
// must interpolate the same outer triangles as the rendered water.
const extend=a=>[-400000,-30000,...a,30000,400000];
const ocean={xs,zs},arena={xs:extend(xs),zs:extend(zs)};
const axes=isArena=>isArena?arena:ocean;
const amplitude=r=>.84+7.5*r+12.5*r*r;
const cache=new WeakMap();
const time=s=>s.time+(s.seaTimeOffset||0);
function params(s){
  let c=cache.get(s);
  if(!c){c={data:new Float32Array(4*bands.length),front:new Float32Array(2)};cache.set(s,c)}
  const energy=s.roughness+(1-s.roughness)*(s.giantWeather?.swell||0);
  const t=time(s);
  if(c.t===t&&c.r===energy&&c.d===s.travel&&c.heading===s.heading&&
    c.wx===s.waveX&&c.wz===s.waveZ&&c.turn===s.windTurn&&c.cross===s.cross)return c;
  c.wx=s.waveX;c.wz=s.waveZ;c.turn=s.windTurn;c.cross=s.cross;
  c.heading=s.heading;
  const r=c.r=energy;
  c.t=t;c.d=s.travel;c.amp=amplitude(r);
  const rotation=(s.windTurn||0)-(s.heading||0)*PI/180,cs=cos(rotation),sn=sin(rotation);
  c.front[0]=(600-((s.packetTime||0)*98)%1200);
  c.front[1]=(s.packet||0)*smooth((600-abs(c.front[0]))/158);
  bands.forEach((b,i)=>{
    const j=i*4;
    c.data[j]=b.x*cs-b.z*sn;c.data[j+1]=b.z*cs+b.x*sn;
    c.data[j+2]=(b.omega*c.t+(s.waveX??c.d)*b.x+(s.waveZ||0)*b.z+b.p)%(PI*2);
    c.data[j+3]=b.a*(1+(b.r-1)*r)*(i<11?1:(s.cross||0));
  });
  return c;
}
// The wake rides on the same CPU triangles as the sea shader. The forward
// pressure wave peels off either side. The tail throws a second, narrower
// wake. Dives, surfacing and collisions leave free, radial wave fronts.
function displaced(w,x,z){
 if(!w)return 0;
 const dx=x-w.x,dz=z-w.z,along=dx*w.c+dz*w.s;
 let cross=dz*w.c-dx*w.s;
 let y=0;
 if(w.strength>0&&along<315&&along> -1010&&abs(cross)<630){
  const turn=min(1.35,max(0,(-along-54)/465));
  cross-=(w.curve||0)*turn*turn;
  const r=224-along,width=24+max(0,r)*.031;
  const d=(abs(cross)-27-.373*r-8*sin(.032*r+3.8*w.time))/width;
  const taper=smooth((r+63)/135)*smooth((1155-r)/690);
  const f=(cross-w.swing+26*sin(.026*along+4*w.time))/67;
  const tail=smooth((-along-185)/152)*smooth((910+along)/392);
  y=w.strength*(taper*(13*Math.exp(-d*d)-5*Math.exp(-.55*(d-1.6)**2)+
   4.8*Math.exp(-.65*(d-3.1)**2))+tail*Math.exp(-f*f)*(6+4*sin(.052*along+5*w.time)));
 }
 for(const a of w.rings){
  const d=(Math.hypot(x-a.x,z-a.z)-a.r)/(20+.042*a.r);
  if(abs(d)<5)y+=a.a*(Math.exp(-d*d)-.44*Math.exp(-.66*(d+1.62)**2));
 }
 return y;
}
function sample(s,x,z){
  const {amp,data,front,r}=params(s);
  const weight=filter(x,z);
  let h=0;
  for(let i=0;i<data.length;i+=4){
    const gain=weight[i<12||i===44||i===48?0:i<24||i===52?1:2];
    if(gain>0)h+=gain*data[i+3]*sin(data[i]*x+data[i+1]*z+data[i+2]);
  }
  // Stokes-like asymmetric crests, keeping troughs broad.
  const d=(x+.38*z-front[0])/46;
  const crest=front[1]?weight[3]*front[1]*(49*Math.exp(-d*d)-13*Math.exp(-.20*(d-1.7)**2)):0;
  let depression=0;
  if(s.vortex){
    const r=Math.hypot(x+310-s.vortex.x,z-s.vortex.z),curl=(r-262)/51;
    depression=s.vortex.amount*(6.5*Math.exp(-curl*curl)-12*Math.exp(-r*r/26000));
  }
  // Match the two travelling bow-impact crests in the sea vertex shader.
  const hit=s.ramPulse;
  if(hit){
    const d=Math.hypot(x-hit.x,z-hit.z)-hit.age*132,k=hit.power*Math.max(0,1-hit.age/2.6);
    depression+=k*(17*Math.exp(-d*d/620)-7*Math.exp(-((d+34)**2)/820)+6*Math.exp(-((d+70)**2)/530));
  }
  return amp*(h+.21*r*(h*h-.17))+crest+depression+(s.giantWake?displaced(s.giantWake,x,z):0);
}
function cell(array,v){
  let l=0,r=array.length-1;
  while(l+1<r){const mid=(l+r)>>>1;if(array[mid]<v)l=mid;else r=mid}
  return l;
}
// The plane's b-d diagonal runs from (x0,z1) to (x1,z0).
const vertex=(s,i,j)=>{
  const {xs,zs}=axes(s.arenaSea);
  return sample(s,xs[i],zs[j]);
};
function triangle(s,x,z,read){
  const {xs,zs}=axes(s.arenaSea);
  x-=310;
  const i=cell(xs,x),j=cell(zs,z),a=xs[i],b=xs[i+1],c=zs[j],d=zs[j+1];
  const u=(x-a)/(b-a),v=(z-c)/(d-c);
  return mean+(u+v<=1?
    read(s,i,j)*(1-u-v)+read(s,i+1,j)*u+read(s,i,j+1)*v:
    read(s,i+1,j+1)*(u+v-1)+read(s,i+1,j)*(1-v)+read(s,i,j+1)*(1-u));
}
function surface(s,x,z){return triangle(s,x,z,vertex)}
// Adjacent wake triangles sample many of the same ocean vertices. Reuse
// these heights only within one draw, including while the game is paused.
function sampler(){
  const values=new Float64Array(arena.xs.length*arena.zs.length),stamps=new Uint32Array(values.length);
  let frame=1;
  function read(s,i,j){
    const k=j*arena.xs.length+i;
    if(stamps[k]!==frame){stamps[k]=frame;values[k]=vertex(s,i,j);}
    return values[k];
  }
  return {begin(){if(++frame>0xffffffff){stamps.fill(0);frame=1;}},
    surface:(s,x,z)=>triangle(s,x,z,read)};
}
const api={width,depth,xs,zs,axes,mean,hullLift,waterline,waterlineFor,liftFor,filter,amplitude,time,params,sample,surface,sampler,displaced,count:bands.length};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.DeckWaves=api;
})(typeof window==='undefined'?globalThis:window);
