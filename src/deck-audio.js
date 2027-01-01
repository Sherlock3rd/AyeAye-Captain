/* Shipboard ambience, procedural foley and captain's orders. */
window.DeckAudio=(()=>{
 let ctx,master,noiseBuffer,enabled=true,ready=false,lastPhase='',lastFoot=0,seaGain,windGain;
 const state={scene:'',enabled,volume:1,voiceAvailable:false,errors:[],effects:0};
 // Apply preferences to an existing context only. Creating or resuming it
 // still requires the original user gesture. Preserve the authored mix at 100%.
 function applyLevel(){if(master)master.gain.value=enabled ? .55*state.volume : 0;}
 function changed(){
  applyLevel();
  window.dispatchEvent(new CustomEvent('deck-audio-change',{detail:{enabled,volume:state.volume}}));
 }
 function setVolume(value){
  if(!Number.isFinite(value))return;
  const next=Math.max(0,Math.min(1,value));
  if(state.volume===next)return;
  state.volume=next;changed();
 }
 const button=document.createElement('button');button.id='audio-toggle';button.type='button';button.innerHTML=DeckCargoArt.icon('hudSound');button.title='声音与船上演奏';button.setAttribute('aria-label',button.title);Object.assign(button.style,{position:'fixed',right:'12px',top:'76px',zIndex:35,width:'36px',height:'34px',padding:'2px',background:'#143b4b',color:'#fff',border:'1px solid #a5c6c6',borderRadius:'8px'});document.body.append(button);
 // Both captains use the same cue timings. A menu gesture may unlock
 // audio before the choice, so decode only the bank of the actual voyage.
 const {cues}=DeckCaptainOrders;
 let cooBuffer,cooVoice,bank,decoding,warming,voice,lastVolley=-10,krakenBuffer;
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
  if(!ctx)return;
  warmOrders();
  if(warming)return;
  warming=true;
  if(window.DeckGiantCalls)fetch(DeckGiantCalls.src).then(r=>r.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes))
   .then(buffer=>{lookoutBank=buffer;state.lookoutReady=true;pump();}).catch(()=>state.errors.push('giant-lookout'));
  fetch(DeckNavalFoley).then(r=>r.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes))
   .then(buffer=>{navalBuffer=buffer;state.navalReady=true;}).catch(()=>state.errors.push('naval'));
  fetch(DeckCrewCheer).then(r=>r.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes))
   .then(buffer=>{cheerBuffer=buffer;state.cheerReady=true;}).catch(()=>state.errors.push('crew-cheer'));
  fetch(DeckKrakenFoley).then(r=>r.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes))
   .then(buffer=>{krakenBuffer=buffer;state.krakenReady=true;}).catch(()=>state.errors.push('kraken'));
  fetch(DeckPigeon).then(r=>r.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{cooBuffer=buffer;}).catch(()=>state.errors.push('pigeon'));
 }
 function warmOrders(){
  if(!ctx||decoding||document.body.classList?.contains('at-title'))return;
  const src=window.DeckCharacterArt?.captainGender==='female'?DeckCaptainOrders.femaleSrc:DeckCaptainOrders.src;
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
 // Short unpitched pressure hit under the splinter and water samples.
 function ram(power){
  if(!ready||!enabled||document.hidden||window.DeckDemo?.paused)return;
  const at=ctx.currentTime,src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
  src.buffer=noiseBuffer;filter.type='lowpass';filter.Q.value=2.4;
  filter.frequency.setValueAtTime(290,at);filter.frequency.exponentialRampToValueAtTime(48,at+.33);
  gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(power*1.85,at+.013);
  gain.gain.exponentialRampToValueAtTime(.001,at+.62);
  src.connect(filter).connect(gain).connect(navalBus||master);navalSources.add(src);
  src.onended=()=>{navalSources.delete(src);src.disconnect();filter.disconnect();gain.disconnect()};
  src.start(at);src.stop(at+.65);state.effects++;
 }
 // A short wooden knock followed by the two brass rims ringing together.
 function clink(){
  if(!ready||!enabled||document.hidden||window.DeckDemo?.paused)return;
  const at=ctx.currentTime;
  for(const [hz,level,length] of [[326,.14,.064],[1863,.052,.19],[2695,.026,.12]]){
   const src=ctx.createOscillator(),gain=ctx.createGain();
   src.frequency.value=hz;
   gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(level,at+.002);
   gain.gain.exponentialRampToValueAtTime(.0001,at+length);
   src.connect(gain).connect(master);src.start(at);src.stop(at+length);
   src.onended=()=>{src.disconnect();gain.disconnect()};
  }
  state.effects++;
 }
 function cheer(){
  if(!ready||!enabled||!cheerBuffer||document.hidden||window.DeckDemo?.paused||window.DeckDemo?.dive?.state.paused)return;
  const source=ctx.createBufferSource();
  source.buffer=cheerBuffer;source.connect(master);navalSources.add(source);
  source.onended=()=>{navalSources.delete(source);source.disconnect()};
  source.start();state.cheers++;state.effects++;
 }
 function silence(){
  for(const src of textures)src.stop();textures.clear();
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
 async function unlock(){if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();master=ctx.createGain();applyLevel();master.connect(ctx.destination);noiseBuffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);const d=noiseBuffer.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;}if(!seaGain){seaGain=ctx.createGain();windGain=ctx.createGain();for(const [gain,hz]of [[seaGain,450],[windGain,1300]]){const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();source.buffer=noiseBuffer;source.loop=true;filter.type='lowpass';filter.frequency.value=hz;gain.gain.value=0;source.connect(filter).connect(gain).connect(master);source.start();}}warm();await ctx.resume();ready=true;pump();}
 function effect(kind){if(!ready||!enabled||document.hidden)return;const now=ctx.currentTime,source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();source.buffer=noiseBuffer;filter.type='lowpass';const splash=kind==='splash',anchor=kind==='anchor';filter.frequency.value=splash?1700:anchor?900:3500;const length=splash?.5:anchor?.35:.045;gain.gain.setValueAtTime(splash?.18:anchor?.13:.035,now);gain.gain.exponentialRampToValueAtTime(.001,now+length);source.connect(filter).connect(gain).connect(master);source.start(now);source.stop(now+length);source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};state.effects++;}
 // Short, irregular, unpitched noises use the same master as the surf.
 // There is no environmental music playlist.
 let nextSound=0,lastPlace='';
 const textures=new Set();
 function texture(place){
  const now=ctx.currentTime;
  if(place!==lastPlace){
   for(const src of textures)src.stop();
   lastPlace=place;nextSound=now+.7+Math.random()*1.2;
  }
  if(now<nextSound||voice)return;
  nextSound=now+4+Math.random()*7;
  const burst=(hz,q,level,length,delay=0,end=hz)=>{
   const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),gain=ctx.createGain(),at=now+delay;
   src.buffer=noiseBuffer;src.loop=true;f.type='bandpass';f.Q.value=q;
   f.frequency.setValueAtTime(hz,at);f.frequency.exponentialRampToValueAtTime(end,at+length);
   gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(level,at+Math.min(.03,length/4));
   gain.gain.exponentialRampToValueAtTime(.0001,at+length);
   src.connect(f).connect(gain).connect(master);textures.add(src);
   src.onended=()=>{textures.delete(src);src.disconnect();f.disconnect();gain.disconnect();};
   src.start(at,Math.random()*.5);src.stop(at+length+.015);
  };
  switch(place){
   case 'underwater':
    for(let n=0;n<4;n++)burst(370+Math.random()*150,18,.07,.18,n*.094,1080+Math.random()*900);
    break;
   case 'tavern':
    burst(2960,38,.085,.28);burst(3430,39,.07,.23,.08);burst(320,3,.11,.2,.32);
    break;
   case 'workshop':
    burst(440,4,.15,.26);burst(2530,9,.05,.14);burst(490,4,.1,.24,.38);break;
   case 'commission':case 'market':
    burst(2450,.65,.024,.35,0,950);burst(1570,.85,.017,.28,.21,2900);break;
   case 'storm':burst(116,1.2,.17,1.65,0,63);break;
   case 'harbor':case 'ironharbor':case 'voyage':case 'fishing':case 'lighthouse':
    burst(310,8,.052,.8,0,165);burst(236,6,.03,.47,.52,340);break;
  }
 }
 function choose(d){if(d.fte?.cinematic||d.galley?.phase==='cg')return 'story';if(d.kraken?.active()||d.duel?.active||d.giant?.state.active||['battle','escape'].includes(d.fte?.state.stage))return 'battle';if(document.querySelector('#chart-panel[open]'))return 'chart';if(d.fishing?.active||d.dive?.active())return 'fishing';if(d.ports.state.docked){const service=d.shore.state.service,node=d.shore.state.actors?.[6]?.node?.replace(/Inside$/,'');return ({crew:'tavern',market:'market',yard:'workshop',board:'commission',story:'lighthouse'})[service||node]||(d.ports.state.docked==='b'?'ironharbor':'harbor');}if(d.sailing.roughness>.65)return 'storm';return 'voyage';}

 function update(d){if(!d)return;const scene=choose(d);state.scene=scene;if(!ready)return;const paused=d.paused||d.dive?.state.paused||document.hidden;
  if(paused||!enabled)silence();
  const phase=d.ports.state.phase;if(phase!==lastPhase){if(['weighing','anchoring','departing'].includes(phase))effect('anchor');lastPhase=phase;}
  // Sheltered interiors, a submerged rumble, open swells and storm gusts.
  const inside=['tavern','market','commission','workshop','lighthouse'].includes(scene);
  const below=d.dive?.active(),harbor=d.ports.state.docked,weather=d.sailing.roughness||0;
  if(enabled&&!paused)texture(below?'underwater':scene);
  const swell=.84+.16*Math.sin(ctx.currentTime*1.12);
  const water=below?.075:inside?.006:harbor?.018:.033+.016*weather;
  const breeze=below||inside?0:harbor?.005:.009+.055*weather;
  const live=enabled&&!paused;
  seaGain.gain.setTargetAtTime(live?water*swell:0,ctx.currentTime,.3);
  windGain.gain.setTargetAtTime(live?breeze*(1.8-swell):0,ctx.currentTime,.3);
  const moving=d.ports.state.docked?d.shore.state.actors?.[6]?.moving:d.sim.crew[6]?.moving;if(moving&&d.sailing.time-lastFoot>.35){effect('foot');lastFoot=d.sailing.time;}
 }
 function setEnabled(value){
  if(typeof value!=='boolean'||enabled===value)return;
  state.enabled=enabled=value;
  if(!enabled)silence();
  button.innerHTML=DeckCargoArt.icon(enabled?'hudSound':'hudMute');
  changed();
 }
 function mute(){setEnabled(!enabled);}
 document.addEventListener('keydown',()=>{unlock().catch(e=>state.errors.push(e.message));},{once:true});document.addEventListener('pointerdown',()=>{unlock().catch(e=>state.errors.push(e.message));},{once:true});document.addEventListener('click',e=>{if(e.target.closest('button'))effect('click');});document.addEventListener('visibilitychange',()=>{if(document.hidden){silence();window.DeckDemo?.music?.player.mixHidden?.();if(seaGain){seaGain.gain.setTargetAtTime(0,ctx.currentTime,.03);windGain.gain.setTargetAtTime(0,ctx.currentTime,.03);}}});
 return {get ready(){return ready},mute,setEnabled,setVolume,button,update,effect,naval,ram,kraken,coo,cheer,clink,command,lookout,silence,state,choose,unlock,warmOrders};
})();
