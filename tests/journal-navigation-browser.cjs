const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{
 const b=await chromium.launch({headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-unsafe-swiftshader']}),p=await b.newPage(),report=[];
 try{
  for(const [name,point]of [['upwind',{north:-1600,east:-1600}],['reef-route',{north:2700,east:0}],['near',{north:120,east:0}],['east',{north:0,east:1500}]]){
   await p.goto(pathToFileURL(path.resolve('decks.html')).href);await p.waitForFunction(()=>window.DeckDemo);
   await p.evaluate(point=>{DeckDemo.voyage.chance=0;DeckDemo.life.scale=0;DeckDemo.routine.meeting.phase='done';DeckDemo.routine.meeting.day=1;DeckDemo.routine.illnessChance=0;DeckDemo.routine.fallChance=0;DeckDemo.journal.select(point)},point);
   let result;for(let i=0;i<50;i++){result=await p.evaluate(()=>{DeckDemo.advance(10);return {arrivals:DeckDemo.journal.state.arrivals,n:DeckDemo.sailing.north,e:DeckDemo.sailing.east,speed:DeckDemo.sailing.speed,distance:DeckDemo.journal.distance(),status:DeckDemo.journal.state.status,contacts:DeckDemo.navigation.contacts}});if(result.arrivals)break}
   report.push({name,...result});console.log(report.at(-1));assert.equal(result.arrivals,1,name+' must arrive');assert.equal(result.contacts,0,name+' must avoid reefs');
  }
 }finally{fs.writeFileSync('artifacts/journal-navigation.json',JSON.stringify(report,null,2));await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
