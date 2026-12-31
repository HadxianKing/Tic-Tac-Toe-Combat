import * as T from 'three';
import {slotTeams,type Slot} from './roster';
export type ArenaSize='small'|'medium'|'large';
export const arenaRadius=(size:ArenaSize)=>size==='small'?2.65:size==='large'?5.15:3.5;
export type MatchFormat='solo'|'melee'|'teams';
export type ArenaOptions={size?:ArenaSize,lives?:number,teams?:boolean,referee?:boolean,arcadeReferee?:boolean,watch?:boolean,roster?:Slot[],toughness?:number[],refHunt?:boolean,duration?:number,/* GAI-001 */groundSeed?:number,/* STAT-011: the winner celebrates before the match freezes */celebrate?:boolean,groundAI?:'fixed'|'varied',/* NET-001: fighters played by people over the Online link (0, this device, always is) */humans?:number[]};
export function eligibleEnemy(i:number,j:number,live:boolean[],teams?:number[]){return i!==j&&!!live[j]&&(!teams||teams[i]!==teams[j]);}
export class ArenaMatch {
 readonly knockdowns:number[];readonly scored:number[];readonly eliminated:boolean[];readonly teams?:number[];readonly lives:number;done=false;winner:number|null=null;/* STAT-009: why the match ended early: the player ran out of lives in Play mode */playerOut=false;
 constructor(readonly count:number,options:ArenaOptions={}){
  this.lives=options.lives??0;this.knockdowns=Array(count).fill(0);this.scored=Array(count).fill(0);this.eliminated=Array(count).fill(false);
  if(options.teams)this.teams=slotTeams(count,options.roster);
 }
 down(i:number,attacker:number){this.downMany([i],attacker);}
 downMany(ids:number[],attacker:number){if(this.done)return;for(const i of new Set(ids)){if(this.eliminated[i])continue;this.knockdowns[i]++;if(attacker>=0&&attacker!==i)this.scored[attacker]++;if(this.lives&&this.knockdowns[i]>=this.lives)this.eliminated[i]=true;}
  const alive=this.eliminated.map((e,i)=>e?-1:i).filter(i=>i>=0);
  if(this.lives&&this.teams&&new Set(alive.map(i=>this.teams![i])).size<=1){this.done=true;this.winner=alive.length?this.teams[alive[0]]:null;}
  else if(this.lives&&!this.teams&&alive.length<=1){this.done=true;this.winner=alive[0]??null;}
 }
 /** STAT-009 (owner 2026-12-30): in Play mode the match ends when the player has lost every life; the rest are ranked as at the end of time. */
 finishPlayerOut(){if(this.done)return;this.finishByTime();this.playerOut=true;}
 finishByTime(){if(this.done)return;this.done=true;const scores=this.teams?[0,1].map(team=>({id:team,lives:this.knockdowns.reduce((s,k,i)=>s+(this.teams![i]===team?Math.max(0,this.lives-k):0),0),scored:this.scored.reduce((s,k,i)=>s+(this.teams![i]===team?k:0),0)})):this.knockdowns.map((k,i)=>({id:i,lives:Math.max(0,this.lives-k),scored:this.scored[i]}));scores.sort((a,b)=>b.lives-a.lives||b.scored-a.scored);this.winner=scores[1]&&scores[0].lives===scores[1].lives&&scores[0].scored===scores[1].scored?null:scores[0]?.id??null;}
 snapshot(){return {lives:this.lives,done:this.done,winner:this.winner,playerOut:this.playerOut,teams:this.teams??null,eliminated:this.eliminated.slice(),knockdowns:this.knockdowns.slice(),scored:this.scored.slice(),standings:this.knockdowns.map((k,i)=>({fighter:i,livesRemaining:this.lives?Math.max(0,this.lives-k):null,knockdowns:k,scored:this.scored[i],eliminated:this.eliminated[i]})).sort((a,b)=>Number(a.eliminated)-Number(b.eliminated)||a.knockdowns-b.knockdowns||b.scored-a.scored||a.fighter-b.fighter)};}
}
// Referee serves one queued downed fighter at a time. Clearance is applied
// only once the official has arrived, not instantly on a distant knockout.
/* REF-002 (owner 2026-12-31): how far the referee moves everyone else back from a downed fighter, halved from 3 m. */
export const REF_CLEARANCE_RADIUS=1.5;
export class RefereePolicy {
 // Where the game camera is (REF-001): the referee keeps out of its line to the fighters.
 view:T.Vector3|null=null;
 position=new T.Vector3(0,0,-2);target=-1;waving=false;served=new Set<number>();arrivalTime=0;
 update(dt:number,positions:T.Vector3[],down:boolean[],radius:number,eliminated:boolean[]=[],health:number[]=[],recent:number[]=[]){
  for(const i of this.served)if(!down[i])this.served.delete(i);
  if(this.target>=0&&(!down[this.target]||eliminated[this.target]&&this.arrivalTime>=1.2)){this.target=-1;this.waving=false;this.arrivalTime=0;}
  if(this.target<0){let best=Infinity;for(let i=0;i<down.length;i++)if(down[i]&&!this.served.has(i)){const d=recent.length?-(recent[i]??-1):this.position.distanceToSquared(positions[i]);if(d<best){best=d;this.target=i;}}}
  const vulnerable=health.reduce((best,v,i)=>!down[i]&&v<=20&&(best<0||v<health[best])?i:best,-1);const goal=this.target>=0?positions[this.target].clone().setY(0).add(this.aside(positions[this.target],.65,.45)):vulnerable>=0?positions[vulnerable].clone().setY(0).add(this.aside(positions[vulnerable],1.2,.9)):this.observe(positions,down,radius);
  if(goal.length()>radius-.25)goal.setLength(radius-.25);
  const v=goal.sub(this.position),d=v.length();if(d>.001)this.position.addScaledVector(v,Math.min(1,dt*2.1/d));
  this.waving=this.target>=0&&this.position.distanceTo(positions[this.target].clone().setY(0))<1.1;
  if(this.waving){this.served.add(this.target);this.arrivalTime+=dt;}
 }
 observe(positions:T.Vector3[],down:boolean[],radius:number){const live=positions.filter((_,i)=>!down[i]);const center=live.reduce((a,b)=>a.add(b),new T.Vector3()).multiplyScalar(1/Math.max(1,live.length)).setY(0);let best=new T.Vector3(),score=-Infinity;for(let k=0;k<12;k++){const a=k*Math.PI/6,p=center.clone().add(new T.Vector3(Math.cos(a)*2.15,0,Math.sin(a)*2.15));if(p.length()>radius-.3)continue;const clearance=Math.min(4,...live.map(v=>v.distanceTo(p)));const s=clearance-.12*p.distanceTo(this.position)-this.blocking(p,center);if(s>score){score=s;best=p;}}return best;}
 retreat(i:number,positions:T.Vector3[],live:boolean[],radius=3.5){if(!this.waving||!live[i]||i===this.target)return null;const d=positions[i].clone().sub(positions[this.target]).setY(0);if(d.length()>=REF_CLEARANCE_RADIUS)return null;return clearanceDirection(positions[i],positions[this.target],this.position,radius,positions.filter((_,j)=>live[j]&&j!==i));}
 // Offset from a fighter to the far side of the camera, slightly to one side;
 // with no camera known, the original fixed world offset.
 aside(at:T.Vector3,far:number,side:number){if(!this.view)return new T.Vector3(far,0,side);const d=at.clone().setY(0).sub(this.view).setY(0);if(d.lengthSq()<1e-6)return new T.Vector3(far,0,side);d.normalize();return d.clone().multiplyScalar(far).add(new T.Vector3(-d.z,0,d.x).multiplyScalar(side));}
 // How much a referee standing at p would hide the fighters around center
 // from the camera: in front of them and within about 40 degrees of the
 // camera's line to them costs most; the far side is preferred.
 blocking(p:T.Vector3,center:T.Vector3){if(!this.view)return 0;const toC=center.clone().sub(this.view).setY(0),toP=p.clone().sub(this.view).setY(0),dc=toC.length(),dp=toP.length();if(dc<1e-3||dp<1e-3)return 0;
  const ang=toC.angleTo(toP),cone=40*Math.PI/180,front=dp<dc+.6&&ang<cone?6*(1-ang/cone):0;return front-.6*p.clone().sub(center).setY(0).normalize().dot(toC.normalize());}
 snapshot(){return {target:this.target,waving:this.waving,position:this.position.toArray()};}
}
export function turnDamageScale(rotation:number){return Math.abs(rotation)>.25?.30:1;}

