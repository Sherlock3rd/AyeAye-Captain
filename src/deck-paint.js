/* Paint belongs to a permanent ship, just like its upgrades. Empty zones use
   the authored pixels. Never multiply an already tinted pixel a second time. */
(function(root){
'use strict';
const zones={hull:'船体',trim:'舷边',deck:'甲板',masts:'桅杆',sails:'船帆'};
const art=root.DeckLivery||(typeof require==='function'&&require('./deck-livery.js'));
const hex=v=>typeof v==='string'&&/^#[a-fA-F0-9]{6}$/.test(v);
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
function validCoat(zone,v){
 if(hex(v))return true;
 if(!record(v)||(!v.end&&!v.pattern&&!v.mark))return false;
 if(v.end&&!v.base||v.ink&&!v.pattern&&!v.mark)return false;
 if('scope' in v&&(!v.mark||!['main','lower','all'].includes(v.scope)))return false;
 return Object.entries(v).every(([k,s])=>typeof s==='string'&&(
  k==='pattern'?Object.hasOwn(art.patterns,s):
  k==='mark'?zone==='sails'&&Object.hasOwn(art.marks,s):
  k==='scope'?!!v.mark:
  ['base','end','ink'].includes(k)&&hex(s)));
}
const valid=book=>record(book)&&Object.entries(book).every(([key,v])=>Object.hasOwn(zones,key)&&validCoat(key,v));
const expand=v=>hex(v)?{base:v}:{...v};
function pack(v){
 const coat={...v};
 if(!coat.mark)delete coat.scope;
 if(!coat.mark&&!coat.pattern)delete coat.ink;
 if(!coat.mark&&!coat.pattern&&!coat.end)return coat.base;
 return coat;
}
function copy(book){return Object.fromEntries(Object.entries(book).map(([key,v])=>[key,record(v)?{...v}:v]))}
function normalize(state,ships){
 const book=state.paintByShip;
 // A bad optional paint entry must not cost the player an entire voyage.
 state.paintByShip=Object.fromEntries(ships.map(({id})=>[id,valid(book?.[id])?copy(book[id]):{}]));
}
function surfaceMap(width,height){
 const canvas=document.createElement('canvas');
 canvas.width=width;canvas.height=height;
 const map=new THREE.CanvasTexture(canvas);
 map.flipY=false;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
 return map;
}
const wood=['hull','trim','deck','masts'];
// One extra attribute only on painted batches. The physical planks stay
// intact, so long runs can carry uninterrupted waves across their faces.
function mapBoards(batch,atlas,small){
 const {mesh,shade}=batch;
 const raw=mesh.material,material=mesh.material=raw.clone();
 material.clippingPlanes=raw.clippingPlanes;
 const key=raw.customProgramCacheKey();
 material.customProgramCacheKey=()=>key+'|ship-coat-1';
 const tags=new Float32Array(mesh.instanceMatrix.count*2);
 for(const [zone,indices] of Object.entries(mesh.paintSlots))for(const i of indices){
  tags[i*2]=wood.indexOf(zone)+1;tags[i*2+1]=shade[i];
 }
 mesh.geometry=mesh.geometry.clone();
 mesh.geometry.setAttribute('coatTag',new THREE.InstancedBufferAttribute(tags,2));
 const height=Math.max(1,...(mesh.paintSlots.masts||[]).map(i=>{
  const m=mesh.instanceMatrix.array;return m[16*i+13]+.5*m[16*i+5];
 }));
 const span=new THREE.Vector4(small?206:76,small?214:470,small?72:118,height);
 material.onBeforeCompile=(shader,renderer)=>{
  raw.onBeforeCompile.call(material,shader,renderer);
  shader.uniforms.shipFinish={value:atlas};
  shader.uniforms.coatSpan={value:span};
  shader.vertexShader='attribute vec2 coatTag;\nuniform vec4 coatSpan;\nvarying vec4 finishUV;\n'+
   shader.vertexShader.replace('#include <begin_vertex>',[
    '#include <begin_vertex>',
    'vec3 shipP=(instanceMatrix*vec4(position,1.)).xyz;',
    'float zone=coatTag.x;',
    'vec2 patchUV=vec2((shipP.x-coatSpan.x)/coatSpan.y, -shipP.y/32.);',
    'if(zone==2.) patchUV.y=-shipP.y*.125;',
    'if(zone==3.) patchUV.y=.5+shipP.z/coatSpan.z;',
    'if(zone==4.) patchUV=vec2(shipP.y/coatSpan.w,.5+position.z);',
    'finishUV=vec4(patchUV,coatTag);'
   ].join('\n'));
  shader.fragmentShader='uniform sampler2D shipFinish;\nvarying vec4 finishUV;\n'+
   shader.fragmentShader.replace('#include <color_fragment>',[
    '#include <color_fragment>',
    'if(finishUV.z>.5){',
    ' float t=finishUV.z<2.5?fract(finishUV.y):clamp(finishUV.y,0.,1.);',
    ' vec2 tile=vec2(clamp(finishUV.x,.001,.999), (finishUV.z-1.+.012+.976*t)*.25);',
    ' vec4 paint=texture2D(shipFinish,tile);',
    ' diffuseColor.rgb=mix(diffuseColor.rgb,paint.rgb*finishUV.w,paint.a);',
    '}'
   ].join('\n'));
 };
}
// Damage re-cuts a plank into multiple pieces. Map the surviving pieces to
// their source tag and leave new charred edges and patches unpainted.
function remap(source,mesh,indices){
 const tag=source.geometry.getAttribute('coatTag');
 if(!tag)return;
 const next=new Float32Array(2*indices.length);
 indices.forEach((id,i)=>{if(id>=0){next[2*i]=tag.getX(id);next[2*i+1]=tag.getY(id)}});
 const g=mesh.geometry=source.geometry.clone();
 g.setAttribute('coatTag',new THREE.InstancedBufferAttribute(next,2));
 mesh.addEventListener('dispose',()=>g.dispose());
}
function bind(model){
 const records=[],cloth=[];
 const small=!!model.userData.cutter;
 let atlas,print,background;
 model.traverse(mesh=>{
  if(mesh.paintSlots){
   const original=mesh.instanceColor.array.slice();
   const shade=new Float32Array(mesh.instanceMatrix.count);
   for(const [zone,indices] of Object.entries(mesh.paintSlots)){
    const base={hull:.28,masts:.25,trim:.63,deck:.51}[zone];
    for(const i of indices){
     const j=3*i;
     shade[i]=Math.min(1.4,Math.sqrt(Math.max(original[j],original[j+1],original[j+2])/base));
    }
   }
   records.push({mesh,original,shade});
  }
  const uniforms=mesh.material?.uniforms;
  if(uniforms?.shipDye)cloth.push(uniforms);
 });
 const signature=colors=>JSON.stringify(Object.keys(zones).map(k=>colors[k]));
 let previous=signature({});
 return colors=>{
  const next=signature(colors);
  if(next===previous)return false;
  previous=next;
  const inks={};
  for(const [zone,v] of Object.entries(colors)){
   const {base}=expand(v);if(base)inks[zone]=new THREE.Color(base);
  }
  if(!atlas&&wood.some(z=>record(colors[z]))){
   atlas=surfaceMap(1024,1024);
   for(const batch of records)mapBoards(batch,atlas,small);
  }
  if(atlas){
   const c=atlas.image.getContext('2d');
   c.clearRect(0,0,1024,1024);
   wood.forEach((z,i)=>{
    if(!record(colors[z]))return;
    c.save();c.translate(0,256*i);art.draw(c,z,colors[z],1024,256);c.restore();
   });
   atlas.needsUpdate=true;
  }
  for(const {mesh,original,shade} of records){
   const array=mesh.instanceColor.array;
   for(const [zone,indices] of Object.entries(mesh.paintSlots)){
    const ink=inks[zone];
    for(const i of indices){
     const offset=i*3,r=original[offset],g=original[offset+1],b=original[offset+2];
     // Keep the plank-to-plank shading and the darker seams under the paint.
     const gain=shade[i];
     array[offset]=ink?ink.r*gain:r;
     array[offset+1]=ink?ink.g*gain:g;
     array[offset+2]=ink?ink.b*gain:b;
    }
   }
   mesh.instanceColor.needsUpdate=true;
  }
  const sails=expand(colors.sails),decorated=record(colors.sails);
  const limited=sails.mark&&!small&&sails.scope!=='all';
  const undercoat=limited&&(sails.end||sails.pattern);
  if(decorated){
   print??=surfaceMap(small?512:1024,512);
   const c=print.image.getContext('2d'),{width,height}=c.canvas;
   c.clearRect(0,0,width,height);art.draw(c,'sails',colors.sails,width,height);
   print.needsUpdate=true;
   if(undercoat){
    background??=surfaceMap(width,height);
    const base=background.image.getContext('2d');
    base.clearRect(0,0,width,height);
    art.draw(base,'sails',{...sails,mark:null},width,height);background.needsUpdate=true;
   }
  }
  for(const u of cloth){
   const yard=u.anchor?.value;
   const stamped=sails.mark&&(!limited||(sails.scope==='main'?yard?.z===160:yard?.w>=50));
   u.shipDye.value.set(inks.sails||0xffffff);
   u.shipPrint.value=limited&&!stamped?(undercoat?background:null):decorated?print:null;
   u.hasPrint.value=stamped?2:u.shipPrint.value?1:0;
   if(u.originalLinen)u.linen.value=colors.sails?.mark?u.blankLinen.value:u.originalLinen.value;
  }
  return true;
 };
}
const api={zones,normalize,valid,bind,copy,pack,expand,remap};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeckPaint=api;
})(typeof window==='undefined'?globalThis:window);
