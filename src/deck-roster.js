/* Actor IDs double as the keys for work assignments and spoken lines.
   The captain and the helmsman join at the quarterdeck in DeckHelm. */
(function(root){
'use strict';
const ROLES={navigator:'领航员',engineer:'轮机师',cook:'厨师',medic:'船医',guard:'炮手',scholar:'学者'};
Object.assign(ROLES,{rigger:'帆缆手',carpenter:'木匠',lookout:'瞭望手',sailor:'水手',loader:'弹药手',boatswain:'水手长'});
const watch=[
  ['洛汐','navigator','#72c4d3'],['阿砾','engineer','#d9a26b'],
  ['米娅','cook','#e9cb79'],['闻舟','medic','#9bd4ac'],
  ['铁鸥','guard','#ca8793'],['星禾','scholar','#b49ad5']
];
const traits=['沉着','勤勉','乐天','仁心','倔强','敏感'];
const extra=[
  ['砚青','carpenter','#5bcac6','细致','从造船坞带来一把缺角的刨子。木料上留下的铅笔记号，他一眼就认得。'],
  ['榛果','rigger','#e88736','轻快','在山谷里搭过索桥。能听出哪根缆绳先松了，口袋里总装着蜡线。'],
  ['白浪','guard','#5da5f2','果断','过去守着港口的旧炮台，最会趁浪尖回落的一瞬点火。'],
  ['苏荻','lookout','#a1c953','敏锐','跟过捕鲸船，认得暗礁旁边的水色。天黑时把桅顶当成自己的小岛。'],
  ['铜铃','loader','#ef958c','谨慎','管过仓库的三套钥匙。装药前会用指节轻敲药筒，听有没有受潮。'],
  ['贺岩','boatswain','#bc6751','严谨','每回交班都顺着两边舷墙走一趟。只要还能听见脚步声，就能点清人数。'],
  ['栀子','sailor','#997ce2','爽朗','从小随渔船出海，擅长在晃动的甲板上传递水桶。喜欢给海鸟起名字。'],
  ['隼尾','guard','#cab268','专注','原是灯塔看守，眼神很好。习惯先找两船的水线，再算出开火时机。']
];
const aim=[78,72,56,62,96,75,86,72,69,76,93,87,83,80,65,91];
const fresh=()=>({crew:watch.map(([name,role,color],id)=>({id,name,role,color,aim:aim[id],trait:traits[id]}))});
const reserve=()=>extra.map(([name,role,color,trait,persona],i)=>({id:i+8,name,role,color,aim:aim[i+8],trait,persona}));
const professions={sailor:'水手',cook:'厨师',medic:'医生',carpenter:'木匠',lookout:'瞭望员'};
const axes=['维修','战斗','医术','视野','掌舵','日常维护'];
const bases={sailor:[36,36,36,36,36,36],cook:[34,30,38,35,32,86],medic:[30,28,89,40,32,58],carpenter:[89,40,29,36,35,65],lookout:[30,37,28,91,57,42]};
function profession(c){return c.profession||({engineer:'carpenter',navigator:'lookout'}[c.role])||(professions[c.role]?c.role:'sailor');}
function stats(c){return c.skills||bases[profession(c)].map((v,i)=>Math.max(1,Math.min(100,v+((c.id*7+i*3)%9)-4)));}
function factor(c,axis){return .65+stats(c)[axis]/100;}
function title(c){return (c.id===6?'船长 · ':c.id===7?'大副 / 舵手 · ':'')+professions[profession(c)];}
for(const key of Object.keys(ROLES))ROLES[key]=professions[profession({role:key})];
const api={ROLES,fresh,reserve,aim,professions,axes,profession,stats,factor,title};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.DeckRoster=api;
})(typeof window==='undefined'?globalThis:window);
