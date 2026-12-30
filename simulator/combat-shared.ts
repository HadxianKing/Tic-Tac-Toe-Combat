import {solve2BoneIK,safeLimbQuat,safeGloveQuat,solveArticulatedFoot} from './vendor/rfc/src/fighter/kinematics/LimbKinematics.js';
import type {BodyPose} from './recovery';
import * as T from 'three';
// Shared attack movement and contact radius; values copied from the two-fighter reference.
export type CombatVector={x:number,z:number};
// AIM-001 range assist: how far (root to root) each hand strike lands
// cleanly, measured in the crowd runtime against a standing opponent. A
// target up to ASSIST_RANGE beyond it draws a short step-in during the first
// part of the strike, so a punch thrown at about the right range connects
// without a perfectly measured distance. Further out it still misses, and
// guards, slips and movement still stop it.
export const STRIKE_REACH:Record<string,number>={jab:1.27,cross:1.17,leadHook:1.15,rearHook:1.05,leadBodyPunch:1.2,rearBodyPunch:1.1,leadBodyHook:1.1,rearBodyHook:1.0};
export const ASSIST_RANGE=.15,ASSIST_WINDOW=.30;
export function rangeAssist(strike:string|null,time:number,gap:number|undefined):number{
 const reach=strike?STRIKE_REACH[strike]:undefined;if(reach===undefined||gap===undefined||!Number.isFinite(gap)||time>=ASSIST_WINDOW)return 0;
 const short=gap-reach;if(short<=0||short>ASSIST_RANGE)return 0;return short/ASSIST_WINDOW;
}
export function attackDrive(command:CombatVector,strike:string|null,time:number,free:boolean,toward:CombatVector,allowStiff=true,gap?:number):CombatVector {
 if(!free)return /HighKick|BodyKick/.test(strike??'')?{x:0,z:0}:command;
 const assist=rangeAssist(strike,time,gap);if(assist>0)return {x:command.x+toward.x*assist,z:command.z+toward.z*assist};
 if(/HighKick|BodyKick/.test(strike??''))return {x:0,z:0};
 if(/Leap|Gazelle|Overhand/.test(strike??'')&&time<.36)return {x:toward.x*1.8,z:toward.z*1.8};
 if(strike==='rearExtended'&&time<.32&&allowStiff)return {x:command.x+toward.x*.78,z:command.z+toward.z*.78};
 if((strike==='leadKick'||strike==='rearKick')&&time<.38){const drive=strike==='leadKick'?.20:1.25;return {x:toward.x*drive,z:toward.z*drive};}
 return command;
}
export function strikeContactRadius(strike:string):number {return /elbow/i.test(strike)?.095:/knee|kick/i.test(strike)?.12:.105;}

// Anatomical point on RFC collider/pose, using the reference duel offsets.
export function strikeContactSpec(strike:string):{part:'UpperArm'|'Shin'|'Foot'|'Glove',offsetY:number}{if(/elbow/i.test(strike))return {part:'UpperArm',offsetY:-.175};if(/knee/i.test(strike))return {part:'Shin',offsetY:.20};if(/HighKick|BodyKick/.test(strike))return {part:'Shin',offsetY:-.16};if(/kick/i.test(strike))return {part:'Foot',offsetY:0};return {part:'Glove',offsetY:0};}

// Anatomical knee trajectory copied from the duel reference. No added reach or hit authority.
export function kneeTrajectory(hip:T.Vector3,oldKnee:T.Vector3,target:T.Vector3,dir:T.Vector3,w:number){
 const goal=target.clone().sub(hip);goal.setLength(Math.min(.42,goal.length()));
 const knee=oldKnee.clone().lerp(hip.clone().add(goal),w).sub(hip).setLength(.42).add(hip);
 const ankle=knee.clone().addScaledVector(dir,-.22*w).add(new T.Vector3(0,-.40+.07*w,0));ankle.sub(knee).setLength(.40).add(knee);
 return {knee,ankle};
}

// Anatomical side mapping is independent of camera and shared across adapters.
export function strikeSideIndex(strike:string,southpaw=false):0|1{return (((strike.startsWith('lead')||['jab','hook','shortPunch'].includes(strike))?0:1)^(southpaw?1:0)) as 0|1;}

