import * as T from 'three';
import {HumanoidRig,alignFrames} from './rig';
import {shareTwist} from './drive';

// Play any humanoid motion on the skeleton (RIG-SKEL-005).
//
// A source is a humanoid skeleton in any rest pose (VRM/VRMA T-pose, a
// mocap A-pose, a game rig) with world rotations and positions per bone.
// Each bone's world rotation change since the source rest is moved into
// fighter space and applied on top of a rest correction that lines our bone
// up with the source bone, so arms in an A-pose follow a T-pose clip and the
// result is held inside human joint limits. Bones the source lacks (extra
// spine and neck joints, twist bones, metacarpals, individual toes) are
// filled in from their neighbours.

export type SourceBone={q:T.Quaternion,p:T.Vector3};
export type SourceFrame=Record<string,SourceBone>;
// VRM humanoid name -> our joint, and the VRM bone that defines its direction.
const DIRECT:[string,string,string|null][]=[
 ['hips','hips','spine'],['spine','spine1','chest'],['chest','chest1','upperChest'],['upperChest','upperChest','neck'],['neck','neck1','head'],['head','head',null],['jaw','jaw',null],
];
for(const s of ['left','right']){
 const c=(n:string)=>s+n[0].toUpperCase()+n.slice(1);
 DIRECT.push([c('eye'),c('eye'),null],[c('shoulder'),c('shoulder'),c('upperArm')],[c('upperArm'),c('upperArm'),c('lowerArm')],[c('lowerArm'),c('lowerArm'),c('hand')],[c('hand'),c('hand'),c('middleProximal')],
  [c('thumbMetacarpal'),c('thumbMetacarpal'),c('thumbProximal')],[c('thumbProximal'),c('thumbProximal'),c('thumbDistal')],[c('thumbDistal'),c('thumbDistal'),null],
  [c('upperLeg'),c('upperLeg'),c('lowerLeg')],[c('lowerLeg'),c('lowerLeg'),c('foot')],[c('foot'),c('foot'),c('toes')]);
 for(const f of ['index','middle','ring','little'])DIRECT.push([c(f+'Proximal'),c(f+'Proximal'),c(f+'Intermediate')],[c(f+'Intermediate'),c(f+'Intermediate'),c(f+'Distal')],[c(f+'Distal'),c(f+'Distal'),null]);
}
export const VRM_TO_SKELETON=Object.fromEntries(DIRECT.map(([v,o])=>[v,o]));
// Common aliases from other rigs (KayKit, Mixamo-style) to VRM names.
export function humanoidName(n:string){
 const k=n.toLowerCase().replace(/^mixamorig:?/,'').replace(/[._\-\s]/g,'');
 const alias:Record<string,string>={hips:'hips',spine:'spine',spine1:'chest',spine2:'upperChest',chest:'chest',upperchest:'upperChest',neck:'neck',head:'head',
  leftshoulder:'leftShoulder',leftarm:'leftUpperArm',leftforearm:'leftLowerArm',lefthand:'leftHand',rightshoulder:'rightShoulder',rightarm:'rightUpperArm',rightforearm:'rightLowerArm',righthand:'rightHand',
  leftupleg:'leftUpperLeg',leftleg:'leftLowerLeg',leftfoot:'leftFoot',lefttoebase:'leftToes',rightupleg:'rightUpperLeg',rightleg:'rightLowerLeg',rightfoot:'rightFoot',righttoebase:'rightToes',
  upperarml:'leftUpperArm',lowerarml:'leftLowerArm',handl:'leftHand',upperarmr:'rightUpperArm',lowerarmr:'rightLowerArm',handr:'rightHand',upperlegl:'leftUpperLeg',lowerlegl:'leftLowerLeg',footl:'leftFoot',toesl:'leftToes',upperlegr:'rightUpperLeg',lowerlegr:'rightLowerLeg',footr:'rightFoot',toesr:'rightToes'};
 return alias[k]??n;
}

