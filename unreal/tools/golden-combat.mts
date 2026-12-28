// Golden traces for combat-shared.ts and defense.ts (TTTCCombatShared, TTTCDefense),
// on real standing poses from the web fighter. Run from simulator/:
//   npx tsx ../unreal/tools/golden-combat.mts
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import * as CANNON from 'cannon-es';
import * as CS from '../../simulator/combat-shared';
import * as DF from '../../simulator/defense';
import {RagdollFighter} from '../../simulator/vendor/rfc/src/fighter/RagdollFighter.js';

const OUT=new URL('../core-tests/golden/',import.meta.url);
let s=0xa54ff53a;const rnd=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
const pick=<X,>(a:readonly X[])=>a[Math.floor(rnd()*a.length)];
const n=(v:number)=>Number.isFinite(v)?v.toPrecision(17):(Number.isNaN(v)?'nan':v>0?'inf':'-inf');
const vec=(v:T.Vector3)=>[v.x,v.y,v.z].map(n).join(' ');
const ORDER=['pelvis','abdomen','chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove','leftThigh','rightThigh','leftShin','rightShin','leftFoot','rightFoot'];
const fmtPose=(P:any)=>ORDER.map(k=>[P[k].p.x,P[k].p.y,P[k].p.z,P[k].q.x,P[k].q.y,P[k].q.z,P[k].q.w].map(n).join(' ')).join(' ');
const clone=(P:any)=>Object.fromEntries(ORDER.map(k=>[k,{p:P[k].p.clone(),q:P[k].q.clone()}]));
const rv=(r:number,y=0)=>new T.Vector3((rnd()*2-1)*r,y,(rnd()*2-1)*r);
let clock=1.7e12;(Date as any).now=()=>clock;
const STRIKES=['jab','cross','hook','leadHook','rearHook','leadBodyPunch','rearBodyPunch','leadBodyHook','rearBodyHook','leadUppercut','rearUppercut','leadExtended','rearExtended','rearOverhand','leadLeap','leadGazelleHook','leadElbow','rearElbow','leadKnee','rearKnee','leadKick','rearKick','leadLowKick','rearLowKick','leadBodyKick','rearBodyKick','leadHighKick','rearHighKick','shortPunch'];
const LEG=STRIKES.filter(x=>/knee|kick/i.test(x)),HAND=STRIKES.filter(x=>!/knee|kick/i.test(x));
const world=new CANNON.World();const L:string[]=[];
const poses:any[]=[];
for(let c=0;c<40;c++){const f:any=new (RagdollFighter as any)(new T.Group(),world,{name:'F',isPlayer:c%2===0,startX:rnd()*2-1,startZ:rnd()*2-1,stance:c%7===3?'SOUTHPAW':'ORTHODOX'});f.setLockTarget({position:rv(3,1.2)});
 for(let k=0;k<40;k++){if(rnd()<.2)f.move(rnd()*2-1,rnd()*2-1);if(rnd()<.05)f.throwJab();f.planReferencePose(1/120);clock+=8;}poses.push(clone(f.currentPoseTarget));}
for(let k=0;k<120;k++){const ph=rnd()*1.1-.05,q=CS.highKickSequence(ph);L.push(['Q',n(ph),'=',...[q.step,q.stepLift,q.load,q.cross,q.leg,q.hips,q.chest,q.arm,q.sweep].map(n)].join(' '));}
for(const st of STRIKES){L.push(['N',st,'=',n(CS.strikeContactRadius(st)),CS.strikeContactSpec(st).part,n(CS.strikeContactSpec(st).offsetY),CS.strikeSideIndex(st,false),CS.strikeSideIndex(st,true),CS.handStrikeTarget(st),n(DF.guardChip(true,st)),n(DF.guardChip(false,st)),n(DF.baseStrikeDamage(st))].join(' '));
 for(let k=0;k<6;k++){const cmd={x:rnd()*2-1,z:rnd()*2-1},tw={x:rnd()*2-1,z:rnd()*2-1},t=rnd()*.6,free=rnd()<.8,st2=rnd()<.9,gap=rnd()<.3?undefined:.9+rnd()*.6,o=CS.attackDrive(cmd,st,t,free,tw,st2,gap);L.push(['D',st,n(cmd.x),n(cmd.z),n(t),free?1:0,n(tw.x),n(tw.z),st2?1:0,gap===undefined?'-':n(gap),'=',n(o.x),n(o.z),n(CS.rangeAssist(st,t,gap))].join(' '));}}
