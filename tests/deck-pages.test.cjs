const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const {editions,render,compact}=require('../build-pages.cjs');

test('a classic title build replaces only the four menu sources and omits profile dependencies',()=>{
 const {assemble}=require('../build-decks.cjs');
 const files=[];
 const game=assemble(file=>{
  files.push(file);
  return file.endsWith('.html')?'<section>'+file+'</section>':'/* '+file+' */';
 });
 assert.deepEqual(files.sort(),['src/deck-settings.html','src/deck-settings.js','src/deck-title.html','src/deck-title.js']);
 for(const file of files)assert.ok(game.includes(file));
 assert.ok(!game.includes('DeckProfileView')&&!game.includes('window.DeckProfile='));
 assert.ok(game.includes(fs.readFileSync(path.join(__dirname,'../src/deck-pvp.js'),'utf8')));
});

test('Pages removes only code indentation, preserving shader whitespace, license comments and line breaks',()=>{
 const code=[
  '/*! license */',
  '  // development note',
  '  function show(x){',
  '    const shader=`',
  '      // shader comment',
  '      vec3 c = ${x};',
  '    `;',
  '    const marker=/https?:\\/\\//;',
  '    return',
  '    shader;',
  '  }'
 ].join('\n');
 const out=compact(code);
 assert.equal(out,code.replace('  // development note','').replace(/^  (?=function|})|^    (?=const|return|shader)/gm,''));
});

