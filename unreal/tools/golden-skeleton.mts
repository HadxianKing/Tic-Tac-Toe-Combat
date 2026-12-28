// Golden traces for the full skeleton (skeleton/rig.ts, skeleton/drive.ts),
// recorded from the web game's own code for unreal/core-tests.
// Run from simulator/:  npx tsx ../unreal/tools/golden-skeleton.mts
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import * as CANNON from 'cannon-es';
import modelARest from '../../simulator/skeleton/model-a-rest.json' with {type:'json'};
import {HumanoidRig,swingTwist,alignFrames} from '../../simulator/skeleton/rig';
import {driveFromSegments,stanceFeet,elbowPole,kneePole,type HandShape} from '../../simulator/skeleton/drive';
import {grapplePose} from '../../simulator/grapple-poses';
import {RagdollFighter} from '../../simulator/vendor/rfc/src/fighter/RagdollFighter.js';

const OUT=new URL('../core-tests/golden/',import.meta.url);
let s=0x51ed2701;const rnd=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
const pick=<X,>(a:readonly X[])=>a[Math.floor(rnd()*a.length)];
const n=(v:number)=>Number.isFinite(v)?v.toPrecision(17):'nan';
const vec=(v:T.Vector3)=>[v.x,v.y,v.z].map(n).join(' ');
const quat=(q:T.Quaternion)=>[q.x,q.y,q.z,q.w].map(n).join(' ');
const rq=()=>new T.Quaternion(rnd()*2-1,rnd()*2-1,rnd()*2-1,rnd()*2-1).normalize();
const NAMES=['pelvis','abdomen','chest','neck','head','leftUpperArm','leftForearm','leftGlove','rightUpperArm','rightForearm','rightGlove','leftThigh','leftShin','leftFoot','rightThigh','rightShin','rightFoot'];
const fmtPose=(P:any)=>NAMES.map(k=>vec(P[k].p)+' '+quat(P[k].q)).join(' ');
const world=new CANNON.World();
const stand=(x:number,player:boolean)=>{const f:any=new (RagdollFighter as any)(new T.Group(),world,{name:'F',isPlayer:player,startX:x,startZ:0});return Object.fromEntries(f.bodies.map((b:any)=>[b.partName,{p:new T.Vector3(b.position.x,b.position.y,b.position.z),q:new T.Quaternion(b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w)}]));};
const base=[stand(-.45,true),stand(.45,false)];
const cl=(P:any)=>Object.fromEntries(Object.entries(P).map(([k,v]:any)=>[k,{p:v.p.clone(),q:v.q.clone()}]));
// A real pose turned and moved as a whole, then each block nudged a little.
const nudged=(P:any,amount:number)=>{const yaw=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),rnd()*Math.PI*2),shift=new T.Vector3(rnd()*2-1,0,rnd()*2-1);
 const out:any={};for(const k of NAMES){const v=P[k];const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(rnd()*2-1,rnd()*2-1,rnd()*2-1).normalize(),(rnd()*2-1)*amount);
  out[k]={p:v.p.clone().applyQuaternion(yaw).add(shift).add(new T.Vector3(rnd()*2-1,rnd()*2-1,rnd()*2-1).multiplyScalar(amount*.08)),q:yaw.clone().multiply(q.multiply(v.q))};}return out;};
const rigs={combat:new HumanoidRig((modelARest as any).bones,'combat'),likeness:new HumanoidRig((modelARest as any).bones,'likeness')};
const SHAPES:HandShape[]=['fist','guard','relaxed','open','grip','spread'];
const L:string[]=[];
// Swing-twist and frame alignment.
for(let c=0;c<200;c++){const q=rq(),ax=new T.Vector3(rnd()*2-1,rnd()*2-1,rnd()*2-1).normalize(),r=swingTwist(q,ax);L.push(['S',quat(q),vec(ax),'=',n(r.twistAngle),vec(r.rotvec)].join(' '));
 const v=()=>new T.Vector3(rnd()*2-1,rnd()*2-1,rnd()*2-1),a=v(),b=v(),cc=v(),d=v();L.push(['F',vec(a),vec(b),vec(cc),vec(d),'=',quat(alignFrames(a,b,cc,d))].join(' '));}
