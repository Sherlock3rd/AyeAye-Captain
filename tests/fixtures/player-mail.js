// Demo UI uses an immutable .invalid address and local state only. It
// cannot grant access to any online service or change an existing save.
(()=>{
 'use strict';
 if(location.protocol!=='file:')return;
 const params=new URLSearchParams(location.search);
 if(params.has('sandbox')||params.has('seed')||params.get('mailDemo')==='0')return;
 const $=id=>document.getElementById(id);
 const quota=params.get('quota');
 const service=DeckMailDemo.create(quota==='daily'?{daily:0}:quota==='total'?{total:0}:quota==='last'?{daily:1}:{});
 const box=$('profile-mode').parentElement;
 box.innerHTML=`
  <div class="mail-head"><b id="profile-mode">本机游客</b><span>邮箱演示 · 不发邮件</span></div>
  <p id="mail-scope">仅供本机测试，不发送邮件。航程仍保存在当前浏览器。</p>
  <div class="mail-row"><span id="mail-address"></span>
   <button type="button" id="mail-send">获取验证码</button>
   <button type="button" id="mail-exit" hidden>退出登录</button>
  </div>
  <form class="mail-row" id="mail-verify" hidden autocomplete="off">
   <label for="mail-code">验证码</label>
   <input type="text" id="mail-code" aria-describedby="mail-hint" inputmode="numeric" enterkeyhint="done" placeholder="6 位数字" maxlength="6" autocomplete="off">
   <button type="submit">验证登录</button>
  </form>
  <p id="mail-hint" role="status"></p><p id="mail-result" role="status"></p>`;
 const send=$('mail-send'),exit=$('mail-exit'),form=$('mail-verify'),code=$('mail-code');
 const result=$('mail-result'),hint=$('mail-hint'),dialog=$('settings-window');
 const mode=$('profile-mode');
 let sample='',timer=null;
 function paint(){
  clearTimeout(timer);
  const {signedIn,email,exhausted,retryAfter,pending}=service.state();
  $('mail-address').textContent=email;
  mode.textContent=signedIn?'已登录 · 模拟':'本机游客';
  exit.hidden=!signedIn;send.hidden=signedIn;
  send.disabled=!!retryAfter||exhausted;
  send.textContent=exhausted?'已停发':retryAfter?'重发 '+retryAfter+' 秒':'获取验证码';
  form.hidden=!pending;
  if(!pending){
   if(sample&&!signedIn&&!result.textContent)result.textContent='验证码已过期，请重新获取。';
   code.value='';sample='';
  }
  const reason=quota==='total'?'累计免费额度已用完，已停止发码。':'今日免费额度已用完，明天再试。';
  const sampleText=pending?'测试码 '+sample+'，5 分钟有效。':'';
  hint.textContent=signedIn?'':sampleText+(exhausted?reason:'');
  if(dialog.open&&!$('settings-player').hidden&&(pending||retryAfter))
   timer=setTimeout(paint,1000);
 }
 send.onclick=()=>{
  const r=service.send();
  result.textContent=r.error;
  if(r.ok){sample=r.code;code.value='';}
  paint();
  if(r.ok){code.focus();hint.scrollIntoView({block:'nearest'});}
 };
 form.onsubmit=e=>{
  e.preventDefault();
  const r=service.verify(code.value);
  result.textContent=r.ok?'模拟登录成功。刷新页面后恢复游客身份。':r.error;
  code.value='';paint();
  if(r.ok)exit.focus();else if(!form.hidden)code.focus();
  result.scrollIntoView({block:'nearest'});
 };
 exit.onclick=()=>{
  service.logout();result.textContent='已退出，玩家 ID 和本机航程保留。';paint();
 };
 new MutationObserver(paint).observe(dialog,{attributes:true,attributeFilter:['open']});
 new MutationObserver(paint).observe($('settings-player'),{attributes:true,attributeFilter:['hidden']});
 paint();
})();
