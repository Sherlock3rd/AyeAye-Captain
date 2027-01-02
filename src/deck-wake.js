/* Sample the water displaced at the stern in chart coordinates. Each
 * station keeps the speed and bearing at which the ship passed it. */
window.DeckWake=function(scene){
 const grid=DeckWaves.sampler();
 const surface=(s,x,z)=>s.foamSurface?s.foamSurface(x,z):grid.surface(s,x,z);
 const T=THREE,{sin,cos,max,min,hypot,abs,PI}=Math,rad=PI/180;
 const cutaway=DeckWaterline.cutaway();
 const lifetime=12,limit=100,vessels=cutaway.capacity;
 const coast=5.6,run=7.25;
 const duration=speed=>min(lifetime,coast+run*speed);
 // A single continuous cross-section from the outer wash on one side,
 // over both crests and the churned channel, to the other side.
 const divisions=12,stride=divisions+1,capacity=vessels*(limit+1)*stride;
 const position=new Float32Array(capacity*3),water=new Float32Array(capacity*4);
 const geometry=new T.BufferGeometry(),tracks=new Map();
 const xyz=new T.BufferAttribute(position,3),sample=new T.BufferAttribute(water,4);
 const faces=new T.BufferAttribute(new Uint16Array(vessels*limit*divisions*6),1);
 for(const a of [xyz,sample,faces])a.setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('position',xyz);geometry.setAttribute('water',sample);geometry.setIndex(faces);
 const vertexShader=`
    attribute vec4 water;
    varying vec4 trail;
    varying vec3 waterPoint;
    void main(){
     trail=water;
     waterPoint=position;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`;
 const shared=`
    ${cutaway.shader}
    varying vec3 waterPoint;
    varying vec4 trail;
    uniform float time,light;
    float rand(vec2 p){
     vec3 p3=fract(p.xyx*vec3(.1031,.103,.0973));
     p3+=dot(p3,p3.yzx+33.33);
     return fract((p3.x+p3.y)*p3.z);
    }
    float noise(vec2 p){
     vec2 k=floor(p),w=fract(p);w=w*w*(3.-2.*w);
     return mix(mix(rand(k),rand(k+vec2(1,0)),w.x),mix(rand(k+vec2(0,1)),rand(k+1.),w.x),w.y);
    }`;
 const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,depthTest:true,
  uniforms:{...cutaway.uniforms,time:{value:0},light:{value:1}},vertexShader,fragmentShader:shared+`
    void main(){
     if(inHull(waterPoint,1.5))discard;
     // Texture coordinates are carried by the water. The small time terms
     // break up bubbles in place rather than scrolling a stripe after the ship.
     float u=trail.x,along=trail.y,drive=trail.z,age=trail.w;
     float life=min(${lifetime.toFixed(1)},${coast}+${run}*drive);
     float fade=1.-smoothstep(.14*life,life,age);
     if(fade<=0.)discard;
     vec2 uv=vec2(along*.044,u*3.45);
     float swell=noise(uv*.74+vec2(.13,-.23)*time);
     // A launch from rest or a break in the track has no older samples.
     // Dissolve the first edge into the water instead of drawing a cap.
     fade*=smoothstep(0.,18.+22.*swell,along);
     vec2 p=uv+vec2(.78,-1.14)*(swell-.5);
     float grains=noise(p*2.35+vec2(.29,.08)*time);
     // Keep the fine bubbles small as the older shoulders fan out.
     float flecks=noise(p*vec2(6.1,5.4+age*drive)-vec2(.11,.28)*time);
     float lace=.31*swell+.40*grains+.29*flecks;
     float r=abs(u+.21*(swell-.5)+.102*(grains-.5));
     float sea=sin(along*.075+6.*r*r+1.7*swell+age*2.1);
     float d=r-.94+.055*sea+.12*(grains-.5);
     float slow=1.-smoothstep(0.,.72,drive);
     float lip=1.-smoothstep(.025,.26+.105*slow,abs(d));
     float body=1.-smoothstep(.58,1.27,r);
     float head=exp(-age*.64);
     float churn=body*(.18+.86*head)*(.56+.44*drive);
     // Short transverse ripples in the trough, with broken crests on the
     // shoulders. Leave strips of clear water between the foam islands.
     float ribs=smoothstep(.34,.94,sea)*body*(.55+.45*head);
     float keel=(1.-smoothstep(.04,.32,r))*(.24+.31*head);
     float energy=lip*(.76+.24*swell)+churn+.48*ribs+keel;
     float foam=lace+.15*min(1.3,energy)+.06*lip+.055*ribs+(.025+.055*slow)*head-.14*(1.-fade);
     float white=smoothstep(.54,.84,foam);
     float laceRim=1.-smoothstep(.006,.033,abs(foam-.662));
     // At steerage speed keep two short, broken curls visible beside
     // the rudder. Their length still comes from the real distance sailed.
     float curls=slow*lip*smoothstep(.27,.60,lace+.08*ribs)*(.81+.19*head);
     float froth=min(1.,white+.48*laceRim+.77*curls);
     vec3 water=mix(vec3(.035,.33,.41),vec3(.27,.81,.83),.25+.43*lace+.27*ribs);
     vec3 tint=mix(water,vec3(.93,1.,.99),froth);
     float alpha=pow(drive,.72)*(1.36-.26*drive)*fade*(.68+.32*fade)*min(1.,energy)*(.39+.61*froth);
     float cap=(1.-exp(-13.*drive))*lip*(.25+.75*froth)*sqrt(fade);
     gl_FragColor=vec4(tint*light,min(.98,max(alpha*(1.+.82*slow),cap)));
    }`});
 const mesh=new T.Mesh(geometry,mat);
 mesh.name='All-vessel bow wash and trailing foam';mesh.renderOrder=1;mesh.frustumCulled=false;scene.add(mesh);

 // A short, curling sheet at the bow. Unlike the old stern foam it moves
 // with the hull, but both its edges sample the displaced water locally.
 const rows=18,columns=5,slots=vessels*2*(rows+1)*(columns+1);
 const skin=new T.BufferGeometry(),lip=new T.BufferAttribute(new Float32Array(slots*3),3);
 const depth=new T.BufferAttribute(new Float32Array(slots*4),4),indices=[];
 skin.setAttribute('position',lip.setUsage(T.DynamicDrawUsage));
 skin.setAttribute('water',depth.setUsage(T.DynamicDrawUsage));
 for(let sheet=0;sheet<vessels*2;sheet++)for(let j=0;j<rows;j++)for(let k=0;k<columns;k++){
  const a=(sheet*(rows+1)+j)*(columns+1)+k,b=a+columns+1;
  indices.push(a,b,b+1,a,b+1,a+1);
 }
 skin.setIndex(indices);
 const breaker=new T.Mesh(skin,new T.ShaderMaterial({
  side:T.DoubleSide,transparent:true,depthTest:true,depthWrite:false,
  uniforms:mat.uniforms,vertexShader:mat.vertexShader,
  fragmentShader:shared+`
   void main(){
    if(inHull(waterPoint,1.5))discard;
    float u=trail.x,v=trail.y;
    // The foam passes the hull at the same rate as the water beneath it.
    float f=noise(vec2(trail.w*.087,4.*v-.48*time));
    float speck=noise(vec2(trail.w*.36,17.*v-.86*time));
    float crest=1.-smoothstep(.026,.22,abs(v-.43+.38*(f-.5)+.1*(speck-.5)));
    float shape=(1.-smoothstep(.48,1.,u+.24*(f-.5)))*(1.-smoothstep(.76,1.,v));
    float white=smoothstep(.44,.73,speck*.47+f*.42+crest*.37-.145*u);
    vec3 c=mix(vec3(.13,.67,.72),vec3(1.,1.,.96),white);
    gl_FragColor=vec4(c*light,shape*min(1.,pow(trail.z,.75)*(.32+white*.73+.24*crest)));
   }`
 }));
 breaker.name='Waterline · curling bow sheets';breaker.frustumCulled=false;breaker.renderOrder=2;scene.add(breaker);
 let sheets=0;
 // For vessels without an odometer integrate their centre positions.
 // A change of speed or heading alone must not slide old foam along the hull.
 function flow(ship,id){
  if(Number.isFinite(ship.travel))return ship.travel;
  const prev=tracks.get(id)?.at(-1);
  return prev?prev.travel+hypot(ship.north-prev.centerNorth,ship.east-prev.centerEast):0;
 }
 function bowWash(s,ship,own,id){
  const power=DeckWaterline.wash(ship);
  if(power<=.045)return;
  const water=DeckWaterline.profile(ship,!own),advance=flow(ship,id);
  const a=(ship.heading-s.heading)*rad,c=cos(a),sn=sin(a);
  const n=ship.north-s.north,e=ship.east-s.east,b=s.heading*rad;
  const cx=310+n*cos(b)+e*sin(b),cz=e*cos(b)-n*sin(b);
  const size=water.scale,wind=sin((s.wind?.bearing??0)*rad-a),rough=s.roughness;
  const contact=surface(s,cx+water.bow*c,cz+water.bow*sn)+72-(ship.heave??ship.pose?.heave??0)-water.bow*sin(ship.pitch??ship.pose?.pitch??0);
  for(const side of [-1,1]){
   const load=rough*(.4+min(1,max(0,.46+contact/25)))*(1-side*wind*.28);
   const run=(66+147*power+32*load)*size;
   for(let j=0;j<=rows;j++){
    const u=j/rows,drift=u*run-advance,pulse=.09*sin(.11*drift+side)+.04*cos(.23*drift);
    const x=water.bow+(3+power*8)*size-u*run,r=water.beam(x);
    const span=size*(11+power*48+load*20)*(.38+.88*sin(PI*u*.92))*(1+pulse);
    const z=side*(r+u*size*(8+56*power));
    const X=cx+c*x-sn*z,Z=cz+sn*x+c*z;
    for(let k=0;k<=columns;k++){
     const v=k/columns,d=span*v*side,xw=X-sn*d,zw=Z+c*d;
     const h=power*(14+8*power+18*load)*size*(.89+pulse)*sin(PI*v)*sin(PI*u)**.48*(1.4-u);
     const index=(sheets*(rows+1)+j)*(columns+1)+k;
     lip.setXYZ(index,xw,surface(s,xw,zw)+1.03+h,zw);
     depth.setXYZW(index,u,v,power,drift+side*100);
    }
   }
   sheets++;
  }
 }
 // The first few seconds of a fast run push the two shoulders apart.
 // A slower boat disturbs a smaller patch for less time at the same age.
 function spread(q,age){
  const run=q.knots*DeckTactics.knot*age;
  const curl=min(1,q.speed*8)*max(0,1-q.speed/.72);
  return q.width+run*(.18+.095*min(1.1,q.speed))/(1+.037*age)+curl*9*q.size*(1-Math.exp(-age*1.5));
 }
 function station(ship,profile,last,a,north,east,time,speed,roughness,gap){
  const travel=Number.isFinite(ship.travel)?ship.travel:last?
    last.travel+hypot(ship.north-last.centerNorth,ship.east-last.centerEast):0;
  return {type:profile.type,north,east,heading:a,time,speed,width:profile.stern,
    knots:ship.speed,turn:max(-1,min(1,(ship.turnRate||ship.rate||0)/20)),
    centerNorth:ship.north,centerEast:ship.east,travel,
    sea:ship.roughness??roughness,size:profile.scale,distance:last?last.distance+gap:0,
    cut:!!last&&(gap>profile.length*.5||time-last.time>1.6)};
 }
 // Ships entering under sail already displace water. Reconstruct the
 // approach just once, without advancing any vessel's odometer.
 function approach(history,first){
  const step=.125,rows=min(limit-2,Math.ceil(duration(first.speed)/step));
  const run=first.knots*DeckTactics.knot*step,c=cos(first.heading),sn=sin(first.heading);
  first.distance=rows*run;
  for(let i=rows;i>0;i--){
   const gap=i*run,n=gap*c,e=gap*sn;
   history.push({...first,time:first.time-i*step,distance:first.distance-gap,travel:first.travel-gap,
    north:first.north-n,east:first.east-e,centerNorth:first.centerNorth-n,centerEast:first.centerEast-e});
  }
 }
 function deposit(s,ship,id,own,join=false){
  const {time,roughness=0}=s;
  const profile=DeckWaterline.profile(ship,!own);
  let history=tracks.get(id);
  const entering=!history;
  if(!history){history=[];tracks.set(id,history)}
  const a=ship.heading*rad,north=ship.north+profile.aft*cos(a),east=ship.east+profile.aft*sin(a);
  while(history.length&&time-history[0].time>=lifetime)history.shift();
  let last=history.at(-1);
  const gap=last?hypot(north-last.north,east-last.east):0;
  if(last&&(time<last.time||last.type!==profile.type||gap>max(640,profile.length*2))){
   history.length=0;last=null;
  }
  const speed=DeckWaterline.wash(ship);
  if(speed<.021)return;
  // Eight stations per second keep a full twelve seconds of track even
  // in a tight turn. A render-only point closes the gap at the transom.
  const save=!last||gap>=profile.spacing&&time-last.time>=.125-1e-7;
  if(!save&&(!join||gap<.08))return;
  const row=station(ship,profile,last,a,north,east,time,speed,roughness,gap);
  if(row.cut)row.distance=0;
  // Online seat assignment can reverse both ships at the opening bell.
  // Seed the new course too, while later teleports only break the trail.
  if(!last&&!ship.rise&&!ship.sink&&(time<=1/30+1e-7||entering&&!own))approach(history,row);
  if(!save)return row;
  if(history.length>=limit)history.shift();
  history.push(row);
 }
 const combatId=(q,i)=>q.worldId||(i?'combat-'+i:'combat-main');
 const sailing=q=>q?.active&&q.phase!=='rising'&&q.result!=='sunk';
 const visible=q=>q.status==='patrol'&&q.behavior!=='waiting';
 // Keep the same track while a patrol engages or the player changes
 // targets. The selected ship is passed separately by the combat camera.
 function traffic(s,ships,duel){
  s.trafficWakes=ships.filter(visible);
  s.focusWakeId=combatId(duel.state,duel.active);
  duel.all.forEach(({state:q},i)=>{
   if(!sailing(q)||q.foe===duel.state.foe)return;
   const {north,east,heading,speed,sink,pose,rate,turnRate,travel,rise,wake}=q.foe;
   s.trafficWakes.push({north,east,heading,speed,sink,pose,rate,turnRate,travel,rise,wake,id:combatId(q,i)});
  });
 }
 function contacts(s,duel){
  const fleet=s.trafficWakes||[];
  if(!sailing(duel))return fleet;
  return [...fleet,{...duel.foe,id:s.focusWakeId||combatId(duel,0)}];
 }
 function updateTraffic(s,ships,duel){
  for(const ship of ships)if(visible(ship))deposit(s,ship,ship.id,false);
  duel.all.forEach(({state:q},i)=>{
   if(sailing(q))deposit(s,q.foe,combatId(q,i),false);
  });
 }
 function update(s,foe,id){
  deposit(s,s,'player',true);
  if(foe)deposit(s,foe,id,false);
 }
 let count=0,used=0;
 const lateral=[-1.49,-1.23,-1,-.79,-.55,-.28,0,.28,.55,.79,1,1.23,1.49];
 function row(s,q,cs,sn,connect){
  const age=max(0,s.time-q.time),scale=.5+q.size*.5;
  const n=q.north-s.north,e=q.east-s.east,x=310+n*cs+e*sn,z=e*cs-n*sn;
  const angle=q.heading-s.heading*rad,c=cos(angle),t=sin(angle);
  const half=spread(q,age),energy=q.speed,dist=q.distance/scale;
  const phase=dist*.075+age*2.1,fade=max(0,1-age/duration(energy));
  const wander=scale*sin(phase*.61)*(1.5+2*q.sea+min(age,5)*.6);
  for(const u of lateral){
   // The outside shoulder piles up more water through a tack. Follow the
   // wave surface all the way across so a passing swell can divide the foam.
   const r=abs(u),drive=energy*(1-q.turn*.17*u);
   const offset=half*u+wander;
   const X=x-t*offset,Z=z+c*offset;
   const lift=r===1?4.9+2.3*sin(phase+u):r<1?1.35+.75*cos(phase+4*r):.16;
   const y=surface(s,X,Z)+1.05+lift*drive*scale*fade;
   xyz.setXYZ(count,X,y,Z);sample.setXYZW(count++,u,dist,drive,age);
  }
  if(!connect||q.cut)return;
  for(let i=count-stride;i<count-1;i++){
   const prev=i-stride;
   faces.array[used++]=prev;faces.array[used++]=i;faces.array[used++]=i+1;
   faces.array[used++]=prev;faces.array[used++]=i+1;faces.array[used++]=prev+1;
  }
 }
 function upload(attr,n){
  if(!n)return;
  attr.clearUpdateRanges();
  attr.addUpdateRange(0,n*attr.itemSize);
  attr.needsUpdate=true;
 }
 function draw(s,inspect){
  grid.begin();
  mesh.visible=breaker.visible=!inspect;count=used=sheets=0;
  mat.uniforms.time.value=DeckWaves.time(s);mat.uniforms.light.value=.28+.72*(s.daylight??1);
  const ships=[s,...(s.trafficWakes||[])],seen=new Set(),b=s.heading*rad,cs=cos(b),sn=sin(b);
  for(let i=0;i<min(vessels,ships.length);i++){
   const ship=ships[i],id=!i?'player':ship.id??'traffic-'+i;
   if(seen.has(id))continue;
   seen.add(id);
   if(ship.sink>.5)continue;
   const tip=deposit(s,ship,id,!i,true),history=tracks.get(id);
   if(!inspect)bowWash(s,ship,!i,id);
   if(inspect||!history.length)continue;
   let connect=false;
   for(const q of history){
    if(s.time-q.time>=duration(q.speed*1.26)){connect=false;continue;}
    row(s,q,cs,sn,connect);connect=true;
   }
   if(tip)row(s,tip,cs,sn,connect);
  }
  for(const id of tracks.keys())if(!seen.has(id))tracks.delete(id);
  geometry.setDrawRange(0,used);
  if(used){upload(xyz,count);upload(sample,count);upload(faces,used);}
  skin.setDrawRange(0,sheets*rows*columns*6);
  const vertices=sheets*(rows+1)*(columns+1);
  upload(lip,vertices);upload(depth,vertices);
 }
 return {mesh,breaker,cutaway,draw,tracks,traffic,contacts,updateTraffic,update,flow,spread,duration,lifetime};
};
