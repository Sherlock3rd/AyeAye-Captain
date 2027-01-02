// Render the actual ocean into a separate top-down target, without a deck
// hiding it. Each dry patch must fill with water if the cutaway is disabled.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
const url=new URL(process.env.GAME_URL||pathToFileURL(path.resolve('decks.html')));
const out='artifacts/ocean-pass/';
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(chrome)?chrome:undefined,args:['--enable-unsafe-swiftshader']});
 const p=await browser.newPage({viewport:{width:1360,height:824}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('favicon.ico'))errors.push(m.text().slice(0,480))});
 try{
  for(const battle of [false,true]){
   url.search=battle?'?sandbox=1&scene=battle&seed=171':'?play=voyage';
   await p.goto(url.href,{waitUntil:'domcontentloaded',timeout:120000});
   await p.waitForFunction(b=>window.DeckDemo&&(!b||DeckDemo.duel.active),battle,{timeout:60000});
   await p.locator('#game-loading').waitFor({state:'hidden',timeout:60000});
   const frames=await p.evaluate(battle=>{
    const d=DeckDemo,s=d.sailing,T=THREE,scene=d.world.root.parent;
    if(!d.paused)document.getElementById('pause').click();
    if(!battle)d.advance(9.2);
    else{
     d.voyage.chance=0;d.duel.practice=true;
     const f=d.duel.foe;
     Object.assign(f,DeckTactics.offset(s,85,-214),{heading:s.heading+32,speed:0});
     f.hull.update(.1);
    }
    d.clearSpeech();
    const sea=scene.getObjectByName('Ocean surface'),u=sea.material.uniforms;
    const renderer=new T.WebGLRenderer({antialias:false});
    const width=600,height=540,rt=new T.WebGLRenderTarget(width,height);
    const camera=new T.OrthographicCamera(-width/2,width/2,height/2,-height/2,.1,1250);
    camera.position.set(310,500,-65);camera.up.set(0,0,-1);camera.lookAt(310,0,-65);
    const ocean=new T.Scene(),mesh=new T.Mesh(sea.geometry,sea.material);
    ocean.add(mesh);mesh.matrixAutoUpdate=false;mesh.matrix.copy(sea.matrixWorld);mesh.frustumCulled=false;
    renderer.setClearColor(0xff00ff);renderer.setRenderTarget(rt);
    function read(){
     renderer.render(ocean,camera);
     const buf=new Uint8Array(width*height*4);renderer.readRenderTargetPixels(rt,0,0,width,height,buf);
     return (x,z)=>{
      const i=(Math.floor(width*.5+x-310)+width*Math.floor(height*.5-z-65))*4;
      return buf[i]===255&&buf[i+1]===0&&buf[i+2]===255;
     };
    }
    // Keep the shipped vertex displacement and fragment rejection. In
    // this pass the remaining pixels encode height instead of colour.
    // Test against the CPU deck outline, including the pointed bow and
    // both ends of each gunwale, not just a patch around the mast.
    const front=new T.Vector2();
    const diagnostic=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...u,front:{value:front}},
     vertexShader:sea.material.vertexShader,
     fragmentShader:sea.material.fragmentShader.replace('vec2 q=pos;',`
      float heightCode=clamp((surfaceHeight+180.)*200.,0.,65535.);
      gl_FragColor=vec4(floor(heightCode/256.)/255.,mod(floor(heightCode),256.)/255.,0.,1.);
      return;
      vec2 q=pos;`)});
    const buffer=new Uint8Array(width*height*4),pt=new T.Vector3();
    function sweep(boats,enabled){
     mesh.material=diagnostic;
     const count=u.hullCount.value;
     if(!enabled)u.hullCount.value=0;
     for(let wave=-245;wave<=245;wave+=35){
      front.set(wave,1);renderer.render(ocean,camera);
      renderer.readRenderTargetPixels(rt,0,0,width,height,buffer);
      for(const boat of boats){
       const i=boat.index;
       const b=u.hullBounds.value[i],frame=u.hullFrames.value[i];
       const line=[StackShip.slice(0),DeckWaterline.cutter(-42),DeckWaterline.raider(-18)][b.z];
       const shift=b.z===0?310:0;
       for(let j=0;j<buffer.length;j+=4){
        if(buffer[j+2]!==0)continue;
        const y=(buffer[j]*256+buffer[j+1])/200-180;
        const k=j/4;
        pt.set(310+(k%width)-width/2+.5,y,height/2-(k/width|0)-65.5).applyMatrix4(frame);
        const x=pt.x+shift;
        if(x<line.aft+.5||x>line.bow-.5||Math.abs(pt.z)>line.beam(x)-.75)continue;
        if(pt.y>=b.w){
         if(!enabled){boat.exposed++;continue;}
         boat.leaks++;
         boat.first??={wave,x,y:pt.y,z:pt.z};
        }
       }
      }
     }
     u.hullCount.value=count;mesh.material=sea.material;
    }
    const results=[];
    for(const model of (battle?['nemesis','brig8']:['cutter2']))for(const side of [-1,1]){
     if(model==='brig8')Object.assign(s,{shipId:model,shipScale:DeckShips.byId(model).scale});
     if(battle)Object.assign(d.duel.foe.pose,{roll:-.18*side,pitch:.07*side,heave:-19});
     Object.assign(s,{roughness:1,cross:1,packet:1,packetTime:600/98,roll:.19*side,pitch:.075*side,
      heave:-9,rain:.9,speed:18,sea:5});
     d.advance(0);
     const count=u.hullCount.value,masked=read();
     u.hullCount.value=0;const unmasked=read();u.hullCount.value=count;
     const boats=[];
     for(let i=0;i<count;i++){
      const b=u.hullBounds.value[i],world=u.hullFrames.value[i].clone().invert();
      const at=(x,z)=>new T.Vector3(x,b.w-20,z).applyMatrix4(world);
      if(Math.abs(b.x-310)>115||Math.abs(b.y)>235)continue;
      let dry=0,control=0,wet=0,n=0;
      for(let x=-14;x<=14;x++)for(let z=-6;z<=6;z++){
       const pt=at(x,z),water=at(x,88+z);
       n++;dry+=masked(pt.x,pt.z);control+=unmasked(pt.x,pt.z);wet+=!masked(water.x,water.z);
      }
      boats.push({index:i,type:b.z,dry,control,wet,n,leaks:0,exposed:0});
     }
     sweep(boats,true);sweep(boats,false);
     results.push({ship:s.shipId||'nemesis',roll:s.roll,boats});
    }
    renderer.setRenderTarget(null);diagnostic.dispose();rt.dispose();renderer.dispose();
    return results;
   },battle);
   console.log(JSON.stringify(frames));
   await p.screenshot({path:out+(battle?'brig-crest':'cutter-crest')+'.png'});
   assert.deepEqual(errors,[]);
   for(const {boats} of frames){
    assert.deepEqual(boats.map(q=>q.type),battle?[0,2]:[1]);
    for(const {n,dry,control,wet,leaks,first,exposed} of boats){
     assert.equal(dry,n);assert.equal(control,0);assert.equal(wet,n);
     assert.ok(exposed>0,'test crest did not reach the unprotected deck');
     assert.equal(leaks,0,JSON.stringify(first));
    }
   }
   if(battle){
    const available=await p.evaluate(()=>{
     const d=DeckDemo,f=d.duel.foe;
     f.flood.sinking=true;f.flood.sink=.4;
     d.advance(0);
     const u=d.world.root.parent.getObjectByName('Ocean surface').material.uniforms;
     return u.hullBounds.value.slice(0,u.hullCount.value).map(q=>q.z);
    });
    assert.ok(!available.includes(2),'a sinking brig must no longer exclude water');
   }
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
