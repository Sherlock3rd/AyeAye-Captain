/* Reports, gestures and replies follow simulation time. Once a bubble is
   actually drawn it owns its reading time, even at accelerated game speed. */
(function(root){
'use strict';
// 260 ms pop, at least three seconds at rest, then 200 ms to close.
// Scripted beats leave a little room for rounding at frame boundaries.
const timing=Object.freeze({duration:3.5,gap:1.2,get beat(){return this.duration+this.gap}});
const labels={patrol:'巡视',chat:'闲聊',manual:'领命',wind:'风向变化',trim:'调帆',storm:'恶劣海况',
  leak:'赶去堵漏',patch:'封堵',sealed:'补好破口',pump:'泵水',fire:'灭火',rescue:'救护',injured:'受伤',retreat:'撤离'};
Object.assign(labels,root.DeckVoiceLabels);
const rank={patrol:0,chat:0,reply:1,cheer:10,manual:5,wind:3,trim:5,storm:2,leak:8,patch:9,sealed:10,
  fishing:10,hooked:13,crossing:14,sighted:11,victory:16,defeat:16,clearSea:16,incoming:13,
  critical:14,danger:12,hit:8,takeover:10,helm:9,loaded:4,station:4,
  pump:5,fire:6,rescue:6,injured:7,retreat:5};
function catalogue(c,id){
 return {...root.DeckSignals?.pools[id],...c?.lines,...c?.stageLines};
}
function create(library){
  let scripted=false;
  const lines=library.map(catalogue),coast=root.DeckLandfalls?.create();
  const bags=new Map(),log=[],previous=[],pending=new Map(),live=new Map();
  const reading=new Map();
  let clock=0,available=0;
  let active=null,now=0,nextIdle=1.8,nextWeather=12,serial=0,turn=0,windChange=0,weather=0,nextWind=0;
  let hazard=0,impacts=0,nextHit=0,nextHazard=0,reporterIndex=0;
  const forecast=['calm','swell','storm','cross','squall','giant'];
  const options=(id,k)=>lines[id]?.[k];
  const replies=[];
  let chorus=null;
  const aboard=c=>c&&!c.dead&&!c.ashore&&!c.portAway;
  function stopCheer(){
    chorus=null;
    for(const [id,e] of live)if(e.kind==='victory')live.delete(id);
    for(const [id,e] of reading)if(e.kind==='victory')reading.delete(id);
  }
  function celebrate(crew){
    stopCheer();
    const ids=crew.filter(aboard).map(c=>c.id);
    if(!ids.length)return false;
    // Captain and mate lead. Each sailor gets one line without queueing up
    // individual announcements that would outlast the celebration.
    const lead=id=>id===6?0:id===7?1:2;
    ids.sort((a,b)=>lead(a)-lead(b));
    chorus={ids,start:now,next:0};
    nextIdle=now+7;
    return true;
  }
  function cheerAge(id){
    if(!chorus||!chorus.ids.includes(id))return -1;
    return now-chorus.start-(id*7%11)*.028;
  }
  function cheerLines(crew){
    if(!chorus)return;
    const {ids,start}=chorus;
    while(chorus.next<ids.length&&now-start>=chorus.next*.19){
      const id=ids[chorus.next++];
      if(!aboard(crew[id])||!library[id])continue;
      const entry={id,kind:'victory',time:now,name:library[id].name,
       text:root.DeckSignals.victory[id]||'咱们赢啦！',serial:++serial};
      log.unshift(entry);if(log.length>90)log.pop();
      present(entry);
    }
    if(now-start>3.4&&chorus.next===ids.length)chorus=null;
  }
  const replyText=(id,target)=>{const bag=choose(id,'reply');return bag?bag.replace('{to}',library[target]?.name||''):null};
  const daily=new Set([...Object.keys(root.DeckRoutine?.labels||{}),'deck','flag','clothes','angling']);
  const priority=e=>urgency(e.kind)+(e.command?20:rank[e.kind]??(e.kind.startsWith('coast-')?0:daily.has(e.kind)?2:6));
  function present(entry){
    const current=reading.get(entry.id),old=live.get(entry.id);
    if(current?.text===entry.text&&current.kind===entry.kind){
      if(old?.kind===entry.kind)live.delete(entry.id);
      return;
    }
    const duration=entry.kind==='passage'?timing.duration:Math.min(7,Math.max(timing.duration,entry.text.length*.18+.5));
    // Keep just the most relevant waiting offer per speaker. A burst of
    // reports must not turn into a long backlog of obsolete instructions.
    if(!old||priority(entry)>=priority(old))live.set(entry.id,{...entry,start:clock,duration,
      until:Math.max(clock+duration,available+.4)});
  }
  function shown(ids){
    if(reading.size||clock<available)return;
    for(const id of ids){
      const e=live.get(id);if(!e)continue;
      live.delete(id);
      reading.set(id,{...e,start:clock,until:clock+e.duration});
      available=Math.max(available,clock+e.duration+timing.gap);
    }
    // The other proposals from this frame lost the depth/priority test.
    // Never bring them back as delayed replies to a different conversation.
    if(reading.size)live.clear();
  }
  function choose(id,kind,lines=options(id,kind)){
    const key=id+'/'+kind;
    let bag=bags.get(key);
    if(!bag){bag={items:[],last:null};bags.set(key,bag)}
    if(!bag.items.length){
      bag.items=[...lines];
      for(let i=bag.items.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [bag.items[i],bag.items[j]]=[bag.items[j],bag.items[i]];
      }
      if(bag.items.at(-1)===bag.last)bag.items.push(bag.items.shift());
    }
    // Avoid another version of the same call while an alternative remains.
    const beat=s=>s?.split(/[，。！？]/,1)[0];
    if(bag.last&&beat(bag.items.at(-1))===beat(bag.last)){
      const alt=bag.items.findIndex(v=>beat(v)!==beat(bag.last));
      if(alt>=0)bag.items.push(bag.items.splice(alt,1)[0]);
    }
    return bag.last=bag.items.pop();
  }
  function say(id,kind,command=false,text=null,target=null){
    if(scripted&&!text)return;
    if(!(scripted&&kind==='passage'&&text)&&!options(id,kind)?.length)return;
    const name=scripted&&kind==='passage'?root.DeckCrewNames?.name(id)||library[id].name:library[id].name;
    const entry={id,kind,time:now,name,text:text??choose(id,kind),serial:++serial};
    if(target!==null&&target!==undefined&&target!==id&&library[target]){entry.to=library[target].name;entry.toId=target}
    log.unshift(entry);
    if(log.length>90)log.pop();
    present({...entry,command});
    if(command){
      pending.delete(id);
      if(!active||priority({...entry,command:true})>=priority(active))active={...entry,command:true,start:now,until:now+Math.max(2.35,entry.text.length*.14)};
      nextIdle=now+6;
    }else if(!pending.has(id)||priority(pending.get(id))<=priority(entry))pending.set(id,entry);
  }
  function speak(id,kind,text=null,target=null){say(id,kind,id===6&&!daily.has(kind),text,target)}
  function update(dt,crew,tasks,modules,sea,wind,damage,flood,watchQuiet=true,readingDt=dt){
    if(!(dt>0))return;
    now+=dt;clock+=readingDt;
    for(const [id,e] of reading){
      if(clock>=e.until||!aboard(crew[id])){
        reading.delete(id);
        if(!reading.size)available=clock+timing.gap;
      }
    }
    cheerLines(crew);
    const idle=[];
    for(let i=0;i<tasks.length;i++){
      if(crew[i]?.ashore){pending.delete(i);live.delete(i);continue;}
      const t=tasks[i],old=previous[i],kind=t.kind;
      if(kind==='patrol'&&!t.injured&&aboard(crew[i]))idle.push(i);
      const changed=!old||old.kind!==kind||old.id!==t.targetId;
      if(changed||old.working!==t.working){
        const sealed=old?.kind==='patch'&&modules.some(m=>m.id===old.id&&m.patched);
        if(changed&&!(pending.get(i)?.kind in (root.DeckVoiceLabels||{}))&&
          !(pending.get(i)?.kind in (root.DeckSignals?.labels||{})))pending.delete(i);
        if(sealed)say(i,'sealed');
        if(kind==='patch'&&(changed||t.working))say(i,t.working?'patch':'leak');
        else if(changed&&(['injured','retreat'].includes(kind)||kind==='manual'&&!crew[i]?.autonomousOrder))say(i,kind,false,null,kind==='manual'&&i!==6?6:null);
        else if(t.working&&['pump','trim','rescue','fire','refit'].includes(kind))say(i,kind);
      }
      previous[i]={kind,id:t.targetId,working:t.working};
    }
    const full=!!library[7];
    if(full&&idle.length)for(const id of [6,7])if(aboard(crew[id])&&tasks[id]?.kind==='bridge'&&!tasks[id].injured&&!idle.includes(id))idle.push(id);
    if(windChange!==wind.revision){
      windChange=wind.revision;
      const speaker=tasks.findIndex(t=>t.kind==='trim'&&!t.working);
      if(now>=nextWind&&(speaker>=0||idle.length||full)){
        say(speaker>=0?speaker:idle.length?idle[turn++%idle.length]:7,'wind');
        nextWind=now+5;
      }
    }
    if(full){
      // Weather and damage reports are not confined to the idle watch.
      const reporter=()=>{
        for(let n=0;n<crew.length;n++){
          const id=reporterIndex++%crew.length;
          if(!crew[id]?.ashore&&!tasks[id]?.injured&&!['rest','sick','treat','descend'].includes(tasks[id]?.kind)&&library[id])return id;
        }
        return -1;
      };
      if(weather!==sea.sea || sea.sea>=2&&now>=nextWeather){
        say(reporter(),forecast[sea.sea]);nextWeather=now+28;
      }
      const water=flood?.total||0;
      const risk=Math.max(damage?.danger||0,water>=.45?2:water>=.15?1:0);
      const hits=modules.reduce((n,m)=>n+Number(m.grade>0&&!m.patched),0);
      if(hits>impacts&&now>=nextHit){say(reporter(),'hit');nextHit=now+2.5}
      if(risk>hazard&&(risk===2||now>=nextHazard)){
        say(reporter(),risk===2?'critical':'danger');nextHazard=now+6;
      }
      if(!risk||risk>hazard||risk===1&&water<.40)hazard=risk;
      impacts=hits;
    }else if(sea.sea>=2&&(weather!==sea.sea||now>=nextWeather)&&idle.length){
      say(idle[turn++%idle.length],'storm');nextWeather=now+21;
    }
    weather=sea.sea;
    const stale=e=>daily.has(e.kind)&&tasks[e.id]?.kind!==(e.kind==='angling'?'fishing':e.kind);
    for(const [id,e] of live)if(clock>=e.until||stale(e)||!aboard(crew[id])||
      (now-e.time>1.2&&(['patch','fire','trim','pump','rescue'].includes(e.kind)&&!tasks[id]?.working||e.kind==='leak'&&tasks[id]?.working)))live.delete(id);
    if(active&&stale(active))active=null;
    for(const [id,e] of pending)if(stale(e))pending.delete(id);
    if(active&&(now>=active.until||now-active.start>1.2&&
      (active.kind==='leak'&&tasks[active.id].working||
       ['patch','fire','trim','pump','rescue'].includes(active.kind)&&!tasks[active.id].working)))active=null;
    for(const [id,e] of pending)if(now-e.time>(e.kind==='reply'?6:4.4))pending.delete(id);
    // Everyday work calls keep pushing the normal chat timer back. A lookout
    // may take a gap after a finished line, never interrupt an order or reply.
    if(coast&&!scripted&&watchQuiet&&!hazard&&!active&&!pending.size&&!replies.length&&
       now>=nextIdle-3&&now-(log[0]?.time??-Infinity)>=3){
      const watch=[];
      for(const [i,t] of tasks.entries()){
        const c=crew[i];
        if(!c||c.ashore||c.portAway||c.dead||c.aerialReturn||t.injured)continue;
        if((c.deck===0&&(t.kind==='patrol'||t.kind==='bridge'))||
           (t.kind==='lookout'&&c.lookoutDuty&&!c.moving))watch.push(i);
      }
      const topic=watch.length&&coast.sighting(now,sea);
      if(topic){
        say(watch[turn++%watch.length],topic);
        nextIdle=now+8;
      }
    }
    if(!scripted&&!active&&!pending.size&&now>=nextIdle&&idle.length){
      const id=idle[turn++%idle.length],p=crew[id];
      const friend=idle.find(j=>j!==id&&crew[j].deck===p.deck&&Math.hypot(crew[j].x-p.x,(crew[j].z||0)-(p.z||0))<110);
      const chat=friend!==undefined;
      const scene=chat&&root.DeckDialogue?.conversation?.(id,friend);
      const opener=scene?choose(id,'chat/'+friend,scene.lines):null;
      say(id,chat?'chat':'patrol',false,opener,chat?friend:null);
      // Keep a matched reply subject to the same proximity and interruption checks as idle chatter.
      if(chat&&options(friend,'reply')?.length)replies.push({at:now+1.2,id:friend,to:id,kind:'reply',ttl:6,answer:scene?.answers.get(opener)});
      nextIdle=now+8;
    }
    // A reply waits until the line it answers has finished, then follows it.
    // Queued answers play in order, one at a time.
    for(let r=0;r<replies.length;r++){
      const q=replies[r];
      if(scripted&&!q.text){replies.splice(r--,1);continue;}
      if(now>q.at+q.ttl){replies.splice(r--,1);continue}
      if(now<q.at)break;
      const pq=rank[q.kind]??6,answering=active&&active.id===q.to&&q.kind==='reply';
      if(answering||active&&!(pq>priority(active)&&now-active.start>1.3)||[...pending.values()].some(e=>priority(e)>=pq))break;
      replies.splice(r,1);
      if(crew[q.id]?.ashore||!tasks[q.id]||tasks[q.id].injured||!library[q.id]||(!q.text&&(!idle.includes(q.id)||!idle.includes(q.to)||crew[q.id].deck!==crew[q.to].deck||Math.hypot(crew[q.id].x-crew[q.to].x,(crew[q.id].z||0)-(crew[q.to].z||0))>110))){r--;continue}
      const text=q.text||q.answer||replyText(q.id,q.to);if(!text){r--;continue}
      const entry={id:q.id,kind:q.kind,time:now,name:library[q.id].name,text,to:library[q.to]?.name||'',toId:q.to,serial:++serial};
      pending.set(q.id,entry);log.unshift({...entry});if(log.length>90)log.pop();
      present(entry);
      break;
    }
    const first=[...pending.values()].sort((a,b)=>priority(b)-priority(a)||a.time-b.time)[0];
    if(first&&(!active||priority(first)>priority(active)&&
       (urgency(first.kind)>urgency(active.kind)||priority(active)<3||now-active.start>1.3))){
      active={...first,start:now,until:now+Math.max(2.55,first.text.length*.2)};
      pending.delete(first.id);
      nextIdle=Math.max(nextIdle,now+6);
    }
  }
  function clearBubbles(wait=0){live.clear();reading.clear();available=clock+wait}
  function cancel(){chorus=null;active=null;clearBubbles();pending.clear();replies.length=0;previous.length=0;nextIdle=now+4;hazard=impacts=nextHit=nextHazard=0}
  // Queue an answer from `id` to `to` once the current line has finished.
  function respond(id,to,text=null,kind='reply',delay=1,ttl=6){if(scripted&&!text)return;if(library[id]&&id!==to)replies.push({at:now+delay,id,to,text,kind,ttl})}
  return {setScripted(value){scripted=value;cancel()},update,cancel,speak,respond,celebrate,stopCheer,cheerAge,log,shown,clearBubbles,
    get busy(){return reading.size>0||clock<available},
    get active(){return active},
    get visible(){
      if(reading.size)return [...reading.values()].map(e=>({...e,age:clock-e.start,remaining:e.until-clock}));
      if(clock<available)return [];
      const lines=[...live.values()];
      const offers=chorus?lines.filter(e=>e.kind==='victory'||e.command||urgency(e.kind)):lines;
      return offers.sort((a,b)=>priority(b)-priority(a)||a.serial-b.serial);
    }};
}
function urgency(kind){return ['rush','critical','incoming','injured','rescue','fire','danger','sighted','leak','patch'].includes(kind)?100:0}
const api={create,labels,urgency,catalogue,timing};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckTalk=api;
})(typeof window==='undefined'?globalThis:window);