test('Pages shares 43 illustrations and isolates the cover, atlases, guests and alternate captain',()=>{
 const {portraits}=require('../src/deck-stall.js');
 const guests=portraits.filter(key=>key!=='docker');
 assert.equal(portraits[0],'docker');
 assert.equal(new Set(guests).size,9);
 const cover=fs.readFileSync(path.join(__dirname,'..','assets','ink','first-light.webp'));
 const variants=['captainFemale','captainStormFemale','escapeFemale','escapePortraitFemale','giftFemale','transferFemale','reunionFemale','commissionFemale'];
 const ships=fs.readFileSync(path.join(__dirname,'..','assets','illustrations','battle-ships.webp'));
 const gameOnlyCount=1+2+1+guests.length+variants.length;
 const gameArtCount=43+gameOnlyCount;
 const web={},files={};
 const meetingFiles=['props','events'].map(key=>fs.readFileSync(path.join(__dirname,'..','assets','illustrations','meeting-'+key+'.webp')));
 for(const [src,target]of Object.entries(editions)){
  const offline=fs.readFileSync(path.join(__dirname,'..',src),'utf8');
  const urls=new Set();
  web[target]=render(target,offline,(url,bytes)=>{
   const id=createHash('sha256').update(bytes).digest('hex').slice(0,20);
   assert.ok(url.startsWith('media/'+id+'.'));
   if(files[url])assert.ok(files[url].equals(bytes),'different bytes under one key');
   files[url]=bytes;urls.add(url);
  });
  const page=web[target];
  assert.doesNotMatch(page,/data:(?:image\/(?:webp|png)|audio\/mpeg);base64,/);
  assert.equal((offline.match(/data:image\/webp;base64,/g)||[]).length,target==='index.html'?gameArtCount:target==='fte.html'?43:0);
  for(const url of urls)assert.ok(page.includes(url),url);
 }
 const game=web['index.html'],gallery=web['fte.html'],manual=web['manual.html'];
 const suffix=ext=>Object.keys(files).filter(f=>f.endsWith(ext));
 const [style]=suffix('.css');
 assert.equal(suffix('.css').length,1);
 assert.ok(game.includes('<link rel="stylesheet" href="'+style+'">'));
 const original=fs.readFileSync(path.join(__dirname,'..','decks.html'),'utf8').replace(/\r\n/g,'\n');
 assert.equal(files[style].toString('utf8'),original.match(/<style>([\s\S]*?)<\/style>/)[1]);
 assert.ok(files[style].includes('#scene-lab')&&files[style].includes('#dive-hud'));
 assert.equal(suffix('.webp').length,gameArtCount);assert.equal(suffix('.mp3').length,21);
 const sea=JSON.parse(game.match(/window\.DeckSeaAudio=(.*);/)[1]);
 for(const key of ['beds','events']){
  assert.ok(files[sea[key]]?.equals(fs.readFileSync(path.join(__dirname,'../assets/audio/sea-'+key+'.mp3'))));
 }
 assert.deepEqual(sea.cues,require('../assets/audio/sea-cues.json'));
 const theme=JSON.parse(game.match(/window\.DeckPvpTheme=(.*);/)[1]);
 assert.ok(files[theme]?.equals(fs.readFileSync(path.join(__dirname,'../assets/audio/battle.mp3'))));
 const orders=JSON.parse(game.match(/window\.DeckCaptainOrders=(.*);/)[1]);
 for(const [key,file] of [['src','captain-orders'],['femaleSrc','captain-orders-female']]){
  assert.ok(files[orders[key]]?.equals(fs.readFileSync(path.join(__dirname,'../assets/audio/'+file+'.mp3'))),key);
 }
 assert.deepEqual(orders.cues,require('../assets/audio/captain-orders.json'));
 const music=JSON.parse(game.match(/window\.DeckAudioData=(.*);/)[1]);
 for(const key of ['lawrence','the-crave','violin-cove','guitar-tide']){
  const track=fs.readFileSync(path.join(__dirname,'../assets/audio/'+key+'.mp3'));
  assert.ok(files[music[key]]?.equals(track),key+' retains its own audio bytes in the Pages build');
 }
 assert.ok(game.includes('window.DeckCrewCheer="media/'));
 const warning=fs.readFileSync(path.join(__dirname,'../assets/audio/giant-lookout.mp3'));
 assert.ok(suffix('.mp3').some(f=>files[f].equals(warning)&&game.includes(f)),'giant crew voice survives Pages extraction');
 assert.ok(game.includes('window.DeckNavalFoley="media/'));
 const gameOnly=suffix('.webp').filter(key=>!gallery.includes(key));
 assert.equal(gameOnly.length,gameOnlyCount);
 const shipAtlas=gameOnly.filter(key=>files[key].equals(ships));
 assert.equal(shipAtlas.length,1);
 assert.ok(game.includes('window.DeckPvpLessonArt="'+shipAtlas[0]+'"'));
 const covers=gameOnly.filter(key=>files[key].equals(cover));
 assert.equal(covers.length,1);
 assert.ok(game.includes("title.querySelector('.title-art').src='"+covers[0]+"'"));
 assert.ok(!manual.includes(covers[0]));
 for(const atlas of meetingFiles)assert.equal(gameOnly.filter(key=>atlas.equals(files[key])).length,1);
 for(const key of suffix('.webp'))assert.ok(game.includes(key),key);
 for(const key of suffix('.mp3'))assert.ok(game.includes(key)&&!gallery.includes(key));
 assert.ok(Buffer.byteLength(game)<2500000&&Buffer.byteLength(gallery)<50000);
 const atlas=original.match(/window\.DeckIconPaintings=(\{[^\n]+\});/);
 assert.ok(atlas&&!game.includes('window.DeckIconPaintings='));
 const bytes=Buffer.from(atlas[0]);
 const js=suffix('.js').find(url=>files[url].equals(bytes));
 assert.ok(js,'Pages must load the exact standalone icon data');
 const tag='<script src="'+js+'"></script>';
 assert.equal(game.split(tag).length,2);
 assert.ok(game.indexOf(tag)<game.indexOf('window.DeckIcons='));
 assert.ok(!gallery.includes(js)&&!manual.includes(js));
 const paintings=JSON.parse(atlas[1]);
 const iconDir=path.join(__dirname,'..','assets','icons');
 const names=fs.readdirSync(iconDir).filter(name=>name.endsWith('.webp')).sort();
 assert.ok(names.length>0);
 assert.deepEqual(Object.keys(paintings).sort(),names.map(name=>name.slice(0,-5)).sort());
 for(const name of names){
  const data=Buffer.from(paintings[name.slice(0,-5)],'base64');
  assert.ok(fs.readFileSync(path.join(iconDir,name)).equals(data),name);
 }
 const engine=fs.readFileSync(path.join(__dirname,'../vendor/three.min.js'),'utf8').replace(/\r\n/g,'\n');
 const engineUrl=suffix('.js').find(f=>files[f].equals(Buffer.from(engine)));
 assert.ok(engineUrl&&original.includes(engine)&&!game.includes(engine));
 const engineTag='<script src="'+engineUrl+'"></script>';
 assert.equal(game.split(engineTag).length,2);
 assert.ok(game.indexOf(engineTag)<game.indexOf(tag));
 const peer=fs.readFileSync(path.join(__dirname,'../vendor/peerjs-1.5.5.min.js'),'utf8').replace(/\r\n/g,'\n');
 assert.equal(createHash('sha256').update(peer).digest('hex'),'6b6322d3862f12a5b8aec4d4c0b1b095aa919904a91d0012dc9bfa07835a9a7f');
 const peerUrl=suffix('.js').find(f=>files[f].equals(Buffer.from(peer)));
 assert.ok(peerUrl&&original.includes(peer)&&!game.includes(peer));
 assert.equal(game.split('<script src="'+peerUrl+'"></script>').length,2);
 const stacks=original.match(/\/\*CREW_STACKS_BEGIN\*\/\n([\s\S]*?)\n\/\*CREW_STACKS_END\*\//);
 assert.ok(stacks&&stacks[1].includes('window.DeckProps=')&&stacks[1].includes('window.DeckOfficers='));
 const bytesForCrew=Buffer.from(compact(stacks[1]));
 const crewUrl=suffix('.js').find(f=>files[f].equals(bytesForCrew));
 assert.ok(crewUrl&&!game.includes('window.DeckProps='));
 const crewTag='<script src="'+crewUrl+'"></script>';
 assert.equal(game.split(crewTag).length,2);
 assert.ok(game.indexOf(engineTag)<game.indexOf(crewTag)&&game.indexOf(crewTag)<game.indexOf('window.DeckPerson='));
 assert.deepEqual(suffix('.js').sort(),[engineUrl,peerUrl,js,crewUrl].sort());
 const first=game.match(/data-faces="([^"]+)"/)[1].split(' ');
 const cast=JSON.parse(game.match(/window\.DeckCharacterImages=(\{[^\n]+\});/)[1]);
 assert.deepEqual(first,[cast.captain,cast.captainFemale,cast.helm]);
 const scenes=JSON.parse(game.match(/window\.DeckCinematicArt=(.*);/)[1]);
 const urls=[cast.captainFemale,cast.captainStormFemale,scenes.escapeCG.female.src,
  scenes.escapeCG.female.portraitSrc,scenes.giftCG.female.src,scenes.transferCG.female.src,
  scenes.crewCG.female.src,scenes.worldCG.female.src];
 for(const [i,key] of variants.entries()){
  assert.ok(gameOnly.includes(urls[i]),key);
  assert.ok(files[urls[i]].equals(fs.readFileSync(path.join(__dirname,'../assets/ink/'+key+'.webp'))),key);
 }
 assert.equal(new Set(portraits.map(key=>cast[key])).size,10);
 for(const key of portraits){
  const data=fs.readFileSync(path.join(__dirname,'../assets/ink',key+'.webp'));
  assert.ok(files[cast[key]]?.equals(data),key+' portrait must preserve the original artwork');
  assert.equal(gameOnly.includes(cast[key]),key!=='docker',key+' gallery reuse');
 }
 const figures=Array.from(manual.matchAll(/<figure><img loading="lazy" decoding="async" width="(\d+)" height="(\d+)" src="([^"]+)"/g));
 assert.equal(figures.length,(manual.match(/<figure>/g)||[]).length);
 assert.ok(figures.length>=8);
 for(const [,w,h,src] of figures){
  assert.equal(+w,files[src].readUInt32BE(16));assert.equal(+h,files[src].readUInt32BE(20));
 }
 for(const html of Object.values(web))assert.doesNotMatch(html,/href="(?:\.\.\/|docs\/|decks\.html|duel\.html|fte-design-)/);
});
