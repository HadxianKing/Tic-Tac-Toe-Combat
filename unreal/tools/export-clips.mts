// Exports the three imported celebration clips (cheer and wave from KayKit, dance from a
// VRMA) exactly as celebrations.ts warmCelebrations samples them: every bone's world
// rotation and position at rest and at 31 frames. TTTCCelebrations reads the result.
// Run from simulator/:  npx tsx ../unreal/tools/export-clips.mts
import {readFileSync,writeFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {canonicalBone,rigAudit} from '../../simulator/rig-retarget';

const MOTIONS=new URL('../../simulator/public/motions/',import.meta.url);
const OUT=new URL('../TTTCombat/Content/Data/celebration-clips.txt',import.meta.url);
const n=(v:number)=>v.toPrecision(17);
const L:string[]=['# Built by unreal/tools/export-clips.mts from simulator/public/motions (celebrations.ts warmCelebrations). Web axes.'];
const parse=(file:string)=>new Promise<any>((ok,bad)=>{const b=readFileSync(new URL(file,MOTIONS));new GLTFLoader().parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'',ok,bad);});
for(const [file,items] of [['dance.vrma',[['dance','Dance_Loop']]],['kaykit-simulation.glb',[['cheer','Cheering'],['wave','Waving']]]] as const){
 const g=await parse(file),root=g.scene,bones=new Map<string,T.Object3D>(),ext=g.parser.json.extensions?.VRMC_vrm_animation?.humanoid?.humanBones??{};
 for(const [name,data] of Object.entries(ext)){const nd=await g.parser.getDependency('node',(data as any).node);if(nd)bones.set(name,nd);}
 if(!bones.size)root.traverse((nd:T.Object3D)=>{bones.set(canonicalBone(nd.name),nd);});
 if(rigAudit(bones.keys()).missing.length){console.log('skip',file,'missing',rigAudit(bones.keys()).missing);continue;}
 const full=()=>{root.updateMatrixWorld(true);return [...bones].map(([k,b])=>[k,b.getWorldQuaternion(new T.Quaternion()),b.getWorldPosition(new T.Vector3())] as const);};
 const restFull=full();
 for(const [id,name] of items){
  const c=g.animations.find((a:any)=>a.name===name)??(file.endsWith('vrma')?g.animations[0]:undefined);if(!c){console.log('no clip',id);continue;}
  const mixer=new T.AnimationMixer(root),act=mixer.clipAction(c);act.setLoop(T.LoopOnce,1);act.clampWhenFinished=true;act.play();
  const frames:ReturnType<typeof full>[]=[];for(let k=0;k<=30;k++){mixer.setTime(c.duration*k/30);frames.push(full());}
  mixer.stopAllAction();mixer.uncacheRoot(root);
  L.push(['CLIP',id,restFull.length,frames.length].join(' '));
  L.push(['BONES',...restFull.map(b=>b[0].replace(/\s/g,'_'))].join(' '));
  const row=(tag:string,f:ReturnType<typeof full>)=>L.push([tag,...f.flatMap(([,q,p])=>[q.x,q.y,q.z,q.w,p.x,p.y,p.z].map(n))].join(' '));
  row('REST',restFull);frames.forEach(f=>row('F',f));
  console.log(id,restFull.length,'bones',frames.length,'frames');
 }
}
writeFileSync(OUT,L.join('\n')+'\n');
