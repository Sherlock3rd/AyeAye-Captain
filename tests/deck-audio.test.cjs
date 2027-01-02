const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');

function fixture(){
 const changes=[],gains=[],takes=[],sources=[],requests=[];
 let clock=0,resumes=0;
 class Node {
  constructor(){this.gain={value:1};this.frequency={};this.playbackRate={};}
  connect(target){this.target=target;return target;}
  start(){this.live=true;}
  stop(){this.live=false;}
  disconnect(){}
 }
 class Context{
  constructor(){this.destination={};this.currentTime=0;this.sampleRate=32;}
  createGain(){const gain=new Node();gains.push(gain);return gain;}
  createBuffer(){return {getChannelData:()=>new Float32Array(32)};}
  createBiquadFilter(){return new Node();}
  createBufferSource(){const source=new Node();sources.push(source);return source;}
  async decodeAudioData(){return {};}
  async resume(){resumes++;}
 }
 class Take{
  constructor(){this.paused=true;this.readyState=4;this.calls=0;takes.push(this);}
  load(){}
  pause(){this.paused=true;}
  async play(){this.calls++;this.paused=false;}
 }
 const win=new EventTarget();
 Object.assign(win,{window:win,AudioContext:Context,CustomEvent,Audio:Take,
  performance:{now:()=>clock},
  document:{createElement:()=>({style:{},setAttribute(){}}),body:{append(){}},addEventListener(){}},
  DeckCargoArt:{icon:k=>k},DeckCaptainOrders:{src:'orders',femaleSrc:'female-orders',cues:{ready:[0,1]}},
  DeckNavalFoley:'naval',DeckCrewCheer:'crowd',DeckKrakenFoley:'monster',DeckPigeon:'pigeon',
  fetch:async url=>{requests.push(url);return {ok:true,arrayBuffer:async()=>new ArrayBuffer(0)};}});
 const sandbox=vm.createContext(win);
 for(const k of ['audio','recital'])vm.runInContext(fs.readFileSync(require.resolve('../src/deck-'+k+'.js'),'utf8'),sandbox);
 win.addEventListener('deck-audio-change',e=>changes.push(e.detail));
 return {audio:win.DeckAudio,player:win.DeckRecital.mixer({piano:'a','piano-boss':'b'}),
  win,requests,changes,gains,takes,sources,resumes:()=>resumes,advance:ms=>clock+=ms};
}

test('an early title gesture warms effects, then exactly one order bank follows the chosen captain',async()=>{
 for(const gender of ['female','male']){
  const {win,audio,requests}=fixture();
  let title=true;
  win.document.body.classList={contains:key=>key==='at-title'&&title};
  await audio.unlock();
  assert.ok(requests.includes('naval'));
  assert.deepEqual(requests.filter(r=>r.includes('orders')),[]);
  title=false;win.DeckCharacterArt={captainGender:gender};
  audio.warmOrders();await audio.unlock();
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(requests.filter(r=>r.includes('orders')),[gender==='female'?'female-orders':'orders']);
  assert.equal(audio.state.voiceAvailable,true);
  assert.equal(requests.filter(r=>r==='naval').length,1);
 }
});

test('restoring sound preferences does not unlock playback, and shortcut changes preserve the volume',()=>{
 const {audio:a,changes,gains,resumes}=fixture();
 assert.equal(a.state.enabled,true);assert.equal(a.state.volume,1);
 a.setEnabled(false);a.setEnabled(false);a.setVolume(.35);a.setVolume(.35);
 a.setVolume(NaN);a.setVolume('1');a.setEnabled('false');
 assert.equal(a.button.innerHTML,'hudMute');
 assert.equal(a.ready,false);assert.equal(gains.length,0);assert.equal(resumes(),0);
 a.mute();assert.equal(a.button.innerHTML,'hudSound');
 assert.deepEqual(changes.map(e=>[e.enabled,e.volume]),[[false,1],[false,.35],[true,.35]]);
 a.setVolume(-2);assert.equal(a.state.volume,0);assert.equal(a.state.enabled,true);
 a.setVolume(2);assert.equal(a.state.volume,1);
 assert.equal(resumes(),0);
});

test('a finished drop is audible before the weigh call, but a reversed haul is cancelled',async()=>{
 const {audio:a,win,sources}=fixture();
 Object.assign(win.DeckCaptainOrders.cues,{anchor:[0,1.64],weigh:[2,1.53]});
 win.DeckDemo={sailing:{anchored:false}};
 await a.unlock();await new Promise(resolve=>setImmediate(resolve));
 assert.ok(a.command('anchor'));
 const first=sources.at(-1);
 win.DeckDemo.sailing.anchored=true;
 assert.ok(a.command('weigh'));
 assert.equal(a.state.speaking,'anchor');assert.equal(first.live,true);
 first.onended();
 assert.equal(a.state.speaking,'weigh');
 const hauling=sources.at(-1);
 assert.ok(a.command('anchor'));
 assert.equal(hauling.live,false);
 assert.equal(a.state.speaking,'anchor');
 a.silence();
 assert.equal(a.state.speaking,'');
});

test('ambient loops and speech share the original master, silence clears the speaking order immediately',async()=>{
 const {audio:a,gains,sources,resumes}=fixture();
 a.setEnabled(false);a.setVolume(.4);await a.unlock();
 await new Promise(resolve=>setImmediate(resolve));
 const [master,sea,wind,deck]=gains;
 assert.equal(resumes(),1);assert.equal(master.gain.value,0);
 assert.equal(sea.target,master);assert.equal(wind.target,master);assert.equal(deck.target,master);
 assert.equal(a.command('ready'),false);
 a.mute();assert.equal(master.gain.value,.55*.4);
 assert.equal(a.command('ready'),true);assert.equal(a.state.speaking,'ready');
 const voice=sources.at(-1);
 assert.equal(voice.target,master);assert.ok(voice.live);
 a.setVolume(.5);assert.equal(master.gain.value,.275);assert.ok(voice.live);
 a.setEnabled(false);assert.equal(a.state.speaking,'');assert.equal(voice.live,false);
 a.setVolume(.7);assert.equal(master.gain.value,0);
 a.setEnabled(true);assert.equal(master.gain.value,.55*.7);assert.equal(resumes(),1);
});

test('both instrument tracks keep their crossfade and speech ducking when output changes, without a restart',()=>{
 const {player:p,takes,advance}=fixture();
 p.setOutput(.5);assert.equal(takes.length,0);
 p.start('piano');p.mix(false,false,.48);
 const [normal,boss]=takes;
 assert.equal(normal.volume,.24);assert.equal(boss.volume,0);
 advance(150);p.mix(true,false,.14);
 const before=[normal.volume,boss.volume];assert.ok(before.every(v=>v>0));
 assert.ok(Math.abs(Math.hypot(...before)-.07)<1e-8);
 p.setOutput(0);assert.ok(takes.every(a=>a.muted&&a.volume===0));
 p.setOutput(1);assert.ok(takes.every((a,i)=>!a.muted&&a.volume===2*before[i]&&a.calls===1));
 p.mixHidden();p.setOutput(.2);assert.ok(takes.every(a=>a.paused&&a.calls===1));
});
