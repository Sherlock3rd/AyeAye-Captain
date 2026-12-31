// An offline-only acceptance build. The regular game and Pages build never
// include a mail simulator, sample credentials or authentication bypass.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const output=path.join(__dirname,'../artifacts/player-preview');
const doc=read('../decks.html'),end='</body></html>';
if(!doc.includes(end)||doc.includes('DeckMailDemo'))throw Error('Rebuild the standard decks.html first');
const css=read('fixtures/player-mail.css');
const code=['deck-mail-demo.js','player-mail.js'].map(f=>read('fixtures/'+f)).join('\n;\n');
const add='<style>'+css+'</style><script>'+code+'</script>';
fs.mkdirSync(output,{recursive:true});
fs.writeFileSync(path.join(output,'decks.html'),doc.replace(end,()=>add+end));
