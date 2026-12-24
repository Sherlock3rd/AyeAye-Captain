// Export the same dialogue definitions the offline scene uses for design review.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ctx={};ctx.window=ctx;
for(const s of ['deck-roster','deck-lines-a','deck-lines-b','deck-voices','deck-watch','deck-signals','deck-adventure','deck-routine','deck-routine-lines','deck-talk']){
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'src',s+'.js'),'utf8'),ctx);
}
const {DeckTalk,DeckSignals,DeckLines,DeckRoster:{ROLES,fresh,reserve,aim}}=ctx;
const labels={...DeckTalk.labels,...DeckSignals.labels};
const roles=[...fresh().crew.map(c=>ROLES[c.role]),'船长','舵手',...reserve().map(c=>ROLES[c.role])];
const count=DeckLines.map(c=>new Set(Object.values(c.lines).flat()).size);
if(DeckLines.length!==16||count.some(n=>n!==1000)||Object.keys(DeckTalk.labels).length!==41)throw Error('台词库或场景不完整');
const crew=DeckLines.map((c,i)=>({...c,role:roles[i],aim:aim[i],lines:{...DeckSignals.pools[i],...c.lines}}));
const total=crew.reduce((n,c)=>n+Object.values(c.lines).flat().length,0);
module.exports={crew,labels,total};
if(require.main===module){
const lines=['# nemesis 船员志','','[离线试玩](../decks.html) · [海战手册](duel.md)','',
  '船上 16 人，每人 1000 句基础台词，涵盖 41 种情境。另有 '+(total-16000)+' 条双船交战、接舷、避礁和抢修用语。','',
  '台词按场景组合口令、观察和个人回应。船长发令与水手应答使用不同的语句。具体发言取决于角色分工、正在执行的动作与海上事件，船员志也列出了未被分配给该角色的情境。','',
  '| 船员 | 岗位 | 瞄准 | 性格 | 经历与习惯 |','| --- | --- | --- | --- | --- |'];
for(const c of crew)lines.push('| '+[c.name,c.role,c.aim,c.trait,c.persona].join(' | ')+' |');
for(const [id,c] of crew.entries()){
  lines.push('','## '+c.name+' · '+roles[id]+' · '+c.trait,'',c.persona);
  for(const [k,label] of Object.entries(labels))if(c.lines[k])lines.push('','### '+label,'',...c.lines[k].map(t=>'- '+t));
}
fs.writeFileSync(path.join(__dirname,'docs','crew.md'),lines.join('\n')+'\n');
console.log('docs/crew.md',crew.length,'people',total,'lines');
}
