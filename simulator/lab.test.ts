import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';import {createLab,boundedInput,seekInput,relativeInput} from './core';
test('input bounded and invalid values rejected',()=>{assert.equal(Math.hypot(...Object.values(boundedInput(2,2))).toFixed(6),'1.000000');assert.deepEqual(boundedInput(NaN,1),{x:0,z:0});});
test('actual Yuka seek direction and stop radius',()=>{assert.ok(seekInput(new T.Vector3(-2,0,0),new T.Vector3(2,0,0)).x>0);assert.deepEqual(seekInput(new T.Vector3(),new T.Vector3(.2,0,0)),{x:0,z:0});});
for(const engine of ['cannon','rapier'] as const)test(engine+' headless construction, stepping and perturbation',async()=>{const lab=await createLab(engine);try{const a=lab.metrics();assert.equal(a.bodies.length,2);assert.ok(a.bodies.every(n=>n>=14));for(let i=0;i<120;i++)lab.step({x:0,z:0},'idle');assert.ok(lab.metrics().finite);lab.perturb();for(let i=0;i<60;i++)lab.step({x:0,z:0},'seek');assert.ok(lab.metrics().finite);lab.release();for(let i=0;i<60;i++)lab.step();assert.ok(lab.metrics().finite);assert.equal(lab.metrics().ticks,240);console.log(JSON.stringify(lab.metrics()));}finally{lab.dispose();}});

test('opponent relative movement commands',()=>{const a=new T.Vector3(0,0,0),b=new T.Vector3(2,0,0);assert.deepEqual(relativeInput({x:0,z:-1},a,b),{x:1,z:0});assert.deepEqual(relativeInput({x:0,z:1},a,b),{x:-1,z:0});assert.equal(relativeInput({x:1,z:0},a,b).z,1);assert.equal(relativeInput({x:0,z:-1},b,a).x,-1);});

import {FootPlanner,cameraFit,clampWalk} from './gait';
test('alternating foot targets keep the other foot planted and lift a swing foot',()=>{
 const initial=[new T.Vector3(-.2,.068,0),new T.Vector3(.2,.068,0)];
 const p=new FootPlanner(initial),goal=initial.map(v=>v.clone().add(new T.Vector3(0,0,.22)));
 const next=p.advance(goal,new T.Vector3(0,0,.4),p.duration*.25);assert.ok(next[p.swinging].y>.12);assert.deepEqual(next[1-p.swinging].toArray(),initial[1-p.swinging].toArray());
 p.advance(goal,new T.Vector3(0,0,.4),p.duration);assert.equal(p.completed,1);
});
test('approach is blocked at minimum gap, retreat is available',()=>{assert.equal(clampWalk({x:1,z:0},new T.Vector3(),new T.Vector3(1,0,0)).x,0);assert.equal(clampWalk({x:-1,z:0},new T.Vector3(),new T.Vector3(1,0,0)).x,-1);});
test('portrait and landscape camera fit body-center points',()=>{
 const points=[new T.Vector3(-3,.05,0),new T.Vector3(2,2.1,1),new T.Vector3(2,.05,1)];
 for(const aspect of [.7,2.1]){const f=cameraFit(points,aspect,48);const c=new T.PerspectiveCamera(48,aspect,.05,50);c.position.copy(f.center).add(new T.Vector3(.08,.23,1).normalize().multiplyScalar(f.distance));c.lookAt(f.center);c.updateMatrixWorld();for(const p of points){const q=p.clone().project(c);assert.ok(Math.abs(q.x)<.95&&Math.abs(q.y)<.95);}}
});
for(const engine of ['cannon','rapier'] as const)test(engine+' controlled movement, upright idle and stop',async()=>{
 const lab=await createLab(engine);try{
 const run=(seconds:number,x=0,z=0)=>{for(let i=0;i<Math.round(seconds/lab.fixed);i++)lab.step({x,z});};
 const before=lab.position(0);run(.8);const idle=lab.position(0);assert.ok(idle.y>.65,'idle pelvis '+idle.y);assert.ok(Math.hypot(idle.x-before.x,idle.z-before.z)<.30,'idle drift');
 run(1,1,0);const after=lab.position(0);assert.ok(after.x-idle.x>.15,'advance '+JSON.stringify({idle,after}));assert.ok(after.y>.60,'advance upright '+after.y);
 run(.8);const settled=lab.position(0);run(.6);const stopped=lab.position(0);assert.ok(Math.hypot(stopped.x-settled.x,stopped.z-settled.z)<.16,'stop drift');assert.ok(stopped.y>.60,'stop upright');
 run(.8,-1,0);const back=lab.position(0);assert.ok(back.x<stopped.x-.10,'retreat');run(.8,0,1);assert.ok(lab.position(0).z>back.z+.10,'lateral');
 assert.ok(lab.metrics().steps[0]>=2,'steps completed');console.log(JSON.stringify({movement:engine,idle:idle.toArray(),after:after.toArray(),stopped:stopped.toArray(),steps:lab.metrics().steps}));
 }finally{lab.dispose();}
});

import {Actions,stickVector} from './actions';
test('joystick dead zone, proportional input and radial clamp',()=>{assert.deepEqual(stickVector(.01,.02),{x:0,z:0});assert.ok(stickVector(0,-.5).z<0);assert.ok(Math.abs(Math.hypot(...Object.values(stickVector(2,-2)))-1)<1e-6);});
test('action sequence queue and clinch enter / exit',()=>{const a=new Actions();a.press('jab');a.press('cross');a.update(.5,2,true);assert.equal(a.punch,'cross');a.press('clinch');assert.equal(a.mode,'entering');a.update(.1,1.2,true);assert.equal(a.mode,'clinch');a.press('clinch');assert.equal(a.mode,'exiting');a.update(.1,1.7,true);assert.equal(a.mode,'free');});
for(const engine of ['cannon','rapier'] as const)test(engine+' jab cross and clinch pose toggle',async()=>{const l=await createLab(engine);try{
 const tick=(seconds:number)=>{for(let i=0;i<Math.round(seconds/l.fixed);i++)l.step();};
 tick(.5);const old=l.metrics().hands[0][0];l.action('jab');tick(.2);assert.equal(l.metrics().action.punch,'jab');assert.ok(Math.hypot(...l.metrics().hands[0][0].map((v:number,i:number)=>v-old[i]))>.025,'jab hand moves');
 tick(.5);l.action('cross');tick(.2);assert.equal(l.metrics().action.punch,'cross');tick(.6);enterOrRelease(l);tick(7.5);assert.equal(l.metrics().action.mode,'clinch',JSON.stringify(l.metrics()));releaseTie(l);assert.equal(l.metrics().action.mode,'free');assert.ok(l.metrics().finite);
 }finally{l.dispose();}
});

import {combatAzimuth,screenMovement,smoothAzimuth} from './camera';
test('screen movement and follow camera at cardinal angles',()=>{
 for(const a of [0,Math.PI/2,Math.PI,-Math.PI/2]){
 const red=new T.Vector3(-Math.cos(a),0,Math.sin(a)),blue=new T.Vector3(0,0,0);
 const yaw=combatAzimuth(red,blue);
 const right=screenMovement({x:1,z:0},yaw),up=screenMovement({x:0,z:-1},yaw);
 const toward=blue.clone().sub(red).normalize();
 assert.ok(right.x*toward.x+right.z*toward.z>.999);assert.ok(Math.abs(up.x*toward.x+up.z*toward.z)<1e-6);
 }
 assert.ok(Math.abs(smoothAzimuth(Math.PI-.01,-Math.PI+.01,.1)-(Math.PI-.01))<.03);
});
test('close clinch buttons map to elbows, extended release restores punches',()=>{const a=new Actions();a.press('clinch');a.update(.1,1.2,true);a.update(.1,.8,true);a.press('jab');assert.equal(a.punch,'leadElbow');a.press('cross');a.update(.6,.8,true);assert.equal(a.punch,'rearElbow');a.press('clinch');assert.ok(a.extending);a.update(.5,1.18,true);assert.equal(a.mode,'clinch');a.press('clinch');a.update(.1,1.7,true);a.press('jab');assert.equal(a.punch,'jab');});
for(const engine of ['cannon','rapier'] as const)test(engine+' move with attack and contextual elbow animation',async()=>{const l=await createLab(engine);try{
 const tick=(seconds:number,x=0,z=0)=>{for(let i=0;i<Math.round(seconds/l.fixed);i++)l.step({x,z});};
 tick(.5);const start=l.position(0);l.action('jab');tick(.25,0,-1);assert.equal(l.metrics().action.punch,'jab');assert.ok(l.position(0).z<start.z-.015,'move during jab');
 tick(.6);enterOrRelease(l);tick(7.5);assert.equal(l.metrics().action.mode,'clinch');
 approachTie(l);const h=l.metrics().hands[0][0];l.action('jab');tick(.25);assert.equal(l.metrics().action.punch,'leadElbow');assert.ok(Math.hypot(...l.metrics().hands[0][0].map((v:number,i:number)=>v-h[i]))>.015,'lead elbow animation');
 tick(.5);l.action('cross');tick(.25);assert.equal(l.metrics().action.punch,'rearElbow');assert.ok(l.metrics().finite);
 releaseTie(l);assert.equal(l.metrics().action.mode,'free');
 }finally{l.dispose();}
});

import {followGoal,trackingYaw,sideForView,angleDelta} from './camera';
test('Arcade responds faster than Cinematic, shortest arc and bounded rotation',()=>{
 const arcade=trackingYaw(0,1,.1,'arcade'),cinema=trackingYaw(0,1,.1,'cinematic');
 assert.ok(arcade>cinema&&cinema>0);assert.ok(arcade<=.5&&cinema<=.18+1e-8);
 assert.ok(Math.abs(trackingYaw(Math.PI-.01,-Math.PI+.01,.1,'arcade')-(Math.PI-.01))<.03);
});
test('side lock preserves chosen ordering; unlocked arena view permits exchange without discontinuity',()=>{
 for(const side of [1,-1] as const)for(let i=0;i<=360;i++){
  const yaw=i*Math.PI/180;for(const mode of ['arcade','cinematic'] as const){
   assert.equal(sideForView(yaw,followGoal(yaw,mode,true,side,0)),side);
  }
 }
 assert.equal(sideForView(0,followGoal(0,'arcade',false,1,0)),1);
 assert.equal(sideForView(Math.PI,followGoal(Math.PI,'arcade',false,1,0)),-1);
 for(let i=1;i<=360;i++)assert.ok(Math.abs(angleDelta(followGoal((i-1)*Math.PI/180,'arcade',false,1,0),followGoal(i*Math.PI/180,'arcade',false,1,0)))<.03);
});

import {PracticeHealth,sweptContact} from './impact';
test('practice hit deduplication, recovery delay and knockdown',()=>{const h=new PracticeHealth();assert.ok(h.land(0,1,'body',20));assert.equal(h.health[1],80);assert.equal(h.land(0,1,'body',20),false);h.tick(1.9);assert.equal(h.health[1],80);h.tick(.2);assert.ok(h.health[1]>80);for(let i=2;i<8;i++)h.land(0,i,'body',20);assert.equal(h.health[1],0);assert.equal(h.knockdowns[1],1);h.tick(1.9);assert.equal(h.health[1],0);assert.equal(h.canRise(1),false);h.tick(.2);assert.ok(h.health[1]>0&&h.health[1]<100);assert.ok(h.canRise(1));h.tick(3);assert.equal(h.health[1],100);assert.equal(h.land(0,99,'body',20),false);h.ready(1);assert.ok(h.land(0,99,'body',20));});
test('swept proxy checks contact and misses',()=>{const t=[{zone:'body',center:new T.Vector3(),radius:.2}];assert.ok(sweptContact({point:new T.Vector3(-1,0,0),targets:t},{point:new T.Vector3(1,0,0),targets:t},.1));assert.equal(sweptContact({point:new T.Vector3(-1,1,0),targets:t},{point:new T.Vector3(1,1,0),targets:t},.1),null);});
for(const engine of ['cannon','rapier'] as const)test(engine+' practice miss, approach, hit and push recovery',async()=>{const l=await createLab(engine);try{
 const tick=(s:number,x=0)=>{for(let i=0;i<Math.round(s/l.fixed);i++)l.step({x,z:0});};
 tick(.5);l.action('jab');tick(.7);assert.equal(l.metrics().practice.hits[0],0);
 for(let n=0;n<1200&&l.metrics().arenaGap>.76;n++){const d=l.position(1).sub(l.position(0));d.y=0;d.normalize();l.step({x:d.x,z:d.z});}tick(.4);for(let i=0;i<5;i++){l.action(i%2?'cross':'jab');tick(.6);}
 console.log('practice contacts',engine,JSON.stringify(l.metrics().practice),l.metrics().positions);assert.ok(l.metrics().practice.hits[0]>0,'close attack contact');
 l.perturb();tick(.7);assert.ok(l.metrics().practice.down[1]);tick(9);assert.ok(l.position(1).y>.60,'recovery height');assert.ok(l.metrics().finite);
 }finally{l.dispose();}
});

import './asset.test';

test('Cannon repeated recovery restores visual and physical feet and stays standing',async()=>{
 const l=await createLab('cannon');try{
  const tick=(seconds:number)=>{for(let i=0;i<Math.round(seconds/l.fixed);i++){l.step();l.sync();}};
  tick(.5);const base=l.metrics(),baseFeet=base.feet[1].map((f:number[])=>f[1]);
  for(let round=0;round<3;round++){
   l.perturb();tick(.7);assert.ok(l.metrics().recovering[1]);
   tick(1.7);assert.ok(l.metrics().gettingUp[1]);
   const blend=l.metrics();for(let j=0;j<2;j++)assert.ok(new T.Vector3(...blend.feet[1][j]).distanceTo(new T.Vector3(...blend.visualFeet![1][j]))<.03,'get-up mesh follows body');
   tick(3);assert.equal(l.metrics().recovering[1],false);
   for(let j=0;j<8;j++){tick(.25);const m=l.metrics();assert.ok(m.heights[1]>.60);assert.ok(m.finite);
    for(let k=0;k<2;k++){assert.ok(Math.abs(m.feet[1][k][1]-baseFeet[k])<.12,'foot height remains near standing baseline');assert.ok(new T.Vector3(...m.feet[1][k]).distanceTo(new T.Vector3(...m.visualFeet![1][k]))<.03,'foot mesh matches collider');}
   }
  }
 }finally{l.dispose();}
});

import {combatFrame,cameraDirection,fighterEyeView,firstPersonFov} from './camera';
test('close camera zooms in with full-body margin at both screen orientations',()=>{
 const pair=(gap:number)=>[-gap/2,gap/2].flatMap(x=>[new T.Vector3(x,.06,0),new T.Vector3(x,1.85,0),new T.Vector3(x+.2,.9,.15)]);
 for(const aspect of [.9,1.8]){
  const dir=cameraDirection(0),wide=combatFrame(pair(4.5),aspect,48,dir),close=combatFrame(pair(.72),aspect,48,dir);
  assert.ok(close.distance<wide.distance);
  const camera=new T.PerspectiveCamera(48,aspect,.05,50);camera.position.copy(close.center).addScaledVector(dir,close.distance);camera.lookAt(close.center);camera.updateMatrixWorld();
  for(const p of pair(.72)){const v=p.clone().project(camera);assert.ok(Math.abs(v.x)<.90&&Math.abs(v.y)<.90);}
 }
});
test('fighter POV follows native head position and gaze with stable floor clearance',()=>{
 for(const yaw of [0,.75,Math.PI,-2.2])for(const pitch of [-.8,0,.8]){
  const rotation=new T.Quaternion().setFromEuler(new T.Euler(0,yaw,pitch,'YXZ')),head=new T.Vector3(1,1.65,2),forward=new T.Vector3(1,0,0).applyQuaternion(rotation);
  const view=fighterEyeView({position:head,rotation,fallback:new T.Vector3(1,0,0)});
  assert.ok(view.direction.dot(forward)>.99);assert.ok(view.eye.clone().sub(head).dot(forward)>.17);assert.ok(view.eye.distanceTo(head)<.23);assert.ok(view.focus.distanceTo(view.eye)>1.99);
  const backYaw=Math.atan2(-view.direction.x,-view.direction.z),walk=screenMovement({x:0,z:-1},backYaw),heading=forward.clone().setY(0).normalize();
  assert.ok(walk.x*heading.x+walk.z*heading.z>.99,'up walks along visible forward direction');
 }
 const floor=fighterEyeView({position:new T.Vector3(0,.07,0),rotation:new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-Math.PI/2),fallback:new T.Vector3(0,0,-1)});
 assert.ok(floor.eye.y>=.10&&floor.direction.toArray().every(Number.isFinite));assert.ok(firstPersonFov(.65)>firstPersonFov(2));assert.ok(firstPersonFov(2)>48);
});
test('close fixed focus in 1v1 through 1v20 follows the live pair rather than the arena',()=>{
 for(const count of [1,2,5,20]){
  const l=createCrowd(new T.Scene(),count,'classic','classic',['classic'],'idle');
  try{
   for(let i=0;i<24;i++)l.step();{/* LOCK-001: the close camera only shows an opponent the player is locked on to, within 2.5 m */const tp=l.position(l.metrics().playerTarget);(l as any).debugPlace(0,{x:tp.x-1.6,z:tp.z},0);for(let i=0;i<3;i++)l.step();}l.sync();const metrics=l.metrics(),focus=l.cameraFocus(),all=l.bodyPoints(),head=l.fighterEye();
   assert.equal(focus.target,metrics.playerTarget);assert.ok(focus.target!==null);assert.equal(focus.points.length,34,'only two canonical body chains');
   assert.equal(all.length,17*(count+1));assert.ok(head.position.y>1.3&&head.position.y<2.05);assert.ok(head.position.distanceTo(l.rigPose()!.head.p)<.15);
   for(const aspect of [.65,1.8]){
    const pairDir=cameraDirection(combatAzimuth(focus.player,focus.opponent!)),f=combatFrame(focus.points,aspect,48,pairDir,.25);
    if(count>=5){const wide=combatFrame(all,aspect,48,new T.Vector3(0,.95,1).normalize(),.25);assert.ok(f.distance<wide.distance,'pair focus never fits distant unrelated avatars');}
    const camera=new T.PerspectiveCamera(48,aspect,.05,50);camera.position.copy(f.center).addScaledVector(pairDir,f.distance);camera.lookAt(f.center);camera.updateMatrixWorld();
    assert.ok(focus.points.every(p=>{const v=p.clone().project(camera);return Math.abs(v.x)<.98&&Math.abs(v.y)<.98&&v.z>-1&&v.z<1;}));
   }
   // A real sequence lock is not replaced by another nearby fighter or by
   // camera changes; the camera never changes combat state.
   assert.ok(l.beginSequence());const target=l.metrics().sequenceTarget;l.step();assert.equal(l.cameraFocus().target,target);l.endSequence();
  }finally{l.dispose();}
 }
});
test('legacy Cannon and Rapier camera adapters retain pair and eye data without stepping the simulation',async()=>{
 for(const engine of ['cannon','rapier'] as const){
  const l=await createLab(engine);try{for(let i=0;i<12;i++)l.step();l.sync();const ticks=l.metrics().ticks,focus=l.cameraFocus(),head=l.fighterEye(),view=fighterEyeView(head);
   assert.equal(focus.target,1);assert.ok(focus.points.length>=28);assert.ok(head.position.y>1.1&&head.position.y<2.2,engine+' head height '+head.position.y);assert.ok(view.eye.toArray().every(Number.isFinite));assert.equal(l.metrics().ticks,ticks);
  }finally{l.dispose();}
 }
});
test('clinch context preserves both hook buttons before and after release',()=>{
 const a=new Actions();a.press('clinch');a.update(.1,1.2,true);a.press('leadHook');assert.equal(a.punch,'leadHook');a.update(.6,1.2,true);a.press('rearHook');assert.equal(a.punch,'rearHook');a.press('clinch');a.update(.1,1.7,true);a.press('leadHook');assert.equal(a.punch,'leadHook');
});
test('Cannon clinch lead and rear elbows must register real contact and damage',async()=>{
 const l=await createLab('cannon');try{
  const tick=(s:number)=>{for(let i=0;i<Math.round(s/l.fixed);i++)l.step();};
  tick(.5);enterOrRelease(l);tick(9);assert.equal(l.metrics().action.mode,'clinch');approachTie(l);
  for(const action of ['jab','cross'] as const){const before=l.metrics().practice.hits[0];l.action(action);tick(.6);const m=l.metrics();assert.ok(m.practice.hits[0]>before,action+' failed to land '+JSON.stringify(m));assert.ok(m.practice.health[1]<100);}
 }finally{l.dispose();}
});
test('Cannon active clinch cycles opposing punches, knees and elbows and lands damage',async()=>{
 const l=await createLab('cannon');try{
  const tick=(s:number,mode:'idle'|'active'='idle')=>{for(let i=0;i<Math.round(s/l.fixed);i++)l.step({x:0,z:0},mode);};
  tick(.5);enterOrRelease(l);tick(9);assert.equal(l.metrics().opponentAction.count,0);
  const seen=new Set<string>();for(let i=0;i<Math.round(5.0/l.fixed);i++){l.step({x:0,z:0},'active');const m=l.metrics();if(m.opponentAction.punch)seen.add(m.opponentAction.punch);}
  assert.ok(seen.has('leadElbow')&&[...seen].some(s=>/knee/i.test(s)),JSON.stringify([...seen]));
  assert.ok(l.metrics().practice.hits[1]>0,'opponent contact');assert.ok(l.metrics().finite);
 }finally{l.dispose();}
});

import {SKINS} from './skins';
for(const engine of ['cannon','rapier'] as const)test(engine+' all ten appearances switch without moving fighters or resetting health',async()=>{
 const l=await createLab(engine);try{
  for(let i=0;i<30;i++)l.step();const before=l.metrics();
  assert.equal(new Set(SKINS.map(s=>s.id)).size,10);
  for(const s of SKINS){l.setSkin(0,s.id);l.setSkin(1,s.id);l.sync();const m=l.metrics();assert.deepEqual(m.skins,[s.id,s.id]);assert.deepEqual(m.positions,before.positions);assert.deepEqual(m.practice.health,before.practice.health);assert.deepEqual(m.bodies,before.bodies);}
  l.setSkin(0,'boxer');l.setSkin(1,'topknot');assert.deepEqual(l.metrics().skins,['boxer','topknot']);
  for(let i=0;i<60;i++)l.step({x:1,z:0});l.sync();assert.ok(l.metrics().finite);
 }finally{l.dispose();}
});

import {contextualStrike} from './actions';
test('automatic range switches elbow and knee actions with hysteresis, without entering clinch',()=>{
 const a=new Actions();a.update(.016,1.1,true);a.press('jab');assert.equal(a.punch,'jab');
 a.update(1,.90,true);assert.equal(a.mode,'free');assert.equal(a.close,true);
 a.press('cross');assert.equal(a.punch,'rearElbow');
 a.update(1,.96,true);assert.equal(a.close,true);a.press('leadKick');assert.equal(a.punch,'leadKnee');
 a.update(1,1.01,true);assert.equal(a.close,false);a.press('rearKick');assert.equal(a.punch,'rearKick');
 assert.equal(contextualStrike('rearKick',false,true),'rearKnee');
});
test('Cannon close free range elbows land without clinch button',async()=>{
 const l=await createLab('cannon');try{
  for(let n=0;n<900&&!l.metrics().action.close;n++)l.step({x:1,z:0});
  for(let n=0;n<30;n++)l.step();
  assert.equal(l.metrics().action.mode,'free');assert.ok(l.metrics().action.close);
  for(const action of ['jab','cross'] as const){const hits=l.metrics().practice.hits[0];l.action(action);for(let n=0;n<36;n++)l.step();assert.ok(l.metrics().practice.hits[0]>hits,action+' close elbow missed '+JSON.stringify(l.metrics()));}
 }finally{l.dispose();}
});
test('Cannon mutual collar tie closes distance and both knees register contact',async()=>{
 const l=await createLab('cannon');try{
  enterOrRelease(l);for(let n=0;n<600;n++)l.step();approachTie(l);const m=l.metrics();
  assert.equal(m.clinchGrip,'mutual right collar tie / left elbow control');assert.ok(l.position(0).distanceTo(l.position(1))>.68&&l.position(0).distanceTo(l.position(1))<.91);
  for(const action of ['leadKick','rearKick'] as const){const hits=l.metrics().practice.hits[0];l.action(action);for(let n=0;n<46;n++)l.step();assert.ok(l.metrics().practice.hits[0]>hits,action+' knee missed '+JSON.stringify(l.metrics()));}
 }finally{l.dispose();}
});

test('Cannon lead and rear kicks miss at long distance and land at kick range',async()=>{
 for(const action of ['leadKick','rearKick'] as const){
  const l=await createLab('cannon');try{
   const tick=(n:number)=>{for(let k=0;k<n;k++)l.step();};
   l.action(action);tick(55);assert.equal(l.metrics().practice.hits[0],0,'long range kick must miss');
   for(let n=0;n<900&&l.position(0).distanceTo(l.position(1))>1.10;n++)l.step({x:1,z:0});
   tick(24);assert.equal(l.metrics().action.close,false);assert.equal(l.metrics().action.mode,'free');
   l.action(action);assert.equal(l.metrics().action.punch,action);tick(55);
   assert.ok(l.metrics().practice.hits[0]>0,action+' failed to register '+JSON.stringify(l.metrics()));
  }finally{l.dispose();}
 }
});

for(const engine of ['cannon','rapier'] as const)test(engine+' health regenerates during phased get-up; attacker remains active; stable return',async()=>{
 const l=await createLab(engine);try{
  const tick=(s:number)=>{for(let n=0;n<Math.round(s/l.fixed);n++){l.step();l.sync();}};
  l.perturb();tick(1.8);assert.equal(l.metrics().practice.health[1],0);assert.equal(l.metrics().gettingUp[1],false);
  tick(.35);assert.ok(l.metrics().practice.health[1]>0&&l.metrics().practice.health[1]<100);assert.equal(l.metrics().gettingUp[1],true);
  const count=l.metrics().action.count,hits=l.metrics().practice.hits[0];l.action('jab');assert.equal(l.metrics().action.count,count+1);
  const phases=new Set<string>();let previous=l.position(1);
  for(let n=0;n<Math.round(3.2/l.fixed);n++){l.step();l.sync();const m=l.metrics(),p=l.position(1);phases.add(m.recoveryPhase[1]);assert.ok(p.distanceTo(previous)<.25,'no pelvis teleport');previous=p;assert.ok(m.finite);}
  assert.equal(l.metrics().practice.hits[0],hits);assert.ok(phases.has('Post hand & lift hips')&&phases.has('Withdraw leg & plant feet')&&phases.has('Rise into guard'));
  assert.equal(l.metrics().recovering[1],false);assert.equal(l.metrics().practice.health[1],100);tick(1);assert.ok(l.position(1).y>.60,'stable after rise');
 }finally{l.dispose();}
});

import {stickGesture} from './actions';
import {constrainArena,fenceBehind,ARENA_RADIUS} from './gait';
test('joystick modifiers preserve hand and leg selection and close knees',()=>{
 assert.equal(stickGesture(0,-.9),'up');assert.equal(stickGesture(0,.9),'down');assert.equal(stickGesture(.6,.6),'guard');
 for(const [button,up,down] of [['jab','leadLeap','leadBodyPunch'],['cross','rearLeap','rearBodyPunch'],['leadKick','leadHighKick','leadLowKick'],['rearKick','rearHighKick','rearLowKick']] as const){assert.equal(contextualStrike(button,false,false,'up'),up);assert.equal(contextualStrike(button,false,false,'down'),down);}
 assert.equal(contextualStrike('leadKick',true,false,'up'),'leadKnee');
 const a=new Actions();a.press('jab','up');assert.equal(a.punch,'leadLeap');a.press('cross','down');a.update(1,1.2,true);assert.equal(a.punch,'rearBodyPunch');
});
test('fence stops outward movement and prevents timer-only escape when pinned',()=>{
 const p=constrainArena(new T.Vector3(5,0,0));assert.equal(p.x,ARENA_RADIUS);assert.ok(fenceBehind(p,new T.Vector3(1,0,0)));
 const a=new Actions();a.press('clinch');a.update(.1,1.2,true);a.press('clinch');a.update(2.1,.85,true,false);assert.equal(a.mode,'clinch');a.update(.1,1.18,true,false);a.press('clinch');a.update(.2,1.6,true,false);assert.equal(a.mode,'free');
});
test('Cannon approach opponent initiates collar tie automatically and push off separates',async()=>{
 const l=await createLab('cannon');try{for(let n=0;n<600&&l.metrics().action.mode!=='clinch';n++)l.step({x:0,z:0},'seek');assert.equal(l.metrics().action.mode,'clinch');releaseTie(l);assert.equal(l.metrics().action.mode,'free');assert.ok(l.position(0).distanceTo(l.position(1))>1.3);l.step({x:0,z:0},'idle',.6,'guard');assert.ok(l.metrics().guarding);}finally{l.dispose();}
});

function approachTie(l:Awaited<ReturnType<typeof createLab>>){
 for(let n=0;n<600&&l.metrics().arenaGap>.79;n++){const d=l.position(1).sub(l.position(0));d.y=0;d.normalize();l.step({x:d.x,z:d.z});}
 for(let n=0;n<24;n++)l.step();
 assert.equal(l.metrics().action.clinchRange,'close',JSON.stringify(l.metrics()));
}
function releaseTie(l:Awaited<ReturnType<typeof createLab>>){
 if(l.metrics().action.clinchRange==='close'){enterOrRelease(l);for(let n=0;n<160&&l.metrics().action.extending;n++)l.step();assert.equal(l.metrics().action.mode,'clinch');assert.equal(l.metrics().action.clinchRange,'extended',JSON.stringify(l.metrics()));}
 enterOrRelease(l);for(let n=0;n<160&&l.metrics().action.mode==='exiting';n++)l.step();
}
test('release is conditional: frame first, pressure can reclose, extended release succeeds only at separation',()=>{
 const a=new Actions();a.press('clinch');a.update(.1,1.2,true);assert.equal(a.clinchRange,'extended');a.update(.1,.80,true);a.press('clinch');assert.ok(a.extending);assert.equal(a.mode,'clinch');a.update(.5,1.15,true);a.press('clinch');assert.equal(a.mode,'exiting');a.update(.1,.97,true,true,true);assert.equal(a.mode,'clinch');a.update(.1,1.18,true);a.press('clinch');a.update(.1,1.45,true);assert.equal(a.mode,'free');
});
for(const engine of ['cannon','rapier'] as const)test(engine+' independent free arena movement, extended tie, close and retreat',async()=>{
 const l=await createLab(engine);try{
  for(let n=0;n<600;n++)l.step({x:-1,z:0},'idle');const first=l.metrics();assert.ok(first.positions[0][0]<-3.0);assert.ok(first.arenaGap>4.2);assert.ok(Math.abs(first.positions[1][0]-1.35)<.25);
  /* the opponent walks the other way (blue input; the retreat opponent mode was removed) */for(let n=0;n<600;n++)l.step({x:-1,z:0},'idle',.6,'neutral',{x:1,z:0});const wide=l.metrics();assert.ok(wide.arenaGap>6.2,JSON.stringify(wide));assert.equal(wide.action.mode,'free');
  for(let n=0;n<1200&&l.metrics().arenaGap>1.6;n++){const d=l.position(1).sub(l.position(0));d.y=0;d.normalize();l.step({x:d.x,z:d.z});}
  enterOrRelease(l);for(let n=0;n<600&&l.metrics().action.mode!=='clinch';n++)l.step();assert.equal(l.metrics().action.clinchRange,'extended');assert.equal(l.metrics().action.mode,'clinch');
  approachTie(l);for(let n=0;n<450;n++){const d=l.position(0).sub(l.position(1));d.y=0;d.normalize();l.step({x:d.x,z:d.z});}assert.equal(l.metrics().action.mode,'free');assert.ok(l.metrics().arenaGap>1.40);
 }finally{l.dispose();}
});

test('Cannon fence frame maintains tie before second release and displaces opponent',async()=>{
 const l=await createLab('cannon');try{
  for(let n=0;n<450;n++)l.step({x:-1,z:0},'idle');
  assert.ok(l.metrics().atFence[0]);
  for(let n=0;n<900&&!(l.metrics().action.mode==='clinch'&&l.metrics().action.clinchRange==='close');n++)l.step({x:0,z:0},'seek');
  assert.equal(l.metrics().action.clinchRange,'close',JSON.stringify(l.metrics()));assert.ok(l.metrics().atFence[0]);
  const red=l.position(0),blue=l.position(1);
  enterOrRelease(l);for(let n=0;n<180&&l.metrics().action.extending;n++)l.step();
  assert.equal(l.metrics().action.mode,'clinch');assert.equal(l.metrics().action.clinchRange,'extended',JSON.stringify(l.metrics()));
  assert.ok(l.position(1).distanceTo(blue)>.16,'opponent displaced by frame');assert.ok(l.position(0).distanceTo(red)<.25,'backed fighter does not go through fence');
  enterOrRelease(l);for(let n=0;n<160&&l.metrics().action.mode==='exiting';n++)l.step();
  assert.equal(l.metrics().action.mode,'free',JSON.stringify(l.metrics()));
 }finally{l.dispose();}
});
test('wide arena camera frame preserves both fighters at raised angle in portrait and landscape',()=>{
 const points=[-3.45,3.45].flatMap(x=>[new T.Vector3(x,.04,0),new T.Vector3(x,1.8,0),new T.Vector3(x+.18,.9,.16)]);
 for(const aspect of [.55,2.2]){const direction=new T.Vector3(0,.78,1).normalize(),f=combatFrame(points,aspect,48,direction,.3),c=new T.PerspectiveCamera(48,aspect,.05,50);c.position.copy(f.center).addScaledVector(direction,f.distance);c.lookAt(f.center);c.updateMatrixWorld();assert.ok(c.position.y>2.2);for(const p of points){const q=p.clone().project(c);assert.ok(Math.abs(q.x)<.95&&Math.abs(q.y)<.95);}}
});

test('Cannon angular footwork can remove directional fence pin without dropping the tie',async()=>{
 const l=await createLab('cannon');try{
  for(let n=0;n<450;n++)l.step({x:-1,z:0});
  for(let n=0;n<900&&!(l.metrics().action.mode==='clinch'&&l.metrics().action.clinchRange==='close');n++)l.step({x:0,z:0},'seek');
  assert.ok(l.metrics().pinned[0]);const before=l.position(0);
  for(let n=0;n<600&&l.metrics().pinned[0];n++){const d=l.position(1).sub(l.position(0));d.y=0;d.normalize();l.step({x:-d.z,z:d.x});}
  assert.equal(l.metrics().action.mode,'clinch');assert.equal(l.metrics().pinned[0],false,JSON.stringify(l.metrics()));assert.ok(l.position(0).distanceTo(before)>.3);
  releaseTie(l);assert.equal(l.metrics().action.mode,'free');
 }finally{l.dispose();}
});

import {coupleClinch} from './clinch-motion';
test('clinch lateral differential rotates; matched input translates; inward pressure is reduced',()=>{
 const axis=new T.Vector3(1,0,0),zero={x:0,z:0},down={x:0,z:1},up={x:0,z:-1};
 const one=coupleClinch(down,zero,axis);assert.ok(one.red.z>.5&&one.blue.z<-.5);assert.equal(one.translation,0);
 const both=coupleClinch(down,down,axis);assert.equal(both.rotation,0);assert.equal(both.red.z,1);assert.equal(both.blue.z,1);
 const opposed=coupleClinch(down,up,axis);assert.ok(opposed.rotation>one.rotation);assert.equal(opposed.translation,0);
 assert.ok(coupleClinch({x:1,z:0},zero,axis).red.x<1);assert.equal(coupleClinch({x:-1,z:0},zero,axis).red.x,-1);
});
test('Cannon unilateral clinch turn changes pair angle while matched inputs translate',async()=>{
 const l=await createLab('cannon');try{
 enterOrRelease(l);for(let n=0;n<600&&l.metrics().action.mode!=='clinch';n++)l.step();approachTie(l);
 const before=l.position(1).sub(l.position(0)),center=l.position(0).add(l.position(1)).multiplyScalar(.5);
 for(let n=0;n<65;n++){const d=l.position(1).sub(l.position(0)).setY(0).normalize();l.step({x:-d.z,z:d.x});}
 const after=l.position(1).sub(l.position(0));assert.ok(before.angleTo(after)>.28,'pair turns');assert.equal(l.metrics().action.mode,'clinch');
 assert.ok(l.position(0).add(l.position(1)).multiplyScalar(.5).distanceTo(center)<.4,'unilateral input primarily rotates');
 const mid=l.position(0).add(l.position(1)).multiplyScalar(.5),axis=after.clone().setY(0).normalize(),v={x:-axis.z,z:axis.x};
 for(let n=0;n<60;n++)l.step(v,'idle',.6,'neutral',v);
 assert.ok(l.position(0).add(l.position(1)).multiplyScalar(.5).distanceTo(mid)>.25,'matched pair walks together');assert.equal(l.metrics().action.mode,'clinch');
 }finally{l.dispose();}
});
test('Cannon lead and rear high kicks require head contact and halt travel',async()=>{
 for(const a of ['leadKick','rearKick'] as const){const l=await createLab('cannon');try{
 for(let n=0;n<900&&l.metrics().arenaGap>1.03;n++)l.step({x:1,z:0});
 for(let n=0;n<24;n++)l.step();assert.equal(l.metrics().action.close,false);
 const start=l.position(0);l.action(a,'up');assert.ok(l.metrics().action.punch?.includes('HighKick'));
 for(let n=0;n<50;n++)l.step({x:0,z:-1});
 const m=l.metrics();assert.ok(Math.abs(l.position(0).z-start.z)<.18,'head kick stops travel');
 assert.ok(m.practice.hits[0]>0&&m.practice.last.includes('head'),a+' must land head '+JSON.stringify(m));
 assert.equal(m.practice.health[1],60,'clean high kick doubles from 20 to 40');
 }finally{l.dispose();}}
});

import {clinchScreenMovement} from './camera';
test('held clinch down input remains tangent through full rotation',()=>{
 const p=new T.Vector3();for(let k=0;k<360;k+=10){const q=new T.Vector3(Math.cos(k*Math.PI/180),0,Math.sin(k*Math.PI/180));const v=clinchScreenMovement({x:0,z:1},p,q,1);assert.ok(Math.abs(v.x*q.x+v.z*q.z)<1e-6);assert.ok(Math.abs(Math.hypot(v.x,v.z)-1)<1e-6);}
});

test('both hook buttons select head or body by gesture; only jab and cross select elbows in clinch',()=>{
 for(const [a,h,b,e] of [['leadHook','leadHook','leadBodyHook','leadElbow'],['rearHook','rearHook','rearBodyHook','rearElbow']] as const){
 assert.equal(contextualStrike(a,false,false),h);assert.equal(contextualStrike(a,false,false,'down'),b);
 for(const close of [false,true])for(const g of ['neutral','up','down','guard'] as const)assert.equal(contextualStrike(a,close,true,g),g==='down'?b:h);
 }
 for(const g of ['neutral','up','down','guard'] as const){assert.equal(contextualStrike('jab',false,true,g),'leadElbow');assert.equal(contextualStrike('cross',false,true,g),'rearElbow');}
});
for(const engine of ['cannon','rapier'] as const)test(engine+' both guard directions preserve blocking and reduce forward/back speed',async()=>{
 for(const sign of [-1,1]){const g=await createLab(engine),n=await createLab(engine);try{
 const v={x:sign*.7,z:.7};g.step(v,'idle',.6,'guard');n.step(v);assert.ok(g.metrics().guarding);assert.ok(sign*g.metrics().lastCommand.x>0);assert.ok(Math.hypot(g.metrics().lastCommand.x,g.metrics().lastCommand.z)<Math.hypot(n.metrics().lastCommand.x,n.metrics().lastCommand.z));assert.ok(Math.abs(g.metrics().lastCommand.z)<1e-8);
 }finally{g.dispose();n.dispose();}}
});
test('Cannon extended clinch elbow attempts miss at full reach',async()=>{
 const l=await createLab('cannon');try{enterOrRelease(l);for(let n=0;n<450&&l.metrics().action.mode!=='clinch';n++)l.step();for(let n=0;n<30;n++)l.step();assert.equal(l.metrics().action.clinchRange,'extended');
 const hits=l.metrics().practice.hits[0];l.action('jab');assert.equal(l.metrics().action.punch,'leadElbow');for(let n=0;n<38;n++)l.step();assert.equal(l.metrics().practice.hits[0],hits);
 }finally{l.dispose();}
});
test('Cannon lead and rear hooks register the intended head and body targets',async()=>{
 for(const a of ['leadHook','rearHook'] as const)for(const g of ['neutral','down'] as const){const l=await createLab('cannon');try{
 for(let n=0;n<900&&l.metrics().arenaGap>1.05;n++)l.step({x:1,z:0});for(let n=0;n<24;n++)l.step();assert.equal(l.metrics().action.close,false);
 l.action(a,g);for(let n=0;n<38;n++)l.step();const m=l.metrics();assert.ok(m.practice.hits[0]>0,a+' '+g+' missed '+JSON.stringify(m));assert.ok(g==='down'?/body|abdomen/.test(m.practice.last):m.practice.last.includes('head'),m.practice.last);
 }finally{l.dispose();}}
});

test('clinch axial commands distinguish opposing pressure, yielding drive and mutual retreat',()=>{
 const d=new T.Vector3(1,0,0),right={x:1,z:0},left={x:-1,z:0};
 const still=coupleClinch(right,left,d);assert.equal(still.interaction,'stalemate');assert.equal(Math.abs(still.red.x)+Math.abs(still.blue.x),0);
 const rd=coupleClinch(right,right,d);assert.equal(rd.interaction,'red-drives');assert.ok(rd.red.x>.5&&rd.blue.x>.5);assert.equal(rd.red.x,rd.blue.x);
 const bd=coupleClinch(left,left,d);assert.equal(bd.interaction,'blue-drives');assert.ok(bd.red.x<-.5&&bd.blue.x<-.5);assert.equal(bd.red.x,bd.blue.x);
 const exit=coupleClinch(left,right,d);assert.equal(exit.interaction,'mutual-retreat');assert.ok(exit.red.x<0&&exit.blue.x>0);
 const turn=coupleClinch({x:.6,z:.5},{x:-.6,z:-.5},d);assert.equal(turn.interaction,'stalemate');assert.ok(Math.abs(turn.rotation)>.5);
});
for(const engine of ['cannon','rapier'] as const)test(engine+' contested pressure holds; yielding drive moves both; bilateral retreat releases without a button',async()=>{
 const l=await createLab(engine);try{
 enterOrRelease(l);for(let n=0;n<600&&l.metrics().action.mode!=='clinch';n++)l.step();approachTie(l);
 const tickPair=(rn:number,bn:number,n:number)=>{for(let k=0;k<Math.round(n/60/l.fixed);k++){const d=l.position(1).sub(l.position(0)).setY(0).normalize();l.step({x:d.x*rn,z:d.z*rn},'idle',.6,'neutral',{x:d.x*bn,z:d.z*bn});}};
 const mid=()=>l.position(0).add(l.position(1)).multiplyScalar(.5),start=mid(),gap=l.metrics().arenaGap;
 tickPair(1,-1,90);let m=l.metrics();assert.equal(m.clinchInteraction,'stalemate');assert.equal(m.action.mode,'clinch');assert.ok(mid().distanceTo(start)<.25);assert.ok(Math.abs(m.arenaGap-gap)<.16);
 const before=mid();tickPair(1,1,100);m=l.metrics();assert.equal(m.clinchInteraction,'red-drives');assert.ok(mid().distanceTo(before)>.30,JSON.stringify(m));assert.equal(m.action.mode,'clinch');
 const driven=mid();tickPair(-1,-1,100);m=l.metrics();assert.equal(m.clinchInteraction,'blue-drives');assert.ok(mid().distanceTo(driven)>.30);assert.equal(m.action.mode,'clinch');
 tickPair(-1,1,240);m=l.metrics();assert.equal(m.action.mode,'free',JSON.stringify(m));assert.ok(m.arenaGap>1.40);assert.ok(m.action.last.includes('Mutual retreat'));
 }finally{l.dispose();}
});
test('Cannon uncontested retreat automatically releases the extended tie',async()=>{
 const l=await createLab('cannon');try{
 enterOrRelease(l);for(let n=0;n<600&&l.metrics().action.mode!=='clinch';n++)l.step();approachTie(l);
 for(let n=0;n<180;n++){const d=l.position(0).sub(l.position(1)).setY(0).normalize();l.step({x:d.x,z:d.z});}
 assert.equal(l.metrics().action.mode,'free');assert.ok(l.metrics().arenaGap>=1.30);
 }finally{l.dispose();}
});

test('Cannon close clinch hook buttons use head and body strike trajectories',async()=>{for(const a of ['leadHook','rearHook'] as const)for(const g of ['neutral','down'] as const){const l=await createLab('cannon');try{enterOrRelease(l);for(let n=0;n<600&&l.metrics().action.mode!=='clinch';n++)l.step();approachTie(l);l.action(a,g);assert.equal(l.metrics().action.punch,g==='down'?(a==='leadHook'?'leadBodyHook':'rearBodyHook'):a);for(let n=0;n<38;n++)l.step();assert.ok(l.metrics().practice.hits[0]>0,a+' '+g+' missed '+JSON.stringify(l.metrics()));assert.ok(g==='down'?/body|abdomen/.test(l.metrics().practice.last):l.metrics().practice.last.includes('head'));}finally{l.dispose();}}});

import {createCrowd,crowdRoster,nearestTarget} from './crowd';
test('crowd roster sizes and independent nearest-target selection',()=>{const ids=SKINS.map(s=>s.id);assert.equal(new Set(crowdRoster(10,'all',ids)).size,10);assert.equal(crowdRoster(99,'all',ids).length,20);assert.deepEqual(crowdRoster(2,'boxer',ids),['boxer','boxer']);const p=[new T.Vector3(0,0,0),new T.Vector3(3,0,0),new T.Vector3(2.8,0,0)];assert.equal(nearestTarget(1,p,[true,true,true],'nearest'),2);assert.equal(nearestTarget(1,p,[true,true,true],'hunt'),2);assert.equal(nearestTarget(1,p,[true,true,true],'hunt',[0,1,1]),0);assert.equal(nearestTarget(1,p,[true,true,false],'nearest'),0);});
test('crowd 12 opponents spawn, choose nearest targets, attack each other and remain in bounds',()=>{const l=createCrowd(new T.Scene(),12,'all','classic',SKINS.map(s=>s.id),'nearest');try{assert.equal(l.metrics().count,13);for(let i=0;i<240;i++)l.step();const m=l.metrics();assert.ok(m.finite);assert.ok(m.positions.every(p=>Math.hypot(p[0],p[2])<=3.50001));assert.ok(m.targets.slice(1).some(t=>t>0));assert.ok(m.totalHits>0,JSON.stringify(m));assert.ok(l.bodyPoints().length>100);l.sync();}finally{l.dispose();}});
test('crowd clinch attacker with Teams sends both opponents at the player, exclusive pairs and active hits',()=>{const l=createCrowd(new T.Scene(),2,'all','classic',SKINS.map(s=>s.id),'clinch-attacker',{toughness:[5,1,1],teams:true});try{for(let i=0;i<180;i++){l.step();assert.ok(l.metrics().ties.every((j,i)=>j<0||l.metrics().ties[j]===i));}const m=l.metrics();assert.ok(m.activeTies>=1,JSON.stringify(m));assert.ok(m.targets.slice(1).every(t=>t===0));assert.ok(m.totalHits>0);assert.equal(m.recovering[0],false);}finally{l.dispose();}});
test('AUD-R01 crowd KO releases ties, excludes downed target and retains exclusive pair ownership',()=>{const l=createCrowd(new T.Scene(),2,'all','classic',SKINS.map(s=>s.id),'clinch-attacker');try{let tied=false,ko=false,rising=false,ready=false;for(let n=0;n<600;n++){l.step();const m=l.metrics();assert.ok(m.ties.every((j,i)=>j<0||m.ties[j]===i));tied||=m.activeTies>=1;if(m.recovering[0]){if(ko)assert.ok(m.targets.slice(1).every(j=>j!==0));ko=true;rising||=m.gettingUp[0];assert.equal(m.ties[0],-1);assert.ok(m.ties.slice(1).every(j=>j!==0));}else if(ko){ready=true;break;}}assert.ok(tied&&ko&&rising&&ready);}finally{l.dispose();}});

test('held straight punches reuse long-extension types, tap and modifiers retain existing action',()=>{
 for(const [a,s] of [['jab','leadExtended'],['cross','rearExtended']] as const){const x=new Actions();x.press(a);assert.equal(x.punch,a);const y=new Actions();y.press(a,'neutral',true);assert.equal(y.punch,s);assert.equal(contextualStrike(a,false,true,'neutral',true),a==='jab'?'leadElbow':'rearElbow');assert.equal(contextualStrike(a,true,false,'neutral',true),a==='jab'?'leadElbow':'rearElbow');assert.equal(contextualStrike(a,false,false,'up',true),a==='jab'?'leadLeap':'rearLeap');}
});
test('Cannon held jab/cross preserve preexisting hook trajectory contact',async()=>{for(const a of ['jab','cross'] as const){const l=await createLab('cannon');try{for(let n=0;n<900&&l.metrics().arenaGap>1.05;n++)l.step({x:1,z:0});for(let n=0;n<24;n++)l.step();l.action(a,'neutral',true);assert.equal(l.metrics().action.punch,a==='jab'?'leadExtended':'rearExtended');for(let n=0;n<38;n++)l.step();assert.ok(l.metrics().practice.hits[0]>0,JSON.stringify(l.metrics()));assert.ok(l.metrics().practice.last.includes('head'));}finally{l.dispose();}}});

import {Grapple,type AdvancedGround} from './grapple';
import {PROFILES,profileFor,MODE_STYLES} from './profiles';
const gi=(down=false,up=false,striking=false)=>({down,up,striking});
test('grapple contested takedown, interrupted hold, all four escape stages and inactivity',()=>{
 const g=new Grapple();for(let i=0;i<240;i++)g.updateStanding(1/60,true,[gi(true),gi(false,true)]);assert.equal(g.active,false);
 for(let i=0;i<60;i++)g.updateStanding(1/60,true,[gi(true),gi()]);assert.equal(g.position,'half-guard');assert.equal(g.top,0);
 for(let i=0;i<60;i++)g.updateGround(1/60,[gi(true),gi(false,true)],true);assert.equal(g.progress,0);
 for(const expected of ['turtle','one-knee','rear-body-lock',null]){for(let i=0;i<51;i++)g.updateGround(1/60,[gi(true,false,true),gi(false,true)],true);assert.equal(g.position,expected);}
 assert.equal(g.active,false);
 const h=new Grapple();h.updateStanding(3,true,[gi(),gi(true)]);assert.equal(h.top,1);assert.equal(h.damageScale(0),.6);assert.equal(h.damageScale(1),1);assert.equal(h.damageScale(0,'leadElbow'),.6);assert.equal(h.damageScale(1,'rearElbow'),1);h.updateGround(10,[gi(),gi(true)],false);assert.equal(h.active,true);
});
test('profiles distinguish tactics without modifying damage stats',()=>{assert.equal(Object.keys(PROFILES).length,10);assert.ok(PROFILES.wrestler.shot>PROFILES.boxer.shot);assert.equal(PROFILES.wrestler.groundStrike,0);assert.ok(PROFILES.boxer.exit>PROFILES.bjj.exit);});
test('straight up and down allow opposing circle movement on both duel engines; only diagonals guard',async()=>{for(const engine of ['cannon','rapier'] as const){for(const sign of [-1,1]){const l=await createLab(engine);try{const p=l.position(0);for(let n=0;n<45;n++)l.step({x:0,z:sign},'idle',.6,sign<0?'up':'down');const m=l.metrics();assert.equal(m.guarding,false);assert.ok(m.guardHands.every(v=>!v));assert.ok(m.level<.01);assert.ok(sign*m.lastCommand.z>.15);assert.ok(sign*(l.position(0).z-p.z)>.10,JSON.stringify({engine,sign,start:p.toArray(),end:l.position(0).toArray()}));}finally{l.dispose();}}}});
test('body punch still changes level without activating stationary guard; diagonal guard retains off-hand',async()=>{const l=await createLab('cannon');try{l.action('cross','down');for(let n=0;n<12;n++)l.step({x:0,z:1},'idle',.6,'down');assert.ok(l.metrics().level>.12);assert.equal(l.metrics().guarding,false);assert.equal(l.metrics().action.punch,'rearBodyPunch');l.step({x:-.7,z:.7},'idle',.6,'guard');assert.deepEqual(l.metrics().guardHands,[true,false]);}finally{l.dispose();}});
test('crowd straight down moves in the opposite circle direction without guarding',()=>{for(const sign of [-1,1]){const l=createCrowd(new T.Scene(),2,'all','classic',SKINS.map(s=>s.id),'idle');try{const p=l.metrics().positions[0];for(let n=0;n<45;n++)l.step({x:0,z:sign},'idle',.6,sign<0?'up':'down');const m=l.metrics();assert.equal(m.guarding,false);assert.ok(sign*(m.positions[0][2]-p[2])>.1,JSON.stringify(m.positions[0]));}finally{l.dispose();}}});
test('Cannon contested grapple enters and returns via staged rise, health not zeroed',async()=>{const l=await createLab('cannon');try{enterOrRelease(l);for(let n=0;n<600&&l.metrics().action.mode!=='clinch';n++)l.step();approachTie(l);for(let n=0;n<70;n++)l.step({x:0,z:1},'idle',.6,'down');assert.equal(l.metrics().grapple.stage,'half-guard');assert.equal(l.metrics().practice.health[1],100);for(let n=0;n<80;n++)l.step({x:0,z:1},'idle',.6,'down',undefined,'up');assert.equal(l.metrics().grapple.stage,'half-guard');for(let n=0;n<400&&l.metrics().grapple.active;n++)l.step({x:0,z:0},'idle',.6,'neutral',undefined,'up');assert.equal(l.metrics().grapple.active,false);assert.equal(l.metrics().action.mode,'clinch');}finally{l.dispose();}});
test('Cannon can move and strike while opponent recovers without damaging them',async()=>{const l=await createLab('cannon');try{l.perturb();for(let n=0;n<10;n++)l.step();const p=l.position(0);l.action('jab');assert.equal(l.metrics().action.punch,'jab');for(let n=0;n<30;n++)l.step({x:0,z:1});assert.ok(l.position(0).distanceTo(p)>.15);assert.equal(l.metrics().practice.hits[0],0);assert.equal(l.metrics().practice.health[1],0);}finally{l.dispose();}});

test('Cannon wrestler and boxer behavior differs under the same standing controls',async()=>{
 const results=[];for(const skin of ['boxer','wrestler']){const l=await createLab('cannon');try{l.setSkin(1,skin);let shot=0,ground=false,strikes=0,tied=0;for(let n=0;n<1800;n++){l.step({x:0,z:0},'profile');const m=l.metrics();shot=Math.max(shot,m.grapple.takedown[1]);ground||=m.grapple.active;strikes=Math.max(strikes,m.opponentAction.count);if(m.action.mode==='clinch')tied++;}results.push({skin,shot,ground,strikes,tied});}finally{l.dispose();}}
 assert.ok(results[1].ground||results[1].shot>.9,JSON.stringify(results));assert.equal(results[0].ground,false,JSON.stringify(results));assert.ok(results[0].strikes>results[1].strikes,JSON.stringify(results));
});
test('Cannon head kick posture raises support foot and pelvis and leans rearward',async()=>{for(const a of ['leadKick','rearKick'] as const){const l=await createLab('cannon');try{
 for(let n=0;n<900&&l.metrics().arenaGap>1.03;n++)l.step({x:1,z:0});for(let n=0;n<24;n++)l.step();
 const base=l.metrics().poseDiagnostics![0]!,support=a==='leadKick'?1:0;let lift=0,hip=0,lean=0,turnAway=0;const f=new T.Vector3(...base.chestForward).setY(0).normalize(),side=new T.Vector3(-f.z,0,f.x);
 l.action(a,'up');for(let n=0;n<50;n++){l.step();const p=l.metrics().poseDiagnostics![0]!;lift=Math.max(lift,p.footHeight[support]-base.footHeight[support]);hip=Math.max(hip,p.pelvis-base.pelvis);lean=Math.max(lean,p.torsoRearLean);const sign=a==='leadKick'?1:-1;turnAway=Math.max(turnAway,new T.Vector3(...p.chestForward).setY(0).normalize().dot(side)*sign);}
 assert.ok(lift>.045&&hip>.07&&lean>25&&turnAway>.45,JSON.stringify({a,lift,hip,lean,turnAway}));assert.ok(l.metrics().practice.last.includes('head'));
 }finally{l.dispose();}}});
test('Cannon top ground punches make real contact without requiring a knockout',async()=>{const l=await createLab('cannon');try{enterOrRelease(l);for(let n=0;n<600&&l.metrics().action.mode!=='clinch';n++)l.step();approachTie(l);for(let n=0;n<600&&!l.metrics().grapple.active;n++)l.step({x:0,z:1},'idle',.6,'down');for(let n=0;n<60;n++)l.step();assert.equal(l.metrics().grapple.stage,'half-guard');l.action('jab');for(let n=0;n<80;n++)l.step();assert.ok(l.metrics().practice.hits[0]>0,JSON.stringify(l.metrics()));assert.ok(l.metrics().practice.health[1]<100);assert.ok(l.metrics().grapple.active);}finally{l.dispose();}});

import {ArenaMatch,RefereePolicy,arenaRadius,turnDamageScale,REF_CLEARANCE_RADIUS} from './arena-rules';
import {attackGesture} from './actions';
test('upwards and forward diagonal select leaping attacks while neutral retains extensions',()=>{
 assert.equal(attackGesture(.7,-.7,1),'upForward');assert.equal(attackGesture(-.7,-.7,1),'upBack','back and up (KICK-010)');assert.equal(attackGesture(-.7,-.7,-1),'upForward');
 for(const g of ['up','upForward'] as const){assert.equal(contextualStrike('jab',false,false,g),'leadLeap');assert.equal(contextualStrike('cross',false,false,g),'rearLeap');assert.equal(contextualStrike('leadHook',false,false,g),'leadUppercut');assert.equal(contextualStrike('rearHook',false,false,g),'rearUppercut');assert.equal(contextualStrike('leadKick',false,false,g),'leadHighKick');}
 assert.equal(contextualStrike('jab',false,false,'neutral',true),'leadExtended');
});
test('three-life match, teams, enemy eligibility and positive standings',()=>{const m=new ArenaMatch(4,{lives:3,teams:true});const p=[new T.Vector3(),new T.Vector3(1,0,0),new T.Vector3(.1,0,0),new T.Vector3(2,0,0)];assert.equal(nearestTarget(0,p,[true,true,true,true],'nearest',m.teams),1);for(let k=0;k<3;k++)m.down(1,0);assert.ok(m.eliminated[1]);assert.equal(m.done,false);for(let k=0;k<3;k++)m.down(3,2);assert.equal(m.done,true);assert.equal(m.winner,0);assert.equal(m.snapshot().standings[0].livesRemaining,3);});
test('referee travels before clearing fighters; queued downed fighter is next',()=>{const r=new RefereePolicy(),p=[new T.Vector3(2,0,2),new T.Vector3(2.5,0,2),new T.Vector3(-2,0,-2)],down=[true,false,true];r.update(.01,p,down,5);assert.equal(r.retreat(1,p,[false,true,false]),null);for(let n=0;n<180;n++)r.update(1/60,p,down,5);const first=r.target;assert.ok(r.waving);down[first]=false;for(let n=0;n<300;n++)r.update(1/60,p,down,5);assert.notEqual(r.target,first);assert.ok(r.waving);});
test('wall-assisted escape doubles progress without overriding a held-down top',()=>{const g=new Grapple();g.updateStanding(3,true,[gi(true),gi()]);for(let i=0;i<30;i++)g.updateGround(1/60,[gi(true),gi(false,true)],true,2);assert.equal(g.progress,0);for(let i=0;i<26;i++)g.updateGround(1/60,[gi(),gi(false,true)],true,2);assert.equal(g.position,'turtle');assert.equal(turnDamageScale(.6),.30);assert.equal(turnDamageScale(.1),1);});
test('20-fighter large arena keeps targets enemy-only and clears stale ties when mode changes',()=>{const l=createCrowd(new T.Scene(),19,'all','classic',SKINS.map(s=>s.id),'nearest',{size:'large',teams:true,lives:3,referee:true});try{for(let n=0;n<120;n++)l.step();let m=l.metrics();assert.equal(m.count,20);assert.ok(m.finite);assert.ok(m.positions.every(p=>Math.hypot(p[0],p[2])<=arenaRadius('large')+.01));assert.ok(m.targets.every((j,i)=>j<0||m.match.teams![i]!==m.match.teams![j]));l.setMode('idle');m=l.metrics();assert.equal(m.activeTies,0);assert.ok(m.targets.every(t=>t===-1));}finally{l.dispose();}});
test('crowd switching from nearest to hunt keeps every target an opponent',()=>{const l=createCrowd(new T.Scene(),6,'all','classic',SKINS.map(s=>s.id),'nearest');try{for(let n=0;n<90;n++)l.step();l.setMode('hunt');l.step();assert.ok(l.metrics().targets.every((t,i)=>t===-1||t!==i&&t>=0&&t<7));}finally{l.dispose();}});
/* FFA-001 (owner 2026-12-30): every Opponent mode is a free-for-all unless Teams is ticked; with Teams the computer fighters only go after the other team. */
test('FFA-001 Approach + strike in Watch with All skins: opponents knock each other down, not just the player',()=>{const l=createCrowd(new T.Scene(),SKINS.length,'all','classic',SKINS.map(s=>s.id),'hunt',{size:'large',lives:3,watch:true,referee:true,duration:300});try{let others=false;for(let n=0;n<1800&&!others;n++){l.step();const m=l.metrics();others=m.match.knockdowns.slice(1).some((k:number)=>k>0);}assert.ok(others,'only the player was knocked down');}finally{l.dispose();}});
for(const mode of ['hunt','grappler','ground-pound','clinch-attacker','defensive','pressure'] as const)test('FFA-001 '+mode+' is a free-for-all without Teams and goes only after the other team with Teams',()=>{
 const free=createCrowd(new T.Scene(),4,'all','classic',SKINS.map(s=>s.id),mode);try{let aiOnAi=false;for(let n=0;n<240&&!aiOnAi;n++){free.step({x:.8,z:.3}/* the player walks off the centre, as a player does */);const m=free.metrics();assert.ok(m.targets.every((t,i)=>t===-1||t!==i));aiOnAi=m.targets.slice(1).some(t=>t>0);}assert.ok(aiOnAi,'computer fighters only went after the player in '+mode);}finally{free.dispose();}
 const teamed=createCrowd(new T.Scene(),4,'all','classic',SKINS.map(s=>s.id),mode,{teams:true});try{for(let n=0;n<240;n++){teamed.step();const m=teamed.metrics(),t=m.match.teams!;m.targets.forEach((j,i)=>{if(j>=0)assert.notEqual(t[i],t[j],mode+': fighter '+i+' went after a teammate');});}}finally{teamed.dispose();}
});

test('Cannon measures teep reach against jab and leaping attacks at controlled gaps',async()=>{
 const reach:Record<string,number>={};for(const a of ['jab','leadKick','rearKick','leadLeap'] as const){reach[a]=0;for(const desired of Array.from({length:17},(_,i)=>1.0+i*.05)){
 const l=await createLab('cannon');try{for(let n=0;n<900&&l.metrics().arenaGap>desired;n++)l.step({x:1,z:0});for(let n=0;n<24;n++)l.step();const actual=l.metrics().arenaGap;
 l.action(a==='leadLeap'?'jab':a,a==='leadLeap'?'up':'neutral');for(let n=0;n<55;n++)l.step();if(l.metrics().practice.hits[0]>0)reach[a]=Math.max(reach[a],actual);
 }finally{l.dispose();}}}
 console.log('Measured strike reach',JSON.stringify(reach));assert.ok(reach.jab>0);assert.ok(Math.abs(reach.leadKick-reach.jab)<=.12,JSON.stringify(reach));assert.ok(reach.rearKick>=reach.jab+.04&&reach.rearKick>=reach.leadKick+.04,JSON.stringify(reach));assert.ok(reach.leadLeap>reach.jab+.10,JSON.stringify(reach));
});

test('style-aware crowd wrestler can take passive player down, bottom rise contested',()=>{const l=createCrowd(new T.Scene(),1,'wrestler','classic',['wrestler'],'nearest');try{let ground=false;for(let n=0;n<1500;n++){l.step();if(l.metrics().groundPairs>0){ground=true;break;}}assert.ok(ground,JSON.stringify(l.metrics()));assert.ok(l.metrics().grapple?.active);assert.equal(l.metrics().grapple?.top,1);assert.equal(l.metrics().grapple?.bottom,0);l.setMode('idle');assert.equal(l.metrics().groundPairs,0);}finally{l.dispose();}});

import {baseStrikeDamage,guardChip,defensiveMove,rotationLeverage} from './defense';
test('one-second shot, uninterrupted attempt, per-position ten-second inactivity',()=>{const g=new Grapple();g.updateStanding(.74,true,[gi(true),gi()]);assert.equal(g.active,false);g.updateStanding(.02,false,[gi(true),gi()]);assert.equal(g.shot[0],0);g.updateStanding(1,true,[gi(true),gi()]);assert.equal(g.position,'half-guard');g.updateGround(8,[gi(true),gi(false,true)],false);assert.equal(g.quiet,8);g.updateGround(.85,[gi(),gi(false,true)],false);assert.equal(g.position,'turtle');assert.equal(g.quiet,0);g.updateGround(1.9,[gi(true),gi(false,true)],false);assert.equal(g.position,'turtle');g.updateGround(.1,[gi(true),gi(false,true)],false);assert.equal(g.position,'rear-body-lock');});
test('stiff damage, stationary guard and defensive fence avoidance',()=>{assert.equal(baseStrikeDamage('leadExtended'),20);assert.equal(baseStrikeDamage('rearExtended'),25);assert.equal(guardChip(true),guardChip(false)/2);assert.equal(rotationLeverage(.2),.55);const p=defensiveMove(new T.Vector3(3.3,0,0),new T.Vector3(2,0,0),3.5,0);assert.ok(p.x<=0);});
test('Cannon resisting stalemate referee warns, animates both standing and preserves health',async()=>{const l=await createLab('cannon');try{enterOrRelease(l);for(let n=0;n<600&&l.metrics().action.mode!=='clinch';n++)l.step();approachTie(l);for(let n=0;n<70;n++)l.step({x:0,z:1},'idle',.6,'down');assert.equal(l.metrics().grapple.stage,'half-guard');let warned=false,breaking=false,back=false;for(let n=0;n<2400;n++){l.step({x:0,z:1},'defensive',.6,'down',undefined,'up');const m=l.metrics();warned||=m.referee.message==='I need more activity';breaking||=m.referee.breaking;back||=m.referee.retreating;if(back&&!m.referee.retreating)break;}assert.ok(warned&&breaking&&back);assert.equal(l.metrics().practice.health[1],100);assert.equal(l.metrics().action.mode,'free');}finally{l.dispose();}});

import {ArcadeOfficial,blastHealth,selectRoamTarget} from './arena-rules';
test('arcade official 50 health, five second down, blast and protection, score attribution',()=>{const a=new ArcadeOfficial();assert.ok(a.hit(2,25));assert.ok(a.hit(3,25));assert.equal(a.down,5);assert.equal(a.hit(1,20),false);assert.equal(a.tick(4.9),null);assert.equal(a.tick(.1),3);assert.equal(a.health,50);assert.equal(a.hit(0,25),false);a.tick(5);assert.ok(a.vulnerable);assert.equal(blastHealth(100,true),50);assert.equal(blastHealth(50,true),25);assert.equal(blastHealth(9,true),0);assert.equal(blastHealth(9,false),9);const m=new ArenaMatch(4,{lives:1});m.downMany([0,1,2],3);assert.equal(m.scored[3],3);assert.equal(m.winner,3);});
test('post-KO roam chooses only eligible opponent, optional referee sentinel',()=>{const p=[new T.Vector3(),new T.Vector3(1,0,0),new T.Vector3(2,0,0),new T.Vector3(3,0,0)];assert.equal(selectRoamTarget(0,p,[true,true,true,false],[0,1,0,1],.99,false),1);assert.equal(selectRoamTarget(0,p,[true,true,true,false],undefined,.99,true),4);});

test('Cannon stiff cross preserves its 25 damage and tested contact range',async()=>{const reach:Record<string,number>={};for(const a of ['jab','cross'] as const){reach[a]=0;for(const desired of [1.1,1.2,1.3,1.4,1.5,1.6,1.7]){const l=await createLab('cannon');try{for(let n=0;n<900&&l.metrics().arenaGap>desired;n++)l.step({x:1,z:0});for(let n=0;n<24;n++)l.step();const actual=l.metrics().arenaGap;l.action(a,'neutral',a==='cross');for(let n=0;n<38;n++)l.step();if(l.metrics().practice.hits[0]>0){reach[a]=Math.max(reach[a],actual);assert.equal(l.metrics().practice.health[1],a==='cross'?75:86);}}finally{l.dispose();}}}console.log('Stiff cross reach',JSON.stringify(reach));assert.ok(reach.cross>=reach.jab-.06,JSON.stringify(reach));});
test('Cannon defensive mode avoids fence pressure and exposes guard',async()=>{const l=await createLab('cannon');try{let moved=false,guarding=false;const start=l.position(1);for(let n=0;n<360;n++){const d=l.position(1).sub(l.position(0)).setY(0).normalize();l.step({x:d.x,z:d.z},'defensive');const m=l.metrics();moved||=l.position(1).distanceTo(start)>.4;guarding||=m.profileIntent==='Guard and angle out';assert.ok(m.finite);}assert.ok(moved&&guarding,JSON.stringify({moved,guarding,start:start.toArray(),end:l.position(1).toArray(),metrics:l.metrics()}));}finally{l.dispose();}});

import {clearanceDirection} from './arena-rules';
test('mount and back control escape to turtle, rear lock can return to turtle',()=>{const g=new Grapple();g.forceTakedown(0);for(let n=0;n<60;n++)g.updateGround(1/60,[gi(true),gi()],false);assert.equal(g.position,'mount');for(let n=0;n<120;n++)g.updateGround(1/60,[gi(true),gi(false,true)],false);assert.equal(g.position,'turtle');for(let n=0;n<60;n++)g.updateGround(1/60,[gi(true),gi()],false);assert.equal(g.position,'back-control');assert.equal(g.canStrike(1),false);for(let n=0;n<51;n++)g.updateGround(1/60,[gi(),gi(false,true)],false);assert.equal(g.position,'turtle');for(let n=0;n<120;n++)g.updateGround(1/60,[gi(true),gi(false,true)],false);assert.equal(g.position,'rear-body-lock');for(let n=0;n<60;n++)g.updateGround(1/60,[gi(true),gi()],false);assert.equal(g.position,'turtle');});

test('referee toggle preserves duel state in both engines',async()=>{for(const engine of ['cannon','rapier'] as const){const l=await createLab(engine);try{for(let n=0;n<30;n++)l.step({x:0,z:-1});const a=l.metrics();l.setReferee(true);const b=l.metrics();assert.equal(b.ticks,a.ticks);assert.deepEqual(b.positions,a.positions);assert.deepEqual(b.practice,a.practice);assert.equal(b.referee.visible,true);l.setReferee(false);assert.equal(l.metrics().referee.visible,false);assert.equal(l.metrics().ticks,a.ticks);assert.ok(l.refereeCamera().position.length()>0);}finally{l.dispose();}}});
test('clearance at the fence chooses a legal lateral or inward path',()=>{const self=new T.Vector3(3.4,0,0),p=new T.Vector3(2.3,0,0),d=clearanceDirection(self,p,new T.Vector3(2.6,0,.2),3.5);assert.ok(self.clone().addScaledVector(d,.65).length()<=3.5);assert.ok(Math.abs(d.z)>.4);});
test('watch arena computer controls the central fighter without user button input',()=>{const l=createCrowd(new T.Scene(),3,'boxer','wrestler',['boxer','wrestler'],'nearest',{watch:true});try{const initial=l.metrics().positions[0];l.action('jab');assert.equal(l.metrics().action.count,0);for(let n=0;n<450;n++)l.step();const m=l.metrics();assert.ok(m.watch);assert.ok(m.action.count>0||m.groundPairs>0||m.practice.hits[0]>0,JSON.stringify(m));assert.ok(new T.Vector3(...m.positions[0]).distanceTo(new T.Vector3(...initial))>.1);const old=m.positions;l.setReferee(true);assert.deepEqual(l.metrics().positions,old);assert.ok(l.metrics().referee);l.setReferee(false);assert.ok(!l.metrics().referee?.enabled);}finally{l.dispose();}});

import {gripTargets,gripLabels,GRIPS} from './grips';
test('landed ground strikes create escape openings only with bottom rise; top strikes do full damage',()=>{const g=new Grapple();g.forceTakedown(0);assert.equal(g.damageScale(0),1);g.noteBottomHit();g.updateGround(.45,[gi(true),gi()],true);assert.equal(g.position,'half-guard');g.updateGround(.01,[gi(true),gi(false,true)],false);assert.equal(g.position,'turtle');assert.equal(g.damageScale(0),1);g.noteBottomHit();g.updateGround(.45,[gi(true),gi(false,true)],true);assert.equal(g.position,'one-knee');g.noteBottomHit();g.updateGround(.45,[gi(true),gi(false,true)],true);assert.equal(g.position,'rear-body-lock');g.noteBottomHit();assert.ok(g.updateGround(.45,[gi(true),gi(false,true)],true));assert.equal(g.active,false);const h=new Grapple();h.forceTakedown(0);h.updateGround(1,[gi(true),gi()],false);assert.equal(h.damageScale(0),1);});
test('grip targets are finite and distinct and live grip switch resets takedown',async()=>{const l=await createLab('cannon');try{assert.ok(l.setGrip('double-collar'));enterOrRelease(l);for(let n=0;n<600&&l.metrics().action.mode!=='clinch';n++)l.step();approachTie(l);assert.equal(l.metrics().clinchGrip,gripLabels['double-collar']);for(let n=0;n<25;n++)l.step({x:0,z:1},'idle',.6,'down');assert.ok(l.metrics().grapple.takedown[0]>0);assert.ok(l.setGrip('double-wrist'));assert.equal(l.metrics().grapple.takedown[0],0);assert.equal(l.setGrip('crossface'),false);for(let n=0;n<55;n++)l.step();assert.ok(l.setGrip('crossface'));assert.equal(l.metrics().clinchGrip,'Crossface frame');assert.ok(l.metrics().finite);}finally{l.dispose();}});

import {mixedRoster,teamAssignments,maxHealth} from './roster';
test('new tap hold and directional attack bindings',()=>{for(const [b,hold,up] of [['leadHook','leadGazelleHook','leadUppercut'],['rearHook','rearOverhand','rearUppercut'],['leadKick','leadBodyKick','leadHighKick'],['rearKick','rearBodyKick','rearHighKick']] as const){assert.equal(contextualStrike(b,false,false,'neutral',true),hold);assert.equal(contextualStrike(b,false,false,'up'),up);}});
test('toughness expands health without reducing actual strike damage',()=>{const p=new PracticeHealth([5,1]);assert.deepEqual(p.health,[500,100]);p.land(1,1,'head',20);assert.equal(p.health[0],480);p.tick(1);assert.equal(p.health[0],480);assert.equal(maxHealth(9),500);assert.equal(blastHealth(49,true,500),0);assert.equal(blastHealth(50,true,500),25);});
test('mixed rosters use unique skins before repeats and player is on smaller team',()=>{for(let n=2;n<=21;n++){const t=teamAssignments(n);assert.equal(t[0],0);assert.equal(t.filter(x=>x===0).length,Math.floor(n/2));}const p=mixedRoster(5,['a','b','c','d','e'],'a',()=>.5);assert.equal(new Set(p.map(x=>x.skin)).size,5);const l=createCrowd(new T.Scene(),20,'all','classic',SKINS.map(s=>s.id),'idle',{teams:true,toughness:[5]});try{const m=l.metrics();assert.equal(m.count,21);assert.equal(m.allHealth[0],500);assert.equal(m.allMaxHP[1],100);assert.equal(m.match.teams!.filter(x=>x===0).length,10);}finally{l.dispose();}});
function enterOrRelease(l:Awaited<ReturnType<typeof createLab>>){if(l.metrics().action.mode==='free'&&!l.metrics().grapple.active){for(let n=0;n<1000&&l.metrics().arenaGap>1.20;n++){const d=l.position(1).sub(l.position(0)).setY(0).normalize();l.step({x:d.x,z:d.z});}}l.action('clinch');}
import {GripBook,retreatWindow} from './grips';
import {ClinchContest} from './clinch-motion';
test('AUD-K07 custom grip versus classic resolves; contested choices fall back to neutral independent of order',()=>{const g=new GripBook(3);g.choose(1,'double-underhooks');g.choose(0,'crossface');assert.deepEqual(g.pair(0,1),{owner:0,grip:'classic'});assert.equal(g.resolution(0,1).kind,'opposed-modifiers');assert.equal(retreatWindow('double-underhooks',1,0),.5);g.reset(1);assert.deepEqual(g.pair(0,1),{owner:0,grip:'crossface'});assert.equal(retreatWindow('crossface',0,0),1);g.choose(1,'double-collar');assert.equal(g.pair(1,0).grip,'classic');assert.equal(g.pair(1,2).owner,1);const h=new GripBook(2);h.choose(1,'double-collar');h.choose(0,'crossface');assert.deepEqual(h.pair(0,1),g.pair(0,1));});
test('clinch contest unopposed retreat, matched pressure, angled release',()=>{const c=new ClinchContest(),d=new T.Vector3(1,0,0);let r;for(let n=0;n<40;n++)r=c.step(1/60,{x:-1,z:0},{x:0,z:0},d,true,false);assert.ok(r!.release);c.reset();for(let n=0;n<150;n++)r=c.step(1/60,{x:-1,z:0},{x:-1,z:0},d,true,false);assert.equal(r!.release,false);assert.equal(r!.drive,1);c.reset();for(let n=0;n<30;n++)c.step(1/60,{x:-1,z:0},{x:-1,z:0},d,true,false);for(let n=0;n<20;n++)r=c.step(1/60,{x:-.5,z:.86},{x:-1,z:0},d,true,false);assert.ok(r!.release);});
test('far clinch press does not walk the player across the cage',async()=>{const l=await createLab('cannon');try{assert.ok(l.metrics().arenaGap>1.25);l.action('clinch');assert.equal(l.metrics().action.mode,'free');for(let n=0;n<90;n++)l.step();assert.equal(l.metrics().action.mode,'free');}finally{l.dispose();}});

test('referee target has four weighted slots and five minute match expiry',()=>{const p=[new T.Vector3(),new T.Vector3(),new T.Vector3()];let ref=0;for(let k=0;k<600;k++)if(selectRoamTarget(0,p,[true,true,true],undefined,(k+.5)/600,true,4)===3)ref++;assert.equal(ref,400);const m=new ArenaMatch(3,{lives:3});m.down(1,0);m.finishByTime();assert.equal(m.done,true);assert.equal(m.winner,0);const r=new ArcadeOfficial();assert.ok(r.forceBlast(2));assert.equal(r.tick(.033),2);assert.equal(r.immunity,5);});
test('get referee mode initially targets official, has three lives and a match clock',()=>{const l=createCrowd(new T.Scene(),3,'all','classic',SKINS.map(s=>s.id),'nearest',{watch:true,referee:true,arcadeReferee:true,refHunt:true,lives:3,duration:300});try{let m=l.metrics();assert.ok(m.refHunt);assert.ok(m.refRush.every(Boolean));assert.equal(m.remainingSeconds,300);assert.equal(m.match.lives,3);for(let i=0;i<90;i++)l.step();m=l.metrics();assert.ok(m.finite);assert.ok(m.remainingSeconds<300);assert.ok(m.referee?.arcade);}finally{l.dispose();}});
import {RefereeBlast,refereeWeight,BLAST_RADIUS} from './referee-blast';
test('local shockwave drains its marked HP gradually and ignores fighters beyond radius',()=>{const b=new RefereeBlast(4),hp=[100,100,9,80],max=[100,100,100,100],p=[new T.Vector3(1,0,0),new T.Vector3(BLAST_RADIUS+.1,0,0),new T.Vector3(1,0,1),new T.Vector3(1,0,0)];b.start(new T.Vector3(),0);b.tick(.25,p,hp,max,[true,true,true,false]);assert.ok(hp[0]<100&&hp[0]>50);assert.equal(hp[1],100);assert.ok(b.pending[0]>0);hp[0]-=10;let ko:number[]=[];for(let i=0;i<90;i++)ko.push(...b.tick(1/30,p,hp,max,[true,true,hp[2]>0,false]));assert.ok(Math.abs(hp[0]-40)<1e-6);assert.equal(hp[1],100);assert.equal(hp[2],0);assert.equal(hp[3],80);assert.deepEqual(ko,[2]);assert.equal(refereeWeight(false),1);assert.equal(refereeWeight(true),4);});

test('player can explicitly target and land on the arcade referee; ordinary fighters are untouched',()=>{const l=createCrowd(new T.Scene(),1,'classic','classic',SKINS.map(s=>s.id),'idle',{referee:true,arcadeReferee:true,size:'small'});try{l.setPlayerRefTarget(true);assert.ok(l.metrics().playerRefTarget);for(let n=0;n<900&&l.metrics().refHits===0;n++){const m=l.metrics(),p=new T.Vector3(...m.positions[0]),q=new T.Vector3(...m.referee!.position!),d=q.sub(p).setY(0),gap=d.length();d.normalize();if(n%15===0&&gap<1.1)l.action('jab');l.step(gap>.48?{x:d.x,z:d.z}:{x:0,z:0});}const m=l.metrics();assert.ok(m.refHits>0,JSON.stringify({ref:m.referee,positions:m.positions,action:m.action}));assert.ok(m.referee!.arcade!.health<50);assert.equal(m.allHealth[1],100);}finally{l.dispose();}});

import {PadEdges,padMotion,DEFAULT_PAD,PAD_ACTIONS} from './gamepad';
import {defaultLoadout,customStrike,cleanLoadout} from './loadouts';
test('controller edges, deadzone, no phantom press on reconnection',()=>{const p=new PadEdges();assert.deepEqual(p.update([true,false]),{pressed:[],released:[]});assert.deepEqual(p.update([false,true]),{pressed:[1],released:[0]});assert.deepEqual(p.update([false,true]),{pressed:[],released:[]});p.reset();assert.deepEqual(p.update([true]),{pressed:[],released:[]});assert.deepEqual(padMotion([.05,.05]),{x:0,z:0});assert.ok(padMotion([0,-1]).z<-.99);assert.equal(new Set(PAD_ACTIONS.map(a=>DEFAULT_PAD[a])).size,7);});
test('crossface and opponent underhooks cancel independently of visual priority',()=>{const b=new GripBook(2);b.choose(0,'crossface');assert.equal(b.retreat(0,1),1);b.choose(1,'double-underhooks');assert.equal(b.retreat(0,1),2/3);b.reset(0);assert.equal(b.retreat(0,1),.5);b.choose(0,'crossface');assert.equal(b.pair(0,1).grip,'classic');assert.equal(b.retreat(0,1),2/3);});
test('saved standing technique bindings do not override contextual clinch actions',()=>{const m=defaultLoadout();assert.equal(Object.keys(m).length,24);m['jab:tap']='rearHighKick';assert.equal(customStrike(m,'jab','neutral',false,true),'rearHighKick');assert.equal(customStrike(m,'jab','neutral',false,false),undefined);const a=new Actions();a.press('jab','neutral',false,customStrike(m,'jab','neutral',false,true));assert.equal(a.punch,'rearHighKick');a.mode='clinch';a.punch=null;a.press('jab','neutral',false,'rearHighKick');assert.equal(a.punch,'leadElbow');assert.equal(cleanLoadout({'jab:tap':'bogus'})['jab:tap'],'jab');});

import {rearApproach,contactAgainstBody} from './melee-contact';
test('rear entry geometry requires reaching distance and behind the target',()=>{const v=new T.Vector3(),f=new T.Vector3(1,0,0);assert.ok(rearApproach(new T.Vector3(-1,0,0),v,f));assert.equal(rearApproach(new T.Vector3(1,0,0),v,f),false);assert.equal(rearApproach(new T.Vector3(-2,0,0),v,f),false);});
test('knee on belly shares the advanced tier and returns to turtle; rear return starts at turtle timer',()=>{const g=new Grapple();g.setAdvanced('knee-on-belly');g.forceTakedown(0);g.updateGround(1,[gi(true),gi()],false);assert.equal(g.position,'knee-on-belly');assert.equal(g.snapshot().stageLimit,2);g.updateGround(2,[gi(true),gi(false,true)],false);assert.equal(g.position,'turtle');g.startRear(0);assert.equal(g.position,'rear-body-lock');g.matReturn();assert.equal(g.position,'turtle');assert.equal(g.snapshot().stageLimit,2);});
test('multi-body contact checks actual limb locations, not locked opponent',()=>{const pose=(x:number)=>Object.fromEntries(['head','chest','abdomen','pelvis','leftThigh','rightThigh','leftShin','rightShin'].map(k=>[k,{p:new T.Vector3(x,k==='head'?1.6:.5,0),q:new T.Quaternion()}]));const p=new T.Vector3(0,.5,0),a=pose(.05),b=pose(-.08),c=pose(2);assert.ok(contactAgainstBody(p,a).hit);assert.ok(contactAgainstBody(p,b).hit);assert.equal(contactAgainstBody(p,c).hit,null);});

import {wrestlingStep,wrestlingConsumesMovement} from './wrestling-intent';
test('shared wrestling arbitration: open rotation, counter-shot stalemate, early defense and latched range drift',()=>{const idle=gi(),down=gi(true),up=gi(false,true),away={...idle,away:true};let s=[0,0];for(let k=0;k<120;k++){const r=wrestlingStep(1/60,s,true,true,[down,down]);assert.equal(r.stalemate,true);s=r.shot;}assert.deepEqual(s,[0,0]);assert.equal(wrestlingConsumesMovement(down,false,0),false);assert.equal(wrestlingConsumesMovement(down,true,0),true);for(let k=0;k<20;k++)s=wrestlingStep(1/60,s,true,true,[down,idle]).shot;for(const defense of [down,up,away])assert.deepEqual(wrestlingStep(1/60,s,true,true,[down,defense]).shot,[0,0]);let a=wrestlingStep(.4,[0,0],true,true,[down,idle]);a=wrestlingStep(.6,a.shot,true,false,[down,idle]);assert.equal(a.winner,0);assert.equal(wrestlingStep(1,[0,0],true,false,[down,idle]).winner,-1);assert.deepEqual(wrestlingStep(.3,[.4,0],false,false,[down,idle]).shot,[0,0]);assert.equal(wrestlingStep(.3,[.75,0],true,true,[down,up]).winner,0);});

import {officialContact,officialSpacing} from './official-contact';
test('official contact is geometric without needing target selection, spacing is local',()=>{const p=new T.Vector3();assert.ok(officialContact(new T.Vector3(-.5,1.69,0),new T.Vector3(.1,1.69,0),p));assert.equal(officialContact(new T.Vector3(2,1.69,0),new T.Vector3(2.1,1.69,0),p),null);assert.ok(officialSpacing(new T.Vector3(.2,0,0),p).x>0);assert.equal(officialSpacing(new T.Vector3(2,0,0),p).length(),0);});

import {GestureHistory,validateCombo,planComboStep} from './combinations';
test('custom gesture requires button, matches longest valid direction sequence, expires, and rejects invalid steps',()=>{const h=new GestureHistory(),c=validateCombo({id:'c',name:'',directions:['L','D','R'],button:'jab',steps:['jab','cross','leadHook']})!;assert.equal(c.name,'Jab → Cross → Lead hook');h.update(-1,0,0);h.update(0,1,100);h.update(1,0,200);assert.equal(h.match('cross',200,[c]),undefined);assert.equal(h.match('jab',200,[c])?.id,'c');assert.equal(h.match('jab',4000,[c]),undefined);assert.equal(validateCombo({...c,steps:['fake']}),null);assert.equal(validateCombo({...c,steps:['jab','jab','jab','jab']}),null);});
test('contextual takedown combinations do not skip range or positional steps',()=>{const c={ground:false,top:false,tied:false,close:false,gap:3};assert.equal(planComboStep('takedown',c),'approach');assert.equal(planComboStep('takedown',{...c,gap:1}),'enter');assert.equal(planComboStep('takedown',{...c,tied:true}),'close');assert.equal(planComboStep('takedown',{...c,tied:true,close:true}),'shot');assert.equal(planComboStep('get-up',{...c,ground:true}),'rise');assert.equal(planComboStep('get-up',{...c,ground:true,top:true}),'skip');});

import {canonicalBone,rigAudit,REQUIRED_HUMANOID} from './rig-retarget';
import {defaultCelebration,CELEBRATIONS} from './celebrations';
test('canonical rig mapping recognizes KayKit and assigns celebration to each existing skin',()=>{assert.equal(canonicalBone('upperarm.l'),'leftUpperArm');assert.equal(canonicalBone('foot.r'),'rightFoot');assert.deepEqual(rigAudit(REQUIRED_HUMANOID).missing,[]);assert.ok(rigAudit(['hips']).missing.includes('head'));assert.ok(SKINS.every(s=>CELEBRATIONS.includes(defaultCelebration(s.id))));});

import {attackDrive,strikeContactRadius} from './combat-shared';
test('shared strike drive preserves calibrated lead teep parity and original remaining coefficients',()=>{const base={x:.2,z:0},d={x:1,z:0};assert.deepEqual(attackDrive(base,'rearLeap',.1,true,d),{x:1.8,z:0});assert.deepEqual(attackDrive(base,'leadKick',.1,true,d),{x:.20,z:0});assert.deepEqual(attackDrive(base,'rearKick',.1,true,d),{x:1.25,z:0});assert.ok(Math.abs(attackDrive(base,'rearExtended',.1,true,d).x-.98)<1e-9);assert.equal(attackDrive(base,'rearExtended',.1,true,d,false),base);assert.equal(attackDrive(base,'rearLeap',.1,false,d),base);assert.equal(attackDrive(base,'rearLeap',.36,true,d),base);assert.deepEqual(attackDrive(base,'rearHighKick',.5,false,d),{x:0,z:0});assert.equal(strikeContactRadius('leadElbow'),.095);assert.equal(strikeContactRadius('leadKnee'),.12);assert.equal(strikeContactRadius('jab'),.105);});
for(const count of [1,2,20])test('crowd '+count+' opponents buffers second strike with same action queue',()=>{const l=createCrowd(new T.Scene(),count,'classic','classic',SKINS.map(s=>s.id),'idle');try{l.step();l.action('jab');const first=l.metrics().action.count;l.action('cross');assert.ok(l.metrics().action.queued,JSON.stringify(l.metrics().action));for(let i=0;i<Math.ceil(.48/l.fixed);i++)l.step();assert.equal(l.metrics().action.count,first+1);assert.equal(l.metrics().action.queued,null);}finally{l.dispose();}});

import {unassignedBinding,loadoutKey} from './loadouts';
import {sequenceStrikeAllowed} from './combinations';
test('unassigned manual slots preserve independent universal sequence IDs',()=>{const m=cleanLoadout({...defaultLoadout(),'rearKick:tap':'none','rearKick:up':'none'});assert.ok(unassignedBinding(m,'rearKick','neutral',false));assert.equal(customStrike(m,'rearKick','up',false,true),undefined);assert.ok(validateCombo({id:'independent',name:'Kick sequence',button:'rearKick',directions:['L','R'],steps:['rearHighKick','leadLowKick']}));assert.ok(sequenceStrikeAllowed('rearHighKick','free',false,false));assert.equal(sequenceStrikeAllowed('rearHighKick','clinch',false,false),false);});
for(const count of [1,2,20])test('crowd '+count+' sequence locks opponent and starts exact technique outside contact range',()=>{const l=createCrowd(new T.Scene(),count,'classic','classic',SKINS.map(s=>s.id),'idle');try{l.step();assert.ok(l.beginSequence());const target=l.metrics().sequenceTarget;assert.equal(target,l.metrics().playerTarget);assert.ok(l.sequenceStrike('rearHighKick'));assert.equal(l.metrics().action.punch,'rearHighKick');const before=l.metrics().totalHits;l.step({x:0,z:0});assert.equal(l.metrics().totalHits,before);assert.equal(l.metrics().playerTarget,target);l.endSequence();assert.equal(l.metrics().sequenceTarget,null);}finally{l.dispose();}});
test('duel sequence invokes exact universal strike and does not register a hit at issuance',async()=>{const l=await createLab('cannon');try{assert.ok(l.beginSequence());const hits=l.metrics().practice.hits.slice();assert.ok(l.sequenceStrike('rearHighKick'));assert.equal(l.metrics().action.punch,'rearHighKick');assert.deepEqual(l.metrics().practice.hits,hits);}finally{l.dispose();}});

import {mapImportedFullBody,canonicalPosePoints} from './rig-retarget';
import {RIG_LENGTHS} from './rig-schema';
test('canonical full-body preview maps both limb chains, torso and root without stretching segments',async()=>{const l=await createLab('cannon');try{for(let i=0;i<10;i++)l.step();const base=l.rigPose();assert.ok(base);const rest=canonicalPosePoints(base),frame=Object.fromEntries(Object.entries(rest).map(([k,v])=>[k,v.clone()]));frame.leftLowerArm.add(new T.Vector3(.10,.12,0));frame.leftHand.add(new T.Vector3(.20,.30,0));frame.rightLowerLeg.add(new T.Vector3(.18,.10,0));frame.rightFoot.add(new T.Vector3(.25,.15,0));frame.head.add(new T.Vector3(.10,0,0));const out=mapImportedFullBody(base,frame,rest,new T.Vector3(1,0,0));assert.ok(out);assert.ok(out.rightFoot.p.distanceTo(base.rightFoot.p)>.01);assert.ok(out.leftGlove.p.distanceTo(base.leftGlove.p)>.01);assert.ok(out.head.p.distanceTo(base.head.p)>.01);const joints=canonicalPosePoints(out);for(const side of ['left','right']){assert.ok(Math.abs(joints[side+'UpperArm'].distanceTo(joints[side+'LowerArm'])-RIG_LENGTHS.cannon[0])<1e-6);assert.ok(Math.abs(joints[side+'UpperLeg'].distanceTo(joints[side+'LowerLeg'])-RIG_LENGTHS.cannon[2])<1e-6);}assert.equal(mapImportedFullBody(base,{},rest,new T.Vector3(1,0,0)),null);assert.deepEqual(mapImportedFullBody(base,frame,rest,new T.Vector3(1,0,0),0),base);}finally{l.dispose();}});

import {strikeContactSpec} from './combat-shared';
test('anatomical contact point uses elbow, knee, shin, foot and glove rather than one generic limb point',()=>{assert.deepEqual(strikeContactSpec('leadElbow'),{part:'UpperArm',offsetY:-.175});assert.deepEqual(strikeContactSpec('rearKnee'),{part:'Shin',offsetY:.20});assert.deepEqual(strikeContactSpec('rearHighKick'),{part:'Shin',offsetY:-.16});assert.deepEqual(strikeContactSpec('leadKick'),{part:'Foot',offsetY:0});assert.deepEqual(strikeContactSpec('jab'),{part:'Glove',offsetY:0});});

import {FavoriteStore,filterTechniques} from './technique-favorites';
import {DEFAULT_SEQUENCE,FINAL_CHORD_MS,sameTrigger,triggerText} from './combinations';
test('favorites persist as stable IDs independent of fighter and search matches aliases',()=>{const f=new FavoriteStore();assert.ok(f.toggle('move','rearElbow'));assert.equal(f.has('clip','rearElbow'),false);assert.ok(new FavoriteStore(f.list()).has('move','rearElbow'));assert.deepEqual(filterTechniques([{id:'rearElbow',label:'Rear elbow'},{id:'jab',label:'Jab'}],'right elbow').map(x=>x.id),['rearElbow']);assert.equal(f.toggle('move','rearElbow'),false);});
test('sequence requires distinct directions and final held chord; mirrors default on opposite side',()=>{const c=DEFAULT_SEQUENCE,h=new GestureHistory();assert.equal(validateCombo({...c,directions:['L','L']}),null);h.update(-1,0,0);h.update(0,1,100);h.update(1,0,200);assert.equal(h.match('jab',200,[c],1)?.id,c.id);assert.equal(h.match('jab',201+FINAL_CHORD_MS,[c],1),undefined);h.update(0,0,220);assert.equal(h.match('jab',220,[c],1),undefined);h.clear();h.update(1,0,0);h.update(0,1,100);h.update(-1,0,200);assert.equal(h.match('jab',200,[c],-1)?.id,c.id);assert.equal(h.match('cross',200,[c],-1),undefined);assert.equal(sameTrigger(c,{...c,directions:['L','D']}),false);assert.ok(triggerText(c).includes('Forward + Punch 1'));});

import {overlappingTrigger} from './combinations';
test('relative and screen triggers cannot silently shadow each other',()=>{assert.ok(overlappingTrigger(DEFAULT_SEQUENCE,{...DEFAULT_SEQUENCE,relative:false}));assert.ok(overlappingTrigger(DEFAULT_SEQUENCE,{...DEFAULT_SEQUENCE,relative:false,directions:['R','D','L']}));assert.equal(overlappingTrigger(DEFAULT_SEQUENCE,{...DEFAULT_SEQUENCE,relative:true,directions:['R','D','L']}),false);});

test('slow capture is allowed but runtime-speed confirmation rejects an expired first edge',()=>{const h=new GestureHistory(15000);h.update(-1,0,0);h.update(0,1,2000);h.update(1,0,4000);const c=h.capture(4010);assert.deepEqual(c.directions,['L','D','R']);assert.equal(c.chord,true);assert.equal(c.withinRuntime,false);});

import {GRAPPLE_TIMING,groundDefenseIntent,groundDefenseFactor,ClinchDownIntent,standingFeedback,soloPassiveStep} from './grapple-policy';
import {maintainedGripStrikeAllowed,holderExitWindow} from './grips';
test('passive paired ground never triggers referee; resisting neutral stalemate does',()=>{const g=new Grapple();g.forceTakedown(0);for(let i=0;i<1200;i++)g.updateGround(1/60,[gi(true),gi()],false,1,true);assert.ok(g.active);assert.equal(g.quiet,0);const h=new Grapple();h.forceTakedown(0);for(let i=0;i<600;i++)h.updateGround(1/60,[gi(true),gi(false,true)],false);assert.equal(h.active,false);});
/* GND-DMG-002 (owner 2026-12-30): strikes from on top on the ground do full standing damage, strikes from underneath 60%; GND-DMG-001: and the second row of buttons throws elbows in every ground position. */
test('GND-DMG-002 ground strikes do full damage from on top and 60% from underneath, and the second row throws elbows that land',()=>{
 const g=new Grapple();g.forceTakedown(0);assert.equal(g.damageScale(0),1);assert.equal(g.damageScale(1),.6);assert.equal(g.damageScale(0,'leadElbow'),1);assert.equal(g.damageScale(1,'rearElbow'),.6);
 const spots:[number,AdvancedGround|undefined,boolean][]=[[0,undefined,true],[1,undefined,true],[4,'mount',true],[4,'knee-on-belly',true],[5,undefined,true],[0,undefined,false],[4,'mount',false]];
 for(const [stage,adv,top] of spots)for(const [press,want,dmg] of [['jab','leadHook',top?20:12],['leadHook','leadElbow',top?20:12],['rearHook','rearElbow',top?20:12]] as const){
  const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle',{toughness:[1,20]});try{for(let i=0;i<30;i++)l.step();assert.ok(l.debugGround(stage,adv,1,top));for(let i=0;i<10;i++)l.step();
   const before=l.metrics().allHealth[1];l.action(press);assert.equal(l.metrics().action.punch,want);for(let i=0;i<30&&l.metrics().allHealth[1]>=before;i++)l.step();
   assert.ok(Math.abs(before-l.metrics().allHealth[1]-dmg)<.01,`${top?'top':'bottom'} ${l.metrics().grapple?.stage} ${press}: ${before-l.metrics().allHealth[1]} not ${dmg}`);}finally{l.dispose();}}
});
test('ground cover and hold reduce top damage without triggering rise, turtle protection weaker',()=>{const g=new Grapple();g.forceTakedown(0);g.updateGround(.1,[gi(),{...gi(),groundDefense:'cover'}],false);assert.ok(Math.abs(g.damageScale(0)-.65)<1e-8);assert.equal(g.progress,0);assert.equal(groundDefenseIntent('guard',.5,'half-guard'),'hold');assert.equal(groundDefenseIntent('down',-.5,'half-guard'),'none');assert.ok(groundDefenseFactor('cover','turtle')>groundDefenseFactor('cover','half-guard'));});
test('occupied grip holder trades hand strikes for knees, voluntary exit modifiers distinct',()=>{assert.equal(maintainedGripStrikeAllowed('double-underhooks',true,'jab'),false);assert.ok(maintainedGripStrikeAllowed('double-underhooks',true,'leadKnee'));assert.ok(maintainedGripStrikeAllowed('double-underhooks',false,'jab'));assert.ok(holderExitWindow('double-collar',true)<holderExitWindow('double-underhooks',true));});
test('down intent preserves brief initial rotation, then recloses until released; feedback uses actual shot',()=>{const d=new ClinchDownIntent();assert.equal(d.step(.2,true,false,gi(true)),false);assert.equal(d.step(.5,true,false,gi(true)),true);assert.equal(d.step(.1,true,true,gi(true)),false);assert.equal(d.step(.1,true,false,gi(true)),true);assert.equal(d.step(.1,true,false,gi()),false);assert.equal(standingFeedback(.5,true,true,gi(true),gi()).progress,.5);assert.ok(standingFeedback(0,true,true,gi(true),gi(false,true)).contested);});
test('solo passive recovery policy waits three untouched seconds and resets on contact',()=>{let x=soloPassiveStep({posture:'supine',untouched:2.9},.2,true,true);assert.equal(x.untouched,0);x=soloPassiveStep(x,3,false,true);assert.equal(x.posture,'rising');});
import {trainingBehavior} from './grapple-policy';
test('training behavior intent separates grappler, clinch striker and ground-and-pound',()=>{assert.equal(trainingBehavior('grappler').standingStrike,false);assert.equal(trainingBehavior('grappler').groundStrike,false);assert.equal(trainingBehavior('clinch-attacker').seekShot,false);assert.equal(trainingBehavior('clinch-attacker').standingStrike,true);assert.equal(trainingBehavior('ground-pound').forceGroundStrike,true);});

import {buildControlGuide,beginLesson,updateLesson} from './academy';
test('control guide reflects all 24 assigned or unassigned slots and enabled exact sequences',()=>{const moves=cleanLoadout({...defaultLoadout(),'jab:tap':'none'}),items=buildControlGuide(moves,[DEFAULT_SEQUENCE],'double-underhooks','mount',{jab:2,cross:3,leadHook:4,rearHook:5,leadKick:0,rearKick:1,clinch:6});assert.equal(items.filter(i=>i.id.includes(':')&&!i.id.startsWith('sequence:')).length,24);assert.ok(items.find(i=>i.id==='jab:tap')?.text.includes('Unassigned'));assert.ok(items.find(i=>i.id==='sequence:'+DEFAULT_SEQUENCE.id)?.text.includes('Forward + Punch 1'));assert.ok(items.find(i=>i.id==='clinch')?.text.includes('Double underhooks'));});
test('academy requires observed game events, not elapsed time or initial posture',()=>{let a=beginLesson('striking',{practice:{hits:[2,0]}});assert.equal(updateLesson(a,{practice:{hits:[2,0]}}).done,false);assert.equal(updateLesson(a,{practice:{hits:[3,0]},refHits:1}).done,false);assert.equal(updateLesson(a,{practice:{hits:[3,0]}}).done,true);let b=beginLesson('clinch',{action:{mode:'clinch'}});assert.equal(updateLesson(b,{action:{mode:'clinch'}}).done,false);b=updateLesson(b,{action:{mode:'free'}});assert.equal(updateLesson(b,{action:{mode:'clinch'}}).done,true);let c=beginLesson('grappling',{grapple:{active:false}});assert.equal(updateLesson(c,{grapple:{active:true,top:1}}).done,false);assert.equal(updateLesson(c,{grapple:{active:true,top:0}}).done,true);});
for(const mode of ['grappler','clinch-attacker','ground-pound'] as const)test('duel dedicated training mode '+mode+' produces expected behavior',async()=>{const l=await createLab('cannon');try{let ground=false,tie=false,strikes=false;for(let n=0;n<1800;n++){l.step({x:0,z:0},mode);const m=l.metrics();tie||=m.action.mode==='clinch';ground||=m.grapple.active;strikes||=m.opponentAction.count>0;if(mode==='clinch-attacker'&&tie&&strikes||mode==='grappler'&&ground||mode==='ground-pound'&&ground&&strikes)break;}assert.ok(tie);if(mode==='clinch-attacker'){assert.ok(strikes);assert.equal(ground,false);}else{assert.ok(ground);assert.equal(strikes,mode==='ground-pound');}}finally{l.dispose();}});

for(const mode of ['grappler','clinch-attacker','ground-pound'] as const)test('crowd dedicated training mode '+mode+' produces expected behavior',()=>{const l=createCrowd(new T.Scene(),2,'classic','classic',['classic'],mode);try{let ground=false,tie=false,contact=false;for(let i=0;i<1500;i++){l.step();const m=l.metrics();ground||=m.groundPairs>0;tie||=m.activeTies>0;contact||=m.practice.hits.slice(1).some(x=>x>0);if(mode==='grappler'&&ground||mode==='clinch-attacker'&&tie&&contact||mode==='ground-pound'&&ground&&contact)break;}assert.ok(tie);if(mode==='clinch-attacker'){assert.equal(ground,false);assert.ok(contact);}else{assert.ok(ground);if(mode==='grappler')assert.equal(contact,false);else assert.ok(contact);}}finally{l.dispose();}});
test('fighter-only contact metric excludes referee and other actors for lesson completion',()=>{const a=beginLesson('striking',{playerFighterHits:2});assert.equal(updateLesson(a,{playerFighterHits:2,practice:{hits:[20]},refHits:0}).done,false);assert.equal(updateLesson(a,{playerFighterHits:3,practice:{hits:[20]},refHits:15}).done,true);});

import {cageVertexRadius,diamondSegments,createArena} from './arena-visuals';
import {AudienceReaction} from './arena-audio';
test('MMA cage panels align with original collision plane for all sizes; diamond segments clipped',()=>{for(const r of [2.65,3.5,5.15])assert.ok(Math.abs(cageVertexRadius(r)*Math.cos(Math.PI/8)-(r+.196))<1e-9);const p=diamondSegments(3,1.7);assert.ok(p.length>20);for(let i=0;i<p.length;i+=2){assert.ok(p[i]>=-1e-8&&p[i]<=3+1e-8);assert.ok(p[i+1]>=-1e-8&&p[i+1]<=1.7+1e-8);}const a=createArena(new T.Scene());assert.equal(a.stats().panels,8);assert.equal(a.stats().paddedPosts,8);assert.equal(a.stats().spectators,480);a.setSize(5.15);assert.equal(a.stats().limit,5.15);a.setAudience(false);assert.equal(a.stats().audience,false);});
test('audience reacts to completed takedown and knockout once; resets safely; low health stays lower than KO',()=>{const a=new AudienceReaction(),base={takedowns:0,knockdowns:0,health:[100,100],maxHP:[100,100]};assert.equal(a.step(base,.1).energy,0);let x={...base,takedowns:1};assert.equal(a.step(x,.1).kind,'takedown');assert.equal(a.step(x,.1).energy,.67);x={...x,knockdowns:1,health:[100,0]};assert.equal(a.step(x,.1).energy,1);a.reset();assert.equal(a.step(x,.1).energy,0);a.step(base,.1);assert.equal(a.step({...base,health:[100,19]},.1).kind,'low health');});

import {kneeTrajectory} from './combat-shared';
test('shared knee path preserves anatomical thigh and shin lengths for both lead and rear targets',()=>{for(const side of [-1,1])for(const w of [0,.25,.5,.75,1]){const hip=new T.Vector3(0,.96,.15*side),old=hip.clone().add(new T.Vector3(0,-.42,0)),target=new T.Vector3(.65,1.12,0),{knee,ankle}=kneeTrajectory(hip,old,target,new T.Vector3(1,0,0),w);assert.ok(Math.abs(knee.distanceTo(hip)-.42)<1e-8);assert.ok(Math.abs(ankle.distanceTo(knee)-.40)<1e-8);assert.ok(knee.toArray().every(Number.isFinite));if(w===1)assert.ok(knee.distanceTo(target)<old.distanceTo(target));}});

import {buildAthleticParts,athleticStats,ATHLETIC_PARTS} from './original-athletic';
import {skinById,disposeVisual} from './skins';
test('original athletic skin has all 17 parts, finite geometry, no external dependencies and bounded draw count',()=>{const p=buildAthleticParts(skinById('boxer'),0xb74b45);assert.deepEqual(Object.keys(p).sort(),[...ATHLETIC_PARTS].sort());const stats=athleticStats(p);assert.equal(stats.meshes,17);assert.ok(stats.triangles>1000&&stats.triangles<16000,JSON.stringify(stats));for(const part of Object.values(p)){part.traverse(o=>{if(o instanceof T.Mesh){assert.ok(Array.from(o.geometry.getAttribute('position').array).every(Number.isFinite));assert.ok(o.material.vertexColors);assert.equal(o.material.map,null);}});disposeVisual(part);}});
test('appearance switch preserves authoritative duel physics and action state',async()=>{const l=await createLab('cannon');try{l.step();const before=l.metrics();assert.ok(l.setVisualStyle('athletic'));const after=l.metrics();assert.equal(after.visualStyle,'athletic');assert.deepEqual(after.positions,before.positions);assert.equal(after.ticks,before.ticks);assert.deepEqual(after.action,before.action);assert.deepEqual(after.practice.health,before.practice.health);assert.ok(l.setVisualStyle('arcade'));assert.equal(l.metrics().visualStyle,'arcade');}finally{l.dispose();}});
for(const opponents of [2,20])test('appearance switch shares same renderer and preserves crowd state with '+opponents+' opponents',()=>{const l=createCrowd(new T.Scene(),opponents,'classic','classic',['classic'],'idle');try{l.step();const before=l.metrics();assert.ok(l.setVisualStyle('athletic'));const after=l.metrics();assert.equal(after.visualStyle,'athletic');assert.deepEqual(after.positions,before.positions);assert.deepEqual(after.allHealth,before.allHealth);assert.deepEqual(after.ties,before.ties);assert.deepEqual(after.action,before.action);assert.ok(l.setVisualStyle('arcade'));}finally{l.dispose();}});

import {matchBackend,crowdBehaviorFor,supportedCrowdAI,CROWD_AI_OPTIONS} from './match-config';
test('AUD-M01 canonical match routing preserves duel, diagnostic and crowd configurations',()=>{const base={count:1,allSkins:false,watch:false,teams:false,lives:0,arcadeReferee:false,ai:'idle',engine:'cannon'};assert.equal(matchBackend(base),'crowd');assert.equal(matchBackend(base,true),'duel');assert.equal(matchBackend({...base,engine:'rapier'}),'rapier');for(const n of [2,5,19,20])assert.equal(matchBackend({...base,count:n}),'crowd');for(const x of [{watch:true},{teams:true},{lives:3},{arcadeReferee:true},{allSkins:true},{ai:'nearest'},{ai:'hunt'}])assert.equal(matchBackend({...base,...x}),'crowd');assert.equal(matchBackend({...base,ai:'profile'}),'crowd');assert.equal(matchBackend({...base,ai:'profile'},true),'duel');assert.equal(crowdBehaviorFor('pressure'),'pressure');assert.equal(crowdBehaviorFor('retreat'),'hunt'/* mode removed: an old saved choice falls back */);assert.ok(!(CROWD_AI_OPTIONS as readonly string[]).includes('retreat'));assert.equal(crowdBehaviorFor('active'),'clinch-attacker');assert.equal(crowdBehaviorFor('profile'),'nearest');assert.equal(crowdBehaviorFor('seek'),'clinch-attacker');assert.equal(crowdBehaviorFor('ground-pound'),'ground-pound');assert.equal(supportedCrowdAI('vendor'),false);});
test('AUD-C01 exact common attack identifiers and buffering survive 1v1 and 1v2/1v20 adapters',async()=>{const labs=[await createLab('cannon'),createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle'),createCrowd(new T.Scene(),2,'classic','classic',['classic'],'idle'),createCrowd(new T.Scene(),20,'classic','classic',['classic'],'idle')];try{for(const l of labs){l.action('jab');l.action('cross');const a=l.metrics().action;assert.equal(a.punch,'jab');assert.equal(a.queued,'cross');assert.equal(a.count,1);}}finally{labs.forEach(l=>l.dispose());}});

import {combatMovement,groundScreenMovement} from './camera';
import {groundFootprint,resolveGroundMovement,clipGroundRoot} from './gait';
import {groundMotionIntent,advanceGroundScoot,GROUND_TURN_RATE} from './grapple-policy';
import {strikeSideIndex} from './combat-shared';
import {guardInterception} from './defense';
test('AUD-C09 maintained tie movement stays tangent at every camera heading',()=>{for(const a of [0,.6,1.57,3.14,4.2]){const self=new T.Vector3(),other=new T.Vector3(Math.cos(a),0,Math.sin(a)),v=combatMovement({x:0,z:1},self,other,true,a);assert.ok(Math.abs(v.x*other.x+v.z*other.z)<1e-8);assert.ok(Math.abs(Math.hypot(v.x,v.z)-1)<1e-8);}
 // Same input on a rotating ground pair: top neutral lateral turns, bottom retreat scoots,
 // while semantic rise/sweep/guard never silently turn or scoot.
 for(const a of [0,.6,1.57,3.14,4.2]){const axis=new T.Vector3(Math.cos(a),0,Math.sin(a));
 const top=groundScreenMovement({x:1,z:0},axis,true,'neutral',-a,1);
 assert.ok(Math.abs(groundMotionIntent(top,axis,true,'neutral',false,'half-guard').turn-1)<1e-8);
 const bottom=groundScreenMovement({x:-1,z:0},axis,false,'neutral',-a,1);
 const b=groundMotionIntent(bottom,axis,false,'neutral',false,'half-guard');assert.equal(b.scoot,true);assert.equal(b.turn,0);
 for(const g of ['up','down','guard'])for(const t of [true,false]){const v=groundScreenMovement({x:1,z:1},axis,t,g,-a,1),m=groundMotionIntent(v,axis,t,g,false,'half-guard');assert.equal(m.turn,0);assert.equal(m.scoot,false);}
 assert.equal(groundMotionIntent(top,axis,true,'neutral',true,'half-guard').turn,0);
 assert.equal(groundMotionIntent({x:-axis.x,z:-axis.z},axis,false,'guard',false,'half-guard').defense,'hold');
 assert.equal(groundMotionIntent({x:axis.x,z:axis.z},axis,false,'guard',false,'half-guard').defense,'cover');
 }
 assert.equal(GROUND_TURN_RATE,1.67);for(const hz of [30,60,120]){let c=0,total=0;for(let i=0;i<hz;i++){const r=advanceGroundScoot(c,1/hz,true);c=r.clock;total+=r.distance;}assert.ok(Math.abs(total-.72)<1e-8);}
 // A body lies along X, not at a single pelvis point. Head/legs block crossing,
 // tangential and retreat motion remains possible, and existing overlap can exit.
 const q=new T.Quaternion(),pose={pelvis:{p:new T.Vector3(0,.2,0),q},head:{p:new T.Vector3(.85,.18,0),q},leftShin:{p:new T.Vector3(-.75,.12,0),q:new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI/2)}};
 const obstacles=groundFootprint(pose);assert.equal(obstacles.length,3);
 for(const x of [-.9,0,.85]){const a=new T.Vector3(x,0,-1),b=new T.Vector3(x,0,1),r=resolveGroundMovement(a,b,obstacles);assert.ok(r.z<-.30,JSON.stringify(r));}
 const slide=resolveGroundMovement(new T.Vector3(.85,0,-.42),new T.Vector3(1.4,0,.0),obstacles);assert.ok(slide.x>1.0);
 const away=resolveGroundMovement(new T.Vector3(0,0,-.15),new T.Vector3(0,0,-1),obstacles);assert.ok(away.z<-.9);
 const root=new T.Vector3(0,0,0),body={pelvis:{p:new T.Vector3(0,1,0),q}},velocity=new T.Vector3(0,0,1);
 assert.ok(clipGroundRoot(new T.Vector3(0,0,-1),root,body,velocity,obstacles,3.5));assert.equal(root.z,body.pelvis.p.z);assert.ok(root.z<-.45);assert.ok(velocity.z<1e-8);
 assert.equal(pose.head.p.x,.85);assert.ok(resolveGroundMovement(new T.Vector3(),new T.Vector3(0,0,1),[],3.5).z===1);
});
test('AUD-S05 anatomical lead and rear side mapping mirrors stance',()=>{for(const s of ['jab','leadKnee','leadHighKick','leadHook']){assert.equal(strikeSideIndex(s),0);assert.equal(strikeSideIndex(s,true),1);}for(const s of ['cross','rearKnee','rearHighKick','rearOverhand']){assert.equal(strikeSideIndex(s),1);assert.equal(strikeSideIndex(s,true),0);}});
test('AUD-S10 guard requires swept geometric interception before body contact',()=>{const before={point:new T.Vector3(0,1,0),targets:[]},after={point:new T.Vector3(1,1,0),targets:[]};assert.ok(guardInterception(before,after,{time:.7},[{zone:'guard',center:new T.Vector3(.4,1,0),radius:.13}]));assert.equal(guardInterception(before,after,{time:.7},[{zone:'guard',center:new T.Vector3(.4,1,1),radius:.13}]),false);assert.equal(guardInterception(before,after,{time:.1},[{zone:'guard',center:new T.Vector3(.9,1,0),radius:.13}]),false);});

test('AUD-K01 crowd manual clinch uses shared entry state and range-gated release',()=>{const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{if(l.metrics().arenaGap>1.22){l.action('clinch');assert.equal(l.metrics().action.mode,'free');}for(let n=0;n<600&&l.metrics().arenaGap>1.18;n++){const d=l.position(1).sub(l.position(0)).setY(0).normalize();l.step({x:d.x,z:d.z});}assert.ok(l.metrics().arenaGap<=1.22);l.action('clinch');assert.equal(l.metrics().action.mode,'entering');for(let n=0;n<20&&l.metrics().action.mode!=='clinch';n++)l.step();assert.equal(l.metrics().action.mode,'clinch');l.action('clinch');assert.ok(l.metrics().action.mode==='exiting'||l.metrics().action.extending);assert.equal(l.metrics().activeTies,1);for(let n=0;n<180&&l.metrics().action.mode==='exiting';n++)l.step();assert.notEqual(l.metrics().action.mode,'exiting');}finally{l.dispose();}});

test('AUD-G07 reversal pilot takes two uninterrupted seconds despite top strikes, cancels on top up, swaps roles once',()=>{const g=new Grapple();g.forceTakedown(0);g.updateGround(.5,[gi(),gi()],false);for(let n=0;n<119;n++)g.updateGround(1/60,[{...gi(true),striking:true},gi(true)],true);assert.equal(g.top,0);g.updateGround(1/60,[gi(false,true),gi(true)],false);assert.equal(g.sweep,0);for(let n=0;n<120;n++)g.updateGround(1/60,[{...gi(true),striking:true},gi(true)],true);assert.equal(g.top,1);assert.equal(g.position,'half-guard');assert.equal(g.sweep,0);assert.equal(g.transition,0);});
test('AUD-G08 reversal landings use existing positions; the mount upa passes the guard to half guard',()=>{for(const [stage,advanced,landing] of [[1,'mount','turtle'],[4,'knee-on-belly','half-guard'],[5,'mount','half-guard']] as const){const g=new Grapple();g.setAdvanced(advanced);g.forceTakedown(0);g.stage=stage;g.transition=1;for(let n=0;n<60;n++)g.updateGround(1/30,[gi(true),gi(true)],true);assert.equal(g.top,1);assert.equal(g.position,landing);}/* REV-001 (owner 2026-12-29): mount is reversible now: the upa lands in the guard and passes to half guard, there is still no full guard pose to fake */const m=new Grapple();m.setAdvanced('mount');m.forceTakedown(0);m.stage=4;m.transition=1;assert.equal(m.sweepLanding,0);for(let n=0;n<60;n++)m.updateGround(1/30,[gi(true),gi(true)],true);assert.equal(m.top,1);assert.equal(m.position,'half-guard');assert.match(m.last,/guard/);});
test('AUD-G07 live duel reversal flips top and preserves health while transitioning',async()=>{const l=await createLab('cannon');try{enterOrRelease(l);for(let n=0;n<600&&l.metrics().action.mode!=='clinch';n++)l.step();approachTie(l);for(let n=0;n<600&&!l.metrics().grapple.active;n++)l.step({x:0,z:1},'idle',.6,'down');assert.equal(l.metrics().grapple.top,0);for(let n=0;n<40;n++)l.step();for(let n=0;n<125&&l.metrics().grapple.top===0;n++)l.step({x:0,z:0},'idle',.6,'neutral',undefined,'down');assert.equal(l.metrics().grapple.top,1);assert.equal(l.metrics().grapple.stage,'half-guard');assert.deepEqual(l.metrics().practice.health,[100,100]);assert.ok(l.metrics().finite);}finally{l.dispose();}});
test('AUD-G07 live crowd reversal from bottom reserves pair and swaps actual actor IDs',()=>{const l=createCrowd(new T.Scene(),1,'wrestler','classic',['wrestler'],'grappler');try{for(let n=0;n<1500&&!l.metrics().grapple?.active;n++)l.step();assert.equal(l.metrics().grapple?.top,1);for(let n=0;n<120&&l.metrics().grapple?.top===1;n++)l.step({x:0,z:1},'grappler',.6,'down');assert.equal(l.metrics().grapple?.top,0);assert.ok(l.metrics().finite);assert.equal(l.metrics().groundPairs,1);}finally{l.dispose();}});

import {strikeBodyTargets} from './melee-contact';
import {nearestLegTarget} from './combat-shared';
test('AUD-S08 reference strike lanes are identical across pose and body adapters',()=>{const positions:Record<string,T.Vector3>={head:new T.Vector3(0,1.7,0),chest:new T.Vector3(0,1.3,0),abdomen:new T.Vector3(0,1.0,0),leftShin:new T.Vector3(0,.4,-.2),rightShin:new T.Vector3(0,.4,.2),leftThigh:new T.Vector3(0,.7,-.2),rightThigh:new T.Vector3(0,.7,.2)};const at=(n:string)=>positions[n].clone();for(const strike of ['leadHighKick','rearHighKick','leadHook','rearExtended','leadGazelleHook'])assert.deepEqual(strikeBodyTargets(at,strike).map(t=>t.zone),['head']);for(const strike of ['leadBodyKick','rearBodyHook'])assert.deepEqual(strikeBodyTargets(at,strike).map(t=>t.zone),['body','abdomen']);assert.equal(strikeBodyTargets(at,'leadLowKick').length,7);const pose=Object.fromEntries(Object.entries(positions).map(([k,p])=>[k,{p,q:new T.Quaternion()}]));assert.equal(contactAgainstBody(at('abdomen'),pose,undefined,.12,'leadHighKick').hit,null);assert.equal(contactAgainstBody(at('head'),pose,undefined,.12,'leadHighKick').hit?.zone,'head');assert.equal(contactAgainstBody(at('head'),pose,undefined,.12,'leadBodyKick').hit,null);assert.deepEqual(nearestLegTarget(at('leftShin'),at('rightShin'),new T.Vector3(0,0,1)),at('rightShin'));});

import {armStrikeTrajectory,handStrikeTarget} from './combat-shared';
import {guardGoal} from './defense';
test('AUD-S02 shared arm paths keep original limb lengths and intended target lanes',()=>{const shoulder=new T.Vector3(0,1.4,0),dir=new T.Vector3(1,0,0);for(const s of ['leadHook','rearBodyHook','leadElbow','rearExtended','leadUppercut','rearOverhand'])for(const phase of [.25,.5,.75]){const end=new T.Vector3(.35,1.4,.1),elbow=new T.Vector3(.2,1.15,0),target=new T.Vector3(.7,1.55,0),r=armStrikeTrajectory(s,0,Math.sin(Math.PI*phase),phase,dir,shoulder,end,elbow,target);assert.ok(r.end.toArray().every(Number.isFinite));assert.ok(Math.abs(r.elbow.distanceTo(shoulder)-.35)<.02);assert.ok(Math.abs(r.end.distanceTo(r.elbow)-.31)<.02);}assert.equal(handStrikeTarget('rearBodyPunch'),'abdomen');assert.equal(handStrikeTarget('leadElbow'),'head');assert.equal(handStrikeTarget('jab'),'head');assert.equal(handStrikeTarget('cross'),'head');assert.equal(handStrikeTarget('leadBodyPunch'),'abdomen');});
test('AUD-S10 shared guard goal moves to body only for body/straight kicks',()=>{const h=new T.Vector3(0,1.7,0),a=new T.Vector3(0,1.1,0),d=new T.Vector3(1,0,0);assert.ok(guardGoal(h,a,d,0,'leadBodyKick').y<guardGoal(h,a,d,0,'leadHighKick').y);assert.ok(guardGoal(h,a,d,0,null).z<guardGoal(h,a,d,1,null).z);});

import {applyLegCheckPose} from './combat-shared';
test('AUD-S10 reference leg check uses bounded shin geometry and no automatic hit flag',()=>{for(const side of [0,1]){const p:Record<string,{p:T.Vector3,q:T.Quaternion}>={pelvis:{p:new T.Vector3(0,.96,0),q:new T.Quaternion()}};const name=side===0?'left':'right';for(const part of ['Thigh','Shin','Foot'])p[name+part]={p:new T.Vector3(),q:new T.Quaternion()};applyLegCheckPose(p,side,new T.Vector3(1,0,0),new T.Vector3(1,0,0));assert.ok(Math.abs(p[name+'Shin'].p.distanceTo(p[name+'Foot'].p)-.20)<1e-6);assert.ok(p[name+'Shin'].p.y>.4);}});

import {rangedGripTargets} from './grips';
test('AUD-K01 reference grip shifts from nape to shoulder frame with distance',()=>{const head=new T.Vector3(1,1.7,0),neck=new T.Vector3(1,1.5,0),chest=new T.Vector3(1,1.3,0),fore=new T.Vector3(.8,1.25,.2),elbow=new T.Vector3(.9,1.3,.2),other={head,neck,chest,abdomen:new T.Vector3(1,1,0),leftWrist:fore,rightWrist:fore,leftBiceps:elbow,rightBiceps:elbow},d=new T.Vector3(1,0,0);const close=rangedGripTargets('classic',true,other,elbow,fore,d,.88),long=rangedGripTargets('classic',true,other,elbow,fore,d,1.18);assert.ok(close[1].y>long[1].y);assert.deepEqual(long[0].toArray(),fore.clone().addScaledVector(d,-.08).toArray());assert.equal(neck.y,1.5);});
for(const count of [1,2,20])test('AUD-L01 common foot planner moves actual crowd steps '+count,()=>{const l=createCrowd(new T.Scene(),count,'classic','classic',['classic'],'idle');try{const start=l.position(0);for(let n=0;n<60;n++)l.step({x:0,z:1},'idle');const m=l.metrics();assert.ok(m.finite);assert.ok(l.position(0).distanceTo(start)>.1);assert.ok(m.steps[0]>0,JSON.stringify(m));}finally{l.dispose();}});

import {calibrateVanguard,inspectVanguard,VANGUARD_BYTES} from './vanguard-local';
test('Vanguard local importer rejects unrelated and forged same-size GLBs',async()=>{
 await assert.rejects(inspectVanguard(new File(['not a glb'],'fake.glb')),/exact recovered/);
 await assert.rejects(inspectVanguard(new File([new Uint8Array(VANGUARD_BYTES)],'fake.glb')),/SHA-256 mismatch/);
});
test('Vanguard calibration maps independent synthetic rig to all 17 physical parts',()=>{
 const root=new T.Group();
 const bone=(parent:T.Object3D,name:string,p:number[])=>{const b=new T.Bone();b.name='mixamorig:'+name;b.position.fromArray(p);parent.add(b);return b;};
 const h=bone(root,'Hips',[0,1,0]),s=bone(h,'Spine',[0,.12,0]),c=bone(s,'Spine1',[0,.12,0]),c2=bone(c,'Spine2',[0,.12,0]),n=bone(c2,'Neck',[0,.12,0]);bone(n,'Head',[0,.12,0]);
 for(const [side,sign] of [['Left',1],['Right',-1]] as const){
 const shoulder=bone(c2,side+'Shoulder',[sign*.09,.08,0]),a=bone(shoulder,side+'Arm',[sign*.10,0,0]),e=bone(a,side+'ForeArm',[sign*.24,0,0]),w=bone(e,side+'Hand',[sign*.24,0,0]);bone(w,side+'HandMiddle1',[sign*.08,0,0]);
 const thigh=bone(h,side+'UpLeg',[sign*.09,-.03,0]),shin=bone(thigh,side+'Leg',[0,-.43,0]),foot=bone(shin,side+'Foot',[0,-.43,0]);bone(foot,side+'ToeBase',[0,-.04,.1]);
 }
 const cal=calibrateVanguard(root);assert.equal(cal.parts.length,17);assert.equal(new Set(cal.joints.map(j=>j.part)).size,17);assert.equal(cal.joints.length,24);assert.ok(cal.joints.every(j=>[...j.offset,...j.linear.flat()].every(Number.isFinite)));
 const arm=cal.joints.find(j=>j.bone==='mixamorig:LeftArm')!;assert.ok(Math.abs(arm.offset[1]-.175)<1e-8);
});

import {applyLegStrikePose,HEAD_KICK_APEX} from './combat-shared';
import type {BodyPose} from './recovery';
test('KP-HK-001 revised mirrored high-kick apex extends leg, lowers same-side arm and keeps gaze on target',async()=>{
 const l=await createLab('cannon');try{
  for(let i=0;i<24;i++)l.step();
  const base=l.rigPose() as BodyPose,copy=()=>Object.fromEntries(Object.entries(base).map(([k,v])=>[k,{p:v.p.clone(),q:v.q.clone()}]));
  const forward=new T.Vector3(1,0,0).applyQuaternion(base.pelvis.q).setY(0).normalize(),lateral=new T.Vector3(-forward.z,0,forward.x);
  const goal=base.head.p.clone().addScaledVector(forward,1.03);
  for(const j of [0,1] as const){
   const p=copy(),strike=j===0?'leadHighKick':'rearHighKick',side=j===0?'left':'right',sign=j===0?-1:1;
   applyLegStrikePose(p,strike,j,1,.5,forward,forward,()=>goal.clone());
   const chest=new T.Vector3(1,0,0).applyQuaternion(p.chest.q).setY(0).normalize(),face=new T.Vector3(1,0,0).applyQuaternion(p.head.q),target=goal.clone().sub(p.head.p).normalize();
   assert.ok(chest.dot(lateral)*-sign>.65,'torso opens to the correct mirrored side');
   assert.ok(face.dot(target)>.94,'head follows opponent independently of chest');
   const shoulder=p[side+'UpperArm'].p.clone().add(new T.Vector3(0,.175,0).applyQuaternion(p[side+'UpperArm'].q));
   const hip=p[side+'Thigh'].p.clone().add(new T.Vector3(0,.21,0).applyQuaternion(p[side+'Thigh'].q));
   const counter=p[side+'Glove'].p.clone().sub(hip);
   assert.ok(counter.dot(lateral)*sign>.10&&counter.y<-.09&&counter.y>-.24,'same-side hand descends outside kicking hip, not across leg');
   assert.ok(counter.dot(forward)>-.16&&counter.dot(forward)<.02,'arm stays slightly behind hip without arrested pose');
   assert.ok(p[side+'Glove'].p.distanceTo(shoulder)<.66,'arm remains within anatomical reach');
   const flex=new T.Vector3(0,1,0).applyQuaternion(p[side+'Thigh'].q).angleTo(new T.Vector3(0,1,0).applyQuaternion(p[side+'Shin'].q))*180/Math.PI;
   assert.ok(flex>0&&flex<=9,'kicking leg near straight, not hyperextended');
   assert.ok(Math.abs(p.pelvis.p.distanceTo(p.abdomen.p)-base.pelvis.p.distanceTo(base.abdomen.p))<1e-6,'lumbar chain length preserved');
   assert.ok(Math.abs(p.abdomen.p.distanceTo(p.chest.p)-base.abdomen.p.distanceTo(base.chest.p))<1e-6,'thoracic chain length preserved');
   for(const v of Object.values(p))assert.ok([...v.p.toArray(),...v.q.toArray()].every(Number.isFinite));
   const restored=copy();applyLegStrikePose(restored,strike,j,0,1,forward,forward,()=>goal.clone());assert.deepEqual(restored,base,'recovery restores original stance');
   const capped=copy();applyLegStrikePose(capped,strike,j,1,.5,forward,forward,()=>goal.clone(),.80);
   const cappedChest=new T.Vector3(1,0,0).applyQuaternion(capped.chest.q).setY(0).normalize();
   assert.ok(cappedChest.dot(forward)>chest.dot(forward)+.10,'confirmed contact cap prevents further axial turn at apex');
  }
 }finally{l.dispose();}
});
test('KP-HK-002 live mirrored head kick steps, counter-coils, releases hips before chest, then settles before support-step return',()=>{
 for(const count of [1,2])for(const j of [0,1] as const){
  const l=createCrowd(new T.Scene(),count,'classic','classic',['classic'],'idle');try{
   for(let n=0;n<24;n++)l.step();const rest=copyAuditPose(l.rigPose()!),dir=l.position(1).sub(l.position(0)).setY(0).normalize(),lat=new T.Vector3(-dir.z,0,dir.x),sign=j===0?-1:1,kick=j===0?'left':'right',support=j===0?'right':'left';
   const axis=(q:T.Quaternion)=>new T.Vector3(1,0,0).applyQuaternion(q).setY(0).normalize();
   const yaw=(a:T.Quaternion,b:T.Quaternion)=>sign*Math.atan2(new T.Vector3().crossVectors(axis(a),axis(b)).y,axis(a).dot(axis(b)));
   const a=new Actions();a.start(j===0?'leadHighKick':'rearHighKick');l.action(j===0?'leadKick':'rearKick','up');let load=0,release=0,apex=0,settled=0;
   for(let n=1;n<=Math.ceil(a.duration/l.fixed);n++){
    l.step();const phase=n*l.fixed/a.duration,p=l.rigPose()!,wr=p[kick+'Glove'].p.clone().sub(p.head.p),step=p[support+'Foot'].p.clone().sub(rest[support+'Foot'].p),hipYaw=yaw(rest.pelvis.q,p.pelvis.q),chestYaw=yaw(rest.chest.q,p.chest.q);
    if(phase>.105&&phase<.17){
     assert.ok(step.dot(dir)>.045,'preparation moves support foot forward');
     assert.ok(Math.abs(p[kick+'Foot'].p.y-rest[kick+'Foot'].p.y)<.035,'kicking foot remains on mat during load');
     assert.ok(hipYaw<-.05&&chestYaw<-.30,'hips and chest visibly counter-coil');
     assert.ok(wr.dot(lat)*sign<-.07&&wr.y>-.18&&wr.dot(dir)>.07,'same-side glove crosses the front of the lower face');
     assert.ok(p.pelvis.p.y<rest.pelvis.p.y-.01,'weight visibly loads');assert.equal(l.metrics().totalHits,0);load++;
    }
    if(phase>.19&&phase<.23){
     assert.ok(hipYaw>.20&&chestYaw<0,'hips initiate opening while chest remains coiled');
     assert.ok(p[kick+'Foot'].p.y>rest[kick+'Foot'].p.y+.08,'leg rises after the preparatory step');release++;
    }
    if(phase>.36&&phase<.64){
     const hip=p[kick+'Thigh'].p.clone().add(new T.Vector3(0,.21,0).applyQuaternion(p[kick+'Thigh'].q)),r=p[kick+'Glove'].p.clone().sub(hip);
     assert.ok(chestYaw>.95&&r.dot(lat)*sign>.06&&r.y<-.06,'opened chest and arm finish at own hip');apex++;
    }
    if(phase>.91&&phase<.95){assert.ok(Math.abs(p[kick+'Foot'].p.y-rest[kick+'Foot'].p.y)<.035&&Math.abs(chestYaw)<.10,'kicking foot returns to mat before the support step returns');settled++;}
   }
   assert.ok(load>=1&&release>=1&&apex>=5&&settled>=1);
   assert.equal(l.metrics().totalHits,0,'no impact awarded for phase choreography at distance');
  }finally{l.dispose();}
 }
});
test('KP-HK-001 confirmed contact limits head-kick axial turn until recovery and resets for next strike',()=>{
 const a=new Actions();a.start('rearHighKick');a.time=a.duration*.30;a.noteHighKickContact();const cap=a.envelope;
 a.time=a.duration*.50;assert.equal(a.highKickTurnWeight,cap);assert.equal(a.envelope,1,'extension timing unchanged by contact');
 a.time=a.duration*.90;assert.equal(a.highKickTurnWeight,a.envelope);
 a.start('leadHighKick');a.time=a.duration*.50;assert.equal(a.highKickTurnWeight,1);
 a.start('rearBodyKick');a.time=a.duration*.30;a.noteHighKickContact();a.time=a.duration*.50;assert.equal(a.highKickTurnWeight,1);
});
test('KP-HK-001 unified game lead/rear kicks preserve head hits and real guard interceptions',()=>{
 for(const count of [1,2])for(const mode of ['idle','defensive'] as const)for(const button of ['leadKick','rearKick'] as const){
  const l=createCrowd(new T.Scene(),count,'classic','classic',['classic'],'idle');try{
   for(let n=0;n<180&&l.position(0).distanceTo(l.position(1))>1.06;n++){const d=l.position(1).sub(l.position(0)).setY(0).normalize();l.step({x:d.x,z:d.z});}
   for(let n=0;n<12;n++)l.step();
   if(mode==='defensive')l.setMode(mode);
   l.action(button,'up');assert.ok(l.metrics().action.punch?.endsWith('HighKick'));
   assert.equal(l.metrics().totalHits,0,'the key pose does not award a hit at issuance');
   for(let n=0;n<27;n++)l.step();
   const m=l.metrics();assert.equal(m.totalHits,1);
   assert.match(m.practice.last,mode==='defensive'?/blocked guard|blocked head/:/· head$/);
   assert.equal(m.practice.health[1],mode==='defensive'?90:60);
  }finally{l.dispose();}
 }
});

import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {readFileSync,existsSync} from 'node:fs';
import {calibrateAnatomy,ANATOMY_ASSETS} from './anatomy-rig';
import {attachAvatar} from './avatar-overlay';
test('Model A exact source maps 163 native joints to 17 physical parts and follows live head-kick geometry',async()=>{
 const data=readFileSync(new URL('./public/'+ANATOMY_ASSETS.base.path,import.meta.url));
 assert.equal(data.length,ANATOMY_ASSETS.base.bytes);
 const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
 const cal=calibrateAnatomy(scene);assert.equal(cal.joints.length,163);assert.equal(cal.parts.length,17);
 assert.equal(new Set(cal.joints.map(j=>j.bone)).size,163);assert.equal(new Set(cal.joints.map(j=>j.part)).size,17);
 for(const side of ['left','right'])for(const [key,length] of [['UpperArm',.35],['Forearm',.31],['Thigh',.42],['Shin',.40]] as const){
  const name=({UpperArm:'upperarm01',Forearm:'lowerarm01',Thigh:'upperleg01',Shin:'lowerleg01'} as const)[key]+(side==='left'?'L':'R');
  const j=cal.joints.find(j=>j.bone===name)!;assert.equal(j.part,side+key);assert.ok(Math.abs(j.offset[1]-length/2)<1e-6);
 }
 const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{
  for(let n=0;n<180&&l.position(0).distanceTo(l.position(1))>1.06;n++)l.step({x:1,z:0});
  for(let n=0;n<12;n++)l.step();l.sync();
  const f=l.avatarFighters()[0],before=l.metrics().positions[0],entry=attachAvatar(f,{root:scene,cal,identity:'Model A',modelHash:'test'});
  try{
   let mesh:T.SkinnedMesh|undefined;f.meshGroup.children.at(-1).traverse((o:T.Object3D)=>{if(o instanceof T.SkinnedMesh)mesh=o;});assert.ok(mesh);
   assert.ok(cal.parts.every(p=>!f[p+'Mesh'].visible));
   const geometry=mesh.geometry,position=geometry.getAttribute('position'),sample=new T.Vector3();
   const scan=()=>{l.sync();assert.ok(entry.sync());const box=new T.Box3();let sum=0;for(let i=0;i<position.count;i++){mesh!.getVertexPosition(i,sample);assert.ok(sample.toArray().every(Number.isFinite));box.expandByPoint(sample);sum+=sample.x*sample.x+sample.y*sample.y+sample.z*sample.z;}return {box,sum};};
   const neutral=scan();assert.ok(neutral.box.max.y>1.3&&neutral.box.max.y<2.15&&neutral.box.min.y>-.18);
   for(const button of ['leadKick','rearKick'] as const){l.action(button,'up');assert.ok(l.metrics().action.punch?.endsWith('HighKick'));for(let n=0;n<12;n++)l.step();const apex=scan();assert.ok(apex.box.max.y>1.3&&apex.box.max.y<2.45);assert.ok(Math.abs(apex.sum-neutral.sum)>1,'visible skin follows combat pose');for(let n=0;n<16;n++)l.step();scan();}
   assert.ok(l.metrics().finite);assert.ok(l.metrics().totalHits>=1);assert.ok(l.metrics().positions[0].every(Number.isFinite));assert.ok(before.every(Number.isFinite));
  }finally{entry.dispose();assert.ok(cal.parts.every(p=>f[p+'Mesh'].visible),'restores original mesh on detach');}
 }finally{l.dispose();}
});

import {alignedVisualHand,handFrame} from './visual-rig';
test('visual guard derives a straight wrist from the forearm even when the combat glove is rotated sideways',()=>{
 for(const side of ['left','right'])for(const roll of [0,.8,1.7,3.1]){
  const fore=new T.Vector3(1,1.2,.2),q=new T.Quaternion().setFromEuler(new T.Euler(.7,roll,.4)),g=new T.Quaternion().setFromEuler(new T.Euler(2.1,-roll,.3));
  const hand=alignedVisualHand(fore,q,g,.155,.0465),axis=new T.Vector3(0,1,0).applyQuaternion(hand.q),direction=new T.Vector3(0,-1,0).applyQuaternion(q);
  assert.ok(axis.dot(direction)>.999999);assert.ok(hand.p.clone().addScaledVector(axis,-.0465).distanceTo(hand.wrist)<1e-9);
  assert.ok(Math.abs(hand.wrist.distanceTo(fore)-.155)<1e-9);
  const sign=side==='left'?-1:1,h=handFrame(new T.Vector3(),new T.Vector3(sign,.0,0),new T.Vector3(sign,0,-.1),new T.Vector3(sign,0,.1),side,new T.Vector3(0,0,1));assert.ok(h.z.y>.9999);
 }
});
test('Model A native wrist anchors meet the visual forearm endpoints and the source rest skeleton is preserved',async()=>{
 const data=readFileSync(new URL('./public/'+ANATOMY_ASSETS.base.path,import.meta.url));
 const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
 const source=scene.getObjectByName('finger3-1L')!,before=source.quaternion.clone(),cal=calibrateAnatomy(scene);
 assert.ok(Math.abs(before.dot(source.quaternion))>.999999);assert.ok(cal.visualHands);
 const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{
  for(let i=0;i<18;i++)l.step();l.sync();const f=l.avatarFighters()[0],entry=attachAvatar(f,{root:scene,cal,identity:'Model A',modelHash:'test'},'blocks');
  try{for(const button of ['idle','jab','leadKick','rearKick'] as const){
   if(button!=='idle')l.action(button,button==='jab'?'neutral':'up');
   for(let i=0;i<10;i++)l.step();l.sync();assert.ok(entry.sync());
   const root=f.meshGroup.children.at(-1);
   for(const [suffix,side] of [['L','left'],['R','right']]){
    const wrist=root.getObjectByName('wrist'+suffix),forearm=f[side+'ForearmMesh'],end=forearm.position.clone().add(new T.Vector3(0,-.155,0).applyQuaternion(forearm.quaternion));f.meshGroup.localToWorld(end);
    assert.ok(wrist.getWorldPosition(new T.Vector3()).distanceTo(end)<1e-5,'visual wrist meets forearm');
   }
   for(let i=0;i<35;i++)l.step();
  }}finally{entry.dispose();}
 }finally{l.dispose();}
});

import {followShoulderGirdle,relaxedUpperArmTwist} from './visual-rig';
test('natural default fight guard bounds elbow flexion and feet stay planted over idle oscillation',()=>{
 const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');
 try{for(let i=0;i<180;i++){l.step();if(i<15||i%12)continue;l.sync();const f=l.avatarFighters()[0],axis=(g:any)=>new T.Vector3(0,1,0).applyQuaternion(g.quaternion);for(const s of ['left','right']){
   const elbow=axis(f[s+'UpperArmMesh']).angleTo(axis(f[s+'ForearmMesh']))*180/Math.PI,knee=axis(f[s+'ThighMesh']).angleTo(axis(f[s+'ShinMesh']))*180/Math.PI;
   assert.ok(elbow>=80&&elbow<=142,'idle guard elbow '+elbow);assert.ok(knee>=15&&knee<=72,'idle knee '+knee);assert.ok(Math.abs(f[s+'FootMesh'].position.y-.04)<.055,'planted feet');
  }
 }}finally{l.dispose();}
});
test('shoulder girdle follows displaced arm and anatomical upper arm twist preserves both endpoints',()=>{
 const shoulder=new T.Matrix4().makeTranslation(0,.1,0),arm=new T.Matrix4().makeTranslation(.1,.1,-.2),sternum=new T.Matrix4();
 const bindings={arm:'arm',reference:[0,.1,-.2] as [number,number,number],helpers:[{bone:'helper',weight:.7}]},ts=[arm.clone(),shoulder.clone()],p=new T.Vector3().setFromMatrixPosition(shoulder);
 followShoulderGirdle(ts,new Map([['arm',0],['helper',1]]),sternum,bindings);
 const after=new T.Vector3().setFromMatrixPosition(ts[1]);assert.ok(Math.abs(after.x-.07)<1e-8);assert.ok(after.distanceTo(new T.Vector3().setFromMatrixPosition(arm))<p.distanceTo(new T.Vector3().setFromMatrixPosition(arm)));assert.deepEqual(ts[0].elements,arm.elements);
 for(const roll of [-2,-1,0,1,2]){const q=new T.Quaternion().setFromEuler(new T.Euler(.7,roll,.4)),out=relaxedUpperArmTwist(q,new T.Quaternion());assert.ok(new T.Vector3(0,1,0).applyQuaternion(q).distanceTo(new T.Vector3(0,1,0).applyQuaternion(out))<1e-7);}
});

import {motionPoseMetrics,motionReviewFlags} from './motion-audit';
import {strikeLabels,type Strike} from './actions';
const copyAuditPose=(p:BodyPose):BodyPose=>Object.fromEntries(Object.entries(p).map(([k,v])=>[k,{p:v.p.clone(),q:v.q.clone()}]));
test('motion audit detects the previous stretched waist or detached elbow rather than relying on finite numbers',async()=>{
 const l=await createLab('cannon');try{for(let i=0;i<18;i++)l.step();const rest=copyAuditPose(l.rigPose()! as BodyPose),bad=copyAuditPose(rest);bad.abdomen.p.x+=.15;bad.abdomen.p.y+=.12;bad.leftForearm.p.z+=.12;
 const flags=motionReviewFlags(motionPoseMetrics(bad,rest));assert.ok(flags.some(f=>f.metric==='pelvisToabdomenLengthChange'));assert.ok(flags.some(f=>f.metric==='leftElbowGap'));
 }finally{l.dispose();}
});
test('standing jab and cross use connected ribcage rotation instead of stretching the lower torso',async()=>{
 for(const kind of ['legacy','crowd1','crowd2'] as const)for(const button of ['jab','cross'] as const){
  const l=kind==='legacy'?await createLab('cannon'):createCrowd(new T.Scene(),kind==='crowd1'?1:2,'classic','classic',['classic'],'idle');
  try{for(let n=0;n<24;n++)l.step();const rest=copyAuditPose(l.rigPose()! as BodyPose),a=new Actions();a.start(button);l.action(button);let maxTurn=0;
   for(let n=0;n<Math.ceil(a.duration/l.fixed);n++){l.step();const p=l.rigPose()! as BodyPose,m=motionPoseMetrics(p,rest);assert.ok(m.pelvisToabdomenLengthChange<.024,kind+' '+button+' lumbar stretch '+m.pelvisToabdomenLengthChange);assert.ok(m.abdomenTochestLengthChange<.035,kind+' '+button+' chest stretch '+m.abdomenTochestLengthChange);assert.ok(m.pelvisToabdomenBend<25,kind+' '+button+' lumbar bend');const f=new T.Vector3(1,0,0).applyQuaternion(p.chest.q).setY(0).normalize(),old=new T.Vector3(1,0,0).applyQuaternion(rest.chest.q).setY(0).normalize();maxTurn=Math.max(maxTurn,f.angleTo(old));}
   assert.ok(maxTurn>.25,kind+' '+button+' rotates chest');assert.ok(l.metrics().finite);
  }finally{l.dispose();}
 }
});
test('full standing motion audit samples every registered strike in actual 1v1 and 1v2 game loops',()=>{
 const strikes=Object.keys(strikeLabels) as Strike[];
 assert.equal(strikes.length,32);
 for(const count of [1,2])for(const strike of strikes){
  const l=createCrowd(new T.Scene(),count,'classic','classic',['classic'],'idle');try{for(let i=0;i<24;i++)l.step();const rest=copyAuditPose(l.rigPose()!),a=new Actions();a.start(strike);l.action('jab','neutral',false,strike);assert.equal(l.metrics().action.punch,strike);let samples=0;
   for(let n=0;n<Math.ceil(a.duration/l.fixed);n++){l.step();const p=l.rigPose()!,flags=motionReviewFlags(motionPoseMetrics(p,rest));assert.deepEqual(flags,[],count+' '+strike+' sample '+n+': '+JSON.stringify(flags));samples++;}
   assert.equal(samples,Math.ceil(a.duration/l.fixed));assert.ok(samples>=12,strike+" audit samples "+samples);assert.ok(l.metrics().finite);
  }finally{l.dispose();}
 }
});

test('KP-HK-001 real rendered high kicks retain an upward aligned leg and outside-hip arm throughout impact window',async()=>{
 const data=readFileSync(new URL('./public/'+ANATOMY_ASSETS.base.path,import.meta.url));
 const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
 const cal=calibrateAnatomy(scene),elevation=(v:T.Vector3)=>Math.atan2(v.y,Math.hypot(v.x,v.z))*180/Math.PI;
 for(const count of [1,2])for(const close of [false,true])for(const [button,side,suffix,sign] of [['leadKick','left','L',-1],['rearKick','right','R',1]] as const){
  const l=createCrowd(new T.Scene(),count,'classic','classic',['classic'],'idle');try{
   if(close)for(let n=0;n<180&&l.position(0).distanceTo(l.position(1))>1.06;n++){const d=l.position(1).sub(l.position(0)).setY(0).normalize();l.step({x:d.x,z:d.z});}
   for(let n=0;n<24;n++)l.step();l.sync();const f=l.avatarFighters()[0],entry=attachAvatar(f,{root:scene,cal,identity:'Model A',modelHash:'test'});
   try{
    const a=new Actions();a.start(button==='leadKick'?'leadHighKick':'rearHighKick');l.action(button,'up');let samples=0;
    for(let n=1;n<=Math.ceil(a.duration/l.fixed);n++){
     l.step();const phase=n*l.fixed/a.duration;if(phase<.36||phase>.64)continue;
     l.sync();assert.ok(entry.sync());const p=l.rigPose()!,root=f.meshGroup.children.at(-1),b=(name:string)=>root.getObjectByName(name+suffix).getWorldPosition(new T.Vector3());
     const hip=b('upperleg01'),knee=b('lowerleg01'),ankle=b('foot'),toe=b('toe1-2'),wrist=b('wrist'),thigh=knee.clone().sub(hip),shin=ankle.clone().sub(knee),dir=l.position(1).sub(l.position(0)).setY(0).normalize(),lat=new T.Vector3(-dir.z,0,dir.x);
     const why=count+' '+button+' '+(close?'contact':'miss')+' phase '+phase.toFixed(3);
     // Owner review 2026-12-27 (AIM-002, AIM-003): head kicks travel forward at jaw height instead of above the head, so the leg rises less steeply.
     assert.ok(elevation(thigh)>15&&elevation(shin)>13,why+' native thigh/shin elevation '+elevation(thigh)+'/'+elevation(shin));
     assert.ok(thigh.angleTo(shin)<.23,why+' rendered thigh and shin must align within ~13°');
     assert.ok(elevation(toe.clone().sub(knee))>12,why+' knee-to-toe alignment must continue upward '+elevation(toe.clone().sub(knee)));
     assert.ok(ankle.y>l.avatarFighters()[1].currentPoseTarget.head.p.y-.12,why+' native ankle must reach head height even on a miss');
     const rel=wrist.clone().sub(hip);
     assert.ok(sign*rel.dot(lat)>.06&&rel.dot(dir)<.025&&rel.dot(dir)>-.18&&rel.y<-.06,why+' hand must be outside and slightly behind hip');
     const canonicalFlex=new T.Vector3(0,1,0).applyQuaternion(p[side+'Thigh'].q).angleTo(new T.Vector3(0,1,0).applyQuaternion(p[side+'Shin'].q));
     assert.ok(canonicalFlex<.19,why+' canonical knee flex near straight');
     samples++;
    }
    assert.ok(samples>=5);if(!close)assert.equal(l.metrics().totalHits,0,'out of range kick remains a genuine miss');
   }finally{entry.dispose();}
  }finally{l.dispose();}
 }
});

test('KP-HK-001 pinned Hadxian and Vanguard native joint and toe alignment in live gameplay',async(t)=>{
 // Image decoding is not needed to measure native bone positions. Keep the
 // exact GLB mesh and skeleton; the actual browser tests load real textures.
 const globals=globalThis as any,priorSelf=globals.self,priorBitmap=globals.createImageBitmap;
 globals.self=globals;globals.createImageBitmap=async()=>({width:1,height:1,close(){}});
 try{
  const personal=readFileSync(new URL('./public/'+ANATOMY_ASSETS.personal.path,import.meta.url));
  const {scene}=await new GLTFLoader().parseAsync(personal.buffer.slice(personal.byteOffset,personal.byteOffset+personal.byteLength),'');
  const templates=[{root:scene,cal:calibrateAnatomy(scene),identity:'Hadxian',modelHash:ANATOMY_ASSETS.personal.blob}];
  const path=process.env.TTTC_VANGUARD_GLB??'../vanguard-source/character-library/characters/vanguard/models/fighter.glb';
  if(existsSync(path)){
   const asset=await inspectVanguard(new File([readFileSync(path)],'fighter.glb'));
   templates.push({root:asset.root,cal:calibrateVanguard(asset.root),identity:'Vanguard',modelHash:asset.hash});
  }else t.diagnostic('Pinned Vanguard source unavailable; exact Hadxian rig tested, Vanguard requires bundled CI/local source.');
  const elevation=(v:T.Vector3)=>Math.atan2(v.y,Math.hypot(v.x,v.z))*180/Math.PI;
  for(const template of templates)for(const [button,suffix,sign] of [['leadKick','L',-1],['rearKick','R',1]] as const){
   const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{
    for(let n=0;n<24;n++)l.step();l.sync();const f=l.avatarFighters()[0],entry=attachAvatar(f,template);
    try{
     const eyeView=fighterEyeView(l.fighterEye()),ray=new T.Raycaster(eyeView.eye,eyeView.direction,.035,.09);assert.ok(entry.sync());
     const rig=f.meshGroup.children.at(-1),towards=l.position(1).sub(l.position(0)).setY(0).normalize();
     for(const [nativeA,nativeC] of [['upperarm01','Arm'],['wrist','Hand'],['foot','Foot']]){
      const left=rig.getObjectByName(template.identity==='Vanguard'?'mixamorigLeft'+nativeC:nativeA+'L').getWorldPosition(new T.Vector3()),right=rig.getObjectByName(template.identity==='Vanguard'?'mixamorigRight'+nativeC:nativeA+'R').getWorldPosition(new T.Vector3());
      assert.ok(left.sub(right).dot(towards)>.035,template.identity+' native lead '+nativeA+' ahead of rear');
     }
     assert.equal(ray.intersectObject(f.meshGroup.children.at(-1),true).length,0,template.identity+' idle central eye ray clears the native face');
     l.action(button,'up');const a=new Actions();a.start(button==='leadKick'?'leadHighKick':'rearHighKick');
     for(let n=1;n<=Math.ceil(a.duration/l.fixed);n++){l.step();const phase=n*l.fixed/a.duration;if((phase<.105||phase>.17)&&(phase<.36||phase>.64))continue;
      l.sync();assert.ok(entry.sync());const root=f.meshGroup.children.at(-1),b=(kind:string)=>root.getObjectByName(template.identity==='Vanguard'?'mixamorig'+(suffix==='L'?'Left':'Right')+({hip:'UpLeg',knee:'Leg',toe:'Toe_End',wrist:'Hand'} as Record<string,string>)[kind]:({hip:'upperleg01',knee:'lowerleg01',toe:'toe1-2',wrist:'wrist'} as Record<string,string>)[kind]+suffix).getWorldPosition(new T.Vector3());
      const hip=b('hip'),knee=b('knee'),toe=b('toe'),wrist=b('wrist'),dir=l.position(1).sub(l.position(0)).setY(0).normalize(),lat=new T.Vector3(-dir.z,0,dir.x);
      if(phase<.17){const head=root.getObjectByName(template.identity==='Vanguard'?'mixamorigHead':'head').getWorldPosition(new T.Vector3()),r=wrist.clone().sub(head);assert.ok(sign*r.dot(lat)<-.035,template.identity+' native wrist crosses face, '+(sign*r.dot(lat)));assert.ok(toe.y<.18,template.identity+' planted kick foot during load');continue;}
      assert.ok(elevation(knee.clone().sub(hip))>15&&elevation(toe.clone().sub(knee))>11,template.identity+' rising native leg and toes '+elevation(knee.clone().sub(hip))+'/'+elevation(toe.clone().sub(knee)));
      const rel=wrist.sub(hip);assert.ok(sign*rel.dot(lat)>.06&&rel.dot(dir)<.025&&rel.dot(dir)>-.18&&rel.y<-.06,template.identity+' outside-hip native wrist');
     }
     assert.equal(l.metrics().totalHits,0);
    }finally{entry.dispose();}
   }finally{l.dispose();}
  }
 }finally{if(priorSelf===undefined)delete globals.self;else globals.self=priorSelf;if(priorBitmap===undefined)delete globals.createImageBitmap;else globals.createImageBitmap=priorBitmap;}
});

// GUARD-001 (owner review 2026-12-30): seen from the opponent, the stance guard covers the face
// down the middle: the lead glove just inside the lead side, the rear glove at the rear jaw, both
// inside the shoulders and at face height, in both stances and both arena sizes.
test('GUARD-001 stance guard covers the face down the middle, each hand on its own side',()=>{
 for(const count of [1,2])for(const southpaw of [false,true]){
  const l=createCrowd(new T.Scene(),count,'classic','classic',['classic'],'idle');
  try{
   const f=l.avatarFighters()[0];if(southpaw){f.stance='SOUTHPAW';f.stanceTransition=1;}
   for(let i=0;i<40;i++)l.step();
   const p=l.rigPose()!,F=new T.Vector3(1,0,0).applyAxisAngle(new T.Vector3(0,1,0),f.facingAngle),R=new T.Vector3().crossVectors(F,new T.Vector3(0,1,0)).normalize();
   const socket=(side:string)=>p[side+'UpperArm'].p.clone().add(new T.Vector3(0,.175,0).applyQuaternion(p[side+'UpperArm'].q));
   const mid=socket('left').add(socket('right')).multiplyScalar(.5),half=Math.abs(socket('right').sub(socket('left')).dot(R))/2;
   const lead=southpaw?'right':'left',rear=southpaw?'left':'right',out=(side:string)=>(side==='left'?-1:1)*p[side+'Glove'].p.clone().sub(mid).dot(R);
   const tag=`${count} v ${count} ${southpaw?'southpaw':'orthodox'}`;
   for(const side of [lead,rear]){const x=out(side),y=p[side+'Glove'].p.y-p.head.p.y;
    assert.ok(x>.02&&x<half,`${tag}: ${side} glove on its own side, inside the shoulder: ${(x*100).toFixed(0)} cm out of ${(half*100).toFixed(0)}`);
    assert.ok(y>-.26&&y<.02,`${tag}: ${side} glove at face height: ${(y*100).toFixed(0)} cm from the head`);}
   assert.ok(p[lead+'Glove'].p.clone().sub(mid).dot(F)>p[rear+'Glove'].p.clone().sub(mid).dot(F)+.08,`${tag}: lead glove ahead of the rear glove`);
  }finally{l.dispose();}}
});
test('KP-GUARD-001 standing lead foot, hip, shoulder and glove project forward together, and jab extends from the lead side',async()=>{
 for(const kind of ['legacy','crowd1','crowd2'] as const)for(const southpaw of (kind==='legacy'?[false]:[false,true])){
  const reach:Record<string,number>={};
  for(const button of ['jab','cross'] as const){
   const l=kind==='legacy'?await createLab('cannon'):createCrowd(new T.Scene(),kind==='crowd1'?1:2,'classic','classic',['classic'],'idle');
   try{
    const f=l.avatarFighters()[0];if(southpaw){f.stance='SOUTHPAW';f.stanceTransition=1;}
    for(let i=0;i<24;i++)l.step();
    const dir=l.position(1).sub(l.position(0)).setY(0).normalize(),p=l.rigPose()!,lead=southpaw?'right':'left',rear=lead==='left'?'right':'left',sign=southpaw?-1:1;
    const projection=(a:T.Vector3,b:T.Vector3)=>a.clone().sub(b).dot(dir);
    const socket=(side:string)=>p[side+'UpperArm'].p.clone().add(new T.Vector3(0,.175,0).applyQuaternion(p[side+'UpperArm'].q));
    const why=kind+' '+(southpaw?'southpaw':'orthodox');
    assert.ok(projection(p[lead+'Foot'].p,p[rear+'Foot'].p)>.15,why+' lead foot');
    assert.ok(new T.Vector3(0,0,-.3*sign).applyQuaternion(p.pelvis.q).dot(dir)>.04,why+' lead hip');
    assert.ok(projection(socket(lead),socket(rear))>.09,why+' lead shoulder');
    assert.ok(projection(p[lead+'Glove'].p,p[rear+'Glove'].p)>.10,why+' lead glove');
    const side=button==='jab'?lead:rear;let peak=0;
    l.action(button);const a=new Actions();a.start(button);
    for(let i=0;i<Math.ceil(a.duration/l.fixed);i++){l.step();const q=l.rigPose()!;peak=Math.max(peak,projection(q[side+'Glove'].p,q.pelvis.p));}
    reach[button]=peak;assert.ok(peak>.70,why+' bounded full '+button+' extension '+peak);
   }finally{l.dispose();}
  }
  assert.ok(reach.jab>=reach.cross-.03,kind+' jab not artificially shorter '+JSON.stringify(reach));
 }
});
test('head-kick balance doubles clean and intercepted damage only',()=>{
 for(const s of ['leadHighKick','rearHighKick']){
  assert.equal(baseStrikeDamage(s),40);assert.equal(guardChip(false,s),10);assert.equal(guardChip(true,s),5);
 }
 for(const s of Object.keys(strikeLabels).filter(s=>!/HighKick$/.test(s))){
  const old=s==='jab'||s==='leadLeap'?14:s==='cross'||s==='rearLeap'?18:s==='rearExtended'?25:s==='shortPunch'?10:20;
  assert.equal(baseStrikeDamage(s),old);assert.equal(guardChip(false,s),5);assert.equal(guardChip(true,s),2.5);
 }
});

import {deriveRosterAnatomy,ANATOMY_BODY_VERTICES,ANATOMY_TOTAL_VERTICES,rosterAppearanceKey,KEEP_EARLIER_LOOK,beardBlend,lipMask,lipTop,moustacheBand} from './roster-anatomy';
import {HADXIAN_SKIN,registerSkin} from './skins';
test('approved anatomical roster derives ten independent appearances without locs or changing body rig and strategy',async()=>{
 const bytes=readFileSync(new URL('./public/'+ANATOMY_ASSETS.base.path,import.meta.url));
 const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 const source={root:scene,cal:calibrateAnatomy(scene),identity:'Model A',modelHash:'base-hash'};
 const native=(r:T.Object3D)=>{let m:T.SkinnedMesh|undefined;r.traverse(x=>{if(x instanceof T.SkinnedMesh)m=x;});assert.ok(m);return m!;};
 const original=native(scene),originalIndices=Array.from(original.geometry.index!.array),originalColors=Array.from(original.geometry.getAttribute('color').array);
 const originals=SKINS.map(s=>({...s})),variants=SKINS.map((s,i)=>deriveRosterAnatomy(source,s,i));
 const signatures=new Set<string>(),expectedStyles=new Set<string>();
 for(const [i,v] of variants.entries()){
  const s=SKINS[i],m=native(v.root),g=m.geometry,p=g.getAttribute('position'),color=g.getAttribute('color');
  assert.equal(p.count,ANATOMY_BODY_VERTICES);assert.equal(original.geometry.getAttribute('position').count,ANATOMY_TOTAL_VERTICES);
  assert.equal(v.cal,source.cal);assert.equal(m.skeleton.bones.length,163);
  assert.ok(Array.from(g.index!.array).every(a=>a<ANATOMY_BODY_VERTICES),'all loc geometry excluded');
  assert.deepEqual(Array.from(g.getAttribute('skinIndex').array),Array.from(original.geometry.getAttribute('skinIndex').array).slice(0,ANATOMY_BODY_VERTICES*4));
  assert.deepEqual(Array.from(g.getAttribute('skinWeight').array),Array.from(original.geometry.getAttribute('skinWeight').array).slice(0,ANATOMY_BODY_VERTICES*4));
  assert.ok(Array.from(color.array).every(Number.isFinite));assert.equal(v.root.userData.rosterAppearance.id,s.id);
  assert.equal(v.root.userData.rosterAppearance.style,s.style);assert.equal(v.root.userData.rosterAppearance.beard,s.beard);
  assert.equal(!!v.root.getObjectByName('TTTC topknot accessory'),s.style==='SAMURAI_TOPKNOT');
  for(let j=0;j<p.count;j++)if(original.geometry.getAttribute('position').getY(j)<1.70){assert.equal(p.getX(j),original.geometry.getAttribute('position').getX(j));assert.equal(p.getY(j),original.geometry.getAttribute('position').getY(j));assert.equal(p.getZ(j),original.geometry.getAttribute('position').getZ(j));}
  signatures.add(Array.from(color.array).reduce((sum,c,j)=>sum+c*(1+j%11),0).toFixed(5));expectedStyles.add(s.style);
 }
 assert.equal(signatures.size,10,'all ten palettes distinct');assert.ok(expectedStyles.size>=5);
 assert.deepEqual(Array.from(original.geometry.index!.array),originalIndices);assert.deepEqual(Array.from(original.geometry.getAttribute('color').array),originalColors);assert.deepEqual(SKINS,originals);
 assert.equal(profileFor(HADXIAN_SKIN.id),profileFor('classic'));
 assert.notEqual(rosterAppearanceKey('classic',0),rosterAppearanceKey('classic',1));
 const custom=registerSkin(99,{skin:0x996644,shorts:0x1245aa,hair:0x333333,style:'SHAVED',beard:'CLEAN_SHAVEN'});
 const customT=deriveRosterAnatomy(source,skinById(custom),0);assert.equal(customT.root.userData.rosterAppearance.style,'SHAVED');assert.equal(customT.root.userData.rosterAppearance.shorts,0x1245aa);
 const roster=Array.from({length:21},(_,i)=>({skin:SKINS[i%SKINS.length].id,toughness:1}));
 const l=createCrowd(new T.Scene(),20,'classic','classic',SKINS.map(s=>s.id),'idle',{roster});
 try{
  const before=l.metrics(),fighters=l.avatarFighters(),entries=fighters.map((f,i)=>attachAvatar(f,variants[i%variants.length]));
  try{
   assert.deepEqual(l.metrics().skins,before.skins);assert.deepEqual(l.metrics().allHealth,before.allHealth);
   for(const [i,f] of fighters.entries()){assert.equal(f.tttcSkinId,roster[i].skin);assert.ok(entries[i].sync());assert.ok(f.meshGroup.children.at(-1).visible);assert.equal(f.headMesh.visible,false);}
   l.action('jab');for(let i=0;i<15;i++){l.step();l.sync();for(const e of entries)assert.ok(e.sync());}
   assert.ok(l.metrics().finite);assert.deepEqual(l.metrics().skins,before.skins);
  }finally{entries.forEach(e=>e.dispose());}
 }finally{l.dispose();}
});

// RIG-SKEL: full hierarchical humanoid skeleton (skeleton/*).
import {readFileSync} from 'node:fs';
import {HumanoidRig} from './skeleton/rig';
import {driveFromSegments,applyHandShape,type SegmentPose} from './skeleton/drive';
import {segmentsFromSkeleton} from './skeleton/hit-volumes';
import {poseMove} from './skeleton/moves';
import {bindSource,applySourceFrame,type SourceFrame} from './skeleton/clip';
import {celebrationPose} from './celebrations';
const skeletonRest=()=>JSON.parse(readFileSync(new URL('./skeleton/model-a-rest.json',import.meta.url),'utf8')).bones;
const inRange=(rig:HumanoidRig,i:number,eps=1e-3)=>{const a=rig.angles(i),r=rig.range(i);return a.flex>=r.flex[0]-eps&&a.flex<=r.flex[1]+eps&&a.abd>=r.abd[0]-eps&&a.abd<=r.abd[1]+eps&&a.twist>=r.twist[0]-eps&&a.twist<=r.twist[1]+eps;};
test('RIG-SKEL skeleton covers all 163 avatar bones with a detailed humanoid',()=>{
 for(const p of ['native','combat'] as const){const rig=new HumanoidRig(skeletonRest(),p);
  assert.equal(rig.attachments.length,163);assert.equal(rig.joints.length,105);assert.equal(new Set(rig.jointNames()).size,105);
  for(const n of ['hips','spine','chest','upperChest','neck','head','jaw','leftShoulder','leftUpperArm','leftLowerArm','leftHand','leftThumbDistal','leftLittleDistal','rightIndexIntermediate','leftUpperLeg','leftLowerLeg','leftFoot','leftBigToeDistal','rightToe5Distal','leftUpperArmTwist','rightLowerLegTwist'])assert.ok(rig.has(n),n);
  assert.ok(rig.finite());assert.ok(rig.nativeMatrices().every(m=>m.elements.every(Number.isFinite)));}
 const c=new HumanoidRig(skeletonRest(),'combat'),len=(a:string,b:string)=>c.restVector(c.get(a),c.get(b)).length();
 assert.ok(Math.abs(len('leftUpperArm','leftLowerArm')-.35)<1e-6&&Math.abs(len('leftLowerArm','leftHand')-.31)<1e-6&&Math.abs(len('rightUpperLeg','rightLowerLeg')-.42)<1e-6&&Math.abs(len('rightLowerLeg','rightFoot')-.40)<1e-6);
});
test('RIG-SKEL joint limits hold every joint inside its human range',()=>{
 const rig=new HumanoidRig(skeletonRest(),'combat');let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
 for(let k=0;k<20;k++)for(let i=1;i<rig.joints.length;i++){rig.local[i].setFromEuler(new T.Euler((rnd()-.5)*6,(rnd()-.5)*6,(rnd()-.5)*6));rig.clamp(i);assert.ok(inRange(rig,i),rig.joints[i].def.name);}
 const e=rig.get('leftLowerArm');rig.setAnatomical(e,0);rig.forward();
 const u=rig.position[rig.get('leftLowerArm')].clone().sub(rig.position[rig.get('leftUpperArm')]).normalize(),l=rig.position[rig.get('leftHand')].clone().sub(rig.position[e]).normalize();
 assert.ok(u.angleTo(l)<.12,'straight elbow '+u.angleTo(l));
 rig.setAnatomical(e,-.8);assert.ok(rig.anatomicalFlex(e)>-.1,'no hyperextension');rig.setAnatomical(e,3);assert.ok(rig.anatomicalFlex(e)<2.65);
 const kn=rig.get('rightLowerLeg');rig.setAnatomical(kn,2.4);assert.ok(Math.abs(rig.anatomicalFlex(kn)-2.4)<1e-3);
});
test('RIG-SKEL combat poses steer the skeleton with attached shoulders, outward elbows and knees over toes',async()=>{
 const rig=new HumanoidRig(skeletonRest(),'combat'),l=await createLab('cannon');try{
  const f=l.avatarFighters()[0],parts=['pelvis','abdomen','chest','neck','head','leftUpperArm','leftForearm','leftGlove','rightUpperArm','rightForearm','rightGlove','leftThigh','leftShin','leftFoot','rightThigh','rightShin','rightFoot'];
  const grab=():SegmentPose=>Object.fromEntries(parts.map(n=>[n,{p:f[n+'Mesh'].position.clone(),q:f[n+'Mesh'].quaternion.clone()}]));
  const tick=(s:number,check:boolean)=>{for(let i=0;i<Math.round(s/l.fixed);i++){l.step();if(!check)continue;const r=driveFromSegments(rig,grab());assert.ok(rig.finite());
   for(let k=1;k<rig.joints.length;k++)assert.ok(inRange(rig,k),rig.joints[k].def.name);
   assert.ok(r.wristError.every(e=>e<.06)&&r.ankleError.every(e=>e<.06),JSON.stringify(r));
   for(const s of ['left','right']){const out=new T.Vector3(0,0,s==='left'?-1:1).applyQuaternion(rig.world[rig.get('upperChest')]),sh=rig.position[rig.get(s+'UpperArm')],wr=rig.position[rig.get(s+'Hand')],el=rig.position[rig.get(s+'LowerArm')],ax=wr.clone().sub(sh).normalize(),bend=el.clone().sub(sh);bend.addScaledVector(ax,-bend.dot(ax));assert.ok(bend.dot(out)>-.03,'elbow inward '+s);
    // Shoulder stays on the collarbone: socket within the girdle's reach of the rib cage.
    assert.ok(sh.distanceTo(rig.position[rig.get(s+'Shoulder')])<.25);}
  }};
  tick(.5,true);for(const s of ['jab','cross','leadHook','rearUppercut','leadKick','rearHighKick','leadKnee']){l.action(s);tick(.7,true);}
 }finally{l.dispose();}
});
test('RIG-SKEL backflip and handstand play on the full skeleton',()=>{
 const rig=new HumanoidRig(skeletonRest(),'combat'),origin=new T.Vector3(),face=new T.Quaternion(),up=new T.Vector3(0,1,0);
 for(const m of ['backflip','handstand'] as const)for(let t=0;t<=1;t+=.02){poseMove(rig,m,t,origin,face);assert.ok(rig.finite());for(let k=1;k<rig.joints.length;k++)assert.ok(inRange(rig,k),m+' '+rig.joints[k].def.name);}
 poseMove(rig,'backflip',.48,origin,face);assert.ok(up.clone().applyQuaternion(rig.world[0]).y<-.8,'inverted at apex');assert.ok(rig.position[0].y>1.3,'airborne '+rig.position[0].y);
 poseMove(rig,'backflip',1,origin,face);assert.ok(up.clone().applyQuaternion(rig.world[0]).y>.9,'lands upright');
 poseMove(rig,'handstand',.7,origin,face);const hand=Math.min(rig.position[rig.get('leftHand')].y,rig.position[rig.get('rightHand')].y),foot=Math.min(rig.position[rig.get('leftFoot')].y,rig.position[rig.get('rightFoot')].y);
 assert.ok(hand<.12&&foot>1.3,'hands down, feet up '+hand+' '+foot);
 const seg=segmentsFromSkeleton(rig);assert.equal(Object.keys(seg).length,17);assert.ok(seg.head.p.y<seg.pelvis.p.y,'hit volumes inverted with the body');
});
test('RIG-SKEL humanoid clips retarget onto the skeleton within joint limits',()=>{
 const rig=new HumanoidRig(skeletonRest(),'combat'),names:Record<string,string>={hips:'hips',spine:'spine1',chest:'chest1',upperChest:'upperChest',neck:'neck1',head:'head',leftShoulder:'leftShoulder',leftUpperArm:'leftUpperArm',leftLowerArm:'leftLowerArm',leftHand:'leftHand',leftIndexProximal:'leftIndexProximal',leftLittleProximal:'leftLittleProximal',leftMiddleProximal:'leftMiddleProximal',rightUpperArm:'rightUpperArm',rightLowerArm:'rightLowerArm',rightHand:'rightHand',leftUpperLeg:'leftUpperLeg',leftLowerLeg:'leftLowerLeg',leftFoot:'leftFoot',rightUpperLeg:'rightUpperLeg',rightLowerLeg:'rightLowerLeg',rightFoot:'rightFoot'};
 // Source = a copy of the skeleton facing +Z (VRM convention), rest rotations identity.
 const toSrc=(v:T.Vector3)=>new T.Vector3(-v.z,v.y,v.x),rest:SourceFrame={};
 for(const [vrm,ours] of Object.entries(names))rest[vrm]={q:new T.Quaternion(),p:toSrc(rig.joints[rig.get(ours)].restPos)};
 const b=bindSource(rig,rest),frame:SourceFrame=Object.fromEntries(Object.entries(rest).map(([k,v])=>[k,{q:v.q.clone(),p:v.p.clone()}]));
 // Raise the left arm forward 80 degrees in the source: rotate upper and lower arm about the source's lateral axis.
 const raise=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-80*Math.PI/180);for(const n of ['leftUpperArm','leftLowerArm','leftHand','leftIndexProximal','leftLittleProximal','leftMiddleProximal'])frame[n].q.copy(raise);
 applySourceFrame(rig,b,rest,frame);assert.ok(rig.finite());for(let k=1;k<rig.joints.length;k++)assert.ok(inRange(rig,k),rig.joints[k].def.name);
 const arm=rig.position[rig.get('leftLowerArm')].clone().sub(rig.position[rig.get('leftUpperArm')]).normalize(),restArm=rig.restVector(rig.get('leftUpperArm'),rig.get('leftLowerArm')).normalize();
 assert.ok(arm.x>restArm.x+.5,'arm raised forward '+arm.toArray());
});
test('RIG-SKEL Model A skin follows the skeleton: wrists reach the blocks and every bone stays finite',async()=>{
 const data=readFileSync(new URL('./public/'+ANATOMY_ASSETS.base.path,import.meta.url));
 const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
 const cal=calibrateAnatomy(scene),l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{
  for(let i=0;i<18;i++)l.step();l.sync();const f=l.avatarFighters()[0],entry=attachAvatar(f,{root:scene,cal,identity:'Model A',modelHash:'test'},'skeleton');
  try{for(const button of ['idle','jab','leadKick','rearKick'] as const){
   if(button!=='idle')l.action(button,button==='jab'?'neutral':'up');
   for(let i=0;i<10;i++)l.step();l.sync();assert.ok(entry.sync());assert.ok(f.tttcSkeleton?.finite());
   const root=f.meshGroup.children.at(-1);let bones=0;root.traverse((o:any)=>{if(o.isBone){bones++;assert.ok(o.matrixWorld.elements.every(Number.isFinite));}});assert.equal(bones,163);
   for(const [suffix,side] of [['L','left'],['R','right']]){
    const wrist=root.getObjectByName('wrist'+suffix),forearm=f[side+'ForearmMesh'],end=forearm.position.clone().add(new T.Vector3(0,-.155,0).applyQuaternion(forearm.quaternion));f.meshGroup.localToWorld(end);
    assert.ok(wrist.getWorldPosition(new T.Vector3()).distanceTo(end)<.045,button+' wrist within reach '+wrist.getWorldPosition(new T.Vector3()).distanceTo(end));
   }
   for(let i=0;i<35;i++)l.step();
  }}finally{entry.dispose();}
 }finally{l.dispose();}
});
test('RIG-SKEL backflip celebration drives hit volumes and the skin pose',()=>{
 const f:any={rootPosition:new T.Vector3(1,0,0)},base:any={};for(const n of ['pelvis','abdomen','chest','neck','head','leftUpperArm','leftForearm','leftGlove','rightUpperArm','rightForearm','rightGlove','leftThigh','leftShin','leftFoot','rightThigh','rightShin','rightFoot'])base[n]={p:new T.Vector3(),q:new T.Quaternion()};
 const pose=celebrationPose('backflip',base,new T.Vector3(1,0,0),.5,f);assert.ok(pose&&Object.keys(pose).length===17);assert.ok(f.tttcSkeletonPose?.local.length===105*4);
});
test('RIG-SKEL likeness body uses the owner proportions and colours on the same skeleton',async()=>{
 const {LIKENESS_LENGTH}=await import('./skeleton/humanoid');const {setLikenessColors,setLikenessShorts}=await import('./avatar-overlay');const shortsTexture=new T.Texture();setLikenessShorts(shortsTexture);
 const native=new HumanoidRig(skeletonRest(),'native'),like=new HumanoidRig(skeletonRest(),'likeness');
 for(const side of ['left','right'])for(const [joint,child,key] of [['UpperArm','LowerArm','upperArm'],['LowerArm','Hand','lowerArm'],['UpperLeg','LowerLeg','upperLeg'],['LowerLeg','Foot','lowerLeg']] as const){
  const a=like.index.get(side+joint)!,b=like.index.get(side+child)!,ratio=like.restVector(a,b).length()/native.restVector(a,b).length();
  assert.ok(Math.abs(ratio-LIKENESS_LENGTH[key])<.01,side+joint+' length ratio '+ratio);
 }
 const bytes=readFileSync(new URL('./public/models/hadxian-hero-reference/likeness-colors.bin',import.meta.url));assert.equal(bytes.length,17062*3);
 const colors=new Float32Array(bytes.length);bytes.forEach((v,i)=>colors[i]=v/255);setLikenessColors(colors);
 // Node has no image decoder: drop the shorts texture image, keep its material.
 const raw=readFileSync(new URL('./public/'+ANATOMY_ASSETS.personal.path,import.meta.url)),jl=raw.readUInt32LE(12),gj=JSON.parse(raw.subarray(20,20+jl).toString());
 delete gj.images;delete gj.textures;delete gj.samplers;for(const m of gj.materials??[])delete m.pbrMetallicRoughness?.baseColorTexture;
 let js=Buffer.from(JSON.stringify(gj));while(js.length%4)js=Buffer.concat([js,Buffer.from(' ')]);const bin=raw.subarray(20+jl),head=Buffer.alloc(20);
 head.writeUInt32LE(0x46546C67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(20+js.length+bin.length,8);head.writeUInt32LE(js.length,12);head.writeUInt32LE(0x4E4F534A,16);
 const data=Buffer.concat([head,js,bin]);
 const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
 let template:any=null,panel:any=null;scene.traverse((o:any)=>{if(o.isSkinnedMesh&&o.geometry.getAttribute('color'))template=o.geometry;if(o.isSkinnedMesh&&!o.geometry.getAttribute('color'))panel=o.material;});const panelMap=panel?.map;const before=template.getAttribute('color').getX(100);
 const cal=calibrateAnatomy(scene),l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{
  for(let i=0;i<18;i++)l.step();l.sync();const f=l.avatarFighters()[0],entry=attachAvatar(f,{root:scene,cal,identity:'Model A · Hadxian',modelHash:'test'},'likeness');
  try{
   const root=f.meshGroup.children.at(-1);let painted:any=null;root.traverse((o:any)=>{if(o.isSkinnedMesh&&!o.userData.tttcGlove&&o.geometry.getAttribute('color'))painted=o.geometry;});
   assert.ok(painted!==template,'likeness paints its own copy of the body');
   let shorts:any=null;root.traverse((o:any)=>{if(o.isSkinnedMesh&&!o.userData.tttcGlove&&!o.geometry.getAttribute('color'))shorts=o.material;});
   assert.ok(shorts&&shorts.map===shortsTexture&&shorts!==panel,'likeness shorts use the rebaked texture on a copied material');assert.equal(panel.map,panelMap,'template shorts keep their texture');
   const seams=JSON.parse(readFileSync(new URL('./skeleton/model-a-seams.json',import.meta.url),'utf8'));assert.equal(painted.getIndex().count,template.getIndex().count+seams.triangles.length,'shorts seams are bridged');assert.ok(Math.abs(painted.getAttribute('color').getX(100)-colors[300])<1e-6);assert.equal(template.getAttribute('color').getX(100),before,'shared template keeps its colours');
   for(const button of ['idle','jab','leadKick','rearKick'] as const){
    if(button!=='idle')l.action(button,button==='jab'?'neutral':'up');
    for(let i=0;i<10;i++)l.step();l.sync();assert.ok(entry.sync());assert.ok(f.tttcSkeleton?.finite());assert.equal(f.tttcSkeleton.proportions,'likeness');
    root.traverse((o:any)=>{if(o.isBone)assert.ok(o.matrixWorld.elements.every(Number.isFinite));});
    for(let i=0;i<35;i++)l.step();
   }
   assert.ok(l.metrics().finite);
  }finally{entry.dispose();setLikenessColors(null);setLikenessShorts(null);}
 }finally{l.dispose();}
});
test('RIG-SKEL Model A seam fill closes the shorts slits without touching the block rig body',()=>{
 const seams=JSON.parse(readFileSync(new URL('./skeleton/model-a-seams.json',import.meta.url),'utf8'));
 assert.equal(seams.vertexCount,17062);assert.equal(seams.triangles.length%3,0);assert.ok(seams.triangles.length>=3*200);
 assert.ok(seams.triangles.every((v:number)=>Number.isInteger(v)&&v>=0&&v<17062));
});
test('RIG-SKEL skeleton bodies guard taller while the block rig keeps the published stance',async()=>{
 const {setRigMode,STANCE_LIFT}=await import('./skeleton/humanoid');
 const height=(mode:string)=>{setRigMode(mode);const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{for(let i=0;i<90;i++)l.step();l.sync();const f=l.avatarFighters()[0];return {lift:f.tttcStanceLift,y:f.pelvisMesh.position.y};}finally{l.dispose();}};
 try{const blocks=height('blocks'),skeleton=height('skeleton');
  assert.equal(blocks.lift,0);assert.equal(skeleton.lift,STANCE_LIFT);
  assert.ok(skeleton.y-blocks.y>.04&&skeleton.y-blocks.y<.1,'pelvis rises by about the lift: '+(skeleton.y-blocks.y));
 }finally{setRigMode('blocks');}
});
test('RIG-SKEL only the owner fighter takes the likeness; other bodies stay themselves on the skeleton',async()=>{
 const {isLikenessIdentity}=await import('./avatar-overlay');
 assert.ok(isLikenessIdentity('Model A · Hadxian'));for(const id of ['Model A · Athletic base','Vanguard · game asset experimental','Generic fallback','Personal v1'])assert.ok(!isLikenessIdentity(id),id);
 const data=readFileSync(new URL('./public/'+ANATOMY_ASSETS.base.path,import.meta.url));
 const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
 const cal=calibrateAnatomy(scene),l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{
  for(let i=0;i<18;i++)l.step();l.sync();const f=l.avatarFighters()[0],entry=attachAvatar(f,{root:scene,cal,identity:'Model A · Athletic base',modelHash:'test'},'likeness');
  try{assert.ok(entry.sync());assert.equal(f.tttcSkeleton.proportions,'combat');}finally{entry.dispose();}
 }finally{l.dispose();}
});
test('RIG-SKEL skeleton body holds through clinch, grappling and a knockdown with stance and life faded on the ground',async()=>{
 const data=readFileSync(new URL('./public/'+ANATOMY_ASSETS.base.path,import.meta.url));
 const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
 const cal=calibrateAnatomy(scene),l=await createLab('cannon');try{
  const f=l.avatarFighters()[0],entry=attachAvatar(f,{root:scene,cal,identity:'Model A · Hadxian',modelHash:'test'},'likeness');
  const check=(what:string)=>{l.sync();assert.ok(entry.sync(),what+' sync');assert.ok(f.tttcSkeleton.finite(),what+' finite');for(let i=0;i<f.tttcSkeleton.joints.length;i++)assert.ok(inRange(f.tttcSkeleton,i,.02),what+' joint '+f.tttcSkeleton.joints[i].def.name);};
  try{
   enterOrRelease(l);for(let n=0;n<450;n++){l.step();if(n%15===0)check('clinch '+n);}
   l.perturb();for(let n=0;n<240;n++){l.step();if(n%15===0)check('perturb '+n);}
   assert.ok(l.metrics().finite);
  }finally{entry.dispose();}
 }finally{l.dispose();}
});
// AIM: owner review 2026-12-27 — head kicks travel forward at head height and
// hand strikes forgive a slightly long range, while true misses stay misses.
import {rangeAssist,STRIKE_REACH,ASSIST_RANGE,HEAD_KICK_APEX} from './combat-shared';
function strikeAt(button:string,gesture:string,gap:number){
 const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{
  for(let i=0;i<30;i++)l.step();
  for(let k=0;k<600;k++){const d=l.position(0).distanceTo(l.position(1));if(Math.abs(d-gap)<.02)break;const v=l.position(1).sub(l.position(0)).setY(0).normalize().multiplyScalar(d>gap?1:-1);l.step({x:v.x,z:v.z});}
  for(let i=0;i<20;i++)l.step();
  const hits=l.metrics().totalHits,f=l.avatarFighters();l.action(button as any,gesture as any);let top=-9,head=0,saw=false;
  for(let k=0;k<100;k++){l.step();const a=l.metrics().action;if(a.punch)saw=true;else if(saw)break;const p=f[0].currentPoseTarget,q=f[1].currentPoseTarget;if(!p||!q||!a.punch)continue;
   for(const s of ['left','right'])top=Math.max(top,p[s+'Foot'].p.y);head=q.head.p.y;}
  return {hit:l.metrics().totalHits>hits,top,head,finite:l.metrics().finite};
 }finally{l.dispose();}
}
test('AIM-001 range assist steps in only for a slightly long hand strike',()=>{
 assert.equal(rangeAssist('jab',.05,STRIKE_REACH.jab-.05),0);assert.ok(rangeAssist('jab',.05,STRIKE_REACH.jab+.08)>0);
 assert.equal(rangeAssist('jab',.05,STRIKE_REACH.jab+ASSIST_RANGE+.02),0);assert.equal(rangeAssist('jab',.4,STRIKE_REACH.jab+.08),0);
 assert.equal(rangeAssist('leadHighKick',.05,1.5),0);assert.equal(rangeAssist('jab',.05,undefined),0);
 const near=strikeAt('jab','neutral',1.34),far=strikeAt('jab','neutral',1.6);assert.ok(near.hit,'jab a little long still connects');assert.ok(!far.hit,'jab well out of range misses');
});
test('AIM-002 head kicks reach forward at head height and still miss when clearly out of range',()=>{
 assert.ok(HEAD_KICK_APEX.minElevation<=20);
 for(const button of ['leadKick','rearKick']){
  const mid=strikeAt(button,'up',1.25),far=strikeAt(button,'up',1.62);
  assert.ok(mid.finite&&far.finite);assert.ok(mid.hit,button+' head kick at mid range lands');
  assert.ok(mid.top<mid.head+.06,button+' foot travels at jaw height, not over the head (AIM-003): '+(mid.top-mid.head).toFixed(3));
  assert.ok(!far.hit,button+' clearly out of range misses');assert.ok(far.top>far.head-.10,button+' a missed head kick still passes head-high: '+(far.top-far.head).toFixed(3));
 }
});

// GRP-001..005: grappling and get-up poses keep the legs on the body and bend them like a person.
import {grapplePose} from './grapple-poses';
import {recoveryFrames} from './recovery';
test('GRP-001/002/005 ground and get-up legs stay in their hip sockets on the right side and bend',async()=>{
 const l=await createLab('cannon');try{
  for(let n=0;n<40;n++)l.step();l.sync();const base=l.rigPose() as any;
  const end=(s:any,h:number)=>s.p.clone().add(new T.Vector3(0,h,0).applyQuaternion(s.q));
  const inv=base.pelvis.q.clone().invert(),sock:any={left:end(base.leftThigh,.21).sub(base.pelvis.p).applyQuaternion(inv),right:end(base.rightThigh,.21).sub(base.pelvis.p).applyQuaternion(inv)};
  const check=(p:any,label:string)=>{for(const s of ['left','right']){const want=sock[s].clone().applyQuaternion(p.pelvis.q).add(p.pelvis.p);
   assert.ok(end(p[s+'Thigh'],.21).distanceTo(want)<.035,label+' '+s+' thigh off its hip socket by '+end(p[s+'Thigh'],.21).distanceTo(want).toFixed(3));}};
  const knee=(p:any,s:string)=>{const a=end(p[s+'Thigh'],.21),k=end(p[s+'Thigh'],-.21),f=end(p[s+'Shin'],-.20);return 180-a.clone().sub(k).angleTo(f.clone().sub(k))*180/Math.PI;};
  const anchor=new T.Vector3(1,0,0),fw=new T.Vector3(1,0,0);
  for(let stage=0;stage<6;stage++)for(const top of [true,false])for(const adv of ['mount','knee-on-belly'] as const){if(adv==='knee-on-belly'&&stage!==4)continue;
   const p=grapplePose(base,anchor,fw,stage,top,'cannon',0,0,undefined,0,adv) as any;check(p,`stage ${stage} ${top?'top':'bottom'} ${adv}`);}
  // Rear body lock is standing with bent knees; one knee puts the back knee on the mat.
  for(const top of [true,false]){const p=grapplePose(base,anchor,fw,3,top,'cannon') as any;for(const s of ['left','right'])assert.ok(knee(p,s)>25,'rear body lock knee bend '+knee(p,s).toFixed(0));}
  const kneel=grapplePose(base,anchor,fw,2,false,'cannon') as any;assert.ok(end(kneel.rightThigh,-.21).y<.14,'one-knee back knee height '+end(kneel.rightThigh,-.21).y.toFixed(2));assert.ok(knee(kneel,'left')>60);
  // GRP-006: top half guard kneels on both knees.
  const half=grapplePose(base,anchor,fw,0,true,'cannon') as any;for(const s of ['left','right'])assert.ok(end(half[s+'Thigh'],-.21).y<.13,'top half guard '+s+' knee height '+end(half[s+'Thigh'],-.21).y.toFixed(2));
  // GRP-007: back control sits on the mat, top fighter behind with hooks in.
  {const t=grapplePose(base,anchor,fw,5,true,'cannon') as any,b=grapplePose(base,anchor,fw,5,false,'cannon') as any;assert.ok(t.pelvis.p.y<.35&&b.pelvis.p.y<.35,'back control is seated');assert.ok(t.pelvis.p.x<b.pelvis.p.x,'top fighter sits behind');for(const s of ['left','right'])assert.ok(end(t[s+'Shin'],-.20).x>t.pelvis.p.x+.25,'hooks reach in front of the top fighter');}
  // GRP-008: the knee on belly rests on the stomach; body locks wrap with hands in front of the waist.
  // GRP-014: owner review: the left knee is on the belly with the left hand on the stomach and the
  // right leg posted out toward the head; the other side mirrors it.
  for(const sd of [1,-1] as const){const t=grapplePose(base,anchor,fw,4,true,'cannon',0,0,undefined,0,'knee-on-belly',sd) as any,b=grapplePose(base,anchor,fw,4,false,'cannon',0,0,undefined,0,'knee-on-belly',sd) as any;
   const kn=sd>0?'left':'right',po=sd>0?'right':'left',k=end(t[kn+'Thigh'],-.21),belly=b.abdomen.p;assert.ok(Math.hypot(k.x-belly.x,k.z-belly.z)<.17&&k.y>belly.y+.06&&k.y<belly.y+.27,'side '+sd+' '+kn+' knee on the stomach at '+k.toArray().map(v=>v.toFixed(2)));
   const hand=t[kn+'Glove'].p;assert.ok(hand.distanceTo(b.abdomen.p)<.32&&hand.distanceTo(b.abdomen.p)>.12&&hand.distanceTo(b.chest.p)>.13,'side '+sd+' '+kn+' hand rests on the stomach, not inside it');
   // GRP-017: owner's primary reference: the other leg posts far out to the side in a T, midway between head and feet, out of the bottom fighter's reach.
   const post=t[po+'Foot'].p,lat=Math.abs(post.z-b.pelvis.p.z);assert.ok(lat>.7,'side '+sd+' '+po+' foot posts far out to the side: '+lat.toFixed(2));
   assert.ok(post.distanceTo(b.head.p)>.8&&Math.min(b.leftFoot.p.distanceTo(post),b.rightFoot.p.distanceTo(post))>.7,'side '+sd+' posted foot midway, away from head and feet');
   for(const g of ['leftGlove','rightGlove'])assert.ok(b[g].p.distanceTo(post)>.4,'side '+sd+' posted foot out of reach');}
  for(const stage of [2,3]){const t=grapplePose(base,anchor,fw,stage,true,'cannon') as any,b=grapplePose(base,anchor,fw,stage,false,'cannon') as any;
   assert.ok(t.leftGlove.p.distanceTo(t.rightGlove.p)<.2,'stage '+stage+' hands lock together');assert.ok(t.leftGlove.p.x>b.abdomen.p.x,'stage '+stage+' hands lock in front of the waist');}
  const frames=recoveryFrames(base,fw,'cannon') as any[];frames.forEach((p,k)=>check(p,'get-up frame '+k));
  assert.ok(end(frames[1].rightThigh,-.21).y<.24,'technical stand-up tucks the free knee toward the mat');
 }finally{l.dispose();}
});
test('GRP-003 kneeling or a body turned away from the fighter\'s facing gets no fighting stance on the skeleton',async()=>{
 const l=await createLab('cannon');try{
  for(let n=0;n<40;n++)l.step();l.sync();const base=l.rigPose() as any;const fw=new T.Vector3(1,0,0);
  const rig=new HumanoidRig(skeletonRest(),'likeness');
  for(const [stage,top,face] of [[2,false,fw],[3,false,fw.clone().negate()],[3,true,fw]] as const){
   const p=grapplePose(base,new T.Vector3(1,0,0),fw,stage,top,'cannon') as any;
   const r=driveFromSegments(rig,p as SegmentPose,{floorY:0,facing:face,life:1});
   assert.ok(Math.max(...r.ankleError)<.12,`stage ${stage} ${top?'top':'bottom'} feet reach the blocks (${r.ankleError.map(x=>x.toFixed(2))})`);
   for(const s of ['left','right'])assert.ok(rig.position[rig.get(s+'Foot')].y>-.02,'foot stays above the mat');
  }
 }finally{l.dispose();}
});

// REF-001: the referee keeps out of the camera's line to the fighters.
test('REF-001 referee watches from outside the camera line and from the far side',()=>{
 const fighters=[new T.Vector3(-.5,0,0),new T.Vector3(.5,0,0)],cam=new T.Vector3(0,0,-5);
 const p=new RefereePolicy();p.position.set(0,0,-1.8);p.view=cam.clone();
 for(let k=0;k<600;k++)p.update(1/60,fighters,[false,false],4.5);
 const toC=new T.Vector3(0,0,5),toR=p.position.clone().sub(cam).setY(0);
 const ang=toC.angleTo(toR)*180/Math.PI,inFront=toR.length()<toC.length();
 assert.ok(!(inFront&&ang<40),`referee stands in front of the camera (angle ${ang.toFixed(0)}, distance ${toR.length().toFixed(2)})`);
 // A downed fighter: the referee kneels in on the far side, not between camera and fighter.
 const q=new RefereePolicy();q.view=cam.clone();q.position.set(0,0,-1);
 for(let k=0;k<400;k++)q.update(1/60,fighters,[true,false],4.5);
 assert.ok(q.position.z>fighters[0].z,'referee goes to the far side of the downed fighter');
});
// GRP-011/013: half guard from the owner's description (2026-12-27): the bottom fighter's
// left leg traps the top fighter's left leg, his right leg locks over it, and the top
// fighter's right leg stays free with its knee by the bottom fighter's stomach. Takedowns
// land on either side, so the mirror (right traps right) must hold too.
test('GRP-011/013 half guard on either side: the bottom leg on that side crosses over the top fighter trapped calf with its knee up',async()=>{
 const l=await createLab('cannon');try{
  for(let k=0;k<40;k++)l.step();const base=l.rigPose(),F=new T.Vector3(1,0,0),A=new T.Vector3(1,0,0);
  for(const sd of [1,-1] as const){
   const top=grapplePose(base,A,F,0,true,'cannon',0,0,undefined,0,'mount',sd),bot=grapplePose(base,A,F,0,false,'cannon',0,0,undefined,0,'mount',sd);
   const R=new T.Vector3(0,0,sd),side=(v:T.Vector3)=>v.clone().sub(A).dot(R),tr=sd>0?'left':'right',fr=sd>0?'right':'left',why='side '+sd+': ';
   assert.ok(side(top[tr+'Thigh'].p)<side(top[fr+'Thigh'].p),why+'trapped leg on the trapped side');
   for(const s of ['left','right'])assert.ok(top[s+'Shin'].p.y<.22,why+s+' top shin low by the mat');
   const shin=top[tr+'Shin'].p;
   // Owner review 2026-12-29 (his own words): the bottom's same-side leg points its knee up and
   // crosses over the top's trapped calf, its foot hooking back inside close to it.
   const bk=new T.Vector3(0,-.21,0).applyQuaternion(bot[tr+'Thigh'].q).add(bot[tr+'Thigh'].p);
   assert.ok(bk.y>.25,why+'the bottom '+tr+' knee points up: '+bk.y.toFixed(2));
   assert.ok(bot[tr+'Foot'].p.distanceTo(shin)<.38,why+'the bottom '+tr+' foot hooks back by the trapped calf: '+bot[tr+'Foot'].p.distanceTo(shin).toFixed(3));
   assert.ok(bot[tr+'Shin'].p.y>shin.y+.06,why+'the bottom '+tr+' shin crosses over the top of the trapped calf');
   const knee=top[fr+'Thigh'].p.clone().add(new T.Vector3(0,-.21,0).applyQuaternion(top[fr+'Thigh'].q));
   assert.ok(knee.y<.16,why+'the top\'s other knee posts out on the mat: '+knee.y.toFixed(2));
   for(const s of ['left','right'])assert.ok(bot[s+'Shin'].p.y>bot.pelvis.p.y-.02,why+s+' bottom knee comes up round the leg, not flat');
  }
  const {Grapple}=await import('./grapple');const sides=new Set<number>();for(let k=0;k<12;k++){const g=new Grapple();g.forceTakedown(0);sides.add(g.side);}
  assert.equal(sides.size,2,'takedowns land on both sides');
 }finally{l.dispose();}
});
// CLN-002: a long-range tie bends from the hips so the elbows bend, instead of
// holding the opponent at arm's length with straight arms.
test('CLN-002 long-range clinch keeps a bent elbow on the tie hand',()=>{
 const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{
  for(let i=0;i<30;i++)l.step();
  for(let k=0;k<600;k++){const d=l.position(0).distanceTo(l.position(1));if(d<.75)break;const v=l.position(1).sub(l.position(0)).setY(0).normalize();l.step({x:v.x,z:v.z});}
  l.action('clinch' as any,'neutral' as any);for(let i=0;i<120;i++)l.step();l.action('clinch' as any,'neutral' as any);for(let i=0;i<120;i++)l.step();
  const m=l.metrics();assert.equal(m.action.clinchRange,'extended');
  const p=l.avatarFighters()[0].currentPoseTarget,bend=(s:string)=>new T.Vector3(0,1,0).applyQuaternion(p[s+'UpperArm'].q).angleTo(new T.Vector3(0,1,0).applyQuaternion(p[s+'Forearm'].q));
  assert.ok(Math.max(bend('left'),bend('right'))>1.6,'tie hand elbow bends: '+Math.max(bend('left'),bend('right')).toFixed(2));
 }finally{l.dispose();}
});
// GRP-016: visual sweep of every ground position, both takedown sides, with strikes at
// several weights (and mounted elbows): no hand, foot or limb sits inside the other
// fighter's head or torso, and nothing sinks under the mat.
test('GRP-016 ground positions keep limbs out of the other body and above the mat',async()=>{
 const l=await createLab('cannon');try{
  for(let k=0;k<40;k++)l.step();const base=l.rigPose(),F=new T.Vector3(1,0,0),A=new T.Vector3(1,0,0);
  const body:Record<string,number>={chest:.13,abdomen:.12,pelvis:.12,head:.09},parts=['leftUpperArm','leftForearm','leftGlove','rightUpperArm','rightForearm','rightGlove','leftThigh','leftShin','leftFoot','rightThigh','rightShin','rightFoot','head'];const bad:string[]=[];
  for(const stage of [0,1,2,3,4,5])for(const adv of (stage===4?['mount','knee-on-belly']:['mount']) as ('mount'|'knee-on-belly')[])for(const side of [1,-1] as const)for(const [strike,hand,elbow] of [[0,0,false],[.5,0,false],[1,0,false],[.5,1,false],[1,1,false],[.5,0,true],[1,1,true]] as [number,number,boolean][]){
   if(elbow&&!(stage===4&&adv==='mount'))continue;
   const bot=grapplePose(base,A,F,stage,false,'cannon',0,0,undefined,0,adv,side),top=grapplePose(base,A,F,stage,true,'cannon',strike,hand,bot,0,adv,side,elbow) as any;
   for(const [who,me,other] of [['top',top,bot],['bottom',bot,top]] as [string,any,any][]){
    for(const n of parts){if(n==='head'&&who==='bottom')continue;for(const [b,r] of Object.entries(body))if(me[n].p.distanceTo(other[b].p)<r)bad.push(`${stage}/${adv}/${side}/${strike}/${hand}${elbow?'/elbow':''} ${who} ${n} in ${b}`);}
    for(const n of Object.keys(me))if(me[n].p.y<.05-1e-6)bad.push(`${stage}/${adv}/${side} ${who} ${n} under the mat`);
   }
  }
  assert.deepEqual(bad,[]);
 }finally{l.dispose();}
});
// CAM-004: on the ground Fighter POV looks at the opponent's body below the eyes.
test('CAM-004 ground Fighter POV looks down at the opponent',()=>{
 const target=new T.Vector3(.6,.25,0),view=fighterEyeView({position:new T.Vector3(0,1.15,0),rotation:new T.Quaternion(),fallback:new T.Vector3(1,0,0),target});
 assert.ok(view.direction.dot(target.clone().sub(view.eye).normalize())>.95,'looks at the opponent');assert.ok(view.direction.y<-.5,'looks down');
});
test('CAM-004 ground Fighter POV never looks straight down',()=>{
 const view=fighterEyeView({position:new T.Vector3(0,1.0,0),rotation:new T.Quaternion(),fallback:new T.Vector3(1,0,0),target:new T.Vector3(.02,.2,0)});
 assert.ok(view.direction.y>=-.851&&view.direction.toArray().every(Number.isFinite));
});
// VOL-001/002 (owner review 2026-12-27): body volumes fitted to the skin raise an
// overlap alarm when one fighter's body part goes into the other's, and the ground
// resolver moves hands, elbows, knees and feet back onto the surface.
import {overlaps,selfOverlaps,settlePair,ellipsoidDepth} from './body-volumes';
test('VOL-001 a hand pushed into the chest raises the overlap alarm; resting on it does not',async()=>{
 const l=await createLab('cannon');try{
  for(let k=0;k<40;k++)l.step();const a=l.rigPose() as any,b=JSON.parse(JSON.stringify(a));
  const pose=(o:any)=>Object.fromEntries(Object.entries(o).map(([n,v]:any)=>[n,{p:new T.Vector3(v.p.x,v.p.y,v.p.z),q:new T.Quaternion(v.q._x,v.q._y,v.q._z,v.q._w)}]));
  const A=pose(a),B=pose(b);for(const n of Object.keys(B))B[n].p.x+=3;
  assert.equal(overlaps(A,B).length,0,'apart: no alarm');
  A.rightGlove.p.copy(B.chest.p);const hit=overlaps(A,B);assert.ok(hit.some(o=>o.part==='rightGlove'&&o.into==='chest'&&o.depth>.08),'inside the chest: alarm');
  const surf=ellipsoidDepth(B,'chest',B.chest.p.clone().add(new T.Vector3(-1,0,0)).lerp(B.chest.p,.999),.049);A.rightGlove.p.copy(surf.surface);
  assert.ok(!overlaps(A,B).some(o=>o.part==='rightGlove'&&o.into==='chest'),'on the surface: no alarm');
 }finally{l.dispose();}
});
test('VOL-002 every ground position on both sides, with strikes from either fighter, ends with nothing inside the other body',async()=>{
 const l=await createLab('cannon');try{
  for(let k=0;k<40;k++)l.step();const base=l.rigPose(),F=new T.Vector3(1,0,0),A=new T.Vector3(1,0,0),bad:string[]=[];let before=0;
  for(const stage of [0,1,2,3,4,5])for(const adv of (stage===4?['mount','knee-on-belly']:['mount']) as ('mount'|'knee-on-belly')[])for(const side of [1,-1] as const)for(const who of ['top','bottom'])for(const [strike,hand] of [[0,0],[.25,0],[.5,0],[.75,0],[1,0],[.25,1],[.5,1],[.75,1],[1,1]] as [number,number][]){
   if(who==='bottom'&&strike>0&&!(stage===0||stage===4))continue;
   const P=[0,1].map(t=>grapplePose(base,A,F,stage,t===0,'cannon',0,0,undefined,0,adv,side));
   const top=who==='top'?grapplePose(base,A,F,stage,true,'cannon',strike,hand,P[1],0,adv,side,stage===4&&adv==='mount'&&hand===0):P[0],bot=who==='bottom'?grapplePose(base,A,F,stage,false,'cannon',strike,hand,P[0],0,adv,side):P[1];
   before+=overlaps(top,bot).length;settlePair(top,bot,F);
   for(const o of [...overlaps(top,bot),...overlaps(bot,top),...selfOverlaps(top),...selfOverlaps(bot)])bad.push(`${stage}/${adv}/${side}/${who}/${strike}/${hand} ${o.part} in ${o.self?'own ':''}${o.into} ${(o.depth*100).toFixed(1)}cm`);
  }
  assert.ok(before>100,'the raw poses had overlaps for the resolver to fix: '+before);
  assert.deepEqual(bad,[]);
 }finally{l.dispose();}
});
test('VOL-002 live arena: holding half guard and switching mount to knee on belly keeps limbs out of the other body',()=>{
 for(const n of [1,2]){const l=createCrowd(new T.Scene(),n,'classic','classic',['classic'],'idle',{referee:true} as any) as any;try{
  for(let i=0;i<30;i++)l.step();assert.ok(l.debugGround(0,undefined,1,true));let worst=0;
  for(let k=0;k<120;k++){if(k%25===5)l.action('jab','neutral');l.step();const a=l.metrics().overlapAlarm;if(a.count)worst=Math.max(worst,a.worst.depth);}
  l.debugGround(4,'mount',1,true);for(let k=0;k<60;k++)l.step();l.debugGround(4,'knee-on-belly',1,true);
  for(let k=0;k<60;k++){l.step();const a=l.metrics().overlapAlarm;if(a.count)worst=Math.max(worst,a.worst.depth);}
  assert.ok(worst<.055,n+' opponents: worst overlap '+(worst*100).toFixed(1)+'cm');
 }finally{l.dispose();}}
});

// CAGE-001 (owner review 2026-12-27): a takedown at the fence, then turning on the
// ground, never puts any part of either fighter through the cage.
test('CAGE-001 ground pairs stay inside the cage while turning at the fence',()=>{
 const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle',{referee:true} as any) as any;try{
  for(let i=0;i<30;i++)l.step();const limit=3.5;assert.ok(l.debugGround(4,'knee-on-belly',1,true,{x:limit-.1,z:0}));let worst=0;
  for(let k=0;k<240;k++){l.step({x:k<120?1:-1,z:0});for(const f of l.avatarFighters())for(const v of Object.values(f.currentPoseTarget) as any[])worst=Math.max(worst,Math.hypot(v.p.x,v.p.z));}
  assert.ok(worst<limit+.12,'furthest body part from the centre '+worst.toFixed(2)+' m, cage at '+(limit+.196).toFixed(2));
 }finally{l.dispose();}
});
// GRP-018 / DIS-001 (owner 2027-01-01): holding UP on top gets up and breaks away from every mat position,
// even while the bottom fighter is trying to get up too; he stands first and can strike while the other is still rising.
test('DIS-001 getting up from top breaks away first from every mat position, with a strike window',()=>{
 const run=(st:number,adv?:string)=>{const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'hunt',{referee:true} as any) as any;try{for(let i=0;i<30;i++)l.step();l.debugGround(st,adv,1,true);for(let i=0;i<20;i++)l.step();const seq=[l.metrics().grapple?.stage];let freeAt=-1,downAt=-1;
  for(let k=0;k<120;k++){l.step({x:0,z:-1},undefined,.6,'up');const m=l.metrics(),g=m.grapple,s=g?.active?g.stage:'standing';if(s!==seq[seq.length-1])seq.push(s);if(freeAt<0&&!g?.active)freeAt=k;if(freeAt>=0&&downAt<0&&!m.grapple)downAt=k;}
  return {seq:seq.filter(Boolean).join(' > '),freeAt,downAt};}finally{l.dispose();}};
 for(const [st,adv,name] of [[0,undefined,'half-guard'],[4,'knee-on-belly','knee-on-belly'],[4,'mount','mount'],[5,undefined,'back-control'],[1,undefined,'turtle'],[2,undefined,'one-knee']] as const){const r=run(st,adv);assert.equal(r.seq,name+' > standing','from '+name);}
 // the top player stands first: the opponent is still getting up for over a second after he is free
 const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'hunt',{referee:true} as any) as any;try{for(let i=0;i<30;i++)l.step();l.debugGround(0,undefined,1,true);for(let i=0;i<20;i++)l.step();
  let k=0;for(;k<60&&l.metrics().grapple?.active;k++)l.step({x:0,z:-1},undefined,.6,'up');assert.ok(!l.metrics().grapple?.active,'stood up');
  let t=0;while(t<40&&l.metrics().groundPairs>=1)t++,l.step();assert.equal(l.metrics().groundPairs,.5,'the top fighter is free while the other is still down');
  const hp0=l.metrics().arenaEvents.health[1];let hit=false;for(let n=0;n<60&&!hit&&l.metrics().groundPairs>0;n++){const m=l.metrics(),dd=m.positions[1][0]-m.positions[0][0];if(n%6===0)l.action('cross');l.step({x:dd>.75?1:0,z:0},'hunt',.6,'neutral');hit=l.metrics().arenaEvents.health[1]<hp0;}
  assert.ok(hit,'a strike lands on the opponent while he is still getting up');assert.ok(l.metrics().groundPairs>0,'he was still getting up when it landed');
 }finally{l.dispose();}
});

// MAT-001 / VOL-004 (owner review 2026-12-27): checked on the visible skin, not just the blocks.
// The player underneath and on top, in 1v1 and 1v2: no skin sinks into the mat, and a standing
// third fighter's skin stays out of the pair on the ground.
test('MAT-001/VOL-004 grappling skin stays above the mat and a third fighter stays out of the pair',async()=>{
 const raw=readFileSync(new URL('./public/'+ANATOMY_ASSETS.personal.path,import.meta.url)),jl=raw.readUInt32LE(12),gj=JSON.parse(raw.subarray(20,20+jl).toString());
 delete gj.images;delete gj.textures;delete gj.samplers;for(const m of gj.materials??[]){if(m.pbrMetallicRoughness)delete m.pbrMetallicRoughness.baseColorTexture;delete m.normalTexture;}
 let js=Buffer.from(JSON.stringify(gj));while(js.length%4)js=Buffer.concat([js,Buffer.from(' ')]);const bin=raw.subarray(20+jl),head=Buffer.alloc(20);
 head.writeUInt32LE(0x46546C67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(20+js.length+bin.length,8);head.writeUInt32LE(js.length,12);head.writeUInt32LE(0x4E4F534A,16);
 const data=Buffer.concat([head,js,bin]);
 const load=async(identity:string)=>{const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');return {root:scene,cal:calibrateAnatomy(scene),identity,modelHash:'test'};};
 const PARTS=['pelvis','abdomen','chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove','leftThigh','rightThigh','leftShin','rightShin','leftFoot','rightFoot'];
 const seg=(f:any)=>{const o:any={};f.meshGroup.updateWorldMatrix(true,false);const M=f.meshGroup.matrixWorld,Q=new T.Quaternion().setFromRotationMatrix(M);for(const k of PARTS){const g=f[k+'Mesh'];o[k]={p:g.position.clone().applyMatrix4(M),q:Q.clone().multiply(g.quaternion).normalize()};}return o;};
 const {LIMB_PARTS,TORSO_PARTS,capsule}=await import('./body-volumes');
 const inside=(p:any,v:T.Vector3)=>{let d=0;for(const t of TORSO_PARTS)d=Math.max(d,ellipsoidDepth(p,t,v,0).depth);for(const n of LIMB_PARTS){const c=capsule(p,n),ab=c.b.clone().sub(c.a),t=ab.lengthSq()<1e-9?0:T.MathUtils.clamp(v.clone().sub(c.a).dot(ab)/ab.lengthSq(),0,1);d=Math.max(d,c.r-v.distanceTo(c.a.clone().addScaledVector(ab,t)));}return d;};
 const me=await load('Model A · Hadxian'),opp=await load('Model A');const bad:string[]=[];
 for(const n of [1,2])for(const [st,adv,sd,onTop] of [[4,'knee-on-belly',1,false],[4,'knee-on-belly',-1,false],[4,'mount',1,false],[0,undefined,1,false],[0,undefined,-1,true],[4,'knee-on-belly',1,true],[1,undefined,1,false],[5,undefined,1,false]] as [number,string|undefined,number,boolean][]){
  const l:any=createCrowd(new T.Scene(),n,'classic','classic',['classic'],'nearest' as any);try{const F=l.avatarFighters();
   const ents=F.map((f:any,i:number)=>f?.meshGroup?attachAvatar(f,i===0?me:opp,i===0?'likeness':'skeleton'):null);
   for(let i=0;i<30;i++)l.step();l.debugGround(st,adv,sd,onTop);let mat=0,third=0,samples=0;
   for(let k=0;k<110;k++){l.step();if(k<70||k%10)continue;l.sync();if(!l.metrics().grapple?.active)continue;samples++;
    const poses=F.map((f:any)=>f?.meshGroup?seg(f):null);let other=-1,best=9;for(let i=1;i<poses.length;i++){const d=poses[i]?poses[i].pelvis.p.distanceTo(poses[0].pelvis.p):9;if(d<best){best=d;other=i;}}
    for(let i=0;i<F.length;i++){if(!ents[i]?.sync())continue;const q=new T.Vector3();ents[i].fighter.meshGroup.traverse((o:any)=>{if(!o.isSkinnedMesh)return;o.updateMatrixWorld(true);o.skeleton.update();const c=o.geometry.getAttribute('position').count;
     for(let j=0;j<c;j+=13){o.getVertexPosition(j,q);q.applyMatrix4(o.matrixWorld);if(i===0||i===other)mat=Math.max(mat,-q.y);else for(const g of [0,other])third=Math.max(third,inside(poses[g],q));}});}
   }
   const name=`${n===1?'1v1':'1v2'} stage ${st} ${adv??''} side ${sd} ${onTop?'player on top':'player underneath'}`;
   // MAT-003: on the ground the skin's knees and elbows follow the checked block pose.
   // Sync first so the skin and the block pose are from the same tick (the loop last synced up to 9 ticks earlier).
   l.sync();for(const e of ents)e?.sync();
   for(const i of [0,1]){const f=F[i],rig=f.tttcSkeleton,p=f.currentPoseTarget;if(!rig||!p||!f.tttcGrounded)continue;const e=(seg:string,y:number)=>new T.Vector3(0,y,0).applyQuaternion(p[seg].q).add(p[seg].p);for(const sd2 of ['left','right']){const k=rig.position[rig.get(sd2+'LowerLeg')].distanceTo(e(sd2+'Thigh',-.21));if(k>.2)bad.push(name+' fighter '+i+' '+sd2+' skin knee '+(k*100).toFixed(0)+'cm from the block knee');}}
   if(!samples)bad.push(name+' never reached the ground position');
   if(mat>.06)bad.push(name+' skin '+(mat*100).toFixed(1)+'cm under the mat');if(third>.08)bad.push(name+' third fighter '+(third*100).toFixed(1)+'cm inside the pair');
  }finally{l.dispose();}
 }
 assert.deepEqual(bad,[]);
});

// CLN-004 (owner review 2026-12-27): clinch left and right follow the screen as it is now.
import {clinchSideForView} from './camera';
test('CLN-004 clinch stick side follows the live camera with a small dead band',()=>{
 // opponent on the screen right of the player -> side 1 (right pushes toward him)
 assert.equal(clinchSideForView(0,0,null),1);assert.equal(clinchSideForView(Math.PI,0,null),-1);
 // a pair circling half a turn under a fixed old view flips the side (the old bug); the live view keeps it
 for(let a=0;a<Math.PI*2;a+=.3){assert.equal(clinchSideForView(a,a,1),1);assert.equal(clinchSideForView(a+Math.PI,a,-1),-1);}
 // end-on to the camera the previous side holds instead of flickering
 assert.equal(clinchSideForView(Math.PI/2+.1,0,1),1);assert.equal(clinchSideForView(Math.PI/2-.1,0,-1),-1);
});
test('CLN-004 a mostly sideways stick in a clinch pulls straight away instead of circling',()=>{
 const p=new T.Vector3(),q=new T.Vector3(1,0,0);
 for(const z of [0,.4,.7]){const v=clinchScreenMovement({x:-1,z},p,q,1);assert.ok(Math.abs(v.z)<1e-9&&v.x<-.99,'away from the opponent with z '+z);}
 const d=clinchScreenMovement({x:0,z:1},p,q,1);assert.ok(Math.abs(d.x)<1e-9,'down stays a circle');
});

// GRP-021/022/023 (owner review 2026-12-28): mount punches and elbows land, and the bottom fighter's
// hands are up in front, as a shield in mount and framing in knee on belly.
// GRD-001..004 (owner review 2026-12-30): every ground punch and elbow lands. At the peak the fist
// (or the elbow) touches the target's head or body, leaning in from the hips where it can't reach,
// and the hit is read from the hand the pose throws, so each button does damage in every position.
test('GRD-001 every ground strike lands on the target at its peak, top and bottom, punches and elbows',async()=>{
 const {strikeContact,settlePair}=await import('./body-volumes');
 const l=await createLab('cannon');try{
  for(let k=0;k<40;k++)l.step();const base=l.rigPose(),F=new T.Vector3(1,0,0),A=new T.Vector3(1,0,0),bad:string[]=[];
  const end=(p:any,seg:string,h:number)=>new T.Vector3(0,-h,0).applyQuaternion(p[seg].q).add(p[seg].p);
  for(const stage of [0,1,2,4,5])for(const adv of (stage===4?['mount','knee-on-belly']:['mount']) as ('mount'|'knee-on-belly')[])for(const side of [1,-1] as const)for(const who of ['top','bottom'])for(const hand of [0,1])for(const elbow of [false,true]){
   if(who==='bottom'&&(stage===1||stage===5))continue;if(elbow&&!(stage===4&&adv==='mount'&&who==='top'||who==='bottom'&&(stage===0||stage===2)))continue;/* BOT-ELB-001: elbows from underneath in half guard and on one knee, where the top fighter is within an upper arm's reach */
   const P=[0,1].map(t=>grapplePose(base,A,F,stage,t===0,'cannon',0,0,undefined,0,adv,side));
   const top=who==='top'?grapplePose(base,A,F,stage,true,'cannon',1,hand,P[1],0,adv,side,elbow):P[0],bot=who==='bottom'?grapplePose(base,A,F,stage,false,'cannon',1,hand,P[0],0,adv,side,elbow):P[1];
   const h=adv==='knee-on-belly'&&who==='bottom'?(side===1?'right':'left'):hand?'right':'left';
   settlePair(top,bot,F,who==='top'?[h+'Arm']:[],who==='bottom'?[h+'Arm']:[]);
   const me:any=who==='top'?top:bot,op:any=who==='top'?bot:top,part=adv==='knee-on-belly'&&who==='bottom'?'abdomen':!elbow&&who==='top'&&(stage===0||stage===1)?'chest':'head';
   const at=elbow?end(me,h+'Forearm',-.13):me[h+'Glove'].p,shoulder=end(me,h+'UpperArm',-.21),contact=strikeContact(op,part as any,shoulder,.05),gap=at.distanceTo(contact);
   const allow=who==='top'?.08:elbow?.10:.16;/* underneath he is lying or pinned, so a little short of a full reach is allowed */
   // ELB-HOOK-001: an elbow lands with the arm folded (90 degrees or tighter) and the point of the elbow leading, not the fist.
   if(elbow){const E=end(me,h+'UpperArm',.175),S0=end(me,h+'UpperArm',-.175),fist=me[h+'Glove'].p,bend=Math.acos(S0.clone().sub(E).normalize().dot(fist.clone().sub(E).normalize()))*180/Math.PI;if(bend>100)bad.push(`${stage}/${adv}/${side}/${who}/${hand?'rear':'lead'} elbow arm too open: ${bend.toFixed(0)} degrees`);if(fist.distanceTo(contact)<E.distanceTo(contact))bad.push(`${stage}/${adv}/${side}/${who}/${hand?'rear':'lead'} elbow lands fist first`);}
   if(gap>allow)bad.push(`${stage}/${adv}/${side}/${who}/${hand?'rear':'lead'}${elbow?' elbow':''} ends ${(gap*100).toFixed(0)} cm off the ${part}`);}
  assert.deepEqual(bad,[]);
 }finally{l.dispose();}
});
test('GRD-004 every ground strike button does damage in every position where the striker may strike',()=>{
 for(const [st,adv] of [[0,undefined],[2,undefined],[4,'mount'],[4,'knee-on-belly']] as [number,string|undefined][])for(const onTop of [true,false])for(const a of ['jab','cross','leadHook','rearHook'] as const){
  const c:any=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle',{referee:false} as any);try{for(let i=0;i<30;i++)c.step();c.debugGround(st,adv,1,onTop);for(let i=0;i<60;i++)c.step();const h0=c.metrics().practice.health[1];c.action(a,'neutral');let low=h0;for(let i=0;i<50;i++){c.step();low=Math.min(low,c.metrics().practice.health[1]);}
   assert.ok(h0-low>1,`${adv??['half guard','','one knee'][st]} ${onTop?'top':'bottom'} ${a} does damage: ${(h0-low).toFixed(1)}`);}finally{c.dispose();}}
});
// FIST-001 (owner review 2026-12-30): in stance and when striking the hands are closed fists with the
// thumb folded across the index and middle fingers, never sticking up above the fist.
test('FIST-001 closed fists with the thumb tucked across the index and middle fingers, both hands',()=>{

 for(const prop of ['likeness','combat'] as const)for(const side of ['left','right'] as const)for(const shape of ['fist','guard'] as const){
  const rig=new HumanoidRig(skeletonRest(),prop);rig.restPose();applyHandShape(rig,side,shape);rig.forward();const P=(n:string)=>rig.position[rig.get(side+n)].clone();
  const hand=P('Hand'),iP=P('IndexProximal'),mP=P('MiddleProximal'),iI=P('IndexIntermediate'),mI=P('MiddleIntermediate'),tP=P('ThumbProximal'),tD=P('ThumbDistal'),tip=tD.clone().add(tD.clone().sub(tP).multiplyScalar(.75));
  const center=hand.clone().lerp(iP.clone().add(mP).multiplyScalar(.5),.6),tgt=iI.clone().add(mI).multiplyScalar(.5),want=tgt.clone().addScaledVector(tgt.clone().sub(center).normalize(),.012);
  const radial=iP.clone().sub(P('LittleProximal')).normalize(),stick=tip.dot(radial)-Math.max(iP.dot(radial),iI.dot(radial));
  assert.ok(tip.distanceTo(want)<.02,`${prop} ${side} ${shape}: thumb tip rests on the index and middle fingers: ${(tip.distanceTo(want)*1000).toFixed(0)} mm`);
  assert.ok(stick<.005,`${prop} ${side} ${shape}: thumb doesn't stick up above the fist: ${(stick*1000).toFixed(0)} mm`);}
});
// JNT-001 (owner review 2026-12-29): limbs move like a human body. No knee bends backward, no
// ankle twists off its shin or folds its laces against the calf, in any ground position, either
// takedown side, either fighter, with or without strikes, and in the live arena.
test('JNT-001 no knee bends backward and no ankle twists the wrong way in any ground position',async()=>{
 const {jointFaults}=await import('./joint-limits');
 const l=await createLab('cannon');try{
  for(let k=0;k<40;k++)l.step();const base=l.rigPose(),F=new T.Vector3(1,0,0),A=new T.Vector3(1,0,0),bad:string[]=[];
  for(const stage of [0,1,2,3,4,5])for(const adv of (stage===4?['mount','knee-on-belly']:['mount']) as ('mount'|'knee-on-belly')[])for(const side of [1,-1] as const)for(const top of [true,false])for(const [strike,hand] of [[0,0],[.5,0],[1,0],[.5,1],[1,1]] as [number,number][]){
   const p=grapplePose(base,A,F,stage,top,'cannon',strike,hand,undefined,0,adv,side);
   for(const f of jointFaults(p))bad.push(`${stage}/${adv}/${side}/${top?'top':'bottom'}/${strike}/${hand} ${f.joint} ${f.why}`);}
  assert.deepEqual(bad,[]);
 }finally{l.dispose();}
 for(const sd of [1,-1] as const)for(const onTop of [true,false]){const c:any=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{for(let i=0;i<30;i++)c.step();c.debugGround(4,'knee-on-belly',sd,onTop);for(let i=0;i<90;i++)c.step();const F2=c.avatarFighters(),g=c.metrics().grapple,ti=g.top===0?0:1;
  const t=F2[ti].currentPoseTarget,kb=sd===1?'left':'right';assert.deepEqual(jointFaults(t),[],`knee on belly side ${sd}`);
  assert.ok(new T.Vector3(0,1,0).applyQuaternion(t[kb+'Foot'].q).y<-.2,`knee on belly side ${sd}: the belly-side foot lies laces down`);
  // Owner review 2026-12-29 (reference photo): the other leg posts up, foot flat on the mat, knee high; the bottom fighter holds a two-glove high guard.
  {const post=sd===1?'right':'left',pk=new T.Vector3(0,-.21,0).applyQuaternion(t[post+'Thigh'].q).add(t[post+'Thigh'].p);assert.ok(pk.y>.30,`knee on belly side ${sd}: the posted knee is up, not on the mat: ${pk.y.toFixed(2)}`);assert.ok(new T.Vector3(0,1,0).applyQuaternion(t[post+'Foot'].q).y>.8,`knee on belly side ${sd}: the posted foot is flat on the mat`);
   const b2=F2[1-ti].currentPoseTarget,face=b2.head.p;for(const h of ['left','right']){const g=b2[h+'Glove'].p;assert.ok(g.y>face.y+.05&&g.y<face.y+.30&&g.clone().setY(0).distanceTo(face.clone().setY(0))<.30,`knee on belly side ${sd}: bottom ${h} glove in a high guard over the face`);}}}finally{c.dispose();}}
});
test('GRP-024 placement rules from the owner review: knee on belly, mount high guard and the half guard leg cross, both sides, you on top and underneath',()=>{
 const end=(p:any,seg:string,h:number)=>new T.Vector3(0,-h,0).applyQuaternion(p[seg].q).add(p[seg].p);
 for(const sd of [1,-1] as const)for(const onTop of [true,false]){
  const frame=(st:number,adv?:string)=>{const l:any=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');for(let i=0;i<30;i++)l.step();l.debugGround(st,adv,sd,onTop);for(let i=0;i<90;i++)l.step();const F=l.avatarFighters(),g=l.metrics().grapple,ti=g.top===0?0:1;const t=F[ti].currentPoseTarget,b=F[1-ti].currentPoseTarget;l.dispose();
   const ax=b.head.p.clone().sub(b.pelvis.p).setY(0).normalize(),sv=new T.Vector3().crossVectors(new T.Vector3(0,1,0),ax),topSide=Math.sign(t.pelvis.p.clone().sub(b.pelvis.p).dot(sv))||1;
   const loc=(v:T.Vector3)=>{const d=v.clone().sub(b.pelvis.p);return {along:d.dot(ax),side:d.dot(sv),y:v.y};};return {t,b,ax,sv,loc,topSide};};
  const why=(w:string)=>`side ${sd}, ${onTop?'you on top':'you underneath'}: ${w}`;
  {const {t,b,ax,loc,topSide}=frame(4,'knee-on-belly');const kb=sd===1?'left':'right',post=sd===1?'right':'left';
   const knee=end(t,kb+'Thigh',.21),foot=t[kb+'Foot'].p,belly=b.abdomen.p;
   assert.ok(knee.y>belly.y,why('the knee rests on top of the belly, not under him'));assert.ok(knee.clone().setY(0).distanceTo(belly.clone().setY(0))<.22,why('the knee is on the belly'));
   assert.ok(loc(foot).side*topSide>.05,why('the belly shin folds back to the top fighter\'s own side, never down the far side'));
   const toe=new T.Vector3(1,0,0).applyQuaternion(t[post+'Foot'].q).setY(0).normalize();assert.ok(toe.dot(ax)>.3,why('the posted foot opens toward the bottom fighter\'s head: '+toe.dot(ax).toFixed(2)));
   for(const h of ['left','right'])assert.ok(b[h+'Glove'].p.clone().sub(b.pelvis.p).dot(ax)>.2,why('the bottom fighter\'s '+h+' hand is up in front, not behind him'));}
  {const {b,sv}=frame(4,'mount');const face=b.head.p;
   for(const [h,own] of [['left','leftUpperArm'],['right','rightUpperArm']]){const g=b[h+'Glove'].p;assert.ok(g.y>face.y+.05&&g.y<face.y+.30,why(h+' glove held over the face, not straight up: '+(g.y-face.y).toFixed(2)));
    assert.ok(Math.sign(g.clone().sub(face).dot(sv))===Math.sign(b[own].p.clone().sub(b.chest.p).dot(sv)),why(h+' glove stays on its own side of the face, not across it'));}}
  {const {t,b,loc}=frame(0);const tl=sd===1?'left':'right',bl=sd===1?'left':'right',other=sd===1?'right':'left';
   const tKnee=end(t,tl+'Thigh',.21),bKnee=end(b,bl+'Thigh',.21),tFree=end(t,other+'Thigh',.21);
   assert.ok(tKnee.y<.16,why('the top fighter\'s inside knee is down on the mat: '+tKnee.y.toFixed(2)));
   const s1=loc(end(b,'leftThigh',.21)).side,s2=loc(end(b,'rightThigh',.21)).side,ks=loc(tKnee).side;assert.ok(ks>Math.min(s1,s2)&&ks<Math.max(s1,s2),why('the top\'s inside knee is between the bottom\'s legs'));
   const bs=loc(bKnee).side,a1=loc(tKnee).side,a2=loc(tFree).side;assert.ok(bs>Math.min(a1,a2)&&bs<Math.max(a1,a2)&&bKnee.y>.25,why('the bottom\'s inside knee points up between the top\'s legs'));
   assert.ok(Math.sign(loc(t[tl+'Foot'].p).side-loc(tKnee).side)===Math.sign(loc(end(b,bl+'Thigh',-.21)).side),why('the top\'s calf crosses under the bottom\'s inside leg to the outside'));
   // Owner review 2026-12-29: laces down, soles to the ceiling, and the inside leg bent about 90 degrees.
   for(const sx of ['left','right'])assert.ok(new T.Vector3(0,1,0).applyQuaternion(t[sx+'Foot'].q).y<-.3,why('the top\'s '+sx+' foot lies laces down'));
   {const hip=end(t,tl+'Thigh',-.21).clone(),th=end(t,tl+'Thigh',-.21).sub(tKnee).normalize(),sh=t[tl+'Foot'].p.clone().sub(tKnee).normalize(),deg=Math.acos(T.MathUtils.clamp(th.dot(sh),-1,1))*180/Math.PI;void hip;assert.ok(deg>95&&deg<116,why('the top\'s inside knee bends about 105 degrees: '+deg.toFixed(0)));}
   // Owner review 2026-12-29: the bottom's leg splits the top's crotch, so his hips sit off to one side.
   {const ps=loc(t.pelvis.p).side,bk=loc(end(b,bl+'Thigh',.21)).side;assert.ok(Math.abs(ps)>.08,why('the top\'s hips sit off to one side: '+ps.toFixed(2)));assert.ok(Math.abs(bk-ps)<.14,why('the bottom\'s inside leg runs under the top\'s crotch: '+(bk-ps).toFixed(2)));}}
 }
});
test('RBL-001..004 rear body lock: the stick walks him around, letting go pushes off with no clinch, a punch from the back lets go and lands for double damage, up from the back pushes off too, his escape turns into the clinch',()=>{
 const setup=()=>{const l:any=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');for(let i=0;i<30;i++)l.step();assert.ok(l.debugGround(3,undefined,1,true,{x:0,z:0}));for(let i=0;i<40;i++)l.step();assert.equal(l.metrics().grapple.stage,'rear-body-lock');return l;};
 let l=setup();try{const before=l.position(0).clone(),opp=l.position(1).clone();for(let i=0;i<90;i++)l.step({x:1,z:0});
  assert.ok(l.position(0).x-before.x>.35,'walked the stick way');assert.ok(l.position(1).x-opp.x>.35,'took him along');assert.equal(l.metrics().grapple.stage,'rear-body-lock','still holding the back');
  l.action('clinch');for(let i=0;i<10;i++)l.step();assert.ok(!l.metrics().grapple?.active,'let go of the waist');assert.equal(l.isClinch(),false,'pushed off into open space, no clinch');assert.ok(l.position(0).distanceTo(l.position(1))>1,'apart: '+l.position(0).distanceTo(l.position(1)).toFixed(2));
 }finally{l.dispose();}
 l=setup();try{const h=l.metrics().practice.health[1];l.action('cross');let landed=0;for(let i=0;i<60;i++){l.step();const d=h-l.metrics().practice.health[1];if(d>0){landed=d;break;}}
  assert.ok(!l.metrics().grapple?.active,'let go to strike');assert.equal(landed,2*baseStrikeDamage('cross' as any),'the release cross lands for double damage: '+landed);
 }finally{l.dispose();}
 l=setup();try{for(let i=0;i<120&&l.metrics().grapple?.active;i++)l.step({x:0,z:-1},undefined,.6,'up');assert.ok(!l.metrics().grapple?.active,'up from the back lets go');assert.equal(l.isClinch(),false,'and pushes off, no clinch');}finally{l.dispose();}
 {const f:any=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{for(let i=0;i<30;i++)f.step();f.debugGround(3,undefined,1,false,{x:0,z:0});for(let i=0;i<40;i++)f.step();let tied=false;for(let i=0;i<400&&!tied;i++){f.step({x:0,z:-1},undefined,.6,'up');tied=f.isClinch();}assert.ok(tied,'defending from the front turns the rear body lock into the close clinch');}finally{f.dispose();}}
});
test('KO-002 a knockdown at the fence lands, lies and gets up inside the cage, at every fighter count, with no jump when he stands',()=>{
 for(const n of [1,2,3]){const l:any=createCrowd(new T.Scene(),n,'classic','classic',['classic'],'idle',{referee:true});try{const lim=l.metrics().arenaRadius,fence=lim+.196;for(let i=0;i<20;i++)l.step();
  for(let k=0;k<8;k++)for(const turn of [0,Math.PI/2,Math.PI]){const id=k%(n+1),a=k*Math.PI/4,p={x:Math.cos(a)*(lim-.3),z:Math.sin(a)*(lim-.3)};
   assert.ok(l.debugKnockdown(id,p,Math.atan2(p.z,-p.x)+turn));let lastDown:T.Vector3|null=null,up:T.Vector3|null=null;
   for(let t=0;t<420&&!up;t++){l.step();l.sync();const f=l.avatarFighters()[id],downNow=l.isDown(id);
    for(const key of Object.keys(f.currentPoseTarget??{})){const m=f[key+'Mesh'];if(m)assert.ok(Math.hypot(m.position.x,m.position.z)<fence,`${n}v fighter ${id} at ${k*45} deg, turn ${turn.toFixed(2)}: ${key} through the fence`);}
    const pel=f.pelvisMesh.position.clone().setY(0);if(downNow)lastDown=pel;else if(lastDown)up=pel;}
   assert.ok(lastDown&&up,`${n}v fighter ${id} got back up`);
   if(lastDown&&up)assert.ok(lastDown.distanceTo(up)<.25,`${n}v fighter ${id}: stands where he got up, moved ${lastDown.distanceTo(up).toFixed(2)} m`);}
 }finally{l.dispose();}}
});
test('REF-003 the referee fades when he fills the view, as in Fighter POV from under mount, and stays solid off to the side',()=>{
 const l:any=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle',{referee:true});try{for(let i=0;i<30;i++)l.step();l.debugGround(4,'mount',1,false);for(let i=0;i<60;i++)l.step();l.sync?.();
  const eye=l.fighterEye().position as T.Vector3,ref=(l.officialPosition() as T.Vector3).setY(1.2);
  assert.equal(l.fadeOfficial(eye,ref.clone().sub(eye)),true,'looking at him from under mount fades him');
  assert.equal(l.fadeOfficial(eye,eye.clone().sub(ref).setY(0)),false,'looking away leaves him solid');
  const off=ref.clone().setY(0).sub(eye.clone().setY(0)).normalize(),side=new T.Vector3(-off.z,0,off.x),cam=eye.clone().setY(2).addScaledVector(side,5);
  assert.equal(l.fadeOfficial(cam,eye.clone().sub(cam)),false,'a wide camera with him off to the side leaves him solid');
 }finally{l.dispose();}
});
test('GRP-021 mount punches and elbows land, and the bottom fighter keeps his hands up in front',async()=>{
 for(const a of ['jab','cross','leadHook','rearHook'] as const){const l:any=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{for(let i=0;i<30;i++)l.step();l.debugGround(4,'mount',1,true);for(let i=0;i<60;i++)l.step();
  const h=l.metrics().practice.health[1];l.action(a,'neutral');for(let i=0;i<45;i++)l.step();assert.ok(l.metrics().practice.health[1]<h,'mount '+a+' landed');}finally{l.dispose();}}
 for(const [adv,sd] of [['mount',1],['knee-on-belly',1],['knee-on-belly',-1]] as const)for(const onTop of [true,false]){const l:any=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{for(let i=0;i<30;i++)l.step();l.debugGround(4,adv,sd,onTop);for(let i=0;i<80;i++)l.step();
  const F=l.avatarFighters(),g=l.metrics().grapple,b=F[g.top===0?1:0].currentPoseTarget,head=b.head.p,toward=b.chest.p.clone().sub(b.pelvis.p).setY(0).normalize();
  for(const s of ['left','right']){const p=b[s+'Glove'].p;assert.ok(p.y>head.y+.05,adv+' side '+sd+' '+s+' hand above the face line');assert.ok(p.clone().sub(b.pelvis.p).setY(0).dot(toward)>.15,adv+' '+s+' hand in front of the body, not behind it');}}finally{l.dispose();}}
});

// DEF-001..005: joystick defense (blocks, slips, rolls, parries and combined sequences).
import {DefenseBrain,defenseRandom,DEFENSE_WEIGHTS,DEFENSE_KINDS,strikeFamily,aiGuardChance} from './defense-brain';
import {leanHead} from './defense-pose';
const defenseTrial=(strike:string,duration:number,guardLead:number,firstGap=0,N=1500)=>{const kinds:Record<string,number>={};let ok=0;
 for(let s=0;s<N;s++){const b=new DefenseBrain(),t0=10;b.update(0,t0-guardLead-.01,false);b.update(.01,t0-guardLead,true);
  if(firstGap>0)b.incoming({attacker:1,serial:2*s,strike:'jab',strikeStart:t0-firstGap,duration:.46,now:t0-firstGap+.033,armSide:1,roll:defenseRandom(3,0,1,2*s)});
  const p=b.incoming({attacker:1,serial:2*s+1,strike,strikeStart:t0,duration,now:t0+.033,armSide:1,roll:defenseRandom(3,0,1,2*s+1)})!;kinds[p.kind]=(kinds[p.kind]??0)+1;if(p.success)ok++;}
 return {share:(k:string)=>(kinds[k]??0)/N,success:ok/N};};
test('DEF-001 every defense can meet every strike, weighted by the strike: straights slip and parry, hooks roll, body shots block',()=>{
 for(const [f,row] of Object.entries(DEFENSE_WEIGHTS)){if(f==='lowKick')continue;for(const k of DEFENSE_KINDS)assert.ok(row[k]>0,f+' '+k);assert.ok(Math.abs(Object.values(row).reduce((a,b)=>a+b,0)-1)<1e-9,f);}
 assert.equal(strikeFamily('jab'),'straight');assert.equal(strikeFamily('rearExtended'),'straight');assert.equal(strikeFamily('leadHook'),'hook');assert.equal(strikeFamily('rearOverhand'),'overhand');assert.equal(strikeFamily('leadBodyHook'),'bodyShot');assert.equal(strikeFamily('rearHighKick'),'highKick');
 const jab=defenseTrial('jab',.46,.15),hook=defenseTrial('leadHook',.55,.15),body=defenseTrial('leadBodyHook',.55,.15);
 assert.ok(jab.share('slip')+jab.share('parry')>.55,'straights mostly slipped or parried');assert.ok(jab.share('roll')>.03,'a roll can still meet a jab');
 assert.ok(hook.share('roll')>hook.share('slip')*3,'hooks are rolled far more than slipped');assert.ok(hook.share('slip')>.03,'a hook can still be slipped');
 assert.ok(body.share('block')>.6,'body shots are mostly blocked');
});
test('DEF-002 pulling back just before the strike is a read; a guard held for seconds is a shell that blocks and rarely slips',()=>{
 const read=defenseTrial('jab',.46,.15),shell=defenseTrial('jab',.46,3);
 assert.ok(read.success>shell.success+.1,JSON.stringify({read:read.success,shell:shell.success}));
 assert.ok(shell.share('block')>read.share('block')+.15,'the shell leans on the block');
 assert.ok(read.success<.9,'no defense is certain, even on a perfect read');
});
test('DEF-003 strikes in quick succession tire the defense and chain combined sequences',()=>{
 const fresh=defenseTrial('leadHook',.55,.15),second=defenseTrial('leadHook',.55,.15,.45);assert.ok(second.success<fresh.success,JSON.stringify({fresh:fresh.success,second:second.success}));
 const b=new DefenseBrain();b.update(0,0,true);let combo='';for(let s=0;s<40&&!combo;s++){b.reset();b.update(0,0,true);const roll=defenseRandom(11,0,1,s);b.incoming({attacker:1,serial:1,strike:'jab',strikeStart:.1,duration:.46,now:.13,armSide:1,roll});const p=b.incoming({attacker:1,serial:2,strike:'leadHook',strikeStart:.5,duration:.55,now:.53,armSide:1,roll})!;if(p.combo)combo=p.combo;}
 assert.match(combo,/then/);
});
test('DEF-004 a slip or roll moves the head off the line while the feet stay planted; misses beat the guard, a failed parry leaves one hand',()=>{
 const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{for(let n=0;n<20;n++)l.step();const p=l.avatarFighters()[0].currentPoseTarget,ankle=(s:string)=>p[s+'Shin'].p.clone().add(new T.Vector3(0,-.20,0).applyQuaternion(p[s+'Shin'].q));
  const feet=['left','right'].map(ankle),head=p.head.p.clone(),move=new T.Vector3(0,-.30,.12),shift=leanHead(p,move);
  assert.ok(p.head.p.distanceTo(head.clone().add(move))<.09,'head reached '+p.head.p.toArray());assert.ok(shift.get('head')!.length()>.25);
  for(const [k,s] of ['left','right'].entries())assert.ok(ankle(s).distanceTo(feet[k])<.03,s+' foot stays planted');
 }finally{l.dispose();}
 const b=new DefenseBrain();b.update(0,0,true);let slip=null,parry=null;for(let s=0;s<200&&(!slip||!parry);s++){const p=b.incoming({attacker:1,serial:s,strike:'cross',strikeStart:s,duration:.56,now:s+.03,armSide:1,roll:defenseRandom(5,0,1,s)});if(p&&!p.success&&p.kind==='slip')slip=b.guardCovers(1,s);if(p&&!p.success&&p.kind==='parry')parry=b.guardCovers(1,s);b.update(1,s+1,true);b.load=0;}
 assert.ok(slip&&parry);assert.deepEqual(slip,{left:false,right:false,parried:false});assert.ok(parry!.left!==parry!.right&&!parry!.parried,'one hand still guards after a missed parry');
});
test('DEF-005 crowd: pulling back defends with real geometry, strikes still land, parries take no damage, and a fight replays the same',()=>{
 const fight=(guard:boolean)=>{/* MODE-003: a boxer fights as a boxer only in Fight nearest; every other mode gives all opponents one style */const l=createCrowd(new T.Scene(),1,'boxer','classic',SKINS.map(s=>s.id),'nearest',{toughness:[50,50]});try{let hits=0,clean=0,parries=0;for(let n=0;n<75*30;n++){const hp=l.metrics().allHealth[0];l.step({x:0,z:0},'nearest',.6,guard?'guard':'neutral');const m=l.metrics();if(m.totalHits!==hits){hits=m.totalHits;if(/parried/.test(m.practice.last)){parries++;assert.ok(m.allHealth[0]>=hp,'a parry takes no damage');}if(!/blocked|parried/.test(m.practice.last))clean++;}}return {clean,parries,m:l.metrics()};}finally{l.dispose();}};
 const open=fight(false),guarded=fight(true),again=fight(true),o=guarded.m.defense.player.outcomes;
 assert.ok(guarded.clean<open.clean*.7,JSON.stringify({open:open.clean,guarded:guarded.clean}));assert.ok(guarded.clean>0,'strikes still land through the guard');
 assert.ok((o['slip:avoided']??0)+(o['roll:avoided']??0)>0,'a slip or roll made a strike miss '+JSON.stringify(o));
 assert.ok(Object.keys(o).some(k=>k.endsWith('-fail:landed')),'failed defenses get hit');
 assert.deepEqual(again.m.defense.player.outcomes,o,'same fight, same defenses');assert.equal(again.clean,guarded.clean);assert.ok(guarded.parries>0,'some strikes were parried');
});

import {lookAppearance,lookId,parseLook,baseStyle,resolveLineup,shuffledStyles,STYLE_IDS,RANDOM,mulberry32} from './looks';
import {defaultCelebration} from './celebrations';
test('LOOK-001 each opponent is dressed for his style with his own skin, hair, beard, eyes and face',async()=>{
 const bytes=readFileSync(new URL('./public/'+ANATOMY_ASSETS.base.path,import.meta.url));
 const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 const source={root:scene,cal:calibrateAnatomy(scene),identity:'Model A',modelHash:'base-hash'};
 const native=(r:T.Object3D)=>{let m:T.SkinnedMesh|undefined;r.traverse(x=>{if(x instanceof T.SkinnedMesh)m=x;});return m!;};
 const gearOf:Record<string,string[]>={classic:['mma','spats'],boxer:['boxing'],'muay-thai':['thai'],kickboxer:['kick-pants'],bjj:['rashguard'],wrestler:['singlet'],topknot:['thai','mma'],undercut:['boxing'],chinstrap:['rashguard','singlet'],mustache:['mma','spats']};
 // Same id, same look; ids round-trip; behaviour and celebration follow the style.
 const a=lookAppearance(lookId('wrestler',12345))!,b=lookAppearance(lookId('wrestler',12345))!;assert.deepEqual(a,b);assert.deepEqual(parseLook(lookId('muay-thai',77)),{style:'muay-thai',seed:77});
 assert.equal(parseLook('look:robot:1'),null);assert.equal(baseStyle(lookId('bjj',5)),'bjj');assert.equal(profileFor(lookId('wrestler',9)),profileFor('wrestler'));assert.equal(defaultCelebration(lookId('boxer',3)),defaultCelebration('boxer'));
 assert.equal(skinById(lookId('boxer',3)).id,lookId('boxer',3));assert.equal(skinById('wrestler').gear,'singlet');assert.equal(skinById('boxer').gear,'boxing');
 const ids=STYLE_IDS.flatMap(s=>[1,2].map(k=>lookId(s,k*7919+s.length)));const looks=ids.map(id=>skinById(id));
 for(const l of looks){const s=baseStyle(l.id);assert.ok(gearOf[s].includes(l.gear!),s+' wears '+l.gear);assert.ok(l.face&&Object.values(l.face).every(v=>Math.abs(v)<=1));if(s==='topknot')assert.equal(l.style,'SAMURAI_TOPKNOT');if(s==='chinstrap')assert.equal(l.beard,'DAGESTANI_CHINSTRAP');}
 // A crowd of the same style still varies.
 const crowd=Array.from({length:12},(_,k)=>skinById(lookId('wrestler',1000+k)));for(const key of ['skin','hair','style','beard','shorts'] as const)assert.ok(new Set(crowd.map(c=>c[key])).size>=3,'wrestlers vary in '+key);
 const original=native(scene).geometry.getAttribute('position'),signatures=new Set<string>();
 for(const [k,l] of looks.entries()){
  const v=deriveRosterAnatomy(source,l,k+1),m=native(v.root),g=m.geometry,p=g.getAttribute('position'),color=bakeOutfit(m);
  assert.ok(Array.from(color.array).every(Number.isFinite)&&Array.from(p.array).every(Number.isFinite));assert.equal(v.root.userData.rosterAppearance.gear,l.gear);
  signatures.add(Array.from(color.array).reduce((sum,c,j)=>sum+c*(1+j%11),0).toFixed(5));
  // Face shape moves only the head, a few millimetres at most, and never the eyes or the body.
  let moved=0;const bones=m.skeleton.bones;for(let j=0;j<p.count;j++){const d=Math.hypot(p.getX(j)-original.getX(j),p.getY(j)-original.getY(j),p.getZ(j)-original.getZ(j));if(original.getY(j)<1.53)assert.equal(d,0,'body unchanged');
   let eye=0;for(let q=0;q<4;q++)if(/^eye[LR]?$/i.test(bones[g.getAttribute('skinIndex').getComponent(j,q)].name))eye+=g.getAttribute('skinWeight').getComponent(j,q);if(eye>.5)assert.equal(d,0,'eyes stay put');
   if(original.getY(j)<1.70&&d>0){moved++;assert.ok(d<.012,'face offset small');}}
  assert.ok(moved>50,'face shape applied');
  // Gear shows on the skin: a singlet covers the belly, kickboxing pants the shins, a rash guard the upper arm.
  const sample=(pred:(x:number,y:number,z:number)=>boolean)=>{const c=new T.Color(),out:number[]=[0,0,0];let n=0;for(let j=0;j<p.count;j++){if(!pred(original.getX(j),original.getY(j),original.getZ(j)))continue;c.fromBufferAttribute(color as T.BufferAttribute,j);out[0]+=c.r;out[1]+=c.g;out[2]+=c.b;n++;}return out.map(x=>x/n);};
  const near=(rgb:number[],hex:number)=>{const c=new T.Color(hex);return Math.hypot(rgb[0]-c.r,rgb[1]-c.g,rgb[2]-c.b);};
  if(l.gear==='singlet')assert.ok(near(sample((x,y,z)=>Math.abs(x)<.05&&y>1.18&&y<1.30&&z>.12),l.shorts)<near(sample((x,y,z)=>Math.abs(x)<.05&&y>1.18&&y<1.30&&z>.12),l.skin),'singlet over the belly');
  if(l.gear==='kick-pants')assert.ok(near(sample((x,y,z)=>Math.abs(x)>.16&&y>.25&&y<.40&&z>.03),l.shorts)<.25,'pants down the shins');
  if(l.gear==='rashguard')assert.ok(near(sample((x,y,z)=>Math.abs(x)>.25&&Math.abs(x)<.33&&y>1.28&&y<1.36),l.shorts)<.25,'rash guard sleeves');
 }
 assert.equal(signatures.size,looks.length,'every look is its own');
});
test('LOOK-002 a random lineup each match keeps you as player 1 and any fighter picked by hand',()=>{
 const r=mulberry32(4);
 const lineup=resolveLineup(['hadxian',...Array(20).fill(RANDOM)],STYLE_IDS,r);assert.equal(lineup[0],'hadxian');assert.equal(lineup.length,21);
 const styles=lineup.slice(1).map(baseStyle);assert.equal(new Set(styles.slice(0,10)).size,10,'every style once before repeats');assert.ok(lineup.slice(1).every(id=>parseLook(id)));assert.equal(new Set(lineup.slice(1)).size,20,'twenty different fighters');
 const again=resolveLineup(['hadxian',...Array(20).fill(RANDOM)],STYLE_IDS,mulberry32(5));assert.notDeepEqual(again.slice(1),lineup.slice(1),'a new lineup next match');
 const mixed=resolveLineup(['hadxian','wrestler',RANDOM,'boxer',RANDOM],STYLE_IDS,r);assert.equal(mixed[1],'wrestler');assert.equal(mixed[3],'boxer');assert.ok(parseLook(mixed[2])&&parseLook(mixed[4]));
 const all=resolveLineup(['hadxian',RANDOM,RANDOM,RANDOM],STYLE_IDS,r,'bjj');assert.ok(all.slice(1).every(id=>baseStyle(id)==='bjj'));assert.equal(new Set(all.slice(1)).size,3,'one style, three looks');
 assert.deepEqual(shuffledStyles(3,['wrestler'],r),['wrestler','wrestler','wrestler']);
 const l=createCrowd(new T.Scene(),4,'classic','hadxian',SKINS.map(s=>s.id),'idle',{roster:lineup.slice(0,5).map(skin=>({skin,toughness:1}))});
 try{const m=l.metrics();assert.deepEqual(m.skins,lineup.slice(0,5));assert.deepEqual(m.profiles.slice(1),lineup.slice(1,5).map(id=>profileFor(id).label));}finally{l.dispose();}
});
test('DEF-006 AI fighters defend in every mode, as often as their style guard says, and the defense can still fail',()=>{
 const run=()=>{const l=createCrowd(new T.Scene(),5,'all','classic',SKINS.map(s=>s.id),'nearest',{roster:['classic','classic','boxer','muay-thai','kickboxer','topknot'].map(skin=>({skin,toughness:50}))} as any);try{for(let n=0;n<60*30;n++)l.step({x:0,z:0},'nearest',.6,'neutral');return l.metrics().defense.fighters;}finally{l.dispose();}};
 const f=run(),again=run();let strikes=0,defended=0,ok=0,failed=0;
 for(const [i,x] of f.entries()){if(i===0)continue;strikes+=x.reactive.strikes;defended+=x.reactive.defended;for(const [k,v] of Object.entries(x.outcomes))if(/-fail:landed/.test(k))failed+=v as number;else if(/:(avoided|parried|blocked)$/.test(k))ok+=v as number;}
 assert.ok(strikes>20,'AIs are attacked '+strikes);const mean=f.slice(1).reduce((a,x)=>a+x.guard,0)/(f.length-1);
 assert.ok(Math.abs(defended/strikes-mean)<.2,JSON.stringify({rate:defended/strikes,mean}));
 assert.ok(ok>0&&failed>0,'some AI defenses work and some fail '+JSON.stringify({ok,failed}));
 // Melee knockdowns use the ragdoll's own unseeded flinch, so whole fights can drift; the defense roll itself is seeded.
 assert.equal(defenseRandom(1,2,3,4)(),defenseRandom(1,2,3,4)());assert.ok(again.slice(1).some(x=>x.reactive.defended>0));
 assert.equal(f[0].reactive.strikes,0,'the player only defends by pulling back');
});
test('DEF-007 opponent modes that override the style set their own guard level; style modes keep each fighter\'s guard',()=>{
 assert.equal(aiGuardChance('idle',.6),0);assert.equal(aiGuardChance('defensive',.2),1);assert.equal(aiGuardChance('nearest',.52),.52);assert.equal(aiGuardChance('hunt',.65),MODE_STYLES.hunt.guard/* MODE-003: Approach + strike gives everyone one style */);
 assert.ok(aiGuardChance('grappler',0)>aiGuardChance('pressure',1),'covering on the way in defends more than walking through');
 for(const m of ['grappler','clinch-attacker','ground-pound','pressure','hunt'])assert.ok(aiGuardChance(m,0)>0&&aiGuardChance(m,0)<1,m);
 const l=createCrowd(new T.Scene(),3,'all','classic',SKINS.map(s=>s.id),'pressure');try{const f=l.metrics().defense.fighters;assert.ok(f.slice(1).every(x=>x.guard===aiGuardChance('pressure',0)),JSON.stringify(f));l.setMode('nearest');assert.ok(l.metrics().defense.fighters.slice(1).every(x=>x.guard===x.styleGuard));}finally{l.dispose();}
});
test('DEF-008 the upper diagonal away from the opponent defends while standing; straight up and the upper diagonal toward keep their jobs',async()=>{
 const {standingGesture,stickGesture,attackGesture}=await import('./actions');
 for(const toward of [1,-1]){const away={x:-toward,z:0};
  assert.equal(standingGesture(-toward*.7,-.7,away),'guard','up-back 45 degrees guards');
  assert.equal(standingGesture(toward*.7,-.7,away),'neutral','up-forward stays movement');assert.equal(attackGesture(toward*.7,-.7,toward),'upForward','up-forward still picks upward attacks');
  assert.equal(standingGesture(0,-.9,away),'up','straight up still circles');assert.equal(standingGesture(-toward*.4,-.8,away),'up','near straight up stays up');
  assert.equal(standingGesture(-toward*.6,.6,away),'guard','lower diagonals still guard');assert.equal(standingGesture(toward*.6,.6,away),'neutral','lower diagonal toward steps around, like the upper diagonal toward (MOVE-011)');assert.equal(standingGesture(-toward*.9,0,away),'guard','straight back defends too (owner 2026-12-30)');}
 assert.equal(stickGesture(-.7,-.7),'neutral','clinch and ground keep the old stick');
 const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{l.step({x:-.7,z:-.7},'idle',.6,standingGesture(-.7,-.7,{x:-1,z:0}));assert.ok(l.metrics().guarding);}finally{l.dispose();}
});
test('DEF-010 the guard follows the opponent and the camera: straight away and 45 degrees either side defend, wherever away points',async()=>{
 const {standingGesture}=await import('./actions');
 for(let deg=0;deg<360;deg+=15){const r=deg*Math.PI/180,away={x:Math.cos(r),z:Math.sin(r)},at=(off:number)=>{const q=r+off*Math.PI/180;return standingGesture(.9*Math.cos(q),.9*Math.sin(q),away);};
  assert.equal(at(45),'guard',deg+': away + 45 guards');assert.equal(at(-45),'guard',deg+': away - 45 guards');assert.equal(at(0),'guard',deg+': straight away guards too');{const q=r+100*Math.PI/180,g=stickGesture(.9*Math.cos(q),.9*Math.sin(q));assert.equal(at(100),g==='guard'?'neutral':g,deg+': well off the away line keeps the screen stick, but never blocks');}}
 assert.equal(standingGesture(0,-.9,{x:0,z:-1}),'guard','opponent below: pushing to 12 backs away and defends, no upward attack');
 assert.equal(standingGesture(-.64,-.64,{x:0,z:-1}),'guard','opponent below: 10:30 backs away with a block');assert.equal(standingGesture(.64,-.64,{x:0,z:-1}),'guard','opponent below: 1:30 backs away and pulls up');
 assert.equal(standingGesture(0,.9,{x:0,z:-1}),'down','opponent below: pushing toward him keeps the screen stick');
});
// MOVE-010 (owner 2026-12-30): backing away runs at 90% of walking forward, with no guard slowdown.
test('MOVE-010 backing away runs at 90% of forward speed, guarding or not; sideways and forward are full speed',async()=>{
 const {retreatScale,BACK_SPEED}=await import('./actions');
 assert.equal(BACK_SPEED,.9);assert.equal(retreatScale({x:-1,z:0},{x:1,z:0}),.9);assert.equal(retreatScale({x:1,z:0},{x:1,z:0}),1);assert.equal(retreatScale({x:0,z:1},{x:1,z:0}),1);
 const speed=(dir:(t:T.Vector3)=>T.Vector3,gesture:any,px:number,ox:number,maxGap=1.95)=>{const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{(l as any).debugPlace(0,{x:px,z:0},0);(l as any).debugPlace(1,{x:ox,z:0},Math.PI);const v:number[]=[];
  for(let n=0;n<60*1.4;n++){const p=l.position(0).clone(),t=l.position(1).clone().sub(p).setY(0).normalize(),d=dir(t);l.step({x:d.x,z:d.z},'idle',.6,gesture);const q=l.position(0);if(n>=6&&Math.hypot(p.x,p.z)<2.9&&p.distanceTo(l.position(1))>1.1&&p.distanceTo(l.position(1))<maxGap)v.push(Math.hypot(q.x-p.x,q.z-p.z)*60);}
  assert.ok(v.length>10,'enough open-floor samples '+v.length);return v.reduce((a,b)=>a+b,0)/v.length;}finally{l.dispose();}};
 const up=new T.Vector3(0,1,0),fwd=speed(t=>t.clone().applyAxisAngle(up,Math.PI/2),'neutral',-.75,.75,1.95),back=speed(t=>t.clone().negate(),'guard',-.5,.4),diag=speed(t=>t.clone().negate().applyAxisAngle(up,Math.PI/4),'guard',-.5,.4);
 assert.ok(Math.abs(back/fwd-.9)<.04,JSON.stringify({fwd,back}));assert.ok(diag/fwd>.88&&diag/fwd<.97,'backing at 45 with the guard is not slowed to a crawl '+JSON.stringify({fwd,diag}));
});
// MOVE-011 (owner 2026-12-30): 5 o'clock steps around the opponent the way 2 o'clock does, mirrored, with no block.
test('MOVE-011 the lower diagonal toward the opponent moves like the upper one, mirrored, at full speed and with no block',async()=>{
 const {standingGesture}=await import('./actions');const away={x:-1,z:0};
 assert.equal(standingGesture(.7,.7,away),'neutral');assert.equal(standingGesture(.7,-.7,away),'neutral');assert.equal(standingGesture(.9,0,away),'neutral','3 o\'clock walks straight in');
 const run=(z:number)=>{const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{(l as any).debugPlace(0,{x:-1.2,z:0},0);(l as any).debugPlace(1,{x:1.2,z:0},Math.PI);let swept=0,prev:number|null=null;const g0=l.position(0).distanceTo(l.position(1));
  for(let k=0;k<30;k++){const p=l.position(0),o=l.position(1),t=o.clone().sub(p).setY(0).normalize(),side=new T.Vector3(-t.z,0,t.x),dir=t.clone().multiplyScalar(.7).addScaledVector(side,z*.7);const st=standingGesture(dir.x,dir.z,{x:-t.x,z:-t.z});l.step({x:dir.x,z:dir.z},'idle',.6,st);const a=Math.atan2(p.z-o.z,p.x-o.x);if(prev!==null)swept+=Math.atan2(Math.sin(a-prev),Math.cos(a-prev));prev=a;assert.equal(l.metrics().guarding,false);}
  return {closed:g0-l.position(0).distanceTo(l.position(1)),swept};}finally{l.dispose();}};
 const up=run(-1),down=run(1);assert.ok(up.closed>.2&&Math.abs(up.closed-down.closed)<.12,JSON.stringify({up,down}));assert.ok(Math.abs(up.swept)>.15&&Math.sign(up.swept)===-Math.sign(down.swept)&&Math.abs(Math.abs(up.swept)-Math.abs(down.swept))<.1,JSON.stringify({up,down}));
});
// MOVE-012 (owner 2026-12-30): an invisible stance range; outside it fighters move faster.
test('MOVE-012 fighters move up to 35% faster outside the stance range and carefully inside it',async()=>{
 const {rangeSpeed,STANCE_RANGE,OPEN_RANGE,OPEN_SPEED}=await import('./actions');
 assert.equal(rangeSpeed(1.2),1);assert.equal(rangeSpeed(STANCE_RANGE),1);assert.equal(rangeSpeed(OPEN_RANGE),OPEN_SPEED);assert.equal(rangeSpeed(9),OPEN_SPEED);assert.ok(rangeSpeed(2.4)>1&&rangeSpeed(2.4)<OPEN_SPEED);
 const speed=(px:number,ox:number)=>{const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{(l as any).debugPlace(0,{x:px,z:0},0);(l as any).debugPlace(1,{x:ox,z:0},Math.PI);const v:number[]=[];
  for(let n=0;n<24;n++){const p=l.position(0).clone();l.step({x:0,z:1},'idle',.6,'neutral');const q=l.position(0);if(n>=8)v.push(Math.hypot(q.x-p.x,q.z-p.z));}return v.reduce((a,b)=>a+b,0)/v.length;}finally{l.dispose();}};
 const far=speed(-2.0,2.0),near=speed(-.8,.8);assert.ok(far/near>1.25&&far/near<1.45,JSON.stringify({far,near}));
});
test('CAM-006 the follow camera keeps the heads below the top band and the feet inside the bottom edge',async()=>{
 const {frameAim,FRAME_VERTICAL,CAM_TOP,CAM_BOTTOM}=await import('./camera');
 const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{for(let k=0;k<6;k++)l.step({x:0,z:0},'idle',.6,'neutral');const pts=l.bodyPoints();
  for(const aspect of [.55,1.0,2.2])for(const az of [0,.8,2.4]){const direction=new T.Vector3(Math.sin(az),.23,Math.cos(az)).normalize(),f=combatFrame(pts,aspect,48,direction,.17,FRAME_VERTICAL),aim=frameAim(f.center,direction,48,f.distance),c=new T.PerspectiveCamera(48,aspect,.05,50);
   c.position.copy(aim).addScaledVector(direction,f.distance);c.lookAt(aim);c.updateMatrixWorld();const ys=pts.map((p:T.Vector3)=>p.clone().project(c).y);
   assert.ok(Math.max(...ys)<=CAM_TOP+.02,'heads under the top band '+JSON.stringify({aspect,az,top:Math.max(...ys)}));assert.ok(Math.min(...ys)>=-CAM_BOTTOM-.02,'feet inside the bottom '+JSON.stringify({aspect,az,bottom:Math.min(...ys)}));}
 }finally{l.dispose();}
});
// CAM-007 (owner 2026-12-30): the close camera in a crowd is calm: it holds its heading, turns slowly, eases out.
test('CAM-007 the close camera in a crowd holds its heading through small changes, turns slowly and eases out',async()=>{
 const {calmYaw,calmZoom,CALM_DEAD,CALM_TURN}=await import('./camera');
 const held={goal:null as number|null};let yaw=0;for(let k=0;k<120;k++)yaw=calmYaw(yaw,.6,1/60,held);assert.equal(yaw,0,'a lock-on switch 34 degrees off does not move the camera');
 for(let k=0;k<60;k++){const before=yaw;yaw=calmYaw(yaw,2.0,1/60,held);assert.ok(Math.abs(yaw-before)<=CALM_TURN/60+1e-9,'never faster than the calm turn');}
 assert.ok(yaw>0&&yaw<.6,'a big change turns, slowly: '+yaw);for(let k=0;k<60*12;k++)yaw=calmYaw(yaw,2.0,1/60,held);assert.ok(Math.abs(yaw-2)<.02,'and gets there');assert.ok(CALM_DEAD>.8);
 let d=4;d=calmZoom(d,8,1/60);assert.ok(d>4&&d<4.2,'zoom out eases: '+d);assert.equal(calmZoom(8,4,1/60),8,'zooming in is left to the usual easing');
 const l=createCrowd(new T.Scene(),5,'all','classic',SKINS.map(s=>s.id),'idle');try{for(let k=0;k<4;k++)l.step({x:0,z:0},'idle',.6,'neutral');const now=l.cameraFocus().target;
  const other=[1,2,3,4,5].find(i=>i!==now&&l.position(i).distanceTo(l.position(0))<l.position(now).distanceTo(l.position(0))+.9&&l.position(i).distanceTo(l.position(0))<3.2);
  if(other!==undefined)assert.equal(l.cameraFocus(other).target,other,'keeps the opponent it already shows while he is close');
  assert.equal(l.cameraFocus(null).target,now);
 }finally{l.dispose();}
});
test('CAM-008 Fixed (close) is the default camera',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8'),main=readFileSync(new URL('./main.ts',import.meta.url),'utf8');
 assert.match(html,/<option value="fixed" selected>Fixed \(close\)<\/option>/);assert.match(main,/mode:CameraMode='fixed'/);
});
// LOCK-001 (owner 2026-12-31): lock on only within twice the clinch range; beyond it the player moves freely.
test('LOCK-001 the player locks on only within 2.5 m, twice the clinch range, and moves freely and fast beyond it',async()=>{
 const {LOCK_RANGE,LOCK_SLACK,CLINCH_ENTRY_RANGE}=await import('./clinch-motion');const {OPEN_RANGE,OPEN_SPEED,freeGesture}=await import('./actions');
 assert.equal(LOCK_RANGE,CLINCH_ENTRY_RANGE*2);assert.equal(LOCK_RANGE,2.5);assert.equal(OPEN_RANGE,LOCK_RANGE,'a free player is already at open speed');assert.equal(freeGesture(.6,.6),'neutral');
 const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{const at=(x:number)=>{(l as any).debugPlace(0,{x,z:0},0);(l as any).debugPlace(1,{x:0,z:0},Math.PI);l.step({x:0,z:0},'idle',.6,'neutral');};
  at(-3.2);assert.equal((l as any).playerLock(),-1,'3.2 m away: no lock');assert.equal(l.metrics().lockOn,false);assert.equal(l.cameraFocus().target,null,'the close camera shows only the player');
  l.step({x:.7,z:.7},'idle',.6,'guard');assert.equal(l.metrics().guarding,false,'a free player never guards');
  at(-2.2);assert.equal((l as any).playerLock(),1,'2.2 m: locked on');assert.equal(l.cameraFocus().target,1);
  at(-2.5-LOCK_SLACK/2);assert.equal((l as any).playerLock(),1,'just past 2.5 m an existing lock holds');at(-2.5-LOCK_SLACK-.1);assert.equal((l as any).playerLock(),-1,'farther out the lock drops');
  at(-2.6);assert.equal((l as any).playerLock(),-1,'and does not come back until 2.5 m');
  // free: walks at open speed and faces where he walks
  at(-3.0);const v:number[]=[];for(let k=0;k<30;k++){const p=l.position(0).clone();l.step({x:0,z:1},'idle',.6,'neutral');const q=l.position(0);if(k>=8)v.push(Math.hypot(q.x-p.x,q.z-p.z)*30);}
  const free=v.reduce((a,b)=>a+b,0)/v.length;assert.ok(free>1.33*OPEN_SPEED*.9&&free<1.33*OPEN_SPEED*1.1,'free speed '+free);
 }finally{l.dispose();}
});
// KICK-010 (owner 2027-01-01): back and up on the stick plus a kick button throws the head kick.
test('KICK-010 back and up plus a kick throws the head kick; punches and hooks are unchanged',()=>{
 for(const toward of [1,-1]){const g=attackGesture(-toward*.7,-.7,toward);assert.equal(g,'upBack');
  assert.equal(contextualStrike('leadKick',false,false,g),'leadHighKick');assert.equal(contextualStrike('rearKick',false,false,g),'rearHighKick');
  assert.equal(contextualStrike('jab',false,false,g),'jab','no leaping jab');assert.equal(contextualStrike('leadHook',false,false,g),'leadHook','no uppercut');
  assert.equal(contextualStrike('leadHook',false,false,g,true),'leadGazelleHook','a held hook still works');assert.equal(contextualStrike('leadKick',true,false,g),'leadKnee','inside range a kick is still a knee');
  assert.equal(contextualStrike('leadKick',false,true,g),'leadKnee','in the clinch a kick is still a knee');}
 assert.equal(attackGesture(0,-.9,1),'up','straight up keeps its job');
 assert.equal(loadoutKey('leadKick','upBack',false),'leadKick:up','the kick buttons read back and up as up');assert.equal(customStrike(defaultLoadout(),'leadKick','upBack',false,true)??contextualStrike('leadKick',false,false,'upBack'),'leadHighKick','the default buttons throw it');assert.equal(loadoutKey('jab','upBack',false),'jab:tap','punches read it as a plain tap');
});
// CTL-010/011 (owner 2027-01-01): the joystick sits halfway closer to the left edge; taps in the fight area never zoom the page.
test('CTL-010/011 the joystick moves halfway to the left edge and the fight area blocks tap zoom and snaps back from zoom',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8'),main=readFileSync(new URL('./main.ts',import.meta.url),'utf8');
 assert.match(html,/html,body\{[^}]*touch-action:manipulation/);assert.match(main,/function placeJoystick\(\)/);assert.match(main,/\(-gap\/2\)/);
 assert.match(main,/addEventListener\('touchend'/);assert.match(main,/maximum-scale=1/);assert.match(main,/addEventListener\('gesturestart'/);
});
test('LOOK-005 three lives is the default and Teams sits at the top of the Fighters list',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
 const lives=/<select id="matchLives">(.*?)<\/select>/s.exec(html)![1];assert.match(lives,/<option value="3" selected>3 lives<\/option>/);assert.doesNotMatch(lives,/value="0" selected/);
 const panel=/<dialog id="countPanel"[^>]*>(.*?)<\/dialog>/s.exec(html)![1];assert.ok(panel.indexOf('id="matchTeams"')>=0&&panel.indexOf('id="matchTeams"')<panel.indexOf('id="countRows"'),'Teams above the sizes');
 assert.equal(html.split('id="matchTeams"').length,2,'one Teams checkbox');
});

// GAI-001 (owner 2026-12-28): computer fighters on the ground mix their choices, so fights reach every position.
import {GroundBrain,GroundRandom,groundPlans} from './ground-ai';
test('GAI-001 ground brain: seeded, both roles get a real mix of tactics',()=>{
 const run=(seed:number,role:'top'|'bottom')=>{const b=new GroundBrain(new GroundRandom(seed)),seen=new Set<string>(),order:string[]=[];for(let k=0;k<30*120;k++){const c=b.step(1/30,PROFILES.classic,{stage:'half-guard',role,canStrike:true,sweepOk:true,allowStrike:true,forceStrike:false,allowStandUp:true});seen.add(c.tactic);if(k%15===0)order.push(c.tactic);}return {seen,order:order.join()};};
 const bottom=run(7,'bottom'),top=run(7,'top');
 for(const t of ['rise','sweep','stall','strike'])assert.ok(bottom.seen.has(t),'bottom never chose '+t);
 for(const t of ['pin','strike','ride','standUp'])assert.ok(top.seen.has(t),'top never chose '+t);
 assert.equal(run(7,'bottom').order,bottom.order,'same seed repeats');assert.notEqual(run(8,'bottom').order,bottom.order,'another seed differs');
 // no strike where the rules forbid one (turtle bottom), no sweep where none exists (rear body lock)
 const plans=groundPlans(PROFILES.wrestler,{stage:'rear-body-lock',role:'bottom',canStrike:false,sweepOk:false,allowStrike:true,forceStrike:false,allowStandUp:true});
 assert.ok(plans.every(p=>!p.steps.includes('strike')&&!p.steps.includes('sweep')));
});
test('GAI-001/CLN-005 computer fights reach every ground position; the old fixed AI never reached mount, knee on belly or back control',()=>{
 const tally=(groundAI:'fixed'|'varied')=>{const sum:Record<string,number>={};let sweeps=0;for(const seed of [1,2]){const l:any=createCrowd(new T.Scene(),19,'all','classic',SKINS.map(s=>s.id),'nearest',{watch:true,groundSeed:seed,groundAI,toughness:Array(20).fill(4)});try{for(let k=0;k<30*45;k++)l.step();const g=l.metrics().groundTally;for(const [a,b] of Object.entries(g.entries))sum[a]=(sum[a]??0)+(b as number);sweeps+=g.sweeps;}finally{l.dispose();}}return {sum,sweeps};};
 const varied=tally('varied');for(const p of ['half-guard','turtle','one-knee','rear-body-lock','mount','knee-on-belly','back-control'])assert.ok((varied.sum[p]??0)>0,p+' never reached: '+JSON.stringify(varied));assert.ok(varied.sweeps>0,'no sweeps');
 const fixed=tally('fixed');for(const p of ['mount','knee-on-belly','back-control'])assert.equal(fixed.sum[p]??0,0,'fixed AI reached '+p);assert.equal(fixed.sweeps,0);
 // CLN-005: a 1 v 1 between two computer fighters gets to the ground (the extended tie used to hold forever).
 const l:any=createCrowd(new T.Scene(),1,'all','classic',SKINS.map(s=>s.id),'nearest',{watch:true,toughness:[4,4]});try{for(let k=0;k<30*60&&!l.metrics().arenaEvents.takedowns;k++)l.step();assert.ok(l.metrics().arenaEvents.takedowns>0,'no takedown in 60 s');}finally{l.dispose();}
});

// MODE-001/002 (owner 2026-12-28): every opponent mode applies to every computer fighter at any fighter count, Teams on or off.
test('MODE-001/002 every mode at every fighter count: no teammate targets, clinch modes spread, grapplers take each other down',()=>{
 const modes=['hunt','nearest','pressure','defensive','grappler','clinch-attacker','ground-pound','idle'] as const;const bad:string[]=[];
 for(const mode of modes)for(const teams of [false,true])for(const count of [1,3,6,10]){
  const n=count+1,l:any=createCrowd(new T.Scene(),count,'all','classic',SKINS.map(s=>s.id),mode,{teams,referee:false,toughness:Array(n).fill(6)});try{
   const tied=Array(n).fill(false),moved=Array(n).fill(0);let prev=l.metrics().positions;
   for(let k=0;k<30*12;k++){l.step();const m=l.metrics();m.positions.forEach((p:number[],i:number)=>{moved[i]+=Math.hypot(p[0]-prev[i][0],p[2]-prev[i][2]);});prev=m.positions;m.ties.forEach((t:number,i:number)=>{if(t>=0)tied[i]=true;});
    m.targets.forEach((t:number,i:number)=>{if(i>0&&t>=0&&t<n&&m.match.teams&&m.match.teams[t]===m.match.teams[i])bad.push(`${mode} ${teams?'teams':'solo'} ${n}: fighter ${i} targets a teammate`);});}
   const m=l.metrics(),ai=[...Array(n).keys()].slice(1),name=`${mode} ${teams?'teams':'solo'} 1v${count}`;
   if(mode==='idle'){if(ai.some(i=>moved[i]>.5))bad.push(name+': a passive fighter walked');continue;}
   if(ai.some(i=>moved[i]<.3&&!tied[i]))bad.push(name+': a computer fighter never moved');
   // clinch modes: all but at most one computer fighter (odd one out) get into a tie
   if(['pressure','grappler','clinch-attacker','ground-pound'].includes(mode)&&ai.filter(i=>!tied[i]).length>1)bad.push(name+': '+ai.filter(i=>!tied[i]).length+' computer fighters never clinched');
   if(['grappler','ground-pound'].includes(mode)&&count>=6&&m.arenaEvents.takedowns<2)bad.push(name+': only '+m.arenaEvents.takedowns+' takedowns');
  }finally{l.dispose();}
 }
 assert.deepEqual([...new Set(bad)],[]);
});

// EVA-001 (owner 2026-12-28): the defensive / evasive opponent mixes pulling away with defending the takedown.
test('EVA-001 evasive opponent in the clinch picks pull, defend and both',()=>{
 const l:any=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'defensive');try{const seen=new Set<string>();
  for(let k=0;k<30*30;k++){const m=l.metrics(),d=l.position(1).sub(l.position(0));d.y=0;const g=d.length();d.normalize();if(m.ties[0]<0&&g<1.2&&k%10===0)l.action('clinch');l.step(m.ties[0]<0?{x:d.x,z:d.z}:{x:0,z:0});const n=l.metrics();if(n.ties[0]>=0)seen.add(n.evadePlans[1]);}
  assert.deepEqual([...seen].sort(),['both','defend','pull']);
 }finally{l.dispose();}
});

// TEAM-001/002, LOOK-013 (owner 2026-12-30): Teams starts ticked; with Teams on each fighter's ring carries the team number.
test('TEAM-001/002 Teams ticked by default and team numbers follow the team assignment',()=>{
 assert.match(readFileSync(new URL('./index.html',import.meta.url),'utf8'),/<input type="checkbox" id="matchTeams" checked>/);
 assert.doesNotMatch(readFileSync(new URL('./index.html',import.meta.url),'utf8'),/value="retreat"/);
 const l:any=createCrowd(new T.Scene(),3,'classic','classic',['classic'],'idle',{teams:true});try{const m=l.metrics();assert.deepEqual(m.match.teams,[0,1,0,1]);}finally{l.dispose();}
});

// GUIDE-001/MODE-003 (owner 2026-12-28): every Opponent choice has a description, and the style rule holds.
import {opponentGuide} from './opponent-guide';
test('GUIDE-001 every Opponent choice explains itself; MODE-003 only free-for-all uses skin styles',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8'),sel=html.slice(html.indexOf('<select id="ai">'),html.indexOf('</select>',html.indexOf('<select id="ai">')));
 const values=[...sel.matchAll(/value="([^"]+)"/g)].map(m=>m[1]);assert.ok(values.length>=9);for(const v of values)assert.ok(opponentGuide(v).length>40,'no description for '+v);
 assert.match(html,/id="aiInfo"/);assert.match(opponentGuide('nearest'),/own character/);assert.match(opponentGuide('hunt'),/whatever its skin/);for(const v of ['hunt','grappler','ground-pound','clinch-attacker','defensive','pressure'])assert.match(opponentGuide(v),/free-for-all/,'FFA-001 '+v);
 const src=readFileSync(new URL('./crowd.ts',import.meta.url),'utf8');assert.match(src,/const styleOf=\(i:number\)=>mode==='nearest'\?profiles\[i\]:MODE_STYLES\[mode\]\?\?PROFILES\.classic/);
 assert.doesNotMatch(src,/profiles\[\w+\]\.(shot|clinch|strike|range|body|exit|groundStrike)/,'behaviour reads styles through styleOf only');
});

// CAM-005 (self-review 2026-12-28): from underneath, Fighter POV never sits inside the opponent's body.
test('CAM-005 ground Fighter POV eye stays outside the opponent torso and head',async()=>{
 const {TORSO_PARTS}=await import('./body-volumes');const bad:string[]=[];
 for(const [stage,adv] of [[0,undefined],[1,undefined],[2,undefined],[3,undefined],[4,'mount'],[4,'knee-on-belly'],[5,undefined]] as [number,string|undefined][])for(const onTop of [false,true]){
  const l:any=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{for(let i=0;i<30;i++)l.step();l.debugGround(stage,adv,1,onTop);for(let i=0;i<40;i++)l.step();l.sync();
   const eye=fighterEyeView(l.fighterEye()).eye,other=l.avatarFighters()[1].currentPoseTarget;let d=0;for(const t of TORSO_PARTS)d=Math.max(d,ellipsoidDepth(other,t,eye,0).depth);
   if(d>.02)bad.push(`stage ${stage} ${adv??''} ${onTop?'top':'bottom'}: eye ${(d*100).toFixed(0)} cm inside the opponent`);}finally{l.dispose();}}
 assert.deepEqual(bad,[]);
});
test('CAM-006 ground Fighter POV eye sits in front of the own head along the view',()=>{
 const head=new T.Vector3(0,.3,0),down=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-Math.PI/2);
 const v=fighterEyeView({position:head,rotation:down,fallback:new T.Vector3(-1,0,0),target:new T.Vector3(-.9,.35,0)});
 assert.ok(v.eye.clone().sub(head).dot(v.direction)>=.165,JSON.stringify(v));
});
test('GUIDE-002 Opponent menu follows the owner order; Approach + clinch and Active clinch are gone',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8'),sel=html.slice(html.indexOf('<select id="ai">'),html.indexOf('</select>',html.indexOf('<select id="ai">')));
 const v=[...sel.matchAll(/value="([^"]+)"/g)].map(m=>m[1]);assert.deepEqual(v,['idle','defensive','grappler','ground-pound','clinch-attacker','hunt','pressure','nearest','refhunt']);assert.ok(sel.includes('<option value="nearest" selected>Characters Default style</option>'),'SETUP-001: the default');
 assert.ok(!v.includes('seek')&&!v.includes('active'));assert.equal(crowdBehaviorFor('seek'),'clinch-attacker');
});
test('CLN-006 Clinch attacker drives the pair in spells and still never shoots',()=>{
 const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'clinch-attacker',{toughness:[20,20]});try{let tied=0,moved=0,prev:number[]|null=null;for(let k=0;k<30*20;k++){l.step();const m=l.metrics();if(m.ties[0]>=0){tied++;const mid=[(m.positions[0][0]+m.positions[1][0])/2,(m.positions[0][2]+m.positions[1][2])/2];if(prev)moved+=Math.hypot(mid[0]-prev[0],mid[1]-prev[1]);prev=mid;}else prev=null;}
  assert.ok(tied>30*5,'clinched');assert.ok(moved>.8,'the pair moved around in the clinch: '+moved.toFixed(2));assert.equal(l.metrics().arenaEvents.takedowns,0);}finally{l.dispose();}
});

// BRAIN-001 (owner 2026-12-28): every character fights with one full fighter brain tuned to its style (STYLE-BRAINS.md).
import {FighterBrain,STYLE_BRAINS,bandOf} from './fighter-brain';
test('BRAIN-001 style brains keep their ranges, pick their own strikes and back off when hurt',()=>{
 const KICK=/Kick|Knee|teep/i;const run=(style:string,gap:number,tied:boolean,life=1,seed=7)=>{const b=new FighterBrain(STYLE_BRAINS[style],new GroundRandom(seed));const out:any={strikes:{} as Record<string,number>,along:0,states:{} as Record<string,number>,knee:0,shoot:0};
  for(let n=0;n<900;n++){const o=b.step({gap,tied,close:gap<.9,canStrike:n%6===0,opponentStriking:false,opponentStruckAt:-9,now:n/30,ownLife:life,opponentLife:1,atFence:false});
   if(o.strike)out.strikes[o.strike]=(out.strikes[o.strike]??0)+1;out.along+=o.along;out.states[o.state]=(out.states[o.state]??0)+1;if(tied&&o.strike&&/Knee/i.test(o.strike))out.knee++;if(o.shoot)out.shoot++;}return out;};
 for(const gap of [1.8,1.5,1.15,.95]){const s=run('boxer',gap,false);assert.ok(!Object.keys(s.strikes).some(k=>KICK.test(k)),'boxer kicked at '+gap+': '+JSON.stringify(s.strikes));}
 assert.equal(bandOf(1.5,false),'kicking');assert.equal(bandOf(.9,true),'clinch');
 // kicking range: a kickboxer holds it (little forward drive), a boxer walks in to boxing range
 assert.ok(run('kickboxer',1.5,false).along<run('boxer',1.5,false).along,'kickboxer stays at kicking range longer than a boxer');
 const kb=run('kickboxer',1.5,false);assert.ok(Object.keys(kb.strikes).some(k=>/Kick/.test(k)),'kickboxer kicks at range');
 // put a kickboxer in the clinch and it knees; Muay Thai knees more
 const kbClinch=STYLE_BRAINS.kickboxer.clinch.find(([m])=>m==='knee')?.[1]??0;assert.ok(kbClinch>0);
 assert.ok((STYLE_BRAINS['muay-thai'].clinch.find(([m])=>m==='knee')?.[1]??0)>=kbClinch);
 // grapplers tie up and shoot; strikers mostly do not
 for(const g of ['wrestler','bjj','chinstrap'])assert.ok(STYLE_BRAINS[g].tie>STYLE_BRAINS.boxer.tie&&STYLE_BRAINS[g].shoot>STYLE_BRAINS.boxer.shoot,g);
 assert.equal(STYLE_BRAINS.boxer.shoot,0);
 // Balanced MMA (owner): striking, clinching and wrestling roughly evenly spread
 const c=STYLE_BRAINS.classic;const w=Object.fromEntries(c.clinch);assert.ok(c.tie>.2&&c.shoot>.2);for(const k of ['knee','elbow','punch','drive'])assert.ok(w[k]>0,k);
 // low life: backs off and circles instead of pressing (no stamina in this game, owner)
 const hurt=run('undercut',1.15,false,.12),fresh=run('undercut',1.15,false,1);assert.ok((hurt.states.recover??0)>300,'hurt fighter recovers');assert.ok(hurt.along<fresh.along);
 // seeded: the same seed gives the same fight
 assert.deepEqual(run('classic',1.15,false,1,3),run('classic',1.15,false,1,3));
});

// CLN-007 (owner 2026-12-28, every mode at every count): two computer fighters in a clinch never freeze pushing into each other or into the fence.
test('CLN-007 computer clinch pairs travel instead of freezing, in big team fights',()=>{
 for(const mode of ['clinch-attacker','pressure'] as const){const n=11,l:any=createCrowd(new T.Scene(),10,'all','classic',SKINS.map(s=>s.id),mode,{teams:true,referee:false,toughness:Array(n).fill(6)});
  try{const p0=l.metrics().positions.map((p:number[])=>p.slice());for(let k=0;k<300;k++)l.step();const m=l.metrics();let frozen=0;
   for(let i=1;i<n;i++){const p=m.positions[i];if(m.ties[i]>=0&&Math.hypot(p[0]-p0[i][0],p[2]-p0[i][2])<.15)frozen++;}
   assert.ok(frozen<=1,mode+': '+frozen+' clinched fighters never moved');assert.ok(m.overlapAlarm.worst.depth<.10,mode+' bodies sink '+m.overlapAlarm.worst.depth);}finally{l.dispose();}}
});
test('DEF-009 boxers and counter strikers defend more often than wrestlers',()=>{assert.ok(PROFILES.boxer.guard>=.7&&PROFILES.topknot.guard>=.7);assert.ok(PROFILES.wrestler.guard<PROFILES.boxer.guard-.25);assert.equal(aiGuardChance('nearest',PROFILES.wrestler.guard),PROFILES.wrestler.guard);});
// STANCE-001..003 and MENU-001: southpaw stance and the combined knob menu.
import {StanceBrain,stanceSwitchTendency,STANCE_SWITCH} from './stance-brain';
test('STANCE-001 everyone starts orthodox; the player can switch to southpaw and the lead hand changes',()=>{
 const l=createCrowd(new T.Scene(),2,'all','classic',[],'idle',{roster:['classic','boxer','wrestler'].map(skin=>({skin,toughness:5}))} as any);try{
  l.step();assert.deepEqual(l.metrics().stance,['ORTHODOX','ORTHODOX','ORTHODOX']);
  assert.ok(l.setStance('SOUTHPAW'));for(let n=0;n<5;n++)l.step();assert.equal(l.metrics().stance[0],'SOUTHPAW');
  assert.equal(strikeSideIndex('jab',true),1,'a southpaw jab comes from the right hand');assert.equal(strikeSideIndex('jab',false),0);
  assert.ok(l.setStance('ORTHODOX'));l.step();assert.equal(l.metrics().stance[0],'ORTHODOX');assert.equal(l.setStance('sideways' as any),false);
 }finally{l.dispose();}
});
test('STANCE-002 computer fighters switch stance when it suits them, switch hitters more than grapplers, never mid-exchange',()=>{
 const count=(style:string)=>{const b=new StanceBrain();let k=0;for(let t=0;t<600;t+=.5){const before=b.stance;b.step({now:t,free:true,gap:1.6,tendency:stanceSwitchTendency(style),cleanHits:[],roll:((t*7919)%97)/97});if(b.stance!==before)k++;}return k;};
 assert.ok(count('topknot')>count('wrestler')*2,JSON.stringify({counter:count('topknot'),wrestler:count('wrestler')}));assert.ok(count('wrestler')>=0);
 const b=new StanceBrain();for(let t=0;t<60;t+=.5)b.step({now:t,free:false,gap:1.6,tendency:1,cleanHits:[],roll:0});assert.equal(b.stance,'ORTHODOX','no switch while striking or tied');
 for(let t=0;t<60;t+=.5)b.step({now:t,free:true,gap:.6,tendency:1,cleanHits:[],roll:0});assert.equal(b.stance,'ORTHODOX','no switch inside punching range');
 const h=new StanceBrain();h.step({now:10,free:true,gap:1.6,tendency:.5,cleanHits:[7,8,9],roll:.4});assert.equal(h.stance,'SOUTHPAW','three clean hits in a row is a reason to change the angle');
 for(const v of Object.values(STANCE_SWITCH))assert.ok(v>0&&v<1);
 const l=createCrowd(new T.Scene(),5,'all','classic',[],'nearest',{roster:['classic','topknot','kickboxer','boxer','wrestler','muay-thai'].map(skin=>({skin,toughness:50}))} as any);try{for(let n=0;n<60*30;n++)l.step();const m=l.metrics();assert.ok(m.stanceSwitches.slice(1).reduce((a,b)=>a+b,0)>0,'someone switched');assert.equal(m.stanceSwitches[0],0,'the player only switches from the menu');assert.ok(m.finite);}finally{l.dispose();}
});
test('MENU-001 a grip picked from the knob menu on the ground is kept for the next clinch',()=>{
 const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{l.step();assert.ok(l.debugGround(0));assert.ok(l.isGround());assert.ok(l.setGrip('double-underhooks'));assert.equal(l.metrics().preferredGrip,'double-underhooks');assert.ok(l.setGround('mount'));}finally{l.dispose();}
});

// REV-001 / GU-001 (owner 2026-12-29): every ground position can be reversed, and a fighter left alone on the mat gets up after 3 s.
test('REV-001 every ground position has a reversal; GU-001 a fighter left alone on the mat gets up after the usual 10 s',()=>{
 const gi2=(down=false,up=false,striking=false)=>({down,up,striking});
 const want:[number,string|null,string][]=[[0,null,'half-guard'],[4,'knee-on-belly','half-guard'],[4,'mount','half-guard'],[5,null,'half-guard'],[1,null,'turtle'],[2,null,'rear-body-lock'],[3,null,'rear-body-lock']];
 for(const [stage,adv,landing] of want){const g=new Grapple();if(adv)g.setAdvanced(adv as any);g.forceTakedown(0);g.stage=stage;g.transition=1;const from=g.position;
  for(let n=0;n<75&&g.top===0;n++)g.updateGround(1/30,[gi2(true),gi2(true)],false);assert.equal(g.top,1,'reversal from '+from);assert.equal(g.position,landing,'reversal from '+from+' lands in '+landing);}
 // left alone: top neither holds nor strikes; bottom gets up after about 3 s, whatever he does
 for(const stage of [0,1,2,4,5]){const g=new Grapple();g.forceTakedown(0);g.stage=stage;g.transition=1;let t=0,done=false;for(;t<12&&!done;t+=1/30)done=g.updateGround(1/30,[gi2(),gi2()],false);
  assert.ok(done,'stage '+stage+' never got up');assert.ok(t>9.9&&t<10.2,'got up after '+t.toFixed(2)+' s, the usual 10 s stall window (owner)');assert.match(g.last,/Got up/);}
 // held down: no free get-up
 {const g=new Grapple();g.forceTakedown(0);g.stage=4;g.transition=1;let done=false;for(let n=0;n<150&&!done;n++)done=g.updateGround(1/30,[gi2(true),gi2()],false);assert.ok(!done||!/Got up/.test(g.last));}
});

// GAI-002 (owner 2026-12-29): BJJ and wrestlers go for reversals from the bottom as well as getting up.
test('GAI-002 grapplers mix reversals with getting up from the bottom',()=>{
 const share=(id:string,stage:string,tac:string)=>{const pl=groundPlans((PROFILES as any)[id],{stage:stage as any,role:'bottom',canStrike:true,sweepOk:true,allowStrike:true,forceStrike:false,allowStandUp:true});const tot=pl.reduce((a,x)=>a+x.weight,0);return pl.filter(x=>x.steps.includes(tac as any)).reduce((a,x)=>a+x.weight,0)/tot;};
 assert.ok(share('bjj','half-guard','sweep')>share('boxer','half-guard','sweep')+.3,'BJJ sweeps from half guard');
 assert.ok(share('bjj','mount','sweep')>share('wrestler','mount','sweep'),'BJJ is the better guard sweeper');
 assert.ok(share('wrestler','turtle','sweep')>share('bjj','turtle','sweep'),'wrestlers switch from turtle');
 for(const id of ['bjj','wrestler'])for(const st of ['half-guard','mount','turtle'])assert.ok(share(id,st,'rise')>.3,id+' still gets up from '+st);
 assert.ok(groundPlans((PROFILES as any).bjj,{stage:'mount',role:'bottom',canStrike:true,sweepOk:true,allowStrike:true,forceStrike:false,allowStandUp:true}).some(p=>p.steps.join()==='sweep,rise'),'a failed sweep turns into getting up');
});

import {cageFor} from './roster';
test('CAGE-001 the cage size follows the fighter count',()=>{
 for(let n=2;n<=4;n++)assert.equal(cageFor(n),'small');for(let n=5;n<=10;n++)assert.equal(cageFor(n),'medium');for(let n=11;n<=21;n++)assert.equal(cageFor(n),'large');
});
// STAT-001..005 (owner 2026-12-30): match clock, per-fighter stats, stats screen and the tally across matches.
import {MatchStats,addToTally,emptyTally,tallyRows,teamRows,strikeKind,clock,MATCH_SECONDS} from './match-stats';
test('STAT-001 every match lasts at most 5 minutes and ends sooner when the lives run out',()=>{
 assert.equal(MATCH_SECONDS,300);assert.equal(clock(300),'5:00');assert.equal(clock(59.2),'1:00');assert.equal(clock(0),'0:00');
 const m=new ArenaMatch(3,{lives:1}),s=new MatchStats(3,['boxer','wrestler','bjj']);
 m.down(1,0);s.knockdown(1,0);s.eliminations(m.eliminated,61);assert.equal(m.done,false);
 m.down(2,0);s.knockdown(2,0);const r=s.report({...m.snapshot()},95,MATCH_SECONDS);
 assert.equal(m.done,true);assert.equal(r.end,'lives');assert.equal(r.seconds,95);assert.equal(r.winner,0);
 assert.deepEqual(r.rows.map(x=>x.fighter),[0,2,1],'winner first, then whoever lasted longer');assert.deepEqual(r.rows.map(x=>x.place),[1,2,3]);
 const byId=(i:number)=>r.rows.find(x=>x.fighter===i)!;assert.equal(byId(0).knockouts,2);assert.equal(byId(0).finishes,2);assert.equal(byId(1).survived,61);assert.equal(byId(2).survived,95);assert.equal(byId(1).livesRemaining,0);assert.equal(byId(0).livesRemaining,1);
 const t=new ArenaMatch(2,{lives:3});t.finishByTime();assert.equal(new MatchStats(2).report(t.snapshot(),300,300).end,'time');
});
test('STAT-002 stats count strikes thrown and landed by kind, damage, revives, takedowns, ground control, reversals, clinch and defenses',()=>{
 assert.deepEqual(['jab','leadHook','rearBodyKick','leadKnee','knee','rearElbow','leadLowKick'].map(strikeKind),['punch','punch','kick','knee','knee','elbow','kick']);
 const s=new MatchStats(2,['boxer','bjj']);s.observe(0,1,'jab');s.observe(0,1,'jab');s.observe(0,2,'rearHighKick');s.observe(1,1,'leadKnee');
 s.hit(0,1,'jab',false,12);s.hit(0,1,'rearHighKick',true,3);s.revive(1);s.takedown(1);s.defense(0,true);s.defense(0,false);
 for(let k=0;k<30;k++)s.ground(.1,[{key:'0-1',top:1,bottom:0,dominant:k>=20}]);s.ground(.1,[{key:'0-1',top:0,bottom:1,dominant:false}]);s.clinch(.5,0);
 const r=s.report({lives:3,done:false,winner:null,teams:null,eliminated:[false,false],knockdowns:[0,1],scored:[1,0]},40,300),a=r.rows.find(x=>x.fighter===0)!,b=r.rows.find(x=>x.fighter===1)!;
 assert.equal(r.end,'running');assert.equal(a.thrown.punch,1);assert.equal(a.thrown.kick,1);assert.equal(b.thrown.knee,1);assert.equal(a.landed.punch,1);assert.equal(a.landed.kick,0);assert.equal(a.blocked,1);assert.equal(a.strikesThrown,2);assert.equal(a.accuracy,.5);
 assert.equal(a.damageDealt,15);assert.equal(b.damageTaken,15);assert.equal(b.revives,1);assert.equal(b.takedowns,1);assert.ok(Math.abs(b.groundTop-3)<1e-9);assert.ok(Math.abs(b.dominant-1)<1e-9);assert.ok(Math.abs(a.groundBottom-3)<1e-9);assert.equal(a.reversals,1);assert.equal(a.clinch,.5);assert.equal(a.defenses,1);assert.equal(a.defenseTries,2);assert.equal(a.knockouts,1);assert.equal(b.livesRemaining,2);
});
test('STAT-003 crowd match on a short clock ends by time and reports every fighter',()=>{const l=createCrowd(new T.Scene(),3,'all','classic',SKINS.map(s=>s.id),'nearest',{lives:3,duration:4});try{let k=0;while(!l.metrics().match.done&&k++<400)l.step();const m=l.metrics();assert.equal(m.match.done,true);assert.equal(m.remainingSeconds,0);const r=l.matchStats();assert.equal(r.end,'time');assert.equal(r.rows.length,4);assert.ok(Math.abs(r.seconds-4)<.05);assert.ok(r.rows.reduce((a:number,x:any)=>a+x.strikesThrown,0)>0,'fighters threw strikes');assert.ok(r.rows.every((x:any)=>x.style&&x.place>=1&&x.survived<=4.05));assert.equal(new Set(r.rows.map((x:any)=>x.fighter)).size,4);const steps=m.ticks;l.step();assert.equal(l.metrics().ticks,steps,'no more steps after the clock ends');}finally{l.dispose();}});
test('STAT-004 tally across matches by style shows who keeps winning and what they do better',()=>{
 const one=(winner:number)=>{const m=new ArenaMatch(2,{lives:1}),s=new MatchStats(2,['wrestler','boxer']);for(let k=0;k<50;k++)s.ground(.2,[{key:'0-1',top:0,bottom:1,dominant:false}]);s.takedown(0);s.observe(1,1,'jab');s.hit(1,0,'jab',false,10);m.down(1-winner,winner);return s.report(m.snapshot(),120,300);};
 let t=emptyTally();t=addToTally(t,one(0),'a');t=addToTally(t,one(0),'a');assert.equal(t.matches,1,'the same match counts once');t=addToTally(t,one(0),'b');t=addToTally(t,one(1),'c');
 const rows=tallyRows(t);assert.equal(rows[0].style,'wrestler');assert.equal(rows[0].wins,2);assert.equal(rows[0].matches,3);assert.ok(Math.abs(rows[0].winRate-2/3)<1e-9);assert.ok(rows[0].edges.includes('ground control'),'the wrestler wins on ground control: '+rows[0].edges);assert.ok(rows[1].edges.includes('strikes landed'));
 assert.equal(addToTally(t,new MatchStats(2).report({lives:3,done:false,winner:null,teams:null,eliminated:[false,false],knockdowns:[0,0],scored:[0,0]},10,300),'d').matches,3,'a match still running is not counted');
});
test('STAT-005 team match: the winning team is marked and ranked first',()=>{const m=new ArenaMatch(4,{lives:1,teams:true}),s=new MatchStats(4,['a','b','c','d'],m.teams!);const other=[1,2,3].filter(i=>m.teams![i]!==m.teams![0]);for(const i of other)m.down(i,0);const r=s.report(m.snapshot(),50,300);assert.equal(r.teams,true);assert.equal(r.winnerTeam,m.teams![0]);assert.ok(r.rows.slice(0,4-other.length).every(x=>x.winner));assert.ok(r.rows.every(x=>x.winner===(m.teams![x.fighter]===m.teams![0])));});
test('STAT-007 team match stats add up by team: still in, lives, knockouts, damage and the top fighter',()=>{const m=new ArenaMatch(4,{lives:2,teams:true}),t=m.teams!,s=new MatchStats(4,['a','b','c','d'],t);const a=[0,1,2,3].filter(i=>t[i]===t[0]),b=[0,1,2,3].filter(i=>t[i]!==t[0]);s.hit(a[0],b[0],'jab',false,20);for(const i of b){m.down(i,a[0]);m.down(i,a[0]);}const rows=teamRows(s.report(m.snapshot(),80,300));assert.equal(rows.length,2);assert.equal(rows[0].team,t[0]);assert.equal(rows[0].winner,true);assert.equal(rows[0].stillIn,a.length);assert.equal(rows[0].knockouts,2*b.length);assert.equal(rows[0].livesRemaining,2*a.length);assert.equal(rows[0].damageDealt,20);assert.equal(rows[0].best,a[0]);assert.equal(rows[1].stillIn,0);assert.equal(rows[1].livesRemaining,0);assert.equal(rows[1].damageTaken,20);assert.deepEqual(teamRows(new MatchStats(2).report({lives:3,done:false,winner:null,teams:null,eliminated:[false,false],knockdowns:[0,0],scored:[0,0]},1,300)),[]);});
test('STAT-012 in Play mode the fight goes on after the player runs out of lives; Skip to results ends it there and cuts the stats',()=>{
 const m=new ArenaMatch(3,{lives:1});m.down(0,1);assert.equal(m.done,false,'two opponents are still standing');m.finishPlayerOut();assert.equal(m.done,true);assert.equal(m.snapshot().playerOut,true);
 assert.equal(new MatchStats(3).report(m.snapshot(),70,300).end,'player');
 const l=createCrowd(new T.Scene(),2,'all','classic',SKINS.map(s=>s.id),'hunt',{lives:1,duration:300,celebrate:true});try{l.step();assert.equal(l.playerOut(),false);assert.ok(l.debugKnockdown(0,{x:0,z:0},0,true));for(let k=0;k<30;k++)l.step();assert.equal(l.metrics().match.done,false,'the fight goes on for the player to watch');assert.equal(l.playerOut(),true);assert.equal(l.metrics().crowdMode,'nearest','the opponents now fight each other');const at=l.metrics().ticks;assert.equal(l.skipToResults(),true);assert.equal(l.metrics().match.done,true);assert.equal(l.celebrating(),false,'skipping goes straight to the results');assert.equal(l.playerOut(),false);const r=l.matchStats();assert.equal(r.end,'player');assert.ok(Math.abs(r.seconds-at/30)<.05,'stats cut off at the skip');l.step();assert.equal(l.metrics().ticks,at,'nothing more is simulated');}finally{l.dispose();}
 const w=createCrowd(new T.Scene(),2,'all','classic',SKINS.map(s=>s.id),'idle',{lives:1,duration:300,watch:true});try{w.step();w.debugKnockdown(0,{x:0,z:0},0,true);w.step();w.step();assert.equal(w.metrics().match.done,false,'Watch keeps going until one fighter is left');assert.equal(w.playerOut(),false);assert.equal(w.skipToResults(),false);}finally{w.dispose();}
});
test('STAT-011 a match with a winner lets the winner celebrate before it freezes; the stats keep the time the match ended',()=>{const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle',{lives:1,duration:300,celebrate:true});try{for(let k=0;k<3;k++)l.step();assert.ok(l.debugKnockdown(1,{x:1,z:0},Math.PI,true));l.step();assert.equal(l.metrics().match.done,true);assert.equal(l.metrics().match.winner,0);assert.equal(l.celebrating(),true,'the winner celebrates first');const ended=l.metrics().ticks;let k=0;while(l.celebrating()&&k++<400)l.step();assert.ok(k>=90&&k<130,'about 3.5 s of celebration, got '+k+' ticks');const t=l.metrics().ticks;assert.ok(t>ended);l.step();assert.equal(l.metrics().ticks,t,'frozen after the celebration');const r=l.matchStats();assert.equal(r.end,'lives');assert.ok(Math.abs(r.seconds-ended/30)<.05,'stats end when the match ended, not after the celebration');assert.ok(r.rows.every((x:any)=>x.survived<=r.seconds+1e-6));}finally{l.dispose();}
 const q=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle',{lives:1,duration:300});try{q.step();q.debugKnockdown(1,{x:1,z:0},Math.PI,true);q.step();assert.equal(q.celebrating(),false,'no celebration unless asked (tests and diagnostics)');}finally{q.dispose();}});
// LOOK-012 (owner 2026-12-30): Customize moves fighters between teams. You stay on Team 1, each team keeps one, sizes follow.
import {slotTeams,teamsLabel} from './roster';
import {ArenaMatch} from './arena-rules';
test('LOOK-012 moved fighters change the team sizes; You and an empty team are guarded',()=>{
 const slots=Array.from({length:6},()=>({skin:'random',toughness:1} as {skin:string,toughness:number,team?:number}));
 assert.deepEqual(slotTeams(6,slots),[0,1,0,1,0,1]);
 slots[2].team=1;slots[4].team=1;
 const t=slotTeams(6,slots);assert.deepEqual(t,[0,1,1,1,1,1]);assert.equal(teamsLabel(t),'1 v 5');
 slots[0].team=1;assert.equal(slotTeams(6,slots)[0],0,'You stay on Team 1');
 const all=slots.map((s,i)=>({...s,team:0}));assert.deepEqual(slotTeams(6,all),[0,1,0,1,0,1],'a lineup with one team falls back to the usual split');
 const m=new ArenaMatch(6,{teams:true,lives:1,roster:slots as never});assert.deepEqual(m.teams,[0,1,1,1,1,1]);
 assert.deepEqual(slotTeams(5,undefined),[0,1,0,1,1]);
});

// GAI-004 (owner 2026-12-30): grappling styles keep striking from a pin on top, so the fighter underneath (life back only after 2 s unhit) can't refill; others still pin quietly.
test('GAI-004 grapplers strike while they pin on top; strikers only in a strike plan',()=>{
 for(const stage of ['half-guard','turtle','rear-body-lock'] as const){const b=new GroundBrain(new GroundRandom(7));for(let i=0;i<900;i++){const c=b.step(1/30,PROFILES.wrestler,{stage,role:'top',canStrike:true,sweepOk:false,allowStrike:true,forceStrike:false,allowStandUp:false});if(c.tactic==='pin')assert.ok(!c.pound,'pounded while working up from '+stage);if(c.tactic==='strike')assert.ok(c.pound,'GAI-005 a grappler struck faster than its steady pace from '+stage);}}
 const ctx={stage:'mount' as const,role:'top' as const,canStrike:true,sweepOk:false,allowStrike:true,forceStrike:false,allowStandUp:false};
 for(const style of ['wrestler','bjj','chinstrap','mustache']){const b=new GroundBrain(new GroundRandom(7));let pins=0,pound=0;for(let i=0;i<900;i++){const c=b.step(1/30,PROFILES[style],ctx);if(c.tactic==='pin'){pins++;if(c.strike&&c.pound)pound++;}}assert.ok(pins>0&&pound===pins,style+' pinned without striking');}
 for(const style of ['boxer','kickboxer','muay-thai','classic']){const b=new GroundBrain(new GroundRandom(7));for(let i=0;i<900;i++){const c=b.step(1/30,PROFILES[style],ctx);if(c.tactic==='pin')assert.ok(!c.strike,style+' struck from a pin');}}
 const quiet=new GroundBrain(new GroundRandom(7));for(let i=0;i<300;i++)assert.ok(!quiet.step(1/30,PROFILES.wrestler,{...ctx,allowStrike:false}).strike,'struck where strikes are off');
});
// BRAIN-002 (owner 2026-12-30): Muay Thai throws more knees and elbows in the clinch.
test('BRAIN-002 Muay Thai throws knees and elbows in the clinch more than any other style',()=>{
 const rate=(style:string)=>{const b=new FighterBrain(STYLE_BRAINS[style],new GroundRandom(11));let n=0,steps=0;for(let t=0;t<120;t+=1/30){steps++;const o=b.step({gap:.7,tied:true,close:true,canStrike:true,opponentStriking:false,opponentStruckAt:-1,now:t,ownLife:1,opponentLife:1,atFence:false});if(o.strike&&/Knee|Elbow/.test(o.strike))n++;}return n/steps;};
 const mt=rate('muay-thai');for(const s of Object.keys(STYLE_BRAINS))if(s!=='muay-thai')assert.ok(mt>rate(s),'Muay Thai '+mt+' vs '+s+' '+rate(s));assert.ok(mt>.5,'Muay Thai clinch strike rate '+mt);
});
// LOOK-015 (owner 2026-12-30): outfits are drawn from one garment program, per pixel in the shader and per corner on the CPU.
import {garmentAt,GEAR_CODE,GARMENT,outfitMaterial,bakeOutfit} from './outfit-shader';
test('LOOK-015 garments cover cleanly: straps reach the shoulder, nothing shows skin under the shorts, sleeves end round the arm',()=>{
 const col=(h:number)=>{const c=new T.Color(h);return [c.r,c.g,c.b];};
 const p={gear:GEAR_CODE.singlet,shorts:new T.Color(0x2e6b3a),kit:new T.Color(0xffffff),trim:new T.Color(0x111111),accent:new T.Color(0x88aa88),spats:new T.Color(0x222222),glove:new T.Color(0x222222),wraps:null,shoes:null,sole:new T.Color(0x111111)};
 const skin=col(0xc08a66),torso=[1,0,0,0,0,0,0,0],body=[1,0,0];
 const near=(a:number[],b:number[])=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 // A strap on top of the shoulder, beside the neck.
 const strap=garmentAt(p,skin,[.09,1.47,0,0],torso,body)[0];assert.ok(near(strap,col(0x2e6b3a))<.05,'strap over the shoulder');
 // The neck stays bare.
 assert.ok(near(garmentAt(p,skin,[.03,1.53,.05,0],torso,body)[0],skin)<.02,'neck bare');
 // Under the shorts' top edge the body takes the shorts colour, for every style.
 for(const gear of Object.keys(GEAR_CODE)){const g=garmentAt({...p,gear:GEAR_CODE[gear]},skin,[.08,1.07,.13,0],torso,body)[0];assert.ok(near(g,skin)>.15,gear+' no skin at the waist');}
 // A rash guard sleeve covers the upper arm and stops before the elbow.
 const rg={...p,gear:GEAR_CODE.rashguard},arm=[0,1,0,0,0,0,0,0];
 assert.ok(near(garmentAt(rg,skin,[.25,1.40,.02,0],arm,body)[0],skin)>.2,'sleeve on the upper arm');
 assert.ok(near(garmentAt(rg,skin,[.42,1.20,.08,0],[0,0,0,0,0,0,0,1],body)[0],skin)<.02,'forearm bare');
 // The shader and the CPU run the same program, with the muscle definition and fabric detail added in the shader.
 const m=outfitMaterial(p),s:any={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'void main() {\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>\n#include <opaque_fragment>'};m.onBeforeCompile(s,null as never);
 assert.ok(s.fragmentShader.includes(GARMENT.trim().slice(0,60))&&s.fragmentShader.includes('anatomyHeight')&&s.vertexShader.includes('vRest=aRest'));
 assert.equal(s.uniforms.uGear.value,GEAR_CODE.singlet);
});

// BRAIN-003 (owner 2026-12-30): grapplers strike enough on their feet to defend themselves, still below every striker.
test('BRAIN-003 pure grapplers throw a cross and a hook on their feet and strike less often than every striker',()=>{
 const grapplers=['bjj','wrestler','chinstrap'],strikers=['boxer','undercut','muay-thai','kickboxer','classic'];
 for(const g of grapplers){const b=STYLE_BRAINS[g];assert.ok(b.output>=.5,g+' output');const all=Object.values(b.strikes).flat().map(([s])=>s);assert.ok(all.includes('cross')&&all.some(s=>/Hook/.test(s)),g+' has no cross or hook');for(const s of strikers)assert.ok(b.output<STYLE_BRAINS[s].output,g+' strikes as often as '+s);}
});
// LOOK-019 (owner 2026-12-30): open-finger MMA gloves as padded shells on the body's own skin weights.
import {gloveGeometry,addGloves} from './gloves';
test('LOOK-019 gloves pad the knuckles and back of the hand, leave the fingertips open and end in a wrist strap',async()=>{
 const bytes=readFileSync(new URL('./public/'+ANATOMY_ASSETS.base.path,import.meta.url));
 const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 let body:T.SkinnedMesh|undefined;scene.traverse(o=>{if(o instanceof T.SkinnedMesh)body=o;});assert.ok(body);
 const g=gloveGeometry(body!)!;assert.ok(g,'glove built');
 const si=g.getAttribute('skinIndex'),sw=g.getAttribute('skinWeight'),strap=g.getAttribute('aStrap'),p=g.getAttribute('position'),names=body!.skeleton.bones.map(b=>b.name);
 let left=0,right=0,tips=0,straps=0;for(let i=0;i<p.count;i++){if(p.getX(i)>0)left++;else right++;let tip=0;for(let k=0;k<4;k++)if(/^finger[2-5]-[23]|^finger1-3/.test(names[si.getComponent(i,k)]))tip+=sw.getComponent(i,k);if(tip>.5)tips++;if(strap.getX(i)>.5)straps++;}
 assert.ok(left>100&&right>100,'a glove on each hand');assert.equal(tips,0,'fingertips stay open');assert.ok(straps>40,'wrist strap');
 // The strap stays within about 8 cm of the wrist.
 const wrist=new T.Vector3().setFromMatrixPosition(body!.skeleton.boneInverses[names.indexOf('wristL')].clone().invert());
 for(let i=0;i<p.count;i++)if(strap.getX(i)>.5&&p.getX(i)>0)assert.ok(new T.Vector3(p.getX(i),p.getY(i),p.getZ(i)).distanceTo(wrist)<.11,'strap ends at the wrist');
 // Added beside the body on the same skeleton.
 const added=addGloves(scene,{glove:0x111111,strap:0xaa2222});assert.equal(added.length,1);assert.equal(added[0].skeleton,body!.skeleton);assert.equal(added[0].parent,body!.parent);
});
// LOOK-020 (owner 2026-12-30): no band of skin between the glove and its strap, and team-coloured straps.
import {gloveColors,TEAM_STRAPS} from './avatar-overlay';
test('LOOK-020 the glove runs into its strap with no skin gap at the wrist, and straps show the team',async()=>{
 const bytes=readFileSync(new URL('./public/'+ANATOMY_ASSETS.base.path,import.meta.url));
 const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 let body:T.SkinnedMesh|undefined;scene.traverse(o=>{if(o instanceof T.SkinnedMesh)body=o;});
 const sk=body!.skeleton,names=sk.bones.map(b=>b.name),J=(n:string)=>new T.Vector3().setFromMatrixPosition(sk.boneInverses[names.indexOf(n)].clone().invert());
 const g=gloveGeometry(body!)!,p=g.getAttribute('position'),ix=g.getIndex()!;
 const key=(i:number)=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e4)).join(','),ids=new Map<string,number>(),vid:number[]=[];
 for(let i=0;i<p.count;i++){const k=key(i);if(!ids.has(k))ids.set(k,i);vid[i]=ids.get(k)!;}
 const E=new Map<string,number>();for(let k=0;k<ix.count;k+=3){const t=[0,1,2].map(j=>vid[ix.getX(k+j)]);for(let j=0;j<3;j++){const a=t[j],c=t[(j+1)%3],e=a<c?a+'_'+c:c+'_'+a;E.set(e,(E.get(e)||0)+1);}}
 for(const s of ['L','R']){const W=J('wrist'+s),d=J('lowerarm02'+s).sub(W);let open=0;
  for(const [e,c] of E){if(c!==1)continue;const a=Number(e.split('_')[0]);if((p.getX(a)>0)!==(s==='L'))continue;const t=new T.Vector3(p.getX(a),p.getY(a),p.getZ(a)).sub(W).dot(d)/d.lengthSq();if(t>-.15&&t<.25)open++;}
  assert.equal(open,0,'no open edge between the glove and the strap on the '+s+' wrist');}
 const owner={root:new T.Object3D()} as any,opp={root:Object.assign(new T.Object3D(),{userData:{rosterAppearance:{id:'boxer',shorts:0x123456}}})} as any;
 assert.equal(gloveColors(owner,'likeness').strap,0xb3271f,'no teams: your red strap');assert.equal(gloveColors(opp,'skeleton').strap,0x123456,'no teams: kit strap');
 for(const t of [owner,opp]){assert.equal(gloveColors(t,t===owner?'likeness':'skeleton',0).strap,TEAM_STRAPS[0]);assert.equal(gloveColors(t,t===owner?'likeness':'skeleton',1).strap,TEAM_STRAPS[1]);}
});
import {NODE_FLOATS,roomCode,cleanCode,cleanName,swapPerm,readNodes,writeNodes,encodeDelta,applyDelta,blendNodes,permuteReport,permuteMatch,reorderParts,quantInput,cleanGesture,cleanAction,ROOM_CHARS} from './net-codec';
test('NET-001 Online wire format: room codes, only changed parts are sent, the guest rebuilds the picture',()=>{
 for(let k=0;k<50;k++){const c=roomCode();assert.equal(c.length,4);assert.ok([...c].every(ch=>ROOM_CHARS.includes(ch)));}
 assert.equal(cleanCode(' ab-c1d9 '),'ABCD','1 is not a room letter, and codes stop at 4');assert.equal(cleanCode('xy'),'XY');assert.equal(cleanName('  <b>King</b>  '),'bKing/b');assert.equal(cleanName('',"Friend"),'Friend');
 const objs=Array.from({length:5},(_,i)=>{const o=new T.Object3D();o.position.set(i,i*2,-i);o.quaternion.setFromAxisAngle(new T.Vector3(0,1,0),i*.3);o.scale.set(1,1+i,1);o.visible=i%2===0;return o;});
 const first=readNodes(objs as any),key=encodeDelta(first,null),back=applyDelta(key,null)!;assert.deepEqual([...back],[...first],'a full picture comes back as it was');
 assert.equal(applyDelta(encodeDelta(first,first),null),null,'a change list needs a picture to apply to');
 objs[3].position.x=9;const second=readNodes(objs as any),delta=encodeDelta(second,first);assert.ok(delta.byteLength<key.byteLength/3,'one moved part sends far less than the whole picture');assert.deepEqual([...applyDelta(delta,back)!],[...second]);
 assert.equal(applyDelta(delta,new Float32Array(3*NODE_FLOATS)),null,'parts that do not line up are refused');
 const mid=blendNodes(first,second,.5);assert.ok(Math.abs(mid[3*NODE_FLOATS]-6)<1e-5,'halfway between 3 and 9');
 const copies=objs.map(()=>new T.Object3D()),keep=[false,true,false,false,false];copies[1].visible=true;writeNodes(copies as any,second,keep);assert.ok(copies[3].position.x===9&&copies[1].visible===true&&copies[2].visible===true&&copies[1].scale.y===2);
 assert.deepEqual(swapPerm(3,2),[2,1,0]);assert.deepEqual(swapPerm(2,1),[1,0]);
 const r=permuteReport({winner:1,rows:[{fighter:0,eliminatedBy:1,lastAttacker:1},{fighter:1,eliminatedBy:null,lastAttacker:0}]},[1,0]);assert.equal(r.winner,0,'the guest won: they are 0 on their own screen');assert.equal(r.rows[0].fighter,1);assert.equal(r.rows[0].eliminatedBy,0);
 assert.deepEqual(permuteMatch({winner:0,eliminated:[true,false],knockdowns:[3,1],scored:[1,3],teams:null,standings:[{fighter:1}]},[1,0]).eliminated,[false,true]);
 const parts=new Float32Array((2+3+1)*NODE_FLOATS).map((_,i)=>Math.floor(i/NODE_FLOATS));const moved=reorderParts(parts,[2,3],[1,0]);assert.deepEqual([...moved].filter((_,i)=>i%NODE_FLOATS===0),[2,3,4,0,1,5],'fighter 1\'s parts come first on the guest\'s screen, shared parts stay last');
 assert.deepEqual(quantInput(.12345,NaN),{x:.124,z:0});assert.equal(cleanGesture('down'),'down');assert.equal(cleanGesture('<x>'),'neutral');assert.equal(cleanAction('jab'),'jab');assert.equal(cleanAction('fly'),null);
});
test('NET-002 a fighter played over the link stands still without input and walks where the stick points',()=>{
 const run=(humans:number[]|undefined,stick:{x:number,z:number}|null)=>{const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'hunt',{humans});try{const a=l.position(0).clone(),b=(l as any).metricsFor(1),start=new T.Vector3(...l.metrics().positions[1]);for(let k=0;k<45;k++){if(stick)(l as any).setRemoteInput(1,stick,'neutral');l.step();}const end=new T.Vector3(...l.metrics().positions[1]);void a;void b;return end.sub(start);}finally{l.dispose();}};
 const ai=run(undefined,null),still=run([1],null),walk=run([1],{x:0,z:1});
 assert.ok(ai.length()>.3,'a computer fighter in Approach + strike walks in ('+ai.length().toFixed(2)+' m)');
 assert.ok(still.length()<.2,'the person\'s fighter waits for their stick ('+still.length().toFixed(2)+' m)');
 assert.ok(walk.z>.4,'stick down walks the person\'s fighter toward +z ('+walk.z.toFixed(2)+' m)');
});
test('NET-003 the person over the link throws their own strikes; once they leave the computer fights for them',()=>{
 const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'hunt',{humans:[1],duration:300});try{(l as any).debugPlace(0,{x:-.42,z:0},0);(l as any).debugPlace(1,{x:.42,z:0},Math.PI);
  const thrown=()=>l.matchStats().rows.find((r:any)=>r.fighter===1)!.strikesThrown;l.step();assert.equal(thrown(),0);
  (l as any).actionFor(1,'jab','neutral',false);for(let k=0;k<20;k++)l.step();assert.ok(thrown()>=1,'the jab sent over the link was thrown');
  (l as any).actionFor(5,'jab');(l as any).setHuman(1,false);const before=thrown();(l as any).actionFor(1,'cross');
  for(let k=0;k<240;k++)l.step();assert.ok(thrown()>before,'the computer took over and keeps striking');
  const v=(l as any).metricsFor(1);assert.equal(v.playerTarget,0,'their HUD faces the host');assert.equal(v.practice.health[0],l.metrics().allHealth[1],'their own life bar comes first');
 }finally{l.dispose();}
});
test('NET-004 the guest\'s copy of the fight draws the host\'s picture with the guest as fighter 0',()=>{
 const pool=SKINS.map(s=>s.id),A=pool[0],B=pool[1];
 const host=createCrowd(new T.Scene(),1,'classic',A,pool,'hunt',{humans:[1],roster:[{skin:A,toughness:1},{skin:B,toughness:1}]});
 const guest=createCrowd(new T.Scene(),1,'classic',B,pool,'hunt',{roster:[{skin:B,toughness:1},{skin:A,toughness:1}]});
 try{(host as any).setRemoteInput(1,{x:-1,z:0},'neutral');for(let k=0;k<30;k++)host.step();host.sync();
  const hl=(host as any).netNodes(),gl=(guest as any).netNodes(),perm=swapPerm(2,1);
  assert.equal(hl.fighters[0].length,gl.fighters[1].length);assert.equal(hl.shared.length,gl.shared.length);
  const counts=hl.fighters.map((f:any[])=>f.length),v=reorderParts(applyDelta(encodeDelta(readNodes([...hl.fighters.flat(),...hl.shared]),null),null)!,counts,perm);
  writeNodes([...gl.fighters.flat(),...gl.shared] as any,v);
  const hp=hl.fighters[1][1].position,gp=gl.fighters[0][1].position;assert.ok(hp.distanceTo(gp)<1e-5,'the host\'s fighter 1 is the guest\'s own fighter');
  assert.ok(hl.fighters[0][1].position.distanceTo(gl.fighters[1][1].position)<1e-5,'and the host is the guest\'s opponent');
  const meta=(host as any).netMeta();assert.equal(meta.length,2);assert.ok(meta.every((m:any)=>m.p.every(Number.isFinite)));
 }finally{host.dispose();guest.dispose();}
});
// LOOK-021 (owner 2026-12-31): MakeHuman's CC0 texture layout recovered for Model A, with CC0 skin and eye detail.
import {loadFaceDetail,attachFaceUv,applyFaceDetail,FACE_UV_VERTICES} from './face-detail';
test('LOOK-021 every Model A skin and eye vertex has a texture coordinate, and the detail shader chains onto the outfit',async()=>{
 const f=await loadFaceDetail(async p=>{const b=readFileSync(new URL('./public/'+p,import.meta.url));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);});assert.ok(f&&f.length===FACE_UV_VERTICES*4);
 let skin=0,eye=0;for(let i=0;i<FACE_UV_VERTICES;i++){if(f![i*4+2]>.5)skin++;if(f![i*4+3]>.5){eye++;assert.ok(Math.hypot(f![i*4]-723/1024,f![i*4+1]-(1-302/1024))<.28,'eye vertex inside the eye texture');}}
 assert.ok(skin>11000,'skin vertices '+skin);assert.ok(eye>100&&eye<300,'eye vertices '+eye);
 const bytes=readFileSync(new URL('./public/'+ANATOMY_ASSETS.base.path,import.meta.url));
 const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 assert.equal(attachFaceUv(scene),1);let body:T.SkinnedMesh|undefined;scene.traverse(o=>{if(o instanceof T.SkinnedMesh)body=o;});assert.equal(body!.geometry.getAttribute('aFaceUv').count,FACE_UV_VERTICES);
 // The face lines of the eyes and mouth sit in MakeHuman's face island: eye vertices near the eye centres are tagged as eyes.
 const p=body!.geometry.getAttribute('position');for(let i=0;i<FACE_UV_VERTICES;i++)if(f![i*4+3]>.5)assert.ok(p.getY(i)>1.68&&p.getY(i)<1.73&&p.getZ(i)>.1,'eye vertex at the eyes');
 const m=outfitMaterial({gear:0,shorts:new T.Color(),kit:new T.Color(),trim:new T.Color(),accent:new T.Color(),spats:new T.Color(),glove:new T.Color(),wraps:null,shoes:null,sole:new T.Color()});assert.ok(m.userData.faceDetail);
 const s={uniforms:{} as any,vertexShader:'void main() {\n#include <begin_vertex>\n}',fragmentShader:'void main() {\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>\n#include <opaque_fragment>\n}'};
 m.onBeforeCompile(s as any,{} as any);assert.ok(s.uniforms.uFdSkin&&s.uniforms.uGear,'both sets of uniforms');
 const fs=s.fragmentShader;assert.ok(fs.indexOf('uFdOn*uFdAmount')<fs.indexOf('outfitColor(diffuseColor.rgb)'),'detail goes under the outfit');assert.ok(fs.includes('fdPerturb('));assert.ok(s.vertexShader.includes('vFaceUv=aFaceUv'));
 assert.notEqual(m.customProgramCacheKey(),'tttc-outfit-v3');const plain=applyFaceDetail(new T.MeshStandardMaterial());assert.equal(applyFaceDetail(plain),plain);
});
test('LOOK-021 the face shader snippets carry no line comments, which would swallow the code after them',async()=>{
 const src=readFileSync(new URL('./face-detail.ts',import.meta.url),'utf8');for(const m of src.matchAll(/const (FRAG|COLOR|NORMAL)=`([^`]*)`/g))assert.ok(!m[2].includes('//'),m[1]);
});
// SETUP-002 (owner 2026-12-31): life bar colours.
import {lifeBarColor} from './crowd';
test('SETUP-002 without Teams your life bar is green and every other fighter red; with Teams team 1 green, team 2 red',()=>{
 assert.equal(lifeBarColor(null,0),0x7bd7a3);for(const i of [1,2,5])assert.equal(lifeBarColor(undefined,i),0xff615a);
 assert.equal(lifeBarColor([0,1,0,1],0),0x7bd7a3);assert.equal(lifeBarColor([0,1,0,1],2),0x7bd7a3);assert.equal(lifeBarColor([0,1,0,1],1),0xff615a);
});
test('REF-002 the referee moves fighters back half as far from a downed fighter (1.5 m, was 3 m); the chaos blast keeps its 6 m reach',()=>{const r=new RefereePolicy(),p=[new T.Vector3(0,0,0),new T.Vector3(1.2,0,0),new T.Vector3(-1.8,0,.4)],down=[true,false,false],live=[false,true,true];for(let k=0;k<300;k++)r.update(1/60,p,down,5);assert.ok(r.waving);assert.equal(r.target,0);assert.equal(REF_CLEARANCE_RADIUS,1.5);assert.ok(r.retreat(1,p,live),'1.2 m away still steps back');assert.equal(r.retreat(2,p,live),null,'1.8 m away is already clear');assert.equal(BLAST_RADIUS,6);});
test('REF-003 while the referee moves the player back from a downed fighter, the player steers sideways and can still strike, but never closes in',()=>{const l=createCrowd(new T.Scene(),2,'all','classic',SKINS.map(s=>s.id),'idle',{referee:true,lives:3});try{l.step();assert.ok(l.debugKnockdown(1,{x:.9,z:0},Math.PI,false));let k=0;while(!l.metrics().referee?.waving&&k++<240)l.step();assert.ok(l.metrics().referee.waving,'the referee reached the downed fighter');const down=new T.Vector3(...l.metrics().positions[1]).setY(0),start=new T.Vector3(...l.metrics().positions[0]).setY(0);let dist=start.distanceTo(down),closer=0;
 const side=new T.Vector3(0,0,1);for(let t=0;t<20;t++){l.step({x:side.x,z:side.z});const p=new T.Vector3(...l.metrics().positions[0]).setY(0),d=p.distanceTo(down);if(d<dist-1e-3)closer++;dist=d;}
 const moved=new T.Vector3(...l.metrics().positions[0]).setY(0);assert.ok(Math.abs(moved.z-start.z)>.15,'the joystick steered sideways: '+(moved.z-start.z).toFixed(2));assert.equal(closer,0,'never carried toward the downed fighter');
 l.action('jab');l.step({x:0,z:0});assert.ok(l.metrics().action.punch,'a strike still goes out while being moved back');
 let least=Infinity;for(let t=0;t<45;t++){l.step({x:1,z:0});if(l.metrics().referee.waving)least=Math.min(least,new T.Vector3(...l.metrics().positions[0]).setY(0).distanceTo(down));}assert.ok(least>REF_CLEARANCE_RADIUS-.25,'pushing toward the downed fighter stops at the clearance line: '+least.toFixed(2));}finally{l.dispose();}});

import {cleanProfile,displayName,shortName,loadProfile,saveProfile,resetProfile,onlinePayload,DEFAULT_PROFILE,NAME_LIMITS,PROFILE_KEY} from './player-profile';
test('NAME-001 your fighter is Hadxian "The Almighty" King by default',()=>{
 assert.equal(displayName(DEFAULT_PROFILE),'Hadxian "The Almighty" King');assert.equal(shortName(DEFAULT_PROFILE),'The Almighty');
 const mem=new Map<string,string>(),s={getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>{mem.set(k,v);},removeItem:(k:string)=>{mem.delete(k);}};
 assert.deepEqual(loadProfile(s),DEFAULT_PROFILE);mem.set(PROFILE_KEY,'{broken');assert.deepEqual(loadProfile(s),DEFAULT_PROFILE);
});
test('NAME-002 first, last and fight name are saved on the device and come back',()=>{
 const mem=new Map<string,string>(),s={getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>{mem.set(k,v);},removeItem:(k:string)=>{mem.delete(k);}};
 const r=saveProfile({first:'Mia',last:'Santos',fight:'Storm'},s);assert.deepEqual(r.errors,[]);
 assert.equal(displayName(loadProfile(s)),'Mia "Storm" Santos');assert.equal(displayName(saveProfile({first:'Mia',last:'',fight:''},s).profile),'Mia');assert.equal(shortName(loadProfile(s)),'Mia');
 assert.ok(saveProfile({first:'',last:'X',fight:'Y'},s).errors.length);assert.equal(loadProfile(s).first,'Mia','a rejected name is not saved');
 assert.deepEqual(resetProfile(s),DEFAULT_PROFILE);assert.deepEqual(loadProfile(s),DEFAULT_PROFILE);
 assert.deepEqual(onlinePayload(loadProfile(s)),{v:1,first:'Hadxian',last:'King',fight:'The Almighty'});
});
test('NAME-003 names are cut to length and stripped of anything unsafe to show',()=>{
 const {profile,errors}=cleanProfile({first:'  <b>José</b>\u200b ',last:'O\u2019Neil',fight:'"The   Hammer" \u{1F525}'.padEnd(60,'x')});assert.deepEqual(errors,[]);
 for(const k of ['first','last','fight'] as const){assert.ok(Array.from(profile[k]).length<=NAME_LIMITS[k],k);assert.doesNotMatch(profile[k],/[<>"&\u0000-\u001f\u200b]/);}
 assert.equal(profile.last,"O'Neil");assert.ok(profile.first.includes('José'));
 assert.ok(cleanProfile({first:'123',last:'',fight:''}).errors.length,'a name needs a letter');
});
// SCULPT-002 (owner 2026-12-31): realistic hair versions to pick from (king-sculpt.ts, tools/sculpt/hair2.py).
test('SCULPT-002 each realistic hair version sits on the head, stays light enough for phones and replaces the old braids; the baked 3x hairstyle is the default',async()=>{
 const {KING_HAIR_VERSIONS,KING_BRAIDS,withoutBraids,kingHairChoice}=await import('./king-sculpt');
 assert.equal(kingHairChoice(),'baked','the owner picked the 3x mix baked into one light hairstyle (01-01)');
 const twists:Record<string,number>={};
 for(const v of KING_HAIR_VERSIONS){
  const raw=readFileSync(new URL('./public/models/king-sculpt/king-hair-'+v+'.glb',import.meta.url));
  const {scene}=await new GLTFLoader().parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
  let verts=0,tris=0;const names:string[]=[],box=new T.Box3();
  scene.traverse((o:any)=>{if(!o.isMesh)return;const g=o.geometry;verts+=g.getAttribute('position').count;tris+=g.getIndex().count/3;g.computeBoundingBox();box.union(g.boundingBox);
   assert.ok(g.getAttribute('color'),v+' hair carries its colour');names.push(o.name);});
  // The owner's mix (m1-m3) carries all three kinds: twisted geometry, MakeHuman twist cards and the frizz halo.
  if(v.startsWith('m'))assert.deepEqual(names.sort(),['core','frizz','twist'],v+' mixes all three kinds');
  else if(v==='baked'){assert.deepEqual(names,['baked']);assert.ok(verts<20000&&tris<40000,'the baked hairstyle is a fraction of the 3x mix: '+verts+' points');}
  else assert.ok(names.includes('cards'),v+' has its cards');
  assert.ok(verts<80000&&tris<130000,v+' hair stays light: '+verts+' points, '+tris+' triangles');
  // On the head: from the crown down to about the jaw, no wider than the shoulders' top.
  assert.ok(box.max.y<1.92&&box.min.y>1.45&&box.max.x<.2&&box.min.x>-.2,v+' hair sits on the head');
  assert.ok(raw.length<2.5e6,v+' hair download stays small');twists[v]=verts;
 }
 assert.ok(twists.m1<twists.m2&&twists.m2<twists.m3,'double and triple carry more hair');assert.ok(twists.baked*4<twists.m3,'baking the 3x look cuts its points to under a quarter');
 // Their atlas: same size as the live one, the scalp painted as root hair (tools/sculpt/rescalp.py).
 const hj=readFileSync(new URL('./public/models/king-sculpt/king-atlas-colour-hair.jpg',import.meta.url));let o=2,size:number[]=[];
 while(o<hj.length){const mk=hj[o+1],len=hj.readUInt16BE(o+2);if(mk>=0xc0&&mk<=0xc2){size=[hj.readUInt16BE(o+7),hj.readUInt16BE(o+5)];break;}o+=2+len;}
 assert.deepEqual(size,[2048,2048]);
 const idx=new Uint32Array([0,1,2,KING_BRAIDS[0],1,2,5,6,KING_BRAIDS[1]-1,7,8,9]);assert.deepEqual([...withoutBraids(idx)],[0,1,2,7,8,9]);
});
// SCULPT-001 (owner 2026-12-31): the owner's fighter sculpted from his photos (king-sculpt.ts, tools/sculpt).
test('SCULPT-001 the sculpted owner model keeps the Model A layout, carries its own proportions and paints from its photo atlas',async()=>{
 const {ANATOMY_ASSETS:A,calibrateAnatomy:cal}=await import('./anatomy-rig');const {restBones}=await import('./avatar-overlay');const {KING_BRAIDS,KING_ATLAS}=await import('./king-sculpt');
 const raw=readFileSync(new URL('./public/'+A.king.path,import.meta.url));assert.equal(raw.length,A.king.bytes);
 const {createHash}=await import('node:crypto');assert.equal(createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex'),A.king.blob);
 // Atlas: 2048 colour JPEG and 1024 depth PNG laid out as the shader expects.
 const jpg=readFileSync(new URL('./public/models/king-sculpt/king-atlas-colour.jpg',import.meta.url)),png=readFileSync(new URL('./public/models/king-sculpt/king-atlas-depth.png',import.meta.url));
 let o=2,size:number[]=[];while(o<jpg.length){const marker=jpg[o+1],len=jpg.readUInt16BE(o+2);if(marker>=0xc0&&marker<=0xc2){size=[jpg.readUInt16BE(o+7),jpg.readUInt16BE(o+5)];break;}o+=2+len;}
 assert.deepEqual(size,[KING_ATLAS.size,KING_ATLAS.size]);assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[KING_ATLAS.size/2,KING_ATLAS.size/2]);
 for(const [,,,,[x,y,w,h]] of KING_ATLAS.views)assert.ok(x+w<=KING_ATLAS.size&&y+h<=KING_ATLAS.size);
 const jl=raw.readUInt32LE(12),gj=JSON.parse(raw.subarray(20,20+jl).toString());
 delete gj.images;delete gj.textures;delete gj.samplers;for(const m of gj.materials??[])delete m.pbrMetallicRoughness?.baseColorTexture;
 let js=Buffer.from(JSON.stringify(gj));while(js.length%4)js=Buffer.concat([js,Buffer.from(' ')]);const bin=raw.subarray(20+jl),head=Buffer.alloc(20);
 head.writeUInt32LE(0x46546C67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(20+js.length+bin.length,8);head.writeUInt32LE(js.length,12);head.writeUInt32LE(0x4E4F534A,16);
 const data=Buffer.concat([head,js,bin]);const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
 let body:any=null;scene.traverse((n:any)=>{if(n.isSkinnedMesh&&n.geometry.getAttribute('color'))body=n;});
 assert.equal(body.geometry.getAttribute('position').count,17062);assert.equal(body.skeleton.bones.length,163);
 // Every point has a unit normal, the front shorts panel's too (the atlas weights views by it).
 const nrm=body.geometry.getAttribute('normal');for(let i=0;i<nrm.count;i++)assert.ok(Math.abs(Math.hypot(nrm.getX(i),nrm.getY(i),nrm.getZ(i))-1)<1e-3,'normal '+i);
 // Braids hang from the head bone only.
 const si=body.geometry.getAttribute('skinIndex'),sw=body.geometry.getAttribute('skinWeight'),headIndex=body.skeleton.bones.findIndex((b:any)=>b.name==='head');
 for(let i=KING_BRAIDS[0];i<KING_BRAIDS[1];i+=97){assert.equal(si.getX(i),headIndex);assert.ok(sw.getX(i)>.999);}
 // Braids read as real hair, not flat black (owner 12-31): warm brown on average, with light and dark strands.
 const col=body.geometry.getAttribute('color');let r=0,b=0,lo=1,hi=0,n=0;
 for(let i=KING_BRAIDS[0];i<KING_BRAIDS[1];i++){const l=.2126*col.getX(i)+.7152*col.getY(i)+.0722*col.getZ(i);r+=col.getX(i);b+=col.getZ(i);lo=Math.min(lo,l);hi=Math.max(hi,l);n++;}
 assert.ok(r/n>1.4*(b/n),'braids are warm brown');assert.ok(hi>8*lo,'braids have highlights and grooves');assert.ok(r/n>.012,'braids are not flat black');
 // Its bones carry his proportions: the 'sculpt' profile leaves torso and limbs at their own length.
 const rest=restBones(scene),own=new HumanoidRig(rest,'native'),sculpt=new HumanoidRig(rest,'sculpt');
 for(const [a,b] of [['leftUpperArm','leftLowerArm'],['rightLowerLeg','rightFoot']]){const i=sculpt.index.get(a)!,j=sculpt.index.get(b)!;assert.ok(Math.abs(sculpt.restVector(i,j).length()-own.restVector(i,j).length())<1e-6);}
 // Attached as the owner's likeness it draws from the atlas on the sculpt's own skeleton.
 scene.userData.kingSculpt=true;const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{
  for(let i=0;i<10;i++)l.step();l.sync();const f=l.avatarFighters()[0];const entry=attachAvatar(f,{root:scene,cal:cal(scene),identity:'Model A · Hadxian',modelHash:'test'},'likeness');try{
   let painted=0,flag:any=null;f.meshGroup.traverse((n:any)=>{if(n.isSkinnedMesh&&n.material?.userData?.kingSculpt){painted++;flag??=n.geometry.getAttribute('aKingAtlas');}});
   assert.ok(painted>=2,'body and front shorts panel paint from the atlas');assert.equal(flag.getX(KING_BRAIDS[0]),0);assert.equal(flag.getX(100),1);
  }finally{entry.dispose();}
 }finally{l.dispose();}
});
// LOOK-022 (owner 2026-12-31): every opponent sculpted from MakeHuman's CC0 targets; hair and beards per pixel.
import {loadSculpt,sculptWeights,applySculpt,STYLE_SCULPT,HAIR_GLSL} from './sculpt';
test('LOOK-022 the sculpt basis carries MakeHuman sliders onto Model A, leaves the hands alone and gives every fighter its own face',async()=>{
 const rd=(p:string)=>{const b=readFileSync(new URL('./public/'+p,import.meta.url));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);};
 const b=await loadSculpt(async p=>rd(p),async p=>readFileSync(new URL('./public/'+p,import.meta.url),'utf8'));assert.ok(b&&b.length>=30,'components');
 for(const s of Object.keys(STYLE_SCULPT))for(const k of Object.keys(STYLE_SCULPT[s]))assert.ok(b!.some(c=>c.name===k),s+' uses '+k);
 const a=sculptWeights('boxer','look:boxer:abc'),a2=sculptWeights('boxer','look:boxer:abc'),c=sculptWeights('boxer','look:boxer:xyz');
 assert.deepEqual(a,a2,'the same fighter keeps the same face');assert.notDeepEqual(a,c,'two fighters differ');assert.ok(Object.values(a).every(v=>v>=-1&&v<=1));
 const bytes=readFileSync(new URL('./public/'+ANATOMY_ASSETS.base.path,import.meta.url));
 const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 let body:T.SkinnedMesh|undefined;scene.traverse(o=>{if(o instanceof T.SkinnedMesh)body=o;});const g=body!.geometry,pos=g.getAttribute('position') as T.BufferAttribute,before=(pos.array as Float32Array).slice();
 assert.ok(applySculpt(pos,sculptWeights('wrestler','look:wrestler:q1'))>20);
 const si=g.getAttribute('skinIndex'),sw=g.getAttribute('skinWeight'),names=body!.skeleton.bones.map(x=>x.name);let headMoved=0,handMoved=0,maxMove=0;
 for(let i=0;i<13630;i++){const d=Math.hypot(pos.getX(i)-before[i*3],pos.getY(i)-before[i*3+1],pos.getZ(i)-before[i*3+2]);maxMove=Math.max(maxMove,d);let hand=0;for(let k=0;k<4;k++)if(/^(wrist|finger|metacarpal)/i.test(names[si.getComponent(i,k)]))hand+=sw.getComponent(i,k);
  if(hand>.99&&d>1e-6)handMoved++;if(before[i*3+1]>1.6&&d>.001)headMoved++;}
 assert.equal(handMoved,0,'hands keep their shape so the gloves fit');assert.ok(headMoved>500,'the face is sculpted '+headMoved);assert.ok(maxMove<.08,'no wild moves '+maxMove);
 for(let i=13630;i<pos.count*3/3;i++)if(i<17062)assert.equal(pos.getX(i),before[i*3]);
 assert.ok(!/\/\//.test(HAIR_GLSL),'no line comments in the shader');
});
// LOOK-023 (owner 2026-12-31): no skin shows in the web between the thumb and the hand.
test('LOOK-023 the glove covers the thumb web: its only openings are the fingers, the thumb tip and the strap end',async()=>{
 const bytes=readFileSync(new URL('./public/'+ANATOMY_ASSETS.base.path,import.meta.url));
 const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 let body:T.SkinnedMesh|undefined;scene.traverse(o=>{if(o instanceof T.SkinnedMesh)body=o;});
 const g=gloveGeometry(body!)!,p=g.getAttribute('position'),ix=g.getIndex()!,si=g.getAttribute('skinIndex'),sw=g.getAttribute('skinWeight'),names=body!.skeleton.bones.map(b=>b.name);
 const key=(i:number)=>[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*1e4)).join(','),ids=new Map<string,number>(),vid:number[]=[];for(let i=0;i<p.count;i++){const k=key(i);if(!ids.has(k))ids.set(k,i);vid[i]=ids.get(k)!;}
 const E=new Map<string,number>();for(let k=0;k<ix.count;k+=3){const t=[0,1,2].map(j=>vid[ix.getX(k+j)]);for(let j=0;j<3;j++){const a=t[j],c=t[(j+1)%3],e=a<c?a+'_'+c:c+'_'+a;E.set(e,(E.get(e)||0)+1);}}
 for(const [e,c] of E){if(c!==1)continue;const a=Number(e.split('_')[0]);let best='',bw=0;for(let k=0;k<4;k++){const w=sw.getComponent(a,k);if(w>bw){bw=w;best=names[si.getComponent(a,k)];}}
  assert.match(best,/^(finger[2-5]-1|finger1-2|lowerarm0[12])[LR]$/,'an opening only at the fingers, the thumb tip or the strap end, not at '+best);}
});
// LOOK-024 (owner 2026-12-31): the Mustache fighter keeps its earlier head and moustache; the other styles stay sculpted.
test('LOOK-024 only the Mustache fighter skips the sculpt',()=>{
 assert.deepEqual([...KEEP_EARLIER_LOOK],['mustache']);
 assert.equal(KEEP_EARLIER_LOOK.has('classic'),false);assert.equal(KEEP_EARLIER_LOOK.has('look:mustache:1'),false);
});
// LOOK-025 (owner 2026-12-31): moustaches touch the nose base and stop above the upper lip; beards stop below the lower lip.
test('LOOK-025 no beard or moustache covers the lips, and the moustache meets the nose base',()=>{
 const beards=['STUBBLE','MUSTACHE_STUBBLE','LEAN_GOATEE','TRIMMED_GOATEE','SAMURAI_TUFT','RUGGED_TRIMMED','FULL_GINGER_BEARD','DAGESTANI_CHINSTRAP'];
 for(const beard of beards){const a={id:'look:classic:1',beard} as any;
  for(const y of [1.620,1.625,1.630,1.635])for(const x of [0,.01])assert.equal(beardBlend(a,x,y,.16),0,beard+' covers the lips at '+x+','+y);
  if(!/CHINSTRAP|^STUBBLE|TUFT/.test(beard))assert.ok(beardBlend(a,0,1.648,.16)>.9,beard+' moustache reaches the nose base');
  assert.ok(beardBlend(a,0,1.665,.17)===0,beard+' stays off the nose');}
 assert.ok(lipMask(0,1.628)>.99&&lipMask(0,1.60)===0&&lipMask(.04,1.628)===0);
 assert.ok(beardBlend({id:'look:classic:1',beard:'FULL_GINGER_BEARD'} as any,0,1.60,.15)>.9,'the beard still covers the chin below the lip');
 assert.match(HAIR_GLSL,/float lip=smoothstep\(lb-\.0015,lb\+\.001,p\.y\)/);
 assert.equal(beardBlend({id:'mustache',beard:'MUSTACHE_STUBBLE'} as any,0,1.633,.16),0,'the Mustache fighter has the new moustache, clear of his lip (LOOK-027)');
 assert.ok(beardBlend({id:'mustache',beard:'MUSTACHE_STUBBLE'} as any,0,1.6535,.16)>.9,'his moustache reaches the nose base');
});
// LOOK-026 (owner 2026-12-31): moustaches are thin, touch the nose base, run flat or down at the ends, and leave the whole upper lip clear.
test('LOOK-026 the moustache touches the nose, clears the upper lip and never turns up at the ends',()=>{
 for(const ax of [0,.006,.012,.018,.024]){
  const t=lipTop(ax);assert.equal(moustacheBand(ax,t-.0012),0,'no moustache on the upper lip at '+ax);
  for(const beard of ['MUSTACHE_STUBBLE','FULL_GINGER_BEARD','TRIMMED_GOATEE'])assert.equal(beardBlend({id:'look:boxer:2',beard} as any,ax,t-.0015,.16),0,beard+' clears the upper lip at '+ax);}
 assert.ok(moustacheBand(0,1.6555)>.9&&moustacheBand(.008,1.654)>.9,'the moustache reaches the nose base');
 // the band's lowest covered height never rises with distance from the middle
 const low=(ax:number)=>{for(let y=1.625;y<1.66;y+=.0002)if(moustacheBand(ax,y)>.5)return y;return 9;};
 let prev=9;for(const ax of [0,.006,.012,.018,.022]){const l=low(ax);assert.ok(l<=prev+1e-9,'ends do not turn up at '+ax);prev=l;}
 const high=(ax:number)=>{for(let y=1.66;y>1.62;y-=.0002)if(moustacheBand(ax,y)>.5)return y;return 0;};
 assert.ok(high(.022)<high(0),'the top edge comes down at the sides');
 assert.ok(high(0)-low(0)<.012,'the moustache is thin');
});
// BUILD-001..005 (owner 2026-12-31): every fighter's look can be rebuilt from every look in the game; King is the default fighter.
import * as Look from './custom-look';
import {presetLook,lookBase} from './style-looks';
import {SKIN_TONES} from './looks';
test('BUILD-001 a built look lives in its fighter id, keeps the fighter it came from, parts that only go together stay together and Random draws every part',()=>{
 // Change one thing on King: only that part differs, and it still fights as Hadxian.
 const king=presetLook('hadxian')!,mohawk=Look.withPart(king,'hair','MOHAWK'),id=Look.lookToId(mohawk);
 assert.ok(Look.isCustomLookId(id));assert.deepEqual(Look.idToLook(id),mohawk);assert.ok(!Look.sameLook(mohawk,king));assert.ok(Look.sameLook(Look.withPart(mohawk,'hair','own'),king));
 assert.equal(skinById(id).style,'MOHAWK');assert.equal(skinById(id).custom?.body,'king');assert.equal(skinById(id).label,'Hadxian King · Balanced MMA · customized');assert.equal(baseStyle(id),'hadxian','a look never changes how the fighter fights');
 // A style's own look as parts; an edited Boxer still fights as a Boxer.
 const boxer=presetLook('boxer')!;assert.equal(boxer.body,'boxer');assert.equal(boxer.seed,0);assert.equal(boxer.gear,'boxing');assert.equal(boxer.hair,SKINS.find(x=>x.id==='boxer')!.style);
 const blond=Look.withPart(boxer,'hairColour',0xd2b67a);assert.equal(baseStyle(Look.lookToId(blond)),'boxer');assert.equal(skinById(Look.lookToId(blond)).label,'Boxer · customized');
 assert.equal(lookBase('look:wrestler:abc'),'wrestler');assert.equal(lookBase('random'),null);assert.equal(presetLook('look:wrestler:abc')!.body,'wrestler');
 // Photo skin needs King's body; his photographed beard and shorts need photo skin.
 const onBoxer=Look.withPart(king,'body','boxer');assert.notEqual(onBoxer.skin,'photo');assert.equal(onBoxer.beard,Look.KING_BEARD);assert.equal(onBoxer.gear,'mma');assert.equal(onBoxer.shorts,Look.KING_SHORTS);
 // Bad ids decode to nothing.
 for(const bad of ['you:1.hadxian.evil.0.p.o.o.o.2a1a10.o.e4ded4.e9e5dc.o.-.-','you:1.nobody.king.0.p.o.o.o.2a1a10.o.e4ded4.e9e5dc.o.-.-','you:1.hadxian.king.0.p.99.o.o.2a1a10.o.e4ded4.e9e5dc.o.-.-','you:1.king','look:boxer:1','hadxian'])assert.equal(Look.idToLook(bad),null,bad);
 // Random: every look is valid, decodes to itself, and the draws cover every body, haircut, beard and outfit.
 let a=11;const rnd=()=>{a=(a*16807)%2147483647;return a/2147483647;};const seen={body:new Set(),hair:new Set(),beard:new Set(),gear:new Set()} as Record<string,Set<unknown>>;
 for(let k=0;k<600;k++){const l=Look.randomFighterLook(rnd,'bjj'),i=Look.lookToId(l);assert.ok(i.length<=140);assert.deepEqual(Look.idToLook(i),Look.normaliseLook(l));assert.equal(l.base,'bjj');for(const p of Object.keys(seen))seen[p].add(l[p as keyof Look.FighterLook]);}
 assert.equal(seen.body.size,11);assert.equal(seen.hair.size,Look.HAIRCUTS.length+1);assert.ok(seen.beard.size>=Look.BEARD_STYLES.length);assert.equal(seen.gear.size,Look.GEARS.length+1);
 // The builder's steps offer King's own parts only where they apply.
 const steps=Look.lookSteps(king);assert.deepEqual(steps.map(s=>s.key),['body','skin','hair','hairColour','beard','eye','gear','shorts','trim','glove','wraps','shoes']);
 assert.equal(steps[0].options.length,11);assert.ok(steps[1].options.some(o=>o.value==='photo'));
 const noPhoto=Look.lookSteps(Look.withPart(king,'skin',SKIN_TONES[3]));assert.ok(!noPhoto[4].options.some(o=>o.value==='own'));assert.ok(!noPhoto[6].options.some(o=>o.value==='own'));
});
test('BUILD-001 edited looks are saved on this device per fighter, play wherever that fighter is picked and Default puts the fighter back',()=>{
 const m=new Map<string,string>(),s={getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>{m.set(k,v);},removeItem:(k:string)=>{m.delete(k);}};
 assert.deepEqual(Look.loadOverrides(s),{});
 const king=Look.withPart(presetLook('hadxian')!,'beard','STUBBLE'),wrestler=Look.withPart(presetLook('wrestler')!,'gear','rashguard');
 Look.saveOverride(king,presetLook('hadxian'),s);const o=Look.saveOverride(wrestler,presetLook('wrestler'),s);
 assert.equal(Look.effectiveId('hadxian',o),Look.lookToId(king));assert.equal(Look.effectiveId('wrestler',o),Look.lookToId(wrestler));assert.equal(Look.effectiveId('boxer',o),'boxer');assert.equal(Look.effectiveId('random',o),'random');assert.equal(Look.effectiveId('toString',o),'toString');
 assert.deepEqual(Look.loadOverrides(s),o);
 // Picked fighters play their edited look; random opponents keep their own variety.
 const ids=resolveLineup(['hadxian','wrestler',RANDOM],[...STYLE_IDS]).map(id=>Look.effectiveId(id,o));assert.equal(ids[0],Look.lookToId(king));assert.equal(ids[1],Look.lookToId(wrestler));assert.ok(parseLook(ids[2]));
 // Saving a fighter's own look, or Default, clears its edit.
 assert.deepEqual(Object.keys(Look.saveOverride(presetLook('wrestler')!,presetLook('wrestler'),s)),['hadxian']);
 assert.deepEqual(Look.resetOverride('hadxian',s),{});assert.equal(m.has(Look.LOOK_KEY),false);
 assert.notEqual(Look.LOOK_KEY,Look.SKILL_SET_KEY);assert.notEqual(Look.LOOK_KEY,'tttc-player-profile-v1');
 m.set(Look.LOOK_KEY,'{"v":1,"looks":{"boxer":"you:1.junk","hadxian":"'+Look.lookToId(Look.withPart(presetLook('boxer')!,'hair','CREW'))+'"}}');assert.deepEqual(Look.loadOverrides(s),{},'broken or mismatched saves are ignored');
});
test('BUILD-002 a built fighter takes its body from the sculpt or a style and its hair, beard and outfit masks from Model A',async()=>{
 const {ANATOMY_ASSETS:A,calibrateAnatomy:cal}=await import('./anatomy-rig');const {deriveCustomAnatomy}=await import('./custom-fighter');
 const rd=(p:string)=>{const b=readFileSync(new URL('./public/'+p,import.meta.url));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);};
 await loadSculpt(async p=>rd(p),async p=>new TextDecoder().decode(rd(p)));
 const bb=readFileSync(new URL('./public/'+A.base.path,import.meta.url)),{scene:baseScene}=await new GLTFLoader().parseAsync(bb.buffer.slice(bb.byteOffset,bb.byteOffset+bb.byteLength),'');
 // The sculpt's atlas images are left out (no image decoder here), as in SCULPT-001.
 const raw=readFileSync(new URL('./public/'+A.king.path,import.meta.url)),jl=raw.readUInt32LE(12),gj=JSON.parse(raw.subarray(20,20+jl).toString());
 delete gj.images;delete gj.textures;delete gj.samplers;for(const m of gj.materials??[])delete m.pbrMetallicRoughness?.baseColorTexture;
 let js=Buffer.from(JSON.stringify(gj));while(js.length%4)js=Buffer.concat([js,Buffer.from(' ')]);const bin=raw.subarray(20+jl),head=Buffer.alloc(20);
 head.writeUInt32LE(0x46546C67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(20+js.length+bin.length,8);head.writeUInt32LE(js.length,12);head.writeUInt32LE(0x4E4F534A,16);
 const data=Buffer.concat([head,js,bin]);const {scene:kingScene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');kingScene.userData.kingSculpt=true;
 const base={root:baseScene,cal:cal(baseScene),identity:'Model A · Athletic base',modelHash:'base'},king={root:kingScene,cal:cal(kingScene),identity:'Model A · Hadxian',modelHash:'king'};
 const body=(r:T.Object3D)=>{let m:any=null;r.traverse((n:any)=>{if(n.isSkinnedMesh&&n.geometry.getAttribute('color'))m=n;});return m as T.SkinnedMesh;};
 const kb=body(kingScene).geometry,bg=body(baseScene).geometry;
 // King with a mohawk on photo skin: his own body and bones, Model A's rest positions for the masks, the photo under it.
 const mohawk=Look.lookToId(Look.withPart(presetLook('hadxian')!,'hair','MOHAWK'));const t1=deriveCustomAnatomy(base,king,skinById(mohawk) as any,0),m1=body(t1.root),g1=m1.geometry;
 assert.equal(t1.identity,'Model A · Hadxian · built');assert.equal(t1.cal,king.cal);assert.equal(t1.root.userData.kingShape,true);assert.ok(!t1.root.userData.kingSculpt);
 assert.equal(g1.getAttribute('position').count,ANATOMY_BODY_VERTICES,'the braids go with a drawn haircut');
 const foot=Array.from({length:ANATOMY_BODY_VERTICES},(_,i)=>i).find(i=>bg.getAttribute('position').getY(i)<.05)!;
 assert.ok(Math.abs(g1.getAttribute('position').getY(foot)-kb.getAttribute('position').getY(foot))<1e-6,'his sculpted body');
 assert.ok(Math.abs(g1.getAttribute('aRest').getY(foot)-bg.getAttribute('position').getY(foot))<1e-6,'masks read Model A');
 const kingHead=t1.root.getObjectByName('head')!.getWorldPosition(new T.Vector3()).y,baseHead=baseScene.getObjectByName('head')!.getWorldPosition(new T.Vector3()).y;
 assert.ok(Math.abs(kingHead-kingScene.getObjectByName('head')!.getWorldPosition(new T.Vector3()).y)<1e-6&&Math.abs(kingHead-baseHead)>.005,'his own bones');
 assert.ok(g1.getAttribute('aKingAtlas'),'photo skin paints from his atlas');const u=(m1.material as T.Material).userData.photo;assert.equal(u.uCoverHair.value,1);assert.equal(u.uCoverBeard.value,0);
 assert.ok(Array.from(g1.getAttribute('aKind').array as Float32Array).every(v=>v===0),'his own shorts: the outfit program draws nothing');
 assert.equal(body(t1.root).parent!.children.filter((c:any)=>c.isSkinnedMesh).length,1,'the front shorts panel is drawn from the body');
 // King's braids kept, tinted, on a drawn skin tone and outfit.
 const braided=Look.withPart(Look.withPart(Look.withPart(presetLook('hadxian')!,'skin',SKIN_TONES[2]),'hairColour',0xd2b67a),'gear','thai');const t2=deriveCustomAnatomy(base,king,skinById(Look.lookToId(braided)) as any,0),g2=body(t2.root).geometry;
 assert.equal(g2.getAttribute('position').count,ANATOMY_TOTAL_VERTICES);assert.ok(Array.from(g2.index!.array).some(v=>v>=ANATOMY_BODY_VERTICES),'braid triangles kept');
 for(const k of ['aRest','aZone','aZone2','aKind','color'])assert.equal(g2.getAttribute(k).count,ANATOMY_TOTAL_VERTICES,k);
 const c2=g2.getAttribute('color');assert.ok(c2.getX(ANATOMY_BODY_VERTICES+5)>c2.getZ(ANATOMY_BODY_VERTICES+5),'braids take the blond tint');assert.equal(g2.getAttribute('aKingAtlas'),undefined);
 assert.equal((body(t2.root).material as T.Material).userData.outfitParams.gear,GEAR_CODE.thai);
 // A style body: Model A's bones, that style's sculpted face for the seed, the opponent's calibration.
 const wl=Look.withPart(Look.withPart(presetLook('hadxian')!,'body','wrestler'),'seed',42),t3=deriveCustomAnatomy(base,king,skinById(Look.lookToId(wl)) as any,0),g3=body(t3.root).geometry;
 assert.equal(t3.identity,'Model A · built look');assert.equal(t3.cal,base.cal);
 let moved=0;for(let i=0;i<ANATOMY_BODY_VERTICES;i+=37)if(Math.abs(g3.getAttribute('position').getX(i)-bg.getAttribute('position').getX(i))>.002)moved++;assert.ok(moved>20,'sculpted for the style');
 // Without the sculpt template King's body falls back to Model A.
 assert.equal(deriveCustomAnatomy(base,null,skinById(mohawk) as any,0).identity,'Model A · built look');
 // Played: the sculpt body on his own proportions with the gloves picked for it.
 const gl=Look.withPart(Look.withPart(presetLook('hadxian')!,'beard','STUBBLE'),'glove',0x24459c),t4=deriveCustomAnatomy(base,king,skinById(Look.lookToId(gl)) as any,0);
 assert.deepEqual(gloveColors(t4,'likeness'),{glove:0x24459c,strap:Look.KING_SHORTS},'picked gloves with a strap in the shorts colour');
 const l=createCrowd(new T.Scene(),1,'classic','classic',['classic'],'idle');try{for(let i=0;i<10;i++)l.step();l.sync();const f=l.avatarFighters()[0];const entry=attachAvatar(f,t4,'likeness');try{
  let built=0;f.meshGroup.traverse((n:any)=>{if(n.isSkinnedMesh&&n.material?.userData?.photo)built++;});assert.equal(built,1);assert.ok(f.tttcSkeleton,'plays on the skeleton');
 }finally{entry.dispose();}}finally{l.dispose();}
});
// NAME-004 (owner 2026-12-31): online play shows names to others, so offensive names are refused; taken names are fine.
import {isOffensiveName,OFFENSIVE_NAME_MESSAGE} from './player-profile';
test('NAME-004 offensive names are refused, also spaced out, joined, stretched or with look-alike symbols, while real names pass',()=>{
 for(const n of ['fuckface','fuck face','F u c k','fvck','Sh1t','$hit','fuuuuck','cunt','n1gga','dickhead','dick head','Dick','Asshole','biiitch','f.a.g.g.o.t','motherfucker','Hitler','rape','cum'])assert.ok(isOffensiveName(n),n);
 for(const n of ['Hadxian','King','The Almighty','Dickson','Cockburn','Cassandra','Classic','Nigel','Niger','Draper','Scunthorpe','Bass','Shiitake','Titan','Cumberbatch','Matsushita','Hancock','Therapist','Analise','Nazir','Pedro','Raccoon','Ho'])assert.ok(!isOffensiveName(n),n);
 assert.deepEqual(cleanProfile({first:'Fuck',last:'',fight:''}).errors,[OFFENSIVE_NAME_MESSAGE]);assert.deepEqual(cleanProfile({first:'Max',last:'Power',fight:'f u c k face'}).errors,[OFFENSIVE_NAME_MESSAGE]);
 // The same name twice is fine: names need not be unique.
 assert.deepEqual(cleanProfile(DEFAULT_PROFILE).errors,[]);
});
// NAMES-001 (owner 2026-12-31): every fighter is named by how it fights, without look words.
test('NAMES-001 every fighter in the picker is named by its fighting style, with no look words',()=>{
 assert.deepEqual([HADXIAN_SKIN,...SKINS].map(s=>s.label),['Hadxian King · Balanced MMA','MMA all-rounder','Boxer','Muay Thai clinch striker','Kickboxer · outside striker','BJJ grappler','Wrestler','Counter striker','Pressure boxer','Control grappler','Counter grappler']);
 for(const s of SKINS)assert.ok(!/topknot|undercut|chinstrap|mustache|moustache/i.test(s.label),s.label);
});
// CURRENT-001 (owner 2027-01-01): tapping another face and back to Hadxian King shows him exactly as he plays.
test('CURRENT-001 picking Hadxian King again in Customize brings back his own sculpt, photo skin, beard and shorts',()=>{
 const king=presetLook('hadxian')!;
 for(const other of ['boxer','wrestler','classic']){const away=Look.withPart(king,'body',other);assert.ok(!Look.sameLook(away,king));assert.ok(Look.sameLook(Look.withPart(away,'body','king'),king),other);}
 // A part changed on purpose stays: a mohawk survives the trip.
 const mohawk=Look.withPart(king,'hair','MOHAWK'),back=Look.withPart(Look.withPart(mohawk,'body','bjj'),'body','king');assert.equal(back.hair,'MOHAWK');assert.equal(back.skin,'photo');
});