for(let c=0;c<400;c++){
 const P=pick(poses),dir=rv(1).normalize(),fwd=rv(1).normalize(),j=rnd()<.5?0:1,w=rnd()<.15?rnd()*.01:rnd(),phase=rnd(),kind=rnd();
 const tgt=P.head.p.clone().add(rv(.9,rnd()*.4-.6+rnd()*1.0)).add(dir.clone().multiplyScalar(.8));
 const p=clone(P);
 if(kind<.45){const st=pick(LEG),tw=rnd()<.5?undefined:rnd();CS.applyLegStrikePose(p,st,j as 0|1,w,phase,dir,fwd,()=>tgt.clone(),tw);L.push(['L',fmtPose(P),st,j,n(w),n(phase),vec(dir),vec(fwd),vec(tgt),tw===undefined?'-':n(tw),'=',fmtPose(p)].join(' '));}
 else if(kind<.70){const st=rnd()<.2?null:pick(HAND),tied=rnd()<.3;CS.applyHandStrikeTorsoPose(p,st,j as 0|1,w,dir,tied);L.push(['H',fmtPose(P),st??'-',j,n(w),vec(dir),tied?1:0,'=',fmtPose(p)].join(' '));}
 else if(kind<.85){const st=pick(HAND),sh=P.leftUpperArm.p.clone(),end=sh.clone().add(rv(.4,rnd()*.3-.15)),el=sh.clone().add(rv(.2,-.25));const pr=rnd();const e0=end.clone(),l0=el.clone();const r=CS.armStrikeTrajectory(st,j,w,pr,dir,sh,end,el,tgt);L.push(['A',st,j,n(w),n(pr),vec(dir),vec(sh),vec(e0),vec(l0),vec(tgt),'=',vec(r.end),vec(r.elbow)].join(' '));}
 else if(kind<.92){const t=rnd()*1.2-.1;CS.alignLeadStance(p,t);L.push(['S',fmtPose(P),n(t),'=',fmtPose(p)].join(' '));}
 else if(kind<.96){CS.applyLegCheckPose(p,j,dir,fwd);L.push(['C',fmtPose(P),j,vec(dir),vec(fwd),'=',fmtPose(p)].join(' '));}
 else{const g=[tgt.clone(),tgt.clone().add(rv(.3))],cf=.3+rnd()*.4,ma=.2+rnd()*.3,a=CS.leanIntoReach(p,dir,g,cf,ma);L.push(['R',fmtPose(P),vec(dir),vec(g[0]),vec(g[1]),n(cf),n(ma),'=',n(a),fmtPose(p)].join(' '));}
}
for(let c=0;c<150;c++){const hip=rv(1,.9),old=hip.clone().add(rv(.3,-.35)),tg=hip.clone().add(rv(.6,rnd()*.6-.3)),d=rv(1).normalize(),w=rnd(),r=CS.kneeTrajectory(hip,old,tg,d,w);L.push(['K',vec(hip),vec(old),vec(tg),vec(d),n(w),'=',vec(r.knee),vec(r.ankle)].join(' '));
 const self=rv(3.5),other=rv(3.5),rad=3+rnd()*1.5,cl=rnd()*20,m=DF.defensiveMove(self,other,rad,cl);L.push(['M',vec(self),vec(other),n(rad),n(cl),'=',n(m.x),n(m.z)].join(' '));
 const hd=rv(1,1.6),ab=rv(1,1.1),inc=rnd()<.3?null:pick(STRIKES),gg=DF.guardGoal(hd,ab,d,c%2,inc);L.push(['G',vec(hd),vec(ab),vec(d),c%2,inc??'-','=',vec(gg)].join(' '));
 const b0=rv(1,1.4),a0=b0.clone().add(rv(.5,rnd()*.2)),pr=[{zone:'a',center:b0.clone().lerp(a0,rnd()).add(rv(.1,0)),radius:.1+rnd()*.1}],ht=rnd()<.5?null:{time:rnd()},gi=DF.guardInterception({point:b0,targets:[]},{point:a0,targets:[]},ht,pr);L.push(['I',vec(b0),vec(a0),ht?n(ht.time):'-',vec(pr[0].center),n(pr[0].radius),'=',gi?1:0].join(' '));}
writeFileSync(new URL('combat.txt',OUT),L.join('\n')+'\n');console.log('combat traces',L.length);
