import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {createLab,boundedInput} from './core';
import {createCrowd,type CrowdMode} from './crowd';
import {arenaRadius,type ArenaSize} from './arena-rules';
import {initMotionViewer} from './motion-viewer';
import {profileFor} from './profiles';
import {SKINS,registerSkin} from './skins';
import {stickVector,stickGesture,attackGesture,contextualStrike,strikeLabels,HOLD_MS,type Gesture} from './actions';
import {combatFrame,combatAzimuth,cameraDirection,screenMovement,clinchScreenMovement,followGoal,trackingYaw,sideForView,type CameraMode} from './camera';
const $=(id:string)=>document.getElementById(id) as any;
const scene=new T.Scene();scene.background=new T.Color(0x202c39);
const camera=new T.PerspectiveCamera(48,1,.05,50);camera.position.set(4,2.9,5.5);
const renderer=new T.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));$('view').append(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,.95,0);controls.enableDamping=true;controls.minDistance=2.5;controls.maxDistance=24;controls.maxPolarAngle=Math.PI*.46;controls.minPolarAngle=Math.PI*.20;controls.enabled=false;controls.enablePan=false;
scene.add(new T.HemisphereLight(0xffffff,0x657584,2.2));const light=new T.DirectionalLight(0xffffff,2);light.position.set(3,5,4);scene.add(light);
scene.add(new T.GridHelper(12,24,0x8da4b9,0x45586c));const floor=new T.Mesh(new T.PlaneGeometry(12,12),new T.MeshStandardMaterial({color:0x283746}));floor.rotation.x=-Math.PI/2;floor.position.y=-.015;scene.add(floor);
 // Transparent octagonal training cage: visible fence stays behind fighters.
 const cage=new T.Group(),radius=4.0,rail=new T.MeshStandardMaterial({color:0x8997a3,metalness:.35,roughness:.6}),wire=new T.LineBasicMaterial({color:0x8595a2,transparent:true,opacity:.23});
 for(let k=0;k<8;k++){const a=(k+.5)*Math.PI/4,b=(k+1.5)*Math.PI/4,A=new T.Vector3(radius*Math.cos(a),0,radius*Math.sin(a)),B=new T.Vector3(radius*Math.cos(b),0,radius*Math.sin(b));const post=new T.Mesh(new T.CylinderGeometry(.045,.045,1.85,8),rail);post.position.copy(A).add(new T.Vector3(0,.925,0));cage.add(post);const pts:T.Vector3[]=[];for(let j=0;j<=12;j++){const x=j/12,v=A.clone().lerp(B,x);pts.push(v.clone(),v.clone().add(new T.Vector3(0,1.8,0)));}for(let j=0;j<=8;j++){const h=j*.225;pts.push(A.clone().add(new T.Vector3(0,h,0)),B.clone().add(new T.Vector3(0,h,0)));}cage.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(pts),wire));}
 scene.add(cage);
