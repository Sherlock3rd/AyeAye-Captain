/* The player must see water move before seeing the rig. Check both the
   physical mesh and the CPU height used by flotsam, spray and wakes. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const T=require('../vendor/three.min.js');
const W=require('../src/deck-waves.js');
const K=require('../src/deck-skeleton.js');
const A=require('../src/deck-skeleton-water.js');
const run=56.7;
const val=(x,z,t)=>A.sample(x,z,t,run)[0];
const near=(a,b,e=.001)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<e,a+' vs '+b);

test('the ocean draws down beneath the approach, lifting both lips before launch',()=>{
 const x=1.32*run;
 near(val(0,0,0),0);
 assert.ok(val(.4*run,0,.4)<-9);
 assert.ok(val(.75*run,0,.75)<-32);
 near(val(x,0,1.32),-56,.2);
 for(const side of [-1,1]){
  const [h,foam]=A.sample(x,112*side,1.32,run);
  assert.ok(h>12&&foam>.2);
  assert.ok(Math.abs(val(x,234*side,1.32))<.01);
 }
 assert.ok(val(x+84,0,1.32)<val(x,84,1.32)-12);
});

test('the leaving hull drives an outward crest then water refills the hollow behind it',()=>{
 const launch=run*K.launch;
 const ridge=t=>{
  let high=-Infinity,at=0;
  for(let i=75;i<=306;i+=2){
   const h=val(launch,i,t);
   if(h>high){at=i;high=h}
  }
  return {at,high};
 };
 const a=ridge(2),b=ridge(2.65),c=ridge(3.04);
 assert.ok(a.high>b.high&&b.high>c.high&&c.high>10);
 assert.ok(b.at-a.at>40&&c.at-b.at>20);
 assert.ok(val(launch,0,2)<-45);
 assert.ok(val(launch,0,3.25)>10);
 assert.notEqual(val(launch,135,2.3),val(launch,-135,2.3));
});

test('re-entry pushes a second ridge from the landing site and two swells cross the player lane',()=>{
 const x=K.land*run;
 assert.ok(val(x,0,4.55)<-23);
 assert.ok(val(x,112,4.55)>30);
 assert.ok(val(x,0,5.68)>8);
 for(const side of [-1,1]){
  const r=504*side;
  assert.equal(val(x,r,3.04),0);
  assert.ok(val(x,r,4.86)>7&&val(x,r,7.27)>7);
  assert.ok(Math.abs(val(x,r,6.1))<.1);
  assert.equal(val(x,1600*side,6.1),0);
 }
 for(const t of [-1,0,A.lifetime,A.lifetime+12]){
  assert.deepEqual(A.sample(x,100,t,run),[0,0]);
 }
});

test('waves stay finite and local for a stopped or moving ship throughout the sequence',()=>{
 const pair=[0,0];
 for(const speed of [0,run])for(let i=0;i<220;i++){
  const t=i/24;
  for(let z=-765;z<=765;z+=37){
   assert.equal(A.sample(75,z,t,speed,pair),pair);
   assert.ok(Math.abs(pair[0])<80&&pair[1]>=0&&pair[1]<3);
  }
 }
});

test('the renderer and floating objects use the same displaced triangles after a course change',()=>{
 const water=new T.Mesh(new T.PlaneGeometry(5,5,2,2)),base=water.geometry;
 const draw=A.create(T,water),s={time:14.6,travel:123,heading:71,roughness:.41};
 const origin=new T.Vector4(437,-428,.6,.8),time=new T.Vector4(1.32,run,K.launch,K.land);
 const before=W.surface(s,437,-428);
 draw(s,origin,time);
 const grid=water.geometry,b=grid.attributes.breach,p=grid.attributes.position;
 assert.notEqual(grid,base);
 assert.ok(b.count>W.xs.length*W.zs.length&&b.count===p.count);
 let closest=Infinity,k=0;
 for(let i=0;i<p.count;i++){
  const dx=p.getX(i)+310-origin.x,dz=-p.getY(i)-origin.y;
  const error=(dx*.6+dz*.8-92)**2+(dz*.6-dx*.8-79)**2;
  if(error<closest){closest=error;k=i}
 }
 const point=i=>({x:p.getX(i)+310,z:-p.getY(i),y:W.mean+W.sample(s,p.getX(i),-p.getY(i))+b.getX(i)});
 let width=1;
 while(p.getY(width)===p.getY(0))width++;
 const row=[k,k+1,k+width,k+width+1].map(point);
 for(const [i,j] of [[0,k],[1,k+1],[2,k+width],[3,k+width+1]]){
  const {x,z,y}=row[i],dx=x-origin.x,dz=z-origin.y;
  const ref=A.sample(dx*.6+dz*.8,dz*.6-dx*.8,time.x,run);
  near(b.getX(j),ref[0]);near(b.getW(j),ref[1]);
  near(A.surface(s,x,z),y);
 }
 for(const ids of [[0,1,2],[3,1,2]]){
  const avg=key=>ids.reduce((n,i)=>n+row[i][key],0)/3;
  near(A.surface(s,avg('x'),avg('z')),avg('y'));
 }
 assert.equal(W.surface(s,437,-428),before);
 assert.ok(Math.abs(b.getY(k))+Math.abs(b.getZ(k))>.05);
 const original=b.getX(k);
 draw(s,origin.set(-200,300,1,0),time.set(1.32,run,K.launch,K.land));
 assert.ok(Math.abs(original)>1);
 assert.equal(b.getX(k),0);
 assert.equal(b.updateRanges.length,1);
 assert.equal(water.geometry,grid);
 draw(s,origin,time.set(A.lifetime,run,K.launch,K.land));
 assert.equal(water.geometry,base);
 assert.equal(A.surface(s,437,-428),before);
 assert.ok(base.attributes.breach.array.every(value=>value===0));
 draw(s,origin,time.set(2,run,K.launch,K.land));
 assert.equal(water.geometry,grid);
 draw(s,origin,time.set(-1,run,K.launch,K.land));
 assert.equal(water.geometry,base);
 assert.equal(A.surface(s,437,-428),before);
});

test('three time-offset breaches share one displaced mesh and expire independently',()=>{
 const water=new T.Mesh(new T.PlaneGeometry(5,5,2,2)),base=water.geometry;
 const draw=A.create(T,water),s={time:4.3,travel:260,heading:55,roughness:.4};
 const origins=[new T.Vector4(-95,-410,1,0),new T.Vector4(465,-383,.8,.6),new T.Vector4(527,395,1,0)];
 const times=[4.45,3.17,1.01].map(t=>new T.Vector4(t,run,K.launch,K.land));
 const field=()=>water.geometry.attributes.breach;
 const waves=origins.map((origin,i)=>{
  draw(s,origin,times[i]);
  return field().array.slice();
 });
 draw(s,origins,times,3);
 const b=field(),combined=b.array;
 let crossing=0;
 const dominant=[0,0,0];
 for(let i=0;i<combined.length;i+=4){
  const v=waves.map(w=>w[i]),sum=v[0]+v[1]+v[2];
  assert.ok(Math.abs(sum-combined[i])<.00002);
  if(v.filter(h=>Math.abs(h)>1).length>1)crossing++;
  for(let j=0;j<3;j++)if(Math.abs(v[j])>10)dominant[j]++;
 }
 assert.ok(dominant.every(n=>n>4)&&crossing>4);
 assert.equal(b.updateRanges.length,1);
 draw(s,origins.slice(2),times.slice(2),1);
 assert.deepEqual(field().array,waves[2]);
 draw(s,origins,times,0);assert.equal(water.geometry,base);
});
