/* Verify an isolated rehearsal and an unforced voyage encounter with the
   same local game build. No direct hull, AI, ammo or result mutations. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {rehearsal}=require('./support/skeleton-browser.cjs');
const out=path.resolve(process.env.SKELETON_CHECK||'artifacts/skeleton-ship/check');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const {browser,page,errors,open,to,command}=await rehearsal();
 const shot=name=>page.screenshot({path:path.join(out,name+'.jpg'),type:'jpeg',quality:95});
 const view=()=>page.evaluate(()=>{
  const d=DeckDemo,q=d.duel,f=q.foe,scene=d.world.root.parent,el=id=>document.getElementById(id);
  const a=scene.getObjectByName('骷髅船'),b=a?.getObjectByName('Skull figurehead');
  const point=(obj,x=0,y=0,z=0)=>{
   const v=obj.localToWorld(new THREE.Vector3(x,y,z)).project(d.camera);
   return [Math.round(innerWidth*(1+v.x)/2),Math.round(innerHeight*(1-v.y)/2)];
  };
  const sailors=f.crew.map(p=>a?.getObjectByName('Skeleton mariner '+p.id)).filter(c=>c?.visible);
  const shell=b?.parent.getObjectByName('Brig planking');
  const p=b?point(b):[];
  const ui=el('battle').getBoundingClientRect();
  let sea;
  if(q.elapsed<10){
   const field=scene.getObjectByName('Ocean surface').geometry.attributes.breach;
   let low=0,high=0,foam=0;
   for(let i=0;i<field.count;i++){
    const h=field.getX(i);low=Math.min(low,h);high=Math.max(high,h);
    foam=Math.max(foam,field.getW(i));
   }
   sea={low:+low.toFixed(2),high:+high.toFixed(2),foam:+foam.toFixed(2),vertices:field.count};
  }
  return {time:+q.elapsed.toFixed(3),idle:!q.active,phase:q.phase,kind:f.kind,name:f.name,intel:ui.width>0,
   sea,
   worldId:q.worldId||null,range:+q.range.toFixed(2),heave:+f.pose.heave.toFixed(2),
   sailors:sailors.length,rig:a?.visible&&b?.visible,head:p,mast:b?point(b.parent,-41,160,0):[],
   panel:[ui.right,ui.bottom],blocked:p.length?document.elementsFromPoint(...p).some(x=>x.closest('button,#battle,#maneuvers,#helm,#monitor')):null,
   scroll:document.documentElement.scrollWidth-innerWidth,
   planks:f.planks,breaches:f.breaches,patches:f.patched,drained:+f.drained.toFixed(3),water:f.flood.total,
   bays:f.flood.water.map(v=>+v.toFixed(5)),
   damage:f.modules.map(m=>({side:m.side,section:m.section,band:m.band,grade:m.grade,
     patched:!!m.patched,flow:+m.flow.toFixed(5)})),
   posts:f.crew.map(c=>({role:c.role,job:c.node,action:c.action,walking:c.moving,dead:c.dead,
     progress:+(c.progress||0).toFixed(3),attacks:c.attacks})),
   work:f.crew.filter(p=>!p.dead&&['patch','pump','fire','repair'].includes(p.node)).map(p=>p.node),
   wet:f.modules.filter(m=>m.flow>0).length,shell:shell?.count??shell?.geometry?.attributes?.position?.count,
   feed:el('foe-flood').textContent,volleyWarn:!!f.warning,coach:!el('encounter-coach').hidden,
   muzzles:Object.keys(f.renderMuzzles||{}).length,
   hp:'hp' in f||!!el('foe-hp'),fired:q.fired,hits:q.hits,incoming:q.incoming,taken:q.taken,
   sinking:f.flood.sinking,sink:f.flood.sink,sunk:f.sunk,result:q.result||(!q.active&&DeckDemo.battleHistory.at(-1)?.result),
   panelHidden:el('duel-result').hidden,visibleError:!el('failure').hidden,
   history:d.voyage.history.slice(),warned:!!d.voyage.ships.find(s=>s.id===q.worldId)?.warned,
   wake:(d.sailing.trafficWakes||[]).length};
 });
 const report={practice:[],sizes:[],voyage:[],errors};
 const check=state=>{
  assert.ok(!state.visibleError&&!state.hp);
  assert.equal(state.kind,'skeleton');
  assert.equal(state.posts.length,8);assert.equal(state.bays.length,5);
  assert.equal(state.damage.length,30);
  assert.equal(state.damage.filter(m=>m.grade===2&&!m.patched).length,state.breaches);
  assert.ok(Math.abs(state.water-state.bays.reduce((n,v)=>n+v,0)/5)<.00001);
  if(!state.result){
   assert.equal(state.intel,false);
   assert.equal(state.muzzles,8);
  }
  if(state.phase==='rising'){
   assert.ok(!state.coach&&!state.incoming&&!state.fired&&!state.wet&&!state.water);
   assert.ok(state.rig);assert.equal(state.sailors,8);
  }
  if(state.time>=8.9&&state.time<10){
   assert.equal(state.sea.high,0);assert.equal(state.sea.low,0);assert.equal(state.sea.foam,0);
  }
  if(state.result){
   assert.equal(state.result,'sunk');assert.equal(state.sink,1);
   assert.ok(state.sunk&&state.sinking);assert.ok(state.idle&&state.panelHidden);
  }
  return state;
 };
 async function finish(records,prefix){
  const stages=new Set();
  for(let i=0;i<160;i++){
   await page.evaluate(()=>DeckDemo.advance(1));
   const state=check(await view());
   records.push(state);assert.equal(state.idle,!!state.result);
   const mark=state.result?'victory':state.sink>.49?'roll':state.sinking?'sinking':
    state.water>.1?'flood':state.work.includes('patch')&&state.wet?'patch':
    state.incoming&&state.fired?'crossfire':state.volleyWarn?'aim':null;
   if(mark&&!stages.has(mark)){stages.add(mark);await shot(prefix+'-'+mark)}
   if(state.result)break;
  }
  assert.ok(records.some(q=>q.incoming&&q.hits&&q.taken));
  assert.ok(records.some(q=>q.wet&&q.breaches&&q.work.includes('patch')));
  assert.ok(records.some(q=>q.drained>0&&q.patches>0));
  const start=records.find(q=>q.sinking),end=records.at(-1);
  assert.ok(start&&start.water>=.64&&!start.result&&start.sink<.11);
  assert.ok(records.some(q=>q.sink>.7&&!q.result&&!q.sunk));
  assert.equal(end.result,'sunk');
  assert.ok(Math.abs(end.time-start.time-10*(1-start.sink))<.12);
  console.log(prefix,{seconds:end.time,shots:end.fired,hits:end.hits,enemyShots:end.incoming,repairs:end.patches,outcome:end.result});
  assert.ok(await page.locator('#leave').isHidden());
  await page.evaluate(()=>DeckDemo.advance(.3));
  assert.ok(await page.locator('#battle').isHidden());
  const wreck=await page.evaluate(()=>{
   const d=DeckDemo,w=d.world.root.parent.getObjectByName('Enemy wreck');
   const rel=DeckTactics.local(d.sailing,d.duel.foe);
   return {active:d.duel.active,visible:w?.visible,bow:!!w?.getObjectByName('Skull figurehead'),
     lights:w?.getObjectByName('Skull eye lights')?.visible,crew:!!w?.getObjectByName('Skeleton mariner 0'),
     offset:w?Math.hypot(w.position.x-rel.x-310,w.position.z-rel.z):null,history:d.voyage.history.slice()};
  });
  report[prefix+'Wreck']=wreck;
  assert.ok(!wreck.active&&wreck.visible&&wreck.bow&&!wreck.crew&&!wreck.lights&&wreck.offset<.001,JSON.stringify(wreck));
  return end;
 }
 try{
  await open();
  for(const [t,tag] of [[.8,'warning'],[2.32,'up'],[3.03,'crest']]){
   await to(t,true);const q=check(await view());report.practice.push(q);await shot('practice-'+tag);
   assert.ok(!q.worldId&&q.range>=40&&q.range<60&&q.wake===0);
   if(t===.8){
    assert.ok(q.heave<-225);
    await page.locator('#tactical-toggle').click();
    assert.ok(await page.locator('#switch-foe').isHidden());
    await page.locator('#tactical-toggle').click();
    await page.keyboard.press('b');await page.evaluate(()=>DeckDemo.advance(0));
    assert.ok(await page.locator('#debug #battle').isVisible());
    assert.equal(await page.locator('#foe-name').textContent(),'水下暗影');
    assert.equal((await view()).feed,'破口 0 · 积水 0%');
    await page.keyboard.press('Escape');await page.evaluate(()=>DeckDemo.advance(0));
    assert.ok(await page.locator('#battle').isHidden());
   }
   if(t===.8)assert.ok(q.sea.low < -32&&q.sea.high>10&&q.sea.foam>.15);
   if(t===2.32)assert.ok(q.sea.high>22&&q.sea.low < -29);
   if(t>2)assert.ok(q.name==='骷髅船'&&q.heave>20);
  }
  for(const [width,height]of [[390,844],[320,568],[844,390],[1366,768],[1440,900]]){
   await page.setViewportSize({width,height});
   await page.evaluate(()=>{window.dispatchEvent(new Event('resize'));DeckDemo.advance(0)});
   const q=check(await view());report.sizes.push({width,height,...q});
   await shot(width+'x'+height);
   assert.ok(q.scroll<=1&&!q.blocked&&q.head[0]>24&&q.head[0]<width-16&&q.head[1]>64&&q.head[1]<height-78,JSON.stringify([width,q.head,q.mast,q.blocked,q.scroll]));
  }
  await to(4.69);report.practice.push(check(await view()));await shot('practice-landing');
  assert.ok(report.practice.at(-1).sea.high>30&&report.practice.at(-1).sea.low < -10);
  await to(5.35);const ready=check(await view());report.practice.push(ready);
  assert.equal(ready.phase,'sailing');assert.ok(!ready.coach&&!ready.incoming&&!ready.water);
  await command('engage');await finish(report.practice,'practice');
  const calm=report.practice.find(q=>q.time>=8.9);
  assert.ok(calm.sea.vertices<report.practice[0].sea.vertices);
  assert.deepEqual(report.practiceWreck.history,[]);
  await open('route',{origin:'island-7',leg:'island-7>island-2'});
  // Exercise the regular watch after one ship was rolled. The fixed
  // three-ship event has its own full passage and payout rehearsal.
  await page.evaluate(()=>{
   const d=DeckDemo,r=d.journal.passage;
   r.state.leg.spawned=r.active().enemies;
   d.voyage.skeletonWait=.15;d.voyage.pendingSize=1;
  });
  for(let i=0;i<50&&!await page.evaluate(()=>DeckDemo.duel.active);i++)await page.evaluate(()=>DeckDemo.advance(.25));
  const guard=check(await view());report.voyage.push(guard);
  assert.equal(guard.phase,'rising');assert.ok(guard.worldId&&!guard.warned&&!guard.coach);
  assert.equal(guard.planks,12);assert.equal(guard.history.length,0);
  await to(2.3,true);const rise=check(await view());report.voyage.push(rise);
  assert.ok(rise.warned&&!rise.coach);await shot('voyage-up');
  assert.ok(rise.sea.low < -29&&rise.sea.high>22);
  await to(5.4);const land=check(await view());report.voyage.push(land);
  assert.equal(land.phase,'sailing');assert.ok(land.coach);
  await shot('voyage-coach');await command('engage');
  const result=await finish(report.voyage,'voyage');
  assert.equal(result.worldId,guard.worldId);
  assert.deepEqual(report.voyageWreck.history,[{id:guard.worldId,name:'骷髅船',result:'sunk'}]);
  assert.ok(report.voyage.filter(q=>!q.result).every(q=>q.history.length===0));
  assert.deepEqual(errors,[]);
  console.log('Practice, views, passage, record and both wrecks passed.');
 }catch(e){await shot('failure').catch(()=>{});throw e}
 finally{
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  await browser.close();
 }
})().catch(e=>{console.error(e);process.exitCode=1});
