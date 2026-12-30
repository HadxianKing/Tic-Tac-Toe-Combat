import * as T from 'three';
import {HumanoidRig,alignFrames,swingTwist} from './rig';

// Drive the full skeleton from the 17-part combat pose (RIG-SKEL-002).
//
// The combat code still produces a pose for 17 physics parts. Instead of
// gluing skin to those blocks, this retargets the pose onto the skeleton:
// torso rotation is spread over five spine and three neck joints, the
// collarbone swings to carry the shoulder, arms and legs are solved with
// two-bone IK to the blocks' wrists and ankles with an anatomical hinge,
// limb twist is shared with the twist bones, hands and feet take their
// orientation, fingers take a hand shape and toes bend against the floor.
// Every joint is held inside its human range of motion.

export type SegmentFrame={p:T.Vector3,q:T.Quaternion};
export type SegmentPose=Record<string,SegmentFrame>;
export type HandShape='fist'|'guard'|'relaxed'|'open'|'grip'|'spread';
export type DriveOptions={hands?:HandShape|{left:HandShape,right:HandShape},floorY?:number,toeContact?:boolean,wristFollow?:number,lookAt?:T.Vector3|null,
 // Chest-local shoulder socket of the source pose at rest (right side, +Z).
 socketRest?:T.Vector3,
 // Turn planted feet into a fighting stance (lead toes near the line,
 // rear toes about 45 degrees out); default on.
 stance?:boolean,
 // MAT-003: on the ground the overlap-checked block pose wins over the standing joint limits.
 followBlocks?:boolean,
 // Fighter facing (toward the opponent), flattened; torso facing if absent.
 facing?:T.Vector3|null,
 // Seconds on a running clock: adds the living layer (breathing, sway, head
 // micro-motion, a slight hip hinge). Leave out for the bare block pose.
 life?:number|null};
// RIG-LIFE-001: small motions a standing person always makes, layered over
// the block pose on the skin only. Several unrelated frequencies so it never
// reads as one metronome bounce. Degrees.
export const LIFE={hinge:5.5,breath:1.1,breathPeriod:3.6,sway:.8,headYaw:1.6,headPitch:1.0,heelRaise:14} as const;
function applyLife(rig:HumanoidRig,pose:SegmentPose,t:number,weight=1){
 const J=(n:string)=>rig.get(n),right=new T.Vector3(0,0,1).applyQuaternion(pose.chest.q),up=new T.Vector3(0,1,0),fwd=new T.Vector3(1,0,0).applyQuaternion(pose.chest.q);
 fwd.y=0;if(fwd.lengthSq()<1e-6)return;fwd.normalize();right.copy(new T.Vector3().crossVectors(fwd,up)).normalize();
 const turn=(n:string,axis:T.Vector3,deg:number)=>{const i=J(n);rig.setWorld(i,new T.Quaternion().setFromAxisAngle(axis,deg*D*weight).multiply(rig.world[i]),false);};
 const breath=Math.sin(2*Math.PI*t/LIFE.breathPeriod),sway=Math.sin(2*Math.PI*.23*t)*.7+Math.sin(2*Math.PI*.37*t+1.3)*.3;
 const yaw=Math.sin(2*Math.PI*.29*t+.4)*.7+Math.sin(2*Math.PI*.61*t)*.3,pitch=Math.sin(2*Math.PI*.43*t+2.1);
 // Hip hinge: chest over the lead knee instead of sitting straight up.
 for(const [n,share] of [['spine',.35],['spine1',.35],['chest',.3]] as const)for(const k of ['spine','spine1','chest','chest1','upperChest','neck','neck1','neck2','head'].slice(['spine','spine1','chest'].indexOf(n)))turn(k,right,-LIFE.hinge*share);
 // Breathing lifts the rib cage; sway rolls the trunk a little side to side.
 for(const k of ['chest1','upperChest','neck','neck1','neck2','head'])turn(k,right,LIFE.breath*breath*.5);
 for(const k of ['spine1','chest','chest1','upperChest','neck','neck1','neck2','head'])turn(k,fwd,LIFE.sway*sway*.25);
 // Eyes stay on the opponent: undo the hinge at the head, then micro-motion.
 turn('neck2',right,LIFE.hinge*.5);turn('head',right,LIFE.hinge*.5+LIFE.headPitch*pitch);turn('head',up,LIFE.headYaw*yaw);
 rig.forward();
}
export type DriveReport={wristError:[number,number],ankleError:[number,number],clamped:number};

