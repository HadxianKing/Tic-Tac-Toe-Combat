// Exports the live web fighter's physics bodies and joints (vendor RagdollFighter,
// cannon-es) as JSON for the Unreal Chaos fighter. Run from simulator/:
//   npx tsx ../unreal/tools/export-ragdoll.mts
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import * as CANNON from 'cannon-es';
import {RagdollFighter} from '../../simulator/vendor/rfc/src/fighter/RagdollFighter.js';
const world=new CANNON.World({gravity:new CANNON.Vec3(0,-9.81,0)});
const f:any=new (RagdollFighter as any)(new T.Group(),world,{name:'Red',isPlayer:true,corner:'RED',startX:0,startZ:0});
const v=(x:any)=>[x.x,x.y,x.z];
const name=(b:any)=>b.partName;
const bodies=f.bodies.map((b:any)=>({name:name(b),mass:b.mass,position:v(b.position),quaternion:[b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w],
 linearDamping:b.linearDamping,angularDamping:b.angularDamping,material:b.material?.name??null,
 shapes:b.shapes.map((s:any,i:number)=>({type:s.type===CANNON.Shape.types.BOX?'box':s.type===CANNON.Shape.types.SPHERE?'sphere':String(s.type),halfExtents:s.halfExtents?v(s.halfExtents):undefined,radius:s.radius,offset:v(b.shapeOffsets[i]),orientation:[b.shapeOrientations[i].x,b.shapeOrientations[i].y,b.shapeOrientations[i].z,b.shapeOrientations[i].w]}))}));
const joints=world.constraints.map((c:any)=>({type:c instanceof CANNON.ConeTwistConstraint?'coneTwist':c instanceof CANNON.HingeConstraint?'hinge':c.constructor.name,
 a:name(c.bodyA),b:name(c.bodyB),pivotA:v(c.pivotA),pivotB:v(c.pivotB),axisA:c.axisA?v(c.axisA):undefined,axisB:c.axisB?v(c.axisB):undefined,
 angle:c.angle,twistAngle:c.twistAngle,collideConnected:c.collideConnected,maxForce:c.equations?.[0]?.maxForce}));
const contacts=world.contactmaterials.map((m:any)=>({a:m.materials[0]?.name,b:m.materials[1]?.name,friction:m.friction,restitution:m.restitution}));
writeFileSync(new URL('../TTTCombat/Content/Data/ragdoll.json',import.meta.url),JSON.stringify({source:'simulator/vendor/rfc RagdollFighter (MIT), as built by the web game',bodies,joints,contacts,
 fighter:{massMultiplier:f.massMultiplier,weightScale:f.weightScale}},null,1)+'\n');
console.log(bodies.length,'bodies',joints.length,'joints',contacts.length,'contact materials');
