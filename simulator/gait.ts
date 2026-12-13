import {solve2BoneIK,safeLimbQuat} from './vendor/rfc/src/fighter/kinematics/LimbKinematics.js';
import type {BodyPose} from './recovery';
import * as T from 'three';
import {swingArc} from './vendor/locomotion/src/locomotion/FootTarget.ts';
export const STEP_LIFT=.075;
export class FootPlanner {
  feet:T.Vector3[]; private start:T.Vector3|null=null; private end:T.Vector3|null=null; private swing=-1; private clock=0;
  readonly duration=.18; completed=0;
  constructor(initial:T.Vector3[]){this.feet=initial.map(p=>p.clone());}
  advance(desired:T.Vector3[],velocity:T.Vector3,dt:number){
    if(this.swing<0){
      const errors=desired.map((v,i)=>Math.hypot(v.x-this.feet[i].x,v.z-this.feet[i].z));
      const i=errors[0]>=errors[1]?0:1;
      if(errors[i]>.075){
        this.swing=i;this.clock=0;this.start=this.feet[i].clone();this.end=desired[i].clone().addScaledVector(velocity,.14);this.end.y=desired[i].y;
      }
    }
    if(this.swing>=0){
      this.clock=Math.min(this.duration,this.clock+dt);
      const t=this.clock/this.duration,s=t*t*(3-2*t);
      this.feet[this.swing].copy(this.start!).lerp(this.end!,s);
      this.feet[this.swing].y+=STEP_LIFT*swingArc(t,1);
      if(t>=1){this.feet[this.swing].copy(this.end!);this.swing=-1;this.completed++;}
    }
    return this.feet.map(p=>p.clone());
  }
  get swinging(){return this.swing;}
}
export function clampWalk(input:{x:number,z:number},self:T.Vector3,other:T.Vector3,minGap=1.18,arena=ARENA_RADIUS){
 const v=new T.Vector3(input.x,0,input.z);const delta=other.clone().sub(self);delta.y=0;
 const d=delta.length();if(d>1e-6){delta.divideScalar(d);const closing=v.dot(delta);if(closing>0){const scale=T.MathUtils.clamp((d-minGap)/.33,0,1);v.addScaledVector(delta,-closing*(1-scale));}}
 const outward=new T.Vector3(self.x,0,self.z);const radius=outward.length();if(radius>arena-.5){outward.normalize();const c=v.dot(outward);if(c>0)v.addScaledVector(outward,-c*(1-T.MathUtils.clamp((arena-radius)/.32,0,1)));}
 return {x:v.x,z:v.z};
}
export function cameraFit(points:T.Vector3[],aspect:number,fov:number){
 const bounds=new T.Box3().setFromPoints(points);const center=bounds.getCenter(new T.Vector3());
 const radius=Math.max(1.15,...points.map(p=>p.distanceTo(center)+.30));
 const half=T.MathUtils.degToRad(fov/2);const limiting=Math.min(half,Math.atan(Math.tan(half)*Math.max(.1,aspect)));
 return {center,distance:radius/Math.sin(limiting)*1.10};
}

export const ARENA_RADIUS=3.5;
export function constrainArena(p:T.Vector3,arena=ARENA_RADIUS){const d=Math.hypot(p.x,p.z);if(d>arena){p.x*=arena/d;p.z*=arena/d;}return p;}
export function fenceBehind(p:T.Vector3,away:T.Vector3,arena=ARENA_RADIUS){return Math.hypot(p.x+away.x*.42,p.z+away.z*.42)>arena;}

// A clinch restrains relative separation only while the tie is maintained; free
// movement has no opponent-dependent maximum distance. At the limit, remove
// only the separating component, leaving tangent movement and inward movement.
export function limitTie(v:{x:number,z:number},otherV:{x:number,z:number},self:T.Vector3,other:T.Vector3,maxGap=1.23){const d=other.clone().sub(self);d.y=0;const gap=d.length();if(gap<1e-6)return v;d.normalize();const sep=(otherV.x-v.x)*d.x+(otherV.z-v.z)*d.z;if(sep<=0)return v;const allowed=sep*T.MathUtils.clamp((maxGap-gap)/.15,0,1);const fix=(sep-allowed);return {x:v.x+d.x*fix,z:v.z+d.z*fix};}

// Shared reference Cannon foot planting. Diagnostic Rapier retains its own offsets.
export type CannonGaitState={plan:FootPlanner,offsets:T.Vector3[],footOffsets:T.Vector3[],footRot:T.Quaternion[],suspended?:boolean};
export function initCannonGait(p:BodyPose,root:T.Vector3,r:T.Quaternion):CannonGaitState{const inv=r.clone().invert(),sides=['left','right'],feet=sides.map(s=>{const shin=p[s+'Shin'];return shin.p.clone().add(new T.Vector3(0,-.20,0).applyQuaternion(shin.q));});return {plan:new FootPlanner(feet),offsets:feet.map(x=>x.clone().sub(root).applyQuaternion(inv)),footOffsets:sides.map((s,j)=>p[s+'Foot'].p.clone().sub(feet[j]).applyQuaternion(inv)),footRot:sides.map(s=>inv.clone().multiply(p[s+'Foot'].q))};}
export function applyCannonGait(p:BodyPose,g:CannonGaitState,root:T.Vector3,r:T.Quaternion,velocity:T.Vector3,dt:number){const feet=g.plan.advance(g.offsets.map(x=>x.clone().applyQuaternion(r).add(root)),velocity,dt),forward=new T.Vector3(1,0,0).applyQuaternion(r),up=new T.Vector3(0,1,0);for(const [j,s] of ['left','right'].entries()){const hip=p.pelvis.p.clone().add(new T.Vector3(0,-.06,j===0?-.15:.15).applyQuaternion(p.pelvis.q)),ankle=feet[j].clone(),difference=ankle.clone().sub(hip);if(difference.length()>.815)ankle.copy(hip).add(difference.setLength(.815));const knee=solve2BoneIK(hip,ankle,.42,.40,forward);p[s+'Thigh']={p:hip.clone().lerp(knee,.5),q:safeLimbQuat(hip,knee,forward,up)};p[s+'Shin']={p:knee.clone().lerp(ankle,.5),q:safeLimbQuat(knee,ankle,forward,up)};p[s+'Foot']={p:ankle.clone().add(g.footOffsets[j].clone().applyQuaternion(r)),q:r.clone().multiply(g.footRot[j])};}}
