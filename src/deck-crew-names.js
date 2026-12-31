/* Personal names are local preferences shared across voyages. Snapshots keep
   the underlying roster, including custom names from older departure files. */
(function(root){
'use strict';
const KEY='ayeaye-crew-names-v1';
const letters=/^[\p{L}\p{N}]+(?:[ ·-][\p{L}\p{N}]+)*$/u;
function clean(s){
 if(typeof s!=='string'||/[\p{C}\p{Zl}\p{Zp}]/u.test(s))return '';
 const v=s.normalize('NFKC').trim();
 return [...v].length<=8&&letters.test(v)?v:'';
}
function create(lines,storage){
 const base=lines.map(c=>c.name),names=base.slice();
 names[6]='杰克'; // The general shipboard label for this actor is 船长.
 const known=id=>Number.isInteger(id)&&id>=0&&id<base.length;
 const original=id=>known(id)?names[id]:'';
 const occupied=(id,v,list)=>names.some((n,i)=>i!==id&&
   [n,base[i],list[i]].some(text=>text&&text.toLowerCase()===v.toLowerCase()));
 function read(){
  const raw=storage.getItem(KEY),list=[];
  if(!raw)return list;
  let data;
  try{data=JSON.parse(raw)}catch{return list}
  if(!Array.isArray(data))return list;
  for(let i=0;i<base.length;i++){
   const value=clean(data[i]);
   if(value&&value!==base[i]&&value!==names[i]&&!occupied(i,value,list))list[i]=value;
  }
  return list;
 }
 let aliases=[],crew=[];
 const underlying=new WeakMap();
 try{aliases=read()}catch{} // Private browsing may deny access altogether.
 const label=(id,fallback)=>known(id)&&aliases[id]||fallback;
 const name=id=>label(id,original(id));
 function display(){
  for(const c of crew){
   if(!known(c.id))continue;
   c.name=label(c.id,clean(underlying.get(c))||base[c.id]);
   lines[c.id].name=c.name;
  }
 }
 function bind(members){
  crew=members;
  for(const c of crew){
   if(!known(c.id))continue;
   // Bind only after enlistment or hydration. Even a saved name equal to a
   // local alias belongs to the save and must survive removal of that alias.
   underlying.set(c,typeof c.name==='string'?c.name:base[c.id]);
  }
  display();
 }
 function snapshot(members){
  return members.map(c=>({...c,name:underlying.get(c)??c.name}));
 }
 function set(id,value){
  if(!known(id))return {ok:false,error:'未找到这名船员。'};
  const text=clean(value);
  if(value!==''&&!text)return {ok:false,error:'请输入 1 至 8 个字，可用文字、数字及中间的空格、· 或 -。'};
  try{
   // Re-read immediately before updating to retain other tabs' edits.
   const next=read();
   if(text&&occupied(id,text,next))return {ok:false,error:'船上已有同名伙伴，请换一个名字。'};
   next[id]=text===names[id]||text===base[id]?'':text;
   const raw=JSON.stringify(next);
   storage.setItem(KEY,raw);
   if(storage.getItem(KEY)!==raw)throw Error('Name readback failed');
   aliases=next;
  }catch{
   return {ok:false,error:'无法保存姓名，请检查浏览器的本地存储权限和剩余空间。'};
  }
  display();
  return {ok:true};
 }
 return {name,original,label,set,bind,snapshot};
}
if(typeof module!=='undefined'&&module.exports)module.exports={KEY,create};
else root.DeckCrewNames=create(root.DeckLines,{
 getItem:key=>root.localStorage.getItem(key),
 setItem:(key,value)=>root.localStorage.setItem(key,value)
});
})(typeof window==='undefined'?globalThis:window);