// KP-HK-001: owner-supplied head-kick impact/apex reference (LFA 248).
// All values are animation calibration estimates, not measured joint angles.
// Keep the opponent-facing gaze independent of axial rotation and rebuild both
// arm chains from their rotated shoulders; no detached gloves or extra reach.
export const HEAD_KICK_APEX={pelvisYaw:1.36,chestYaw:1.57,armHipBack:.075,armHipDrop:.16,armHipOut:.145,legReach:.8185,minElevation:15,jawDrop:.12} as const;
// Exact high-kick IK keeps the ankle and knee on a connected, near-extended
// chain. The older generic IK intentionally reserves 5 mm of reach and its
// upward knee hint tilts the thigh above the shin. Use the open kick-side
// bend plane instead, converging to a small positive knee flexion at apex.
function highKickKnee(hip:T.Vector3,ankle:T.Vector3,hint:T.Vector3){
 const axis=ankle.clone().sub(hip),d=axis.length();axis.normalize();
 const along=(.42*.42+d*d-.40*.40)/(2*d),perp=Math.sqrt(Math.max(0,.42*.42-along*along));
 const bend=hint.clone().addScaledVector(axis,-hint.dot(axis)).normalize();
 if(bend.lengthSq()<.001)bend.set(0,1,0).addScaledVector(axis,-axis.y).normalize();
 return hip.clone().addScaledVector(axis,along).addScaledVector(bend,perp);
}
// KP-HK-002: phase markers from the owner's Dec 22 video. The step and
// counter-coil precede leg lift; pelvis release leads chest/arm release.
// Keep the existing action length and contact-limited apex intact.
export function highKickSequence(phase:number){
 const f=(a:number,b:number)=>T.MathUtils.smoothstep(phase,a,b);
 const settle=1-f(.76,.91),step=f(.015,.15)*(1-f(.91,.995));
 return {step,stepLift:.045*Math.sin(Math.PI*f(.015,.15))+.025*Math.sin(Math.PI*f(.91,.995)),
  load:f(0,.12)*(1-f(.15,.31)),cross:f(.01,.13)*(1-f(.19,.35)),
  leg:f(.13,.30)*settle,hips:f(.12,.27)*settle,chest:f(.18,.34)*settle,arm:f(.19,.36),
  sweep:f(.18,.255)*(1-f(.27,.36))};
}
type HighKickSequence=ReturnType<typeof highKickSequence>;
function applyHeadKickUpperPose(p:BodyPose,j:0|1,w:number,dir:T.Vector3,goal:T.Vector3,seq:HighKickSequence,rawWeight:number){
 const up=new T.Vector3(0,1,0),lateral=new T.Vector3(-dir.z,0,dir.x),sign=j===0?-1:1;
 // +X is the canonical rig's facial forward axis. Keep the gaze on the
 // opponent even while the chest opens nearly perpendicular to that line.
 const gaze=goal.clone().sub(p.head.p);
 if(gaze.lengthSq()>1e-6){
  const yaw=Math.atan2(-gaze.z,gaze.x),pitch=T.MathUtils.clamp(Math.atan2(gaze.y,Math.hypot(gaze.x,gaze.z)),-.30,.30);
  const look=new T.Quaternion().setFromEuler(new T.Euler(0,yaw,pitch,'YXZ'));
  const gazeWeight=Math.max(rawWeight,seq.load);p.head.q.slerp(look,gazeWeight);p.neck.q.slerp(look,.55*gazeWeight);
 }
 // The owner's corrected reference: let the kicking-side arm descend
 // beside the ipsilateral hip, not behind the back. Work in chest space,
 // so the arm remains alongside the rotated rib cage and not the world.
 const kickingHip=p.pelvis.p.clone().add(new T.Vector3(0,-.06,sign*.15).applyQuaternion(p.pelvis.q));
 const torsoFront=new T.Vector3(1,0,0).applyQuaternion(p.chest.q);
 for(const k of [0,1]){
  const side=k===0?'left':'right',upper=p[side+'UpperArm'],glove=p[side+'Glove'],armActivity=Math.max(w,seq.cross,seq.sweep,seq.load);
  const shoulder=upper.p.clone().add(new T.Vector3(0,.175,0).applyQuaternion(upper.q));
  if(k===j)shoulder.addScaledVector(dir,.035*seq.load).addScaledVector(up,.025*seq.load);
  const outward=new T.Vector3(0,0,k===0?-1:1).applyQuaternion(p.chest.q);
  const goal=k===j?kickingHip.clone().addScaledVector(up,-HEAD_KICK_APEX.armHipDrop).addScaledVector(lateral,sign*HEAD_KICK_APEX.armHipOut).addScaledVector(dir,-HEAD_KICK_APEX.armHipBack):
   p.head.p.clone().addScaledVector(dir,.20).addScaledVector(up,-.14).addScaledVector(lateral,-sign*.20);
  const wristRest=p[side+'Forearm'].p.clone().add(new T.Vector3(0,-.155,0).applyQuaternion(p[side+'Forearm'].q)),neutralOffset=glove.p.clone().sub(wristRest);
  let end:T.Vector3;
  if(k===j){
   // Cross the forearm in front of the lower face during loading, then
   // send it out along a continuous arc before the low ipsilateral finish.
   const cross=p.head.p.clone().addScaledVector(dir,.155).addScaledVector(up,-.105).addScaledVector(lateral,-sign*.125);
   const arc=p.head.p.clone().addScaledVector(dir,.23).addScaledVector(lateral,sign*.38).addScaledVector(up,-.30);
   end=wristRest.lerp(cross,seq.cross).lerp(goal,w*seq.arm).lerp(arc,seq.sweep*.73);
  }else end=wristRest.lerp(goal,Math.max(w,seq.load*.75));
  const reach=end.clone().sub(shoulder);
  if(reach.length()>.65)end.copy(shoulder).add(reach.setLength(.65));
  if(reach.length()<.145)end.copy(shoulder).add(reach.lengthSq()>1e-8?reach.setLength(.145):up.clone().multiplyScalar(-.145));
  const neutralElbow=upper.p.clone().add(new T.Vector3(0,-.175,0).applyQuaternion(upper.q)).sub(shoulder).normalize();
  const bend=k===j?lateral.clone().multiplyScalar(sign).addScaledVector(dir,-.25):outward.clone().addScaledVector(up,-.65);
  const elbow=solve2BoneIK(shoulder,end,.35,.31,neutralElbow.lerp(bend.normalize(),T.MathUtils.smoothstep(armActivity,0,.65)));
  p[side+'UpperArm']={p:shoulder.clone().lerp(elbow,.5),q:safeLimbQuat(shoulder,elbow,torsoFront,up)};
  p[side+'Forearm']={p:elbow.clone().lerp(end,.5),q:safeLimbQuat(elbow,end,torsoFront,up)};
  // Recalculate the wrist roll from the new arm, rather than carrying the
  // old guard quaternion through a large rotation.
  // At the loaded/extended frames the glove follows the IK wrist; fade
  // back to the neutral mesh offset and roll as the arm returns to guard.
  const active=T.MathUtils.smoothstep(armActivity,0,.4);
  p[side+'Glove']={p:end.clone().addScaledVector(neutralOffset,1-active),q:glove.q.clone().slerp(safeGloveQuat(elbow,end,k===j?torsoFront:dir),active)};
 }
}
// Reference Cannon leg-pose geometry shared with the crowd adapter. Bone lengths and radii unchanged.
export function applyLegStrikePose(p:BodyPose,strike:string,j:0|1,w:number,phase:number,dir:T.Vector3,forward:T.Vector3,target:()=>T.Vector3,turnWeight=w){
 if(w<=1e-6)return;
 const s=j===0?'left':'right',up=new T.Vector3(0,1,0),high=/HighKick/.test(strike),seq=high?highKickSequence(phase):null,rawWeight=w;
 const originalAnkle=high?p[s+'Shin'].p.clone().add(new T.Vector3(0,-.20,0).applyQuaternion(p[s+'Shin'].q)):null;
 if(seq)w*=seq.leg;
      if(/knee/i.test(strike)){
        const drive=.17*w;for(const n of ['pelvis','abdomen','chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove'])p[n].p.addScaledVector(dir,drive);
        const support=j===0?'right':'left',supportHip=p.pelvis.p.clone().add(new T.Vector3(0,-.06,j===0?.15:-.15).applyQuaternion(p.pelvis.q)),supportAnkle=p[support+'Shin'].p.clone().add(new T.Vector3(0,-.20,0).applyQuaternion(p[support+'Shin'].q));
        const sk=solve2BoneIK(supportHip,supportAnkle,.42,.40,forward);p[support+'Thigh']={p:supportHip.clone().lerp(sk,.5),q:safeLimbQuat(supportHip,sk,forward,up)};p[support+'Shin']={p:sk.clone().lerp(supportAnkle,.5),q:safeLimbQuat(sk,supportAnkle,forward,up)};
      }
      const round=/BodyKick/.test(strike)||high, lift=high?1:.55;
      if(round){
        // Pivot over the planted foot, elevate the kicking hip by rolling the pelvis,
        // and counter-lean the upper body. No artificial leg length increase.
        const support=j===0?'right':'left',supportAnkle=p[support+'Shin'].p.clone().add(new T.Vector3(0,-.20,0).applyQuaternion(p[support+'Shin'].q));
        // The support-foot step is a local, bounded animated plant, not
        // extra character-root advance or an automatic range bonus.
        const stepOffset=seq?dir.clone().multiplyScalar(.105*seq.step).addScaledVector(new T.Vector3(-dir.z,0,dir.x), (j===0?1:-1)*.025*seq.step).addScaledVector(up,seq.stepLift):new T.Vector3();
        supportAnkle.add(stepOffset);
        supportAnkle.y+=.125*w*lift; // rise onto the ball of the supporting foot
        const sideAxis=new T.Vector3(0,0,j===0?-1:1).applyQuaternion(p.pelvis.q).setY(0).normalize();
        const rollAxis=new T.Vector3().crossVectors(sideAxis,up).normalize(),pivot=p.pelvis.p.clone();
        const roll=new T.Quaternion().setFromAxisAngle(rollAxis,.96*w*lift),yaw=new T.Quaternion().setFromAxisAngle(up,(j===0?-1:1)*(high?HEAD_KICK_APEX.pelvisYaw*Math.min(turnWeight,rawWeight*seq!.hips)-.23*seq!.load:1.36*w));
        const twist=yaw.clone().multiply(roll);
        p.pelvis.q.premultiply(twist);p.pelvis.p.addScaledVector(dir,.14*w).addScaledVector(up,.175*w*lift);
        if(seq)p.pelvis.p.addScaledVector(dir,.065*seq.step*(1-w)).addScaledVector(up,-.035*seq.load);
        const sh=p.pelvis.p.clone().add(new T.Vector3(0,-.06,j===0?.15:-.15).applyQuaternion(p.pelvis.q));
        const reach=sh.clone().sub(supportAnkle);if(reach.length()>.817)p.pelvis.p.add(supportAnkle.clone().add(reach.setLength(.817)).sub(sh));
        // Find a feasible small hip correction toward head height, respecting both leg lengths.
        const supportOffset=new T.Vector3(0,-.06,j===0?.15:-.15).applyQuaternion(p.pelvis.q),kickOffset=new T.Vector3(0,-.06,j===0?-.15:.15).applyQuaternion(p.pelvis.q),headGoal=target().setY(target().y-HEAD_KICK_APEX.jawDrop),baseHip=p.pelvis.p.clone();let best=baseHip.clone(),cost=Math.max(0,baseHip.clone().add(kickOffset).distanceTo(headGoal)-.80);
        if(cost>.005&&w>.20){for(const dx of [0,.045,.09,.135,.18])for(const dy of [0,.045,.09,.135]){const candidate=baseHip.clone().addScaledVector(dir,dx*w).addScaledVector(up,dy*w);const sh=candidate.clone().add(supportOffset),reach=sh.clone().sub(supportAnkle);if(reach.length()>.817)candidate.add(supportAnkle.clone().add(reach.setLength(.817)).sub(sh));const error=Math.max(0,candidate.clone().add(kickOffset).distanceTo(headGoal)-.80)+candidate.distanceTo(baseHip)*.035;if(error<cost&&candidate.distanceTo(baseHip)<.23){cost=error;best=candidate;}}p.pelvis.p.copy(best);}
        // While the second foot still rests on the floor, limit the load
        // shift using both leg reach constraints. The support stays planted.
        if(seq&&w<.05&&originalAnkle)for(let pass=0;pass<4;pass++)for(const [offset,ank] of [[supportOffset,supportAnkle],[kickOffset,originalAnkle]] as const){
          const h=p.pelvis.p.clone().add(offset),r=h.clone().sub(ank);
          if(r.length()>.815)p.pelvis.p.add(ank.clone().add(r.setLength(.815)).sub(h));
        }
        const actualHip=p.pelvis.p.clone().add(supportOffset);
        const sk=solve2BoneIK(actualHip,supportAnkle,.42,.40,forward);
        p[support+'Thigh']={p:actualHip.clone().lerp(sk,.5),q:safeLimbQuat(actualHip,sk,forward,up)};p[support+'Shin']={p:sk.clone().lerp(supportAnkle,.5),q:safeLimbQuat(sk,supportAnkle,forward,up)};
        const supportFoot=p[support+'Foot'],toeDir=forward.clone().applyQuaternion(yaw).setY(0).normalize(),heelAxis=new T.Vector3().crossVectors(up,toeDir).normalize();supportFoot.p.add(stepOffset).addScaledVector(up,.06*w);supportFoot.q.premultiply(yaw).premultiply(new T.Quaternion().setFromAxisAngle(heelAxis,.60*w));
        const chestYaw=high?new T.Quaternion().setFromAxisAngle(up,(j===0?-1:1)*(HEAD_KICK_APEX.chestYaw*Math.min(turnWeight,rawWeight*seq!.chest)-.48*seq!.load)):yaw;
        const counter=new T.Quaternion().setFromAxisAngle(new T.Vector3().crossVectors(up,dir).normalize(),-(high?.56:.66)*w*lift+(seq?.load??0)*.105).multiply(chestYaw);
        for(const n of ['abdomen','chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove']){p[n].p.sub(pivot).applyQuaternion(counter).add(p.pelvis.p);p[n].q.premultiply(counter);}
        if(high){
          // Blend the lumbar flexion between the rotated hips and rib cage,
          // rather than hinging both at the waist. Preserve their distances.
          const a=p.abdomen,rest=a.p.clone().sub(p.pelvis.p),old=a.p.clone(),q=p.pelvis.q.clone().slerp(p.chest.q,.57);
          const upOld=new T.Vector3(0,1,0).applyQuaternion(a.q),upNew=new T.Vector3(0,1,0).applyQuaternion(q);
          rest.applyQuaternion(new T.Quaternion().setFromUnitVectors(upOld,upNew));
          a.p.copy(p.pelvis.p).add(rest);a.q.copy(q);
          const fix=a.p.clone().sub(old);for(const n of ['chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove'])p[n].p.add(fix);
          applyHeadKickUpperPose(p,j,w,dir,headGoal,seq!,rawWeight);
        }
      }
      if(!round&&!/LowKick|knee/i.test(strike)){const drive=(j===0?.13:.24)*w;for(const n of ['pelvis','abdomen','chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove'])p[n].p.addScaledVector(dir,drive);const support=j===0?'right':'left',sh=p.pelvis.p.clone().add(new T.Vector3(0,-.06,j===0?.15:-.15).applyQuaternion(p.pelvis.q)),ank=p[support+'Shin'].p.clone().add(new T.Vector3(0,-.20,0).applyQuaternion(p[support+'Shin'].q));const offset=sh.clone().sub(ank);if(offset.length()>.817){const fix=ank.clone().add(offset.setLength(.817)).sub(sh);for(const n of ['pelvis','abdomen','chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove'])p[n].p.add(fix);}const h=p.pelvis.p.clone().add(new T.Vector3(0,-.06,j===0?.15:-.15).applyQuaternion(p.pelvis.q)),k=solve2BoneIK(h,ank,.42,.40,forward);p[support+'Thigh']={p:h.clone().lerp(k,.5),q:safeLimbQuat(h,k,forward,up)};p[support+'Shin']={p:k.clone().lerp(ank,.5),q:safeLimbQuat(k,ank,forward,up)};}
      const hip=p.pelvis.p.clone().add(new T.Vector3(0,-.06,j===0?-.15:.15).applyQuaternion(p.pelvis.q));
      const old=p[s+'Shin'].p.clone().add(new T.Vector3(0,.20,0).applyQuaternion(p[s+'Shin'].q));
      let knee:T.Vector3,ankle:T.Vector3;
      if(/kick/i.test(strike)){
        const rest=p[s+'Shin'].p.clone().add(new T.Vector3(0,-.20,0).applyQuaternion(p[s+'Shin'].q));
        const goal=target().addScaledVector(dir,-.025),lateral=new T.Vector3(-dir.z,0,dir.x);/* AIM-003: a head kick lands with the shin and instep on the jaw, so the ankle aims below the head's centre and the leg travels forward, not up over the head. */if(high)goal.y-=HEAD_KICK_APEX.jawDrop;if(round){goal.addScaledVector(lateral,(j===0?-1:1)*(.5-phase)*.45);goal.y+=.045;}
        if(high){
          // A head kick must still be a head kick when it misses. Do not
          // flatten the aiming vector merely because the opponent is distant.
          const v=goal.clone().sub(hip),horizontal=v.clone().setY(0);
          if(horizontal.lengthSq()<1e-8)horizontal.copy(dir);horizontal.normalize();
          // AIM-002: aim the extended foot at head height, not above it. The
          // floor is the angle that lifts a fully extended leg to the target's
          // height, so an out-of-range head kick still passes head-high instead
          // of sailing over the head; nearer targets use the direct line.
          const headHeight=Math.asin(T.MathUtils.clamp(v.y/HEAD_KICK_APEX.legReach,-1,1));
          const elevation=T.MathUtils.clamp(Math.max(Math.atan2(v.y,Math.hypot(v.x,v.z)),headHeight),T.MathUtils.degToRad(HEAD_KICK_APEX.minElevation),T.MathUtils.degToRad(75));
          const aim=horizontal.multiplyScalar(Math.cos(elevation)).addScaledVector(up,Math.sin(elevation));
          // Interpolate direction separately from extension. Linear blending
          // of ankle positions had shortened the leg through the impact window
          // and made the shin almost horizontal, even with a correct apex.
          const from=rest.clone().sub(hip),restReach=T.MathUtils.clamp(from.length(),.08,.815);from.normalize();
          const rise=T.MathUtils.smoothstep(w,.12,.88),extend=T.MathUtils.smoothstep(w,.36,.92);
          const q=new T.Quaternion().slerp(new T.Quaternion().setFromUnitVectors(from,aim),rise);
          const reach=T.MathUtils.lerp(T.MathUtils.lerp(restReach,.49,T.MathUtils.smoothstep(w,0,.46)),HEAD_KICK_APEX.legReach,extend);
          ankle=hip.clone().addScaledVector(from.applyQuaternion(q),reach);
          const bend=forward.clone().lerp(up,T.MathUtils.smoothstep(w,.06,.36)).lerp(lateral.clone().multiplyScalar(j===0?-1:1).addScaledVector(up,.15),extend);
          knee=highKickKnee(hip,ankle,bend);
        }else{
          const v=goal.sub(hip);v.setLength(Math.min(.80,v.length()));ankle=rest.lerp(hip.clone().add(v),w);const off=ankle.clone().sub(hip);if(off.length()>.815)ankle.copy(hip).add(off.setLength(.815));
          knee=solve2BoneIK(hip,ankle,.42,.40,new T.Vector3(0,1,0).addScaledVector(dir,.2));
        }
      }else{
        ({knee,ankle}=kneeTrajectory(hip,old,target(),dir,w));
      }
      p[s+'Thigh']={p:hip.clone().lerp(knee,.5),q:safeLimbQuat(hip,knee,forward,up)};
      p[s+'Shin']={p:knee.clone().lerp(ankle,.5),q:safeLimbQuat(knee,ankle,forward,up)};
      const foot={p:ankle.clone().addScaledVector(dir,/kick/i.test(strike)?.08*w:0).add(new T.Vector3(0,-.035,0)),q:p[s+'Foot'].q};
      if(high){
        // Keep the neutral foot placement continuous while the other foot
        // steps; blend into the articulated striking foot during leg lift.
        const neutralFoot=p[s+'Foot'].p.clone().add(ankle.clone().sub(originalAnkle!));
        foot.p.copy(neutralFoot.lerp(foot.p.clone(),T.MathUtils.smoothstep(w,0,.25)));
        const articulated=solveArticulatedFoot(ankle,knee,p[s+'Shin'].q,foot.p,foot.q,true,'ROUNDHOUSE',w,dir,up);
        // The visual foot's canonical forward axis is +X, whereas the
        // distal shin is -Y. Near extension, articulate the ankle so toes
        // continue up the kick line instead of pointing down from the shin.
        articulated.q=p[s+'Shin'].q.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-1.18));
        const footWeight=T.MathUtils.smoothstep(w,.25,.88);
        foot.p.lerp(articulated.p,footWeight);foot.q=foot.q.clone().slerp(articulated.q,footWeight);
      }
      p[s+'Foot']=foot;

}
export function nearestLegTarget(a:T.Vector3,b:T.Vector3,attacker:T.Vector3){return (a.distanceToSquared(attacker)<b.distanceToSquared(attacker)?a:b).clone();}

