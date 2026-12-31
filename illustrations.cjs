'use strict';
// Art in the playable build and the illustrated voyage guide comes from one edition.
const fs=require('node:fs');
const path=require('node:path');
const story={
  escapeCG:{key:'escape',title:'黑帆之下',alt:'克拉肯撕断了黑帆船，船长指向晨潮港的灯塔，吉布斯掌舵冲过风浪。'},
  giftCG:{key:'gift',title:'老位置还空着',alt:'在水手酒馆，伊芙把盖着火漆的船籍交还给船长。'},
  transferCG:{key:'transfer',title:'把航程搬上新船',alt:'船长和吉布斯搬起行李箱，准备登上隔壁泊位的旗舰。'},
  nemesisCG:{key:'nemesis',title:'Nemesis · 交到你手里',alt:'晨光照亮了泊在港内的三桅旗舰，金色船首像迎向海面。'},
  crewCG:{key:'reunion',title:'码头上的老伙伴',alt:'老船员们聚在码头上，毛子上前和船长握手。'},
  worldCG:{key:'commission',title:'灯塔之间的海',alt:'米拉在海图上为船长和吉布斯指出了第一份捕鱼委托的航线。'},
  galleyCG:{key:'galley',title:'厨房失火',alt:'热油从锅里溅出，灶边蹿起火苗，厨师老黄一边拿起锅盖一边呼救。'}
};
const places={crew:'tavern',market:'market',board:'board',yard:'yard',story:'story',harbor:'harbor',deck:'deck'};
const vessels={nemesis:'flagship',brig8:'brig',cutter2:'cutter'};
const cast={
  0:'navigator',1:'engineer',2:'cook',3:'medic',4:'gunner',5:'scholar',6:'captain',7:'helm',
  8:'carpenter',9:'rigger',10:'veteran',11:'lookout',12:'loader',13:'boatswain',14:'sailor',15:'marksman',
  100:'commissioner',101:'merchant',102:'eve',103:'shipwright',104:'keeper',105:'islander',106:'docker'
};
function image(key){
  const stem='ink/'+key;
  const file=path.join(__dirname,'assets',stem+'.webp');
  return 'data:image/webp;base64,'+fs.readFileSync(file).toString('base64');
}
function plates(withCaptainVariants=false){
  const plates=Object.fromEntries(Object.entries(story).map(([id,{key,...info}])=>[id,{...info,src:image(key)}]));
  plates.escapeCG.portraitSrc=image('escapePortrait');
  plates.escapeCG.portraitMedia='(max-aspect-ratio: 9/10)';
  // The standalone illustrated guide still shows the original edition.
  if(withCaptainVariants){
    for(const id of ['escapeCG','giftCG','transferCG','crewCG','worldCG']){
      plates[id].female={src:image(story[id].key+'Female')};
    }
    plates.escapeCG.female.portraitSrc=image('escapePortraitFemale');
  }
  return plates;
}
module.exports={story,places,vessels,cast,image,plates};
