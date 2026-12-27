const fs=require('fs');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const inline=s=>escape(s).replace(/`([^`]+)`/g,'<code>$1</code>');
let table=false,body='';for(const row of fs.readFileSync('docs/fte-design-v047.md','utf8').split(/\r?\n/)){
 if(table&&!row.startsWith('|')){body+='</tbody></table></div>';table=false;}
 if(row.startsWith('|')){if(/^\|[-| ]+$/.test(row))continue;const tag=table?'td':'th';if(!table){body+='<div class="table"><table><tbody>';table=true;}body+='<tr>'+row.split('|').slice(1,-1).map(s=>'<'+tag+'>'+inline(s)+'</'+tag+'>').join('')+'</tr>';}
 else if(row.startsWith('## '))body+='<h2>'+inline(row.slice(3))+'</h2>';
 else if(row.startsWith('# '))body+='<h1>'+inline(row.slice(2))+'</h1>';
 else if(row.trim())body+='<p>'+inline(row)+'</p>';
}
const art='data:image/webp;base64,'+fs.readFileSync('assets/fte/nemesis-v043.webp').toString('base64');
fs.writeFileSync('docs/fte-design-v047.html','<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>开场 FTE 策划案 · Aye Aye Captain v0.47</title><style>body{background:#0d2530;color:#e8e8dd;margin:0;font:16px/1.85 system-ui}main{max-width:1100px;margin:auto;padding:24px}header img{width:100%;max-height:420px;object-fit:cover;border-radius:18px}h1{font-size:32px;color:#efd494}h2{color:#efd494;border-top:1px solid #536165;padding-top:28px;margin-top:38px}a{color:#97d8de}nav{display:flex;gap:20px;margin-bottom:18px}.table{overflow:auto}table{border-collapse:collapse;width:100%;min-width:650px}td,th{border:1px solid #4a6267;padding:13px;text-align:left}th{background:#264650}code{color:#eacb89}footer{margin-top:48px;color:#9bb0b7}@media(max-width:600px){main{padding:16px}h1{font-size:25px}}</style><main><nav><a href="../decks.html">开始新航程</a><a href="duel.html">玩法手册</a></nav><header><img src="'+art+'" alt="搬运后在码头迎接父亲的老船员"></header>'+body+'<footer>v0.47 · 两人船开场—吉布斯交舵—风暴逃离—Nemesis 首航<br>港口场景与归队插画由内置 imagegen 生成；教学对白使用人物胸像；剧情使用场景配乐与设备中文语音。</footer></main></html>');
console.log('FTE design HTML built');
