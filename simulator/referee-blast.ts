import * as T from 'three';
import {blastHealth} from './arena-rules';
/* the chaos shockwave keeps its 6 m reach; it was 2 x the 3 m clearance before REF-002 halved the clearance */export const BLAST_RADIUS=6, BLAST_EXPANSION=.65, BLAST_DRAIN=2;
export const refereeWeight=(hunt:boolean)=>hunt?4:1;
export class RefereeBlast {
 center=new T.Vector3(); age=Infinity; attacker=-1;
 pending:number[]; remaining:number[]; hit:boolean[];
 constructor(n:number){this.pending=Array(n).fill(0);this.remaining=Array(n).fill(0);this.hit=Array(n).fill(false);}
 start(center:T.Vector3,attacker:number){this.center.copy(center).setY(0);this.age=0;this.attacker=attacker;this.hit.fill(false);}
 get radius(){return BLAST_RADIUS*Math.min(1,this.age/BLAST_EXPANSION);}
 get visible(){return this.age<BLAST_EXPANSION+.45;}
 cancel(i:number){this.pending[i]=this.remaining[i]=0;}
 tick(dt:number,positions:T.Vector3[],health:number[],maxHP:number[],live:boolean[]){
  this.age+=dt;const victims:number[]=[];
  for(let i=0;i<health.length;i++){
   if(!live[i]){this.cancel(i);continue;}
   if(this.age<=BLAST_EXPANSION+dt&&!this.hit[i]&&positions[i].clone().setY(0).distanceTo(this.center)<=this.radius+1e-8){this.hit[i]=true;this.pending[i]+=health[i]-blastHealth(health[i],true,maxHP[i]);this.remaining[i]=BLAST_DRAIN;}
   if(this.pending[i]>0){const take=this.pending[i]*Math.min(1,dt/Math.max(dt,this.remaining[i]));health[i]=Math.max(0,health[i]-take);this.pending[i]=Math.max(0,this.pending[i]-take);this.remaining[i]=Math.max(0,this.remaining[i]-dt);if(health[i]<1e-7){health[i]=0;this.cancel(i);victims.push(i);}}
  }
  return victims;
 }
}
