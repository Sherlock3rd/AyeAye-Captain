/* Local rehearsal only. No transport, persistence, or account privileges. */
(function(root){
'use strict';
const EMAIL='sailor@example.invalid',RESEND=60000,LIFETIME=300000,MAX_ERRORS=5;
const dayOf=ms=>Math.floor((ms+8*3600000)/86400000);
const limit=n=>Number.isSafeInteger(n)&&n>0?n:0;

function create({now=Date.now,daily=200,total=2000}={}){
 const dayLimit=limit(daily),totalLimit=limit(total);
 let day=null,today=0,used=0,next=null,pending=null,signedIn=false,expired=false;
 function current(ms){
  const date=dayOf(ms);
  if(day===null||date>day){day=date;today=0}
  if(pending&&ms>=pending.until){pending=null;expired=true}
  return {
   signedIn,email:EMAIL,exhausted:today>=dayLimit||used>=totalLimit,
   retryAfter:next===null?0:Math.max(0,Math.ceil((next-ms)/1000)),pending:!!pending
  };
 }
 function send(){
  const ms=now(),s=current(ms);
  const fail=error=>({ok:false,code:'',error});
  if(s.signedIn)return fail('已模拟登录，请先退出。');
  if(s.exhausted)return fail(used>=totalLimit?'累计免费额度已用完，已停止模拟发码。':'今日免费额度已用完，明天再试。');
  if(s.retryAfter)return fail('请在 '+s.retryAfter+' 秒后重新获取。');
  const value=globalThis.crypto.getRandomValues(new Uint32Array(1))[0]%900000;
  let code=String(100000+value);
  if(code===pending?.code)code=String(100000+(value+1)%900000);
  pending={code,until:ms+LIFETIME,errors:0};
  next=ms+RESEND;
  expired=false;
  today++;
  used++;
  return {ok:true,code,error:''};
 }
 function verify(code){
  current(now());
  if(!pending)return {ok:false,error:expired?'模拟验证码已过期，请重新获取。':'请先获取模拟验证码。'};
  if(code!==pending.code){
   if(++pending.errors>=MAX_ERRORS){
    pending=null;
    return {ok:false,error:'尝试次数已达上限，请重新获取模拟验证码。'};
   }
   return {ok:false,error:'模拟验证码有误。'};
  }
  pending=null;
  signedIn=true;
  return {ok:true,error:''};
 }
 function logout(){
  signedIn=false;
  expired=false;
  pending=null;
 }
 return {send,verify,logout,state:()=>current(now())};
}
const api={create};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.DeckMailDemo=api;
})(typeof window==='undefined'?globalThis:window);
