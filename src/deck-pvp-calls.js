/* Match chatter is a view of the fight, never an input to either crew.
   Keep the speaker once a visible deckhand has delivered the first word. */
window.DeckPvpCalls=function(duel){
 'use strict';
 const voices=duel.seats.map((side,i)=>({
   side,i,serial:0,next:i?4:.45,until:0,seen:{},speaker:null,cursor:0
 }));
 function line(v,t){
   const {side,i}=v,d=side.duel.state,s=side.motion.state,p=side.orders.state,
     {fires,breaches}=side.damage.state,old=v.seen;
   const near=DeckPvp.clearance(s)<DeckTactics.metre*115;
   const beam=d.side<0?'左舷':'右舷';
   const ready=d.silent&&side.orders.progress(d.side)===1&&DeckDuel.inRange(d,p.ammo)&&p.stations.some(g=>g.ready&&side.duel.canFire(g));
   const sky=duel.weather;
   const call=side.captainCall;
   const now={call,rush:p.rush.left>0,full:d.fullSpeed?.left>0,
     swimmer:side.crew.some(c=>c.overboard&&c.overboard.stage!=='flight'),
     near,fires,breaches,ready,rams:d.rams,hits:d.hits,fired:d.fired,
     ammo:p.ammo,silent:d.silent,front:sky.since};
   const starting=now.rush&&!old.rush,boost=now.full&&!old.full,fall=now.swimmer&&!old.swimmer;
   const command=call&&call!==old.call&&t-call.at<3.25;
   const urgent=starting?p.rush.line:fall?'有人落水！快放绳梯！':boost?d.fullSpeed.line:
     old.swimmer&&!now.swimmer?'抓住了，人上来了！':command?call.text:near&&!old.near?'当心，快撞上崖壁了！':
     fires>old.fires?'起火了！快传水桶！':
     breaches>old.breaches?'船板破了！木匠，快来！':
     d.rams>old.rams?'撞上了！都抓稳！':
     d.silent!==old.silent&&old.ammo?(d.silent?'听令开火，等船长发令！':'自由开火，瞄准就打！'):
     old.ammo&&old.ammo!==p.ammo?({fireball:'换燃烧弹，别让火星溅过来！',chain:'装链弹，瞄准桅杆！',solid:'换实心弹，往水线打！'})[p.ammo]:
     ready&&!old.ready?beam+'装填完毕，等您下令！':
     sky.since>old.front?'风变了，留神帆索！':'';
   v.seen=now;
   const skill=starting||boost||fall;
   if(urgent&&(skill||!v.pending?.skill))v.pending={text:urgent,at:t,skill,
     kind:starting?'rush':fall?'overboard':boost?'fullSpeed':command?'command':'pvp'};
   if(!skill&&(!command||v.skill&&t<v.until)&&(t<v.until+.42||t<v.next&&!v.pending))return;
   let text=v.pending&&t-v.pending.at<4?v.pending.text:'';
   const kind=text?v.pending.kind:'pvp';
   v.pending=starting&&boost?{text:d.fullSpeed.line,at:t,kind:'fullSpeed',skill:true}:null;
   if(!text&&t<v.next)return;
   if(!text){
     if(!v.serial)text=i?'看见蓝帆了！炮手就位！':'红帆在前，炮手就位！';
     else if(d.hits>old.hits)text='打中了！我看见碎木头了！';
     else if(near)text='崖壁就在边上，先回舵！';
     else if(fires)text='火还没灭！再递一桶！';
     else if(breaches)text='这儿还有个洞！递块板来！';
     else if(ready)text=beam+'炮手就位，等您下令！';
     else{
       const cues=[d.range>DeckDuel.guns[p.ammo].range?'还在射程外，再靠近些！':
         DeckDuel.inRange(d,p.ammo)?beam+'炮手，看准了！':'距离够了，等炮口转过去！',
         sky.rain>.3?'脚下打滑，扶好栏杆！':'盯住他们的帆，看看往哪儿转！',
         d.range<=35?'靠近了，火枪手当心！':'瞭望手，盯紧敌船！',
         d.silent?'稳住，等船长的号令。':'炮口后面让一让！'];
       text=cues[(v.cursor++ + i*2)%cues.length];
     }
   }
   // Only the actual skipper can speak a helm or gunnery command.
   v.skill=['rush','fullSpeed','overboard'].includes(kind);
   v.kind=kind;v.text=text;v.speaker=kind==='command'?6:null;
   v.serial++;v.start=t;v.until=t+3.25;v.next=t+7.4;
 }
 return function lines(ours){
   const t=duel.state.elapsed,out=[],compact=innerHeight<500||innerWidth<640;
   for(const v of voices){
     const {i,side}=v;
     if(side.flood.sinking)continue;
     line(v,t);
     if(t>=v.until)continue;
     // Keep one line in a narrow battle view. Neither hull parrots the other.
     if(i&&out.length&&v.text===voices[0].text)continue;
     const actors=i?side.sailors:ours,speed=v.kind==='fullSpeed';
     const first=v.speaker??(speed?6:v.serial*3);
     for(let j=0;j<actors.length;j++){
       // During the initial camera pullback the sails can hide the skipper
       // mid-command. Let a visible hand relay it, then keep that speaker.
       if(j&&v.speaker!==null&&!(v.skill&&t-v.start<1.1))break;
       const id=(first+j)%actors.length,c=side.crew[id],actor=actors[id];
       if(!actor.root.visible||c.dead||c.overboard||c.deck>0||side.rescue.state.tasks[id]?.injured)continue;
       const at=(x,y)=>actor.parts.body.localToWorld(new THREE.Vector3(x,y,0));
       const name=id===6&&(v.kind==='command'||speed)?(i?'红帆船长':'船长'):i&&v.skill?'红帆船员':'船员';
       out.push({key:'pvp-'+i+'-'+id,call:compact?'arena':'side-'+i,spoken:()=>{v.speaker=id},id,name,
         kind:v.kind,urgent:v.kind==='rush'||v.kind==='overboard',text:speed&&id!==6?'得令！'+v.text:v.text,age:t-v.start,remaining:v.until-t,serial:v.serial,
         color:i?'#ffad91':'#91deff',priority:v.skill?5-i:v.kind==='command'?3:i?1:2,owner:actor.root,
         head:at(0,24),samples:[at(0,19),at(-3,16),at(3,16)]});
     }
   }
   return out;
 };
};
