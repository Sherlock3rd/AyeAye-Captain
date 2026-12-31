/* Keep a complete standalone edition for downloads. The website references
 * the same bytes by content, so the game and gallery share a browser cache. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const editions={
 'decks.html':'index.html',
 'docs/fte-design-v052.html':'fte.html',
 'docs/duel.html':'manual.html',
 'changelog.html':'changelog.html'
};
const extension={'image/webp':'webp','image/png':'png','audio/mpeg':'mp3'};
const assets=/data:(image\/webp|image\/png|audio\/mpeg);base64,([A-Za-z0-9+/]+=*)/g;
// Drop indentation and standalone line comments from shipped scripts. Parse JS
// so that URLs, template contents, regular expressions and line boundaries
// stay intact. Preserve license notices, block comments and line numbers.
function compact(js){
 const {parse}=require('acorn');
 const out=[];let tail=0,previous=0;
 function omit(start,end){out.push(js.slice(tail,start));tail=end;}
 parse(js,{ecmaVersion:'latest',
  onToken({start,end}){
   // Only whitespace skipped by Acorn is eligible. Spaces before a
   // backtick or an interpolation may be the end of a shader literal.
   if(start>previous+1&&(js[start-1]===' '||js[start-1]==='\t')){
    const line=js.lastIndexOf('\n',start-1)+1;
    if(line>previous&&/^[ \t]+$/.test(js.slice(line,start)))omit(line,start);
   }
   previous=end;
  },
  onComment(block,text,start,end){
   previous=end;
   if(block||/copyright|license|@preserve|^!/i.test(text))return;
   const line=js.lastIndexOf('\n',start-1)+1;
   if(!js.slice(line,start).trim())omit(line,end);
  }
 });
 return out.join('')+js.slice(tail);
}
function render(name,source,put){
 const sizes=new Map();
 function asset(file,ext){
  const id=createHash('sha256').update(file).digest('hex').slice(0,20);
  const url='media/'+id+'.'+ext;
  put(url,file);
  return url;
 }
 let html=source.replace(/\r\n/g,'\n').replace(assets,(_,type,data)=>{
  const file=Buffer.from(data,'base64');
  const url=asset(file,extension[type]);
  if(type==='image/png')sizes.set(url,[file.readUInt32BE(16),file.readUInt32BE(20)]);
  return url;
 });
 html=html.replaceAll('href="../decks.html"','href="index.html"')
  .replaceAll('href="decks.html"','href="index.html"')
  .replaceAll('href="docs/duel.html"','href="manual.html"')
  .replaceAll('href="duel.html"','href="manual.html"')
  .replaceAll('href="harbors-design.html"','href="harbors.html"')
  .replaceAll('href="docs/fte-design-v052.html','href="fte.html')
  .replaceAll('href="fte-design-v052.html','href="fte.html');
 if(name==='index.html'){
  // The parent and every practice frame use this same stylesheet.
  // Leave the standalone game self-contained and cache it only on Pages.
  html=html.replace(/<style>([\s\S]*?)<\/style>/,(_,css)=>
   '<link rel="stylesheet" href="'+asset(Buffer.from(css),'css')+'">');
  // Cache the unmodified renderer across game releases and practice frames.
  // The inline game still starts after the synchronous renderer and icon data.
  const renderer=fs.readFileSync(path.join(__dirname,'vendor/three.min.js'),'utf8').replace(/\r\n/g,'\n');
  const at=html.indexOf(renderer),start=html.lastIndexOf('<script>',at);
  if(at<0||start<0||start<html.lastIndexOf('</script>',at))throw Error('Missing embedded renderer');
  const engine=asset(Buffer.from(renderer),'js');
  html=html.slice(0,start)+'<script src="'+engine+'"></script>\n'+html.slice(start,at)+html.slice(at+renderer.length);
  // Use the bundled, licensed client from the standalone build. No CDN.
  const peer=fs.readFileSync(path.join(__dirname,'vendor/peerjs-1.5.5.min.js'),'utf8').replace(/\r\n/g,'\n');
  const peerAt=html.indexOf(peer),peerStart=html.lastIndexOf('<script>',peerAt);
  if(peerAt<0||peerStart<0||peerStart<html.lastIndexOf('</script>',peerAt))throw Error('Missing embedded PeerJS');
  const peerUrl=asset(Buffer.from(peer),'js');
  html=html.slice(0,peerStart)+'<script src="'+peerUrl+'"></script>\n'+html.slice(peerStart,peerAt)+html.slice(peerAt+peer.length);
  // Cache the crew geometry and prop painters together. The standalone
  // game keeps them inline. Only Three.js is needed at definition time.
  const stacks=html.match(/\/\*CREW_STACKS_BEGIN\*\/\n([\s\S]*?)\n\/\*CREW_STACKS_END\*\//);
  if(stacks){
   const start=html.lastIndexOf('<script>',stacks.index);
   if(start<0||start<html.lastIndexOf('</script>',stacks.index))throw Error('Missing game script for crew stacks');
   const url=asset(Buffer.from(compact(stacks[1])),'js');
   html=html.slice(0,start)+'<script src="'+url+'"></script>\n'+
    html.slice(start,stacks.index)+html.slice(stacks.index+stacks[0].length);
  }
  // Keep a single cacheable icon atlas on Pages. Load it before the game
  // script, outside its animation-frame callback. The offline copy stays inline.
  const atlas=html.match(/window\.DeckIconPaintings=\{[^\n]+\};/);
  if(atlas){
   const start=html.lastIndexOf('<script>',atlas.index);
   if(start<0||start<html.lastIndexOf('</script>',atlas.index))throw Error('Missing game script for icon atlas');
   const url=asset(Buffer.from(atlas[0]),'js');
   html=html.slice(0,start)+'<script src="'+url+'"></script>\n'+
    html.slice(start,atlas.index)+html.slice(atlas.index+atlas[0].length);
  }
  html=html.replace(/<script>([\s\S]*?)<\/script>/g,(_,js)=>'<script>'+compact(js)+'</script>');
  const cast=JSON.parse(html.match(/window\.DeckCharacterImages=(\{[^\n]+\});/)[1]);
  html=html.replace('id="game-loading"','id="game-loading" data-faces="'+[cast.captain,cast.captainFemale,cast.helm].join(' ')+'"');
 }
 if(name==='manual.html'){
  // Reserve each picture's actual aspect ratio before navigating to a chapter.
  html=html.replace(/<figure><img src="(media\/[a-f0-9]+\.png)"/g,(_,src)=>{
   const [w,h]=sizes.get(src);
   return '<figure><img loading="lazy" decoding="async" width="'+w+'" height="'+h+'" src="'+src+'"';
  });
 }
 return html;
}
// Opt in with --classic-title=<full commit>. Restrict the override to the
// four existing menu sources. Never copy a previously generated game.
function pageGame(ref){
 if(!/^[a-f0-9]{40}$/.test(ref))throw Error('Expected a full classic title commit');
 const {execFileSync}=require('node:child_process');
 const {assemble}=require('./build-decks.cjs');
 const html=assemble(file=>execFileSync('git',['show',ref+':'+file],{
  cwd:__dirname,encoding:'utf8',windowsHide:true
 }));
 if(/DeckProfileView|id="settings-profile"|id="title-profile"/.test(html))
  throw Error('The selected title still requires a player profile');
 console.log('Using classic title and settings from',ref);
 return html;
}
function build(){
 const classic=process.argv.slice(2).find(arg=>arg.startsWith('--classic-title'));
 if(classic&&!classic.startsWith('--classic-title='))throw Error('Use --classic-title=<full commit>');
 const dir=path.join(__dirname,'artifacts','pages');
 fs.mkdirSync(path.join(dir,'media'),{recursive:true});
 const files=new Set();
 function save(name,data){
  if(files.has(name))return;
  fs.writeFileSync(path.join(dir,name),data);files.add(name);
 }
 for(const [input,name]of Object.entries(editions)){
  const source=input==='decks.html'&&classic?pageGame(classic.slice('--classic-title='.length)):
   fs.readFileSync(path.join(__dirname,input),'utf8');
  const html=render(name,source,save);
  save(name,html);console.log(name,Buffer.byteLength(html),'bytes');
 }
 // Publish only this manifest. A previous edition may have obsolete files.
 const list=Array.from(files).sort();
 fs.writeFileSync(path.join(__dirname,'artifacts','pages-files.json'),JSON.stringify(list,null,2)+'\n');
 console.log(list.length,'files for Pages');
}
if(require.main===module)build();
module.exports={editions,render,compact};
