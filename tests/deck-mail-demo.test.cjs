'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const Demo=require('./fixtures/deck-mail-demo.js');
function fixture(options={},start=0){
 let time=start;
 const api=Demo.create({...options,now:()=>time});
 return {...api,tick:ms=>{time+=ms}};
}
function issue(api){
 const result=api.send();
 assert.equal(result.ok,true);
 assert.equal(result.error,'');
 assert.match(result.code,/^[0-9]{6}$/);
 return result.code;
}
test('mail demo: guest starts with a fixed address, no inherited session and no code in state',()=>{
 const api=Demo.create();
 const guest={email:'sailor@example.invalid',signedIn:false,exhausted:false,retryAfter:0,pending:false};
 assert.deepEqual(api.state(),guest);
 assert.equal(api.verify('').ok,false);
 const code=issue(api);
 assert.deepEqual(api.state(),{...guest,pending:true,retryAfter:60});
 assert.deepEqual(api.verify(code),{ok:true,error:''});
 assert.equal(api.state().signedIn,true);
 assert.equal(api.state().pending,false);
 assert.equal(api.verify(code).ok,false);
 assert.equal(api.send().ok,false);
 assert.deepEqual(Demo.create().state(),guest);
 api.logout();
 assert.equal(api.state().signedIn,false);
 assert.equal(api.verify(code).ok,false);
});
test('mail demo: resend rounds up seconds, rejected requests cost nothing and only the latest code works',()=>{
 const api=fixture({daily:2});
 const first=issue(api);
 api.tick(59001);
 assert.equal(api.state().retryAfter,1);
 assert.equal(api.send().ok,false);
 assert.equal(api.state().exhausted,false);
 api.tick(999);
 assert.equal(api.state().retryAfter,0);
 const latest=issue(api);
 assert.equal(latest!==first,true);
 assert.equal(api.state().exhausted,true);
 assert.equal(api.verify(first).ok,false);
 assert.equal(api.verify(latest).ok,true);
});
test('mail demo: day rolls at midnight UTC+8, with total cap and last pending code preserved',()=>{
 const api=fixture({daily:1,total:2},Date.parse('2026-12-31T15:58:59Z'));
 issue(api);
 api.tick(60999);
 assert.equal(api.state().exhausted,true);
 assert.match(api.send().error,/今日/);
 api.tick(1);
 assert.equal(api.state().exhausted,false);
 const last=issue(api);
 api.tick(60000);
 assert.match(api.send().error,/累计/);
 assert.equal(api.verify(last).ok,true);
 api.logout();
 api.tick(86400000);
 assert.equal(api.state().exhausted,true);
 assert.equal(api.send().ok,false);
});
test('mail demo: crossing midnight does not bypass cooldown or revoke a pending code',()=>{
 const api=fixture({daily:1},Date.parse('2026-12-31T15:59:59Z'));
 const code=issue(api);
 api.tick(1000);
 assert.equal(api.state().retryAfter,59);
 assert.equal(api.send().ok,false);
 assert.equal(api.verify(code).ok,true);
});
test('mail demo: zero or invalid free allowances stop issuance immediately',()=>{
 for(const key of ['daily','total'])for(const n of [0,-1,NaN,Infinity,0.5,null]){
  const api=fixture({[key]:n});
  assert.equal(api.state().exhausted,true);
  assert.equal(api.send().ok,false);
  assert.equal(api.send().code,'');
  assert.equal(api.state().pending,false);
 }
});
test('mail demo: defaults stop at 200 in one day and 2000 across days',()=>{
 const api=fixture();
 for(let day=0;day<10;day++){
  for(let i=0;i<200;i++){issue(api);api.tick(60000)}
  assert.equal(api.send().ok,false);
  api.tick(86400000-200*60000);
  assert.equal(api.state().exhausted,day===9);
 }
 assert.equal(api.send().ok,false);
});
test('mail demo: expires at exactly five minutes including after state refresh',()=>{
 const api=fixture();
 const code=issue(api);
 api.tick(299999);
 assert.equal(api.state().pending,true);
 api.tick(1);
 assert.equal(api.state().pending,false);
 assert.match(api.verify(code).error,/过期/);
 assert.equal(api.state().signedIn,false);
 assert.equal(api.verify(issue(api)).ok,true);
});
test('mail demo: fifth error invalidates this code, the next starts fresh',()=>{
 const api=fixture();
 const code=issue(api);
 for(let i=0;i<4;i++)assert.equal(api.verify('bad').ok,false);
 assert.equal(api.state().pending,true);
 assert.match(api.verify('bad').error,/上限/);
 assert.equal(api.state().pending,false);
 assert.equal(api.verify(code).ok,false);
 api.tick(60000);
 const next=issue(api);
 assert.equal(api.verify('bad').ok,false);
 assert.equal(api.verify(next).ok,true);
});
test('mail demo: logout cancels a pending code without resetting the budget or timer',()=>{
 const api=fixture({total:2});
 const code=issue(api);
 api.logout();
 assert.equal(api.state().pending,false);
 assert.equal(api.verify(code).ok,false);
 assert.equal(api.send().ok,false);
 api.tick(60000);
 issue(api);
 api.logout();
 assert.equal(api.state().exhausted,true);
});
test('mail demo: browser export runs without transport, disk, storage or DOM',()=>{
 const window={};
 const source=fs.readFileSync(require.resolve('./fixtures/deck-mail-demo.js'),'utf8');
 vm.runInNewContext(source,{window,crypto:globalThis.crypto});
 const api=window.DeckMailDemo.create();
 assert.equal(api.verify(issue(api)).ok,true);
 api.logout();
 assert.equal(api.state().signedIn,false);
});