export class ArcadeOfficial {
 health=50;down=0;immunity=0;lastAttacker=-1;
 get vulnerable(){return this.down<=0&&this.immunity<=0;}
 hit(attacker:number,damage:number){if(!this.vulnerable)return false;this.health=Math.max(0,this.health-damage);this.lastAttacker=attacker;if(this.health===0)this.down=5;return true;}
 forceBlast(attacker:number){if(!this.vulnerable)return false;this.health=0;this.lastAttacker=attacker;this.down=1e-6;return true;}
 tick(dt:number){if(this.down>0){this.down=Math.max(0,this.down-dt);if(this.down<=1e-8){this.down=0;this.health=50;this.immunity=5;return this.lastAttacker;}}else this.immunity=Math.max(0,this.immunity-dt);return null;}
 snapshot(){return {health:this.health,down:this.down,immunity:this.immunity,lastAttacker:this.lastAttacker};}
}
export function blastHealth(health:number,active:boolean,maxHP=100){return !active?health:health<maxHP*.1?0:health*.5;}
export function selectRoamTarget(i:number,positions:T.Vector3[],live:boolean[],teams:number[]|undefined,roll:number,allowRef:boolean,refWeight=1){const pool=positions.map((_,j)=>j).filter(j=>eligibleEnemy(i,j,live,teams));if(allowRef)for(let k=0;k<refWeight;k++)pool.push(positions.length);return pool.length?pool[Math.min(pool.length-1,Math.floor(Math.max(0,roll)*pool.length))]:-1;}

 // Choose a clearance path that gains distance from the protected fighter
 // without stepping into the fence, referee or another fighter.
export function clearanceDirection(self:T.Vector3,protectedAt:T.Vector3,official:T.Vector3,radius:number,others:T.Vector3[]=[]){
 const away=self.clone().sub(protectedAt).setY(0);if(away.length()<.001)away.set(1,0,0);else away.normalize();
 let best=new T.Vector3(),score=-Infinity;for(let k=0;k<16;k++){const a=k*Math.PI/8,d=new T.Vector3(Math.cos(a),0,Math.sin(a)),next=self.clone().setY(0).addScaledVector(d,.65);if(next.length()>radius-.08)continue;
 const gain=next.distanceTo(protectedAt.clone().setY(0))-self.clone().setY(0).distanceTo(protectedAt.clone().setY(0));
 const room=Math.min(1,...others.filter(p=>p.distanceTo(self)>.05).map(p=>next.distanceTo(p.clone().setY(0))));
 const refRoom=next.distanceTo(official.clone().setY(0));const s=gain*2+room*.65+Math.min(1.5,refRoom)*.4+d.dot(away)*.15;if(s>score){score=s;best=d;}}
 if(best.lengthSq()<.001)best.copy(self).setY(0).normalize().negate();return best;
}
