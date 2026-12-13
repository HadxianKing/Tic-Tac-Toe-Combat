import {GRAPPLE_TIMING,ClinchDownIntent,groundDefenseIntent,standingFeedback,emptyFeedback,trainingBehavior,type TrainingMode} from './grapple-policy';
import {maintainedGripStrikeAllowed,holderExitWindow} from './grips';
import {sequenceStrikeAllowed} from './combinations';
// TTTC original integration. Vendor files remain unchanged.
import * as T from 'three';
import * as C from 'cannon-es';
import RAPIER from '@dimforge/rapier3d-compat';
import * as Y from 'yuka';
import { RagdollFighter } from './vendor/rfc/src/fighter/RagdollFighter.js';
import { FighterAI } from './vendor/rfc/src/ai/FighterAI.js';
import { RigSimulation, initPhysics, STEP } from './vendor/stick-steel/lib/rig/physics';
import {FootPlanner,clampWalk,constrainArena,fenceBehind,ARENA_RADIUS} from './gait';
import {solve2BoneIK,safeLimbQuat} from './vendor/rfc/src/fighter/kinematics/LimbKinematics.js';
import {GET_UP_DURATION,recoveryFrames,recoveryPose,recoveryStage,type BodyPose} from './recovery';
import {PracticeHealth,sweptContact,type Sample} from './impact';
import {applyCannonSkin,applyRapierSkin,skinById,type VisualStyle} from './skins';
import {wrestlingConsumesMovement} from './wrestling-intent';
import {coupleClinch,ClinchContest,CLINCH_ENTRY_RANGE,RELEASE_GAP,type RadialInteraction} from './clinch-motion';
import {createOfficial} from './official';
import {defensiveMove,guardChip,rotationLeverage,baseStrikeDamage,guardInterception,HIT_REACTION_SECONDS} from './defense';
import {officialContact,officialSpacing} from './official-contact';
import {arenaRadius,turnDamageScale,ArcadeOfficial,RefereePolicy,clearanceDirection,type ArenaSize} from './arena-rules';
import {gripTargets,gripLabels,GripBook,styleGrip,retreatWindow,GRIP_SWITCH_COOLDOWN,type Grip} from './grips';
import {Grapple,type AdvancedGround,type GrappleIntent} from './grapple';
import {grapplePose,blendPose} from './grapple-poses';
import {profileFor,choice} from './profiles';
import {Actions,contextualStrike,type Action,type Strike,type Gesture} from './actions';
import {attackDrive,strikeContactRadius,strikeContactSpec,kneeTrajectory,strikeSideIndex} from './combat-shared';
const YUKA = (Y as any).Vehicle ? Y : (Y as any).default;
export const DT=1/120;
export const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
export type Input={x:number,z:number};
export type Opponent='idle'|'seek'|'vendor'|'active'|'retreat'|'pressure'|'profile'|'defensive'|TrainingMode;
export function boundedInput(x:number,z:number):Input{
  if(!Number.isFinite(x)||!Number.isFinite(z))return {x:0,z:0};
  const d=Math.max(1,Math.hypot(x,z));return {x:x/d,z:z/d};
}
// Map semantic player input to a horizontal opponent-relative movement objective.
export function relativeInput(input:Input,player:T.Vector3,opponent:T.Vector3):Input{
 const p=boundedInput(input.x,input.z);
 let fx=opponent.x-player.x,fz=opponent.z-player.z;
 const d=Math.hypot(fx,fz);if(d<1e-5){fx=1;fz=0;}else{fx/=d;fz/=d;}
 return boundedInput(-p.z*fx-p.x*fz,-p.z*fz+p.x*fx);
}
export function seekInput(from:T.Vector3,to:T.Vector3):Input{
  if(Math.hypot(from.x-to.x,from.z-to.z)<1.3)return {x:0,z:0};
  const v=new YUKA.Vehicle();v.maxSpeed=1;
  v.position.set(from.x,0,from.z);
  const target=new YUKA.Vector3(to.x,0,to.z);
  const force=new YUKA.Vector3();
  new YUKA.SeekBehavior(target).calculate(v,force);
  return boundedInput(force.x,force.z);
}
const vec=(p:any)=>new T.Vector3(p.x,p.y,p.z);
export async function createLab(engine:'cannon'|'rapier',scene=new T.Scene(),size:ArenaSize='medium',refereeEnabled=false,toughness=[1,1]){
  const limit=arenaRadius(size);
  const root=new T.Group();scene.add(root);let refereeView=false;const gripBook=new GripBook(2),contest=new ClinchContest(),downIntent=[new ClinchDownIntent(),new ClinchDownIntent()];let grappleFeedback=emptyFeedback();let preferredGrip:Grip='classic',activeGrip:Grip='classic',gripOwner=0,gripCooldown=0,returnWindow=0,aiGripChosen=false;const resolveGrip=()=>{const g=gripBook.pair(0,1);activeGrip=g.grip;gripOwner=g.owner;};const official=createOfficial(root),refPolicy=new RefereePolicy(),ordinaryOfficial=new ArcadeOfficial();const officialSerial=[-1,-1];let refHits=0;let refPosition=new T.Vector3(0,0,-2),refMessage='',refVisible=false,refGesture:'observe'|'wave'|'separate'='observe',refBreak:null|{top:number;elapsed:number;start:BodyPose[];frames:BodyPose[][]}=null,refBack=0,refTop=-1,defensive=false,defenseTie=0,lastTrainingOpponent:Opponent='idle';
  let world:any, events:any, fighters:any[], ai:any, meshes:any[][]=[];
  let ticks=0,collisionStarts=0,elapsedMs=0;
  const actions=new Actions(),practice=new PracticeHealth(toughness);const recovering=[false,false],gettingUp=[false,false],rise:[null|{start:BodyPose;frames:BodyPose[];elapsed:number},null|{start:BodyPose;frames:BodyPose[];elapsed:number}]=[null,null];let blueSerial=0,blueStrikeActive=false;const blueClinch=new Actions();let blueWait=.65,blueIndex=0,autoClinchCooldown=0,pushIssued=false,entryBy=0;let pressure=false;let guarding=false;let dispatched=0;const gaitStates:any[]=[];let lastCommand={x:0,z:0},lastBlueCommand={x:0,z:0};let clinchInteraction:RadialInteraction='neutral';let turnIntent=[0,0];
  const skinIds=['classic','classic'];let visualStyle:VisualStyle='arcade';const grapple=new Grapple();let preferredGround:AdvancedGround='knee-on-belly';grapple.setAdvanced(preferredGround);let groundBase:BodyPose[]=[],groundStart:BodyPose[]=[],groundTopIndex=0,groundRelease=false,scootClock=0,wallAssist=false,groundAnchor=new T.Vector3(),groundForward=new T.Vector3(1,0,0),groundDamage=false,level=0,guardHands=[false,false],blueGuard=false,profileIntent='Ready',profileClock=0;
  function setSkin(i:number,id:string){if(i!==0&&i!==1)return;const s=skinById(id);if(skinIds[i]===s.id&&!s.id.startsWith('custom-'))return;if(engine==='cannon')applyCannonSkin(fighters[i],s.id,i,visualStyle);else applyRapierSkin(meshes[i],s.id,i);skinIds[i]=s.id;}
  function setVisualStyle(style:VisualStyle){if(engine!=='cannon'||style===visualStyle)return false;visualStyle=style;fighters.forEach((f,i)=>applyCannonSkin(f,skinIds[i],i,style));sync();return true;}
  const fixed=engine==='cannon'?1/60:STEP;
  if(engine==='cannon'){
    world=new C.World({gravity:new C.Vec3(0,-9.81,0)});
    world.solver.iterations=24;world.solver.tolerance=.0001;
    const ground=new C.Body({mass:0,shape:new C.Box(new C.Vec3(6,.1,6)),position:new C.Vec3(0,-.1,0),collisionFilterGroup:1,collisionFilterMask:6});
    world.addBody(ground);
    for(let k=0;k<8;k++){const a=k*Math.PI/4,dist=limit+.196,b=new C.Body({mass:0,shape:new C.Box(new C.Vec3(.06,1,(limit+.196)/Math.cos(Math.PI/8)*Math.sin(Math.PI/8))),position:new C.Vec3(Math.cos(a)*dist,1,Math.sin(a)*dist),collisionFilterGroup:1,collisionFilterMask:6});b.quaternion.setFromAxisAngle(new C.Vec3(0,1,0),-a);world.addBody(b);}
    fighters=[new RagdollFighter(root,world,{name:'Red',isPlayer:true,corner:'RED',startX:-1.35,startZ:0,pantsColor:0xb74b45,shortsColor:0xb74b45}),
      new RagdollFighter(root,world,{name:'Blue',isPlayer:false,corner:'BLUE',startX:1.35,startZ:0,pantsColor:0x457bb7,shortsColor:0x457bb7})];
    fighters.forEach((f,i)=>{f.arenaRadius=limit;f.setOpponent(fighters[1-i]);f.setLockTarget(fighters[1-i]);f.reset(i?1.35:-1.35,0);f.updateMeshTransforms();});
    ai=new FighterAI(fighters[1],fighters[0]);
    world.addEventListener('beginContact',()=>collisionStarts++);
  }else{
    await initPhysics();world=new RAPIER.World({x:0,y:-9.81,z:0});world.timestep=STEP;world.numSolverIterations=12;
    events=new RAPIER.EventQueue(true);
    world.createCollider(RAPIER.ColliderDesc.cuboid(6,.1,6).setTranslation(0,-.1,0).setFriction(.85).setCollisionGroups((1<<16)|6));
    for(let k=0;k<8;k++){const a=k*Math.PI/4,dist=limit+.196,q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-a);world.createCollider(RAPIER.ColliderDesc.cuboid(.06,1,(limit+.196)/Math.cos(Math.PI/8)*Math.sin(Math.PI/8)).setTranslation(Math.cos(a)*dist,1,Math.sin(a)*dist).setRotation(q).setCollisionGroups((1<<16)|6));}
    fighters=[new RigSimulation({world,events,collisionGroups:(2<<16)|5}),new RigSimulation({world,events,collisionGroups:(4<<16)|3})];
    fighters.forEach((f,i)=>{
      f.origin.set(i?1.35:-1.35,0,0);f.heading=i?-Math.PI/2:Math.PI/2;f.setPose('guard');f.reset(true);
      meshes[i]=[...f.parts.values()].map((p:any)=>{
        const geometry=p.shape==='head'?new T.SphereGeometry(p.radius,16,12):p.shape==='foot'?new T.BoxGeometry(.144,.12,.29):p.shape==='hand'?new T.BoxGeometry(.075,.09,.11):new T.CapsuleGeometry(p.radius,Math.max(.01,p.length-2*p.radius),4,8);
        const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color:i?0x457bb7:0xb74b45}));root.add(mesh);return {mesh,part:p};
      });
    });
  }
  const position=(i:number)=>vec(engine==='cannon'?fighters[i].pelvis.position:fighters[i].parts.get('pelvis').body.translation());
  const sides=['left','right'];
  const up=new T.Vector3(0,1,0);
  function rootRotation(i:number){const f=fighters[i];return new T.Quaternion().setFromAxisAngle(up,engine==='cannon'?f.facingAngle:f.heading);}
  function rootPoint(i:number){return engine==='cannon'?fighters[i].rootPosition.clone():fighters[i].origin.clone();}
  function initGait(i:number){
    const f=fighters[i],r=rootRotation(i),root=rootPoint(i),inv=r.clone().invert();
    const feet=engine==='cannon'?sides.map(s=>{const shin=f.currentPoseTarget[s+'Shin'];return shin.p.clone().add(new T.Vector3(0,-.20,0).applyQuaternion(shin.q));}):sides.map(s=>f.targets[s+'Foot'].clone().applyQuaternion(r).add(root));
    const offsets=feet.map(p=>p.clone().sub(root).applyQuaternion(inv));
    const footOffsets=engine==='cannon'?sides.map((s,j)=>f.currentPoseTarget[s+'Foot'].p.clone().sub(feet[j]).applyQuaternion(inv)):[];
    const footRot=engine==='cannon'?sides.map(s=>inv.clone().multiply(f.currentPoseTarget[s+'Foot'].q)):[];
    gaitStates[i]={plan:new FootPlanner(feet),offsets,footOffsets,footRot};
  }
  fighters.forEach((_,i)=>initGait(i));
  function gaitFeet(i:number,velocity:T.Vector3){
    const g=gaitStates[i],r=rootRotation(i),root=rootPoint(i);
    const desired=g.offsets.map((p:T.Vector3)=>p.clone().applyQuaternion(r).add(root));
    return g.plan.advance(desired,velocity,fixed);
  }
  function cannonGait(i:number){
    const f=fighters[i],p=f.currentPoseTarget;
    if(!p||f.limp||f.ragdollMode!=='HYBRID'||f.getUpTimer>0||(f.state==='STRIKING'&&!['JAB','CROSS'].includes(f.strikeType))||f.jumpState!=='GROUNDED'||f.isRocked){gaitStates[i].suspended=true;return;}
    if(gaitStates[i].suspended)initGait(i);
    if(i===0&&level>0){for(const n of ['pelvis','abdomen','chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove'])p[n].p.y-=level;}
    const feet=gaitFeet(i,f.rootVelocity),r=rootRotation(i),g=gaitStates[i],forward=new T.Vector3(1,0,0).applyQuaternion(r);
    sides.forEach((s,j)=>{
      const hip=p.pelvis.p.clone().add(new T.Vector3(0,-.06,j===0?-.15:.15).applyQuaternion(p.pelvis.q));
      const ankle=feet[j].clone(),difference=ankle.clone().sub(hip);
      if(difference.length()>.815)ankle.copy(hip).add(difference.setLength(.815));
      const knee=solve2BoneIK(hip,ankle,.42,.40,forward);
      p[s+'Thigh']={p:hip.clone().lerp(knee,.5),q:safeLimbQuat(hip,knee,forward,up)};
      p[s+'Shin']={p:knee.clone().lerp(ankle,.5),q:safeLimbQuat(knee,ankle,forward,up)};
      p[s+'Foot']={p:ankle.clone().add(g.footOffsets[j].clone().applyQuaternion(r)),q:r.clone().multiply(g.footRot[j])};
    });
  }
  function bodyPoints(){const pts=fighters.flatMap(f=>engine==='cannon'?f.bodies.map((b:any)=>vec(b.position)):[...f.parts.values()].map((p:any)=>vec(p.body.translation())));return refVisible&&refMessage&&!refereeView?[...pts,...official.points()]:pts;}
  function footPositions(i:number){const f=fighters[i];return engine==='cannon'?sides.map(s=>vec(f[s+'Foot'].position)):sides.map(s=>vec(f.parts.get(s+' foot').body.translation()));}
  function sync(){official.sync(refPosition,groundAnchor,refGesture,refVisible&&!refereeView);official.group.rotation.z=ordinaryOfficial.down>0?Math.PI/2:0;if(ordinaryOfficial.down>0)official.group.position.y=.15;
    if(engine==='cannon'){fighters.forEach(f=>f.updateMeshTransforms());return;}
    for(const list of meshes)for(const {mesh,part} of list){mesh.position.copy(part.body.translation());mesh.quaternion.copy(part.body.rotation()).multiply(part.visualRotation);}
  }
  const handRest=engine==='rapier'?fighters.map(f=>sides.map(s=>f.targets[s+'Hand'].clone())):[];
  function handPositions(i:number){const f=fighters[i];return engine==='cannon'?sides.map(s=>vec(f[s+'Glove'].position)):sides.map(s=>vec(f.parts.get(s+' hand').body.translation()));}
  function targetPair(i:number){
    const other=fighters[1-i],dir=toward(i),lateral=new T.Vector3(-dir.z,0,dir.x);
    const head=bodyAt(1-i,'head'),neck=engine==='cannon'?bodyAt(1-i,'neck'):bodyAt(1-i,'chest').lerp(head,.72);
    // Both fighters use anatomical right at the nape, anatomical left on the
    // other fighter's right elbow/forearm. Use the actual right arm transforms.
    const elbow=engine==='cannon'?vec(other.rightUpperArm.position).add(new T.Vector3(0,-.175,0).applyQuaternion(other.rightUpperArm.quaternion)):bodyAt(1-i,'right upper arm').lerp(bodyAt(1-i,'right forearm'),.5);
    const fore=bodyAt(1-i,engine==='cannon'?'rightForearm':'right forearm');
    const closeTargets=[elbow.lerp(fore,.28).addScaledVector(dir,-.025),neck.lerp(head,.28).addScaledVector(dir,.075).addScaledVector(lateral,.085)];
    // At arm's length transition to a bent-arm shoulder/forearm frame;
    // do not pretend a distant hand is still wrapped around the nape.
    const chest=bodyAt(1-i,'chest'),gap=rootPoint(i).distanceTo(rootPoint(1-i)),w=T.MathUtils.smoothstep(gap,.88,1.18);
    const extended=[fore.clone().addScaledVector(dir,-.08),chest.clone().addScaledVector(dir,-.12).addScaledVector(lateral,.16).add(new T.Vector3(0,.10,0))];
    if(activeGrip!=='classic'){const l=(s:string,n:string)=>bodyAt(1-i,engine==='cannon'?s+n:s+(n==='Glove'?' hand':' upper arm'));const pts=gripTargets(activeGrip,i===gripOwner,{head,neck,chest,abdomen:abdomen(1-i),leftWrist:l('left','Glove'),rightWrist:l('right','Glove'),leftBiceps:l('left','UpperArm'),rightBiceps:l('right','UpperArm')},dir,sideIndex(i,'jab'));return pts.map((v,j)=>v.lerp(extended[j],activeGrip==='crossface'?Math.max(.25,w):w*.65));}
    return closeTargets.map((v,j)=>v.lerp(extended[j],w));
  }
  function attackState(i:number){return i===0?actions:blueClinch;}
  function sideIndex(i:number,strike:string){return strikeSideIndex(strike,engine==='cannon'&&fighters[i].stance==='SOUTHPAW');}
  function toward(i:number){const v=position(1-i).sub(position(i));v.y=0;return v.normalize();}
  const legStrike=(s:string|null)=>!!s&&/knee|kick/i.test(s);
  const gesturePunch=(s:string|null)=>!!s&&/^(lead|rear)(Uppercut|BodyPunch|Hook|BodyHook|Extended|Leap|GazelleHook|Overhand)$/.test(s);
  const abdomen=(i:number)=>bodyAt(i,engine==='cannon'?'abdomen':'pelvis');
  function kickGoal(i:number,strike:string){if(/HighKick/.test(strike))return bodyAt(1-i,'head');if(!/LowKick/.test(strike))return abdomen(1-i);const names=engine==='cannon'?['leftThigh','rightThigh','leftShin','rightShin']:['left thigh','right thigh','left shin','right shin'];const low=/LowKick/.test(strike),a=bodyAt(1-i,names[low?2:0]),b=bodyAt(1-i,names[low?3:1]);return a.distanceTo(position(i))<b.distanceTo(position(i))?a:b;}
  function cannonClinch(i:number,tied:boolean){
    const f=fighters[i],p=f.currentPoseTarget;if(!p||f.ragdollMode!=='HYBRID'||f.limp)return;
    const targets=tied?targetPair(i):sides.map(s=>p[s+'Glove'].p.clone()),forward=new T.Vector3(1,0,0).applyQuaternion(rootRotation(i));
    const a=attackState(i),strike=a.punch,w=a.envelope,dir=toward(i),nativeStraight=i===0&&!tied&&(strike==='jab'||strike==='cross');
    if(tied||(strike&&!legStrike(strike)&&!nativeStraight)){
      const axis=new T.Vector3().crossVectors(up,dir).normalize(),isElbow=!!strike&&strike.includes('Elbow'),isHook=!!strike&&/Hook$/.test(strike),isExtended=!!strike&&/Extended$/.test(strike),turn=new T.Quaternion().setFromAxisAngle(axis,(tied?.075:0)+(strike&&!legStrike(strike)?(tied?.28:.48)*w:0)),pivot=p.pelvis.p;
      if(isElbow||isHook||isExtended||strike==='rearOverhand'){const sign=sideIndex(i,strike!)===0?-1:1;turn.premultiply(new T.Quaternion().setFromAxisAngle(up,sign*(isElbow?.66:.78)*w));}
      for(const part of ['abdomen','chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove']){
        p[part].p.sub(pivot).applyQuaternion(turn).add(pivot).addScaledVector(dir,(tied?.025:0)+(strike&&!legStrike(strike)?(tied?.10:.16)*w:0));p[part].q.premultiply(turn);
      }
    }
    sides.forEach((s,j)=>{
      if(nativeStraight&&j===sideIndex(i,strike!))return;
      if(!tied&&(!strike||legStrike(strike)||j!==sideIndex(i,strike))&&!(i===0&&guardHands[j])&&!(i===1&&blueGuard))return;
      const upper=p[s+'UpperArm'],glove=p[s+'Glove'];
      const shoulder=upper.p.clone().add(new T.Vector3(0,.175,0).applyQuaternion(upper.q));
      const end=targets[j].clone();if(!tied&&((i===0&&guardHands[j])||(i===1&&blueGuard&&(!strike||legStrike(strike)||j!==sideIndex(i,strike))))){const incoming=attackState(1-i).punch,bodyKick=!!incoming&&/^(lead|rear)(Body)?Kick$/.test(incoming);end.copy(bodyKick?p.abdomen.p:p.head.p).addScaledVector(dir,bodyKick?.24:.13).addScaledVector(new T.Vector3(-dir.z,0,dir.x),j===0?-.18:.18).add(new T.Vector3(0,bodyKick?.10:-.08,0));}const off=end.clone().sub(shoulder);
      if(off.length()>.635)end.copy(shoulder).add(off.setLength(.635));
      let elbow=solve2BoneIK(shoulder,end,.35,.31,tied&&activeGrip==='crossface'&&i===gripOwner&&j===0?new T.Vector3(-dir.z,0,dir.x).multiplyScalar(-1):new T.Vector3(0,-1,j===0?-.3:.3));
      if(strike&&!legStrike(strike)&&j===sideIndex(i,strike)){
        const target=/Body(Punch|Hook)/.test(strike)?abdomen(1-i):bodyAt(1-i,strike.includes('Elbow')||/Uppercut|Hook|Extended|Leap|Overhand/.test(strike)?'head':'chest');
        if(strike.includes('Elbow')){
          // Drive the actual upper-arm endpoint toward the target, within bone reach.
          const lateral=new T.Vector3(-dir.z,0,dir.x),sign=j===0?-1:1;
          const reach=target.clone().sub(shoulder),apex=shoulder.clone().add(reach.setLength(Math.min(.35,reach.length())));
          // Face-height side-to-side arc: chamber outside, cross the target,
          // then recover. Keep the glove folded toward the opposite shoulder.
          const phase=T.MathUtils.clamp(a.time/a.duration,0,1),arc=(.5-phase)*.52;
          const sweep=apex.clone().addScaledVector(lateral,sign*arc);sweep.y=apex.y;
          const direction=sweep.sub(shoulder).normalize();elbow.lerp(shoulder.clone().addScaledVector(direction,.35),w);elbow.sub(shoulder).setLength(.35).add(shoulder);
          const folded=shoulder.clone().sub(elbow).addScaledVector(lateral,-sign*.18).add(new T.Vector3(0,.015,0)).normalize();
          end.copy(elbow).addScaledVector(folded,.31);
        }else if(/Hook$/.test(strike)){
          // Vendor hook-inspired outside-in arc. Keep a bent elbow instead of
          // reaching for the target with a nearly straight arm. Both hands mirror.
          const phase=T.MathUtils.clamp(a.time/a.duration,0,1),side=new T.Vector3(-dir.z,0,dir.x),sign=j===0?-1:1;
          const theta=T.MathUtils.lerp(1.32,-.74,T.MathUtils.smoothstep(phase,.12,.78));
          const arc=dir.clone().multiplyScalar(Math.cos(theta)).addScaledVector(side,sign*Math.sin(theta));
          const goal=shoulder.clone().addScaledVector(arc,.49);goal.y=target.y;
          const wanted=target.clone().addScaledVector(dir,-.06).addScaledVector(side,sign*(.5-phase)*.65);
          goal.lerp(wanted,.40);end.lerp(goal,w);
          const reach=end.clone().sub(shoulder);if(reach.length()>.535)end.copy(shoulder).add(reach.setLength(.535));
          elbow=solve2BoneIK(shoulder,end,.35,.31,side.clone().multiplyScalar(sign).addScaledVector(up,.30));
        }else{
          const goal=target.clone().addScaledVector(dir,-.06);if(/Uppercut/.test(strike))goal.y-=.28*(1-w);if(strike==='rearOverhand')goal.y+=.35*Math.sin(Math.PI*Math.min(1,a.time/a.duration*1.6));if(/Extended$/.test(strike)){const side=new T.Vector3(-dir.z,0,dir.x),sign=j===0?-1:1,phase=a.time/a.duration;goal.addScaledVector(side,sign*(.5-phase)*.85);}end.lerp(goal,w);
          const v=end.clone().sub(shoulder);if(v.length()>.65)end.copy(shoulder).add(v.setLength(.65));
          elbow=solve2BoneIK(shoulder,end,.35,.31,/Extended$/.test(strike)?new T.Vector3(-dir.z,0,dir.x).multiplyScalar(j===0?-1:1).add(new T.Vector3(0,-.15,0)):new T.Vector3(0,-1,j===0?-.3:.3));
        }
      }
      p[s+'UpperArm']={p:shoulder.clone().lerp(elbow,.5),q:safeLimbQuat(shoulder,elbow,forward,up)};
      p[s+'Forearm']={p:elbow.clone().lerp(end,.5),q:safeLimbQuat(elbow,end,forward,up)};
      p[s+'Glove']={p:end.clone(),q:glove.q};
    });
    if(strike&&legStrike(strike)){
      const j=sideIndex(i,strike),s=sides[j];
      if(/knee/i.test(strike)){
        const drive=.17*w;for(const n of ['pelvis','abdomen','chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove'])p[n].p.addScaledVector(dir,drive);
        const support=sides[1-j],supportHip=p.pelvis.p.clone().add(new T.Vector3(0,-.06,j===0?.15:-.15).applyQuaternion(p.pelvis.q)),supportAnkle=p[support+'Shin'].p.clone().add(new T.Vector3(0,-.20,0).applyQuaternion(p[support+'Shin'].q));
        const sk=solve2BoneIK(supportHip,supportAnkle,.42,.40,forward);p[support+'Thigh']={p:supportHip.clone().lerp(sk,.5),q:safeLimbQuat(supportHip,sk,forward,up)};p[support+'Shin']={p:sk.clone().lerp(supportAnkle,.5),q:safeLimbQuat(sk,supportAnkle,forward,up)};
      }
      const high=/HighKick/.test(strike);
      const round=/BodyKick/.test(strike)||high, lift=high?1:.55;
      if(round){
        // Pivot over the planted foot, elevate the kicking hip by rolling the pelvis,
        // and counter-lean the upper body. No artificial leg length increase.
        const support=sides[1-j],supportAnkle=p[support+'Shin'].p.clone().add(new T.Vector3(0,-.20,0).applyQuaternion(p[support+'Shin'].q));
        supportAnkle.y+=.125*w*lift; // rise onto the ball of the supporting foot
        const sideAxis=new T.Vector3(0,0,j===0?-1:1).applyQuaternion(p.pelvis.q).setY(0).normalize();
        const rollAxis=new T.Vector3().crossVectors(sideAxis,up).normalize(),pivot=p.pelvis.p.clone();
        const roll=new T.Quaternion().setFromAxisAngle(rollAxis,.96*w*lift),yaw=new T.Quaternion().setFromAxisAngle(up,(j===0?-1:1)*1.36*w);
        const twist=yaw.clone().multiply(roll);
        p.pelvis.q.premultiply(twist);p.pelvis.p.addScaledVector(dir,.14*w).addScaledVector(up,.175*w*lift);
        const sh=p.pelvis.p.clone().add(new T.Vector3(0,-.06,j===0?.15:-.15).applyQuaternion(p.pelvis.q));
        const reach=sh.clone().sub(supportAnkle);if(reach.length()>.817)p.pelvis.p.add(supportAnkle.clone().add(reach.setLength(.817)).sub(sh));
        // Find a feasible small hip correction toward head height, respecting both leg lengths.
        const supportOffset=new T.Vector3(0,-.06,j===0?.15:-.15).applyQuaternion(p.pelvis.q),kickOffset=new T.Vector3(0,-.06,j===0?-.15:.15).applyQuaternion(p.pelvis.q),headGoal=kickGoal(i,strike),baseHip=p.pelvis.p.clone();let best=baseHip.clone(),cost=Math.max(0,baseHip.clone().add(kickOffset).distanceTo(headGoal)-.80);
        if(cost>.005&&w>.20){for(const dx of [0,.045,.09,.135,.18])for(const dy of [0,.045,.09,.135]){const candidate=baseHip.clone().addScaledVector(dir,dx*w).addScaledVector(up,dy*w);const sh=candidate.clone().add(supportOffset),reach=sh.clone().sub(supportAnkle);if(reach.length()>.817)candidate.add(supportAnkle.clone().add(reach.setLength(.817)).sub(sh));const error=Math.max(0,candidate.clone().add(kickOffset).distanceTo(headGoal)-.80)+candidate.distanceTo(baseHip)*.035;if(error<cost&&candidate.distanceTo(baseHip)<.23){cost=error;best=candidate;}}p.pelvis.p.copy(best);}
        const actualHip=p.pelvis.p.clone().add(supportOffset);
        const sk=solve2BoneIK(actualHip,supportAnkle,.42,.40,forward);
        p[support+'Thigh']={p:actualHip.clone().lerp(sk,.5),q:safeLimbQuat(actualHip,sk,forward,up)};p[support+'Shin']={p:sk.clone().lerp(supportAnkle,.5),q:safeLimbQuat(sk,supportAnkle,forward,up)};
        const supportFoot=p[support+'Foot'],toeDir=forward.clone().applyQuaternion(yaw).setY(0).normalize(),heelAxis=new T.Vector3().crossVectors(up,toeDir).normalize();supportFoot.p.addScaledVector(up,.06*w);supportFoot.q.premultiply(yaw).premultiply(new T.Quaternion().setFromAxisAngle(heelAxis,.60*w));
        const counter=new T.Quaternion().setFromAxisAngle(new T.Vector3().crossVectors(up,dir).normalize(),-.66*w*lift).multiply(yaw);
        for(const n of ['abdomen','chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove']){p[n].p.sub(pivot).applyQuaternion(counter).add(p.pelvis.p);p[n].q.premultiply(counter);}
      }
      if(!round&&!/LowKick|knee/i.test(strike)){const drive=(j===0?.13:.24)*w;for(const n of ['pelvis','abdomen','chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove'])p[n].p.addScaledVector(dir,drive);const support=sides[1-j],sh=p.pelvis.p.clone().add(new T.Vector3(0,-.06,j===0?.15:-.15).applyQuaternion(p.pelvis.q)),ank=p[support+'Shin'].p.clone().add(new T.Vector3(0,-.20,0).applyQuaternion(p[support+'Shin'].q));const offset=sh.clone().sub(ank);if(offset.length()>.817){const fix=ank.clone().add(offset.setLength(.817)).sub(sh);for(const n of ['pelvis','abdomen','chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove'])p[n].p.add(fix);}const h=p.pelvis.p.clone().add(new T.Vector3(0,-.06,j===0?.15:-.15).applyQuaternion(p.pelvis.q)),k=solve2BoneIK(h,ank,.42,.40,forward);p[support+'Thigh']={p:h.clone().lerp(k,.5),q:safeLimbQuat(h,k,forward,up)};p[support+'Shin']={p:k.clone().lerp(ank,.5),q:safeLimbQuat(k,ank,forward,up)};}
      const hip=p.pelvis.p.clone().add(new T.Vector3(0,-.06,j===0?-.15:.15).applyQuaternion(p.pelvis.q));
      const old=p[s+'Shin'].p.clone().add(new T.Vector3(0,.20,0).applyQuaternion(p[s+'Shin'].q));
      let knee:T.Vector3,ankle:T.Vector3;
      if(/kick/i.test(strike)){
        const rest=p[s+'Shin'].p.clone().add(new T.Vector3(0,-.20,0).applyQuaternion(p[s+'Shin'].q));
        const goal=kickGoal(i,strike).addScaledVector(dir,-.025);if(round){const lateral=new T.Vector3(-dir.z,0,dir.x);goal.addScaledVector(lateral,(j===0?-1:1)*(.5-a.time/a.duration)*.45);goal.y+=.045;}const v=goal.sub(hip);v.setLength(Math.min(.80,v.length()));
        ankle=rest.lerp(hip.clone().add(v),w);const off=ankle.clone().sub(hip);if(off.length()>.815)ankle.copy(hip).add(off.setLength(.815));
        knee=solve2BoneIK(hip,ankle,.42,.40,new T.Vector3(0,1,0).addScaledVector(dir,.2));
      }else{
        ({knee,ankle}=kneeTrajectory(hip,old,bodyAt(1-i,'abdomen'),dir,w));
      }
      p[s+'Thigh']={p:hip.clone().lerp(knee,.5),q:safeLimbQuat(hip,knee,forward,up)};
      p[s+'Shin']={p:knee.clone().lerp(ankle,.5),q:safeLimbQuat(knee,ankle,forward,up)};
      p[s+'Foot']={p:ankle.clone().addScaledVector(dir,/kick/i.test(strike)?.08*w:0).add(new T.Vector3(0,-.035,0)),q:p[s+'Foot'].q};
      gaitStates[i].suspended=true;
    }
  }
  function cannonPush(i:number){const f=fighters[i],p=f.currentPoseTarget;if(!p||f.ragdollMode!=='HYBRID')return;const forward=toward(i),w=Math.sin(Math.PI*Math.min(1,actions.modeTime/.45));for(const [j,s] of sides.entries()){const upper=p[s+'UpperArm'],shoulder=upper.p.clone().add(new T.Vector3(0,.175,0).applyQuaternion(upper.q)),goal=p[s+'Glove'].p.clone().lerp(bodyAt(1-i,'chest').addScaledVector(forward,-.08),w);const d=goal.clone().sub(shoulder);if(d.length()>.64)goal.copy(shoulder).add(d.setLength(.64));const elbow=solve2BoneIK(shoulder,goal,.35,.31,new T.Vector3(0,-1,j===0?-.3:.3));p[s+'UpperArm']={p:shoulder.clone().lerp(elbow,.5),q:safeLimbQuat(shoulder,elbow,forward,up)};p[s+'Forearm']={p:elbow.clone().lerp(goal,.5),q:safeLimbQuat(elbow,goal,forward,up)};p[s+'Glove'].p.copy(goal);}}
  function rapierHands(i:number){
    const f=fighters[i];if(f.ragdoll)return;
    const a=attackState(i);f.lean=.18+(a.punch ? .28*a.envelope : 0);
    if(actions.mode==='clinch'||actions.mode==='exiting'||(actions.mode==='entering'&&position(0).distanceTo(position(1))<1.25)){
      const inv=rootRotation(i).invert();targetPair(i).forEach((v,j)=>{const goal=v.sub(f.origin).applyQuaternion(inv);const strike=a.punch;if(strike&&j===sideIndex(i,strike)){if(strike.includes('Elbow'))goal.lerp(new T.Vector3(j===0?-.04:.04,1.54,.29),a.envelope);else if(strike==='shortPunch'||gesturePunch(strike))goal.lerp((/Body(Punch|Hook)/.test(strike)?abdomen(1-i):bodyAt(1-i,/Uppercut|Hook|Extended/.test(strike)?'head':'chest')).sub(f.origin).applyQuaternion(inv),a.envelope);}f.setTarget(sides[j]+'Hand',goal);});
    }else{
      sides.forEach((s,j)=>f.setTarget(s+'Hand',handRest[i][j]));
      if(i===0&&actions.punch&&!legStrike(actions.punch)){const j=sideIndex(i,actions.punch);const rest=handRest[i][j],extension=actions.punch.includes('Elbow')?new T.Vector3(j===0?-.04:.04,1.54,.29):/Extended$/.test(actions.punch)?new T.Vector3((j===0?-1:1)*(.5-actions.time/actions.duration)*.65,1.65,.58):/Hook$/.test(actions.punch)?new T.Vector3((j===0?-1:1)*Math.cos(Math.PI*actions.time/actions.duration)*.36,/BodyHook/.test(actions.punch)?.98:1.65,.36+.14*actions.envelope):/uppercut/i.test(actions.punch)?new T.Vector3(j===0?-.08:.08,1.69,.53):/BodyPunch/.test(actions.punch)?new T.Vector3(j===0?-.08:.08,.98,.58):new T.Vector3(j===0?-.12:.12,1.48,.78);f.setTarget(sides[j]+'Hand',rest.clone().lerp(extension,actions.envelope));}
    }
  }
  function bodyAt(i:number,name:string){const f=fighters[i];return engine==='cannon'?vec(f[name].position):vec(f.parts.get(name).body.translation());}
  function strikeSample(i:number,strike:string):Sample{
    const f=fighters[i],elbow=strike.toLowerCase().includes('elbow'),knee=/knee/i.test(strike),kick=/kick/i.test(strike);
    const s=sides[sideIndex(i,strike)];
    let point:T.Vector3;
    if(engine==='cannon'){const spec=strikeContactSpec(strike);if(spec.part==='Foot')point=footPositions(i)[s==='left'?0:1];else if(spec.part==='Glove')point=handPositions(i)[s==='left'?0:1];else{const b=f[s+spec.part];point=vec(b.position).add(new T.Vector3(0,spec.offsetY,0).applyQuaternion(b.quaternion));}}
    else if(kick&&/HighKick|BodyKick/.test(strike)){if(engine==='cannon'){const b=f[s+'Shin'];point=vec(b.position).add(new T.Vector3(0,-.16,0).applyQuaternion(b.quaternion));}else point=bodyAt(i,s+' shin').lerp(bodyAt(i,s+' foot'),.8);}
    else if(kick)point=footPositions(i)[s==='left'?0:1];
    else if(knee){if(engine==='cannon'){const b=f[s+'Shin'];point=vec(b.position).add(new T.Vector3(0,.20,0).applyQuaternion(b.quaternion));}else point=vec(f.parts.get(s+' thigh').body.translation()).lerp(vec(f.parts.get(s+' shin').body.translation()),.5);}
    else if(!elbow)point=handPositions(i)[s==='left'?0:1];
    else if(engine==='cannon'){const b=f[s+'UpperArm'];point=vec(b.position).add(new T.Vector3(0,-.175,0).applyQuaternion(b.quaternion));}
    else {const arm=f.parts.get(s+' upper arm'),fore=f.parts.get(s+' forearm');point=vec(arm.body.translation()).lerp(vec(fore.body.translation()),.52);}
    const targets=[{zone:'head',center:bodyAt(1-i,'head'),radius:.145},{zone:'body',center:bodyAt(1-i,'chest'),radius:.205},{zone:'abdomen',center:abdomen(1-i),radius:.18}];if(!grapple.active&&(/HighKick|Gazelle|Overhand|Leap/.test(strike)||/^(lead|rear)(Hook|Extended)$/.test(strike)))return {point,targets:targets.filter(t=>t.zone==='head')};if(/BodyHook|BodyKick/.test(strike))return {point,targets:targets.filter(t=>t.zone!=='head')};if(kick){for(const side of sides){for(const part of ['Thigh','Shin'])targets.push({zone:side+' '+part.toLowerCase(),center:bodyAt(1-i,engine==='cannon'?side+part:side+' '+part.toLowerCase()),radius:.13});}}return {point,targets};
  }
  function fall(i:number){
    const f=fighters[i];if(recovering[i])return;if(i===1)aiGripChosen=false;resolveGrip();contest.reset();practice.down(i);recovering[i]=true;gettingUp[i]=false;rise[i]=null;gaitStates[i].suspended=true;
    if(engine==='cannon'){f.setRagdollMode('PASSIVE');f.autoRecoverTimer=0;}
    else {f.ragdoll=true;const d=position(i).sub(position(1-i));d.y=0;d.normalize();f.parts.get('chest').body.applyImpulse({x:d.x*1.5,y:0,z:d.z*1.5},true);}
  }
  function capturePose(i:number):BodyPose{
    const f=fighters[i],entries=engine==='cannon'?f.bodies.map((b:any)=>[b.partName,b]):[...f.parts.entries()].map(([n,p]:any)=>[n,p.body]);
    return Object.fromEntries(entries.map(([n,b]:any)=>{const p=engine==='cannon'?b.position:b.translation(),q=engine==='cannon'?b.quaternion:b.rotation();return [n,{p:vec(p),q:new T.Quaternion(q.x,q.y,q.z,q.w)}];}));
  }
  function applyRise(i:number,p:BodyPose){
    const f=fighters[i];
    if(engine==='cannon'){
      f.currentPoseTarget=p;
      for(const b of f.bodies){const v=p[b.partName];if(!v)continue;b.position.copy(v.p);b.quaternion.copy(v.q);b.velocity.setZero();b.angularVelocity.setZero();b.force.setZero();b.torque.setZero();b.aabbNeedsUpdate=true;}
    }else for(const [name,part] of f.parts){const v=p[name];if(!v)continue;const b=part.body;b.setTranslation(v.p,true);b.setRotation(v.q,true);b.setNextKinematicTranslation(v.p);b.setNextKinematicRotation(v.q);}
  }
  function recover(){
    for(let i=0;i<2;i++)if(recovering[i]&&!gettingUp[i]&&practice.canRise(i)){
      const f=fighters[i],start=capturePose(i),anchor=position(i),dir=toward(i);
      if(dir.lengthSq()<.001)dir.set(i===0?1:-1,0,0);
      anchor.y=0;constrainArena(anchor,limit);
      const other=position(1-i),gap=Math.hypot(other.x-anchor.x,other.z-anchor.z);
      if(gap<.92)anchor.addScaledVector(dir,-(.92-gap));constrainArena(anchor,limit);
      if(engine==='cannon'){
        f.reset(anchor.x,anchor.z);f.facingAngle=Math.atan2(-dir.z,dir.x);f.targetFacingAngle=f.facingAngle;f.snapBodiesToStance(anchor.x,anchor.z);
        f.ragdollMode='HYBRID';f.getUpTimer=0;f.setBodiesPhysicsType(C.Body.KINEMATIC);
      }else{
        f.origin.copy(anchor);f.heading=Math.atan2(dir.x,dir.z);f.setPose('guard');f.reset(true);
        for(const part of f.parts.values())part.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased,true);
      }
      const standing=capturePose(i);rise[i]={start,frames:recoveryFrames(standing,dir,engine),elapsed:0};
      gettingUp[i]=true;applyRise(i,start);practice.last=(i===0?'Red':'Blue')+' getting up';
    }
  }
  function advanceRise(i:number){
    const r=rise[i];if(!r)return;const f=fighters[i];r.elapsed=Math.min(GET_UP_DURATION,r.elapsed+fixed);
    applyRise(i,recoveryPose(r.start,r.frames,r.elapsed));
    if(r.elapsed<GET_UP_DURATION-1e-8)return;
    if(engine==='cannon'){f.ragdollMode='HYBRID';f.getUpTimer=0;f.state='STAND_IDLE';}
    else{
      for(const part of f.parts.values()){part.body.setBodyType(RAPIER.RigidBodyType.Dynamic,true);part.body.setLinvel({x:0,y:0,z:0},true);part.body.setAngvel({x:0,y:0,z:0},true);}
      f.ragdoll=false;sides.forEach((s,j)=>handRest[i][j].copy(f.targets[s+'Hand']));
    }
    initGait(i);gettingUp[i]=false;recovering[i]=false;rise[i]=null;practice.health[i]=practice.maxHP[i];practice.ready(i);practice.last=(i===0?'Red':'Blue')+' ready';
  }
  const checkLeg=[-1,-1]; 
  function checkPose(i:number){if(engine!=='cannon'||checkLeg[i]<0)return;const p=fighters[i].currentPoseTarget;if(!p)return;const j=checkLeg[i],s=sides[j],d=toward(i),forward=new T.Vector3(1,0,0).applyQuaternion(rootRotation(i)),hip=p.pelvis.p.clone().add(new T.Vector3(0,-.06,j===0?-.15:.15).applyQuaternion(p.pelvis.q)),lateral=new T.Vector3(-d.z,0,d.x),knee=hip.clone().addScaledVector(d,.30).addScaledVector(lateral,j===0?-.10:.10).addScaledVector(up,.21),ankle=knee.clone().addScaledVector(up,-.36).addScaledVector(d,-.12);
    knee.sub(hip).setLength(.42).add(hip);ankle.sub(knee).setLength(.40).add(knee);p[s+'Thigh']={p:hip.clone().lerp(knee,.5),q:safeLimbQuat(hip,knee,forward,up)};p[s+'Shin']={p:knee.clone().lerp(ankle,.5),q:safeLimbQuat(knee,ankle,forward,up)};p[s+'Foot'].p.copy(ankle);
  }
  function impact(i:number,serial:number,strike:string,before:Sample,after:Sample){
    if(recovering[i]||refBreak||refBack>0)return;
    if(refVisible&&ordinaryOfficial.vulnerable&&officialSerial[i]!==serial&&officialContact(before.point,after.point,refPosition)&&ordinaryOfficial.hit(i,baseStrikeDamage(strike))){officialSerial[i]=serial;refHits++;return;}
    if(recovering[1-i])return;
    const hit=sweptContact(before,after,strikeContactRadius(strike));
    const defender=1-i,handGuard=defender===0?guardHands:sides.map((_,j)=>blueGuard&&(!blueClinch.punch||legStrike(blueClinch.punch)||sideIndex(1,blueClinch.punch)!==j)),armBlocked=handGuard.some((raised,j)=>{if(!raised)return false;const hand=handPositions(defender)[j],fore=bodyAt(defender,engine==='cannon'?sides[j]+'Forearm':sides[j]+' forearm');const targets=[{zone:'guard',center:hand,radius:.13},{zone:'forearm',center:fore,radius:.12}];return guardInterception(before,after,hit,targets);});
    const j=checkLeg[defender],checkBlocked=j>=0&&/LowKick/.test(strike)&&(()=>{const center=bodyAt(defender,engine==='cannon'?sides[j]+'Shin':sides[j]+' shin'),target={zone:'check',center,radius:.13};return guardInterception(before,after,hit,[target],.12);})();const blocked=armBlocked||checkBlocked;
    if(!hit&&!blocked)return;const zone=hit?.zone??(checkBlocked?'check':'guard');
    if(!practice.land(i,serial,blocked?'blocked '+zone:zone,(blocked?guardChip(false):baseStrikeDamage(strike))*(grapple.active?grapple.damageScale(i):actions.mode==='clinch'?turnDamageScale(turnIntent[defender]):1)))return;
    if(grapple.active){groundDamage=true;if(defender===grapple.bottom)grapple.noteBottomHit();}
    const f=fighters[1-i],d=position(1-i).sub(position(i));d.y=0;d.normalize();
    if(practice.health[1-i]<=0){if(grapple.active)finishGround(false);fall(1-i);return;}
    if(grapple.active||blocked)return;
    if(engine==='cannon'){f.flinchTimer=HIT_REACTION_SECONDS;f.flinchIntensity=.65;f.flinchIsHead=zone==='head';f.rootVelocity.x+=d.x*.28;f.rootVelocity.z+=d.z*.28;}
    else f.parts.get(zone==='head'?'head':'chest').body.applyImpulse({x:d.x*.20,y:0,z:d.z*.20},true);
  }
  function sequenceTargetValid(){return !recovering.some(Boolean)&&!refBreak&&refBack<=0;}
  function sequenceStrike(s:Strike){if(!sequenceTargetValid()||actions.punch||!sequenceStrikeAllowed(s,actions.mode,grapple.active,grapple.canStrike(0)))return false;if(actions.mode==='clinch'&&!maintainedGripStrikeAllowed(activeGrip,gripOwner===0,s)){actions.last='Grip occupies striking hand';return false;}actions.start(s);return true;}
  function action(a:Action,gesture:Gesture='neutral',held=false,override?:Strike){if(refBreak||refBack>0)return;if(!recovering[0]){if(grapple.active){if(a==='clinch'&&grapple.stage===3){groundRelease=true;return;}if(a==='clinch'||!grapple.canStrike(0)||a==='leadKick'||a==='rearKick')return;const s:Strike=a==='jab'||a==='leadHook'?'leadHook':'rearHook';if(!actions.punch)actions.start(s);else if(grapple.stage===4&&grapple.top===0)actions.queued=s;return;}if(a==='clinch'&&recovering[1])return;if(recovering[1])actions.close=false;if(a==='clinch'&&actions.mode==='free'){if(rootPoint(0).distanceTo(rootPoint(1))>CLINCH_ENTRY_RANGE){actions.last='Too far — move into clinch reach';return;}entryBy=0;resolveGrip();contest.reset();}if(a==='clinch'&&actions.mode==='clinch'){pushIssued=false;autoClinchCooldown=2.0;}if(a!=='clinch'&&actions.mode==='clinch'&&!maintainedGripStrikeAllowed(activeGrip,gripOwner===0,contextualStrike(a,actions.clinchRange==='close',true,gesture,held))){actions.last='Grip occupies striking hand — change grip or knee';return;}actions.press(a,gesture,held,override);}}
  let arenaTakedowns=0;
  function beginGround(){arenaTakedowns++;groundTopIndex=grapple.top;
    grapple.setAdvanced(grapple.top===0?preferredGround:'knee-on-belly');
    groundBase=[capturePose(0),capturePose(1)];groundStart=groundBase;groundAnchor=rootPoint(0).add(rootPoint(1)).multiplyScalar(.5);groundAnchor.y=0;groundForward=rootPoint(grapple.bottom).sub(rootPoint(grapple.top)).setY(0).normalize();
    for(let i=0;i<2;i++){const f=fighters[i],a=attackState(i);a.mode='free';a.punch=null;a.queued=null;if(engine==='cannon'){f.setBodiesPhysicsType(C.Body.KINEMATIC);f.rootVelocity.set(0,0,0);}else for(const part of f.parts.values())part.body.setBodyType(RAPIER.RigidBodyType.KinematicPositionBased,true);}
  }
  function finishGround(close:boolean){
    const d=groundForward.clone(),center=groundAnchor.clone();grapple.reset();wallAssist=false;scootClock=0;
    for(let i=0;i<2;i++){const f=fighters[i],a=attackState(i),p=center.clone().addScaledVector(d,(i===groundTopIndex?-1:1)*(close?.40:.70));constrainArena(p,limit);const face=i===groundTopIndex?d:d.clone().negate();a.mode='free';a.punch=null;a.queued=null;a.extending=false;
      if(engine==='cannon'){f.reset(p.x,p.z);f.facingAngle=Math.atan2(-face.z,face.x);f.targetFacingAngle=f.facingAngle;f.snapBodiesToStance(p.x,p.z);}else{f.origin.copy(p);f.heading=Math.atan2(face.x,face.z);f.setPose('guard');f.reset(true);for(const part of f.parts.values())part.body.setBodyType(RAPIER.RigidBodyType.Dynamic,true);}initGait(i);}
    if(close){returnWindow=.5;actions.mode='clinch';actions.clinchRange='close';actions.modeTime=0;actions.last='Returned to close clinch';}else actions.last='Ground inactivity — stand up';autoClinchCooldown=1;
  }
  function refereeGround(quiet:number){refVisible=true;refGesture=quiet>=9?'separate':'observe';refMessage=quiet>=9?'Stand up — break':quiet>=6?'I need more activity':'';const side=new T.Vector3(-groundForward.z,0,groundForward.x);const goal=groundAnchor.clone().addScaledVector(side,quiet>=9?.68:quiet>=6?1.05:quiet>=2?1.65:2.2);constrainArena(goal,limit-.25);const v=goal.sub(refPosition);if(v.length()>.001)refPosition.add(v.setLength(Math.min(v.length(),fixed*2.1)));}
  function startRefBreak(top:number,start:BodyPose[]){refTop=top;refMessage='Stand up — break';refGesture='separate';refVisible=true;const frames=groundBase.map((base,i)=>{const stand=Object.fromEntries(Object.entries(base).map(([n,v])=>[n,{p:v.p.clone(),q:v.q.clone()}])) as BodyPose;const target=groundAnchor.clone().addScaledVector(groundForward,i===top?-.45:.45);const shift=target.sub(stand.pelvis.p.clone().setY(0));for(const v of Object.values(stand))v.p.add(shift);return recoveryFrames(stand,i===top?groundForward:groundForward.clone().negate(),engine);});refBreak={top,elapsed:0,start,frames};}
  function stepRefBreak(){if(!refBreak)return;refBreak.elapsed+=fixed;refereeGround(10);for(let i=0;i<2;i++)applyRise(i,recoveryPose(refBreak.start[i],refBreak.frames[i],refBreak.elapsed));if(refBreak.elapsed>=GET_UP_DURATION){refBreak=null;finishGround(false);refBack=2.2;refMessage='Step back';refGesture='separate';}ticks++;}
  function groundStep(input:Input,gesture:Gesture,opponent:Opponent,blueGesture?:Gesture,blueInput?:Input){
    const profile=profileFor(skinIds[1]),top=grapple.top,training=trainingBehavior(opponent);guarding=false;guardHands=[false,false];blueGuard=false;level=0;
    const red=actions,blue=blueClinch;red.update(fixed,1.5,true);blue.update(fixed,1.5,true);
    if(!blue.punch&&opponent!=='idle'&&opponent!=='defensive'&&top===1&&training.groundStrike&&(training.forceGroundStrike||profile.groundStrike>0)){blueWait-=fixed;if(blueWait<=0){if(training.forceGroundStrike||choice(ticks,17)<profile.groundStrike)blue.start(blueIndex++%2?'rearHook':'leadHook');blueWait=.85;}}
    const blueDown=blueGesture?blueGesture==='down':opponent!=='idle'&&top===1,blueUp=blueGesture?blueGesture==='up':opponent!=='idle'&&top===0;
    const intents=[{down:gesture==='down',up:gesture==='up',striking:!!red.punch,groundDefense:groundDefenseIntent(gesture,-(input.x*groundForward.x+input.z*groundForward.z),grapple.position)},{down:blueDown,up:blueUp,striking:!!blue.punch}];grappleFeedback=emptyFeedback();
    if(grapple.stage===3){const v=new T.Vector3(input.x,0,input.z);if(gesture==='neutral'||gesture==='guard'){groundAnchor.addScaledVector(v,fixed*.44);if(groundAnchor.length()>2.85)groundAnchor.setLength(2.85);}const unheld=top===0||!blueDown||!!blue.punch;if(groundRelease&&unheld){groundRelease=false;finishGround(true);return;}}groundRelease=false;
    const moves=[new T.Vector3(input.x,0,input.z),blueInput?new T.Vector3(blueInput.x,0,blueInput.z):new T.Vector3()];const tmove=moves[top],bmove=moves[1-top],tangent=new T.Vector3(-groundForward.z,0,groundForward.x);if(top===1&&opponent==='profile'&&profile.shot>.45&&groundAnchor.length()>limit-1.25&&groundAnchor.clone().normalize().dot(groundForward)>.4&&!intents[top].striking){const sign=Math.sign(groundAnchor.dot(tangent))||1;groundForward.applyAxisAngle(up,-sign*fixed*1.67);}if(!intents[top].striking&&!intents[top].up&&!intents[top].down)groundForward.applyAxisAngle(up,tmove.dot(tangent)*fixed*1.67);scootClock=Math.max(0,scootClock-fixed);if(!intents[1-top].up&&!intents[1-top].down&&!intents[1-top].striking&&!(top===1&&gesture==='guard')&&scootClock===0&&bmove.dot(groundForward)>.25){groundAnchor.addScaledVector(groundForward,.18);constrainArena(groundAnchor,limit-.55);scootClock=.30;}wallAssist=groundAnchor.length()>limit-.8&&groundAnchor.clone().normalize().dot(groundForward)>.65;
    const oldStage=grapple.stage,oldPose=[capturePose(0),capturePose(1)],done=grapple.updateGround(fixed,intents,groundDamage,wallAssist?2:1,opponent==='idle'&&!blueGesture);groundDamage=false;
    if(done){if(grapple.last==='Turn into close clinch'){refVisible=false;refMessage='';finishGround(true);}else startRefBreak(top,oldPose);return;}
    if(opponent!=='idle'&&grapple.quiet>0)refereeGround(grapple.quiet);else{refVisible=refereeEnabled;refMessage='';refGesture='observe';}
    if(top!==grapple.top){groundTopIndex=grapple.top;groundForward.negate();grapple.setAdvanced(grapple.top===0?preferredGround:'knee-on-belly');red.punch=red.queued=blue.punch=blue.queued=null;groundStart=oldPose;}else if(oldStage!==grapple.stage)groundStart=oldPose;
    const before=[red.punch?strikeSample(0,red.punch):null,blue.punch?strikeSample(1,blue.punch):null];
    const goals=[0,1].map(i=>grapplePose(groundBase[i],groundAnchor,groundForward,grapple.stage,i===grapple.top,engine,0,0,undefined,0,grapple.advanced));
    for(let i=0;i<2;i++){const a=attackState(i),strike=a.punch&&grapple.canStrike(i)?a.envelope:0,p=grapplePose(groundBase[i],groundAnchor,groundForward,grapple.stage,i===grapple.top,engine,strike,a.punch?sideIndex(i,a.punch):0,goals[1-i],0,grapple.advanced);applyRise(i,blendPose(groundStart[i],p,grapple.transition));}
    for(let i=0;i<2;i++){const a=attackState(i);if(!grapple.active)break;if(a.punch&&before[i]&&grapple.canStrike(i)&&a.time/a.duration>.25&&a.time/a.duration<.78)impact(i,i===0?a.count:1000000+a.count,a.punch,before[i]!,strikeSample(i,a.punch));}
    ticks++;
  }
  function step(input:Input={x:0,z:0},opponent:Opponent='idle',strength=.6,gesture:Gesture='neutral',blueInput?:Input,blueGesture?:Gesture){
    const t=performance.now();ordinaryOfficial.tick(fixed);practice.tick(fixed);recover();if(refBreak){stepRefBreak();return;}if(grapple.active){groundStep(input,gesture,opponent,blueGesture,blueInput);return;}
    const roots=[rootPoint(0),rootPoint(1)],delta=roots[1].clone().sub(roots[0]);delta.y=0;const gap=delta.length();delta.normalize();
    gripCooldown=Math.max(0,gripCooldown-fixed);returnWindow=Math.max(0,returnWindow-fixed);autoClinchCooldown=Math.max(0,autoClinchCooldown-fixed);const bothStanding=!recovering.some(Boolean),standing=!recovering[0]&&position(0).y>.55;const pinned=fenceBehind(roots[0],delta.clone().negate(),limit);
    if(lastTrainingOpponent!==opponent){aiGripChosen=false;lastTrainingOpponent=opponent;}defensive=opponent==='defensive';const training=trainingBehavior(opponent),profile=profileFor(skinIds[1]),profileOn=opponent==='profile',clock=ticks*fixed,beat=Math.floor(clock/1.6),wantClinch=training.seekClinch|| (defensive?gap<1.07&&practice.health[0]>=practice.maxHP[0]*.5:profileOn&&(choice(beat,3)<profile.clinch||practice.health[1]<practice.maxHP[1]*.30&&profile.clinch<.2)),wantShot=training.seekShot||(defensive?practice.health[0]>=practice.maxHP[0]*.5&&actions.clinchRange==='close'&&defenseTie>1.2:profileOn&&choice(Math.floor(clock/6),7)<profile.shot);
    if(refBack>0){refBack=Math.max(0,refBack-fixed);refVisible=true;}else{if(ordinaryOfficial.down<=0)refPolicy.update(fixed,roots,recovering,limit,[],opponent==='idle'?[]:practice.health.map((v,i)=>v/practice.maxHP[i]*100));refPosition.copy(refPolicy.position);refVisible=refereeEnabled;refGesture=refPolicy.waving?'wave':'observe';refMessage=refereeEnabled&&refPolicy.waving?'Step back':'';}
    if(actions.mode==='clinch')defenseTie+=fixed;else defenseTie=0;
    pressure=training.special? !blueClinch.punch:defensive?wantClinch&&!blueClinch.punch:profileOn?wantClinch&&!blueClinch.punch:blueInput?blueInput.x*delta.x+blueInput.z*delta.z<-.12:opponent==='pressure'||(opponent==='seek'||opponent==='vendor'||opponent==='active')&&!blueClinch.punch&&(actions.mode==='clinch'||actions.mode==='exiting')&&(blueIndex%2===0||blueWait>.40);
    if((opponent==='seek'||opponent==='pressure'||wantClinch)&&bothStanding&&actions.mode==='free'&&autoClinchCooldown===0&&gap<=CLINCH_ENTRY_RANGE&&!actions.punch){entryBy=1;resolveGrip();contest.reset();actions.press('clinch');actions.last='Blue initiates collar tie';}
    if((profileOn||training.special)&&!aiGripChosen&&!recovering[1]&&actions.mode==='free'&&practice.time>0.1){gripBook.choose(1,training.seekShot?'double-underhooks':training.special?'lead-collar-biceps':styleGrip(skinIds[1]));aiGripChosen=true;resolveGrip();}
    const physicalGap=recovering[1]?Math.max(1.1,gap):Math.hypot(position(1).x-position(0).x,position(1).z-position(0).z);
    if(!bothStanding&&actions.mode!=='free'){actions.mode='free';actions.extending=false;}actions.update(fixed,actions.mode==='free'?physicalGap:gap,standing,!pinned,pressure);
    const guardIntent=gesture==='guard'&&standing&&actions.mode==='free';guarding=guardIntent;guardHands=sides.map((_,j)=>guardIntent&&(!actions.punch||legStrike(actions.punch)||sideIndex(0,actions.punch)!==j));level=T.MathUtils.lerp(level,standing&&actions.mode==='free'&&/Body(Punch|Hook)/.test(actions.punch??'')?.22:0,Math.min(1,fixed*14));blueGuard=(defensive||profileOn&&choice(beat,11)<profile.guard)&&actions.mode==='free';
    checkLeg[0]=engine==='cannon'&&guarding&&/LowKick/.test(blueClinch.punch??'')&&!actions.punch&&gap<1.95?sideIndex(1,blueClinch.punch!): -1;checkLeg[1]=engine==='cannon'&&blueGuard&&/LowKick/.test(actions.punch??'')&&!blueClinch.punch&&gap<1.95?sideIndex(0,actions.punch!):-1;
    const retreating=input.x*delta.x+input.z*delta.z<-.25,blueRetreat=blueInput?blueInput.x*delta.x+blueInput.z*delta.z>.25:opponent==='retreat';
    const redIntent={down:gesture==='down',up:gesture==='up',striking:!!actions.punch,away:retreating},blueIntent={down:blueGesture?blueGesture==='down':wantShot,up:blueGesture?blueGesture==='up':defensive&&!wantShot||profileOn&&!wantShot&&profile.shot>.45,striking:!!blueClinch.punch,away:blueRetreat};
    const tied=bothStanding&&actions.mode==='clinch',closeTie=tied&&actions.clinchRange==='close'&&!actions.extending;const reclose=[downIntent[0].step(fixed,tied&&!actions.extending,closeTie,redIntent),downIntent[1].step(fixed,tied&&!actions.extending,closeTie,blueIntent)];
    if(returnWindow>0&&closeTie&&retreating){actions.extending=true;actions.modeTime=0;grapple.resetShots();}
    if(grapple.updateStanding(fixed,closeTie&&!actions.extending,[redIntent,blueIntent],tied,[gripBook.retreat(1,0),gripBook.retreat(0,1)])){grappleFeedback=emptyFeedback();beginGround();ticks++;return;}
    grappleFeedback=standingFeedback(grapple.shot[0],tied,closeTie,redIntent,blueIntent);
    const special=actions.mode!=='free';const tieGap=Math.hypot(rootPoint(1).x-rootPoint(0).x,rootPoint(1).z-rootPoint(0).z);
    if((actions.mode==='clinch'||actions.mode==='exiting')&&opponent!=='idle'&&opponent!=='retreat'&&opponent!=='pressure'&&training.standingStrike&&!recovering.some(Boolean)){
      blueClinch.mode='clinch';blueClinch.update(fixed,gap,true);blueWait-=fixed;
      if(!blueClinch.punch&&blueWait<=0&&(!defensive||practice.health[0]>=practice.maxHP[0]*.5&&!wantShot&&choice(beat,31)<.12)&&(!profileOn||!wantShot&&choice(beat,13)<profile.strike)){const sequence:Strike[]=['leadElbow','rearElbow','leadKnee','rearKnee','shortPunch'];const selected=profileOn&&profile.body>.60?'leadBodyHook':sequence[blueIndex++%sequence.length];blueClinch.start(maintainedGripStrikeAllowed(activeGrip,gripOwner===1,selected)?selected:'leadKnee');blueWait=1.15;}
    }else if((profileOn||defensive)&&bothStanding&&actions.mode==='free'){blueClinch.mode='free';blueClinch.update(fixed,gap,true);blueWait-=fixed;if(!blueClinch.punch&&blueWait<=0&&gap<1.48&&(!defensive||practice.health[0]>=practice.maxHP[0]*.5)&&choice(beat,19)<(defensive?.12:profile.strike)){const seq:Strike[]=profile.body>.60?['jab','cross','leadHook','rearBodyHook']:['muay-thai','kickboxer'].includes(skinIds[1])?['jab','leadLowKick','rearKick','rearHighKick','cross']:['jab','cross','leadKick','rearHook'];blueClinch.start(defensive?'jab':seq[blueIndex++%seq.length]);blueWait=defensive?2:.7+(1-profile.strike)*.8;}}else{blueClinch.punch=null;blueClinch.queued=null;blueClinch.mode='free';blueWait=.65;}
    const blueActive=blueClinch.punch&&blueClinch.time/blueClinch.duration>.18&&blueClinch.time/blueClinch.duration<.78?blueClinch.punch:null;
    const blueSample=blueActive?strikeSample(1,blueActive):null;const active=actions.punch&&actions.time/actions.duration>.12&&actions.time/actions.duration<.82?actions.punch:null;const sample=active?strikeSample(0,active):null;
    let command=boundedInput(input.x,input.z),blueCommand:Input={x:0,z:0};
    if(guarding){const along=command.x*delta.x+command.z*delta.z;const speed=Math.abs(along)>.05?Math.sign(along)*Math.min(.42,Math.abs(along)*.55):0;command={x:delta.x*speed,z:delta.z*speed};}
    if(actions.mode==='entering'){
      command=entryBy===1?command:{x:delta.x,z:delta.z};
      blueCommand=entryBy===1?{x:-delta.x,z:-delta.z}:{x:0,z:0};
    }else if(actions.mode==='clinch'||actions.mode==='exiting'){
      // Independent movement, not mirrored joystick motion. Only a maintained
      // tie limits maximum separation, while circling stays unrestricted.
      command={x:command.x*.72,z:command.z*.72};
      if(pressure)blueCommand={x:-delta.x*.64,z:-delta.z*.64};
      else if(opponent==='retreat')blueCommand={x:delta.x*.65,z:delta.z*.65};
      if(profileOn&&!wantShot&&!blueClinch.punch&&choice(beat,23)<profile.exit){blueCommand={x:delta.x*.65,z:delta.z*.65};if(gap>1.12&&!actions.extending&&actions.mode==='clinch'){actions.mode='exiting';actions.modeTime=0;}}
      if(profileOn&&!wantShot&&profile.exit>.6&&practice.health[1]<practice.maxHP[1]*.35&&actions.clinchRange==='close'&&!blueClinch.punch){blueCommand={x:-delta.z*.85,z:delta.x*.85};}
      if(defensive){const tangent=new T.Vector3(-delta.z,0,delta.x);const sign=roots[1].clone().add(tangent).length()<roots[1].clone().sub(tangent).length()?1:-1;blueCommand=actions.clinchRange==='extended'&&defenseTie<1.25&&practice.health[0]>=practice.maxHP[0]*.5?{x:-delta.x*.8,z:-delta.z*.8}:wantShot?{x:0,z:0}:{x:tangent.x*sign*.85,z:tangent.z*sign*.85};if((defenseTie>2.1&&!wantShot||practice.health[0]<practice.maxHP[0]*.5)&&!actions.extending){if(actions.clinchRange==='close'){actions.extending=true;actions.modeTime=0;}else{actions.mode='exiting';actions.modeTime=0;}}profileIntent=wantShot?'Control takedown':'Turn and disengage';}
      if(wrestlingConsumesMovement(redIntent,closeTie,grapple.shot[0]))command={x:0,z:0};
      if(actions.extending||actions.mode==='exiting'){
        const release=actions.mode==='exiting',drive=release?.95:.8;
        const tangent=new T.Vector3(command.x,0,command.z).addScaledVector(delta,-(command.x*delta.x+command.z*delta.z));
        command={x:tangent.x-(pinned?0:delta.x*drive),z:tangent.z-(pinned?0:delta.z*drive)};
        if(!pressure||pinned){blueCommand={x:delta.x*(pressure?.22:.85),z:delta.z*(pressure?.22:.85)};}
        if(!pushIssued){pushIssued=true;actions.last=release?'Attempt release':'Frame / extend collar tie';}
      }else pushIssued=false;
    }else{
      pushIssued=false;
      if(opponent==='seek'||opponent==='pressure'||training.seekClinch)blueCommand={x:-delta.x,z:-delta.z};
      if(defensive){blueCommand=defensiveMove(roots[1],roots[0],limit,clock);profileIntent='Guard and angle out';}if(opponent==='retreat')blueCommand={x:delta.x,z:delta.z};if(profileOn){const range=profile.range,feint=profile.shot>.6&&beat%4===1;const speed=wantClinch&&!feint?1:gap>range+.12?.65:gap<range-.18||feint?-.65:0;blueCommand={x:-delta.x*speed,z:-delta.z*speed};profileIntent=wantClinch?'Seeking clinch':feint?'Distance feint':blueClinch.punch?'Striking':'Managing range';}
    }
    if(blueInput){blueCommand=boundedInput(blueInput.x,blueInput.z);if(actions.mode==='clinch'&&!actions.extending){blueCommand.x*=.72;blueCommand.z*=.72;}}
    if(tied&&wrestlingConsumesMovement(blueIntent,closeTie,grapple.shot[1]))blueCommand={x:0,z:0};if(reclose[0])command={x:delta.x,z:delta.z};if(reclose[1])blueCommand={x:-delta.x,z:-delta.z};if(tied&&(grapple.shot[0]>0||grapple.shot[1]>0)&&!actions.extending)contest.reset();
    let driveWinner=-1;if(actions.mode==='clinch'&&!actions.extending&&grapple.shot.every(t=>t===0)){const e=contest.step(fixed,command,blueCommand,delta,actions.clinchRange==='extended',pinned&&input.x*delta.x+input.z*delta.z<-.25,[holderExitWindow(activeGrip,gripOwner===0),holderExitWindow(activeGrip,gripOwner===1)],engine==='rapier'?2.5:GRAPPLE_TIMING.follow);if(e.release){actions.mode='free';actions.modeTime=0;actions.last='Angle / retreat — clinch released';autoClinchCooldown=2;grapple.resetShots();contest.reset();}else driveWinner=e.drive;}else contest.reset();
    clinchInteraction='neutral';turnIntent=[0,0];
    if(actions.mode==='clinch'&&!actions.extending){const tangent=new T.Vector3(-delta.z,0,delta.x);turnIntent=[command.x*tangent.x+command.z*tangent.z,blueCommand.x*tangent.x+blueCommand.z*tangent.z];const pair=coupleClinch(command,blueCommand,delta);if(Math.abs(pair.rotation)<.25)turnIntent=[0,0];const leverage=rotationLeverage(limit-Math.max(roots[0].length(),roots[1].length()));turnIntent=turnIntent.map(v=>v*leverage);command={x:pair.red.x*leverage,z:pair.red.z*leverage};blueCommand={x:pair.blue.x*leverage,z:pair.blue.z*leverage};clinchInteraction=pair.interaction;if(driveWinner===0){command={x:delta.x,z:delta.z};blueCommand={x:blueCommand.x*.15,z:blueCommand.z*.15};}else if(driveWinner===1){blueCommand={x:-delta.x,z:-delta.z};command={x:command.x*.15,z:command.z*.15};}}
    command=attackDrive(command,actions.punch,actions.time,actions.mode==='free',delta,!guarding);
    blueCommand=attackDrive(blueCommand,blueClinch.punch,blueClinch.time,actions.mode==='free',{x:-delta.x,z:-delta.z},false);
    if(refBack>0){const away=clearanceDirection(roots[refTop],roots[1-refTop],refPosition,limit);command=refTop===0?{x:away.x*1.45,z:away.z*1.45}:{x:0,z:0};blueCommand=refTop===1?{x:away.x*1.45,z:away.z*1.45}:{x:0,z:0};}else if(refereeEnabled&&ordinaryOfficial.down<=0&&refPolicy.waving){const rr=refPolicy.retreat(0,roots,recovering.map(v=>!v),limit),rb=refPolicy.retreat(1,roots,recovering.map(v=>!v),limit);if(rr)command={x:rr.x*1.3,z:rr.z*1.3};if(rb)blueCommand={x:rb.x*1.3,z:rb.z*1.3};}
    if(refVisible&&ordinaryOfficial.down<=0&&actions.mode==='free'){const a=officialSpacing(roots[0],refPosition),b=officialSpacing(roots[1],refPosition);command={x:command.x+a.x,z:command.z+a.z};blueCommand={x:blueCommand.x+b.x,z:blueCommand.z+b.z};}
    let p=clampWalk(command,roots[0],roots[1],.72,limit),q=clampWalk(blueCommand,roots[1],roots[0],.72,limit);
    if(actions.mode==='clinch'&&clinchInteraction!=='mutual-retreat'){
      // Limit only separation; apply to whichever fighter is backing out.
      const oldP=p,oldQ=q,relative=(oldQ.x-oldP.x)*delta.x+(oldQ.z-oldP.z)*delta.z;
      if(relative>0&&gap>1.08){
        const excess=relative*(1-clamp((1.23-gap)/.15,0,1)),redAway=Math.max(0,-oldP.x*delta.x-oldP.z*delta.z),blueAway=Math.max(0,oldQ.x*delta.x+oldQ.z*delta.z),total=redAway+blueAway;
        if(total>0){p={x:oldP.x+delta.x*excess*redAway/total,z:oldP.z+delta.z*excess*redAway/total};q={x:oldQ.x-delta.x*excess*blueAway/total,z:oldQ.z-delta.z*excess*blueAway/total};}
      }
    }
    lastCommand=p;lastBlueCommand=q;
    if(engine==='cannon'){
      const previous=fighters.map(f=>f.bodies.map((b:any)=>vec(b.position)));
      fighters[0].setBlocking(guarding&&!actions.punch);if(/HighKick|BodyKick/.test(actions.punch??''))fighters[0].rootVelocity.set(0,0,0);fighters[0].move(recovering[0]?0:p.x*(special?.38:.76),recovering[0]?0:p.z*(special?.38:.76));
      if(opponent==='vendor'&&!special&&!recovering.some(Boolean))ai.update(fixed);else fighters[1].move(recovering[1]?0:q.x*(special?.38:.76),recovering[1]?0:q.z*(special?.38:.76));
      if(opponent==='vendor'&&!special&&!recovering.some(Boolean)){
        const f=fighters[1],v=f.targetMoveVelocity;const safe=clampWalk(boundedInput(v.x,v.z),position(1),position(0),1.18,limit);v.x=safe.x*.66;v.z=safe.z*.66;
      }
      if(!special&&actions.punch&&!legStrike(actions.punch)&&!actions.punch.includes('Elbow')&&!gesturePunch(actions.punch)&&actions.count!==dispatched){const f=fighters[0];if(!f.cannotAct()){f.triggerStrike(actions.punch.toUpperCase(),actions.punch==='jab'?.40:.50);dispatched=actions.count;}}
      if((special||legStrike(actions.punch)||actions.punch?.includes('Elbow')||gesturePunch(actions.punch))&&fighters[0].state==='STRIKING'){fighters[0].state='STAND_IDLE';fighters[0].strikeCooldown=0;}
      const restore:any[]=[];
      fighters.forEach((f,i)=>{
        if(gettingUp[i]){advanceRise(i);return;}
        if(!recovering[i]){const before=f.rootPosition.clone();constrainArena(f.rootPosition,limit);if(before.distanceTo(f.rootPosition)>.001)f.rootVelocity.set(0,0,0);}
        f.planReferencePose(fixed);
        cannonGait(i);const tied=actions.mode==='clinch'||actions.mode==='exiting'||(actions.mode==='entering'&&gap<1.25);const strike=attackState(i).punch;if(tied||strike&&(legStrike(strike)||strike.includes('Elbow')||gesturePunch(strike)||i===1&&(profileOn||defensive))||i===0&&guarding||i===1&&blueGuard)cannonClinch(i,tied);if(!tied)checkPose(i);if(i===0&&(actions.extending||actions.mode==='exiting')&&actions.modeTime<.45)cannonPush(i);
        // Pose is authoritative for HYBRID. Let the solver advance from the previous
        // position once, then align the visible pose and collider without double integration.
        if(f.ragdollMode==='HYBRID'&&!f.limp&&f.currentPoseTarget&&f.getUpTimer<=0){
          f.bodies.forEach((b:any,j:number)=>{const target=f.currentPoseTarget[b.partName];if(!target||b.type!==C.Body.KINEMATIC)return;
            const old=previous[i][j],dest=target.p.clone();
            b.position.set(old.x,old.y,old.z);b.velocity.set((dest.x-old.x)/fixed,(dest.y-old.y)/fixed,(dest.z-old.z)/fixed);b.quaternion.copy(target.q);b.aabbNeedsUpdate=true;
            restore.push({b,dest,q:target.q});
          });
        }
      });
      world.step(fixed);
      for(const {b,dest,q:rot} of restore){b.position.copy(dest);b.quaternion.copy(rot);b.aabbNeedsUpdate=true;}
    }else{
      [p,q].forEach((v,i)=>{const f=fighters[i];if(gettingUp[i]){advanceRise(i);return;}f.strength=clamp(strength,.04,1);
        if(!f.ragdoll){
          const delta=position(1-i).sub(position(i));const desired=Math.atan2(delta.x,delta.z);
          const diff=Math.atan2(Math.sin(desired-f.heading),Math.cos(desired-f.heading));f.heading+=clamp(diff,-2*fixed,2*fixed);
          const vel=new T.Vector3(v.x*(special?.48:.96),0,v.z*(special?.48:.96));
          f.origin.addScaledVector(vel,fixed);constrainArena(f.origin,limit);
          const feet=gaitFeet(i,vel),inv=rootRotation(i).invert();
          sides.forEach((s,j)=>{f.targets[s+'Foot'].copy(feet[j].sub(f.origin).applyQuaternion(inv));});
        }
        if(!f.ragdoll&&legStrike(attackState(i).punch)){const a=attackState(i),s=sides[sideIndex(i,a.punch!)],kick=/kick/i.test(a.punch!);f.targets[s+'Foot'].lerp(new T.Vector3(s==='left'?-.16:.16,kick?(/HighKick/.test(a.punch!)?1.55:/BodyKick/.test(a.punch!)?1.0:/LowKick/.test(a.punch!)?.23:.52):.48,kick?.70:.28),a.envelope);}
        rapierHands(i);if(i===0&&(actions.extending||actions.mode==='exiting')&&actions.modeTime<.45){for(const [j,s] of sides.entries())f.setTarget(s+'Hand',new T.Vector3(j===0?-.20:.20,1.35,.60));}if(i===0&&guarding){sides.forEach((s,j)=>{if(guardHands[j])f.setTarget(s+'Hand',new T.Vector3(j===0?-.18:.18,1.62-level,.30));});}f.prepareStep();
      });world.step(events);events.drainCollisionEvents((_a:any,_b:any,started:boolean)=>{if(started)collisionStarts++;});
    }
    if(active&&sample)impact(0,actions.count,active,sample,strikeSample(0,active));
    if(blueActive&&blueSample)impact(1,1000000+blueClinch.count,blueActive,blueSample,strikeSample(1,blueActive));
    if(engine==='cannon'&&opponent==='vendor'&&!special&&!recovering.some(Boolean)){
      const f=fighters[1],live=f.state==='STRIKING'&&['JAB','CROSS','HOOK','UPPERCUT'].includes(f.strikeType);
      if(live&&!blueStrikeActive)blueSerial++;blueStrikeActive=live;
      if(live&&f.strikeProgress>.18&&f.strikeProgress<.8){const strike=f.strikeType.toLowerCase(),s=strikeSample(1,strike);impact(1,blueSerial,strike,s,s);}
    }else blueStrikeActive=false;
    if(actions.mode==='clinch'&&clinchInteraction==='mutual-retreat'&&rootPoint(0).distanceTo(rootPoint(1))>=RELEASE_GAP){actions.mode='free';actions.modeTime=0;actions.extending=false;actions.punch=null;actions.queued=null;actions.time=0;blueClinch.punch=null;blueClinch.queued=null;blueClinch.mode='free';autoClinchCooldown=2;actions.last='Mutual retreat — clinch released';}
    ticks++;elapsedMs+=performance.now()-t;
  }
  function release(){fighters.forEach(f=>{if(engine==='cannon')f.setRagdollMode('PASSIVE');else f.ragdoll=true;});}
  function perturb(){fall(1);}
  function pose(name:'ready'|'guard'|'reach'){if(engine==='rapier')fighters.forEach((f,i)=>{f.setPose(name);sides.forEach((s,j)=>handRest[i][j].copy(f.targets[s+'Hand']));initGait(i);});else fighters.forEach(f=>f.setBlocking(name==='guard'));}
  function metrics(){const heights=fighters.map((_,i)=>position(i).y);
    const bodies=fighters.map(f=>engine==='cannon'?f.bodies.length:f.parts.size);
    const finite=fighters.every(f=>engine==='cannon'?f.bodies.every((b:any)=>[b.position.x,b.position.y,b.position.z].every(Number.isFinite)):[...f.parts.values()].every((p:any)=>{const b=p.body.translation();return [b.x,b.y,b.z].every(Number.isFinite);}));
    return {engine,visualStyle,arenaEvents:{takedowns:arenaTakedowns,knockdowns:practice.knockdowns.reduce((a,b)=>a+b,0),health:practice.health.slice(),maxHP:practice.maxHP.slice()},grappleFeedback,playerFighterHits:practice.hits[0],ticks,simSeconds:ticks*fixed,bodies,heights,finite,collisionStarts,positions:[position(0).toArray(),position(1).toArray()],steps:gaitStates.map(g=>g.plan.completed),lastCommand,lastBlueCommand,clinchInteraction,grapple:{...grapple.snapshot(),wallAssist},referee:{visible:refVisible,health:refVisible?ordinaryOfficial.snapshot():null,hits:refHits,message:refMessage,breaking:!!refBreak,retreating:refBack>0,position:refPosition.toArray()},level,checkLeg:checkLeg.slice(),guardHands:guardHands.slice(),profile:profileFor(skinIds[1]),profileIntent,arenaRadius:limit,turnIntent:turnIntent.slice(),poseDiagnostics:engine==='cannon'?fighters.map((f,i)=>{const p=f.currentPoseTarget;if(!p)return null;const torso=p.head.p.clone().sub(p.pelvis.p),d=toward(i);return {pelvis:p.pelvis.p.y,torsoRearLean:Math.atan2(-torso.dot(d),torso.y)*180/Math.PI,footHeight:sides.map(s=>p[s+'Foot'].p.y),shinHeight:sides.map(s=>p[s+'Shin'].p.y),pelvisRotation:p.pelvis.q.toArray(),chestForward:new T.Vector3(1,0,0).applyQuaternion(p.chest.q).toArray()};}):null,action:actions.snapshot(),guarding,entryBy,pressure,pinned:[0,1].map(i=>{const d=rootPoint(i).sub(rootPoint(1-i));d.y=0;return fenceBehind(rootPoint(i),d.normalize(),limit);}),arenaGap:Math.hypot(rootPoint(0).x-rootPoint(1).x,rootPoint(0).z-rootPoint(1).z),atFence:fighters.map((_,i)=>Math.hypot(position(i).x,position(i).z)>limit-.28),preferredGrip,preferredGround,gripOwner,gripChoices:gripBook.choices.map(g=>g.grip),gripCooldown,returnWindow,clinchRetreat:contest.retreat,clinchFollow:contest.follow,clinchGrip:actions.mode==='clinch'||actions.mode==='exiting'?gripLabels[activeGrip]:null,gripResolution:actions.mode==='clinch'?gripBook.resolution(0,1).kind:null,opponentAction:blueClinch.snapshot(),skins:skinIds.slice(),practice:practice.snapshot(),recovering:recovering.slice(),gettingUp:gettingUp.slice(),recoveryPhase:recovering.map((v,i)=>!v?'Ready':rise[i]?recoveryStage(rise[i]!.elapsed):'Grounded — preparing to rise'),recoveryProgress:rise.map(r=>r?r.elapsed/GET_UP_DURATION:0),feet:fighters.map((_,i)=>footPositions(i).map(p=>p.toArray())),visualFeet:engine==='cannon'?fighters.map(f=>sides.map(s=>f[s+'FootMesh'].position.toArray())):null,heading: fighters.map((_,i)=>rootRotation(i).toArray()),hands:[handPositions(0).map(p=>p.toArray()),handPositions(1).map(p=>p.toArray())],meanStepMs:ticks?elapsedMs/ticks:0,jointError:engine==='rapier'?Math.max(...fighters.map(f=>f.diagnostics().maxJointError)):null};
  }
  function dispose(){if(engine==='cannon')fighters.forEach(f=>f.destroy());else{for(const list of meshes)for(const {mesh} of list){mesh.geometry.dispose();mesh.material.dispose();}events.free();world.free();}scene.remove(root);}
  sync();return {engine,avatarFighters:()=>engine==='cannon'?fighters:[],fixed,step,sync,setVisualStyle,pose,release,perturb,metrics,dispose,position,bodyPoints,footPositions,rigPose:()=>engine==='cannon'?fighters[0].currentPoseTarget:undefined,action,sequenceStrike,beginSequence:sequenceTargetValid,sequenceTargetValid,endSequence:()=>{},setGround:(g:AdvancedGround)=>{if(recovering[0]||refBreak)return false;if(grapple.active&&grapple.top!==0){preferredGround=g;return true;}preferredGround=g;return grapple.setAdvanced(g);},setGrip:(g:Grip)=>{if(grapple.active||recovering[0]||refBreak||refBack>0)return false;if(actions.mode==='free'){gripBook.choose(0,g);preferredGrip=g;resolveGrip();return true;}if(actions.mode!=='clinch'||gripCooldown>0||g===preferredGrip||actions.punch)return false;gripBook.choose(0,g);preferredGrip=g;resolveGrip();grapple.resetShots();gripCooldown=GRIP_SWITCH_COOLDOWN;actions.last=gripLabels[activeGrip];return true;},setSkin,setReferee:(on:boolean)=>{refereeEnabled=on;if(!grapple.active&&!refBreak&&refBack<=0){refVisible=on;refMessage='';}sync();},setRefereeView:(on:boolean)=>{refereeView=on;sync();},refereeCamera:()=>({position:refPosition.clone(),focus:refPolicy.target>=0?rootPoint(refPolicy.target):rootPoint(0).add(rootPoint(1)).multiplyScalar(.5)}),isClinch:()=>actions.mode==='clinch',isGround:()=>grapple.active};
}
