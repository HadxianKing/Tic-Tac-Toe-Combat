import * as T from 'three';
import {loadBodyLod} from './body-lod';
import {loadFaceDetail,attachFaceUv} from './face-detail';
import {loadSculpt} from './sculpt';
import {loadKingAtlas,loadKingHair,kingHairChoice} from './king-sculpt';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CANONICAL_BODY_PARTS,RIG_LENGTHS} from './rig-schema';
import type {LocalCalibration} from './vanguard-local';
import {handFrame,curlDigits,type GirdleBinding} from './visual-rig';

// A frozen anatomical source and its existing appearance derivative use the same
// native skeleton; calibration is render-only. Native weights and source GLBs
// stay intact. This is the reusable athletic base, not a new collision rig.
export const ANATOMY_ASSETS={
 base:{path:'models/avatar001-hero/hero-anatomy.glb',bytes:1527340,blob:'7161b632377c8b9dfa21cccb009ee994fef4a17c',identity:'Model A · Athletic base'},
 personal:{path:'models/hadxian-hero-reference/hadxian-hero.glb',bytes:2072328,blob:'f45511fe1b3b06a893e0cbc531c4992f48be7882',identity:'Model A · Hadxian'},
 // SCULPT-001: the owner's fighter sculpted from his photos (king-sculpt.ts, tools/sculpt). Same mesh
 // layout and 163 joints as Model A, bones moved to his proportions, braids weighted to the head.
 king:{path:'models/king-sculpt/king-sculpt.glb',bytes:2073408,blob:'3eb396157f41e3b97a8f4a7252ef0fabff92830b',identity:'Model A · Hadxian'}
} as const;
export type AnatomyVariant=keyof typeof ANATOMY_ASSETS;
const normalized=(name:string)=>name.replace(/[^a-zA-Z0-9]/g,'').toLowerCase();
export function calibrateAnatomy(root:T.Group):LocalCalibration{
 root.updateMatrixWorld(true);
 const bones=new Map<string,T.Bone>();
 root.traverse(o=>{if(o instanceof T.Bone){const key=normalized(o.name);if(bones.has(key))throw Error('Duplicate anatomy bone '+key);bones.set(key,o);}});
 if(bones.size!==163)throw Error('Expected 163 anatomical joints');
 const bone=(key:string)=>{const b=bones.get(normalized(key));if(!b)throw Error('Missing anatomy bone '+key);return b;};
 const pos=(key:string)=>bone(key).getWorldPosition(new T.Vector3());
 const up=new T.Vector3(0,1,0),left=pos('upperleg01L').sub(pos('upperleg01R')).setY(0).normalize(),forward=new T.Vector3().crossVectors(left,up).normalize(),right=new T.Vector3().crossVectors(forward,up).normalize();
 if(forward.lengthSq()<.9||right.lengthSq()<.9)throw Error('Invalid anatomy axes');
 const anchors=new Map<T.Bone,{part:string,matrix:T.Matrix4}>();
 const add=(keys:string[],part:string,center:T.Vector3,x:T.Vector3,y:T.Vector3,z:T.Vector3,scale:T.Vector3,offset=new T.Vector3())=>{
  const frame=new T.Matrix4().makeBasis(x,y,z).setPosition(center);
  if(Math.abs(frame.determinant()-1)>.001)throw Error('Non-orthonormal anatomy frame '+part);
  const matrix=new T.Matrix4().makeScale(scale.x,scale.y,scale.z).setPosition(offset).multiply(frame.invert());
  for(const key of keys)anchors.set(bone(key),{part,matrix});
 };
 const torso=(keys:string[],part:string,center:T.Vector3,scale:T.Vector3)=>add(keys,part,center,forward,up,right,scale);
 const middle=pos('upperleg01L').lerp(pos('upperleg01R'),.5);
 // Source has a longer neutral torso than the compact combat stance. Anchor
 // its sections around authoritative physical centers, not source root height.
 torso(['root','spine05','spine04'],'pelvis',middle.clone().addScaledVector(up,.06),new T.Vector3(1.18,.87,1.25));
 torso(['spine03','spine02'],'abdomen',pos('spine02').clone().addScaledVector(forward,.025),new T.Vector3(1.27,.87,1.12));
 torso(['spine01'],'chest',pos('spine01').clone().addScaledVector(up,.065).addScaledVector(forward,.045),new T.Vector3(1.32,.87,1.12));
 torso(['neck01','neck02','neck03'],'neck',pos('neck02'),new T.Vector3(1,.90,1));
 torso(['head'],'head',pos('head').clone().addScaledVector(up,.075).addScaledVector(forward,.035),new T.Vector3(1,1,1));
 const limb=(key:string,end:string,part:string,length:number)=>{
  const center=pos(key),v=center.clone().sub(pos(end)),nativeLength=v.length();if(nativeLength<.05)throw Error('Invalid anatomy limb '+key);
  const y=v.normalize(),x=forward.clone().addScaledVector(y,-forward.dot(y)).normalize(),z=new T.Vector3().crossVectors(x,y).normalize(),stretch=length/nativeLength;
  if(stretch<.5||stretch>2||x.lengthSq()<.9)throw Error('Implausible anatomy limb '+key);
  const radius=part.endsWith('UpperArm')?1.15:part.endsWith('Forearm')?1.12:part.endsWith('Thigh')?1.10:1.07;
  add([key],part,center,x,y,z,new T.Vector3(radius,stretch,radius),new T.Vector3(0,length/2,0));
 };
 const restoreHands:(()=>void)[]=[],girdles:GirdleBinding[]=[];
 for(const [suffix,side] of [['L','left'],['R','right']]){
  limb('upperarm01'+suffix,'lowerarm01'+suffix,side+'UpperArm',RIG_LENGTHS.cannon[0]);
  girdles.push({arm:bone('upperarm01'+suffix).name,reference:pos('upperarm01'+suffix).applyMatrix4(anchors.get(bone('spine01'))!.matrix).toArray() as [number,number,number],helpers:[{bone:bone('clavicle'+suffix).name,weight:.20},{bone:bone('shoulder01'+suffix).name,weight:.72}]});
  limb('lowerarm01'+suffix,'wrist'+suffix,side+'Forearm',RIG_LENGTHS.cannon[1]);
  limb('upperleg01'+suffix,'lowerleg01'+suffix,side+'Thigh',RIG_LENGTHS.cannon[2]);
  limb('lowerleg01'+suffix,'foot'+suffix,side+'Shin',RIG_LENGTHS.cannon[3]);
  // Glove local +Y = wrist-to-knuckle direction, +Z = strike-facing plane.
  const wrist=pos('wrist'+suffix),{x,y,z}=handFrame(wrist,pos('finger3-1'+suffix),pos('finger2-1'+suffix),pos('finger5-1'+suffix),side,forward);
  add(['wrist'+suffix],side+'Glove',wrist,x,y,z,new T.Vector3(.94,.85,.94),new T.Vector3(0,-.0465,0));
  restoreHands.push(curlDigits(root,[2,3,4,5].map(d=>[1,2,3].map(j=>bone('finger'+d+'-'+j+suffix))),z,[.38,.50]));
  add(['foot'+suffix],side+'Foot',pos('foot'+suffix),forward,up,right,new T.Vector3(.82,.90,.9),new T.Vector3(-.045,.035,0));
 }
 // Distal native helper joints (fingers, toes, facial bones and twist joints)
 // retain source-relative transforms inside the nearest driven segment.
 const joints:LocalCalibration['joints']=[];
 root.traverse(o=>{if(!(o instanceof T.Bone))return;let parent:T.Object3D|null=o;while(parent&&!anchors.has(parent as T.Bone))parent=parent.parent;const a=parent&&anchors.get(parent as T.Bone);if(!a)throw Error('Unmapped anatomy bone '+o.name);
  const m=a.matrix.clone().multiply(o.matrixWorld),e=m.elements;
  if(!e.every(Number.isFinite)||Math.abs(m.determinant())<1e-12)throw Error('Invalid anatomy transform '+o.name);
  joints.push({bone:o.name,part:a.part,linear:[[e[0],e[4],e[8]],[e[1],e[5],e[9]],[e[2],e[6],e[10]]],offset:[e[12],e[13],e[14]]});
 });
 restoreHands.reverse().forEach(restore=>restore());
 const parts=Object.values(CANONICAL_BODY_PARTS);if(joints.length!==163||parts.some(part=>!joints.some(j=>j.part===part)))throw Error('Incomplete anatomy calibration');
 return {parts,joints,visualHands:true,girdles};
}
export async function loadAnatomy(variant:AnatomyVariant){
 const spec=ANATOMY_ASSETS[variant],res=await fetch(import.meta.env.BASE_URL+spec.path,{credentials:'same-origin'});if(!res.ok)throw Error('Model A asset unavailable');
 const data=await res.arrayBuffer();if(data.byteLength!==spec.bytes)throw Error('Unexpected Model A asset size');
 const header=new TextEncoder().encode('blob '+data.byteLength+'\0'),bytes=new Uint8Array(header.length+data.byteLength);bytes.set(header);bytes.set(new Uint8Array(data),header.length);
 const hex=(b:ArrayBuffer)=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
 if(hex(await crypto.subtle.digest('SHA-1',bytes))!==spec.blob)throw Error('Unexpected Model A asset identity');
 const gltf=await new GLTFLoader().parseAsync(data,'');
 // LOOK-021: MakeHuman's texture layout for the skin and eye detail.
 await Promise.all([loadFaceDetail(),loadSculpt(),loadBodyLod()]);attachFaceUv(gltf.scene);
 if(variant==='king'){gltf.scene.userData.kingSculpt=true;const hair=kingHairChoice();await Promise.all([loadKingAtlas(),hair?loadKingHair(hair):null]);}
 const cal=calibrateAnatomy(gltf.scene);
 return {root:gltf.scene,cal,identity:spec.identity,modelHash:hex(await crypto.subtle.digest('SHA-256',data))};
}
