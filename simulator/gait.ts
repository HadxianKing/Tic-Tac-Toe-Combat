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
export function clampWalk(input:{x:number,z:number},self:T.Vector3,other:T.Vector3,minGap=1.18){
 const v=new T.Vector3(input.x,0,input.z);const delta=other.clone().sub(self);delta.y=0;
 const d=delta.length();if(d>1e-6){delta.divideScalar(d);const closing=v.dot(delta);if(closing>0){const scale=T.MathUtils.clamp((d-minGap)/.33,0,1);v.addScaledVector(delta,-closing*(1-scale));}}
 const outward=new T.Vector3(self.x,0,self.z);const radius=outward.length();if(radius>3.0){outward.normalize();const c=v.dot(outward);if(c>0)v.addScaledVector(outward,-c*(1-T.MathUtils.clamp((ARENA_RADIUS-radius)/.32,0,1)));}
 return {x:v.x,z:v.z};
}
export function cameraFit(points:T.Vector3[],aspect:number,fov:number){
 const bounds=new T.Box3().setFromPoints(points);const center=bounds.getCenter(new T.Vector3());
 const radius=Math.max(1.15,...points.map(p=>p.distanceTo(center)+.30));
 const half=T.MathUtils.degToRad(fov/2);const limiting=Math.min(half,Math.atan(Math.tan(half)*Math.max(.1,aspect)));
 return {center,distance:radius/Math.sin(limiting)*1.10};
}

export const ARENA_RADIUS=3.5;
export function constrainArena(p:T.Vector3){const d=Math.hypot(p.x,p.z);if(d>ARENA_RADIUS){p.x*=ARENA_RADIUS/d;p.z*=ARENA_RADIUS/d;}return p;}
export function fenceBehind(p:T.Vector3,away:T.Vector3){return Math.hypot(p.x+away.x*.42,p.z+away.z*.42)>ARENA_RADIUS;}
