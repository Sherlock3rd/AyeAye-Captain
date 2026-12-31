// For browser scenarios that alternate the fleet register (port) and the
// shipwright (outer island). The services themselves use their normal gates.
module.exports=function berth(id){
 const d=DeckDemo,p=DeckPassage.byId(id),docked=!p.boat,r=d.journal.passage;
 const path=docked?(id==='a'?['a']:['a','b']):['a','b',id];
 d.journal.cancel();
 Object.assign(r.state,{path,stage:p.stage,leg:null,stop:'',edge:'',visits:Object.fromEntries(path.map(k=>[k,true]))});
 Object.assign(d.ports.state,{phase:docked?'moored':'sailing',docked:docked?id:null,berth:null,fleetOffset:0});
 Object.assign(d.sailing,{north:p.north,east:p.east,heading:0,speed:0,sail:0,targetSail:0,docked,anchored:true,harborHold:docked});
 Object.assign(d.steering,{heading:0,course:0,owner:7,engaged:false,approaching:false});
 for(const c of d.sim.crew)c.portAway=false;
 d.shore.state.port=null;d.shore.update(0);d.advance(.2);
 if(docked)d.advance(22);
 if(!docked&&d.ports.shipyard()?.id!==id)throw Error('shipyard unavailable at '+id);
};
