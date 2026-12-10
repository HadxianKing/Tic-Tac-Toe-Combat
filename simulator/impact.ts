import * as T from 'three';
import {maxHealth} from './roster';
export type Sample={point:T.Vector3,targets:{zone:string,center:T.Vector3,radius:number}[]};
export function sweptContact(before:Sample,after:Sample,radius:number){
 let best:{zone:string,distance:number,time:number}|null=null;
 for(const target of after.targets){
  const old=before.targets.find(t=>t.zone===target.zone);if(!old)continue;
  const a=before.point.clone().sub(old.center),b=after.point.clone().sub(target.center),v=b.clone().sub(a);
  const t=v.lengthSq()>1e-9?T.MathUtils.clamp(-a.dot(v)/v.lengthSq(),0,1):0;
  const distance=a.addScaledVector(v,t).length();
  const R=target.radius+radius,A=v.lengthSq(),B=before.point.clone().sub(old.center).dot(v),C=before.point.distanceToSquared(old.center)-R*R,disc=B*B-A*C;const entry=C<=0?0:A>1e-9&&disc>=0?(-B-Math.sqrt(disc))/A:Infinity;
  if(distance<=R&&entry<=1&&entry>=0&&(!best||distance<best.distance))best={zone:target.zone,distance,time:entry};
 }return best;
}
export const REGEN_DELAY=2,REGEN_RATE=24,DOWN_REGEN_RATE=100/3;
export class PracticeHealth {
 health:number[];maxHP:number[];constructor(toughness=[1,1]){this.maxHP=[maxHealth(toughness[0]??1),maxHealth(toughness[1]??1)];this.health=this.maxHP.slice();}lastHit=[-100,-100];downUntil=[0,0];grounded=[false,false];hits=[0,0];knockdowns=[0,0];time=0;last='Ready';serial=[-1,-1];
 tick(dt:number){this.time+=dt;for(let i=0;i<2;i++){const elapsed=Math.max(0,Math.min(dt,this.time-this.lastHit[i]-REGEN_DELAY));this.health[i]=Math.min(this.maxHP[i],this.health[i]+elapsed*(this.grounded[i]?this.maxHP[i]/3:REGEN_RATE));}}
 land(attacker:number,serial:number,zone:string,amount:number){
  const defender=1-attacker;
  if(this.serial[attacker]===serial||this.grounded[defender])return false;
  this.serial[attacker]=serial;this.hits[attacker]++;this.health[defender]=Math.max(0,this.health[defender]-amount);this.lastHit[defender]=this.time;
  this.last=(attacker===0?'Red':'Blue')+' landed · '+zone;
  if(this.health[defender]===0)this.down(defender);
  return true;
 }
 down(i:number){if(this.grounded[i])return;this.grounded[i]=true;this.health[i]=0;this.lastHit[i]=this.time;this.knockdowns[i]++;this.downUntil[i]=this.time+REGEN_DELAY;this.last=(i===0?'Red':'Blue')+' knocked down';}
 ready(i:number){this.grounded[i]=false;this.downUntil[i]=0;}
 canRise(i:number){return this.grounded[i]&&this.time>=this.downUntil[i]-1e-8;}
 snapshot(){return {health:this.health.slice(),maxHP:this.maxHP.slice(),hits:this.hits.slice(),knockdowns:this.knockdowns.slice(),last:this.last,down:this.grounded.slice()};}
}