// Combat rig constants: segment half lengths and the chest-local shoulder
// socket the vendored stance places at rest (MMAStrikerStyle).
const HALF={upperArm:.175,forearm:.155,thigh:.21,shin:.20};
const COMBAT_SOCKET=new T.Vector3(.01,.06,.21);
// Degrees: [metacarpal, proximal, intermediate, distal] for the four fingers,
// [base flex, base abduction, proximal, distal] for the thumb.
// FIST-001 (owner review 2026-12-30): a fighter's fist is closed and square. The fingers curl tight
// so the first phalanges make a flat front for contact, and the thumb folds across the front of the
// index and middle fingers (base turned in and twisted, tip resting on their middle phalanges, about
// 8 mm away), never sticking up like a thumbs-up. Found by a search over the thumb's joint range.
// The fifth thumb number is the base twist.
export const HAND_SHAPES:Record<HandShape,{finger:[number,number,number,number],thumb:[number,number,number,number,number?],spread:number}>={
 fist:{finger:[6,88,100,68],thumb:[-45,40,30,8,-30],spread:0},
 guard:{finger:[5,84,96,64],thumb:[-40,38,28,8,-26],spread:0},/* FIST-001: the guard is a closed fist too */
 relaxed:{finger:[2,28,38,22],thumb:[8,12,14,10],spread:2},
 open:{finger:[0,4,4,2],thumb:[0,8,2,0],spread:4},
 grip:{finger:[4,48,62,38],thumb:[26,36,22,16],spread:1},
 spread:{finger:[0,-8,0,0],thumb:[-10,40,0,0],spread:14},
};
const FINGERS=['index','middle','ring','little'] as const;
const SPREAD_SIGN={index:-1,middle:0,ring:.6,little:1.2};
const D=Math.PI/180;

const tmpQ=new T.Quaternion();
function slerp(a:T.Quaternion,b:T.Quaternion,t:number){return a.clone().slerp(b,t);}
function end(f:SegmentFrame,half:number){return f.p.clone().add(new T.Vector3(0,half,0).applyQuaternion(f.q));}

type Binding={hipsFromPelvis:T.Vector3,shoulderRest:Record<'left'|'right',T.Vector3>,gloveRest:Record<'left'|'right',T.Quaternion>,toeTips:{joint:number,restHeight:number,base:number,length:number}[]};
const bindings=new WeakMap<HumanoidRig,Binding>();
function binding(rig:HumanoidRig):Binding{
 let b=bindings.get(rig);if(b)return b;
 const pos=(n:string)=>rig.joints[rig.get(n)].restPos;
 // Pelvis block centre at rest: between the hip joints, 6 cm up (Build 61 calibration).
 const center=pos('leftUpperLeg').clone().lerp(pos('rightUpperLeg'),.5).add(new T.Vector3(0,.06,0));
 const shoulderRest={left:pos('leftUpperArm').clone().sub(pos('upperChest')),right:pos('rightUpperArm').clone().sub(pos('upperChest'))};
 const gloveRest={left:new T.Quaternion(),right:new T.Quaternion()};
 for(const side of ['left','right'] as const){const f=rig.handFrames[side];gloveRest[side].setFromRotationMatrix(new T.Matrix4().makeBasis(f.x,f.y,f.z));}
 const toeTips:Binding['toeTips']=[];
 for(const side of ['left','right'])for(const n of ['bigToe','toe2','toe3','toe4','toe5']){
  const base=rig.get(side+n[0].toUpperCase()+n.slice(1)+'Proximal'),distal=rig.has(side+n[0].toUpperCase()+n.slice(1)+'Distal')?rig.get(side+n[0].toUpperCase()+n.slice(1)+'Distal'):base;
  toeTips.push({joint:distal,base,restHeight:rig.nativeRestPos[distal].y,length:Math.max(.016,rig.joints[distal].restOffset.length()*1.6)});
 }
 b={hipsFromPelvis:rig.joints[0].restPos.clone().sub(center),shoulderRest,gloveRest,toeTips};
 bindings.set(rig,b);return b;
}

// Two-bone IK. Returns the middle joint position.
function twoBone(root:T.Vector3,target:T.Vector3,l1:number,l2:number,pole:T.Vector3){
 const toTarget=target.clone().sub(root),dist=T.MathUtils.clamp(toTarget.length(),Math.abs(l1-l2)+1e-4,l1+l2-1e-4),u=toTarget.lengthSq()>1e-10?toTarget.normalize():new T.Vector3(0,-1,0);
 const cos=T.MathUtils.clamp((l1*l1+dist*dist-l2*l2)/(2*l1*dist),-1,1);
 const p=pole.clone().addScaledVector(u,-pole.dot(u));if(p.lengthSq()<1e-8){p.set(1,0,0).addScaledVector(u,-u.x);if(p.lengthSq()<1e-8)p.set(0,0,1);}p.normalize();
 return {mid:root.clone().addScaledVector(u,l1*cos).addScaledVector(p,l1*Math.sqrt(1-cos*cos)),u,p,reach:dist};
}

