import * as T from 'three';
export function combatAzimuth(player:T.Vector3,opponent:T.Vector3,fallback=0){
 const dx=opponent.x-player.x,dz=opponent.z-player.z;
 return Math.hypot(dx,dz)<.001?fallback:Math.atan2(-dz,dx);
}
export function smoothAzimuth(current:number,goal:number,dt:number){
 const delta=Math.atan2(Math.sin(goal-current),Math.cos(goal-current));
 return current+delta*(1-Math.exp(-14*Math.max(0,dt)));
}
export function cameraDirection(azimuth:number){return new T.Vector3(Math.sin(azimuth),.23,Math.cos(azimuth)).normalize();}
export function screenMovement(input:{x:number,z:number},azimuth:number){
 const c=Math.cos(azimuth),s=Math.sin(azimuth);
 return {x:input.x*c+input.z*s,z:-input.x*s+input.z*c};
}

export type CameraMode='arcade'|'cinematic'|'fixed'|'orbit'|'referee'|'firstperson';
export type CameraFocus={target:number|null;player:T.Vector3;opponent:T.Vector3|null;points:T.Vector3[]};
export type FighterEye={position:T.Vector3;rotation:T.Quaternion;fallback:T.Vector3;target?:T.Vector3;avoid?:{p:T.Vector3,r:number}[]};
export function firstPersonFov(aspect:number){return aspect<1?82:74;}
// Canonical Cannon head faces +X. The eye sits just outside the rendered
// face so the native mesh, hair and gloves can remain visible naturally.
// Stabilize roll against the mat without changing the actual head movement.
export function fighterEyeView(head:FighterEye){
 const up=new T.Vector3(0,1,0),forward=new T.Vector3(1,0,0).applyQuaternion(head.rotation).normalize();
 const horizontal=forward.clone().setY(0);if(horizontal.lengthSq()<1e-6)horizontal.copy(head.fallback).setY(0);if(horizontal.lengthSq()<1e-6)horizontal.set(1,0,0);horizontal.normalize();
 let pitch=T.MathUtils.clamp(Math.atan2(forward.y,Math.hypot(forward.x,forward.z)),-1.12,1.12);
 const eye=head.position.clone().addScaledVector(forward,.185).addScaledVector(up.clone().applyQuaternion(head.rotation),.035);eye.y=Math.max(.10,eye.y);
 // CAM-002: with the head down on the mat (lying, kneeling, turtled), look toward the
 // opponent instead of up at the roof or into the floor, easing in as the head drops.
 const low=1-T.MathUtils.smoothstep(eye.y,.55,.95),toward=head.fallback.clone().setY(0);
 if(low>0&&toward.lengthSq()>1e-6){horizontal.lerp(toward.normalize(),low).normalize();pitch=T.MathUtils.lerp(pitch,T.MathUtils.clamp(pitch,-.45,.40),low);}
 const direction=horizontal.multiplyScalar(Math.cos(pitch)).addScaledVector(up,Math.sin(pitch));

 // CAM-004: on the ground the fighter looks at the opponent's body, which lies below his eyes.
 if(head.target){eye.y+=.16;const to=head.target.clone().sub(eye),len=to.length();if(len>1e-6){to.divideScalar(len);if(len<.75)eye.addScaledVector(to,len-.75);direction.lerp(to,.85).normalize();if(direction.y<-.85){const h=Math.sqrt(1-.85*.85),flat=direction.clone().setY(0);if(flat.lengthSq()<1e-6)flat.copy(horizontal).setY(0);flat.normalize().multiplyScalar(h);direction.set(flat.x,-.85,flat.z);}}}/* never look straight down, which flips the picture *//* lift and step the eye back so it never sits inside the opponent */
 /* CAM-005: on the ground the eye also stays out of the opponent's hips, belly and head (the view used to sit inside his shorts or hair from under one knee and turtle). */
 /* CAM-006: when the view turns away from where the face points (head down on the mat, looking at the opponent), the eye moves round to the side it looks from, so the fighter's own hair and head never fill the picture. */{const ahead=eye.clone().sub(head.position).dot(direction);if(ahead<.17)eye.addScaledVector(direction,.17-ahead);}
 if(head.avoid)for(let pass=0;pass<3;pass++)for(const a of head.avoid){const d=eye.clone().sub(a.p),l=d.length(),need=a.r+.06;if(l<need){if(l<1e-6)d.set(0,1,0);else d.divideScalar(l);eye.addScaledVector(d,need-l);}}
 eye.y=Math.max(.10,eye.y);
 return {eye,direction,focus:eye.clone().addScaledVector(direction,2.0)};
}
export function angleDelta(from:number,to:number){return Math.atan2(Math.sin(to-from),Math.cos(to-from));}
export function sideForView(pairYaw:number,viewYaw:number):1|-1{return Math.cos(pairYaw-viewYaw)>=0?1:-1;}
// CLN-004 (owner review 2026-12-27): in a clinch, left and right on the stick follow the
// screen as it is now, not as it was when the thumb went down: a circling pair turns the
// camera, and a side taken from the old view inverted the controls. A small dead band keeps
// the side from flickering while the pair is end-on to the camera.
export function clinchSideForView(pairYaw:number,viewYaw:number,previous?:1|-1|null):1|-1{const c=Math.cos(pairYaw-viewYaw);if(previous&&Math.abs(c)<.25)return previous;return c>=0?1:-1;}
export function followGoal(pairYaw:number,mode:'arcade'|'cinematic',locked:boolean,side:1|-1,anchor:number){
 // Unlocked mode stays within a stable arena hemisphere, so fighters can exchange screen sides.
 // The smooth periodic function avoids a 180-degree discontinuity at the side exchange.
 const offset=mode==='cinematic'?.24:0;
 return locked?pairYaw+(side===-1?Math.PI:0)+offset:anchor+(.66*Math.sin(2*(pairYaw-anchor)))+offset;
}
export function trackingYaw(current:number,goal:number,dt:number,mode:'arcade'|'cinematic'){
 const rate=mode==='arcade'?14:3.2,limit=mode==='arcade'?5.0:1.8;
 const d=Math.max(0,dt),step=angleDelta(current,goal)*(1-Math.exp(-rate*d));
 return current+T.MathUtils.clamp(step,-limit*d,limit*d);
}

