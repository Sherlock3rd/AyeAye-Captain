(function(root){
'use strict';
Object.assign(root.DeckSignals.labels,root.DeckRoutine.labels);
root.DeckLines.forEach((c,id)=>{for(const [kind,lines] of Object.entries(root.DeckRoutine.lines))root.DeckSignals.pools[id][kind]=lines.map(t=>t)});
})(window);