export type ClipBinding={basis:T.Quaternion,correction:Map<string,T.Quaternion>,hipsScale:number,restHips:T.Vector3,restFloor:number,ankleHeight:number};
// Prepare a source rest pose. srcForward/srcUp describe the source's facing
// (VRM faces +Z with +Y up).
export function bindSource(rig:HumanoidRig,rest:SourceFrame,srcForward=new T.Vector3(0,0,1),srcUp=new T.Vector3(0,1,0)):ClipBinding{
 const right=new T.Vector3().crossVectors(srcForward,srcUp).normalize();
 const src=new T.Matrix4().makeBasis(srcForward.clone().normalize(),srcUp.clone().normalize(),right);
 const basis=new T.Quaternion().setFromRotationMatrix(src.transpose());
 const correction=new Map<string,T.Quaternion>();
 const ourPos=(n:string)=>rig.joints[rig.get(n)].restPos;
 for(const [v,ours,tip] of DIRECT){
  if(!rest[v]||!rig.has(ours))continue;
  let ourDir:T.Vector3,srcDir:T.Vector3;
  const ourTip=tip?VRM_TO_SKELETON[tip]:null;
  if(tip&&rest[tip]&&ourTip&&rig.has(ourTip)){srcDir=rest[tip].p.clone().sub(rest[v].p).applyQuaternion(basis);ourDir=ourPos(ourTip).clone().sub(ourPos(ours));}
  else{srcDir=new T.Vector3();ourDir=new T.Vector3();}
  let c=new T.Quaternion();
  if(srcDir.lengthSq()>1e-8&&ourDir.lengthSq()>1e-8){
   // Hands also line up the palm, so wrists do not roll.
   const s=v.startsWith('left')?'left':'right';
   if(/Hand$/.test(v)&&rest[s+'IndexProximal']&&rest[s+'LittleProximal']){
    const sa=rest[s+'IndexProximal'].p.clone().sub(rest[s+'LittleProximal'].p).applyQuaternion(basis),oa=ourPos(s+'IndexProximal').clone().sub(ourPos(s+'LittleProximal'));
    c=alignFrames(ourDir,oa,srcDir,sa);
   }else c=new T.Quaternion().setFromUnitVectors(ourDir.normalize(),srcDir.normalize());
  }
  correction.set(v,c);
 }
 const hips=rest.hips.p.clone().applyQuaternion(basis);
 const feet=['leftFoot','rightFoot'].filter(n=>rest[n]).map(n=>rest[n].p.clone().applyQuaternion(basis).y);
 const floor=feet.length?Math.min(...feet):0;
 // Hips height above the ankles, ours over the source's.
 const foot=rig.get('leftFoot'),ours=rig.joints[0].restPos.y-rig.joints[foot].restPos.y;
 return {basis,correction,hipsScale:ours/Math.max(.1,hips.y-floor),restHips:hips,restFloor:floor,ankleHeight:rig.nativeRestPos[foot].y};
}

