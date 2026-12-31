/* Local display preference only. Matches and voyages must never key on this name. */
(function(root){
'use strict';
const KEY='ayeaye-profile-v1',MAX=16;
const prefixes=['逐浪','踏潮','沐风','扬帆','观星','追月','破晓','听涛','远航','寻宝','乘风','望海'];
const sailors=['海獭','白鲸','信天翁','银鸥','海豚','蓝鲸','水手','海狮','海豹','飞鱼','海星','领航员'];
const splitter=typeof Intl!=='undefined'&&Intl.Segmenter?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
const invalid=error=>({ok:false,name:'',error});
function validate(value){
 if(typeof value!=='string')return invalid('请输入玩家 ID。');
 // A joiner is meaningful in an emoji such as a sailor. Reject isolated
 // joiners, direction changes, invisible fillers and control characters.
 const visible=value.replace(/\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?)*|(?:[0-9*#]\uFE0F?\u20E3)/gu,'⚓');
 if(/[\p{C}\p{Zl}\p{Zp}\p{Default_Ignorable_Code_Point}\u2800]|(?:^|\s)\p{M}/u.test(visible))
  return invalid('玩家 ID 不能包含换行、控制符或不可见字符。');
 const name=value.normalize('NFC').trim().replace(/\p{Zs}+/gu,' ');
 if(!name)return invalid('请输入玩家 ID。');
 const parts=splitter?splitter.segment(name):visible.normalize('NFC').trim().replace(/\p{Zs}+/gu,' ').replace(/\p{M}/gu,'');
 let count=0;
 for(const _ of parts)if(++count>MAX)return invalid('玩家 ID 最多 '+MAX+' 个字。');
 return {ok:true,name,error:''};
}
function create({getStorage=()=>root.localStorage,random=Math.random}={}){
 let suggestion='',last='';
 function roll(previous=last){
  const size=prefixes.length*sailors.length*1000;
  const pick=Math.floor(random()*size);
  const label=i=>prefixes[Math.floor(i/1000/sailors.length)]+sailors[Math.floor(i/1000)%sailors.length]+String(i%1000).padStart(3,'0');
  const index=pick>=0&&pick<size?pick:0;
  const candidate=label(index);
  last=candidate===previous?label((index+1)%size):candidate;
  return last;
 }
 function read(){
  let raw,available=true;
  try{raw=getStorage().getItem(KEY)}catch{available=false}
  if(raw){
   try{
    const value=validate(JSON.parse(raw)?.name);
    if(value.ok)return {name:value.name,stored:true,available};
   }catch{} // Preserve a damaged value until the player confirms a replacement.
  }
  if(!suggestion)suggestion=roll();
  return {name:suggestion,stored:false,available};
 }
 function save(input){
  const value=validate(input);
  if(!value.ok)return {...value,stored:false};
  const raw=JSON.stringify({name:value.name});
  try{
   const store=getStorage();
   if(store.getItem(KEY)!==raw)store.setItem(KEY,raw);
   if(store.getItem(KEY)!==raw)throw Error('Profile readback failed');
  }catch{
   return {ok:false,name:value.name,stored:false,error:'玩家 ID 未保存，请检查浏览器存储权限和剩余空间。'};
  }
  return {...value,stored:true};
 }
 return {read,save,roll};
}
const api={KEY,MAX,create,validate};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.DeckProfile=api;
})(typeof window==='undefined'?globalThis:window);
