import {RIG_LENGTHS} from './rig-schema';
import * as T from 'three';
import {solve2BoneIK} from './vendor/rfc/src/fighter/kinematics/LimbKinematics.js';
export type JointPose={p:T.Vector3,q:T.Quaternion};
export type BodyPose=Record<string,JointPose>;
export const GET_UP_DURATION=3.0;
const smooth=(x:number)=>{x=T.MathUtils.clamp(x,0,1);return x*x*(3-2*x);};
const clone=(p:BodyPose):BodyPose=>Object.fromEntries(Object.entries(p).map(([n,v])=>[n,{p:v.p.clone(),q:v.q.clone()}]));
export function blendPose(a:BodyPose,b:BodyPose,t:number):BodyPose{
 const w=smooth(t);return Object.fromEntries(Object.entries(b).map(([n,v])=>[n,{p:(a[n]??v).p.clone().lerp(v.p,w),q:(a[n]??v).q.clone().slerp(v.q,w)}]));
}
// Original procedural sequence inspired by the BJJ technical stand-up: seated,
// opposite foot and hand post, elevate hips, withdraw free leg, rise into guard.
export function recoveryFrames(standing:BodyPose,forward:T.Vector3,engine:'cannon'|'rapier'){
 const F=forward.clone().normalize(),U=new T.Vector3(0,1,0),R=new T.Vector3().crossVectors(F,U).normalize();
 if(engine==='rapier')R.negate();
 const names=(side:string)=>engine==='cannon'?['UpperArm','Forearm','Glove','Thigh','Shin','Foot'].map(n=>side+n):[' upper arm',' forearm',' hand',' thigh',' shin',' foot'].map(n=>side+n);
 const pelvis=standing.pelvis.p,root=pelvis.clone();root.y=0;
 const point=(f:number,h:number,r:number)=>root.clone().addScaledVector(F,f).addScaledVector(R,r).addScaledVector(U,h);
 function pose(stage:number){
  const p=clone(standing),heights=[.24,.42,.57],pitches=[-.35,-.45,.43],shift=[-.18,-.12,-.06];
  const hip=point(shift[stage],heights[stage],0),turn=new T.Quaternion().setFromAxisAngle(new T.Vector3().crossVectors(U,F),pitches[stage]);
  if(stage<2)turn.premultiply(new T.Quaternion().setFromAxisAngle(F,(engine==='cannon'?1:-1)*(stage===0?0:.52)));
  for(const [n,v] of Object.entries(p)){v.p.sub(pelvis).applyQuaternion(turn).add(hip);v.q.premultiply(turn);}
  // Infer segment endpoint directions from standing geometry; preserve each rig's own bone orientations.
  for(const [j,side] of ['left','right'].entries()){
   const [upper,fore,hand,thigh,shin,foot]=names(side),sign=j===0?-1:1;
   const lengths=RIG_LENGTHS[engine];
   function segmentPair(a:string,b:string,endName:string,base:T.Vector3,goal:T.Vector3,l1:number,l2:number,hint:T.Vector3){
    const off=goal.clone().sub(base);if(off.length()>l1+l2-.008)goal=base.clone().add(off.setLength(l1+l2-.008));
    if(off.length()<.09)goal=base.clone().addScaledVector(F,.09);
    const mid=solve2BoneIK(base,goal,l1,l2,hint);
    // Each block turns by its own long axis (local -Y points down the limb on
    // Cannon), so the knee and elbow ends meet where the solve put them.
    const own=(n:string)=>new T.Vector3(0,-1,0).applyQuaternion(standing[n].q);
    const oldA=engine==='cannon'?own(a):standing[b].p.clone().sub(standing[a].p).normalize(),oldB=engine==='cannon'?own(b):standing[endName].p.clone().sub(standing[b].p).normalize();
    const set=(n:string,x:T.Vector3,y:T.Vector3,old:T.Vector3)=>{const dir=y.clone().sub(x).normalize();p[n].p.copy(x).lerp(y,.5);p[n].q.copy(standing[n].q).premultiply(new T.Quaternion().setFromUnitVectors(old,dir));};
    set(a,base,mid,oldA);set(b,mid,goal,oldB);return goal;
   }
   // Hip sockets move with the tilted, rolled pelvis (GRP-001).
   const legBase=engine==='cannon'?p[thigh].p.clone().add(new T.Vector3(0,lengths[2]/2,0).applyQuaternion(p[thigh].q)):hip.clone().add(R.clone().multiplyScalar(sign*.12).addScaledVector(U,-.045).applyQuaternion(turn));
   const planted=standing[foot].p.clone();planted.y=engine==='cannon'?.055:.075;
   // Stage 0 reaches the free leg straight out in front within the hip's range, and
   // stage 1 tucks it back under the hips with its knee to the mat (GRP-005, GRP-009).
   const free=stage===0?point(.45,.07,-.05):stage===1?point(-.45,.07,.24):planted.clone();
   const end=segmentPair(thigh,shin,foot,legBase,j===0?planted:free,lengths[2],lengths[3],F.clone().addScaledVector(U,.6));
   p[foot].p.copy(end);p[foot].q.copy(standing[foot].q);
   const shoulder=p[upper].p.clone().sub(p[fore].p).normalize().multiplyScalar(lengths[0]/2).add(p[upper].p);
   const guard=p[hand].p.clone().addScaledVector(F,.03);
   const post=point(-.38,.07,.30);
   const handGoal=j===1&&stage<2?post:guard;
   p[hand].p.copy(segmentPair(upper,fore,hand,shoulder,handGoal,lengths[0],lengths[1],R.clone().multiplyScalar(sign).addScaledVector(U,-.3)));
  }
  for(const v of Object.values(p))v.p.y=Math.max(.045,v.p.y);
  return p;
 }
 return [pose(0),pose(1),pose(2),clone(standing)];
}
export function recoveryPose(start:BodyPose,frames:BodyPose[],elapsed:number){
 const t=T.MathUtils.clamp(elapsed/GET_UP_DURATION,0,1);
 const keys=[0,.24,.51,.76,1],poses=[start,...frames];
 let i=0;while(i<3&&t>keys[i+1])i++;
 return blendPose(poses[i],poses[i+1],(t-keys[i])/(keys[i+1]-keys[i]));
}
export function recoveryStage(elapsed:number){const t=elapsed/GET_UP_DURATION;return t<.24?'Sit up':t<.51?'Post hand & lift hips':t<.76?'Withdraw leg & plant feet':'Rise into guard';}
