/* Mutable display name for this browser. Never an account credential. */
window.DeckProfileView=(()=>{
 'use strict';
 const $=id=>document.getElementById(id),model=DeckProfile.create();
 const rehearsal=DeckSceneLab.preview;
 const profile=$('title-profile'),player=$('title-player');
 let temporary='';
 function paint(){
  if(rehearsal)return;
  const value=model.read();
  const display=temporary||(value.stored?value.name:'');
  player.textContent=display||'设置玩家 ID';
  profile.title=display?'修改玩家 ID · '+display:'设置玩家 ID';
  profile.setAttribute('aria-label',profile.title);
 }
 function editor(prefix,report,clear){
  const field=$(prefix+'-name'),roll=$(prefix+'-roll');
  const before=model.read();
  field.value=temporary||before.name;
  field.removeAttribute('aria-invalid');
  const reset=()=>{field.removeAttribute('aria-invalid');clear();};
  field.oninput=reset;
  roll.onclick=()=>{field.value=model.roll(field.value);reset();};
  return ()=>{
   const value=DeckProfile.validate(field.value),latest=model.read();
   const changed=latest.stored!==before.stored||latest.name!==before.name;
   if(changed){
    Object.assign(before,latest);
    report('另一页刚修改了玩家 ID。再次确认可用当前输入覆盖。');
    return;
   }
   if(!value.ok){
    field.setAttribute('aria-invalid','true');report(value.error);field.focus();return;
   }
   field.value=value.name;
   return value.name;
  };
 }
 function firstVisit(records){
  if(model.read().stored||records.length||DeckTitleSaves.status().hasProgress)return false;
  return !DeckManualSaves.list().some(row=>row.valid);
 }
 function welcome(enter){
  const form=$('profile-welcome'),hint=$('welcome-message'),submit=$('welcome-confirm');
  let retry='';
  function note(text,error=false){
   hint.textContent=text;
   hint.classList.toggle('invalid',error);
  }
  const reset=()=>{
   retry='';submit.textContent='进入游戏';
   note('1–16 个字，之后可在首页随时修改');
  };
  const read=editor('welcome',text=>note(text,true),reset);
  reset();form.hidden=false;
  form.onsubmit=e=>{
   e.preventDefault();
   const name=read();
   if(!name)return;
   if(retry!==name){
    const result=model.save(name);
    if(!result.ok){
     note('浏览器无法保存 ID，可临时进入，刷新后需重新选择。',true);
     retry=name;submit.textContent='临时进入';return;
    }
    temporary='';
   }else temporary=name;
   form.hidden=true;form.onsubmit=null;
   paint();enter();
  };
 }
 function settings(info){
  if(rehearsal)return;
  const available=model.read().available;
  const hint=()=>info(available?'保存后，首页将显示新的玩家 ID。':'浏览器存储不可用，本次游玩无法保存 ID。',!available);
  const fail=error=>info(error,true);
  const read=editor('profile',fail,hint);
  $('profile-editor').onsubmit=e=>{
   e.preventDefault();
   const name=read();
   if(!name)return;
   const result=model.save(name);
   if(!result.ok)return fail(result.error);
   temporary='';
   paint();settings(info);info('玩家 ID 已保存。');
  };
  hint();
 }
 function mount(){
  if(rehearsal){$('settings-profile').hidden=true;return;}
  profile.onclick=()=>DeckSettings.open('profile');
  const version=window.DeckBuild?.version;
  if(typeof version==='string')$('title-version').textContent=version;
  if(!$('deck-title').hidden){
   paint();
   addEventListener('storage',e=>{if(!e.key||e.key===DeckProfile.KEY)paint();});
  }
 }
 return {mount,firstVisit,welcome,settings};
})();
