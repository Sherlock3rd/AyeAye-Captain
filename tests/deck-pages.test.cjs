const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const {editions,render}=require('../build-pages.cjs');

test('Pages reuses all 43 original image files across the two entry points and keeps a self-contained offline build',()=>{
 const web={},files={};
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
  assert.equal((offline.match(/data:image\/webp;base64,/g)||[]).length,/index|fte/.test(target)?43:0);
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
 assert.equal(suffix('.webp').length,43);assert.equal(suffix('.mp3').length,18);
 assert.ok(game.includes('window.DeckCrewCheer="media/'));
 assert.ok(game.includes('window.DeckNavalFoley="media/'));
 for(const key of suffix('.webp'))assert.ok(game.includes(key)&&gallery.includes(key));
 for(const key of suffix('.mp3'))assert.ok(game.includes(key)&&!gallery.includes(key));
 assert.ok(Buffer.byteLength(game)<2500000&&Buffer.byteLength(gallery)<50000);
 const first=game.match(/data-faces="([^"]+)"/)[1].split(' ');
 const cast=JSON.parse(game.match(/window\.DeckCharacterImages=(\{[^\n]+\});/)[1]);
 assert.deepEqual(first,[cast.captain,cast.helm]);
 const figures=Array.from(manual.matchAll(/<figure><img loading="lazy" decoding="async" width="(\d+)" height="(\d+)" src="([^"]+)"/g));
 assert.equal(figures.length,(manual.match(/<figure>/g)||[]).length);
 assert.ok(figures.length>=8);
 for(const [,w,h,src] of figures){
  assert.equal(+w,files[src].readUInt32BE(16));assert.equal(+h,files[src].readUInt32BE(20));
 }
 for(const html of Object.values(web))assert.doesNotMatch(html,/href="(?:\.\.\/|docs\/|decks\.html|duel\.html|fte-design-)/);
});
