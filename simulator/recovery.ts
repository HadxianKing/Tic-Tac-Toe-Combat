import {GRAPPLE_TIMING} from './grapple-policy';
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
  const p=clone(standing),heights=[.24,.40,.57],pitches=[-.35,-.65,.43],shift=[-.18,-.12,-.06];
  const hip=point(shift[stage],heights[stage],0),turn=new T.Quaternion().setFromAxisAngle(new T.Vector3().crossVectors(U,F),pitches[stage]);
  if(stage<2)turn.premultiply(new T.Quaternion().setFromAxisAngle(F,(engine==='cannon'?1:-1)*(stage===0?.28:.52)));
  for(const [n,v] of Object.entries(p)){v.p.sub(pelvis).applyQuaternion(turn).add(hip);v.q.premultiply(turn);}
  // Infer segment endpoint directions from standing geometry; preserve each rig's own bone orientations.
  for(const [j,side] of ['left','right'].entries()){
   const [upper,fore,hand,thigh,shin,foot]=names(side),sign=j===0?-1:1;
   const lengths=RIG_LENGTHS[engine];
   function segmentPair(a:string,b:string,endName:string,base:T.Vector3,goal:T.Vector3,l1:number,l2:number,hint:T.Vector3){
    const off=goal.clone().sub(base);if(off.length()>l1+l2-.008)goal=base.clone().add(off.setLength(l1+l2-.008));
    if(off.length()<.09)goal=base.clone().addScaledVector(F,.09);
    const mid=solve2BoneIK(base,goal,l1,l2,hint);
    const oldA=standing[b].p.clone().sub(standing[a].p).normalize(),oldB=standing[endName].p.clone().sub(standing[b].p).normalize();
    const set=(n:string,x:T.Vector3,y:T.Vector3,old:T.Vector3)=>{const dir=y.clone().sub(x).normalize();p[n].p.copy(x).lerp(y,.5);p[n].q.copy(standing[n].q).premultiply(new T.Quaternion().setFromUnitVectors(old,dir));};
    set(a,base,mid,oldA);set(b,mid,goal,oldB);return goal;
   }
   const legBase=hip.clone().addScaledVector(R,sign*(engine==='cannon'?.15:.12)).addScaledVector(U,-.045);
   const planted=standing[foot].p.clone();planted.y=engine==='cannon'?.055:.075;
   const free=stage===0?point(.49,.07,.19):stage===1?point(-.12,.13,.24):planted.clone();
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

// Independent non-KO posture: no immunity, no health writes, no referee reset.
export class DetachedGround {
 untouched=0;elapsed=0;rising=false;done=false;
 constructor(readonly start:BodyPose,readonly frames:BodyPose[],readonly posture:'supine'|'turtle'){}
 touch(){this.untouched=0;}
 step(dt:number,up:boolean,passive:boolean){if(this.done)return;const wasRising=this.rising;if(!this.rising){this.untouched+=dt;if(up||passive&&this.untouched>=GRAPPLE_TIMING.soloPassiveRiseDelay-1e-8)this.rising=true;}if(wasRising){this.elapsed=Math.min(GET_UP_DURATION,this.elapsed+dt);this.done=this.elapsed>=GET_UP_DURATION-1e-8;}}
 pose(){return this.rising?recoveryPose(this.start,this.frames,this.elapsed):clone(this.start);}
 snapshot(){return {posture:this.done?'standing':this.rising?'rising':this.posture,untouched:this.untouched,progress:this.elapsed/GET_UP_DURATION,damageImmune:false};}
}
