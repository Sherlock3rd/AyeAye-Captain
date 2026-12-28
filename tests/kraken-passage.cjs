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
  for(const arm of k.arms){
   if(!b.target(arm.id)||!b.target(arm.id))throw Error('Failed to aim at arm '+arm.id);
   d.advance(2.3);
  }
  d.advance(2.6);
  if(k.result!=='escaped'||ammo-d.life.stock.ammo!==k.total*2)throw Error('Failed to clear Kraken');
  window.passageEncounters.push({arms:k.total,shots:k.hitCount,hits:k.strikes.length});
 };
};
