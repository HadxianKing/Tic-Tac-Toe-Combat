// DEF-003: body motion for the joystick defense (see defense-brain.ts for how a defense is chosen).
// A slip or roll moves the real pose target that strikes are tested against, so a defense only
// works when the head is actually off the punch's line. Feet stay planted: the knees take the drop,
// the waist leans for the rest, and the guard hands travel with the head.
import * as T from 'three';
import {solve2BoneIK,safeLimbQuat,safeGloveQuat} from './vendor/rfc/src/fighter/kinematics/LimbKinematics.js';
import type {BodyPose} from './recovery';
import type {DefenseBrain} from './defense-brain';
const UP=new T.Vector3(0,1,0);
const UPPER=['abdomen','chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove'];
const SIDES=['left','right'] as const;
const MAX_LEAN=.70;// radians, about 40 degrees

/** Move the head by `move` (world metres). Returns how far each part moved, so attackers can keep aiming where the head was. */
export function leanHead(p:BodyPose,move:T.Vector3):Map<string,T.Vector3>{
 const out=new Map<string,T.Vector3>();if(move.lengthSq()<1e-8||!p.pelvis||!p.head)return out;
 const before=new Map(Object.entries(p).map(([k,v])=>[k,v.p.clone()])),forward=new T.Vector3(1,0,0).applyQuaternion(p.pelvis.q).setY(0).normalize();
 const ankles=SIDES.map(s=>p[s+'Shin'].p.clone().add(new T.Vector3(0,-.20,0).applyQuaternion(p[s+'Shin'].q)));
 const drop=Math.max(0,-move.y)*.80,hips=new T.Vector3(move.x,0,move.z).multiplyScalar(.25).add(new T.Vector3(0,-drop,0));
 p.pelvis.p.add(hips);for(const n of UPPER)if(p[n])p[n].p.add(hips);
 for(const [k,s] of SIDES.entries()){const hip=p.pelvis.p.clone().add(new T.Vector3(0,-.06,k===0?-.15:.15).applyQuaternion(p.pelvis.q)),reach=ankles[k].clone().sub(hip);
  const ankle=reach.length()>.815?hip.clone().add(reach.setLength(.815)):ankles[k],knee=solve2BoneIK(hip,ankle,.42,.40,forward);
  p[s+'Thigh']={p:hip.clone().lerp(knee,.5),q:safeLimbQuat(hip,knee,forward,UP)};p[s+'Shin']={p:knee.clone().lerp(ankle,.5),q:safeLimbQuat(knee,ankle,forward,UP)};}
 const pivot=p.pelvis.p.clone(),from=p.head.p.clone().sub(pivot),to=before.get('head')!.clone().add(move).sub(pivot);
 if(from.lengthSq()>1e-6&&to.lengthSq()>1e-6){const full=new T.Quaternion().setFromUnitVectors(from.normalize(),to.normalize()),angle=2*Math.acos(Math.min(1,Math.abs(full.w)));
  const q=angle>MAX_LEAN?new T.Quaternion().slerp(full,MAX_LEAN/angle):full;
  for(const n of UPPER){if(!p[n])continue;p[n].p.sub(pivot).applyQuaternion(q).add(pivot);p[n].q.premultiply(q);}}
 for(const [k,v] of Object.entries(p)){const b=before.get(k);if(b){const d=v.p.clone().sub(b);if(d.lengthSq()>1e-10)out.set(k,d);}}
 return out;
}

/** Put one glove at `goal` with the same two-bone arm the guard uses. */
export function placeGlove(p:BodyPose,side:'left'|'right',goal:T.Vector3,dir:T.Vector3){
 const u=p[side+'UpperArm'];if(!u||!p[side+'Forearm']||!p[side+'Glove'])return;const lateral=new T.Vector3(-dir.z,0,dir.x),shoulder=u.p.clone().add(new T.Vector3(0,.175,0).applyQuaternion(u.q));
 const v=goal.clone().sub(shoulder);if(v.length()>.64)goal=shoulder.clone().add(v.setLength(.64));
 const elbow=solve2BoneIK(shoulder,goal,.35,.31,lateral.clone().multiplyScalar((side==='left'?-1:1)*.20).add(new T.Vector3(0,-.94,0)));
 p[side+'UpperArm']={p:shoulder.clone().lerp(elbow,.5),q:safeLimbQuat(shoulder,elbow,dir,UP)};p[side+'Forearm']={p:elbow.clone().lerp(goal,.5),q:safeLimbQuat(elbow,goal,dir,UP)};
 p[side+'Glove'].p.copy(goal);p[side+'Glove'].q.copy(safeGloveQuat(elbow,goal,dir));
}

/** Apply this tick's slips, rolls, parries and covers to the defender's pose. `dir` points at the attacker. */
export function applyDefense(p:BodyPose,dir:T.Vector3,brain:DefenseBrain,now:number):Map<string,T.Vector3>{
 const lateral=new T.Vector3(-dir.z,0,dir.x),o=brain.headOffset(now);
 const shift=leanHead(p,lateral.clone().multiplyScalar(o.lateral).addScaledVector(dir,-o.back).add(new T.Vector3(0,-o.down,0)));
 for(const h of brain.handWork(now)){const side=h.side>0?'right':'left',g=p[side+'Glove'];if(!g)continue;
  const goal=h.kind==='parry'?p.head.p.clone().addScaledVector(dir,.27).addScaledVector(lateral,h.side*(.10-.24*h.sweep)).add(new T.Vector3(0,-.04,0))
   :h.kind==='cover'?p.head.p.clone().addScaledVector(lateral,h.side*.13).addScaledVector(dir,.06).add(new T.Vector3(0,.02,0))
   :p.abdomen.p.clone().addScaledVector(lateral,h.side*.15).addScaledVector(dir,.13).add(new T.Vector3(0,.03,0));
  placeGlove(p,side,g.p.clone().lerp(goal,h.w),dir);}
 return shift;
}
