import {RIG_LENGTHS,CANONICAL_BODY_PARTS,RIG_SIDES} from './rig-schema';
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

// Full-body preview adapter. Source world positions and optional world orientations
// are mapped into the same canonical physical dimensions used by normal play.
// Not a contact solver: paired constraints, planted feet, joint limits and combat approval remain separate.
export type OrientationFrame=Record<string,T.Quaternion>;
export function mapImportedFullBody(base:BodyPose,frame:JointFrame,rest:JointFrame,forward:T.Vector3,weight=1,orient?:OrientationFrame,restOrient?:OrientationFrame):BodyPose|null{
 const finite=(v:T.Vector3|undefined)=>!!v&&[v.x,v.y,v.z].every(Number.isFinite);
 if(REQUIRED_HUMANOID.some(k=>!finite(frame[k])||!finite(rest[k]))||Object.values(CANONICAL_BODY_PARTS).some(k=>!base[k]))return null;
 const F=forward.clone().setY(0).normalize(),sr=rest.rightUpperLeg.clone().sub(rest.leftUpperLeg).setY(0).normalize();
 if(F.lengthSq()<.5||sr.lengthSq()<.5)return null;
 const R=new T.Vector3(-F.z,0,F.x),sf=new T.Vector3().crossVectors(UP,sr);
 const sourceBasis=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(sf,UP,sr));
 const destBasis=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(F,UP,R));
 const basis=destBasis.multiply(sourceBasis.invert()),inv=basis.clone().invert();
 const map=(v:T.Vector3)=>v.clone().applyQuaternion(basis);
 const w=T.MathUtils.clamp(weight,0,1),p:BodyPose=Object.fromEntries(Object.entries(base).map(([k,v])=>[k,{p:v.p.clone(),q:v.q.clone()}]));
 if(w===0)return p;
 const delta=(k:string)=>{const a=orient?.[k],b=restOrient?.[k];if(!a||!b||![a.x,a.y,a.z,a.w,b.x,b.y,b.z,b.w].every(Number.isFinite))return new T.Quaternion();return new T.Quaternion().slerp(basis.clone().multiply(a.clone().multiply(b.clone().invert())).multiply(inv).normalize(),w);};
 const sourceScale=base.head.p.distanceTo(base.pelvis.p)/Math.max(.1,rest.head.distanceTo(rest.hips));
 // Preview root travel is bounded; combat locomotion retains authority over world position.
 const root=map(frame.hips.clone().sub(rest.hips)).multiplyScalar(sourceScale*w);root.x=T.MathUtils.clamp(root.x,-.6,.6);root.z=T.MathUtils.clamp(root.z,-.6,.6);root.y=T.MathUtils.clamp(root.y,-.45,.55);
 p.pelvis.p.add(root);p.pelvis.q.premultiply(delta('hips'));
 function segment(a:string,b:string,fallback:T.Vector3){if(!finite(frame[a])||!finite(frame[b]))return fallback.clone().normalize();const v=map(frame[b].clone().sub(frame[a]));return v.lengthSq()>1e-8?v.normalize():fallback.clone().normalize();}
 function blendDir(old:T.Vector3,goal:T.Vector3){const a=old.clone().normalize(),v=a.clone().lerp(goal,w);return v.lengthSq()>1e-8?v.normalize():goal.clone();}
 function torso(part:string,parent:string,sa:string,sb:string,rot:string){const v=base[part].p.clone().sub(base[parent].p);p[part].p.copy(p[parent].p).addScaledVector(blendDir(v,segment(sa,sb,v)),v.length());p[part].q.premultiply(delta(rot));}
 torso('abdomen','pelvis','hips',finite(frame.spine)?'spine':'chest','spine');
 torso('chest','abdomen',finite(frame.spine)?'spine':'hips','chest','chest');
 torso('neck','chest','chest',finite(frame.neck)?'neck':'head','neck');
 torso('head','neck',finite(frame.neck)?'neck':'chest','head','head');
 for(const side of RIG_SIDES){
  for(const leg of [false,true]){
   const [l1,l2]=leg?RIG_LENGTHS.cannon.slice(2):RIG_LENGTHS.cannon.slice(0,2);
   const a=side+(leg?'Thigh':'UpperArm'),b=side+(leg?'Shin':'Forearm'),e=side+(leg?'Foot':'Glove'),sa=side+(leg?'UpperLeg':'UpperArm'),sb=side+(leg?'LowerLeg':'LowerArm'),se=side+(leg?'Foot':'Hand'),parent=leg?'pelvis':'chest';
   const oldRoot=base[a].p.clone().add(new T.Vector3(0,l1/2,0).applyQuaternion(base[a].q)),oldMid=base[a].p.clone().add(new T.Vector3(0,-l1/2,0).applyQuaternion(base[a].q)),oldEnd=base[b].p.clone().add(new T.Vector3(0,-l2/2,0).applyQuaternion(base[b].q));
   const offset=oldRoot.clone().sub(base[parent].p).applyQuaternion(delta(leg?'hips':'chest'));
   // Optional clavicle movement is represented by the source shoulder offset.
   if(!leg&&finite(frame[sa])&&finite(rest[sa])){const shift=map(frame[sa].clone().sub(frame.chest).sub(rest[sa].clone().sub(rest.chest))).multiplyScalar(sourceScale*w);if(shift.length()>.08)shift.setLength(.08);offset.add(shift);}
   const anchor=p[parent].p.clone().add(offset),mid=anchor.clone().addScaledVector(blendDir(oldMid.clone().sub(oldRoot),segment(sa,sb,oldMid.clone().sub(oldRoot))),l1),end=mid.clone().addScaledVector(blendDir(oldEnd.clone().sub(oldMid),segment(sb,se,oldEnd.clone().sub(oldMid))),l2);
   const hintA=new T.Vector3(1,0,0).applyQuaternion(base[a].q).applyQuaternion(delta(sa)),hintB=new T.Vector3(1,0,0).applyQuaternion(base[b].q).applyQuaternion(delta(sb));
   p[a]={p:anchor.clone().lerp(mid,.5),q:safeLimbQuat(anchor,mid,hintA,UP)};p[b]={p:mid.clone().lerp(end,.5),q:safeLimbQuat(mid,end,hintB,UP)};
   p[e].p.copy(end).add(base[e].p.clone().sub(oldEnd).applyQuaternion(delta(se)));p[e].q.premultiply(delta(se));
  }
 }
 // Floor correction is preview-only, not a claim of planted-foot IK.
 const floor=Math.min(p.leftFoot.p.y,p.rightFoot.p.y);
 if(floor<.055)for(const v of Object.values(p))v.p.y+=.055-floor;
 return Object.values(p).every(v=>finite(v.p)&&[v.q.x,v.q.y,v.q.z,v.q.w].every(Number.isFinite))?p:null;
}
export function canonicalPosePoints(p:BodyPose):JointFrame{
 const out:JointFrame={};
 for(const [bone,part] of Object.entries(CANONICAL_BODY_PARTS)){
  const v=p[part];if(!v)continue;
  const length=/UpperArm$/.test(bone)?RIG_LENGTHS.cannon[0]:/LowerArm$/.test(bone)?RIG_LENGTHS.cannon[1]:/UpperLeg$/.test(bone)?RIG_LENGTHS.cannon[2]:/LowerLeg$/.test(bone)?RIG_LENGTHS.cannon[3]:0;
  out[bone]=v.p.clone().add(new T.Vector3(0,length/2,0).applyQuaternion(v.q));
 }return out;
}