// Twist about an axis in a joint's local space.
function twistOf(q:T.Quaternion,axis:T.Vector3){return swingTwist(q,axis).twistAngle;}

function solveLimb(rig:HumanoidRig,upper:number,twistBone:number,lower:number,lowerTwist:number,endJoint:number,target:T.Vector3,poleHint:T.Vector3,clampJoints=true){
 const parent=rig.joints[upper].parent,pw=rig.world[parent];
 const shoulder=rig.position[upper].clone();
 const l1=rig.restVector(upper,lower).length(),l2=rig.restVector(lower,endJoint).length();
 // Upper bone: map its rest direction and the hinge axis onto the solution.
 const restUpper=rig.restVector(upper,lower).applyQuaternion(pw),restHinge=rig.frame(lower).flex.clone().applyQuaternion(pw);
 // A nearly straight block limb gives no bend plane: keep the hinge the
 // parent carries, so a straight leg or arm does not spin about its axis.
 let pole=poleHint.clone().sub(shoulder);
 const axis=target.clone().sub(shoulder).normalize(),side=pole.clone().addScaledVector(axis,-pole.dot(axis));
 if(side.length()<.02*l1){const k=restHinge.clone().addScaledVector(axis,-restHinge.dot(axis));if(k.lengthSq()>1e-6)pole=new T.Vector3().crossVectors(axis,k.normalize());}
 const {mid,u,p}=twoBone(shoulder,target,l1,l2,pole);
 const hinge=new T.Vector3().crossVectors(p,u).normalize();
 const upperWorld=alignFrames(restUpper,restHinge,mid.clone().sub(shoulder),hinge).multiply(pw);
 rig.setWorld(upper,upperWorld,clampJoints);
 // Share the bone's twist with its twist helper (deltoid and thigh skin).
 const tw=twistOf(rig.local[upper],rig.frame(upper).twist);
 rig.local[upper].multiply(tmpQ.setFromAxisAngle(rig.frame(upper).twist,-tw*.5));if(clampJoints)rig.clamp(upper);
 rig.forward(upper);
 rig.setWorld(twistBone,rig.world[upper].clone().multiply(new T.Quaternion().setFromAxisAngle(rig.frame(twistBone).twist,tw*.5)),clampJoints);
 rig.forward(twistBone);
 // Lower bone: rest direction and hinge axis, as seen from the twist bone.
 const tw2=rig.world[twistBone],elbow=rig.position[lower].clone();
 const restLower=rig.restVector(lower,endJoint).applyQuaternion(tw2),restHinge2=rig.frame(lower).flex.clone().applyQuaternion(tw2);
 rig.setWorld(lower,alignFrames(restLower,restHinge2,target.clone().sub(elbow),hinge).multiply(tw2),clampJoints);
 rig.forward(lower);
 return {error:rig.position[endJoint].distanceTo(target)};
}

// Share a distal orientation's twist between a limb and its twist helper.
export function shareTwist(rig:HumanoidRig,lower:number,lowerTwist:number,target:T.Quaternion,share=.5){
 const rel=rig.world[lower].clone().invert().multiply(target),tw=twistOf(rel,rig.frame(lower).twist);
 rig.local[lower].multiply(tmpQ.setFromAxisAngle(rig.frame(lower).twist,tw*share));rig.clamp(lower);rig.forward(lower);
 rig.setWorld(lowerTwist,rig.world[lower].clone().multiply(new T.Quaternion().setFromAxisAngle(rig.frame(lowerTwist).twist,tw*share)));rig.forward(lowerTwist);
}

