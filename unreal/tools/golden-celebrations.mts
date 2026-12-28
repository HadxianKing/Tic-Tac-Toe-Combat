// Golden celebration poses (celebrations.ts celebrationPose, with skeleton/moves.ts,
// clip.ts and hit-volumes.ts) on standing poses from the live fight engine, with the
// web game's own motion files loaded and the full skeleton chosen (the live default).
// Run from simulator/:
//   node --import tsx --import ../unreal/tools/node-hooks.mjs ../unreal/tools/golden-celebrations.mts
import './serve-motions.mts';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {warmCelebrations,celebrationPose} from '../../simulator/celebrations';
import {setRigMode} from '../../simulator/skeleton/humanoid';
import {createCrowd} from '../../simulator/crowd';

const OUT=new URL('../core-tests/golden/celebrations.txt',import.meta.url);
let s=0x7f4a7c15;const rnd=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
const n=(v:number)=>Number.isFinite(v)?v.toPrecision(14):(Number.isNaN(v)?'nan':v>0?'inf':'-inf');
const ORDER=['pelvis','abdomen','chest','neck','head','leftUpperArm','rightUpperArm','leftForearm','rightForearm','leftGlove','rightGlove','leftThigh','rightThigh','leftShin','rightShin','leftFoot','rightFoot'];
const pose=(P:any)=>ORDER.map(k=>[P[k].p.x,P[k].p.y,P[k].p.z,P[k].q.x,P[k].q.y,P[k].q.z,P[k].q.w].map(n).join(' ')).join(' ');
(Date as any).now=()=>1.7e12;
setRigMode('likeness');
await warmCelebrations();
const lab:any=createCrowd(new T.Scene(),1,'boxer','classic',['classic','boxer'],'nearest',{size:'medium'});
const L:string[]=[];
const IDS=['cheer','wave','dance','backflip','handstand','arms-up'];
for(let k=0;k<72;k++){
 for(let j=0;j<4+Math.floor(rnd()*12);j++)lab.step({x:rnd()*2-1,z:rnd()*2-1},undefined,.6,'neutral');
 const f=lab.avatarFighters()[k%2],P=f.currentPoseTarget,fwd=new T.Vector3(1,0,0).applyQuaternion(P.pelvis.q),id=IDS[k%IDS.length],phase=k%9===0?(k%2?0:1):rnd()*1.1-.05;
 const fake:any={rootPosition:f.rootPosition.clone()};
 const out=celebrationPose(id as any,P,fwd,phase,fake);
 L.push(['C',id,n(phase),n(fake.rootPosition.x),n(fake.rootPosition.y),n(fake.rootPosition.z),n(fwd.x),n(fwd.y),n(fwd.z),pose(P),'=',out?1:0,out?pose(out):'',fake.tttcSkeletonPose?1:0,
  fake.tttcSkeletonPose?[...fake.tttcSkeletonPose.root,...fake.tttcSkeletonPose.local].map(n).join(' '):''].join(' '));
}
writeFileSync(OUT,L.join('\n')+'\n');console.log('celebrations',L.length);
