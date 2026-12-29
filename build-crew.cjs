// Export the same dialogue definitions the offline scene uses for design review.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ctx={};ctx.window=ctx;
for(const s of ['deck-roster','deck-sea-talk','deck-signals','deck-adventure','deck-routine','deck-routine-lines','deck-dialogue','deck-fairway','deck-world','deck-landfalls','deck-talk']){
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'src',s+'.js'),'utf8'),ctx);
}
const {DeckTalk,DeckSignals,DeckLines,DeckRoster:{ROLES,fresh,reserve,aim}}=ctx;
const labels={...DeckTalk.labels,...DeckSignals.labels};
const roles=[...fresh().crew.map(c=>ROLES[c.role]),'船长','舵手',...reserve().map(c=>ROLES[c.role])];
const count=DeckLines.map(c=>new Set(Object.values(c.lines).flat()).size);
if(DeckLines.length!==16||count.some(n=>n!==1000)||Object.keys(DeckTalk.labels).length!==41)throw Error('台词库或场景不完整');
const crew=DeckLines.map((c,i)=>({...c,role:roles[i],aim:aim[i],lines:DeckTalk.catalogue(c,i)}));
for(const c of crew){
 const live=Object.values(c.lines).flat();
 if(live.length!==1000||new Set(live).size!==1000)throw Error(c.name+' 运行台词未达到 1000 句或有重复');
}
const total=crew.reduce((n,c)=>n+Object.values(c.lines).flat().length,0);
module.exports={crew,labels,total};
if(require.main===module){
const lines=['# nemesis 对白语料附录','','[离线试玩](../decks.html) · [海战手册](duel.md)','',
  '船上 16 人，每人 1,000 句。合计 '+total+' 句，其中有 1,320 句认岛对白，涵盖海图上的 18 座外岛。','',
  '这里导出游戏选句时实际使用的台词。巡视、领命、灭火、濒危、赶去堵漏和闲聊仍使用 192 句逐角色编写的整句对白。其他情境保留原有语料。','',
  '| 船员 | 岗位 | 瞄准 | 性格 | 经历与习惯 |','| --- | --- | --- | --- | --- |'];
for(const c of crew)lines.push('| '+[c.name,c.role,c.aim,c.trait,c.persona].join(' | ')+' |');
for(const [id,c] of crew.entries()){
  lines.push('','## '+c.name+' · '+roles[id]+' · '+c.trait,'',c.persona);
  for(const [k,label] of Object.entries(labels))if(c.lines[k])lines.push('','### '+label,'',...c.lines[k].map(t=>'- '+t));
}
fs.writeFileSync(path.join(__dirname,'docs','crew.md'),lines.join('\n')+'\n');
console.log('docs/crew.md',crew.length,'people',total,'lines');
}
