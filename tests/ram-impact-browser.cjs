/* Inspect the real character rigs, HUD and wave shader through an impact.
   Only set up the approach. Contact, recovery and orders run in game time. */
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs');
const {randomBytes}=require('node:crypto');
const root=path.resolve(__dirname,'..'),artifacts=path.join(root,'artifacts');
const game=process.env.GAME_URL||pathToFileURL(path.join(root,'decks.html')).href;
fs.mkdirSync(artifacts,{recursive:true});
async function check(browser,mode){
  const mobile=mode==='phone',ordinary=mode==='battle';
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1240,height:720},
    isMobile:mobile,hasTouch:mobile});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.stack?.slice(0,500)));
  page.on('console',m=>{if(m.type()==='error'&&/shader|webgl|three\./i.test(m.text()))errors.push(m.text().slice(0,500))});
  const url=new URL(game);
  const query={sandbox:'1',scene:ordinary?'battle':'pvp',seed:'8'};
  if(ordinary)query.drill='both';
  else query.pvpRoom=randomBytes(8).toString('hex');
  for(const [k,v] of Object.entries(query))url.searchParams.set(k,v);
  const shot=key=>page.screenshot({path:path.join(artifacts,'ram-'+mode+'-'+key+'.png')});
  try{
    await page.goto(url.href,{timeout:90000});
    await page.locator('#game-loading').waitFor({state:'hidden',timeout:90000});
    if(ordinary){
      await page.waitForFunction(()=>window.DeckDemo?.duel?.active);
      await page.evaluate(()=>{
        const g=DeckDemo;
        if(!g.paused)document.querySelector('#pause').click();
        g.duel.practice=true;g.life.scale=0;g.duel.tactic='ram';g.duel.auto=true;
        g.advance(2);
      });
    }else{
      if(await page.locator('#pvp-lesson[open]').count())await page.locator('#lesson-close').click();
      await page.locator('#pvp-start').click();
      await page.waitForFunction(()=>DeckDemo.pvp.phase==='search');
      // Skip the matchmaking wait in this isolated room.
      await page.evaluate(()=>{const now=performance.now.bind(performance);performance.now=()=>now()+31000});
      await page.waitForFunction(()=>DeckDemo.pvp.phase==='live',null,{timeout:45000});
      await page.locator('#pvp-pause').click();
      await page.evaluate(()=>DeckDemo.advance(3));
      if(mobile)await page.locator('#full-speed-order').tap();
      else await page.keyboard.press('y');
      const boost=await page.evaluate(()=>{
        const g=DeckDemo,r=g.world.root;
        g.advance(.6);
        return {left:g.duel.fullSpeed.left,cue:r.getObjectByName('Full speed ahead')?.visible,
          wind:r.getObjectByName('Full sail wind streaks').count,bow:r.parent.getObjectByName('Waterline · curling bow sheets').geometry.drawRange.count,spray:g.spray.sprayHeight,
          words:document.querySelector('#crew-speech').innerText};
      });
      assert.ok(boost.left>9&&boost.cue&&boost.wind>0&&boost.bow>0&&boost.spray>0,JSON.stringify(boost));
      await shot('boost');
      assert.match(boost.words,/全速/);
      await page.evaluate(()=>DeckDemo.advance(2));
    }
    await page.evaluate(ordinary=>{
      const g=DeckDemo,s=g.sailing,foe=g.pvp?.opponent;
      Object.assign(g.steering,{heading:0,course:0,rudder:0,rate:0});
      Object.assign(s,{speed:16,heading:0,turnRate:0});
      if(ordinary){
        Object.assign(g.duel.foe,DeckTactics.offset(s,420,0),{heading:180,course:180,speed:0,rate:0});
      }else{
        Object.assign(foe.helm.state,{heading:180,course:180,rudder:0,rate:0});
        foe.motion.setAnchor(true);
        Object.assign(foe.motion.state,DeckTactics.offset(s,480,0),{speed:0,heading:180,turnRate:0});
      }
    },ordinary);
    let lost;
    for(const [t,stage] of [[.36,'flight'],[.78,'swim'],[3.1,'haul'],[1.95,'climb'],[1.8,'vault'],[1.3,'back']]){
      const state=await page.evaluate(t=>{
        const g=DeckDemo;
        g.advance(t);
        const crew=g.sim.crew,swimmer=crew.find(c=>c.overboard),visual=g.crewVisuals;
        const aboard=crew.filter(c=>!c.ashore&&!c.portAway&&!c.shipReserve);
        const fit=aboard.filter(c=>!c.overboard&&!c.dead&&!g.rescue.tasks[c.id]?.injured&&!g.routine.needs[c.id]?.sick);
        const status=document.getElementById('battle-crew');
        let scene=g.world.root;
        while(scene.parent)scene=scene.parent;
        const r=g.world.root,burst=scene.getObjectByName('Ram impact and flying timber');
        let wave=0;
        scene.traverse(m=>{if(m.material?.uniforms?.ramWave)wave=Math.max(wave,m.material.uniforms.ramWave.value.w)});
        return {rams:g.duel.rams,lost:swimmer?.id,stage:swimmer?.overboard.stage,
          health:status.textContent,short:status.classList.contains('short'),fit:fit.length,total:aboard.length,
          action:g.rescue.tasks[swimmer?.id]?.kind,pos:visual[swimmer?.id]?.position,
          ladder:!!r.getObjectByName('Rescue rope ladder')?.visible,
          airborne:crew.some(c=>c.deck===0&&!c.overboard&&visual[c.id].visible&&visual[c.id].position[1]>9),
          burst:burst?.count,wave,words:document.querySelector('#crew-speech').innerText};
      },t);
      const details=mode+' '+stage+' '+JSON.stringify(state);
      assert.equal(state.rams,1,details);
      assert.equal(state.health,'健康 '+state.fit+'/'+state.total,details);
      assert.equal(state.short,state.fit<state.total,details);
      if(stage==='flight'){
        assert.ok(state.wave>0&&state.burst>90&&state.airborne,details);
        lost=state.lost;
      }
      if(stage==='back'){
        assert.ok(!state.ladder&&state.lost==null&&!state.wave&&!state.burst,details);
        assert.equal(await page.evaluate(id=>DeckDemo.sim.crew[id].deck,lost),0);
      }else{
        assert.equal(state.stage,stage,details);
        assert.equal(state.lost,lost,details);
        assert.equal(state.action,'overboard',details);
        if(stage==='flight')assert.ok(state.pos[1]>20,details);
        if(stage==='swim'){
          assert.ok(state.pos[1]<-20&&Math.abs(state.pos[2])>95,details);
          if(!ordinary)assert.match(state.words,/落水/);
        }
        if(['haul','climb','vault'].includes(stage))assert.ok(state.ladder,details);
      }
      await shot(stage);
    }
    assert.deepEqual(errors,[]);
    console.log(mode,'passed with crew',lost);
  }catch(e){
    console.error(errors);
    throw e;
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||
    (process.platform==='win32'?'C:/Program Files/Google/Chrome/Application/chrome.exe':undefined),args:['--enable-unsafe-swiftshader']});
  try{for(const mode of ['desktop','phone','battle'])await check(browser,mode)}
  finally{await browser.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1});