let orbit=false,mode:CameraMode='arcade',azimuth=0,lockSides=true,lockedSide:1|-1=1,anchor=0,followDistance=0;
function visibleAzimuth(){return Math.atan2(camera.position.x-controls.target.x,camera.position.z-controls.target.z);}
function syncCameraUI(){
 $('camera').value=mode;$('lockSides').checked=lockSides;
 $('lockSides').disabled=mode==='fixed'||mode==='orbit'||mode==='referee';
 $('cameraHint').textContent=mode==='arcade'?'Fast, responsive tracking':mode==='cinematic'?'Smooth, angled tracking':mode==='fixed'?'Fixed arena angle':mode==='referee'?'Referee eye-level viewpoint · screen-relative movement':'Drag arena to orbit';
}
let preRefCamera:null|{position:T.Vector3,target:T.Vector3,azimuth:number,anchor:number,side:1|-1,distance:number}=null;
function setCameraMode(next:CameraMode,snap=false){
 const old=mode;
 if(next==='referee'&&old!=='referee')preRefCamera={position:camera.position.clone(),target:controls.target.clone(),azimuth,anchor,side:lockedSide,distance:followDistance};
 if(old==='referee'&&next!=='referee'&&preRefCamera){camera.position.copy(preRefCamera.position);controls.target.copy(preRefCamera.target);azimuth=preRefCamera.azimuth;anchor=preRefCamera.anchor;lockedSide=preRefCamera.side;followDistance=preRefCamera.distance;camera.lookAt(controls.target);preRefCamera=null;snap=true;}
 const view=visibleAzimuth();mode=next;orbit=next==='orbit';controls.enabled=orbit;
 azimuth=view;followDistance=camera.position.distanceTo(controls.target);
 if(old==='orbit'||old==='fixed'){anchor=view;if(lab&&lockSides)lockedSide=sideForView(combatAzimuth(lab.position(0),lab.position(1),view),view);}
 lab?.setRefereeView?.(mode==='referee');syncCameraUI();if(!orbit)fitCamera(0,snap||mode==='fixed'||mode==='referee');
}
function setSideLock(on:boolean){
 const view=visibleAzimuth();lockSides=on;anchor=view;azimuth=view;
 if(lab&&on)lockedSide=sideForView(combatAzimuth(lab.position(0),lab.position(1),view),view);
 syncCameraUI();
}
function fitCamera(dt=0,snap=false){
 if(!lab)return;
 if(mode==='orbit')return;
 if(mode==='referee'){const view=lab.refereeCamera?.();if(view){const focus=view.focus.clone();focus.y=lab.isGround?.()?.62:1.0;const eye=view.position.clone();eye.y=1.72;const d=eye.clone().sub(focus).setY(0);if(d.length()<1.15){if(d.length()<.01)d.set(0,0,1);eye.copy(focus).addScaledVector(d.normalize(),1.15);eye.y=1.72;}camera.position.copy(eye);controls.target.copy(focus);camera.lookAt(focus);camera.updateMatrixWorld();return;}}
 const pair= combatAzimuth(lab.position(0),lab.position(1),azimuth);
 const target=lab.crowd?0:mode==='fixed'?0:followGoal(pair,mode==='cinematic'?'cinematic':'arcade',lockSides,lockedSide,anchor);
 azimuth=snap||mode==='fixed'?target:trackingYaw(azimuth,target,dt,mode==='cinematic'?'cinematic':'arcade');
 const cinematic=mode==='cinematic';
 const a=lab.position(0),b=lab.position(1),gap=Math.hypot(a.x-b.x,a.z-b.z);
 const elevation=lab.crowd?.95:(cinematic?.36:.23)+.55*T.MathUtils.smoothstep(gap,2.4,6.5);
 const direction=new T.Vector3(Math.sin(azimuth),elevation,Math.cos(azimuth)).normalize();
 const padding=.17+.13*T.MathUtils.smoothstep(gap,.8,2.6);
 const f=combatFrame(lab.bodyPoints(),camera.aspect,camera.fov,direction,padding);
 const required=f.distance*(cinematic?1.06:1);
 // Zoom outward immediately to protect framing; ease inward to reduce camera pumping.
 followDistance=snap||followDistance<required?required:required+(followDistance-required)*Math.exp(-(cinematic?2.5:9)*dt);
 controls.target.copy(f.center);camera.position.copy(f.center).add(direction.multiplyScalar(followDistance));camera.lookAt(f.center);controls.update();
}
let wasLandscape=innerWidth>innerHeight;
function resize(){const landscape=innerWidth>innerHeight;if(landscape!==wasLandscape){wasLandscape=landscape;setPlaying(false);}const v=$('view');renderer.setSize(v.clientWidth,v.clientHeight,false);camera.aspect=v.clientWidth/v.clientHeight;camera.updateProjectionMatrix();if(!orbit&&lab)fitCamera(0,true);}new ResizeObserver(resize).observe($('view'));
let seriesIndex=0;const seriesRoster=()=>SKINS.map(s=>s.id).filter(id=>id!==$('redSkin').value);const watching=()=>$('gameMode').value==='watch';const series=()=>$('gameMode').value==='mma';
let lab:any,playing=false,loading=false,acc=0,last=performance.now(),lastStats=0;const keys=new Set<string>();let stick={x:0,z:0};let stickId:number|null=null;let gestureYaw:number|null=null;let stickTouchId:number|null=null;
function clearStick(){const old=stickId;stickId=null;gestureYaw=null;stickTouchId=null;stick={x:0,z:0};document.body.classList.remove('game-touch');$('knob').style.transform='translate(-50%,-50%)';try{if(old!==null&&$('joystick').hasPointerCapture(old))$('joystick').releasePointerCapture(old);}catch{ /* capture may already be gone */ }}
const pendingPunches=new Map<number,{timer:ReturnType<typeof setTimeout>,fire:()=>void}>();
function cancelPunches(){for(const p of pendingPunches.values())clearTimeout(p.timer);pendingPunches.clear();}
function clearInput(){keys.clear();clearStick();cancelPunches();}
function setPlaying(v:boolean){playing=v;$('play').textContent=v?'Pause':'Play';$('status').textContent=v?'Running — drag joystick to move red':'Paused — press Play or drag joystick';if(!v){clearInput();acc=0;}}window.addEventListener('blur',()=>setPlaying(false));document.addEventListener('visibilitychange',()=>{if(document.hidden)setPlaying(false);});
const map:Record<string,[number,number]>={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]};
window.addEventListener('keydown',e=>{if(!watching()&&map[e.key]&&!['INPUT','SELECT','TEXTAREA'].includes((e.target as HTMLElement).tagName)){e.preventDefault();if(lab&&!playing)setPlaying(true);keys.add(e.key);}});window.addEventListener('keyup',e=>keys.delete(e.key));
const joy=$('joystick');
// Non-passive touch fallback for mobile WebKit and embedded web views.
document.addEventListener('touchmove',e=>{const t=e.target as Element|null;if(stickId!==null||t?.closest('#joystick,#actions,#view canvas')){if(e.cancelable)e.preventDefault();}},{passive:false,capture:true});
document.addEventListener('contextmenu',e=>{if((e.target as Element)?.closest('#stage'))e.preventDefault();});
window.addEventListener('pagehide',()=>setPlaying(false));