// Preserve the skeletal chain while producing reach from axial hip/thorax
// rotation and measured shoulder protraction. Forward body weight transfer
// translates the pelvis and torso together; re-solve legs around planted feet.
const upperChain=['abdomen','chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove'];
const chestChain=upperChain.slice(1);
// KP-GUARD-001: vendor reference uses +X forward and -Z anatomical left.
// Its positive orthodox idle yaw leads with the right hip and shoulder.
// Correct only the baseline twist, preserving animated deltas and bone lengths.
// Foot targets stay in the original stance and gait re-solves the hip sockets.
export function alignLeadStance(p:BodyPose,stanceTransition:number){
 const polarity=1-2*T.MathUtils.clamp(stanceTransition,0,1),up=new T.Vector3(0,1,0);
 const pelvisTurn=new T.Quaternion().setFromAxisAngle(up,-.64*polarity);
 const thoraxTurn=new T.Quaternion().setFromAxisAngle(up,-.16*polarity);
 const pivot=p.pelvis.p.clone(),gaze=p.head.q.clone(),neck=p.neck.q.clone();
 p.pelvis.q.premultiply(pelvisTurn);
 for(const n of upperChain){p[n].p.sub(pivot).applyQuaternion(pelvisTurn).add(pivot);p[n].q.premultiply(pelvisTurn);}
 const center=p.abdomen.p.clone();
 for(const n of chestChain){p[n].p.sub(center).applyQuaternion(thoraxTurn).add(center);p[n].q.premultiply(thoraxTurn);}
 // Preserve facing/gaze; allow modest neck counterrotation.
 p.head.q.copy(gaze);p.neck.q.slerp(neck,.65);
}

