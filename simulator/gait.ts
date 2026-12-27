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

// Pose-based ground occupancy. Movement only: strike samples and intentional
// paired grappling contacts do not use this filter. Radii are initial tuning
// values, not exact skin or collider measurements.
export type GroundObstacle={a:T.Vector3,b:T.Vector3,radius:number};
export function groundFootprint(pose:BodyPose,engine:'cannon'|'rapier'='cannon'):GroundObstacle[]{
 const out:GroundObstacle[]=[];
 for(const [name,v] of Object.entries(pose)){
  if(!v?.p||!v.q||!Number.isFinite(v.p.x+v.p.y+v.p.z)||v.p.y>1.25)continue;
  const key=name.toLowerCase().replace(/ /g,'');
  const radius=key==='pelvis'?.23:key==='chest'?.23:key==='abdomen'?.19:key==='head'?.15:key.includes('thigh')?.13:key.includes('shin')?.10:key.includes('foot')?.11:key.includes('upperarm')?.10:key.includes('forearm')?.085:.09;
  const half=key.includes('thigh')?(engine==='cannon'?.21:.255):key.includes('shin')?(engine==='cannon'?.20:.25):key.includes('upperarm')?.175:key.includes('forearm')?.155:0;
  const axis=new T.Vector3(0,half,0).applyQuaternion(v.q);
  out.push({a:v.p.clone().sub(axis).setY(0),b:v.p.clone().add(axis).setY(0),radius});
 }
 return out;
}
function groundNearest(p:T.Vector3,o:GroundObstacle){
 const ab=o.b.clone().sub(o.a),len=ab.lengthSq(),t=len>1e-10?T.MathUtils.clamp(p.clone().sub(o.a).dot(ab)/len,0,1):0;
 return o.a.clone().addScaledVector(ab,t);
}
// Sweep a conservative standing movement radius over the ground footprint.
// Allow existing overlap to decrease (e.g. a takedown just happened); never
// shove the grounded fighter, and preserve motion along the obstacle.
export function resolveGroundMovement(from:T.Vector3,to:T.Vector3,obstacles:GroundObstacle[],arena=ARENA_RADIUS,radius=.26){
 if(!obstacles.length)return to.clone();
 const start=from.clone().setY(0),end=to.clone().setY(0),delta=end.clone().sub(start),count=Math.max(1,Math.ceil(delta.length()/.025)),stride=delta.divideScalar(count);
 let at=start;
 const dist=(p:T.Vector3,o:GroundObstacle)=>p.distanceTo(groundNearest(p,o));
 for(let k=0;k<count;k++){
  let move=stride.clone();
  for(let pass=0;pass<3;pass++){
   let adjusted=false;
   for(const o of obstacles){
    const old=dist(at,o),minimum=Math.min(old,radius+o.radius),next=at.clone().add(move);
    if(dist(next,o)>=minimum-1e-7)continue;
    const normal=at.clone().sub(groundNearest(at,o));
    if(normal.lengthSq()<1e-12){move.set(0,0,0);continue;}
    normal.normalize();const inward=move.dot(normal);
    if(inward<0){move.addScaledVector(normal,-inward);adjusted=true;}
   }
   if(!adjusted)break;
  }
  const next=constrainArena(at.clone().add(move),arena);
  if(obstacles.every(o=>dist(next,o)>=Math.min(dist(at,o),radius+o.radius)-1e-7))at=next;
 }
 return at.setY(to.y);
}
// VOL-004: a standing fighter already too close to a pair on the ground (a
// takedown landed beside him) steps back out, a little each frame, so his feet
// and legs never stand in the grounded bodies.
export function ejectFromGround(root:T.Vector3,pose:BodyPose|undefined,velocity:T.Vector3,obstacles:GroundObstacle[],arena:number,clearance=.40,rate=.04){
 const at=root.clone().setY(0),push=new T.Vector3();
 for(const o of obstacles){const q=groundNearest(at,o),d=at.distanceTo(q),need=clearance+o.radius;if(d>=need)continue;const n=d<1e-6?at.clone().normalize():at.clone().sub(q).divideScalar(d);if(n.lengthSq()<1e-9)n.set(1,0,0);push.addScaledVector(n,need-d);}
 if(push.lengthSq()<1e-10)return false;if(push.length()>rate)push.setLength(rate);
 const next=constrainArena(at.clone().add(push),arena),correction=next.sub(at);root.add(correction);if(pose)for(const v of Object.values(pose))v.p.add(correction);
 const normal=correction.clone().normalize(),inward=velocity.dot(normal);if(inward<0)velocity.addScaledVector(normal,-inward);return true;
}
export function clipGroundRoot(from:T.Vector3,root:T.Vector3,pose:BodyPose|undefined,velocity:T.Vector3,obstacles:GroundObstacle[],arena:number){
 const allowed=resolveGroundMovement(from,root,obstacles,arena),correction=allowed.clone().sub(root);
 if(correction.lengthSq()<1e-12)return false;
 root.copy(allowed);if(pose)for(const v of Object.values(pose))v.p.add(correction);
 const normal=correction.clone().normalize(),inward=velocity.dot(normal);
 if(inward<0)velocity.addScaledVector(normal,-inward);
 return true;
}
