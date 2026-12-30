/* The preview uses the game's own ship builders. It has no crew, simulation
   or save hook, and only draws when a colour or the viewing angle changes. */
window.DeckPaintView=(()=>{
'use strict';
const palette=[
 ['赤铜','#ad4937'],['柿橙','#df7837'],['琥珀','#ecb34c'],['象牙','#fff2d9'],
 ['墨绿','#21604f'],['孔雀青','#16888a'],['碧海','#55b7bd'],['雾蓝','#8cabc5'],
 ['靛蓝','#254573'],['鸢紫','#745680'],['胡桃','#75432f'],['玄铁','#272532']
];
function studio(){
 const T=THREE,renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
 const canvas=renderer.domElement;
 canvas.setAttribute('aria-label','船只配色预览，可左右拖动旋转');
 const camera=new T.OrthographicCamera(-325,325,200,-200,.1,3000);
 renderer.setSize(1040,640,false);
 const pool=new Map();
 let active,angle,high=false,close=false,frame=0;
 function make(small){
  const scene=new T.Scene(),key=new T.DirectionalLight(0xffedcd,2.15);
  key.position.set(210,520,360);
  scene.add(new T.HemisphereLight(0xfff7e7,0xc7d9ed,2.05),key);
  const boat=small?DeckCutter.model():StackShip.create(scene);
  if(small)scene.add(boat.root);
  const result={scene,boat,paint:DeckPaint.bind(boat.root),small};
  pool.set(small,result);
  return result;
 }
 function draw(){
  frame=0;
  const {scene,small}=active;
  const x=close?(small?316:337):small?310:324,y=close?(small?31:117):small?6:71,tilt=close?.04:high?1.12:.27;
  // A bow-on rotation projects the full hull onto the short side of the
  // preview, especially when looking down. Keep both ends and spars in view.
  const endOn=Math.abs(Math.sin(angle));
  const fit=high?Math.max(1,.52+1.12*endOn):1+.18*endOn;
  camera.zoom=close?(small?3.65:2.08):(small?(high?1.95:1.78):1)/fit;
  camera.position.set(x+900*Math.sin(angle)*Math.cos(tilt),y+900*Math.sin(tilt),900*Math.cos(angle)*Math.cos(tilt));
  camera.lookAt(x,y,0);camera.updateProjectionMatrix();
  renderer.render(scene,camera);
 }
 function redraw(){if(!frame)frame=requestAnimationFrame(draw)}
 let start;
 canvas.onpointerdown=e=>{
  start={x:e.clientX,angle};canvas.setPointerCapture(e.pointerId);
 };
 canvas.onpointermove=e=>{
  if(start&&canvas.hasPointerCapture(e.pointerId)){
   angle=start.angle+(e.clientX-start.x)*5/canvas.clientWidth;redraw();
  }
 };
 canvas.onlostpointercapture=()=>{start=null};
 function display(host,id){
  const small=id==='cutter2',ship=DeckShips.byId(id);
  active=pool.get(small)||make(small);
  const gear=Object.fromEntries(['aft','main','fore','rudder'].map(k=>[k,{hp:100}]));
  active.boat.trim({time:2,sail:1,daylight:1,roughness:0,shipId:id,shipMasts:ship.masts,gear});
  angle=small?-.28:.48;high=close=false;
  host.append(canvas);
 }
 return {display,update(colors,view){
  if(close!==(view==='detail')){
   close=view==='detail';
   angle=close?(active.small?-.1:.77):(active.small?-.28:.48);
  }
  high=view==='top';active.paint(colors);redraw();
 }};
}
function create({ports,panel}){
 const $=id=>document.getElementById(id),{patterns,marks,gradients,contrast}=DeckLivery;
 const symbols=Object.entries(marks);
 let preview;
 function render(){
  const content=$('port-content'),{shipId,shipName}=ports.refit();
  const saved=()=>ports.state.paintByShip[shipId];
  let part='hull',mode='base',view='side',draft=DeckPaint.copy(saved()),page=0;
  $('port-title').textContent='船身涂装';
  $('port-subtitle').textContent=shipName;
  $('port-overview').textContent='免费';
  $('port-feedback').textContent='';
  content.innerHTML='<section class="paint-slip"><div class="paint-window"></div>'+
   '<div class="paint-caption"><b></b><button id="paint-view">俯看甲板</button></div></section>'+
   '<section class="paint-controls">'+
    '<div class="paint-zones" role="group" aria-label="涂装部位"></div>'+
    '<div class="paint-modes" role="group" aria-label="涂装样式"></div>'+
    '<div class="paint-sample"><b id="paint-current"></b>'+
     '<label id="paint-first">自选颜色<input id="paint-color" type="color" aria-label="自选颜色"></label>'+
     '<button id="paint-reverse" aria-label="交换渐变两端">⇄</button>'+
     '<label id="paint-last">终点<input id="paint-end" type="color" aria-label="渐变终点"></label>'+
     '<label id="paint-accent">纹样色<input id="paint-ink" type="color" aria-label="花纹与帆图案颜色"></label>'+
     '<button id="paint-plain">无图案</button></div>'+
    '<div class="paint-swatches" role="group" aria-label="涂装样本"></div>'+
    '<div class="paint-pager"><select id="paint-scope" aria-label="帆面图案范围"><option value="lower">各桅下帆</option><option value="main">只印主帆</option><option value="all">全部船帆</option></select><button id="paint-prev" aria-label="上一页帆面图案">‹</button><span></span><button id="paint-next" aria-label="下一页帆面图案">›</button></div>'+
    '<p id="paint-status" role="status"></p>'+
    '<div class="paint-tools"><button id="paint-clear">还原本处</button><button id="paint-reset">还原全船</button><button id="paint-apply">应用涂装</button></div>'+
   '</section>';
  const host=content.querySelector('.paint-window'),rack=content.querySelector('.paint-swatches');
  const controls=content.querySelector('.paint-controls'),pages=content.querySelector('.paint-pager');
  preview??=studio();preview.display(host,shipId);
  const apply=$('paint-apply'),custom=$('paint-color'),end=$('paint-end'),ink=$('paint-ink');
  const scope=$('paint-scope');scope.hidden=shipId==='cutter2';
  scope.value=DeckPaint.expand(draft.sails).scope||'lower';
  scope.onchange=()=>{if(current().mark)edit({scope:scope.value})};
  const current=()=>DeckPaint.expand(draft[part]);
  function edit(changes){
   const v={...current(),...changes};
   for(const key in v)if(!v[key])delete v[key];
   const next=DeckPaint.pack(v);
   if(next)draft[part]=next;else delete draft[part];
   sync();
  }
  function choice(parent,key,value,name,click,chip){
   const b=document.createElement('button');
   b.type='button';b.dataset[key]=value;b.onclick=click;b.title=name;b.setAttribute('aria-label',name);
   if(chip)b.style.setProperty('--sample',chip);else b.textContent=name;
   parent.append(b);return b;
  }
  const zones=Object.entries(DeckPaint.zones).map(([key,name])=>
   choice(content.querySelector('.paint-zones'),'zone',key,name,()=>{
    part=key;view=key==='deck'?'top':'side';
    if(mode==='mark'&&key!=='sails')mode='base';
    show();
   }));
  const modes=[['base','常用色'],['fade','渐变'],['pattern','花纹'],['mark','帆面图案']].map(([key,name])=>
   choice(content.querySelector('.paint-modes'),'mode',key,name,()=>{
    mode=key;
    if(key==='mark'){
     part='sails';view='detail';
     page=Math.max(0,Math.floor(symbols.findIndex(([k])=>k===current().mark)/12));
    }
    show();
   }));
  const fill=(a,b)=>'linear-gradient('+(part==='sails'?'165deg':'105deg')+','+a+','+b+')';
  function fade([name,a,b],i){
   choice(rack,'fade',i,name,()=>edit({base:a,end:b}),fill(a,b));
  }
  function tile(kind,k,title,draw){
   const b=choice(rack,kind,k,title,()=>edit(kind==='mark'&&!scope.hidden?{mark:k,scope:scope.value}:{[kind]:k}), 'linear-gradient(145deg,#24464b,#102329)');
   const g=document.createElement('canvas');g.width=108;g.height=88;g.setAttribute('aria-hidden','true');
   draw(g.getContext('2d'));b.append(g);
  }
  function show(){
   controls.dataset.mode=mode;
   for(const b of modes)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
   $('paint-first').hidden=!['base','fade'].includes(mode);
   $('paint-first').firstChild.textContent=mode==='fade'?'起点':'自选颜色';
   $('paint-last').hidden=$('paint-reverse').hidden=mode!=='fade';
   $('paint-accent').hidden=!['mark','pattern'].includes(mode);
   $('paint-plain').hidden=pages.hidden=mode!=='mark';
   pages.querySelector('span').textContent=(page+1)+' / 3';
   rack.replaceChildren();
   if(mode==='base'){
    choice(rack,'original','1','原色',()=>edit({base:null,end:null}));
    for(const [name,hex] of [...palette,['深海','#081b37']])choice(rack,'dye',hex,name,()=>edit({base:hex,end:null}),hex);
    gradients.slice(0,7).forEach(fade);
   }else if(mode==='fade')gradients.forEach(fade);
   else if(mode==='pattern'){
    choice(rack,'pattern','','无花纹',()=>edit({pattern:null}));
    for(const [k,title]of Object.entries(patterns))tile('pattern',k,title,c=>{
     c.beginPath();c.rect(0,0,108,88);c.clip();
     DeckLivery.decorate(c,k,'#f3d399',108,88,2,1.5);
    });
   }else{
    for(const [k,[name]] of symbols.slice(page*12,page*12+12))tile('mark',k,name,c=>DeckLivery.mark(c,k,'#ffe2a5',54,44,80));
   }
   sync();
  }
  function sync(message){
   const v=current(),name=DeckPaint.zones[part];
   for(const b of zones){
    const k=b.dataset.zone,coat=DeckPaint.expand(draft[k]);
    b.setAttribute('aria-pressed',String(k===part));
    b.style.setProperty('--chip',coat.base||((coat.mark||coat.pattern)?'#e9c37f':'transparent'));
   }
   for(const b of rack.children){
    const d=b.dataset,g=gradients[d.fade];
    const active=d.original?!v.base:d.dye?d.dye===v.base&&!v.end:g?g[1]===v.base&&g[2]===v.end:
      d.pattern!=null?d.pattern===(v.pattern||''):d.mark===v.mark;
    b.setAttribute('aria-pressed',String(active));
   }
   const gradient=gradients.find(([,a,b])=>a===v.base&&b===v.end);
   const label=mode==='pattern'?patterns[v.pattern]||'无花纹':
    mode==='mark'?marks[v.mark]?.[0]||'无图案':
    v.end?gradient?.[0]||'自选渐变':
    palette.find(([,c])=>c===v.base)?.[0]||(v.base==='#081b37'?'深海':v.base?.toUpperCase())||'原色';
   $('paint-current').textContent=mode==='mark'||mode==='fade'?label:name+' · '+label;
   custom.value=v.base||'#23517f';end.value=v.end||'#76dfde';ink.value=v.ink||contrast(v.base);
   $('paint-reverse').disabled=!v.end;
   $('paint-plain').disabled=!v.mark;ink.disabled=!v.pattern&&!v.mark;
   $('paint-clear').disabled=!draft[part];
   $('paint-reset').disabled=!Object.keys(draft).length;
   $('paint-view').textContent=view!=='side'?'查看整船':part==='sails'?'近看帆面':'俯看甲板';
   content.querySelector('.paint-caption b').textContent=shipName+' · 拖动旋转';
   const dirty=Object.keys(DeckPaint.zones).some(k=>{
    const a=DeckPaint.expand(draft[k]),b=DeckPaint.expand(saved()[k]);
    return ['base','end','pattern','ink','mark','scope'].some(f=>a[f]!==b[f]);
   });
   apply.disabled=!dirty||!!ports.paintAccess();
   $('paint-status').textContent=message||(dirty?'预览中，返回将放弃更改。':'免费涂装，仅本船生效，离港保存。');
   preview.update(draft,view);
  }
  custom.oninput=()=>edit({base:custom.value,end:mode==='fade'?end.value:null});
  end.oninput=()=>edit({base:custom.value,end:end.value});
  ink.oninput=()=>edit({ink:ink.value});
  $('paint-plain').onclick=()=>edit({mark:null});
  $('paint-reverse').onclick=()=>edit({base:end.value,end:custom.value});
  $('paint-prev').onclick=()=>{page=(page+2)%3;show()};
  $('paint-next').onclick=()=>{page=(page+1)%3;show()};
  $('paint-view').onclick=()=>{view=view!=='side'?'side':part==='sails'?'detail':'top';sync()};
  $('paint-clear').onclick=()=>{delete draft[part];sync()};
  $('paint-reset').onclick=()=>{draft={};sync()};
  apply.onclick=()=>{
   if(!panel.open||!apply.isConnected||apply.disabled)return;
   const ok=ports.paintShip(shipId,draft);
   sync(ok?'涂装已应用，离港时保存。':ports.state.message);
  };
  show();
 }
 return {render};
}
return {create};
})();
