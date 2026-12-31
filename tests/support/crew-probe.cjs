/* Avoid transferring the full offline page through the debugging
   protocol when a pose test needs private joint access. */
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
module.exports=function crewProbe(kind,injection){
 const html=fs.readFileSync('decks.html','utf8');
 const mark='window.DeckDemo={';
 if(!html.includes(mark))throw Error('Missing deck entry point');
 fs.mkdirSync('artifacts',{recursive:true});
 const file=path.resolve('artifacts',kind+'-probe-'+process.pid+'.html');
 fs.writeFileSync(file,html.replace(mark,()=>injection+mark),{flag:'wx'});
 const url=pathToFileURL(file).href+'?sandbox=1&seed=35';
 return {url,dispose:()=>fs.unlinkSync(file)};
};
