const {battle}=require('./deck-battle.cjs');
const load=key=>require('../../src/deck-'+key+'.js');
const Pvp=load('pvp');
function seat(seed){
 const {motion,wind,helm,sim,damage,flood,flooding,modules}=battle(null);
 const life=load('life').create(),systems=load('systems').create(false,undefined,life.change);
 const rescue=load('rescue').create(sim,systems,life.change,()=>life.state.stock.timber);
 const orders=load('orders').create({helm,motion,sim,wind,rescue,damage,modules,flood,pay:life.change,
   onVolley:q=>side.duel.launch(q)});
 const side={motion,wind,helm,sim,crew:sim.crew,damage,modules,flood,flooding,life,systems,rescue,orders,seed};
 return side;
}
function match(seed=171,game=null){
 const pair=Pvp.create(seat(seed),seat(seed));
 pair.start();pair.begin(game);
 return pair;
}
module.exports={match};
if(require.main===module){
 for(const seed of process.argv.slice(2)){
  const pair=match(Number(seed)),[a,b]=pair.seats,d=pair.state;
  const first=[0,0];
  const row=()=>[d.elapsed.toFixed(1),d.result||'-',d.range.toFixed(0),
    ...pair.seats.map((p,i)=>[first[i],p.duel.state.tactic,p.duel.state.fired,p.duel.state.hits,p.duel.state.rams,
      p.life.state.stock.timber,p.flood.total.toFixed(2),p.damage.state.breaches,
      (Pvp.clearance(p.motion.state)/10.5).toFixed(0),p.motion.state.speed.toFixed(1),p.helm.state.heading.toFixed(0)].join('/'))];
  for(let k=0;k<600*30&&!d.result;k++){
   pair.update(1/30);
   if(process.env.SILENT&&k===39)a.orders.issue('silent');
   if(process.env.RAM&&k===60)a.orders.issue('ram');
   for(const [i,s] of pair.seats.entries())if(!first[i]&&s.duel.state.fired)first[i]=Math.round(d.elapsed);
   if(process.env.TRACE&&k%300===0)console.log(...row());
  }
  console.log(seed,...row());
 }
}
