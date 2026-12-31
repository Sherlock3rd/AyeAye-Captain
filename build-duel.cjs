// Render the reviewed sailing notes and live script as a single offline handbook.
const fs=require('node:fs'),path=require('node:path');
const read=(name,format='utf8')=>fs.readFileSync(path.join(__dirname,name),format);
const {crew,labels,total}=require('./build-crew.cjs');
const escape=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const inline=t=>escape(t).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/`(.+?)`/g,'<code>$1</code>');
const image=p=>'data:image/png;base64,'+read('docs/'+p,'base64');
let html='',table=false,index=0;const headings={};
for(const line of read('docs/duel.md').split(/\r?\n/)){
  if(table&&!line.startsWith('|')){table=false;html+='</table></div>'}
  if(!line||line.startsWith('# ')||line.startsWith('['))continue;
  if(line.startsWith('## 构建'))break;
  if(line.startsWith('## ')){
    headings[line.slice(3)]=index+1;
    html+='<h2 id="part-'+(++index)+'"><small>'+String(index).padStart(2,'0')+'</small>'+escape(line.slice(3))+'</h2>';
  }else if(line.startsWith('|')){
    if(/^\|[ :|-]+$/.test(line))continue;
    const cell=table?'td':'th';
    if(!table){html+='<div class="scroll"><table>';table=true}
    html+='<tr>'+line.slice(1,-1).split('|').map(s=>'<'+cell+'>'+inline(s.trim())+'</'+cell+'>').join('')+'</tr>';
  }else if(line.startsWith('![')){
    const [,caption,p]=line.match(/^!\[(.+)\]\((.+)\)$/);
    html+='<figure><img src="'+image(p)+'" alt="'+caption+'"><figcaption>'+caption+'</figcaption></figure>';
  }else html+='<p>'+inline(line)+'</p>';
}
const page=`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>nemesis · 船长手册与对白语料附录 · v0.52</title>
<link rel="icon" href="data:,"><style>
*{box-sizing:border-box}body{margin:0;color:#173541;background:#faf8f0;font:16px/1.8 "Microsoft YaHei",sans-serif}
main,header>div{max-width:970px;margin:auto;padding:22px clamp(16px,5vw,48px)}
header{background:#102f42;color:#fff8e6;border-bottom:5px solid #cf9445}
header strong{font:italic 700 24px Georgia;color:#ffd387}h1{font-size:clamp(23px,4vw,32px);margin:8px 0 0}
nav{display:flex;flex-wrap:wrap;gap:12px}nav a{color:#b1e4dd;font-size:14px;text-underline-offset:4px}
h2{border-top:1px solid #c8d2cc;margin:36px 0 16px;padding-top:18px;font-size:23px}
small{font:bold 21px Georgia;color:#b57822;margin-right:16px}
b{color:#096265}p{margin:11px 0}figure{margin:22px 0}figcaption{font-size:14px;color:#42636f}
img{width:100%;height:auto;display:block;border-radius:6px}
.scroll{overflow:auto}table{border-collapse:collapse;width:100%;font-size:14px;background:white}
td,th{text-align:left;border:1px solid #c6d3d3;padding:9px}td:first-child{min-width:90px;font-weight:bold}
th{background:#154557;color:#fff6de;white-space:nowrap}
#voice{scroll-margin-top:8px}
.filters{display:grid;grid-template-columns:1fr 1fr 2fr;gap:8px}
select,input,button{min-width:0;border:1px solid #72918f;color:#133748;background:white;font:inherit;border-radius:5px;padding:5px 9px}
button{cursor:pointer}button:disabled{opacity:.45}button:not(:disabled):hover{background:#f9ddac}
.count{display:flex;justify-content:space-between;align-items:center;margin:12px 0;gap:5px;font-size:14px}
#results article{border-top:1px solid #c7d6d2;padding:9px 2px;display:grid;grid-template-columns:68px 126px 1fr}
article span{color:#476772;font-size:14px}#bio{color:#486a71;font-size:14px}
main>h2:first-child{border:0;margin-top:0;padding-top:0}
@media(max-width:480px){header strong{font-size:19px}nav{gap:10px}td,th{min-width:120px}}
@media(max-width:560px){.filters{grid-template-columns:1fr 1fr}input{grid-column:span 2}#results article{grid-template-columns:70px 1fr}article div{grid-column:span 2}}
</style></head><body>
<header><div><strong>Aye Aye Captain &nbsp; / &nbsp; nemesis &nbsp; · &nbsp; v0.52</strong><h1>港口、远航与船员手册</h1><nav><a href="../decks.html">开始试玩</a><a href="fte-design-v052.html#gallery">首航图册</a><a href="#part-${headings['克拉肯海战']}">克拉肯海战</a><a href="#part-${headings['双港与群岛']}">双港实景</a><a href="#part-${headings['船厂改造']}">船厂改造</a><a href="#part-${headings['认岛与避岸']}">外岛总览</a><a href="#part-${headings['船体与破浪']}">船体与破浪</a><a href="#part-${headings['读对白和做选择']}">对话与选择</a><a href="#part-${headings['在甲板上认人']}">认认船员</a><a href="#part-${headings['火炮、瞄准与落点']}">瞄准与炮击</a><a href="#part-${headings['峡谷海战 · PvP']}">峡谷海战</a><a href="#voice">检索 16 人台词 ↓</a></nav></div></header>
<main><p><a href="harbors-design.html">阅读完整双港与群岛策划案 →</a></p>${html}
<h2 id="voice"><small>${String(index+1).padStart(2,'0')}</small>对白语料附录</h2>
<p>按人物、情境和关键词筛选，查看船长如何发令、水手如何应答。全船 16 人各有 1,000 句，共 ${total} 句。其中 1,320 句与沿途岛屿有关，另有 192 句用于六种常见情境。气泡跟随人物，紧急消息优先显示并以红金色标出。同屏上限可在调试面板设置。</p>
<div class="filters"><select id="person" aria-label="人物"><option value="">全部人物</option></select>
<select id="topic" aria-label="情境"><option value="">全部情境</option></select><input type="search" id="find" placeholder="搜索台词，例如「链弹」" aria-label="搜索台词"></div>
<p id="bio"></p><div class="count"><b id="total"></b><div><button id="prev">上一页</button> <button id="next">下一页</button></div></div>
<div id="results"></div></main><script>
const crew=${JSON.stringify(crew)},labels=${JSON.stringify(labels)};
const $=id=>document.getElementById(id);
for(const c of crew)$('person').add(new Option(c.name,c.name));
for(const [k,v] of Object.entries(labels))$('topic').add(new Option(v,k));
const all=Object.keys(labels).flatMap(k=>crew.flatMap(c=>(c.lines[k]||[]).map(t=>[c.name,k,t])));
let page=0;
function show(){
  const name=$('person').value,topic=$('topic').value,find=$('find').value.trim();
  const lines=all.filter(([who,k,t])=>(!name||name===who)&&(!topic||k===topic)&&t.includes(find));
  const person=crew.find(c=>c.name===name);
  $('bio').textContent=person?person.role+' · 瞄准 '+person.aim+' · '+person.trait+' · '+person.persona:'';
  const start=page*24,end=Math.min(start+24,lines.length);
  $('total').textContent=lines.length?(start+1)+'–'+end+' / '+lines.length+' 句':'没有匹配的台词';
  $('prev').disabled=!page;$('next').disabled=end>=lines.length;
  $('results').replaceChildren(...lines.slice(start,end).map(([who,k,t])=>{
    const a=document.createElement('article');
    for(const [tag,s] of [['b',who],['span',labels[k]],['div',t]]){
      const n=document.createElement(tag);n.textContent=s;a.append(n);
    }
    return a;
  }));
}
for(const id of ['person','topic','find'])$(id).oninput=()=>{page=0;show()};
$('prev').onclick=()=>{page--;show()};$('next').onclick=()=>{page++;show()};show();
</script></body></html>`;
fs.writeFileSync(path.join(__dirname,'docs/duel.html'),page);
console.log('docs/duel.html',Buffer.byteLength(page),'bytes');
