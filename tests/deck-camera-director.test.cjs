const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),THREE=require('../vendor/three.min.js');
const context={window:{},THREE};vm.runInNewContext(fs.readFileSync(require.resolve('../src/deck-camera-director.js'),'utf8'),context);
function fixture(){const camera=new THREE.OrthographicCamera(-50,70,60,-40,.1,9000),director=context.window.DeckCameraDirector(camera);camera.position.set(0,0,1000);camera.userData.focusDistance=1000;return {camera,director};}
test('camera transition preserves its focal point and full asymmetric frustum, including interrupted transitions',()=>{
 const {camera:c,director:d}=fixture();d.commit('ship',.016);
 const previous=c.matrixWorld.elements.slice();c.position.set(1000,0,0);c.lookAt(0,0,0);c.left=-100;c.right=80;c.top=90;c.bottom=-70;
 d.commit('section',0);assert.deepEqual(c.matrixWorld.elements,previous);
 const goal=()=>{c.position.set(1000,0,0);c.lookAt(0,0,0);c.userData.focusDistance=1000;c.left=-100;c.right=80;c.top=90;c.bottom=-70;};
 for(let i=0;i<8;i++){goal();d.commit('section',.1);const focus=c.position.clone().add(new THREE.Vector3(0,0,-1000).applyQuaternion(c.quaternion));assert.ok(focus.length()<1e-8);assert.ok(c.projectionMatrix.elements.every(Number.isFinite));}
 assert.equal(c.left,-100);assert.equal(c.right,80);assert.equal(c.top,90);assert.equal(c.bottom,-70);
 const from=c.matrixWorld.elements.slice();c.position.set(0,1000,0);c.lookAt(0,0,0);d.commit('cut',0);assert.deepEqual(c.matrixWorld.elements,from);
 c.position.set(400,500,600);d.commit('ship',0);assert.deepEqual(c.matrixWorld.elements,from);
});
test('dialogue opening, multiple renders and closing do not jump the camera',()=>{
 const {camera:c,director:d}=fixture();d.commit('harbor:a',.1);const from=c.matrixWorld.elements.slice();
 for(let i=0;i<5;i++){c.position.set(100,100,100);d.commit('harbor:a',.1,{modal:true,harbor:true});assert.deepEqual(c.matrixWorld.elements,from);}
 c.position.set(100,100,100);d.commit('harbor:a',0,{harbor:true});assert.deepEqual(c.matrixWorld.elements,from);
});
