import * as T from 'three';
// Shared attack movement and contact radius; values copied from the two-fighter reference.
export type CombatVector={x:number,z:number};
export function attackDrive(command:CombatVector,strike:string|null,time:number,free:boolean,toward:CombatVector,allowStiff=true):CombatVector {
 if(!free)return /HighKick|BodyKick/.test(strike??'')?{x:0,z:0}:command;
 if(/HighKick|BodyKick/.test(strike??''))return {x:0,z:0};
 if(/Leap|Gazelle|Overhand/.test(strike??'')&&time<.36)return {x:toward.x*1.8,z:toward.z*1.8};
 if(strike==='rearExtended'&&time<.32&&allowStiff)return {x:command.x+toward.x*.78,z:command.z+toward.z*.78};
 if((strike==='leadKick'||strike==='rearKick')&&time<.38){const drive=strike==='leadKick'?.53:1.25;return {x:toward.x*drive,z:toward.z*drive};}
 return command;
}
export function strikeContactRadius(strike:string):number {return /elbow/i.test(strike)?.095:/knee|kick/i.test(strike)?.12:.105;}

// Anatomical point on RFC collider/pose, using the reference duel offsets.
export function strikeContactSpec(strike:string):{part:'UpperArm'|'Shin'|'Foot'|'Glove',offsetY:number}{if(/elbow/i.test(strike))return {part:'UpperArm',offsetY:-.175};if(/knee/i.test(strike))return {part:'Shin',offsetY:.20};if(/HighKick|BodyKick/.test(strike))return {part:'Shin',offsetY:-.16};if(/kick/i.test(strike))return {part:'Foot',offsetY:0};return {part:'Glove',offsetY:0};}

// Anatomical knee trajectory copied from the duel reference. No added reach or hit authority.
export function kneeTrajectory(hip:T.Vector3,oldKnee:T.Vector3,target:T.Vector3,dir:T.Vector3,w:number){
 const goal=target.clone().sub(hip);goal.setLength(Math.min(.42,goal.length()));
 const knee=oldKnee.clone().lerp(hip.clone().add(goal),w).sub(hip).setLength(.42).add(hip);
 const ankle=knee.clone().addScaledVector(dir,-.22*w).add(new T.Vector3(0,-.40+.07*w,0));ankle.sub(knee).setLength(.40).add(knee);
 return {knee,ankle};
}

// Anatomical side mapping is independent of camera and shared across adapters.
export function strikeSideIndex(strike:string,southpaw=false):0|1{return (((strike.startsWith('lead')||['jab','hook','shortPunch'].includes(strike))?0:1)^(southpaw?1:0)) as 0|1;}
