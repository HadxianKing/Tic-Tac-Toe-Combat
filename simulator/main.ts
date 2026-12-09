import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {createLab,boundedInput} from './core';
import {cameraFit} from './gait';
import {stickVector} from './actions';
import {combatAzimuth,smoothAzimuth,cameraDirection,screenMovement} from './camera';
const $=(id:string)=>document.getElementById(id) as any;
const scene=new T.Scene();scene.background=new T.Color(0x202c39);
const camera=new T.PerspectiveCamera(48,1,.05,50);camera.position.set(4,2.9,5.5);
const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));$('view').append(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,.95,0);controls.enableDamping=true;controls.minDistance=2.5;controls.maxDistance=24;controls.maxPolarAngle=Math.PI*.46;controls.minPolarAngle=Math.PI*.20;controls.enabled=false;controls.enablePan=false;
scene.add(new T.HemisphereLight(0xffffff,0x657584,2.2));const light=new T.DirectionalLight(0xffffff,2);light.position.set(3,5,4);scene.add(light);
scene.add(new T.GridHelper(12,24,0x8da4b9,0x45586c));const floor=new T.Mesh(new T.PlaneGeometry(12,12),new T.MeshStandardMaterial({color:0x283746}));floor.rotation.x=-Math.PI/2;floor.position.y=-.015;scene.add(floor);
let orbit=false,mode:'follow'|'fixed'|'orbit'='follow',azimuth=0;
function setCameraMode(next:'follow'|'fixed'|'orbit'){
 mode=next;orbit=next==='orbit';controls.enabled=orbit;$('camera').textContent=next==='follow'?'Camera: follow':next==='fixed'?'Camera: fixed':'Camera: orbit';
 if(!orbit)fitCamera(0,true);
}
function fitCamera(dt=0,snap=false){if(!lab)return;const f=cameraFit(lab.bodyPoints(),camera.aspect,camera.fov);
 const target=mode==='follow'?combatAzimuth(lab.position(0),lab.position(1),azimuth):0;
 azimuth=snap?target:smoothAzimuth(azimuth,target,dt);
 controls.target.copy(f.center);camera.position.copy(f.center).add(cameraDirection(azimuth).multiplyScalar(f.distance));camera.lookAt(f.center);controls.update();
}
function visibleAzimuth(){return Math.atan2(camera.position.x-controls.target.x,camera.position.z-controls.target.z);}
let wasLandscape=innerWidth>innerHeight;
function resize(){const landscape=innerWidth>innerHeight;if(landscape!==wasLandscape){wasLandscape=landscape;setPlaying(false);setCameraMode('follow');}const v=$('view');renderer.setSize(v.clientWidth,v.clientHeight,false);camera.aspect=v.clientWidth/v.clientHeight;camera.updateProjectionMatrix();if(!orbit&&lab)fitCamera(0,true);}new ResizeObserver(resize).observe($('view'));
let lab:any,playing=false,loading=false,acc=0,last=performance.now(),lastStats=0;const keys=new Set<string>();let stick={x:0,z:0};let stickId:number|null=null;
function clearInput(){keys.clear();const old=stickId;stickId=null;stick={x:0,z:0};$('knob').style.transform='translate(-50%,-50%)';if(old!==null&&$('joystick').hasPointerCapture(old))$('joystick').releasePointerCapture(old);}
function setPlaying(v:boolean){playing=v;$('play').textContent=v?'Pause':'Play';$('status').textContent=v?'Running — drag joystick to move red':'Paused — press Play or drag joystick';if(!v){clearInput();acc=0;}}window.addEventListener('blur',()=>setPlaying(false));document.addEventListener('visibilitychange',()=>{if(document.hidden)setPlaying(false);});
const map:Record<string,[number,number]>={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]};
window.addEventListener('keydown',e=>{if(map[e.key]&&!['INPUT','SELECT','TEXTAREA'].includes((e.target as HTMLElement).tagName)){e.preventDefault();if(lab&&!playing)setPlaying(true);keys.add(e.key);}});window.addEventListener('keyup',e=>keys.delete(e.key));
const joy=$('joystick');
function updateStick(e:PointerEvent){
 const r=joy.getBoundingClientRect(),radius=r.width*.5;const x=(e.clientX-r.left-radius)/radius,z=(e.clientY-r.top-r.height*.5)/radius;
 stick=stickVector(x,z);const n=Math.max(1,Math.hypot(x,z));$('knob').style.transform='translate(calc(-50% + '+(x/n*radius*.65)+'px),calc(-50% + '+(z/n*radius*.65)+'px))';
}
joy.addEventListener('pointerdown',(e:PointerEvent)=>{e.preventDefault();if(!lab||loading||stickId!==null)return;if(!playing)setPlaying(true);stickId=e.pointerId;try{joy.setPointerCapture(e.pointerId);}catch{}updateStick(e);});
joy.addEventListener('pointermove',(e:PointerEvent)=>{if(e.pointerId===stickId)updateStick(e);});
for(const type of ['pointerup','pointercancel','lostpointercapture'])joy.addEventListener(type,(e:PointerEvent)=>{if(e.pointerId===stickId){stickId=null;stick={x:0,z:0};$('knob').style.transform='translate(-50%,-50%)';}});
for(const a of ['jab','cross','clinch'] as const){
 const fire=()=>{if(!lab||loading||$(a).disabled)return;if(!playing)setPlaying(true);lab.action(a);report();};
 $(a).addEventListener('pointerdown',(e:PointerEvent)=>{if(e.button!==0)return;e.preventDefault();fire();});
 $(a).addEventListener('click',(e:MouseEvent)=>{if(e.detail===0)fire();});
}
function input(){let x=stick.x,z=stick.z;for(const k of keys){x+=map[k][0];z+=map[k][1];}return boundedInput(x,z);}
function settings(){const opponent=$('ai').value==='vendor'&&lab.engine==='rapier'?'seek':$('ai').value;return [screenMovement(input(),visibleAzimuth()),opponent,Number($('strength').value)] as const;}
function report(){if(!lab)return;const m=lab.metrics();$('metrics').textContent=JSON.stringify(m,null,2);$('actionstatus').textContent=m.action.last;$('clinch').textContent=m.action.mode==='entering'?'Cancel':m.action.mode==='clinch'?'Exit clinch':m.action.mode==='exiting'?'Exiting…':'Clinch';$('clinch').classList.toggle('engaged',m.action.mode!=='free');$('jab').textContent=m.action.mode==='clinch'?'Lead elbow':'Jab';$('cross').textContent=m.action.mode==='clinch'?'Rear elbow':'Cross';$('jab').disabled=$('cross').disabled=m.action.mode==='entering'||m.action.mode==='exiting';}
async function load(){if(loading)return;loading=true;playing=false;clearInput();acc=0;$('play').textContent='Play';$('load').disabled=true;$('status').textContent='Loading engine…';try{lab?.dispose();lab=null;lab=await createLab($('engine').value,scene);$('pose').value=lab.engine==='rapier'?'guard':'ready';orbit=false;controls.enabled=false;$('camera').textContent='Orbit: off';$('strength').disabled=lab.engine==='cannon';$('pose').querySelector('option[value="reach"], option:last-child').disabled=lab.engine==='cannon';$('ai').querySelector('option[value="vendor"]').disabled=lab.engine==='rapier';if(lab.engine==='rapier'&&$('ai').value==='vendor')$('ai').value='seek';resize();fitCamera();setPlaying(false);report();}catch(e){$('status').textContent='Engine error: '+String(e);}finally{loading=false;$('load').disabled=false;}}
$('load').onclick=load;$('engine').onchange=load;$('play').onclick=()=>{if(lab)setPlaying(!playing);};$('stop').onclick=()=>{clearInput();setPlaying(false);};$('fit').onclick=()=>{orbit=false;controls.enabled=false;$('camera').textContent='Orbit: off';fitCamera();};$('camera').onclick=()=>{orbit=!orbit;controls.enabled=orbit;$('camera').textContent=orbit?'Orbit: on':'Orbit: off';if(!orbit)fitCamera();};$('step').onclick=()=>{if(lab&&!playing){lab.step(...settings());lab.sync();report();}};$('pose').onchange=()=>lab?.pose($('pose').value);$('release').onclick=()=>lab?.release();$('perturb').onclick=()=>lab?.perturb();
function frame(now:number){requestAnimationFrame(frame);const delta=Math.min(.05,(now-last)/1000);last=now;try{if(playing&&lab){acc+=delta*Number($('speed').value);let n=0;while(acc>=lab.fixed&&n++<8){lab.step(...settings());acc-=lab.fixed;}lab.sync();}if(lab&&!orbit)fitCamera(delta);controls.update();renderer.render(scene,camera);const p=input();$('input').textContent='Input: '+(Math.hypot(p.x,p.z)<.01?'idle':(p.z<0?'up ':p.z>0?'down ':'')+(p.x<0?'left':p.x>0?'right':''))+(playing?' · running':' · paused');if(now-lastStats>500){lastStats=now;report();}}catch(e){playing=false;$('play').textContent='Play';$('status').textContent='Simulation error: '+String(e);}}if(new URLSearchParams(location.search).has('diagnostics'))(window as any).__TTTC_STATE__=()=>{camera.updateMatrixWorld();const projected=lab?.bodyPoints().map((p:T.Vector3)=>p.clone().project(camera))??[];return {ready:!!lab&&!loading,playing,orientation:wasLandscape?'landscape':'portrait',cameraMode:mode,azimuth:visibleAzimuth(),input:input(),metrics:lab?.metrics(),framed:projected.length>0&&projected.every((v:T.Vector3)=>Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z>-1&&v.z<1)};};
resize();requestAnimationFrame(frame);load();