// GUARD-001 (owner review 2026-12-30): alignLeadStance turns the trunk about 46 degrees to blade
// the stance, and the vendor's idle guard (each hand straight ahead of its own shoulder) turned with
// it, so from the front both hands sat to the fighter's rear side: the lead hand in front of the
// opposite cheek and the rear hand outside the rear shoulder. In the plain stance the guard is placed
// against the head and the facing instead: the lead glove in front of the face just inside the lead
// side, the rear glove at the rear jaw, elbows down. Offsets are metres from the head centre.
export const STANCE_GUARD={lead:{fwd:.34,side:.11,up:-.18},rear:{fwd:.20,side:.04,up:-.16}};
export function placeStanceGuard(p:BodyPose,facing:number,stanceTransition:number,opts:{skip?:string[],time?:number,weight?:number}={}){
 const weight=T.MathUtils.clamp(opts.weight??1,0,1);if(weight<=0)return;
 const up=new T.Vector3(0,1,0),F=new T.Vector3(1,0,0).applyAxisAngle(up,facing),R=new T.Vector3().crossVectors(F,up).normalize();
 const leftLead=1-T.MathUtils.clamp(stanceTransition,0,1),pump=Math.sin((opts.time??0)*3)*.016;
 for(const side of ['left','right']){
  if(opts.skip?.includes(side)||!p[side+'UpperArm']||!p[side+'Forearm']||!p[side+'Glove'])continue;
  const lead=side==='left'?leftLead:1-leftLead,sign=side==='left'?-1:1,g=STANCE_GUARD;
  const fwd=T.MathUtils.lerp(g.rear.fwd,g.lead.fwd,lead)+pump*lead,lat=T.MathUtils.lerp(g.rear.side,g.lead.side,lead),lift=T.MathUtils.lerp(g.rear.up,g.lead.up,lead);
  const u=p[side+'UpperArm'],shoulder=u.p.clone().add(new T.Vector3(0,.175,0).applyQuaternion(u.q));
  const goal=p.head.p.clone().addScaledVector(F,fwd).addScaledVector(R,sign*lat).addScaledVector(up,lift);
  goal.lerp(p[side+'Glove'].p,1-weight);const v=goal.clone().sub(shoulder);if(v.length()>.64)goal.copy(shoulder).add(v.setLength(.64));
  const elbow=solve2BoneIK(shoulder,goal,.35,.31,R.clone().multiplyScalar(sign*.20).addScaledVector(up,-.94).addScaledVector(F,.10));
  const oldFore=p[side+'Forearm'].q.clone();
  p[side+'UpperArm']={p:shoulder.clone().lerp(elbow,.5),q:safeLimbQuat(shoulder,elbow,F,up)};
  p[side+'Forearm']={p:elbow.clone().lerp(goal,.5),q:safeLimbQuat(elbow,goal,F,up)};
  // The glove turns with its forearm, so the wrist keeps the bend it had.
  const turn=p[side+'Forearm'].q.clone().multiply(oldFore.invert());
  p[side+'Glove']={p:goal.clone(),q:turn.multiply(p[side+'Glove'].q.clone()).normalize()};
 }
}

