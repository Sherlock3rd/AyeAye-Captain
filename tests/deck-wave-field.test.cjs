const {test}=require('node:test');
const assert=require('node:assert/strict');
const W=require('../src/deck-waves.js');

test('distant water resolves a long swell without moving any waterline samples',()=>{
 for(const [axis,steps,span] of [[W.xs,160,442],[W.zs,144,323]]){
  const old=Array.from({length:steps+1},(_,i)=>{
   const t=2*i/steps-1;
   return Math.fround(t*span+1320*t**5+9000*t**17);
  });
  const close=x=>Math.abs(x)<600;
  assert.deepEqual(axis.filter(close),old.filter(close));
  for(let i=1;i<axis.length;i++){
   const step=axis[i]-axis[i-1];
   assert.ok(step>0);
   if(Math.abs(axis[i]+axis[i-1])<7200)assert.ok(step<100);
  }
 }
 assert.equal(W.width+1,W.xs.length);assert.equal(W.depth+1,W.zs.length);
});

test('near and far water keep the same crest phases at a fixed sea point through a change of course',()=>{
 const state={time:19.25,heading:0,windTurn:0,waveX:335.5,waveZ:2099,roughness:.42,cross:.51};
 const angle=.67,north=17.5,east=-42.75;
 const turned={...state,heading:angle*180/Math.PI,waveX:state.waveX+north,waveZ:state.waveZ+east};
 const a=W.params(state).data,b=W.params(turned).data;
 for(const [n,e] of [[89,-74],[-610,870],[950,-2011]]){
  const x=(n-north)*Math.cos(angle)+(e-east)*Math.sin(angle);
  const z=(e-east)*Math.cos(angle)-(n-north)*Math.sin(angle);
  for(let i=0;i<a.length;i+=4){
   const phase=(d,x,z)=>Math.sin(d[i]*x+d[i+1]*z+d[i+2]);
   assert.ok(Math.abs(phase(a,n,e)-phase(b,x,z))<.00005);
  }
 }
});