// RIG-ELBOW-002: an elbow never folds across the body's midline. If the
// block pose bends it inward (the arena-axis pole of Build 61), mirror the
// bend outward in the chest's own frame.
export function elbowPole(shoulder:T.Vector3,wrist:T.Vector3,elbow:T.Vector3,chestQ:T.Quaternion,side:'left'|'right'){
 const axis=wrist.clone().sub(shoulder);if(axis.lengthSq()<1e-8)return elbow.clone();axis.normalize();
 const bend=elbow.clone().sub(shoulder);bend.addScaledVector(axis,-bend.dot(axis));
 const out=new T.Vector3(0,0,side==='left'?-1:1).applyQuaternion(chestQ);out.addScaledVector(axis,-out.dot(axis));
 if(out.lengthSq()>1e-6){out.normalize();const o=bend.dot(out);if(o<0)bend.addScaledVector(out,-2*o);}
 return shoulder.clone().lerp(wrist,.5).add(bend.lengthSq()>1e-8?bend:new T.Vector3(0,-1,0).applyQuaternion(chestQ).multiplyScalar(.05));
}
// RIG-KNEE-002: a knee tracks over its own toes. On a planted foot the bend
// plane follows the foot's direction; in the air (kicks, knees) the block
// knee still leads so chambers and extensions keep their shape.
export function kneePole(hip:T.Vector3,ankle:T.Vector3,knee:T.Vector3,foot:SegmentFrame){
 const axis=ankle.clone().sub(hip);if(axis.lengthSq()<1e-8)return knee.clone();axis.normalize();
 const block=knee.clone().sub(hip);block.addScaledVector(axis,-block.dot(axis));
 const toe=new T.Vector3(1,0,0).applyQuaternion(foot.q);toe.addScaledVector(axis,-toe.dot(axis));
 // Toes steer the knee only for a planted foot that points across the leg
 // (standing). A foot lined up with the leg, as when sitting or kneeling,
 // says nothing about where the knee goes (GRP-004).
 const planted=1-T.MathUtils.smoothstep(foot.p.y,.10,.22),w=.8*planted*T.MathUtils.smoothstep(toe.length(),.35,.7);
 const len=Math.max(block.length(),.05);
 const dir=(block.lengthSq()>1e-8?block.normalize():toe.clone().normalize()).multiplyScalar(1-w).addScaledVector(toe.lengthSq()>1e-8?toe.normalize():block,w);
 if(dir.lengthSq()<1e-8)return knee.clone();
 return hip.clone().lerp(ankle,.5).addScaledVector(dir.normalize(),len);
}
export function applyHandShape(rig:HumanoidRig,side:'left'|'right',shape:HandShape,weight=1){
 const s=HAND_SHAPES[shape],w=T.MathUtils.clamp(weight,0,1);
 const j=(n:string)=>rig.get(side+n[0].toUpperCase()+n.slice(1));
 for(const f of FINGERS){
  const spread=s.spread*SPREAD_SIGN[f]*D;
  rig.setAnatomical(j(f+'Metacarpal'),s.finger[0]*D*w+rig.joints[j(f+'Metacarpal')].bind*(1-w));
  rig.setAngles(j(f+'Proximal'),(s.finger[1]*D-rig.joints[j(f+'Proximal')].bind)*w,spread*w);
  rig.setAngles(j(f+'Intermediate'),(s.finger[2]*D-rig.joints[j(f+'Intermediate')].bind)*w);
  rig.setAngles(j(f+'Distal'),(s.finger[3]*D-rig.joints[j(f+'Distal')].bind)*w);
 }
 rig.setAngles(j('thumbMetacarpal'),s.thumb[0]*D*w,s.thumb[1]*D*w,(s.thumb[4]??0)*(side==='left'?-1:1)*D*w);/* the twist axis runs the other way on the left hand */
 rig.setAngles(j('thumbProximal'),(s.thumb[2]*D-rig.joints[j('thumbProximal')].bind)*w);
 rig.setAngles(j('thumbDistal'),(s.thumb[3]*D-rig.joints[j('thumbDistal')].bind)*w);
}

