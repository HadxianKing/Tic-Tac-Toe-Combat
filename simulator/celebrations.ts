import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {canonicalBone,rigAudit,mapImportedArms,type JointFrame} from './rig-retarget';
import type {BodyPose} from './recovery';
import {HumanoidRig} from './skeleton/rig';
import {poseMove,MOVES,type MoveName} from './skeleton/moves';
import {segmentsFromSkeleton} from './skeleton/hit-volumes';
import modelARest from './skeleton/model-a-rest.json';
import {bindSource,applySourceFrame,type SourceFrame,type ClipBinding} from './skeleton/clip';
import {driveFromSegments,type SegmentPose} from './skeleton/drive';
import {baseStyle} from './looks';
import {getRigMode} from './skeleton/humanoid';
export const CELEBRATIONS=['cheer','wave','dance','arms-up','backflip','handstand'] as const;
export type Celebration=typeof CELEBRATIONS[number];
export const celebrationNames:Record<Celebration,string>={cheer:'Cheer (imported arms)',wave:'Wave (imported arms)',dance:'Dance (imported arms)','arms-up':'Hands raised (procedural)',backflip:MOVES.backflip.label,handstand:MOVES.handstand.label};
export function defaultCelebration(skin:string):Celebration{skin=baseStyle(skin);return ({classic:'cheer',boxer:'arms-up','muay-thai':'wave',kickboxer:'dance',bjj:'cheer',wrestler:'cheer',topknot:'wave',undercut:'dance',chinstrap:'arms-up',mustache:'dance'} as Record<string,Celebration>)[skin]??'cheer';}
type ClipFrames={frames:JointFrame[],rest:JointFrame,full:SourceFrame[],restFull:SourceFrame,binding?:ClipBinding};const clips=new Map<Celebration,ClipFrames>();let pending:Promise<void>|undefined;
export function warmCelebrations(){if(pending)return pending;pending=(async()=>{const base=import.meta.env.BASE_URL+'motions/',loader=new GLTFLoader();for(const [file,items] of [['dance.vrma',[['dance','Dance_Loop']]],['kaykit-simulation.glb',[['cheer','Cheering'],['wave','Waving']]]] as const){try{const g=await loader.loadAsync(base+file),root=g.scene,bones=new Map<string,T.Object3D>(),ext=g.parser.json.extensions?.VRMC_vrm_animation?.humanoid?.humanBones??{};for(const [name,data] of Object.entries(ext)){const n=await g.parser.getDependency('node',(data as any).node);if(n)bones.set(name,n);}if(!bones.size)root.traverse(n=>{bones.set(canonicalBone(n.name),n);});if(rigAudit(bones.keys()).missing.length)continue;const sample=()=>{root.updateMatrixWorld(true);return Object.fromEntries([...bones].map(([k,b])=>[k,b.getWorldPosition(new T.Vector3())]));},rest=sample(),full=():SourceFrame=>{root.updateMatrixWorld(true);return Object.fromEntries([...bones].map(([k,b])=>[k,{q:b.getWorldQuaternion(new T.Quaternion()),p:b.getWorldPosition(new T.Vector3())}]));},restFull=full();for(const [id,name] of items){const c=g.animations.find(a=>a.name===name)??(file.endsWith('vrma')?g.animations[0]:undefined);if(!c)continue;const mixer=new T.AnimationMixer(root),act=mixer.clipAction(c);act.setLoop(T.LoopOnce,1);act.clampWhenFinished=true;act.play();const frames:JointFrame[]=[],fullFrames:SourceFrame[]=[];for(let k=0;k<=30;k++){mixer.setTime(c.duration*k/30);frames.push(sample());fullFrames.push(full());}mixer.stopAllAction();mixer.uncacheRoot(root);clips.set(id,{frames,rest,full:fullFrames,restFull});}}catch{/* procedural fallback; no change to combat */}}})();return pending;}
// RIG-SKEL-006: full-body celebrations run on the skeleton itself. The
// combat blocks follow it as hit volumes and the skin gets the exact pose,
// fingers and toes included, through fighter.tttcSkeletonPose.
let celebrationRig:HumanoidRig|null=null;
const skeletonMove=(id:Celebration):id is MoveName=>id in MOVES;
export function celebrationPose(id:Celebration,p:BodyPose,forward:T.Vector3,phase:number,fighter?:any){
 if(skeletonMove(id)){
  if(!fighter)return null;
  celebrationRig??=new HumanoidRig((modelARest as any).bones,'combat');
  const yaw=Math.atan2(-forward.z,forward.x),origin=(fighter.rootPosition as T.Vector3).clone().setY(0);
  poseMove(celebrationRig,id,phase,origin,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw));
  if(!celebrationRig.finite())return null;
  fighter.tttcSkeletonPose=celebrationRig.snapshot();
  return segmentsFromSkeleton(celebrationRig) as BodyPose;
 }
 const loaded=clips.get(id);
 if(fighter&&loaded?.full.length&&getRigMode()!=='blocks'){
  // With the full skeleton chosen, imported clips play on the whole body,
  // blended in and out from the fighter's current pose.
  celebrationRig??=new HumanoidRig((modelARest as any).bones,'combat');
  try{
   loaded.binding??=bindSource(celebrationRig,loaded.restFull);
   const t=T.MathUtils.clamp(phase,0,1),w=Math.min(1,t*8,(1-t)*8),k=Math.round(t*30);
   driveFromSegments(celebrationRig,p as unknown as SegmentPose,{hands:'relaxed'});
   const yaw=Math.atan2(-forward.z,forward.x),origin=(fighter.rootPosition as T.Vector3).clone().setY(0);
   applySourceFrame(celebrationRig,loaded.binding,loaded.restFull,loaded.full[k],origin,new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw),w);
   if(celebrationRig.finite()){fighter.tttcSkeletonPose=celebrationRig.snapshot();return segmentsFromSkeleton(celebrationRig) as BodyPose;}
  }catch{/* fall back to the arms-only mapping */}
 }const clip=clips.get(id);if(!clip)return null;const t=T.MathUtils.clamp(phase,0,1),f=clip.frames[Math.round(t*30)],w=Math.min(1,t*8,(1-t)*8);return mapImportedArms(p,f,clip.rest,forward,w);}
export function celebrationLoaded(id:Celebration){return id==='arms-up'||skeletonMove(id)||clips.has(id);}
