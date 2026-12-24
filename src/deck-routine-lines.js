(function(root){
'use strict';
Object.assign(root.DeckSignals.labels,root.DeckRoutine.labels);
root.DeckLines.forEach((c,id)=>{for(const [kind,lines] of Object.entries(root.DeckRoutine.lines))root.DeckSignals.pools[id][kind]=lines.map(t=>t)});
root.DeckSignals.labels.fishing='鱼获围观';
const catches=['好鱼！今晚厨房可有得忙了。','船长，这只靴子可不能下锅！','一起搭把手，把木箱抬上来。','慢点擦，这可是远航留下的宝贝。','宝匣！大家快来看看船长的收获！'];
root.DeckLines.forEach((c,id)=>{root.DeckSignals.pools[id].fishing=[...catches]});
})(window);
