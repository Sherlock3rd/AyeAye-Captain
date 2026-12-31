/* The frontispiece never spawns the voyage. Rig each selected crewmember
   from the ship's actual voxel geometry and signature action. */
window.DeckTitleCrew=(()=>{
'use strict';
const order=[6,7,0,1,2,3,4,5,8,9,10,11,12,13,14,15];
const number=n=>String(n).padStart(2,'0');
const symbols={
 back:'M20 12H4m7-7-7 7 7 7',left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',
 edit:'m4 16 13-13 4 4-13 13-5 1zM14 6l4 4M4 16l4 4',
 spin:'M3 12c0-5 18-5 18 0s-18 5-18 0m2-3-3 3 4 2m6-11v2m0 14v2',
 close:'m5 5 14 14M19 5 5 19'
};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+symbols[k]+'"/></svg>';
function theatre(canvas){
 const T=THREE,scene=new T.Scene(),camera=new T.OrthographicCamera(-10,10,15,-15,.1,220);
 let renderer;
 try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});}
 catch{
  canvas.hidden=true;
  canvas.parentElement.querySelector('.tc-drag').textContent='请启用 WebGL 查看模型';
  return {show(){},close(){}};
 }
 renderer.setClearColor(0,0);
 const sun=new T.DirectionalLight(0xffedca,2.04),rim=new T.DirectionalLight(0xfff1cd,1.3);
 sun.position.set(-240,450,340);rim.position.set(210,180,-330);
 scene.add(sun,rim,new T.HemisphereLight(0xfff6ea,0xb1d9f8,1.88));
 // Own only the brass base and the contact shadow. The actors' meshes and
 // materials are shared with the game and must survive closing this panel.
 const base=new T.Group();scene.add(base);
 function disc(radius,top,bottom,color){
  const ring=new T.Mesh(new T.CylinderGeometry(radius,radius,top-bottom,80),
   new T.MeshLambertMaterial({color}));
  ring.position.y=(top+bottom)/2;base.add(ring);
 }
 disc(7.1,-.56,-.82,0xc48a48);disc(7.02,-.18,-.56,0x17323b);
 disc(7.14,-.075,-.18,0xf0ce85);disc(6.95,-.045,-.075,0x37545b);
 disc(6.0,-.03,-.045,0xe8bd78);disc(5.9,-.02,-.03,0x294149);
 const ticks=[];
 for(let i=0;i<72;i++){
  const a=i*Math.PI/36;
  for(const r of [i%6?6.57:6.17,6.9])ticks.push(Math.cos(a)*r,-.034,Math.sin(a)*r);
 }
 const rule=new T.BufferGeometry();
 rule.setAttribute('position',new T.Float32BufferAttribute(ticks,3));
 base.add(new T.LineSegments(rule,new T.LineBasicMaterial({color:0xf8d296})));
 const shadow=document.createElement('canvas');
 shadow.width=shadow.height=96;
 const ctx=shadow.getContext('2d'),ink=ctx.createRadialGradient(48,48,4,48,48,48);
 ink.addColorStop(0,'#031317f0');ink.addColorStop(.56,'#031317bf');ink.addColorStop(1,'#03131700');
 ctx.fillStyle=ink;ctx.fillRect(0,0,96,96);
 const stamp=new T.Mesh(new T.PlaneGeometry(11,8),new T.MeshBasicMaterial({
  map:new T.CanvasTexture(shadow),transparent:true,depthWrite:false}));
 stamp.rotation.x=-Math.PI/2;stamp.position.y=-.01;base.add(stamp);
 const avatar=new T.Group();scene.add(avatar);
 const still=matchMedia('(prefers-reduced-motion: reduce)');
 let m,id,yaw=-.26,clock,drag=null,frame=0,last=0;
 const pitch=.168;
 camera.position.set(0,11+90*Math.sin(pitch),90*Math.cos(pitch));camera.lookAt(0,11,0);
 function draw(){
  if(!m||canvas.hidden)return;
  const p=m.parts,age=clock%DeckCrewActs.duration(id);
  DeckPoses.reset(m);
  p.body.rotation.set(0,0,0);p.body.position.y=.12*Math.sin(clock*2+id);
  for(const limb of [p.armL,p.armR,p.legL,p.legR])limb.rotation.set(0,0,0);
  m.officer.age=(id===6&&age<2.32||id===7&&age<2.74)?age:-1;
  m.officer.display(clock,true);m.officer.pose?.(age);m.officer.finish();
  avatar.rotation.y=base.rotation.y=yaw;
  renderer.render(scene,camera);
 }
 function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h)return;
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  renderer.setSize(w,h,false);
  const scale=Math.min(w/21.8,h/28.7);
  camera.right=w/2/scale;camera.left=-camera.right;
  camera.top=h/2/scale;camera.bottom=-camera.top;
  camera.updateProjectionMatrix();draw();
 }
 function animate(now){
  frame=requestAnimationFrame(animate);
  if(document.hidden||still.matches||now-last<1000/30)return;
  clock+=Math.min(.08,(now-last)*.001);last=now;draw();
 }
 function rotate(angle){
  yaw=angle;
  const deg=(Math.round(yaw*180/Math.PI)%360+360)%360;
  canvas.setAttribute('aria-valuenow',deg);canvas.setAttribute('aria-valuetext',deg+'°');
  draw();
 }
 canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  drag={pointer:e.pointerId,start:e.clientX,yaw};
  canvas.setPointerCapture(e.pointerId);
 };
 canvas.onpointermove=e=>{
  if(drag?.pointer===e.pointerId)rotate(drag.yaw+(e.clientX-drag.start)*Math.PI*2/canvas.clientWidth);
 };
 canvas.onlostpointercapture=canvas.onpointercancel=()=>{drag=null};
 canvas.onkeydown=e=>{
  const directions={ArrowLeft:-1,ArrowRight:1,ArrowUp:1,ArrowDown:-1};
  if(!Object.hasOwn(directions,e.key)&&!['Home','End'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  rotate(e.key==='Home'?0:e.key==='End'?Math.PI:yaw+directions[e.key]*Math.PI/12);
 };
 const observer=new ResizeObserver(resize);observer.observe(canvas);
 frame=requestAnimationFrame(animate);
 return {
  show(next,gender){
   id=next;drag=null;avatar.clear();
   m=DeckOfficers.rig(avatar,id,gender);
   clock=still.matches?DeckCrewActs.duration(id)*.36:.08;
   resize();rotate(-.26);
  },
  close(){
   cancelAnimationFrame(frame);observer.disconnect();
   base.traverse(o=>{o.geometry?.dispose();o.material?.map?.dispose();o.material?.dispose()});
   renderer.dispose();renderer.forceContextLoss();
  }
 };
}
function open(host,onBack,initialGender='male'){
 // This selection belongs to the turntable only. Never rewrite the voyage
 // or change the geometry of someone already on deck.
 let preview=initialGender;
 const names=DeckCrewNames,members=[...DeckRoster.fresh().crew,null,null,...DeckRoster.reserve()];
 const role=id=>id===6?'船长':id===7?'大副 · 舵手':DeckRoster.title(members[id]);
 const art=id=>DeckCharacterArt.urls[DeckCharacterArt.entry(id,preview).key];
 const root=document.createElement('div');root.id='tc-album';
 root.innerHTML=
  '<div class="tc-bar">'+
   '<button id="tc-back" type="button">'+icon('back')+'返回</button>'+
   '<h2 id="tc-title">船员一览</h2><span class="tc-count"><b id="tc-index"></b> / 16</span>'+
  '</div>'+
  '<div class="tc-scene">'+
   '<img class="tc-art" alt="" draggable="false">'+
   '<div class="tc-model">'+
    '<div class="tc-compass" aria-hidden="true"></div>'+
    '<canvas id="tc-stage" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="359"></canvas>'+
    '<span class="tc-drag">'+icon('spin')+'拖动旋转</span>'+
   '</div>'+
   '<div class="tc-identity" aria-live="polite" aria-atomic="true">'+
    '<div class="tc-rank"><span id="tc-role"></span></div>'+
    '<button id="tc-edit" type="button"><span id="tc-name"></span>'+icon('edit')+'</button>'+
    '<div class="tc-variants" role="group" aria-label="预览船长形象">'+
     '<button type="button" data-captain="male" aria-label="预览男船长">男</button>'+
     '<button type="button" data-captain="female" aria-label="预览女船长">女</button>'+
    '</div>'+
   '</div>'+
  '</div>'+
  '<div class="tc-dock">'+
   '<button type="button" id="tc-prev" aria-label="上一名船员">'+icon('left')+'</button>'+
   '<div id="tc-list" role="group" aria-label="全员名册"></div>'+
   '<button type="button" id="tc-next" aria-label="下一名船员">'+icon('right')+'</button>'+
  '</div>'+
  '<dialog id="tc-editor" aria-labelledby="tc-caption">'+
   '<form><div class="tc-form-head"><label id="tc-caption" for="tc-input">修改船员名字</label>'+
    '<button type="button" id="tc-cancel" aria-label="取消">'+icon('close')+'</button></div>'+
   '<input id="tc-input" autocomplete="off" spellcheck="false" aria-describedby="tc-note" enterkeyhint="done">'+
   '<div id="tc-note" role="status"></div><div class="tc-actions">'+
   '<button type="button" id="tc-original">恢复原名</button><button type="submit" id="tc-save">保存</button>'+
   '</div></form>'+
  '</dialog>';
 host.replaceChildren(root);
 const $=s=>root.querySelector(s),list=$('#tc-list'),stage=$('#tc-stage'),viewer=theatre(stage);
 const editor=$('#tc-editor'),note=$('#tc-note'),input=$('#tc-input');
 let index=0,closed=false;
 const cards=order.map((id,i)=>{
  const button=document.createElement('button');
  button.type='button';button.dataset.tcId=id;
  const portrait=new Image();portrait.alt='';portrait.src=art(id);portrait.draggable=false;
  button.append(portrait,document.createElement('span'));list.append(button);
  button.onclick=()=>select(i);
  return button;
 });
 function label(i){
  const id=order[i],name=names.name(id),card=cards[i];
  card.lastElementChild.textContent=name;card.title=name+' · '+role(id);
  card.setAttribute('aria-label',card.title);
 }
 function identity(){
  const id=order[index],name=names.name(id);
  $('#tc-name').textContent=name;$('#tc-role').textContent=role(id);
  $('#tc-edit').setAttribute('aria-label','修改'+name+'的名字');
  $('.tc-art').alt=name+'立绘';
  stage.setAttribute('aria-label',name+'的模型，拖动或按左右方向键旋转');
  label(index);
 }
 function reveal(){
  const card=cards[index],row=list.getBoundingClientRect(),r=card.getBoundingClientRect();
  if(r.left<row.left+3||r.right>row.right-3)list.scrollLeft+=r.left+r.width/2-row.left-row.width/2;
 }
 function select(i){
  index=(i+order.length)%order.length;
  const id=order[index];identity();
  root.dataset.captain=String(id===6);
  $('.tc-variants').hidden=id!==6;
  if(id===6){
   for(const b of variants)b.setAttribute('aria-pressed',b.dataset.captain===preview);
   cards[index].firstElementChild.src=art(id);
  }
  cards.forEach((card,j)=>{card.setAttribute('aria-pressed',j===index);card.tabIndex=j===index?0:-1});
  $('#tc-index').textContent=number(index+1);
  $('.tc-art').src=art(id);viewer.show(id,preview);reveal();
 }
 const variants=root.querySelectorAll('[data-captain]');
 for(const b of variants)b.onclick=()=>{
  if(preview===b.dataset.captain)return;
  preview=b.dataset.captain;select(index);
 };
 const resize=new ResizeObserver(reveal);resize.observe(list);
 function close(){
  if(closed)return;
  closed=true;
  if(editor.open)editor.close();
  resize.disconnect();viewer.close();root.remove();
 }
 const back=()=>{close();onBack()};
 $('#tc-back').onclick=back;
 $('#tc-prev').onclick=()=>select(index-1);
 $('#tc-next').onclick=()=>select(index+1);
 $('#tc-edit').onclick=()=>{
  input.value=names.name(order[index]);note.textContent='最多 8 个字符';
  input.removeAttribute('aria-invalid');
  $('#tc-original').disabled=input.value===names.original(order[index]);
  editor.showModal();input.focus();input.select();
 };
 $('#tc-cancel').onclick=()=>editor.close();
 function save(restore){
  const value=restore?'':input.value.trim();
  const result=!restore&&!value?{error:'请填写名字'}:names.set(order[index],value);
  if(!result.ok){
   note.textContent=result.error||'名字未保存，请重试';
   input.setAttribute('aria-invalid','true');input.focus();return;
  }
  identity();editor.close();
 }
 $('#tc-original').onclick=()=>save(true);
 editor.querySelector('form').onsubmit=e=>{e.preventDefault();save(false)};
 root.onkeydown=e=>{
  if(editor.open||e.isComposing||e.altKey||e.metaKey||e.ctrlKey)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();back();return}
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  select(e.key==='Home'?0:e.key==='End'?order.length-1:index+(e.key==='ArrowRight'?1:-1));
  if(list.contains(e.target))cards[index].focus({preventScroll:true});
 };
 cards.forEach((_,i)=>label(i));
 select(index);
 $('#tc-back').focus({preventScroll:true});
 return close;
}
return {open};
})();
