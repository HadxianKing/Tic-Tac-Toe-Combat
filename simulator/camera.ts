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