export function applyHandStrikeTorsoPose(p:BodyPose,strike:string|null,j:0|1,w:number,dir:T.Vector3,tied=false){
 const up=new T.Vector3(0,1,0),axis=new T.Vector3().crossVectors(up,dir).normalize(),sign=j===0?-1:1;
 const active=!!strike&&w>1e-6,hook=!!strike&&/Hook$|Extended$|Overhand|Elbow/.test(strike),body=!!strike&&/BodyPunch|BodyHook/.test(strike);
 if(!active&&!tied)return;
 const yaw=active?(hook?.78:.60)*w*sign:0,pitch=(tied?.065:0)+(active?(hook?.14:.075)*w:0);
 const pivot=p.pelvis.p.clone(),drive=dir.clone().multiplyScalar(active?(tied?.0:.12)*w:0).addScaledVector(up,body?-.07*w:0),pelvisYaw=new T.Quaternion().setFromAxisAngle(up,yaw*.24);
 // Keep feet where they are during the strike. Both hip sockets must stay
 // within reach, so the transfer may be reduced rather than extending legs.
 const sides=['left','right'],ankles=sides.map(s=>p[s+'Shin'].p.clone().add(new T.Vector3(0,-.20,0).applyQuaternion(p[s+'Shin'].q)));
 if(!tied&&active){
  p.pelvis.q.premultiply(pelvisYaw);p.pelvis.p.add(drive);
  for(let pass=0;pass<5;pass++)for(const [k,s] of sides.entries()){
   const hip=p.pelvis.p.clone().add(new T.Vector3(0,-.06,k===0?-.15:.15).applyQuaternion(p.pelvis.q)),reach=hip.clone().sub(ankles[k]);if(reach.length()>.815)p.pelvis.p.add(ankles[k].clone().add(reach.setLength(.815)).sub(hip));
  }
  for(const [k,s] of sides.entries()){
   const hip=p.pelvis.p.clone().add(new T.Vector3(0,-.06,k===0?-.15:.15).applyQuaternion(p.pelvis.q)),ankle=ankles[k],knee=solve2BoneIK(hip,ankle,.42,.40,dir);
   p[s+'Thigh']={p:hip.clone().lerp(knee,.5),q:safeLimbQuat(hip,knee,dir,up)};p[s+'Shin']={p:knee.clone().lerp(ankle,.5),q:safeLimbQuat(knee,ankle,dir,up)};
  }
 }
 const gaze=p.head.q.clone(),turn=new T.Quaternion().setFromAxisAngle(axis,pitch).premultiply(new T.Quaternion().setFromAxisAngle(up,yaw*.60));
 for(const n of upperChain){p[n].p.sub(pivot).applyQuaternion(turn).add(p.pelvis.p);p[n].q.premultiply(turn);}
 // Thoracic rotation provides reach WITHOUT stretching lumbar segments.
 const thorax=new T.Quaternion().setFromAxisAngle(up,yaw*.40),center=p.abdomen.p;
 for(const n of chestChain){p[n].p.sub(center).applyQuaternion(thorax).add(center);p[n].q.premultiply(thorax);}
 p.head.q.slerp(gaze,.92);p.neck.q.slerp(gaze,.44);
 if(active&&!tied){
  const side=j===0?'left':'right',shift=dir.clone().multiplyScalar(.065*w).addScaledVector(up,.018*w);
  for(const n of ['UpperArm','Forearm','Glove'])p[side+n].p.add(shift);
 }
}

