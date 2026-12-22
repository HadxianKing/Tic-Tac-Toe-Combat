import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {CANONICAL_BODY_PARTS,RIG_LENGTHS} from './rig-schema';
import {alignedVisualHand,followShoulderGirdle,relaxedUpperArmTwist,type GirdleBinding} from './visual-rig';
import {inspectVanguard,calibrateVanguard,builtInVanguard} from './vanguard-local';
import {loadAnatomy,type AnatomyVariant} from './anatomy-rig';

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
function releaseTemplate(t:Template){const g=new Set<T.BufferGeometry>(),m=new Set<T.Material>(),s=new Set<T.Skeleton>(),textures=new Set<T.Texture>();t.root.traverse(o=>{if(o instanceof T.Mesh){g.add(o.geometry);for(const a of Array.isArray(o.material)?o.material:[o.material])m.add(a);}if(o instanceof T.SkinnedMesh)s.add(o.skeleton);});s.forEach(v=>v.dispose());g.forEach(v=>v.dispose());m.forEach(v=>{for(const x of Object.values(v))if(x instanceof T.Texture)textures.add(x);v.dispose();});textures.forEach(v=>v.dispose());}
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
export function attachAvatar(f:any,t:Template):Entry{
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
 f.meshGroup.add(root);root.visible=false;
 let disposed=false;
 function fallback(){root.visible=false;groups.forEach((g,i)=>g.visible=visible[i]);}
 function sync(){if(disposed)return false;try{
  f.meshGroup.updateWorldMatrix(true,false);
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
  bones.forEach((b,i)=>targets[i].multiplyMatrices(base[partIndex[i]],offsets[i]));
  for(const binding of t.cal.girdles??[])followShoulderGirdle(targets,nativeIndices,base[t.cal.parts.indexOf('chest')],binding);
  for(let i=0;i<bones.length;i++){const b=bones[i],p=b.parent;if(!p)throw Error('Detached bone');const pi=index.get(p);const parent=pi===undefined?p.matrixWorld:targets[pi];if(Math.abs(parent.determinant())<1e-10)throw Error('Invalid parent');b.matrixAutoUpdate=false;b.matrix.multiplyMatrices(inverse.copy(parent).invert(),targets[i]);b.matrixWorldNeedsUpdate=true;}
  root.updateMatrixWorld(true);root.visible=true;groups.forEach(g=>g.visible=false);return true;
 }catch{fallback();return false;}}
 function dispose(){if(disposed)return;disposed=true;fallback();f.meshGroup.remove(root);root.traverse(o=>{if(o instanceof T.SkinnedMesh)o.skeleton.dispose();});}
 if(!sync()){dispose();throw Error('Initial avatar pose rejected');}return {fighter:f,template:t,sync,dispose};
}
export class AvatarOverlay{
 private template:Template|null=null;private opponentTemplate:Template|null=null;private entries:Entry[]=[];private scope='off';private token=0;private failed=new Set<any>();
 constructor(private status:HTMLElement){}
 private show(message:string,active=false){if(this.status.textContent!==message)this.status.textContent=message;const hud=document.getElementById('avatarLiveStatus');if(hud){if(hud.textContent!==message)hud.textContent=message;hud.dataset.avatarIdentity=active?(this.template?.identity??''):'inactive';hud.dataset.modelHash=active?(this.template?.modelHash??''):'';hud.dataset.opponentIdentity=active&&this.scope==='compare'?(this.opponentTemplate?.identity??''):'';hud.dataset.opponentModelHash=active&&this.scope==='compare'?(this.opponentTemplate?.modelHash??''):'';}}
 // Isolated preview uses the active template without modifying live fighters or HUD.
 preview(f:any,slot:number){const template=this.forSlot(slot);if(!template)return null;try{const entry=attachAvatar(f,template);return {identity:template.identity,dispose:()=>entry.dispose()};}catch{return null;}}
 private forSlot(slot:number){return this.scope==='off'?null:slot===0||this.scope==='all'?this.template:this.scope==='compare'&&slot===1?this.opponentTemplate:null;}
 private install(player:Template,opponent:Template|null=null){this.detach();if(this.template)releaseTemplate(this.template);if(this.opponentTemplate)releaseTemplate(this.opponentTemplate);this.template=player;this.opponentTemplate=opponent;this.scope=opponent?'compare':'player';}
 async loadModelA(variant:AnatomyVariant='personal'){const token=++this.token;this.show('Loading Model A…');try{const t=await loadAnatomy(variant);if(token!==this.token){releaseTemplate(t);return false;}this.install(t);this.show(t.identity+' ready — player only');return true;}catch(e){if(token===this.token)this.show('Model A unavailable: '+String(e));return false;}}
 async loadComparison(swap=false,variant:AnatomyVariant='personal'){const token=++this.token;this.show('Loading Model A and Vanguard…');let a:Template|null=null,c:Template|null=null;try{
  a=await loadAnatomy(variant);const file=await builtInVanguard();if(!file)throw Error('Vanguard is not included in this build');const asset=await inspectVanguard(file);try{c={root:asset.root,cal:calibrateVanguard(asset.root),identity:'Vanguard · game asset',modelHash:asset.hash};}catch(e){releaseTemplate({root:asset.root,cal:{parts:[],joints:[]},identity:'rejected',modelHash:''});throw e;}
  if(token!==this.token){releaseTemplate(a);releaseTemplate(c);return false;}this.install(swap?c:a,swap?a:c);this.show('Model A and Vanguard loaded — player and first opponent');return true;
 }catch(e){if(a)releaseTemplate(a);if(c)releaseTemplate(c);if(token===this.token)this.show('Matchup unavailable: '+String(e));return false;}}

