/* Actor IDs double as the keys for work assignments and spoken lines.
   The captain and the helmsman join at the quarterdeck in DeckHelm. */
(function(root){
'use strict';
const ROLES={navigator:'领航员',engineer:'轮机师',cook:'厨师',medic:'船医',guard:'炮手',scholar:'学者'};
Object.assign(ROLES,{rigger:'帆缆手',carpenter:'木匠',lookout:'瞭望手',sailor:'水手',loader:'弹药手',boatswain:'水手长'});
const watch=[
  ['松鸡','navigator','#72c4d3'],['马星','engineer','#d9a26b'],
  ['老黄','cook','#e9cb79'],['莉莉','medic','#9bd4ac'],
  ['肯特','guard','#ca8793'],['星禾','scholar','#b49ad5']
];
const traits=["机敏","沉稳","乐天","仁心","博学","敏感"];
const bios=[
  '跑夜渡时练出了好眼力。上桅杆不敢低头，数到第三盏岸灯，手就稳了。',
  '在船坞干了二十多年，鬓角都白了。木槌轻敲两下，哪块板松了一听就知道。',
  '从前在码头摆夜宵摊。笑起来胡子一颤一颤，总说围裙又缩水了。',
  '从义诊棚长大。够不到药柜顶层，就把药收进挎包，连姜糖也有自己的小格。',
  '拆船时捡到一本航海年鉴。每到一港就淘书，页边记着他实测的潮高和射程。'
];
const extra=[
  ['毛子','carpenter','#5bcac6','寡言','别人要两个人抬的粗梁，他一肩就扛了。收工后常独自望着岸灯，手里还攥着木刨。'],
  ['孙哥','rigger','#e88736','冷峻','从前在山谷里搭索桥。拿红绳束好长马尾，踩上横桁，底下吵得再凶也得听他一句。'],
  ['然宝','guard','#5da5f2','自信','旧炮台来的好手，最会趁浪落时点火。随身带面小铜镜，开完炮先看发型。'],
  ['全才','lookout','#a1c953','敏锐','跟过捕鲸船，懂水色，也会修镜筒。推一推方框眼镜，远处的礁缝和帆影就分清了。'],
  ['橘子','loader','#ef958c','活泼','她管着库房的三把钥匙，跑起来叮当响。发间那颗小橘子一晃，甲板上就有人跟着笑。'],
  ['布鲁斯','boatswain','#bc6751','憨厚','交班时总沿两边舷墙走一圈，挨个点名。谁说了一句缺人手，他就扛着绳圈赶过来。'],
  ['四心','sailor','#997ce2','爱猫','猫耳帽是她自己缝的。黑白猫睡着了，她就单手拎水桶，另一只胳膊给它当枕头。'],
  ['隼尾','guard','#cab268','专注','原是灯塔看守，眼神很好。习惯先找两船的水线，再算出开火时机。']
];
const aim=[78,72,56,62,96,75,86,72,69,76,93,87,83,80,65,91];
const fresh=()=>({crew:watch.map(([name,role,color],id)=>({id,name,role,color,aim:aim[id],trait:traits[id],persona:bios[id]}))});
const reserve=()=>extra.map(([name,role,color,trait,persona],i)=>({id:i+8,name,role,color,aim:aim[i+8],trait,persona}));
// A departure snapshot stores the old roster along with the live jobs.
// Refresh only built-in identities, leaving a custom name and all gameplay state alone.
const previousNames=["洛汐","阿砾","米娅","闻舟","铁鸥",null,null,null,"砚青","榛果","白浪","苏荻","铜铃","贺岩","栀子"];
function refreshCast(crew){
 const edition=[...fresh().crew,null,null,...reserve()];
 for(const c of crew){
  if(!previousNames[c.id]||c.name!==previousNames[c.id])continue;
  const {name,trait,persona}=edition[c.id];
  Object.assign(c,{name,trait,persona});
 }
}
const professions={sailor:'水手',cook:'厨师',medic:'医生',carpenter:'木匠',lookout:'瞭望员'};
const axes=['维修','战斗','医术','视野','掌舵','日常维护'];
const bases={sailor:[36,36,36,36,36,36],cook:[34,30,38,35,32,86],medic:[30,28,89,40,32,58],carpenter:[89,40,29,36,35,65],lookout:[30,37,28,91,57,42]};
function profession(c){return c.profession||({engineer:'carpenter',navigator:'lookout'}[c.role])||(professions[c.role]?c.role:'sailor');}
function stats(c){return c.skills||bases[profession(c)].map((v,i)=>Math.max(1,Math.min(100,v+((c.id*7+i*3)%9)-4)));}
function factor(c,axis){return .65+stats(c)[axis]/100;}
function title(c){return (c.id===6?'船长 · ':c.id===7?'大副 / 舵手 · ':'')+professions[profession(c)];}
for(const key of Object.keys(ROLES))ROLES[key]=professions[profession({role:key})];
const api={ROLES,refreshCast,fresh,reserve,aim,professions,axes,profession,stats,factor,title};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.DeckRoster=api;
})(typeof window==='undefined'?globalThis:window);
