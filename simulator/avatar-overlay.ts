import * as T from 'three';
import {attachBodyLod,chooseLod,lodView,releaseBodyLod} from './body-lod';
import {applyFaceDetail} from './face-detail';
import {kingMaterial,kingAtlasAttribute,kingHairMeshes,kingHairChoice,withoutBraids} from './king-sculpt';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {CANONICAL_BODY_PARTS,RIG_LENGTHS} from './rig-schema';
import {alignedVisualHand,followShoulderGirdle,relaxedUpperArmTwist,type GirdleBinding} from './visual-rig';
import {inspectVanguard,calibrateVanguard,builtInVanguard} from './vanguard-local';
import {loadAnatomy,type AnatomyVariant} from './anatomy-rig';
import {deriveRosterAnatomy,rosterAppearanceKey} from './roster-anatomy';
import {skinById} from './skins';
import {isCustomLookId,type CustomAppearance} from './custom-look';
import {deriveCustomAnatomy} from './custom-fighter';
import {addGloves,type GloveColors} from './gloves';
import {HumanoidRig} from './skeleton/rig';
import {driveFromSegments,type HandShape,type SegmentPose} from './skeleton/drive';
import {getRigMode,setRigMode,type RestBone} from './skeleton/humanoid';
import modelASeams from './skeleton/model-a-seams.json';