// RIG-STANCE-001: planted feet in a fighting stance. The combat pose turns
// both feet toward the lead side, which reads as a duck-footed square stance
// and makes the knees, which track the toes, cave inward. On planted feet the
// skin turns the lead toes about 15 degrees and the rear toes about 45
// degrees toward the rear side (orthodox: right, southpaw: left), about the
// vertical axis only. Feet in the air keep the block pose (kicks, knees).
export const STANCE_YAW={lead:15,rear:45} as const;
// Ankle to ball of the foot (Model A), for the heel raise.
const BALL_REACH=.15;
export function stanceFeet(pose:SegmentPose,facing?:T.Vector3|null,heelRaise=0,weight=1):{left:SegmentFrame&{lift:number},right:SegmentFrame&{lift:number}}{
 const up=new T.Vector3(0,1,0),L=pose.leftFoot,R=pose.rightFoot;
 const out={left:{p:L.p.clone(),q:L.q.clone(),lift:0},right:{p:R.p.clone(),q:R.q.clone(),lift:0}};
 const fwd=new T.Vector3();if(facing)fwd.copy(facing);else for(const k of ['pelvis','chest'])if(pose[k])fwd.add(new T.Vector3(1,0,0).applyQuaternion(pose[k].q));
 fwd.y=0;if(fwd.lengthSq()<1e-6)return out;fwd.normalize();
 const right=new T.Vector3().crossVectors(fwd,up).normalize();
 // Lead foot: the one further forward along the body's facing.
 const leadLeft=L.p.dot(fwd)>=R.p.dot(fwd),rearSign=leadLeft?1:-1;
 for(const side of ['left','right'] as const){
  const f=out[side],planted=(1-T.MathUtils.smoothstep(f.p.y,.10,.22))*weight;if(planted<=0)continue;
  const toe=new T.Vector3(1,0,0).applyQuaternion(f.q);toe.y=0;if(toe.lengthSq()<1e-6)continue;toe.normalize();
  const lead=(side==='left')===leadLeft,yaw=(lead?STANCE_YAW.lead:STANCE_YAW.rear)*D*rearSign;
  // Signed angle of the toes from forward, positive toward the right side.
  const now=Math.atan2(toe.dot(right),toe.dot(fwd)),delta=(yaw-now)*planted;
  f.q.premultiply(new T.Quaternion().setFromAxisAngle(up,-delta));
  // Rear heel up, weight on the ball of the foot: pitch the foot toes-down
  // about its own lateral axis and lift the ankle so the ball stays put.
  if(!lead&&heelRaise>0){
   const side=new T.Vector3(0,0,1).applyQuaternion(f.q),a=heelRaise*D*planted;
   const down=(s:number)=>new T.Vector3(1,0,0).applyQuaternion(new T.Quaternion().setFromAxisAngle(side,s*a).multiply(f.q)).y;
   f.q.premultiply(new T.Quaternion().setFromAxisAngle(side,down(1)<down(-1)?a:-a));f.lift=BALL_REACH*Math.sin(a);
  }
 }
 return out;
}

// Bend toes up (ball-of-foot pivot) when they would otherwise go through the floor.
// MAT-001: a foot never goes through the mat. When the toes (or the heel) of a
// foot would end up under the floor, turn the whole foot up about the ankle,
// the way a real ankle flexes, before the toes get their own small bend.
function footClear(rig:HumanoidRig,side:'left'|'right',floorY:number,b:Binding){
 const foot=rig.get(side+'Foot'),tips=side==='left'?b.toeTips.slice(0,5):b.toeTips.slice(5),fr=rig.nativeRestPos[foot];
 // Sole points at rest (heel and the ball under each toe), as offsets from the ankle.
 const sole=[new T.Vector3(fr.x-.035,.004,fr.z),...tips.map(t=>rig.nativeRestPos[t.base].clone().setY(.004))].map(v=>v.sub(fr));
 const low=()=>{rig.forward(foot);let y=Infinity;for(const v of sole)y=Math.min(y,rig.position[foot].y+v.clone().applyQuaternion(rig.world[foot]).y);
  for(const t of tips){const d=rig.position[t.joint].clone().sub(rig.position[rig.joints[t.joint].parent]).normalize();y=Math.min(y,rig.position[t.joint].y+d.y*t.length);}return y;};
 const floor=floorY+.008;if(low()>=floor)return;
 const ankle=rig.position[foot].clone(),toward=tips.reduce((v,t)=>v.add(rig.position[t.joint]),new T.Vector3()).divideScalar(tips.length).sub(ankle);
 const start=rig.world[foot].clone();let best=start,bestY=low();
 // Try turning the toes up, then down (a pointed foot), and keep the smallest turn that clears.
 // A foot that points straight down has no up-turn axis of its own: use the knee's hinge then.
 let lateral=new T.Vector3().crossVectors(toward,new T.Vector3(0,1,0));
 if(lateral.lengthSq()<.05*toward.lengthSq()){const shin=ankle.clone().sub(rig.position[rig.joints[foot].parent]);lateral=new T.Vector3().crossVectors(toward,shin);if(lateral.lengthSq()<1e-8)lateral.set(1,0,0);}
 lateral.normalize();
 for(const sign of [1,-1]){const axis=lateral.clone().multiplyScalar(sign);
  // The ankle's own range can't always lay a foot flat that the block pose pointed into the mat:
  // the mat wins, so this turn may go past the joint limit.
  const at=(a:number)=>{rig.setWorld(foot,new T.Quaternion().setFromAxisAngle(axis,a).multiply(start),false);return low();};
  for(let a=.1;a<=1.6;a+=.1){const y=at(a);if(y>=floor){let lo=a-.1,hi=a;for(let k=0;k<8;k++){const m=(lo+hi)/2;if(at(m)<floor)lo=m;else hi=m;}const q=new T.Quaternion().setFromAxisAngle(axis,hi).multiply(start);if(bestY<floor||best.angleTo(start)>q.angleTo(start)){best=q;bestY=floor;}break;}if(y>bestY){bestY=y;best=rig.world[foot].clone();}}}
 rig.setWorld(foot,best,false);rig.forward(foot);
}
function toeContact(rig:HumanoidRig,floorY:number,b:Binding){
 for(const t of b.toeTips){
  const base=t.base,limit=rig.range(base).flex[0],tipY=()=>{rig.forward(base);const d=rig.position[t.joint].clone().sub(rig.position[rig.joints[t.joint].parent]).normalize();return rig.position[t.joint].y+d.y*t.length;};
  const floor=floorY+Math.max(.004,t.restHeight-.012);
  rig.local[base].identity();
  if(tipY()>=floor)continue;
  let lo=0,hi=limit;
  rig.setAngles(base,hi);if(tipY()<floor)continue;
  for(let k=0;k<8;k++){const mid=(lo+hi)/2;rig.setAngles(base,mid);if(tipY()<floor)lo=mid;else hi=mid;}
  rig.setAngles(base,hi);rig.forward(base);
 }
}

