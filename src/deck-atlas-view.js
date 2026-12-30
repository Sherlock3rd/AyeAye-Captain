/* The chart and every route button live in one scrollable sheet. Only a
   stationary tap on open water can select a free bearing. Panning, zooming
   and inspecting a point in the overview never change the sailing order. */
window.DeckAtlasView=function({map,wrap,buttons,width,height,frame,redraw,water,inspect}){
 const $=id=>document.getElementById(id),sheet=$('map-main'),toggle=$('chart-overview');
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 let overview=false,turned=false,scale=1,stretch=1,manual=false,previous=null,vw=0,vh=0;
 let seaFloor=Infinity,seaShape=1;
 const pointers=new Map();
 let pinch=null,drag=false,suppress=false,touchPoint=null;
 // Reserve screen pixels for the 40 px touch targets and island labels.
 // Allow steep island pairs to fit without shrinking their touch targets.
 const minZoom=()=>Math.max(vw/width,Math.min(seaFloor,Math.max(clamp((vh-58)/330,.48,.78),vh/height)));
 const maxZoom=()=>Math.max(2.9,minZoom()*1.8);
 function local(e){
  const box=wrap.getBoundingClientRect();
  return [e.clientX-box.left-wrap.clientLeft,e.clientY-box.top-wrap.clientTop];
 }
 const middle=()=>[vw/2,vh/2];
 function project([x,y]){
  if(!overview)return [(wrap.scrollLeft+x)/scale,(wrap.scrollTop+y)/(scale*stretch)];
  const dx=(x-vw/2)/scale,dy=(y-vh/2)/scale;
  return inspect([width/2+(turned?-dy:dx),height/2+(turned?dx:dy)/stretch]);
 }
 function measure(){vw=wrap.clientWidth;vh=wrap.clientHeight}
 function place(zoom,[x,y],[u,v]=middle()){
  scale=overview?zoom:clamp(zoom,minZoom(),maxZoom());
  // When showing an entire sea on a tall phone, let its depth occupy
  // the available height without cutting off either shore. The inverse
  // projection above accounts for this same factor on each water tap.
  if(!overview)stretch=Math.max(seaShape,vh/(height*scale));
  sheet.style.width=width*scale+'px';
  sheet.style.height=height*scale*stretch+'px';
  sheet.style.setProperty('--chart-zoom',scale);
  wrap.scrollLeft=overview?0:x*scale-u;
  wrap.scrollTop=overview?0:y*scale*stretch-v;
  $('chart-out').disabled=scale<=minZoom()+.001;
  $('chart-in').disabled=scale>=maxZoom()-.001;
  $('chart-scale').textContent=scale.toFixed(1)+'×';
 }
 function locate(){
  manual=false;
  seaFloor=Infinity;seaShape=stretch=1;
  const {ship,goal,points,adjacent,sea,caption}=frame();
  if(sea){
   // Show both shores even when a job near the entrance is selected.
   // A click anywhere on the water uses precisely this same projection.
   const {x,y,rx,ry}=sea;
   const across=Math.min((vw-28)/(2*rx),(vw-54)/(2*Math.max(1,Math.abs(ship[0]-x),Math.abs(goal[0]-x))));
   const depth=Math.min((vh-22)/(2*ry),(vh-54)/(2*Math.max(1,Math.abs(ship[1]-y),Math.abs(goal[1]-y))));
   // Keep the sea readable on a short landscape screen. Only the chart
   // projection changes, the compass, names and hit targets stay upright.
   const fit=Math.min(across,depth*1.42);
   seaShape=Math.min(1,depth/fit);
   seaFloor=fit;
   place(Math.min(2.45,fit),[x,y]);
   return;
  }
  // Frame the whole leg if possible. On a narrow screen favour the ship
  // and its selected destination over optional stops on nearby branches.
  const box=pts=>{
   const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
   const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
   // At low zoom the CSS targets stop shrinking. Keep the entire 48px
   // island button visible even with the 8-unit offset for its label.
   const fit=Math.min(vw/(r-l+88),vh/(b-t+106),
    (vw-56)/Math.max(1,r-l),(vh-56)/(b-t+16));
   return {center:[(l+r)/2,(t+b)/2+8],fit};
  };
  const desired=clamp(Math.max(vw/660,vh/460),1.13,2.45);
  const region=box([ship,...points,...caption]),leg=box([ship,goal,...caption]),nearby=box([ship,...points,...adjacent,...caption]);
  const main=region.fit>=Math.max(minZoom(),Math.min(.95,desired*.72))?region:leg;
  // Keep a fork together when both branches fit at nearly the same zoom.
  const fit=nearby.fit>=Math.max(minZoom(),Math.min(main.fit,desired)*.83)?nearby:main;
  place(Math.min(desired,fit.fit),fit.center);
 }
 function fit(){
  // In portrait the island chain runs up the long side of the screen.
  // Names and landmarks are kept upright by the chart renderer.
  turned=vh>vw;
  sheet.classList.toggle('turned',turned);
  const along=(turned?vh:vw)/width,across=(turned?vw:vh)/height;
  // Keep the extra height for the branches. The chart preserves the
  // surveyed proportions of the seas independently of these branches.
  stretch=clamp(across/along,1,1.9);
  place(Math.min(along,across),[0,0]);
 }
 function end(){
  if(pointers.size)suppress=true;
  for(const [id,p] of pointers)if(p.owner.hasPointerCapture(id))p.owner.releasePointerCapture(id);
  pointers.clear();drag=false;pinch=null;touchPoint=null;wrap.classList.remove('dragging');
 }
 function mode(full){
  end();overview=full;turned=false;stretch=1;
  sheet.classList.remove('turned');
  map.dataset.view=full?'overview':'leg';
  buttons.inert=full;
  toggle.setAttribute('aria-pressed',String(full));
  toggle.querySelector('span').textContent=full?'返回':'总览';
  toggle.title=full?'返回局部海图':'全屏查看群岛海图';
  toggle.querySelector('path').setAttribute('d',full?'M9 5l-7 7 7 7M2 12h20':'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6');
  if(full)$('chart-hint').textContent='点按海图放大查看';
  measure();
 }
 function switchView(point){
  if(!overview){
   previous={zoom:scale,center:project(middle()),manual};
   mode(true);fit();
  }else{
   mode(false);
   if(point||previous.manual){manual=true;place(previous.zoom,point||previous.center)}
   else locate();
  }
  redraw();
 }
 function resize(){
  if(!map.open||!wrap.clientWidth||vw===wrap.clientWidth&&vh===wrap.clientHeight)return;
  const center=project(middle());
  end();measure();
  if(overview)fit();
  else if(manual)place(scale,center);
  else locate();
  redraw();
 }
 function zoom(factor,at=middle()){
  if(overview)return;
  manual=true;place(scale*factor,project(at),at);redraw();
 }
 toggle.onclick=()=>switchView();
 $('chart-locate').onclick=()=>{locate();redraw()};
 $('chart-in').onclick=()=>zoom(1.22);
 $('chart-out').onclick=()=>zoom(1/1.22);
 wrap.addEventListener('wheel',e=>{
  if(overview||!e.deltaY)return;
  if(pointers.size)suppress=true;
  e.preventDefault();
  const d=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?vh:1);
  zoom(Math.exp(clamp(-d*.0019,-.34,.34)),local(e));
 },{passive:false});
 function pair(){
  const [a,b]=[...pointers.values()].map(p=>p.pos);
  return {length:Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1])),mid:[(a[0]+b[0])/2,(a[1]+b[1])/2]};
 }
 function grab(){
  touchPoint=null;suppress=drag=true;wrap.classList.add('dragging');
 }
 wrap.addEventListener('pointerdown',e=>{
  if(e.button!==0||pointers.size>=2)return;
  if(!pointers.size)suppress=false;
  const pos=local(e),owner=e.target;
  // Chrome may move a synthetic click several pixels towards a nearby
  // button. Keep the original water bearing before that adjustment.
  touchPoint=e.pointerType==='touch'&&owner===sheet?project(pos):null;
  // Capture on the starting button so a stationary tap still selects it.
  owner.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{owner,pos,start:pos,scroll:[wrap.scrollLeft,wrap.scrollTop]});
  if(pointers.size===2){
   grab();const {length,mid}=pair();pinch={length,zoom:scale,point:project(mid)};
  }
 });
 wrap.addEventListener('pointermove',e=>{
  const p=pointers.get(e.pointerId);
  if(!p)return;
  p.pos=local(e);
  const dx=p.pos[0]-p.start[0],dy=p.pos[1]-p.start[1];
  if(!drag&&Math.hypot(dx,dy)<(e.pointerType==='touch'?7:5))return;
  if(!drag)grab();
  if(overview)return;
  manual=true;
  if(pinch){
   const {length,mid}=pair();
   place(pinch.zoom*length/pinch.length,pinch.point,mid);redraw();
  }else{
   wrap.scrollLeft=p.scroll[0]-dx;wrap.scrollTop=p.scroll[1]-dy;
  }
 });
 function release(e){
  if(!pointers.delete(e.pointerId))return;
  if(e.type!=='pointerup')suppress=true;
  pinch=null;
  for(const p of pointers.values()){
   p.start=p.pos;p.scroll=[wrap.scrollLeft,wrap.scrollTop];
  }
  if(!pointers.size){drag=false;wrap.classList.remove('dragging')}
 }
 for(const name of ['pointerup','pointercancel','lostpointercapture'])wrap.addEventListener(name,release);
 wrap.addEventListener('click',e=>{
  const tap=e.detail===1?touchPoint:null;
  touchPoint=null;
  if(e.detail&&suppress){e.preventDefault();e.stopImmediatePropagation();return}
  if(!overview){
   // Pointer capture keeps button presses on the original button. Only
   // the exposed sea on the sheet may originate a free-navigation order.
   if(e.target===sheet&&e.detail===1&&!e.button&&!pointers.size)water(tap||project(local(e)));
   return;
  }
  e.preventDefault();e.stopImmediatePropagation();
  const p=tap||project(local(e));
  if(p[0]>=0&&p[0]<=width&&p[1]>=0&&p[1]<=height)switchView(p);
 },true);
 map.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||overview)return;
  const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(delta){manual=true;wrap.scrollBy(delta[0]*72,delta[1]*72)}
  else if(e.key==='+'||e.key==='=')zoom(1.22);
  else if(e.key==='-')zoom(1/1.22);
  else if(e.key==='Home'){locate();redraw()}
  else return;
  e.preventDefault();
 });
 new ResizeObserver(resize).observe(wrap);
 window.addEventListener('blur',end);
 map.addEventListener('close',()=>{if(!map.open)end()});
 return {
  get overview(){return overview},get turned(){return turned},get scale(){return scale},get stretch(){return stretch},
  get floor(){return minZoom()*Math.min(1,stretch)},get moving(){return drag},
  visible(x,y,w,h){
   if(overview)return true;
   const dx=x*scale-wrap.scrollLeft,dy=y*scale*stretch-wrap.scrollTop;
   return dx>=w*scale&&dx<=vw-w*scale&&dy>=h*scale&&dy<=vh-h*scale;
  },
  open(){mode(false);locate()}
 };
};
