/* Run against the offline file or the deployed Pages entry. No direct
   command calls or gun manipulation. Capture the actual outgoing tracks. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {rehearsal}=require('./support/skeleton-browser.cjs');
const out=path.resolve(process.env.BROADSIDE_DIR||'artifacts/broadside');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const {browser,page,open,command,errors}=await rehearsal();
 const report={errors,checks:[]};
 const click=id=>page.locator('#'+id).click({timeout:20000});
 const snapshot=key=>page.screenshot({path:path.join(out,key+'.jpg'),quality:91});
 const tick=t=>page.evaluate(t=>DeckDemo.advance(t),t);
 const settle=()=>page.evaluate(()=>{for(let i=0;i<9;i++)rehearseFrame(window.rehearseClock+=100)});
 const camera=()=>page.evaluate(()=>{
  const d=DeckDemo,el=id=>document.getElementById(id),btn=el('fleet-view');
  function box(id){
   const e=el(id),r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
   return [r.x,r.y,r.width,r.height,e.contains(document.elementFromPoint(x,y))];
  }
  return {time:d.duel.elapsed,mode:d.mode,pose:d.pose,orbit:d.orbit,fleet:document.body.hasAttribute('data-fleet'),
   label:btn.textContent.trim(),pinned:btn.getAttribute('aria-pressed'),button:box('fleet-view'),helm:box('helm'),
   tactical:box('maneuvers'),debug:!el('battle').hidden,at:[innerWidth,innerHeight]};
 });
 function checkButton(c){
  const [x,y,w,h,hit]=c.button,[hx,hy,hw,hh]=c.helm;
  assert.ok(x>=0&&y>=0&&w>=75&&h>=43&&x+w<=c.at[0]&&y+h<=c.at[1]&&hit,JSON.stringify(c));
  const side=Math.abs(hx-x-w-8)<2&&Math.abs(hy+hh/2-y-h/2)<2;
  const above=Math.abs(hy-y-h-8)<2&&Math.abs(hx+hw-x-w)<2;
  assert.ok(side||above,JSON.stringify(c));
  const [tx,ty,tw,th]=c.tactical;
  assert.ok(x+w<=tx||x>=tx+tw||y+h<=ty||y>=ty+th,JSON.stringify(c));
  assert.equal(c.debug,false);
 }
 try{
  for(const [width,height] of [[1366,800],[390,844]]){
   await page.setViewportSize({width,height});
   await open('battle',{drill:'crossfire'});
   const entry=await camera();checkButton(entry);
   assert.equal(entry.fleet,true);assert.equal(entry.pinned,'false');assert.equal(entry.label,'看全局');
   await settle();await snapshot(width+'-entry');
   await command('engage');
   await tick(2.5);await settle();
   const home=await camera();checkButton(home);
   assert.equal(home.fleet,false);assert.equal(home.mode,'ship');
   assert.equal(home.pose.zoom,1);assert.equal(home.pose.tilt,.52);
   assert.ok(Math.abs(home.orbit.x-322)<2&&Math.abs(home.orbit.z)<2,JSON.stringify(home));
   await snapshot(width+'-ship');
   await page.mouse.move(width*.46,height*.54);await page.mouse.wheel(0,-150);
   await page.waitForFunction(()=>DeckDemo.pose.zoom>1);await tick(.05);
   const saved=await camera();
   await click('fleet-view');await tick(.05);await settle();
   const view=await camera();checkButton(view);
   assert.equal(view.fleet,true);assert.equal(view.pinned,'true');assert.equal(view.label,'回本船');
   assert.ok(view.pose.scale<home.pose.scale*.8);
   const shots=await page.evaluate(()=>{
    const d=DeckDemo,seen=new Map(),sides=new Set();
    for(let i=0;i<130;i++){
     d.advance(.1);
     for(const [target,q] of d.fleet.entries())for(const shot of q.shots)if(shot.ours){
      const key=target+'/'+shot.id;
      if(!seen.has(key))seen.set(key,{target,gun:shot.gun,side:shot.side,range:q.range,off:q.off,t:d.duel.elapsed});
      sides.add(shot.side);
     }
     if(sides.size===2)break;
    }
    return {side:d.orders.side,spent:d.salvo.fired,gunners:d.orders.stations.map(g=>g.id),
      shots:[...seen.values()],fired:d.fleet.map(q=>q.fired),total:d.fleet.reduce((n,q)=>n+q.fired,0)};
   });
   const record={entry,home,saved,view,shots};report.checks.push(record);
   await snapshot(width+'-crossfire');
   console.log(width,shots.side,shots.fired,shots.shots.map(q=>[q.side,q.gun,+q.t.toFixed(1)]));
   assert.equal(shots.side,'both');assert.ok(shots.fired.every(n=>n>0));
   assert.equal(shots.spent,shots.total);assert.equal(new Set(shots.gunners).size,8);
   assert.equal(new Set(shots.shots.map(s=>s.side)).size,2);
   assert.ok(shots.shots.every(s=>s.off<=42&&s.range<=106&&s.side===(s.target?1:-1)));
   await tick(3);assert.equal((await camera()).fleet,true);
   await click('fleet-view');await settle();
   const back=record.back=await camera();
   for(const k of ['yaw','tilt','zoom','panX','panY','follow'])assert.equal(back.pose[k],saved.pose[k],k);
   assert.equal(back.fleet,false);checkButton(back);
   await click('helm-toggle');assert.ok(await page.locator('#fleet-view').isHidden());
   await click('helm-toggle');checkButton(await camera());
   if(width===390)for(const [w,h] of [[320,680],[844,390],[1024,768],[660,810]]){
    await page.setViewportSize({width:w,height:h});await tick(.05);
    const probe=await camera();checkButton(probe);report.checks.push(probe);await snapshot(w+'-layout');
   }
  }
  assert.deepEqual(errors,[]);
 }finally{fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
