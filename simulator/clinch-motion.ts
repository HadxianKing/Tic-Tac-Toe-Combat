import {GRAPPLE_TIMING} from './grapple-policy';
import * as T from 'three';
export type Motion={x:number,z:number};
export type RadialInteraction='neutral'|'single-pressure'|'stalemate'|'red-drives'|'blue-drives'|'mutual-retreat';
export const RELEASE_GAP=1.43;
const INTENT=.12;
// Commands share a world/screen frame. Resolve axial intent independently of
// tangent intent. Equal inward intent resists compression; a retreating
// opponent yields to the drive, and bilateral retreat permits disengagement.
export function coupleClinch(red:Motion,blue:Motion,axis:T.Vector3){
 const d=axis.clone().setY(0).normalize(),t=new T.Vector3(-d.z,0,d.x);
 const r=new T.Vector3(red.x,0,red.z),b=new T.Vector3(blue.x,0,blue.z);
 const rt=r.dot(t),bt=b.dot(t),rn=r.dot(d),bn=b.dot(d);
 const common=rt*bt>0?Math.sign(rt)*Math.min(Math.abs(rt),Math.abs(bt)):0;
 const rotation=(rt-bt)*.78;
 let pr=rn>0?rn*.64:rn,qr=bn<0?bn*.64:bn;
 let interaction:RadialInteraction='neutral';
 if(rn>INTENT&&bn< -INTENT){pr=qr=0;interaction='stalemate';}
 else if(rn>INTENT&&bn>INTENT){pr=qr=(rn+bn)*.5;interaction='red-drives';}
 else if(rn< -INTENT&&bn< -INTENT){pr=qr=(rn+bn)*.5;interaction='blue-drives';}
 else if(rn< -INTENT&&bn>INTENT){interaction='mutual-retreat';}
 else if(Math.abs(rn)>INTENT||Math.abs(bn)>INTENT){interaction='single-pressure';}
 const p=d.clone().multiplyScalar(pr).addScaledVector(t,common+rotation);
 const q=d.clone().multiplyScalar(qr).addScaledVector(t,common-rotation);
 return {red:{x:p.x,z:p.z},blue:{x:q.x,z:q.z},rotation,translation:common,interaction};
}
export const strikePhase=(t:number)=>Math.sin(Math.PI*T.MathUtils.clamp(t,0,1));

export const CLINCH_ENTRY_RANGE=1.25;
/** LOCK-001 (owner 2026-12-31): the player locks onto an opponent only within twice the clinch range (2.5 m, hip to hip).
 * Farther out the player moves freely, facing where he walks, locked onto nobody; an opponent already locked stays locked
 * until he is LOCK_SLACK beyond the range, so the lock does not flicker at the edge. */
export const LOCK_RANGE=CLINCH_ENTRY_RANGE*2,LOCK_SLACK=.25;
export class ClinchContest {
 retreat=0;follow=0;angle=0;leader=-1;previous=new T.Vector3();changed=false;drive=0;
 reset(){this.retreat=this.follow=this.angle=this.drive=0;this.leader=-1;this.previous.set(0,0,0);this.changed=false;}
 step(dt:number,red:Motion,blue:Motion,axis:T.Vector3,extended:boolean,blocked:boolean,exitWindows:readonly number[]=[2/3,2/3],followSeconds=GRAPPLE_TIMING.follow){
  const d=axis.clone().setY(0).normalize(),v=[new T.Vector3(red.x,0,red.z),new T.Vector3(blue.x,0,blue.z)],out=[-v[0].dot(d),v[1].dot(d)],leader=out[0]>.16&&out[0]>=out[1]?0:out[1]>.16?1:-1;
  this.drive=Math.max(0,this.drive-dt);
  if(leader<0){this.reset();return {release:false,drive:-1};}
  const moving=v[leader].clone().normalize(),other=v[1-leader],matching=other.length()>.14&&other.clone().normalize().dot(moving)>.82&&other.dot(moving)>=v[leader].length()*.55;
  if(this.leader!==leader){this.reset();this.leader=leader;}
  const turned=this.previous.lengthSq()>.1&&moving.dot(this.previous)<.82;if(turned){this.drive=0;this.changed=this.follow>.08;this.angle=0;this.follow=0;this.retreat=0;}
  this.previous.copy(moving);
  if(matching){this.follow+=dt;this.retreat=0;this.changed=false;this.angle=0;if(this.follow>=followSeconds-1e-8){this.drive=.65;this.follow=0;}}
  else{this.follow=0;this.retreat=extended?this.retreat+dt:0;if(this.changed)this.angle=extended?this.angle+dt:0;}
  return {release:extended&&!blocked&&(this.retreat>=(exitWindows[leader]??2/3)-1e-8||this.changed&&this.angle>=1/3-1e-8),drive:this.drive>0?1-leader:-1};
 }
}