 detach(){this.entries.forEach(e=>e.dispose());this.entries=[];this.failed.clear();}
 async loadDefault(){let startupToken=this.token;for(const [path,personal] of [['models/avatar001-personal/avatar001-package.json',true],['models/avatar001-default.json',false]] as const){try{const r=await fetch(import.meta.env.BASE_URL+path,{credentials:'same-origin'});if(!r.ok)continue;const blob=await r.blob();if(startupToken!==this.token)return false;if(await this.load(new File([blob],'avatar001-package.json'),true,personal))return true;else if(this.token!==startupToken+1)return false;else startupToken=this.token;}catch{}}this.show('Avatar unavailable — original skin active');return false;}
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
 setScope(value:string){this.detach();this.scope=value==='compare'&&this.opponentTemplate?'compare':value==='all'?'all':value==='player'||value==='compare'?'player':'off';if(this.scope==='off')this.show('Classic / athletic appearance active');}
 async load(file:File,bundled=false,personal=false){const token=++this.token;this.show('Checking Avatar 001 package…');try{const t=await readPackage(file,bundled,personal);if(token!==this.token){releaseTemplate(t);return false;}this.install(t);this.show('Avatar 001 '+t.identity+' ready — player only');return true;}catch(e){if(token===this.token)this.show('Avatar rejected: '+String(e));return false;}}
 sync(fighters:any[]){
  if(!this.template||this.scope==='off')return;
  const wanted=fighters.map((f,i)=>({fighter:f,template:this.forSlot(i)})).filter((v):v is {fighter:any,template:Template}=>v.template!==null);
  const matches=(e:Entry)=>wanted.some(v=>v.fighter===e.fighter&&v.template===e.template);
  for(const e of this.entries.filter(e=>!matches(e)))e.dispose();
  this.entries=this.entries.filter(matches);
  for(const v of wanted){if(this.failed.has(v.fighter)||this.entries.some(e=>e.fighter===v.fighter))continue;try{this.entries.push(attachAvatar(v.fighter,v.template));}catch{this.failed.add(v.fighter);}}
  let ok=0;for(const e of this.entries)if(e.sync())ok++;
  const active=wanted.length>0&&ok===wanted.length&&(this.scope!=='compare'||wanted.length===2);const label=this.template.identity.startsWith('Vanguard')?'Vanguard':this.template.identity.startsWith('Model A')?'Model A':'Avatar 001';
  const message=wanted.length?(this.scope==='compare'?'Matchup':label)+': '+ok+'/'+wanted.length+' visible · '+(active?(this.scope==='compare'?this.template.identity+' vs '+this.opponentTemplate!.identity:this.template.identity==='Personal v1'?'Hadxian · Personal v1':this.template.identity)+' · same combat rig':'original skin fallback active'):'Imported fighters require Cannon combat mode';this.show(message,active);
 }
}
