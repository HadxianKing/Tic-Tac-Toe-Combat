// TTTC original integration. Vendor files remain unchanged.
import * as T from 'three';
import * as C from 'cannon-es';
import RAPIER from '@dimforge/rapier3d-compat';
import * as Y from 'yuka';
import { RagdollFighter } from './vendor/rfc/src/fighter/RagdollFighter.js';
import { FighterAI } from './vendor/rfc/src/ai/FighterAI.js';
import { RigSimulation, initPhysics, STEP } from './vendor/stick-steel/lib/rig/physics';
const YUKA = (Y as any).Vehicle ? Y : (Y as any).default;
export const DT=1/120;
export const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
export type Input={x:number,z:number};
export type Opponent='idle'|'seek'|'vendor';
export function boundedInput(x:number,z:number):Input{
  if(!Number.isFinite(x)||!Number.isFinite(z))return {x:0,z:0};
  const d=Math.max(1,Math.hypot(x,z));return {x:x/d,z:z/d};
}
// Map semantic player input to a horizontal opponent-relative movement objective.
export function relativeInput(input:Input,player:T.Vector3,opponent:T.Vector3):Input{
 const p=boundedInput(input.x,input.z);
 let fx=opponent.x-player.x,fz=opponent.z-player.z;
 const d=Math.hypot(fx,fz);if(d<1e-5){fx=1;fz=0;}else{fx/=d;fz/=d;}
 return boundedInput(-p.z*fx-p.x*fz,-p.z*fz+p.x*fx);
}
export function seekInput(from:T.Vector3,to:T.Vector3):Input{
  if(from.distanceTo(to)<1.3)return {x:0,z:0};
  const v=new YUKA.Vehicle();v.maxSpeed=1;
  v.position.set(from.x,0,from.z);
  const target=new YUKA.Vector3(to.x,0,to.z);
  const force=new YUKA.Vector3();
  new YUKA.SeekBehavior(target).calculate(v,force);
  return boundedInput(force.x,force.z);
}
const vec=(p:any)=>new T.Vector3(p.x,p.y,p.z);
export async function createLab(engine:'cannon'|'rapier',scene=new T.Scene()){
  const root=new T.Group();scene.add(root);
  let world:any, events:any, fighters:any[], ai:any, meshes:any[][]=[];
  let ticks=0,collisionStarts=0,elapsedMs=0;
  const fixed=engine==='cannon'?1/60:STEP;
  if(engine==='cannon'){
    world=new C.World({gravity:new C.Vec3(0,-9.81,0)});
    world.solver.iterations=24;world.solver.tolerance=.0001;
    const ground=new C.Body({mass:0,shape:new C.Box(new C.Vec3(6,.1,6)),position:new C.Vec3(0,-.1,0),collisionFilterGroup:1,collisionFilterMask:6});
    world.addBody(ground);
    fighters=[new RagdollFighter(root,world,{name:'Red',isPlayer:true,corner:'RED',startX:-1.35,startZ:0,pantsColor:0xb74b45,shortsColor:0xb74b45}),
      new RagdollFighter(root,world,{name:'Blue',isPlayer:false,corner:'BLUE',startX:1.35,startZ:0,pantsColor:0x457bb7,shortsColor:0x457bb7})];
    fighters.forEach((f,i)=>{f.setOpponent(fighters[1-i]);f.setLockTarget(fighters[1-i]);f.reset(i?1.35:-1.35,0);f.updateMeshTransforms();});
    ai=new FighterAI(fighters[1],fighters[0]);
    world.addEventListener('beginContact',()=>collisionStarts++);
  }else{
    await initPhysics();world=new RAPIER.World({x:0,y:-9.81,z:0});world.timestep=STEP;world.numSolverIterations=12;
    events=new RAPIER.EventQueue(true);
    world.createCollider(RAPIER.ColliderDesc.cuboid(6,.1,6).setTranslation(0,-.1,0).setFriction(.85).setCollisionGroups((1<<16)|6));
    fighters=[new RigSimulation({world,events,collisionGroups:(2<<16)|5}),new RigSimulation({world,events,collisionGroups:(4<<16)|3})];
    fighters.forEach((f,i)=>{
      f.origin.set(i?1.35:-1.35,0,0);f.heading=i?-Math.PI/2:Math.PI/2;f.reset();
      meshes[i]=[...f.parts.values()].map((p:any)=>{
        const geometry=p.shape==='head'?new T.SphereGeometry(p.radius,16,12):p.shape==='foot'?new T.BoxGeometry(.144,.12,.29):p.shape==='hand'?new T.BoxGeometry(.075,.09,.11):new T.CapsuleGeometry(p.radius,Math.max(.01,p.length-2*p.radius),4,8);
        const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color:i?0x457bb7:0xb74b45}));root.add(mesh);return {mesh,part:p};
      });
    });
  }
  const position=(i:number)=>vec(engine==='cannon'?fighters[i].pelvis.position:fighters[i].parts.get('pelvis').body.translation());
  function sync(){
    if(engine==='cannon'){fighters.forEach(f=>f.updateMeshTransforms());return;}
    for(const list of meshes)for(const {mesh,part} of list){mesh.position.copy(part.body.translation());mesh.quaternion.copy(part.body.rotation()).multiply(part.visualRotation);}
  }
  function step(input:Input={x:0,z:0},opponent:Opponent='idle',strength=.6){
    const t=performance.now();const p=boundedInput(input.x,input.z);
    const q=opponent==='idle'?{x:0,z:0}:seekInput(position(1),position(0));
    if(engine==='cannon'){
      fighters[0].move(p.x,p.z);
      if(opponent==='vendor')ai.update(fixed);else fighters[1].move(q.x,q.z);
      fighters.forEach(f=>f.planReferencePose(fixed));world.step(fixed);
    }else{
      [p,q].forEach((v,i)=>{const f=fighters[i];f.strength=clamp(strength,.04,1);
        f.origin.x=clamp(f.origin.x+v.x*fixed*.75,-3,3);f.origin.z=clamp(f.origin.z+v.z*fixed*.75,-3,3);f.prepareStep();
      });world.step(events);events.drainCollisionEvents((_a:any,_b:any,started:boolean)=>{if(started)collisionStarts++;});
    }
    ticks++;elapsedMs+=performance.now()-t;
  }
  function release(){fighters.forEach(f=>{if(engine==='cannon')f.setRagdollMode('PASSIVE');else f.ragdoll=true;});}
  function perturb(){const f=fighters[1];if(engine==='cannon'){f.setRagdollMode('ACTIVE');f.pelvis.applyImpulse(new C.Vec3(2,0,0));}else f.parts.get('pelvis').body.applyImpulse({x:2,y:0,z:0},true);}
  function pose(name:'ready'|'guard'|'reach'){if(engine==='rapier')fighters.forEach(f=>f.setPose(name));else fighters.forEach(f=>f.setBlocking(name==='guard'));}
  function metrics(){const heights=fighters.map((_,i)=>position(i).y);
    const bodies=fighters.map(f=>engine==='cannon'?f.bodies.length:f.parts.size);
    const finite=fighters.every(f=>engine==='cannon'?f.bodies.every((b:any)=>[b.position.x,b.position.y,b.position.z].every(Number.isFinite)):[...f.parts.values()].every((p:any)=>{const b=p.body.translation();return [b.x,b.y,b.z].every(Number.isFinite);}));
    return {engine,ticks,simSeconds:ticks*fixed,bodies,heights,finite,collisionStarts,meanStepMs:ticks?elapsedMs/ticks:0,jointError:engine==='rapier'?Math.max(...fighters.map(f=>f.diagnostics().maxJointError)):null};
  }
  function dispose(){if(engine==='cannon')fighters.forEach(f=>f.destroy());else{for(const list of meshes)for(const {mesh} of list){mesh.geometry.dispose();mesh.material.dispose();}events.free();world.free();}scene.remove(root);}
  sync();return {engine,fixed,step,sync,pose,release,perturb,metrics,dispose,position};
}
