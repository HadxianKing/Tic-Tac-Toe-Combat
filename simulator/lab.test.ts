import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';import {createLab,boundedInput,seekInput,relativeInput} from './core';
test('input bounded and invalid values rejected',()=>{assert.equal(Math.hypot(...Object.values(boundedInput(2,2))).toFixed(6),'1.000000');assert.deepEqual(boundedInput(NaN,1),{x:0,z:0});});
test('actual Yuka seek direction and stop radius',()=>{assert.ok(seekInput(new T.Vector3(-2,0,0),new T.Vector3(2,0,0)).x>0);assert.deepEqual(seekInput(new T.Vector3(),new T.Vector3(.2,0,0)),{x:0,z:0});});
for(const engine of ['cannon','rapier'] as const)test(engine+' headless construction, stepping and perturbation',async()=>{const lab=await createLab(engine);try{const a=lab.metrics();assert.equal(a.bodies.length,2);assert.ok(a.bodies.every(n=>n>=14));for(let i=0;i<120;i++)lab.step({x:0,z:0},'idle');assert.ok(lab.metrics().finite);lab.perturb();for(let i=0;i<60;i++)lab.step({x:0,z:0},'seek');assert.ok(lab.metrics().finite);lab.release();for(let i=0;i<60;i++)lab.step();assert.ok(lab.metrics().finite);assert.equal(lab.metrics().ticks,240);console.log(JSON.stringify(lab.metrics()));}finally{lab.dispose();}});

test('opponent relative movement commands',()=>{const a=new T.Vector3(0,0,0),b=new T.Vector3(2,0,0);assert.deepEqual(relativeInput({x:0,z:-1},a,b),{x:1,z:0});assert.deepEqual(relativeInput({x:0,z:1},a,b),{x:-1,z:0});assert.equal(relativeInput({x:1,z:0},a,b).z,1);assert.equal(relativeInput({x:0,z:-1},b,a).x,-1);});

import {FootPlanner,cameraFit,clampWalk} from './gait';
test('alternating foot targets keep the other foot planted and lift a swing foot',()=>{
 const initial=[new T.Vector3(-.2,.068,0),new T.Vector3(.2,.068,0)];
 const p=new FootPlanner(initial),goal=initial.map(v=>v.clone().add(new T.Vector3(0,0,.22)));
 const next=p.advance(goal,new T.Vector3(0,0,.4),.135);assert.ok(next[p.swinging].y>.12);assert.deepEqual(next[1-p.swinging].toArray(),initial[1-p.swinging].toArray());
 p.advance(goal,new T.Vector3(0,0,.4),.135);assert.equal(p.completed,1);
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
