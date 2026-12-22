import * as T from 'three';
import type {BodyPose} from './recovery';
const axis=(p:BodyPose,n:string)=>new T.Vector3(0,1,0).applyQuaternion(p[n].q).normalize();
const joint=(p:BodyPose,n:string,y:number)=>p[n].p.clone().addScaledVector(axis(p,n),y);
const deg=(r:number)=>T.MathUtils.radToDeg(r);
// Animation review thresholds, not medical joint limits. A gap measures
// discontinuity of the canonical segment endpoints, independent of skin.
export function motionPoseMetrics(p:BodyPose,rest:BodyPose){
 const torso=['pelvis','abdomen','chest','neck','head'],metrics:Record<string,number>={};
 for(let i=1;i<torso.length;i++){const a=torso[i-1],b=torso[i];metrics[a+'To'+b+'LengthChange']=Math.abs(p[a].p.distanceTo(p[b].p)-rest[a].p.distanceTo(rest[b].p));metrics[a+'To'+b+'Bend']=deg(axis(p,a).angleTo(axis(p,b)));}
 for(const [i,s] of ['left','right'].entries()){
  const hip=p.pelvis.p.clone().add(new T.Vector3(0,-.06,i===0?-.15:.15).applyQuaternion(p.pelvis.q)),
   shoulder=p.chest.p.clone().add(new T.Vector3(.01,.06,i===0?-.21:.21).applyQuaternion(p.chest.q));
  metrics[s+'HipGap']=hip.distanceTo(joint(p,s+'Thigh',.21));
  metrics[s+'ShoulderOffset']=shoulder.distanceTo(joint(p,s+'UpperArm',.175));
  metrics[s+'ElbowGap']=joint(p,s+'UpperArm',-.175).distanceTo(joint(p,s+'Forearm',.155));
  metrics[s+'KneeGap']=joint(p,s+'Thigh',-.21).distanceTo(joint(p,s+'Shin',.20));
  metrics[s+'ElbowFlex']=deg(axis(p,s+'UpperArm').angleTo(axis(p,s+'Forearm')));
  metrics[s+'KneeFlex']=deg(axis(p,s+'Thigh').angleTo(axis(p,s+'Shin')));
  metrics[s+'WristOffset']=joint(p,s+'Forearm',-.155).distanceTo(p[s+'Glove'].p);
  metrics[s+'AnkleOffset']=joint(p,s+'Shin',-.20).distanceTo(p[s+'Foot'].p);
 }
 return metrics;
}
export function motionReviewFlags(metrics:Record<string,number>){
 return Object.entries(metrics).filter(([k,v])=>{
  if(!Number.isFinite(v))return true;
  if(k.endsWith('LengthChange'))return v>.035;
  if(k.endsWith('HipGap')||k.endsWith('ElbowGap')||k.endsWith('KneeGap'))return v>.018;
  if(k.endsWith('ShoulderOffset'))return v>.10;
  if(k.endsWith('WristOffset'))return v>.11;
  if(k.endsWith('AnkleOffset'))return v>.16;
  if(k.endsWith('ElbowFlex'))return v>158;
  if(k.endsWith('KneeFlex'))return v>150;
  if(k.endsWith('Bend'))return v>(k==='neckToheadBend'?60:40);
  return false;
 }).map(([metric,value])=>({metric,value}));
}