export function driveFromSegments(rig:HumanoidRig,pose:SegmentPose,options:DriveOptions={}):DriveReport{
 const b=binding(rig),J=(n:string)=>rig.get(n);
 for(const q of rig.local)q.identity();
 // Root and spine.
 rig.rootPosition.copy(pose.pelvis.p).add(b.hipsFromPelvis.clone().applyQuaternion(pose.pelvis.q));
 rig.local[0].copy(pose.pelvis.q);rig.forward();
 const spine:[string,T.Quaternion][]=[
  ['spine',slerp(pose.pelvis.q,pose.abdomen.q,.5)],['spine1',pose.abdomen.q],
  ['chest',slerp(pose.abdomen.q,pose.chest.q,.35)],['chest1',slerp(pose.abdomen.q,pose.chest.q,.7)],['upperChest',pose.chest.q],
  ['neck',slerp(pose.chest.q,pose.neck.q,.5)],['neck1',pose.neck.q],['neck2',slerp(pose.neck.q,pose.head.q,.5)],['head',pose.head.q]];
 for(const [n,q] of spine){rig.setWorld(J(n),q);}
 rig.forward();
 // Stance and living layer apply to a standing fighter only (not on the
 // ground, in a takedown or knocked down): fade them out as the pelvis tips.
 let upright=T.MathUtils.smoothstep(new T.Vector3(0,1,0).applyQuaternion(pose.pelvis.q).y,.75,.92)*T.MathUtils.smoothstep(pose.pelvis.p.y,.45,.65);
 // Kneeling, or a body turned away from where the fighter faces (a rear body
 // lock, a scramble), is not the fighting stance either (GRP-003).
 {const knee=Math.min(end(pose.leftThigh,-HALF.thigh).y,end(pose.rightThigh,-HALF.thigh).y);
  const ahead=new T.Vector3(1,0,0).applyQuaternion(pose.pelvis.q).setY(0);
  const agree=options.facing&&ahead.lengthSq()>1e-6?ahead.normalize().dot(options.facing.clone().setY(0).normalize()):1;
  upright*=T.MathUtils.smoothstep(knee,.16,.28)*T.MathUtils.smoothstep(agree,.1,.5);}
 if(upright>0&&options.life!=null&&Number.isFinite(options.life))applyLife(rig,pose,options.life,upright);
 if(options.lookAt)for(const side of ['left','right']){const e=J(side+'Eye'),v=options.lookAt.clone().sub(rig.position[e]);if(v.lengthSq()>1e-6){const fwd=new T.Vector3(1,0,0).applyQuaternion(rig.world[e]);rig.setWorld(e,new T.Quaternion().setFromUnitVectors(fwd,v.normalize()).multiply(rig.world[e]));}}
 const report:DriveReport={wristError:[0,0],ankleError:[0,0],clamped:0};
 const hands=typeof options.hands==='string'?{left:options.hands,right:options.hands}:options.hands??{left:'guard',right:'guard'};
 const solveArm=(side:'left'|'right',k:number)=>{
  const P=(n:string)=>J(side+n);
  const upper=pose[side+'UpperArm'],fore=pose[side+'Forearm'],glove=pose[side+'Glove'];
  // Collarbone: carry the shoulder by the same chest-local displacement the
  // combat socket has from its rest place, within the girdle's range.
  const chest=pose.chest,socket=end(upper,HALF.upperArm).sub(chest.p).applyQuaternion(chest.q.clone().invert());
  const sr=options.socketRest??COMBAT_SOCKET,delta=socket.sub(new T.Vector3(sr.x,sr.y,side==='left'?-sr.z:sr.z));if(delta.length()>.08)delta.setLength(.08);
  const uc=J('upperChest'),clav=P('Shoulder'),arm=P('UpperArm');
  const desired=b.shoulderRest[side].clone().add(delta).applyQuaternion(rig.world[uc]).add(rig.position[uc]);
  const v0=rig.position[arm].clone().sub(rig.position[clav]),v1=desired.sub(rig.position[clav]);
  rig.setWorld(clav,new T.Quaternion().setFromUnitVectors(v0.normalize(),v1.normalize()).multiply(rig.world[clav]));rig.forward(clav);
  // Arm.
  const wrist=end(fore,-HALF.forearm),elbow=options.followBlocks?end(upper,-HALF.upperArm):elbowPole(rig.position[arm],wrist,end(upper,-HALF.upperArm),chest.q,side);
  report.wristError[k]=solveLimb(rig,arm,P('UpperArmTwist'),P('LowerArm'),P('LowerArmTwist'),P('Hand'),wrist,elbow).error;
  const gloveWorld=glove.q.clone().multiply(b.gloveRest[side].clone().invert());
  shareTwist(rig,P('LowerArm'),P('LowerArmTwist'),gloveWorld,.45);
  rig.setWorld(P('Hand'),slerp(rig.world[P('LowerArmTwist')],gloveWorld,options.wristFollow??.6));rig.forward(P('Hand'));
  applyHandShape(rig,side,hands[side]);rig.forward(P('Hand'));
  return wrist;
 };
 const wrists=[solveArm('left',0),solveArm('right',1)];
 // Reach comes from the rib cage, not from pulling the arm off the body: if
 // a block wrist is out of the skeleton's reach, turn and lean the thorax
 // toward it (inside the spine's limits) and solve both arms again.
 for(let pass=0;pass<2;pass++){
  const k=report.wristError[0]>=report.wristError[1]?0:1;if(report.wristError[k]<.01)break;
  const side=k===0?'left':'right',sh=rig.position[J(side+'UpperArm')],pivot=rig.position[J('chest')].clone();
  const l=rig.restVector(J(side+'UpperArm'),J(side+'LowerArm')).length()+rig.restVector(J(side+'LowerArm'),J(side+'Hand')).length()-.004;
  const want=wrists[k].clone().sub(wrists[k].clone().sub(sh).setLength(l));
  const a=sh.clone().sub(pivot),b=want.sub(pivot);if(a.lengthSq()<1e-6||b.lengthSq()<1e-6)break;
  const turn=new T.Quaternion().setFromUnitVectors(a.normalize(),b.normalize());
  for(const n of ['chest1','upperChest']){const i=J(n);rig.setWorld(i,new T.Quaternion().slerp(turn,.5).multiply(rig.world[i]));rig.forward(i);}
  wrists[0]=solveArm('left',0);wrists[1]=solveArm('right',1);
 }
 // Keep the gaze where the block pose had it after any thorax turn.
 for(const [n,q] of spine.slice(5)){rig.setWorld(J(n),q);rig.forward(J(n));}
 const stance=options.stance===false||upright<=0?null:stanceFeet(pose,options.facing,options.life!=null?LIFE.heelRaise:0,upright);
 (['left','right'] as const).forEach((side,k)=>{
  const P=(n:string)=>J(side+n);
  // Leg.
  const thigh=pose[side+'Thigh'],shin=pose[side+'Shin'],foot=stance?stance[side]:pose[side+'Foot'];
  const ankle=end(shin,-HALF.shin);if(stance)ankle.y+=stance[side].lift;
  // MAT-001: the ankle never goes below its own height over the mat.
  if(options.toeContact!==false)ankle.y=Math.max(ankle.y,(options.floorY??0)+rig.nativeRestPos[P('Foot')].y*(options.followBlocks?.75:1.2));const knee=options.followBlocks?end(thigh,-HALF.thigh):kneePole(rig.position[P('UpperLeg')],ankle,end(thigh,-HALF.thigh),foot);
  const free=!!options.followBlocks;
  report.ankleError[k]=solveLimb(rig,P('UpperLeg'),P('UpperLegTwist'),P('LowerLeg'),P('LowerLegTwist'),P('Foot'),ankle,knee,!free).error;
  // MAT-002: when the hip's twist limit keeps the leg off its block ankle (a figure four,
  // a hook, a trapped leg), turn the knee about the hip-to-ankle line to the bend the hip
  // can make, so the skin leg ends where the block leg does instead of cutting through.
  if(!free&&report.ankleError[k]>.04){const hp=rig.position[P('UpperLeg')].clone(),ax=ankle.clone().sub(hp);if(ax.lengthSq()>1e-6){ax.normalize();const mid=hp.clone().addScaledVector(ax,knee.clone().sub(hp).dot(ax)),arm=knee.clone().sub(mid);if(arm.lengthSq()<1e-6)arm.set(0,1,0).addScaledVector(ax,-ax.y);
   let best={err:report.ankleError[k],pole:knee.clone()};const fl=(options.floorY??0)+.07;
   for(const deg of [30,-30,60,-60,90,-90,120,-120,150,-150,180]){const c=mid.clone().add(arm.clone().applyAxisAngle(ax,deg*Math.PI/180));const e=solveLimb(rig,P('UpperLeg'),P('UpperLegTwist'),P('LowerLeg'),P('LowerLegTwist'),P('Foot'),ankle,c).error;const kp=rig.position[P('LowerLeg')].y;if(e<best.err-.005&&(options.toeContact===false||kp>=fl||e<.02)){best={err:e,pole:c};if(e<.01)break;}}
   report.ankleError[k]=solveLimb(rig,P('UpperLeg'),P('UpperLegTwist'),P('LowerLeg'),P('LowerLegTwist'),P('Foot'),ankle,best.pole).error;}}
  // GRP-010: a knee never sinks into the mat. If the solve put it below the
  // floor, turn the bend about the hip-to-ankle line until the knee clears it.
  /* MAT-005: on the ground (followBlocks) too, a skin knee pushed under the mat mid-move (the skin leg is longer than the block leg, so it overshoots the block knee) turns up off the mat, by at most 60 degrees so it stays by the block knee. */{const fl=(options.floorY??0)+(options.followBlocks?.05:.07),kp=rig.position[P('LowerLeg')];if(options.toeContact!==false&&kp.y<fl){const hp=rig.position[P('UpperLeg')].clone(),ax=ankle.clone().sub(hp);if(ax.lengthSq()>1e-6){ax.normalize();const mid=hp.clone().addScaledVector(ax,kp.clone().sub(hp).dot(ax)),arm=kp.clone().sub(mid);let best:T.Vector3|null=null;
   for(const deg of options.followBlocks?[15,-15,30,-30,45,-45,60,-60]:[20,-20,40,-40,60,-60,80,-80,100,-100]){const c=mid.clone().add(arm.clone().applyAxisAngle(ax,deg*Math.PI/180));if(c.y>=fl){best=c;break;}}
   if(best)report.ankleError[k]=solveLimb(rig,P('UpperLeg'),P('UpperLegTwist'),P('LowerLeg'),P('LowerLegTwist'),P('Foot'),ankle,best).error;}}}
  // MAT-001: when the leg can't reach its block ankle (joint limits, a shorter
  // leg), the solve can leave the foot under the mat. Swing the whole leg up
  // about the hip until the ankle is back at its height over the floor.
  if(options.toeContact!==false){rig.forward(P('UpperLeg'));const fa=(options.floorY??0)+rig.nativeRestPos[P('Foot')].y*(options.followBlocks?.75:1.2),hp=rig.position[P('UpperLeg')],ap=rig.position[P('Foot')];
   if(ap.y<fa-.005&&hp.y>fa){const v=ap.clone().sub(hp),len=v.length(),h=new T.Vector3(v.x,0,v.z),dy=fa-hp.y;const hl=Math.sqrt(Math.max(0,len*len-dy*dy));if(h.lengthSq()>1e-8){const w=h.normalize().multiplyScalar(hl).setY(dy);rig.setWorld(P('UpperLeg'),new T.Quaternion().setFromUnitVectors(v.normalize(),w.normalize()).multiply(rig.world[P('UpperLeg')]),false);rig.forward(P('UpperLeg'));}}}
  shareTwist(rig,P('LowerLeg'),P('LowerLegTwist'),foot.q,.35);
  rig.setWorld(P('Foot'),foot.q);rig.forward(P('Foot'));
 });
 if(options.toeContact!==false){rig.forward();for(const side of ['left','right'] as const)footClear(rig,side,options.floorY??0,b);toeContact(rig,options.floorY??0,b);}
 rig.forward();
 return report;
}
