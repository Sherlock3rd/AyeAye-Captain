// Install before the title screen. Cancel only native long-press actions:
// pointer capture, scrolling, pinch and game clicks must still reach the UI.
(()=>{
 'use strict';
 const touchScreen=navigator.maxTouchPoints>0||matchMedia('(any-pointer:coarse)').matches;
 function guard(e){
  // Older WebViews emit a plain MouseEvent or Event for a finger hold.
  const touch=e.pointerType==='touch'||e.pointerType==='pen'||
   (e.sourceCapabilities?.firesTouchEvents??touchScreen);
  if(!touch||!e.cancelable)return;
  const target=e.target.nodeType===Node.TEXT_NODE?e.target.parentElement:e.target;
  if(target.isContentEditable||target.closest?.('input,textarea,select'))return;
  e.preventDefault();
 }
 for(const type of ['contextmenu','selectstart','dragstart']){
  document.addEventListener(type,guard,true);
 }
})();