// Apply one source frame. origin/facing place the performer in the arena
// (facing rotates fighter-space +X onto the arena direction).
export function applySourceFrame(rig:HumanoidRig,b:ClipBinding,rest:SourceFrame,frame:SourceFrame,origin=new T.Vector3(),facing=new T.Quaternion(),weight=1){
 const inv=b.basis.clone().invert(),target=new Map<string,T.Quaternion>();
 for(const [v,ours] of DIRECT){
  const r=rest[v],f=frame[v],c=b.correction.get(v);if(!r||!f||!c||!rig.has(ours))continue;
  const delta=b.basis.clone().multiply(f.q.clone().multiply(r.q.clone().invert())).multiply(inv);
  target.set(ours,facing.clone().multiply(delta).multiply(c));
 }
 const w=T.MathUtils.clamp(weight,0,1),keep=rig.world.map(q=>q.clone());
 const get=(n:string)=>target.get(n);
 const hips=get('hips')??facing.clone();
 // Root.
 const hp=frame.hips?frame.hips.p.clone().applyQuaternion(b.basis):b.restHips.clone();
 hp.y-=b.restFloor;hp.multiplyScalar(b.hipsScale);
 const restXZ=b.restHips.clone();restXZ.y=0;restXZ.multiplyScalar(b.hipsScale);hp.sub(restXZ);
 hp.y+=b.ankleHeight;rig.rootPosition.copy(origin).add(hp.applyQuaternion(facing));
 rig.local[0].copy(keep[0]).slerp(hips,w);rig.forward();
 // Fill the spine and neck between the source's bones.
 const fill=(n:string,a:T.Quaternion|undefined,c:T.Quaternion|undefined,t:number)=>{if(a&&c)target.set(n,a.clone().slerp(c,t));};
 fill('spine',hips,get('spine1'),.5);
 fill('chest',get('spine1'),get('chest1')??get('upperChest'),.5);
 if(!get('chest1')&&get('upperChest'))fill('chest1',get('spine1'),get('upperChest'),.75);
 if(!get('upperChest')&&get('chest1'))target.set('upperChest',get('chest1')!.clone());
 fill('neck',get('upperChest')??get('chest1'),get('neck1')??get('head'),.5);
 if(!get('neck1')&&get('head'))fill('neck1',get('upperChest')??get('chest1'),get('head'),.66);
 fill('neck2',get('neck1'),get('head'),.5);
 for(let i=1;i<rig.joints.length;i++){
  const n=rig.joints[i].def.name,parent=rig.joints[i].parent;
  let q=target.get(n);
  if(!q){
   // Unknown bones keep their rest relation to the parent; toes copy the
   // source toe bend, twist bones share the limb's twist below.
   const toes=/^(left|right)(bigToe|toe\d)Proximal$/.exec(n);
   if(toes&&frame[toes[1]+'Toes']&&rest[toes[1]+'Toes']&&target.get(toes[1]+'Foot')){const tq=b.basis.clone().multiply(frame[toes[1]+'Toes'].q.clone().multiply(rest[toes[1]+'Toes'].q.clone().invert())).multiply(inv);const fq=b.basis.clone().multiply(frame[toes[1]+'Foot'].q.clone().multiply(rest[toes[1]+'Foot'].q.clone().invert())).multiply(inv);q=rig.world[parent].clone().multiply(fq.clone().invert().multiply(tq));}
   else q=rig.world[parent].clone();
  }
  rig.setWorld(i,w<1?rig.world[i].clone().copy(keep[i]).slerp(q,w):q);
 }
 rig.forward();
 for(const s of ['left','right']){const c=(n:string)=>rig.get(s+n);const hand=rig.world[c('Hand')].clone(),foot=rig.world[c('Foot')].clone();
  shareTwist(rig,c('LowerArm'),c('LowerArmTwist'),hand,.45);rig.setWorld(c('Hand'),hand);
  shareTwist(rig,c('LowerLeg'),c('LowerLegTwist'),foot,.35);rig.setWorld(c('Foot'),foot);}
 rig.forward();
}

// Sample a three.js clip on a source root into source frames.
export function sampleSource(root:T.Object3D,bones:Map<string,T.Object3D>,clip:T.AnimationClip|null,times:number[]):{rest:SourceFrame,frames:SourceFrame[]}{
 const read=():SourceFrame=>{root.updateMatrixWorld(true);return Object.fromEntries([...bones].map(([k,o])=>[k,{q:o.getWorldQuaternion(new T.Quaternion()),p:o.getWorldPosition(new T.Vector3())}]));};
 const rest=read();
 if(!clip)return {rest,frames:[]};
 const mixer=new T.AnimationMixer(root),act=mixer.clipAction(clip);act.setLoop(T.LoopOnce,1);act.clampWhenFinished=true;act.play();
 const frames=times.map(t=>{mixer.setTime(t);return read();});
 mixer.stopAllAction();mixer.uncacheRoot(root);
 return {rest,frames};
}
