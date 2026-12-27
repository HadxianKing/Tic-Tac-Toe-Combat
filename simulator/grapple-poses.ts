import {RIG_LENGTHS} from './rig-schema';
import * as T from 'three';
import {blendPose,type BodyPose} from './recovery';
import {solve2BoneIK,safeLimbQuat} from './vendor/rfc/src/fighter/kinematics/LimbKinematics.js';
const U=new T.Vector3(0,1,0);
const clone=(p:BodyPose):BodyPose=>Object.fromEntries(Object.entries(p).map(([n,v])=>[n,{p:v.p.clone(),q:v.q.clone()}]));
// Procedural paired poses, not mocap. Local positions are tied to a common
// anchor and facing direction; IK retains limb lengths and floor clearance.
export function grapplePose(base:BodyPose,anchor:T.Vector3,forward:T.Vector3,stage:number,top:boolean,engine:'cannon'|'rapier',strike=0,hand=0,target?:BodyPose,crawlPhase=0,advanced:'mount'|'knee-on-belly'='mount'):BodyPose{
 const F=forward.clone().setY(0).normalize(),R=new T.Vector3(-F.z,0,F.x),p=clone(base),c=engine==='cannon';
 const center=anchor.clone().setY(0),point=(x:number,y:number,z:number)=>center.clone().addScaledVector(F,x).addScaledVector(U,y).addScaledVector(R,z);
 const kneeBelly=stage===4&&advanced==='knee-on-belly';
 // Rear body lock is a standing position: knees keep an athletic bend (owner review GRP-002).
 // Back control sits on the mat: the top fighter behind with both feet hooked
 // inside the bottom fighter's thighs, the bottom fighter seated and leaning back
 // into him (GRP-007; it read as a piggyback ride before).
 // Knee on belly lays the shin across the stomach, the other foot posted out;
 // in a rear body lock or on one knee the top fighter's hands lock in front of
 // the waist (GRP-008).
 // Top half guard kneels on both knees, shins back along the mat; the bottom
 // fighter's legs wrap the top's one trapped leg, a foot each side of it (owner review GRP-006).
 const h=kneeBelly&&top?.66:top?[.50,.67,.81,.86,.55,.24][stage]:[.25,.46,.50,.86,.20,.24][stage];
 const x=kneeBelly&&top?.12:top?[-.17,-.34,-.38,-.37,.03,-.30][stage]:[.17,.05,.04,.03,.10,.02][stage];
 const hip=point(x,h,kneeBelly&&top?.30:0);
 const pitch=kneeBelly&&top?.18:top?[.85,.78,.40,.08,.36,-.12][stage]:[-1.36,1.30,.22,.04,-1.48,-.28][stage];
 const localF=kneeBelly&&top?R.clone().negate():((stage===0||stage===4)&&!top)?F.clone().negate():F;
 const oldF=new T.Vector3(c?1:0,0,c?0:1).applyQuaternion(base.pelvis.q).setY(0).normalize();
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
 for(let j=0;j<2;j++){
  const s=j===0?'left':'right',sign=j===0?-1:1;
  const [a,b,e,th,sh,ft]=c?['UpperArm','Forearm','Glove','Thigh','Shin','Foot'].map(n=>s+n):[' upper arm',' forearm',' hand',' thigh',' shin',' foot'].map(n=>s+n);
  const l=RIG_LENGTHS[engine];
  // Hip sockets sit in the turned pelvis, not on fixed world axes.
  const legStart=c?p[th].p.clone().add(new T.Vector3(0,l[2]/2,0).applyQuaternion(p[th].q)):hip.clone().addScaledVector(Rl,sign*.14).add(new T.Vector3(0,-.05,0).applyAxisAngle(pitchAxis,pitch));
  const fp=(x:number,y:number,z:number)=>point(x,y,z*mirror);
  const foot=kneeBelly&&top?j===0?fp(-.32,.07,.62):fp(.27,.15,-.42):stage===4?top?fp(-.15,.08,sign*.40):fp(-.57,.09,sign*.22):stage===5?top?fp(.12,.15,sign*.15):fp(.50,.07,sign*.24):stage===0&&!top?j===0?fp(-.33,.12,-.32):fp(-.30,.10,-.06):stage===1?fp(x-.50+(!top&&crawlPhase?Math.sin(crawlPhase+j*Math.PI)*.10:0),.07,sign*.23):stage===0&&top?fp(x-.44,.07,sign*.22):stage===2&&!top?j===1?fp(x-.44,.07,sign*.15):fp(x+.38,.07,sign*.19):stage===2&&j===1?fp(x-.38,.07,sign*.23):fp(x+.15,.07,sign*.20);
  // Knees bend the way the body faces; on one knee the back knee goes to the mat.
  limb(th,sh,ft,legStart,foot,l[2],l[3],kneeBelly&&top?j===1?U.clone().negate().addScaledVector(localF,.4):U.clone().addScaledVector(localF,-.5):(stage===0||stage===4)&&!top?U.clone().addScaledVector(Rl,sign*.35):(stage===2&&!top&&j===1)||(stage===0&&top)?U.clone().negate().addScaledVector(localF,.3):localF);
  p[ft].q.copy(base[ft].q).premultiply(yaw);
  const shoulder=p[a].p.clone().add(p[a].p.clone().sub(p[b].p).normalize().multiplyScalar(l[0]/2));
  let goal=kneeBelly&&top?point(j===0?.42:-.02,j===0?.34:.36,j===0?.04:.06):stage===4?top?point(.42,.45,sign*.28):point(.47,.37,sign*.15):stage===5?top?point(.14,.55,sign*.07):point(.22,.60,sign*.11):top?point(stage===0?.17:stage>=2?.18:.13,stage===0?.40:stage===1?.55:stage===2?.70:.98,sign*(stage>=2?.05:.18)):stage===1?point(.43+(crawlPhase?Math.sin(crawlPhase+j*Math.PI)*.13:0),.10,sign*.26):stage===0?point(.06,.46,sign*.24):stage===3?point(.24,1.0,sign*.11):point(.22,.72,sign*.10);
  if(strike>0&&j===hand)goal.lerp(target?(stage===0&&top?target.chest.p:target.head.p):top?point(.45,stage===0?.42:stage===1?.59:stage===2?.95:1.42,0):point(-.24,stage===0?.57:.95,0),strike);
  limb(a,b,e,shoulder,goal,l[0],l[1],Rl.clone().multiplyScalar(sign).addScaledVector(U,-.3));
 }
 for(const v of Object.values(p))v.p.y=Math.max(.05,v.p.y);
 return p;
}
export {blendPose};
