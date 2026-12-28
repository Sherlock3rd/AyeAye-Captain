/* Original scene scores, procedural foley and captain's orders. */
window.DeckAudio=(()=>{
 let ctx,master,noiseBuffer,enabled=true,ready=false,current='',lastShot=0,lastSplash=0,lastPhase='',lastFoot=0,seaGain,windGain;
 const tracks=new Map(),state={scene:'',enabled:true,voiceAvailable:false,errors:[],effects:0};
 const button=document.createElement('button');button.id='audio-toggle';button.type='button';button.textContent='♫';button.title='声音：开启 · 点击静音';button.setAttribute('aria-label',button.title);Object.assign(button.style,{position:'fixed',right:'12px',top:'76px',zIndex:35,width:'36px',height:'34px',padding:'2px',background:'#143b4b',color:'#fff',border:'1px solid #a5c6c6',borderRadius:'8px'});document.body.append(button);
 // Ship one clip bank, with isolated cuts indexed in seconds. Decode only
 // after a real gesture. The WebAudio clock schedules the natural release.
 const {src,cues}=DeckCaptainOrders;
 let bank,decoding,voice,lastVolley=-10;
 const pending=[];
 Object.assign(state,{calls:0,lastCall:'',speaking:''});
 function warm(){
  if(!ctx||decoding)return;
  decoding=fetch(src).then(r=>{if(!r.ok)throw Error('order audio');return r.arrayBuffer()})
   .then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{
    bank=buffer;state.voiceAvailable=true;pump();
   }).catch(()=>{pending.length=0;state.errors.push('captain-orders');});
 }
 function silence(){
  pending.length=0;
  if(voice){voice.onended=null;voice.stop();voice.disconnect();voice=null;}
  state.speaking='';
 }
 function pump(){
  if(voice||!bank||!ready||!enabled||document.hidden||window.DeckDemo?.paused)return;
  while(pending.length){
   const {key,time}=pending.shift();
   if(ctx.currentTime-time>3.1)continue;
   const [start,duration]=cues[key],source=ctx.createBufferSource();
   source.buffer=bank;source.connect(master);
   voice=source;
   state.speaking=state.lastCall=key;state.calls++;
   source.onended=()=>{source.disconnect();if(voice===source){voice=null;state.speaking='';pump();}};
   source.start(0,start,duration);return;
  }
 }
 function command(key){
  if(!Object.hasOwn(cues,key)||!enabled||!ctx||document.hidden||window.DeckDemo?.paused)return false;
  if(key==='anchor'||key==='weigh'){
   // If the captain reverses the windlass, do not call out a stale order.
   const other=key==='anchor'?'weigh':'anchor';
   if(state.speaking===other)silence();
   for(let i=pending.length-1;i>=0;i--)if(pending[i].key===other)pending.splice(i,1);
  }
  if(key==='volley'){
   if(ctx.currentTime-lastVolley<3)return false;
   lastVolley=ctx.currentTime;
  }
  if(pending.at(-1)?.key===key)return false;
  if(pending.length>=2)pending.shift();
  pending.push({key,time:ctx.currentTime});pump();return true;
 }
 async function unlock(){if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();master.gain.value=.55;master.connect(ctx.destination);noiseBuffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const d=noiseBuffer.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;}if(!seaGain){seaGain=ctx.createGain();windGain=ctx.createGain();for(const [gain,hz]of [[seaGain,450],[windGain,1300]]){const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();source.buffer=noiseBuffer;source.loop=true;filter.type='lowpass';filter.frequency.value=hz;gain.gain.value=0;source.connect(filter).connect(gain).connect(master);source.start();}}warm();await ctx.resume();ready=true;pump();}
 function effect(kind){if(!ready||!enabled||document.hidden)return;const now=ctx.currentTime,source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();source.buffer=noiseBuffer;filter.type='lowpass';const cannon=kind==='cannon',splash=kind==='splash',anchor=kind==='anchor';filter.frequency.value=cannon?450:splash?1700:anchor?900:3500;const length=cannon?.65:splash?.5:anchor?.35:.045;gain.gain.setValueAtTime(cannon?.7:splash?.18:anchor?.13:.035,now);gain.gain.exponentialRampToValueAtTime(.001,now+length);source.connect(filter).connect(gain).connect(master);source.start(now);source.stop(now+length);source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};state.effects++;}
 function choose(d){if(d.fte?.cinematic)return 'story';if(d.duel?.active||['battle','escape'].includes(d.fte?.state.stage))return 'battle';if(document.querySelector('#chart-panel[open]'))return 'chart';if(d.fishing?.active)return 'fishing';if(d.ports.state.docked){const service=d.shore.state.service,node=d.shore.state.actors?.[6]?.node?.replace(/Inside$/,'');return ({crew:'tavern',market:'market',yard:'workshop',board:'commission',story:'lighthouse'})[service||node]||(d.ports.state.docked==='b'?'ironharbor':'harbor');}if(d.sailing.roughness>.65)return 'storm';return 'voyage';}

 function update(d){if(!d)return;const scene=choose(d);state.scene=scene;if(!ready)return;const paused=d.paused||document.hidden;
  if(paused||!enabled)silence();
  if(scene!==current){current=scene;if(!tracks.has(scene)){const a=new Audio(DeckAudioData[scene]);a.loop=true;a.volume=0;a.onerror=()=>state.errors.push(scene);tracks.set(scene,a);}}
  for(const [name,a]of tracks){const target=enabled&&!paused&&name===scene?(voice?.085:.28):0;a.volume+=(target-a.volume)*.08;if(target>0&&a.paused)a.play().catch(()=>{});if(target===0&&a.volume<.002)a.pause();}
  const shots=d.salvo.fired+(d.duel?.incoming||0),splashes=d.salvo.splashes;if(shots>lastShot)effect('cannon');if(splashes>lastSplash)effect('splash');lastShot=shots;lastSplash=splashes;
  const phase=d.ports.state.phase;if(phase!==lastPhase){if(['weighing','anchoring','departing'].includes(phase))effect('anchor');lastPhase=phase;}
  seaGain.gain.setTargetAtTime(enabled&&!paused?.025:0,ctx.currentTime,.3);windGain.gain.setTargetAtTime(enabled&&!paused?.04*d.sailing.roughness:0,ctx.currentTime,.3);
  const moving=d.ports.state.docked?d.shore.state.actors?.[6]?.moving:d.sim.crew[6]?.moving;if(moving&&d.sailing.time-lastFoot>.35){effect('foot');lastFoot=d.sailing.time;}
 }
 button.onclick=async()=>{await unlock();enabled=!enabled;if(!enabled)silence();state.enabled=enabled;button.textContent=enabled?'♫':'♩';button.title=enabled?'声音：开启 · 点击静音':'声音：关闭 · 点击开启';button.setAttribute('aria-label',button.title);};
 document.addEventListener('keydown',()=>{unlock().catch(e=>state.errors.push(e.message));},{once:true});document.addEventListener('pointerdown',()=>{unlock().catch(e=>state.errors.push(e.message));},{once:true});document.addEventListener('click',e=>{if(e.target.closest('button'))effect('click');});document.addEventListener('visibilitychange',()=>{if(document.hidden){silence();for(const a of tracks.values())a.pause();}});
 return {update,effect,command,silence,state,choose,unlock};
})();
