const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,p),'utf8');
const art=require('./illustrations.cjs');
const visitors=require('./src/deck-stall.js').portraits;
const media=(name,mime)=>'data:'+mime+';base64,'+fs.readFileSync(path.join(__dirname,'assets',name)).toString('base64');
const index=(keys,load)=>Object.fromEntries(keys.map(k=>[k,load(k)]));
const music=['piano','la-campanella','lawrence','the-crave','piano-boss','violin','violin-cove','violin-boss','guitar','guitar-tide','guitar-boss'];
const inject=(name,values)=>'window.'+name+'='+JSON.stringify(values)+';\n';
// Start loading the selected ship before Three.js. Reuse these same three
// sources for shipyard cards, including the single-file offline build.
const shipImages=inject('DeckShipImages',index(Object.keys(art.vessels),key=>art.image(art.vessels[key])));
const iconIds=fs.readdirSync(path.join(__dirname,'assets','icons')).filter(s=>/^[a-z0-9-]+\.webp$/i.test(s)).sort().map(s=>s.slice(0,-5));
const prelude={
  'deck-icons':inject('DeckIconPaintings',index(iconIds,id=>fs.readFileSync(path.join(__dirname,'assets','icons',id+'.webp')).toString('base64'))),
  'deck-art':inject('DeckMeetingProps',media('illustrations/meeting-props.webp','image/webp'))+
    inject('DeckEventProps',media('illustrations/meeting-events.webp','image/webp')),
  'deck-cargo-art':inject('DeckHoldArt',media('illustrations/cargo-hold.png','image/png')),
  'deck-character-art':inject('DeckCast',art.cast)+inject('DeckCharacterImages',index([...new Set([...Object.values(art.cast),'captainStorm','captainFemale','captainStormFemale','helmStorm',...visitors])],art.image)),
  'deck-port-art':inject('DeckPortArt',index(Object.keys(art.places),key=>art.image(art.places[key]))),
  'deck-pvp-drill':inject('DeckPvpLessonArt',media('illustrations/battle-ships.webp','image/webp')),
  'deck-fte':inject('DeckCinematicArt',art.plates(true)),
  'deck-audio':inject('DeckAudioData',index(music,k=>media('audio/'+k+'.mp3','audio/mpeg')))+
    inject('DeckPvpTheme',media('audio/battle.mp3','audio/mpeg'))+
    inject('DeckPigeon',media('audio/pigeon.mp3','audio/mpeg'))+
    inject('DeckKrakenFoley',media('audio/kraken-foley.mp3','audio/mpeg'))+
    inject('DeckSeaAudio',{beds:media('audio/sea-beds.mp3','audio/mpeg'),events:media('audio/sea-events.mp3','audio/mpeg'),cues:JSON.parse(read('assets/audio/sea-cues.json'))})+
    inject('DeckNavalFoley',media('audio/naval-foley.mp3','audio/mpeg'))+
    inject('DeckCrewCheer',media('audio/deck-cheer.mp3','audio/mpeg'))+
    inject('DeckGiantCalls',{src:media('audio/giant-lookout.mp3','audio/mpeg'),cues:JSON.parse(read('assets/audio/giant-lookout.json'))})+
    inject('DeckCaptainOrders',{src:media('audio/captain-orders.mp3','audio/mpeg'),femaleSrc:media('audio/captain-orders-female.mp3','audio/mpeg'),cues:JSON.parse(read('assets/audio/captain-orders.json'))})
};
const scripts=['deck-first-story','deck-ships','deck-ships-view','deck-character-art','deck-dialogue-window','deck-fairway','deck-world','deck-goods','deck-stowage','deck-cargo','deck-provisions','deck-stall','deck-trade','deck-tavern','deck-dive-gear','deck-dive-first','deck-boundary','deck-refit-supplies','deck-livery','deck-paint','deck-refit','deck-passage','deck-expeditions','deck-scene-lab','deck-atlas-view','deck-atlas','deck-harbor-geometry','deck-berthing','deck-shore','deck-shore-view','deck-ports','deck-seabirds','deck-ship-gulls','deck-scenery','deck-islands-view','deck-port-art','deck-port-conversations','deck-expeditions-view','deck-refit-view','deck-paint-view','deck-ports-view','deck-physics','deck-adventure','deck-art','deck-life','deck-rest','deck-social','deck-routine','deck-fire','deck-damage-control','deck-enemy-crew','deck-roster','deck-personnel','deck-routes','deck-guns','deck-rig','deck-stairs','deck-ornament','deck-stack',
  'deck-speech','deck-person-shadow','deck-officer-shapes','deck-props','deck-catch-art','deck-angling','deck-crew-art','deck-crew-acts','deck-musket','deck-crew-shapes','deck-interior','deck-officers','deck-people','deck-poses','deck-waves','deck-waterline','deck-sailcloth','deck-motion','deck-wake','deck-sea','deck-marine','deck-dolphins','deck-flood','deck-damage',
  'deck-dive-rescue','deck-rescue','deck-flood-fx','deck-control','deck-monitor','deck-wind','deck-sea-talk','deck-signals','deck-routine-lines','deck-dialogue','deck-landfalls','deck-talk','deck-tools','deck-helm','deck-wheel',
  'deck-orders','deck-salvo','deck-duty','deck-tactics','deck-channel','deck-current','deck-systems',
  'deck-gunnery','deck-impact','deck-impact-view','deck-vessel-pose','deck-enemy-hull','deck-skeleton','deck-skeleton-water','deck-duel','deck-fleet','deck-raider-damage','deck-skeleton-view','deck-raider','deck-fishing-view','deck-meeting','deck-routine-view','deck-social-view','deck-life-view',
  'deck-voyage','deck-journal','deck-journal-view','deck-cat-rest','deck-pet-art','deck-pets','deck-crew-presence','deck-bridge','deck-command','deck-battle','deck-hud-data','deck-icons','deck-cargo-art','deck-item-drag','deck-dive-gear-view','deck-stall-view','deck-tavern-view','deck-market-view','deck-cargo-view','deck-hud','deck-interactions','deck-camera-director','deck-tutorial','deck-fte-chase','deck-kraken','deck-kraken-model','deck-kraken-view','deck-kraken-crew','deck-giant-course','deck-giant','deck-giant-model','deck-giant-crew','deck-giant-view','deck-fte','deck-fish-mission','deck-galley','deck-cutter','deck-checkpoint','deck-recital','deck-music','deck-instruments','deck-soundscape','deck-audio','deck-fish-leaps','deck-sites-view','deck-dive-combat','deck-dive-companion','deck-dive','deck-dive-ladder','deck-dive-figures','deck-dive-landmark','deck-dive-reef','deck-dive-cabin','deck-dive-enemies','deck-dive-world','deck-dive-puzzle','deck-dive-scene','deck-dive-view','deck-salvage','deck-salvage-gun','deck-salvage-sea','deck-salvage-view','deck-salvage-demo','deck-port-lessons','deck-pvp','deck-pvp-cloud','deck-pvp-match','deck-pvp-drill','deck-pvp-lesson','deck-pvp-panels','deck-pvp-canyon','deck-pvp-calls','deck-pvp-view','deck-crew-names','deck-title-saves','deck-manual-saves','deck-profile','deck-profile-view','deck-settings','deck-title-crew','deck-title','deck-view'];
