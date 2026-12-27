(()=>{'use strict';
const E=Captain,$=id=>document.getElementById(id),canvas=$('ocean'),ctx=canvas.getContext('2d');
let s=E.fresh(),tab='ship',selected=0,mapSelected=3,angle=-.38,last=0,acc=0,lastUi=0,toastUntil=0,modalKey='',hits=[],now=0,faction='player',enemySelected=4;
let naval=null,navalAttempted=false,lastCheckpoint=0,saveStatus='自动恢复点：尚未创建';
const saves=()=>CaptainStorage.repository(localStorage,E);
function checkpoint(){try{if(saves().checkpoint(s)){lastCheckpoint=s.tick;saveStatus='自动恢复点：'+time(s.tick);}}catch{saveStatus='本地存储不可用，请导出 JSON 存档';}}
function restore(next){s=next;acc=0;lastCheckpoint=s.tick;modalKey='';$('modal').hidden=true;}
function renderNaval(t){if(!navalAttempted){navalAttempted=true;naval=window.NavalScene?.create($('scene'),(id,enemy)=>{faction=enemy?'enemy':'player';if(enemy)enemySelected=id;else selected=id;renderUI();});}if(!naval||!naval.usable){naval?.setVisible(false);$("scene-badge").textContent="WebGL 不可用 / 兼容 2D 海景";return false;}naval.setVisible(true);naval.render(s,t,{faction,player:selected,enemy:enemySelected});return true;}
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=v=>Math.floor(v),time=t=>`${Math.floor(t/144)+1} 日 ${String(Math.floor((t%144)/6)).padStart(2,'0')}:${String((t%6)*10).padStart(2,'0')}`;
function toast(t){$('toast').textContent=t;$('toast').classList.add('show');toastUntil=performance.now()+3300;}
function doAction(name,arg){
 if(name==='preview'){checkpoint();s=E.fresh();acc=0;lastCheckpoint=0;s.started=true;s.preview=arg;s.speed=1;faction='player';tab='voyage';modalKey='';$('modal').hidden=true;
 if(arg==='destruction'){s.paused=false;s.anchor=true;s.crew.forEach(c=>c.role='rest');}
 else if(arg==='voyage'){E.action(s,'travel',7);s.crew[2].hunger=70;s.crew[1].mood=43;}
 else{s.combat=E.createBattle(s,125);s.combat.enemy.crew[1].hp=55;s.combat.enemy.crew[5].san=14;s.combat.enemy.crew[2].hunger=72;s.paused=false;}
 renderUI();return;}
 if(name==='faction'){faction=arg;renderUI();return;}
 if(name==='enemy-select'){faction='enemy';enemySelected=Number(arg);renderUI();return;}
 if(name==='rotate'){angle+=Number(arg)*.28;if(tab==='voyage')naval?.rotate(Number(arg)*.28);return;}
 if(name==='save'){try{saves().save(s);toast('航程已保存；上一次有效手动存档保留为备份。');}catch{toast('此浏览器禁止本地存储，请使用导出存档。');}return;}
 if(name==='load'){try{const result=saves().load();restore(result.state);toast(result.backup?'主存档不可读，已恢复上一份有效备份。':'航程已读取，当前暂停。');}catch(error){toast(error.message||'存档不可用');}renderUI();return;}
 if(name==='recover-save'){try{restore(saves().recover());toast('已恢复最近的正式航程，当前暂停。');}catch(error){toast(error.message);}renderUI();return;}
 if(name==='audio'){CaptainAudio.toggle().then(on=>{$('audio-toggle').textContent=on?'声音：开':'声音：关';}).catch(error=>toast(error.message));return;}
 if(name==='export'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([E.save(s)],{type:'application/json'}));a.download='fogbound-save.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return;}
 if(name==='import'){const input=document.createElement('input');input.type='file';input.accept='.json';input.onchange=async()=>{try{const file=input.files?.[0];if(!file)return;if(file.size>2000000)throw Error('存档不能超过 2 MB');const next=E.load(await file.text());checkpoint();restore(next);renderUI();toast('存档已导入，当前暂停。');}catch{toast('无法读取这个存档文件。');}};input.click();return;}
 if(name==='help'){showHelp();return;}
 if(name==='close'){s.started=true;$('modal').hidden=true;modalKey='';return;}
 if(name==='begin'){s.started=true;s.paused=true;$('modal').hidden=true;modalKey='';toast('建议先在改装台建造观测室，再打开雾海图选择漂木浅滩。');renderUI();return;}
 if(name==='restart'){checkpoint();s=E.fresh();acc=0;lastCheckpoint=0;tab='ship';selected=0;modalKey='';renderUI();return;}
 if(name==='select'){faction='player';selected=Number(arg);renderUI();return;}
 if(name==='select-node'){mapSelected=Number(arg);renderUI();return;}
 if(name==='build'){const id=Number(arg);arg={id,type:$(`build-${id}`).value};}
 const r=E.action(s,name,arg);if(r.text)toast(r.text);if(r.ok&&name==='travel'){tab='voyage';toast(`正在前往 ${E.NODES[Number(arg)].name}。可随时暂停或调整航速。`);}
 if(r.ok&&name==='scenario'){tab=arg==='combat'?'voyage':'ship';selected=arg==='medical'?1:arg==='collapse'?5:arg==='mutiny'?4:selected;}
 if(r.ok&&name==='choice'&&s.combat)tab='voyage';
 renderUI();
}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;if(b.dataset.tab){tab=b.dataset.tab;renderUI();return;}if(b.dataset.action)doAction(b.dataset.action,b.dataset.value);});
document.addEventListener('change',e=>{if(e.target.dataset.role!==undefined)doAction('assign',{id:Number(e.target.dataset.role),role:e.target.value});});
document.addEventListener('keydown',e=>{if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;if(e.code==='Space'){e.preventDefault();doAction('pause');}if(e.key.toLowerCase()==='q'){angle-=.15;if(tab==='voyage')naval?.rotate(-.15);}if(e.key.toLowerCase()==='e'){angle+=.15;if(tab==='voyage')naval?.rotate(.15);}if(e.key.toLowerCase()==='m'){tab=tab==='map'?'ship':'map';renderUI();}if(e.key.toLowerCase()==='a')E.action(s,'helm',-.6);if(e.key.toLowerCase()==='d')E.action(s,'helm',.6);});
document.addEventListener('keyup',e=>{if(['a','d'].includes(e.key.toLowerCase()))E.action(s,'helm',0);});
window.addEventListener('blur',()=>E.action(s,'helm',0));
document.addEventListener('visibilitychange',()=>{if(document.hidden&&s.started){s.paused=true;E.action(s,'helm',0);CaptainAudio.update(s);checkpoint();renderUI();}});
document.addEventListener('input',e=>{if(e.target.id==='sound-volume')CaptainAudio.setVolume(e.target.value);});
canvas.addEventListener('click',e=>{const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)*1000/r.width,y=(e.clientY-r.top)*580/r.height;const h=[...hits].reverse().find(h=>Math.hypot(h.x-x,h.y-y)<h.r);if(h){if(h.kind==='node')mapSelected=h.id;else if(h.kind==='enemy'){faction='enemy';enemySelected=h.id;}else{faction='player';selected=h.id;}renderUI();}});
function bars(c){return [['生命','hp','#9bcbb0'],['饥饿','hunger','#dcb57b'],['体力','energy','#82b8c9'],['心情','mood','#d4b77c'],['SAN','san','#b3a2cf'],['忠诚','loyalty','#94b5b8']].map(([label,k,col])=>`<div class="stat-line"><span>${label}</span><div class="meter"><i style="width:${c[k]}%;background:${col}"></i></div><b>${fmt(c[k])}</b></div>`).join('');}
function roleControl(c){return `<div class="crew-controls"><select data-role="${c.id}" aria-label="${c.name}职业">${Object.entries(E.ROLES).map(([k,v])=>`<option value="${k}" ${k===c.role?'selected':''}>${v}</option>`).join('')}</select><button data-action="train" data-value="${c.id}" ${c.skill>=5?'disabled':''}>训练 Lv.${c.skill}</button></div><p class="micro">训练：18 金币 + 8 木料 · 专业上限 5</p>`;}
function crewPanel(){const c=s.crew[selected];return `<span class="eyebrow">PEOPLE, NOT PIECES</span><h2>船上的六个人</h2><div class="crew-list">${s.crew.map(c=>`<button class="crew-row ${c.id===selected?'selected':''}" data-action="select" data-value="${c.id}"><span class="portrait" style="--crew-color:${c.color}"></span><span class="crew-name">${c.name}<small>${E.ROLES[c.role]} · 专业 ${c.skill}</small></span><span class="state ${['collapse','mutiny','emergency','dead'].includes(c.branch)?'danger':''}">${c.state}</span></button>`).join('')}</div><div class="selected-crew"><span class="eyebrow">${c.name} / CURRENT THOUGHT</span><div class="thought">${esc(c.bubble||'「希望这次，我们都能回来。」')}<br><span class="micro">${esc(c.reason)}</span></div>${bars(c)}<p class="micro">${c.trait} · 成长 ${fmt(c.xp)}/100</p>${roleControl(c)}</div>`;}
function mapPanel(){const n=E.NODES[mapSelected],distance=Math.hypot(n.x-s.position.x,n.y-s.position.y);return `<span class="eyebrow">UNCHARTED WATERS</span><h2>挑选下一段航程</h2><p>点击海图上的地点查看风险与物资。航行自动掌舵，按住 A / D 可临时修正航向。</p><div class="map-detail"><h3>${n.name}</h3><div class="risk">${'●'.repeat(n.risk)}${'○'.repeat(3-n.risk)}</div><p>${n.text}</p><p>距当前位置 ${distance.toFixed(1)} 海里<br>巡航预估燃料约 ${Math.ceil(distance/.565*.13)}<br>${s.resolved.includes(n.id)?'已完成探索':n.fragment?'包含一枚信标碎片':'尚可访问'}</p><button class="gold" data-action="travel" data-value="${n.id}">${s.at===n.id?'查看当前地点':'设定航线 ↗'}</button></div>${portPanel()}<p class="micro">海图为固定首航海域，所有地点均可直航。红色为高风险，金色为目标信标。</p>`;}
function portPanel(){const port=s.at!==null&&E.NODES[s.at].type==='port';return `<div class="port-actions"><span class="eyebrow">${port?'HARBOR SERVICES':'DOCK AT A PORT TO RESUPPLY'}</span><button data-action="supply" ${port?'':'disabled'}>远航补给包 · 18 金币<small>口粮 +28 / 燃料 +35 / 弹药 +15 / 药品 +4</small></button><button data-action="recover" ${port?'':'disabled'}>港口休整 · 16 金币<small>修船治疗 / 体力全满 / SAN +35 / 心情 +20</small></button><button data-action="trade" ${port?'':'disabled'}>出售 10 木料 → 15 金币</button><button class="gold" data-action="finish" ${s.at===0&&s.fragments.length===3?'':'disabled'}>交付三枚信标 · 完成首航</button></div>`;}
function buildBoard(){return `<div class="banner"><span>归潮号 · ${s.rooms.length} 个舱位<br><small>空舱位可建造；舱室最高三级。改装即时生效。</small></span><button data-action="expand" ${s.rooms.length>=12?'disabled':''}>扩建 +2 舱位<br>35 木料 / 25 金币</button></div><div class="cards">${s.rooms.map(r=>`<div class="card"><h3>${String(r.id+1).padStart(2,'0')} / ${r.type?E.CABINS[r.type].name:'空置舱位'} ${r.level?'· Lv.'+r.level:''}</h3>${r.type?`<p>${E.CABINS[r.type].desc}</p><button data-action="upgrade" data-value="${r.id}" ${r.level>=3?'disabled':''}>${r.level>=3?'已达到最高等级':`升级 · ${r.level*15} 木料 / ${r.level*12} 金币`}</button>`:`<p>为航程增加一种新的可能。</p><select id="build-${r.id}" aria-label="舱位 ${r.id+1} 建造类型">${Object.entries(E.CABINS).map(([k,v])=>`<option value="${k}" ${k==='observatory'?'selected':''}>${v.name} · ${v.cost} 木料 + 12 金币</option>`).join('')}</select><button data-action="build" data-value="${r.id}">建造舱室</button>`}</div>`).join('')}</div>`;}
function crewBoard(){return `<div class="banner"><span>每个船员都有自己的优先级。<br><small>命令影响岗位，生存需求会暂时覆盖工作。</small></span></div><div class="cards">${s.crew.map(c=>`<div class="card"><h3>${c.name} / ${c.state}</h3><p>${c.trait}</p>${bars(c)}<div class="thought">${esc(c.reason)}</div>${roleControl(c)}</div>`).join('')}</div>`;}
function battlePanel(){
 const enemy=s.combat?.enemy;if(!enemy||faction!=='enemy')return (enemy?'<div class="factions"><button class="active" data-action="faction" data-value="player">我方船员</button><button data-action="faction" data-value="enemy">敌船 AI</button></div>':'')+crewPanel()+treePanel(s.crew[selected]);
 const c=enemy.crew[enemySelected];return `<div class="factions"><button data-action="faction" data-value="player">我方船员</button><button class="active" data-action="faction" data-value="enemy">敌船 AI</button></div><span class="eyebrow">HOSTILE / RED SAIL</span><h2>赤帆号 · 自主船员</h2><p class="micro">观察视角：敌方指挥独立，不接受我方配岗命令。</p><div class="crew-list">${enemy.crew.map(c=>`<button class="crew-row ${c.id===enemySelected?'selected':''}" data-action="enemy-select" data-value="${c.id}"><span class="portrait" style="--crew-color:${c.color}"></span><span class="crew-name">${c.name}<small>${E.ROLES[c.role]}</small></span><span class="state">${c.state}</span></button>`).join('')}</div><div class="thought">${esc(c.bubble||'保持岗位，准备接敌。')}<br><small>${esc(c.reason)}</small></div>${bars(c)}${treePanel(c)}<p class="micro">敌方库存：弹药 ${fmt(enemy.res.ammo)} / 木料 ${fmt(enemy.res.scrap)} / 药品 ${enemy.res.med.toFixed(1)}<br>炮手到岗、存活、未被高优先级需求打断且有弹药才开炮。</p>`;
}
function treePanel(c){const rows=[['dead','失能'],['emergency','重伤呼救'],['mutiny','抗命'],['collapse','SAN 崩溃'],['eat','饥饿进食'],['rest','体力休息'],['medical','救治伤员'],['combat','作战操炮'],['repair','抢修船体'],['chat','情绪 / 社交'],['idle','缺舱待岗'],['work','职业工作']];const index=rows.findIndex(x=>x[0]===c.branch);return `<div class="bt"><span class="eyebrow">LIVE BEHAVIOR TREE</span><h3>优先选择器 → ${esc(c.state)}</h3><p>${esc(c.reason)}</p>${rows.map(([key,label],i)=>`<div class="bt-node ${key===c.branch?'running':''}"><span>${i<index?'○':i===index?'▶':'·'}</span>${label}<small>${i<index?'未满足':i===index?'当前分支':'低优先级'}</small></div>`).join('')}<small>每个模拟步重新判断；角色抵达舱室后执行动作。</small></div>`;}
function renderUI(){
 if(tab!=='voyage')naval?.setVisible(false);
 $('resources').innerHTML=Object.entries({food:'口粮',fuel:'燃料',scrap:'木料',med:'药品',ammo:'弹药',gold:'金币'}).map(([k,v])=>`<div class="resource ${s.res[k]<8?'low':''}" title="${v} ${s.res[k].toFixed(1)}"><small>${v}</small><b>${fmt(s.res[k])}</b></div>`).join('');
 $('clock').innerHTML=`${time(s.tick)}<br><span>${s.paused?'已暂停':s.speed+' 倍速'} · ${s.weather}</span>`;
 const names={voyage:['SAILING & ENGAGEMENT',s.combat?'海战 · 赤帆遭遇':'航行 · 雾海实景'],ship:['SHIP CUTAWAY','归潮号 · 舱室剖面'],map:['THE PALE SEA','雾海图'],crew:['A SHIP FULL OF STORIES','船员簿'],build:['MAKE ROOM FOR TOMORROW','改装台']};
 $('view-kicker').textContent=names[tab][0];$('view-title').textContent=names[tab][1];document.querySelectorAll('.rail button').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));
 const board=tab==='crew'||tab==='build';$('scene').hidden=board;$('board').hidden=!board;if(board){const focused=document.activeElement;const editing=focused?.tagName==='SELECT'&&$('board').contains(focused);if(!editing)$('board').innerHTML=tab==='crew'?crewBoard():buildBoard();}
 $('rotate').hidden=tab==='map';$('scene-hint').textContent=tab==='map'?'点击地点选择航线 · 港口可休整补给':'点击船员查看想法 · Q / E 旋转 · A / D 修正航向';
 $('fragments').textContent='◆ '.repeat(s.fragments.length)+'◇ '.repeat(3-s.fragments.length);
 $('objective-text').textContent=s.preview?'独立体验场景 · 不覆盖已有存档 · 航行到海盗航道后可选择迎战':s.fragments.length===3?'三个碎片已集齐！返回潮汐港，交付信标完成首航。':'取得三个信标碎片，带着船员平安返港';
 $('hull-value').textContent=fmt(s.hull)+'%';$('hull-bar').style.width=s.hull+'%';$('unrest-value').textContent=fmt(s.unrest)+'%';$('unrest-bar').style.width=s.unrest+'%';
 $('status-note').textContent=s.combat?'战斗中 · 调整舷侧射界与船员岗位':s.destination!==null?'正在航行 · 船员自主值班':'锚泊中 · 可以补给与改装';
 $('pause').textContent=s.paused?'▶ 继续值班':'Ⅱ 暂停';document.querySelectorAll('[data-action="speed"]').forEach(b=>b.classList.toggle('active',Number(b.dataset.value)===s.speed));document.querySelectorAll('[data-action="throttle"]').forEach(b=>b.classList.toggle('active',Number(b.dataset.value)===s.throttle));
 $('scene-badge').textContent=s.combat?'交战中 / 赤帆遭遇':s.destination!==null?`航向 ${E.NODES[s.destination].name} / ${s.weather}`:`${s.at!==null?E.NODES[s.at].name:'雾海'} / 锚泊`;
 $('combat-hud').innerHTML=s.combat?`赤帆号 <b>${fmt(s.combat.hp)} / ${s.combat.maxHp}</b><div class="meter"><i style="width:${Math.max(0,s.combat.hp/s.combat.maxHp*100)}%"></i></div><small>射击目标</small><div class="target-controls">${[['hull','船体'],['guard','炮手'],['engineer','轮机'],['medic','船医']].map(([k,v])=>`<button class="${(s.target||'hull')===k?'active':''}" data-action="target" data-value="${k}">${v}</button>`).join('')}</div><button data-action="flee">紧急脱离 · 8 燃料 / 船体 −12</button>`:'';
 $('helm-strip').hidden=tab!=='voyage';
 const tactics=s.combat?.tactical,solution=tactics?E.firingSolution(tactics.player,tactics.enemy):null;
 $('nav-telemetry').textContent=solution?Math.round(solution.distance)+' 米 · '+(solution.side==='port'?'左舷':'右舷')+' · '+solution.reason:s.destination!==null?'自动航向 · 按住 A / D 临时转舵':'选择海图目的地后启航';
 $('save-status').textContent=saveStatus;
 if(solution){$('combat-hud').insertAdjacentHTML('beforeend','<canvas id="tactical-map" width="180" height="150" aria-label="战术雷达：绿色为我方，红色为敌船"></canvas><div class="tactical-order">敌船：'+esc(tactics.enemyOrder)+'</div>');drawRadar(tactics);}
 document.querySelectorAll('[data-action="helm"]').forEach(b=>b.classList.toggle('active',Number(b.dataset.value)===s.manual));
 const focused=document.activeElement;if(!(focused?.tagName==='SELECT'&&$('inspector').contains(focused)))$('inspector').innerHTML=tab==='map'?mapPanel():battlePanel();
 $('log').innerHTML=s.log.slice(0,30).map(l=>`<div class="log-row ${l.kind}"><time>${time(l.t)}</time><span>${esc(l.text)}</span></div>`).join('');
 renderModal();if(tab==='map')map(now);else if(tab==='ship')ship(now);else if(tab==='voyage')voyage(now);
}
function setModal(html,key){modalKey=key;$('modal').innerHTML=`<div class="modal-card">${html}</div>`;$('modal').hidden=false;}
function showHelp(){s.paused=true;setModal(`<span class="eyebrow">CAPTAIN'S HANDBOOK</span><h2>欢迎登上归潮号</h2><p>你的目标是取回回声灯塔、铜锈堡垒和无声海沟的三个碎片，再回潮汐港交付。</p><p>① 改装台：建议在空舱位建观测室与会客室。<br>② 船员簿：给星禾安排学者，训练到 2 级以应对灯塔事件。<br>③ 雾海图：先去漂木浅滩，途中观察船员自主工作。<br>④ 通过港口补给和休整控制风险。战斗需要炮手、炮舱与弹药；两船距离 32–160 米且目标位于左右舷各 100° 射界时才会开火。<br>⑤ 饥饿高会自主进食；体力低会休息；SAN 低会崩溃；心情和忠诚同时低会抗命。</p><p>空格：暂停 / 继续 · M：海图 · Q/E：旋转视角<br>A/D：按住手动转舵，松开恢复自动航向；海战时自动保持舷侧。屏幕左舵/右舵按钮会持续转向，点自动舵复位。<br>1× / 3× / 6×：模拟速度；慢航/巡航/全速：实际航速与油耗。</p><p class="micro">手动存档保留一份有效备份；正式航程每 30 个模拟步保存独立恢复点，体验场景不会覆盖恢复点。可导出 JSON 迁移；导入会替换当前航程。切到后台自动暂停。危机演练会修改当前状态。此原型使用规则行为树与对话库，不调用在线大模型。</p><div class="modal-actions"><button class="gold" data-action="close">回到甲板</button><button data-action="export">导出存档</button><button data-action="import">导入存档</button><button data-action="recover-save">恢复自动存档</button></div>`,'help');}
function renderModal(){
 if(!s.started){if(modalKey==='intro')return;setModal(`<span class="eyebrow">A VOYAGE INTO THE UNKNOWN</span><h2>雾海航纪</h2><p class="lede">指挥一艘船，也照顾船上的每一个人。</p><p>灯塔熄灭后，海图边缘开始退色。你和六名船员驾驶「归潮号」出发，寻找散落在雾海的三枚信标碎片。船体可以修复，人心却需要你留意。</p><div class="feature-grid"><div><b>06</b>有主张的船员</div><div><b>12</b>等待探索的地点</div><div><b>03</b>照亮归途的信标</div></div><p>可暂停的舰长指挥与生存冒险。预计首航 10–20 分钟，可使用倍速。所有内容离线运行。</p><div class="modal-actions"><button class="gold" data-action="begin">登舰，准备启航 →</button><button data-action="load">继续存档</button><button data-action="preview" data-value="voyage">航行体验</button><button data-action="preview" data-value="combat">海战体验</button><button data-action="preview" data-value="destruction">物理破坏试验</button></div><p class="micro">工作名 / 原型 v0.5 · 三维航行与海战 / 精灵堆叠舱室管理</p>`,'intro');return;}
 if(s.outcome){const key='outcome'+s.outcome.win;if(modalKey===key)return;setModal(`<span class="eyebrow">${s.outcome.win?'THE LIGHT RETURNS':'THE SEA REMEMBERS'}</span><h2>${s.outcome.title}</h2><p class="lede">${s.outcome.text}</p><div class="feature-grid"><div><b>${s.stats.explored}</b>完成探索</div><div><b>${s.stats.battles}</b>战斗胜利</div><div><b>${fmt(E.mean(s,'san'))}</b>平均 SAN</div></div><p>航程 ${time(s.tick)} · 船体 ${fmt(s.hull)}% · 应急救援 ${s.stats.rescued} 次<br>可以重新出航，尝试不同的岗位、改装和冒险选择。</p><div class="modal-actions"><button class="gold" data-action="restart">开启新的航程</button><button data-action="export">导出航程存档</button></div>` ,key);return;}
 if(s.event){const key='event'+s.event.node;if(modalKey===key)return;setModal(`<span class="eyebrow">LANDMARK ENCOUNTER / ${s.event.node}</span><h2>${s.event.title}</h2><p class="lede">${s.event.body}</p><p>船已停稳。时间暂停，等待你的决定。</p>${s.event.options.map((o,i)=>`<button class="choice" data-action="choice" data-value="${i}"><b>${String(i+1).padStart(2,'0')} / ${o.label}</b><small>${o.detail}</small></button>`).join('')}` ,key);return;}
 if(modalKey.startsWith('event')){$('modal').hidden=true;modalKey='';}
}
// All models are original pixel slices, baked to 2D canvases, then stacked in screen space.
function layer(w,h,paint){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.imageSmoothingEnabled=false;paint(g,w,h);return c;}
const models=new Map();
function sprite(type){if(models.has(type))return models.get(type);const out=[];
 if(type.startsWith('crew')){const id=Number(type.slice(4));for(let z=0;z<17;z++)out.push(layer(10,10,g=>{g.fillStyle=z<3?'#233544':z<10?E.fresh().crew[id].color:z<15?'#dec298':'#344d5a';if(z<3){g.fillRect(2,3,2,5);g.fillRect(6,3,2,5);}else g.fillRect(z<10?1:2,z<10?2:2,z<10?8:6,6);if(z===13){g.fillStyle='#263b4a';g.fillRect(2,6,2,1);}}));}
 else {const cab=E.CABINS[type];for(let z=0;z<12;z++)out.push(layer(34,34,g=>{if(z===0){g.fillStyle='#334a50';g.fillRect(0,0,34,34);g.fillStyle='#46595a';for(let x=2;x<32;x+=4)g.fillRect(x,1,1,32);}if(z>0&&z<6){g.fillStyle=z===5?cab.color:'#526369';g.fillRect(0,0,34,2);g.fillRect(0,0,2,34);g.fillRect(32,0,2,12);g.fillRect(32,24,2,10);g.fillRect(0,32,12,2);g.fillRect(24,32,10,2);}
 const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
 if(type==='bunks'){if(z<4){box(6,7,8,20,z===3?'#809bae':'#445760');box(20,7,8,20,z===3?'#809bae':'#445760');}if(z===4){box(6,8,8,4,'#d2d6bd');box(20,8,8,4,'#d2d6bd');}}
 if(type==='galley'){if(z<8)box(5,6,23,8,z===7?'#b9a27d':'#736954');if(z===8){box(7,7,5,5,'#243c44');box(19,7,5,5,'#d89361');}if(z<5)box(8,22,17,5,'#927958');}
 if(type==='bridge'){if(z<7)box(5,5,24,8,z===6?'#8ebcba':'#4d6973');if(z===7){box(7,6,6,4,'#64aead');box(19,6,7,4,'#1c4b63');}if(z<6)box(14,20,6,6,'#bc9868');}
 if(type==='engine'){if(z<10)box(9,7,16,20,z===9?'#b8915f':'#66797a');if(z===10){box(11,9,4,5,'#f2bd77');box(19,19,4,5,'#1c3844');}if(z<7){box(5,10,3,15,'#a17850');box(25,7,3,12,'#a17850');}}
 if(type==='infirmary'){if(z<5)box(5,7,10,21,z===4?'#d3dbbf':'#6f8585');if(z===5)box(6,8,8,4,'#e5e1ce');if(z<8)box(23,7,6,13,z===7?'#9fc8b4':'#527575');if(z===8){box(25,9,2,8,'#e1dcbd');box(23,12,6,2,'#e1dcbd');}}
 if(type==='cannon'){if(z<4)box(9,10,17,17,'#8a7c6a');if(z>=4&&z<9)box(12,2,9,22,z===8?'#9ba7a2':'#465b62');if(z===9)box(14,2,5,3,'#233740');}
 if(type==='lounge'){if(z<6){box(5,6,7,22,z===5?'#b58e9a':'#736475');box(23,6,6,22,z===5?'#b58e9a':'#736475');}if(z<5)box(15,12,5,10,'#ba9a69');}
 if(type==='observatory'){if(z<5)box(14,14,5,12,'#ac9369');if(z>=5&&z<10)box(10,5,7,20,z===9?'#c3b38c':'#63868b');if(z===10)box(10,5,7,3,'#a2d0cc');}
 }));}
 models.set(type,out);return out;
}
let hullRows=0,hull=[];
function buildHull(rows){hullRows=rows;hull=[];const H=rows*40+25;for(let z=0;z<13;z++){hull.push(layer(190,H,(g,w,h)=>{const inset=(12-z)*.7;g.beginPath();g.moveTo(4+inset,h*.5);g.lineTo(26+inset,7+inset);g.lineTo(w-22-inset,7+inset);g.lineTo(w-5-inset,h*.25);g.lineTo(w-5-inset,h*.75);g.lineTo(w-22-inset,h-7-inset);g.lineTo(26+inset,h-7-inset);g.closePath();g.fillStyle=z<4?'#213944':z<9?'#4a5457':z<12?'#8a785e':'#ac926c';g.fill();if(z===12){g.save();g.clip();for(let y=9;y<h;y+=5){g.fillStyle='#78694f';g.fillRect(0,y,w,1);}for(let x=10;x<w;x+=15){g.fillStyle='#8e7959';g.fillRect(x,0,1,h);}g.restore();}}));}}
function proj(x,y,z=0){return{x:500+(x*Math.cos(angle)-y*Math.sin(angle))*2.7,y:307+(x*Math.sin(angle)+y*Math.cos(angle))*1.65-z*2};}
function drawStack(layers,x,y,z=0){for(let i=0;i<layers.length;i++){const p=proj(x,y,z+i);ctx.save();ctx.translate(Math.round(p.x),Math.round(p.y));ctx.scale(2.7,1.65);ctx.rotate(angle);ctx.drawImage(layers[i],-layers[i].width/2,-layers[i].height/2);ctx.restore();}}
function textAt(text,x,y,size=12,color='#b9d4d5',align='center'){ctx.font=`${size}px "Microsoft YaHei",sans-serif`;ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(text,Math.round(x),Math.round(y));}
function sea(t){ctx.fillStyle='#0c2938';ctx.fillRect(0,0,1000,580);for(let row=0;row<24;row++){for(let col=0;col<18;col++){const x=(col*69+row*31+t*.005*(row%2?1:-1))%1100-50,y=row*28+Math.sin(col+row+t*.0004)*5;ctx.fillStyle=(col+row)%3===0?'#1a3c4a':'#123340';ctx.fillRect(x,y,12+(col*row)%26,2);if((col+row)%4===0)ctx.fillRect(x+8,y+4,12,1);}}}
function ship(t){sea(t);hits=[];const rows=Math.ceil(s.rooms.length/4);if(hullRows!==rows)buildHull(rows);const offset=(rows-2)*20;
 if(s.destination!==null){ctx.save();ctx.globalAlpha=.4;for(let i=0;i<20;i++){const p=proj(100+i*4+((t*.03)%8),Math.sin(i+t*.003)*13,0);ctx.fillStyle=i%3===0?'#7aa5aa':'#315d6b';ctx.fillRect(p.x,p.y,10+i,2);}ctx.restore();}
 ctx.save();ctx.globalAlpha=.3;const p=proj(4,5,-10);ctx.fillStyle='#00121c';ctx.beginPath();ctx.ellipse(p.x,p.y,270,110,angle*.4,0,7);ctx.fill();ctx.restore();
 drawStack(hull,0,offset,-13);
 const objects=[];s.rooms.forEach(r=>{const x=(r.id%4)*40-60,y=Math.floor(r.id/4)*40-20;if(r.type)objects.push({x,y,z:0,type:r.type});else{const p=proj(x,y,0);ctx.strokeStyle='#c9b28466';ctx.setLineDash([4,5]);ctx.strokeRect(p.x-20,p.y-12,40,24);ctx.setLineDash([]);textAt('+',p.x,p.y+5,18,'#c6b38a');}});
 s.crew.forEach(c=>{if(c.hp>0)objects.push({x:c.x*10,y:c.y*10,z:1,type:'crew'+c.id,c});});
 objects.sort((a,b)=>proj(a.x,a.y).y-proj(b.x,b.y).y);objects.forEach(o=>drawStack(sprite(o.type),o.x,o.y,o.z));
 // Life on deck: smoke, spinning radar, tiny work lights.
 const smoke=proj(-20,-20,18);for(let i=0;i<4;i++){const age=(t*.001+i*.8)%3;ctx.fillStyle=`rgba(151,178,178,${.18-age*.04})`;ctx.fillRect(smoke.x+age*8,smoke.y-age*15,5+age*4,4+age*3);}
 s.rooms.forEach(r=>{if(!r.type)return;const p=proj((r.id%4)*40-60,Math.floor(r.id/4)*40-20,-3);textAt(E.CABINS[r.type].name,p.x,p.y+33,10,'#e0d2b5');});
 s.crew.forEach(c=>{if(c.hp<=0)return;const p=proj(c.x*10,c.y*10,19);hits.push({kind:'crew',id:c.id,x:p.x,y:p.y+19,r:23});if(c.id===selected){ctx.strokeStyle='#e4bc78';ctx.lineWidth=1;ctx.strokeRect(p.x-12,p.y+1,24,44);}textAt(c.name,p.x,p.y-8,11,c.id===selected?'#f1cd91':'#d8e4dc');if(['collapse','mutiny','emergency'].includes(c.branch)){textAt('!',p.x+17,p.y+4,17,'#ef9990');}if(s.tick-c.lastTalk<9){ctx.fillStyle='#0b1f2ad9';const str=c.bubble,w=Math.min(270,str.length*11+18);ctx.fillRect(p.x-w/2,p.y-40,w,23);textAt(str,p.x,p.y-24,10,'#dce2c8');}});
 if(s.combat){const ex=870,ey=200;ctx.fillStyle='#263944';ctx.fillRect(ex-30,ey,70,25);ctx.fillStyle='#895d55';ctx.fillRect(ex-25,ey-7,55,13);ctx.fillStyle='#bd9f72';ctx.fillRect(ex,ey-28,3,25);if(s.tick%7===0||s.tick-s.combat.shot<1){ctx.strokeStyle='#efbd79';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(ex,ey);ctx.lineTo(600,320);ctx.stroke();ctx.fillStyle='#f0cf86';ctx.fillRect(596,315,12,12);}}
 const compass={x:905,y:490};ctx.strokeStyle='#5e849099';ctx.beginPath();ctx.arc(compass.x,compass.y,31,0,Math.PI*2);ctx.stroke();textAt('N',compass.x,compass.y-39,11,'#72969f');ctx.save();ctx.translate(compass.x,compass.y);ctx.rotate(angle);ctx.fillStyle='#cfb686';ctx.beginPath();ctx.moveTo(0,-23);ctx.lineTo(-5,6);ctx.lineTo(0,2);ctx.lineTo(5,6);ctx.fill();ctx.restore();
}
const mapPoint=n=>({x:65+n.x*8.8,y:40+n.y*5.1});
function map(t){sea(t);hits=[];ctx.strokeStyle='#23424e';ctx.lineWidth=1;for(let x=65;x<960;x+=88){ctx.beginPath();ctx.moveTo(x,40);ctx.lineTo(x,550);ctx.stroke();}for(let y=40;y<560;y+=51){ctx.beginPath();ctx.moveTo(65,y);ctx.lineTo(945,y);ctx.stroke();}textAt('雾 海 / THE PALE SEA',510,50,18,'#426575');
 E.NODES.forEach(n=>{const p=mapPoint(n);const radius=n.type==='port'?26:20;ctx.fillStyle=n.risk>=2?'#30434a':'#3e5b59';ctx.beginPath();for(let j=0;j<8;j++){const a=j/8*Math.PI*2,r=radius*(.8+((n.id+j)%3)*.12);const x=Math.round(p.x+Math.cos(a)*r),y=Math.round(p.y+Math.sin(a)*r*.7);j?ctx.lineTo(x,y):ctx.moveTo(x,y);}ctx.closePath();ctx.fill();ctx.fillStyle='#55736a';ctx.fillRect(p.x-10,p.y-7,14,6);if(n.risk>=2){ctx.fillStyle='#a8b8b511';ctx.beginPath();ctx.ellipse(p.x+5,p.y-10,67,26,.3,0,7);ctx.fill();}});
 if(s.destination!==null){const p=mapPoint(s.position),q=mapPoint(E.NODES[s.destination]);ctx.strokeStyle='#d7bc7c';ctx.setLineDash([5,6]);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);ctx.stroke();ctx.setLineDash([]);}
 E.NODES.forEach(n=>{const p=mapPoint(n),done=s.resolved.includes(n.id),sel=n.id===mapSelected;ctx.strokeStyle=sel?'#eac78b':n.fragment?'#af9f75':'#527d84';ctx.lineWidth=sel?2:1;ctx.beginPath();ctx.arc(p.x,p.y,sel?29:23,0,7);ctx.stroke();ctx.fillStyle=n.type==='port'?'#9dc7c8':done?'#7ba58f':n.fragment?'#e2bc77':'#97b0ab';ctx.fillRect(p.x-4,p.y-5,8,10);if(n.fragment){ctx.fillRect(p.x-2,p.y-14,4,12);ctx.fillStyle='#f7db92';ctx.fillRect(p.x-5,p.y-15,10,4);}textAt(n.name,p.x,p.y+41,12,sel?'#f5d39b':'#afc8c9');textAt(done?'已探索':n.type==='port'?'港口':'危险 '+n.risk,p.x,p.y+55,9,'#6f929b');hits.push({kind:'node',id:n.id,x:p.x,y:p.y,r:34});});
 const p=mapPoint(s.position);ctx.save();ctx.translate(p.x,p.y);ctx.rotate(s.heading);ctx.fillStyle='#e6c791';ctx.beginPath();ctx.moveTo(12,0);ctx.lineTo(-9,-6);ctx.lineTo(-5,0);ctx.lineTo(-9,6);ctx.closePath();ctx.fill();ctx.restore();ctx.strokeStyle='#e6c79144';ctx.beginPath();ctx.arc(p.x,p.y,15+Math.sin(t*.002)*3,0,7);ctx.stroke();textAt('归潮号',p.x,p.y-23,10,'#f1d39a');textAt('01 — 潮汐港出发 / 取得三枚信标 / 返回潮汐港',500,570,11,'#7798a2');
}
function vessel(state,cx,cy,scale,enemy,t){
 const oldAngle=angle;angle+=s.combat?0:s.manual*.35;
 const wave=s.paused?0:Math.sin(t*.0015+(enemy?2:0))*3;
 const ox=cx-500*scale,oy=cy-307*scale+wave;
 ctx.save();ctx.translate(ox,oy);ctx.scale(scale,scale);
 const rows=Math.ceil(state.rooms.length/4);if(hullRows!==rows)buildHull(rows);
 ctx.fillStyle='#00172266';ctx.beginPath();ctx.ellipse(510,330,260,90,0,0,7);ctx.fill();
 drawStack(hull,0,(rows-2)*20,-13);
 const objects=[];state.rooms.forEach(r=>{if(r.type)objects.push({type:r.type,x:r.id%4*40-60,y:Math.floor(r.id/4)*40-20,z:0});});
 state.crew.forEach(c=>{if(c.hp>0)objects.push({type:'crew'+c.id,x:c.x*10,y:c.y*10,z:1});});
 objects.sort((a,b)=>proj(a.x,a.y).y-proj(b.x,b.y).y).forEach(o=>drawStack(sprite(o.type),o.x,o.y,o.z));
 ctx.restore();
 if(enemy){ctx.fillStyle='#9d4d49';ctx.fillRect(cx+118*scale,cy-35*scale,4,33);ctx.beginPath();ctx.moveTo(cx+122*scale,cy-35*scale);ctx.lineTo(cx+158*scale,cy-28*scale);ctx.lineTo(cx+122*scale,cy-18*scale);ctx.fill();}
 state.crew.forEach(c=>{const p=proj(c.x*10,c.y*10,19),x=ox+p.x*scale,y=oy+p.y*scale;hits.push({kind:enemy?'enemy':'crew',id:c.id,x,y:y+8,r:15});
 const chosen=enemy?faction==='enemy'&&enemySelected===c.id:faction==='player'&&selected===c.id;
 if(chosen){ctx.strokeStyle=enemy?'#ef9e8b':'#f2ce84';ctx.strokeRect(x-10,y-2,20,30);}
 textAt(c.name,x,y-14,10,enemy?'#efb4a3':'#d6e5dc');textAt(c.state,x,y-2,9,c.branch==='collapse'?'#d5abf7':'#9eb9c1');
 });
 const hp=enemy?s.combat.hp/s.combat.maxHp:s.hull/100;
 textAt(enemy?'赤帆号 / HOSTILE':'归潮号 / YOUR SHIP',cx,cy+95,14,enemy?'#e7a18c':'#e4cc94');
 ctx.fillStyle='#071e2c';ctx.fillRect(cx-90,cy+107,180,4);ctx.fillStyle=enemy?'#c87664':'#81baa8';ctx.fillRect(cx-90,cy+107,180*Math.max(0,hp),4);
 if(s.destination!==null&&!s.paused){for(let i=0;i<14;i++){const travel=((t*.025)+i*14)%200;ctx.fillStyle='#8fcdce33';ctx.fillRect(cx+scale*235+travel,cy+Math.sin(i*3)*20,12+travel*.08,2);}}
 angle=oldAngle;
}
function voyage(t){
 if(renderNaval(t))return;
 sea(t);hits=[];
 const moving=s.destination!==null,offset=moving?(s.position.x*17)%1000:0;
 for(let i=0;i<4;i++){const x=((i*340-offset+1500)%1400)-200,y=85+(i%2)*360;
 ctx.fillStyle='#244c50';ctx.beginPath();ctx.moveTo(x-90,y+18);ctx.lineTo(x-50,y-12);ctx.lineTo(x-15,y-35);ctx.lineTo(x+20,y-20);ctx.lineTo(x+65,y+3);ctx.lineTo(x+90,y+22);ctx.closePath();ctx.fill();ctx.fillStyle='#658876';ctx.fillRect(x-20,y-25,33,8);ctx.fillStyle='#163e42';ctx.fillRect(x-15,y-52,10,26);ctx.fillStyle='#47715c';ctx.fillRect(x-25,y-59,29,13);
 }
 ctx.strokeStyle='#86bfc02a';ctx.lineWidth=1;for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(480,295,350+i*50,160+i*30,0,0,7);ctx.stroke();}
 if(s.combat){
 vessel(s,285,350,.68,false,t);if(s.combat.enemy)vessel(s.combat.enemy,730,205,.62,true,t);
 textAt('交战海域 · 双方船员实时决策',500,70,14,'#92b2bc');
 for(const shot of s.shots||[]){const age=s.tick-shot.tick+acc;if(age<0||age>1.25)continue;const enemy=shot.side==='enemy',from=enemy?{x:690,y:200}:{x:330,y:325},to=enemy?{x:285,y:350}:{x:730,y:205};const q=Math.min(1,age/1.1),x=from.x+(to.x-from.x)*q,y=from.y+(to.y-from.y)*q-Math.sin(q*Math.PI)*55;
 ctx.strokeStyle=enemy?'#e98b6e':'#ebd39b';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-12*(enemy?-1:1),y+3);ctx.lineTo(x,y);ctx.stroke();ctx.fillStyle='#ffe2a6';ctx.fillRect(x-3,y-3,6,6);if(q>.88){ctx.fillStyle='#ffc985aa';ctx.fillRect(to.x-10,to.y-10,20,20);}}
 }else{
 vessel(s,440,300,.9,false,t);
 const n=moving?E.NODES[s.destination]:null;
 textAt(n?'航向 '+n.name:'海上待命',500,70,18,'#d6c49c');
 textAt(n?`距离 ${Math.hypot(n.x-s.position.x,n.y-s.position.y).toFixed(1)} 海里 · 航速 ${s.throttle.toFixed(1)} · A / D 临时转舵`:'选择海图航线，或开启海战体验',500,94,12,'#91aeb7');
 ctx.save();ctx.translate(850,365);ctx.rotate(s.heading+s.manual);ctx.strokeStyle='#cebd8b';ctx.beginPath();ctx.moveTo(-25,0);ctx.lineTo(28,0);ctx.lineTo(15,-7);ctx.moveTo(28,0);ctx.lineTo(15,7);ctx.stroke();ctx.restore();textAt('当前航向',850,405,11,'#8fb0b8');
 }
 textAt(s.paused?'已暂停 · 空格继续':'点击甲板船员查看当前行为 · 右侧可切换敌方观察',500,555,12,'#9db5bc');
}
function drawRadar(t){const c=$('tactical-map');if(!c)return;const g=c.getContext('2d'),scale=60/Math.max(90,t.distance),cx=90,cy=75;g.fillStyle='#0b2027';g.fillRect(0,0,180,150);g.strokeStyle='#41646b';for(const r of [32,82,160]){g.beginPath();g.arc(cx,cy,r*scale,0,Math.PI*2);g.stroke();}g.strokeStyle='#31454d';g.beginPath();g.moveTo(0,cy);g.lineTo(180,cy);g.moveTo(cx,0);g.lineTo(cx,150);g.stroke();
 for(const [key,color]of [['player','#b5e6ca'],['enemy','#f49a7e']]){const ship=t[key];g.save();g.translate(cx+ship.x*scale,cy+ship.z*scale);g.rotate(ship.heading);g.fillStyle=color;g.beginPath();g.moveTo(8,0);g.lineTo(-5,-4);g.lineTo(-5,4);g.closePath();g.fill();if(key==='player'){g.fillStyle='#84c5b51a';for(const a of [-Math.PI/2,Math.PI/2]){g.beginPath();g.moveTo(0,0);g.arc(0,0,160*scale,a-Math.PI*50/180,a+Math.PI*50/180);g.closePath();g.fill();}}g.restore();}
 g.fillStyle='#b4cbcb';g.font='9px sans-serif';g.fillText('舷侧射界 / 160 m',7,143);}
function frame(t){const delta=last?Math.min((t-last)/1000,.2):0;last=t;now=t;if(!s.paused&&!s.event&&!s.outcome){acc+=delta*s.speed;while(acc>=1){E.tick(s);acc-=1;}}else acc=0;if(s.tick-lastCheckpoint>=30&&!s.preview)checkpoint();CaptainAudio.update(s);ctx.imageSmoothingEnabled=false;if(tab==='map')map(t);else if(tab==='ship')ship(t);else if(tab==='voyage')voyage(t);if(t-lastUi>700){renderUI();lastUi=t;}if(t>toastUntil)$('toast').classList.remove('show');requestAnimationFrame(frame);}
renderUI();requestAnimationFrame(frame);
// Local diagnostic API used by deterministic/browser verification, never contacts a service.
window.CaptainDemo={get state(){return s;},get naval(){return naval;},get selection(){return{faction,selected,enemySelected};},setState(next){s=next;modalKey='';renderUI();},act:doAction,setTab(next){tab=next;renderUI();},render:renderUI};
})();
