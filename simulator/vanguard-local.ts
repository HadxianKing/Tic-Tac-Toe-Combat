import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CANONICAL_BODY_PARTS,RIG_LENGTHS} from './rig-schema';
import {handFrame,curlDigits,type GirdleBinding} from './visual-rig';

// Exact recovered asset only. Local override or owner-enabled in-game resource.
export const VANGUARD_SHA='dfb230fc1f942f259dd00281a1186953ad602fc5d69067ce63e24b2aa439736b';
export const VANGUARD_BYTES=2160468;
export type LocalCalibration={parts:string[],visualHands?:boolean,girdles?:GirdleBinding[],joints:{bone:string,part:string,linear:number[][],offset:number[]}[]};
const n=(s:string)=>s.replace(/^mixamorig[:_]?/i,'').toLowerCase();
const up=new T.Vector3(0,1,0);
export async function inspectVanguard(file:File){
 if(file.size!==VANGUARD_BYTES)throw Error('Choose the exact recovered Vanguard fighter.glb (2,160,468 bytes)');
 const bytes=await file.arrayBuffer();
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(hash!==VANGUARD_SHA)throw Error('Vanguard SHA-256 mismatch');
 const dv=new DataView(bytes);
 if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2||dv.getUint32(8,true)!==bytes.byteLength||dv.getUint32(16,true)!==0x4e4f534a)throw Error('Invalid GLB');
 const size=dv.getUint32(12,true);if(size+20>bytes.byteLength)throw Error('Invalid GLB JSON');
 const json=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,size)));
 for(const v of [...(json.buffers??[]),...(json.images??[])])if(v.uri!==undefined)throw Error('External resources are not accepted');
 if(json.skins?.length!==2||json.skins[0].joints.length!==49)throw Error('Unexpected recovered skeleton');
 const gltf=await new GLTFLoader().parseAsync(bytes,'');
 const clips=gltf.animations;
 if(!['Idle','Run','Walk','TPose'].every(name=>clips.some(c=>c.name===name&&c.tracks.length>0)))throw Error('Expected embedded clips missing');
 return {root:gltf.scene,clips,hash};
}
type Spec={part:string,offset:number[],direction?:string,distal?:boolean,length?:number};
const spec:Record<string,Spec>={
 hips:{part:'pelvis',offset:[0,0,0]},
 spine:{part:'abdomen',offset:[0,-.04,0]},
 spine1:{part:'chest',offset:[0,-.10,0]},
 spine2:{part:'chest',offset:[0,.06,0]},
 neck:{part:'neck',offset:[0,.07,0]},
 head:{part:'head',offset:[0,0,0]}
};
for(const side of ['left','right']){
 spec[side+'arm']={part:side+'UpperArm',offset:[0,RIG_LENGTHS.cannon[0]/2,0],direction:side+'forearm',length:RIG_LENGTHS.cannon[0]};
 spec[side+'forearm']={part:side+'Forearm',offset:[0,RIG_LENGTHS.cannon[1]/2,0],direction:side+'hand',length:RIG_LENGTHS.cannon[1]};
 spec[side+'hand']={part:side+'Glove',offset:[0,-.0465,0],direction:side+'handmiddle1',distal:true};
 spec[side+'upleg']={part:side+'Thigh',offset:[0,RIG_LENGTHS.cannon[2]/2,0],direction:side+'leg',length:RIG_LENGTHS.cannon[2]};
 spec[side+'leg']={part:side+'Shin',offset:[0,RIG_LENGTHS.cannon[3]/2,0],direction:side+'foot',length:RIG_LENGTHS.cannon[3]};
 spec[side+'foot']={part:side+'Foot',offset:[-.045,.045,0]};
}
// Render-only bind calibration. The native mesh is never driven by its locomotion
// clips during combat: the 17 authoritative combat segment poses drive it.
export function calibrateVanguard(root:T.Group):LocalCalibration{
 root.updateMatrixWorld(true);
 const bones=new Map<string,T.Bone>();root.traverse(o=>{if(o instanceof T.Bone){const key=n(o.name);if(bones.has(key))throw Error('Duplicate bone '+key);bones.set(key,o);}});
 const pos=(key:string)=>{const b=bones.get(key);if(!b)throw Error('Missing Vanguard bone '+key);return b.getWorldPosition(new T.Vector3());};
 const left=pos('leftupleg').sub(pos('rightupleg')).setY(0).normalize();
 const forward=new T.Vector3().crossVectors(left,up).normalize();
 if(forward.lengthSq()<.9)throw Error('Invalid source orientation');
 const anchors=new Map<T.Bone,{part:string,matrix:T.Matrix4}>(),handBacks=new Map<string,T.Vector3>();
 for(const [key,s] of Object.entries(spec)){
  const b=bones.get(key);if(!b)throw Error('Missing required bone '+key);
  const center=pos(key),axis=up.clone();let stretch=1;
  if(s.direction){const d=pos(s.direction).sub(center),len=d.length();if(len<.005)throw Error('Degenerate source limb');axis.copy(d).multiplyScalar((s.distal?1:-1)/len);if(s.length)stretch=s.length/len;}
  if(stretch<.5||stretch>2)throw Error('Implausible limb scale');
  let x=forward.clone().addScaledVector(axis,-forward.dot(axis)).normalize(),z=new T.Vector3().crossVectors(x,axis).normalize();
  if(s.distal){const side=key.startsWith('left')?'left':'right',f=handFrame(center,pos(side+'handmiddle1'),bones.has(side+'handindex1')?pos(side+'handindex1'):undefined,bones.has(side+'handpinky1')?pos(side+'handpinky1'):undefined,side,forward);x=f.x;z=f.z;axis.copy(f.y);handBacks.set(side,z.clone());}
  if(x.lengthSq()<.9||z.lengthSq()<.9)throw Error('Degenerate source frame');
  const frame=new T.Matrix4().makeBasis(x,axis,z).setPosition(center);
  const depth=key==='hips'?1.14:key.startsWith('spine')?1.21:1;
  const radial=(key.endsWith('arm')&&!s.distal)?1.08:1;
  const adjust=new T.Matrix4().makeScale(s.distal?.84:depth*radial,s.distal?.75:stretch,s.distal?.84:radial).setPosition(new T.Vector3(...s.offset as [number,number,number]));
  anchors.set(b,{part:s.part,matrix:adjust.multiply(frame.invert())});
 }
 const girdles:GirdleBinding[]=[];for(const side of ['left','right']){const arm=bones.get(side+'arm'),helper=bones.get(side+'shoulder'),chest=bones.get('spine2');if(arm&&helper&&chest)girdles.push({arm:arm.name,reference:pos(side+'arm').applyMatrix4(anchors.get(chest)!.matrix).toArray() as [number,number,number],helpers:[{bone:helper.name,weight:.55}]});}
 const restoreHands:(()=>void)[]=[];
 for(const [side,z] of handBacks){const chains=['index','middle','ring','pinky'].map(d=>[1,2,3].map(j=>bones.get(side+'hand'+d+j)).filter((b):b is T.Bone=>!!b));restoreHands.push(curlDigits(root,chains,z,[.72,.88]));}
 const joints:LocalCalibration['joints']=[];
 // Map every descendant (including fingers, toes, and helper bones), in parent-first order.
 root.traverse(o=>{if(!(o instanceof T.Bone))return;let parent:T.Object3D|null=o;while(parent&&!anchors.has(parent as T.Bone))parent=parent.parent;const anchor=parent&&anchors.get(parent as T.Bone);if(!anchor)throw Error('Unmapped bone '+o.name);
 const m=anchor.matrix.clone().multiply(o.matrixWorld),e=m.elements;
 if(!e.every(Number.isFinite)||Math.abs(m.determinant())<1e-12)throw Error('Invalid calibration '+o.name);
 joints.push({bone:o.name,part:anchor.part,linear:[[e[0],e[4],e[8]],[e[1],e[5],e[9]],[e[2],e[6],e[10]]],offset:[e[12],e[13],e[14]]});});
 restoreHands.reverse().forEach(restore=>restore());
 return {parts:Object.values(CANONICAL_BODY_PARTS),joints,visualHands:true,girdles};
}

// The virtual module is supplied by Vite; it is empty in builds without the asset.
export async function builtInVanguard():Promise<File|null>{
 const module=await import('virtual:tttc-vanguard-game');const encoded=module.default as string|null;if(!encoded)return null;
 const binary=atob(encoded),bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));return new File([bytes],'Vanguard-game.glb',{type:'model/gltf-binary'});
}
