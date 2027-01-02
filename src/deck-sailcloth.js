/* Shared sail panels. The fixed head, moving foot and braces use yard space. */
window.DeckSailcloth=(()=>{
'use strict';
const T=THREE,patterns=new Map();
const palettes={
 flax:['#f3cf91','#ffdfac','#a05a32','#763c29','#bd4e2e'],
 black:['#233040','#394554','#151e2c','#b98854','#d5bf92'],
 drowned:['#48334e','#735678','#36263e','#cc9356','#f3ddb4'],
 scarlet:['#a72928','#bf3930','#611e29','#efb254','#ffebbc']
};
function linen(style,stamp){
 const key=style+stamp;
 if(patterns.has(key))return patterns.get(key);
 const [shadow,light,hem,thread,ink]=palettes[style];
 const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
 const c=canvas.getContext('2d');
 let seed=1701;
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const path=(points,stroke,width,fill)=>{
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  if(fill){c.closePath();c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
 };
 const ring=(r,color,w)=>{c.beginPath();c.arc(256,254,r,0,Math.PI*2);c.strokeStyle=color;c.lineWidth=w;c.stroke()};
 c.fillStyle=light;c.fillRect(0,0,512,512);
 for(let i=0;i<8;i++){
  const x=i*64;
  c.globalAlpha=i%2?.61:.32;c.fillStyle=shadow;c.fillRect(x,0,64,512);
  c.globalAlpha=.36;c.fillStyle=hem;c.fillRect(x,0,4,512);
  c.globalAlpha=.52;c.fillStyle=light;c.fillRect(x+4,0,3,512);
  c.globalAlpha=.36;c.fillStyle=thread;
  for(let y=12;y<500;y+=10)c.fillRect(x+1,y,1.8,4);
 }
 c.globalAlpha=1;
 for(const x of [0,512])for(const y of [0,512]){
  const u=x?-1:1,v=y?-1:1;
  path([[x,y],[x+60*u,y],[x,y+68*v]],null,0,hem);
  path([[x+12*u,y+16*v],[x+25*u,y+16*v],[x+12*u,y+32*v]],null,0,light);
 }
 for(const [d,w,color]of [[4,9,hem],[14,3,thread],[21,2,hem]]){
  c.strokeStyle=color;c.lineWidth=w;c.strokeRect(d,d,512-2*d,512-2*d);
 }
 if(stamp==='rose'){
  c.globalAlpha=.84;
  ring(84,ink,8);ring(73,ink,2.7);ring(93,hem,2);
  c.save();c.translate(256,254);
  for(let j=0;j<16;j++){
   const r=j%4===0?126:j%2===0?88:63,b=j%4===0?21:j%2===0?15:9;
   path([[0,-r],[-b,0],[b,0]],thread,2,ink);
   path([[0,-r],[b,0],[0,-9]],null,0,'#ffdf9d');
   if(j%2)path([[0,-101],[-6,-94],[0,-87],[6,-94]],null,0,ink);
   c.rotate(Math.PI/8);
  }
  c.restore();ring(21,ink,10);ring(12,light,10);ring(6,thread,12);
  c.save();c.translate(92,394);c.rotate(-.17);c.fillStyle='#d89a5c';c.fillRect(-22,-20,44,40);
  c.strokeStyle=thread;c.lineWidth=2;c.setLineDash([4,4]);c.strokeRect(-19,-17,38,34);c.restore();
 }else if(stamp==='chevron'){
  for(const y of [162,245])path([[92,y],[256,y+103],[420,y]],ink,32);
 }
 c.globalAlpha=.56;
 for(const y of [124,384]){
  path([[10,y],[502,y]],hem,3);
  for(let x=32;x<500;x+=64){
   c.fillStyle=thread;c.fillRect(x-3,y-4,6,8);
   path([[x,y],[x-3,y+16],[x+1,y+20]],hem,2);
  }
 }
 for(let j=0;j<16000;j++){
  c.globalAlpha=random()*.16;c.fillStyle=j%2?'#fff5cd':'#713b26';
  c.fillRect(random()*512,random()*512,random()*4+.8,random()*2+.6);
 }
 if(style==='drowned')DeckSkeletonView.linen(c,stamp);
 const map=new T.CanvasTexture(canvas);
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;patterns.set(key,map);return map;
}
function create(yard,{style='flax',stamp='',lug=false,jib=false,width,height,slant=0,seed=0}){
 const geo=new T.PlaneGeometry(1,1,lug||jib?28:16,lug?22:12);
 const uniforms={
  shipDye:{value:new T.Color(0xffffff)},shipPrint:{value:null},hasPrint:{value:0},linen:{value:linen(style,stamp)},size:{value:new T.Vector2(width,height)},slant:{value:slant},
  reach:{value:1},power:{value:1},sun:{value:1},gust:{value:0},time:{value:seed},lug:{value:lug?1:0}
 };
 if(lug&&stamp){
  uniforms.originalLinen={value:uniforms.linen.value};
  uniforms.blankLinen={value:linen(style,'')};
 }
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms,vertexShader:`
  uniform vec2 size;
  uniform float slant,reach,power,sun,gust,time,lug;
  varying vec2 weave;
  varying float shadow;
  void main(){
   weave=uv;
   float f=1.-uv.y, x=2.*uv.x-1.;
   float span=size.x*.5*x*(1.+f*reach*mix(-.12,.08,lug));
   float twist=sin(f*3.14159265);
   float folds=sin(33.*uv.x+f*2.+time*.45)*.56+sin(50.2655*uv.x)*.44;
   float flutter=sin(5.*time+x*4.+f*5.)+.55*sin(8.*time+x*8.);
   float wave=twist*(size.y*power*(.18-.07*x*x)+(1.+gust*2.)*flutter+folds*1.4);
   float gather=(1.-reach)*(1.45*sin(42.*f+4.*x)+folds);
   float belly=reach*wave+gather;
   float drop=slant*x-f*size.y*reach;
   drop+=twist*(folds+.65*flutter*gust)+f*(1.-x*x)*reach*(1.-lug)*2.8;
   vec3 p=mix(vec3(belly,drop,span),vec3(span,drop,belly),lug);
   shadow=(.22+.78*sun)*(.95+.10*twist+.064*folds-.14*f-.11*x*x+.035*flutter*gust);
   vec3 normalLug=normalize(mat3(modelMatrix)*vec3(.16*x,.54*cos(f*3.14159265)*power*reach,1.));
   float incidence=dot(normalLug,normalize(vec3(-.49,1.,.62)));
   shadow*=mix(1.,.68+.28*smoothstep(0.,.16,f)+.16*twist-.13*x*x+.18*incidence,lug);
   ${jib?`
   // The headstay fixes the entire leading edge. Gather the clew up to
   // that edge and let the leech flutter between its two attachments.
   float free=1.-uv.x;
   float chord=free*f*reach;
   p=vec3(size.x*(uv.x+.095*chord),-size.y*(.756*uv.x+chord),
          free*belly+sin(uv.x*3.14159265)*f*reach*(4.+2.*gust*flutter));
   shadow*=.88+.12*twist+.05*folds;
   `:''}
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`,fragmentShader:`
  uniform sampler2D linen,shipPrint;
  uniform float hasPrint;
  uniform vec3 shipDye;
  varying vec2 weave;
  varying float shadow;
  void main(){
   vec4 fabric=texture2D(linen,weave);
   ${style==='drowned'?'if(fabric.a<.48)discard;':''}
   vec3 ink=fabric.rgb*shipDye;
   if(hasPrint>.5){
    vec4 coat=texture2D(shipPrint,vec2(weave.x,1.-weave.y));
    float edge=min(min(weave.x,1.-weave.x),min(weave.y,1.-weave.y));
    ink=mix(ink,coat.rgb*(.78+.22*fabric.r),coat.a*smoothstep(.035,.065,edge));
   }
   gl_FragColor=vec4(ink*shadow,1.);
   #include <colorspace_fragment>
  }`});
 const cloth=new T.Mesh(geo,mat);cloth.name=lug?'Cutter · compass lug':'Raider · '+style+(jib?' jib':' canvas');
 cloth.frustumCulled=false;yard.add(cloth);
 function trim(s,open=1){
  uniforms.time.value=s.time+(s.seaTimeOffset||0)+seed;
  uniforms.gust.value=s.roughness||0;
  uniforms.sun.value=s.daylight??1;
  uniforms.power.value=.34+.66*(s.wind?.load??1);
  const reach=uniforms.reach.value=.054+.946*Math.pow(Math.max(0,Math.min(1,open)),.73);
  return height*reach;
 }
 return {cloth,trim};
}
return {create};
})();
