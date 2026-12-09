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

export type CameraMode='arcade'|'cinematic'|'fixed'|'orbit';
export function angleDelta(from:number,to:number){return Math.atan2(Math.sin(to-from),Math.cos(to-from));}
export function sideForView(pairYaw:number,viewYaw:number):1|-1{return Math.cos(pairYaw-viewYaw)>=0?1:-1;}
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