function updateStick(e:PointerEvent){
 const r=joy.getBoundingClientRect(),radius=r.width*.5;const x=(e.clientX-r.left-radius)/radius,z=(e.clientY-r.top-r.height*.5)/radius;
 stick=stickVector(x,z);const n=Math.max(1,Math.hypot(x,z));$('knob').style.transform='translate(calc(-50% + '+(x/n*radius*.65)+'px),calc(-50% + '+(z/n*radius*.65)+'px))';
}
joy.addEventListener('pointerdown',(e:PointerEvent)=>{e.preventDefault();if(watching()||!lab||loading||stickId!==null)return;if(!playing)setPlaying(true);stickId=e.pointerId;gestureYaw=visibleAzimuth();document.body.classList.add('game-touch');try{joy.setPointerCapture(e.pointerId);}catch{}updateStick(e);});
// Capture phase catches release outside the joystick even when WebKit loses capture.
window.addEventListener('pointermove',(e:PointerEvent)=>{if(e.pointerId!==stickId)return;if(e.pointerType==='mouse'&&e.buttons===0){clearStick();return;}if(e.cancelable)e.preventDefault();updateStick(e);},{capture:true,passive:false});
for(const type of ['pointerup','pointercancel'])window.addEventListener(type,(e:PointerEvent)=>{if(e.pointerId===stickId)clearStick();},true);
joy.addEventListener('lostpointercapture',(e:PointerEvent)=>{if(e.pointerId===stickId)clearStick();});
const isJoyTouch=(t:Touch)=>t.target instanceof Element&&joy.contains(t.target);
document.addEventListener('touchstart',e=>{if(stickId===null||stickTouchId!==null)return;const t=Array.from(e.changedTouches).find(isJoyTouch);if(t)stickTouchId=t.identifier;},{capture:true,passive:true});
for(const type of ['touchend','touchcancel'])document.addEventListener(type,(e:TouchEvent)=>{
 if(stickId===null)return;
 const remaining=Array.from(e.touches),ended=Array.from(e.changedTouches);
 if(!remaining.length||(stickTouchId!==null?!remaining.some(t=>t.identifier===stickTouchId):ended.some(isJoyTouch)&&!remaining.some(isJoyTouch)))clearStick();
},{capture:true,passive:true});
for(const a of ['jab','cross','clinch','leadHook','rearHook','leadKick','rearKick'] as const){
 const fire=(g:Gesture,held=false)=>{if(watching()||!lab||loading||$(a).disabled)return;if(!playing)setPlaying(true);lab.action(a,g,held);report();};
 const gesture=()=>{const v=input(),d=lab.position(1).sub(lab.position(0)),right=screenMovement({x:1,z:0},visibleAzimuth());return attackGesture(v.x,v.z,Math.sign(d.x*right.x+d.z*right.z)||1);};
 $(a).addEventListener('pointerdown',(e:PointerEvent)=>{
  if(watching()||e.button!==0||!lab||loading||$(a).disabled)return;e.preventDefault();
  if(!playing)setPlaying(true);
  const g=gesture(),m=lab.metrics(),canHold=(a==='jab'||a==='cross')&&m.action.mode==='free'&&!m.action.close&&!m.grapple?.active&&(g==='neutral'||g==='guard');
  if(!canHold){fire(g);return;}
  if(pendingPunches.has(e.pointerId))return;
  try{$(a).setPointerCapture(e.pointerId);}catch{}
  const id=e.pointerId,timer=setTimeout(()=>{if(pendingPunches.delete(id))fire(g,true);},HOLD_MS);
  pendingPunches.set(id,{timer,fire:()=>fire(g)});
 });
 $(a).addEventListener('lostpointercapture',(e:PointerEvent)=>{const p=pendingPunches.get(e.pointerId);if(p){clearTimeout(p.timer);pendingPunches.delete(e.pointerId);}});
 $(a).addEventListener('click',(e:MouseEvent)=>{if(e.detail===0)fire(gesture());});
}
window.addEventListener('pointerup',e=>{const p=pendingPunches.get(e.pointerId);if(p){clearTimeout(p.timer);pendingPunches.delete(e.pointerId);p.fire();}},true);
window.addEventListener('pointercancel',e=>{const p=pendingPunches.get(e.pointerId);if(p){clearTimeout(p.timer);pendingPunches.delete(e.pointerId);}},true);
function input(){let x=stick.x,z=stick.z;for(const k of keys){x+=map[k][0];z+=map[k][1];}return boundedInput(x,z);}
function settings(){const opponent=$('ai').value==='vendor'&&lab.engine==='rapier'?'active':$('ai').value;const v=watching()?{x:0,z:0}:input(),tied=lab.isClinch();if(lab.crowd){lab.setMode(crowdBehavior());return [screenMovement(v,gestureYaw??visibleAzimuth()),opponent,Number($('strength').value),stickGesture(v.x,v.z)] as const;}const pair=combatAzimuth(lab.position(0),lab.position(1));const side=lockSides&&mode!=='referee'?lockedSide:sideForView(pair,gestureYaw??visibleAzimuth());const movement=tied?clinchScreenMovement(v,lab.position(0),lab.position(1),side):screenMovement(v,gestureYaw??visibleAzimuth());return [movement,opponent,Number($('strength').value),stickGesture(v.x,v.z)] as const;}
function crowdBehavior():CrowdMode{return $('ai').value==='nearest'||$('ai').value==='profile'?'nearest':$('ai').value==='seek'?'clinch':$('ai').value==='idle'?'idle':'hunt';}
function report(){if(!lab)return;const m=lab.metrics();$('controller').style.visibility=watching()?'hidden':'';$('actionstatus').style.visibility=watching()?'hidden':'';$('nextMMA').hidden=!series();$('seriesStatus').textContent=series()?'MMA series '+(seriesIndex+1)+' / '+seriesRoster().length:'';$('targetName').textContent=m.crowd?'Target '+m.playerTarget:'Blue';$('crowdStatus').hidden=!m.crowd;$('crowdStatus').textContent=m.crowd?m.opponents+' opponents · '+m.totalHits+' hits · '+m.activeTies+' clinches'+(m.match?.lives?' · '+Math.max(0,m.match.lives-m.practice.knockdowns[0])+' lives':'')+(m.referee?.waving?' · Referee: step back':'')+(m.referee?.arcade?' · Ref HP '+Math.round(m.referee.arcade.health):''):'';for(let i=0;i<2;i++){$('hp'+i).textContent=Math.floor(m.practice.health[i]);$('bar'+i).value=m.practice.health[i];}$('hitmsg').textContent=m.recovering.some(Boolean)?m.recoveryPhase.map((p:string,i:number)=>m.recovering[i]?(i===0?'Red: ':'Blue: ')+p:'').filter(Boolean).join(' · '):m.practice.last;const tied=m.action.mode==='clinch',transition=watching()||m.action.mode==='entering'||m.action.mode==='exiting'||m.recovering[0]||m.referee?.breaking||m.referee?.retreating;$('clinch').disabled=watching()||!!m.referee?.breaking||!!m.referee?.retreating||m.recovering.some(Boolean)||m.grapple?.active&&m.grapple.stage!=='rear-body-lock'||m.action.extending||m.action.mode==='exiting';for(const a of ['jab','cross','leadHook','rearHook','leadKick','rearKick'] as const){$(a).disabled=transition||!!m.grapple?.active&&((a==='leadKick'||a==='rearKick')||m.grapple.bottom===0&&['turtle','back-control'].includes(m.grapple.stage));$(a).textContent=a==='jab'&&m.action.punch==='leadExtended'?'Stiff jab':a==='cross'&&m.action.punch==='rearExtended'?'Stiff cross':m.grapple?.active?(a==='leadKick'||a==='rearKick'?'Unavailable':a==='jab'||a==='leadHook'?'Lead ground strike':'Rear ground strike'):strikeLabels[contextualStrike(a,tied?m.action.clinchRange==='close':m.action.close,tied,attackGesture(input().x,input().z,Math.sign(lab.position(1).sub(lab.position(0)).dot(new T.Vector3(screenMovement({x:1,z:0},visibleAzimuth()).x,0,screenMovement({x:1,z:0},visibleAzimuth()).z)))||1))];}$('refMessage').textContent=m.referee?.message??'';$('refMessage').hidden=!m.referee?.message;$('profileCard').textContent=(()=>{const p=profileFor($('blueSkin').value);return p.label+' · Striking '+Math.round(p.strike*100)+' · Clinch '+Math.round(p.clinch*100)+' · Takedown '+Math.round(p.shot*100)+' (preferences, not power)';})();$('rangeStatus').textContent=m.grapple?.active?m.grapple.stage+' · '+(m.grapple.top===0?'Top: hold down':'Bottom: hold up')+' · '+Math.round(m.grapple.progress*100)+'% rise':m.grapple?.takedown?.some((v:number)=>v>0)?'Takedown '+Math.round(Math.max(...m.grapple.takedown)*100)+'%':$('ai').value==='defensive'?m.profileIntent:$('ai').value==='profile'?m.profile?.label+' · '+m.profileIntent:m.guarding?'Guarded movement':tied?(m.action.extending?'Framing away':m.clinchInteraction==='stalemate'?'Pressure stalemate':m.clinchInteraction==='red-drives'?'Red drives':m.clinchInteraction==='blue-drives'?'Blue drives':m.clinchInteraction==='mutual-retreat'?'Mutual disengagement':m.action.clinchRange==='close'?'Close collar tie':'Extended collar tie'):m.action.close?'Inside range — elbows & knees':'Striking range';$('metrics').textContent=JSON.stringify(m,null,2);$('results').hidden=!m.match?.lives;$('results').textContent=m.match?.lives?(m.match.done?'Match complete — '+(m.match.winner===null?'Draw':m.match.teams?'Team '+(m.match.winner===0?'Red':'Blue'):'Fighter '+m.match.winner)+' wins\n':'Standings\n')+m.match.standings.map((s:any)=> (s.fighter===0?'You':'Fighter '+s.fighter)+' · '+s.livesRemaining+' lives · '+s.scored+' knockdowns scored'+(s.eliminated?' · Eliminated':'')).join('\n'):'';$('actionstatus').textContent=m.action.last;$('clinch').textContent=m.grapple?.active?(m.grapple.stage==='rear-body-lock'?'Turn / release':'Ground control'):m.action.mode==='entering'?'Cancel':m.action.mode==='clinch'?(m.action.extending?'Framing…':m.action.clinchRange==='close'?'Push off':'Release clinch'):m.action.mode==='exiting'?'Releasing…':'Clinch';$('clinch').classList.toggle('engaged',m.action.mode!=='free');}
async function load(){if(loading)return;loading=true;playing=false;clearInput();acc=0;$('play').textContent='Play';$('load').disabled=true;$('status').textContent='Loading engine…';try{lab?.dispose();lab=null;if(series()){const roster=seriesRoster();seriesIndex=Math.min(seriesIndex,roster.length-1);$('blueSkin').value=roster[seriesIndex];$('crowdCount').value='1';$('matchTeams').checked=false;$('matchLives').value='0';$('arcadeReferee').checked=false;$('ai').value='profile';}const pool=Array.from(($('blueSkin') as HTMLSelectElement).options).map(o=>o.value).filter(v=>v!=='all'),raw=$('crowdCount').value,count=raw==='all'?pool.length:Number(raw),options={size:$('arenaSize').value as ArenaSize,lives:Number($('matchLives').value),teams:$('matchTeams').checked,referee:$('referee').checked,arcadeReferee:$('arcadeReferee').checked,watch:watching()},crowd=watching()||options.teams||options.lives>0||options.arcadeReferee||count>1||$('blueSkin').value==='all'||['hunt','nearest'].includes($('ai').value);if(crowd){if(!['idle','seek','hunt','nearest','profile'].includes($('ai').value))$('ai').value='hunt';lab=createCrowd(scene,$('blueSkin').value==='all'&&count===1?pool.length:count,$('blueSkin').value,$('redSkin').value,pool,crowdBehavior(),options);}else{lab=await createLab($('engine').value,scene,options.size,options.referee);lab.setSkin(0,$('redSkin').value);lab.setSkin(1,$('blueSkin').value);}cage.scale.set((arenaRadius(options.size)+.196)/3.696,1,(arenaRadius(options.size)+.196)/3.696);$('pose').value=lab.engine==='rapier'?'guard':'ready';orbit=mode==='orbit';controls.enabled=orbit;lockedSide=1;anchor=0;azimuth=0;followDistance=0;lab.setRefereeView?.(mode==='referee');syncCameraUI();$('engine').disabled=!!lab.crowd;$('strength').disabled=lab.engine==='cannon';for(const id of ['pose','perturb','release'])$(id).disabled=!!lab.crowd;for(const o of ($('ai') as HTMLSelectElement).options){if(['active','retreat','pressure','vendor','defensive'].includes(o.value))o.disabled=!!lab.crowd||(o.value==='vendor'&&lab.engine==='rapier');}$('pose').querySelector('option[value="reach"], option:last-child').disabled=lab.engine==='cannon';$('ai').querySelector('option[value="vendor"]').disabled=lab.engine==='rapier';if(lab.engine==='rapier'&&$('ai').value==='vendor')$('ai').value='active';resize();if(!orbit)fitCamera(0,true);setPlaying(false);report();}catch(e){$('status').textContent='Engine error: '+String(e);}finally{loading=false;$('load').disabled=false;}}
$('load').onclick=load;for(const id of ['arenaSize','matchLives','arcadeReferee'])$(id).onchange=load;$('referee').onchange=()=>{lab?.setReferee?.($('referee').checked);report();};$('gameMode').onchange=()=>{seriesIndex=0;if(watching()&&$('ai').value==='idle')$('ai').value='profile';load();};$('nextMMA').onclick=()=>{if(seriesIndex+1<seriesRoster().length){seriesIndex++;load();}else $('seriesStatus').textContent='MMA series complete';};$('matchTeams').onchange=()=>{if($('matchTeams').checked&&$('ai').value!=='idle')$('ai').value='nearest';load();};$('engine').onchange=load;$('crowdCount').onchange=()=>{if($('crowdCount').value==='all')$('blueSkin').value='all';if($('crowdCount').value!=='1'&&$('ai').value==='idle')$('ai').value='profile';if($('crowdCount').value==='1'){if($('blueSkin').value==='all')$('blueSkin').value='classic';if(['hunt','nearest'].includes($('ai').value)&&!watching())$('ai').value='profile';}load();};$('ai').onchange=()=>{if(lab?.crowd){lab.setMode(crowdBehavior());report();}else if(['hunt','nearest'].includes($('ai').value))load();};$('play').onclick=()=>{if(lab)setPlaying(!playing);};$('stop').onclick=()=>{clearInput();setPlaying(false);};$('fit').onclick=()=>{lockedSide=1;anchor=0;if(mode==='orbit')setCameraMode('arcade',true);else fitCamera(0,true);};$('camera').onchange=()=>setCameraMode($('camera').value);$('lockSides').onchange=()=>setSideLock($('lockSides').checked);$('step').onclick=()=>{if(lab&&!playing){lab.step(...settings());lab.sync();report();}};$('pose').onchange=()=>lab?.pose($('pose').value);$('release').onclick=()=>lab?.release();$('perturb').onclick=()=>lab?.perturb();
function frame(now:number){requestAnimationFrame(frame);const delta=Math.min(.05,(now-last)/1000);last=now;try{if(playing&&lab){acc+=delta*Number($('speed').value);let n=0;while(acc>=lab.fixed&&n++<8){lab.step(...settings());acc-=lab.fixed;}lab.sync();}if(lab&&!orbit)fitCamera(delta);if(mode!=='referee')controls.update();lab?.faceBars?.(camera.quaternion);renderer.render(scene,camera);const p=input();$('input').textContent='Input: '+(Math.hypot(p.x,p.z)<.01?'idle':(p.z<0?'up ':p.z>0?'down ':'')+(p.x<0?'left':p.x>0?'right':''))+(playing?' · running':' · paused');if(now-lastStats>100){lastStats=now;report();}}catch(e){setPlaying(false);$('status').textContent='Simulation error: '+String(e);}}if(new URLSearchParams(location.search).has('diagnostics'))(window as any).__TTTC_STATE__=()=>{camera.updateMatrixWorld();const projected=lab?.bodyPoints().map((p:T.Vector3)=>p.clone().project(camera))??[];return {ready:!!lab&&!loading,playing,orientation:wasLandscape?'landscape':'portrait',cameraMode:mode,lockSides,lockedSide,azimuth:visibleAzimuth(),cameraDistance:camera.position.distanceTo(controls.target),input:input(),metrics:lab?.metrics(),framed:projected.length>0&&projected.every((v:T.Vector3)=>Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z>-1&&v.z<1)};};
for(const [id,i] of [['redSkin',0],['blueSkin',1]] as const){const select=$ (id) as HTMLSelectElement;for(const s of SKINS)select.add(new Option(s.label,s.id));select.onchange=()=>{if(series()){if(i===0){seriesIndex=0;load();}else select.value=seriesRoster()[seriesIndex];}else if(lab?.crowd||select.value==='all'){if(select.value==='all')$('crowdCount').value='all';load();}else{lab?.setSkin(i,select.value);lab?.sync();report();}};}
$('applyCustom').onclick=()=>{const i=Number($('customSide').value),color=(id:string)=>parseInt($(id).value.slice(1),16);const config={skin:color('customTone'),shorts:color('customShorts'),hair:color('customHair'),style:$('customStyle').value,beard:$('customBeard').value};const id=registerSkin(i,config);const select=$(i===0?'redSkin':'blueSkin') as HTMLSelectElement;if(!Array.from(select.options).some(o=>o.value===id))select.add(new Option('Custom fighter',id));select.value=id;if(lab?.crowd)load();else{lab?.setSkin(i,id);lab?.sync();report();}try{localStorage.setItem('tttc-custom-'+i,JSON.stringify(config));}catch{}};
for(const i of [0,1])try{const raw=localStorage.getItem('tttc-custom-'+i);if(raw){const id=registerSkin(i,JSON.parse(raw));const select=$(i===0?'redSkin':'blueSkin') as HTMLSelectElement;select.add(new Option('Custom fighter',id));}}catch{}
$('blueSkin').add(new Option('All skins','all'));resize();requestAnimationFrame(frame);load();initMotionViewer();