// Reference elbow, bent hook, extended punch and uppercut limb paths.
export function armStrikeTrajectory(strike:string,j:number,w:number,progress:number,dir:T.Vector3,shoulder:T.Vector3,end:T.Vector3,elbow:T.Vector3,target:T.Vector3){const up=new T.Vector3(0,1,0);
        if(strike.includes('Elbow')){
          // Drive the actual upper-arm endpoint toward the target, within bone reach.
          const lateral=new T.Vector3(-dir.z,0,dir.x),sign=j===0?-1:1;
          const reach=target.clone().sub(shoulder),apex=shoulder.clone().add(reach.setLength(Math.min(.35,reach.length())));
          // Face-height side-to-side arc: chamber outside, cross the target,
          // then recover. Keep the glove folded toward the opposite shoulder.
          const phase=T.MathUtils.clamp(progress,0,1),arc=(.5-phase)*.52;
          const sweep=apex.clone().addScaledVector(lateral,sign*arc);sweep.y=apex.y;
          const direction=sweep.sub(shoulder).normalize();elbow.lerp(shoulder.clone().addScaledVector(direction,.35),w);elbow.sub(shoulder).setLength(.35).add(shoulder);
          // ELB-HOOK-002 (owner review 2026-12-30): the forearm folds across the chest at about 45 degrees,
          // the fist toward the opposite shoulder, so the arm lands bent about 70 degrees with the point of
          // the elbow leading (it folded straight back along the upper arm, which read as a straight arm).
          const folded=shoulder.clone().sub(elbow).normalize().multiplyScalar(.6).addScaledVector(lateral,-sign*.8).add(new T.Vector3(0,.05,0)).normalize();
          end.copy(elbow).addScaledVector(folded,.31);
          // Limit the folded wrist to the anatomical audit floor; do not collapse it into the shoulder.
          const reachToWrist=end.clone().sub(shoulder);if(reachToWrist.length()<.145){end.copy(shoulder).add(reachToWrist.lengthSq()>1e-8?reachToWrist.setLength(.145):up.clone().multiplyScalar(-.145));elbow=solve2BoneIK(shoulder,end,.35,.31,elbow.clone().sub(shoulder));}
        }else if(/Hook$/.test(strike)){
          // Vendor hook-inspired outside-in arc. Keep a bent elbow instead of
          // reaching for the target with a nearly straight arm. Both hands mirror.
          const phase=T.MathUtils.clamp(progress,0,1),side=new T.Vector3(-dir.z,0,dir.x),sign=j===0?-1:1;
          const theta=T.MathUtils.lerp(1.32,-.74,T.MathUtils.smoothstep(phase,.12,.78));
          const arc=dir.clone().multiplyScalar(Math.cos(theta)).addScaledVector(side,sign*Math.sin(theta));
          const goal=shoulder.clone().addScaledVector(arc,.49);goal.y=target.y;
          const wanted=target.clone().addScaledVector(dir,-.06).addScaledVector(side,sign*(.5-phase)*.65);
          goal.lerp(wanted,.40);end.lerp(goal,w);
          const reach=end.clone().sub(shoulder);if(reach.length()>.535)end.copy(shoulder).add(reach.setLength(.535));
          elbow=solve2BoneIK(shoulder,end,.35,.31,side.clone().multiplyScalar(sign).addScaledVector(up,.30));
        }else{
          const goal=target.clone().addScaledVector(dir,-.06);if(/Uppercut/.test(strike))goal.y-=.28*(1-w);if(strike==='rearOverhand')goal.y+=.35*Math.sin(Math.PI*Math.min(1,progress*1.6));if(/Extended$/.test(strike)){const side=new T.Vector3(-dir.z,0,dir.x),sign=j===0?-1:1,phase=progress;goal.addScaledVector(side,sign*(.5-phase)*.85);}end.lerp(goal,w);
          const v=end.clone().sub(shoulder);if(v.length()>.65)end.copy(shoulder).add(v.setLength(.65));
          elbow=solve2BoneIK(shoulder,end,.35,.31,/Extended$/.test(strike)?new T.Vector3(-dir.z,0,dir.x).multiplyScalar(j===0?-1:1).add(new T.Vector3(0,-.15,0)):new T.Vector3(0,-1,j===0?-.3:.3));
        }

 return {end,elbow};
}
export function handStrikeTarget(strike:string){return /Body(Punch|Hook)/.test(strike)?'abdomen':strike.includes('Elbow')||/Uppercut|Hook|Extended|Leap|Overhand/.test(strike)||strike==='jab'||strike==='cross'?'head':'chest';}

