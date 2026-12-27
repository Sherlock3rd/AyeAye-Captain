/* Fogbound Captain — deterministic simulation, no runtime dependencies. */
(function(root){
'use strict';
const D=root.ShipDestruction||(typeof require==='function'?require('./destruction.js'):null);
const clamp=(x,a=0,b=100)=>Math.max(a,Math.min(b,x));
const ROLES={navigator:'领航员',engineer:'轮机师',cook:'厨师',medic:'船医',guard:'炮手',scholar:'学者',rest:'休班'};
const CABINS={
 bridge:{name:'驾驶舱',cost:24,color:'#75b7c0',desc:'提供领航岗位；升级进一步提高基础航速。'},
 engine:{name:'轮机舱',cost:24,color:'#d69b61',desc:'提供维修岗位；等级提高维修与航速。'},
 galley:{name:'厨房',cost:18,color:'#d6b77c',desc:'厨师烹饪；高等级减缓全员饥饿。'},
 bunks:{name:'寝舱',cost:18,color:'#7ca5cf',desc:'休息恢复体力；升级提高休息与心情恢复。'},
 infirmary:{name:'医务舱',cost:24,color:'#9bcdb5',desc:'船医消耗药品治疗伤员；升级提高疗效。'},
 cannon:{name:'炮舱',cost:24,color:'#bd8c79',desc:'炮手自动对敌开炮；升级增加火力。'},
 lounge:{name:'会客室',cost:20,color:'#bc9acc',desc:'全员缓慢恢复心情，社交效果提高。'},
 observatory:{name:'观测室',cost:26,color:'#89b4ca',desc:'学者整理知识恢复 SAN；升级加强效果。'}
};
const NODES=[
 {id:0,name:'潮汐港',x:12,y:76,type:'port',risk:0,text:'出发与归来的地方。集齐三个信标碎片后在此交付。'},
 {id:1,name:'漂木浅滩',x:29,y:72,type:'salvage',risk:1,text:'潮水托着一艘旧船的肋骨。可以找到木料与燃料。'},
 {id:2,name:'盐风驿站',x:45,y:84,type:'port',risk:0,text:'离家最远的一盏暖灯，能够补给、疗养与修船。'},
 {id:3,name:'回声灯塔',x:37,y:53,type:'beacon',risk:1,fragment:true,text:'信标 I。楼梯里传来比脚步慢半拍的回声。'},
 {id:4,name:'雾中沉船',x:20,y:33,type:'ruin',risk:2,text:'遇难者的笔记仍很干燥，船医不愿解释原因。'},
 {id:5,name:'鲸落花园',x:56,y:58,type:'garden',risk:1,text:'白骨上长着发光的海草，带回一些能安抚船员。'},
 {id:6,name:'铜锈堡垒',x:67,y:35,type:'beacon',risk:2,fragment:true,text:'信标 II。武装拾荒者占据了遗迹。'},
 {id:7,name:'走私者航道',x:78,y:72,type:'pirate',risk:2,text:'无灯的船紧贴海面航行。炮口正朝向这里。'},
 {id:8,name:'白沙休憩地',x:87,y:50,type:'garden',risk:1,text:'一片能让人短暂忘记深海的白沙。'},
 {id:9,name:'无声海沟',x:49,y:22,type:'anomaly',risk:3,text:'信标 III。指针停了，心跳却越来越响。',fragment:true},
 {id:10,name:'北境浮港',x:85,y:17,type:'port',risk:0,text:'以远航者带来的旧金属换取补给。'},
 {id:11,name:'雷暴之眼',x:35,y:10,type:'storm',risk:3,text:'暴风中心有一台仍在运行的古老机器。'}
];
const NAMES=['洛汐','阿砾','米娅','闻舟','铁鸥','星禾'];
const TRAITS=['沉着：SAN 损耗降低 25%','勤勉：工作成长更快','乐天：社交恢复更强','仁心：治疗效率提高','倔强：低心情时更易抗命','敏感：异象 SAN 损耗增加'];
const COLORS=['#72c4d3','#d9a26b','#e9cb79','#9bd4ac','#ca8793','#b49ad5'];
const ROOM_ROLE={navigator:'bridge',engineer:'engine',cook:'galley',medic:'infirmary',guard:'cannon',scholar:'observatory',rest:'bunks'};
const DIALOG={
 work:['这一班我来盯着。','听，这声音比刚才顺多了。','先把眼前的事做好。'],
 combat:['炮口就位，等它靠近！','别怕，我还在这儿。','这次一定要把大家带回去。'],
 medical:['把手给我。慢一点呼吸。','药不多了，别再逞强。','你活着回来就好。'],
 collapse:['窗外有人在叫我的名字……','别关灯，求你。','我分不清那是海声还是人声。'],
 mutiny:['我们需要休息，不是另一道命令。','先把口粮拿出来再谈航线。','这趟航程不能只听一个人的。'],
 chat:['回港以后，一起吃顿热饭吧。','你说，海的尽头也会有灯吗？','我把家里的钥匙带上了。'],
 eat:['还有热的，太好了。','这一口像回了家。'],
 rest:['下一班记得叫我。','只闭一会儿眼睛。'],
 emergency:['我撑不住了……需要船医。','先救伤员！']
};
function fresh(seed=241224){
 const roles=Object.keys(ROLES).slice(0,6);
 return {structure:D.fresh(),version:1,seed,tick:0,paused:true,speed:1,started:false,res:{food:90,fuel:100,scrap:90,med:16,ammo:55,gold:130},hull:100,unrest:0,
 position:{x:12,y:76},at:0,destination:null,throttle:1,routeRisk:0,heading:0,sail:1,anchor:false,
 rooms:['bridge','engine','galley','bunks','infirmary','cannon',null,null].map((type,id)=>({id,type,level:type?1:0})),
 crew:NAMES.map((name,id)=>({id,name,role:roles[id],trait:TRAITS[id],color:COLORS[id],hp:100,hunger:10,energy:85,mood:78,san:90,loyalty:80,skill:1,xp:0,x:(id%4)*4-6,y:id<4?-2:2,state:'休息',branch:'rest',reason:'等待舰长启航',bubble:'',lastTalk:-30,lastMeal:-30,actionTicks:0})),
 visited:[0],resolved:[],fragments:[],event:null,combat:null,log:[{t:0,text:'六名船员已登上「归潮号」。目标：取回三个信标碎片并返回潮汐港。',kind:'story'}],
 outcome:null,stats:{battles:0,explored:0,built:0,rescued:0},weather:'晴',manual:0};
}
function rng(s){s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;return s.seed/4294967296;}
function log(s,text,kind='info'){s.log.unshift({t:s.tick,text,kind});s.log=s.log.slice(0,65);}
function level(s,type){return s.rooms.filter(r=>r.type===type).reduce((a,r)=>a+r.level,0);}
function roomPoint(s,type){let r=s.rooms.find(r=>r.type===type);if(!r)r=s.rooms.find(r=>r.type==='bunks');return r?{x:(r.id%4)*4-6,y:Math.floor(r.id/4)*4-2}:{x:0,y:0};}
function canPay(s,cost){return Object.entries(cost).every(([k,v])=>Number.isFinite(v)&&s.res[k]>=v);}
function pay(s,cost){if(!canPay(s,cost))return false;for(const [k,v]of Object.entries(cost))s.res[k]-=v;return true;}
function mean(s,k){return s.crew.reduce((a,c)=>a+c[k],0)/s.crew.length;}
function say(s,c,branch){if(s.tick-c.lastTalk<16)return;const lines=DIALOG[branch]||DIALOG.work;c.bubble=lines[Math.floor(rng(s)*lines.length)];c.lastTalk=s.tick;log(s,`${c.name}：「${c.bubble}」`,'dialog');}
function chooseBehavior(s,c){
 if(c.hp<=0)return {branch:'dead',label:'失能',reason:'生命值耗尽，等待港口救治',room:'infirmary'};
 if(c.hp<32)return {branch:'emergency',label:'呼救',reason:'生命值 < 32，优先生存',room:'infirmary'};
 if(c.mood<20&&c.loyalty<(c.id===4?38:28))return {branch:'mutiny',label:'抗命',reason:'心情 < 20 且忠诚过低',room:'bridge'};
 if(c.san<20||(c.branch==='collapse'&&c.san<32))return {branch:'collapse',label:'崩溃',reason:'SAN 低于 20 进入崩溃，恢复至 32 后退出',room:'bunks'};
 if(c.hunger>64||(c.branch==='eat'&&c.hunger>38))return {branch:'eat',label:s.res.food>=1?'进食':'找食物',reason:'饥饿高于 64 进食，降低至 38 后结束',room:'galley'};
 if(c.energy<22||(c.branch==='rest'&&c.energy<65)||c.role==='rest')return {branch:'rest',label:'休息',reason:c.role==='rest'?'舰长安排休班':'体力低于 22 休息，恢复至 65 后结束',room:'bunks'};
 if(c.role==='medic'&&s.crew.some(x=>x.hp>0&&x.hp<90)&&s.res.med>=.08)return {branch:'medical',label:'医疗',reason:'发现伤员且药品可用',room:'infirmary'};
 if(s.combat&&c.role==='guard'){
  if(!level(s,'cannon'))return {branch:'idle',label:'待岗',reason:'缺少炮舱，无法作战',room:'bunks'};
  if(s.res.ammo<1)return {branch:'idle',label:'缺弹',reason:'弹药耗尽，暂停射击',room:'cannon'};
  const solution=s.fireSolution||(s.combat.tactical?firingSolution(s.combat.tactical.player,s.combat.tactical.enemy):null);
  return {branch:'combat',label:solution&&!solution.ready?'瞄准':'战斗',reason:solution?.reason||'敌船来袭，炮手进入战斗岗位',room:'cannon'};
 }
 if(c.role==='engineer'&&s.hull<96&&s.res.scrap>=.08)return {branch:'repair',label:'维修',reason:'船体破损，使用木料维修',room:'engine'};
 if(c.mood<48||s.tick%68>54)return {branch:'chat',label:'闲聊',reason:c.mood<48?'心情低落，寻求同伴支持':'工作间隙，与同伴交流',room:level(s,'lounge')?'lounge':'bunks'};
 if(!level(s,ROOM_ROLE[c.role]))return {branch:'idle',label:'待岗',reason:`缺少${CABINS[ROOM_ROLE[c.role]].name}，请在改装台建造`,room:'bunks'};
 return {branch:'work',label:'工作',reason:`执行${ROLES[c.role]}职责`,room:ROOM_ROLE[c.role]};
}
function fire(s,c){
 const b=s.combat,enemy=s.side==='enemy';
 const period=enemy?7:3;
 if(!b||!level(s,'cannon')||s.tick%period!==c.id%period||s.res.ammo<1)return;
 const solution=s.fireSolution||(b.tactical?firingSolution(b.tactical.player,b.tactical.enemy):null);
 if(solution&&!solution.ready){c.reason=solution.reason;return;}
 s.res.ammo--;const power=enemy?3.2:3+level(s,'cannon')*1.3+c.skill;
 b.hp-=power;b.shot=s.tick;
 const damaged=enemy?b.targetShip:b.enemy;let impact=null;
 if(damaged){const structure=damaged.structure||(damaged.structure=D.fresh()),available=D.defs.filter(p=>!structure.parts[p.id].detached&&p.kind!=='deck');
 const part=available[Math.floor(rng(s)*available.length)];if(part){D.hit(structure,part.id,power*3);impact={id:part.id,x:part.x,y:part.y,z:part.z};}}
 const targets=enemy?b.targetCrew:b.enemy?.crew;
 if(targets){const alive=targets.filter(x=>x.hp>0);let target=alive[Math.floor(rng(s)*alive.length)];
 if(!enemy&&s.target&&s.target!=='hull')target=alive.find(x=>x.role===s.target)||target;
 if(target){target.hp=clamp(target.hp-(enemy?5:s.target==='hull'?5:13));target.san=clamp(target.san-2);target.mood=clamp(target.mood-2);}}
 s.shots=s.shots||[];s.shots.push({tick:s.tick,side:enemy?'enemy':'player',gunner:c.id,broadside:solution?.side||'port',impact});s.shots=s.shots.slice(-12);
 log(s,`${c.name}完成装填并开炮。`,'combat');
}
function createBattle(s,hp,node=7,fragment=false){
 const enemy=fresh((s.seed+7301)>>>0);enemy.side='enemy';enemy.started=true;enemy.paused=false;
 enemy.crew.forEach((c,i)=>{c.name=['赤帆','锈钉','盐雀','白绷带','灰隼','乌鸦'][i];c.role=['navigator','engineer','cook','medic','guard','guard'][i];c.energy=80;c.branch='work';c.bubble='';});
 enemy.res={food:20,fuel:35,scrap:12,med:5,ammo:28,gold:0};
 return {hp,maxHp:hp,node,fragment,started:s.tick,shot:-10,enemy,tactical:newTactical()};
}
function newTactical(){return {player:{x:0,z:0,heading:0,speed:0},enemy:{x:0,z:-78,heading:0,speed:0},enemyOrder:'并航压制',playerOrder:'自动保持舷侧',distance:78};}
const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
function firingSolution(from,to){
 const distance=Math.hypot(to.x-from.x,to.z-from.z),bearing=wrapAngle(Math.atan2(to.z-from.z,to.x-from.x)-from.heading);
 const arc=Math.abs(Math.abs(bearing)-Math.PI/2),inArc=arc<=Math.PI*50/180;
 return {distance,bearing,side:bearing<0?'port':'starboard',ready:distance>=32&&distance<=160&&inArc,reason:distance>160?'目标超出 160 米射程':distance<32?'两船距离过近，等待安全射击距离':!inArc?'目标不在舷侧射界，调整航向':'目标进入舷侧射界，炮手到岗装填后开火'};
}
function stepTactical(s){
 const b=s.combat,t=b.tactical||(b.tactical=newTactical()),p=t.player,e=t.enemy;
 const distance=Math.hypot(e.x-p.x,e.z-p.z);
 const desired=(from,to,range)=>{const bearing=Math.atan2(to.z-from.z,to.x-from.x),a=bearing+Math.PI/2,c=bearing-Math.PI/2;
  const tangent=Math.abs(wrapAngle(a-from.heading))<Math.abs(wrapAngle(c-from.heading))?a:c;
  const radial=clamp((distance-range)/65,-.85,.85);
  return Math.atan2(Math.sin(tangent)+Math.sin(bearing)*radial,Math.cos(tangent)+Math.cos(bearing)*radial);};
 const enemyNav=b.enemy.crew.some(c=>c.hp>0&&c.role==='navigator'&&!['collapse','mutiny','emergency','dead'].includes(c.branch));
 const low=b.hp/b.maxHp<.35&&b.enemy.res.scrap>.08;
 t.enemyOrder=!enemyNav?'领航失能 / 保持航向':distance>145?'接近目标':low?'拉开距离抢修':'并航压制';
 t.playerOrder=s.manual?'手动转舵':s.anchor?'锚泊作战':'自动保持舷侧';
 if(!s.anchor){p.heading=wrapAngle(p.heading+(s.manual?clamp(s.manual,-.7,.7)*.16:clamp(wrapAngle(desired(p,e,82)-p.heading),-.09,.09)));}
 if(enemyNav)e.heading=wrapAngle(e.heading+clamp(wrapAngle(desired(e,p,low?120:82)-e.heading),-.075,.075));
 p.speed=s.anchor?0:(s.sail??1)*s.throttle*1.1*(1-D.stats(s.structure).masts*.18);e.speed=(enemyNav?.95:.35)*(1-D.stats(b.enemy.structure).masts*.18);
 for(const ship of [p,e]){ship.x+=Math.cos(ship.heading)*ship.speed;ship.z+=Math.sin(ship.heading)*ship.speed;}
 // Rebase local engagement coordinates so long encounters stay numerically stable.
 const ox=p.x,oz=p.z;p.x=0;p.z=0;e.x-=ox;e.z-=oz;
 t.distance=Math.hypot(e.x,e.z);
}
function stepEnemy(s){
 const b=s.combat;if(!b.enemy)b.enemy=createBattle(s,b.maxHp||b.hp,b.node??7).enemy;
 const e=b.enemy,ctx={...e,tick:s.tick,hull:Math.max(0,b.hp/b.maxHp*100),log:[],shots:[],fireSolution:b.tactical?firingSolution(b.tactical.enemy,b.tactical.player):null,combat:{hp:s.hull,targetCrew:s.crew,targetShip:s}};
 e.crew.forEach(c=>stepCrew(ctx,c));
 b.hp=Math.min(b.maxHp,ctx.hull/100*b.maxHp);s.hull=clamp(ctx.combat.hp);
 e.hull=ctx.hull;e.seed=ctx.seed;e.tick=s.tick;e.unrest=ctx.unrest;
 for(const row of ctx.log)log(s,'敌船 · '+row.text,row.kind);
 s.shots=[...(s.shots||[]),...ctx.shots].slice(-12);
 if(e.unrest>=100||e.crew.every(c=>c.hp<=0)){b.hp=0;log(s,'敌船已失去作战能力。','good');}
}
function stepCrew(s,c){
 if(c.hp<=0){c.branch='dead';c.state='失能';c.reason='生命值耗尽，等待港口救治';return;}
 c.hunger=clamp(c.hunger+.14/(1+level(s,'galley')*.13));c.energy=clamp(c.energy-.085);
 if(s.destination!==null){c.san=clamp(c.san-(.025+s.routeRisk*.035)*(c.id===0?.75:c.id===5?1.3:1));}
 c.mood=clamp(c.mood+(level(s,'lounge')*.025)-(c.hunger>75?.22:0)-(c.energy<15?.15:0));
 if(c.hunger>92)c.hp=clamp(c.hp-.23);
 c.loyalty=clamp(c.loyalty+(c.mood>65?.018:c.mood<25?-.10:0));
 const b=chooseBehavior(s,c);const changed=c.branch!==b.branch;c.branch=b.branch;c.state=b.label;c.reason=b.reason;
 if(changed)say(s,c,b.branch);
 if(b.branch==='dead')return;
 const p=roomPoint(s,b.room),dx=p.x-c.x,dy=p.y-c.y,d=Math.hypot(dx,dy),walk=.6;
 if(d>walk){c.x+=dx/d*walk;c.y+=dy/d*walk;return;}c.x=p.x+(c.id%3-1)*.3;c.y=p.y+(c.id%2)*.35;
 c.actionTicks++;
 switch(b.branch){
 case'emergency':c.energy=clamp(c.energy+.5);break;
 case'mutiny':s.unrest=clamp(s.unrest+.38);c.mood=clamp(c.mood+.035);break;
 case'collapse':c.san=clamp(c.san+.21);c.energy=clamp(c.energy+.35);break;
 case'eat':if(s.res.food>=1&&s.tick-c.lastMeal>=4){s.res.food--;c.hunger=clamp(c.hunger-22);c.mood=clamp(c.mood+2);c.lastMeal=s.tick;}break;
 case'rest':c.energy=clamp(c.energy+1.0+level(s,'bunks')*.18);c.mood=clamp(c.mood+.12);c.san=clamp(c.san+.08);break;
 case'chat':c.mood=clamp(c.mood+.60+level(s,'lounge')*.12+(c.id===2?.2:0));c.san=clamp(c.san+.10);break;
 case'medical':{const t=s.crew.filter(x=>x.hp>0&&x.hp<90).sort((a,b)=>a.hp-b.hp)[0];if(t&&level(s,'infirmary')&&s.res.med>=.08){s.res.med-=.08;t.hp=clamp(t.hp+.65+level(s,'infirmary')*.2+c.skill*.12+(c.id===3?.25:0));t.mood=clamp(t.mood+.1);}break;}
 case'combat':fire(s,c);break;
 case'repair':if(level(s,'engine')&&s.res.scrap>=.08){s.res.scrap-=.08;s.hull=clamp(s.hull+.25+level(s,'engine')*.08+c.skill*.035);}break;
 case'work':
   if(c.role==='cook'&&level(s,'galley')&&s.tick%18===0&&s.res.food>=.5){s.res.food-=.5;s.crew.forEach(x=>{x.hunger=clamp(x.hunger-3);});}
   if(c.role==='scholar'&&level(s,'observatory'))s.crew.forEach(x=>{x.san=clamp(x.san+.035*level(s,'observatory'));});
   break;
 }
 if(['work','repair','medical','combat'].includes(b.branch)){c.xp+=c.id===1?1.3:1;if(c.xp>=100&&c.skill<5){c.skill++;c.xp=0;log(s,`${c.name}的专业成长至 ${c.skill} 级。`,'good');}}
 if(s.tick%40===c.id*5)say(s,c,b.branch);
}
function makeEvent(s,n){
 const common={node:n.id,title:n.name,body:n.text};
 if(n.fragment&&n.id===3)return {...common,options:[{label:'结伴搜寻',detail:'消耗 5 口粮，取得碎片；全员 SAN −6',effect:{food:-5,san:-6,fragment:true}},{label:'派学者解读壁画',detail:'专业 ≥ 2 的学者：金币 +20，SAN −2；否则全员 SAN −12。均取得碎片',effect:{research:true,fragment:true}},{label:'暂时撤离',detail:'保留冒险点，下次可重新探索',effect:{leave:true}}]};
 if(n.id===6)return {...common,options:[{label:'启动战斗部署',detail:'击败 65 耐久的守军后取得碎片与物资',effect:{battle:65,fragment:true}},{label:'交易通行',detail:'支付 42 金币换取碎片',effect:{gold:-42,fragment:true}},{label:'撤离堡垒',detail:'保留冒险点',effect:{leave:true}}]};
 if(n.id===9)return {...common,options:[{label:'封闭观察舷窗',detail:'消耗 8 燃料与 4 药品；SAN −8，取得碎片',effect:{fuel:-8,med:-4,san:-8,fragment:true}},{label:'直视海沟',detail:'取得碎片和 35 金币；全员 SAN −30、心情 −10',effect:{gold:35,san:-30,mood:-10,fragment:true}},{label:'转向安全海域',detail:'保留冒险点',effect:{leave:true}}]};
 if(n.type==='salvage'||n.type==='ruin')return {...common,options:[{label:'谨慎打捞',detail:'燃料 −4；木料 +28，金币 +20，SAN −4',effect:{fuel:-4,scrap:28,gold:20,san:-4}},{label:'深入残骸',detail:'木料 +45、药品 +6；船员受伤 16，SAN −12',effect:{scrap:45,med:6,hp:-16,san:-12}},{label:'只取漂浮补给',detail:'口粮 +12、燃料 +15',effect:{food:12,fuel:15}}]};
 if(n.type==='garden')return {...common,options:[{label:'全员上岸休息',detail:'消耗 6 口粮；心情 +18、SAN +20、体力 +35',effect:{food:-6,mood:18,san:20,energy:35}},{label:'采集物资',detail:'口粮 +28、药品 +5；体力 −12',effect:{food:28,med:5,energy:-12}},{label:'分享晚餐与故事',detail:'花费 12 金币；心情 +26、忠诚 +16',effect:{gold:-12,mood:26,loyalty:16}}]};
 if(n.type==='pirate')return {...common,options:[{label:'迎战海盗',detail:'敌船耐久 52；胜利获得金币、木料与弹药',effect:{battle:52}},{label:'交出赎金',detail:'金币 −25，心情 −6',effect:{gold:-25,mood:-6}},{label:'强行突围',detail:'船体 −18、燃料 −10；成功脱离',effect:{hull:-18,fuel:-10}}]};
 return {...common,options:[{label:'穿过雷暴抢救机器',detail:'船体 −20、SAN −14；金币 +55、木料 +30',effect:{hull:-20,san:-14,gold:55,scrap:30}},{label:'沿风暴外围打捞',detail:'燃料 −10；金币 +25、木料 +18',effect:{fuel:-10,gold:25,scrap:18}},{label:'掉头离开',detail:'不冒险，下次可以再来',effect:{leave:true}}]};
}
function travel(s,id){
 const n=NODES[id];if(!n||s.outcome||s.event||s.combat)return {ok:false,text:'请先解决当前事件或战斗。'};
 if(s.at===id)return explore(s);
 if(s.res.fuel<1)return {ok:false,text:'燃料不足。可使用应急拖航，或在港口补给。'};
 s.destination=id;s.at=null;s.routeRisk=n.risk;s.paused=false;s.started=true;log(s,`航向 ${n.name}。风险 ${n.risk}/3。`);return {ok:true};
}
function explore(s){if(s.at===null)return {ok:false,text:'先抵达冒险点。'};const n=NODES[s.at];if(n.type==='port')return {ok:true,text:'已在港口，可补给、疗养，或在潮汐港提交信标。'};if(s.resolved.includes(n.id))return {ok:false,text:'此处已探索完毕，物资不会重复生成。'};s.event=makeEvent(s,n);s.paused=true;return {ok:true};}
function resolveEvent(s,index){
 if(!s.event)return {ok:false,text:'没有待处理事件。'};const opt=s.event.options[index];if(!opt)return {ok:false,text:'无效选项。'};const e=opt.effect,cost={};
 for(const k of Object.keys(s.res))if(e[k]<0)cost[k]=-e[k];
 if(!pay(s,cost))return {ok:false,text:'补给不足，请选择其他方案或撤离。'};
 const node=s.event.node;
 for(const k of Object.keys(s.res))if(e[k]>0)s.res[k]+=e[k];
 for(const k of ['san','mood','energy','hp','loyalty'])if(e[k])s.crew.forEach(c=>{if(c.hp>0)c[k]=clamp(c[k]+e[k]);});
 if(e.hull)s.hull=clamp(s.hull+e.hull);
 if(e.research){const capable=s.crew.some(c=>c.role==='scholar'&&c.skill>=2&&c.hp>0);s.crew.forEach(c=>c.san=clamp(c.san-(capable?2:12)));if(capable)s.res.gold+=20;log(s,capable?'学者辨认出安全的刻印。':'学识不足，解读过程让全员受惊。');}
 log(s,`${NODES[node].name}：${opt.label}。`,'story');
 if(!e.leave&&!e.battle){s.resolved.push(node);s.stats.explored++;if(e.fragment&&!s.fragments.includes(node)){s.fragments.push(node);log(s,`取得信标碎片（${s.fragments.length}/3）。`,'good');}}
 if(e.battle){s.combat=createBattle(s,e.battle,node,!!e.fragment);log(s,'敌船逼近！将船员安排为炮手；轮机师与船医维持舰内秩序。','danger');}
 s.event=null;s.paused=false;checkEnd(s);return {ok:true};
}
function checkEnd(s){if(s.outcome)return;if(s.hull<=0)s.outcome={win:false,title:'归潮号沉没',text:'船体破损失控。下次保留维修木料与轮机师。'};else if(s.crew.every(c=>c.hp<=0))s.outcome={win:false,title:'甲板归于寂静',text:'全员失能。及时安排医疗与进食。'};else if(s.unrest>=100)s.outcome={win:false,title:'舰长失去指挥权',text:'抗命演变为集体接管。心情、忠诚与休班需要提前维护。'};if(s.outcome)s.paused=true;}
function tick(s){
 if(s.paused||s.outcome||s.event)return;s.tick++;
 if(s.preview==='destruction')return;
 if(s.combat){if(!s.combat.enemy)s.combat.enemy=createBattle(s,s.combat.maxHp||s.combat.hp,s.combat.node??7).enemy;stepTactical(s);}
 s.weather=s.destination!==null?(s.routeRisk>=3?'雷暴':s.routeRisk===2?'浓雾':'海风'):'晴';
 s.crew.forEach(c=>stepCrew(s,c));
 if(!s.crew.some(c=>c.branch==='mutiny'))s.unrest=clamp(s.unrest-.08);
 if(s.structure.parts.d3.detached)s.hull=0;
 if(s.combat?.enemy.structure.parts.d3.detached)s.combat.hp=0;
 if(s.combat){
  if(s.combat.hp<=0){const b=s.combat;s.res.gold+=35;s.res.scrap+=18;s.res.ammo+=8;s.stats.battles++;if(!s.resolved.includes(b.node)){s.resolved.push(b.node);s.stats.explored++;}if(b.fragment&&!s.fragments.includes(b.node))s.fragments.push(b.node);s.combat=null;log(s,'战斗胜利：金币 +35、木料 +18、弹药 +8。','good');}
  else stepEnemy(s);
 }
 if(s.destination!==null&&!s.combat&&!s.anchor&&(s.sail??1)>0){
  const n=NODES[s.destination];const nav=s.crew.filter(c=>c.role==='navigator'&&c.branch==='work').reduce((a,c)=>Math.max(a,c.skill),0);
  const velocity=(.45+nav*.045+level(s,'bridge')*.04+level(s,'engine')*.03)*s.throttle*(s.sail??1)*(1-D.stats(s.structure).masts*.18);
  const burn=.13*s.throttle*s.throttle*(s.sail??1);
  if(s.res.fuel<burn){s.res.fuel=0;s.paused=true;log(s,'燃料耗尽，船只漂航。应急拖航可返回潮汐港。','danger');}
  else {s.res.fuel-=burn;let dx=n.x-s.position.x,dy=n.y-s.position.y,dist=Math.hypot(dx,dy);s.heading=Math.atan2(dy,dx);
   if(dist<=velocity+1){s.position={x:n.x,y:n.y};s.at=n.id;s.destination=null;s.manual=0;if(!s.visited.includes(n.id))s.visited.push(n.id);log(s,`抵达 ${n.name}。`,'good');if(n.type==='port'){s.paused=true;log(s,'船已靠港。补给后选择下一段航线。');}else explore(s);}
   else {const heading=s.heading+s.manual;s.position.x=clamp(s.position.x+Math.cos(heading)*velocity,2,98);s.position.y=clamp(s.position.y+Math.sin(heading)*velocity,2,98);}
   if(s.routeRisk===3&&s.tick%12===0){s.hull=clamp(s.hull-1.5);log(s,'浪涌拍击船壳，船体 −1.5。','danger');}
  }
 }
 for(const k of Object.keys(s.res))s.res[k]=Math.max(0,s.res[k]);checkEnd(s);
}
function action(s,name,arg){
 if(s.outcome&&name!=='restart')return {ok:false,text:'航程已结束，请开始新航程。'};
 if(name==='sail'){const v=Number(arg);if(![0,.5,1].includes(v))return{ok:false,text:'帆位无效。'};s.sail=v;return{ok:true,text:v===0?'已经收帆，推进停止。':v===.5?'半帆航行，推进速度减半。':'已经升起全帆。'};}
 if(name==='anchor'){s.anchor=!s.anchor;return{ok:true,text:s.anchor?'已经抛锚。船只停航，船员继续值班。':'已经起锚，可以继续航行。'};}
 if(name==='travel')return travel(s,Number(arg));
 if(name==='explore')return explore(s);
 if(name==='choice')return resolveEvent(s,Number(arg));
 if(name==='start'){s.started=true;s.paused=false;return {ok:true};}
 if(name==='pause'){if(s.event)return {ok:false,text:'请先处理冒险选择。'};s.paused=!s.paused;return {ok:true};}
 if(name==='speed'){const v=Number(arg);if(![1,3,6].includes(v))return{ok:false,text:'时间倍率无效。'};s.speed=v;return {ok:true};}
 if(name==='throttle'){const v=Number(arg);if(!Number.isFinite(v))return{ok:false,text:'航速无效。'};s.throttle=clamp(v,.6,1.7);return {ok:true};}
 if(name==='helm'){const v=Number(arg);if(!Number.isFinite(v))return{ok:false,text:'舵角无效。'};s.manual=clamp(v,-.7,.7);return {ok:true};}
 if(name==='target'){if(!['hull','guard','engineer','medic'].includes(arg))return {ok:false};s.target=arg;return {ok:true};}
 if(name==='assign'){const c=s.crew[arg.id];if(!c||!ROLES[arg.role])return {ok:false,text:'无效岗位。'};c.role=arg.role;log(s,`${c.name} → ${ROLES[c.role]}。`);return {ok:true};}
 if(name==='train'){const c=s.crew[arg];if(!c||c.skill>=5)return {ok:false,text:'专业已满级。'};if(!pay(s,{gold:18,scrap:8}))return {ok:false,text:'训练需要 18 金币与 8 木料。'};c.skill++;log(s,`${c.name}完成训练，专业 ${c.skill} 级。`,'good');return {ok:true};}
 if(name==='build'){const r=s.rooms[arg.id],type=CABINS[arg.type];if(!r||r.type||!type)return {ok:false,text:'请选择空舱位与舱室类型。'};if(!pay(s,{scrap:type.cost,gold:12}))return {ok:false,text:`建造需要 ${type.cost} 木料与 12 金币。`};r.type=arg.type;r.level=1;s.stats.built++;log(s,`建成${type.name}。`,'good');return {ok:true};}
 if(name==='upgrade'){const r=s.rooms[arg];if(!r?.type||r.level>=3)return {ok:false,text:'舱室最高为 3 级。'};if(!pay(s,{scrap:15*r.level,gold:12*r.level}))return {ok:false,text:`升级需要 ${15*r.level} 木料与 ${12*r.level} 金币。`};r.level++;log(s,`${CABINS[r.type].name}升至 ${r.level} 级。`,'good');return {ok:true};}
 if(name==='expand'){if(s.rooms.length>=12)return {ok:false,text:'Demo 船体最多 12 个舱位。'};if(!pay(s,{scrap:35,gold:25}))return {ok:false,text:'扩建需要 35 木料与 25 金币。'};s.rooms.push({id:s.rooms.length,type:null,level:0},{id:s.rooms.length+1,type:null,level:0});log(s,'船体扩建：新增两个舱位。','good');return {ok:true};}
 if(name==='negotiate'){if(!pay(s,{gold:12,food:4}))return {ok:false,text:'召开船员会议需要 12 金币与 4 口粮。'};s.crew.forEach(c=>{c.mood=clamp(c.mood+15);c.loyalty=clamp(c.loyalty+15);});s.unrest=clamp(s.unrest-28);log(s,'舰长召开船员会议，承诺补给与休息。抗命压力 −28。','good');return {ok:true};}
 if(name==='reassure'){if(!pay(s,{food:5}))return {ok:false,text:'热餐安抚需要 5 口粮。'};s.crew.forEach(c=>{c.san=clamp(c.san+12);c.mood=clamp(c.mood+6);});log(s,'热餐与守夜故事让大家安定下来。','good');return {ok:true};}
 if(name==='flee'){if(!s.combat)return {ok:false,text:'当前没有战斗。'};if(!pay(s,{fuel:8}))return {ok:false,text:'脱离需要 8 燃料。'};s.hull=clamp(s.hull-12);s.combat=null;log(s,'紧急脱离战斗：船体 −12，冒险点仍可重试。','danger');checkEnd(s);return {ok:true};}
 if(name==='tow'){if(s.combat||s.event)return {ok:false,text:'先处理当前危机。'};s.res.gold=Math.max(0,s.res.gold-25);s.crew.forEach(c=>c.mood=clamp(c.mood-12));s.position={x:12,y:76};s.at=0;s.destination=null;s.paused=true;s.stats.rescued++;log(s,'应急拖航返回潮汐港：最多扣除 25 金币，心情 −12。');return {ok:true};}
 if(name==='supply'||name==='recover'||name==='trade'||name==='finish'){
  if(s.at===null||NODES[s.at].type!=='port'||s.combat)return {ok:false,text:'需要停靠港口。'};
  if(name==='supply'){if(!pay(s,{gold:18}))return {ok:false,text:'补给包需要 18 金币。'};s.res.food+=28;s.res.fuel+=35;s.res.ammo+=15;s.res.med+=4;log(s,'购入远航补给包。','good');}
  if(name==='recover'){if(!pay(s,{gold:16}))return {ok:false,text:'港口休整需要 16 金币。'};s.hull=100;s.structure=D.fresh();s.crew.forEach(c=>{c.hp=100;c.san=clamp(c.san+35);c.mood=clamp(c.mood+20);c.energy=100;c.hunger=0;});s.unrest=clamp(s.unrest-40);log(s,'港口休整完成：修船、治疗、饱餐与安眠。','good');}
  if(name==='trade'){if(!pay(s,{scrap:10}))return {ok:false,text:'出售需要 10 木料。'};s.res.gold+=15;log(s,'出售 10 木料，获得 15 金币。');}
  if(name==='finish'){if(s.at!==0||s.fragments.length<3)return {ok:false,text:'集齐三个碎片后返回潮汐港交付。'};s.outcome={win:true,title:'灯塔重新亮起',text:`你带着 ${s.crew.filter(c=>c.hp>0).length} 名船员回到了潮汐港。雾海记住了归潮号。`};s.paused=true;log(s,'首航成功，三段信标拼合完成。','good');}
  return {ok:true};
 }
 if(name==='scenario'){
  if(s.combat||s.event)return {ok:false,text:'先结束当前事件。'};s.paused=false;s.started=true;
  if(arg==='medical'){s.crew[1].hp=25;log(s,'演练：阿砾受伤，观察船医与呼救行为。','story');}
  if(arg==='collapse'){s.crew[5].san=8;log(s,'演练：星禾 SAN 降至 8。可使用热餐安抚。','story');}
  if(arg==='mutiny'){s.crew[4].mood=8;s.crew[4].loyalty=8;s.unrest=45;log(s,'演练：铁鸥抗命。召开船员会议以化解。','story');}
  if(arg==='combat'){s.combat=createBattle(s,95);log(s,'演练：海盗袭击。敌我船员独立决策，炮手到岗后自动作战。','story');}
  if(arg==='needs'){s.crew[2].hunger=85;s.crew[0].energy=12;s.crew[1].mood=35;log(s,'演练：进食、休息与社交需求。','story');}
  return {ok:true};
 }
 return {ok:false,text:'未知操作。'};
}
function save(s){return JSON.stringify(s);}
function load(text){
 if(typeof text!=='string'||text.length>2000000)throw Error('存档文件过大或不可读');
 const s=JSON.parse(text),fail=message=>{throw Error('存档'+message);};
 const num=(v,min,max,label)=>{if(!Number.isFinite(v)||v<min||v>max)fail(label+'损坏');};
 const plain=(v,max=500)=>{if(typeof v!=='string'||v.length>max||/[<>"'`]/.test(v))fail('文字数据无效');};
 const node=id=>Number.isInteger(id)&&!!NODES[id];
 function ship(v,enemy=false){
  if(v.structure===undefined)v.structure=D.fresh();D.validate(v.structure);
  if(!v||v.version!==1||!Array.isArray(v.crew)||v.crew.length!==6||!Array.isArray(v.rooms)||v.rooms.length<8||v.rooms.length>12||!v.res||!v.position||!Array.isArray(v.log))fail('格式不兼容');
  for(const k of Object.keys(fresh().res))num(v.res[k],0,1e9,'资源数据');
  v.crew.forEach((c,i)=>{if(!c||c.id!==i||!Object.hasOwn(ROLES,c.role))fail('船员岗位无效');
   for(const k of ['hp','hunger','energy','mood','san','loyalty'])num(c[k],0,100,'船员数据');
   num(c.skill,1,5,'专业');if(!Number.isInteger(c.skill))fail('专业无效');
   for(const k of ['x','y'])num(c[k],-100,100,'船员坐标');
   for(const k of ['xp','actionTicks'])num(c[k],0,1e9,'工作状态');
   for(const k of ['lastTalk','lastMeal'])num(c[k],-1e9,1e9,'时间');
   for(const k of ['name','trait','state','reason','bubble','branch'])plain(c[k]);
   if(!/^#[0-9a-f]{6}$/i.test(c.color))fail('颜色无效');
  });
  v.rooms.forEach((r,i)=>{if(!r||r.id!==i||r.type!==null&&!Object.hasOwn(CABINS,r.type)||!Number.isInteger(r.level)||r.level<(r.type?1:0)||r.level>(r.type?3:0))fail('舱室数据损坏');});
  if(v.sail===undefined)v.sail=1;if(v.anchor===undefined)v.anchor=false;
  if(![0,.5,1].includes(v.sail)||typeof v.anchor!=='boolean')fail('帆锚数据损坏');
  num(v.tick,0,1e9,'时间');if(!Number.isInteger(v.tick))fail('时间无效');num(v.seed,0,4294967295,'随机状态');
  num(v.hull,0,100,'船体');num(v.unrest,0,100,'抗命值');num(v.position.x,0,100,'位置');num(v.position.y,0,100,'位置');
  num(v.heading,-1e6,1e6,'航向');num(v.manual,-.7,.7,'转舵');num(v.throttle,.6,1.7,'航速');num(v.routeRisk,0,3,'风险');
  if(![1,3,6].includes(v.speed)||typeof v.paused!=='boolean'||typeof v.started!=='boolean')fail('时间控制损坏');
  if(v.at!==null&&!node(v.at)||v.destination!==null&&!node(v.destination))fail('航线节点损坏');
  for(const k of ['visited','resolved','fragments'])if(!Array.isArray(v[k])||v[k].length>12||v[k].some(id=>!node(id))||new Set(v[k]).size!==v[k].length)fail('探索记录损坏');
  if(v.fragments.some(id=>!NODES[id].fragment)||v.fragments.length>3)fail('信标记录损坏');
  if(!v.stats)fail('统计缺失');for(const k of ['battles','explored','built','rescued'])num(v.stats[k],0,1e9,'统计');
  if(v.log.length>65)fail('日志过长');v.log.forEach(row=>{num(row.t,0,1e9,'日志时间');plain(row.text,1500);if(!['info','story','dialog','good','combat','danger'].includes(row.kind))fail('日志类型损坏');});
  plain(v.weather,20);if(v.preview!==undefined&&!['voyage','combat','destruction'].includes(v.preview))fail('体验类型无效');
  if(v.target!==undefined&&!['hull','guard','engineer','medic'].includes(v.target))fail('目标类型无效');
  if(v.outcome){if(typeof v.outcome.win!=='boolean')fail('结局无效');plain(v.outcome.title);plain(v.outcome.text);}
  if(v.event){if(!node(v.event.node)||NODES[v.event.node].type==='port'||v.combat)fail('事件无效');v.event=makeEvent(v,NODES[v.event.node]);}
  if(v.shots!==undefined){if(!Array.isArray(v.shots)||v.shots.length>12)fail('炮击记录无效');v.shots.forEach(x=>{num(x.tick,0,v.tick,'炮击时间');if(!['enemy','player'].includes(x.side))fail('炮击阵营无效');if(x.impact!=null){const p=D.defs.find(p=>p.id===x.impact.id);if(!p||['x','y','z'].some(k=>x.impact[k]!==p[k]))fail('命中点无效');}if(x.broadside!==undefined&&!['port','starboard'].includes(x.broadside))fail('舷侧无效');});}
  if(enemy&&v.combat)fail('敌方状态不兼容');
 }
 ship(s);
 if(s.combat){const b=s.combat;num(b.hp,-1000,1e6,'敌船耐久');num(b.maxHp,1,1e6,'敌船上限');if(b.hp>b.maxHp||!node(b.node)||typeof b.fragment!=='boolean')fail('战斗状态无效');num(b.started,0,s.tick,'战斗时间');
  if(!b.enemy)b.enemy=createBattle(s,b.maxHp,b.node,b.fragment).enemy;ship(b.enemy,true);
  if(!b.tactical)b.tactical=newTactical();const t=b.tactical;
  for(const k of ['player','enemy']){if(!t[k])fail('战术状态缺失');for(const axis of ['x','z'])num(t[k][axis],-1e6,1e6,'战术位置');num(t[k].heading,-Math.PI,Math.PI,'战术航向');num(t[k].speed,0,3,'战术航速');}
  num(t.distance,0,1e7,'战术距离');plain(t.enemyOrder);plain(t.playerOrder);
 }
 s.paused=true;return s;
}
const API={fresh,tick,action,save,load,chooseBehavior,roomPoint,level,mean,clamp,createBattle,firingSolution,newTactical,NODES,CABINS,ROLES};
if(typeof module!=='undefined'&&module.exports)module.exports=API;root.Captain=API;
})(typeof window!=='undefined'?window:globalThis);
