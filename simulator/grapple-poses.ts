import {RIG_LENGTHS} from './rig-schema';
import * as T from 'three';
import {blendPose,type BodyPose} from './recovery';
import {limitJoints} from './joint-limits';
import {strikeContact} from './body-volumes';
import {solve2BoneIK,safeLimbQuat} from './vendor/rfc/src/fighter/kinematics/LimbKinematics.js';
const U=new T.Vector3(0,1,0);
const clone=(p:BodyPose):BodyPose=>Object.fromEntries(Object.entries(p).map(([n,v])=>[n,{p:v.p.clone(),q:v.q.clone()}]));
// Procedural paired poses, not mocap. Local positions are tied to a common
// anchor and facing direction; IK retains limb lengths and floor clearance.
// Half guard (GRP-011), from the owner's description and reference pictures: what never
// varies is the legs. The bottom fighter's left leg traps the top fighter's left leg,
// hooking it from the inside, and his right leg comes over the top of that thigh so the
// two lock in a figure four around it, a foot each side of the calf. The top fighter's
// right leg stays free with its knee up by the bottom fighter's stomach. Upper bodies
// vary; here the top's chest is down with an underhook and a hand posted. Points are
// world-side offsets from the pair's anchor along forward (x), up (y) and right (z).
export const HGP={topH:.50,topX:.28,topZ:.16/* owner 2026-12-29: the bottom's leg splits his crotch, hips off to one side */,topPitch:1.42,botH:.17,botX:.34,botPitch:-1.52,
 // Owner review 2026-12-29 (his own words): both left legs cross. The top's left (inside) knee is on
 // the mat between the bottom's legs, and his left calf passes under the bottom's left leg to the
 // outside, foot back by his own seat. The bottom's left knee points up between the top's legs and
 // that leg crosses over the top's left calf, the ankle coming back inside toward his own seat.
 // The bottom's right leg stays outside the top's left thigh, knee up; the top's right knee posts out.
 topTrappedFoot:[-.10,.07,.38] as [number,number,number]/* owner 2026-12-29: about a 90 degree bend, the ankle under and outside toward his own body */,topTrappedKnee:[-.03,.07,.00] as [number,number,number],
 topFreeFoot:[-.16,.07,.56] as [number,number,number],topFreeKnee:[.30,.08,.46] as [number,number,number],
 botTrapFoot:[-.28,.13,.05] as [number,number,number],botTrapKnee:[.02,.32,.10] as [number,number,number],
 botLockFoot:[-.25,.07,-.35] as [number,number,number],botLockKnee:[.05,.36,-.42] as [number,number,number],
 topUnderhook:[.86,.16,-.24] as [number,number,number],topPost:[.82,.07,.33] as [number,number,number],
 botFrame:[.74,.56,.28] as [number,number,number],botUnderhook:[.58,.56,-.22] as [number,number,number]};
// Knee on belly (GRP-014, GRP-017, owner review 2026-12-29): the knee rests on the bottom
// fighter's belly and the shin folds back across it to the top fighter's own side, foot by
// the near hip, as in kneeling; it never reaches over and down the far side. From the primary reference: the top fighter
// kneels upright, side on, his left shin across the bottom fighter's belly and his left
// hand on the torso. The right leg posts far out to the side, a T with the bottom
// fighter's body: the foot flat about level with the belly, midway between head and
// feet, out of reach of the bottom fighter's arms, knee bent and always up.
// Side -1 mirrors it.
export const KBP={faceHead:.75/* owner 2026-12-29: chest turned toward his head so the posted knee bends forward */,hipH:.64,hipX:.16,hipZ:.42,pitch:.10,
 bellyKnee:[.28,.40,.02] as [number,number,number],bellyShin:[-.20,-.72,.66] as [number,number,number],bellyKneeFoot:[.00,.22,-.26] as [number,number,number],postFoot:[.60,.07,.80] as [number,number,number]/* owner 2026-12-29: posted leg up, foot flat out wide, knee high */,postKnee:[.55,.55,.70] as [number,number,number],postToe:[.85,0,.40] as [number,number,number],
 stomachHand:[.36,.41,.02] as [number,number,number],botHand:[.40,.30,.30] as [number,number,number],botFrame:[.74,.56,.28] as [number,number,number],botGuard:[.64,.60,-.10] as [number,number,number],readyHand:[.30,.88,.12] as [number,number,number]};
