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
