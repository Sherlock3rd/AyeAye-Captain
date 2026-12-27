/* Original synthesized soundscape: no samples, network or autoplay. */
(()=>{'use strict';
 let context,master,seaGain,enabled=false,volume=.3,lastState=null,lastTick=-1,lastMusic=-1;
 function initialize(){
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw Error('当前浏览器不支持音频');
  context=new AC();master=context.createGain();master.gain.value=0;master.connect(context.destination);
  const buffer=context.createBuffer(1,context.sampleRate*4,context.sampleRate),data=buffer.getChannelData(0);let value=0,seed=428;
  for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;value=(value+((seed/4294967296)*2-1)*.03)/1.03;data[i]=value*4;}
  const noise=context.createBufferSource();noise.buffer=buffer;noise.loop=true;
  const filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=650;seaGain=context.createGain();seaGain.gain.value=0;noise.connect(filter).connect(seaGain).connect(master);noise.start();
 }
 function tone(hz,seconds,gain,type='sine',delay=0){const start=context.currentTime+delay,o=context.createOscillator(),g=context.createGain();o.type=type;o.frequency.setValueAtTime(hz,start);g.gain.setValueAtTime(0,start);g.gain.linearRampToValueAtTime(gain,start+.02);g.gain.exponentialRampToValueAtTime(.0001,start+seconds);o.connect(g).connect(master);o.start(start);o.stop(start+seconds+.05);o.onended=()=>{o.disconnect();g.disconnect();};}
 function cannon(enemy){tone(enemy?68:52,.65,.42,'triangle');tone(130,.17,.18,'sawtooth');tone(35,.9,.22,'sine',.05);}
 window.CaptainAudio={
  async toggle(){if(!context)initialize();enabled=!enabled;if(enabled){try{await context.resume();}catch(error){enabled=false;throw error;}}master.gain.setTargetAtTime(enabled?volume:0,context.currentTime,.06);return enabled;},
  setVolume(value){volume=Math.max(0,Math.min(1,Number(value)||0));if(master)master.gain.setTargetAtTime(enabled?volume:0,context.currentTime,.05);},
  get status(){return{enabled,volume,state:context?.state||'uninitialized'};},
  update(s){if(!context||!enabled)return;const active=!s.paused&&!s.outcome&&!document.hidden;seaGain.gain.setTargetAtTime(active?(s.combat?.15:.09):0,context.currentTime,.3);
   if(s!==lastState||s.tick<lastTick){lastTick=s.tick;lastMusic=s.tick;lastState=s;return;}
   if(active&&s.tick!==lastTick){const shots=(s.shots||[]).filter(x=>x.tick>lastTick);for(const shot of shots.slice(-3))cannon(shot.side==='enemy');
    if(!s.combat&&s.tick-lastMusic>=12){const melody=[146.83,196,220,293.66,261.63,220,196,164.81],note=melody[Math.floor(s.tick/12)%melody.length];tone(note,3,.05);tone(note*.5,4,.035);lastMusic=s.tick;}
   }lastTick=s.tick;
  }
 };
})();
