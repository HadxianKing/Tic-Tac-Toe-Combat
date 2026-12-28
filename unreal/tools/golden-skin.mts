// Golden traces for CPU skinning (TTTCSkin.cpp): three.js SkinnedMesh.applyBoneTransform
// on the exported skin bodies, posed by the web skeleton drive.
// Run from simulator/ after export-skin.mts:  npx tsx ../unreal/tools/golden-skin.mts
import {readFileSync,writeFileSync} from 'node:fs';
import * as T from 'three';
import * as CANNON from 'cannon-es';
import modelARest from '../../simulator/skeleton/model-a-rest.json' with {type:'json'};
import {HumanoidRig} from '../../simulator/skeleton/rig';
import {driveFromSegments} from '../../simulator/skeleton/drive';
import {RagdollFighter} from '../../simulator/vendor/rfc/src/fighter/RagdollFighter.js';

const DATA=new URL('../TTTCombat/Content/Data/',import.meta.url),OUT=new URL('../core-tests/golden/',import.meta.url);
let s=0x2b7e1516;const rnd=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;};
const n=(v:number)=>v.toPrecision(17);
const NAMES=['pelvis','abdomen','chest','neck','head','leftUpperArm','leftForearm','leftGlove','rightUpperArm','rightForearm','rightGlove','leftThigh','leftShin','leftFoot','rightThigh','rightShin','rightFoot'];
const key=(x:string)=>x.replace(/[^a-zA-Z0-9]/g,'').toLowerCase();
function readSkin(file:string){
 const b=readFileSync(new URL(file,DATA));let o=8;const u32=()=>{const v=b.readUInt32LE(o);o+=4;return v;};
 const V=u32(),B=u32(),names:string[]=[],ibm:T.Matrix4[]=[];
 for(let i=0;i<B;i++){const l=b[o++];names.push(b.subarray(o,o+l).toString('utf8'));o+=l;const e:number[]=[];for(let k=0;k<16;k++){e.push(b.readFloatLE(o));o+=4;}ibm.push(new T.Matrix4().fromArray(e));}
 const f32=(c:number)=>{const a=new Float32Array(c);for(let i=0;i<c;i++){a[i]=b.readFloatLE(o);o+=4;}return a;},u16=(c:number)=>{const a=new Uint16Array(c);for(let i=0;i<c;i++){a[i]=b.readUInt16LE(o);o+=2;}return a;};
 const pos=f32(V*3),nrm=f32(V*3),jnt=u16(V*4),wgt=f32(V*4);
 return {V,names,ibm,pos,nrm,jnt,wgt};
}
const world=new CANNON.World();
const pose=(x:number)=>{const f:any=new (RagdollFighter as any)(new T.Group(),world,{name:'F',isPlayer:x<0,startX:x,startZ:0});return Object.fromEntries(f.bodies.map((b:any)=>[b.partName,{p:new T.Vector3(b.position.x,b.position.y,b.position.z),q:new T.Quaternion(b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w)}]));};
const L:string[]=[];
for(const [file,prop] of [['skin-anatomy.bin','combat'],['skin-likeness.bin','likeness']] as const){
 const sk=readSkin(file),rig=new HumanoidRig((modelARest as any).bones,prop);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(sk.pos,3));g.setAttribute('skinIndex',new T.BufferAttribute(sk.jnt,4));g.setAttribute('skinWeight',new T.BufferAttribute(sk.wgt,4));
 const bones=sk.names.map(nm=>{const bone=new T.Bone();bone.name=nm;return bone;});
 const mesh=new T.SkinnedMesh(g,new T.MeshBasicMaterial());mesh.bind(new T.Skeleton(bones,sk.ibm),new T.Matrix4());mesh.normalizeSkinWeights();
 const order=sk.names.map(nm=>rig.attachments.findIndex(a=>key(a.bone)===key(nm)));if(order.some(i=>i<0))throw Error('unmatched bone');
 for(let c=0;c<3;c++){
  const P=pose(c===0?-.45:.45);
  if(c===2)for(const k of NAMES){P[k].q.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),.7));P[k].p.applyAxisAngle(new T.Vector3(0,1,0),.7);}
  driveFromSegments(rig,P as any,{hands:'guard',floorY:0,life:c*3.7});
  const M=rig.nativeMatrices();bones.forEach((bone,i)=>bone.matrixWorld.copy(M[order[i]]));
  L.push(['P',file,prop,NAMES.map(k=>[P[k].p.x,P[k].p.y,P[k].p.z,P[k].q.x,P[k].q.y,P[k].q.z,P[k].q.w].map(n).join(' ')).join(' '),n(c*3.7)].join(' '));
  for(let k=0;k<300;k++){const i=Math.floor(rnd()*sk.V),v=new T.Vector3().fromBufferAttribute(g.attributes.position as any,i);mesh.applyBoneTransform(i,v);L.push(['V',i,n(v.x),n(v.y),n(v.z)].join(' '));}
 }
}
writeFileSync(new URL('skin.txt',OUT),L.join('\n')+'\n');console.log('skin traces written',L.length);
