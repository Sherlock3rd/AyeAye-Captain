/* Speech follows the live action transition. Keep all simultaneous reports
   in the log, but allow just one bubble over the scene at any moment. */
(function(root){
'use strict';
const labels={patrol:'巡视',chat:'闲聊',manual:'领命',wind:'风向变化',trim:'调帆',storm:'恶劣海况',
  leak:'赶去堵漏',patch:'封堵',sealed:'补好破口',pump:'泵水',fire:'灭火',rescue:'救护',injured:'受伤',retreat:'撤离'};
Object.assign(labels,root.DeckVoiceLabels);
const rank={patrol:0,chat:0,reply:1,cheer:10,manual:5,wind:3,trim:5,storm:2,leak:8,patch:9,sealed:10,
  fishing:10,hooked:13,crossing:14,sighted:11,victory:16,defeat:16,clearSea:16,incoming:13,
  critical:14,danger:12,hit:8,takeover:10,helm:9,loaded:4,station:4,
  pump:5,fire:6,rescue:6,injured:7,retreat:5};
function create(library){
  const bags=new Map(),log=[],previous=[],pending=new Map();
  let active=null,now=0,nextIdle=1.8,nextWeather=12,serial=0,turn=0,windChange=0,weather=0,nextWind=0;
  let hazard=0,impacts=0,nextHit=0,nextHazard=0,reporterIndex=0;
  const forecast=['calm','swell','storm','cross','squall','giant'];
  const options=(id,k)=>library[id]?.lines[k]||root.DeckSignals?.pools[id]?.[k];
  const replies=[];
  const replyText=(id,target)=>{const bag=choose(id,'reply');return bag?bag.replace('{to}',library[target]?.name||''):null};
  const priority=e=>e.command?20:rank[e.kind]??6;
  function choose(id,kind){
    const key=id+'/'+kind,lines=options(id,kind);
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
    return bag.last=bag.items.pop();
  }
  function say(id,kind,command=false,text=null,target=null){
    if(!options(id,kind)?.length)return;
    const entry={id,kind,time:now,name:library[id].name,text:text??choose(id,kind),serial:++serial};
    if(target!==null&&target!==undefined&&target!==id&&library[target]){entry.to=library[target].name;entry.toId=target}
    log.unshift(entry);
    if(log.length>90)log.pop();
    if(command){
      pending.delete(id);
      active={...entry,command:true,start:now,until:now+Math.max(2.35,entry.text.length*.14)};
      nextIdle=now+6;
    }else if(!pending.has(id)||priority(pending.get(id))<=priority(entry))pending.set(id,entry);
  }
  function speak(id,kind,text=null,target=null){say(id,kind,id===6,text,target)}
  function update(dt,crew,tasks,modules,sea,wind,damage,flood){
    if(!(dt>0))return;
    now+=dt;
    const idle=[];
    for(let i=0;i<tasks.length;i++){
      const t=tasks[i],old=previous[i],kind=t.kind;
      if(kind==='patrol')idle.push(i);
      const changed=!old||old.kind!==kind||old.id!==t.targetId;
      if(changed||old.working!==t.working){
        const sealed=old?.kind==='patch'&&modules.some(m=>m.id===old.id&&m.patched);
        if(changed&&!(pending.get(i)?.kind in (root.DeckVoiceLabels||{}))&&
          !(pending.get(i)?.kind in (root.DeckSignals?.labels||{})))pending.delete(i);
        if(sealed)say(i,'sealed');
        if(kind==='patch'&&(changed||t.working))say(i,t.working?'patch':'leak');
        else if(changed&&['manual','injured','retreat'].includes(kind))say(i,kind,false,null,kind==='manual'&&i!==6?6:null);
        else if(t.working&&['pump','trim','rescue','fire','refit'].includes(kind))say(i,kind);
      }
      previous[i]={kind,id:t.targetId,working:t.working};
    }
    const full=!!library[7];
    if(full&&idle.length)idle.push(6,7);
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
          if(!tasks[id]?.injured&&library[id])return id;
        }
        return -1;
      };
      if(weather!==sea.sea || sea.sea>=2&&now>=nextWeather){
        say(reporter(),forecast[sea.sea]);nextWeather=now+28;
      }
      const water=flood?.total||0,hp=damage?.health??100;
      const risk=water>=.45||hp<=35||damage?.fires>=4?2:
        water>=.15||hp<=70||damage?.fires>0||damage?.breaches>=2?1:0;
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
    if(active&&(now>=active.until||now-active.start>1.2&&
      (active.kind==='leak'&&tasks[active.id].working||
       ['patch','fire','trim','pump','rescue'].includes(active.kind)&&!tasks[active.id].working)))active=null;
    for(const [id,e] of pending)if(now-e.time>(e.kind==='reply'?6:4.4))pending.delete(id);
    if(!active&&!pending.size&&now>=nextIdle&&idle.length){
      const id=idle[turn++%idle.length],p=crew[id];
      const friend=idle.find(j=>j!==id&&crew[j].deck===p.deck&&Math.abs(crew[j].x-p.x)<110);
      const chat=friend!==undefined||turn%3===0;
      say(id,chat?'chat':'patrol',false,null,chat&&friend!==undefined?friend:null);
      if(chat&&friend!==undefined&&options(friend,'reply')?.length)replies.push({at:now+1.2,id:friend,to:id,kind:'reply',ttl:6});
      nextIdle=now+8;
    }
    // A reply waits until the line it answers has finished, then follows it.
    // Queued answers play in order, one at a time.
    for(let r=0;r<replies.length;r++){
      const q=replies[r];
      if(now>q.at+q.ttl){replies.splice(r--,1);continue}
      if(now<q.at)break;
      const pq=rank[q.kind]??6,answering=active&&active.id===q.to&&q.kind==='reply';
      if(answering||active&&!(pq>priority(active)&&now-active.start>1.3)||[...pending.values()].some(e=>priority(e)>=pq))break;
      replies.splice(r,1);
      if(!tasks[q.id]||tasks[q.id].injured||!library[q.id]){r--;continue}
      const text=q.text||replyText(q.id,q.to);if(!text){r--;continue}
      const entry={id:q.id,kind:q.kind,time:now,name:library[q.id].name,text,to:library[q.to]?.name||'',toId:q.to,serial:++serial};
      pending.set(q.id,entry);log.unshift({...entry});if(log.length>90)log.pop();
      break;
    }
    const first=[...pending.values()].sort((a,b)=>priority(b)-priority(a)||a.time-b.time)[0];
    if(first&&(!active||priority(first)>priority(active)&&
       (priority(active)<3||now-active.start>1.3))){
      active={...first,start:now,until:now+Math.max(2.55,first.text.length*.2)};
      pending.delete(first.id);
      nextIdle=Math.max(nextIdle,now+6);
    }
  }
  function cancel(){active=null;pending.clear();replies.length=0;previous.length=0;nextIdle=now+4;hazard=impacts=nextHit=nextHazard=0}
  // Queue an answer from `id` to `to` once the current line has finished.
  function respond(id,to,text=null,kind='reply',delay=1,ttl=6){if(library[id]&&id!==to)replies.push({at:now+delay,id,to,text,kind,ttl})}
  return {update,cancel,speak,respond,log,get active(){return active}};
}
const api={create,labels};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckTalk=api;
})(typeof window==='undefined'?globalThis:window);