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
 const h=kneeBelly&&top?.72:top?[.57,.67,.81,.94,.55,.47][stage]:[.25,.46,.64,.94,.20,.36][stage];
 const x=kneeBelly&&top?-.02:top?[-.17,-.34,-.38,-.37,.03,-.32][stage]:[.17,.05,.04,.03,.10,.03][stage];
 const hip=point(x,h,kneeBelly&&top?.29:0);
 const pitch=kneeBelly&&top?.18:top?[.85,.78,.40,.08,.36,.38][stage]:[-1.36,1.30,.48,.04,-1.48,.68][stage];
 const localF=kneeBelly&&top?R.clone().negate():((stage===0||stage===4)&&!top)?F.clone().negate():F;
 const oldF=new T.Vector3(c?1:0,0,c?0:1).applyQuaternion(base.pelvis.q).setY(0).normalize();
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
  const legAxis=kneeBelly&&top?F:R;const legStart=hip.clone().addScaledVector(legAxis,sign*.14).addScaledVector(U,-.05);
  const foot=kneeBelly&&top?j===0?point(-.02,.24,-.04):point(-.48,.07,.57):stage===4?top?point(-.15,.08,sign*.40):point(-.57,.09,sign*.22):stage===5?top?point(.14,.23,sign*.20):point(-.15,.08,sign*.25):stage===0&&!top?point(-.26,.13,j===0?-.19:.32):stage===1?point(x-.50+(!top&&crawlPhase?Math.sin(crawlPhase+j*Math.PI)*.10:0),.07,sign*.23):stage===2&&j===1?point(x-.38,.07,sign*.23):point(x+.15,.07,sign*.20);
  limb(th,sh,ft,legStart,foot,l[2],l[3],(stage===0||stage===4)&&!top?U.clone().addScaledVector(R,sign*.35):F);
  p[ft].q.copy(base[ft].q).premultiply(yaw);
  const shoulder=p[a].p.clone().add(p[a].p.clone().sub(p[b].p).normalize().multiplyScalar(l[0]/2));
  let goal=kneeBelly&&top?point(j===0?.32:-.30,.42,j===0?.06:.27):stage===4?top?point(.42,.45,sign*.28):point(.47,.37,sign*.15):stage===5?top?point(.36,.70,sign*.18):point(.45,.62,sign*.21):top?point(stage===0?.17:.13,stage===0?.40:stage===1?.55:stage===2?.84:1.03,sign*.18):stage===1?point(.43+(crawlPhase?Math.sin(crawlPhase+j*Math.PI)*.13:0),.10,sign*.26):stage===0?point(.06,.46,sign*.24):point(.27,stage===2?.86:1.34,sign*.21);
  if(strike>0&&j===hand)goal.lerp(target?(stage===0&&top?target.chest.p:target.head.p):top?point(.45,stage===0?.42:stage===1?.59:stage===2?.95:1.42,0):point(-.24,stage===0?.57:.95,0),strike);
  limb(a,b,e,shoulder,goal,l[0],l[1],R.clone().multiplyScalar(sign).addScaledVector(U,-.3));
 }
 for(const v of Object.values(p))v.p.y=Math.max(.05,v.p.y);
 return p;
}
export {blendPose};
