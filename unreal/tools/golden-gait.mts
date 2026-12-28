// Golden traces for gait.ts (TTTCGait). Run from simulator/:  npx tsx ../unreal/tools/golden-gait.mts
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import * as CANNON from 'cannon-es';
import * as G from '../../simulator/gait';
import {swingArc} from '../../simulator/vendor/locomotion/src/locomotion/FootTarget.ts';
import {RagdollFighter} from '../../simulator/vendor/rfc/src/fighter/RagdollFighter.js';

const OUT=new URL('../core-tests/golden/',import.meta.url);
let s=0x3c6ef372;const rnd=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
const n=(v:number)=>Number.isFinite(v)?v.toPrecision(17):'nan';
const vec=(v:T.Vector3)=>[v.x,v.y,v.z].map(n).join(' ');
const ORDER=['pelvis','abdomen','chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove','leftThigh','rightThigh','leftShin','rightShin','leftFoot','rightFoot'];
const fmtPose=(P:any)=>ORDER.map(k=>[P[k].p.x,P[k].p.y,P[k].p.z,P[k].q.x,P[k].q.y,P[k].q.z,P[k].q.w].map(n).join(' ')).join(' ');
const rv=(r:number,y=0)=>new T.Vector3((rnd()*2-1)*r,y,(rnd()*2-1)*r);
const L:string[]=[];
for(let k=0;k<200;k++){const t=rnd()*1.1-.05,w=rnd()<.5?1:rnd();L.push(['A',n(t),n(w),'=',n(swingArc(t,w))].join(' '));}
for(let k=0;k<300;k++){const i={x:rnd()*2-1,z:rnd()*2-1},a=rv(4),b=rv(4),mg=.8+rnd(),ar=3+rnd()*1.5,o=G.clampWalk(i,a,b,mg,ar);L.push(['W',n(i.x),n(i.z),vec(a),vec(b),n(mg),n(ar),'=',n(o.x),n(o.z)].join(' '));
 const ov={x:rnd()*2-1,z:rnd()*2-1},bb=a.clone().add(rv(.8)),mx=1+rnd()*.4,t=G.limitTie(i,ov,a,bb,mx);L.push(['T',n(i.x),n(i.z),n(ov.x),n(ov.z),vec(a),vec(bb),n(mx),'=',n(t.x),n(t.z)].join(' '));}
const world=new CANNON.World();
for(let c=0;c<6;c++){
 const f:any=new (RagdollFighter as any)(new T.Group(),world,{name:'F',isPlayer:c%2===0,startX:c%2?1.35:-1.35,startZ:0});f.setLockTarget({position:new T.Vector3(0,1.2,.3)});
 const rot=()=>new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),f.facingAngle);
 const ord=(P:any)=>Object.fromEntries(ORDER.map(k=>[k,P[k]]));
 let g=G.initCannonGait(ord(f.currentPoseTarget),f.rootPosition.clone(),rot());
 L.push(['I',fmtPose(f.currentPoseTarget),vec(f.rootPosition),n(f.facingAngle)].join(' '));
 for(let k=0;k<80;k++){if(rnd()<.3)f.move(rnd()*2-1,rnd()*2-1);const dt=1/120;f.planReferencePose(dt);
  const p=ord(f.currentPoseTarget);L.push(['S',n(dt),fmtPose(p),vec(f.rootPosition),n(f.facingAngle),vec(f.rootVelocity)].join(' '));
  G.applyCannonGait(p,g,f.rootPosition,rot(),f.rootVelocity,dt);L.push(['=',fmtPose(p),g.plan.swinging,g.plan.completed].join(' '));}
}
// Ground footprint and movement filters on real standing poses laid on the mat.
for(let c=0;c<60;c++){
 const f:any=new (RagdollFighter as any)(new T.Group(),world,{name:'F',isPlayer:true,startX:rnd()*2-1,startZ:rnd()*2-1});
 const lay=new T.Quaternion().setFromAxisAngle(new T.Vector3(rnd()*2-1,0,rnd()*2-1).normalize(),Math.PI/2*(.7+rnd()*.3));
 const P:any=Object.fromEntries(ORDER.map(k=>{const v=f.currentPoseTarget[k];return [k,{p:v.p.clone().sub(f.rootPosition).applyQuaternion(lay).add(f.rootPosition).setY(Math.max(.05,v.p.clone().sub(f.rootPosition).applyQuaternion(lay).y+.2)),q:lay.clone().multiply(v.q)}];}));
 const obs=G.groundFootprint(P,'cannon');
 const from=rv(1.5),to=from.clone().add(rv(.6)),ar=3+rnd()*1.5;
 const res=G.resolveGroundMovement(from,to,obs,ar);
 const root=from.clone(),vel=rv(1),pose:any=Object.fromEntries(ORDER.map(k=>[k,{p:P[k].p.clone(),q:P[k].q.clone()}]));const ej=G.ejectFromGround(root,pose,vel,obs,ar);
 const r2=to.clone(),v2=rv(1);const cl=G.clipGroundRoot(from,r2,undefined,v2,obs,ar);
 L.push(['G',fmtPose(P),vec(from),vec(to),n(ar),vec(vel),vec(v2),'=',obs.map(o=>vec(o.a)+' '+vec(o.b)+' '+n(o.radius)).join(' '),vec(res),ej?1:0,vec(root),vec(vel),vec(pose.head.p),cl?1:0,vec(r2),vec(v2)].join(' '));
}
writeFileSync(new URL('gait.txt',OUT),L.join('\n')+'\n');console.log('gait traces',L.length);
