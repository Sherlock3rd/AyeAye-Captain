// Use in the navigation tests that deliberately sail through Kraken waters.
// Exercise ordinary fire requests, reloads and impacts without changing HP.
module.exports=function installEncounterPlay(){
 window.passageEncounters=[];
 window.finishSeaEncounter=()=>{
  const d=window.DeckDemo,b=d.kraken,k=b.state;
  if(!b.active())return;
  const ammo=d.life.stock.ammo;
  for(let j=0;j<6&&['warning','rise'].includes(k.phase);j++)d.advance(1);
  if(k.phase!=='fight')throw Error('Unexpected encounter state '+k.phase);
  for(let i=0;i<120&&k.phase==='fight';i++){
   const aim=k.attackers.find(id=>k.arms[id].swing.kind==='pierce')??(k.alive===1?k.attackers[0]:null);
   if(aim!=null&&k.selected!==aim&&!b.target(aim))throw Error('Failed to aim at arm '+aim);
   d.advance(.5);
  }
  d.advance(2.6);
  if(k.result!=='escaped'||ammo-d.life.stock.ammo!==k.total*2)throw Error('Failed to clear Kraken '+JSON.stringify({phase:k.phase,clock:k.clock,shots:k.hitCount,total:k.total,ammo:d.life.stock.ammo,initial:ammo,intercepts:k.intercepts,strikes:k.strikes}));
  window.passageEncounters.push({arms:k.total,shots:k.hitCount,hits:k.strikes.length});
 };
};