/** CAM-007 (owner 2026-12-30): the close camera in a crowd turns slowly and rarely. It holds its heading until the
 * side-on goal has moved more than CALM_DEAD away from the heading it is holding, then eases toward the new goal at no
 * more than CALM_TURN radians a second. `held` carries the heading being held between frames. */
export const CALM_DEAD=50*Math.PI/180,CALM_TURN=.5;
export function calmYaw(current:number,goal:number,dt:number,held:{goal:number|null}){
 if(held.goal===null)held.goal=current;if(Math.abs(angleDelta(held.goal,goal))>CALM_DEAD)held.goal=goal;
 const d=Math.max(0,dt),step=angleDelta(current,held.goal)*(1-Math.exp(-1.2*d));return current+T.MathUtils.clamp(step,-CALM_TURN*d,CALM_TURN*d);}
/** CAM-007: in a crowd, and while the player is down, the close camera eases out instead of jumping out. */
export function calmZoom(current:number,required:number,dt:number){return current>=required?current:current+(required-current)*(1-Math.exp(-1.6*Math.max(0,dt)));}

// Fit projected body bounds rather than a bounding sphere. Retains full-body framing
// while reducing wasted horizontal space when the fighters are close.
export function combatFrame(points:T.Vector3[],aspect:number,fov:number,direction:T.Vector3,margin=.22,vertical=.90){
 const center=new T.Box3().setFromPoints(points).getCenter(new T.Vector3());
 const back=direction.clone().normalize(),right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),back).normalize(),up=new T.Vector3().crossVectors(back,right);
 const v=Math.tan(T.MathUtils.degToRad(fov/2)),h=v*Math.max(.1,aspect);
 let distance=1.2;
 for(const point of points){
  const d=point.clone().sub(center),depth=d.dot(back)+margin;
  distance=Math.max(distance,depth+(Math.abs(d.dot(right))+margin)/(h*.90),depth+(Math.abs(d.dot(up))+margin)/(v*vertical));
 }
 return {center,distance};
}

/** CAM-006 (owner 2026-12-30): the follow cameras fit the fighters between 90% below the middle of the view and 62%
 * above it, so the tops of the heads clear the timer and camera buttons and less mat shows under the feet. Frame with
 * combatFrame(..., FRAME_VERTICAL), then aim at frameAim(): the aim rises so the band sits where it should. */
export const CAM_TOP=.62,CAM_BOTTOM=.90,FRAME_VERTICAL=(CAM_TOP+CAM_BOTTOM)/2;
export function frameAim(center:T.Vector3,direction:T.Vector3,fov:number,distance:number){
 const back=direction.clone().normalize(),right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),back).normalize(),up=new T.Vector3().crossVectors(back,right).normalize();
 return center.clone().addScaledVector(up,(CAM_BOTTOM-CAM_TOP)/2*Math.tan(T.MathUtils.degToRad(fov/2))*distance);}

// In a maintained tie, screen up/down means continuous relative turning, not a
// fixed world-space direction that becomes radial after a quarter turn.
// CLN-004: a stick held mostly sideways in a clinch is a pull or a push along the pair, not a circle.
export function clinchScreenMovement(input:{x:number,z:number},player:T.Vector3,opponent:T.Vector3,side:1|-1){const v=Math.abs(input.x)>=Math.abs(input.z)*.85?{x:input.x,z:0}:input;return screenMovement(v,combatAzimuth(player,opponent)+(side===-1?Math.PI:0));}

// Maintained clinches rotate relative to the opponent in every combat mode.
export function combatMovement(input:{x:number,z:number},player:T.Vector3,opponent:T.Vector3,tied:boolean,viewYaw:number,lockedSide?:1|-1){const side=lockedSide??sideForView(combatAzimuth(player,opponent),viewYaw);return tied?clinchScreenMovement(input,player,opponent,side):screenMovement(input,viewYaw);}

// A paired ground position has a stable body axis even when pelvis positions overlap.
// Preserve raw up/down/guard gestures outside this transform. Top lateral input
// drives the existing paired turning pilot; bottom lateral input uses the
// toward/away axis. This is not an independent pass-around-the-body animation.
export function groundScreenMovement(input:{x:number,z:number},forward:T.Vector3,top:boolean,gesture:string,viewYaw:number,lockedSide?:1|-1){
 const axis=forward.clone().setY(0);if(axis.lengthSq()<1e-8)return screenMovement(input,viewYaw);
 const facing=axis.normalize().multiplyScalar(top?1:-1),yaw=combatAzimuth(new T.Vector3(),facing);
 const side=lockedSide??sideForView(yaw,viewYaw);
 const v=top&&gesture==='neutral'?{x:input.z,z:input.x}:input;
 return screenMovement(v,yaw+(side===-1?Math.PI:0));
}
