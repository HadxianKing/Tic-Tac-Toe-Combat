import {sweptContact,type Sample} from './impact';
import * as T from 'three';
export function defensiveMove(self:T.Vector3,other:T.Vector3,radius:number,clock:number){
 const away=self.clone().sub(other).setY(0),gap=away.length();if(gap<.001)away.set(1,0,0);else away.normalize();
 const tangent=new T.Vector3(-away.z,0,away.x),edge=self.clone().setY(0),near=edge.length()>radius-.8;
 const a=tangent.clone(),b=tangent.clone().negate();const cost=(v:T.Vector3)=>self.clone().addScaledVector(v,.85).length();
 const side=near?(cost(a)<cost(b)?a:b):Math.floor(clock/3.6)%2?a:b;
 const move=side.multiplyScalar(gap<1.4?.95:.70).addScaledVector(away,gap<1.65?.85:gap>2.2?-.12:0);
 if(near){const normal=edge.normalize(),out=move.dot(normal);if(out>0)move.addScaledVector(normal,-out);move.addScaledVector(normal,-.32);}
 if(move.length()>1)move.normalize();return {x:move.x,z:move.z};
}
const highKickDamageScale=(s:string)=>/^(lead|rear)HighKick$/.test(s)?2:1;
export const guardChip=(stationary:boolean,strike="")=>(stationary?2.5:5)*highKickDamageScale(strike);
export const rotationLeverage=(gapToFence:number)=>gapToFence<.5?.55:1;
export const baseStrikeDamage=(s:string)=>highKickDamageScale(s)*(s==='jab'||s==='leadLeap'?14:s==='cross'||s==='rearLeap'?18:s==='rearExtended'?25:s==='shortPunch'?10:20);

export type DefenseProxy={zone:string,center:T.Vector3,radius:number};
export function guardInterception(before:Sample,after:Sample,hit:{time:number}|null,proxies:DefenseProxy[],radius=.105){return proxies.some(target=>{const intercept=sweptContact({point:before.point,targets:[target]},{point:after.point,targets:[target]},radius);return !!intercept&&(!hit||intercept.time<=hit.time+.025);});}
export const HIT_REACTION_SECONDS=.30;

export function guardGoal(head:T.Vector3,abdomen:T.Vector3,dir:T.Vector3,side:number,incoming:string|null){const bodyKick=!!incoming&&/^(lead|rear)(Body)?Kick$/.test(incoming);return (bodyKick?abdomen:head).clone().addScaledVector(dir,bodyKick?.24:.13).addScaledVector(new T.Vector3(-dir.z,0,dir.x),side===0?-.18:.18).add(new T.Vector3(0,bodyKick?.10:-.08,0));}
