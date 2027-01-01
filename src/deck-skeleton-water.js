/* Water displaced by a whole brig. Distances are in model units, so the
   moving hollow, the two pressure fronts and their trailing waves can be
   evaluated in the original sea frame, even if the player changes course. */
(function(root){
'use strict';
const W=root.DeckWaves||(typeof require==='function'&&require('./deck-waves.js'));
const K=root.DeckSkeleton||(typeof require==='function'&&require('./deck-skeleton.js'));
const {min,max,abs,sqrt,sin,cos,fround}=Math;
const lifetime=K.land+4.6;
const smooth=x=>(x=min(1,max(0,x)),x*x*(3-2*x));
// Compact pressure profile. Its first derivative vanishes at the ends,
// where the moving patch meets the undisturbed ocean.
function bell(x){
 const a=1-x*x*.125;
 if(a<=0)return 0;
 const b=a*a,c=b*b;
 return c*c;
}
const active=new WeakMap();

// All time-dependent factors except the bow/keel delay are evaluated
// once per front. Sharing them keeps spray and the sea in the same phase.
function pulse(t,hit,run){
 const at=hit?K.land:K.launch,a=t-at;
 if(a< (hit?-.42:-K.launch)||a>=4.6)return null;
 const u=max(0,a+(hit?.24:.28));
 const fade=smooth(u/.48)*(1-smooth((u-1.04)/3.52));
 const draw=hit?smooth((a+.41)/.57)*(1-smooth((a-.12)/.85)):
  smooth((a+1.72)/1.15)*(1-smooth((a-.36)/1.12));
 const width=(hit?76:103+12*smooth((a+1.55)/1.3))*(1-.33*smooth((a-.05)/1.12));
 const k=a-.28;
 const front=(hit?55:76)+u*((hit?101:89)-u*5.3);
 const width2=18+6.1*u;
 // A longer, lower wave travels out ahead of the breaking crest.
 const swell=10*smooth((u-.23)/.97)*(1-smooth((u-3.13)/1.42));
 const surge=75+u*130;
 return {cx:run*min(t,at),at,hit,draw,width,a,u,
  length:91*(1-smooth((a-.5)/4)),front,width2,
  spread:1/(.99+.31*u),crest:fade,tail:smooth((u-.35)/.88),
  radius:max(195,front+3.5*width2,swell>0?surge+144:0),
  surge,swell,foam:.37*bell((k-1.04)/.66),
  refill:(hit?.84:1)*(15*bell((k-1.09)/.53)-7*bell((k-1.9)/.53)),
  returnAt:max(0,86-79*k),returnWidth:24+15*max(0,k)};
}
function pressure(o,east,z,out){
 const x=east-o.cx,X=abs(x),Z=abs(z);
 if(Z>o.radius||X>o.radius+130)return;
 const end=max(0,X-o.length);
 const r0=sqrt(z*z+.83*end*end+.092*x*x);
 if(r0>o.radius)return;
 // More water is expelled broadside. The short ends of the pressure
 // front are weaker and slower. No perfect circle around a moving ship.
 const beam=z*z/(z*z+.23*x*x+120);
 const rough=sin(.028*x+.021*z+o.at*2.5)+.47*sin(.059*z-.047*x+o.at)+.33*cos(.093*x+.017*z);
 const r=r0+rough*smooth(r0/76)*5.8;
 const shoulder=.46+.54*beam;
 let h=0,froth=0;
 if(o.draw>0&&r<o.width+64){
  const bowl=(1-smooth((r/o.width-.19)/.88))*o.draw;
  const edge=bell((r-o.width)/(o.hit?19:23))*o.draw;
  h-=(o.hit?32:56)*bowl;
  h+=(o.hit?11:23)*edge*(.93+.12*rough)*(.67+.33*beam);
  froth+=edge*(.27+.30*beam);
 }
 if(o.crest>0&&r<o.front+3.15*o.width2){
  // Phase lead along the keel switches sign on re-entry.
  const advance=min(1,max(-1,x/164))*(o.hit?-9:14);
  const d=(r-o.front-advance-(beam-.45)*min(30,13*o.u))/o.width2;
  const ridge=bell(d*(d<0?.79:1.19));
  const wake=bell((d+2.08)*.78),echo=bell((d+3.96)*.92);
  const tail=o.tail*smooth((r-14)/58);
  const power=(o.hit?44:32)*o.crest*o.spread*shoulder;
  h+=power*((.94+.13*rough)*ridge+tail*(.39*echo-.52*wake));
  froth+=o.crest*o.spread*shoulder*(ridge+.38*echo*tail)*(.91+.21*rough);
 }
 if(o.swell>0){
  const d=(r-o.surge)/40;
  h+=o.swell*shoulder*(bell(d)-.59*bell((d+1.72)*.88));
  froth+=o.swell*.018*beam*bell(d);
 }
 if(o.refill!==0&&r<215){
  const slosh=bell((r-o.returnAt)/o.returnWidth);
  h+=o.refill*slosh;
  froth+=o.foam*slosh;
 }
 out[0]+=h;
 out[1]+=froth;
}
function sample(x,z,t,run,out=[0,0]){
 out[0]=out[1]=0;
 if(t<=0||t>=lifetime)return out;
 const start=pulse(t,false,run),hit=pulse(t,true,run);
 if(start)pressure(start,x,z,out);
 if(hit)pressure(hit,x,z,out);
 return out;
}
function refine(arr){
 const axis=[arr[0]];
 for(let j=1;j<arr.length;j++){
  const a=arr[j-1],b=arr[j],edge=abs(a+b)/2;
  const n=edge<850?Math.ceil((b-a)/11):edge<1110?Math.ceil((b-a)/18):1;
  for(let k=1;k<n;k++)axis.push(fround(a+(b-a)*(k/n)));
  axis.push(b);
 }
 return axis;
}
function cell(axis,n){
 let a=0,b=axis.length-1;
 while(a+1<b){const m=(a+b)>>1;if(n<axis[m])b=m;else a=m}
 return a;
}
// Keep the resting sea's sampling vertices. Only the brief displacement
// uses a finer mesh, with the same spectrum, coastline and depth buffer.
function waterGrid(T){
 const xs=refine(W.xs),zs=refine(W.zs),width=xs.length;
 const grid=new T.BufferGeometry(),index=new Uint32Array((width-1)*(zs.length-1)*6);
 const points=new T.BufferAttribute(new Float32Array(width*zs.length*3),3);
 grid.setAttribute('position',points);
 for(let j=1,n=0;j<zs.length;j++)for(let i=1;i<width;i++){
  const b=j*width+i-1,a=b-width;
  index[n++]=a;index[n++]=b;index[n++]=a+1;
  index[n++]=b;index[n++]=b+1;index[n++]=a+1;
 }
 grid.setIndex(new T.BufferAttribute(index,1));
 const gains=new T.BufferAttribute(new Float32Array(points.count*4),4);
 const wave=new T.BufferAttribute(new Float32Array(points.count*4),4);
 wave.setUsage(T.DynamicDrawUsage);
 for(let i=0;i<points.count;i++){
  const x=xs[i%width],z=zs[Math.floor(i/width)];
  const g=W.filter(x,z);
  points.setXY(i,x,-z);gains.setXYZW(i,g[0],g[1],g[2],g[3]);
 }
 grid.setAttribute('spectralGain',gains);
 grid.setAttribute('breach',wave);
 return {grid,xs,zs,width,wave};
}
function addWake(mesh,origin,age,run,bounds){
 const {xs,zs,width,wave}=mesh,field=wave.array;
 const c=origin.z,s=origin.w,x0=origin.x-310,z0=origin.y;
 const first=pulse(age,false,run),hit=pulse(age,true,run);
 const main=first||hit;
 const cx=x0+c*main.cx,cz=z0+s*main.cx;
 const front=max(main.radius,hit?hit.radius+abs(hit.cx-main.cx):0);
 const boundX=front+abs(c)*122+24,boundZ=front+abs(s)*122+24;
 const x1=max(1,cell(xs,cx-boundX)),x2=min(width-2,cell(xs,cx+boundX)+1);
 const z1=max(1,cell(zs,cz-boundZ)),z2=min(zs.length-2,cell(zs,cz+boundZ)+1);
 const out=[0,0];
 bounds.left=min(bounds.left,x1);bounds.right=max(bounds.right,x2);
 bounds.top=min(bounds.top,z1);bounds.bottom=max(bounds.bottom,z2);
 for(let j=z1;j<=z2;j++){
  const z=zs[j]-z0;
  for(let i=x1,n=(j*width+i)*4;i<=x2;i++,n+=4){
   const x=xs[i]-x0;
   const along=c*x+s*z,across=c*z-s*x;
   out[0]=out[1]=0;
   if(first)pressure(first,along,across,out);
   if(hit)pressure(hit,along,across,out);
   field[n]+=out[0];field[n+3]+=out[1];
  }
 }
}
function upload(mesh,{left:x1,right:x2,top:z1,bottom:z2}){
 const {xs,zs,width,wave}=mesh,field=wave.array;
 const row=width*4;
 for(let j=z1;j<=z2;j++){
  const dz=1/(zs[j+1]-zs[j-1]);
  for(let i=x1,n=(j*width+i)*4;i<=x2;i++,n+=4){
   field[n+1]=(field[n+4]-field[n-4])/(xs[i+1]-xs[i-1]);
   field[n+2]=(field[n+row]-field[n-row])*dz;
  }
 }
 const from=min(z1,mesh.z1??z1),to=max(z2,mesh.z2??z2);
 wave.clearUpdateRanges();
 wave.addUpdateRange(from*row,(to-from+1)*row);
 mesh.z1=z1;mesh.z2=z2;
 wave.needsUpdate=true;
}
function create(T,water){
 const original=water.geometry;
 original.setAttribute('breach',new T.BufferAttribute(new Int8Array(original.attributes.position.count*4),4));
 let mesh;
 return function draw(s,origin,time,count=1){
  const many=Array.isArray(origin);
  if(!count||(!many&&(time.x<0||time.x>=lifetime))){
   water.geometry=original;active.delete(s);return;
  }
  if(!mesh)mesh=waterGrid(T);
  const bounds={left:mesh.width,top:mesh.zs.length,right:0,bottom:0};
  mesh.wave.array.fill(0);
  for(let i=0;i<count;i++){
   const t=many?time[i]:time;
   if(t.x>=0&&t.x<lifetime)addWake(mesh,many?origin[i]:origin,t.x,t.y,bounds);
  }
  if(!bounds.bottom){water.geometry=original;active.delete(s);return}
  // Add all heights first. Foam and normals belong to the combined
  // water surface, independent of which enemy the captain selected.
  upload(mesh,bounds);
  water.geometry=mesh.grid;
  active.set(s,mesh);
 };
}
// Bilinear sampling would miss sharp ridges. Use the same diagonal as
// PlaneGeometry. Foam and dripping water terminate on the moving triangles.
function surface(s,x,z,base=W.surface){
 const mesh=active.get(s);
 if(!mesh)return base(s,x,z);
 const {xs,zs,width,wave}=mesh;
 x-=310;
 const i=cell(xs,x),j=cell(zs,z);
 const u=(x-xs[i])/(xs[i+1]-xs[i]),v=(z-zs[j])/(zs[j+1]-zs[j]);
 const height=(i,j)=>W.sample(s,xs[i],zs[j])+wave.getX(j*width+i);
 return W.mean+(u+v<=1?
  height(i,j)*(1-u-v)+height(i+1,j)*u+height(i,j+1)*v:
  height(i+1,j+1)*(u+v-1)+height(i+1,j)*(1-v)+height(i,j+1)*(1-u));
}
const api={create,surface,sample,lifetime};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.DeckSkeletonWater=api;
})(typeof window==='undefined'?globalThis:window);
