// Golden traces for the standing fighter (vendor RagdollFighter.update + MMAStrikerStyle)
// for TTTCVendorFighter / TTTCStrikerStyle. Run from simulator/:
//   npx tsx ../unreal/tools/golden-fighter.mts
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import * as CANNON from 'cannon-es';
import {RagdollFighter} from '../../simulator/vendor/rfc/src/fighter/RagdollFighter.js';

const OUT=new URL('../core-tests/golden/',import.meta.url);
let s=0x7f4a7c15;const rnd=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
const pick=<X,>(a:readonly X[])=>a[Math.floor(rnd()*a.length)];
const n=(v:number)=>Number.isFinite(v)?v.toPrecision(17):'nan';
const NAMES=['pelvis','abdomen','chest','neck','head','leftUpperArm','leftForearm','leftGlove','rightUpperArm','rightForearm','rightGlove','leftThigh','leftShin','leftFoot','rightThigh','rightShin','rightFoot'];
const fmtPose=(P:any)=>NAMES.map(k=>[P[k].p.x,P[k].p.y,P[k].p.z,P[k].q.x,P[k].q.y,P[k].q.z,P[k].q.w].map(n).join(' ')).join(' ');
let clock=1.7e12;(Date as any).now=()=>clock;
const STRIKES=['JAB','CROSS','HOOK','UPPERCUT','OVERHAND','HEADKICK','BODYKICK','LOWKICK','TEEP'];
const THROW:Record<string,string>={JAB:'throwJab',CROSS:'throwCross',HOOK:'throwHook',UPPERCUT:'throwUppercut',OVERHAND:'throwOverhand',HEADKICK:'throwHeadkick',BODYKICK:'throwBodyKick',LOWKICK:'throwLowKick',TEEP:'throwTeep'};
const L:string[]=[];
for(let c=0;c<30;c++){const calm=c>=24;
 const world=new CANNON.World(),player=c%2===0,southpaw=c%5===3,speed=pick([80,90,95]),chin=pick([80,90,96]),stam=pick([80,90,99]);
 const f:any=new (RagdollFighter as any)(new T.Group(),world,{name:'F',isPlayer:player,startX:player?-1.35:1.35,startZ:0,stance:southpaw?'SOUTHPAW':'ORTHODOX',stats:{power:90,speed,stamina:stam,chin,reach:90}});
 const locked=c%6!==5,radius=pick([3.2,3.96,4.6]);f.arenaRadius=radius;
 const target={position:new T.Vector3(player?1.35:-1.35,1.2,0)};if(locked)f.setLockTarget(target);
 L.push(['case',player?1:0,southpaw?1:0,speed,chin,stam,locked?1:0,n(radius),n(clock)].join(' '));
 L.push(['=',fmtPose(f.currentPoseTarget)].join(' '));
 const steps=150;
 for(let k=0;k<steps;k++){
  const dt=rnd()<.8?1/120:rnd()*.05,r=rnd();let cmd='-';
  if(r<.30){const x=rnd()*2-1,z=rnd()*2-1,sp=rnd()<.15;f.move(x,z,sp);cmd=['M',n(x),n(z),sp?1:0].join(' ');}
  else if(calm&&r<.45){}
  else if(r<.42){const st=pick(STRIKES);f[THROW[st]]();cmd='T '+st;}
  else if(r<.45){const st=pick(STRIKES),d=.3+rnd()*.5;f.triggerStrike(st,d);cmd=['G',st,n(d)].join(' ');}
  else if(r<.50){const ty=pick(['LATERAL','BACK','DOWN']),d=rnd()<.5?-1:1;f.slip(d,ty);cmd=['S',n(d),ty].join(' ');}
  else if(r<.54){const b=rnd()<.6;f.setBlocking(b);cmd='B '+(b?1:0);}
  else if(r<.56){const cr=rnd()<.5;f.crouch(cr);cmd='C '+(cr?1:0);}
  else if(r<.58){f.jump();cmd='J';}
  else if(r<.59){f.switchStance();cmd='W';}
  else if(r<.61){f.flinchTimer=.38;f.flinchIntensity=.65;f.flinchIsHead=rnd()<.5;f.flinchSide=rnd()<.5?-1:1;cmd=['F',f.flinchIsHead?1:0,f.flinchSide].join(' ');}
  else if(r<.62){f.stumbleTimer=.4+rnd()*.4;f.state='STUMBLE';cmd='U '+n(f.stumbleTimer);}
  else if(r<.63){f.isRocked=true;f.rockTimer=.5+rnd();cmd='R '+n(f.rockTimer);}
  else if(r<.635){f.triggerFlashKnockdown();cmd='K';}
  else if(r<.645){const h=rnd()*40,b=rnd()*40,l=rnd()*40;f.headHealth=h;f.bodyHealth=b;f.legHealth=l;f.headDamageTimer=rnd();f.bodyDamageTimer=rnd();f.legDamageTimer=rnd();cmd=['H',n(h),n(b),n(l),n(f.headDamageTimer),n(f.bodyDamageTimer),n(f.legDamageTimer)].join(' ');}
  else if(r<.66){target.position.set(rnd()*6-3,1.2,rnd()*6-3);cmd=['P',n(target.position.x),n(target.position.y),n(target.position.z)].join(' ');}
  f.planReferencePose(dt);clock+=dt*1000;
  L.push(['>',n(dt),cmd].join(' '));
  L.push(['=',f.state,f.strikeType??'-',n(f.strikeProgress),n(f.strikeCooldown),n(f.stanceTransition),n(f.rootPosition.x),n(f.rootPosition.y),n(f.rootPosition.z),n(f.rootVelocity.x),n(f.rootVelocity.y),n(f.rootVelocity.z),n(f.facingAngle),n(f.walkCycle),n(f.idleTimer),f.jumpState,n(f.jumpCompression),n(f.staminaSystem.current),n(f.staminaSystem.maxStamina),n(f.headHealth),f.isMoving?1:0,f.comboCount,n(f.slipTimer),k%3===0?fmtPose(f.currentPoseTarget):'-'].join(' '));
 }
}
writeFileSync(new URL('fighter.txt',OUT),L.join('\n')+'\n');console.log('fighter traces',L.length);
