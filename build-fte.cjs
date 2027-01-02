const fs=require('fs');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const inline=s=>escape(s).replace(/`([^`]+)`/g,'<code>$1</code>')
 .replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');
let table=false,body='';for(const row of fs.readFileSync('docs/fte-design-v052.md','utf8').split(/\r?\n/)){
 if(table&&!row.startsWith('|')){body+='</tbody></table></div>';table=false;}
 if(row.startsWith('|')){if(/^\|[-| ]+$/.test(row))continue;const tag=table?'td':'th';if(!table){body+='<div class="table"><table><tbody>';table=true;}body+='<tr>'+row.split('|').slice(1,-1).map(s=>'<'+tag+'>'+inline(s)+'</'+tag+'>').join('')+'</tr>';}
 else if(row.startsWith('### '))body+='<h3>'+inline(row.slice(4))+'</h3>';
 else if(row.startsWith('## '))body+='<h2>'+inline(row.slice(3))+'</h2>';
 else if(row.startsWith('# '))body+='<h1>'+inline(row.slice(2))+'</h1>';
 else if(row.trim())body+='<p>'+inline(row)+'</p>';
}
const art=require('./illustrations.cjs');
const portLabels={crew:'水手酒馆',market:'港口集市',board:'委托所',yard:'船厂',story:'灯塔',harbor:'码头与广场',deck:'风暴中的小船'};
const shipLabels={cutter2:'双人小船',brig8:'八人双桅船',nemesis:'Nemesis · 三桅旗舰'};
function companions(keys,lookup){
 return Object.entries(keys).map(([id,title])=>({title,alt:title,src:art.image(lookup[id])}));
}
const roster=require('./src/deck-roster.js');
const {residentNames}=require('./src/deck-shore.js');
const crew=[...roster.fresh().crew,{id:6,name:'船长'},{id:7,name:'吉布斯'},...roster.reserve()];
const locals=residentNames.a.map((name,i)=>({id:100+i,name:name+' / '+residentNames.b[i]}));
const people=team=>team.map(({id,name})=>({title:name,alt:name+'立绘',src:art.image(art.cast[id])}));
let number=0;
function shelf(title,items,format='landscape'){
 const portrait=format==='portraits';
 const size=portrait?'width="1024" height="1536"':'width="1672" height="941"';
 const buttons=items.map(({src,title,alt,dimensions=size})=>{
  const n=String(++number).padStart(2,'0');
  return '<button type="button" class="plate" aria-label="放大 '+escape(title)+'" aria-haspopup="dialog">'+
    '<img '+dimensions+' loading="lazy" src="'+src+'" alt="'+escape(alt)+'">'+
    '<span><small>'+n+'</small><b>'+escape(title)+'</b></span></button>';
 }).join('\n');
 return '<h3>'+title+'</h3><div class="plates '+format+'">'+buttons+'</div>';
}
const gallery=[
 shelf('首航七幕',Object.values(art.plates()),'narrative'),
 shelf('航海与港口场景',companions(portLabels,art.places)),
 shelf('三种船型',companions(shipLabels,art.vessels)),
 '<div id="cast" class="heading"><h2>人物立绘</h2><a href="#gallery">回到首航七幕 ↑</a></div>',
 shelf('船长与伙伴',people(crew),'portraits'),
 shelf('岛民 · 晨潮港 / 铁湾港',people(locals),'portraits'),
 shelf('风暴中的小船',[
  ...companions({6:'船长 · 指向灯塔',7:'吉布斯 · 掌舵脱险'},{6:'captainStorm',7:'helmStorm'}),
  {title:'黑帆之下 · 竖屏',alt:art.story.escapeCG.alt,src:art.image('escapePortrait'),dimensions:'width="941" height="1672"'}
 ],'portraits')
].join('\n');
const html=fs.readFileSync('src/fte-guide.html','utf8').replace('<!-- ARTICLE -->',()=>body).replace('<!-- GALLERY -->',()=>gallery);
fs.writeFileSync('docs/fte-design-v052.html',html);
console.log('docs/fte-design-v052.html',number,'illustrations');