// Original duel leg check: actual shin interception, not a damage flag.
export function applyLegCheckPose(p:BodyPose,j:number,d:T.Vector3,forward:T.Vector3){const s=j===0?'left':'right',up=new T.Vector3(0,1,0),hip=p.pelvis.p.clone().add(new T.Vector3(0,-.06,j===0?-.15:.15).applyQuaternion(p.pelvis.q)),lateral=new T.Vector3(-d.z,0,d.x),knee=hip.clone().addScaledVector(d,.30).addScaledVector(lateral,j===0?-.10:.10).addScaledVector(up,.21),ankle=knee.clone().addScaledVector(up,-.36).addScaledVector(d,-.12);
    knee.sub(hip).setLength(.42).add(hip);ankle.sub(knee).setLength(.40).add(knee);p[s+'Thigh']={p:hip.clone().lerp(knee,.5),q:safeLimbQuat(hip,knee,forward,up)};p[s+'Shin']={p:knee.clone().lerp(ankle,.5),q:safeLimbQuat(knee,ankle,forward,up)};p[s+'Foot'].p.copy(ankle);

}

// CLN-002: in a long-range tie the arms used to lock straight at full reach. Bend from
// the hips toward the opponent instead, so the hands reach their grips with bent elbows.
export function leanIntoReach(p:BodyPose,dir:T.Vector3,goals:readonly T.Vector3[],comfortable=.50,maxAngle=.32){
 const sh=(s:string)=>p[s+'UpperArm'].p.clone().add(new T.Vector3(0,.175,0).applyQuaternion(p[s+'UpperArm'].q));
 const need=(sh('left').distanceTo(goals[0])+sh('right').distanceTo(goals[1]))/2-comfortable;if(!(need>0))return 0;
 const angle=Math.min(maxAngle,Math.asin(Math.min(1,need/.55))),axis=new T.Vector3().crossVectors(new T.Vector3(0,1,0),dir.clone().setY(0).normalize()).normalize();
 if(axis.lengthSq()<.5)return 0;const pivot=p.pelvis.p.clone();
 const turn=(n:string,a:number)=>{const q=new T.Quaternion().setFromAxisAngle(axis,a);p[n].p.sub(pivot).applyQuaternion(q).add(pivot);p[n].q.premultiply(q);};
 turn('abdomen',angle*.5);for(const n of ['chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove'])turn(n,angle);
 return angle;
}