// Local, render-only prototype. No external model requests or combat writes.
// Only the exact original procedural v0.3 model and calibration are admitted.
const MODEL='8b7bf9f4f18299c29eaad2f12999d8583e97ff49d33bc4cd48d52efadcd03907';
const CAL='2d4ba13b93f0edf7212693ac7daa940c355b34117a947b1c7da5341a465a913e';
const parts=Object.values(CANONICAL_BODY_PARTS);
const name=(s:string)=>s.replace(/[^a-zA-Z0-9_]/g,'');
type Cal={parts:string[],visualHands?:boolean,girdles?:GirdleBinding[],joints:{bone:string,part:string,linear:number[][],offset:number[]}[]};
type Template={root:T.Group,cal:Cal,identity:string,modelHash:string};
type Entry={fighter:any,template:Template,sync:()=>boolean,dispose:()=>void};
async function sha(data:Uint8Array){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data as BufferSource)),b=>b.toString(16).padStart(2,'0')).join('');}
function bytes(s:unknown){if(typeof s!=='string'||s.length>1500000)throw Error('Invalid package field');return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
function releaseTemplate(t:Template){const g=new Set<T.BufferGeometry>(),m=new Set<T.Material>(),s=new Set<T.Skeleton>(),textures=new Set<T.Texture>();t.root.traverse(o=>{if(o instanceof T.Mesh){g.add(o.geometry);for(const a of Array.isArray(o.material)?o.material:[o.material])m.add(a);}if(o instanceof T.SkinnedMesh)s.add(o.skeleton);});s.forEach(v=>v.dispose());g.forEach(v=>{releaseBodyLod(v);v.dispose();});m.forEach(v=>{for(const x of Object.values(v))if(x instanceof T.Texture)textures.add(x);v.dispose();});textures.forEach(v=>v.dispose());}
const PERSONAL_MODEL='f61f4be4b2ed111be185168a5e033e4677196724fb7a081addd27b7efbae40bd';
const PERSONAL_CAL='0929c453eb75eea0c1219d15836fa4fb3438b13e7b9b61e4c9c908b0a60ff8c4';
async function readPackage(file:File,bundled=false,personal=false):Promise<Template>{
 if(file.size>1800000)throw Error('Package exceeds prototype limit');
 const p=JSON.parse(await file.text());if(p.format!=='TTTC-avatar-package-v1'||p.id!==(bundled?'avatar001-bundled':'avatar001-v03'))throw Error('Unsupported avatar package');
 const model=bytes(p.model),data=bytes(p.calibration);
 if(await sha(model)!==(personal?PERSONAL_MODEL:bundled?p.modelSha256:MODEL)||await sha(data)!==(personal?PERSONAL_CAL:bundled?p.calibrationSha256:CAL))throw Error('Avatar package checksum mismatch');
 const cal:Cal=JSON.parse(new TextDecoder().decode(data));
 if(cal.joints.length!==53||cal.parts.length!==17||parts.some(v=>!cal.parts.includes(v)))throw Error('Invalid calibration');
 const gltf=await new GLTFLoader().parseAsync(model.buffer as ArrayBuffer,'');
 const t={root:gltf.scene,cal,identity:personal?'Personal v1':bundled?'Generic fallback':'Local prototype',modelHash:await sha(model)};let count=0;gltf.scene.traverse(o=>{if(o instanceof T.SkinnedMesh){if(o.skeleton.bones.length===53)count++;}});
 if(count!==1){releaseTemplate(t);throw Error('Expected one 53-joint skin');}return t;
}
// RIG-SKEL-004: an optional full hierarchical skeleton for the 163-bone
// anatomical body. With it, the 17 physics blocks only steer the body (and
// stay the hit volumes) instead of carrying glued skin. The Build 61 block
// glue stays the default; the skeleton is picked in the fighter settings or
// with ?rig=skeleton (?rig=blocks forces the glue).
export type RigDrive='skeleton'|'blocks'|'likeness';
try{const q=new URLSearchParams(globalThis.location?.search??'').get('rig');if(q)setRigMode(q);}catch{/* no URL outside the browser */}
export function rigDrive():RigDrive{return getRigMode();}
const restCache=new WeakMap<Template,RestBone[]|null>();
export function restBones(root:T.Object3D):RestBone[]{
 root.updateMatrixWorld(true);const inv=root.matrixWorld.clone().invert(),out:RestBone[]=[];
 root.traverse(o=>{if(!(o instanceof T.Bone))return;const p=o.getWorldPosition(new T.Vector3()).applyMatrix4(inv);out.push({name:o.name,parent:o.parent instanceof T.Bone?o.parent.name:null,position:[p.x,p.y,p.z]});});
 return out;
}
// One skeleton per attached fighter, built from the template's bind pose.
// Likeness drive: the owner's colours, projected from the turnaround sheet
// onto the Model A body (17062 verts, sRGB, 3 bytes each; vertex colours are linear). Loaded once;
// until it arrives the likeness body keeps the model's own colours.
let likenessColors:Float32Array|null=null;let likenessShorts:T.Texture|null=null;
// Front shorts panel (primitive 1) texture rebaked from the same sheet at 512 px.
export function setLikenessShorts(t:T.Texture|null){likenessShorts=t;}let likenessPromise:Promise<Float32Array|null>|null=null;
const srgbToLinear=(u:number)=>u<=.04045?u/12.92:((u+.055)/1.055)**2.4;
export function setLikenessColors(c:Float32Array|null){likenessColors=c;}
export function loadLikenessColors(url='models/hadxian-hero-reference/likeness-colors.bin'){
 // Colours and the shorts texture load together; the body re-attaches once both settle.
 const shorts=likenessShorts||typeof document==='undefined'?Promise.resolve():new Promise<void>(done=>new T.TextureLoader().load(url.replace(/likeness-colors\.bin$/,'likeness-shorts.png'),t=>{t.flipY=false;t.colorSpace=T.SRGBColorSpace;likenessShorts=t;done();},undefined,()=>done()));
 likenessPromise??=Promise.all([fetch(url).then(r=>r.ok?r.arrayBuffer():null).then(b=>{if(!b)return null;const u=new Uint8Array(b),c=new Float32Array(u.length);for(let i=0;i<u.length;i++)c[i]=srgbToLinear(u[i]/255);likenessColors=c;return c;}).catch(()=>null),shorts]).then(([c])=>c);
 return likenessPromise;
}
// Skeleton drives: on Model A the shorts shell stands 6 mm off the skin with
// the skin cut away beneath, which leaves see-through slits at the waistband
// and both leg hems. Bridge them (skeleton/model-a-seams.json), and for the
// likeness drive also repaint. Both act on a copy of the body geometry.
export const isLikenessIdentity=(identity:string)=>/Hadxian/.test(identity);
// LOOK-019: the owner's sheet shows him in gloves, so the projected colours paint the hands and
// part of the forearms dark and red. The gloves are real shells now, so those corners take the
// skin tone of his own upper arms, and the fingers that show through the open glove are skin.
function bareLikenessHands(colors:Float32Array,g:T.BufferGeometry,s:T.Skeleton){
 const si=g.getAttribute('skinIndex'),sw=g.getAttribute('skinWeight');if(!si||!sw)return;
 const arm=s.bones.map(b=>/^(lowerarm0[12]|wrist|metacarpal|finger)/i.test(b.name)),upper=s.bones.map(b=>/^upperarm02/i.test(b.name));
 const ref=[0,0,0];let n=0;const wArm=new Float32Array(si.count);
 for(let i=0;i<si.count;i++){let a=0,u=0;for(let k=0;k<4;k++){const b=si.getComponent(i,k),w=sw.getComponent(i,k);if(arm[b])a+=w;if(upper[b])u+=w;}wArm[i]=a;if(u>.8){ref[0]+=colors[i*3];ref[1]+=colors[i*3+1];ref[2]+=colors[i*3+2];n++;}}
 if(n<20)return;for(let k=0;k<3;k++)ref[k]/=n;
 for(let i=0;i<si.count;i++){if(wArm[i]<.3)continue;const c=[colors[i*3],colors[i*3+1],colors[i*3+2]],d=Math.hypot(c[0]-ref[0],c[1]-ref[1],c[2]-ref[2]);
  const t=T.MathUtils.smoothstep(d,.05,.16)*T.MathUtils.smoothstep(wArm[i],.3,.7);for(let k=0;k<3;k++)colors[i*3+k]=c[k]+(ref[k]-c[k])*t;}
}
function prepareSkin(root:T.Object3D,drive:RigDrive){
 // BUILD-002: a built fighter already carries its own skin and colours.
 if(root.userData.customLook)return false;
 let changed=false;const king=!!root.userData.kingSculpt;const hairToAdd:[T.SkinnedMesh,T.SkinnedMesh[]][]=[];
 root.traverse(o=>{if(!(o instanceof T.SkinnedMesh))return;const g=o.geometry as T.BufferGeometry,c=g.getAttribute('color'),index=g.getIndex();
  const m=o.material as T.MeshStandardMaterial;
  // SCULPT-001: the owner's sculpt paints itself from its photo atlas (body and front shorts panel).
  if(king&&m instanceof T.MeshStandardMaterial&&g.getAttribute('position')?.count===modelASeams.vertexCount){
   const geometry=g.clone();geometry.setAttribute('aKingAtlas',kingAtlasAttribute(geometry.getAttribute('position').count));
   if(c&&index){const seams=modelASeams.triangles,out=new Uint32Array(index.count+seams.length);out.set(index.array as ArrayLike<number>);out.set(seams,index.count);geometry.setIndex(new T.BufferAttribute(out,1));}
   // SCULPT-002: the owner's hair takes the old braid tubes' place.
   if(c&&kingHairChoice()){const hair=kingHairMeshes(o);if(hair.length){geometry.setIndex(new T.BufferAttribute(withoutBraids(geometry.getIndex()!.array as ArrayLike<number>),1));hairToAdd.push([o,hair]);}}
   o.geometry=geometry;o.material=kingMaterial(m);changed=true;return;}
  if(drive==='likeness'&&likenessShorts&&!c&&g.getAttribute('position')?.count===modelASeams.vertexCount&&m&&!Array.isArray(m)){const material=m.clone();material.map=likenessShorts;o.material=material;changed=true;return;}
  if(!c||c.count!==modelASeams.vertexCount||!index)return;const geometry=g.clone();
  const seams=modelASeams.triangles,out=new Uint32Array(index.count+seams.length);out.set(index.array as ArrayLike<number>);out.set(seams,index.count);
  geometry.setIndex(new T.BufferAttribute(out,1));
  if(drive==='likeness'&&likenessColors&&likenessColors.length===c.count*3){const colors=likenessColors.slice();bareLikenessHands(colors,geometry,o.skeleton);geometry.setAttribute('color',new T.BufferAttribute(colors,3));}
  // LOOK-021: every Model A body draws the skin and eye detail (roster outfit materials already do).
  if(geometry.getAttribute('aFaceUv')&&m instanceof T.MeshStandardMaterial&&!m.userData.faceDetail)o.material=applyFaceDetail(m.userData.outfit?m:m.clone());
  o.geometry=geometry;changed=true;});
 for(const [o,hair] of hairToAdd)for(const h of hair)o.parent?.add(h);
 return changed;
}
function templateRig(t:Template,proportions:'combat'|'likeness'|'sculpt'){
 if(!restCache.has(t)){let rest:RestBone[]|null=null;try{if(t.cal.joints.length===163){const r=restBones(t.root);if(r.length===163)rest=r;}}catch{rest=null;}restCache.set(t,rest);}
 const rest=restCache.get(t);if(!rest)return null;
 try{return new HumanoidRig(rest,proportions);}catch{return null;}
}
// LOOK-019: open-finger MMA gloves. The owner's fighter keeps black gloves with a red strap, as on his sheet;
// opponents take their style's glove colour with a strap in their kit colour.
// LOOK-020 (owner 2026-12-30): with Teams on, the strap shows the team: blue for Team 1 (the green team),
// red for Team 2 (the red team), the owner's fighter included. Without Teams the straps stay as above.
export const TEAM_STRAPS=[0x2f6fd8,0xc8281f] as const;
export function gloveColors(t:Template,drive:RigDrive,team?:number):GloveColors{
 const teamStrap=team===0||team===1?TEAM_STRAPS[team]:undefined;
 const ra=t.root.userData.rosterAppearance as {id:string,shorts:number}|undefined;
 // BUILD-002: a built fighter wears the gloves picked for it.
 if(ra&&isCustomLookId(ra.id)){const a=skinById(ra.id);return {glove:a.glove??0x17181b,strap:teamStrap??a.strap??a.shorts};}
 if(drive==='likeness')return {glove:0x17181b,strap:teamStrap??0xb3271f};
 if(ra){const a=skinById(ra.id);return {glove:a.glove??0x20252d,strap:teamStrap??ra.shorts};}
 return {glove:0x1b1d22,strap:teamStrap??0x2b2f37};
}
export function attachAvatar(f:any,t:Template,drive:RigDrive=rigDrive()):Entry{
 // The likeness (owner proportions and colours) is the owner's own fighter only;
 // every other skeleton-capable body keeps its own look on the full skeleton.
 if(drive==='likeness'&&!isLikenessIdentity(t.identity))drive='skeleton';
 const groups=t.cal.parts.map(p=>f[p+'Mesh'] as T.Group);
 if(!f.meshGroup||groups.some(g=>!g||g.parent!==f.meshGroup))throw Error('Physical render groups unavailable');
 const root=clone(t.root),map=new Map<string,T.Bone>();
 root.traverse(o=>{if(o instanceof T.Bone)map.set(name(o.name),o);if(o instanceof T.SkinnedMesh)o.frustumCulled=false;});
 const bones=t.cal.joints.map(j=>{const b=map.get(name(j.bone));if(!b)throw Error('Missing avatar bone '+j.bone);return b;});
 const index=new Map<T.Object3D,number>(bones.map((b,i)=>[b,i])),nativeIndices=new Map(bones.map((b,i)=>[b.name,i]));
 const targets=bones.map(()=>new T.Matrix4()),base=groups.map(()=>new T.Matrix4());
 const offsets=t.cal.joints.map(j=>{const l=j.linear,o=j.offset;return new T.Matrix4().set(l[0][0],l[0][1],l[0][2],o[0],l[1][0],l[1][1],l[1][2],o[1],l[2][0],l[2][1],l[2][2],o[2],0,0,0,1);});
 const partIndex=t.cal.joints.map(j=>t.cal.parts.indexOf(j.part)),visible=groups.map(g=>g.visible);
 const inverse=new T.Matrix4(),q=new T.Quaternion(),unit=new T.Vector3(1,1,1);
 const facing=new T.Vector3(),UP=new T.Vector3(0,1,0);
 const rig=drive==='blocks'?null:templateRig(t,drive==='likeness'?(t.root.userData.kingSculpt||t.root.userData.kingShape?'sculpt':'likeness'):'combat'),skeletonOrder=rig?bones.map(b=>rig.attachments.findIndex(a=>name(a.bone)===name(b.name))):[];
 if(rig&&skeletonOrder.some(i=>i<0))throw Error('Skeleton does not cover every avatar bone');
 const skeletonTargets:T.Matrix4[]=[],segments:SegmentPose={};
 if(drive!=='blocks'){prepareSkin(root,drive);addGloves(root,gloveColors(t,drive,f.tttcTeam));}
 // PERF-003: opponents far from the camera draw a lighter body; the player's own fighter keeps the full one.
 const lods=drive!=='blocks'&&!f.isPlayer?attachBodyLod(root):[],chestPart=t.cal.parts.indexOf('chest'),lodAt=new T.Vector3();
 root.userData.netLocal=true;/* NET-001: each device builds its own skin over the moving parts, so the Online link never sends it */f.meshGroup.add(root);root.visible=false;
 let disposed=false,poseValid=false;const saved=new Float64Array(groups.length*7+16);
 function fallback(){poseValid=false;root.visible=false;groups.forEach((g,i)=>g.visible=visible[i]);}
 function sync(){if(disposed)return false;try{
  f.meshGroup.updateWorldMatrix(true,false);
  let same=poseValid,k=0;for(const v of f.meshGroup.matrixWorld.elements){if(saved[k]!==v)same=false;saved[k++]=v;}
  for(const g of groups)for(const v of [g.position.x,g.position.y,g.position.z,g.quaternion.x,g.quaternion.y,g.quaternion.z,g.quaternion.w]){if(saved[k]!==v)same=false;saved[k++]=v;}
  if(same&&root.visible&&!f.tttcSkeletonPose)return true;
  for(let i=0;i<groups.length;i++){const g=groups[i];if(![g.position.x,g.position.y,g.position.z,g.quaternion.x,g.quaternion.y,g.quaternion.z,g.quaternion.w].every(Number.isFinite)||g.quaternion.lengthSq()<1e-8)throw Error('Invalid render pose');base[i].compose(g.position,q.copy(g.quaternion).normalize(),unit).premultiply(f.meshGroup.matrixWorld);}
  if(t.cal.girdles)for(const side of ['left','right']){
   const i=t.cal.parts.indexOf(side+'UpperArm'),c=groups[t.cal.parts.indexOf('chest')],g=groups[i];
   base[i].compose(g.position,relaxedUpperArmTwist(g.quaternion,c.quaternion),unit).premultiply(f.meshGroup.matrixWorld);
  }
  if(t.cal.visualHands)for(const side of ['left','right']){
   const fore=t.cal.parts.indexOf(side+'Forearm'),hand=t.cal.parts.indexOf(side+'Glove');
   const g=groups[fore],h=groups[hand],pose=alignedVisualHand(g.position,g.quaternion,h.quaternion,RIG_LENGTHS.cannon[1]/2,.0465);
   base[hand].compose(pose.p,pose.q,unit).premultiply(f.meshGroup.matrixWorld);
  }
  root.updateMatrixWorld(true);
  if(rig){
   // Skeleton drive: the blocks' pose steers a full skeleton, whose joints
   // then place every one of the 163 skin bones hierarchically.
   t.cal.parts.forEach((part,i)=>{const g=groups[i];segments[part]={p:g.position.clone(),q:g.quaternion.clone().normalize()};});
   const hands=(f.tttcHandShape as HandShape|undefined)??'guard';
   // A move playing on the game's own skeleton (celebrations, flips) is used
   // as is; otherwise the blocks' pose steers the skeleton.
   const direct=f.tttcSkeletonPose as {root:[number,number,number],local:number[]}|undefined;
   const report=direct?(rig.load(direct),{wristError:[0,0],ankleError:[0,0],clamped:0}):driveFromSegments(rig,segments,{hands,floorY:0,stance:f.tttcGrounded?false:undefined,followBlocks:!!f.tttcGrounded,facing:Number.isFinite(f.facingAngle)?facing.set(1,0,0).applyAxisAngle(UP,f.facingAngle):null,life:f.tttcGrounded?null:typeof performance!=='undefined'?performance.now()/1000:null});
   if(!rig.finite()||![...report.wristError,...report.ankleError].every(Number.isFinite))throw Error('Skeleton pose rejected');
   f.tttcDriveReport=report;
   rig.nativeMatrices(skeletonTargets);
   bones.forEach((b,i)=>targets[i].multiplyMatrices(f.meshGroup.matrixWorld,skeletonTargets[skeletonOrder[i]]));
   f.tttcSkeleton=rig;
  }else{
   bones.forEach((b,i)=>targets[i].multiplyMatrices(base[partIndex[i]],offsets[i]));
   for(const binding of t.cal.girdles??[])followShoulderGirdle(targets,nativeIndices,base[t.cal.parts.indexOf('chest')],binding);
  }
  for(let i=0;i<bones.length;i++){const b=bones[i],p=b.parent;if(!p)throw Error('Detached bone');const pi=index.get(p);const parent=pi===undefined?p.matrixWorld:targets[pi];if(Math.abs(parent.determinant())<1e-10)throw Error('Invalid parent');b.matrixAutoUpdate=false;b.matrix.multiplyMatrices(inverse.copy(parent).invert(),targets[i]);b.matrixWorldNeedsUpdate=true;}
  root.updateMatrixWorld(true);root.visible=true;poseValid=true;groups.forEach(g=>g.visible=false);
  const view=lodView();if(lods.length&&view&&chestPart>=0)chooseLod(lods,view.distanceTo(lodAt.setFromMatrixPosition(base[chestPart])));
  return true;
 }catch{fallback();return false;}}
 function dispose(){if(disposed)return;disposed=true;fallback();f.meshGroup.remove(root);root.traverse(o=>{if(o instanceof T.SkinnedMesh)o.skeleton.dispose();});}
 if(!sync()){dispose();throw Error('Initial avatar pose rejected');}return {fighter:f,template:t,sync,dispose};
}
export class AvatarOverlay{
 private template:Template|null=null;private opponentTemplate:Template|null=null;private entries:Entry[]=[];private scope='roster';private token=0;private failed=new Set<any>();
 private rosterBase:Awaited<ReturnType<typeof loadAnatomy>>|null=null;
 private rosterPersonal:Template|null=null;private rosterPromise:Promise<boolean>|null=null;
 private variants=new Map<string,Template>();
 // BUILD-002: looks built in Customize, newest last. Trying looks in the builder makes many, so only the last few are kept.
 private customs=new Map<string,Template>();
 private customFor(id:string,slot:number,derive:boolean):Template|null|undefined{
  const key=id+'|'+slot;let t=this.customs.get(key);
  if(t){this.customs.delete(key);this.customs.set(key,t);return t;}
  if(!derive)return undefined;
  const a=skinById(id) as CustomAppearance;if(!a.custom||!this.rosterBase)return null;
  const king=this.rosterPersonal?.root.userData.kingSculpt?this.rosterPersonal:null;
  t=deriveCustomAnatomy(this.rosterBase,king,a,slot);this.customs.set(key,t);
  for(const [k,old] of this.customs){if(this.customs.size<=6)break;if(old===t||this.entries.some(e=>e.template===old))continue;this.customs.delete(k);releaseTemplate(old);}
  return t;
 }
 constructor(private status:HTMLElement){}
 private show(message:string,active=false,player:Template|null=this.template,opponent:Template|null=this.opponentTemplate,visible=0,count=0,identities:string[]=[]){if(this.status.textContent!==message)this.status.textContent=message;const hud=document.getElementById('avatarLiveStatus');if(hud){if(hud.textContent!==message)hud.textContent=message;hud.dataset.avatarIdentity=active?(player?.identity??''):'inactive';hud.dataset.modelHash=active?(player?.modelHash??''):'';hud.dataset.opponentIdentity=active?(opponent?.identity??''):'';hud.dataset.opponentModelHash=active?(opponent?.modelHash??''):'';hud.dataset.rosterVisible=String(visible);hud.dataset.rosterCount=String(count);hud.dataset.rosterIdentities=JSON.stringify(identities);}}
 // Same verified source and appearance assignment for preview and actual game.
 preview(f:any,slot:number,id:string){const template=this.forSlot(slot,id);if(!template)return null;try{const entry=attachAvatar(f,template);return {identity:template.identity,dispose:()=>entry.dispose(),sync:()=>entry.sync()};}catch{return null;}}
 // derive=false returns undefined for a look not built yet, so sync can build them a few per frame (LOOK-009).
 private rosterFor(id:string,slot:number,derive=true):Template|null|undefined{
  if(id==='hadxian')return this.rosterPersonal;
  if(!this.rosterBase)return null;
  if(isCustomLookId(id))return this.customFor(id,slot,derive);
  const key=rosterAppearanceKey(id,slot);let t=this.variants.get(key);
  if(!t){if(!derive)return undefined;t=deriveRosterAnatomy(this.rosterBase,skinById(id),slot);this.variants.set(key,t);}
  return t;
 }
 private forSlot(slot:number,id:string,derive=true):Template|null|undefined{
  if(this.scope==='off')return null;
  if(this.scope==='all'&&this.template)return this.template;
  if(slot===0&&this.scope!=='roster'&&this.template)return this.template;
  if(slot===1&&this.scope==='compare'&&this.opponentTemplate)return this.opponentTemplate;
  return this.rosterFor(id,slot,derive);
 }
 loadRoster(){
  if(this.rosterPromise)return this.rosterPromise;
  this.show('Loading shared anatomical roster…');
  // SCULPT-001: the owner plays his sculpt; ?noKing=1 shows the earlier likeness body for comparisons.
  const noKing=typeof location!=='undefined'&&new URLSearchParams(location.search).get('noKing')==='1';
  this.rosterPromise=Promise.all([loadAnatomy('base'),noKing?loadAnatomy('personal'):loadAnatomy('king').catch(()=>loadAnatomy('personal'))]).then(([base,personal])=>{this.rosterBase=base;this.rosterPersonal=personal;this.show('Shared anatomical roster ready');return true;}).catch(e=>{this.rosterPromise=null;this.show('Shared anatomical roster unavailable: '+String(e));return false;});
  return this.rosterPromise;
 }
 private install(player:Template,opponent:Template|null=null){this.detach();if(this.template)releaseTemplate(this.template);if(this.opponentTemplate)releaseTemplate(this.opponentTemplate);this.template=player;this.opponentTemplate=opponent;this.scope=opponent?'compare':'player';}
 async loadModelA(variant:AnatomyVariant='personal'){const token=++this.token;this.show('Loading Model A…');try{const t=await loadAnatomy(variant);if(token!==this.token){releaseTemplate(t);return false;}this.install(t);this.show(t.identity+' ready — player only');return true;}catch(e){if(token===this.token)this.show('Model A unavailable: '+String(e));return false;}}
 async loadComparison(swap=false,variant:AnatomyVariant='personal'){const token=++this.token;this.show('Loading Model A and Vanguard…');let a:Template|null=null,c:Template|null=null;try{
  a=await loadAnatomy(variant);const file=await builtInVanguard();if(!file)throw Error('Vanguard is not included in this build');const asset=await inspectVanguard(file);try{c={root:asset.root,cal:calibrateVanguard(asset.root),identity:'Vanguard · game asset',modelHash:asset.hash};}catch(e){releaseTemplate({root:asset.root,cal:{parts:[],joints:[]},identity:'rejected',modelHash:''});throw e;}
  if(token!==this.token){releaseTemplate(a);releaseTemplate(c);return false;}this.install(swap?c:a,swap?a:c);this.show('Model A and Vanguard loaded — player and first opponent');return true;
 }catch(e){if(a)releaseTemplate(a);if(c)releaseTemplate(c);if(token===this.token)this.show('Matchup unavailable: '+String(e));return false;}}

 detach(){this.entries.forEach(e=>e.dispose());this.entries=[];this.failed.clear();}
 async loadDefault(){++this.token;const ok=await this.loadRoster();if(ok){this.setScope('roster');this.show('Individual anatomical roster ready');}return ok;}
 async loadBuiltInVanguard(){const file=await builtInVanguard();if(!file){this.show('Vanguard not included in this build');return false;}return this.loadVanguard(file,true);}
 async loadVanguard(file:File,bundled=false){
  const token=++this.token;this.show('Checking Vanguard game asset…');let t:Template|undefined;let root:T.Group|undefined;
  try{
   const asset=await inspectVanguard(file);root=asset.root;
   const cal=calibrateVanguard(root);t={root,cal,identity:bundled?'Vanguard · game asset experimental':'Vanguard · local experimental',modelHash:asset.hash};
   if(token!==this.token){releaseTemplate(t);return false;}
   this.install(t);
   this.show('Vanguard loaded — experimental player skin');return true;
  }catch(e){if(root)releaseTemplate(t??{root,cal:{parts:[],joints:[]},identity:'rejected',modelHash:''});if(token===this.token)this.show('Vanguard rejected: '+String(e));return false;}
 }
 // Switch the body rig; fighters re-attach on the next sync.
 setRig(value:string){const mode=setRigMode(value);this.detach();
  // Re-attach once the likeness colours arrive so the body picks them up.
  if(mode==='likeness'&&!likenessColors)void loadLikenessColors().then(c=>{if(c&&getRigMode()==='likeness')this.detach();});}
 setScope(value:string){this.detach();this.scope=value==='off'?'off':value==='compare'&&this.opponentTemplate?'compare':value==='all'&&this.template?'all':value==='player'&&this.template?'player':'roster';if(this.scope==='off')this.show('Legacy diagnostic geometry active');}
 async load(file:File,bundled=false,personal=false){const token=++this.token;this.show('Checking Avatar 001 package…');try{const t=await readPackage(file,bundled,personal);if(token!==this.token){releaseTemplate(t);return false;}this.install(t);this.show('Avatar 001 '+t.identity+' ready — player only');return true;}catch(e){if(token===this.token)this.show('Avatar rejected: '+String(e));return false;}}
 sync(fighters:any[]){
  if(this.scope==='off')return;
  if(!this.rosterBase&&!this.template)return;
  let wanted:{fighter:any,template:Template|null|undefined}[];
  // LOOK-009: build new looks and attach new bodies within a small time budget per frame,
  // so a big lineup never freezes the page; the rest follow on the next frames.
  const now=()=>typeof performance!=='undefined'?performance.now():0,budget=now()+12;let built=0;
  try{wanted=fighters.map((f,i)=>{const id=f.tttcSkinId??'classic';let t=this.forSlot(i,id,false);if(t===undefined&&(built===0||now()<budget)){t=this.forSlot(i,id,true);built++;}return {fighter:f,template:t};});}catch(e){this.show('Roster appearance unavailable: '+String(e));return;}
  const matches=(e:Entry)=>wanted.some(v=>v.fighter===e.fighter&&v.template===e.template);
  for(const e of this.entries.filter(e=>!matches(e)))e.dispose();
  this.entries=this.entries.filter(matches);
  // LOOK-009: attach new bodies within a small time budget per frame so a big lineup never freezes the page; the rest attach on the next frames.
  let added=0;
  for(const v of wanted){if(!v.template||this.failed.has(v.fighter)||this.entries.some(e=>e.fighter===v.fighter))continue;if((added>0||built>1)&&now()>budget)break;try{this.entries.push(attachAvatar(v.fighter,v.template));added++;}catch{this.failed.add(v.fighter);}}
  let ok=0;for(const e of this.entries)if(e.sync())ok++;
  const active=fighters.length>0&&ok===fighters.length;
  const player=wanted[0]?.template??null,opponent=wanted[1]?.template??null;
  const label=this.scope==='compare'?'Matchup':this.scope==='roster'?'Roster':player?.identity.startsWith('Vanguard')?'Vanguard':'Imported + roster';
  const message=fighters.length?label+': '+ok+'/'+fighters.length+' visible · '+(active?(this.scope==='compare'?player!.identity+' vs '+opponent!.identity:player!.identity)+({skeleton:' · full skeleton',likeness:' · likeness body',blocks:' · block rig'} as const)[rigDrive()]:'legacy fallback active'):'Anatomical roster requires Cannon combat mode';
  this.show(message,active,player,opponent,ok,fighters.length,wanted.map(v=>v.template?.identity??'fallback'));
 }
}
