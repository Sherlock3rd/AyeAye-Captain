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
  '船上 16 人，每人 1,000 句。合计 '+total+' 句，其中有 1,320 句认岛对白，涵盖 18 座有专属对白的地标岛。','',
  '基础语料含 192 句按人物编写的巡视、领命、灭火、濒危、堵漏和闲聊台词。两人当面搭话的完整来回另见文末，含通用开场和熟人之间的对话。','',
  '| 船员 | 岗位 | 瞄准 | 性格 | 经历与习惯 |','| --- | --- | --- | --- | --- |'];
for(const c of crew)lines.push('| '+[c.name,c.role,c.aim,c.trait,c.persona].join(' | ')+' |');
for(const [id,c] of crew.entries()){
  lines.push('','## '+c.name+' · '+roles[id]+' · '+c.trait,'',c.persona);
  for(const [k,label] of Object.entries(labels))if(c.lines[k])lines.push('','### '+label,'',...c.lines[k].map(t=>'- '+t));
}
lines.push('','## 甲板上的两人对话','','同一层甲板上相遇时，听者会接上刚才的话题。分开、受伤或转去干活，就把话头搁下。','','| 开口 | 听者 | 上句 | 接话 |','| --- | --- | --- | --- |');
for(const {from,to,turns} of ctx.DeckDialogue.scenes){
 for(const [a,b] of turns)lines.push('| '+crew[from].name+' | '+(to==null?'身边的人':crew[to].name)+' | '+a+' | '+b+' |');
}
fs.writeFileSync(path.join(__dirname,'docs','crew.md'),lines.join('\n')+'\n');
console.log('docs/crew.md',crew.length,'people',total,'lines');
}
