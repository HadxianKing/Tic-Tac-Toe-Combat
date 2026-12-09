import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {createLab,boundedInput} from './core';
const $=(id:string)=>document.getElementById(id) as any;
const scene=new T.Scene();scene.background=new T.Color(0x202c39);
const camera=new T.PerspectiveCamera(48,1,.05,50);camera.position.set(4,2.9,5.5);
const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));$('view').append(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,.95,0);controls.enableDamping=true;controls.minDistance=2.5;controls.maxDistance=14;
scene.add(new T.HemisphereLight(0xffffff,0x657584,2.2));const light=new T.DirectionalLight(0xffffff,2);light.position.set(3,5,4);scene.add(light);
scene.add(new T.GridHelper(12,24,0x8da4b9,0x45586c));const floor=new T.Mesh(new T.PlaneGeometry(12,12),new T.MeshStandardMaterial({color:0x283746}));floor.rotation.x=-Math.PI/2;floor.position.y=-.015;scene.add(floor);
function resize(){const v=$('view');renderer.setSize(v.clientWidth,v.clientHeight,false);camera.aspect=v.clientWidth/v.clientHeight;camera.updateProjectionMatrix();}new ResizeObserver(resize).observe($('view'));resize();
let lab:any,playing=false,loading=false,acc=0,last=performance.now(),lastStats=0;const keys=new Set<string>();const pointers=new Map<number,{x:number,z:number}>();
function clearInput(){keys.clear();pointers.clear();}window.addEventListener('blur',()=>{clearInput();playing=false;$('play').textContent='Play';});document.addEventListener('visibilitychange',()=>{if(document.hidden){clearInput();playing=false;$('play').textContent='Play';}});
const map:Record<string,[number,number]>={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]};
window.addEventListener('keydown',e=>{if(map[e.key]&&!['INPUT','SELECT','TEXTAREA','BUTTON'].includes((e.target as HTMLElement).tagName)){e.preventDefault();keys.add(e.key);}});window.addEventListener('keyup',e=>keys.delete(e.key));
for(const el of document.querySelectorAll<HTMLButtonElement>('[data-x]')){el.addEventListener('pointerdown',e=>{el.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:Number(el.dataset.x),z:Number(el.dataset.z)});});for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,e=>pointers.delete((e as PointerEvent).pointerId));}
function input(){let x=0,z=0;for(const k of keys){x+=map[k][0];z+=map[k][1];}for(const p of pointers.values()){x+=p.x;z+=p.z;}return boundedInput(x,z);}
function settings(){const opponent=$('ai').value==='vendor'&&lab.engine==='rapier'?'seek':$('ai').value;return [input(),opponent,Number($('strength').value)] as const;}
function report(){if(lab)$('metrics').textContent=JSON.stringify(lab.metrics(),null,2);}
async function load(){if(loading)return;loading=true;playing=false;clearInput();acc=0;$('play').textContent='Play';$('load').disabled=true;$('status').textContent='Loading engine…';try{lab?.dispose();lab=null;lab=await createLab($('engine').value,scene);$('pose').value='ready';$('status').textContent='Engine loaded; press Play or Single step.';report();}catch(e){$('status').textContent='Engine error: '+String(e);}finally{loading=false;$('load').disabled=false;}}
$('load').onclick=load;$('engine').onchange=load;$('play').onclick=()=>{if(lab){playing=!playing;$('play').textContent=playing?'Pause':'Play';}};$('step').onclick=()=>{if(lab&&!playing){lab.step(...settings());lab.sync();report();}};$('pose').onchange=()=>lab?.pose($('pose').value);$('release').onclick=()=>lab?.release();$('perturb').onclick=()=>lab?.perturb();
function frame(now:number){requestAnimationFrame(frame);const delta=Math.min(.05,(now-last)/1000);last=now;try{if(playing&&lab){acc+=delta*Number($('speed').value);let n=0;while(acc>=lab.fixed&&n++<8){lab.step(...settings());acc-=lab.fixed;}lab.sync();}controls.update();renderer.render(scene,camera);if(now-lastStats>500){lastStats=now;report();}}catch(e){playing=false;$('play').textContent='Play';$('status').textContent='Simulation error: '+String(e);}}requestAnimationFrame(frame);load();
