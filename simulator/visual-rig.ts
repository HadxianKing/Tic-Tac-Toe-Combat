import * as T from 'three';

// Native skin frames: +Y runs from wrist to middle knuckle, +Z is the
// anatomical back of the hand, not the source character's body-forward axis.
export function handFrame(wrist:T.Vector3,middle:T.Vector3,index:T.Vector3|undefined,pinky:T.Vector3|undefined,side:string,fallback:T.Vector3){
 const y=middle.clone().sub(wrist).normalize();
 const z=index&&pinky?new T.Vector3().crossVectors(y,pinky.clone().sub(index)).multiplyScalar(side==='left'?1:-1):fallback.clone();
 z.addScaledVector(y,-z.dot(y)).normalize();
 if(z.lengthSq()<.9)z.copy(fallback).addScaledVector(y,-fallback.dot(y)).normalize();
 if(z.lengthSq()<.9)z.set(0,1,0).addScaledVector(y,-y.y).normalize();
 const x=new T.Vector3().crossVectors(y,z).normalize();z.crossVectors(x,y).normalize();
 return {x,y,z};
}

// Capture a relaxed, closed hand in the calibration only. The original
// rest transforms and inverse bind matrices remain untouched.
export function curlDigits(root:T.Group,chains:T.Bone[][],dorsal:T.Vector3,angles:number[]){
 const originals=new Map<T.Bone,T.Quaternion>();
 for(const chain of chains)for(let i=0;i<chain.length-1;i++){
  const b=chain[i],child=chain[i+1],joint=b.getWorldPosition(new T.Vector3()),tip=child.getWorldPosition(new T.Vector3());
  // Use the original joint-plane axis, transported by already curled parents.
  const axis=new T.Vector3().crossVectors(tip.sub(joint).normalize(),dorsal.clone().negate());
  if(axis.lengthSq()<.01)continue;
  axis.normalize();const parentQ=b.parent!.getWorldQuaternion(new T.Quaternion()).invert();
  originals.set(b,b.quaternion.clone());
  b.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis.applyQuaternion(parentQ),angles[Math.min(i,angles.length-1)]));
  root.updateMatrixWorld(true);
 }
 return ()=>{for(const [b,q] of originals)b.quaternion.copy(q);root.updateMatrixWorld(true);};
}

// Combat glove centers and wrist targets are not equivalent across every
// motion. Derive the visual wrist from the actual forearm endpoint, retain
// the glove's twist, and remove implausible lateral wrist flexion.
export function alignedVisualHand(forearm:T.Vector3,forearmQ:T.Quaternion,gloveQ:T.Quaternion,halfLength:number,wristOffset:number){
 const y=new T.Vector3(0,-1,0).applyQuaternion(forearmQ).normalize();
 const z=new T.Vector3(0,0,1).applyQuaternion(gloveQ);z.addScaledVector(y,-z.dot(y));
 if(z.lengthSq()<.01){z.set(1,0,0).applyQuaternion(forearmQ);z.addScaledVector(y,-z.dot(y));}
 z.normalize();const x=new T.Vector3().crossVectors(y,z).normalize();z.crossVectors(x,y).normalize();
 const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
 return {p:forearm.clone().addScaledVector(y,halfLength+wristOffset),q,wrist:forearm.clone().addScaledVector(y,halfLength)};
}

// A chest-driven shoulder helper must follow the humeral head when the
// shoulder girdle moves. Preserve the chest anchor nearest the sternum,
// distribute the motion along the clavicle, and rotate the helper towards the
// actual upper-arm joint without changing the combat shoulder or elbow.
export type GirdleBinding={arm:string,reference:[number,number,number],helpers:{bone:string,weight:number}[]};
export function followShoulderGirdle(targets:T.Matrix4[],indices:Map<string,number>,chest:T.Matrix4,binding:GirdleBinding){
 const armIndex=indices.get(binding.arm);if(armIndex===undefined)return;
 const arm=new T.Vector3().setFromMatrixPosition(targets[armIndex]),reference=new T.Vector3().fromArray(binding.reference).applyMatrix4(chest),delta=arm.clone().sub(reference);
 // Large separation means an unusual ragdoll or grapple pose. Prevent extreme
 // skin expansion while remaining continuous and preserving attachment.
 if(delta.length()>.18)delta.setLength(.18);
 for(const h of binding.helpers){
  const i=indices.get(h.bone);if(i===undefined)continue;
  const m=targets[i],origin=new T.Vector3().setFromMatrixPosition(m),end=origin.clone().addScaledVector(delta,h.weight);
  const old=reference.clone().sub(origin),next=arm.clone().sub(end);
  if(old.lengthSq()>1e-5&&next.lengthSq()>1e-5){
   const q=new T.Quaternion().setFromUnitVectors(old.normalize(),next.normalize());
   const angle=2*Math.acos(T.MathUtils.clamp(q.w,-1,1)),amount=angle>.65?.65/angle:1;
   m.premultiply(new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().slerp(q,amount*.75)));
  }
  m.setPosition(end);
 }
}

// Use body-forward as the anatomical upper-arm roll reference so that flexed
// elbows do not twist the entire biceps skin towards the floor. This changes
// only twist about the long axis, leaving the physical joint endpoints intact.
export function relaxedUpperArmTwist(rotation:T.Quaternion,chestRotation:T.Quaternion){
 const y=new T.Vector3(0,1,0).applyQuaternion(rotation).normalize();
 const x=new T.Vector3(1,0,0).applyQuaternion(chestRotation);x.addScaledVector(y,-x.dot(y));
 const n=x.length();if(n<.15)return rotation.clone();
 x.multiplyScalar(1/n);const z=new T.Vector3().crossVectors(x,y).normalize();x.crossVectors(y,z).normalize();
 const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
 return rotation.clone().slerp(q,.52*Math.min(1,n/.5));
}
