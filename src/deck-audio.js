/* Original scene scores, procedural foley and captain's orders. */
window.DeckAudio=(()=>{
 let ctx,master,noiseBuffer,enabled=true,ready=false,current='',lastPhase='',lastFoot=0,seaGain,windGain;
 const tracks=new Map(),state={scene:'',enabled:true,voiceAvailable:false,errors:[],effects:0};
 const button=document.createElement('button');button.id='audio-toggle';button.type='button';button.innerHTML=DeckCargoArt.icon('hudSound');button.title='声音：开启 · 点击静音';button.setAttribute('aria-label',button.title);Object.assign(button.style,{position:'fixed',right:'12px',top:'76px',zIndex:35,width:'36px',height:'34px',padding:'2px',background:'#143b4b',color:'#fff',border:'1px solid #a5c6c6',borderRadius:'8px'});document.body.append(button);
 // Ship one clip bank, with isolated cuts indexed in seconds. Decode only
 // after a real gesture. The WebAudio clock schedules the natural release.
 const {src,cues}=DeckCaptainOrders;
 let cooBuffer,cooVoice,bank,decoding,voice,lastVolley=-10,krakenBuffer;
 // Seconds of source audio, gain and playback rate. A strike and a below-
 // water breach can be heard together without retriggering the same hit.
 const krakenClips={
  surge:[.19,2.43,.74,1],strain:[12.41,2.61,.92,.95],tear:[6.08,1.84,.86,.92],
  deck:[3.19,.92,.85,.78],pierce:[5.45,.62,.72,.84],
  plunge:[8.84,3.25,.92,.93],dive:[8.85,2.08,.49,1.2]
 };
 const krakenSources=new Set();
 const navalClips={
  musket:{offsets:[0,2],length:.44,level:.35},
  cannon:{offsets:[0,2],length:1.92,level:1.02},
  splash:{offsets:[4,5.86],length:1.78,level:.82},
  timber:{offsets:[7.72,8.79],length:.98,level:1}
 };
 const navalSources=new Set(),bursts=new Map();
 let cheerBuffer;
 state.cheers=0;
 let navalBuffer,navalBus,lookoutBank;
 const lookoutCues=window.DeckGiantCalls?.cues||{};
 state.naval={cannon:0,splash:0,timber:0,musket:0};
 const pending=[];
 Object.assign(state,{calls:0,lastCall:'',speaking:''});
 function warm(){
  if(!ctx||decoding)return;
  if(window.DeckGiantCalls)fetch(DeckGiantCalls.src).then(r=>r.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes))
   .then(buffer=>{lookoutBank=buffer;state.lookoutReady=true;pump();}).catch(()=>state.errors.push('giant-lookout'));
  fetch(DeckNavalFoley).then(r=>r.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes))
   .then(buffer=>{navalBuffer=buffer;state.navalReady=true;}).catch(()=>state.errors.push('naval'));
  fetch(DeckCrewCheer).then(r=>r.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes))
   .then(buffer=>{cheerBuffer=buffer;state.cheerReady=true;}).catch(()=>state.errors.push('crew-cheer'));
  fetch(DeckKrakenFoley).then(r=>r.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes))
   .then(buffer=>{krakenBuffer=buffer;state.krakenReady=true;}).catch(()=>state.errors.push('kraken'));
  fetch(DeckPigeon).then(r=>r.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{cooBuffer=buffer;}).catch(()=>state.errors.push('pigeon'));
  decoding=fetch(src).then(r=>{if(!r.ok)throw Error('order audio');return r.arrayBuffer()})
   .then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{
    bank=buffer;state.voiceAvailable=true;pump();
   }).catch(()=>{pending.length=0;state.errors.push('captain-orders');});
 }
 function coo(id){
  if(!cooBuffer||!ready||!enabled||document.hidden||window.DeckDemo?.paused)return;
  cooVoice?.stop();
  const sound=ctx.createBufferSource();
  sound.buffer=cooBuffer;sound.playbackRate.value=id===6?.91:1.08;
  sound.connect(master);cooVoice=sound;state.lastCoo=id;
  sound.onended=()=>{sound.disconnect();if(cooVoice===sound)cooVoice=null;};
  sound.start();
 }
 function kraken(key){
  if(!krakenBuffer||!ready||!enabled||document.hidden||window.DeckDemo?.paused||!Object.hasOwn(krakenClips,key))return;
  const [start,duration,level,rate]=krakenClips[key],source=ctx.createBufferSource(),gain=ctx.createGain();
  const now=ctx.currentTime,end=now+duration/rate;
  source.buffer=krakenBuffer;source.playbackRate.value=rate;
  gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(level,now+.012);
  gain.gain.setValueAtTime(level,end-.12);gain.gain.linearRampToValueAtTime(0,end);
  source.connect(gain).connect(master);krakenSources.add(source);
  source.onended=()=>{krakenSources.delete(source);source.disconnect();gain.disconnect();};
  source.start(now,start,duration);state.lastKraken=key;state.effects++;
 }
 // Called by the projectile at muzzle exit and again only on contact.
 // Short offsets separate the guns in a battery without scheduling a hit
 // in advance. A missed round keeps flying until it crosses a real wave.
 function naval(kind,point){
  const d=window.DeckDemo,clip=navalClips[kind];
  if(!clip||!navalBuffer||!ready||!enabled||document.hidden||d?.paused||d?.dive?.state.paused)return;
  const now=ctx.currentTime,burst=bursts.get(kind);
  const group=burst&&now-burst.at<.065?burst:{at:now,count:0};
  bursts.set(kind,group);
  const i=group.count++;
  if(i>=5)return;
  if(!navalBus){
   navalBus=ctx.createDynamicsCompressor();
   navalBus.threshold.value=-9;navalBus.knee.value=5;
   navalBus.ratio.value=5;navalBus.attack.value=.003;navalBus.release.value=.16;
   navalBus.connect(master);
  }
  let pan=0,far=0;
  if(d?.camera&&Number.isFinite(point?.north)&&Number.isFinite(point?.east)){
   const p=DeckTactics.local(d.sailing,point);
   const screen=new THREE.Vector3(310+p.x,point.y??-40,p.z).project(d.camera);
   pan=Math.min(.78,Math.max(-.78,screen.x*.84));
   far=Math.min(1,Math.max(0,(Math.hypot(p.x,p.z)-150)/840));
  }
  const index=state.naval[kind]++,offset=clip.offsets[index%2];
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain(),stereo=ctx.createStereoPanner();
  source.buffer=navalBuffer;source.playbackRate.value=(kind==='musket'?1.9:1)+[0,-.032,.046,-.051,.022][index%5];
  filter.type='lowpass';filter.frequency.value=16500*Math.pow(.25,far);filter.Q.value=.55;
  gain.gain.value=clip.level*(1-.32*far)*[1,.51,.36,.27,.19][i];
  stereo.pan.value=pan;
  source.connect(filter).connect(gain).connect(stereo).connect(navalBus);
  navalSources.add(source);
  source.onended=()=>{navalSources.delete(source);source.disconnect();filter.disconnect();gain.disconnect();stereo.disconnect();};
  source.start(now+i*.021,offset,clip.length);state.effects++;
 }
 function cheer(){
  if(!ready||!enabled||!cheerBuffer||document.hidden||window.DeckDemo?.paused||window.DeckDemo?.dive?.state.paused)return;
  const source=ctx.createBufferSource();
  source.buffer=cheerBuffer;source.connect(master);navalSources.add(source);
  source.onended=()=>{navalSources.delete(source);source.disconnect()};
  source.start();state.cheers++;state.effects++;
 }
 function silence(){
  for(const source of navalSources)source.stop();
  navalSources.clear();bursts.clear();
  for(const source of krakenSources)source.stop();
  krakenSources.clear();
  if(cooVoice){cooVoice.stop();cooVoice=null;}
  pending.length=0;
  if(voice){voice.onended=null;voice.stop();voice.disconnect();voice=null;}
  state.speaking='';
 }
 function pump(){
  if(voice||!bank||!ready||!enabled||document.hidden||window.DeckDemo?.paused)return;
  while(pending.length){
   const {key,time}=pending.shift();
   if(ctx.currentTime-time>3.1)continue;
   const isLookout=key.startsWith('giant-'),call=key.slice(6);
   if(isLookout&&(!lookoutBank||window.DeckDemo?.giant?.state.call?.audio!==call))continue;
   const [start,duration]=isLookout?lookoutCues[call]:cues[key],source=ctx.createBufferSource();
   source.buffer=isLookout?lookoutBank:bank;source.connect(master);
   if(isLookout)state.lastLookout=call;
   voice=source;
   state.speaking=state.lastCall=key;state.calls++;
   source.onended=()=>{source.disconnect();if(voice===source){voice=null;state.speaking='';pump();}};
   source.start(0,start,duration);return;
  }
 }
 function lookout(key){
  if(!Object.hasOwn(lookoutCues,key)||!enabled||!ctx||document.hidden||window.DeckDemo?.paused)return;
  // The deckhand must be heard while a counter can still be chosen.
  // Never queue it behind a stale captain's order or restart a live bark.
  if(state.speaking==='giant-'+key)return;
  if(['solid','fireball','chain'].includes(key)&&voice)silence();
  pending.length=0;
  pending.push({key:'giant-'+key,time:ctx.currentTime});pump();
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
 function effect(kind){if(!ready||!enabled||document.hidden)return;const now=ctx.currentTime,source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();source.buffer=noiseBuffer;filter.type='lowpass';const splash=kind==='splash',anchor=kind==='anchor';filter.frequency.value=splash?1700:anchor?900:3500;const length=splash?.5:anchor?.35:.045;gain.gain.setValueAtTime(splash?.18:anchor?.13:.035,now);gain.gain.exponentialRampToValueAtTime(.001,now+length);source.connect(filter).connect(gain).connect(master);source.start(now);source.stop(now+length);source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};state.effects++;}
 function choose(d){if(d.fte?.cinematic||d.galley?.phase==='cg')return 'story';if(d.duel?.active||d.giant?.state.active||['battle','escape'].includes(d.fte?.state.stage))return 'battle';if(document.querySelector('#chart-panel[open]'))return 'chart';if(d.fishing?.active||d.dive?.active())return 'fishing';if(d.ports.state.docked){const service=d.shore.state.service,node=d.shore.state.actors?.[6]?.node?.replace(/Inside$/,'');return ({crew:'tavern',market:'market',yard:'workshop',board:'commission',story:'lighthouse'})[service||node]||(d.ports.state.docked==='b'?'ironharbor':'harbor');}if(d.sailing.roughness>.65)return 'storm';return 'voyage';}

 function update(d){if(!d)return;const scene=choose(d);state.scene=scene;if(!ready)return;const paused=d.paused||d.dive?.state.paused||document.hidden;
  if(paused||!enabled)silence();
  if(scene!==current){current=scene;if(!tracks.has(scene)){const a=new Audio(DeckAudioData[scene]);a.loop=true;a.volume=0;a.onerror=()=>state.errors.push(scene);tracks.set(scene,a);}}
  for(const [name,a]of tracks){const target=enabled&&!paused&&name===scene?(voice?.085:.28):0;a.volume+=(target-a.volume)*.08;if(target>0&&a.paused)a.play().catch(()=>{});if(target===0&&a.volume<.002)a.pause();}
  const phase=d.ports.state.phase;if(phase!==lastPhase){if(['weighing','anchoring','departing'].includes(phase))effect('anchor');lastPhase=phase;}
  seaGain.gain.setTargetAtTime(enabled&&!paused?.025:0,ctx.currentTime,.3);windGain.gain.setTargetAtTime(enabled&&!paused?.04*d.sailing.roughness:0,ctx.currentTime,.3);
  const moving=d.ports.state.docked?d.shore.state.actors?.[6]?.moving:d.sim.crew[6]?.moving;if(moving&&d.sailing.time-lastFoot>.35){effect('foot');lastFoot=d.sailing.time;}
 }
 button.onclick=async()=>{await unlock();enabled=!enabled;if(!enabled)silence();state.enabled=enabled;button.innerHTML=DeckCargoArt.icon(enabled?'hudSound':'hudMute');button.title=enabled?'声音：开启 · 点击静音':'声音：关闭 · 点击开启';button.setAttribute('aria-label',button.title);};
 document.addEventListener('keydown',()=>{unlock().catch(e=>state.errors.push(e.message));},{once:true});document.addEventListener('pointerdown',()=>{unlock().catch(e=>state.errors.push(e.message));},{once:true});document.addEventListener('click',e=>{if(e.target.closest('button'))effect('click');});document.addEventListener('visibilitychange',()=>{if(document.hidden){silence();for(const a of tracks.values())a.pause();}});
 return {update,effect,naval,kraken,coo,cheer,command,lookout,silence,state,choose,unlock};
})();
