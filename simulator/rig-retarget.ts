import * as T from 'three';
import {safeLimbQuat} from './vendor/rfc/src/fighter/kinematics/LimbKinematics.js';
import type {BodyPose} from './recovery';
export const REQUIRED_HUMANOID=['hips','head','chest','leftUpperArm','leftLowerArm','leftHand','rightUpperArm','rightLowerArm','rightHand','leftUpperLeg','leftLowerLeg','leftFoot','rightUpperLeg','rightLowerLeg','rightFoot'] as const;
export const KAYKIT_BONES:Record<string,string>={hips:'hips',spine:'spine',chest:'chest',head:'head',upperarml:'leftUpperArm',lowerarml:'leftLowerArm',handl:'leftHand',upperarmr:'rightUpperArm',lowerarmr:'rightLowerArm',handr:'rightHand',upperlegl:'leftUpperLeg',lowerlegl:'leftLowerLeg',footl:'leftFoot',toesl:'leftToes',upperlegr:'rightUpperLeg',lowerlegr:'rightLowerLeg',footr:'rightFoot',toesr:'rightToes'};
export const canonicalBone=(name:string)=>KAYKIT_BONES[name.toLowerCase().replace(/[._\-]/g,'')]??name;
export function rigAudit(bones:Iterable<string>){const set=new Set(bones);return {missing:REQUIRED_HUMANOID.filter(n=>!set.has(n)),optional:['neck','upperChest','leftShoulder','rightShoulder','leftToes','rightToes'].filter(n=>!set.has(n))};}
export type JointFrame=Record<string,T.Vector3>;
const UP=new T.Vector3(0,1,0);
export function mapImportedArms(base:BodyPose,frame:JointFrame,rest:JointFrame,forward:T.Vector3,weight:number):BodyPose{
 const F=forward.clone().setY(0).normalize(),R=new T.Vector3(-F.z,0,F.x),sr=rest.rightUpperLeg.clone().sub(rest.leftUpperLeg).setY(0).normalize(),sf=new T.Vector3().crossVectors(UP,sr);const map=(v:T.Vector3)=>new T.Vector3().addScaledVector(F,v.dot(sf)).addScaledVector(R,v.dot(sr)).addScaledVector(UP,v.y);
 const pose:BodyPose=Object.fromEntries(Object.entries(base).map(([k,v])=>[k,{p:v.p.clone(),q:v.q.clone()}]));
 for(const side of ['left','right']){const upper=side+'UpperArm',lower=side+'Forearm',hand=side+'Glove',sourceUpper=frame[side+'UpperArm'],sourceLower=frame[side+'LowerArm'],sourceHand=frame[side+'Hand'];if(!sourceUpper||!sourceLower||!sourceHand)continue;const u=pose[upper],oldElbow=u.p.clone().add(new T.Vector3(0,-.175,0).applyQuaternion(u.q)),shoulder=u.p.clone().add(new T.Vector3(0,.175,0).applyQuaternion(u.q)),a=map(sourceLower.clone().sub(sourceUpper)).normalize(),b=map(sourceHand.clone().sub(sourceLower)).normalize();if(a.lengthSq()<.5||b.lengthSq()<.5)continue;const oldA=oldElbow.clone().sub(shoulder).normalize(),oldB=pose[hand].p.clone().sub(oldElbow).normalize(),ad=oldA.lerp(a,weight).normalize(),bd=oldB.lerp(b,weight).normalize(),elbow=shoulder.clone().addScaledVector(ad,.35),end=elbow.clone().addScaledVector(bd,.31);pose[upper]={p:shoulder.clone().lerp(elbow,.5),q:safeLimbQuat(shoulder,elbow,F,UP)};pose[lower]={p:elbow.clone().lerp(end,.5),q:safeLimbQuat(elbow,end,F,UP)};pose[hand].p.copy(end);}
 return pose;
}