// A Pages release can keep the last public title and settings while the
// profile screens are under review. Gameplay and assets always use this tree.
function assemble(classicTitle){
 const enabled=name=>!classicTitle||!['deck-profile','deck-profile-view'].includes(name);
 const part=file=>classicTitle&&/^src\/deck-(?:title|settings)\.(?:html|js)$/.test(file)?classicTitle(file):read(file);
 return read('src/decks.html')
  .replace('/*CSS*/',()=>['decks','deck-bridge','deck-command','deck-battle','deck-hud','deck-adventure','deck-management','deck-navigation','deck-instruments','deck-interactions','deck-journal','deck-speech','deck-ports','deck-personnel','deck-port-conversations','deck-atlas','deck-character-art','deck-ships','deck-fte','deck-dialogue-window','deck-meeting','deck-tutorial','deck-fish-mission','deck-galley','deck-kraken','deck-kraken-crew','deck-giant','deck-combat','deck-dive','deck-cargo','deck-market','deck-dive-gear','deck-dive-first','deck-expeditions','deck-scene-lab','deck-icons','deck-art-direction','deck-stall','deck-refit','deck-paint','deck-tavern','deck-music','deck-salvage','deck-port-lessons','deck-pvp','deck-pvp-panels','deck-pvp-lesson','deck-title','deck-title-crew','deck-settings','deck-profile'].filter(enabled).map(s=>read('src/'+s+'.css')).join('\n'))
  .replace('<!--SETTINGS-->',()=>part('src/deck-settings.html'))
  .replace('<!--TITLE-->',()=>part('src/deck-title.html').replace('/*TITLE_IMAGE*/',()=>media('ink/first-light.webp','image/webp')))
  .replace('/*LOADING_CODE*/',()=>read('src/deck-touch.js')+'\n'+shipImages+read('src/deck-loading.js'))
  .replace('/*THREE*/',()=>read('vendor/three.min.js')+'\n;'+read('vendor/peerjs-1.5.5.min.js'))
  .replace('/*CODE*/',()=>scripts.filter(enabled).map(s=>{
    const source=(prelude[s]||'')+part('src/'+s+'.js');
    if(s==='deck-officer-shapes')return '/*CREW_STACKS_BEGIN*/\n'+source;
    if(s==='deck-officers')return source+'\n/*CREW_STACKS_END*/';
    return source;
  }).join('\n;\n'))
  .replace('</body>',()=>'<!--\n'+read('vendor/THREE-LICENSE.txt')+'\n-->\n</body>');
}
if(require.main===module){
 const output=assemble();
 fs.writeFileSync(path.join(__dirname,'decks.html'),output);
 console.log('decks.html',Buffer.byteLength(output),'bytes');
}
module.exports={assemble};