// Mount: the bottom fighter's hands shield the face, in sight above it (owner review 2026-12-28).
export const MBP={shield:[.66,.47,.10] as [number,number,number]};/* owner review 2026-12-29: a high guard, both gloves over the face, elbows tucked toward the chest */
// One knee: the top fighter's hands lock round the kneeling fighter's waist.
export const OKP={hand:[.24,.58,.07] as [number,number,number]};
export function grapplePose(base:BodyPose,anchor:T.Vector3,forward:T.Vector3,stage:number,top:boolean,engine:'cannon'|'rapier',strike=0,hand=0,target?:BodyPose,crawlPhase=0,advanced:'mount'|'knee-on-belly'='mount',side:1|-1=1,elbow=false):BodyPose{
 const F=forward.clone().setY(0).normalize(),R=new T.Vector3(-F.z,0,F.x),p=clone(base),c=engine==='cannon';
 const center=anchor.clone().setY(0),point=(x:number,y:number,z:number)=>center.clone().addScaledVector(F,x).addScaledVector(U,y).addScaledVector(R,z);
 const kneeBelly=stage===4&&advanced==='knee-on-belly';
 // VOL-003: under knee on belly the near arm is pinned by the knee; the bottom fighter punches with the far hand.
 if(kneeBelly&&!top&&strike>0)hand=side===1?1:0;
 // Rear body lock is a standing position: knees keep an athletic bend (owner review GRP-002).
 // Back control sits on the mat: the top fighter behind with both feet hooked
 // inside the bottom fighter's thighs, the bottom fighter seated and leaning back
 // into him (GRP-007; it read as a piggyback ride before).
 // Knee on belly lays the shin across the stomach, the other foot posted out;
 // in a rear body lock or on one knee the top fighter's hands lock in front of
 // the waist (GRP-008).
 // Top half guard kneels on both knees, shins back along the mat; the bottom
 // fighter's legs wrap the top's one trapped leg, a foot each side of it (owner review GRP-006).
 const HG=stage===0;
 const h=HG?(top?HGP.topH:HGP.botH):kneeBelly&&top?KBP.hipH:top?[.50,.67,.81,.86,.55,.24][stage]:[.25,.46,.50,.86,.20,.24][stage];
 const x=HG?(top?HGP.topX:HGP.botX):kneeBelly&&top?KBP.hipX:top?[-.17,-.34,-.38,-.37,.03,-.30][stage]:[.17,.05,.04,.03,.10,.02][stage];
 const hip=point(x,h,kneeBelly&&top?KBP.hipZ*side:HG&&top?HGP.topZ*side:0);
 const pitch=HG?(top?HGP.topPitch:HGP.botPitch):kneeBelly&&top?KBP.pitch:top?[.85,.78,.40,.08,.36,-.12][stage]:[-1.36,1.30,.22,.04,-1.48,-.28][stage];
 const localF=kneeBelly&&top?R.clone().multiplyScalar(-side).addScaledVector(F,KBP.faceHead).normalize():((stage===0||stage===4)&&!top)?F.clone().negate():F;
 const oldF=new T.Vector3(c?1:0,0,c?0:1).applyQuaternion(base.pelvis.q).setY(0).normalize();
 const leadLeft=base.leftFoot&&base.rightFoot?base.leftFoot.p.clone().sub(base.rightFoot.p).dot(oldF)>=0:true;
 // The body's own side axis: a fighter turned to face back along F has its
 // left and right on the opposite world sides (GRP-001).
 const Rl=new T.Vector3(-localF.z,0,localF.x),mirror=kneeBelly&&top?1:Math.sign(Rl.dot(R))||1,pitchAxis=new T.Vector3().crossVectors(U,localF).normalize();
 const yaw=new T.Quaternion().setFromUnitVectors(oldF,localF),turn=new T.Quaternion().setFromAxisAngle(new T.Vector3().crossVectors(U,localF),pitch).multiply(yaw);
 for(const v of Object.values(p)){v.p.sub(base.pelvis.p).applyQuaternion(turn).add(hip);v.q.premultiply(turn);}
 function limb(a:string,b:string,e:string,start:T.Vector3,end:T.Vector3,l1:number,l2:number,hint:T.Vector3){
  const off=end.clone().sub(start);if(off.length()>l1+l2-.005)end=start.clone().add(off.setLength(l1+l2-.005));if(off.length()<.07)end=start.clone().addScaledVector(F,.07);
  const mid=solve2BoneIK(start,end,l1,l2,hint);
  for(const [n,v,w] of [[a,start,mid],[b,mid,end]] as const){p[n].p.copy(v).lerp(w,.5);p[n].q.copy(safeLimbQuat(v,w,F,U));}p[e].p.copy(end);
 }
 // GRP-015: a mounted elbow bends the top fighter down from the hips toward the face.
 if(elbow&&top&&strike>0&&stage===4){const q=new T.Quaternion().setFromAxisAngle(pitchAxis,.66*Math.min(1,strike)),pv=p.pelvis.p.clone();for(const n of Object.keys(p))if(!/Thigh|Shin|Foot|pelvis/i.test(n)){p[n].p.sub(pv).applyQuaternion(q).add(pv);p[n].q.premultiply(q);}}
 // ELB-HOOK-001: the shoulders turn into an elbow. They wind back a little as the elbow lifts, then
 // turn through toward the target as it lands (about 17 degrees each way of the start).
 if(elbow&&strike>0&&target&&c){const hs=hand===1?'right':'left',t=Math.min(1,strike),pv=p.pelvis.p.clone(),sh=p[hs+'UpperArm'].p.clone(),C=strikeContact(target,strikePart(),sh,.045);
  const turn=(ang:number)=>new T.Quaternion().setFromAxisAngle(U,ang),toward=[1,-1].map(sg=>sh.clone().sub(pv).applyQuaternion(turn(sg*.3)).add(pv).distanceTo(C)),sg=toward[0]<toward[1]?1:-1;
  const ang=sg*(t<.45?-.15*(t/.45):-.15+.45*((t-.45)/.55));const q=turn(ang);
  for(const n of Object.keys(p))if(!/Thigh|Shin|Foot|pelvis/i.test(n)){p[n].p.sub(pv).applyQuaternion(q).add(pv);p[n].q.premultiply(q);}}
 // GRD-001 (owner review 2026-12-30): a ground strike that can't reach leans the striker's upper
 // body in from the hips, up to about 35 degrees on top and 20 underneath, so the fist or elbow lands.
 if(strike>0&&target&&c){const hs=hand===1?'right':'left',L=RIG_LENGTHS[engine],ua=p[hs+'UpperArm'],fa=p[hs+'Forearm'];
  const sh=ua.p.clone().add(ua.p.clone().sub(fa.p).normalize().multiplyScalar(L[0]/2)),contact=strikeContact(target,strikePart(),sh,elbow?.05:.055);
  const need=sh.distanceTo(contact)-(elbow?L[0]-.02:L[0]+L[1]-.04);
  // BOT-ELB-001: from underneath, a target closer than the upper arm draws the shoulder back a little
  // (the elbow can only land with the arm folded at its full length).
  if(elbow&&!top&&need<-.02){const pv=p.pelvis.p.clone(),v=sh.clone().sub(pv),want=contact.clone().sub(pv),ax=new T.Vector3().crossVectors(want,v);
   if(ax.lengthSq()>1e-8){ax.normalize();const q=new T.Quaternion().setFromAxisAngle(ax,Math.min(.35,-need/Math.max(.2,v.length()))*Math.min(1,strike));for(const n of Object.keys(p))if(!/Thigh|Shin|Foot|pelvis/i.test(n)){p[n].p.sub(pv).applyQuaternion(q).add(pv);p[n].q.premultiply(q);}}}
  if(need>0){const pv=p.pelvis.p.clone(),v=sh.clone().sub(pv),want=contact.clone().sub(pv),ax=new T.Vector3().crossVectors(v,want);
   if(ax.lengthSq()>1e-8){ax.normalize();const full=v.angleTo(want),ang=Math.min(full,need/Math.max(.2,v.length()),top?.62:elbow&&!kneeBelly?.45/* GND-DMG-001: from underneath an elbow is a short crunch up into the top fighter (pinned under knee on belly there is no room, so that position keeps punches) */:kneeBelly?0:stage===4?.24:.35)/* pinned under knee on belly he can't sit up; under mount only a little */*Math.min(1,strike);const q=new T.Quaternion().setFromAxisAngle(ax,ang);
    for(const n of Object.keys(p))if(!/Thigh|Shin|Foot|pelvis/i.test(n)){p[n].p.sub(pv).applyQuaternion(q).add(pv);p[n].q.premultiply(q);}}}}
 function strikePart():'head'|'chest'|'abdomen'{return kneeBelly&&!top?'abdomen':!elbow&&(stage===0&&top||stage===1&&top)?'chest':'head';}/* ELB-HOOK-001: elbows go to the face *//* turtle: the top fighter punches the ribs, his arm can't reach round to the tucked head */
 for(let j=0;j<2;j++){
  const s=j===0?'left':'right',sign=j===0?-1:1;
  const [a,b,e,th,sh,ft]=c?['UpperArm','Forearm','Glove','Thigh','Shin','Foot'].map(n=>s+n):[' upper arm',' forearm',' hand',' thigh',' shin',' foot'].map(n=>s+n);
  const l=RIG_LENGTHS[engine];
  // Hip sockets sit in the turned pelvis, not on fixed world axes.
  const legStart=c?p[th].p.clone().add(new T.Vector3(0,l[2]/2,0).applyQuaternion(p[th].q)):hip.clone().addScaledVector(Rl,sign*.14).add(new T.Vector3(0,-.05,0).applyAxisAngle(pitchAxis,pitch));
  const fp=(x:number,y:number,z:number)=>point(x,y,z*mirror);
  const W=(x:number,y:number,z:number)=>point(x,y,z*side),tj=side===1?0:1;/* half guard side: 1 traps the top's left leg, -1 mirrors it to his right */
  const kb=side===1?0:1;
  // GRP-019: the belly knee is placed on the belly itself and the shin laid across it toward
  // the far hip (primary reference), so the knee rests on the stomach from every angle.
  const bellyKnee=kneeBelly&&top&&j===kb?W(...KBP.bellyKnee):null,bellyDir=bellyKnee?W(...KBP.bellyShin).sub(W(0,0,0)).normalize():null;
  const foot=kneeBelly&&top?(j===kb?bellyKnee!.clone().addScaledVector(bellyDir!,l[3]*.98):W(...KBP.postFoot)):HG?(top?(j===tj?W(...HGP.topTrappedFoot):W(...HGP.topFreeFoot)):(j===tj?W(...HGP.botTrapFoot):W(...HGP.botLockFoot))):stage===4?top?fp(-.15,.08,sign*.40):kneeBelly&&sign*mirror===side?point(-.86,.10,side*.20):fp(-.57,.09,sign*.22):stage===5?top?fp(.12,.15,sign*.15):fp(.50,.07,sign*.24):stage===0&&!top?j===0?fp(-.33,.12,-.32):fp(-.30,.10,-.06):stage===1?fp(x-.50+(!top&&crawlPhase?Math.sin(crawlPhase+j*Math.PI)*.10:0),.07,sign*.23):stage===0&&top?fp(x-.44,.07,sign*.22):stage===2&&!top?j===1?fp(x-.44,.07,sign*.15):fp(x+.38,.07,sign*.19):stage===2&&j===1?fp(x-.38,.07,sign*.23):fp(x+.15,.07,sign*.20);
  // Knees bend the way the body faces; on one knee the back knee goes to the mat.
  limb(th,sh,ft,legStart,foot,l[2],l[3],kneeBelly&&top?(j===kb?bellyKnee!.clone().sub(legStart.clone().lerp(foot,.5)):W(...KBP.postKnee).sub(legStart.clone().lerp(foot,.5))):HG?W(...(top?(j===tj?HGP.topTrappedKnee:HGP.topFreeKnee):(j===tj?HGP.botTrapKnee:HGP.botLockKnee))).sub(legStart.clone().lerp(foot,.5)):kneeBelly&&!top&&sign*mirror===side?U.clone().multiplyScalar(.15).addScaledVector(R,side*.5):(stage===0||stage===4)&&!top?U.clone().addScaledVector(Rl,sign*.35):(stage===2&&!top&&j===1)||(stage===0&&top)?U.clone().negate().addScaledVector(localF,.3):localF);
  p[ft].q.copy(base[ft].q).premultiply(yaw);
  // Owner review 2026-12-29: the posted foot of knee on belly opens toward the bottom fighter's
  // head, as in a wide squat, and the belly-side foot rests on its instep behind the knee,
  // toes back, not twisted the other way.
  // Owner review 2026-12-29: the top fighter in half guard kneels laces down, soles to the
  // ceiling, each foot lying along its shin with the toes pointing back.
  if(HG&&top){const knee=new T.Vector3(0,-l[2]/2,0).applyQuaternion(p[th].q).add(p[th].p),toe=p[ft].p.clone().sub(knee).setY(0);if(toe.lengthSq()>1e-6){toe.normalize();p[ft].q.premultiply(new T.Quaternion().setFromUnitVectors(localF,toe)).premultiply(new T.Quaternion().setFromAxisAngle(toe,Math.PI));}}
  if(kneeBelly&&top){const pk=new T.Vector3(0,-l[2]/2,0).applyQuaternion(p[th].q).add(p[th].p),toe=j===kb?bellyDir!.clone().setY(0).normalize():pk.sub(legStart).setY(0).normalize()/* owner 2026-12-29: posted foot flat, toes the way the knee points */;p[ft].q.premultiply(new T.Quaternion().setFromUnitVectors(localF,toe));if(j===kb)p[ft].q.premultiply(new T.Quaternion().setFromAxisAngle(toe,Math.PI));/* owner 2026-12-29: belly-side foot laces down */}
  // GUARD-001: the ground arms hang from where the standing guard's arm line pointed. The stance guard
  // now re-solves the arms, so that point is kept in the chest's own frame: lead and rear side as the
  // vendor idle guard put it, measured to within 5 mm across both engines and stances.
  const leadArm=a.startsWith('left')===leadLeft,shoulder=p.chest.p.clone().add(new T.Vector3(leadArm?-.045:-.048,leadArm?-.053:-.100,(a.startsWith('left')?-1:1)*(leadArm?.251:.207)).applyQuaternion(p.chest.q));
  // GRP-016: a strike lands on the surface of the head or chest, not at its centre inside it.
  const landing=(at:T.Vector3,r:number)=>at.clone().add(shoulder.clone().sub(at).normalize().multiplyScalar(r));
  let goal=kneeBelly&&top?(j===kb?W(...KBP.stomachHand):W(...KBP.readyHand)):HG?(top?(j===tj?W(...HGP.topUnderhook):W(...HGP.topPost)):(j===tj?W(...HGP.botFrame):W(...HGP.botUnderhook))):stage===4?top?point(.42,.45,sign*.28):fp(MBP.shield[0],MBP.shield[1],sign*MBP.shield[2])/* owner 2026-12-29: a two-glove high guard under knee on belly too *//* each glove on its own side of the face (owner review 2026-12-29: one hand crossed the face) *//* GRP-022: under mount the hands come up as a shield in front of the face */:stage===5?top?point(.14,.55,sign*.07):point(.22,.60,sign*.11):top?(stage===2?point(OKP.hand[0],OKP.hand[1],sign*OKP.hand[2]):point(stage===0?.17:stage>=2?.18:.13,stage===0?.40:stage===1?.55:.98,sign*(stage>=2?.05:.18))):stage===1?point(.43+(crawlPhase?Math.sin(crawlPhase+j*Math.PI)*.13:0),.10,sign*.26):stage===0?point(.06,.46,sign*.24):stage===3?point(.24,1.0,sign*.11):point(.22,.72,sign*.10);
  if(strike>0&&j===hand&&!(elbow&&target))goal.lerp(target?strikeContact(target,strikePart(),shoulder,.055):top?point(.45,stage===0?.42:stage===1?.59:stage===2?.95:1.42,0):point(-.24,stage===0?.57:.95,0),strike);if(strike>0&&j===hand&&top&&!elbow)goal.y+=Math.sin(Math.PI*strike)*.20;if(strike>0&&j===hand&&target&&!elbow)goal.addScaledVector(Rl,sign*Math.sin(Math.PI*Math.min(1,strike))*.14);/* GRD-002: punches travel a hooking arc out and round, then land on the target */
  let armHint=stage===4&&!top&&!(strike>0&&j===hand)?F.clone().negate().addScaledVector(U,.35).addScaledVector(Rl,sign*.3):Rl.clone().multiplyScalar(sign).addScaledVector(U,-.3);
  // ELB-HOOK-001 (owner review 2026-12-30, reference photos): every ground elbow is thrown like a hook.
  // The elbow lifts out and up (chamber), then turns round and in with the shoulders, and the point of
  // the elbow lands on the face with the arm folded about 90 degrees or tighter and the forearm running
  // across the chest. The fist never reaches out first, so the arm is never straight.
  if(elbow&&strike>0&&j===hand&&target){const t=Math.min(1,strike),out=Rl.clone().multiplyScalar(sign),across=out.clone().negate(),C=strikeContact(target,strikePart(),shoulder,.045),dir=C.clone().sub(shoulder),d=dir.length();dir.normalize();
   const L0=l[0]-.005,L1=l[1]-.01,Ech=shoulder.clone().addScaledVector(out.clone().multiplyScalar(.75).addScaledVector(U,.55).addScaledVector(dir,.25).normalize(),L0),Eland=shoulder.clone().addScaledVector(dir,Math.min(d,L0));
   const fore=(E:T.Vector3,k:number)=>E.clone().addScaledVector(across.clone().multiplyScalar(.55+.25*k).addScaledVector(shoulder.clone().sub(E).normalize(),.6-.05*k).addScaledVector(U,.15).normalize(),L1);
   let E:T.Vector3,fist:T.Vector3;const rest=goal.clone();
   if(t<.45){const u=t/.45;E=shoulder.clone().addScaledVector(Ech.clone().sub(shoulder).normalize(),L0);fist=rest.clone().lerp(fore(Ech,0),u);}
   else{const u=(t-.45)/.55,ease=u*u*(3-2*u);E=shoulder.clone().addScaledVector(Ech.clone().sub(shoulder).normalize().lerp(Eland.clone().sub(shoulder).normalize(),ease).normalize(),Math.min(L0,Ech.distanceTo(shoulder)*(1-ease)+Eland.distanceTo(shoulder)*ease));fist=fore(E,ease);}
   goal.copy(fist);armHint=E.clone().sub(shoulder.clone().lerp(fist,.5)).normalize();}
  limb(a,b,e,shoulder,goal,l[0],l[1],armHint);
 }
 for(const v of Object.values(p))v.p.y=Math.max(.05,v.p.y);
 limitJoints(p); // JNT-001: no knee bends backward, no ankle twists or folds the wrong way
 return p;
}
export {blendPose};
