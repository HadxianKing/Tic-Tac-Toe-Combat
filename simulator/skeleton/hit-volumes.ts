import * as T from 'three';
import {HumanoidRig,alignFrames} from './rig';
import type {SegmentPose} from './drive';

// Physics hit volumes from the skeleton (RIG-SKEL-003). When a motion plays
// on the skeleton itself (a clip, a celebration, a flip), the 17 combat
// blocks are placed from the skeleton so contact follows the body instead of
// the body following the blocks. Offsets match the Build 61 calibration.
const UP=new T.Vector3(0,1,0),FWD=new T.Vector3(1,0,0);
export function segmentsFromSkeleton(rig:HumanoidRig):SegmentPose{
 const J=(n:string)=>rig.get(n),P=(n:string)=>rig.position[J(n)],W=(n:string)=>rig.world[J(n)];
 const scaled=(n:string,v:T.Vector3)=>v.clone().applyMatrix3(rig.joints[J(n)].scale).applyQuaternion(W(n));
 const out:SegmentPose={};
 const hipsCenter=rig.joints[0].restPos.clone().sub(rig.joints[J('leftUpperLeg')].restPos.clone().lerp(rig.joints[J('rightUpperLeg')].restPos,.5).add(new T.Vector3(0,.06,0)));
 out.pelvis={p:P('hips').clone().sub(hipsCenter.applyQuaternion(W('hips'))),q:W('hips').clone()};
 out.abdomen={p:P('chest1').clone().add(scaled('chest1',new T.Vector3(.025,0,0))),q:W('spine1').clone()};
 out.chest={p:P('upperChest').clone().add(scaled('upperChest',new T.Vector3(.045,.065,0))),q:W('upperChest').clone()};
 out.neck={p:P('neck1').clone(),q:W('neck1').clone()};
 out.head={p:P('head').clone().add(scaled('head',new T.Vector3(.035,.075,0))),q:W('head').clone()};
 for(const side of ['left','right']){
  const limb=(name:string,a:string,b:string,anterior:string)=>{const top=P(side+a),bottom=P(side+b),dir=top.clone().sub(bottom);out[side+name]={p:top.clone().lerp(bottom,.5),q:alignFrames(UP,FWD,dir,FWD.clone().applyQuaternion(W(side+anterior)))};};
  limb('UpperArm','UpperArm','LowerArm','UpperArmTwist');limb('Forearm','LowerArm','Hand','LowerArmTwist');
  limb('Thigh','UpperLeg','LowerLeg','UpperLegTwist');limb('Shin','LowerLeg','Foot','LowerLegTwist');
  const f=rig.handFrames[side as 'left'|'right'],gloveRest=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(f.x,f.y,f.z)),gq=W(side+'Hand').clone().multiply(gloveRest);
  out[side+'Glove']={p:P(side+'Hand').clone().add(new T.Vector3(0,.0465,0).applyQuaternion(gq)),q:gq};
  const fq=W(side+'Foot').clone();
  out[side+'Foot']={p:P(side+'Foot').clone().sub(new T.Vector3(-.045,.035,0).applyQuaternion(fq)),q:fq};
 }
 return out;
}