// Joint limits and anatomical angles.
for(const [prop,rig] of Object.entries(rigs)){
 for(let c=0;c<400;c++){const i=1+Math.floor(rnd()*(rig.joints.length-1)),q0=rq();rig.local[i].copy(q0);const ch=rig.clamp(i),an=rig.angles(i);L.push(['C',prop,i,quat(q0),'=',ch?1:0,quat(rig.local[i]),n(an.flex),n(an.abd),n(an.twist)].join(' '));
  const f=(rnd()*2-1)*2.5,ab=(rnd()*2-1)*1.5,tw=(rnd()*2-1)*2;rig.setAngles(i,f,ab,tw);L.push(['A',prop,i,n(f),n(ab),n(tw),'=',quat(rig.local[i])].join(' '));}
 rig.restPose();
}
// Pole helpers.
for(let c=0;c<100;c++){const v=()=>new T.Vector3(rnd()*2-1,rnd()*2,rnd()*2-1),a=v(),b=v(),e=v(),q=rq(),side=rnd()<.5?'left':'right';L.push(['E',vec(a),vec(b),vec(e),quat(q),side,'=',vec(elbowPole(a,b,e,q,side as any))].join(' '));
 const foot={p:v().multiplyScalar(.2),q:rq()};L.push(['K',vec(a),vec(b),vec(e),vec(foot.p),quat(foot.q),'=',vec(kneePole(a,b,e,foot))].join(' '));}
// Whole drive: standing, perturbed standing, ground positions.
const report=(r:any)=>[...r.wristError,...r.ankleError].map(n).join(' ');
const state=(rig:HumanoidRig)=>vec(rig.rootPosition)+' '+rig.world.map((q,i)=>quat(q)+' '+vec(rig.position[i])).join(' ');
for(let c=0;c<120;c++){
 const prop=rnd()<.5?'combat':'likeness',rig=rigs[prop];
 const kind=c<10?'stand':c<70?'nudge':'ground';
 let pose:any,ground=false;
 if(kind==='stand')pose=cl(pick(base));
 else if(kind==='nudge')pose=nudged(pick(base),.05+rnd()*.5);
 else{const top=rnd()<.5,stage=Math.floor(rnd()*6),k=rnd()<.5?0:1,me=nudged(base[k],.05),them=nudged(base[1-k],.05);
  pose=grapplePose(me,new T.Vector3(rnd()*2-1,0,rnd()*2-1),new T.Vector3(rnd()*2-1,0,rnd()*2-1).normalize(),stage,top,'cannon',rnd()<.5?0:rnd(),rnd()<.5?0:1,them,rnd()<.5?0:rnd()*6,rnd()<.5?'mount':'knee-on-belly',rnd()<.5?1:-1,rnd()<.3);ground=true;}
 const facing=rnd()<.7?new T.Vector3(rnd()*2-1,0,rnd()*2-1).normalize():null;
 const life=!ground&&rnd()<.6?rnd()*30:null;
 const hands:any=rnd()<.3?pick(SHAPES):rnd()<.5?{left:pick(SHAPES),right:pick(SHAPES)}:undefined;
 const stance=ground?false:rnd()<.15?false:undefined;
 const toeContact=rnd()<.1?false:undefined;
 const wristFollow=rnd()<.2?rnd():undefined;
 const lookAt=rnd()<.3?new T.Vector3(rnd()*4-2,1+rnd(),rnd()*4-2):null;
 const floorY=rnd()<.8?0:(rnd()*2-1)*.05;
 const opts:any={hands,floorY,stance,followBlocks:ground,facing,life,toeContact,wristFollow,lookAt};
 const handsTxt=hands===undefined?'- -':typeof hands==='string'?hands+' '+hands:hands.left+' '+hands.right;
 const r=driveFromSegments(rig,pose,opts);
 L.push(['D',prop,fmtPose(pose),handsTxt,n(floorY),stance===false?0:1,ground?1:0,toeContact===false?0:1,wristFollow===undefined?'-':n(wristFollow),facing?'1 '+vec(facing):'0',life==null?'-':n(life),lookAt?'1 '+vec(lookAt):'0','=',report(r),state(rig)].join(' '));
 if(c%30===7){const m=rig.nativeMatrices();L.push(['M','=',m.map(x=>x.elements.map(n).join(' ')).join(' ')].join(' '));}
}
writeFileSync(new URL('skeleton.txt',OUT),L.join('\n')+'\n');
console.log('skeleton traces written',L.length,'lines');
