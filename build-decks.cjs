const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8');
const reunion='window.DeckFTEReunionArt='+JSON.stringify('data:image/webp;base64,'+fs.readFileSync('assets/fte/reunion-v040.webp').toString('base64'))+';';
const fteArt=reunion+'window.DeckFTEArt='+JSON.stringify('data:image/webp;base64,'+fs.readFileSync(path.join(__dirname,'assets/fte/escape-v039.webp')).toString('base64'))+';window.DeckFTEGiftArt='+JSON.stringify('data:image/webp;base64,'+fs.readFileSync(path.join(__dirname,'assets/fte/gift-v039.webp')).toString('base64'))+';window.DeckFTEArrivalArt='+JSON.stringify('data:image/webp;base64,'+fs.readFileSync(path.join(__dirname,'assets/fte/arrival-v039.webp')).toString('base64'))+';';
const scripts=['deck-ships','deck-ships-view','deck-character-art','deck-world','deck-passage','deck-atlas','deck-harbor-geometry','deck-berthing','deck-shore','deck-shore-view','deck-ports','deck-islands-view','deck-port-art','deck-port-conversations','deck-ports-view','deck-physics','deck-adventure','deck-art','deck-life','deck-rest','deck-social','deck-routine','deck-enemy-crew','deck-roster','deck-personnel','deck-routes','deck-guns','deck-rig','deck-stairs','deck-ornament','deck-stack',
  'deck-speech','deck-people','deck-poses','deck-interior','deck-waves','deck-motion','deck-sea','deck-flood','deck-damage',
  'deck-rescue','deck-flood-fx','deck-control','deck-monitor','deck-wind','deck-sea-talk','deck-signals','deck-routine-lines','deck-dialogue','deck-talk','deck-tools','deck-helm','deck-wheel',
  'deck-orders','deck-salvo','deck-duty','deck-tactics','deck-channel','deck-current','deck-systems',
  'deck-gunnery','deck-duel','deck-fleet','deck-raider','deck-fishing-view','deck-routine-view','deck-social-view','deck-life-view',
  'deck-voyage','deck-journal','deck-journal-view','deck-pets','deck-crew-presence','deck-bridge','deck-command','deck-battle','deck-hud-data','deck-hud','deck-interactions','deck-camera-director','deck-fte','deck-cutter','deck-view'];
const html=read('src/decks.html')
  .replace('/*CSS*/',()=>['decks','deck-bridge','deck-command','deck-battle','deck-hud','deck-adventure','deck-management','deck-navigation','deck-instruments','deck-interactions','deck-journal','deck-speech','deck-ports','deck-personnel','deck-port-conversations','deck-atlas','deck-character-art','deck-ships','deck-fte'].map(s=>read('src/'+s+'.css')).join('\n'))
  .replace('/*LOADING_ART*/',()=>'data:image/webp;base64,'+fs.readFileSync(path.join(__dirname,'assets/characters/loading-v035.webp')).toString('base64'))
  .replace('/*LOADING_CODE*/',()=>read('src/deck-loading.js'))
  .replace('/*THREE*/',()=>read('vendor/three.min.js'))
  .replace('/*CODE*/',()=>scripts.map(s=>s==='deck-ships'?'window.DeckShipImages='+JSON.stringify(Object.fromEntries(['nemesis','brig8','cutter2'].map(k=>[k,'data:image/webp;base64,'+fs.readFileSync(path.join(__dirname,'assets/ships/'+k+(k==='cutter2'?'-v039.webp':'-v037.webp'))).toString('base64')])))+';'+read('src/deck-ships.js'):s==='deck-character-art'?'window.DeckCharacterImages='+JSON.stringify(Object.fromEntries(['captain','helm','crew','npc','eve'].map(k=>[k,'data:image/webp;base64,'+fs.readFileSync(path.join(__dirname,'assets/characters/'+k+(k==='eve'?'-v040.webp':'-v035.webp'))).toString('base64')])))+';'+read('src/deck-character-art.js'):s==='deck-port-art'?'window.DeckPortArt='+JSON.stringify(Object.fromEntries(['crew','market','board','yard','story'].map(k=>[k,'data:image/webp;base64,'+fs.readFileSync(path.join(__dirname,'assets/harbor/'+k+'-v033.webp')).toString('base64')])))+';':read('src/'+s+'.js')).join('\n;\n'))
  .replace('</body>',()=>'<!--\n'+read('vendor/THREE-LICENSE.txt')+'\n-->\n</body>');
const output=html.replace('/* First voyage:',fteArt+'\n/* First voyage:');
fs.writeFileSync(path.join(__dirname,'decks.html'),output);
console.log('decks.html',Buffer.byteLength(output),'bytes');
